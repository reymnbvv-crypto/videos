// 從水源到浪花的同一拋物線。v 是水離開邊緣後經過的秒數比例，等時條紋會隨落差加速。
import { THREE as T } from '../../engine/three.js';
import { createPRNG } from '../../engine/core.js';
import { air } from './daylight.js?v=aa02f4a548d6';
import { tide, current, mills, millFlow, isles, spring, cataracts } from './layout.js?v=aa02f4a548d6';

// 不透明幾何先在主緩衝區寫入 1。透明層各自將剩餘能看見牆面的比例乘到 A。
// 這樣最後的接觸陰影才不會隔著厚實的水簾勾出背後的窗戶和欄杆。
const waterBlend={
  transparent:true,depthWrite:false,blending:T.CustomBlending,
  blendSrc:T.SrcAlphaFactor,blendDst:T.OneMinusSrcAlphaFactor,
  blendSrcAlpha:T.ZeroFactor,blendDstAlpha:T.OneMinusSrcAlphaFactor
};

const curtainVert=/* glsl */`
varying vec3 land;
varying vec2 st;
varying float travel;
uniform float clock;
uniform sampler2D grain;
uniform vec4 fall;
uniform float salt;
uniform float wild;
void main(){
  float drop=uv.y*fall.y;
  float age=clock-drop;
  vec4 bed=textureLod(grain,vec2(uv.x*.983+salt,.294),1.);
  vec2 wiggle=textureLod(grain,vec2(uv.x*.716+salt,age*.147),.3).ra-.5;
  float jet=bed.r+.23*bed.a-.617;
  float spread=uv.y*uv.y;
  float stretch=1.+.186*uv.y+.32*spread;
  float breadth=fall.x*stretch;
  float u=(uv.x-.5)*breadth+wiggle.r*uv.y*4.82;
  u+=.216*uv.y*fall.x*textureLod(grain,vec2(uv.y*.47+age*.017,salt),1.).g;
  // 流速沿崖口寬度起伏，細束依各自的離岸速度拋出。下游被空氣帶開。
  float speed=fall.z*(1.+wild*(jet*.39+wiggle.r*.073));
  float w=speed*drop/(1.+.052*drop)+uv.y*wiggle.g*3.7+jet*fall.x*.237;
  float y=-4.905*drop*drop-fall.w*drop;
  // 湍流在瀑口以下逐漸成形。用出發時刻帶動同一束水，側風隨自由落體時間積累。
  float t=wild*smoothstep(.063,.84,uv.y);
  float swirl=textureLod(grain,vec2(uv.x*1.47+salt,age*.096+uv.y*.58),.64).a-.5;
  float gust=sin(.331*clock+.49*drop+salt)+.46*sin(2.92*drop+.82*age);
  u+=t*((.137*fall.x+.236*drop*drop)*swirl+gust*.124*drop*drop);
  w+=t*swirl*(1.45+drop*.726);
  vec4 point=modelMatrix*vec4(u,y,w,1.);
  st=uv;travel=drop;
  land=point.xyz;
  gl_Position=projectionMatrix*viewMatrix*point;
}
`;
const curtainFrag=air+/* glsl */`
varying vec2 st;
varying float travel;
uniform vec4 fall;
uniform float salt;
uniform float wild;
uniform float gate;
void main(){
  float age=clock-travel;
  vec2 g=vec2(st.x*fall.x*.092+salt,age*.314);
  vec4 slow=texture(grain,g*vec2(.53,.64));
  vec4 band=texture(grain,g*vec2(5.6,2.14)+slow.ra*.194);
  vec4 fine=texture(grain,g*vec2(15.9,4.29)+.077*band.ra);
  vec4 drops=texture(grain,g*vec2(36.22,13.14)+.159*fine.ar);
  float ridge=texture(grain,vec2(st.x*1.93+salt,.018*age)).a;
  float distanceToEdge=.5-abs(st.x-.5)-.16*(slow.r-.338)-.107*(band.r-.27)-.053*fine.r;
  float body=smoothstep(-.046,.104,distanceToEdge);
  float waves=.33*slow.r+.346*band.a+.21*fine.r+.114*drops.a;
  float lace=.37*ridge+.64*waves+.46*st.y*(band.r-.611);
  float density=smoothstep(.185,.681,lace);
  float wind=smoothstep(.44,.95,st.y);
  float alpha=body*density*(.844-.294*st.y);
  float torn=smoothstep(.25,.67,.592*slow.g+.477*band.r+.19*ridge-.114);
  alpha*=1.-wild*wind*.37;
  alpha*=mix(1.,.235+.932*torn,wild*smoothstep(.173,.849,st.y));
  // 閘門使水面在出流時接近齊平。中央多層氣泡遮住壩體，邊緣保留細束和破口。
  float breakup=smoothstep(.514,.971,st.y);
  float core=gate*smoothstep(-.008,.243,distanceToEdge+.095*(band.a-.5));
  core*=.99-.53*breakup;
  float airIn=smoothstep(.013,.36,st.y);
  float pearl=(.47*band.r+.47*fine.a+.31*drops.r)*airIn;
  alpha=mix(alpha,.968-.097*st.y-.13*airIn*sat(1.-1.4*lace),core*.955);
  alpha*=1.-gate*breakup*(.232+.621*sat(.89-.69*slow.a-.51*ridge-.31*band.r));
  if(alpha<.008)discard;
  // 主流背後是帶入空氣的混濁水層。末端逐漸碎裂，逆光邊緣保留薄水舌。
  vec4 eddy=texture(grain,g*vec2(1.46,2.67)+.272*slow.ra);
  vec4 crumple=texture(grain,g*vec2(7.16,7.71)+.21*band.gr+.35*eddy.ag);
  float diffuse=.74*pearl+.17*eddy.b+.21*crumple.g;
  float white=sat((waves-.211)*2.28+.1*ridge+.06*drops.g+.14*st.y);
  white=mix(white,.114+.782*sat(diffuse)+.155*ridge,.77*core);
  float vein=(.34*eddy.r+.28*crumple.a+.33*band.r+.26*fine.g-.52);
  float filament=smoothstep(.36,.81,eddy.g*.44+band.g*.39+crumple.a*.26+.16*ridge);
  white=sat(white+.582*vein+.35*(filament-.57));
  vec3 foam=mix(vec3(.054,.181,.176),vec3(.966,.992,1.),white);
  float sc=shadow(land,vec3(0.,1.,0.))*cloudShade(land);
  float n=.584+.741*fine.g+.21*drops.a;
  vec3 c=foam*(vec3(.447,.599,.714)+sc*vec3(1.52,1.39,1.14))*n*(.914+.95*vein);
  float shine=smoothstep(.681,.926,crumple.r*.36+fine.g*.18+drops.r*.65)*(.26+.81*sc);
  c+=vec3(.863,.737,.396)*shine+core*vec3(.119,.149,.162)*pearl;
  alpha*=.792+.208*smoothstep(.29,.68,eddy.a*.62+crumple.a*.47+.162*ridge);
  gl_FragColor=vec4(film(scatter(c,land)),alpha);
}
`;

// 離岸時被捲走的水霧。每團霧有自己的出發時間、阻力和橫向風速，長軸跟隨當地流向。
// 視線穿過橢球的弦長近似霧層厚度。垂直方向的光照和細渦沿著水流移動。
const driftVert=/* glsl */`
uniform float clock;
uniform vec4 stream;
attribute vec4 launch;
attribute vec4 drag;
varying vec3 land;
varying vec2 radius;
varying vec3 eddy;
varying float strength;
void main(){
  float life=stream.y*launch.w;
  float u=fract(clock/life+launch.z);
  float t=u*life;
  float l=drag.w*t;
  float e=1./(1.+l);
  vec3 vel=vec3(drag.x,-stream.w,launch.y);
  vec3 p=vec3(launch.x,.0,drag.y)+vel*t;
  float squall=1.56*sin(.29*clock+launch.x*.119+.318*t)+1.16*cos(.158*clock+1.63*t);
  p.x+=t*t*.103*squall;
  p.z=drag.y+vel.z*t*e;
  p.y-=4.905*t*t/(1.+.192*l);
  vel.y-=9.81*t;
  vel.z*=e*e;
  vec3 center=(modelMatrix*vec4(p,1.)).xyz;
  vec3 v=normalize(cameraPosition-center);
  vec3 f=normalize(mat3(modelMatrix)*vel);
  vec3 side=normalize(cross(v,f));
  vec3 axis=normalize(cross(side,v));
  float facing=dot(v,f);
  vec2 span=vec2(1.,1.+1.36*(1.-facing*facing));
  float size=drag.z*(1.21+stream.x*.091+.31*t+.236*t*t);
  land=center+size*(position.x*span.x*side+position.y*span.y*axis);
  radius=uv*2.-1.;
  eddy=vec3(launch.z*13.84+.001*stream.x,t*.047,drag.x+.217*u);
  strength=smoothstep(.036,.27,u)*(1.-smoothstep(.74,1.,u));
  strength*=1.-smoothstep(1660.,3140.,length(center-cameraPosition));
  strength*=smoothstep(3.,31.,length(center-cameraPosition));
  gl_Position=projectionMatrix*viewMatrix*vec4(land,1.);
}
`;
const driftFrag=air+/* glsl */`
varying vec2 radius;
varying vec3 eddy;
varying float strength;
uniform float reach;
void main(){
  float h=1.-dot(radius,radius);
  if(h<=.0||strength<.004)discard;
  vec2 q=radius*vec2(.57,.77)+eddy.xy;
  vec4 curl=texture(grain,q*.62+eddy.z);
  vec4 cloud=texture(grain,q*1.74+.384*curl.ar+eddy.yz);
  vec4 filament=texture(grain,q*vec2(3.92,2.47)+.211*cloud.rg);
  float alpha=smoothstep(.307,.782,.46*curl.a+.42*cloud.a+.319*filament.g-.087);
  float density=strength*reach*sqrt(h)*(.23+.77*h)*alpha;
  if(density<.006)discard;
  float facing=sat(dot(normalize(land-cameraPosition),sun));
  float light=shadow(land,vec3(0.,1.,0.))*cloudShade(land);
  float scatterLight=.68+.36*curl.g+.24*cloud.r+.33*radius.y;
  vec3 tint=(vec3(.43,.557,.625)+vec3(1.59,1.33,.978)*light*(.7+pow(facing,4.)))*scatterLight;
  gl_FragColor=vec4(film(scatter(tint,land)),density);
}
`;
function atomize(parent,light,fine,jet,duration,id,gate) {
  const [x,y,z,w,a,speed,down,bottom]=jet;
  const r=createPRNG(5127+id*10493);
  const count=Math.floor((65+w*3.75)*(fine?1:.58));
  const g=new T.InstancedBufferGeometry().copy(new T.PlaneGeometry(1,1));
  const start=[],drag=[];
  for(let i=0;i<count;i++){
    const across=r()-.5;
    const cross=across*(gate?1.67:3.19)+(r()-.5)*(gate?1.3:3.34);
    const velocity=speed*(.939+.25*r()+.116*Math.sin(17*across+id));
    start.push(w*across,velocity,(i+r())/count,.64+.418*r());
    drag.push(cross,w*(r()-.481)*.271,.91+1.65*r(),.047+.052*r());
  }
  g.setAttribute('launch',new T.InstancedBufferAttribute(new Float32Array(start),4));
  g.setAttribute('drag',new T.InstancedBufferAttribute(new Float32Array(drag),4));
  g.instanceCount=count;
  const range=speed*duration;
  g.boundingSphere=new T.Sphere(new T.Vector3(0,(bottom-y)*.5,.5*range),
    Math.hypot(.7*w+65,(y-bottom)*.59+54,range*.88+29));
  const m=light.build(driftVert,driftFrag,{...waterBlend,side:T.DoubleSide,forceSinglePass:true,
    uniforms:{...light.uniforms,stream:{value:new T.Vector4(w,duration,speed,down)},
      reach:{value:(gate?.168:.335)*(fine?1:1.55)}}});
  const plume=new T.Mesh(g,m);
  plume.name='隨流飛沫 '+id;plume.renderOrder=7;
  plume.position.set(x,y,z);plume.rotation.y=a;
  parent.add(plume);
}

const puffVert=/* glsl */`
uniform float clock;
varying vec3 land;
varying vec2 st;
varying float opacity;
varying float shift;
attribute vec4 drift;
attribute vec4 life;
attribute vec3 center;
void main(){
  float u=fract(clock/life.x+life.y);
  vec3 p=(modelMatrix*vec4(center+drift.xyz*u,1.)).xyz;
  p.y+=drift.w*sin(u*3.14159);
  vec2 q=position.xy*life.z*(.74+.87*u);
  vec3 side=vec3(viewMatrix[0][0],viewMatrix[1][0],viewMatrix[2][0]);
  vec3 up=vec3(viewMatrix[0][1],viewMatrix[1][1],viewMatrix[2][1]);
  land=p+side*q.x+up*q.y;
  opacity=life.w*smoothstep(.0,.21,u)*(1.-smoothstep(.46,1.,u));
  st=uv;
  shift=life.y+u*.054;
  gl_Position=projectionMatrix*viewMatrix*vec4(land,1.);
}
`;
const puffFrag=air+/* glsl */`
varying vec2 st;
varying float opacity;
varying float shift;
void main() {
  vec2 q=2.*st-1.;
  float d=dot(q,q);
  vec4 wind=texture(grain,.47*q+shift);
  vec4 detail=texture(grain,q*1.6+shift+wind.ra*.12);
  float a=opacity*max(.0,1.-d)*sat(.48-d+wind.a+detail.g*.66-.25)*(.54+.49*wind.r);
  // 霧片掠過水面時先淡出，水線旁不留下水平的切口。
  a*=smoothstep(.17,5.89,land.y-(${tide.toFixed(1)}));
  if(a<.004)discard;
  vec3 c=vec3(.73,.812,.836)+vec3(.23,.18,.083)*shadow(land,vec3(0.,1.,0.));
  gl_FragColor=vec4(mix(c,film(scatter(vec3(1.),land)),.45),a);
}
`;


// 車輪每轉排汽兩次。蒸氣離開煙囪後在當時的位置上升，橋樓下則從兩側洩出。
// 兩次短汽笛與 audio/foley.py 的開閥時間相同，由聲音端另計傳播所需時間。
const engineVert=/* glsl */`
uniform float clock;
attribute vec4 seed;
varying vec3 land;
varying vec2 st;
varying float opacity;
varying float shift;
void main(){
  const float beat=3.14159265*.815/13.76;
  float u=fract((clock-16.6)/(beat*22.)+seed.x);
  float age=beat*22.*u;
  float stamp=clock-age;
  float valve=smoothstep(18.448,18.506,stamp)*(1.-smoothstep(19.03,19.159,stamp))+
              smoothstep(19.478,19.59,stamp)*(1.-smoothstep(20.82,21.064,stamp));
  float horn=step(.5,seed.w);
  float cork=-5.71+horn*7.04;
  float gate=abs(mod(86.-13.76*(stamp-17.)+cork-27.+57.,114.)-57.);
  float cover=1.-smoothstep(8.,11.,gate);
  float rise=(1.-exp(-.736*age))*(15.+seed.z*5.+horn*6.)+age*2.;
  float spread=(1.-exp(-.446*age))*(3.24+seed.y*1.71);
  vec3 drift=vec3(13.76*age-1.92*age+spread*sin(5.16*stamp),rise,spread*seed.z);
  drift.z+=cover*12.*smoothstep(.0,.55,age);
  drift.y*=1.-cover*(1.-smoothstep(.37,1.41,age));
  vec3 center=vec3(cork,mix(5.89,5.34,horn),0.)+drift;
  center.y+=sin(11.87*stamp)*.74*spread;
  float size=(1.79+spread*1.73+5.81*age)*(.95+.33*seed.z)*mix(1.,.73,horn);
  vec2 q=position.xy*size;
  vec3 side=vec3(viewMatrix[0][0],viewMatrix[1][0],viewMatrix[2][0]);
  vec3 up=vec3(viewMatrix[0][1],viewMatrix[1][1],viewMatrix[2][1]);
  land=(modelMatrix*vec4(center,1.)).xyz+side*q.x+up*q.y;
  opacity=mix(.297,.54*valve,horn)*(1.-.452*cover)*smoothstep(.0,.025,u)*(1.-smoothstep(.16,.99,u));
  st=uv;
  shift=seed.y+.095*age;
  gl_Position=projectionMatrix*viewMatrix*vec4(land,1.);
}
`;
function steamJet(parent,light) {
  const g=new T.InstancedBufferGeometry().copy(new T.PlaneGeometry(1,1));
  const r=createPRNG(719),seed=[];
  for(let j=0;j<22;j++)for(let k=0;k<5;k++){
    seed.push((j+.164*(r()-.5))/22,r(),2*r()-1,k===4?1:0);
  }
  g.instanceCount=seed.length/4;
  g.setAttribute('seed',new T.InstancedBufferAttribute(new Float32Array(seed),4));
  g.boundingSphere=new T.Sphere(new T.Vector3(21,17,0),68);
  const puff=new T.Mesh(g,light.build(engineVert,puffFrag,{...waterBlend}));
  puff.name='汽笛與排汽';puff.renderOrder=8;
  parent.add(puff);
}

// 每個煙囪與飛沫帶各自成批。固定世界座標的發射點供任一格直接回算。
export function spray(light,seed=191) {
  const material=light.build(puffVert,puffFrag,{...waterBlend});
  const rnd=createPRNG(seed);
  return function vent(parent,x,y,z,r,dx,dy,dz,count=10,alpha=.43) {
    const g=new T.InstancedBufferGeometry().copy(new T.PlaneGeometry(1,1));
    const centers=[],drift=[],life=[];
    for(let i=0;i<count;i++) {
      centers.push(x+(rnd()-.5)*r*.67,y+(rnd()-.46)*r*.26,z+(rnd()-.5)*r*.74);
      drift.push(dx+(rnd()-.5)*r,dy*(rnd()*.53+.73),dz+(rnd()-.5)*r,rnd()*.23*r);
      life.push(1.1+rnd()*2.8,(i+rnd())/count,r*(.58+rnd()*.67),alpha*(.55+rnd()*.45));
    }
    for(const [name,values,n] of [['center',centers,3],['drift',drift,4],['life',life,4]]) {
      g.setAttribute(name,new T.InstancedBufferAttribute(new Float32Array(values),n));
    }
    g.instanceCount=count;
    g.boundingSphere=new T.Sphere(new T.Vector3(x,y,z),r*2.98+Math.hypot(dx,dy,dz));
    const mesh=new T.Mesh(g,material);
    mesh.renderOrder=8;
    parent.add(mesh);
  };
}
// 水斗上的兩條濕邊沿切線運動。角度與 Blender 的主軸共用初相，漏下的水離開後改作自由落體。
const spillVert=/* glsl */`
varying vec3 radialN;
varying vec3 land;
varying vec2 st;
varying float travel;
uniform float clock;
uniform vec4 spin;
uniform sampler2D grain;
void main(){
  float r=spin.x,sg=sign(spin.y),omega=abs(spin.y);
  float a=.77+uv.y*1.73;
  float phase=a-omega*clock-sg*(spin.z+spin.w);
  float bead=.5+.5*cos(phase*48.);
  vec2 p=vec2(uv.x,(a/omega-clock));
  vec2 wave=textureLod(grain,p*vec2(.84,.174)+clock*.029,2.35).ra;
  vec2 chop=textureLod(grain,p*vec2(2.6,.672)+wave*.13,2.59).ra;
  // 吃水面略低於護板，貼住水斗的部分被板緣帶起。後半段的水分由排水縫放掉。
  float d=r*(.972+.016*bead+.024*wave.x+.005*chop.x-.027*uv.y);
  float x=-sg*sin(a)*d;
  float y=cos(a)*d;
  float z=(uv.x-.5)*r*(.192+.012*wave.y)+r*.003*(chop.y-.5);
  land=(modelMatrix*vec4(x,y,z,1.)).xyz;
  radialN=mat3(modelMatrix)*vec3(-sg*sin(a),cos(a),0.);
  st=uv;travel=a/omega;
  gl_Position=projectionMatrix*viewMatrix*vec4(land,1.);
}
`;
const spillFrag=air+/* glsl */`
varying vec3 radialN;
uniform vec4 spin;
varying vec2 st;
varying float travel;
void main() {
  float a=.77+st.y*1.73;
  float run=a-abs(spin.y)*clock-sign(spin.y)*(spin.z+spin.w);
  vec2 p=vec2(st.x,travel-clock);
  vec4 f=texture(grain,p*vec2(.866,.21)+clock*.023);
  vec4 h=texture(grain,p*vec2(3.6,.87)+.147*f.rg);
  vec4 detail=texture(shale,p*vec2(6.3,4.34)+.074*h.aa);
  // 接近切線的視角，直接依偏微分取樣會把一整條泡沫抹平。
  float lod=clamp(log2(distance(land,cameraPosition)*.071),.0,7.);
  vec4 small=textureLod(grain,p*vec2(11.2,3.79)+.154*h.ar+.03*detail.rg,lod+.4);
  vec4 frothlet=textureLod(grain,p*vec2(26.4,6.14)+.149*small.rg+.023*h.ag,lod+1.13);
  float blade=pow(.5+.5*cos(run*48.),3.);
  float border=.5-abs(st.x-.5);
  float edge=smoothstep(.0,.093,border-.071*(h.r-.47)-.129*(small.a-.35));
  float wet=.29*f.r+.33*h.g+.31*h.a+.18*small.r+.19*blade;
  float froth=.863*wet+.137*detail.b+.13*blade+.082*small.g+.132*(1.-smoothstep(.0,.157,border));
  float foam=smoothstep(.541,.837,froth);
  vec3 eye=normalize(cameraPosition-land);
  vec3 n=normalize(radialN);
  vec3 bump=vec3(detail.r-.5,detail.g-.5,h.a-.5)+.71*(frothlet.rag-.5);
  n=normalize(n+.673*bump);
  n=n*sign(dot(n,eye));
  float fres=.033+.578*pow(1.-sat(dot(n,eye)),3.);
  vec3 ray=reflect(-eye,n);
  float sunlit=shadow(land,vec3(0.,1.,0.));
  vec3 gleam=horizon(ray)*(.42+.37*sunlit);
  vec3 c=mix(vec3(.016,.089,.095),gleam,fres);
  c=mix(c,vec3(.827,.934,.941)*(.49+.84*small.r),foam);
  c*=vec3(.38,.51,.64)+vec3(1.38,1.147,.897)*sunlit;
  c+=vec3(5.,4.,2.7)*pow(sat(dot(ray,sun)),105.)*sunlit;
  float porous=smoothstep(.397,.824,.128*blade+.235*detail.b+.426*small.a+.113*h.g+.526*frothlet.r);
  float alpha=edge*(.083+.721*foam+.119*wet)*porous*smoothstep(.0,.11,st.y)*(1.-smoothstep(.68,1.,st.y));
  if(alpha<.018)discard;
  gl_FragColor=vec4(film(scatter(c,land)),alpha);
}
`;

// 每片護板上的排水縫各自帶出細水束。t 是離開水斗後的時間，依轉速回推當時
// 的輪緣和瞬時切線。水束的寬度及起伏由出水時間決定，可以直接倒算任一畫格。
const jetVert=/* glsl */`
uniform float clock;
uniform vec4 spin;
uniform sampler2D grain;
attribute vec4 gap;
attribute vec4 spray;
varying vec2 st;
varying vec3 land;
varying float alpha;
varying float timeOut;
void main(){
  float t=uv.y*gap.w;
  float age=clock-t;
  float theta=gap.x+spin.z+spin.w+age*spin.y;
  vec3 radial=vec3(cos(theta),sin(theta),0.);
  vec3 tangent=vec3(-radial.y,radial.x,0.);
  float phase=atan(-sign(spin.y)*radial.x,radial.y);
  float open=smoothstep(.702,1.033,phase)*(1.-smoothstep(1.958,2.784,phase));
  float r=spin.x*1.00125;
  vec2 surge=textureLod(grain,vec2(age*.268,gap.z),.69).ra;
  float exitV=spray.x*(.742+.4*surge.x);
  vec3 lateral=vec3(0.,0.,spray.y+.73*(surge.y-.5));
  vec3 v=exitV*radial+tangent*r*spin.y+lateral;
  vec3 p=radial*r+vec3(0.,-4.905*t*t,gap.y*spin.x)+t*v;
  vec3 dir=radial*(exitV+t*r*spin.y*spin.y)-tangent*(exitV*t*spin.y)+lateral-vec3(0.,9.81*t,0.);
  vec3 center=(modelMatrix*vec4(p,1.)).xyz;
  vec3 toEye=cameraPosition-center;
  float dist=length(toEye);
  vec3 side=normalize(cross(toEye,mat3(modelMatrix)*dir));
  float width=spray.z*open*(1.73-.81*uv.y)*(.539+.719*surge.x);
  land=center+(uv.x-.5)*side*(width+.0011*dist);
  alpha=open*width/max(.012,width+.0011*dist)*(1.-smoothstep(.57,1.,uv.y))*(1.-smoothstep(203.,418.,dist));
  st=uv;timeOut=age+spray.w;
  gl_Position=projectionMatrix*viewMatrix*vec4(land,1.);
}
`;
const jetFrag=air+/* glsl */`
varying vec2 st;
varying float alpha;
varying float timeOut;
void main(){
  if(alpha<.021)discard;
  vec4 glob=texture(grain,vec2(st.x*.13,timeOut*.456));
  vec4 ripple=texture(grain,vec2(st.x*.814,timeOut*2.64)+.186*glob.rg);
  float edge=1.-smoothstep(.19,.538,abs(st.x-.5)+.17*(ripple.g-.46));
  float density=smoothstep(.21+.329*st.y,.817,glob.r*.564+.64*ripple.a);
  float amount=edge*density*alpha;
  if(amount<.018)discard;
  float direct=shadow(land,vec3(0.,1.,0.));
  vec3 c=(vec3(.323,.511,.629)+vec3(1.235,1.136,.923)*direct)*(.427+1.241*ripple.r);
  gl_FragColor=vec4(film(scatter(c,land)),amount*.773);
}
`;

function drain(group,light,uniforms,i) {
  const geo=new T.InstancedBufferGeometry().copy(new T.PlaneGeometry(1,1,1,i===0?72:22));
  const gap=[],drop=[],r=createPRNG(9872+157*i);
  for(let j=0;j<48;j++)for(let k=-5;k<=5;k++){
    if(!k)continue;
    // 採護唇拼縫的橫向位置，外緣連到側箍。
    const z=Math.sign(k)*Math.min(6.156,(Math.abs(k)-.5)*1.367)/68;
    const edge=Math.abs(k)>=4;
    gap.push(Math.PI*j/24,z,r(),.64+r()*1.04);
    drop.push(1.52+r()*2.37,(edge?Math.sign(z):r()-.5)*(.42+r()*2.61),
      (edge?.29:.193)*(.66+.73*r()),21*r());
  }
  geo.setAttribute('gap',new T.InstancedBufferAttribute(new Float32Array(gap),4));
  geo.setAttribute('spray',new T.InstancedBufferAttribute(new Float32Array(drop),4));
  geo.instanceCount=gap.length/4;
  const radius=uniforms.spin.value.x;
  geo.boundingSphere=new T.Sphere(new T.Vector3(),1.55*radius+23);
  const mesh=new T.Mesh(geo,light.build(jetVert,jetFrag,{uniforms,...waterBlend,
    side:T.DoubleSide,forceSinglePass:true}));
  mesh.renderOrder=6;
  group.add(mesh);
}

const sprayVert=/* glsl */`
uniform vec4 spin;
uniform float clock;
attribute vec4 roll;
attribute vec4 kick;
varying vec2 local;
varying vec3 land;
varying float alpha;
void main() {
  float R=spin.x,sg=sign(spin.y),omega=abs(spin.y);
  float age=fract(roll.y+clock*roll.w);
  float t=age/roll.w;
  // 粒子每次重生都找最靠近它的水斗。即使把影片倒轉，水滴的起點也不會變。
  float trigger=omega*(clock-t)+sg*(spin.z+spin.w);
  float stepA=6.28318530718/48.;
  float a=trigger+stepA*floor(.5+(roll.x-trigger)/stepA)+kick.w*.057;
  float c=cos(a),s=sin(a);
  vec3 outwards=vec3(-sg*s,c,0.);
  vec3 vel=vec3(-sg*c,-s,0.)*omega*R;
  vel+=outwards*kick.x+vec3(0.,kick.y,kick.z);
  vec3 p=outwards*(R*.983)+vec3(0.,0.,roll.z*min(R*.1,5.91));
  p+=vel*t;
  p.y-=4.905*t*t;
  vec3 center=(modelMatrix*vec4(p,1.)).xyz;
  float d=distance(center,cameraPosition);
  vec3 worldV=mat3(modelMatrix)*(vel-vec3(0.,9.81*t,0.));
  vec3 side=normalize(cross(worldV,cameraPosition-center));
  vec3 up=normalize(worldV);
  // 對每一簇水滴沿速度向量積分快門時間。靠近鏡頭時只增加散焦，亮度隨擴散面積衰減。
  float r=R*(.00017+.000576*abs(kick.w))*(.87+.52*age);
  float streak=1.85*r+length(worldV)*.0123;
  float width=sqrt(r*r+.00091*pow(1.-smoothstep(5.,32.,d),2.)+.00000046*d*d);
  land=center+position.x*side*width*1.8+position.y*up*streak;
  local=uv*2.-1.;
  alpha=(.218+.478*abs(kick.w))*r/width*smoothstep(.0,.113,age)*
    (1.-smoothstep(.4,1.,age))*(1.-smoothstep(130.,312.,d));
  gl_Position=projectionMatrix*viewMatrix*vec4(land,1.);
}
`;
const sprayFrag=air+/* glsl */`
varying float alpha;
varying vec2 local;
void main() {
  float a=alpha*exp(-3.3*local.x*local.x-1.71*local.y*local.y);
  if(a<.009)discard;
  float l=shadow(land,vec3(0.,1.,0.));
  vec3 c=vec3(.33,.564,.659)+l*vec3(1.54,1.23,.81)+max(.0,local.y)*.77;
  gl_FragColor=vec4(film(scatter(c,land)),a);
}
`;

// 每條弧線有獨立壽命。離開水口的水霧與撞到中段露岩後的反濺共用受力公式。
const mistVert=/* glsl */`
uniform float clock;
attribute vec4 source;
attribute vec4 launch;
varying vec2 local;
varying vec3 land;
varying float alpha;
void main(){
  float age=fract(clock*launch.w+source.w);
  float t=age/launch.w;
  float drag=1.+.052*t;
  vec3 v=launch.xyz;
  vec3 p=source.xyz+v*t;
  p.xz=source.xz+v.xz*t/drag;
  p.y-=4.905*t*t;
  v.xz/=(drag*drag);
  v.y-=9.81*t;
  vec3 center=(modelMatrix*vec4(p,1.)).xyz;
  float d=length(center-cameraPosition);
  vec3 velocity=mat3(modelMatrix)*v;
  vec3 side=normalize(cross(velocity,cameraPosition-center));
  float radius=(.043+source.w*source.w*.186)*(.7+.65*age);
  float size=sqrt(radius*radius+d*d*.00000049);
  float lengthOfJet=size*2.16+length(velocity)*.016;
  land=center+side*position.x*size*2.+position.y*normalize(velocity)*lengthOfJet;
  local=uv*2.-1.;
  alpha=.64*radius/size*smoothstep(0.,.067,age)*(1.-smoothstep(.67,1.,age))*(1.-smoothstep(260.,650.,d));
  gl_Position=projectionMatrix*viewMatrix*vec4(land,1.);
}
`;
function shower(parent,light,fine,stream,seed,bounce=false,gate=false){
  const [x,y,z,w,a,speed,,floor=tide]=stream;
  const airTime=bounce?1.62:Math.sqrt(2*(y-floor)/9.81);
  const r=createPRNG(8751+seed);
  const count=Math.ceil((bounce?168:gate?327:416)*w*(fine?1:.12));
  const geo=new T.InstancedBufferGeometry().copy(new T.PlaneGeometry(1,1));
  const points=new Float32Array(count*4),jets=new Float32Array(count*4);
  for(let j=0;j<count;j++){
    const u=r()-.5;
    const flow=1+.137*Math.sin(17*u+seed)+.126*Math.cos(31*u);
    const t=airTime*(.54+.51*r());
    points.set([u*w,(r()-.5)*1.37,(r()-.39)*w*.2,r()],j*4);
    if(gate)jets.set([u*2.02+(r()-.5)*1.32,(r()-.5)*1.3-.41,speed*(.921+.195*r()),1/t],j*4);
    else if(bounce)jets.set([14*(r()-.5),1.4+9.82*r(),(r()+.21)*speed,1/t],j*4);
    else jets.set([u*3.9+(r()-.5)*2.77,(r()-.5)*3.47,speed*(flow+.264*(r()-.27)),1/t],j*4);
  }
  geo.setAttribute('source',new T.InstancedBufferAttribute(points,4));
  geo.setAttribute('launch',new T.InstancedBufferAttribute(jets,4));
  geo.instanceCount=count;
  // 取最長壽命與初速的上下界，也容納從岩棚濺起的水滴。
  geo.boundingSphere=new T.Sphere(new T.Vector3(0,bounce?0:-(y-floor)*.5,speed*airTime*.5),
    Math.hypot(w*.5+airTime*(bounce?8:4)+2,bounce?36:(y-floor)*.61+2*airTime+3,speed*airTime*1.11+w*.13+3));
  const sheet=new T.Mesh(geo,light.build(mistVert,sprayFrag,{...waterBlend,
    side:T.DoubleSide,forceSinglePass:true}));
  sheet.position.set(x,y,z);sheet.rotation.y=a;sheet.renderOrder=10;
  parent.add(sheet);
}

export const lipAngle=Math.atan2(.997,68.078);
function wetWheel(parent,light,fine,data,i,rnd){
  const [x,y,z,r,a,omega]=data;
  const group=new T.Group();group.position.set(x,y,z);group.rotation.y=a;
  // 在 Blender 中，護唇出水口比葉片軸線超前約一公尺。先把它換成輪心角，
  // 讓排水束、飛沫和貼著水斗的泡沫共用出水位置。
  const uniforms={...light.uniforms,spin:{value:new T.Vector4(r,omega,.43*i,lipAngle)}};
  const options={uniforms,...waterBlend,side:T.DoubleSide,forceSinglePass:true};
  const wet=new T.Mesh(new T.PlaneGeometry(1,1,fine?(i===0?192:39):13,fine?(i===0?1120:149):62),light.build(spillVert,spillFrag,options));
  wet.geometry.boundingSphere=new T.Sphere(new T.Vector3(-Math.sign(omega)*r*.8,0,0),r);
  wet.renderOrder=4;group.add(wet);
  if([0,4,5,6].includes(i)) {
    if(fine)drain(group,light,uniforms,i);
    const g=new T.InstancedBufferGeometry().copy(new T.PlaneGeometry(1,1));
    const count=fine?(i===0?22400:11200):1560, roll=[],kick=[];
    for(let j=0;j<count;j++) {
      const angle=.77+1.62*rnd()**1.35;
      const s=rnd()<.5?-1:1;
      roll.push(angle,rnd(),s*(1-rnd()**3),.38+.82*rnd());
      kick.push(1.4+rnd()*6.1,(rnd()-.27)*8.6,s*(.36+rnd()**1.7*7.45),rnd()*2-1);
    }
    g.setAttribute('roll',new T.InstancedBufferAttribute(new Float32Array(roll),4));
    g.setAttribute('kick',new T.InstancedBufferAttribute(new Float32Array(kick),4));
    g.instanceCount=count;
    g.boundingSphere=new T.Sphere(new T.Vector3(-Math.sign(omega)*r*.87,-.2*r,0),r*1.6+51);
    const m=new T.Mesh(g,light.build(sprayVert,sprayFrag,options));
    m.renderOrder=11;group.add(m);
  }
  parent.add(group);
}

// 河道的第二個鏡頭沿水平面翻轉。用斜近裁切面剔掉水下的墩柱，保留拱洞及穿行的船。
function reflection(env,light,fine) {
  const target=new T.WebGLRenderTarget(fine?960:2,fine?540:2,{depthBuffer:true});
  const mirror=new T.PerspectiveCamera();
  const focus=new T.Vector3(),worldPlane=new T.Plane(new T.Vector3(0,1,0),-tide-.12);
  const plane=new T.Plane(),clip=new T.Vector4(),q=new T.Vector4(),vp=new T.Matrix4();
  const factor={value:0};
  const uniforms={...light.uniforms,waterVP:{value:vp},flowRate:{value:new T.Vector2(...current)},reflected:{value:target.texture},reflectOn:factor};
  function update(t,renderer,scene,eye,water,lake) {
    const f=fine&&water.visible?Math.min(1,Math.max(0,(t-16.2)*.38),Math.max(0,(32.5-t)*.462)):0;
    factor.value=f*f*(3-2*f);
    if(factor.value<=0)return;
    mirror.copy(eye);
    mirror.position.y=2*tide-eye.position.y;
    eye.getWorldDirection(focus);
    focus.y=-focus.y;focus.add(mirror.position);
    mirror.up.setFromMatrixColumn(eye.matrixWorld,1);
    mirror.up.y=-mirror.up.y;
    mirror.lookAt(focus);
    mirror.updateMatrixWorld();
    // 河岸的倒影會隨波面偏移，先在相機四周多拍一點。
    mirror.zoom*=.93;
    mirror.far=4400;
    mirror.updateProjectionMatrix();
    vp.multiplyMatrices(mirror.projectionMatrix,mirror.matrixWorldInverse);
    plane.copy(worldPlane).applyMatrix4(mirror.matrixWorldInverse);
    clip.set(plane.normal.x,plane.normal.y,plane.normal.z,plane.constant);
    q.set(Math.sign(clip.x),Math.sign(clip.y),1,1).applyMatrix4(mirror.projectionMatrixInverse);
    clip.multiplyScalar(2/clip.dot(q));
    const m=mirror.projectionMatrix.elements;
    m[2]=clip.x;m[6]=clip.y;m[10]=clip.z+1;m[14]=clip.w;
    mirror.projectionMatrixInverse.copy(mirror.projectionMatrix).invert();
    const old=renderer.getRenderTarget();
    // 只移出承接反光的河面，讓水簾、蒸汽、浪花與船身一起映進水裡。
    const visible=lake.visible;
    lake.visible=false;
    renderer.setRenderTarget(target);
    try {renderer.render(scene,mirror);}
    finally {renderer.setRenderTarget(old);lake.visible=visible;}
  }
  env.onDispose(()=>target.dispose());
  return {uniforms,update};
}

const lakeVert=/* glsl */`
varying vec3 land;
void main() {
  land=(modelMatrix*vec4(position,1.)).xyz;
  gl_Position=projectionMatrix*viewMatrix*vec4(land,1.);
}
`;
const lakeFrag=air+/* glsl */`
uniform mat4 waterVP;
uniform vec2 flowRate;
uniform sampler2D reflected;
uniform float reflectOn;
// 幾列斜向長波在河谷裡交錯。短波受風，長波隨主流向南下行。
vec2 wave(vec2 p,vec2 axis,float k,float slope){
  float phase=dot(axis,p)*k-sqrt(9.81*k)*clock;
  return slope*axis*cos(phase);
}
void main(){
  vec2 p=land.xz;
  vec2 flow=p-flowRate*clock;
  vec4 wind=texture(grain,flow*.0062+vec2(.17,.74));
  vec4 fold=texture(grain,flow*vec2(.018,.061)+.093*wind.ra+vec2(.013,-.014)*clock);
  vec4 fine=texture(grain,flow*vec2(.092,.266)+.114*fold.ar+vec2(-.037,.052)*clock);
  vec2 q=flow+5.97*(wind.ar-.5);
  vec2 perturb=wave(q,vec2(.287,.958),.678,.026)
               +wave(q,vec2(-.561,.828),1.26,.018)
               +wave(q,vec2(.734,.679),2.34,.014);
  perturb=(perturb+.118*(fold.ra-.5)+.107*(fine.ra-.5))*(.673+.688*wind.r);
  vec3 n=normalize(vec3(perturb.x,1.,perturb.y));
  vec3 view=normalize(land-cameraPosition),rd=reflect(view,n);
  float sh=shadow(land,vec3(0,1,0))*cloudShade(land);
  float fres=.026+.924*pow(1.-sat(-dot(n,view)),5.);
  float glint=pow(sat(dot(rd,sun)),560.);
  float hue=sat(.31+.55*wind.g+.39*(wind.a-.47));
  vec3 deep=mix(vec3(.004,.027,.029),vec3(.009,.066,.056),hue);
  vec3 c=deep+sh*vec3(.014,.158,.118)*(.396+.97*hue);
  vec3 sky=horizon(rd)*(.34+.39*sh);
  c=mix(c,sky,fres)+vec3(13.,10.,6.)*glint*sh;
  float comb=smoothstep(.718,.946,.48*fold.r+.39*fine.a+.26*wind.g);
  c+=vec3(.47,.62,.58)*comb;
  vec3 result=film(scatter(c,land));
  if(reflectOn>0.){
    // 長波改變景物位置，短波將簷燈與天空的反光切成閃爍的碎片。
    vec4 clip=waterVP*vec4(land,1.);
    vec2 uv=clip.xy/clip.w*.5+.5;
    vec2 offset=perturb*vec2(.079,.173);
    vec2 uv0=clamp(uv+offset,vec2(.006),vec2(.994));
    vec2 lobe=.27*offset+vec2(.00061,.00137);
    vec3 mirror=texture(reflected,uv0).rgb;
    vec3 a=texture(reflected,uv0+lobe).rgb;
    vec3 b=texture(reflected,uv0-lobe).rgb;
    vec3 reflectedLight=sqrt(.56*mirror*mirror+.22*(a*a+b*b))*vec3(.823,.947,.935);
    float w=sat(.378+fres*1.39+.095*fold.a+.091*sat(-perturb.y*8.));
    result=mix(result,reflectedLight,reflectOn*w);
    result+=vec3(.15,.16,.168)*smoothstep(.69,.96,fine.g)*sh;
  }
  gl_FragColor=vec4(result,1.);
}
`;

// 以落水速度估計反濺高度。兩股水在落點交會，浪峰從不規則的水舌邊緣向外走。
const poolVert=/* glsl */`
uniform float clock;
uniform sampler2D grain;
uniform vec3 impact;
uniform vec2 runoff;
varying vec3 land;
varying vec2 span;
varying float crest;
void main(){
  vec2 halfSize=vec2(impact.x*.63+impact.y,impact.y*1.16);
  vec2 p=(uv*2.-1.)*halfSize;
  vec4 cell=textureLod(grain,p*.0247+vec2(.179*impact.z,-.048*clock),1.);
  vec4 fold=textureLod(grain,p*.067+vec2(.047*clock,.219*impact.x),1.);
  vec2 q=p+vec2(cell.a-.5,cell.r-.5)*4.6;
  float r=length(vec2(max(0.,abs(q.x)-.386*impact.x),q.y));
  float f=r/impact.y;
  float t=clock+impact.x*.073;
  float a=sin(.843*r-2.876*t+4.28*cell.g+2.14*fold.a);
  float b=sin(1.56*r-3.912*t+3.71*cell.a+2.17*fold.r);
  float wave=.64*a+.36*b;
  float edge=1.-smoothstep(.0,1.,f);
  // 渦流的中央下陷，四周水舌向上翻。越遠的泡沫被支流與河水帶得越遠。
  float rim=smoothstep(.031,.142,f)*(1.-smoothstep(.157,.492,f));
  float roll=rim*(.13+.79*cell.a+.54*fold.r+.28*wave);
  float height=.067+impact.z*edge*(.279+.191*wave+.233*fold.g+roll);
  vec2 pos=p+runoff*(f+.73*f*f);
  span=p;
  crest=.51*wave+.22*fold.g+.298*roll;
  land=(modelMatrix*vec4(pos.x,height,pos.y,1.)).xyz;
  gl_Position=projectionMatrix*viewMatrix*vec4(land,1.);
}
`;
const poolFrag=air+/* glsl */`
uniform vec3 impact;
varying vec2 span;
varying float crest;
void main(){
  vec2 offset=vec2(clamp(span.x,-.386*impact.x,.386*impact.x),0.);
  vec2 delta=span-offset;
  float r=length(delta);
  float f=r/impact.y;
  if(f>=1.)discard;
  vec2 dir=delta/max(1.,r);
  vec2 p=span*.0347+impact.x*.065;
  vec4 stream=texture(grain,p*.44-.023*clock);
  // 以兩個相位重疊對流。讓泡沫跟著水流拉出細帶，放開後不會在週期邊界跳動。
  float u=fract(.364*clock+impact.z*.714),v=fract(u+.5);
  vec2 drift=(dir+.61*(stream.ar-.5))*(.546-.227*f);
  vec2 pa=p-(u-.5)*drift,pb=p-(v-.5)*drift;
  float balance=smoothstep(0.,1.,abs(u*2.-1.));
  vec4 a=texture(grain,pa),b=texture(grain,pb);
  vec4 cell=mix(a,b,balance);
  vec4 foam=mix(texture(grain,pa*3.76+a.ra*.291),texture(grain,pb*3.76+b.ra*.291),balance);
  vec4 dust=texture(grain,p*13.17+foam.ag*.57+clock*.123);
  float noise=.483*(cell.a-.5)+.244*(foam.r-.5)+.292*(dust.a-.5);
  float spread=f+.69*(stream.g-.48)+.172*(cell.r-.5);
  float head=1.-smoothstep(.0,.618,spread);
  float lace=1.-smoothstep(.036,.187,abs(foam.a-.51+noise));
  float swell=.177*(cell.g-.5)+.189*(stream.a-.5)+.19*(foam.g-.5);
  float white=smoothstep(.491,.861,.323+noise+swell+.382*head+.216*crest+.117*lace);
  float body=1.-smoothstep(.018,.961,spread);
  float opacity=(.378*body+.834*white+.087*lace)*(1.-smoothstep(.53,1.,f));
  if(opacity<.009)discard;
  vec3 n=normalize(cross(dFdx(land),dFdy(land)));
  float sh=shadow(land,vec3(0.,1.,0.))*cloudShade(land);
  vec3 spray=vec3(.419,.557,.652)+sh*vec3(1.792,1.529,1.23)*(.17+.95*abs(dot(n,sun)));
  vec3 water=mix(vec3(.016,.088,.081),vec3(.081,.247,.209),sat(body+.23*crest));
  vec3 c=mix(water,spray,sat(.84*white+.136*body+.179*lace));
  c*=(.51+.68*dust.a+.167*crest+.247*noise)*(.52+.49*abs(n.y));
  gl_FragColor=vec4(film(scatter(c,land)),min(.97,opacity));
}
`;

// 落點周圍的水花由水舌下方射出，依垂直速度算到回落河面的時間。
function rebound(parent,light,fine,x,z,width,angle,speed,id){
  const n=Math.ceil(width*(fine?224:42)),rand=createPRNG(7829+id);
  const g=new T.InstancedBufferGeometry().copy(new T.PlaneGeometry(1,1));
  const origins=new Float32Array(n*4),jets=new Float32Array(n*4);
  for(let j=0;j<n;j++){
    const u=rand()-.5,side=rand()<.42?-1:1;
    const a=rand()*Math.PI,wind=side*Math.sin(a);
    const sourceY=.77+rand()*.791;
    const vy=speed*(.078+.166*rand()**1.76);
    const power=speed*(.066+.133*rand());
    const life=(vy+Math.sqrt(vy*vy+19.62*sourceY))/9.81;
    origins.set([width*u+Math.cos(a)*3.07,sourceY,wind*(1.17+3.18*rand()),rand()],j*4);
    jets.set([Math.cos(a)*power*.61+u*6.7,vy,wind*power+1.27,1/life],j*4);
  }
  g.setAttribute('source',new T.InstancedBufferAttribute(origins,4));
  g.setAttribute('launch',new T.InstancedBufferAttribute(jets,4));
  g.instanceCount=n;
  g.boundingSphere=new T.Sphere(new T.Vector3(0,5,0),width*.54+66);
  const mesh=new T.Mesh(g,light.build(mistVert,sprayFrag,{...waterBlend,side:T.DoubleSide,forceSinglePass:true}));
  mesh.name='閘下反濺';mesh.renderOrder=10;
  mesh.position.set(x,tide,z);mesh.rotation.y=angle;
  parent.add(mesh);
}

function pool(parent,light,fine,x,z,width,angle,speed,id,gate){
  const spread=Math.min(46.,7.12+.53*width+.227*speed);
  const height=Math.max(.295,Math.min(1.65,speed*.0227));
  const c=Math.cos(angle),s=Math.sin(angle);
  const [east,south]=current;
  const runoff=new T.Vector2(east*c-south*s,east*s+south*c+(gate?1.81:.74));
  const g=new T.PlaneGeometry(1,1,fine?86:38,fine?64:28);
  const uniforms={...light.uniforms,runoff:{value:runoff},impact:{value:new T.Vector3(width,spread,height)}};
  const wave=new T.Mesh(g,light.build(poolVert,poolFrag,{...waterBlend,side:T.DoubleSide,forceSinglePass:true,uniforms}));
  // 內外兩層主流著水位置有別，浪花從兩者之間往外流。
  if(gate){x-=1.76*s;z-=1.76*c;rebound(parent,light,fine,x,z,width,angle,speed,id);}
  wave.name='落水湧浪';
  wave.position.set(x,tide,z);wave.rotation.y=angle;
  wave.renderOrder=1;
  g.boundingSphere=new T.Sphere(new T.Vector3(),Math.hypot(width*.63+spread,spread*1.16,5.)+14);
  parent.add(wave);
}

export function river(env,scene,light,fine) {
  const all=new T.Group();all.name='瀑布與河道';scene.add(all);
  const vent=spray(light),drift=spray(light,29198);
  const mirror=reflection(env,light,fine);
  const lake=new T.Mesh(new T.PlaneGeometry(15000,15000),light.build(lakeVert,lakeFrag,{uniforms:mirror.uniforms}));
  lake.position.y=tide;lake.rotation.x=-Math.PI/2;
  lake.renderOrder=10;all.add(lake);
  const rnd=createPRNG(330);
  const pours=[];
  function pour(x,y,z,width,a,speed,down=0,bottom=tide,layers=2,wild=0,gate=0) {
    pours.push({x,y,z,width,a,speed,down,bottom,layers,wild,gate});
    const duration=(Math.sqrt(down*down+19.62*(y-bottom))-down)/9.81;
    const range=speed*duration/(1+.052*duration);
    if((wild===1||gate)&&duration>4.3)atomize(all,light,fine,
      [x,y,z,width,a,speed,down,bottom],duration,pours.length,gate);
    if(gate){
      shower(all,light,fine,[x,y,z,width,a,speed,down,bottom],Math.round(x)*19+78,false,true);
      for(const level of [.52,.714,.81]){
        const fall=level*duration;
        const mid=speed*fall/(1+.052*fall);
        drift(all,x+Math.sin(a)*mid,y-4.905*fall*fall,z+Math.cos(a)*mid,width*(.26+.783*level),
          3+speed*Math.sin(a)*.48,-18.2-14*level,speed*Math.cos(a)*.61,15,.081+.091*level);
      }
    }
    for(let i=0;i<layers;i++){
      const g=new T.PlaneGeometry(1,1,fine?(wild||gate?79:37):18,wild||gate?62:36);
      const uniforms={...light.uniforms,fall:{value:new T.Vector4(width*(1-.18*i),duration,speed*(1-.057*i),down)},wild:{value:wild},gate:{value:gate},salt:{value:rnd()*17}};
      const m=new T.Mesh(g,light.build(curtainVert,curtainFrag,{uniforms,...waterBlend,side:T.DoubleSide,forceSinglePass:true}));
      m.position.set(x-i*Math.sin(a),y,z-i*Math.cos(a));
      m.rotation.y=a;
      g.boundingSphere=new T.Sphere(new T.Vector3(0,(bottom-y)/2,range/2),Math.hypot(width*1.04+6,(y-bottom)*.5,range*.89+width*.159+5));
      m.renderOrder=3;
      all.add(m);
    }
    const px=x+Math.sin(a)*range,pz=z+Math.cos(a)*range;
    if((fine||gate)&&bottom===tide)pool(all,light,fine,px,pz,width,a,down+9.81*duration,pours.length,gate);
    vent(all,px,bottom+1,pz,width*1.73,9,width*.8,4,12,.27);
    if(bottom===tide)vent(all,px,bottom+2,pz,width*3.9,28,width*.8,4,9,.23);
  }
  // 自然水源設在岩層內。上方的山泉先集中，再沿斷壁散開。
  for(const source of cataracts){
    const [x,y,z,w,a,v,fall,floor,layers]=source;
    pour(x,y,z,w,a,v,fall,floor,layers,1);
  }
  for(const i of isles.keys())pour(...spring(i),2,.74);
  for(const [i,data] of mills.entries()){
    const [x,y,z,r,a,omega]=data;
    const side=Math.sign(omega);
    // 水從高處的木槽配送，落下擊中朝下運動的輪緣。
    const offset=-r*.56*side;
    const px=x+offset*Math.cos(a),pz=z-offset*Math.sin(a);
    pour(px,y+r*1.036,pz,.18*r,a-side*Math.PI/2,millFlow(r),1.9,y+r*.636,3);
    wetWheel(all,light,fine,data,i,rnd);
    const lip=-side*r*.711,free=a+side*Math.PI*.5;
    pour(x+lip*Math.cos(a),y-r*.67,z-lip*Math.sin(a),.208*r,free,4.76,8.97,tide,2);
    pour(x+lip*1.21*Math.cos(a),y-r*.5,z-lip*1.21*Math.sin(a),.139*r,free,1.87,9.47,tide,1);
    for(let j=0;j<5;j++){
      const angle=.89+.309*j;
      const q=-r*side*Math.sin(angle);
      vent(all,x+q*Math.cos(a),y+r*Math.cos(angle),z-q*Math.sin(a),r*(.25+(j%3)*.06),-5*side,-4,3,11,.25);
    }
  }
  // 斷崖將左側水流隔成三段。中段的水被岩棚截住，從外緣再次落下。
  pour(-124,252,9,15,.368,13.66,3.1,210,2,.97);
  for(const i of [1,2,3,4,5,6,7,8,11]){
    const stream=cataracts[i];
    shower(all,light,fine,stream,i);
    const [x,y,z,w,a,v]=stream;
    const run=1.71*v;
    vent(all,x+Math.sin(a)*run,y-16,z+Math.cos(a)*run,w,3,-24,2,11,.17);
  }
  for(const [i,p] of [[-124,253,10,17,.4,10],[-113,214,43,21,1.28,11],
      [-137.6,173,45.9,30,.53,7]].entries()){
    const [x,y,z,w,a]=p;
    shower(all,light,fine,p,i+19,true);
    vent(all,x,y,z,w*1.26,7*Math.sin(a),13,7*Math.cos(a),19,.37);
    vent(all,x,y-1,z,w*1.81,9*Math.sin(a),-17,9*Math.cos(a),14,.214);
  }
  // 西岸落水劈過橫出的岩棚，撞擊處往上翻出水氣。
  const sprayWest=spray(light,291368);
  shower(all,light,fine,cataracts[0],44);
  shower(all,light,fine,[-519,280,164,22,1.3,9],93,true);
  sprayWest(all,-518,279,166,37,14,15,6,18,.32);
  sprayWest(all,-515,268,170,47,9,-43,5,15,.196);
  return {all,vent,pour,pours,exhaust:parent=>steamJet(parent,light),reflect(t,layer){mirror.update(t,layer.renderer,scene,layer.camera,all,lake);}};
}
