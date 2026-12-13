"""檢查《雲山巨城》原生機位和實景。每格量測不透明幾何的最短距離，取樣時不算圖。"""
import argparse
import asyncio
import json
from statistics import median
from cloud_frames import REPO_ROOT, SETUP, render_page

# 先以物件包圍球排除大部分地形。剩下的按連續 96 面分盒檢查。
# 葉片算整張卡片，結果偏保守。忽略透明的霧、河水、飛沫與著色器中的頂點位移。
CHECK = """async ()=>{
 const {THREE:T}=await import('./engine/three.js');
 const {layer,advance,light,water}=window.valley;
 const {scene,camera}=layer;
 const {quayCheck}=await import('./scripts/quay_clearance.js');
 const quay=quayCheck(window.valley);
 const {sailCheck}=await import('./scripts/river_clearance.js');
 const rig=sailCheck(light.moving);
 const groups=[],bounds=new WeakMap(),pt=new T.Vector3(),itemMatrix=new T.Matrix4();
 const matrix=new T.Matrix4(),inverse=new T.Matrix4(),local=new T.Vector3();
 const v=new T.Vector3(),triangle=new T.Triangle();
 scene.traverseVisible(m=>{
   if(!m.isMesh || m===light.sky || m.material.transparent || m.geometry.isInstancedBufferGeometry)return;
   if(!m.geometry.index)throw Error('尚未支援非索引模型 '+m.name);
   if(m.parent===water.all)return;
   if(!m.geometry.boundingSphere)m.geometry.computeBoundingSphere();
   groups.push(m);
 });
 function cells(g){
   // 尾旗與鳥翼每格重寫頂點，空間分盒會過期。動態網格通過包圍球後檢查全部三角面。
   if(g.attributes.position.usage===T.DynamicDrawUsage)return [[null,0,g.index.count]];
   if(bounds.has(g))return bounds.get(g);
   const boxes=[],idx=g.index.array,p=g.attributes.position;
   for(let i=0;i<idx.length;i+=288){
     const end=Math.min(idx.length,i+288);
     const b=new T.Box3();
     for(let j=i;j<end;j++)b.expandByPoint(v.fromBufferAttribute(p,idx[j]));
     boxes.push([b,i,end]);
   }
   bounds.set(g,boxes);return boxes;
 }
 const fps=60,limit=32,checks=[];
 const {chapters}=await import('./videos/010-cloud-city/shots.js');
 const table=chapters.map(c=>({shot:c.title,metres:limit,when:null,part:null}));
 // 日輪與四個靠近旗角的布點均須避開船身或貨廂。另以 1920 × 1080 換算投影外框。
 const {signalCut}=await import('./videos/010-cloud-city/trade.js');
 const ray=new T.Raycaster(),p0=new T.Vector3(),p1=new T.Vector3();
 const crew=[['貨廂報信',32.25,33.25],['船艉接旗',41.25,43.5]].map(([name,lo,hi])=>{
   const actor=scene.getObjectByName(name);
   const position=actor.geometry.attributes.position,occluders=[];
   actor.parent.traverseVisible(q=>{if(q.isMesh&&q!==actor&&!q.material.transparent)occluders.push(q)});
   const last=new Float32Array(position.array.length);
   const record={name,visible:0,clear:0,width:[],height:[],frames:0,continuous:0,speed:0,min:1,max:1};
   const row=position.count-25*17,edges=[];
   const flat=i=>new T.Vector3().fromArray(signalCut(i%25/24,Math.floor(i/25)/16));
   for(let i=0;i<25*17;i++){
     const edge=d=>edges.push([row+i,row+i+d,flat(i).distanceTo(flat(i+d))]);
     if(i%25<24)edge(1);
     if(i<25*16){
       edge(25);
       if(i%25<24)edge(26);
     }
   }
   let sequence=0;
   function sample(t){
     for(let i=0;i<position.count;i++){
       p0.fromBufferAttribute(position,i);
       if(!actor.geometry.boundingSphere.containsPoint(p0))throw Error(name+' 離開繪製範圍');
       if(t>0)record.speed=Math.max(record.speed,fps*p0.distanceTo(p1.fromArray(last,i*3)));
     }
     last.set(position.array);
     for(const [i,j,span] of edges){
       const ratio=p0.fromBufferAttribute(position,i).distanceTo(p1.fromBufferAttribute(position,j))/span;
       record.min=Math.min(record.min,ratio);
       record.max=Math.max(record.max,ratio);
     }
     if(t<lo||t>hi)return;
     record.frames++;
     let minU=Infinity,minV=Infinity,maxU=-Infinity,maxV=-Infinity,seen=0;
     for(const [i,j] of [[9,8],[4,3],[19,3],[19,13],[4,13]]){
       p0.fromBufferAttribute(position,row+25*j+i).applyMatrix4(actor.matrixWorld);
       ray.far=p0.distanceTo(camera.position)-.005;
       p0.project(camera);
       ray.setFromCamera(p0,camera);
       if(Math.max(Math.abs(p0.x),Math.abs(p0.y),Math.abs(p0.z))<1&&ray.intersectObjects(occluders,false).length===0){
         seen++;
         if(i===9)record.visible++;
       }
     }
     for(let i=row;i<position.count;i++){
       p0.fromBufferAttribute(position,i).applyMatrix4(actor.matrixWorld).project(camera);
       minU=Math.min(minU,p0.x);maxU=Math.max(maxU,p0.x);
       minV=Math.min(minV,p0.y);maxV=Math.max(maxV,p0.y);
     }
     const w=960*(maxU-minU),h=540*(maxV-minV);
     record.width.push(w);record.height.push(h);
     if(seen===5){
       record.clear++;
       if(w>10&&h>7){
         record.continuous=Math.max(record.continuous,++sequence);
         return;
       }
     }
     sequence=0;
   }
   return {sample,record};
 });
 // 以裁片長寬換算未變形時的三角形邊長，再量測幡面在風中伸縮的幅度。
 const silk=scene.getObjectByName('水門日輪幡').geometry;
 const edges=[],seen=new Set(),uv=silk.attributes.uv;
 const flags={min:Infinity,max:0};
 for(let j=0;j<silk.index.count;j+=3){
   for(let k=0;k<3;k++){
     const a=silk.index.getX(j+k),b=silk.index.getX(j+(k+1)%3);
     const id=Math.min(a,b)*uv.count+Math.max(a,b);
     if(seen.has(id))continue;
     seen.add(id);
     const len=Math.hypot((uv.getX(b)-uv.getX(a))*4.64,(uv.getY(b)-uv.getY(a))*15.066);
     if(!(len>0))throw Error('垂幡版型有重複點');
     edges.push([a,b,1/len]);
   }
 }
 function banner(){
   const q=silk.attributes.position;
   for(const [a,b,r] of edges){
     const ratio=p0.fromBufferAttribute(q,a).distanceTo(p1.fromBufferAttribute(q,b))*r;
     flags.min=Math.min(flags.min,ratio);
     flags.max=Math.max(flags.max,ratio);
   }
 }
 const sphere=new T.Sphere(),solution=new T.Vector3();
 const flock=window.valley.birds.flock.children;
 const hero=window.valley.ships.rigs[0];
 const outline=[hero.deck,hero.root.getObjectByName('引風旗'),...hero.rotors];
 const margin={min:1,at:null,frames:0};
 const projection=new T.Matrix4();
 function inspectHull(t){
   if(t<40.75||t>42.75)return;
   // 正式超越飛艇前，氣囊、硬帆、槳葉和尾旗全部保持在畫幅內。
   for(const mesh of outline){
     projection.copy(camera.projectionMatrix).multiply(camera.matrixWorldInverse).multiply(mesh.matrixWorld);
     const p=mesh.geometry.attributes.position;
     for(let i=0;i<p.count;i++){
       pt.fromBufferAttribute(p,i).applyMatrix4(projection);
       const m=(1-Math.max(Math.abs(pt.x),Math.abs(pt.y)))*.5;
       if(m<margin.min){margin.min=m;margin.at=t;}
     }
   }
   margin.frames++;
 }
 const habitat={near:12,far:12,spacing:Infinity,tests:0,hits:[]};
 let min=limit;
 for(let frame=0;frame<=54*fps;frame++){
   const t=frame/fps;
   advance(t);
   scene.updateMatrixWorld(true);
   inspectHull(t);
   quay.sample(frame);
   rig.sample(frame);
   for(const person of crew)person.sample(t);
   banner();
   let pos=camera.position;
   let d=limit,tag=null;
   function test(m,M){
     const g=m.geometry;
     sphere.copy(g.boundingSphere).applyMatrix4(M);
     if(sphere.distanceToPoint(pos)>d)return;
     inverse.copy(M).invert();
     local.copy(pos).applyMatrix4(inverse);
     const max=d*inverse.getMaxScaleOnAxis();
     const idx=g.index.array,p=g.attributes.position;
     for(const [box,start,end] of cells(g)){
       if(box&&box.distanceToPoint(local)>max)continue;
       for(let i=start;i<end;i+=3){
         triangle.a.fromBufferAttribute(p,idx[i]).applyMatrix4(M);
         triangle.b.fromBufferAttribute(p,idx[i+1]).applyMatrix4(M);
         triangle.c.fromBufferAttribute(p,idx[i+2]).applyMatrix4(M);
         triangle.closestPointToPoint(pos,pt);
         const dd=pos.distanceToSquared(pt);
         if(dd<d*d){
           d=Math.sqrt(dd);solution.copy(pt);
           tag=[m.parent.name,m.name].filter(Boolean).join(' ')||'未命名網格';
         }
       }
     }
   }
   function scan(birds){
     for(const m of groups){
       if(birds&&m.parent===window.valley.birds.flock)continue;
       if(!m.isInstancedMesh){test(m,m.matrixWorld);continue}
       if(!m.boundingSphere)m.computeBoundingSphere();
       if(sphere.copy(m.boundingSphere).applyMatrix4(m.matrixWorld).distanceToPoint(pos)>d)continue;
       for(let i=0;i<m.count;i++){
         m.getMatrixAt(i,itemMatrix);
         test(m,matrix.multiplyMatrices(m.matrixWorld,itemMatrix));
       }
     }
   }
   scan(false);
   const row=table[chapters.findIndex(c=>t<=c.end)];
   if(d<row.metres)Object.assign(row,{metres:d,when:t,part:tag,at:solution.toArray()});
   min=Math.min(min,d);
   if(d<2 && checks.length<5)checks.push({t,d,tag});
   // 離開前景後不納入第一群。中心間距逐格量測，外側以半徑 3 m 每 0.1 秒掃一次。
   // 其中翼展半徑含身長小於 1.7 m，額外 1.3 m 可涵蓋半個取樣間隔的飛行距離。
   if(t<=8||t>=44){
     const field=t<=8?'near':'far';
     const list=t<=8?flock.slice(0,6):flock.slice(6);
     for(let i=0;i<list.length;i++){
       const bird=list[i];
       pos=bird.getWorldPosition(new T.Vector3());
       for(let j=0;j<i;j++){
         const gap=pos.distanceTo(list[j].getWorldPosition(pt));
         habitat.spacing=Math.min(habitat.spacing,gap);
       }
       if(frame%6)continue;
       d=12;tag=null;scan(true);
       habitat[field]=Math.min(habitat[field],d);
       habitat.tests++;
       if(d<3 && habitat.hits.length<6)habitat.hits.push({i,t,d,tag});
     }
   }
 }
 return {table,checks,min,flags,habitat,margin,quay:quay.result(),sails:rig.result(),groups:groups.length,signals:crew.map(c=>c.record)}
}"""


async def verify(gl):
    meta = json.loads((REPO_ROOT/'videos/010-cloud-city/meta.json').read_text())
    async with render_page(gl_egl=gl) as (page, _):
        setup = SETUP.replace('window.dispose=', 'window.valley=session.state;window.dispose=')
        await page.evaluate(setup, dict(meta=meta, width=1920, board=False, mode=''))
        wheels = await page.evaluate((REPO_ROOT/'scripts/rotor_clearance.js').read_text())
        lanes = await page.evaluate((REPO_ROOT/'scripts/dock_clearance.js').read_text())
        streams = await page.evaluate("""async () => {
            const {drainCheck,channelCheck}=await import('./scripts/spillway_clearance.js');
            const {world,grove,water}=window.valley;
            return {...drainCheck([world,grove.trees]),...channelCheck(world,water.pours)};
        }""")
        barges = await page.evaluate("""async () => {
            const {riverCheck,obstacles}=await import('./scripts/river_clearance.js');
            const {world,grove,water}=window.valley;
            return riverCheck(obstacles([world,grove.trees]),water.pours);
        }""")
        trams = await page.evaluate("""async () => {
            const {ropeCheck}=await import('./scripts/rope_clearance.js');
            return ropeCheck(window.valley);
        }""")
        report = await page.evaluate(CHECK)
        await page.evaluate('window.dispose()')
    print(f"實景檢查 {report['groups']} 組不透明幾何，超過 32 公尺不記距離")
    for row in report['table']:
        if row['part'] is None:
            print(row['shot'], '≥ 32 m')
            continue
        print(row['shot'], f"{row['metres']:.2f} m 在 {row['when']:.3f} s",
              row['part'], [round(a, 2) for a in row['at']])
    print(f"{streams['boxes']} 段明渠，{streams['mouths']} 道出口與瀑布方向及流速相合，"
          f"閘口和水輪槽與落水起點最大相距 {streams['gap']:.3f} m")
    if any(streams['hits']) or streams['distance'] < 3:
        raise ValueError(f"檢查溢洪道 {streams}")
    print(f"{len(streams['hits'])} 處溢洪道主水流無交集，距鏡頭最近 "
          f"{streams['distance']:.2f} m 在 {streams['time']:.3f} s 第 {streams['index']} 閘")
    sails = report['sails']
    if (sails['panels'] != 48 or not .96 < sails['min'] <= 1 <= sails['max'] < 1.04 or
            not .08 < sails['travel'] < .31 or not .01 < sails['speed'] < 1):
        raise ValueError(f"請檢查魚骨帆的伸縮與風動 {sails}")
    print(f"{sails['panels']} 幅帆布均固定在橫桁，邊長 {sails['min']:.2%} 至 {sails['max']:.2%}，"
          f"標準船身局部最大偏移 {sails['travel']:.3f} m，最大速度 {sails['speed']:.3f} m/s")
    space = min(x['water'] for x in barges['checks'])
    if any(x['hits'] for x in barges['checks']) or space < 3 or barges['distance'] < 3:
        raise ValueError(f"檢查河船航道 {barges}")
    print(f"{len(barges['checks'])} 條河道的外廓兩側和首尾各多留 6 m 後仍未碰到岸邊或橋墩，"
          f"離主水流範圍最少 {space:.2f} m，船間最少 {barges['distance']:.2f} m 在 {barges['time']:.3f} s")
    if (trams['hits'] or trams['gap'] < 8 or min(trams['visible']) < 150 or
            min(trams['speeds']) < 7.9 or max(trams['speeds']) > 8.2):
        raise ValueError(f"檢查索道 {trams}")
    print(f"雙線索道 {trams['sections']} 段掃掠盒無交集，交會吊點距離 {trams['gap']:.2f} m，"
          f"第 19 至 24 秒東西向車廂中心入鏡 {trams['visible'][1]} / {trams['visible'][0]} 格")
    margin = report['margin']
    if margin['min'] < .024 or margin['frames'] != 121:
        raise ValueError(f"並飛時尾旗或船體過於靠邊 {margin}")
    print(f"巡雲艇 40.75 至 42.75 秒全幅入鏡，邊緣最少留白 {margin['min']:.2%} 在 {margin['at']:.3f} s")
    quay = report['quay']
    print(f"港區交接時台車移動中貨盤至少淨空 {quay['clearance']:.2f} m，"
          f"行人 {quay['steps']} 次著地，踩實後每格位移至多 {quay['slip']*1000:.3f} mm")
    flags = report['flags']
    if not .96 < flags['min'] <= 1 <= flags['max'] < 1.04:
        raise ValueError(f"檢查垂幡的布面伸縮 {flags}")
    print(f"兩面垂幡的三角形邊長介於平面裁片的 {flags['min']:.3%} 和 {flags['max']:.3%}")
    for m in report['signals']:
        if (m['continuous'] < (100 if m['name'] == '船艉接旗' else 48)
                or not 0 < m['speed'] < 6 or not .96 < m['min'] <= m['max'] < 1.04):
            raise ValueError(f"檢查信號工 {m}")
        print(f"{m['name']} 旗心可見 {m['visible']} / {m['frames']} 格，五個取樣均可見 {m['clear']} 格，"
              f"旗面中位寬高 {median(m['width']):.2f} × {median(m['height']):.2f} px，"
              f"五點可見且超過 10 × 7 px 最長連續 {m['continuous']} 格。"
              f"局部頂點最高速度 {m['speed']:.2f} m/s，布邊長介於 {m['min']:.2%} 和 {m['max']:.2%}")
    print(f"子午儀柱礎與角樓的 72 個落腳點均有岩面，柱底至少低於石面 {wheels['footing']:.2f} 公尺")
    for d in wheels['dials']:
        if d['hits']:
            raise ValueError(f"檢查子午儀的支架與島面 {d}")
        print(f"日月輪半徑 {d['r']:.2f} 公尺、半厚 {d['width']:.2f} 公尺的掃掠體淨空")
    rotors = wheels['records']
    print('主輪含外覆件', ' '.join(f"{m['radius']:.3f}m/{m['triangles']}面" for m in wheels['stats']))
    if any(rotors):
        raise ValueError(f"檢查水輪機坑 {rotors}")
    print(f"{len(rotors)} 座水輪掃掠體和山體、樹木及建築無交集")
    print(f"{wheels['pumps']} 部往復泵旋轉一周的行程完整，連桿兩端最大偏差 {wheels['error']*1000:.4f} mm")
    if any(lanes):
        raise ValueError(f"檢查飛艇航道 {lanes}")
    print(f"{len(lanes)} 條航道掃掠盒和山體、樹木及建築無交集，飛艇間距通過")
    birds = report['habitat']
    if birds['hits'] or birds['spacing'] < 3.4:
        raise ValueError(f"檢查鶴群 {birds}")
    print(f"鶴群 {birds['tests']} 點離場景幾何至少 {min(birds['near'],birds['far']):.2f} m，"
          f"逐格比對中心點間距至少 {birds['spacing']:.2f} m")
    if report['min'] < 3:
        raise ValueError(f"檢查近掠 {report['min']} m {report['checks']}")


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--gl-egl', action='store_true')
    asyncio.run(verify(parser.parse_args().gl_egl))
