// 兩線往復索道。取懸鏈線的弧長作車程，兩部車共用一根牽引索，第一輪出發後只跑一趟。
// 座標以輪緣和承重索的接觸點為基準，支架跟著坡度走，客艙繞吊點擺動。
import { THREE as T } from '../../engine/three.js';
import { Shop, colors as C, roof, rail, lantern } from './architecture.js?v=56b5e6153531';
import { worker, crate } from './trade.js?v=56b5e6153531';
import { tide } from './layout.js?v=56b5e6153531';

const pi=Math.PI, tau=2*pi;
const west=-56, east=232, z0=-398, track=4.64;
const a=296, span=east-west;
const center=(west+east)*.5-a*Math.asinh((155-184)/(2*a*Math.sinh(span/(2*a))));
const datum=184-a*Math.cosh((west-center)/a);
const arc=x=>a*Math.sinh((x-center)/a);
const start=arc(west+12),stop=arc(east-12);
const at=s=>{
  const u=Math.asinh(s/a);
  return {x:center+a*u,y:datum+a*Math.cosh(u),angle:Math.atan(s/a)};
};
// 兩端各用五秒平順起步和收速。擺角的量級取決於吊點順軌加速度。
const meet=21.24,ramp=5,v=8.07,half=(stop-start)/(2*v)+ramp*.5;
function motion(t) {
  const u=Math.max(0,Math.min(1,t/ramp));
  return [v*(u**4*ramp*(2.5-3*u+u*u)+Math.max(t-ramp,0)),v*30*u*u*(1-u)**2/ramp];
}
export function carriage(side,t) {
  const [run,acc]=motion(half-Math.abs(t-meet));
  const s=side*Math.sign(t-meet)*((stop-start)*.5-run);
  const {x,y,angle}=at((stop+start)*.5+s);
  const r=acc*Math.sign(meet-t)*side;
  const breeze=Math.sin(t*2.157+side);
  return {x,y,z:z0+track*side,angle,s,turn:-s/(.327*.96),
    rock:.014*Math.sin(.63*t+side)+.007*breeze,
    pitch:-.09*r*Math.cos(angle)+.012*Math.sin(1.17*t+side)};
}

function sheave(b,x,y,z,r,fine=true){
  const metal=0x626463;
  b.mode=3;
  const profile=[[0,-.25],[.69,-.25],[.8,-.32],[1.06,-.32],[1.07,-.19],[.96,0],
    [1.07,.19],[1.06,.32],[.78,.32],[.68,.22],[0,.22]];
  b.grid(fine?22:14,profile.length-1,(u,v,i,j)=>[
    x+r*profile[j][0]*Math.cos(tau*u),y+r*profile[j][0]*Math.sin(tau*u),z+r*profile[j][1]
  ],(u,v,p,i,j)=>j<5||j>6?C.iron:metal,false,true);
  for(const k of [-1,1])for(let i=0;i<3;i++){
    const p=s=>[x+s*.87*r*Math.cos(pi*i/3),y+s*.87*r*Math.sin(pi*i/3),z+k*.292*r];
    b.beamOf(2,p(-1),p(1),.11*r,C.copper,.093*r);
  }
  b.block(2,x,y,z,.49*r,.49*r,r,C.brass);
}

function way(light){
  const b=new Shop(),n=124;
  for(const k of [-1,1]){
    const z=z0+k*track;
    // 雙承重索夾住中央的牽引繩。逐小段共用同一截面，近掠不露接縫。
    for(const j of [-1,0,1]){
      const r=j===0?.047:.083;
      b.mode=3;
      b.grid(9,n,(u,v)=>{
        const {x,y,angle}=at(arc(west)+v*(arc(east)-arc(west)));
        const h=r*Math.cos(tau*u);
        return [x-h*Math.sin(angle),y+h*Math.cos(angle)-(j?0:.44),z+j*.525+r*Math.sin(tau*u)];
      },j?0x485152:C.copper,false,true);
    }
  }
  const m=b.mesh(light.solid);m.name='兩岸牽引索';return m;
}

function hoist(b) {
  for(const k of [-1,1]){
    b.block(3,0,.246,k*.824,4.46,.389,.116,C.iron,4.1,.116);
    for(const x of [-1.85,-.98,.98,1.85]){
      b.block(2,x,.367,k*.805,.139,.131,.338,C.copper);
    }
    b.beamOf(3,[-1.767,.33,.807*k],[-.306,-.84,.43*k],.214,C.iron);
    b.beamOf(3,[1.767,.33,.807*k],[.306,-.84,.43*k],.214,C.iron);
    for(const x of [-.61,.61])b.block(3,x,-.36,.157*k,.27,.74,.19,C.soot);
  }
  b.block(2,0,-.49,0,2.31,.208,.36,C.bronze);
  b.block(3,0,-.739,0,.475,.64,1.32,C.iron);
  b.block(2,0,-.883,0,.5,.41,1.579,C.copper);
  b.block(3,0,.615,0,1.18,.25,1.83,C.soot);
  b.block(2,0,.835,0,.84,.23,1.61,C.bronze,.457,1.14);
}
function saloon(b,k,fine){
  const red=k>0?0xb5361b:0x226869,paint=k>0?C.scarlet:C.turquoise;
  const enamel=k>0?0x184547:0x59191c;
  const ebony=0x261d1d;
  // 車身淨長九公尺。敞窗底下有裙板、格扇、踏板和紙窗。兩端留一小段檢票台。
  b.block(3,0,-.265,0,9.34,.294,3.42,C.iron);
  b.block(1,0,-.09,0,9.64,.18,3.66,C.cedar);
  b.block(1,0,1.278,0,.19,2.52,3.15,ebony);
  b.block(5,0,1.56,0,.215,1.21,2.82,0xffc376);
  // 紙屏反射暖光，隔出朝兩個方向的車廂座位，在敞窗後照出乘客的輪廓。
  b.block(5,0,1.151,0,7.256,2.065,.098,k>0?0xf69a35:0xffce83);
  for(const s of [-1,1]){
    b.block(5,0,.686,.96*s,7.292,.364,.074,0xb55c16);
    for(let j=-3;j<=3;j++)b.block(1,j*1.222,.72,s*.988,.116,.484,.113,C.cypress);
  }
  for(let j=-3;j<=3;j++)b.block(1,j*1.179,1.413,0,.078,1.593,.132,C.red);
  for(const s of [-1,1]){
    b.block(3,0,-.419,1.32*s,9.11,.232,.146,ebony);
    b.block(2,0,-.045,1.81*s,9.74,.097,.126,C.copper);
    b.block(1,0,.425,s*1.643,7.52,.848,.172,red);
    b.block(1,0,.885,s*1.671,7.68,.089,.237,C.oiled);
    b.block(1,0,2.262,s*1.668,8.11,.203,.26,red);
    b.block(2,0,2.218,s*1.79,8.13,.044,.063,C.brass);
    for(let j=-3;j<=3;j++){
      const x=j*1.246;
      b.block(1,x,1.24,1.647*s,.131,2.48,.186,paint);
      b.block(2,x,.377,s*1.737,.164,.124,.044,C.brass);
      if(j===3)continue;
      const X=x+.623;
      b.block(1,X,.46,s*1.736,1.051,.527,.046,C.cypress);
      b.block(1,X,.46,s*1.768,.982,.458,.04,red);
      b.block(1,X,2.054,s*1.665,1.13,.193,.068,enamel);
      if(fine){
        for(let h=0;h<4;h++)b.block(2,X-.42+.28*h,2.059,s*1.698,.044,.201,.033,C.copper);
        b.block(1,X,1.966,s*1.717,1.16,.037,.084,C.oiled);
        b.block(5,X,1.876,s*1.497,1.098,.164,.044,k>0?0xffb85d:0xffd475);
        if(j===-1||j===0)for(const g of [-1,1]){
          b.beamOf(2,[X,.274,s*1.803],[X+.278*g,.464,s*1.803],.031,C.brass);
          b.beamOf(2,[X,.654,s*1.803],[X+.278*g,.464,s*1.803],.031,C.brass);
        }
      }
    }
    b.place(4.677*s,0,0,pi/2*s,()=>rail(b,0,0,0,3.33,.856,2));
    for(const dz of [-1,1]){
      b.block(1,3.725*s,1.12,dz*1.148,.13,2.24,.87,red);
      b.block(1,4.58*s,1.25,dz*1.599,.118,2.59,.128,C.cypress);
      b.block(2,4.58*s,1.789,dz*1.599,.139,.126,.15,C.copper);
      lantern(b,4.136*s,1.933,1.84*dz,.784,fine);
    }
    b.block(1,0,.281,s*1.258,6.73,.444,.534,C.cypress);
    b.block(1,0,.489,s*1.254,6.86,.108,.615,C.oiled);
    for(let j=0;j<3;j++)worker(b,s*(.673+j*1.237),0,s*.489,(j===1?-1:1)*s*.177,
      [C.chalk,paint,0x594363,C.oiled,C.tile,C.cloud][(s===1?3:0)+j],j%2);
    worker(b,s*4.21,0,.27,s*.94,s===1?0x355557:C.chalk,s>0?1:0);
  }
  b.block(1,0,2.404,0,9.528,.24,3.73,C.cypress);
  roof(b,0,2.54,0,10.176,4.22,.632,enamel,fine?2:1,.749,C.copper);
  // 燈窗上方以兩道鋼環包覆弧頂，拉杆在吊點匯合。
  for(const s of [-1,1]){
    b.block(5,0,3.114,s*.522,6.98,.454,.096,0xffc16f);
    b.block(3,0,3.39,s*.525,7.33,.151,.36,ebony);
    for(let j=-5;j<=5;j++)b.block(1,j*.672,3.117,s*.568,.108,.468,.137,C.cypress);
    for(const g of [-1,1]){
      const p=[s*3.407,2.57,g*1.596],q=[s*3.407,3.57,g*.584];
      b.beamOf(3,p,q,.148,C.iron);
      b.beamOf(3,q,[0,6.67,g*.55],.165,C.iron);
      b.beamOf(2,q,[0,4.92,g*.53],.086,C.bronze);
      b.block(2,...q,.29,.263,.277,C.copper);
    }
    b.block(3,0,5.064,s*.518,.241,2.916,.226,C.iron);
    b.block(2,0,5.277,s*.524,.311,.17,.317,C.copper);
  }
  b.block(4,0,3.387,0,7.363,.165,1.127,C.black);
  b.block(3,0,4.54,0,.541,1.91,.769,C.cypress);
  b.block(2,0,6.631,0,.52,.37,1.469,C.bronze);
}

function station(b,end,fine) {
  const dir=end===west?1:-1;
  const deck=carriage(dir,0).y-7.701;
  const x=end+7*dir,z=z0,depth=deck-tide+6;
  // 兩座直通河岸的升降樓。月台在索輪兩側，中間給懸下的車廂留出兩個洞口。
  b.place(x,deck,z,dir>0?0:pi,()=>{
    b.block(7,0,-depth*.5-6.4,0,24,depth-12.8,23,0x776e61,15.3,14.5);
    for(let y=-20;y>-depth;y-=23.6){
      const u=-y/depth;
      b.block(7,0,y,0,16.39+u*8.7,2.115,15.12+u*8.5,C.stone);
      b.block(3,0,y+.971,0,17.01+u*8.7,.353,15.53+u*8.5,C.iron);
      if(y>-depth+19){
        b.block(1,0,y-8.52,7.82+u*4.31,9.84,10.16,2.29,C.cypress);
        b.block(12,0,y-7.014,9.026+u*4.31,9.2,6.43,.623,C.oiled);
      }
    }
    b.block(1,0,-13.77,0,20,5.1,17,C.cypress,23,21);
    // 朝谷面的檢修台與配重井。輪框以兩道斜撐固定在石壁上。
    for(const s of [-1,1]){
      b.beamOf(3,[9.33,-16.26,s*9.14],[13.44,-13.06,s*9.14],.765,C.iron);
      b.beamOf(1,[13.44,-13.06,s*9.14],[13.44,-2,s*9.14],.805,C.red);
      b.beamOf(1,[8.52,-19.37,s*9.14],[13.44,-13.06,s*9.14],.657,C.cedar);
      b.block(2,13.41,-12.87,s*9.14,1.12,.77,1.21,C.copper);
      sheave(b,13.494,-10.277,s*9.14,2.625,fine);
      for(const j of [-1,1]){
        const x=13.494+j*2.632;
        const h=j===1?-51.51:-38.16;
        b.block(3,x,(h-10.277)*.5,s*9.14,.146,-10.277-h,.146,C.soot);
        b.block(3,x,h,s*9.14,1.564,7.235,2.371,C.iron,1.21,2.12);
        for(const y of [-2.964,2.962])b.block(2,x,h+y,s*9.14,1.634,.576,2.413,C.bronze);
      }
      for(let j=0;j<3;j++){
        const y=-19.67-j*23.6;
        const z=8.15-.024*y;
        if(s===1){
          b.block(1,0,y,dir*z,18.89,1.162,5.754,C.red);
          b.block(2,0,y+.562,dir*(z+2.77),19.11,.256,.411,C.copper);
          rail(b,0,y+.673,dir*(z+2.51),18.67);
        }
        b.block(1,7.833*s,y-9.201,dir*z,.835,17.672,1.438,C.cypress);
        b.beamOf(1,[s*7.836,y-6.232,dir*z],[s*7.836,y-.58,dir*(z+2.72)],.746,C.cedar);
        if(dir<0&&s===1){
          b.block(1,0,y-9.856,dir*z,11.971,10.624,1.339,C.cypress);
          b.block(13,0,y-8.794,dir*(z+.967),10.643,6.684,.628,C.oiled);
        }
        lantern(b,6.631*s,y-2.495,dir*(z+1.945),1.532);
      }
    }
    b.block(3,13.475,-55.381,0,8.327,1.053,22.661,C.iron);
    b.block(2,13.468,-54.954,0,8.386,.426,22.85,C.copper);
    for(const s of [-1,1])b.beamOf(3,[7.85,-65.482,s*8.14],[16.724,-55.55,s*8.14],1.33,C.iron);
    for(const s of [-1,1]){
      for(const j of [-1,1]){
        for(const v of [-1,1])b.beamOf(3,[7.1*s,-13,7.36*j],[13.29*s,-2,9.87*j+v*1.072],1.16,C.iron);
        b.block(1,s*7.97,-5.92,8.581*j,1.74,12.41,1.61,C.red);
      }
      for(const h of [-19,-12.71,-6.83,-2.3])b.block(2,0,h,8.787*s,18.6,.582,.765,C.bronze);
      b.block(3,0,-1.34,9.725*s,27.48,1.57,4.79,C.iron);
      b.block(1,0,-.287,9.536*s,27.64,.574,4.35,C.cedar);
      rail(b,0,0,11.699*s,27,.94,1);
      b.block(1,0,12.638,8.61*s,25.56,1.153,1.272,C.cypress);
      for(let j=-2;j<=2;j++){
        const p=j*5.84;
        b.block(1,p,6.37,9.756*s,.873,13.66,.82,C.red);
        b.block(2,p,1.131,9.756*s,.981,.38,.951,C.copper);
        for(const j of [-1,1])b.beamOf(1,[p,9.65,s*9.76],[p+j*2.348,12.53,s*9.13],.491,C.oiled);
        if(j%2===0)lantern(b,p,10.809,s*11.018,1.67);
      }
    }
    b.block(3,0,-1.32,0,27.54,1.46,3.856,C.iron);
    b.block(1,0,-.31,0,27.5,.62,3.939,C.cedar);
    for(const i of [-11.718,-5.72,0,11.73]){
      b.block(1,i,6.363,0,.918,13.53,1.276,C.red);
      b.block(1,i,12.629,0,1.042,1.032,22.33,C.cypress);
    }
    b.block(3,0,13.436,0,25.682,.598,22.48,C.iron);
    roof(b,0,13.83,0,30.58,26.69,6.75,0x284549,2,.48,C.bronze);
    for(const k of [-1,1]){
      const h=at(arc(end)).y-deck;
      for(const i of [-1,1])sheave(b,-7,h-.875,k*track+i*.525,.887,false);
      b.block(3,-7,h-.888,k*track,.43,.49,3.631,C.iron);
      for(const i of [-1,1]){
        b.block(3,-7,(h-.875)*.5,k*track+i*1.646,.7,h-.87,.33,C.iron);
        b.beamOf(1,[-7,h-1.137,k*track+i*1.651],[-12.73,.291,k*track+i*1.635],.48,C.cedar);
      }
      b.block(7,-8.4,-4.3,k*track,6,9.12,5.07,C.stone);
      if(fine)for(let j=0;j<4;j++){
        worker(b,2.14+j*2.31,0,k*(8.21+.354*Math.cos(j)),k<0?.31:3.21,[C.red,C.oiled,C.cloud,C.tile][j],j%2);
      }
    }
    for(let j=0;j<5;j++)crate(b,-10+j*1.751,0,10.504,1.6,1.64+.627*Math.cos(j),1.15);
  });
  return deck;
}

// 東岸斜梯落到二號輪軸的巡檢棧道。西岸小橋銜接山腰的泉臺。
function connect(b,end,height) {
  const [x0,z0,x1,z1,y]=end===east?[231,-387.3,273.84,-343.07,125.23]:[-51,-406,-99,-434,179.2];
  const d=Math.hypot(x1-x0,z1-z0),n=Math.ceil(Math.abs(y-height)/.21),h=y-height;
  b.place(x0,height,z0,Math.atan2(z0-z1,x1-x0),()=>{
    for(let j=0;j<n;j++)b.block(1,d*(j+.5)/n,h*j/n-.17,0,d/n+.018,.34,3.34,j%2?C.oiled:C.cedar);
    for(const s of [-1,1]){
      const z=s*1.512;
      for(let f of [-.58,.55,1.3])b.beamOf(f>1?2:3,[0,f,z],[d,h+f,z],f<0?.633:.122,f>1?C.bronze:C.iron);
      for(let i=0;i<=16;i++)b.block(1,d*i/16,h*i/16+.491,z,.174,1.85,.191,C.red);
      for(let i=0;i<6;i++){
        const j=i/6,x=d*j,X=d*(j+1/6),f=j*h-.55,g=f+h/6;
        b.beamOf(3,[x,f-2.539,z],[X,g-2.539,z],.32,C.iron);
        const mid=[(x+X)*.5,(f+g)*.5-2.53,z];
        b.beamOf(2,[x,f,z],mid,.256,C.bronze);
        b.beamOf(2,mid,[X,g,z],.256,C.bronze);
      }
    }
  });
}

function rig(side,light,fine){
  const trolley=new T.Group(),pod=new T.Group(),frame=new Shop(),body=new Shop();
  const wheels=[];
  trolley.name='索輪架';pod.name=side>0?'東行車':'西行車';
  hoist(frame);
  saloon(body,side,fine);
  const clamp=frame.mesh(light.solid),cabin=body.mesh(light.solid);
  clamp.name='夾索器';cabin.name='載客廂';
  cabin.position.y=-6.631;
  pod.add(cabin);
  trolley.add(clamp);
  const rim=new Shop();
  for(const j of [-1,1])sheave(rim,0,0,j*.525,.327,fine);
  const pair=rim.mesh(light.solid);
  for(const x of [-1.85,-.98,.98,1.85]){
    const wheel=pair.clone();
    wheel.name='行索輪對';wheel.position.set(x,.393,0);
    wheels.push(wheel);trolley.add(wheel);
  }
  return {trolley,pod,update(t){
    const {x,y,z,angle,turn,pitch,rock}=carriage(side,t);
    trolley.position.set(x,y,z);
    trolley.rotation.z=angle;
    pod.position.set(x+.883*Math.sin(angle),y-.883*Math.cos(angle),z);
    pod.rotation.set(rock,0,pitch);
    for(const wheel of wheels)wheel.rotation.z=turn;
  }};
}

export function ropeway(city,light,fine) {
  const fixed=new T.Group(),moving=new T.Group();
  fixed.name='跨谷車站';moving.name='雲嶺客運';
  for(const end of [west,east]){
    const b=new Shop();
    connect(b,end,station(b,end,fine));
    const m=b.mesh(light.solid);
    m.name=end===east?'輪機棧':'西嶺站';
    fixed.add(m);
  }
  fixed.add(way(light));
  city.add(fixed);
  const cars=[-1,1].map(k=>rig(k,light,fine));
  for(const {trolley,pod} of cars)moving.add(trolley,pod);
  light.moving.add(moving);
  return {moving,fixed,update(t){for(const car of cars)car.update(t)}};
}
