// 全片採 1920 × 1080 構圖。這一層負責墨線、景深、散射與雨，不做任何逐格累積。
import { clamp, createPRNG, lerp, smoothstep } from '../../engine/core.js';
export { clamp, createPRNG, lerp, smoothstep as S };
export const W = 1920, H = 1080, TAU = Math.PI*2;
const { min, max, sin, cos, floor, abs, sqrt, pow } = Math;
export const frac = x => x - floor(x);
export const ramp = (a,b,x) => clamp((x-a)/(b-a));
export const bell = (a,b,d,f,t) => smoothstep(a,b,t)-smoothstep(d,f,t);
export const easeOut = x => 1-(1-clamp(x))**3;

export function paper(w,h,read=false) {
  const canvas=document.createElement('canvas');
  canvas.width=w; canvas.height=h;
  return canvas.getContext('2d', {willReadFrequently:read});
}

// Chromium 在手指和水珠邊緣的曲線裁切偶爾會多清掉一列背景像素。
// 先在透明前景完成抗鋸齒，再以相同解析度和座標將它疊回不透明的底片。
export function inkLayer(c,paint,...args) {
  // 裁切密集時，沿用同一張透明畫布可能改變下一格的筆觸邊緣。
  const {width,height}=c.canvas;
  const ink=paper(width,height,true);
  ink.setTransform(c.getTransform());
  const result=paint(ink,...args);
  c.save();c.resetTransform();c.drawImage(ink.canvas,0,0);c.restore();
  ink.canvas.width=0;
  return result;
}

export function stops(gradient, colors) {
  colors.forEach((value,i) => Array.isArray(value)
    ? gradient.addColorStop(value[0],value[1]) : gradient.addColorStop(i/(colors.length-1),value));
  return gradient;
}
export const grad = (c,x,y,x2,y2,...colors) => stops(c.createLinearGradient(x,y,x2,y2),colors);
export function fill(c,tint,x=0,y=0,w=W,h=H) {
  c.fillStyle=tint; c.fillRect(x,y,w,h);
}
export function dot(c,x,y,rx,color,ry=rx,angle=0) {
  if (rx<=0||ry<=0) return;
  c.fillStyle=color; c.beginPath(); c.ellipse(x,y,rx,ry,angle,0,TAU); c.fill();
}
export function line(c,col,w,...pts) {
  if (w<=0) return;
  c.strokeStyle=col; c.lineWidth=w; c.beginPath(); c.moveTo(pts[0],pts[1]);
  for(let i=2;i<pts.length;i+=2) c.lineTo(pts[i],pts[i+1]);
  c.stroke();
}
export function poly(c,col,...pts) {
  c.fillStyle=col; c.beginPath(); c.moveTo(pts[0],pts[1]);
  for(let i=2;i<pts.length;i+=2) c.lineTo(pts[i],pts[i+1]);
  c.closePath(); c.fill();
}
export function draw(c,path,color,stroke,weight=2) {
  const p=typeof path==='string'?new Path2D(path):path;
  if(color) { c.fillStyle=color; c.fill(p); }
  if(stroke) { c.strokeStyle=stroke; c.lineWidth=weight; c.stroke(p); }
  return p;
}
export function halo(c,x,y,r,rgb,amount=1,ratio=1,angle=0) {
  if (r<.1||amount<=0||ratio<=0) return;
  c.save();
  c.translate(x,y); c.rotate(angle); c.scale(1,ratio);
  c.globalCompositeOperation='lighter'; c.globalAlpha*=clamp(amount);
  const g=c.createRadialGradient(0,0,0,0,0,r);
  for(const [p,a] of [[0,1],[.1,.68],[.24,.34],[.5,.11],[.8,.019],[1,0]]) g.addColorStop(p,'rgba('+rgb+','+a+')');
  fill(c,g,-r,-r,2*r,2*r); c.restore();
}
export function lamp(c,x,y,r,intensity=1) {
  halo(c,x,y,17*r,'245,12,29',.67*intensity);
  halo(c,x,y,26*r,'255,20,25',.45*intensity,.045,-.04);
  dot(c,x,y,r,'#ea1932');
  dot(c,x,y,.7*r,'#ff7467',.76*r);
  dot(c,x,y,.48*r,'#fff4cd',.44*r);
  halo(c,x,y,3*r,'255,39,17',intensity);
}

// 週期值噪聲。僅在 setup 建立雲層、雨紋與材質時取樣。
export function grainField(seed) {
  const rng=createPRNG(seed);
  const field=Float32Array.from({length:65536},()=>rng()-.5);
  return (x,y) => {
    const i=floor(x), j=floor(y), fx=x-i, fy=y-j;
    const a=fx*fx*(3-2*fx), b=fy*fy*(3-2*fy);
    const l=i&255,r=(i+1)&255,lo=(j&255)<<8,hi=((j+1)&255)<<8;
    return lerp(lerp(field[lo+l],field[lo+r],a),lerp(field[hi+l],field[hi+r],a),b);
  };
}

function weatherMap() {
  const noise=grainField(3291);
  const w=1536,h=768;
  const sky=paper(w,h), p=sky.createImageData(w,h);
  let i=0;
  for(let y=0;y<h;y++){
    const v=y/h;
    const top=1-smoothstep(.05,.8,v);
    for(let x=0;x<w;x++){
      const u=x/w;
      const warp=noise(4*u+7,v*4+3);
      const vx=u+warp*.055, vy=v+warp*.059+u*.24;
      let n=0;
      for(let j=1;j<=128;j*=2) n+=noise(vx*5*j+9,vy*9*j+1)*(.58/j**.64);
      const light=clamp(.54+(v-.57)*.8-.54*abs(u-.48)+n*.8);
      const storm=clamp(top*1.4+n-.31);
      const streak=clamp((noise(vx*19,vy*122)+noise(vx*27,vy*236)*.25)*.6+.25);
      const litBank=clamp(1-abs(u-.442)*3.7)*smoothstep(.27,.63,v+n*.23);
      const skyLight=clamp(light*(1-storm*.68)+(streak-.37)*.074+litBank*(.22+n*.54));
      p.data[i++]=10+159*skyLight**1.9;
      p.data[i++]=19+210*skyLight**1.45;
      p.data[i++]=35+207*skyLight**1.22;
      p.data[i++]=255;
    }
  }
  sky.putImageData(p,0,0);
  return sky.canvas;
}
export function atmosphere() {
  const random=createPRNG(3707);
  const seeds=Array.from({length:2100},()=>[random(),random(),random(),random(),random(),random()]);
  const paperGrain=paper(384,384);
  const p=paperGrain.createImageData(384,384);
  for(let i=0;i<p.data.length;i+=4){
    const grey=126+(random()+random()-1)*112;
    p.data[i]=grey; p.data[i+1]=grey; p.data[i+2]=grey; p.data[i+3]=255;
  }
  paperGrain.putImageData(p,0,0);
  return { seeds, clouds:weatherMap(), grain:paperGrain.canvas, bloom:paper(384,216), blur:paper(384,216) };
}
export function weather(c, art,t, roll=0, horizon=.68) {
  c.save(); c.translate(W/2,H/2); c.rotate(-roll);
  c.drawImage(art.clouds,-W*.79-t*3,-H*.77+(horizon-.64)*640, W*1.72,H*1.59);
  c.restore();
}
export function rain(c,art,t,amount=1,wind=-.22,speed=1) {
  if(amount<=0) return;
  c.save();
  c.globalAlpha*=clamp(amount);
  for(let j=0;j<4;j++) {
    const length=[19,32,58,110][j]*speed, start=[0,608,861,977][j], end=[608,861,977,1012][j];
    c.lineWidth=[.75,1.15,1.75,3.45][j];
    c.strokeStyle=['#c8e7ff48','#d0f4ff52','#d4f6ff5a','#dbfaff30'][j];
    c.beginPath();
    for(let i=start;i<end;i++) {
      const [u,v,k,f] = art.seeds[i];
      const offset=t*(.83+j*.56+k*.31);
      const y=frac(v+offset)*1410-200, x=frac(u+offset*.62*wind+.018*sin(t*2+f*24))*2300-190;
      const h=length*(k+.44);
      if(t>=1.8&&t<2.18){
        const d=y+h*.5-211+(x-960)*.253;
        const gap=40*bell(1.795,1.826,1.86,2.18,t);
        if(abs(d)<gap)continue;
        const lift=Math.sign(d)*gap*max(0,1-abs(d)*.005);
        c.moveTo(x,y+lift);c.lineTo(x+wind*h,y+h+lift);
      }else{
        c.moveTo(x,y); c.lineTo(x+wind*h,y+h);
      }
    }
    c.stroke();
  }
  c.restore();
}
// 膠片塗層在匯出與即時預覽走相同的曝光曲線。光暈只從縮圖取樣。
export function develop(c,art,t,strength=.21) {
  const {width,height}=c.canvas;
  const {bloom,blur}=art;
  if(strength>0) {
    bloom.filter='brightness(.94) contrast(265%)'; bloom.drawImage(c.canvas,0,0,384,216);
    blur.clearRect(0,0,384,216);
    blur.filter='blur(4px)'; blur.drawImage(bloom.canvas,0,0);
    c.save(); c.setTransform(1,0,0,1,0,0);
    c.globalCompositeOperation='screen'; c.globalAlpha=strength;
    c.drawImage(blur.canvas,0,0,width,height);
    c.restore();
  }
  const v=c.createRadialGradient(949,510,283,949,510,1255);
  v.addColorStop(0,'#02041300'); v.addColorStop(.6,'#01031324'); v.addColorStop(1,'#00020bb8');
  fill(c,v);
  c.save();
  c.globalAlpha=.12; c.globalCompositeOperation='overlay';
  const pattern=c.createPattern(art.grain,'repeat');
  pattern.setTransform(new DOMMatrix().translate(337*floor(t*15)%384,197*floor(t*15)%384));
  fill(c,pattern); c.restore();
}
