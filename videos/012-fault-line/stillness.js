// 漣漪經過前仍落雨，圈內的水珠折射上下顛倒的樓影。
import { TAU, frac, S, fill, stops, draw, dot, paper, inkLayer, rain, clamp } from './ink.js?v=26b90a1fd3ef';
import { screen } from './model.js?v=26b90a1fd3ef';
import { extent } from './water.js?v=26b90a1fd3ef';
const {sin,cos,abs,max,min}=Math;

export function perimeter(c,art,cam,t){
  const r=extent(t);
  const path=new Path2D();
  path.rect(-77,-98,2074,1289);
  for(let j=0;j<=192;j++) {
    const [x,y]=screen(cam,r*cos(TAU*j/192),0,r*sin(TAU*j/192));
    if(j===0)path.moveTo(x,y);else path.lineTo(x,y);
  }
  path.closePath();
  c.save();c.clip(path,'evenodd');
  rain(c,art,t,.83,-.41,.55);c.restore();
  const scale=1330/cam.position.y;
  for(let j=0;j<316;j++){
    const [u,v,w,a,s,f]=art.seeds[150+j];
    const k=frac(t*(1.13+w)+a);
    const angle=u*TAU;
    const dist=r*(1-k*.23)+.3*v;
    const [x,y,ok]=screen(cam,dist*cos(angle),1.81*s*k*(1-k),dist*sin(angle));
    if(!ok)continue;
    const size=scale*(.004+.019*w);
    dot(c,x,y,size,'#ffaebf9f',size*(1+f),angle);
  }
}

function pearl(c,plate,x,y,r,spin,refraction,warm){
  c.save();c.translate(x,y);
  const ice=warm?'#ffdacd':'#c9ffff', blue=warm?'#a83e4b':'#5691af';
  const v=r*(1+.035*cos(spin*4));
  const droplet=new Path2D();
  droplet.ellipse(0,0,r,v,spin,0,TAU);
  c.clip(droplet);
  if(refraction) {
    c.save();c.rotate(.16*sin(spin));c.scale(-1,-1);
    const sw=plate.width/1920,span=min(190,max(r*2.1,49));
    const X=clamp(960+(x-960)*.5,span,1920-span),Y=clamp(510+(y-540)*.6,span,1080-span);
    c.drawImage(plate,(X-span)*sw,(Y-span)*sw,span*2*sw,span*2*sw,-1.24*r,-1.24*r,2.48*r,2.48*r);
    c.restore();
  }else dot(c,0,0,r*1.14,warm?'#240b22be':'#0b1b2cce');
  if(r>6){
    const glow=stops(c.createRadialGradient(-.14*r,.14*r,.1*r,0,0,1.02*r),
      ['#05051b10','#03071f38','#0b031fa1',blue+'6a',ice+'ce']);
    fill(c,glow,-r*1.2,-r*1.2,r*2.4,r*2.4);
    c.scale(r*.01,r*.01);
    draw(c,'M-96 3 Q-63 -71 13 -68 Q65 -60 73 -39 C10 -66 -58 -46 -96 3Z',ice+'b5');
    draw(c,'M-73 52 Q4 105 76 37 Q37 116 -46 81 L-76 68Z',ice+'ce');
    dot(c,-37,-58,19,ice,11,-.33);
    dot(c,-11,-68,4.2,'#fff');
    dot(c,52,53,11,'#fff9dc',6.4,-.57);
  }else{
    dot(c,.17*r,.39*r,r*.67,blue+'bf',r*.42,-.32);
    dot(c,-.28*r,-.57*r,r*.46,ice,r*.25,-.49);
  }
  c.restore();
}

export function heldRain(c,art,t,id,layer=0){
  if(t>=46.72)return;
  const plate=art.lenses??=paper(640,360);
  plate.drawImage(c.canvas,0,0,640,360);
  inkLayer(c,drawRain,art,t,id,layer,plate.canvas);
}

function drawRain(c,art,t,id,layer,plate){
  const macro=id==='ember',up=id==='turn',warm=!up||t>33.04;
  const rise=id==='rise'||id==='bloom'||id==='wave';
  const travel=macro?S(39.75,41.08,t):rise?S(35.25,38,t):S(38,39.75,t);
  const dissolve=1-S(40.98,41.52,t)+S(41.53,41.54,t)-S(44.01,45.89,t);
  c.save();
  const count=macro?198:rise?252:137;
  const speed=up?min(t,32.65)+.25*S(32.65,33.15,t):33;
  for(let i=0;i<count;i++) {
    const [a,b,w,q,v,k]=art.seeds[i+1279];
    if((q>.84)!==Boolean(layer))continue;
    const foreground=q>.84;
    const dist=(.44+q*q*1.8);
    let X=2220*a-138,Y=1420*b-167;
    if(macro){
      Y=frac(b-travel*dist*.57)*1500-210;
      X+=dist*(96*travel+47*cos(v*TAU));
    }else if(up){
      Y=frac(b+speed*(1.1+w*.4))*1380-125;
      X+=114*(34-speed);
    }else if(rise){
      const shift=t<41?travel:S(44,45.5,t);
      const factor=1/(1+shift*dist*.52);
      X=frac(a+shift*dist*.21)*2170-125;
      Y=492+(Y-452)*factor*1.4;
    }else{
      X+=125*q*travel;
      Y+=43*q*travel;
    }
    const r=(macro?3.9:1.6)+w**4*(macro?14:rise?3.4:6.5)*dist;
    const near=macro&&foreground&&w>.72;
    const size=near?r*2.36:r;
    if(X< -size||X>1920+size||Y<-size||Y>1080+size)continue;
    if(macro&&abs(X-970)<150&&size>17)continue;
    let alpha=up?S(32.52,33.22,t):dissolve;
    if(!macro)alpha*=rise?.62:.81;
    c.globalAlpha=alpha;
    pearl(c,plate,X,Y,size,v*TAU,size>9,warm);
  }
  c.restore();
}
