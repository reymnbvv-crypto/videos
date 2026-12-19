// 算圖前只切一次。每個封閉凸體保留紋理座標，斷面在自己的局部座標排 UV。
// 以平面兩側的位元組合合批，讓窗框、玻璃、樓板和室內陳設依附同一塊量體。
import { THREE as T } from '../../engine/three.js';
import { Model, V, swatch } from './model.js?v=26b90a1fd3ef';
import { M } from './materials.js?v=26b90a1fd3ef';

const eps=1e-6, {abs,atan2}=Math;
export function plane(a,b,c,d,order=1,base=0xbcd3da,grain=M.slab,scale=4) {
  const n=new V(a,b,c).normalize();
  const x=new V(abs(n.x)<.95?1:0,0,abs(n.x)<.95?0:1);
  x.addScaledVector(n,-x.dot(n)).normalize();
  const y=n.clone().cross(x);
  return {
    distance:q=>a*q[0]+b*q[1]+c*q[2]-d,
    n,x,y,scale,tint:swatch(base,grain,.2,order),
  };
}
export const slope=(height,dx,dz=0,...opts)=>plane(-dx,1,-dz,height,...opts);
const blend=(a,b,u)=>a.map((q,i)=>q+(b[i]-q)*u);

function halve(faces,p){
  let lo=false,hi=false;
  check:for(const f of faces)for(const v of f.v) {
    const d=p.distance(v);
    if(d>eps) hi=true;
    else if(d< -eps) lo=true;
    if(hi&&lo) break check;
  }
  if(!hi) return [faces,null];
  if(!lo) return [null,faces];
  const chunks=[[],[]], rim=[];
  function join(pt) {
    const v=new V().fromArray(pt);
    if(!rim.some(q=>v.distanceToSquared(q)<eps*eps))rim.push(v);
  }
  for(const face of faces){
    const pieces=[[],[]], vertices=face.v;
    let a=vertices.at(-1), u=p.distance(a);
    for(const b of vertices){
      const d=p.distance(b);
      if((u< -eps&&d>eps)||(u>eps&&d< -eps)){
        const mid=blend(a,b,u/(u-d));
        pieces[0].push(mid); pieces[1].push(mid); join(mid);
      }
      if(d<=eps)pieces[0].push(b);
      if(d>=-eps)pieces[1].push(b);
      if(abs(d)<=eps)join(b);
      a=b; u=d;
    }
    pieces.forEach((v,i)=>{
      if(v.length>=3)chunks[i].push({v,n:face.n,tint:face.tint});
    });
  }
  if(rim.length>=3){
    const center=rim.reduce((q,v)=>q.add(v),new V()).multiplyScalar(1/rim.length);
    const cx=center.dot(p.x), cy=center.dot(p.y);
    const points=rim.map(v=>{
      const x=v.dot(p.x),y=v.dot(p.y);
      return {v:[v.x,v.y,v.z,x/p.scale,y/p.scale],a:atan2(y-cy,x-cx)};
    });
    const v=points.sort((a,b)=>a.a-b.a).map(pt=>pt.v);
    chunks[0].push({v,n:p.n.toArray(),tint:p.tint});
    chunks[1].push({v:v.slice().reverse(),n:p.n.clone().negate().toArray(),tint:p.tint});
  }
  return chunks;
}

export class Cuts extends Model {
  constructor(planes){
    super();
    this.planes=planes; this.chunks=new Map();
  }
  solid(faces) {
    const split=(fs,k,id)=>{
      if(!fs)return;
      if(k===this.planes.length) {
        if(!this.chunks.has(id))this.chunks.set(id,new Model());
        this.chunks.get(id).solid(fs);
        return;
      }
      const [below,above]=halve(fs,this.planes[k]);
      split(below,k+1,id);
      split(above,k+1,id|(1<<k));
    };
    split(faces,0,0);
  }
  finish(material){
    const group=new T.Group();
    const boxes=new Map();
    for(const [id,b] of this.chunks) {
      const center=new T.Box3().setFromArray(b.positions).getCenter(new V());
      const rest=new T.Float32BufferAttribute(b.positions,3);
      const piece=b.finish(material,center);
      piece.geometry.setAttribute('rest',rest);
      piece.userData={id,center};
      boxes.set(id,piece);
      group.add(piece);
    }
    group.part=id=>boxes.get(id);
    return group;
  }
}
export function transform(piece,x=0,y=0,z=0,rx=0,ry=0,rz=0){
  if(!piece)return;
  piece.rotation.set(rx,ry,rz);
  piece.position.set(x,y,z).add(piece.userData.center);
}
export function moved(piece,point) {
  if(!piece)return point;
  return new V(...point).sub(piece.userData.center).applyQuaternion(piece.quaternion).add(piece.position).toArray();
}
