import { Model, swatch as p, place, screen } from './model.js?v=26b90a1fd3ef';
import { M } from './materials.js?v=26b90a1fd3ef';
import { block, blocks } from './city.js?v=26b90a1fd3ef';
import { S, halo, createPRNG } from './ink.js?v=26b90a1fd3ef';

const {sin,cos}=Math;
const steel=p(0xbec6d4,M.steel),paint=p(0xb4cbd8,M.alloy), cement=p(0xb8cad6,M.stone);
const ink=0x101928,lit=p(0x9ed8ff,0,1.68),gold=p(0xffb14c,0,1.74), stripe=p(0xcadce0,0,.63);

export const deckY=10;
function deck(b,a,z){
  const mid=(a+z)/2, d=z-a;
  // 中空箱樑。斷口露出頂底板、腹板、預力束和鋼筋，火便能沿筋道分流。
  b.box(0,9.84,mid,14.5,.32,d,cement,3,.3,cement,p(0xe2e9f3,M.road),d/7.8);
  b.box(0,8.746,mid,14.48,.212,d,cement,3,.07);
  for(let i=-4;i<=4;i++){
    const x=i*1.781;
    b.box(x,9.26,mid,.231,1,d,cement,.1,.41);
    if(i===4)break;
    for(const s of [-1,1]) {
      b.box(x+.895+s*.61,9.13,mid,.065,.61,d,ink);
      b.rod([x+.89+s*.34,9.055,a],[x+.89+s*.34,9.055,z],.068,paint,5);
    }
    if(a===-6||z===-40){
      const Z=a===-6?a:z,dir=a===-6?-1:1;
      for(let j=0;j<5;j++){
        const X=x+(j+.6)*.33;
        b.rod([X,9.734,Z],[X+.046,9.696+.07*sin(13*i+j*5.5),Z+dir*(.153+.117*cos(i+6.7*j))],.017,steel,4);
      }
    }
  }
  for(let i=-2;i<=2;i++){
    b.box(3*i,8.44,mid,.44,.63,d,ink,.24,1);
    b.box(3*i,8.12,mid,.88,.16,d,paint,.12,.1);
  }
  for(const s of [-1,1]){
    b.box(7.04*s,10.28,mid,.38,.6,d,cement,.6,.32);
    b.box(7.04*s,10.59,mid,.45,.062,d,paint,.6,.29);
    b.box(6.37*s,10.009,mid,.146,.016,d,stripe);
    b.box(6.68*s,10.01,mid,.16,.019,d,0x101c2f);
    b.box(5.87*s,10.007,mid,.12,.01,d,0x141c30);
    for(let x=0;x<3;x++) b.box((3.92+x*.49)*s,10.004,mid,.092,.008,d,0x192c46);
  }
  for(let k=Math.ceil(a/6)*6;k+2<z;k+=6){
    b.box(0,10.015,k+1,.17,.03,2,stripe);
    b.box(0,8.37,k+1,14.1,.44,.5,cement,4,1);
    for(const s of [-1,1]) {
      b.box(s*6.66,10.04,k+.5,.092,.073,.23,gold);
      b.box(s*6.84,10.37,k,.1,.18,.075,lit);
    }
  }
}

function fence(b,s,a,z) {
  for(let i=0;i<2;i++) {
    b.box(s*7.04,10.98+i*.362,(a+z)/2,.15,.102,z-a,paint);
    b.box(s*6.963,11+i*.362,(a+z)/2,.012,.03,z-a,0x9db9d1);
  }
  for(let k=a+.125;k<z;k+=2.1) b.box(s*7.04,10.96,k,.097,.86,.119,steel);
}

function post(b,x,z,start) {
  const k=Math.sign(x);
  b.post(x,start,z,.157,.61,ink);
  b.post(x,start+.38,z,.098,7.34,steel,7,.056,1,4);
  b.rod([x,start+7.7,z],[x-2*k,start+8.2,z],.058,steel);
  b.rod([x,start+7,z],[x-1.14*k,start+7.985,z],.03,ink,4);
  b.box(x-2.51*k,start+8.19,z,1.38,.12,.45,ink);
  b.box(x-2.51*k,start+8.11,z,1.17,.049,.368,k===1?lit:gold);
}
function column(b,x,z) {
  b.box(x,3.9,z,2.18,8.2,3.2,cement,1.7,3.3);
  b.box(x,1.2,z,2.32,2.4,3.5,steel);
  b.box(x,7.74,z,12.2,.76,3.16,cement,4,1);
  for(let k of [-1,1]){
    b.rod([x+.62*k,4.4,z],[x+4.77*k,7.69,z],.68,cement,4,1.05,1,2);
    b.box(x+.945*k,4.6,z,.37,5.82,3.42,ink);
    b.box(x+5.59*k,7.71,z,.22,.41,3.31,lit);
  }
}
function canyon(material,under=false){
  const r=createPRNG(848);
  const b=new Model();
  for(let side of [-1,1]){
    for(let i=0;i<10;i++){
      const z=109-i*32;
      block(b,side*(29+11*r()),z,19+r()*19,27+r()*(under?39:70),25,r,i%3===0?2:1);
      block(b,side*(65+r()*15),z-7,32+r()*23,60+r()*82,29,r,0);
    }
  }
  b.box(0,-.2,0,95,.4,320,cement,15,1,cement,p(0xbdc8dd,M.water),46);
  for(let side of [-1,1]){
    b.box(16*side,.29,0,5,.6,320,cement,3,1);
    for(let j=0;j<16;j++){
      post(b,11*side,115-j*16,0);
      b.box(side*13.5,.31,113-j*16,.31,.24,7,lit);
    }
    for(let i=0;i<4;i++){
      const z=i*47-102;
      for(let k=0;k<9;k++) b.box(4*side,.02,z+k*.55,6.2,.036,.33,stripe);
    }
  }
  return b.finish(material);
}

export function viaduct(material,model=()=>new Model()) {
  const b=new Model(),island=model('island'), rail=model('rail');
  const background=blocks(material,{front:-181,span:536,ceiling:93,rows:3,seed:624});
  background.renderOrder=4;
  const city=canyon(material);
  city.renderOrder=3;
  deck(b, -6,117); deck(b,-168,-40); deck(island,-40,-6);
  for(let s of [-1,1]) {
    fence(b,s,-168,-40); fence(island,s,-40,-6);
    if(s<0) fence(b,s,-6,117);
    else {
      fence(b,s,-6,20);
      fence(rail,s,20,60);
      fence(b,s,60,117);
    }
  }
  for(let z=-153;z<=119;z+=24) {
    if(z>=-40&&z<=-6) continue;
    for(const s of [-1,1]) post(b,7.07*s,z,10.46);
    column(b,0,z);
  }
  // 鋼管桁架橫過鏡頭上方，兩種高度在俯衝時快速移出畫面。
  for(const z of [49,14,-57]){
    for(let x of [-7.6,7.6]) b.post(x,0,z,.182,16.95,steel,8);
    for(let y of [15.74,16.73]) b.rod([-7.7,y,z],[7.7,y,z],.083,steel);
    for(let j=-7;j<7;j++) b.rod([j,15.74+(j&1),z],[j+1,16.73-(j&1),z],.042,ink,4);
    // 桁架只有燈箱和燈罩，避免以車道文字或數字傳達方向。
    for(const side of [-1,1]){
      const x=side*3.26;
      b.box(x,16.08,z+.23,2.71,1.14,.2,rimColor);
      b.box(x,16.08,z+.34,2.59,1.03,.04,ink);
      b.box(x,16.42,z+.49,2.78,.072,.53,steel);
      b.box(x,16.36,z+.51,2.48,.052,.47,lit);
      for(let k=-1;k<=1;k++){
        const X=x+k*.783;
        b.rod([X,15.98,z+.34],[X,15.98,z+.56],.286,paint,12);
        b.rod([X,15.98,z+.56],[X,15.98,z+.59],.257,ink,12);
        b.rod([X,15.98,z+.59],[X,15.98,z+.617],.192,k===0?gold:p(0x684128,M.alloy),12);
      }
    }
  }
  return {city,background,fixed:b.finish(material),island:island.finish(material),rail:rail.finish(material)};
}
const rimColor=0x697c86;

export function driving(t,cam,u){
  if(t>40){
    const k=S(41.5,42.38,t);
    place(cam,[-8.63+5.24*k,17-k*6.15,-22+k*4.8],[0,9.3,-6],47,-.27-.04*k);
  }else{
    const z=79-30*(t-12), dive=S(14.48,16.18,t);
    const lift=S(12.2,13.25,t);
    const x=1.6+2.2*lift-5.7*S(13.44,15.83,t);
    const y=11.16+1.77*lift-10.51*dive;
    const pitch=1.38-6*S(13.31,14.64,t)+4.6*S(14.68,15.92,t);
    place(cam,[x,y,z],[x*.27,y+pitch,z-17],61+7*lift+6*dive,.137-.28*lift+.35*dive);
  }
  u.depth.value.set(9,83);
  u.fog.value.set(.27,.47,.62);
}

export function headlight(c,cam,t){
  for(let z=-153;z<=119;z+=24){
    if(z>=-40&&z<=-6) continue;
    if(cam.position.y<8 && z<-40) continue;
    for(const s of [-1,1]){
      const [x,y,ok]=screen(cam,4.56*s,18.57,z);
      if(!ok||x<-200||x>2120||y<-200||y>1280) continue;
      const k=Math.min(1.3,18/(cam.position.z-z));
      const rgb=s>0?'134,215,255':'255,149,51';
      halo(c,x,y,210*k,rgb,.56);
      halo(c,x,y,330*k,rgb,.46,.047,-.106);
    }
  }
}

// 低機位背影。左、右兩段上層道路之間留一線天光。
export function underpass(material) {
  const b=new Model();
  const background=blocks(material,{front:-75,span:346,ceiling:102,rows:4,seed:830});
  background.renderOrder=4;
  const city=canyon(material,true); city.renderOrder=3;
  for(let k of [-1,1]) {
    for(let i=0;i<6;i++) {
      const z=-16*i-3;
      column(b,9*k,z);
      const x=10*k;
      b.box(x,8.72,z,13.6,1.31,16,cement,4,1,cement,cement,4);
      for(let j=0;j<=6;j++){
        b.box((4.6+1.83*j)*k,7.82,z,.29,.73,16,steel);
        b.box((4.6+1.83*j)*k,7.5,z,.61,.13,16,ink);
      }
      b.box(x,7.31,z,11,.56,.66,cement,3,1);
      b.box(x-.8*k,7,z,2.4,.08,.23,k>0?gold:lit);
      b.box(x-.8*k,3.95,z+.7,.36,6.5,.32,steel);
    }
  }
  return {back:background,city,model:b.finish(material)};
}
