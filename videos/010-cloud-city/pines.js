import { THREE as T } from '../../engine/three.js';
import { createPRNG } from '../../engine/core.js';
import { fbm,noise } from './erosion.js?v=cf48d3437245';
import { air } from './daylight.js?v=cf48d3437245';
import { routePoint } from './flight.js?v=cf48d3437245';
import { roomForTree } from './karst.js?v=cf48d3437245';
import { tide } from './layout.js?v=cf48d3437245';
import { Block } from './masonry.js?v=cf48d3437245';

const tau=2*Math.PI;
const metreSamples=Array.from({length:217},(_,i)=>routePoint(i/4));
function clearance(x,y,z) {
  let d=Infinity;
  for(const p of metreSamples) d=Math.min(d,(x-p.x)**2+(y-p.y)**2+(z-p.z)**2);
  return Math.sqrt(d);
}

// 依整條航線判斷一棵樹可能佔的畫面高度。一次選定，飛行時不更換枝幹。
const sight=metreSamples.map(p=>{
  const rad=Math.PI/180;
  const m=new T.Matrix4().makeRotationFromEuler(new T.Euler(p.pitch*rad,-p.yaw*rad,p.bank*rad,'YXZ'));
  const ratio=Math.tan(.5*p.fov*rad);
  return {x:p.x,y:p.y,z:p.z,ratio,e:m.elements};
});
function crownPixels(x,y,z,h){
  let size=0;
  for(const p of sight) {
    const dz=z-p.z,dx=x-p.x,dy=y+h*.53-p.y;
    const dist=dx*dx+dz*dz+dy*dy;
    if(dist>h*h*610||dist>402*402)continue;
    const e=p.e;
    const depth=-(dx*e[8]+dy*e[9]+dz*e[10]);
    if(depth<1)continue;
    const half=depth*p.ratio;
    if(Math.abs(dx*e[0]+dy*e[1]+dz*e[2])>half*1.89+h*.72+6)continue;
    if(Math.abs(dx*e[4]+dy*e[5]+dz*e[6])>half*1.08+h*.68+5)continue;
    size=Math.max(size,540*h/half);
  }
  return size;
}

// 松針簇從一節細枝向外扇形展開。四種疏密、長短和偏斜分開畫出，皆以方格中央接枝。
function needles(ctx,size,slot) {
  const r=createPRNG(76119+slot);
  ctx.save();ctx.translate(size*(slot+.5),size*2.5);
  ctx.scale(.89,.86);
  const shift=slot===2?-.32:slot===1?.18:0;
  const arch=[56,83,58,92][slot],length=[179,162,174,133][slot];
  const needleBatch=(dark,bright)=>{
    ctx.strokeStyle='rgb('+bright+','+bright+','+bright+')';
    ctx.lineWidth=dark;ctx.lineCap='round';ctx.stroke();
  };
  for(let i=0;i<21;i++){
    const a=2*i/20-1;
    const x=(a+shift*.32)*length*(.74+.26*r()),y=(r()-.54)*arch*1.15-arch*(.89-.52*a*a);
    const valve=.67+r()*.39;
    const h=18+r()*19;
    ctx.beginPath();ctx.moveTo(0,14);
    ctx.quadraticCurveTo(x*.42,14+h,x,y);
    needleBatch(4.4,50);
    for(let j=0;j<12;j++){
      const t=(j+r())/12*.78+.23;
      const bx=x*(.84*t+.16*t*t),by=14+(y-14)*t*t+2*h*t*(1-t);
      const angle=a*.71+shift+1.6*(r()-.5);
      const w=(22+r()*26)*valve;
      const tx=bx+w*Math.sin(angle),ty=by-w*Math.cos(angle);
      ctx.beginPath();ctx.moveTo(bx,by);ctx.lineTo(tx,ty);needleBatch(2.25,72);
      const lum=24+52*r()+51*t-ty*.22;
      for(let side=0;side<3;side++){
        ctx.beginPath();
        for(let k=0;k<14;k++){
          const u=(side+r())/3;
          const x0=bx*(1-u)+tx*u,y0=by*(1-u)+ty*u;
          const sz=5+17*r(),phi=angle+(r()-.5)*2.49;
          ctx.moveTo(x0,y0);ctx.lineTo(x0+sz*Math.sin(phi),y0-sz*Math.cos(phi));
        }
        needleBatch(2.84-.59*side,Math.min(253,lum+side*31));
      }
    }
  }
  ctx.restore();
}

// 近樹的闊葉簇。葉片從分叉向外伸展，葉脈兩邊的受光不同。
function sprays(ctx,size,slot){
  const r=createPRNG(17892+941*slot);
  const stroke=(x,y,tx,ty,w,k)=>{
    ctx.lineWidth=w;
    ctx.strokeStyle=`rgb(${k} ${k} ${k})`;
    ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(tx,ty);ctx.stroke();
  };
  const leaf=(x,y,a,L,k)=>{
    const dx=L*Math.cos(a),dy=L*Math.sin(a);
    for(let sign=-1;sign<=1;sign+=2){
      const b=Math.min(255,Math.floor(k*(1+sign*.19)));
      ctx.fillStyle=`rgb(${b} ${b} ${b})`;
      const v=(.164+r()*.239)*sign;
      ctx.beginPath();ctx.moveTo(x,y);
      ctx.quadraticCurveTo(x+dx*.51+dy*v,y+dy*.51-dx*v,x+dx,y+dy);
      ctx.fill();
    }
  };
  ctx.save();ctx.translate(size*(slot+.5),size*3.5);ctx.scale(.816,.816);
  for(let i=0;i<19;i++){
    const side=i%2?-1:1,arc=side*(.22+1.38*r());
    const a=arc-.59*Math.PI+slot*.083;
    const L=146*(.37+.62*r()),lx=L*Math.cos(a),ly=L*Math.sin(a);
    stroke(0,8,lx,ly,3.8,52);
    for(let j=0;j<10;j++){
      const t=.14+(j+r())*.087;
      const x=lx*t,y=8+(ly-8)*t;
      const turn=a+(j%2?1:-1)*(.61+.82*r());
      const reach=(62+r()*41)*(1-.41*t);
      const dx=reach*Math.cos(turn),dy=reach*Math.sin(turn);
      stroke(x,y,x+dx,y+dy,1.6,89);
      const bright=26+r()*53+i*2+41*t;
      for(let k=0;k<6;k++){
        const u=(k+r())/6,cx=x+dx*u,cy=y+dy*u;
        const angle=turn+(k%2?-1:1)*(.4+.75*r());
        const span=13+r()*19;
        const tx=cx+Math.cos(angle)*span,ty=cy+Math.sin(angle)*span;
        stroke(cx,cy,tx,ty,1.39,98);
        for(let m=0;m<5;m++){
          const v=(m+r())*.2;
          leaf(cx+(tx-cx)*v,cy+(ty-cy)*v,
            angle+(m%2?-1:1)*(.58+r()*.67),12+16*r(),bright+29*u+v*36+43*r()-34);
        }
      }
    }
  }
  ctx.restore();
}

// 圖譜裡有五種迎風松、兩種闊葉樹、一簇矮松、四種近景松針及四種闊葉簇。
function leafBook(fine){
  const canvas=document.createElement('canvas'),size=448;
  canvas.width=size*4;canvas.height=size*4;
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
    ctx.scale(i===7?.824:broad?.712:.768,i===7?.966:broad?.805:.88);
    ctx.translate(-224,-443);
    const drift=i<3?(r()-.5)*81:(r()-.5)*26;
    const height=i===7?67:392;
    const mid=(t)=>221+drift*t+4*Math.sin(i+t*11);
    if (i===7) {
      // 藤蔓懸在側壁，下面留些穿透光的小葉。灌叢中央押住石頭的生長點。
      for(let j=0;j<23;j++){
        const a=r()-.5;
        let x=224+a*297,y=198+.56*a*a*245;
        const n=4+Math.floor(12*r()*(1-1.51*a*a));
        for(let k=0;k<n;k++){
          const next=x+4.61*Math.sin(k*.74+j)+6.22*(r()-.5),h=6+4*r();
          line(x,y,next,y+h,2.67,'#77694a');
          x=next;y+=h;
          if(r()>.17)fan(x,y,8+r()*12,6+r()*13,19+r()*58,true);
        }
      }
      for(let j=0;j<91;j++){
        const a=r()*2-1;
        fan(224+a*171,178+(r()-.47)*128+43*a*a,24+r()*43,21+r()*42,52+r()*103,true);
      }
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
  if(fine)for(let i=0;i<4;i++){
    needles(ctx,size,i);
    sprays(ctx,size,i);
  }
  const map=new T.CanvasTexture(canvas);
  map.anisotropy=2;
  return map;
}

const pineVertex=/* glsl */`
varying vec3 land;
varying vec3 tint;
varying vec2 leafUV;
attribute float kind;
uniform float clock;
void main(){
  land=position;
  #ifdef FINE
    if(kind>0.){
      float phase=dot(land,vec3(.164,.013,-.062))-.819*clock;
      float ripple=sin(phase)+.29*sin(dot(land,vec3(.573,.218,-.41))-3.512*clock);
      land+=vec3(.951*ripple,.242*sin(phase*2.1),-.364*ripple)*kind;
    }
  #endif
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
  vec2 tile=fract(leafUV*vec2(4.));
  vec2 margin=min(tile,1.-tile);
  float a=smoothstep(.16,.515,frag.a)*smoothstep(.003,.046,min(margin.x,margin.y));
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
  #ifdef SKY_FIELD
    float reflected;
    day=indirectLight(land,vec3(0.,.57,0.),day,vec3(3.92,2.68,1.37),reflected);
  #endif
  float back=pow(sat(dot(-v,sun)),3.);
  vec3 lit=c*(day+vec3(1.2,.93,.42)*spot*(.15+1.6*depth*depth+back));
  lit+=vec3(.095,.080,.029)*depth*back*spot;
  lit+=c*depth*(1.-spot)*(.112+.188*back)*vec3(1.23,1.,.71);
  lit=mix(lit,vec3(.25,.27,.25)*(.43+spot)*depth,clay);
  gl_FragColor=vec4(film(scatter(lit,land)),a);
}
`;
// 單獨生長的中近景樹。松枝沿樹幹錯開輪生，闊葉樹的枝梢向外分成兩層。
// 亂數種子綁在樹根位置，增減枝條不影響同一片山林裡其他樹的位置。
function sapling(trunks,grove,x,y,z,h,index,col,extent){
  const r=createPRNG(Math.floor(15319*x+77113*y-1729*z)>>>0);
  const broad=index>=5,close=extent>137;
  const phi=r()*tau,lean=(r()-.5)*.31,crook=(.023+.051*r());
  const axis=t=>{
    const phase=phi+t*3.18+.21*Math.sin(t*11);
    const bend=h*crook*t;
    return [x+h*lean*t+bend*Math.cos(phase),y+h*(t-.085),z+bend*Math.sin(phase)];
  };
  trunks.mode=8;
  const w=(.0097+r()*.0067)*h;
  const n=close?10:6;
  const path=Array.from({length:n+1},(_,i)=>axis(.994*i/n));
  bough(trunks,path,path.map((p,i)=>w*(.11+(1-i/n)**.81+(i?0:.38))),close?6:4,0x664a31);
  const brush=(point,angle,span,rise,lum)=>{
    const tint=col.map((s,k)=>s*lum*(k===1?.861:k===2?1.121:.995));
    const size=broad?12:8;
    const yaw=angle+r()*1.37,skew=rise*(r()-.5)*.448;
    for(let j=0;j<2;j++){
      const leaf=size+Math.floor(4*r());
      const width=span*(.81+r()*.41);
      grove.card(point[0],point[1]-rise*.436,point[2],width,rise,
        yaw+j*1.432,leaf,tint,(r()-.5)*rise*.27,skew*(j?-.6:1),(j?1:-1)*(.194+r()*.831));
    }
  };
  const branches=(broad?9:11)+(close?5:0)+Math.floor(r()*4);
  const shift=.22+.19*r(),base=r()*tau;
  for(let i=0;i<branches;i++){
    const t=(i+.52*r())/branches;
    const s=shift+t*(.938-shift),joint=axis(s);
    const a=base+i*2.399+r()*.652;
    const scale=broad?.15+.134*Math.sin(t*3.51):.35-.232*t;
    const span=h*scale*(.59+r()*.525);
    const lift=broad?(.6+r()*.49)*(.223-.176*t):(.129+r()*.114)*t-.075;
    const point=(v,offset=0)=>[joint[0]+span*Math.cos(a+offset)*v,
      joint[1]+(h*lift*v+span*(v**2-v)*.31),joint[2]+span*Math.sin(a+offset)*v];
    const outer=point(1);
    const radius=Math.max(.12,.59-.42*t)*w;
    const rise=(broad?.297:.214)*h*(1-.2*t)*(.86+r()*.43);
    const spread=h*(broad?.397:.342)*(1-.299*t);
    const color=(.633+.54*t)*(.82+r()*.34);
    const knot=point(.52,-.173);
    bough(trunks,[joint,knot,outer],[radius,.54*radius,0],3,0x70513a);
    brush(outer,a,spread,rise,color);
    if(broad||close||i%2===0){
      const turn=r()>.48?1:-1;
      const bud=point(.819,turn*(.41+.482*r()));
      bud[1]+=rise*(.13+.31*r());
      bough(trunks,[knot,bud],[.386*radius,0],3,0x674a32);
      brush(bud,a+turn,spread*.83,rise*.91,color*.936);
    }
    if(close||broad)brush(knot,a-.81,spread*.752,rise*.861,color*.673);
  }
  brush(path[n],phi,h*(broad?.385:.238),h*(broad?.261:.219),1.139);
}

class Grove {
  constructor(trunks) {this.trunks=trunks;this.b=new Block();this.uv=[];}
  card(x,y,z,w,h,a,index,col,tilt=0,sag=0,pitch=0) {
    const s=Math.sin(a)*w*.5,c=Math.cos(a)*w*.5;
    const b=this.b;
    const dh=h*Math.sin(pitch),ax=dh*Math.sin(a),az=dh*Math.cos(a);
    x-=ax*.46;z-=az*.46;y+=h*.46*(1-Math.cos(pitch));
    h*=Math.cos(pitch);
    b.mode=index<8?0:Math.min(.061,h*.013);
    b.quad([x-c,y-sag,z+s],[x+c,y+sag,z-s],
      [x+c+tilt+ax,y+h+sag,z-s+az],[x-c+tilt+ax,y+h-sag,z+s+az],col);
    const u=(index%4)*.25,v=1-Math.floor(index/4)/4;
    this.uv.push(u,v-1/4,u+.25,v-1/4,u+.25,v,u,v);
  }
  plant(x,y,z,h,r,detail) {
    const species=r(),index=species<.65?Math.floor(r()*5):5+Math.floor(2*r());
    const f=.79+r()*.79;
    const col=(index<5?[.063,.155,.065]:[.161,.27,.074]).map((c,i)=>c*f*(i===0?.8+r()*.37:1));
    const w=h*(.903+.543*r()),yaw=(r()-.5)*2.91;
    if(species>.93) {col[0]*=1.73;col[1]*=.61;col[2]*=.55;}
    if(this.trunks&&detail){
      const px=crownPixels(x,y,z,h);
      if(px>=83)return sapling(this.trunks,this,x,y,z,h,index,col,px);
    }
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

// 每個斷面的正交軸由前一個斷面沿枝條傳遞，轉彎時不會突然翻面。末梢逐段變細。
function bough(b,path,thickness,segments,tone){
  const poles=path.map(p=>new T.Vector3(...p));
  let right=new T.Vector3(1,0,0);
  const radii=poles.map((p,j)=>{
    const d=poles[Math.min(poles.length-1,j+1)].clone().sub(poles[Math.max(0,j-1)]).normalize();
    if(Math.abs(d.dot(right))>.98)right.set(0,0,1);
    const forward=right.clone().cross(d).normalize();
    right=d.clone().cross(forward).normalize();
    return [right,forward];
  });
  b.grid(segments,path.length-1,(u,v,i,j)=>{
    const [a,c]=radii[j],k=thickness[j],theta=tau*u;
    return poles[j].clone().addScaledVector(a,k*Math.sin(theta)).addScaledVector(c,k*Math.cos(theta)).toArray();
  },tone,false,true);
}

// 樹幹先向背風側傾斜再回正，枝梢沿崖邊展開。近處用帶狀針葉，遠處再換整株輪廓。
function pine(trunks,grove,x,y,z,h,r,close) {
  const dir=tau*r(),lean=.13+r()*.28;
  const dye=.76+r()*.47,bend=.79+r()*1.19;
  const crooked=(r()-.5)*.12;
  const axis=u=>{
    const a=dir+u*bend+.28*Math.sin(u*9);
    const drift=lean*(u+.059*Math.sin(u*11))+.03*Math.sin(5.2*u);
    return [x+h*(drift*Math.sin(a)+crooked*Math.sin(u*7)),y+(u-.119)*h,
      z+h*drift*Math.cos(a)];
  };
  trunks.mode=8;
  const root=Array.from({length:15},(_,i)=>axis(i/14));
  const girth=h*(.011+.006*r());
  bough(trunks,root,root.map((_,j)=>girth*(.11+(1-j/14)**.96+(j<3?.41:0))),close?8:5,0x624837);
  const fan=(q,L,phi,k)=>{
    const col=[.082*k,.147*k,.054*k];
    const a=phi+r()*.84,ratio=.85+r()*.41;
    const idx=8+Math.floor(r()*4);
    const sag=L*(r()-.61)*.339;
    for(let l=0;l<2;l++){
      const angle=a+l*1.47;
      grove.card(q[0],q[1]-L*.449,q[2],L*ratio,L,angle,idx,col,.057*L,sag*(1-1.4*l),l?-.37:.62);
    }
  };
  const side=r()>.47?-1:1,n=(close?15:10)+Math.floor(4*r());
  const phi0=dir+r()*3;
  const long=1+r()*.27;
  for(let i=0;i<n;i++) {
    const u=.325+.641*(i+.44*r())/n;
    const a=phi0+side*i*2.397+r()*.35;
    const wave=(r()-.48)*.54;
    const span=h*(.56+.49*r())*(.093+.381*(1-u))*(Math.sin(a-dir)>.4?long:1);
    const joint=axis(u),drop=h*(r()-.731)*(.126*(1-u)+.039);
    const arc=(s,off=0,dy=0)=>{
      const b=a+s*wave+off;
      return [joint[0]+span*s*Math.cos(b),joint[1]+s*drop+(.19*s**3-.10*Math.sin(Math.PI*s))*span+dy,
        joint[2]+span*s*Math.sin(b)];
    };
    const w=girth*(.52-.34*u)*(.77+.45*r());
    const path=[joint,arc(.31),arc(.63),arc(.83),arc(1)];
    bough(trunks,path,[w,w*.86,w*.56,w*.28,0],close?5:3,0x644835);
    const strength=dye*(.62+.48*u)*(.83+r()*.34);
    const spread=(.063*h+span*.437)*(.81+r()*.39);
    for(let j=0;j<(close?5:3);j++){
      const side=j%2?-1:1;
      const stem=j<2?1:2;
      const reach=(stem===1?.63:.82)+.13*r();
      const q=arc(reach,side*(.17+.37*r()),span*(.04+.22*r()));
      const fork=arc(reach*.83,side*.146,span*(.01+.12*r()));
      bough(trunks,[path[stem],fork,q],[w*.52,w*.241,0],3,0x785039);
      fan(q,spread*(.58+.64*r()),a+side*.56,strength*(.69+.57*r()));
    }
    fan(path[4],spread,a,strength*1.15);
  }
  for(let i=0;i<5;i++)fan(axis(.94+i*.015),h*(.11+r()*.136),dir+i*2.61,1.23*dye);
}

// 近崖上的攀緣植物。根部從石縫向外，藤莖的末端沿重力垂下，葉簇各自有方向和疏密。
function creepers(grove,branches,p,normal,r,wet,fine,close){
  const {x,y,z}=p;
  const nx=normal.x,nz=normal.z;
  const size=(.48+.85*r())*(.91+.42*wet);
  const drop=(6.47+14.57*r())*size;
  const span=(2.38+4.27*r())*size;
  if(!roomForTree(x,y,z,Math.max(drop,span)))return;
  if(close<310&&clearance(x,y-.48*drop,z)<drop+8.4)return;
  const phi=Math.atan2(nx,nz);
  const tone=.48+.34*r();
  const autumn=r()<.082;
  const tint=autumn?[.259,.106,.024]:[.096+.028*wet,.191,.041];
  const point=(u,v,q)=>[x+nz*u+nx*q,y-v,z-nx*u+nz*q];
  const tuft=(p,w,h,angle,shade)=>{
    const c=tint.map(v=>v*shade);
    grove.card(p[0],p[1]-.52*h,p[2],w,h,angle,7,c,.19*(r()-.5)*w,.182*(r()-.5)*h);
  };
  const count=close<385&&fine?3:2;
  const top=point(0,0,.211*span);
  tuft(top,span*2.7,span*1.86,phi,tone);
  tuft(top,span*1.95,span*1.62,phi+1.37,tone*1.17);
  for(let j=0;j<count;j++){
    const offset=span*(j/(count-1)-.5);
    const length=drop*(.51+.49*r());
    const bend=(r()-.5)*.543;
    const s=.116*span+.281*r()*span;
    const path=[point(offset*.62,0,-.69)];
    const joints=close<308?7:4;
    const girth=.064+.076*size;
    const radii=[girth*1.4];
    for(let k=0;k<joints;k++){
      const t=k/(joints-1),drift=.113*span*Math.sin(5*t+1.37*j)+bend*t*t;
      const stem=point(offset+drift,length*t,s+.174*t+.092*span*Math.sin(t*3));
      path.push(stem);radii.push(girth*(1-.92*t));
      if(k>1&&r()<.21)continue;
      const width=span*(.8+.58*r())*(1-.59*t);
      tuft(stem,width,.62*width+length/joints*1.34,phi+.91*(r()-.5),tone*(1.38-.72*t));
      if(fine&&close<271&&r()<.79)tuft(stem,width*.9,width*.86,phi+1.61,tone*(1.29-.64*t));
    }
    if(fine&&close<405) {
      branches.mode=8;
      bough(branches,path,radii,3,0x422d1f);
    }
  }
}

export function forest(parcels,world,light,fine,gardens=[],grid=0) {
  const map=leafBook(fine);
  const material=light.build(pineVertex,pineFragment,{uniforms:{...light.uniforms,canopy:{value:map}},vertexColors:true,
    defines:grid?{...light.defines,SUPERSAMPLE:1}:light.defines,
    alphaToCoverage:fine&&!grid,side:T.DoubleSide});
  const trees=new T.Group(),wood=[];
  const pt=new T.Vector3(),tri=new T.Triangle(),normal=new T.Vector3();
  for(const {mesh,key,anchor} of parcels){
    const [cx,yTop,cz,rx,rz]=anchor;
    const close=clearance(cx,yTop,cz);
    if(close>1950)continue;
    const trunks=new Block(),grove=new Grove(fine?trunks:null);
    const {attributes:{position:pos},index:{array:index}}=mesh.geometry;
    const r=createPRNG(1003+key),vine=createPRNG(95417+key*141);
    const terrain=key<300;
    const density=(!fine?.51:1)*(close<360?.043:close<950?.0247:.0081);
    for(let i=0;i<index.length;i+=3) {
      tri.a.fromBufferAttribute(pos,index[i]);
      tri.b.fromBufferAttribute(pos,index[i+1]);
      tri.c.fromBufferAttribute(pos,index[i+2]);
      tri.getNormal(normal);
      if(tri.a.y<tide)continue;
      // 陡面採集潮濕的岩縫，緩坡的位置另用松林種子，讓兩類植被不互相移動。
      if(terrain&&normal.y>-.18&&normal.y<.48&&close<1440&&tri.a.y>24&&tri.a.y<794){
        const x=tri.a.x,z=tri.a.z;
        const side=(x-114)*normal.x+(z-Math.max(-1540,Math.min(420,z)))*normal.z;
        if(side<111&&vine()<tri.getArea()*(fine?.00127:.00049)*(close>768?.67:1)){
          const wet=mesh.geometry.attributes.kind.getX(index[i]);
          const patch=fbm(.012*x+.006*tri.a.y,.016*z-.002*tri.a.y,3);
          if(patch+.7*wet>.083){
            const u=.09+vine()*.81,v=.79*(1-u)*vine();
            pt.copy(tri.a).multiplyScalar(1-u-v).addScaledVector(tri.b,u).addScaledVector(tri.c,v);
            creepers(grove,trunks,pt,normal,vine,wet,fine,close);
          }
        }
      }
      if(normal.y<.064)continue;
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
        if(d<122&&h>8.21&&fine&&r()<.55)pine(trunks,grove,x,y,z,h,r,d<74);
        else if(slope<.287){
          const hue=r();
          const col=[.057+hue*.097,.173+hue*.041,.056];
          for(let k=0;k<3;k++){
            const spread=h*(1.247-.167*k);
            const rise=h*(.93+r()*.64);
            const ux=x+h*.067*normal.x,uz=z+h*.067*normal.z;
            const yaw=Math.atan2(normal.x,normal.z)+1.08*k+.17*moisture;
            grove.card(ux,y-rise*.544,uz,spread,rise,yaw,7,col,.09*h*normal.x,.13*h*moisture);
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
