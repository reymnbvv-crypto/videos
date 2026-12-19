// 一層樓高 3.6 米。前排辦公室有實際進深，從斜切口能看見樓板、隔間和燈槽。
import { Model, swatch as p, place } from './model.js?v=184ad8dc1337';
import { M } from './materials.js?v=184ad8dc1337';
import { blocks, block } from './city.js?v=184ad8dc1337';
import { S, createPRNG, halo, grad, fill, line } from './ink.js?v=184ad8dc1337';

const {sin,cos,PI}=Math;
const rim=p(0x718192,M.steel), mullion=p(0x3b455c,M.alloy);
const concrete=p(0xc4cbdd,M.stone),floor=p(0xb4b4be,M.slab);
const glass=p(0xd1d4e0,M.glass), eclipse=0x111529;
const ice=p(0xbbf0ff,0,1.56), gold=p(0xffce82,0,1.57);
export function office(material,model=()=>new Model()) {
  const r=createPRNG(4023);
  const b=model('office');
  const base=new Model();
  const city=blocks(material,{front:-84,ceiling:131,rows:5,span:464,seed:941});
  city.renderOrder=5;
  for(const s of [-1,1]){
    block(base,s*60,-27,21,s>0?68:79,26,r,2);
    block(base,s*91,0,30,94,29,r,2);
    block(base,s*49,-57,28,111,23,r,2);
  }
  base.box(0,16,-9,34.56,32,19,p(0xcbd0eb,M.windows),2,1.7);
  // 核心筒和電梯間位於剝落區之後。
  base.box(0,63,-12,32.7,62,12,p(0x8cb3cc,M.windows),2.76,4);
  base.box(0,94.7,-13,24,3,8,p(0x7f90a2,M.louver),4,1);
  for(let j=0;j<17;j++){
    const y=32+j*3.6;
    b.box(0,y,-2.94,34.88,.29,7.44,concrete,9,.25,floor,p(0x6c787d,M.stone),2);
    b.box(0,y+.23,.42,34.68,.47,.58,rim,13,.17);
    b.box(0,y-.11,.81,34.9,.105,.14,mullion,12,.23);
    const warm=j%7===2||j%7===0;
    const light=warm?gold:ice;
    if(j%4===1){
      b.box(0,y+.34,.721,34.66,.096,.075,light);
      b.box(0,y+.23,-2.5,35.08,.14,6.55,mullion,4,.4);
    }
    for(let i=-4;i<=4;i++){
      const x=i*3.81;
      b.box(x,y+1.84,-4.1,.28,3.46,.36,concrete,1,1);
      b.box(x,y+1.69,-5.87,3.75,3.25,.14,p(warm?0xffc193:0xd0eeff,M.windows,.4),.17,.26,glass,glass,.2,.2*i,j*.23);
      if((j*3+i*5)%4!==0) {
        b.box(x,y+3.23,-1.39,2.73,.045,.38,light);
        b.box(x,y+3.23,-3.9,2.73,.045,.34,light);
      }
      if(j%4===0||i%2===0){
        b.box(x,y+1.3,-2.15,2.8,1.96,.62,p(0xc1cee2,M.grille),2,.83);
      }else{
        b.box(x,y+.88,-1.56,2.48,.14,1.55,eclipse);
        b.box(x-.84,y+.5,-1.47,.62,.77,1.31,rim);
        b.box(x+.6,y+1.28,-1.64,.98,.62,.15,eclipse);
      }
      // 窄百葉之間能望進室內。
      for(let k=-1;k<=1;k++){
        b.box(x+k*1.27,y+1.88,.39,.087,3.42,.32,mullion);
        b.box(x+k*1.27-.033,y+1.88,.566,.016,3.42,.045,rim);
      }
      if((i+j)%3===0) b.box(x,y+2.64,.128,3.63,1.6,.09,glass,.26,.13);
    }
    for(let side of [-1,1]){
      b.box(side*17.16,y+1.76,-8.97,.25,3.59,18.32,glass,.146,.25,glass,concrete,1.54,0,j*.25);
      b.box(side*17.22,y+1.78,.56,.38,3.58,.57,rim,1,1);
      b.box(side*17.28,y+2.5,.91,.13,.9,.14,warm?gold:ice);
    }
  }
  b.box(0,93.2,-8.68,35.1,.86,19.04,concrete,5,1);
  b.box(0,93.62,.84,35.3,.075,.11,ice);
  for(let j=-4;j<=4;j++) b.box(j*3.7,94.43,-2.35,3.31,1.78,3,p(0x738090,M.louver),1,1);
  const fixed=base.finish(material);
  fixed.renderOrder=2;
  return {city,fixed,pieces:b.finish(material)};
}

export function facadeCamera(t,cam,u){
  if(t<21.5){
    const k=(t-19.25)/2.25;
    place(cam,[-6.7+10*k,26+24*k+6*k*k,10.7+7.3*k],[1,52+17*k,0],59-.4*k,.29-.54*k);
  }else if(t<40) {
    const k=S(21.5,24.2,t);
    place(cam,[10+26*k,54-13*k,25+22*k],[2,63,-1],51+k*6,-.2+.31*k);
  }else{
    const k=(t-42.25)/.75;
    place(cam,[25-8*k,39+7*k,24+8*k],[2,64,-2],60,.23-k*.12);
  }
  u.depth.value.set(16,122); u.fog.value.set(.31,.54,.73);
  u.source.value.set(-7,63,5,21);u.light.value.set(.05,.25,.32);
}
