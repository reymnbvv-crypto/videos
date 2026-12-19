import { swatch as p, Model, place, screen } from './model.js?v=26b90a1fd3ef';
import { blocks, redGlass } from './city.js?v=26b90a1fd3ef';
import { M } from './materials.js?v=26b90a1fd3ef';
import { S, lerp, halo, TAU } from './ink.js?v=26b90a1fd3ef';

import { moved } from './fracture.js?v=26b90a1fd3ef';
const {sin,cos,PI}=Math;
const ink=0x111627, rim=0x32485e, concrete=p(0xa3b9c7,M.stone), patina=p(0x63788c,M.alloy);
const bronze=p(0xe79461,M.steel), iron=p(0x829cb4,M.steel);
const ice=p(0x9edbff,M.neon,1.44), tube=p(0xd9ffff,0,1.63), honey=p(0xffc477,0,1.45);

function grid(b,x,y,z,w,h,d) {
  b.box(x,y,z,w,h,d,p(0xa6bbca,M.grille),w/2,h/2);
  for (let i of [-1,1]){
    b.box(x+i*w/2,y,z,.096,h,d+.085,patina);
    b.box(x,y+h*i/2,z,w+.13,.098,d+.11,patina);
  }
}

export function cables(b,start,end,sag,radius=.019,count=18) {
  let [x,y,z]=start;
  for(let i=1;i<=count;i++) {
    const v=i/count;
    const point=[lerp(start[0],end[0],v),lerp(start[1],end[1],v)-4*sag*v*(1-v),lerp(start[2],end[2],v)];
    b.rod([x,y,z],point,radius,ink,4);
    [x,y,z]=point;
  }
}

function pole(b,x,z,h=10) {
  b.post(x,0,z,.16,h,concrete,8,.085,1,4);
  for(let j=0;j<3;j++){
    const y=h-j*1.2-.2;
    b.box(x,y,z,2.56,.1,.23,ink);
    for(let s of [-1,1]) {
      b.post(x+s*.97,y,z,.1,.32,iron);
      b.rod([x+s*.98,y,z],[x,y-.65,z],.035,ink,4);
    }
    b.box(x+.29,y-.45,z,.38,.6,.62,patina);
  }
  b.box(x,1,z,.38,1.77,.38,p(0xdec494,M.louver));
  b.post(x,1.8,z,.21,.14,bronze);
}

export function shelter(material,model=()=>new Model()) {
  const b=new Model(), front=model('shelter');
  const background=blocks(material,{front:-32,ceiling:46,rows:3,span:262});
  background.renderOrder=4;
  b.box(0,-.15,0,90,.3,50,p(0xe8f4ff,M.road),9,1,concrete,p(0xeaf4ff,M.road),6);
  b.box(0,.045,-1.2,28,.22,5.3,concrete,17,.24,concrete,concrete,3);
  for(let j=-13;j<=13;j++) {
    b.box(j,.072,1.482,.987,.177,.107,patina,1,.2);
    b.box(j,.166,.65,.99,.015,.42,p(0xb68c56,M.louver));
    if(j%3===0) b.box(j,.007,2.81,1.24,.012,.095,p(0xa3c6d5,M.steel));
  }
  for(let i=-3;i<=3;i++) {
    const x=i*1.58;
    front.box(x,1.66,-.92,.116,3,.165,iron,1,5);
    front.box(x,1.66,-.829,.01,3,.01,0xc5e9eb);
    front.box(x,.26,-.92,.28,.208,.34,ink);
    if (i===3) break;
    front.box(x+.79,1.72,-.935,1.5,2.55,.032,p(0x729fac,M.glass),.3,.56);
    for(let j of [1.22,1.29,1.31]) front.box(x+.79,j,-.911,1.5,.009,.015,ice);
    for(let y of [.46,2.81]) front.box(x+.79,y,-.925,1.58,.056,.13,rim);
    for(let j of [.21,.27,1.31,1.37]) front.box(x+j,1.043,-.907,.023,.068,.008,0xd0f8f1);
  }
  for(const s of [-1,1]) {
    const x=5*s;
    for(let z of [-1.13,.83]) front.box(x,1.73,z,.15,3.14,.15,patina,1,3);
    front.box(x,1.74,-.16,.115,2.52,1.78,p(0xa5cdde,M.windows),.08,.5);
    for(let i=0;i<3;i++) {
      front.box(x,2.91-i*.056,-.14,.19,.017,2.17,rim);
    }
  }
  front.box(0,3.22,0,10.82,.24,2.86,concrete,7,.3);
  front.box(0,3.32,.12,10.97,.15,2.71,p(0x485567,M.alloy),6,.25);
  front.box(0,3.207,1.48,10.94,.32,.097,p(0x507680,M.steel),6,.25);
  front.box(0,3.23,1.543,10.93,.078,.04,ice);
  front.box(-4.5,3.228,1.556,1.47,.103,.047,honey);
  for(let j=-3;j<=3;j++){
    const x=j*1.53;
    front.box(x,3.045,.72,1.38,.12,.29,rim);
    front.box(x,2.974,.748,1.21,.042,.18,tube);
    front.box(x+.73,2.995,.14,.065,.23,2.24,patina);
  }
  // 裝在月台上的長椅及無字燈箱。
  for(let j=0;j<3;j++) {
    b.box(-.88,.63,.1+.18*j,5.16,.085,.166,iron,6,.15);
    b.box(-.88,.83+.13*j,-.046,5.16,.113,.09,patina,6,.17);
  }
  for(let j=-3;j<=1;j++) {
    b.box(j,.41,.25,.072,.45,.44,rim);
    b.box(j,.85,-.13,.062,.61,.09,iron);
    b.rod([j,.93,-.03],[j,.79,.54],.037,iron,6);
    b.post(j,.65,.54,.039,.139,iron);
  }
  front.box(3.32,1.649,-.18,1.7,2.98,.38,ink);
  front.box(3.32,1.698,.023,1.53,2.48,.047,p(0xf69954,M.neon,1.38));
  for(let j=0;j<7;j++) front.box(3.32,.46+j*.06,.058,1.51,.015,.019,ink);
  for(let j=0;j<4;j++) {
    const x=j*3.9-5.9;
    b.post(x,.15,1.22,.069,.7,patina,8);
    b.post(x,.83,1.22,.075,.06,p(0xf8c484,0,.95));
    b.post(x,.89,1.22,.075,.075,ink);
    b.post(x,.15,1.22,.12,.09,iron);
  }
  for(let j=-4;j<=4;j++){
    const x=j*6;
    b.box(x,2.8,-10,5.95,5.61,6,concrete,1,1);
    grid(b,x,2.46,-6.98,4.63,4,.21);
    b.box(x,5,-6.85,5.62,.19,.16,j%3?ice:honey);
    b.box(x,4.61,-6.33,5.98,.21,1.75,iron);
    for(let k=0;k<6;k++) b.box(x-2.43+k,6.18,-7,.95,.98,.8,rim);
  }
  for(let i=-1;i<2;i++){
    pole(b,-6.44+i*18,-2.46,9);
    for(let j=0;j<6;j++) cables(b,[-6.44+i*18,5+j*.38,-2.41],[11.56+i*18,5+j*.38,-2.41],.8+j*.063,.015,12);
  }
  return {background, fixed:b.finish(material), parts:front.finish(material)};
}


export function roof(material,model=()=>new Model()) {
  const b=new Model(),drum=model('drum');
  const background=blocks(material,{front:-39,ceiling:49,rows:4,span:395,seed:215});
  background.position.y=-35;
  background.renderOrder=4;
  b.box(0,-.25,0,46,.5,40,concrete,9,1,concrete,concrete,9);
  for(let i=0;i<8;i++){
    const a=i*PI/4, x=2.14*cos(a),z=2.14*sin(a);
    b.box(x,.25,z,.78,.52,.78,concrete);
    b.box(x,2.055,z,.18,3.3,.19,ink);
    b.box(x,2.055,z,.12,3.3,.31,iron);
    b.rod([x,.8,z],[2.14*cos(a+PI/4),3.51,2.14*sin(a+PI/4)],.049,patina,5);
  }
  b.post(0,3.39,0,3.19,.26,patina,32);
  b.post(0,3.64,0,3.08,.19,ink,32);
  const inside=p(0x253951,M.stone), seam=p(0x536880,M.alloy);
  drum.post(0,3.75,0,2.795,.078,inside,56);
  drum.shell(3.75,2.8,4.17,.062,p(0xc4d2d8,M.steel),inside);
  for(let j=0;j<=8;j++){
    const y=3.76+.51*j;
    drum.shell(y,2.83,j===6?.18:.049,.036,j===6?bronze:iron,inside,56,8);
    if(j===0||j===8)drum.shell(y,2.89,.094,.11,ink,inside);
    if(j%2===1)drum.shell(y,2.748,.062,.066,seam,0x58778b);
  }
  drum.post(0,7.91,0,2.91,.69,iron,48,.64,6);
  drum.post(0,7.86,0,2.742,.035,0x080e1c,56);
  drum.post(0,7.74,0,.47,.136,seam,16);
  for(let i=0;i<14;i++) {
    const x=cos(TAU*i/14),z=sin(TAU*i/14);
    drum.rod([.37*x,7.81,.37*z],[2.74*x,7.78,2.74*z],.063,seam,4);
    drum.rod([2.727*x,3.84,2.727*z],[2.727*x,7.85,2.727*z],.044,seam,5);
  }
  drum.post(0,8.59,0,.69,.24,patina,20);
  drum.post(0,8.82,0,.56,.033,redGlass,20);
  for(let j=0;j<28;j++){
    const a=j*TAU/28;
    drum.post(2.805*cos(a),3.8,2.805*sin(a),.019,4.04,patina,4);
    b.post(3.13*cos(a),3.53,3.13*sin(a),.032,.91,iron,5);
    for(const y of [4,4.44]) b.rod([3.13*cos(a),y,3.13*sin(a)],[3.13*cos(a+TAU/28),y,3.13*sin(a+TAU/28)],.029,iron,5);
  }
  for(let x of [-.38,.38]) drum.post(x,.085,2.98,.045,8.23,patina,7);
  for(let j=0;j<25;j++) drum.rod([-.38,.15+j*.32,2.98],[.38,.15+j*.32,2.98],.029,iron,6);
  b.post(-1.55,0,1.36,.18,3.4,bronze,12);
  for(let j=0;j<4;j++){
    b.rod([-8,.34,.13+j*.46],[-.92,.34,.13+j*.46],.17,iron,8);
    b.post(-1.55,.39+j*.96,1.36,.23,.09,concrete,8);
  }
  for(let x of [-6,5.3,6.8]){
    grid(b,x,1,-3,1.3,1.94,2.75);
    b.post(x,1.97,-2.5,.55,.14,rim,12);
  }
  for(let x of [-24,-8,8]) {
    pole(b,x,-7,10.6);
    for(let j=0;j<4;j++) cables(b,[x,8+j*.42,-7],[x+16,8+j*.42,-7],.74+j*.2,.021);
  }
  return {background,fixed:b.finish(material),parts:drum.finish(material)};
}

export function streetCamera(id,t,cam,u) {
  if(id==='awning'){
    const a=S(5.02,8.29,t);
    place(cam,[-6.3+a*10.9,1.35+1.42*a,7.05-a*1.72],[-1.8+3.83*a,1.56+.47*a,-.44],36.5+4*a,.048-.12*a);
    u.depth.value.set(6,32);u.source.value.set(3.32,1.5,.16,5);
    u.light.value.set(.77,.26,.05);
  }else{
    const a=S(8.25,11.99,t);
    place(cam,[-5.7+9.7*a,2.76+4*a+3.24*S(10.73,11.99,t),10.9+.8*a],[0,5.66-1.09*a,0],34+12*a,.14-.18*a);
    u.depth.value.set(8,64);u.source.value.set(2.8,5.1,1.7,3.9);u.light.value.set(.15,.34,.45);
  }
}

export function streetLights(c,id,cam,t,upper) {
  if(id==='awning'){
    for(let j=-3;j<=3;j++){
      const [x,y]=screen(cam,...moved(upper,[j*1.53,2.974,.75]));
      halo(c,x,y,195,'121,227,255',.24,.22);
      halo(c,x,y,194,'114,200,247',.085);
    }
    const [x,y]=screen(cam,3.32,1.6,.05);
    halo(c,x,y,410,'252,117,23',.38);
    const [rx,ry]=screen(cam,3.32,.004,1.95);
    halo(c,rx,ry,180,'254,110,22',.45,1.43);
  }
}
