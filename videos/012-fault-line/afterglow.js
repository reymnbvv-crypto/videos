// 引火。三處舊傷以切割當時的座標計算發光，最外層為積塵和火星。
import { S, TAU, clamp, ramp, frac, lerp, grad, fill, poly, line, halo } from './ink.js?v=4b36f9546f4d';
import { screen } from './model.js?v=4b36f9546f4d';
import { seam,grid,horizon } from './damage.js?v=4b36f9546f4d';
import { hits } from './shots.js?v=4b36f9546f4d';
import { projected, basis } from './blades.js?v=4b36f9546f4d';
const {sin,PI}=Math;
const times=hits.ignite.map(f=>f/60);

export function setHeat(c,u,id,t){
  const i=['rails','lattice','crown'].indexOf(id);
  u.cutScene.value=i+1;
  u.cutWave.value=0;
  u.glowing.value=-1;
  if(i<0)return;
  const k=ramp(0,[.61,.61,.87][i],t-times[i]);
  u.cutWave.value=k;
  for(let j=0;j<12;j++)u.planes.value.set([...grid[j],(j+1)/12],4*j);
  u.red.value=.5+.38*k;
  u.heat.value=.01+.34*k*k;
  u.glowing.value=k;
  fill(c,grad(c,0,0,0,1080,'#21081dca','#ba2738ad','#ff753bd4'));
}

function farRain(c,art,t,v){
  c.save();
  c.globalAlpha=v;
  for(let i=0;i<620;i++){
    const [a,b,q,w,k]=art.seeds[416+i];
    const x=a*2110-105,y=frac(b+t*(.64+.27*q))*1160-58;
    line(c,'#ffcdc863',.8+w,x,y,x-2-5*q,y+8+q*19);
  }
  c.restore();
}

export function motes(c,art,t,x,y,w,h,wind,k,count=357,seed=0){
  if(k<=0)return;
  c.save();c.globalCompositeOperation='lighter';
  for(let i=0;i<count;i++){
    const [u,v,a,b,d,q]=art.seeds[seed+i];
    const speed=.48+d*.92;
    const age=frac(b+t*speed);
    const drift=age*age*wind;
    const X=x+w*(u-.5)+drift+33*sin(age*9+v*TAU);
    const Y=y-h*(age*.42+age*age*.58)*(.27+v);
    if(X<-15||X>1936||Y<-32||Y>1125)continue;
    const size=(.62+4.57*a**6)*(.46+.54*k),tail=(.45+d*d*5)*size;
    const tilt=sin(v*38+t*18)*.23+wind*.0021;
    c.globalAlpha=clamp(k*sin(age*PI)*1.46);
    line(c,'#fe5411',size*2.06,X,Y,X-tail*tilt,Y+tail);
    line(c,'#fff48d',size*.86,X,Y,X-tail*tilt,Y+tail);
    if(i%8===0)halo(c,X,Y,31,'239,61,4',.72);
  }
  c.restore();
}

function radiate(c,x,y,length,angle,gain,warm=0) {
  if(gain<=0)return;
  halo(c,x,y,length,'254,33,4',gain,.29,angle);
  halo(c,x,y,length*.59,'255,77,8',gain,.1,angle);
  halo(c,x,y,length*.44,'255,189,52',gain*warm,.028,angle);
}

export function burn(c,art,cam,id,t) {
  const i=['rails','lattice','crown'].indexOf(id);
  const age=t-times[i];
  const k=S(0,[.58,.6,.82][i],age);
  if(id==='rails'){
    const a=screen(cam,-7.24,9.55,-6),b=screen(cam,7.24,9.55,-6);
    const {angle,len}=basis(a,b);
    const x=lerp(a[0],b[0],k),y=lerp(a[1],b[1],k);
    radiate(c,x,y,len*.49,angle,.74+sin(t*53)*.11,.73);
    radiate(c,lerp(a[0],x,.5),lerp(a[1],y,.5),len*.71*k,angle,.77,1);
    for(let j=0;j<219;j++){
      const [u,v,q,r,w]=art.seeds[j];
      const life=age-u*.45-.24*w;
      if(life<0)continue;
      const [x0,y0]=screen(cam,14.4*(u-.5),10+q*5*life-life*life*4,-6-life*4*r);
      line(c,q<.4?'#ff3f00':'#ffda77',1+v*v*3,x0,y0,x0+6*v,y0-(9+26*q));
      if(j%8===0)halo(c,x0,y0,23,'255,86,7',.83);
    }
  }else if(id==='lattice'){
    for(let j=0;j<12;j++){
      const q=grid[j], amount=S(.03+j*.026,.36+j*.027,age);
      const x=(j%2?1:-1)*(1-amount)*14;
      const [X,Y,ok]=screen(cam,...seam(q,x,3.7));
      const {angle}=basis(...projected(cam,q,-10,10,3.7));
      if(ok)radiate(c,X,Y,528,angle,amount*.52,.32);
    }
    motes(c,art,t,800,1194,1740,993,-144,k,318);
  }else{
    const {X,Y,angle}=basis(...projected(cam,horizon,-183,183,16));
    c.save();c.translate(X,Y);c.rotate(angle);
    const span=1302*k;
    if(k>.001) {
      const g=grad(c,-span,0,span,0,'#bd002400','#ff5c06','#ffdfa3','#ff6105','#d3031700');
      fill(c,g,-span,-23-k*k*46,2*span,42+83*k*k);
      const middle=grad(c,-span,0,span,0,'#ff3a0600','#ff8629','#ffffeb','#ff932f','#ff3a0600');
      poly(c,middle,-span,12,0,-18-39*k*k,span,-4,0,9+43*k*k*k);
      for(let j=0;j<490;j++){
        const [u,v,a,b,d,r]=art.seeds[850+j];
        const s=j%2?1:-1,x=(u*2-1)*span;
        const y=s*(5+(30+31*k)*r);
        const h=s*(18+97*v**5)*(.72+.34*sin(t*23+a*20))*k;
        poly(c,r>.63?'#ff6a13b1':d>.48?'#fee665ad':'#ff461988',x-19,y,x+7*sin(j),y+h,x+16,y+4,x,y*.7);
      }
    }
    c.restore();
    radiate(c,X,Y,1780*k,angle,.92*k,.47);
    radiate(c,X,Y,928*k,angle,.98*k,.86);
    halo(c,X,Y,1144,'255,82,18',k*k*.78);
    halo(c,X,Y,652,'255,235,147',k**5*.72,.57);
    motes(c,art,t,X,Y,2320,825,-174,k*.78,458);
  }
  farRain(c,art,t,.55*(1-.63*k));
}
