// 河上是小型帆船和運礦駁船，船行方向正好交代水面到橋面的距離。
import { THREE as T } from '../../engine/three.js';
import { Shop, colors as C, roof, lantern } from './architecture.js?v=11a2655e4e88';
import { tide, current } from './layout.js?v=11a2655e4e88';
import { air } from './daylight.js?v=11a2655e4e88';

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

function barge(i,sail){
  const b=new Shop(),hue=i%2?C.black:0x7c3221;
  const hull=(u,v)=>{
    const c=2*u-1;
    const w=4.3*(1-Math.abs(c)**2.37)*(.67+.33*v)+.18;
    const y=-1.69+4.68*v+2.1*c*c*(c<0?1:.44);
    return [w,y,15*c];
  };
  for(const s of [-1,1]){
    b.mode=1;
    b.grid(23,5,(u,v)=>{const [x,y,z]=hull(u,v);return [s*x,y,z];},(u,v)=>v<.45?C.cypress:hue);
    for(let j=0;j<20;j++) {
      for(const v of [.86,1]) {
        const [x,y,z]=hull(j/20,v),[x1,y1,z1]=hull((j+1)/20,v);
        b.beamOf(v===1?2:1,[s*x,y,z],[s*x1,y1,z1],.34,v===1?C.brass:C.red);
      }
    }
  }
  b.mode=1;
  b.grid(23,1,(u,v)=>{
    const [x,y,z]=hull(u,.87);
    return [x*(2*v-1),y,z];
  },C.oiled,true);
  b.block(11,0,4.19,7.24,5.94,3.04,6.21,C.cedar);
  roof(b,0,5.63,7.39,7.48,7.88,2.26,C.tile,1,.36);
  for(const s of [-1,1]){
    b.block(1,s*2.75,4.13,10,.27,3.48,.34,C.red);
    lantern(b,s*2.77,4.77,10.73,.83);
  }
  for(let j=0;j<8;j++){
    const x=(j%2-.5)*2.33,z=-8.16+Math.floor(j/2)*2.76;
    b.block(1,x,3.74,z,2.09,2.02,2.48,C.cedar);
    b.block(3,x,3.74,z,.24,2.13,2.49,C.iron);
  }
  if(sail){
    // 魚骨帆保留風壓撐出的弧度。橫向竹篾延伸到後緣。
    for(const [j,z,h,w] of [[0,-2.35,22,10.82],[1,-9.46,14,6.9]]){
      b.column(1,0,2,z,[[.279,0],[.151,h],[0,h]],8,C.cypress);
      const at=(u,v)=>{
        const x=w*(u-.39)*(.9+.19*Math.sin(v*4.41));
        return [x,6+(h-5.2)*v+x*(v-.53)*.58,z+1+x*.29-1.6*Math.sin(u*Math.PI)*Math.sin(v*Math.PI)];
      };
      b.mode=6;
      b.grid(9,12,at,(u,v)=>i%3===0||v>.69?0xbc462c:0xe5c28c);
      for(let k=0;k<=6;k++) {
        for(let f=0;f<4;f++)b.beamOf(1,at(f/4,k/6),at((f+1)/4,k/6),.134,C.oiled);
      }
      for(const s of [-1,1])b.beamOf(1,[s*3.28,2.4,z+2],[0,h+1.8,z],.081,C.soot);
      if(!j) {
        b.beamOf(1,[0,h+1.8,z],[0,3.99,-14.54],.079,C.cypress);
        b.block(6,0,h+1.3,z+2.16,.066,.85,4.47,C.scarlet);
      }
    }
  }else{
    b.block(1,0,4,-4.01,6.41,1.42,11.92,C.oiled);
    b.column(3,-.5,4,4,[[.64,0],[.61,5.27],[.87,5.79],[.41,5.79]],12,C.iron);
  }
  return b;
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
export function shipping(water,light) {
  const g=new T.PlaneGeometry(1.52,2.69).rotateX(-Math.PI/2);
  const boats=traffic.map(([x,z,a,speed,l,sail],i)=>{
    const deck=barge(i,sail).mesh(light.solid);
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
    return {deck,wake,a,l};
  });
  return t=>boats.forEach(({deck,wake,a,l},i)=>{
    const [x,z]=riverPosition(traffic[i],t);
    deck.position.set(x,tide+.108*Math.sin(i+2.2*t),z);
    deck.rotation.set(.019*Math.cos(i+1.3*t),a,.031*Math.sin(i+t),'YXZ');
    wake.position.set(x+l*.845*Math.sin(a),tide+.136,z+l*.845*Math.cos(a));
  });
}
