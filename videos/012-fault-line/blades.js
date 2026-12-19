// 刀路從物件平面投影。近乎無形的第一刀只截斷雨絲，連斬才有飛白和收鋒。
import { W,H,halo,grad,fill,line,poly,dot,draw,clamp,S,ramp,bell,TAU,easeOut,lerp } from './ink.js?v=859300eb053e';
import { screen } from './model.js?v=859300eb053e';
import { seam,awning,drum,grid,horizon } from './damage.js?v=859300eb053e';
import { hits } from './shots.js?v=859300eb053e';
const {sin,cos,hypot,atan2,abs,min,max,PI,exp,sqrt}=Math;

export function projected(camera,p,x0=-17.3,x1=17.3,z=.68) {
  return [screen(camera,...seam(p,x0,z)),screen(camera,...seam(p,x1,z))];
}

export function basis(a,b) {
  const dx=b[0]-a[0],dy=b[1]-a[1];
  const len=max(.0001,hypot(dx,dy)), ux=dx/len, uy=dy/len;
  const mid=(960-a[0])*ux+(540-a[1])*uy;
  const X=a[0]+mid*ux,Y=a[1]+mid*uy;
  return {X,Y,angle:atan2(dy,dx),len,ux,uy,mid};
}

function tip(c,x,y,l,h,color,warp=0) {
  if(l<0)return;
  const p=new Path2D();
  p.moveTo(x,y);
  p.quadraticCurveTo(x+l*.38,y+warp-h,x+l,y+warp*.45);
  p.quadraticCurveTo(x+l*.78,y+warp+h*.18,x+l*.42,y+warp*.61+h*.26);
  p.closePath();draw(c,p,color);
}
export function slash(c,art,a,b,age,power=1,reverse=false,salt=0) {
  if(age<-.00001||age>.267)return;
  const {X,Y,angle}=basis(a,b);
  const ink=power>1, edge=1-S(.048,.25,age);
  const u=ramp(0,.065,age), f=1-ramp(.012,.167,age);
  const p=easeOut(u);
  const l=1370+380*p;
  c.save();c.translate(X,Y); c.rotate(angle); if(reverse)c.scale(-1,1);
  const travel=-380+1890*p;
  const stroke=power*(.61+.46*f)*edge;
  c.globalAlpha=clamp(edge*power);
  halo(c,travel-360,0,1100,'128,238,255',.54*f*stroke,.027);
  if(ink){
    c.globalAlpha=clamp(edge*.85);
    tip(c,-l,0,travel+l+80,48*stroke,'#030618',-4*stroke);
    tip(c,-l*.49,-9*stroke,travel+l*.51,26*stroke,'#010313',-8*stroke);
    for(let i=0;i<51;i++){
      const [a,b,q,v,r]=art.seeds[(i+salt*31)%311];
      const d=(i%2?1:-1)*(8+q*q*61)*(power+.68);
      const x=a*2600-1320, len=40+537*b*b;
      tip(c,x,d*(1.54-f*.87),min(travel-x,len),stroke*(1+r*6),
          i%4===1?'#e3fcff':'#050510',-d*.25);
    }
    c.globalAlpha=clamp(edge*(.4+.7*f));
    tip(c,-l,-11*stroke,travel+l,9*stroke,'#63fcff',-5*stroke);
    tip(c,-l*.68,6*stroke,travel+l*.68,12*stroke,'#ef2952');
  }
  c.globalAlpha=edge;
  tip(c,-l,3*stroke,travel+l,stroke*(ink?12:6),'#c1f9ff');
  tip(c,-l,0,travel+l,stroke*(ink?8:3.6),'#fffef7');
  if(ink) {
    tip(c,-l*.71,-5*stroke,travel+l*.71,2*stroke,'#040511');
    for(let i=0;i<73;i++){
      const [a,b,q,v,r]=art.seeds[(i+salt*41)%904];
      const x=a*2750-1410;
      const d=(i%2?1:-1)*(1+q*q*11);
      const y=d*power*(1+age*13);
      tip(c,x,y,min(travel-x,8+b**3*180),stroke*(1+r*6),v>.55?'#f0faff':'#010212',d*.25);
    }
  }
  halo(c,travel,-2,390,'178,255,255',f*power*.8,.54);
  halo(c,travel,1,675,'139,230,255',f*power,.052);
  c.restore();
}

export function shock(c,art,cx,cy,k,amount=1,angle=0,tilt=1) {
  if(k<0||k>=1)return;
  c.save();c.translate(cx,cy);c.rotate(angle);c.scale(1,tilt);
  c.globalAlpha=clamp(1-k)*amount;
  const r=44+780*(1-(1-k)**1.5);
  for(let i=0;i<32;i++){
    const [a,b,q,f,v]=art.seeds[636+i];
    c.beginPath();
    const rad=r*(1+.18*(a-.5));
    const start=TAU*b+k*.14;
    c.arc(0,0,rad,start,start+.055+.83*q*q);
    c.lineWidth=.82+3.7*v*v; c.strokeStyle=f>.26?'#ccfcff92':'#05081cc0';c.stroke();
  }
  c.restore();
}
export function rush(c,art,t,cx,cy,k,shade=false) {
  if(k<=0)return;
  c.save();c.translate(cx,cy);
  for(let i=0;i<179;i++){
    const [a,b,q,f,v]=art.seeds[i+1024];
    const angle=a*TAU,s=sin(angle),d=cos(angle);
    const far=min(1620,max(540,abs(((d>0?1920:0)-cx)/(d||.0001))),max(540,abs(((s>0?1080:0)-cy)/(s||.0001))));
    const x=far*(1-.71*b*b*(.55+.45*sin(q*71+t*43)));
    const y=x+105+490*q;
    const w=.5+v*v*6;
    c.globalAlpha=clamp(k*(.12+.7*f));
    poly(c,shade&&v>.4?'#020820b5':v<.3?'#7dc9e477':'#f4ffff7c',x*d,x*s,y*d-s*w,y*s+d*w,y*d+s*w,y*s-d*w);
  }
  c.restore();
}

// 斜切處的冷光留在實體邊上，和轉瞬即逝的刀風分開。
export function glint(c,a,b,k,thick=2) {
  if(k<=0||!a[2]||!b[2])return;
  const {len,angle}=basis(a,b);
  c.save();c.translate(a[0],a[1]);c.rotate(angle);c.globalAlpha=clamp(k);
  const g=grad(c,0,0,len,0,'#5addff10','#8afaff','#ffffff','#89e6ff','#76f7ff3d');
  fill(c,'#04121bcf',0,thick,len,thick);
  fill(c,g,0,-thick*.51,len,thick);
  halo(c,len*.43,0,min(1090,len*.48),'89,193,255',k*.72,.035);
  c.restore();
}

export function officeLines(c,art,cam,t) {
  for(const [i,frame] of hits.grid.entries()){
    const a=t-frame/60;
    if(a<-.001||a>2.45)continue;
    const left=grid[i][1]>.1;
    const pin=left?min(.5,(cam.position.y-grid[i][0])/.84+5.7):0;
    const path=projected(cam,grid[i],max(-17.1,pin-10.7),13.3,.79);
    const gain=1-S(.07,.67,a);
    // 靠相機的端點可能在近裁切面後方。刀路在立面中間兩點取樣。
    const [start,end]=projected(cam,grid[i],-3,3,.78);
    const {X,Y}=basis(start,end);
    glint(c,...path,gain*.86,2.2);
    slash(c,art,start,end,a,.84+.099*i,!left,i);
    if(gain>0&&i>=3){
      rush(c,art,t,X,Y,gain*.36,i>6);
      if(i===6||i===11)shock(c,art,X,Y,a*3.45,.74);
    }
  }
}

export function roadLines(c,art,cam,t){
  const v=t-hits.rail/60, w=t-hits.pavement/60, d=t-hits.drop/60;
  const p=(x,y,z)=>screen(cam,x,y,z);
  if(v>=0&&v<.47) {
    slash(c,art,p(7,10.98,52),p(7,10.98,20),v,1.24);
    glint(c,p(7,10.59,21),p(7,10.59,49),1-S(.05,.45,v));
  }
  for(const [age,z,k] of [[w,-6,1.41],[d,-40,1.94]]) {
    if(age<0||age>1.2)continue;
    const l=p(-7.1,10.04,z),r=p(7.1,10.04,z);
    const [x,y,ok]=p(0,10,z);
    if(!ok)continue;
    glint(c,l,r,1-S(.23,1.12,age),3);
    slash(c,art,l,r,age,k,k<1.6);
    shock(c,art,x,y,age*2,.84,cam.rotation.z,.47);
    halo(c,x,y,468,'151,213,244',.55*(1-S(.13,.52,age)),.3,cam.rotation.z);
  }
  const [x,y]=p(0,10,cam.position.z-66);
  rush(c,art,t,x,y,.12+.35*S(12.56,14.39,t)+.5*bell(14.3,14.5,15.51,16.22,t));
}

export function streetLines(c,art,cam,t,id){
  const roof=id==='tank',age=t-(roof?hits.tank:hits.canopy)/60;
  const path=roof?projected(cam,drum,-2.81,2.81,.13):projected(cam,awning,-4.9,4.94,-.897);
  slash(c,art,...path,age,roof?.94:.54,false,6);
  glint(c,...path,(1-S(.13,.84,age))*S(-.01,0,age),3.45);
  if(!roof&&age>.04){
    const panel=projected(cam,awning,2.48,4.16,.046);
    glint(c,...panel,.59,2.8);
  }
}
