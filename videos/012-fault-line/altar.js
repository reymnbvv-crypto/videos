// 水上的黑石壇沿舊城建築的中軸線抬升。最外層先動，中心最後一階才與火浪合攏。
import { Model, swatch as p } from './model.js?v=26b90a1fd3ef';
import { M } from './materials.js?v=26b90a1fd3ef';
import { cables } from './street.js?v=26b90a1fd3ef';
import { TAU, S, lerp, createPRNG } from './ink.js?v=26b90a1fd3ef';
const {cos,sin}=Math;
export const shrineZ=-45;
const obsidian=p(0x25263a,M.black), slate=p(0x53516a,M.stone),brass=p(0xcf8e71,M.brass);
const ink=0x090918, exit=p(0xff9674,0,1.36), vermilion=p(0xd30a2b,0,1.15);
const gem=p(0xfe3244,0,1.95),rim=p(0xffca9b,0,1.25),silver=p(0xb2a6aa,M.steel);
const hot=p(0xe42536,0,1.64);
const point=(angle,d,y)=>[d*cos(angle),y,d*sin(angle)];

// 垂直面的圓環以分段楔形石組成，石與石之間可看見後方倒城。
function arch(b,a,e,r,R,d,z,tint,cap=brass) {
  const v=(t,u,h)=>[cos(t)*u,sin(t)*u,h];
  const f=z+d*.5,k=z-d*.5;
  const A=v(a,r,f),B=v(a,R,f),C=v(e,R,f),D=v(e,r,f);
  const E=v(a,r,k),F=v(a,R,k),G=v(e,R,k),H=v(e,r,k);
  b.quad(A,B,C,D,tint);
  b.quad(H,G,F,E,tint);
  b.quad(A,D,H,E,cap,.3,.71);
  b.quad(B,F,G,C,cap,.4,1);
  b.quad(A,E,F,B,cap);
  b.quad(D,C,G,H,cap);
}

function brokenRing(material) {
  const b=new Model();
  for(let i=0;i<80;i++){
    const a=TAU*i/80,e=a+TAU/80;
    const d=i%10===2?.029:.001;
    const wide=i%10===1||i%10===3;
    arch(b,a+d,e-d,9.41,10.38,1.54,0,wide?brass:obsidian,slate);
    arch(b,a+d,e-d,9.34,9.42,1.61,0,hot,vermilion);
    arch(b,a+d,e-d,10.39,10.51,.61,.31,wide?rim:brass);
    arch(b,a+d,e-d,9.57,9.61,.16,.764,exit);
    if(i%10!==2)arch(b,a,e-.001,9.89,10.26,.32,.85,i%3?slate:obsidian);
    if(wide||i%5===4){
      const angle=a+.038;
      const x=cos(angle),y=sin(angle);
      b.rod([x*10.25,y*10.25,0],[x*(wide?12.68:11.35),y*(wide?12.68:11.35),0],wide?.345:.15,obsidian,4,.012);
      b.rod([x*9.78,y*9.78,.76],[x*9.78,y*9.78,1.13],.16,brass,6,.19);
      b.rod([x*9.78,y*9.78,1.14],[x*9.78,y*9.78,1.2],.134,gem,6);
      if(wide)b.rod([x*8.06,y*8.06,0],[x*9.41,y*9.41,0],.013,brass,4,.29);
    }
  }
  return b.finish(material);
}
function iris(material){
  const b=new Model();
  for(let i=0;i<96;i++){
    const a=TAU*i/96,e=a+TAU/96;
    arch(b,a,e,8.14,8.23,.19,-.21,rim,exit);
    if((i+10)%24<19){
      arch(b,a,e-.002,7.18,7.48,.48,.14,obsidian,hot);
      arch(b,a,e-.002,7.13,7.18,.33,.16,vermilion,gem);
    }
  }
  for(let i=0;i<12;i++){
    const a=TAU*i/12,x=cos(a),y=sin(a);
    const d=i%3===0?2.51:5.75;
    b.rod([x*d,y*d,.3],[7.39*x,7.39*y,.27],.021,brass,4,.236);
  }
  b.rod([0,3.61,0],[0,0,0],.036,ink,6,1.11);
  b.rod([0,-3.61,0],[0,0,0],.036,ink,6,1.11);
  b.rod([0,1.96,.82],[0,0,1.12],.021,hot,4,.345);
  b.rod([0,-1.96,.82],[0,0,1.12],.021,hot,4,.345);
  return b.finish(material);
}

function altarSteps(material,j){
  const b=new Model();
  const w=22.15-j*1.26, h=.754, sides=10;
  const basalt=j%3===0?slate:obsidian;
  b.post(0,-.39,0,w,h,basalt,sides,w+.19,15);
  b.post(0,.27,0,w+.09,.135,ink,sides,w+.34,15);
  b.post(0,.23,0,w+.29,.048,j%3===1?brass:hot,sides);
  b.post(0,.402,0,w+.09,.07,slate,sides,w,10);
  b.post(0,.471,0,w-.04,.036,j%3?vermilion:exit,sides);
  // 每一段面板依照石階轉角有自己的金屬包邊與凹槽。
  for(let i=0;i<sides;i++){
    const a=i*TAU/sides,e=a+TAU/sides;
    const pt=(t,y)=>[lerp(cos(a),cos(e),t)*(w+.26),y,lerp(sin(a),sin(e),t)*(w+.26)];
    b.rod(pt(.07,-.08),pt(.93,-.08),.032,brass,4);
    b.rod(pt(.18,-.19),pt(.82,-.19),.016,vermilion,4);
    for(const q of [.08,.24,.5,.76,.92]){
      const [x,y,z]=pt(q,-.05);
      b.box(x,y,z,.19,.31,.19,q===.5?brass:ink);
    }
    if(j%3===1){
      const [x,y,z]=point(a,w-.27,.31);
      b.post(x,y,z,.39,.31,ink,6,.31);
      b.post(x,.61,z,.279,.16,hot,6,.44);
      b.post(x,.75,z,.44,.22,brass,6,.07);
    }
  }
  return b.finish(material);
}

function obelisk(material,i,random){
  const b=new Model(), h=10+2.25*(i%5)+random()*8;
  const span=.79+random()*.64, q=i%2?.62:.35;
  b.box(0,h*.33,0,span*1.97,h*.69,span*1.82,obsidian,2,h*.36);
  for(let j=0;j<8;j++){
    const H=j*h*.088+.28;
    b.box(0,H,0,span*2.06,.2,span*1.91,j%3?ink:brass);
    b.box(0,H+.134,0,span*2.01,.062,span*1.86,j%3?vermilion:hot);
  }
  b.rod([0,h*.64,0],[0,h,0],span*1.41,obsidian,4,.014,3,4);
  for(let k of [-1,1]){
    b.box(k*span*.73,h*.356,span*.921,.075,h*.65,.08,hot);
    b.box(k*span,h*.34,0,.08,h*.6,.096,brass);
    b.rod([k*1.04*span,h*.62,0],[k*.02,h-.073,0],.096,brass,4,.023);
    b.rod([k*1.08*span,h*.64,0],[k*(1.46+q)*span,h*.79,0],.216,slate,5,.016);
  }
  b.rod([0,h*.64,span*.975],[0,h*.918,span*.27],.16,hot,4,.014);
  return {mesh:b.finish(material),h};
}

function arcade(material){
  const b=new Model();
  // 節點懸下銅線，反光會隨著攝影機退到石階外逐步露出。
  for(const s of [-1,1]){
    for(let j=0;j<3;j++){
      const x=s*(5.6+j*3.4),y=5.9+j*1.65,z=2-j*6;
      b.post(x,0,z,.68,y,obsidian,8,.51,3,y*.45);
      b.post(x,y-.24,z,.64,.21,hot,8,.69);
      b.post(x,y,z,.73,1.91,obsidian,6,.03);
      b.post(x,y+.23,z,.55,.63,brass,8,.36);
      b.post(x,y+.45,z,.63,.069,rim,8,.61);
      for(let k of [-1,1]){
        b.rod([x,y-.28,z],[x+k*.77,y+.86,z],.14,brass,4,.025);
        b.rod([x+k*.34,.74,z+.52],[x+k*.34,y-.34,z+.49],.046,hot,4);
      }
      if(j>0) {
        const A=[x-s*3.4,y-1.64,z+6.03],B=[x,y,z];
        cables(b,A,B,1.31,.056,14);
        cables(b,A,B,1.88,.026,16);
        for(let q=0;q<6;q++){
          const v=(q+.5)/6;
          const x0=lerp(A[0],B[0],v),z0=lerp(A[2],B[2],v),y0=lerp(A[1],B[1],v)-5.24*v*(1-v);
          b.post(x0,y0-1.13,z0,.033,1.13,brass,5);
          b.post(x0,y0-1.57,z0,.08,.51,vermilion,4,.032);
        }
      }
    }
  }
  return b.finish(material);
}

export function altar(material){
  const random=createPRNG(773);
  const steps=Array.from({length:15},(_,j)=>altarSteps(material,j));
  const pillars=Array.from({length:22},(_,i)=>{
    const {mesh,h}=obelisk(material,i,random);
    const side=i%2?-1:1;
    const angle=-.85+(i>>1)*.147+random()*.1;
    const r=20+10*random();
    const x=cos(angle)*r*side,z=sin(angle)*r;
    mesh.userData={x,z,h,side,phase:random(),delay:random()*4.6};
    return mesh;
  });
  const wheel=brokenRing(material), heart=iris(material),court=arcade(material);
  function elevate(t){
    const k=S(34.4,44,t);
    for(const [j,step] of steps.entries()){
      const begin=34.21+.48*j;
      const end=35.92+8.08*(j/14);
      const q=S(begin,end,t);
      const x=(j%2?1:-1)*(1-q)*3.3;
      const y=-1.17+(.73*j+1.29)*q;
      step.position.set(x,y,shrineZ+1.44);
      step.rotation.y=.31+sin(j*1.69)*.09*(1.04-q)+.76*(1-q);
    }
    const crest=steps.at(-1).position.y;
    for(const mesh of pillars){
      const {x,z,h,side,phase,delay}=mesh.userData;
      const v=S(34.24+delay,37.7+delay+1.49*phase,t);
      mesh.position.set(x+.66*cos(t*.92+phase*8),v*(h+.58)-h-.29,shrineZ+z);
      mesh.rotation.set(-.134*(1-v),.47*side+.07*t,side*(.14+phase*.34)*(.7+.3*v));
    }
    const rise=S(35.22,41.26,t),q=S(36.3,43.81,t);
    const y=rise*31-13+3*k;
    wheel.position.set(0,y,shrineZ-5.8);
    wheel.rotation.set(-.16+.15*rise,.26*(1-q),.39+q*1.67);
    heart.position.set(0,y,shrineZ-5.23);
    heart.rotation.set(.46*(1-q),-.49*(1-q),.51-3.65*q);
    court.position.set(0,-12+S(35.35,41.6,t)*20.19,shrineZ+2);
  }
  return {steps,pillars,wheel,heart,court,elevate};
}
