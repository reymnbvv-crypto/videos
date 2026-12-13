// 河上是小型帆船和運礦駁船，船行方向正好交代水面到橋面的距離。
import { THREE as T } from '../../engine/three.js';
import { Shop, colors as C, roof, lantern } from './architecture.js?v=87780d20f821';
import { tide } from './layout.js?v=87780d20f821';
import { air } from './daylight.js?v=87780d20f821';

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
void main(){
  vec2 p=vec2(abs(coord.x*2.-1.),1.-coord.y);
  vec2 q=vec2(coord.x*2.4,6.*p.y-clock*.46);
  vec4 wind=texture(grain,q*.53);
  vec4 streak=texture(grain,q*vec2(7.1,3.1)+.17*wind.ag);
  float wave=p.x-(.65*p.y+.215*sin(min(1.57,7.*p.y)))+.076*(streak.r-.5);
  float foam=1.-smoothstep(.018,.109,abs(wave));
  foam+=.31*(1.-smoothstep(.0,.042,abs(wave-.123)));
  foam+=.72*smoothstep(.24,.51,p.y)*(1.-smoothstep(.028,.47,p.x));
  float a=sat(foam*(streak.g+.79*wind.a-.15))*(1.-smoothstep(.32,1.,p.y))*smoothstep(0.,.063,p.y);
  a*=1.-smoothstep(.91,1.,p.x);
  gl_FragColor=vec4(film(scatter(vec3(.56,.872,.86),land)),a*.861);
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
  const trail=light.build(wakeVert,wakeFrag,{transparent:true,depthWrite:false,side:T.DoubleSide,forceSinglePass:true});
  const g=new T.PlaneGeometry(1.14,2.69).rotateX(-Math.PI/2);
  const boats=traffic.map(([x,z,a,speed,l,sail],i)=>{
    const deck=barge(i,sail).mesh(light.solid);
    deck.name='河船 '+i;
    deck.scale.setScalar(l/30);
    light.moving.add(deck);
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
    wake.position.set(x+l*.856*Math.sin(a),tide+.18,z+l*.856*Math.cos(a));
  });
}
