import { THREE as T } from '../../engine/three.js';

// 靜態構件按地區合批，讓視錐剔除以一棟建築或一座山為單位。頂點保留材質號與局部遮光。
const sides=[[0,3,2,1],[4,5,6,7],[0,1,5,4],[2,3,7,6],[0,4,7,3],[1,2,6,5]];
const colourCache=new Map();
export function pigment(c) {
  if (Array.isArray(c)) return c;
  if (!colourCache.has(c)) {
    const col = new T.Color(c);
    colourCache.set(c,[col.r,col.g,col.b]);
  }
  return colourCache.get(c);
}
export function value(color,k) { return pigment(color).map(x=>x*k); }
export class Block {
  constructor() {
    this.xyz=[]; this.rgb=[]; this.mat=[]; this.index=[];
    this.mode=0;
  }
  vertex(p,c,kind=this.mode) {
    const n=this.xyz.length/3;
    this.xyz.push(p[0],p[1],p[2]);
    const [r,g,b]=pigment(c);
    this.rgb.push(r,g,b);
    this.mat.push(kind);
    return n;
  }
  quad(a,b,c,d,color) {
    const i=this.vertex(a,color);
    this.vertex(b,color); this.vertex(c,color); this.vertex(d,color);
    this.index.push(i,i+1,i+2,i,i+2,i+3);
  }
  // 上、下底為同心矩形，點順序從後方左下開始，朝 +Z 為正面。
  box(x,y,z,w,h,d,color,angle=0,topWidth=w,topDepth=d) {
    const a=Math.cos(angle), b=Math.sin(angle);
    const at=(i,j,k)=>{
      const u=.5*i*(j>0?topWidth:w), v=.5*k*(j>0?topDepth:d);
      return [x+a*u+b*v,y+j*h*.5,z+a*v-b*u];
    };
    const p=[at(-1,-1,-1),at(1,-1,-1),at(1,1,-1),at(-1,1,-1),
      at(-1,-1,1),at(1,-1,1),at(1,1,1),at(-1,1,1)];
    for(const [i,j,k,l] of sides) this.quad(p[i],p[j],p[k],p[l],color);
  }
  beam(start,end,w,d,color) {
    const u=new T.Vector3().fromArray(start), v=new T.Vector3().fromArray(end);
    const m=v.clone().sub(u).normalize();
    if (m.lengthSq()<.5) return;
    const r=m.clone().cross(Math.abs(m.z)<.98?new T.Vector3(0,0,1):new T.Vector3(1,0,0)).normalize();
    const s=r.clone().cross(m).multiplyScalar(.5*d);
    r.multiplyScalar(.5*w);
    const at=(i,j,k)=>(j>0?v:u).clone().addScaledVector(r,i).addScaledVector(s,k).toArray();
    const p=[at(-1,-1,-1),at(1,-1,-1),at(1,1,-1),at(-1,1,-1),
      at(-1,-1,1),at(1,-1,1),at(1,1,1),at(-1,1,1)];
    for(const [i,j,k,l] of sides) this.quad(p[i],p[j],p[k],p[l],color);
  }
  // 點陣沿 i 增加方向交叉 j 增加方向得到外法線，以 flip 反轉。
  grid(nx,ny,point,color,flip=false,wrap=false) {
    const first=this.xyz.length/3, w=nx+(wrap?0:1);
    const constant=typeof color!=='function';
    for(let iy=0;iy<=ny;iy++) for(let ix=0;ix<w;ix++) {
      const u=ix/nx,v=iy/ny,p=point(u,v,ix,iy);
      this.vertex(p,constant?color:color(u,v,p,ix,iy));
    }
    for(let y=0;y<ny;y++) for(let x=0;x<nx;x++) {
      const a=first+y*w+x,b=first+y*w+(x+1)%w;
      if(flip) this.index.push(a,b+w,b,a,a+w,b+w);
      else this.index.push(a,b,b+w,a,b+w,a+w);
    }
  }
  // 旋轉體剖面從下往上，半徑與高度組成一對。
  turn(x,y,z,profile,n,color,a0=0,stretch=1) {
    this.grid(n,profile.length-1,(u,v,i,j)=>{
      const [r,h]=profile[j],a=a0+Math.PI*2*u;
      return [x+r*Math.sin(a),y+h,z+r*Math.cos(a)*stretch];
    },color,false,true);
  }
  mesh(material) {
    const g=new T.BufferGeometry();
    g.setAttribute('position',new T.Float32BufferAttribute(this.xyz,3));
    g.setAttribute('color',new T.Float32BufferAttribute(this.rgb,3));
    g.setAttribute('kind',new T.Float32BufferAttribute(this.mat,1));
    g.setIndex(this.index);
    g.computeVertexNormals();
    g.computeBoundingSphere();
    return new T.Mesh(g,material);
  }
}
