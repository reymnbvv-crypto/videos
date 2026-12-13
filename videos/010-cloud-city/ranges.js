// 山體高低以公尺計。主峰、從主峰伸出的斜脊和谷底崩積坡共用同一組節理方向。
import { createPRNG, smoothstep } from '../../engine/core.js';
import { fbm, noise } from './erosion.js?v=56b5e6153531';
import { Block, value } from './masonry.js?v=56b5e6153531';

const tau=Math.PI*2;
const sq=x=>x*x;
const sat=x=>Math.min(1,Math.max(0,x));
const ridge=x=>1-Math.min(1,Math.abs(x));

// 依傾角、岩層和侵蝕程度決定山肩。橫斷面越靠近岩壁，沿谷的裂谷也越深。
// 前山沿山麓拉開，遠山改用寬闊稜線，讓相鄰峰互相遮擋而仍留出峽口。
export function fold(b,anchor,key,fine,far){
  const [x,h,z,rx,rz,cap]=anchor,base=-115;
  const rand=createPRNG(59134+key*163);
  const az=tau*rand(),c=Math.cos(az),s=Math.sin(az);
  const grain=13.92+key*3.73;
  const rock=rand()<.42?0x777872:rand()>.54?0x88837a:0x625e57;
  const step=far?1:.92+.28*rand();
  const mode=key%4;
  const k=fine?1:.733;
  // 雲港以北的岩層在並飛和結尾都能看見。頂部有侵蝕溝，把同一列的採樣向上集中。
  const highland=key>=62&&key<=68||key===33||key===35||key===100;
  const crown=highland?1.71:far&&z<-1890?1.56:1;
  const level=t=>crown>1?1-(1-t)**1.45:t;
  function summit(X,H,Z,w,d,yaw,style,order,seed){
    const trunk=order===0;
    const outer=far&&key>74;
    const ring=outer&&crown>1;
    const slices=Math.floor(k*(trunk?(ring?34:outer?31:far?53:99):far?16:37)*crown);
    const rows=Math.floor(k*(trunk?(ring?23:outer?19:far?36:66):far?14:31)*crown);
    const breadth=(w+d)*.5,span=H-base;
    const lead=style===1?.273:style===2?.121:.173;
    const plateau=(trunk?Math.max(.2,cap):.42)*(.66+rand()*.42);
    const taper=key===67?.553:crown>1&&trunk?.641+.053*style:.802;
    const edge=.63+.39*rand(),scale=.95+rand()*.24;
    const twist=rand()*.48-.17;
    const dx=(trunk?-.06+.12*rand():-.29*Math.sin(yaw))+.036*rand();
    const dz=(trunk?-.1+.21*rand():-.37*Math.cos(yaw))+.058*rand();
    const chisel=rand()*2.3;
    const rot=rand()*tau;
    const flute=trunk?6+key%5:5;
    const slopes=Array.from({length:slices},(_,i)=>{
      const a=tau*i/slices,sa=Math.sin(a),ca=Math.cos(a);
      const panel=fbm(2.3*sa+seed,3.4*ca+grain,3);
      const spur=.52*ridge(noise(3.1*ca+seed,3.6*sa+22.2))
          +.33*ridge(Math.sin(a*flute+chisel+panel))+.15*ridge(noise(ca*11+grain,sa*11+seed));
      const joint=Math.abs(noise(6.23*ca+seed,7.26*sa+grain));
      const edge=1+panel*.188+.31*(spur-.55)-.12*sq(sat(1-7.3*joint));
      const bench=.55+.077*Math.sin(3*a+chisel)+.137*panel;
      const capHeight=.27*panel+.14*noise(7.8*ca+grain,7.4*sa+seed);
      return [a,sa,ca,edge,bench,capHeight,spur];
    });
    const geo=(u,v,i)=>{
      const t=level(v);
      const [a,sn,cs,g,bench,lift,spur]=slopes[i];
      const up=smoothstep(.17,.86,t),roof=smoothstep(.768,1.,t);
      const divergence=noise(sn*3.1+seed+t*2.1,cs*3.63+grain-t*1.2);
      const flake=.037*noise(seed+t*16,2.*cs)+.018*Math.sin(37*t+9*bench);
      const fracture=fbm(seed+sn*7.71+.73*t,cs*7.713+t*1.87,3);
      const stair=smoothstep(bench-.072,bench+.016,t+.018*divergence);
      const talus=1-smoothstep(.06,.423+.184*spur,t);
      // 山脊在上段折向主峰，尖頂偏向背風側。層理在斜坡與崖面之間連續。
      const kink=(.73+.39*spur)*(1.-smoothstep(.41,.87,t));
      const low=style===0?.85:style===2?.573:.71;
      const r=plateau+(1-plateau)*(low*(.48*Math.pow(1-t,.63)+.52*(1.-smoothstep(.08,.79,t)))+.148*kink+.224*(1-stair));
      const shelf=Math.pow(1.-smoothstep(taper+.084*plateau,1.,t),.316);
      const wall=(r+.361*talus)*shelf*(g+.071*divergence+.077*fracture+flake);
      const a2=a+twist*(t-.21)+.051*divergence;
      const u0=wall*Math.sin(a2),v0=wall*Math.cos(a2);
      const bend=lead*(.34*Math.sin(t*4.27+rot)+.71*(1-t)*Math.cos(t*2.37+rot));
      const offset=.017*fbm(t*13.3+seed,u0*9.1+v0*13.7,3);
      const px=X+w*(u0*edge+dx*(t-.3)+bend*c+offset);
      const pz=Z+d*(v0*scale+dz*(t-.3)+bend*s+offset);
      const bx=(px*c+pz*s)*.0179,bz=(pz*c-px*s)*.0123;
      const weather=fbm(bx+grain,bz+seed*.079,4);
      const breakage=fbm(bx*2.3+seed,bz*3.71+t*6.58,3);
      const scrape=lead*smoothstep(.43,.95,t)*(1-roof)*lift;
      let crest=weather*.236+breakage*.061+ridge(weather)*.077-.117;
      const fold=(.032+.073*up)*weather+.025*breakage;
      const height=t-.049*sq(smoothstep(.854,1.,t))+.03*smoothstep(.18,.81,t);
      if(crown>1){
        // 陽面一帶的風化槽跨過分水線。兩個高峰的層面向東下傾，中間留鞍部。
        const outcrop=fbm(.0041*px+.00173*pz+seed,.00743*pz+grain,3);
        const cleavage=noise(1.455*bx+seed,-1.13*bz+grain);
        const shear=key===66?-.38*u0:key===64?-.344*u0:.106*(u0*c+v0*s);
        crest=outcrop*.279+weather*.146+.05*breakage-.064*sat(1-5.64*Math.abs(cleavage))-.049+shear-.54*fold;
      }
      const y=base+span*(height+scrape)+Math.min(breadth,span*.49)*
        (fold+crest*roof+(.071*(spur-.53)+.046*fracture)*up*(1-roof));
      return [px,y,pz];
    };
    b.grid(slices,rows,geo,(u,v,p,i)=>{
      const [px,y,pz]=p;
      const cuff=smoothstep(.68,.93,level(v));
      const seam=.72*noise(px*.024+pz*.013,y*.018)+.28*noise(px*.067,pz*.064+y*.02);
      const pore=slopes[i][6];
      const shade=(.81+.32*seam+.207*(pore-.46))*(.59+.446*smoothstep(0,264,y));
      const wet=cuff*.57+.52*fbm(.011*px+seed,.013*pz+.003*y,3)+.12*seam;
      return value(wet>.48?0x435842:wet>.28?0x585d46:rock,shade);
    },false,true);
  }
  summit(x,h,z,rx,rz,az,mode,0,grain);
  const count=far?(key>74?0:3):key>200?3:7;
  for(let j=0;j<count;j++){
    const a=az+(j+.65*rand())*tau/count;
    const r=.39+rand()*.397;
    const width=(.188+.248*rand())*step;
    const top=h*Math.min(.974,1.28-.971*r+rand()*.138);
    summit(x+rx*r*Math.sin(a),top,z+rz*r*Math.cos(a),rx*width,rz*width,a,
      (mode+j)%4,1,grain+83.81+7*j);
  }
}

// 主谷以外的兩道分水嶺。向陽面的短支脈和背面風化溝都有高度，攝影機側移時仍保有視差。
export function watershed(root,material,fine){
  const zones=12;
  for(const [j,d,high,w] of [[0,3680,886,730],[1,5520,1412,1230]]){
    const seed=92.12+73.41*j;
    const height=(x,z)=>{
      const u=.00113*x+seed,v=.00118*z;
      const large=fbm(u*.47,v*.49,4);
      const pattern=fbm(u*1.626+.28*large,v*1.23-.23*large,3);
      const fan=ridge(pattern);
      const coarse=fbm(u*4.81+.36*pattern,v*4.81+seed,4);
      const peak=.621+.326*large+.229*sq(fan)+.084*coarse;
      return Math.max(.2,peak);
    };
    function point(a,t){
      const offset=fbm(Math.sin(a)*4.91+seed,Math.cos(a)*5.31,4);
      const basin=noise(Math.sin(a)*17.41+seed,Math.cos(a)*19.47);
      const chute=t+.089*basin+.046*offset;
      const r=d+w*(chute*2-1+.295*offset);
      const x=Math.sin(a)*r,z=-712-Math.cos(a)*r;
      const arch=Math.max(0,1-Math.abs((t-.5)*2)**1.147);
      const profile=arch*(.731+.29*arch);
      const swell=.874+.172*offset;
      return [x,-117+profile*high*swell*height(x,z),z];
    }
    for(let i=0;i<zones;i++){
      const b=new Block();
      b.grid(fine?157:106,fine?37:26,(u,v)=>point(((i+u)/zones-.5)*4.62,v),
        (u,v,[x,y,z])=>value(0x596254,.69+.27*noise(x*.015,z*.033+y*.01)+.056*y/480));
      const mesh=b.mesh(material);mesh.name='分水嶺 '+j+'-'+i;
      root.add(mesh);
    }
  }
}
