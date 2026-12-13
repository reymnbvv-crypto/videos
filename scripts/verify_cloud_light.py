"""以同一機位測量精細靜態陰影換區時的亮度誤差。"""
import argparse
import asyncio
import base64
import io
import json
import numpy as np
from PIL import Image

from cloud_frames import REPO_ROOT, SETUP, render_page

# 依日光相機的右向與上向，二分查找兩次更新之間的區界。
CROSSINGS = """async () => {
 const {THREE:T}=await import('./engine/three.js');
 const {flight}=await import('./videos/010-cloud-city/flight.js');
 const {light}=window.valley, sun=light.sun;
 // 載入貼圖被略過時，畫面仍能用預設晴空顯示。複驗時必須真的用到烘焙的五組資料。
 const sky=light.sky.material;
 if(!light.defines.SKY_FIELD||!light.defines.SKY_SIDES||!light.defines.CLOUD_SHADE||!sky.defines.CLOUD_DECK||!light.defines.POLISH) {
   throw Error('檢查 skylight、lateral、sunfall、cloudband、reflections 是否實際載入');
 }
 // 近樹的枝梢有兩排局部樹葉。每張葉簇只能取圖譜中的一格，根部不參與風動。
 const {trees,map}=window.valley.grove;
 if(map.image.width!==map.image.height||map.image.width%4)throw Error('松林圖譜尺寸異常');
 const foliage=new Uint32Array(16);
 trees.traverse(m=>{
   if(!m.isMesh)return;
   const {position,uv,kind}=m.geometry.attributes;
   if(position.count%4||position.count!==uv.count||uv.count!==kind.count)throw Error('樹冠的頂點與取樣位置不符');
   for(let j=0;j<uv.count;j+=4){
     const x=4*uv.getX(j),y=4*uv.getY(j);
     const slot=(3-y)*4+x;
     if(!Number.isInteger(slot)||x<0||x>3||y<0||y>3)throw Error('樹種超出圖譜範圍');
     const scale=kind.getX(j);
     if(!(slot<8?scale===0:scale>0&&scale<=.062))throw Error('樹梢的風動幅度異常');
     for(let k=0;k<4;k++){
       if(4*uv.getX(j+k)!==x+Number(k===1||k===2)||4*uv.getY(j+k)!==y+Number(k>=2))
         throw Error('樹冠取樣跨過圖譜邊界');
     }
     foliage[slot]++;
   }
 });
 if(foliage.includes(0))throw Error('松林缺少樹種或近景葉簇');
 window.foliage=Array.from(foliage);
 // 逐格解碼燈籠索引。校對每個位址都指到實際的燈，並核查兩盞主拱吊燈。
 const {lamps,uniforms}=light;
 const table=uniforms.byCell.value.image.data,points=uniforms.byLamp.value.image.data;
 if(lamps.count<1||lamps.lights.length!==4*lamps.count||!lamps.lights.every(Number.isFinite))
   throw Error('缺少燈籠的座標與尺寸');
 const bulbs=new Set();
 for(let i=0;i<lamps.count;i++)bulbs.add(lamps.lights.subarray(4*i,4*i+4).join());
 if(bulbs.size!==lamps.count)throw Error('燈籠重疊');
 let count=0,peak=0;
 for(let j=0;j<table.length;j+=4){
   const n=table[j+3];
   if(!n)continue;
   const first=table[j]+256*table[j+1]+65536*table[j+2];
   for(let k=first;k<first+n;k++){
     if(!bulbs.has(points.subarray(4*k,4*k+4).join()))throw Error('燈籠位址異常');
   }
   count+=n;
   peak=Math.max(peak,n);
 }
 if(count!==lamps.entries||peak!==lamps.peak)throw Error('燈籠索引數量異常');
 const {viaduct}=await import('./videos/010-cloud-city/layout.js');
 for(const sign of [-1,1]){
   const x=viaduct.x+sign*33.4,z=viaduct.z+18.32;
   const found=lamps.lights.some((u,j)=>j%4===0&&Math.abs(u-x)<.01&&
     Math.abs(lamps.lights[j+2]-z)<.01&&lamps.lights[j+3]>2.6);
   if(!found)throw Error('主拱吊燈未發光 '+x);
 }
 // 模型保有未烘焙時的退路。正式版本逐一核對正反面的短、長距離遮光。
 const seen=new Set();
 light.moving.traverse(m=>{
   const defs=m.material?.defines;
   if(!(defs?.HYDRAULIC||defs?.RIGGING)||seen.has(m.geometry))return;
   const {position,cavity}=m.geometry.attributes;
   if(!cavity?.normalized||cavity.itemSize!==4||cavity.count!==position.count)
      throw Error('機件缺乏雙面遮光 '+m.name);
   let sum=0;
   for(let i=0;i<cavity.array.length;i+=2){
     if(cavity.array[i]<cavity.array[i+1])throw Error('近場與遠場可見度顛倒 '+m.name);
     sum+=cavity.array[i+1];
   }
   const mean=sum/(510*cavity.count);
   if(!(mean>.012&&mean<.98))throw Error('機件可見度異常 '+m.name+' '+mean);
   seen.add(m.geometry);
 });
 if(seen.size<7)throw Error('未能量測所有水輪和飛艇模型');
 const u=new T.Vector3(0,0,-1).cross(sun).normalize();
 const v=sun.clone().cross(u);
 const boundaries=[];
 for(const normal of [u,v]){
   const index=t=>Math.round(normal.dot(flight(t))/128);
   let last=index(0);
   for(let i=1;i<=54*60;i++){
     const current=index(i/60);
     if(current===last)continue;
     let a=(i-1)/60,b=i/60;
     for(let j=0;j<31;j++){
       const mid=(a+b)*.5;
       if(index(mid)===last)a=mid;
       else b=mid;
     }
     boundaries.push([(a+b)*.5,normal]);
     last=current;
   }
 }
 const update=light.update;
 window.fixedShot=(entry)=>{
   const [index,side]=entry,[t,n]=boundaries[index];
   light.update=eye=>{
     const anchor=eye.clone();
     anchor.position.addScaledVector(n,.0001*side);
     anchor.updateMatrixWorld(true);
     update(anchor);
   };
   try{
     const {data}=window.frame(t);
     const shift=light.uniforms.streetVP.value.elements.slice(12,14);
     return {data,t,shift};
   }finally{light.update=update}
 };
 return boundaries.map(x=>x[0]);
}"""

# 與橋下低飛相同的斜視角。只放均勻平面，關閉霧，保留實際的景深、接觸陰影與鏡頭。
PLANE = """async () => {
 const {THREE:T}=await import('./engine/three.js');
 const {layer,advance,light,post}=window.valley;
 const {camera,renderer}=layer;
 const water=new T.Mesh(new T.PlaneGeometry(15000,15000),new T.MeshBasicMaterial({color:0x919191}));
 water.rotation.x=-Math.PI/2;
 water.position.y=-48;
 const scene=new T.Scene();
 scene.add(water);
 const current=light.uniforms.mistOn.value;
 try{
   advance(27.74);
   light.uniforms.mistOn.value=0;
   renderer.setSize(864,486,false);
   post(renderer,scene,camera,864,486);
   return {data:renderer.domElement.toDataURL().split(',')[1]};
 }finally{
   water.geometry.dispose();
   water.material.dispose();
   light.uniforms.mistOn.value=current;
 }
}"""

def bands(image):
    # 二階差分移除鏡頭暗角的緩慢變化。只取河面中段，避免測到地平線。
    rows=image[310:462,174:690].mean(axis=(1,2))
    return np.abs(np.diff(rows,n=2)).max()

def rgb(frame):
    with Image.open(io.BytesIO(base64.b64decode(frame['data']))) as picture:
        return np.array(picture.convert('RGB'),np.int16)

async def inspect(args):
    meta = json.loads((REPO_ROOT/'videos/010-cloud-city/meta.json').read_text())
    async with render_page(gl_egl=args.gl_egl) as (page, server):
        errors=[]
        page.on('console',lambda msg:errors.append(msg.text[:2000]) if msg.type=='error' else None)
        page.on('pageerror',lambda error:errors.append(str(error)))
        setup = SETUP.replace('window.dispose=', 'window.valley=session.state;window.dispose=')
        await page.evaluate(setup, dict(meta=meta,width=args.width,board=False,mode='',sampleGrid=args.sample_grid))
        cuts=await page.evaluate(CROSSINGS)
        leaves=await page.evaluate('() => window.foliage')
        print(f'近樹使用 {sum(leaves[8:12]):,} 片松針簇、{sum(leaves[12:]):,} 片闊葉簇',flush=True)
        count,peak=await page.evaluate('() => [valley.light.lamps.count,valley.light.lamps.peak]')
        print(f'固定燈具 {count} 盞，每一格空間索引最多 {peak} 盞',flush=True)
        print(f'近景陰影共有 {len(cuts)} 次換區',flush=True)
        if not cuts:
            raise ValueError('航線沒有跨越陰影換區界線')
        pairs=[]
        for i in sorted(range(len(cuts)),key=lambda k:cuts[k]):
            a,b=[await page.evaluate('window.fixedShot',[i,side]) for side in (-1,1)]
            jump=np.linalg.norm(np.subtract(a['shift'],b['shift']))
            if abs(jump-.5)>.000001:
                raise RuntimeError(f'{i} 沒有更新靜態陰影 {jump}')
            diff=abs(rgb(a)-rgb(b)).astype(np.float32)
            med=diff.mean()
            changed=(diff.max(2)>4).mean()
            print(f'{cuts[i]:.6f}s　平均差 {med:.6f}　最大 {int(diff.max())}　變動超過四階 {changed:.6%}',flush=True)
            pairs.append([med,changed])
        ripple=bands(rgb(await page.evaluate(PLANE)))
        print(f'平面亮度沿列的最大二階差分 {ripple:.4f} 階',flush=True)
        if ripple>1.:
            raise ValueError('請檢查超取樣在平滑表面是否留下水平條紋')
        await page.evaluate('window.dispose()')
        if errors:
            raise RuntimeError(errors)
    error,area=np.max(pairs,axis=0)
    print(f'最大平均差 {error:.6f}，超過四階的最大比例 {area:.6%}',flush=True)
    if error>.05 or area>.002:
        raise ValueError('投影換區的變動過大')

if __name__=='__main__':
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument('--gl-egl',action='store_true')
    p.add_argument('--width',type=int,default=512)
    p.add_argument('--sample-grid',type=int,choices=[2,3,4],default=2)
    asyncio.run(inspect(p.parse_args()))
