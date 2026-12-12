import { THREE as T } from '../../engine/three.js';
import { createPRNG } from '../../engine/core.js';
import { fbm,noise } from './erosion.js?v=b5144c09440d';
import { air } from './daylight.js?v=b5144c09440d';
import { flight } from './flight.js?v=b5144c09440d';
import { roomForTree } from './karst.js?v=b5144c09440d';
import { tide } from './layout.js?v=b5144c09440d';
import { Block } from './masonry.js?v=b5144c09440d';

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
    // 預留針葉末端與邊角，過濾後的相鄰圖塊亦不會切平樹冠。
    ctx.translate(224,443);
    ctx.scale(i===7?.946:broad?.712:.768,i===7?.978:broad?.805:.88);
    ctx.translate(-224,-443);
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
  #if defined(FINE) && !defined(SUPERSAMPLE)
    if(a<.05) discard;
  #else
    if(a<.46)discard;
    a=1.;
  #endif
  vec3 v=normalize(cameraPosition-land);
  float spot=shadow(land,vec3(0.,1.,0.))*cloudShade(land);
  // 在縮小後的邊緣恢復針葉亮度，避免透明的底色留下黑邊。
  float depth=clamp(frag.g/max(.41,.13+frag.a*.87),.087,.94);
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
    const w=h*(.903+.543*r()),yaw=(r()-.5)*2.91;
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
  const dir=tau*r(),lean=.084+r()*.259;
  const f=.66+r()*.52,bend=.3+r()*.92;
  const axis=u=>[x+h*lean*(u*Math.sin(dir+u*bend)+.032*Math.sin(u*12)),y+(u-.103)*h,
    z+h*lean*(u*Math.cos(dir+u*bend)+.043*Math.cos(u*13))];
  trunks.mode=8;
  const cell=(a,b,w,c=0x604632)=>trunks.beam(a,b,h*w,h*w*1.2,c);
  for(let i=0;i<11;i++)cell(axis(i/11),axis((i+1)/11),.041-.0033*i,0x49382b);
  // 主枝向遠處探出再上挑。末梢分叉成錯落的扁平葉盤，空隙露出細枝。
  const side=r()>.47?-1:1,n=11+Math.floor(5*r());
  for(let i=0;i<n;i++) {
    const u=.31+.689*(i+.37*r())/n,angle=dir+side*i*2.394+r()*.49;
    const w=h*(.61+.38*r())*(.105+.326*(1-u));
    const base=axis(u),drop=(r()-.73)*.126*h;
    const p=(s,a,dh)=>[base[0]+w*Math.cos(a)*s,base[1]+drop*s+dh,base[2]+w*Math.sin(a)*s];
    const join=p(.506,angle,-.029*h),tip=p(.971,angle+.137,.074*h);
    cell(base,join,.018-.007*u);
    cell(join,tip,.0097);
    for(let j=0;j<4;j++){
      const a=angle+(j-1.5)*.35,L=.553+.42*r();
      const q=p(L,a,(.02+.109*r())*h);
      const length=w*(.59+.38*r());
      if(j<3)cell(join,q,.0054);
      const k=f*(.74+.34*u)*(.77+.37*r());
      const col=[.063*k,.151*k,.058*k];
      for(let l=0;l<2;l++)grove.card(q[0],q[1]-length*.403,q[2],length*1.22,length*.91,a+l*1.52,7,col,.073*length);
    }
  }
}

export function forest(parcels,world,light,fine,gardens=[],grid=0) {
  const map=leafBook();
  const material=light.build(pineVertex,pineFragment,{uniforms:{...light.uniforms,canopy:{value:map}},vertexColors:true,
    defines:grid?{...light.defines,SUPERSAMPLE:1}:light.defines,
    alphaToCoverage:fine&&!grid,side:T.DoubleSide});
  const trees=new T.Group(),wood=[];
  const pt=new T.Vector3(),tri=new T.Triangle(),normal=new T.Vector3();
  for(const {mesh,key,anchor} of parcels){
    const [cx,yTop,cz,rx,rz]=anchor;
    const close=clearance(cx,yTop,cz);
    if(close>1950)continue;
    const grove=new Grove(),trunks=new Block();
    const {attributes:{position:pos},index:{array:index}}=mesh.geometry;
    const r=createPRNG(1003+key);
    const terrain=key<300;
    const density=(!fine?.51:1)*(close<360?.043:close<950?.0247:.0081);
    for(let i=0;i<index.length;i+=3) {
      tri.a.fromBufferAttribute(pos,index[i]);
      tri.b.fromBufferAttribute(pos,index[i+1]);
      tri.c.fromBufferAttribute(pos,index[i+2]);
      tri.getNormal(normal);
      if(normal.y<.064 || tri.a.y<tide)continue;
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
        const h=(4.9+13.8*r()**2+1.4*noise(.25*x,.25*z))*(.491+.648*slope)*(1+.19*moisture);
        const d=close<Math.max(rx,rz)*1.25+190 && Math.abs(x)<340?clearance(x,y,z):close;
        if(d<h+7||!roomForTree(x,y,z,h))continue;
        if(d<122&&h>8.21&&fine&&r()<.55)pine(trunks,grove,x,y,z,h,r);
        else if(slope<.287){
          const hue=r();
          const col=[.057+hue*.097,.173+hue*.041,.056];
          for(let k=0;k<3;k++){
            const spread=h*(1.391-.163*k);
            const rise=h*(.73+r()*.674);
            const ux=x+h*.147*k*normal.x,uz=z+h*.139*k*normal.z;
            grove.card(ux,y-h*(.278+.105*k),uz,spread,rise,1.047*k+moisture,7,col,h*.297*normal.x);
          }
        }else grove.plant(x,y,z,h,r,d<620?1:0);
      }
    }
    grove.add(trees,material);
    if(trunks.index.length){
      const mesh=trunks.mesh(light.solid);mesh.name='近景松木';world.add(mesh);wood.push(mesh);
    }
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
  trees.name='松林';
  return {trees,map,trunks:wood};
}
