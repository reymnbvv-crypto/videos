// 最後一刀只借兩格反相。把原景轉網點，按同一個世界平面裁開正負兩側。
import { W,H,paper,grad,stops,fill,halo,poly,line,draw,dot,lamp,clamp,lerp,frac,S,TAU,bell,ramp } from './ink.js?v=859300eb053e';
import { screen } from './model.js?v=859300eb053e';
import { moved } from './fracture.js?v=859300eb053e';
import { horizon,seam } from './damage.js?v=859300eb053e';
import { projected,basis,rush } from './blades.js?v=859300eb053e';
import { hits } from './shots.js?v=859300eb053e';
const {PI,sin,cos,hypot,abs,floor,max,min,exp,sqrt}=Math;
const soot='#060510',snow='#fffeee';

function plates(c,negative){
  const {width:w,height:h}=c.canvas;
  const face=paper(w,h);
  const img=c.getImageData(0,0,w,h),rgb=img.data;
  const gray=new Uint8Array(w*h);
  for(let i=0,j=0;i<gray.length;i++,j+=4)
    gray[i]=(4*rgb[j]+9*rgb[j+1]+3*rgb[j+2])>>4;
  const step=max(1,Math.round(w/1360)),wave=w/260;
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){
    const i=y*w+x,p=gray[i],q=p-gray[i+step],r=p-gray[i+w*step];
    const hatching=abs(q)+abs(r);
    let u=frac((x*.86+y*.51)/wave)-.5,v=frac((x*.51-y*.86)/wave)-.5;
    const k=p<41?.018:p<66?.24:p<89?.66:p<115?.84:1;
    const ink=hatching>(p>80?19:14)?p<99?true:q+r<0:k<.5?(u*u+v*v)>k*.34:(u*u+v*v)<(1-k)*.34;
    const black=ink!==negative;
    const j=i*4;
    rgb[j]=black?5:255;rgb[j+1]=black?4:254;rgb[j+2]=black?13:245;
  }
  face.putImageData(img,0,0);
  return face.canvas;
}

export function impact(c,art,cam,frame) {
  const negative=frame!==hits.fault;
  const image=plates(c,negative);
  const bright=negative?soot:snow,black=negative?snow:soot;
  const {X,Y,angle,ux,uy}=basis(...projected(cam,horizon,-195,195,16));
  fill(c,bright);
  for(const s of [1,-1]){
    c.save();c.translate(X,Y);c.rotate(angle);
    c.beginPath();c.rect(-1880,s*(negative?36:18),3760,s*1780);c.clip();
    const d=s*(negative?91:46);
    c.translate(d,0);c.rotate(-angle);c.translate(-X,-Y);
    c.drawImage(image,-129,-73,2178,1226);
    c.restore();
  }
  c.save();c.translate(X+64,Y-6);
  for(let i=0;i<658;i++) {
    const [a,b,q,w,v,f]=art.seeds[i];
    const angle=a*TAU+(negative?.013:0);
    const U=cos(angle),V=sin(angle);
    const z=abs(U)*162+236+q*377;
    const l=1070+w*250;
    const d=.28+b**8*22+v**4*5;
    const x=z*(.37+.61*f);
    const base=i%2?black:bright;
    poly(c,base,x*U,x*V,l*U-d*V,l*V+d*U,(l-21)*U+d*V,(l-21)*V-d*U);
  }
  c.restore();
  c.save(); c.translate(X,Y); c.rotate(angle);
  if(negative)c.scale(-1,1);
  poly(c,black,-1450,71,-454,-51,472,-98,1342,18,574,38,-567,94);
  poly(c,bright,-1600,19,343,-28,1391,-14,1324,93,-293,23);
  for(let i=0;i<547;i++){
    const [a,b,q,w,v,f]=art.seeds[i+347];
    const x=-1360+a*2630;
    const y=11+(i%2?1:-1)*(22+184*b**4);
    const d=.71+v**6*22;
    const l=q**5*442+9;
    const color=f>.47?bright:black;
    poly(c,color,x,y,x+l,y-2+w*11,x+l*.87,y+d,x-l*.2,y+.3*d);
    if(i%4===1)dot(c,x-36,y*1.55,d*.78,color,d*.46,-.08);
  }
  draw(c,'M-1708 19 L-246 -9 L1491 -23 L-402 16Z',bright);
  line(c,black,3.8,-1540,2,1610,-6);
  c.restore();
}

function shadeRift(c,art,a,b,opened,time) {
  const {X,Y,angle}=basis(a,b);
  const q=opened, t=time;
  c.save(); c.translate(X,Y);c.rotate(angle);
  const span=1860, height=13+158*q;
  const field=new Path2D();
  field.moveTo(-span,0);
  field.bezierCurveTo(-633,-height*.2,-71,-height*1.12,span,-height*.17);
  field.lineTo(span,4);
  field.bezierCurveTo(351,height*.82,-461,height*.39,-span,1);
  field.closePath();
  c.save(); c.scale(1,q);
  draw(c,field,grad(c,0,-height*.75,0,height*.64,'#080619','#381126','#b22b3c','#ff9a75'));
  c.clip(field);
  c.globalAlpha=.49;c.globalCompositeOperation='multiply';
  c.drawImage(art.clouds,-1474-117*q,-480,3290,893);
  c.globalAlpha=1;c.globalCompositeOperation='source-over';
  halo(c,39,8,875,'255,49,8',.72,.18);
  // 倒懸塔尖率先跨過裂縫，之後才在領域裡看到整座反城。
  for(let j=0;j<2;j++){
    for(let i=-26;i<=26;i++){
      const [a,b,d,w]=art.seeds[741+j*64+i];
      const wide=46+57*b, x=i*54+j*19+(1-q)*87;
      const bottom=-height*(.86-.91*a)+(j?19:0)+31*sin(i*.42+t*.6);
      const color=j?'#070a1b':'#671836';
      fill(c,color,x,-height-96,wide,bottom+height+96);
      fill(c,color,x+6,bottom-9,wide-16,16);
      fill(c,color,x+15,bottom-2,wide*.32,19);
      line(c,color,4,x+wide*.42,bottom,x+wide*.42,bottom+54*d);
      if(d>.42){
        line(c,'#ff6d4a',1.43,x+wide*.35,bottom,x+wide-5,bottom);
        for(let k=0;k<6;k++)fill(c,'#f34840',x+11+6*(k%3),bottom-14-7*(k>>1),2.2,2.7);
      }
    }
  }
  c.save(); c.translate(54-52*q,-193+q*190);c.scale(1,1);
  for(let i=0;i<6;i++) {
    const width=139-22*i,y=i*13-62;
    fill(c,'#050416',-width/2,y,width,15);
    line(c,i%2?'#b21e3b':'#ed7655',1.8,-width/2,y,width/2,y);
  }
  for(let i=0;i<8;i++){
    const x=i*12-42;
    line(c,'#9e1740',1.5,x,-141,x,-34);
  }
  fill(c,'#090418',-4,13,8,54);
  lamp(c,0,67,3.6);
  c.restore(); c.restore();
  const e=1-S(.5,1,q);
  const gloss=grad(c,-1151,0,1151,0,'#f2ffff62','#d0f7ff','#ffffff','#f6ded9','#beddeb6a');
  c.save();c.scale(1,q);
  draw(c,field,null,gloss,1.16+e*3);
  c.restore();
  // 玻璃邊緣穿入裂縫，讓下方樓層也吃到逆光。
  c.save();c.scale(1,q);c.globalAlpha=clamp(q*1.56);
  for(let i=0;i<300;i++){
    const [u,v,w,r,s,f]=art.seeds[1000+i];
    const x=u*2380-1190;
    const a=(x/span+1)*.5;
    const upper=-height*(.6*(1-a)**2*a+3.36*(1-a)*a*a+.17*a**3);
    const lower=height*(2.46*(1-a)*a*a+1.17*(1-a)**2*a);
    const side=i%2?1:-1;
    const y=side>0?lower:upper;
    if(i%5===2) {
      const L=35+219*s*s+29*cos(2*t+u*31);
      const g=grad(c,x,y,x-9,y+L*side,'#f3292668','#ff462024','#ff063000');
      poly(c,g,x-7,y,x+12,y+5,x+21,y+L*side,x-12,y+L*side);
    }
    const k=frac(v+t*(.16+s*.082));
    const h=(2+19*w**5)*sin(k*PI),d=(2+34*r**7)*sin(k*PI);
    const cx=x+sin(k*8+v)*33,cy=y-side*(k-.39)*131;
    c.save(); c.translate(cx,cy); c.rotate(v*TAU+t*(r-.5)*3);
    poly(c,w>.6?'#0c0719':v>.6?'#77142f':'#310b1b',-d*.87,h*.3,-d*.38,-h,d,-h*.45,d*.58,h);
    line(c,'#ffaf8f',1.26,-d*.87,h*.3,-d*.38,-h,d,-h*.45);
    c.restore();
    if(i%3===2)line(c,'#ffc6bf9b',.76+1.7*s,x,y+7*sin(i+t),x+91*s,y-2);
  }
  c.restore();
  halo(c,0,0,1340,'137,228,255',e*.7,.037);
  halo(c,-30,0,1290,'255,31,21',q*.77,.125);
  c.restore();
}

export function divide(c,art,camera,t) {
  if(t<27.5)return;
  const u=t>40?31.68+.3*(t-43):t;
  const p=projected(camera,horizon,-163,163,16);
  const {X,Y,angle}=basis(...p);
  const open=S(28.93,32.68,u);
  if(open>.001)shadeRift(c,art,...p,open,t);
  const k=1-S(28.18,30.1,u);
  c.save();c.translate(X,Y);c.rotate(angle);c.globalAlpha=clamp(k);
  fill(c,grad(c,-1300,0,1206,0,'#79ceff30','#d9fcff','#ffffff','#cdfaff','#b2faff29'),-1260,-.87,2520,2.45);
  halo(c,70,0,1242,'123,223,255',.64,.012);
  halo(c,270,0,447,'125,226,255',.57,.09);
  c.restore();
}
