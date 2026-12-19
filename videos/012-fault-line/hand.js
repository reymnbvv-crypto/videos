// 手部特寫。指骨長度固定，沿各節的局部法線採樣指背、指腹與折線。
// 擊環、撥指、翻掌和點火的座標供水滴與火種共用。
import { TAU, S, bell, draw, dot, line, grad, halo, poly, fill, clamp, lerp, frac } from './ink.js?v=184ad8dc1337';
const {sin,cos,abs,PI,hypot}=Math;
const ink='#080e1c',night='#111526';
const moon=['#1a213c','#474360','#72657a','#ac99a1','#dbc4bd','#c0f2ff'];
const coal=['#1f172d','#61303c','#b04836','#f9874a','#ffd28b','#fffcdc'];
const tone=(t,k)=>moon.map((v,i)=>{
  let out='#';
  for(let j=1;j<7;j+=2) out+=Math.round(lerp(parseInt(v.slice(j,j+2),16),parseInt(coal[i].slice(j,j+2),16),k)).toString(16).padStart(2,'0');
  return out;
});
function curve(points) {
  const path=new Path2D();
  path.moveTo(...points[0]);
  for(let i=1;i<points.length-1;i++){
    const [x,y]=points[i],[X,Y]=points[i+1];
    path.quadraticCurveTo(x,y,(x+X)*.5,(y+Y)*.5);
  }
  path.lineTo(...points.at(-1));
  return path;
}

export function joints(x,y,lengths,angles) {
  const q=[[x,y]];
  lengths.forEach((l,i)=>q.push([x+=cos(angles[i])*l,y+=sin(angles[i])*l]));
  return q;
}

function pose(id,t) {
  const tap=bell(.77,1.247,1.266,1.62,t);
  const flick=S(18.76,18.9,t)-.12*bell(18.84,18.89,18.89,19.16,t);
  const turn=S(32.13,33.22,t), light=S(38.06,39.39,t);
  const f=id==='pluck'?flick:id==='turn'?turn:id==='kindle'?light:tap;
  const pos={
    knock:[894+72*S(0,1.54,t),622+9*sin(t*3),1.435+.10*t,-.105+.07*S(1.23,1.41,t)],
    pluck:[782,544,1.13+.28*S(18,18.7,t)-.12*f,.04-.16*f],
    turn:[863,573,1.12,-.36+.58*f],
    kindle:[731,522,1.115+.16*f,.07+.08*f],
  }[id];
  const index={
    knock:[-.15-.045*tap,.018,.16],
    pluck:[.36-.67*f,1.48-1.68*f,2.4-2.45*f],
    turn:[.08-.33*f,.19-.42*f,.51-.92*f],
    kindle:[.035,.32-.32*f,.73-.63*f],
  }[id];
  const bones=joints(0,-124,[230,133,110],index);
  const curl=id==='pluck'?1:id==='turn'?1-f:id==='kindle'?.61-.4*f:.34;
  return {pos,bones,index,f,curl};
}

function finger(c,q,width,col,level,reverse=false,thumb=false){
  const dirs=q.slice(1).map(([x,y],i)=>Math.atan2(y-q[i][1],x-q[i][0]));
  function at(i,u,k) {
    const [x,y]=q[i], [X,Y]=q[i+1], angle=dirs[i];
    return [lerp(x,X,u)-sin(angle)*k*width,lerp(y,Y,u)+cos(angle)*k*width];
  }
  const top=[],bottom=[];
  // 指節稍寬，末節收尖。屈曲時，內側折線藏在指腹中。
  for(let i=0;i<dirs.length;i++){
    const last=i===dirs.length-1;
    const r=1.04-i*.105;
    if(i===0){top.push(at(i,-.22,-1.12)); bottom.push(at(i,-.27,1.12));}
    top.push(at(i,0,-r),at(i,.12,-r*.98),at(i,.49,-r*.875));
    bottom.push(at(i,.08,r*.92),at(i,.36,r*1.05),at(i,.62,r*.96));
    if(last) {
      top.push(at(i,.73,-.72),at(i,.94,-.64),at(i,1,-.28));
      bottom.push(at(i,.82,.82),at(i,.99,.56),at(i,1.02,.12));
    }else{
      const angle=(dirs[i]+dirs[i+1])*.5, [x,y]=q[i+1];
      const pt=k=>[x-sin(angle)*width*k,y+cos(angle)*width*k];
      top.push(at(i,.84,-r*.91),pt(-r*1.07));
      bottom.push(at(i,.85,r*.82),pt(r*.75));
    }
  }
  const shape=curve([...top,...bottom.reverse()]);
  const [x,y]=q[0];
  const lit=level===0||thumb;
  draw(c,shape,grad(c,x,y-width,x+90,y+width*2,lit?col[4]:col[3],col[2],col[1],col[0]),ink,5);
  c.save();c.clip(shape);
  const inner=dirs.flatMap((d,i)=>[at(i,.08,-.45),at(i,.66,-.57),at(i,.81,-.16),at(i,.95,-.37)]);
  draw(c,curve([...top,...inner.reverse()]),lit?col[4]:col[3]);
  for(let i=0;i<dirs.length;i++) {
    const [X,Y]=q[i], ang=dirs[i], len=hypot(q[i+1][0]-X,q[i+1][1]-Y);
    c.save();c.translate(X,Y); c.rotate(ang);
    c.scale(len/200,width/52);
    draw(c,'M-37 -36 L92 -17 L185 -20 L168 -9 L81 -2 L21 21 L-36 19Z',lit?col[3]:col[2]);
    draw(c,'M12 33 L86 15 Q132 12 216 33 L207 76 L-2 65 Z',lit?col[1]:col[0]);
    if(i>0) {
      draw(c,'M-5 -52 Q13 -23 2 -14 M-11 -49 Q2 -33 -7 -25 M6 26 Q18 30 20 55',null,col[1],2.8);
      draw(c,'M-3 -36 Q2 -27 0 -20 L-4 -22 Z',col[4]);
    }
    if(i===dirs.length-1&&!reverse) {
      draw(c,'M42 -14 Q39 -34 76 -39 Q135 -42 189 -35 L174 -6 Q134 9 60 5 Q41 3 42 -14 Z',grad(c,75,-38,92,2,'#718595','#172134','#020814'),ink,3.4);
      draw(c,'M51 -26 Q69 -32 130 -34 L88 -28 L68 -14 L57 -14Z',col[5]);
      line(c,col[2],2,50,9,76,11,134,9);
    } else if(i<dirs.length-1) {
      draw(c,'M167 -29 Q172 -21 166 -4 M182 -33 Q183 -11 176 -5',null,col[2],2.1);
      line(c,ink,2,184,42,192,23,201,19);
    }
    for(let j=0;j<6;j++) line(c,'#16122959',1.35,126+j*5,28,119+j*5,43);
    c.restore();
  }
  draw(c,curve(top),null,lit?col[5]:col[4],7);
  draw(c,curve(bottom),null,ink,5);
  c.restore();
  return q.at(-1);
}

function porcelain(c,t,k,hot) {
  c.save();
  const glaze=grad(c,0,-63,0,64,'#faf8ea','#e5fbff','#92b6c3','#f8f4de','#9899aa','#353346');
  draw(c,'M-47 -51 Q-39 -70 45 -54 Q67 -30 61 14 Q61 61 35 65 L-48 60 Q-24 50 -28 3 Q-30 -36 -47 -51Z','#11111d',ink,5);
  draw(c,'M-40 -55 Q-34 -63 41 -54 Q56 -49 58 1 Q59 53 31 62 L-40 58 Q-13 18 -40 -55Z',glaze,ink,1.8);
  for(const x of [-32,24]) {
    c.save(); c.translate(x,0);
    draw(c,'M0 -56 C23 -23 24 37 1 59',null,'#222637',6.4);
    draw(c,'M1 -56 C24 -23 25 37 2 59',null,'#d6a960',3.2);
    draw(c,'M7 -43 L11 -29',null,'#fff6d9',3.3);
    c.restore();
  }
  c.save(); c.translate(11,0);
  draw(c,'M-14 -56 L-1 -26 L-8 -18 L4 -4 L-5 18 L-1 28 L-14 59',null,hot?'#ffde9a':'#4c3038',hot?5:2.7);
  draw(c,'M-29 -45 Q-19 -50 16 -42 L12 -39 L-27 -41 Z','#fff');
  c.translate(1,-15+36*k);
  dot(c,0,0,11.6,'#271d27');dot(c,0,0,9.7,'#cd974c');
  dot(c,0,0,7.5,'#2d1519');dot(c,-1,-1,5.4,hot?'#fffacd':'#dc2423');
  dot(c,-2,-4,2.3,'#fff4cc');
  if(hot) halo(c,0,0,92,'255,76,13',k);
  c.restore(); c.restore();
}

function sleeve(c,t,col) {
  draw(c,'M-1434 -34 Q-742 -95 -490 -145 L-434 -109 L-411 -113 L-397 185 L-435 210 L-454 297 L-595 282 L-876 392 L-1480 498 Z',grad(c,-455,-150,-461,197,'#244862','#0e1a30','#050815'),ink,6);
  draw(c,'M-948 -64 L-497 -139 L-449 -99 L-637 -8 L-568 -77Z M-711 305 L-521 141 L-440 255 L-496 247 L-555 209Z','#28334d');
  draw(c,'M-483 -147 Q-423 41 -482 259 L-416 225 Q-366 102 -421 -125Z',night,ink,4);
  draw(c,'M-474 -139 Q-420 57 -475 239 L-458 236 Q-406 41 -455 -129Z','#b72436');
  for(let i=0;i<7;i++) {
    const x=-459+i*6;
    draw(c,`M${x} -113 Q${x+59} 40 ${x} 221`,null,i===4?'#f4c99c':'#8d6d51',i===4?2.4:1);
  }
  draw(c,'M-936 -89 L-482 -149 L-446 -115 L-488 -137Z',col[5]);
}

export function gesture(c,id,t) {
  const {pos,bones,index,f,curl}=pose(id,t);
  const [x,y,zoom,roll]=pos,k=S(38.56,39.66,t),col=tone(t,k);
  const up=id==='turn'||id==='kindle';
  const pin=[x+zoom*(cos(roll)*bones[3][0]-sin(roll)*bones[3][1]),y+zoom*(sin(roll)*bones[3][0]+cos(roll)*bones[3][1])];
  const ring=[108*cos(index[0]),-124+108*sin(index[0])];
  c.save(); c.translate(x,y);c.rotate(roll);c.scale(zoom,zoom);
  c.lineJoin='round';c.lineCap='round';
  // 拇指從手背後方繞向食指，接觸環的上緣。
  const close=id==='knock'?f:id==='pluck'?1-f:.38;
  const thumb=[[-335,-50],[-206,-171-30*(1-close)],[-47,-235-59*(1-close)],[109,-294+52*close]];
  if(up){
    thumb[1]=[-175,-197+103*f];thumb[2]=[-64,-243+138*f];thumb[3]=[83,-206+71*f];
  }
  finger(c,thumb,62,col,0,true,true);
  for(let i=3;i>0;i--){
    const lengths=[[242,143,119],[221,138,102],[168,95,81]][i-1];
    const a=.07+i*.105+.39*curl;
    const b=.48+i*.176+1.08*curl;
    const d=b+.54+.43*curl;
    const offset=up?-.51*f:0;
    const q=joints(i===3?-82:i===2?-30:1,-116+88*i,lengths,[a+offset,b+offset,d+offset]);
    finger(c,q,55-i*2.1,col,i);
  }
  const hand=draw(c,'M-599 -93 Q-451 -73 -362 -98 Q-205 -174 -36 -181 Q24 -180 62 -149 Q33 -86 11 -67 L54 -12 L18 10 L-11 14 L15 78 L-30 101 L-69 99 L-46 155 L-83 191 Q-168 218 -255 170 Q-371 123 -570 210Z',
    grad(c,-160,-167,-190,175,col[4],col[3],col[2],col[1],col[0]));
  draw(c,'M-599 -93 Q-451 -73 -362 -98 Q-205 -174 -36 -181 M-78 191 Q-168 218 -255 170 Q-371 123 -570 210',null,ink,4.8);
  c.save();c.clip(hand);
  draw(c,'M-494 -70 L-386 -50 Q-265 -103 -2 -166 Q-191 -141 -255 -145 L-359 -120 Z',col[4]);
  draw(c,'M-407 24 L-248 94 L-165 102 L-216 51 L-127 109 L-82 91 L-27 119 L-59 201 L-310 216 L-467 236Z',col[1]);
  draw(c,'M-385 -84 Q-347 -26 -367 36 L-349 -13 L-314 -79 L-327 19 L-248 -41 L-381 84 Z',col[2]);
  for(let i=0;i<3;i++) {
    c.save(); c.translate(-26-23*i,-111+i*86); c.rotate(i*.23-.23);
    draw(c,'M-315 -5 Q-145 -17 -42 -30 L-8 -24 L-76 -17 L-104 -14 Z',col[i===0?4:3]);
    draw(c,'M-182 -3 Q-72 -28 -15 -21 L-95 -8 Z',col[i===0?2:1]);
    draw(c,'M-48 -24 Q-23 -43 10 -18 L-28 -24Z',col[4]);
    draw(c,'M-31 5 Q-7 11 4 23',null,col[1],2.8);
    for(let j=0;j<8;j++)line(c,'#1511295c',1.1,-8-j*7,21,-29-j*6,34);
    c.restore();
  }
  draw(c,'M-527 -67 L-366 -91 Q-232 -156 2 -182',null,col[5],12);
  c.restore();
  finger(c,bones,54,col,0);
  // 掌背遮住食指根部，留一條帶折面的指骨高光。
  draw(c,`M-155 -161 Q-16 -185 40 ${-170+index[0]*37} L71 ${-120+index[0]*70} L6 -90 L-139 -70 L-79 -113 L-242 -88Z`,
    grad(c,0,-181,-24,-69,col[4],col[3],col[2]+'04'));
  draw(c,`M-155 -158 Q-51 -184 1 -180 L64 ${-176+index[0]*63}`,null,col[5],4);
  c.save();c.translate(...ring);c.rotate(index[0]); porcelain(c,t,f,k>.08);c.restore();
  // 第二至第四掌指關節的投影，遮住指根與掌緣之間的接縫。
  for (let j=0;j<3;j++) {
    c.save(); c.translate(0-32*j-(j===2?20:0),-35+87*j);
    c.rotate(.105*j+.11*curl);
    draw(c,'M-81 -12 L-33 -32 L2 -27 L41 -11 L73 16 L11 7 L-6 19 L-38 -4Z',grad(c,-45,-13,53,9,col[2]+'00',col[2],col[2]+'00'));
    draw(c,'M-43 -7 Q-14 -27 0 -13 L25 -8 L-15 -11Z',col[3]);
    draw(c,'M-17 24 Q12 13 42 28 M-34 12 L-18 5',null,col[1],2);
    c.restore();
  }
  sleeve(c,t,col);
  if(id==='knock'||id==='pluck') {
    for(let i=0;i<22;i++){
      const ab=frac(i*1.731), X=-352+ab*340,Y=-98+145*frac(i*.723)+23*sin(i+t);
      dot(c,X,Y,2+i%3,'#19142a89',4+i%3);
      dot(c,X-1,Y-2,1.55,'#d5f5ffbc');
    }
  }
  if(k>0) {
    halo(c,...bones[3],498,'255,69,11',.58*k);
    halo(c,...ring,135,'255,79,10',k*.6);
  }
  c.restore();
  return pin;
}
