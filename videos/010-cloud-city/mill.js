import { THREE as T } from '../../engine/three.js';
import { mills, tide, millFlow } from './layout.js?v=aa02f4a548d6';
import { foundry } from './model.js?v=aa02f4a548d6';
import { Shop, colors as C, roof, lantern, pavilion, rail, intake } from './architecture.js?v=aa02f4a548d6';
import { worker, crate } from './trade.js?v=aa02f4a548d6';

const tau=2*Math.PI;
// 橫軸的車削件，剖面為半徑與軸向深度。壓圈、飛輪和連桿軸瓦用同一個輪廓規則。
function lathe(b,x,y,z,profile,kind,color,segments=32){
  b.mode=kind;
  b.grid(segments,profile.length-1,(u,_,i,j)=>{
    const [r,h]=profile[j];
    return [x+r*Math.cos(tau*u),y+r*Math.sin(tau*u),z+h];
  },color,false,true);
}
function cap(b,x,y,z,r,c){
  lathe(b,x,y,z,[[r,0],[r,r*.69],[r*.84,r*.84],[0,r*.84]],2,c,6);
}

// 讓離線的閥聲和畫面共用十字頭行程，連桿角度從同一組分量求出。
const linkLength=14.38;
export const eccentric=[4.52,3.74,0,0,3.98,4.15,3.66,0];
export const pinionAngle=angle=>Math.PI/24-3*angle;
export function stroke(i,theta){
  const dx=eccentric[i]*Math.cos(theta),dy=eccentric[i]*Math.sin(theta);
  const down=Math.sqrt(linkLength*linkLength-dx*dx);
  return {dx,dy,down};
}

// 輪緣 72 齒帶動 24 齒副輪，伸出軸承的部分帶動曲柄和往復泵。連桿不拉伸。
function pump(i,bottom,root,pinion,b,light,fine){
  const {x,y}=pinion.position;
  const z=26.65,throwR=eccentric[i];
  const jade=[0x275653,0x813a24,0,0,0x2a4948,0x884626,0x295759][i];
  const disc=new Shop(),rod=new Shop(),cross=new Shop();
  const axle=(pr,m,c,n)=>lathe(disc,0,0,0,pr,m,c,n);
  // 短軸只穿過軸瓦，剖分式飛輪位於巡檢平臺外。
  axle([[1.754,4.7],[1.754,14.07],[2.43,14.31],[2.43,15.37],[1.6,15.64],[0,15.64]],3,C.iron);
  axle([[1.974,9.58],[2.21,9.81],[2.21,10.47],[1.874,10.626]],2,C.bronze);
  const r=throwR+2.608;
  axle([[r-1.31,13.51],[r-.56,13.51],[r,13.83],[r,15.13],[r-.47,15.54],
    [r-1.235,15.54],[r-1.43,15.1],[r-1.43,13.83],[r-1.31,13.51]],3,C.iron,48);
  axle([[r-.864,15.47],[r-.814,15.65],[r-.41,15.65],[r-.31,15.47]],2,C.copper,48);
  axle([[2.45,15.17],[2.68,15.29],[2.67,15.67],[1.82,15.73],[1.76,15.46]],2,C.copper);
  const blades=i===0||i===6?8:6;
  for(let j=0;j<blades;j++){
    const a=j*tau/blades,c=Math.cos(a),s=Math.sin(a);
    const point=(u,d)=>[u*c,u*s,d];
    disc.beamOf(1,point(1.59,14.63),point(r-.79,14.63),1.28,jade,1.2);
    disc.beamOf(2,point(2.413,15.196),point(r-.81,15.196),.37,C.copper,.238);
    if(fine){
      cap(disc,...point(r-.706,15.59),.264,C.brass);
      cap(disc,...point(1.21,15.63),.244,C.bronze);
    }
  }
  // 曲柄銷和配重互相對置，銷軸中心也是連桿上端的圓心。
  disc.beamOf(3,[-r+1.83,0,15.82],[throwR,0,15.82],2.054,C.iron,.943);
  for(let j=-3;j<3;j++){
    const at=k=>[(r-1.46)*-Math.cos(.244*k),(r-1.46)*Math.sin(.244*k),15.63];
    disc.beamOf(2,at(j),at(j+1),2.295,C.bronze,1.117);
  }
  lathe(disc,throwR,0,0,[[1.147,14.03],[1.547,15.219],[1.633,16.27],[.821,16.296],
    [.821,19.17],[0,19.17]],2,C.copper,24);
  const fly=disc.mesh(light.solid);fly.name='曲柄飛輪';pinion.add(fly);
  const eyeY=-linkLength;
  rod.block(3,0,eyeY/2,0,1.441,linkLength,.806,C.iron,.994,.735);
  for(const s of [-1,1]){
    rod.beamOf(2,[s*.43,-.94,.38],[s*.614,eyeY+1.24,.38],.232,C.brass,.261);
    rod.block(2,s*.579,eyeY+1.61,0,.639,1.496,1.167,C.bronze);
  }
  for(const h of [0,eyeY]){
    lathe(rod,0,h,0,[[.757,-1.114],[1.224,-1.114],[1.576,-.754],[1.575,.733],
      [1.362,.978],[.686,.978],[.686,-1.113]],3,C.iron,22);
    lathe(rod,0,h,0,[[1.368,.92],[1.219,1.173],[.819,1.173],[.706,1.01]],2,C.copper,24);
    cap(rod,0,h,.94,.774,C.brass);
  }
  const arm=rod.mesh(light.solid);
  arm.name='抽水連桿';
  cross.block(3,0,0,-.264,5.414,2.068,1.941,C.iron);
  cross.block(2,0,0,-.308,5.863,1.378,1.663,C.bronze);
  cross.column(2,0,0,0,[[1.041,-14.38],[1.041,-1.462],[1.448,-1.213],[1.444,-.821]],18,0xdaa572);
  for(const s of [-1,1])cap(cross,2.052*s,0,.694,.364,C.copper);
  const piston=cross.mesh(light.solid);
  piston.name='往復活塞';root.add(arm,piston);

  // 雙導柱、填料函和可拆法蘭，進水立管自水面以下向上接到泵室底部。
  const casing=(profile,id,colour)=>b.column(id,x,0,z,profile,24,colour);
  casing([[4.2,-71.663],[4.33,-70.53],[3.418,-69.66],[3.191,-58.71],
    [3.922,-58.27],[3.883,-57.574],[2.11,-57.354],[1.91,-56.48],[1.102,-56.48]],3,jade);
  casing([[3.322,-68.6],[3.528,-68.1],[3.54,-66.74],[3.256,-66.51]],2,C.bronze);
  casing([[3.272,-60.92],[3.546,-60.773],[3.526,-60.06],[3.21,-59.93]],2,C.copper);
  casing([[1.97,-57.1],[2.18,-56.91],[2.11,-56.341],[1.22,-56.316]],2,C.brass);
  for(const s of [-1,1]){
    const gx=x+3.388*s;
    b.block(3,gx,-50.79,z,.839,16.82,1.78,C.iron);
    b.block(2,gx,-50.346,z+.883,.383,15.64,.219,C.bronze);
    b.beamOf(1,[gx,-56.812,z+.72],[x+s*7.79,-71.616,z+2.052],1.091,C.red);
    b.beamOf(3,[gx,-42.886,z],[x+s*7.39,-41,19.833],.914,C.iron);
    b.beamOf(3,[x+s*6.72,-72,16],[x+s*6.72,-72,30.8],1.33,C.iron);
    b.beamOf(1,[x+s*6.72,-88,12.5],[x+s*6.72,-72,29.18],1.67,C.cedar);
    b.block(2,gx,-42.654,z,1.693,.618,2.337,C.copper);
    b.block(1,x+s*7.621,-61.817,z+2.134,.64,18.75,.728,C.red);
    b.block(2,x+s*7.621,-51.314,z+2.134,1.014,2.53,1.017,C.bronze,.385,.387);
    b.block(1,x+s*7.624,-53.11,z+2.53,.611,.471,2.34,C.cypress);
    b.block(3,x+s*7.624,-53.91,z+3.027,.113,1.72,.109,C.iron);
    lantern(b,x+s*7.624,-55.315,z+3.027,1.563,fine);
  }
  b.block(1,x,-71.967,z,17.744,.928,10.831,C.cypress);
  b.block(2,x,-72.412,z+5.286,17.813,.422,.529,C.copper);
  for(let j=0;j<12;j++){
    const a=j*tau/12;
    b.column(2,x+3.258*Math.cos(a),-57.38,z+3.258*Math.sin(a),
      [[.251,-.229],[.269,.182],[.172,.237],[0,.237]],6,C.bronze);
    if(j%3===0)continue;
    const offset=a+.237;
    b.column(3,x+3.237*Math.cos(offset),-63,z+3.237*Math.sin(offset),
      [[.177,-6.84],[.177,4.754]],6,C.iron);
  }
  const intake=x-10.851;
  b.column(3,intake,0,z,[[2.141,bottom-2],[1.912,bottom+6],[1.366,bottom+9],[1.36,-68.43]],16,0x31504a);
  // 四分之一圓管的兩個端面分別朝下和朝右。
  b.mode=2;
  b.grid(16,12,(u,v)=>{
    const a=v*tau/4,d=3.72+1.36*Math.cos(tau*u);
    return [intake+3.72-d*Math.cos(a),-68.43+d*Math.sin(a),z+1.36*Math.sin(tau*u)];
  },C.copper,false,true);
  b.mode=3;
  b.grid(16,1,(u,v)=>[intake+3.72+4.451*v,-64.71+1.36*Math.cos(tau*u),z+1.36*Math.sin(tau*u)],0x31504a,false,true);
  for(let h=-71.418;h>bottom;h-=12.74){
    b.column(2,intake,h,z,[[1.371,-.62],[1.68,-.47],[1.69,.191],[1.44,.29]],16,C.bronze);
    b.beamOf(3,[intake,h,z],[x,h,12],.978,C.iron);
  }
  // 出水送往右側閥房，兩個蓄壓筒消減活塞換向時的脈動。法蘭與木托分開。
  const pipeY=-62.83,pipeZ=z-.883;
  function conduit(profile,color,id=2){
    b.mode=id;
    b.grid(18,profile.length-1,(u,_,k,j)=>{
      const [h,r]=profile[j];
      return [h,pipeY+r*Math.cos(tau*u),pipeZ+r*Math.sin(tau*u)];
    },color,false,true);
  }
  conduit([[x+2.628,1.046],[32.19,1.046]],0x2f4745,3);
  for(let j=0;j<8;j++){
    const h=x+4.628+8.556*j;
    conduit([[h-.657,1.03],[h-.524,1.247],[h-.162,1.317],[h-.079,1.535],
      [h+.334,1.535],[h+.415,1.274],[h+.592,1.232],[h+.663,1.021]],C.bronze);
    if(j===0||j===6)continue;
    b.block(3,h,-67.681,pipeZ,1.724,6.469,2.14,C.iron);
    b.block(2,h,pipeY-1.613,pipeZ,2.217,.496,2.821,C.bronze);
    b.beamOf(1,[h,-74.249,18.727],[h,-70.687,pipeZ],1.43,C.red);
    if(fine)for(const d of [-1,1])cap(b,h,pipeY-3.262+.531*d,pipeZ+.982,.258,C.copper);
  }
  for(const [h,s] of [[7.916,1],[16.775,.771]]){
    const y=-70.61+s*11.59;
    b.column(3,h,y,pipeZ,[[2.787,-11.74*s],[2.65,-10*s],[2.346,-9.62*s],
      [2.367,0],[2.19,1.411],[1.742,2.244],[.712,2.76],[0,2.799]],22,0x30534f);
    for(const k of [-9.192*s,-6.71*s,-.472,.337]){
      b.column(2,h,y+k,pipeZ,[[2.318,-.264],[2.677,-.216],[2.691,.264],[2.311,.294]],18,C.copper);
    }
    b.column(2,h,y+2.751,pipeZ,[[.681,-.276],[.861,.056],[.366,.822],[.319,1.399],[0,1.491]],14,C.brass);
    lathe(b,h,y-2.731,pipeZ,[[1.138,2.012],[1.286,2.574],[1.149,3.24],[0,3.24]],2,C.bronze,18);
    cap(b,h,y-2.731,pipeZ+3.19,.698,C.copper);
    for(const a of [-1,1])b.block(1,h+1.813*a,-72.218,23.211,1.542,2.037,10.242,C.cypress);
    b.block(3,h,-71.32,pipeZ,6.138,1.319,6.067,C.iron);
  }
  b.block(1,31.339,-65.241,23.38,5.237,10.983,6.74,C.cypress);
  b.block(3,31.34,-71.654,21.283,6.26,2.34,12.18,C.iron);
  b.beamOf(1,[31.34,-78.281,17.968],[31.34,-72.48,26.41],1.74,C.red);
  for(const u of [-69.66,-66.17,-61.773])b.block(2,31.359,u,23.441,5.343,.359,6.818,C.bronze);
  return ()=>{
    const {dx,dy,down}=stroke(i,pinion.rotation.z);
    arm.position.set(x+dx,y+dy,z);
    arm.rotation.z=-Math.atan2(dx,down);
    piston.position.set(x,y+dy-down,z);
  };
}

// 每片弧板鎖在兩根木輻上。近山的輪面留空，主城用漆地銅雲紋，谷底用窄護板。
function shields(drum,i,light,detail){
  const b=new Shop();
  const panels=i===1||i===4,steps=panels?12:6;
  const radius=panels?(i===1?24.612:25.84):48.264;
  const half=panels?(i===1?2.951:2.615):2.47;
  const paint=i===1?0x254444:i===4?0x753423:i===5?0x3d675e:0x8d4426;
  const edge=panels?7.43:6.39;
  const section=tau/steps;
  const pos=(angle,dr,z)=>[(radius+dr)*Math.cos(angle),(radius+dr)*Math.sin(angle),z];
  for(let k=0;k<steps;k++){
    const mid=(k+.5)*section;
    const a=panels?mid-.216:k*section-.153,span=panels?.432:.306;
    const lip=u=>half*(.784+.217*Math.sin(Math.PI*u)**2);
    const at=(u,h,z)=>pos(a+span*u,h*lip(u),edge+z);
    b.mode=2;
    b.grid(12,1,(u,v)=>at(u,v*2-1,.055*Math.sin(u*tau)),paint,true);
    b.mode=1;
    b.grid(12,1,(u,v)=>at(u,v*2-1,-.61),C.cypress);
    for(const s of [-1,1]){
      b.mode=2;
      b.grid(12,3,(u,v,j,r)=>at(u,s*[.941,1.031,1.05,.973][r],[.078,.17,-.472,-.66][r]),C.copper,s<0);
      const u=s<0?0:1;
      for(const r of [-.62,.62])cap(b,...at(u*.9+.05,r,.013),.3,C.brass);
      b.beamOf(2,at(u,-1,-.267),at(u,1,-.267),.247,C.bronze,.694);
    }
    if(detail&&panels){
      // 如意紋隨弧板的實際半徑收尾，板縫上保留排水孔。
      for(let j=0;j<2;j++){
        const p=t=>at(.153+.7*t,(.433-.261*j)*Math.sin(t*tau-.499)+.22-.344*j,.102);
        for(let u=0;u<14;u++)b.beamOf(2,p(u/14),p((u+1)/14),j?.143:.255,j?C.bronze:C.copper,.234);
      }
      const [x,y]=at(.563,-.01,0);
      lathe(b,x,y,edge,[[.813,0],[.792,.244],[.578,.412],[.264,.414],[0,.569]],2,C.copper,12);
      cap(b,x,y,edge+.362,.388,C.brass);
    }else{
      b.beamOf(2,at(.16,.04,0),at(.5,.17,.265),.358,C.copper);
      b.beamOf(2,at(.5,.17,.265),at(.84,.04,0),.358,C.copper);
    }
    const pivot=panels?mid:k*section;
    for(const j of [-1,0,1]){
      const u=pivot+j*tau/24;
      const anchor=a+span*(.5+j*.421);
      b.beamOf(3,pos(u,0,4.69),pos(anchor,0,edge-.14),.593,C.iron,.919);
      cap(b,...pos(anchor,0,edge-.041),.29,C.brass);
    }
  }
  const face=b.mesh(light.solid);face.name='分片銅護板';drum.add(face);
}

// 從主軸外側的檢修台循右支架送至下層操作房。棧道保持在水斗上游的轉動範圍外。
function millHouse(b,i,fine){
  const tower=i===1||i===6;
  const x=39,y=-39.71,z=22.497;
  const q=fine?2:1;
  b.place(x,y,z,0,()=>{
    b.block(3,0,-.751,-1.45,17.92,1.481,14.18,C.iron);
    b.block(1,0,.104,-.33,18.393,.334,13.126,C.red);
    b.block(2,0,-.634,5.732,18.208,.527,.424,C.copper);
    for(const s of [-1,1]){
      b.beamOf(1,[2.39*s,-10.629,-6.27],[7.49*s,-.682,4.371],.986,C.red);
      b.beamOf(3,[2.54*s,-4.97,-6.27],[8.93*s,-.811,-5.36],.835,C.iron);
      b.beamOf(1,[s*6.81,-.32,6.03],[s*6.81,-.32,-7.42],1.171,C.cedar);
      b.block(3,s*6.81,-.473,6.379,1.261,1.366,.674,C.iron);
      cap(b,s*6.81,-.465,6.71,.347,C.brass);
      b.block(3,s*8.12,-1.43,4.949,.138,2.7,.161,C.iron);
      lantern(b,s*8.12,-3.691,4.949,1.838,fine);
    }
    rail(b,0,.287,5.88,17.81,1.225,q);
    b.place(0,.27,-.021,0,()=>{
      pavilion(b,0,13.082,7.956,6.26,q,C.red,i===4?C.cedar:0xc58b57);
      roof(b,0,6.053,0,20.081,12.25,4.29,i===1?C.turquoise:C.black,q,.565);
      if(tower){
        pavilion(b,7.1,8.71,5.39,6.34,q,C.scarlet,C.cloud,true);
        roof(b,0,13.11,0,14.351,10.92,5.161,C.tile,q,.346);
      }
      if(fine){
        worker(b,3.688,0,4.673,-.73,C.chalk,1);
        worker(b,-1.925,0,4.409,1.68,C.turquoise);
        for(let j=-2;j<3;j++)b.block(1,j*1.35,3.165,2.227,.201,5.21,.263,C.red);
      }
    });
  });
}

// 主軸穿過兩道牌架。前架用較瘦的鐵肋，以免遮住正面的副齒輪。
function buildFrame(world,root,pinion,light,i,omega,bottom,fine) {
  const pumping=eccentric[i]>0;
  const b=new Shop(),side=Math.sign(omega);
  const stone=0x756e61,iron=0x414849,brass=0xc78240,bronze=0x926143,
        red=0x873520,cedar=0x663b25,slate=0x27373b,jade=0x49726a;
  function box(m,x,y,z,w,h,d,c,w2=w,d2=d) {
    b.mode=m;b.box(x,y,z,w,h,d,c,0,w2,d2);
  }
  function strut(m,p,q,w,c,d=w) {b.mode=m;b.beam(p,q,w,d,c);}
  function bearing(x,y,z,r) {
    b.mode=3;
    b.grid(24,6,(s,t,k,j)=>{
      const a=s*2*Math.PI;
      const [l,h]=[[.77,-.32],[1.13,-.32],[1.22,-.21],[1.22,.07],[1.11,.18],[.86,.18],[.68,.09]][j];
      return [x+r*l*Math.sin(a),y+r*l*Math.cos(a),z+r*h];
    },iron,true,true);
    box(2,x,y-r*1.07,z-r*.12,r*3.5,r*.36,r*.87,brass);
    for(let i=-1;i<=1;i+=2)box(2,x+i*r*1.22,y-r*.83,z,r*.19,r*.36,r*.26,bronze);
  }
  for(const sign of [-1,1]){
    const x=sign<0?-35.1:39;
    const z=sign<0?-9:-15;
    box(7,x,(bottom-75)*.5-6,z,28,-bottom-63,61,stone,17,47);
    for(let h=-79;h>bottom;h-=23) {
      const f=(-h-75)/(-bottom-75);
      box(7,x,h,z,21+11*f,2.6,51+14*f,0x9a8c76);
      box(3,x,h-1.8,z,21+11*f,.89,51+14*f,slate);
      if(fine)for(let j=-1;j<=1;j++){
        box(7,x+6*j,h-12,z+25+f*7,2.2,18,3.5,0x746352);
      }
    }
    // 前面兩列用通長支腿，橫向連杆全部留在輪緣下方。
    for(const f of [-1,1]){
      const p=f===1?15.39:-18.82;
      const axle=f>0&&sign<0,top=axle?-39.13:-37;
      const knee=axle?[x+3.412,-33.49,p]:[x,-37,p];
      box(3,x,-71.5,p,15,7,11,iron,10,9);
      box(2,x,-68.5,p,12,1.62,10,brass);
      strut(1,[x,-71,p],[x,top,p],5.4,red,5.9);
      strut(3,knee,[4.826*sign,-6.416,p],4.71,iron,4.8);
      strut(1,[x*1.09,-65,p+.1],[3.127*sign,-7.834,p+.1],2.33,cedar,2.4);
      strut(2,[knee[0],knee[1]+1.218,p+2.28],[4.816*sign,-6.258,p+2.28],.57,bronze,.93);
      box(2,x,top,p,7,3.21,6.55,bronze);
      for(let y=-44;y>=-64;y-=7) box(3,x,y,p,6.33,1.13,6.45,iron);
      if(fine)for(let k=0;k<5;k++){
        const u=(k+.52)/5;
        strut(1,[x*(1-u),-37+u*31,p],[x*(1-u),-64+u*59,p],1.1,cedar,1.47);
      }
    }
    strut(3,[x,-72,16],[x,-72,-41],8.64,iron,4.2);
  }
  bearing(0,0,13.72,7.09);
  bearing(-35.07,-35.07,14.1,3.76);
  // 前架抱住固定軸瓦，兩支斜梁從軸的外緣分流。內圈留空讓軸及油封通過。
  for(const [x,y,r,inside] of [[0,0,8.156,6.183],[-35.072,-35.072,4.329,2.419]]){
    lathe(b,x,y,14,[[inside,0],[r,.085],[r,3.418],[r-.34,3.912],[inside+.26,3.912],
      [inside,3.68],[inside,0]],3,iron,48);
    lathe(b,x,y,17.891,[[inside+.218,0],[inside+.38,.206],[inside+.657,.206],
      [inside+.785,-.062]],2,bronze,48);
    if(fine){
      const count=x===0?24:12;
      for(let k=0;k<count;k++){
        const a=tau*(k+.5)/count;
        cap(b,x+(r-.746)*Math.cos(a),y+(r-.746)*Math.sin(a),17.887,.291,k%3===0?C.brass:C.copper);
      }
    }
  }
  box(3,2,-75,1,101,3.4,39.5,slate);
  box(1,2,-72.92,1,104,.95,42,cedar);
  box(1,2,-83,-27,94,4,8,cedar);
  strut(3,[-35,-74,12],[39,-132,12],4,iron);
  strut(3,[39,-74,12],[-35,-132,12],4,iron);

  // 水槽上游先向後伸入山壁，出水端落在半徑六成處。最窄處的槽底比輪緣高 65 公分。
  const end=-38.08*side,x0=14*side,width=13.45,y=70.448;
  const endBack=[123,92,166,131,154,109,143,182][i];
  const channel=(x,z,w,d,axis)=>{
    box(1,x,y-1.39,z,w,.82,d,cedar);
    b.channel(x,z,(axis?w:d)-.4,(axis?d:w)-.4,axis?0:-side*Math.PI*.5,
      millFlow(mills[i][3]),()=>box(9,x,y-.094,z,w-.4,.18,d-.4,0x459b96),
      axis?Math.abs(end-x0)+width-.2:.2);
    for(const s of [-1,1]){
      const dx=axis?s*(w/2-.28):0,dz=axis?0:s*(d/2-.28);
      box(1,x+dx,y+.16,z+dz,axis?.66:w,2.33,axis?d:.66,red);
      box(2,x+dx,y+1.36,z+dz,axis?.82:w,.25,axis?d:.82,bronze);
    }
  };
  channel((end+x0)*.5,0,Math.abs(end-x0),width,0);
  channel(x0+side*width*.5,(width*.5-endBack)*.5,width,endBack+width*.5,1);
  if(i===4||i===6||i===7){
    // 第五輪的閘箱坐落在渡槽南側的墩座。第七、八輪各有深入山壁和河床的調壓井。
    b.place(x0+side*width*.5,y,-endBack,0,()=>{
      intake(b,width,i===4?13.36:i===6?58:y-bottom+5);
    });
  }
  box(1,x0+side*7,y+.15,6.36,14.76,2.42,1.08,red);
  box(2,end+side*.55,y-1.23,0,1.19,1.13,14.88,brass);
  // 懸臂的托架伸在槽壁兩側，對準後方的柱頭。
  for(let k=0;k<=9;k++) {
    const x=end+side*(k*5.68+.6);
    for(const s of [-1,1]){
      box(3,x,y+.13,6.86*s,.85,3.43,.57,iron);
      box(2,x,y+1.54,6.86*s,.96,.53,.91,brass);
    }
    box(3,x,y-1.19,0,.85,1.05,14.8,slate);
    if(k%3===1){
      strut(1,[x,66,-17],[x,70,-5],1.7,cedar);
      // 讓斜撐收在輪側淨空以外。鐵座由上方扣進槽梁，避開護唇和外排鉚釘。
      strut(1,[x,57,-17],[x,69.61,-8.46],2,red);
      box(3,x,69.67,-7.91,2.54,.82,2.23,iron);
    }
  }
  for(let k=0;k<endBack-10;k+=12) {
    const z=-11.3-k, x=x0+side*width*.5;
    for(const s of [-1,1]){
      box(3,x+6.86*s,y+.13,z,.57,3.55,.88,iron);
      box(2,x+6.86*s,y+1.62,z,.98,.48,.98,brass);
    }
    box(3,x,y-1.38,z,14.92,1.35,.88,slate);
    if(k%36===0&&k>0){
      box(7,x,(y+bottom)*.5-4,z,13,y-bottom+2,14,stone,7.8,9.6);
      box(7,x,y-6,z,10,8,11,stone,17,15);
    }
  }
  for(const x of [-32*side,0,x0+side*width*.5]) {
    box(1,x,14,-18,4.6,112,4.4,red);
    for(let h=-29;h<70;h+=13) box(3,x,h,-18,5.21,1.25,5.21,iron);
    strut(1,[x,51,-18],[0,3,-18],2.8,cedar);
    strut(1,[x,18,-18],[0,-66,-18],3.3,cedar);
  }
  for(const h of [6,30,56,66]) box(1,-6*side,h,-18,66,3,5.9,cedar);
  // 工人步道、護欄和銅燈皆按人體比例。
  function walk(x,y,z,w,d){
    box(1,x,y,z,w,.59,d,cedar);
    box(3,x,y-.64,z,w-.5,.84,d-.4,iron);
    for(const s of [-1,1]){
      const edge=z+s*(d*.5-.13);
      box(2,x,y+1.55,edge,w,.143,.175,brass);
      box(3,x,y+.95,edge,w,.12,.12,iron);
      for(let k=-w*.5+.43,j=0;k<=w*.5;k+=2.81,j++){
        box(1,x+k,y+.95,edge,.185,1.33,.185,red);
        if(j%4===0){
          box(3,x+k,y+1.78,edge,.52,.43,.51,slate);
          b.wick(x+k,y+2.26,edge,.71);
          box(5,x+k,y+2.26,edge,.49,.59,.49,0xffaf38);
          box(2,x+k,y+2.64,edge,.63,.24,.67,brass,.36,.36);
        }
      }
    }
  }
  walk(-35,-40.15,17.6,17,5.3);
  walk(0,-9.4,17.1,26,5.9);
  if(fine){
    walk(-8*side,69.31,8.64,60,3.5);
    walk(1,-71.8,20,95,4);
    const first=pumping?-29.362:-35;
    for(let k=0;k<2;k++){
      const z=18.87+k*1.86;
      strut(3,[first,-40,z],[-8.56,-9.41,z],.34,iron);
      strut(2,[first,-38.52,z],[-8.56,-7.94,z],.15,brass);
      for(let s=0;s<14;s++){
        const t=s/14;
        box(1,first+(-8.56-first)*t,-39.24+30.59*t,z,.16,1.4,.16,cedar);
      }
    }
    for(let k=0;k<128;k++){
      const t=k/128;
      box(1,first+(-8.56-first)*t,-40+30.59*t,19.84,.33,.18,2.19,red);
    }
    for(const x of [-35.11,39]){
      for(let y=-43;y>-70;y-=1.07) box(3,x,y,18.4,1.21,.15,.35,brass);
      for(const s of [-1,1])box(3,x+s*.59,-55,18.47,.1,29,.36,iron);
    }
    // 上層巡水、下層檢修。細小的值班人物與上百公尺的輪面共用公尺制。
    worker(b,-7.34,-9.105,18.33,-.74,C.chalk,1);
    worker(b,-9.02,-9.105,18.9,-2.38,C.scarlet);
    worker(b,pumping?-39:-35,-39.855,19.29,-2.79,C.oiled,2);
    worker(b,5.73*side,69.605,9.22,.35,C.turquoise,1);
    // 排水機房與窄屏門，下面留出穿越的石廊和懸掛式裝卸鉤。
    b.place(34,-71.45,17.75,0,()=>{
      pavilion(b,0,13.5,7,6.76,1,C.red,C.chalk);
      roof(b,0,6.32,0,17.23,10.8,4.17,C.tile,2,.61);
      lantern(b,-5.32,4.23,4.49,1.41);lantern(b,5.32,4.23,4.49,1.41);
    });
    for(let k=0;k<7;k++){
      const x=-41+4.71*k;
      crate(b,x,-71.515,20.33,3.36,1.76+.45*Math.sin(k),1.97,k%2===0);
    }
    for(const u of [-35.1,39]){
      for(const h of [-82,-105,-128,-151,-174,-197,-220,-243]){
        if(h<bottom+6.7)break;
        const t=(-h-75)/(-bottom-75);
        const reach=(u<0?-9:-15)+25+7*t;
        b.block(1,u,h-8.47,reach,14.6,12.5,2.41,C.cypress);
        b.block(13,u,h-6.43,reach+1.28,13.64,7.62,1.94,C.oiled);
        b.block(3,u,h-10.66,reach+1.17,19.72,1.67,5.14,C.iron);
        for(const s of [-1,1]){
          b.block(1,u+s*6.63,h-6.27,reach+2.14,.76,9.1,.88,C.red);
          b.beamOf(1,[u+s*5.71,h-15.65,reach],[u+s*5.71,h-11.11,reach+3.67],.86,C.oiled);
        }
      }
    }
    for(let k=0;k<4;k++){
      const u=18.52-6.58*k;
      b.block(1,u,-75,21,2.83,3.28,8.77,C.red);
      b.block(2,u,-75.6,25.41,2.05,1.76,.47,C.copper);
      b.block(3,u,-74.87,25.7,.82,.73,.37,C.iron);
    }
    for(const s of [-1,1]){
      const X=s<0?(pumping?-22.76:-28.5):26.3;
      const z=23.72;
      b.block(1,X,-65.91,z,.72,15,.72,C.cedar);
      b.beamOf(1,[X,-67,z],[X,-59.51,z+5.18],.64,C.cypress);
      b.block(1,X,-59.57,z+2.6,.91,.91,6.36,C.red);
      b.column(2,X,-58.42,z,[[.61,-.88],[.65,-.19],[.06,1.13]],8,C.brass);
      strut(3,[X,-59.67,z+5.05],[X,-69.21,z+5.05],.094,C.soot);
      lantern(b,X,-69.67,z+5.05,1.15);
      b.block(1,X,-74.26,z-2.18,.96,2.11,6.22,C.red);
    }
    b.mode=2;
    b.turn(40,0,-22,[[1.54,-66],[1.54,44],[2.38,46],[2.47,48],[1.84,48],[1.82,46]],16,jade);
    for(let y=-64;y<44;y+=7)b.turn(40,0,-22,[[1.89,y],[1.89,y+.6]],16,bronze);
  }
  if([1,4,5,6].includes(i))millHouse(b,i,fine);
  const animate=pumping?pump(i,bottom,root,pinion,b,light,fine):null;
  const mesh=b.channelMesh(light);
  mesh.name='水輪臺座 '+(i+1);
  mesh.position.copy(root.position);mesh.quaternion.copy(root.quaternion);mesh.scale.copy(root.scale);
  world.add(mesh);
  return animate;
}


export async function waterworks(env,world,scene,light,fine) {
  const glb=await foundry(env,'watermill.glb?v=4'),wheels=new T.Group();
  const rigs=mills.map(([x,y,z,r,yaw,omega],i)=>{
    const detailed=fine&&i!==2&&i!==7;
    const root=new T.Group();
    root.name='水輪 '+(i+1);
    root.position.set(x,y,z);
    root.rotation.y=yaw;
    root.scale.setScalar(r/68);
    const suffix=detailed?'':'Far';
    const finish=light.hydraulic([0x83351e,0x7d4625,0x27504c,0x603025,0x295452,0x6c3826,0x30635c,0x8a492c][i]);
    const drum=glb.part('Rotor'+suffix,finish);
    if(detailed&&[0,4,5,6].includes(i)){
      const plate=glb.part('Cladding',finish);
      drum.add(plate);
    }
    if([1,4,5,6].includes(i))shields(drum,i,light,detailed);
    const pinion=glb.part('Output'+suffix,finish);
    root.add(drum,pinion);
    wheels.add(root);
    const drive=buildFrame(world,root,pinion,light,i,omega,(tide-y)*68/r,detailed);
    return {drum,pinion,omega,drive};
  });
  light.moving.add(wheels);
  glb.done();
  return {
    wheels,
    update(t) {
      rigs.forEach(({drum,pinion,omega,drive},i)=>{
        const angle=t*omega+i*.43;
        drum.rotation.z=angle;
        pinion.rotation.z=pinionAngle(angle);
        drive?.();
      });
    }
  };
}
