// 近景有層板、立柱、窗格與機房，遠處用不同輪廓的連棟量體建立霧中視差。
import { Model, swatch as p, place, screen } from './model.js?v=859300eb053e';
import { M } from './materials.js?v=859300eb053e';
import { createPRNG, halo, lamp, S, lerp, TAU } from './ink.js?v=859300eb053e';
const {floor,abs,sin,cos,max}=Math;
const basalt=p(0x8a9baf,M.stone), concrete=p(0xd3ebef,M.stone);
const lead=0x121828,steel=p(0x93adbc,M.steel),rib=p(0xd4dfef,M.louver);
export const redGlass=p(0xff2331,0,1.52);
const ice=p(0xbefaff,0,1.25);

// 冷氣機、女兒牆、纜線與航空障礙燈。以相對高度決定遠景的細節。
export function block(b,x,z,w,h,d,r,lod=1) {
  const pick=arr=>arr[floor(r()*arr.length)];
  const style=floor(r()*5);
  const mat=style===1?M.flats:style===3?M.glass:M.offices;
  const tint=pick([0xbac8dc,0xb8cbde,0x98bfd0,0xe7dbc8,0xc9d4ef]);
  const surface=p(style===0?0x99b0cd:tint,mat);
  const ru=max(1,Math.round(w/(mat===M.flats?19:31))), rv=max(1,Math.round(h/(mat===M.flats?23:37)));
  const roof=pick([concrete,basalt,steel]);
  b.box(x,h/2-15,z,w,h+30,d,surface,ru,rv,surface,roof,ru*d/w,r(),r());
  if(lod===0){
    b.box(x,h+1.6,z,w*.48,3.2,d*.69,basalt);
    if(r()>.46) b.box(x+w*.24,h+3,z,.5,15,.5,lead);
    return;
  }
  b.box(x,h+.3,z,w+.51,.68,d+.51,roof);
  b.box(x,h+2,z,w*.61,4,d*.56,r()<.6?rib:concrete);
  if(style===2||style===4) {
    const rise=h*(.035+r()*.11);
    b.box(x-w*.1,h+rise*.5,z,w*.69,rise,d*.68,surface,1,.5);
    b.box(x-w*.1,h+rise+.3,z,w*.71,.9,d*.7,roof);
    if(r()<.48) b.box(x-w*.1,h+rise,z+d*.356,w*.7,.32,.24,ice);
  }
  if(r()>.55){
    const pole=h*.12+5;
    b.box(x+w*.2,h+pole*.41,z,.38,pole*1.16,.46,lead);
    b.box(x+w*.2,h+pole,z,.67,.65,.65,redGlass);
    b.box(x+w*.2,h+pole*.62,z,1.9,.37,1.8,steel);
  }
  for(let i=-1;i<=1;i+=2){
    for (const side of [-1,1]) b.box(x+i*w*.48,h/2,z+side*d/2,w*.047,h+.4,.98,style===1?concrete:basalt,1,rv);
    if(style===3) b.box(x+i*w*.38,h/2,z,w*.018,h+.4,d+.68,roof,1,rv);
  }
  if(lod<2) return;
  for(const s of [-1,1]) {
    for(let i=0;i<3;i++) b.box(x+w*s*.501,h*.5,z+d*(i-1)*.26,.36,h,.51,roof,1,rv);
    for(let y=9;y<h;y+=15) b.box(x+w*s*.5,y,z,.41,.33,d,basalt);
  }
  for(let i=1;i<5;i++) {
    const X=x+w*(i/5-.5);
    if(style!==1) b.box(X,h*.5,z,.31,h,d+.57,roof,1,rv);
    b.box(X,h+.92,z+d*.38,w*.134,1.8,d*.11,rib);
    b.box(X,h+1.88,z+d*.38,w*.145,.11,d*.12,steel);
    if(i!==1&&style!==1&&h>38) b.box(x,h*i/5,z,w+.88,r()*2+1,d+.84,rib,ru,.29);
  }
  if(style===1||style===4) {
    const side=style===1?1:-1;
    const X=x+side*w*.31;
    b.box(X,h/2,z+d*.5,3,h,2,basalt,1,rv*4);
    for(let i=0;i<5;i++) b.box(X+(i-2)*.45,h*.5,z+d*.5+1.1,.22,h+.55,.35,steel,1,rv);
    for(let y=7;y<h;y+=5.2) b.box(X,y,z+d*.5+1.32,3.14,.26,.21,lead);
  }
  if(style===0&&h>40){
    const tx=x+w*.31;
    b.box(tx,h*.73,z+d/2,2.38,30,1.5,lead);
    b.box(tx,h*.73,z+d/2+1,1.83,27,.67,p(r()<.48?0xe0ac72:0x88d4ed,M.neon,1.26));
    for(let i=0;i<8;i++) b.box(tx,h*.73+13-i*3.5,z+d/2+1.4,2.56,.19,.25,lead);
  }
}

export function blocks(material, spec={}) {
  const {seed=111, gap=0, front=-60, span=420, rows=4, ceiling=156, floorHeight=32, start=0}=spec;
  const b=new Model(),r=createPRNG(seed);
  for(let j=0;j<rows;j++){
    let left=-span/2;
    while(left<span/2){
      const w=11+r()*29, z=front-48*j-r()*6, center=left+w/2;
      const X=center+start, h=floorHeight+(ceiling-floorHeight)*(.12+.88*r()**1.35);
      if(abs(center)>gap+w/2) block(b,X,z,w,h,w*.58+10,r,j===0?2:j===1?1:0);
      left+=w+1+r()*6;
    }
  }
  return b.finish(material);
}

export const beacon=[0,158.25,0];

function spire(b) {
  const pane=p(0xc5dded,M.windows), jet=p(0x564d55,M.steel);
  b.box(0,58,0,36,122,29,pane,2.7,8,p(0x9db6cf,M.glass),basalt,1.5);
  for(const s of [-1,1]){
    b.box(s*17.78,59.5,0,3.4,119,31.2,rib,1.3,8,basalt,basalt,2);
    b.box(s*17.78,59,0,1.8,124,32.5,concrete,1,8);
    b.box(s*17.78,75,16.32,.32,91,.3,p(0x7db9d0,0,1.6));
    b.box(s*19.9,45,1,2,95,26,jet,1,7);
    b.box(s*20.4,55,1,1.1,85,27,steel,1,7);
  }
  for(let x=-15;x<=15;x+=2.5) b.box(x,60,0,.31,120,29.6,basalt,1,9);
  for(let i=0;i<29;i++){
    const y=2.7+i*4;
    b.box(0,y,0,36.4,.61,29.9,jet,4,1);
    if(i%5===1) b.box(0,y-.74,0,37.6,1.16,30.6,rib,4,1);
  }
  for(let i=0;i<3;i++){
    const w=36-8*i,d=28-i*6,y=119+7*i;
    b.box(0,y,0,w,3,d,basalt,4,.6);
    b.box(0,y+2.8,0,w-.7,3.92,d-1,rib,6,1);
    b.box(0,y+5.27,0,w+1,1.32,d+1,steel,6,.4);
    b.box(0,y+5.8,0,w+1.06,.28,d+1.1,i===2?redGlass:ice);
    for(let k=-4;k<=4;k++) b.box(k*(w/10),y+2.2,0,.54,6,d+.4,concrete);
  }
  for(const s of [-1,1]) {
    b.post(7*s,137,0,.24,8.7,lead);
    b.post(7*s,145.6,0,.4,.32,redGlass);
    b.box(7*s,143,0,2.3,.25,1.5,steel);
    for(let i=0;i<2;i++) b.rod([s*(6+i*1.6),137,3.2],[0,147+i*4,0],.105,lead,4);
  }
  for(const s of [-1,1]) {
    for(let j=0;j<3;j++) {
      b.box(s*(10+j*1.08),74,15.2,.54,104-j*4,.93,jet,1,12);
      b.box(s*(10+j*1.08),92,15.74,.135,65-j*4,.08,p(0x8fbedf,0,1.36));
    }
    b.box(7*s,104,15,.45,28,3,jet);
    b.box(7*s,115,16.58,.21,6,.22,ice);
  }
  for(let i=0;i<2;i++) {
    const y=119-i*25;
    b.box(0,y,15,31,3,2.8,jet,2,.3);
    b.box(0,y+.78,16.45,29,.23,.12,ice);
    for(let j=-1;j<=1;j++)
      b.box(j*2,y-6,16.53,.45,10-abs(j)*3,.14,p(0x82e6e9,0,1.39));
  }
  b.post(0,137,0,3.7,6.5,jet,12,1.95);
  b.post(0,143,0,1.39,8,steel,8,.82);
  b.post(0,151,0,.41,7.3,lead);
  for(let i=0;i<5;i++) b.post(0,143+i*2.22,0,2.72-i*.34,.37,i===0?redGlass:steel,12);
  b.post(0,157.73,0,.67,.94,redGlass);
}

// 三排可獨立變換的主樓沿同一世界平面錯開。遠景保留足夠的空隙以辨識天際線。
export function skylineSet(material,model=()=>new Model()) {
  const r=createPRNG(2365);
  const lots=[
    [0,0,0,0,0],[-188,0,36,122,33], [-141,-24,42,83,38],[-96,6,25,105,22],[-54,-25,27,67,26],
    [44,12,22,68,22],[83,-17,27,118,36],[131,9,47,90,30],[184,0,35,134,29],
    [-106,59,32,63,27],[-64,47,40,76,30],[85,65,52,71,35],[142,52,42,82,34],
  ];
  const backing=blocks(material,{seed:414,front:-89,ceiling:113,span:830,rows:6});
  backing.renderOrder=3;
  const towers=lots.map(([x,z,w,h,d],index)=>{
    const b=model(index);
    if(index===0) spire(b);
    else block(b,x,z,w,h,d,r,2);
    return b.finish(material);
  });
  return {backing,towers};
}

export function skylineLens(camera,t,view='horizon') {
  const zoom=S(25,27.5,t), pull=S(28.3,32,t);
  const photo=view==='mirror'||view==='echo'||view==='shard';
  const fov=photo?40:40-1.7*zoom+5*pull;
  const pos=photo?[58,73,264]:[62-6*zoom-21*pull,71+2*zoom+13*pull,255+pull*23];
  place(camera,pos,[0,98+pull*5,0],fov,photo?0:-.012*pull);
}

export function towerLight(c,cam,point=beacon,glow=1) {
  const [x,y,ok]=screen(cam,...point);
  if(ok) lamp(c,x,y,5.5,glow);
}
