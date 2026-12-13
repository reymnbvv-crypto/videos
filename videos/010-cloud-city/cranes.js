// 丹頂鶴的長頸和雙足在飛行時伸直。翼展約 2.36 公尺，肩、腕、指羽依振翅相位依次轉動。
import { THREE as T } from '../../engine/three.js';
import { Block, value } from './masonry.js?v=a89ac6589bcc';
import { createPRNG } from '../../engine/core.js';

const tau=2*Math.PI;
const ivory=0xeee7d7,feather=0xe2ddce,slate=0x252936,black=0x171625;
const mix=(a,b,t)=>a+(b-a)*t;

function crane(light,fine) {
  const b=new Block();
  b.mode=6;
  // 身體沿 Z 軸放樣。依次是高度、縱向座標、半寬、半高。
  function loft(x,profile,c){
    b.grid(fine?10:6,profile.length-1,(u,v,i,j)=>{
      const [y,z,w,h]=profile[j];
      return [x+w*Math.cos(u*tau),y+h*Math.sin(u*tau),z];
    },c,false,true);
  }
  loft(0,[[.038,-.376,.028,.036],[.011,-.29,.066,.075],[0,-.166,.099,.108],
    [-.008,-.022,.132,.141],[0,.168,.103,.116],[.021,.29,.066,.088],[.069,.49,.017,.021]],ivory);
  loft(0,[[.106,-.838,.043,.041],[.102,-.683,.033,.047],[.091,-.56,.034,.04],
    [.05,-.432,.033,.041],[.041,-.319,.047,.067]],black);
  loft(0,[[.14,-.961,.009,.013],[.147,-.906,.047,.047],[.14,-.84,.057,.061],
    [.119,-.767,.027,.033]],ivory);
  loft(0,[[.16,-.965,.003,.004],[.186,-.896,.046,.021],[.18,-.824,.034,.014]],0xa52314);
  loft(0,[[.126,-1.174,.002,.002],[.132,-.946,.021,.015],[.139,-.912,.031,.022]],0x766344);
  for(const s of [-1,1]) {
    loft(s*.039,[[.144,-.936,.01,.007],[.136,-.891,.019,.017],[.074,-.699,.007,.016]],black);
    b.mode=8;
    const leg=[s*.049,-.036,.203],knee=[s*.036,-.054,.57],toe=[s*.029,-.104,.987];
    b.beam(leg,knee,.034,.029,slate);
    b.beam(knee,toe,.018,.019,black);
    for(let i=-1;i<2;i++)b.beam(toe,[s*.027+.022*i,-.104-.015*Math.abs(i),1.091],.008,.009,black);
    b.mode=6;
    loft(s*.036,[[.025,.181,.079,.066],[.066,.36,.081,.033],[.082,.521,.036,.014]],feather);
  }
  const first=b.mat.length;
  for(const s of [-1,1]){
    const edge=(u,v)=>{
      const rise=.059*Math.sin(v*Math.PI)+.041*Math.sin(u*Math.PI);
      const front=-.13-.093*Math.sin(u*Math.PI)+.141*u**4;
      const back=front+(.454-.163*u)*(.71+.29*Math.sin(Math.PI*u));
      return [s*(.051+.928*u),rise,mix(front,back,v)];
    };
    b.grid(16,6,edge,(u,v)=>value(ivory,1-.29*u+.12*v),s>0);
    // 黑色次級飛羽和外緣張開的初級飛羽。逐根留下圓弧狀羽尖。
    const n=fine?19:13;
    for(let i=0;i<n;i++){
      const k=(i+.59)/n;
      const p=edge(k,.567);
      const u=Math.max(0,(k-.61)/.39);
      const angle=u*1.68+.19;
      const len=(.277+.089*k-.047*u*u)*(.86+.14*Math.sin(k*3.14159));
      const w=.069+.011*u;
      const hue=k<.58?black:k>.86?feather:slate;
      b.grid(2,5,(a,v)=>{
        const width=(2*a-1)*w*Math.sqrt(Math.max(.0,1.-(v**3)));
        return [p[0]+s*(Math.sin(angle)*len*v+width*Math.cos(angle)),
          p[1]+.012-.092*v*v+.016*k+.012*Math.sin(Math.PI*a),
          p[2]+Math.cos(angle)*len*v-width*Math.sin(angle)];
      },value(hue,.94+.21*Math.sin(i*4.09)),s>0);
    }
  }
  const mesh=b.mesh(light.solid),geo=mesh.geometry;
  mesh.name='丹頂鶴';
  const attr=geo.attributes.position,rest=attr.array.slice();
  attr.setUsage(T.DynamicDrawUsage);
  geo.attributes.normal.setUsage(T.DynamicDrawUsage);
  geo.boundingSphere=new T.Sphere(new T.Vector3(),1.55);
  function beat(phase,power) {
    const shoulder=.112+(.68*Math.sin(phase)+.041)*power;
    const elbow=-.143+(.841*Math.sin(phase-.791)+.11)*power;
    const sweep=-.024+.17*power*Math.cos(phase+.24);
    const c=Math.cos(shoulder),h=Math.sin(shoulder);
    for(let i=first;i<attr.count;i++){
      const x=rest[i*3],y=rest[3*i+1],z=rest[i*3+2];
      const r=Math.abs(x),base=Math.min(r,.523),outer=r-base;
      const angle=elbow-.16*power*Math.cos(phase-.79)*outer;
      const stretch=outer*Math.cos(angle);
      const w=base*c+Math.cos(sweep)*stretch;
      const tip=outer*Math.sin(angle)+base*h;
      const twist=-.387*power*Math.cos(phase-1.31*r)*(z+.092)*r;
      attr.setXYZ(i,Math.sign(x)*w,tip+y+twist,z+stretch*Math.sin(sweep));
    }
    attr.needsUpdate=true;
    geo.computeVertexNormals();
  }
  return {mesh,beat};
}

// 近處六羽的軌跡、振翅相位與滑翔時段也交給聲音。以每一羽的世界位置計算到達兩耳的時間。
export function formation() {
  const rng=createPRNG(73),birds=[];
  function add(index,first,dx,dy,dz){
    const phi=2.72*index+1.71*rng(),rate=tau*(1.72+.17*rng());
    const scale=.947+.128*rng();
    const delay=first&&index===5 ? .45 : 0;
    function pose(t){
      const age=t-(first?5:51);
      const q=phi+.13*age;
      const wing=rate*t+phi;
      const flap=T.MathUtils.smoothstep(Math.sin(1.28*(t-delay)+phi*.48),-.71,.48);
      const yaw=first?.317:-.879;
      const lift=.71*Math.sin(.86*age+phi*.19)+.052*flap*Math.sin(wing+.76);
      const x=first?65.4-4.76*age:-49+11.21*age;
      const y=first?337.8-2.136*age:353+1.022*age;
      const z=first?278-15.21*age:-1634-9.43*age;
      return {x:x+dx+1.38*Math.sin(q),y:y+dy+lift,z:z+dz+.91*Math.cos(q),
        pitch:(first?-.127:.049)+.034*Math.cos(wing)*flap,yaw:yaw+.029*Math.sin(q),
        roll:.083*Math.cos(q)+.105*Math.sin(.69*t),wing,power:.117+.883*flap};
    }
    birds.push({first,scale,pose});
  }
  const near=[[0,.7,-5],[-5,1.231,-.9],[-11.2,-.65,2.33],[-15.47,.43,6.45],
    [5.63,-3.71,-2.8],[7.97,-9.76,-.13]];
  for(const [i,p] of near.entries())add(i,true,...p);
  for(let i=0;i<14;i++){
    const j=i-5;
    add(i,false,3.26*j-Math.abs(j)*4.183+2.13*rng(),6.43*rng(),5.61*j+Math.abs(j)*2.44+1.427*rng());
  }
  return birds;
}

export function skeins(light,fine) {
  const flock=new T.Group();flock.name='山間飛鳥';
  const birds=formation().map(({first,scale,pose})=>{
    const {mesh,beat}=crane(light,first&&fine);
    mesh.scale.setScalar(scale);
    flock.add(mesh);
    return t=>{
      const p=pose(t);
      mesh.position.set(p.x,p.y,p.z);
      mesh.rotation.set(p.pitch,p.yaw,p.roll,'YXZ');
      beat(p.wing,p.power);
    };
  });
  light.moving.add(flock);
  return {flock,advance(t){for(const move of birds)move(t);}};
}
