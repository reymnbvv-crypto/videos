// 凸面鏡與飄落的玻璃都反射同一座實景塔樓。鏡面徑向採樣只做一次，
// 街燈反光、滑動的雨珠和分離後的兩片玻璃各自使用局部座標。
import { W,H,TAU,paper,grad,stops,halo,fill,dot,poly,line,draw,clamp,S,frac,lamp,weather,lerp } from './ink.js?v=859300eb053e';
import { skylineLens,skylineSet,beacon } from './city.js?v=859300eb053e';
import { screen } from './model.js?v=859300eb053e';
import { figure } from './figure.js?v=859300eb053e';
const { sin,cos,PI,round,abs,sqrt,min,max }=Math;
const radius=446, slit=-187;

function reflection(state) {
  const {view,art,show}=state, {camera}=view;
  show('mirrorSky',skylineSet);
  skylineLens(camera,1.5,'mirror');
  const plate=paper(W,H,true);
  weather(plate,art,1.5); view.draw(plate);
  const [bx,by]=screen(camera,...beacon);
  const optic=paper(1024,1024);
  const source=plate.getImageData(0,0,W,H), image=optic.createImageData(1024,1024);
  let i=0;
  for(let y=0;y<1024;y++)for(let x=0;x<1024;x++,i+=4){
    const u=(x-512)/512, v=(y-512)/512, r=u*u+v*v;
    if(r>1.008)continue;
    const q=1+.32*r, kp=1+.32*(slit/radius)**2;
    const X=clamp(bx+u*480*q,0,W-1),Y=clamp(by+(v*q-slit*kp/radius)*485,0,H-1);
    const j=4*(round(Y)*W+round(X));
    const damp=.94-.31*r*r, air=32*r*r;
    image.data[i]=source.data[j]*damp+air*.6;
    image.data[i+1]=source.data[j+1]*damp+air;
    image.data[i+2]=source.data[j+2]*damp+air*1.41;
    image.data[i+3]=255;
  }
  optic.putImageData(image,0,0);
  const blur=paper(640,360);
  blur.filter='blur(6px)'; blur.drawImage(plate.canvas,-60,-60,760,480);
  return {optic:optic.canvas,plate:plate.canvas,blur:blur.canvas,bx,by};
}

export function raindrops(c,seeds,t,range=radius,heat=false) {
  for(let i=0;i<300;i++){
    const [u,v,r,q,f]=seeds[i];
    const x=(u-.5)*range*2, y=(frac(v+t*q*.025)-.5)*range*2;
    if(x*x+y*y>range*range*.953) continue;
    const size=1.26+r**4*6;
    dot(c,x,y,size*1.23,'#05162f94',size*1.55);
    dot(c,x,y+size*.36,size*.94,heat?'#ff914785':'#afd6f869',size);
    dot(c,x-1,y-size*.78,size*.61,heat?'#ffd3a8c9':'#eafeffac',size*.34,-.48);
    if(f>.81) line(c,heat?'#fbb87555':'#ccf6ff5a',.9,x,y-size,x-1,y-size*(5+q*4));
  }
}

function backdrop(c,state,t,echo) {
  const {art}=state;
  c.drawImage(state.reflection.blur,-380-47*sin(t),-42,2830,1394);
  fill(c,echo?'#46191ea8':'#040b2097');
  c.save(); c.globalCompositeOperation='screen';
  for(let i=0;i<45;i++) {
    const [u,v,q,f]=art.seeds[i];
    const x=2110*u-115,y=H*(.19+v*.94);
    const r=5+q*q*48;
    dot(c,x,y,r,echo?'#ff7a4228':f>.7?'#ffb36422':'#559aec1b');
    if(q>.83) halo(c,x,y,4*r,echo?'252,75,13':'82,196,251',.25);
  }
  c.restore();
  for(let i=0;i<6;i++) {
    const bend=165+40*i+60*cos(i);
    const path=new Path2D();
    path.moveTo(-8,182+i*25);
    path.quadraticCurveTo(922,bend+360,1930,-178+132*i);
    draw(c,path,null,'#020711cc',i===4?11:3.5);
  }
  const left=echo?0:140;
  for(let x of [245+left,1563+left]){
    fill(c,'#090f1c',x,0,47,H);
    fill(c,'#23394a',x,0,4,H);
    fill(c,'#080d18',x-22,339,91,189);
    fill(c,'#0a101b',x-67,247,188,19);
  }
  halo(c,135,469,722,echo?'255,71,3':'59,152,234',.42);
  halo(c,1840,758,620,'255,83,23',.49);
}

function hardware(c) {
  fill(c,grad(c,-40,0,41,0,'#253544','#7090a4','#152035','#070b1a','#324c62'),-40,384,81,542);
  for(let i=0;i<2;i++){
    fill(c,'#090e1d',-53,519+i*88,107,42);
    fill(c,'#435971',-48,521+i*88,97,4);
  }
  for(const s of [-1,1]) {
    c.save();c.scale(s,1);
    fill(c,'#0d1021',422,-72,104,144);
    fill(c,grad(c,0,-50,0,45,'#52708a','#0a162b'),466,-44,73,95);
    dot(c,512,2,14,'#0a0f1a'); dot(c,510,0,12,'#364357');
    line(c,'#7492a5',3,505,-8,519,-4);
    c.restore();
  }
  const arc=stops(c.createLinearGradient(0,-466,71,466),['#4a5b66','#192436','#0b1020','#070d1a','#4f596d']);
  const enamel=stops(c.createLinearGradient(-300,-426,260,446),['#cf5c43','#5c2025','#691920','#48151e','#c95029']);
  dot(c,0,0,506,arc); dot(c,0,0,498,enamel);
  dot(c,0,0,470,'#101521'); dot(c,0,0,463,arc); dot(c,0,0,453,'#060c1a');
  // 失去鏡片後可看到鏡背的放射狀沖壓筋、固定座與凝結水。
  const recess=stops(c.createRadialGradient(10,84,37,0,0,450),['#1d2c3f','#102037','#1e2934','#060c19']);
  dot(c,0,0,445,recess);
  for(let j=0;j<10;j++) {
    c.save();c.rotate(TAU*j/10);
    poly(c,'#091526',-24,391,-11,65,11,65,36,375);
    line(c,'#243d50',3,-24,391,-11,65);
    line(c,'#3b4854',1.5,11,75,36,375);
    c.restore();
  }
  dot(c,0,0,84,'#070d1d');dot(c,0,0,74,arc);dot(c,0,0,60,'#101525');
  for(let i=0;i<6;i++) {
    const a=TAU*i/6;
    dot(c,42*cos(a),42*sin(a),7,arc);
  }
  for(let i=0;i<65;i++){
    const a=TAU*i/65,k=383+33*cos(i*21);
    const x=k*sin(a),y=k*cos(a);
    line(c,'#8cb4c824',1+x*x*.00001,x,y,x+1,y+15+sin(i)*10);
  }
  for(let i=0;i<32;i++){
    const a=TAU*i/32, x=483*cos(a), y=483*sin(a);
    dot(c,x,y,5.2,'#210f19');dot(c,x-1,y-1,4,'#967465');
    dot(c,x-2,y-3,1.8,'#e9dbc1');
  }
  for(let j=0;j<6;j++) {
    const a=.19+1.5*j;
    c.beginPath();c.arc(0,0,j%2?462:499,a,a+.965);
    c.strokeStyle=j%3?'#95c0d8a1':'#fff3bfce';c.lineWidth=j%3?2.2:3.1;c.stroke();
  }
  draw(c,'M-485 -134 Q-453 -401 -148 -494 Q119 -578 368 -361 Q444 -283 489 -145 C388 -421 184 -490 0 -492 C-247 -487 -401 -346 -485 -134Z','#0a0d14','#7994ab',3);
}

function surface(c,state,t,echo,lower,dx,dy,ang) {
  const {optic}=state.reflection;
  const boundary=slit+.001;
  const y0=boundary+111, y1=boundary-111;
  c.save(); c.translate(dx,dy); c.rotate(ang);
  const end=lower?570:-570;
  c.beginPath(); c.moveTo(-505,y0);c.lineTo(505,y1); c.lineTo(505,end); c.lineTo(-505,end); c.closePath();c.clip();
  c.beginPath(); c.arc(0,0,radius,0,TAU); c.clip();
  const fall=echo?10-88+257*S(48.4,51.14,t):0;
  fill(c,'#0b1831',-480,-480,960,960);
  c.drawImage(optic,-radius,-radius+fall,2*radius,2*radius);
  if(echo) fill(c,'#71261f62',-480,-480,960,960);
  lamp(c,0,slit+fall,8.1,.9+.12*cos(t*6));
  const edge=stops(c.createRadialGradient(0,-56,217,0,0,radius),['#05102100','#65879f23','#041020ae']);
  fill(c,edge,-480,-480,960,960);
  poly(c,'#cbfaff15',-530,123,19,-491,149,-476,-420,311);
  poly(c,'#fff5e913',-380,416,279,-476,335,-476,-283,416);
  draw(c,'M-423 91 Q-488 -221 -156 -407 Q-344 -292 -423 91Z','#d2e8f56d');
  raindrops(c,state.art.seeds,t,radius,echo);
  if(t>=1.8) {
    line(c,lower?'#142a3b':'#a7eeff',5,-505,y0,505,y1);
    line(c,'#f3ffff',1.65,-505,y0+1,505,y1+1);
    if(dx>0) halo(c,375,y1+20,162,'109,231,255',.72,.08,-.21);
  }
  c.restore();
}

export function mirror(c,state,t,id) {
  const echo=id==='echo', u=S(1.5,5,t), v=S(48,52,t);
  state.reflection??=reflection(state);
  backdrop(c,state,t,echo);
  if(id==='shard') {
    const {plate,bx,by}=state.reflection;
    const k=S(24,25,t);
    c.save();c.translate(960,460);c.rotate(-1.12*(1-k));
    c.scale(.32+.94*k,.63+.59*k);
    const clip=draw(c,'M-751 -163 L-204 -471 L565 -342 L772 209 L-146 567 L-504 198Z','#102133','#d8fcff',10);
    c.clip(clip);c.translate(0,338*(1-k));
    c.drawImage(plate,-bx,-by-204);
    lamp(c,0,-204,7);
    raindrops(c,state.art.seeds,t,692);
    poly(c,'#b5f4ff22',-880,96,30,-430,170,-430,-784,290);
    c.restore();
    return;
  }
  const x=echo?810-197*v:970-132*u, y=echo?510:452+64*u;
  const scale=echo?.83-.24*v:1.29-.436*u;
  c.save(); c.translate(x,y); c.rotate(-.037+.08*u); c.scale(scale*.96,scale);
  hardware(c);
  surface(c,state,t,echo,false,0,0,0);
  if(!echo) {
    const slip=S(1.88,2.48,t), drop=clamp((t-2.98)/1.35)**2;
    surface(c,state,t,false,true,slip*76+207*drop,slip*29+1120*drop,.042*slip+.75*drop);
  }
  if(!echo) {
    const {seeds}=state.art;
    const age=t-1.8;
    for(let i=0;i<154;i++){
      const [u,v,q,r,w,f]=seeds[i+430];
      const k=age-(i<84?.06+q*.34:1.12+w*.37);
      if(k<0||k>1.6)continue;
      const edge=(i<84?u*2-1:i%2?1:-1)*387;
      const dx=edge+k*(r-.18)*245,dy=slit-edge*.219+1251*k*k-(v-.2)*216*k;
      const h=2+f**4*11;
      c.save();c.translate(dx,dy);c.rotate(w*24+k*(q-.5)*26);
      poly(c,i%3?'#9bd7edbe':'#193343',-h,-.8*h,.6*h,-h,h,1.23*h);
      line(c,'#daf6fff7',1.36,-h,-.8*h,.6*h,-h);
      if((i%11)===1&&k<.33)halo(c,0,0,h*6,'155,229,255',.62);
      c.restore();
    }
    if(age>=0&&age<.14) {
      const light=1-S(.012,.139,age);
      halo(c,0,slit,1150,'195,243,255',light*.76,.007,-.216);
      halo(c,-211+age*4900,slit+46-age*1077,193,'130,228,255',light*.57,.32);
    }
  }
  c.restore();
  if(echo) figure(c,t,1310+925*v,1508-361*v,1.62-.51*v,{reflect:false});
}
