import {THREE as T} from '../engine/three.js';
import {tide} from '../videos/010-cloud-city/layout.js';
import {length} from '../videos/010-cloud-city/flight.js';
import {traffic,riverPosition} from '../videos/010-cloud-city/shipping.js';

export function obstacles(groups){
  // 河道附近只留下會碰到船身、船樓或桅杆的面。保留整面三角形，不能只看三個頂點。
  const bounds=new T.Box3(new T.Vector3(-66,tide-6,-969),new T.Vector3(305,tide+32,-91));
  const box=new T.Box3(),q=new T.Vector3(),world=new T.Matrix4(),out=[];
  const visit=(mesh,matrix)=>{
    const g=mesh.geometry;
    if(!g.boundingBox)g.computeBoundingBox();
    if(!bounds.intersectsBox(box.copy(g.boundingBox).applyMatrix4(matrix)))return;
    const points=[],indices=g.index.array,position=g.attributes.position;
    const v=new Float32Array(position.count*3);
    for(let i=0;i<position.count;i++){
      q.fromBufferAttribute(position,i).applyMatrix4(matrix).toArray(v,i*3);
    }
    for(let i=0;i<indices.length;i+=3){
      const a=3*indices[i],b=3*indices[i+1],c=3*indices[i+2];
      if(Math.min(v[a+1],v[b+1],v[c+1])>bounds.max.y||Math.max(v[a+1],v[b+1],v[c+1])<bounds.min.y)continue;
      if(Math.min(v[a],v[b],v[c])>bounds.max.x||Math.max(v[a],v[b],v[c])<bounds.min.x)continue;
      if(Math.min(v[a+2],v[b+2],v[c+2])>bounds.max.z||Math.max(v[a+2],v[b+2],v[c+2])<bounds.min.z)continue;
      for(const j of [a,b,c])points.push(v[j],v[j+1],v[j+2]);
    }
    if(points.length)out.push([mesh.name||mesh.parent?.name||'未命名',points]);
  };
  for(const group of groups){
    group.updateMatrixWorld(true);
    group.traverseVisible(mesh=>{
      if(!mesh.isMesh||mesh.material.transparent||!mesh.geometry.index)return;
      if(mesh.isInstancedMesh){
        for(let i=0;i<mesh.count;i++){
          mesh.getMatrixAt(i,world);visit(mesh,world.premultiply(mesh.matrixWorld));
        }
      }else visit(mesh,mesh.matrixWorld);
    });
  }
  return out;
}

// 以船艙、桅杆、張帆和側傾的外廓估算。回傳船舷兩側及船頭尾方向上最大的分離量。
// 正值給出安全距離的下限。零或負值時，兩個包圍矩形可能相交。
function box(x,z,a,w,d){
  return {x,z,c:Math.cos(a),s:Math.sin(a),w,d};
}
function gap(u,v){
  const x=u.x-v.x,z=u.z-v.z;
  const c=Math.abs(u.c*v.c+u.s*v.s),s=Math.abs(u.c*v.s-u.s*v.c);
  return Math.max(Math.abs(x*u.c-z*u.s)-u.w-v.w*c-v.d*s,
    Math.abs(x*u.s+z*u.c)-u.d-v.d*c-v.w*s,
    Math.abs(x*v.c-z*v.s)-v.w-u.w*c-u.d*s,
    Math.abs(x*v.s+z*v.c)-v.d-u.d*c-u.w*s);
}

function envelope(lane,t,sweep=false){
  const [,,a,speed,l,sail]=lane,k=l/30;
  const [x,z]=riverPosition(lane,t);
  const hull=box(x,z,a,(sail?8.27:4.96)*k,
    15.86*k+(sweep?length*.5*speed:0));
  hull.low=tide-2.24*k-.13;
  hull.high=tide+(sail?24.97:10.17)*k+.13;
  return hull;
}

function jet({x,y,z,width,a,speed,down,layers,wild},high){
  const s=Math.sin(a),c=Math.cos(a);
  const time=h=>(Math.sqrt(down*down+19.62*Math.max(0,h))-down)/9.81;
  const advance=t=>t*speed/(1+.052*t);
  const front=advance(time(y-tide)),tail=advance(time(y-high));
  const lo=tail*(1-.057*(layers-1))-(layers-1)-3.86-5.7*wild;
  const hi=front+3.86+5.7*wild;
  const h=.5*(hi+lo),u=width*.108;
  return box(x+s*h+c*u,z+c*h-s*u,a,width*.763+1.64,(hi-lo)*.5);
}

export function checkLane(field,pours,lane,pad=6){
  const route=envelope(lane,length*.5,true);
  const {x,z,s,c,w,d,low,high}=route;
  const spanX=w*Math.abs(c)+d*Math.abs(s)+2*pad,spanZ=w*Math.abs(s)+d*Math.abs(c)+2*pad;
  if(x-spanX< -66||x+spanX>305||z-spanZ< -969||z+spanZ> -91||low<tide-6||high>tide+32)
    throw Error('航道超出河谷檢查範圍');
  const hits=[];
  const swept=new T.Box3(new T.Vector3(-w-pad,low,-d-pad),new T.Vector3(w+pad,high,d+pad));
  const triangle=new T.Triangle();
  function local(p,v,k){
    const u=v[k]-x,h=v[k+2]-z;
    p.set(u*c-h*s,v[k+1],u*s+h*c);
  }
  for(const [name,v] of field){
    for(let i=0;i<v.length;i+=9){
      if(Math.min(v[i+1],v[i+4],v[i+7])>high||Math.max(v[i+1],v[i+4],v[i+7])<low)continue;
      local(triangle.a,v,i);local(triangle.b,v,i+3);local(triangle.c,v,i+6);
      if(swept.intersectsTriangle(triangle)){hits.push(name);break;}
    }
  }
  let water=Infinity,fall=-1;
  for(const [i,stream] of pours.entries()){
    if(stream.bottom>high)continue;
    const dist=gap(route,jet(stream,high));
    if(dist<water){water=dist;fall=i}
  }
  return {hits,water,fall};
}

// 連同最上端的桅桁和隨風鼓起的布面量測。橫搖不超過 .031，俯仰不超過 .019 弧度。
// 船艙、索具和帆面共用船的局部座標，依 YXZ 旋轉順序取直立狀態的最大偏移量。
function hullLimits(i) {
  const lane=traffic[i],k=lane[4]/30;
  const {w,d,low,high}=envelope(lane,26);
  return (p,j)=>{
    const x=Math.abs(p.getX(j))*k,y=p.getY(j)*k,z=Math.abs(p.getZ(j))*k;
    const dy=.031*x+.019*z+.00067*Math.abs(y)+.108;
    if(!(x+.031*Math.abs(y)<=w&&z+.019*(Math.abs(y)+.031*x)<=d&&tide+y+dy<=high&&tide+y-dy>=low)){
      throw Error('河船 '+i+' 超出預留的船身與桅頂範圍 '+[x,y,z]);
    }
  };
}

export function sailCheck(moving){
  const testers=[],stats={panels:0,travel:0,speed:0,min:1,max:1};
  const p=new T.Vector3(),q=new T.Vector3();
  for(const [number,lane] of traffic.entries()){
    const deck=moving.getObjectByName('河船 '+number);
    const inspect=hullLimits(number);
    deck.traverse(m=>{
      if(!m.isMesh||m.material.transparent)return;
      if(m!==deck&&!m.matrix.equals(new T.Matrix4()))throw Error('檢查河船索具的參考座標');
      const pos=m.geometry.attributes.position;
      if(!(pos.usage===T.DynamicDrawUsage)){
        for(let i=0;i<pos.count;i++)inspect(pos,i);
        return;
      }
      const width=pos.count===12*39*8?39:17;
      const height=width===39?8:4;
      if(!lane[5]||pos.count!==12*width*height||m.name!=='雙桅魚骨帆')throw Error('檢查帆船的十二幅帆布');
      const rest=pos.clone(),previous=pos.array.slice(),edges=[],pins=[];
      // 兩端的支點由橫桁決定，沿每條經線內插兩端高度，取得未受風時的裁片。
      for(let base=0;base<pos.count;base+=width*height){
        stats.panels++;
        for(let x=0;x<width;x++){
          const a=base+x,b=a+(height-1)*width;
          pins.push(a,b);
          for(let y=1;y<height-1;y++){
            p.fromBufferAttribute(pos,a).lerp(q.fromBufferAttribute(pos,b),y/(height-1));
            rest.setXYZ(a+y*width,p.x,p.y,p.z);
          }
        }
        for(let j=0;j<height;j++)for(let i=0;i<width;i++){
          const a=base+j*width+i;
          function add(b){edges.push(a,b,1/p.fromBufferAttribute(rest,a).distanceToSquared(q.fromBufferAttribute(rest,b)))}
          if(i+1<width)add(a+1);
          if(j+1<height)add(a+width);
          if(i+1<width&&j+1<height)add(a+width+1);
        }
      }
      const list=new Float64Array(edges);
      testers.push(frame=>{
        for(const i of pins)if(!p.fromBufferAttribute(pos,i).equals(q.fromBufferAttribute(rest,i))){
          throw Error('河船 '+number+' 的帆面脫離橫桁');
        }
        for(let i=0;i<pos.count;i++){
          inspect(pos,i);
          p.fromBufferAttribute(pos,i);
          if(!m.geometry.boundingSphere.containsPoint(p))throw Error('帆面超出繪製範圍');
          stats.travel=Math.max(stats.travel,p.distanceToSquared(q.fromBufferAttribute(rest,i)));
          if(frame)stats.speed=Math.max(stats.speed,p.distanceToSquared(q.fromArray(previous,3*i)));
        }
        previous.set(pos.array);
        for(let j=0;j<list.length;j+=3){
          const ratio=p.fromBufferAttribute(pos,list[j]).distanceToSquared(q.fromBufferAttribute(pos,list[j+1]))*list[j+2];
          stats.min=Math.min(stats.min,ratio);
          stats.max=Math.max(stats.max,ratio);
        }
      });
    });
  }
  const sample=frame=>{for(const test of testers)test(frame)};
  const result=()=>({panels:stats.panels,travel:Math.sqrt(stats.travel),speed:60*Math.sqrt(stats.speed),
    min:Math.sqrt(stats.min),max:Math.sqrt(stats.max)});
  return {sample,result};
}

export function riverCheck(field,pours) {
  const lanes=traffic;
  let distance=Infinity,pair=[],time=0;
  const checks=lanes.map(r=>checkLane(field,pours,r));
  for(let i=0;i<=length*60;i++){
    const ships=lanes.map(r=>envelope(r,i/60));
    for(let a=1;a<ships.length;a++)for(let b=0;b<a;b++){
      const d=gap(ships[a],ships[b]);
      if(d<distance){distance=d;time=i/60;pair=[b,a];}
    }
  }
  return {checks,distance,pair,time};
}
