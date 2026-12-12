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

export function riverCheck(field,pours,moving) {
  const lanes=traffic;
  // 驗證每條模型的外廓。橫搖最多 .031 弧度，俯仰最多 .019，沿用動畫的 YXZ 旋轉順序。
  for(const [i,lane] of lanes.entries()){
    const deck=moving.getObjectByName('河船 '+i);
    const pos=deck.geometry.attributes.position;
    const {w,d,low,high}=envelope(lane,26),scale=deck.scale.x;
    for(let j=0;j<pos.count;j++){
      const x=Math.abs(pos.getX(j))*scale,y=pos.getY(j)*scale,z=Math.abs(pos.getZ(j))*scale;
      const dy=.031*x+.019*z+.00067*Math.abs(y)+.108;
      if(x+.031*Math.abs(y)>w||z+.019*(Math.abs(y)+.031*x)>d||tide+y+dy>high||tide+y-dy<low){
        throw Error('河船 '+i+' 超出預留的船身與桅頂範圍');
      }
    }
  }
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
