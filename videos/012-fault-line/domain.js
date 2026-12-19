// 裂縫內的倒城。下方是仍在落雨的城市，上方保留同一棟塔和它的紅燈。
import { THREE as T } from '../../engine/three.js';
import { V,Model,place,screen,swatch as p } from './model.js?v=26b90a1fd3ef';
import { blocks, block, skylineSet } from './city.js?v=26b90a1fd3ef';
import { altar,shrineZ } from './altar.js?v=26b90a1fd3ef';
import { extent,fieldTexture,reservoir } from './water.js?v=26b90a1fd3ef';
import { W, H, S, paper, inkLayer, clamp, ramp, frac, TAU, createPRNG, halo, draw } from './ink.js?v=26b90a1fd3ef';
import { figure,overhead } from './figure.js?v=26b90a1fd3ef';

import { conflagration,blast,wash } from './conflagration.js?v=26b90a1fd3ef';
import { kindle,descend } from './ember.js?v=26b90a1fd3ef';
import { openingPalm } from './hand.js?v=26b90a1fd3ef';
import { heldRain,perimeter } from './stillness.js?v=26b90a1fd3ef';
const {abs,sin,cos,PI,max,exp}=Math;

function firmament(uniforms){
  const material=new T.ShaderMaterial({
    uniforms,side:T.BackSide,depthWrite:false,
    vertexShader:`
      varying vec3 eye;
      void main(){
        eye=position;
        gl_Position=projectionMatrix*viewMatrix*vec4(position+cameraPosition,1.);
      }
    `,
    fragmentShader:`
      varying vec3 eye;
      uniform sampler2D field;
      uniform float time,awaken,flame;
      uniform vec3 target;
      float sf(float x){return clamp(x,0.,1.);}
      void main(){
        vec3 ray=normalize(eye);
        float t=time-32.;
        float h=ray.y;
        vec2 uv=vec2(ray.x,.68*ray.y+.18*ray.x)*1.09+vec2(.31-.029*t,.53-.02*t);
        vec3 a=texture2D(field,uv+vec2(.02*ray.x,.005*t)).rgb-.5;
        vec3 b=texture2D(field,uv*vec2(.94,3.)+vec2(.031*t,.016*t)+.098*a.gr).rgb-.5;
        float cumulus=a.r+.68*b.b+.31*a.b;
        float g=sf(.54+cumulus*.52+.34*b.g);
        float altitude=smoothstep(-.12,.62,h);
        float stripe=exp(-abs(ray.y-.17+.21*ray.x+.037*cumulus)*6.);
        vec3 night=mix(vec3(.19,.36,.49),vec3(.02,.05,.119),altitude);
        night*=.56+.65*g;
        vec3 wine=mix(vec3(.97,.167,.18),vec3(.126,.02,.084),altitude);
        wine*=.63+.94*g;
        wine+=vec3(.52,.16,.073)*stripe;
        wine-=vec3(.21,.063,.053)*smoothstep(.37,.42,cumulus);
        vec3 col=mix(night,wine,awaken);
        vec3 sun=normalize(target-cameraPosition);
        float r=length(sun-ray);
        float flare=exp(-r*5.);
        vec3 over=vec3(.72,.234,.064)*flare*(1.+g);
        col+=over*awaken;
        float edge=abs(r-.22);
        col+=vec3(1.,.34,.12)*awaken*exp(-edge*310.);
        col+=vec3(1.,.45,.12)*flame*(1.06+stripe+g);
        gl_FragColor=vec4(col,1.);
      }
    `,
  });
  const sky=new T.Mesh(new T.SphereGeometry(856,32,32),material);
  sky.renderOrder=-12;sky.frustumCulled=false;
  return sky;
}

function outerCity(material){
  const r=createPRNG(73535);
  const ground=new Model(),high=new Model();
  for(const s of [-1,1]){
    for(let j=0;j<12;j++){
      const z=15-11*j, x=s*(38+r()*22);
      const height=14+r()*28;
      block(ground,x,z,6+9*r(),height,9.6,r,j%3===0?2:1);
      block(high,s*(22+r()*22),z,7+r()*11,26+22*r(),9,r,j%2?2:1);
    }
  }
  const back=blocks(material,{seed:5451,span:410,front:-139,rows:3,ceiling:42,floorHeight:9});
  const surround=ground.finish(material),awning=high.finish(material);
  const floating=new T.Group();
  const {towers,backing}=skylineSet(material);
  floating.add(backing,...towers);
  floating.rotation.z=PI;
  awning.rotation.z=PI;
  return {back,surround,floating,awning};
}

function brokenMirrors(material){
  const shard=new Model();
  const blue=p(0xc0e3ee,8,-2),white=p(0xffd1a6,0,1.54), obsidian=p(0x100819,8,-3);
  shard.quad([-.93,-.38,0],[.35,-.91,0],[.98,.5,0],[-.37,1,0],blue);
  shard.quad([-.93,-.38,.005],[.35,-.91,.005],[.34,-.87,.005],[-.875,-.361,.005],white);
  shard.quad([-.93,-.38,.01],[-.37,1,.01],[-.34,.96,.01],[-.88,-.34,.01],white);
  shard.quad([-.93,-.38,-.02],[.35,-.91,-.02],[.98,.5,-.02],[-.37,1,-.02],obsidian);
  const cloud=new T.InstancedMesh(shard.finish(material).geometry,material,812);
  cloud.instanceMatrix.setUsage(T.DynamicDrawUsage);
  cloud.frustumCulled=false;
  const random=createPRNG(12516);
  const seeds=Array.from({length:812},(_,i)=>{
    const near=i<152;
    const x=(2*random()-1)*(near?15:42),z=near?random()*18-9:random()*54-61;
    return {x,z,h:4+34*random(),r:random(),phi:random()*TAU,d:random(),size:near?.029:1};
  });
  const dummy=new T.Object3D();
  function lift(t,camera){
    cloud.count=0;
    for(const {x,z,r,phi,d,h,size} of seeds){
      const dist=Math.hypot(x,z);
      const v=S(dist-3,dist+8,extent(t)),k=frac(phi+t*(.071+.16*d));
      const rise=v*(.19+.84*k);
      if(v<=0)continue;
      const q=.12*(t-34)*v,drift=sin(q)*2.5;
      const X=x*cos(q)-(z+28)*sin(q)*.45+drift;
      const Z=x*sin(q)*.57+z+cos(t+phi)*1.64;
      dummy.position.set(X,h*rise-.7,Z);
      // 碎鏡沿氣浪滑向鏡頭兩側，讓中心的環和人影保持清楚。
      const front=camera.position.z-Z;
      const near=1-S(0,9,front);
      dummy.position.x+=(x<0?-1:1)*near*near*2.34*S(43.8,44.74,t);
      const s=(.043+.43*r**5)*sin(PI*k)*v*S(.9,7.64,front);
      dummy.scale.set(s*(size<1?.56:1),s*(.3+d*1.7),s);
      dummy.rotation.set(t*d+phi*.6,t*r*2+phi,phi+q);
      dummy.updateMatrix();
      cloud.setMatrixAt(cloud.count++,dummy.matrix);
    }
    cloud.instanceMatrix.needsUpdate=true;
  }
  return {cloud,lift};
}

export function domain(material,env){
  const uniforms={field:{value:fieldTexture()},time:{value:0},radius:{value:0},
    awaken:{value:0},flame:{value:0},target:{value:new V(0,13,shrineZ)}};
  const city=outerCity(material),shrine=altar(material),gas=conflagration(uniforms);
  const pool=reservoir(env,uniforms),mirrors=brokenMirrors(material),sky=firmament(uniforms);
  function arrange(t,u,camera){
    const k=S(33,36.81,t),w=S(33.61,44,t), flame=S(44.05,45.45,t);
    uniforms.awaken.value=k;
    uniforms.time.value=t;uniforms.radius.value=extent(t);uniforms.flame.value=flame;
    shrine.elevate(t);gas.ignite(t);
    mirrors.lift(t,camera);
    const {floating,awning,back,surround}=city;
    floating.position.set(9-12*w,126-34*w,-118+33*w);
    floating.scale.setScalar(.31+.09*w);
    floating.rotation.set(.145-.17*w,-.18+.33*w,PI+.051-.08*w);
    awning.position.set(0,107-34*w,-18);
    awning.rotation.set(0,-.092+.17*w,PI+.08-.17*w);
    back.position.set(0,-26,-12);
    surround.position.y=-11-7*w;
    u.depth.value.set(22,94);
    u.fog.value.set(.38,.32,.51);
    u.red.value=.91*k;u.ground.value=1;
    u.heat.value=.73*flame;
    u.source.value.set(0,15,shrineZ+1,24);
    u.light.value.set(.59,.035,.012);
  }
  return {...city,...pool,...shrine,...mirrors,...gas,sky,arrange,uniforms};
}

function lens(cam,t,id){
  if(id==='basin'){
    const k=ramp(33.5,35.25,t);
    place(cam,[2.14-5*k,6.37+17*k,1.44+3.4*k],[0,.39,-2.7*k],53-7*k,-.07+.16*k);
  }else if(id==='rise'){
    const k=S(35.19,38.27,t);
    place(cam,[-8.13+12.98*sin(k*1.41),.66+2.1*sin(2.65*k),-14.4+26.6*k],[0,4.1+6.68*k,shrineZ+3],62-10*k,.157-.176*k);
  }else if(id==='kindle'){
    const k=S(38,39.75,t);
    place(cam,[4.15+3.64*k,1.48+1.19*k,3.5-k*4.15],[-6.3+2.52*k,10.72+4.21*k,shrineZ],43-4*k,-.062);
  }else if(id==='ember'){
    const k=ramp(39.75,41,t);
    place(cam,[.17+.04*k,1.14-.957*k*k,1.746-.39*k],[.28,.91-.71*k*k,0],32.2+3.23*k,.22-.227*k);
  }else if(id==='bloom'){
    const k=1-(1-ramp(44,45.5,t))**2;
    place(cam,[1.92+3*k,6-3.83*k,-23.9+30.5*k],[0,16.21-3.25*k,shrineZ],47+14*k,.075-.086*k);
  }else {
    const k=S(45.5,48.1,t);
    place(cam,[1.64-2.1*k,.739-.33*k,5.12-2.76*k],[0,1.71-.57*k,-.14],51-7*k,-.032+.064*k);
  }
  if(t>44){
    const pulse=(start,hz,d)=>t<start?0:exp(-(t-start)*d)*cos(hz*(t-start));
    const j=.018*pulse(44.16,65,4)+.008*pulse(45.77,52,2.8)+.004*pulse(46.46,43,1.64);
    cam.rotateX(j);cam.rotateZ(j*.64);cam.rotateY(j*.72*sin(53*t));cam.updateMatrixWorld(true);
  }
}

export function reveal(c,state,id,t,env) {
  const {view,uniforms:u,show,art}=state;
  const parts=show('domain',m=>domain(m,env)),camera=view.camera;
  lens(camera,t,id); parts.arrange(t,u,camera);
  const rain=env.target.purpose!=='preview'||!env.study?.hidden?.rain;
  if(id==='kindle'||id==='ember'){
    const plate=state.far??=paper(960,540);
    plate.setTransform(.5,0,0,.5,0,0);
    plate.clearRect(0,0,W,H);
    view.draw(plate,parts.compose);
    c.save();
    const depth=id==='kindle'?3.3+S(38.15,39.48,t)*3.6:11.6-10*S(40.54,41.14,t);
    c.filter='blur('+Math.max(.43,depth*c.canvas.width/W)+'px)';
    c.drawImage(plate.canvas,-32,-18,1984,1116);
    c.restore();
  }else view.draw(c,parts.compose);
  const [x,y,ok]=screen(camera,0,.012,0);
  const [x1,y1]=screen(camera,0,1.88,0);
  if(id==='basin'){
    c.save();c.translate(x1,y1);c.rotate(-.44+.93*S(33.5,35.25,t));
    halo(c,0,0,211,'103,195,255',.27);
    overhead(c,t,.39*6.3/camera.position.y);
    c.restore();
    if(rain)perimeter(c,art,camera,t);
    return;
  }
  if(rain)heldRain(c,art,t,id);
  if(id==='rise')wash(c,art,camera,t);
  if(t>=44)blast(c,art,camera,t);
  if(id==='kindle')kindle(c,art,t,inkLayer(c,openingPalm,id,t));
  if(id==='ember')descend(c,art,camera,t);
  if(ok&&(id==='rise'||id==='bloom'||id==='wave')){
    const size=Math.hypot(x1-x,y1-y)/800;
    if(size<3.9)figure(c,t,x,y,size);
  }
  if(rain)heldRain(c,art,t,id,1);
  if(t>=44)blast(c,art,camera,t,true);
}
