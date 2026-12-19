// 場景單位為公尺。每一個封閉件由多個帶 UV 的凸面組成，可在合批以前切開。
import { THREE as T } from '../../engine/three.js';
import { TAU } from './ink.js?v=4b36f9546f4d';
export const V=T.Vector3;

const { sin,cos,abs }=Math;
export const swatch=(rgb,material=0,light=0,cut=0)=>[rgb,material,light,cut];

export function patch(v,tint,normal) {
  const [a,b,c]=v;
  const n=normal??new V().fromArray(b).sub(new V().fromArray(a))
    .cross(new V().fromArray(c).sub(new V().fromArray(a))).normalize().toArray();
  return {v,n,tint:typeof tint==='number'?[tint,0,0,0]:tint};
}

export class Model {
  constructor() {
    this.positions=[]; this.normals=[]; this.uv=[];
    this.coat=[]; this.marks=[]; this.indices=[];
  }
  face({v,n,tint}) {
    if(v.length<3) return;
    const [rgb,m=0,l=0,g=0]=tint, offset=this.positions.length/3;
    const r=(rgb>>16)/255,b=(rgb&255)/255,a=((rgb>>8)&255)/255;
    for(let i=0;i<v.length;i++){
      const [x,y,z,u=0,w=0]=v[i];
      this.positions.push(x,y,z); this.normals.push(...n);
      this.uv.push(u,w); this.coat.push(r,a,b,m); this.marks.push(l,g);
      if(i>1) this.indices.push(offset,offset+i-1,offset+i);
    }
  }
  solid(faces) { for(const f of faces) this.face(f); }
  // 頂點從左下起逆時針。u, v 為材質重複次數，o, p 為材質偏移。
  quad(a,b,c,d,tint,u=1,v=1,o=0,p=0) {
    this.face(patch([[...a,o,p+v],[...b,o+u,p+v],[...c,o+u,p],[...d,o,p]],tint));
  }
  box(x,y,z,w,h,d,tint,u=1,v=1,side=tint,top=tint,depthUV=u*d/w,o=0,p=0) {
    const l=x-w/2,r=x+w/2,b=y-h/2,t=y+h/2,f=z+d/2,k=z-d/2;
    const span=(a,b,c,d,color,du,dv,n)=>patch(
      [[...a,o,p+dv],[...b,o+du,p+dv],[...c,o+du,p],[...d,o,p]],color,n);
    this.solid([
      span([l,b,f],[r,b,f],[r,t,f],[l,t,f],tint,u,v,[0,0,1]),
      span([r,b,k],[l,b,k],[l,t,k],[r,t,k],tint,u,v,[0,0,-1]),
      span([l,b,k],[l,b,f],[l,t,f],[l,t,k],side,depthUV,v,[-1,0,0]),
      span([r,b,f],[r,b,k],[r,t,k],[r,t,f],side,depthUV,v,[1,0,0]),
      span([l,t,f],[r,t,f],[r,t,k],[l,t,k],top,u,depthUV,[0,1,0]),
      span([l,b,k],[r,b,k],[r,b,f],[l,b,f],top,u,depthUV,[0,-1,0]),
    ]);
  }
  // 沿兩端之間的軸建立正多邊柱體，也可製作兩端半徑不同的錐台。
  rod(a,b,r,color,count=8,R=r,repeat=1,high=1) {
    const A=new V(...a), B=new V(...b), axis=B.clone().sub(A).normalize();
    const x=new V(abs(axis.y)>.96?1:0,abs(axis.y)>.96?0:1,0).cross(axis).normalize();
    const z=axis.clone().cross(x);
    const side=[], bot=[], top=[];
    for(let i=0;i<=count;i++) {
      const u=i/count,angle=TAU*u;
      const N=x.clone().multiplyScalar(cos(angle)).addScaledVector(z,sin(angle));
      const lo=A.clone().addScaledVector(N,r).toArray(), hi=B.clone().addScaledVector(N,R).toArray();
      bot.push([...lo,repeat*u,high]); top.push([...hi,repeat*u,0]);
      if(i>0) side.push(patch([bot[i-1],bot[i],top[i],top[i-1]],color));
    }
    function cap(v) {
      return v.slice(0,count).map(([x,y,z],i)=>[x,y,z,.5+.5*cos(TAU*i/count),.5+.5*sin(TAU*i/count)]);
    }
    this.solid([...side,patch(cap(top),color,axis.toArray()),patch(cap(bot).reverse(),color,axis.negate().toArray())]);
  }
  // 空心圓筒拆為凸的弧段。每段各有雙層壁與端面，剖切時只封金屬的厚度。
  shell(y,r,h,thickness,outer,inner,steps=56,repeat=6) {
    const point=(a,d,H,u,v)=>[d*cos(a),H,d*sin(a),u,v];
    for(let i=0;i<steps;i++){
      const a=TAU*i/steps,b=TAU*(i+1)/steps;
      const u=repeat*i/steps,v=repeat*(i+1)/steps;
      const A=point(a,r,y,u,1),B=point(b,r,y,v,1);
      const C=point(b,r,y+h,v,0),D=point(a,r,y+h,u,0);
      const R=r-thickness;
      const E=point(a,R,y,u,1),F=point(b,R,y,v,1);
      const G=point(b,R,y+h,v,0),K=point(a,R,y+h,u,0);
      this.solid([
        patch([A,D,C,B],outer),patch([E,F,G,K],inner),
        patch([A,B,F,E],outer),patch([D,K,G,C],outer),
        patch([A,E,K,D],inner),patch([B,C,G,F],inner),
      ]);
    }
  }
  post(x,y,z,r,h,color,n=8,R=r,repeat=1,high=1) {
    this.rod([x,y,z],[x,y+h,z],r,color,n,R,repeat,high);
  }
  finish(material,origin=null) {
    const geo=new T.BufferGeometry();
    for(const [name,data,size] of [['position',this.positions,3],['normal',this.normals,3],['uv',this.uv,2],
      ['coat',this.coat,4],['marks',this.marks,2]]) {
      geo.setAttribute(name,new T.Float32BufferAttribute(data,size));
    }
    geo.setIndex(this.indices);
    const mesh=new T.Mesh(geo,material);
    if(origin) {
      geo.translate(-origin.x,-origin.y,-origin.z);
      mesh.position.copy(origin);
    }
    this.positions=this.normals=this.uv=this.coat=this.marks=this.indices=null;
    return mesh;
  }
}

export function place(camera,eye,target,fov,roll=0) {
  camera.position.fromArray(eye);
  camera.lookAt(...target);
  camera.rotateZ(roll);
  if(camera.fov!==fov) { camera.fov=fov; camera.updateProjectionMatrix(); }
  camera.updateMatrixWorld(true);
}
export function screen(camera,x,y,z) {
  const v=new V(x,y,z).project(camera);
  return [960*(1+v.x),540*(1-v.y),v.z<1&&v.z>-1];
}
