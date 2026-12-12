// 從水源到浪花的同一拋物線。v 是水離開邊緣後經過的秒數比例，等時條紋會隨落差加速。
import { THREE as T } from '../../engine/three.js';
import { createPRNG } from '../../engine/core.js';
import { air } from './daylight.js?v=983165a27168';
import { tide, mills, isles } from './layout.js?v=983165a27168';

const curtainVert=/* glsl */`
varying vec3 land;
varying vec2 st;
varying float travel;
uniform float clock;
uniform sampler2D grain;
uniform vec4 fall;
uniform float salt;
void main(){
  float drop=uv.y*fall.y;
  float age=clock-drop;
  float stretch=1.+.16*uv.y+.37*uv.y*uv.y;
  vec2 wiggle=textureLod(grain,vec2(uv.x*.72+salt,age*.144),.1).ra-.5;
  float strand=textureLod(grain,vec2(uv.x*.92,salt),.7).r;
  float u=(uv.x-.5)*fall.x*stretch+wiggle.r*uv.y*4.6;
  u+=.23*uv.y*fall.x*textureLod(grain,vec2(uv.y*.47+age*.017,salt),1.).g;
  float w=fall.z*drop/(1.+.052*drop)+uv.y*wiggle.g*3.7+(strand-.48)*fall.x*.21;
  float y=-4.905*drop*drop-fall.w*drop;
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
void main(){
  float age=clock-travel;
  vec2 g=vec2(st.x*fall.x*.088+salt,age*.241);
  vec4 slow=texture(grain,g*vec2(.47,.85));
  vec2 fineUV=g*vec2(6.,2.41)+slow.r*.1;
  vec4 band=texture(grain,fineUV);
  vec4 fine=texture(grain,g*vec2(14.,5.24)+.05*band.r);
  float ridge=texture(grain,vec2(st.x*1.6+salt,.014*age)).a;
  float body=smoothstep(0.,.12,.5-abs(st.x-.5)-.062*slow.r);
  float waves=.49*slow.r+.28*band.a+.23*fine.r;
  float density=body*(.48*ridge+.54*waves+st.y*.46*(band.r-.6));
  float alpha=smoothstep(.11,.61,density)*(.8-.31*st.y);
  if(alpha<.013)discard;
  float white=sat((waves-.26)*1.85+.11*ridge);
  vec3 foam=mix(vec3(.119,.29,.25),vec3(.89,.975,.94),white+.1*st.y);
  float sc=shadow(land,vec3(0.,1.,0.))*cloudShade(land);
  vec3 c=foam*(vec3(.464,.698,.87)+sc*vec3(1.56,1.34,.91))*(.61+.44*fine.g);
  gl_FragColor=vec4(film(scatter(c,land)),alpha);
}
`;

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
  if(a<.004)discard;
  vec3 c=vec3(.73,.812,.836)+vec3(.23,.18,.083)*shadow(land,vec3(0.,1.,0.));
  gl_FragColor=vec4(mix(c,film(scatter(vec3(1.),land)),.45),a);
}
`;

// 每個煙囪與飛沫帶各自成批。固定世界座標的發射點供任一格直接回算。
export function spray(light) {
  const material=light.build(puffVert,puffFrag,{transparent:true,depthWrite:false});
  const rnd=createPRNG(191);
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
    g.boundingSphere=new T.Sphere(new T.Vector3(x,y,z),r*2+Math.hypot(dx,dy,dz));
    const mesh=new T.Mesh(g,material);
    mesh.renderOrder=8;
    parent.add(mesh);
  };
}
// 水斗上的兩條濕邊沿切線運動。角度與 Blender 的主軸共用初相，漏下的水離開後改作自由落體。
const spillVert=/* glsl */`
varying vec3 land;
varying vec2 st;
varying float travel;
uniform float clock;
uniform vec4 spin;
uniform sampler2D grain;
void main(){
  float r=spin.x,sg=sign(spin.y),omega=abs(spin.y);
  float a=.77+uv.y*1.73;
  vec2 noise=textureLod(grain,vec2(.79*uv.x,(clock-a/omega)*.109),.1).ra;
  float d=r*(.966+.046*noise.x+.027*noise.y);
  float x=-sg*sin(a)*d;
  float y=cos(a)*d;
  float z=(uv.x-.5)*r*(.198+.046*noise.y)+r*.013*noise.x;
  land=(modelMatrix*vec4(x,y,z,1.)).xyz;
  st=uv;travel=a/omega;
  gl_Position=projectionMatrix*viewMatrix*vec4(land,1.);
}
`;
const spillFrag=air+/* glsl */`
uniform vec4 spin;
varying vec2 st;
varying float travel;
void main() {
  float a=.77+st.y*1.73;
  float run=a-abs(spin.y)*clock-sign(spin.y)*spin.z;
  vec2 p=vec2(st.x,travel-clock);
  vec4 f=texture(grain,p*.34);
  vec4 h=texture(grain,p*vec2(3.6,.87)+.04*f.rg);
  float blade=cos((run-1.570796)*48.);
  float edge=smoothstep(.0,.13,.5-abs(st.x-.5));
  float wet=(f.r+h.g*.7+.27*h.a+.16*blade);
  float foam=sat((wet-.69)*1.36);
  vec3 c=mix(vec3(.048,.28,.26),vec3(.86,.95,.88),foam);
  c*=vec3(.46,.61,.77)+vec3(1.43,1.08,.79)*shadow(land,vec3(0.,1.,0.));
  float alpha=edge*sat(wet-.31)*smoothstep(0.,.11,st.y)*(1.-smoothstep(.67,1.,st.y));
  gl_FragColor=vec4(film(scatter(c,land)),alpha*.86);
}
`;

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
  float trigger=omega*(clock-t)+sg*spin.z;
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
  float radius=R*(.00074+.002*abs(kick.w))*(.82+.54*age);
  float streak=radius*1.6+length(worldV)*.011;
  land=center+position.x*side*radius*1.5+position.y*up*streak;
  local=uv*2.-1.;
  alpha=(.45+.46*abs(kick.w))*(1.-smoothstep(.44,1.,age))*(1.-smoothstep(120.,340.,d));
  gl_Position=projectionMatrix*viewMatrix*vec4(land,1.);
}
`;
const sprayFrag=air+/* glsl */`
varying float alpha;
varying vec2 local;
void main() {
  float a=alpha*sat(1.27-1.41*dot(local,local));
  if(a<.023)discard;
  float l=shadow(land,vec3(0.,1.,0.));
  vec3 c=vec3(.33,.564,.659)+l*vec3(1.54,1.23,.81)+max(.0,local.y)*.77;
  gl_FragColor=vec4(film(scatter(c,land)),a);
}
`;

function wetWheel(parent,light,fine,data,i,rnd){
  const [x,y,z,r,a,omega]=data;
  const group=new T.Group();group.position.set(x,y,z);group.rotation.y=a;
  const uniforms={...light.uniforms,spin:{value:new T.Vector4(r,omega,.43*i,0)}};
  const options={uniforms,transparent:true,depthWrite:false,side:T.DoubleSide,forceSinglePass:true};
  const wet=new T.Mesh(new T.PlaneGeometry(1,1,fine?23:9,fine?88:36),light.build(spillVert,spillFrag,options));
  wet.geometry.boundingSphere=new T.Sphere(new T.Vector3(-Math.sign(omega)*r*.8,0,0),r);
  wet.renderOrder=4;group.add(wet);
  if([0,4,5,6].includes(i)) {
    const g=new T.InstancedBufferGeometry().copy(new T.PlaneGeometry(1,1));
    const count=fine?7200:970, roll=[],kick=[];
    for(let j=0;j<count;j++) {
      const angle=.77+1.62*rnd()**1.35;
      const s=rnd()<.5?-1:1;
      roll.push(angle,rnd(),s*(1-rnd()**3),.38+.82*rnd());
      kick.push(1.4+rnd()*6.1,(rnd()-.27)*8.6,s*(.36+rnd()**1.7*7.45),rnd()*2-1);
    }
    g.setAttribute('roll',new T.InstancedBufferAttribute(new Float32Array(roll),4));
    g.setAttribute('kick',new T.InstancedBufferAttribute(new Float32Array(kick),4));
    g.instanceCount=count;
    g.boundingSphere=new T.Sphere(new T.Vector3(-Math.sign(omega)*r*.87,-.2*r,0),r*1.58);
    const m=new T.Mesh(g,light.build(sprayVert,sprayFrag,options));
    m.renderOrder=11;group.add(m);
  }
  parent.add(group);
}

// 河道的第二個鏡頭沿水平面翻轉。用斜近裁切面剔掉水下的墩柱，保留拱洞及穿行的船。
function reflection(env,light,fine) {
  const target=new T.WebGLRenderTarget(fine?704:2,fine?396:2,{depthBuffer:true});
  const mirror=new T.PerspectiveCamera();
  const focus=new T.Vector3(),worldPlane=new T.Plane(new T.Vector3(0,1,0),-tide-.12);
  const plane=new T.Plane(),clip=new T.Vector4(),q=new T.Vector4(),vp=new T.Matrix4();
  const factor={value:0};
  const uniforms={...light.uniforms,waterVP:{value:vp},reflected:{value:target.texture},reflectOn:factor};
  function update(t,renderer,scene,eye,water) {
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
    water.visible=false;
    renderer.setRenderTarget(target);
    try {renderer.render(scene,mirror);}
    finally {renderer.setRenderTarget(old);water.visible=true;}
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
uniform sampler2D reflected;
uniform float reflectOn;
void main() {
  vec2 p=land.xz;
  vec2 q=p*.047-vec2(clock*.013,clock*.099);
  vec4 ripple=texture(grain,q*vec2(.48,1.91));
  vec4 foam=texture(grain,p*.009+vec2(clock*.005,clock*.011));
  vec4 small=texture(grain,q*vec2(2.4,6.6)+.23*foam.g);
  vec2 perturb=ripple.ra*.12+small.rg*.076+foam.ra*.055-.115;
  vec3 n=normalize(vec3(perturb.x,1.,perturb.y));
  vec3 view=normalize(land-cameraPosition),rd=reflect(view,n);
  float sh=shadow(land,vec3(0,1,0))*cloudShade(land);
  vec3 c=mix(vec3(.015,.059,.061),vec3(.045,.258,.205),sh);
  vec3 glitter=horizon(rd)*(.36+.37*sh);
  float fres=.054+.54*pow(1.-sat(-dot(n,view)),4.);
  float glint=pow(sat(dot(rd,sun)),320.);
  c=mix(c,glitter,fres)+vec3(8.,6.,3.)*glint*sh;
  c+=vec3(.47,.62,.58)*smoothstep(.71,.93,foam.r*.55+ripple.a*.36+small.r*.18);
  vec3 result=film(scatter(c,land));
  if(reflectOn>0.){
    vec4 clip=waterVP*vec4(land,1.);
    vec2 uv=clip.xy/clip.w*.5+.5;
    vec2 offset=perturb*vec2(.085,.138);
    vec2 q=clamp(uv+offset,vec2(.002),vec2(.998));
    vec3 reflectedLight=texture(reflected,q).rgb;
    reflectedLight+=texture(reflected,q+offset*.39).rgb;
    reflectedLight+=texture(reflected,q-offset*.35).rgb;
    reflectedLight*=vec3(.279,.326,.334);
    float w=sat(.54+fres*1.13+.077*small.g);
    result=mix(result,reflectedLight,reflectOn*w);
    result+=vec3(.15,.16,.168)*smoothstep(.72,.99,small.g)*sh;
  }
  gl_FragColor=vec4(result,1.);
}
`;

export function river(env,scene,light,fine) {
  const all=new T.Group();all.name='瀑布與河道';scene.add(all);
  const vent=spray(light);
  const mirror=reflection(env,light,fine);
  const lake=new T.Mesh(new T.PlaneGeometry(15000,15000),light.build(lakeVert,lakeFrag,{uniforms:mirror.uniforms}));
  lake.position.y=tide;lake.rotation.x=-Math.PI/2;
  lake.renderOrder=10;all.add(lake);
  const rnd=createPRNG(330);
  function pour(x,y,z,width,a,speed,down=0,bottom=tide,layers=2) {
    const duration=(Math.sqrt(down*down+19.62*(y-bottom))-down)/9.81;
    const range=speed*duration/(1+.052*duration);
    for(let i=0;i<layers;i++){
      const g=new T.PlaneGeometry(1,1,fine?37:16,36);
      const uniforms={...light.uniforms,fall:{value:new T.Vector4(width*(1-.18*i),duration,speed*(1-.057*i),down)},salt:{value:rnd()*17}};
      const m=new T.Mesh(g,light.build(curtainVert,curtainFrag,{uniforms,transparent:true,side:T.DoubleSide,depthWrite:false,forceSinglePass:true}));
      m.position.set(x-i*Math.sin(a),y,z-i*Math.cos(a));
      m.rotation.y=a;
      g.boundingSphere=new T.Sphere(new T.Vector3(0,(bottom-y)/2,range/2),Math.hypot(width,(y-bottom)*.55,range*.64));
      m.renderOrder=3;
      all.add(m);
    }
    const px=x+Math.sin(a)*range,pz=z+Math.cos(a)*range;
    vent(all,px,bottom+1,pz,width*1.73,9,width*.8,4,12,.27);
    if(bottom===tide)vent(all,px,bottom+2,pz,width*3.9,28,width*.8,4,9,.23);
  }
  // 自然水源設在岩層內。上方的山泉先集中，再沿斷壁散開。
  pour(-555,349,159,37,1.3,14);
  pour(-170,306,-2,24,.51,15);
  pour(-148,310,-23,13,.63,14);
  pour(-113,214,43,17,1.19,13);
  pour(122,292,96,37,-1.055,12,0,tide,3);
  pour(99,283,89,8,-1.1,11.6);
  pour(118,260,-37,28,-.99,14);
  pour(-222,367,-713,39,.59,14);
  pour(425,306,-1222,35,-.93,14);
  pour(-109,343,-1408,17,.48,12);
  pour(-658,329,-1668,36,1.56,14);
  pour(-322,351,-518,25,1.17,14);
  pour(251,455,-2435,40,.19,17);
  pour(-1091,452,-2853,59,.61,17);
  pour(323,504,131,35,-1.32,12);
  for(const [x,y,z,r] of isles) pour(x,y-6,z+r*.64,r*.23,.35,r*.094,0,16);
  for(const [i,data] of mills.entries()){
    const [x,y,z,r,a,omega]=data;
    const side=Math.sign(omega);
    // 水從高處的木槽配送，落下擊中朝下運動的輪緣。
    const offset=-r*.56*side;
    const px=x+offset*Math.cos(a),pz=z-offset*Math.sin(a);
    pour(px,y+r*1.036,pz,.18*r,a-side*Math.PI/2,Math.sqrt(r)*.713,1.9,y+r*.636,3);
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
  return {all,vent,pour,reflect(t,layer){mirror.update(t,layer.renderer,scene,layer.camera,all);}};
}
