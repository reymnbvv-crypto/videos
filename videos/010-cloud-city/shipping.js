// 河上是小型帆船和運礦駁船，船行方向正好交代水面到橋面的距離。
import { THREE as T } from '../../engine/three.js';
import { Shop, colors as C, roof, lantern } from './architecture.js?v=cf48d3437245';
import { crate, worker } from './trade.js?v=cf48d3437245';
import { value } from './masonry.js?v=cf48d3437245';
import { tide, current } from './layout.js?v=cf48d3437245';
import { air } from './daylight.js?v=cf48d3437245';

const wakeVert=/* glsl */`
varying vec2 coord;
varying vec3 land;
void main(){
  coord=uv;
  land=(modelMatrix*vec4(position,1.)).xyz;
  gl_Position=projectionMatrix*viewMatrix*vec4(land,1.);
}
`;
const wakeFrag=air+/* glsl */`
varying vec2 coord;
uniform vec2 travel;
void main(){
  // 用船長當單位，s 從船頭起算。波峰向外傳播，白沫依船隻相對河水的速度後移。
  float x=abs(coord.x-.5)*1.52;
  float s=(1.-coord.y)*2.69;
  float wash=travel.x*clock;
  vec2 q=vec2(coord.x*3.9,(s-wash)*1.47);
  vec4 gust=texture(grain,q*.427+travel.y);
  vec4 drift=texture(grain,q*vec2(1.73,.86)+.138*gust.ar+vec2(.0,.045*clock));
  vec4 spray=texture(grain,q*vec2(4.77,2.27)+drift.ar*.159);
  float rough=.68*(drift.r-.5)+.39*(spray.a-.5);
  float along=smoothstep(.018,.29,s);
  float t=max(0.,s-.054);
  float reach=.356*t+.063*(1.-exp(-9.84*t));
  float delta=x-reach+(.011+.063*t)*(gust.a-.5)+(.014+.043*t)*rough;
  float band=.015+.039*s;
  float wave=1.-smoothstep(.004,band,abs(delta));
  float ripples=.34*(1.-smoothstep(.0,band*.74,abs(delta+.061+.019*s)));
  ripples+=.171*(1.-smoothstep(.0,band*.81,abs(delta+.106+.043*s)));
  float foam=(wave+ripples)*(.51+.686*gust.r+1.46*rough)*(1.-smoothstep(.38,2.14,s));
  // 舷側沿著浸在水裡的船板翻起，到了船尾再併成一條帶渦流的航跡。
  float c=2.*s-1.;
  float hull=.115*(1.-pow(min(1.,abs(c)),2.37))+.01;
  float side=(1.-smoothstep(.002,.029,abs(x-hull+.034*rough)))*(1.-smoothstep(.43,1.01,s));
  foam+=side*(.71+rough);
  float trail=smoothstep(.746,1.08,s)*(1.-smoothstep(1.21,2.667,s));
  float wake=x+.154*rough+.031*sin(s*21.-wash*17.);
  float stream=1.-smoothstep(.007,.081+s*.048,abs(wake));
  float stern=1.-smoothstep(.003,.064,abs(wake-.239*max(0.,s-.788)));
  foam+=trail*(.77*stream+.46*stern)*(.061+.81*gust.a+.54*drift.a+rough);
  float alpha=sat(foam)*smoothstep(.018,.086,s)*(.73+.27*along)*(1.-smoothstep(.636,.756,x));
  if(alpha<.012)discard;
  float sh=shadow(land,vec3(0.,1.,0.))*cloudShade(land);
  vec3 c0=mix(vec3(.124,.313,.289),vec3(.62,.793,.768),sat(foam+rough));
  c0*=.76+.36*drift.g+.82*sh;
  gl_FragColor=vec4(film(scatter(c0,land)),.91*alpha);
}
`;

// 龍骨朝局部 -Z。從甲板線量到水線，船艏抬得較高，中央最闊。
function plank(z,v=1) {
  const c=z/15;
  const w=4.3*(1-Math.abs(c)**2.37)*(.67+.33*v)+.18;
  const y=-1.69+4.68*v+2.1*c*c*(c<0?1:.44);
  return [w,y,z];
}
function hull(b,sail,fine) {
  const n=fine?32:16;
  const hue=sail?0x7c3221:C.black;
  for(const s of [-1,1]){
    const edge=(u,v,dy=0)=>{
      const [x,y,z]=plank(30*u-15,v);
      return [s*x,y+dy,z];
    };
    b.mode=1;
    b.grid(n,6,(u,v)=>edge(u,v),(u,v)=>v<.42?C.cypress:hue,s===1);
    for(let j=0;j<n;j++){
      const a=j/n,c=(j+1)/n;
      b.beamOf(2,edge(a,1),edge(c,1),.241,C.brass);
      b.beamOf(1,edge(a,.83),edge(c,.83),.247,C.red);
      if(!fine)continue;
      b.beamOf(2,edge(a,.56),edge(c,.56),.139,C.bronze);
      b.beamOf(1,edge(a,1,.522),edge(c,1,.522),.118,C.cedar);
      if(j%2===0){
        b.beamOf(1,edge(a,.93),edge(a,1,.59),.126,C.cypress);
        b.beamOf(2,edge(a,1,.507),edge(a,1,.662),.16,C.brass);
      }
    }
  }
  b.mode=1;
  for(const v of [0,.87])b.grid(n,1,(u,t)=>{
    const [x,y,z]=plank(u*30-15,v);
    return [x*(2*t-1),y,z];
  },v?C.oiled:C.soot,!v);
  for(const s of [-1,1]){
    const [,y,z]=plank(15*s);
    b.block(1,0,y-1.83,z,.368,5.9,.49,C.cypress);
    b.block(2,0,y+.717,z,.414,.181,.547,C.brass);
    b.block(2,0,y+1.083,z,.427,.251,.569,C.copper,.252,.352);
  }
}

// 艙蓋以船板為底，各自向下封到甲板線。籠箱、纜樁與船夫站在水平的頂板上。
function hatch(b,z,w,h,d,color) {
  for(const s of [-1,1]){
    const a=z+s*d*.5;
    const [,y]=plank(a,.87);
    b.block(1,0,(h+y)*.5,a,w,h-y,.117,color);
    b.mode=1;
    b.grid(8,1,(u,v)=>{
      const t=z+(u-.5)*d;
      return [s*(w*.5-.041),v?h:plank(t,.87)[1]-.015,t];
    },color,s===1);
  }
  b.block(1,0,h-.066,z,w+.11,.132,d+.106,C.oiled);
  for(const s of [-1,1])b.block(2,s*.5*w,h-.157,z,.144,.104,d+.166,C.bronze);
}

// 船長從十五到三十一公尺不等。船夫用實際身高，與船殼分開縮放。
function boatman(b,len,x,y,z,a,coat,job) {
  b.place(x,y,z,a,()=>{
    const start=b.xyz.length;
    worker(b,0,0,0,0,coat,job);
    for(let i=start;i<b.xyz.length;i++)b.xyz[i]*=30/len;
  });
}
function cabin(b,i,len,sail,fine) {
  const y=2.93,z=7.17,h=3.21;
  hatch(b,z,4.688,y,6.15,C.cypress);
  b.block(1,0,y+.49,z,4.64,.988,5.96,C.red);
  b.block(1,0,y+2.024,z,4.491,2.247,5.835,C.cedar);
  roof(b,0,y+h,z,6.97,7.38,2.14,sail?C.tile:C.black,fine?2:1,.39,C.copper);
  for(const s of [-1,1]){
    if(fine) {
      for(let j=0;j<8;j++){
        const glow=[0x894725,0x72341a,0x602e1b,0x311819,0x9f592e][(j+i+3*s+5)%5];
        b.block(5,s*2.258,y+1.987,z+.761*(j-3.5),.078,1.54,.736,glow);
        b.block(5,.577*(j-3.5),y+1.987,z+2.935*s,.563,1.54,.079,glow);
      }
      for(const height of [1.158,2.268,2.785]){
        b.block(1,2.324*s,y+height,z,.203,.116,6.13,C.cypress);
        b.block(1,0,y+height,z+2.98*s,4.66,.118,.156,C.cypress);
      }
      for(let j=-3;j<=3;j++){
        b.block(1,s*2.315,y+1.89,z+.766*j,.144,2.42,.106,C.cypress);
        b.block(1,j*.59,y+1.89,z+s*2.998,.125,2.42,.132,C.cypress);
      }
    }
    for(const sign of [-1,1]){
      b.block(1,s*2.331,4.527,z+sign*3.019,.249,3.36,.269,C.red);
      b.block(2,s*2.331,5.93,z+sign*3.019,.339,.214,.335,C.brass);
    }
    b.beamOf(1,[s*2.331,6.035,10.079],[s*2.75,6.142,10.913],.123,C.cypress);
    lantern(b,s*2.75,5.57,10.913,.912,fine);
  }
  hatch(b,11.671,2.697,3.17,2.41,C.cedar);
  b.block(1,0,3.831,12.53,.342,1.531,.346,C.cypress);
  b.beamOf(2,[-1.19,4.482,12.62],[1.19,4.482,12.43],.168,C.brass);
  if(fine)boatman(b,len,-.389,3.17,11.76,.27,i%4?C.chalk:0xe37027,0);
}

function cargo(b,i,len,sail,fine) {
  if(sail){
    hatch(b,-5.91,4.978,3.214,4.816,C.cypress);
    hatch(b,.813,5.242,2.746,3.28,C.cedar);
    for(const s of [-1,1]){
      for(const u of [-1,1])crate(b,1.136*s,3.269,-5.91+u*1.126,1.972,1.571+.183*u,1.976,fine,
        u<0?C.cedar:i%4?C.red:0x316b66);
      crate(b,s*1.193,2.808,.837,2.162,s===1?1.914:2.138,2.984,fine,s===1?C.oiled:0x34545a);
      if(fine){
        const [,y]=plank(-1.34,.87);
        b.column(1,s*3.74,y,-1.34,[[.177,0],[.17,.993],[.257,1.024],[.259,1.096]],9,C.cypress);
        const high=s===1?4.803:5.027;
        const corner=[s*2.278,high,.437];
        b.beamOf(1,[s*3.74,y+.733,-1.34],corner,.072,0xad8351);
        b.beamOf(1,corner,[s*.404,high,.437],.069,0xad8351);
        if(s===1)b.beamOf(1,[-.404,5.027,.437],[.404,4.803,.437],.069,0xad8351);
      }
    }
    if(fine)boatman(b,len,-3.362,plank(.769,.87)[1],.769,-.91,C.scarlet,0);
  } else {
    // 運礦駁船中央設兩道凹槽，前後檔低於機艙的排汽管。
    hatch(b,-4.702,4.891,3.536,11.64,C.cedar);
    for(const j of [0,3,6])b.block(1,0,4.034,.964-j*1.886,4.714,1.341,.216,C.cypress);
    for(const x of [-1,1]){
      b.block(3,x*2.439,4.074,-4.688,.217,1.435,11.764,C.iron);
      b.block(2,x*2.439,4.786,-4.68,.271,.148,11.88,C.copper);
      for(let j=0;j<=6;j++){
        const z=.964-j*1.886;
        b.block(3,2.58*x,4.014,z,.151,1.687,.224,C.soot);
      }
    }
    if(fine){
      for(let j=0;j<2;j++){
        b.mode=7;
        b.grid(12,14,(u,v)=>[
          4.769*(u-.5),
          4.21+.643*Math.sin(Math.PI*u)*Math.sin(Math.PI*v)+.178*Math.sin(23*u-14*v+i)*Math.cos(32*v+7*u),
          -10.319+5.65*j+v*5.586
        ],(u,v)=>Math.sin(45*u+36*v)>0?0x574239:0x382e2a,true);
      }
    }else b.block(7,0,4.003,-4.741,4.767,1.025,11.27,C.soot);
    b.block(3,0,3.601,2.445,4.54,2.45,2.398,C.iron,3.57,2.072);
    b.column(3,-.49,4.746,2.485,[[.902,0],[.751,.379],[.547,.376],[.525,4.264],[.667,4.631],[.446,4.596],[.428,4.031]],12,C.soot);
    for(const dy of [5.23,7.237,8.979]){
      b.column(2,-.49,dy,2.485,[[.607,-.14],[.635,-.08],[.633,.128],[.601,.147]],12,C.copper);
    }
    if(fine&&len>=18)boatman(b,len,3.302,plank(-1.62,.87)[1],-1.62,.33,C.chalk,1);
  }
}

// 帆架在兩根桅柱前方。每根竹肋以桅上的箍座為支點，竹肋和帆用同一組端點。
function rig(deck,i,light,fine,silk) {
  const timber=new Shop(),cloth=new Shop(),panels=[];
  const nx=fine?38:16,ny=fine?7:3;
  const folds=[];
  const dye=[0xd44727,0xfee4bf,0xcc4726,0xf5cf86][i/2];
  for(const [n,z,height,width,foot,rise] of [[0,-2.35,23.74,10.93,6.08,14.609],[1,-9.46,15.94,7.38,5.59,7.941]]){
    const [,h]=plank(z,.87);
    timber.column(1,0,h-.1,z,[[.358,0],[.28,1.61],[.173,height-h],[0,height-h]],10,C.cypress);
    timber.column(2,0,height,z,[[.184,-.623],[.24,-.184],[.161,.033],[.211,.204],[0,.447]],9,C.brass);
    const angle=.46+.087*Math.sin(i*2.264)-.063*n;
    const c=Math.cos(angle),s=Math.sin(angle);
    const ribs=[];
    for(let j=0;j<=6;j++){
      const t=j/6;
      const span=width*(.898+.177*Math.sin(3.35*t)-.174*t*t*t);
      const y=foot+rise*t,slope=-.077+t*.412;
      const from=(u,d=0)=>{
        const x=span*(u-.362);
        return [c*x+s*d,y+x*slope,z-.436+s*x-c*d];
      };
      ribs.push(from);
      timber.beamOf(1,from(-.016),from(1.016),n?.099:.146,j%6?0xcca564:C.cypress);
      timber.beamOf(3,[0,y,z-.443],[0,y,z],.143,C.iron);
      timber.column(2,0,y,z,[[.298,-.116],[.291,.095]],9,C.copper);
      if(j>0)for(const u of [0,1]){
        timber.beamOf(1,ribs[j-1](u),from(u),.093,C.cypress);
        timber.beamOf(2,from(u-.023),from(u+.023),.188,C.copper);
      }
      if(fine)for(const u of [.09,.353,.377,.926])
        timber.beamOf(2,from(u-.009),from(u+.009),.184,C.brass);
    }
    // 三角支索繫在實際舷緣上。斜掛的篷索拉住最上面的帆桁。
    const end=n?-6.1:2.78;
    const [x,y]=plank(end);
    for(const k of [-1,1]){
      timber.beamOf(1,[k*x,y,end],[0,height-.71,z],.091,C.cypress);
      const eye=k===1?.747:.127;
      timber.beamOf(1,[0,height-.516,z],ribs[6](eye),.081,C.cypress);
    }
    timber.beamOf(1,[0,height-.62,z],n?[0,5.47,-15]:[0,15.76,-9.46],.082,C.oiled);
    for(let j=0;j<6;j++){
      const left=ribs[j],right=ribs[j+1],start=cloth.mat.length;
      cloth.mode=6;
      cloth.grid(nx,ny,(u,v)=>{
        folds.push(u,(j+v)/6);
        const a=left(u),b=right(u);
        return a.map((p,k)=>p+(b[k]-p)*v);
      },value(dye,(.92+.046*(j%3))*(n?.87:1.)));
      const span=rise/6;
      panels.push({start,s,c,span,phase:2.47*i+.87*n-.649*j});
    }
  }
  const b=timber.mesh(light.solid);
  b.name='桅桁與支索';deck.add(b);
  const mesh=cloth.mesh(silk);
  mesh.name='雙桅魚骨帆';deck.add(mesh);
  const g=mesh.geometry,vertices=g.attributes.position;
  g.setAttribute('uv',new T.Float32BufferAttribute(folds,2));
  g.boundingSphere.radius+=.4;
  vertices.setUsage(T.DynamicDrawUsage);
  g.attributes.normal.setUsage(T.DynamicDrawUsage);
  // 帆肋間沿風壓方向鼓起。每排端點始終落在同一根竹肋上，跳轉時也從原始裁片起算。
  const swell=Array.from({length:ny+1},(_,j)=>Math.sin(Math.PI*j/ny));
  const load=Array.from({length:nx+1},(_,j)=>.61+.39*Math.sin(Math.PI*j/nx));
  return t=>{
    for(const {start,s,c,span,phase} of panels){
      const wind=.942+.104*Math.sin(1.719*t+phase);
      for(let a=0;a<=nx;a++){
        const pressure=span*.071*load[a]*(wind+.091*Math.cos(2.97*t+phase*.738-5.62*a/nx));
        for(let j=1;j<ny;j++){
          const k=start+j*(nx+1)+a,d=pressure*swell[j];
          vertices.setXYZ(k,cloth.xyz[3*k]+s*d,cloth.xyz[3*k+1],cloth.xyz[3*k+2]-c*d);
        }
      }
    }
    vertices.needsUpdate=true;
    g.computeVertexNormals();
  };
}

export const traffic=[
  [109,-610,.006,3.48,31,true], [63,-503,3.207,2.49,20,false],
  [84,-711,3.144,2.38,27,true], [191,-538,.014,3.59,24,false],
  [122,-393,-.092,2.78,29,true],[103,-766,.02,1.96,15,false],
  [54,-350,3.05,3.71,21,true],[172,-367,3.23,3.22,18,false]
];
export function riverPosition([x,z,a,speed],t){
  const d=(t-26)*speed;
  return [x-d*Math.sin(a),z-d*Math.cos(a)];
}
export function shipping(water,light,fine) {
  const g=new T.PlaneGeometry(1.52,2.69).rotateX(-Math.PI/2);
  const silk=light.build(light.solid.vertexShader,light.solid.fragmentShader,
    {vertexColors:true,defines:{...light.defines,LUGSAIL:1},side:T.DoubleSide});
  const boats=traffic.map(([x,z,a,speed,l,sail],i)=>{
    const b=new Shop();
    hull(b,sail,fine);
    cabin(b,i,l,sail,fine);
    cargo(b,i,l,sail,fine);
    const deck=b.mesh(light.solid);
    const fill=sail?rig(deck,i,light,fine,silk):null;
    // 排汽跟著船走，但歸在水霧層，讓線框和隱藏水體的幕後視圖一併略過。
    const steam=sail?null:new T.Group();
    if(steam){
      steam.name='河船排汽 '+i;
      steam.scale.setScalar(l/30);
      water.vent(steam,-.49,9.35,2.485,1.92,.39,4.7,7.25,fine?12:6,.293);
      water.all.add(steam);
    }
    deck.name='河船 '+i;
    deck.scale.setScalar(l/30);
    light.moving.add(deck);
    const relative=Math.hypot(speed*Math.sin(a)+current[0],speed*Math.cos(a)+current[1]);
    const uniforms={...light.uniforms,travel:{value:new T.Vector2(relative/l,.1647*i)}};
    const trail=light.build(wakeVert,wakeFrag,{uniforms,transparent:true,depthWrite:false,side:T.DoubleSide,forceSinglePass:true});
    const wake=new T.Mesh(g,trail);
    wake.rotation.y=a;
    wake.renderOrder=2;
    wake.scale.setScalar(l);
    water.all.add(wake);
    return {deck,wake,a,l,fill,steam};
  });
  return t=>boats.forEach(({deck,wake,a,l,fill,steam},i)=>{
    const [x,z]=riverPosition(traffic[i],t);
    fill?.(t);
    deck.position.set(x,tide+.108*Math.sin(i+2.2*t),z);
    deck.rotation.set(.019*Math.cos(i+1.3*t),a,.031*Math.sin(i+t),'YXZ');
    if(steam){
      steam.position.copy(deck.position);
      steam.quaternion.copy(deck.quaternion);
    }
    wake.position.set(x+l*.845*Math.sin(a),tide+.136,z+l*.845*Math.cos(a));
  });
}
