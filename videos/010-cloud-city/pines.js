import { THREE as T } from '../../engine/three.js';
import { createPRNG } from '../../engine/core.js';
import { fbm,noise } from './erosion.js?v=1ad9f0be2a08';
import { air } from './daylight.js?v=1ad9f0be2a08';
import { flight } from './flight.js?v=1ad9f0be2a08';
import { roomForTree } from './karst.js?v=1ad9f0be2a08';
import { tide } from './layout.js?v=1ad9f0be2a08';
import { Block } from './masonry.js?v=1ad9f0be2a08';

const tau=2*Math.PI;
const metreSamples=Array.from({length:217},(_,i)=>flight(i/4));
function clearance(x,y,z) {
  let d=Infinity;
  for(const p of metreSamples) d=Math.min(d,(x-p.x)**2+(y-p.y)**2+(z-p.z)**2);
  return Math.sqrt(d);
}

// 一張圖譜內含五種迎風松、兩種闊葉樹與一簇矮松枝。葉層的亮度供日照和背光共用。
function leafBook(){
  const canvas=document.createElement('canvas'),size=448;
  canvas.width=size*4;canvas.height=size*2;
  const ctx=canvas.getContext('2d',{willReadFrequently:true});
  const r=createPRNG(7654);
  const line=(x,y,x1,y1,w,c)=>{
    ctx.lineWidth=w;ctx.strokeStyle=c;ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x1,y1);ctx.stroke();
  };
  function fan(x,y,w,h,b,wide){
    const n=wide?16:13;
    for(let step=0;step<3;step++){
      const c=Math.min(255,b+step*45);
      ctx.fillStyle=`rgb(${c},${c},${c})`;
      for(let j=0;j<n;j++){
        const a=(r()-.5)*2, dx=a*w;
        const dy=(r()-.5)*h*(1.12-a*a*.7)-h*.26*step;
        const s=(.06+r()*.15)*w*(1-step*.16);
        ctx.beginPath();ctx.ellipse(x+dx,y+dy,s*(wide?.76:1),s*(wide?.99:.61),r()-.5,0,tau);ctx.fill();
        for(let f=0;f<3;f++){
          const ax=x+dx+(r()-.5)*2.8*s,ay=y+dy+(r()-.5)*2.8*s;
          ctx.fillRect(ax,ay,.7+r()*2.2,.7+r()*3.6);
        }
      }
    }
  }
  for(let i=0;i<8;i++){
    ctx.save();ctx.translate((i%4)*size,Math.floor(i/4)*size);
    ctx.beginPath();ctx.rect(6,5,size-12,size-12);ctx.clip();
    const broad=i>=5;
    const drift=i<3?(r()-.5)*81:(r()-.5)*26;
    const height=i===7?67:392;
    const mid=(t)=>221+drift*t+4*Math.sin(i+t*11);
    if (i===7) {
      for(let j=0;j<94;j++) fan(80+r()*295,230+(r()-.5)*74,24+r()*38,20+r()*23,53+r()*85,true);
    }else{
      for(let j=0;j<35;j++){
        const u=j/35,y=443-height*u,x=mid(u);
        line(x,y,mid(u+1/35),y-13,2+(1-u)*9,'#544536');
        line(x-2,y,mid(u+1/35)-1,y-13,1,'#c0a57d');
      }
      for(let j=0;j<47;j++) {
        const t=.23+.762*(j+r())/47, f=1-t;
        const span=(broad?.38+.49*Math.sin((t-.16)*3.42):.16+.82*f**.66);
        const x=mid(t),y=443-height*t,dir=j%2?-1:1;
        const w=span*(r()*.58+.4)*(i<3?194:147);
        const lift=broad?25+61*r():(r()-.34)*46;
        const x1=x+dir*w,y1=y-lift;
        line(x,y,x+dir*w*.53,y-.3*lift+5,1+f*4,'#665f51');
        line(x+dir*w*.53,y-.3*lift+5,x1,y1,.84+f*2.3,'#695844');
        for(let k=0;k<5;k++){
          const u=.35+r()*.67;
          const b=25+65*r()+28*t;
          fan(x+dir*w*u,y-lift*u+(r()-.5)*16,(broad?29:14)+r()*w*.14,12+r()*(broad?31:15),b,broad);
        }
      }
      fan(mid(1),46,20,28,86,broad);
    }
    ctx.restore();
  }
  const map=new T.CanvasTexture(canvas);
  map.anisotropy=2;
  return map;
}

const pineVertex=/* glsl */`
varying vec3 land;
varying vec3 tint;
varying vec2 leafUV;
void main(){
  land=position;
  tint=color;
  leafUV=uv;
  gl_Position=projectionMatrix*viewMatrix*vec4(land,1.);
}
`;
const pineFragment=air+/* glsl */`
varying vec3 tint;
varying vec2 leafUV;
uniform sampler2D canopy;
void main() {
  vec4 frag=texture(canopy,leafUV);
  float a=smoothstep(.18,.54,frag.a);
  #ifdef FINE
    if(a<.05) discard;
  #else
    if(a<.46)discard;
    a=1.;
  #endif
  vec3 v=normalize(cameraPosition-land);
  float spot=shadow(land,vec3(0.,1.,0.))*cloudShade(land);
  float depth=frag.g;
  vec3 c=tint*(depth*.93+.14);
  vec3 day=vec3(.25,.34,.42)*(.5+.74*depth);
  float back=pow(sat(dot(-v,sun)),3.);
  vec3 lit=c*(day+vec3(1.2,.93,.42)*spot*(.15+1.6*depth*depth+back));
  lit+=vec3(.095,.080,.029)*depth*back*spot;
  lit=mix(lit,vec3(.25,.27,.25)*(.43+spot)*depth,clay);
  gl_FragColor=vec4(film(scatter(lit,land)),a);
}
`;
class Grove {
  constructor() {this.b=new Block();this.uv=[];}
  card(x,y,z,w,h,a,index,col,tilt=0) {
    const s=Math.sin(a)*w*.5,c=Math.cos(a)*w*.5;
    const b=this.b;
    b.quad([x-c,y,z+s],[x+c,y,z-s],[x+c+tilt,y+h,z-s],[x-c+tilt,y+h,z+s],col);
    const u=(index%4)*.25,v=1-Math.floor(index/4)*.5;
    this.uv.push(u,v-.5,u+.25,v-.5,u+.25,v,u,v);
  }
  plant(x,y,z,h,r,detail) {
    const species=r(),index=species<.65?Math.floor(r()*5):5+Math.floor(2*r());
    const f=.79+r()*.79;
    const col=(index<5?[.063,.155,.065]:[.161,.27,.074]).map((c,i)=>c*f*(i===0?.8+r()*.37:1));
    const w=h*(.68+.42*r()),yaw=(r()-.5)*2.07;
    if(species>.93) {col[0]*=1.73;col[1]*=.61;col[2]*=.55;}
    this.card(x,y-.082*h,z,w,h,yaw,index,col);
    if(detail!==0)this.card(x,y-.089*h,z,w*.87,h*.97,yaw+1.57,index,col);
  }
  add(parent,material) {
    if(!this.b.index.length)return;
    const mesh=this.b.mesh(material);
    mesh.geometry.setAttribute('uv',new T.Float32BufferAttribute(this.uv,2));
    parent.add(mesh);
  }
}

// 靠近機位處再加實體樹幹和分層斜生枝。樹冠之間保留空隙，飛過時可以透視林下。
function pine(trunks,grove,x,y,z,h,r) {
  const dir=tau*r(),lean=r()*.31;
  const f=.66+r()*.52;
  const col=[.086*f,.149*f,.071*f];
  const axis=u=>[x+h*lean*u*Math.sin(dir+u*.6),y+(u-.092)*h,z+h*lean*u*Math.cos(dir)];
  trunks.mode=8;
  for(let i=0;i<10;i++)trunks.beam(axis(i/10),axis((i+1)/10),h*(.033-.0029*i),h*(.033-.003*i),0x554030);
  for(let i=0;i<23;i++) {
    const u=.27+.74*i/23,w=(.36+.64*r())*h*(.08+.31*(1-u));
    const theta=dir+2.4*i, base=axis(u);
    const dx=Math.cos(theta)*w, dz=Math.sin(theta)*w;
    const h1=(r()-.3)*h*.08;
    const outer=[base[0]+dx,base[1]+h1,base[2]+dz];
    trunks.beam(base,outer,h*.009,h*.012,0x57493c);
    for(let k=0;k<3;k++) grove.card(outer[0]-dx*.135,outer[1]-.57*w,outer[2]-dz*.15,w*2.2,w*1.34,theta+k*2.1,7,col);
  }
}

export function forest(parcels,world,light,fine,gardens=[]) {
  const map=leafBook();
  const material=light.build(pineVertex,pineFragment,{uniforms:{...light.uniforms,canopy:{value:map}},vertexColors:true,
    alphaToCoverage:true,side:T.DoubleSide});
  const trees=new T.Group(),trunks=new Block();
  const pt=new T.Vector3(),tri=new T.Triangle(),normal=new T.Vector3();
  for(const {mesh,key,anchor} of parcels){
    const [cx,yTop,cz,rx,rz]=anchor;
    const close=clearance(cx,yTop,cz);
    if(close>1950)continue;
    const grove=new Grove();
    const {attributes:{position:pos},index:{array:index}}=mesh.geometry;
    const r=createPRNG(1003+key);
    const terrain=key<300;
    const density=(!fine?.52:1)*(close<360?.061:close<950?.031:.011);
    for(let i=0;i<index.length;i+=3) {
      tri.a.fromBufferAttribute(pos,index[i]);
      tri.b.fromBufferAttribute(pos,index[i+1]);
      tri.c.fromBufferAttribute(pos,index[i+2]);
      tri.getNormal(normal);
      if(normal.y<-.11 || tri.a.y<tide)continue;
      const slope=normal.y;
      const n=Math.min(35,Math.floor(tri.getArea()*density*(.074+1.02*Math.max(0,slope))*(terrain?1:key>=400?.85:.23)+r()));
      for(let j=0;j<n;j++){
        let s=r(),t=r();if(s+t>1){s=1-s;t=1-t;}
        pt.copy(tri.a).multiplyScalar(1-s-t).addScaledVector(tri.b,s).addScaledVector(tri.c,t);
        const {x,y,z}=pt;
        if(y<tide || y>940) continue;
        const moisture=fbm(.013*x+.003*y,.018*z,3);
        if(moisture+Math.max(0,slope)<-.23)continue;
        if(slope<.21&&moisture<.1&&noise(x*.07+y*.024,z*.05)<.28)continue;
        const h=(5.9+12.7*r()**2+1.4*noise(.25*x,.25*z))*(.6+.52*Math.max(0,slope))*(1+.19*moisture);
        const d=close<Math.max(rx,rz)*1.25+190 && Math.abs(x)<340?clearance(x,y,z):close;
        if(d<h+7||!roomForTree(x,y,z,h))continue;
        if(d<112&&h>9.4&&fine&&r()<.37)pine(trunks,grove,x,y,z,h,r);
        else grove.plant(x,y,z,h,r,d<418?1:0);
      }
    }
    grove.add(trees,material);
  }
  const lots=new Map(),r=createPRNG(931);
  for(const [x,y,z,radius] of gardens){
    const key=Math.floor(x/382)+' '+Math.floor(z/382);
    if(!lots.has(key))lots.set(key,new Grove());
    for(let i=0;i<Math.ceil(radius*(fine?.84:.51));i++){
      const ang=r()*tau,d=r()**.54*radius;
      const h=radius*(.59+r()*.53)+r()*4.1+2.2;
      if(clearance(x,y,z)>h+radius+4&&roomForTree(x,y,z,h+radius))lots.get(key).plant(x+d*Math.sin(ang),y,z+d*Math.cos(ang),h,r,1);
    }
  }
  for(const grove of lots.values())grove.add(trees,material);
  if(trunks.index.length)world.add(trunks.mesh(light.solid));
  trees.name='松林';
  return {trees,map};
}
