// 向上運貨，向下配重。上游輪機沿山壁帶動兩部絞索，底層面向渡槽，頂層通往艇庫。
import { THREE as T } from '../../engine/three.js';
import { crate, worker, pennants, signalman } from './trade.js?v=52b9dfd6ff21';
import { Shop, colors as C, lantern, rail, pavilion, roof, pinnacle } from './architecture.js?v=52b9dfd6ff21';
import { dial } from './aqueduct.js?v=52b9dfd6ff21';
import { lift, cageHeight, tide } from './layout.js?v=52b9dfd6ff21';
import { createPRNG } from '../../engine/core.js';

const sides=[-1,1], pi=Math.PI;
const [X,Z,H,yaw]=lift;
function grate(b,x,y,z,w,h,n,thickness,colour) {
  for(let k=0;k<=n;k++){
    b.block(1,x+w*(k/n-.5),y+h*.5,z,thickness,h,thickness,colour);
  }
}
// 在接近航線的軌段，區分閥環、導向槽和承壓管的法蘭。間距與主梁一致。
function clamps(b,x,h,s,i){
  const bolt=(u,v,z,r,side=false)=>{
    b.mode=2;
    b.grid(6,3,(a,t,j,k)=>{
      const c=Math.cos(2*pi*a),d=Math.sin(2*pi*a);
      const radius=[1.18,1.14,.93,0][k]*r;
      const w=[-.38,.47,.94,.96][k]*r;
      return side?[u+s*w,v+radius*c,z+radius*d]:[u+radius*d,v+radius*c,z+w];
    },i%3===2?C.copper:C.brass,side&&s<0,true);
  };
  for(const way of sides){
    const y=h+.696*way;
    b.block(3,x+s*.18,y,14.715,2.526,.473,.273,C.iron);
    b.block(2,x+s*.18,y+way*.208,14.824,2.564,.113,.183,C.bronze);
    for(const p of [0,.71,1.42])bolt(x+s*(p-.512),y,14.834,.136);
  }
  for(const z of [9.77,12.94]){
    b.block(3,x,h,z,2.59,2.084,.38,C.black);
    b.block(2,x,h,z,2.661,2.139,.202,C.bronze);
    for(const dy of [-.71,.71])bolt(x+1.337*s,h+dy,z,.173,true);
  }
  for(const [dx,z,r]of [[11.38,2.58,.71],[11.31,-1.68,1.31]]){
    const collar=(pr,id,shade)=>b.column(id,s*dx,h,z,pr.map(([w,d])=>[w*r,d*r]),16,shade);
    collar([[1,-.71],[1.11,-.65],[1.09,-.24],[1.25,-.19],[1.25,.18],[1.1,.24],[1.1,.65],[1,.71]],3,C.iron);
    collar([[1.26,-.11],[1.27,.124]],2,C.brass);
    for(let j=0;j<12;j++){
      const a=j*pi/6;
      b.column(2,s*dx+1.19*r*Math.cos(a),h,z+1.19*r*Math.sin(a),
        [[.081*r,-.291*r],[.081*r,.271*r],[0,.289*r]],6,C.bronze);
    }
    if(i%2===0){
      collar([[1,6.87/r],[1.061,6.953/r],[1.061,7.33/r],[1,7.45/r]],2,C.bronze);
    }
  }
}

function liftFrame(b,fine) {
  const floor=tide-4;
  b.block(7,0,floor+19,-4,34,44,25,C.stone,24,20);
  b.block(7,0,floor+42,-4,26,3.36,24,C.plinth);
  b.block(2,0,floor+45,-4,25.24,2.41,22.12,C.bronze);
  for(const s of sides){
    // 兩排立柱間留給配重與維修，前方伸出的兩道鋼軌供貨廂攀升。
    for(const d of sides){
      const x=s*8.72,z=d*6.92;
      b.block(1,x,135,z,2.75,369,2.46,C.red);
      b.block(3,x+s*1.28,138,z,.62,357,2.62,C.iron);
      b.block(2,x+s*1.62,138,z,.27,357,1.456,C.copper);
      b.block(3,x,136,z+1.19*d,2.21,359,.65,C.iron);
      b.column(2,x,132,z+1.47*d,[[.56,-148],[.56,173]],12,C.bronze);
      if(fine){
        b.column(2,x-s*.64,131,z+1.51*d,[[.23,-147],[.23,177]],9,C.brass);
        b.column(3,x+s*.67,132,z+1.54*d,[[.29,-149],[.27,176]],9,C.iron);
      }
    }
    b.block(3,7.92*s,132,13.68,1.143,356,1.254,C.iron);
    b.block(2,7.268*s,132,13.68,.287,356,.69,C.brass);
    b.block(2,7.88*s,132,14.31,.781,356,.21,C.bronze);
    b.column(2,11.38*s,132,2.58,[[.71,-145],[.71,174]],16,C.copper);
    b.column(3,11.31*s,132,-1.68,[[1.31,-145],[1.31,174]],16,0x244645);
  }
  for(let i=0;i<22;i++){
    const h=-7+i*14.36,e=i%2?1:-1;
    b.block(1,0,h,-6.6,21.36,1.51,2.26,C.cypress);
    b.block(1,0,h,6.29,22.36,1.71,1.96,C.red);
    b.block(2,0,h+.88,7.01,22.63,.25,.57,C.bronze);
    b.beamOf(3,[-e*8.7,h,-6.63],[e*8.7,h+14.36,-6.63],1.07,C.iron,1.26);
    b.beamOf(1,[e*8.8,h,6.5],[-e*8.8,h+14.36,6.5],.919,C.cedar,1.03);
    if(fine)b.beamOf(2,[-e*8.8,h,6.471],[e*8.8,h+14.36,6.47],.389,C.bronze,.47);
    for(const s of sides) {
      const x=8.72*s;
      if(i>6&&fine)clamps(b,x,h,s,i);
      b.block(1,x,h,2.46,2.43,1.92,24.46,C.red);
      b.beamOf(1,[x,h,6],[x,h+14.36,-6],1.16,C.cedar,1.02);
      b.beamOf(1,[x,h,-6],[x,h+14.36,6],1.16,C.cedar,1.02);
      b.beamOf(3,[x,h-4.67,7],[x,h,13.78],.89,C.iron,1.06);
      for(const d of sides){
        b.block(2,x,h,6.92*d,3.91,2.76,3.78,C.bronze);
        for(let j=0;j<2;j++)b.block(3,x,h+(j-.5)*2.17,6.91*d,4.16,.399,4.06,C.iron);
        if(fine&&i>=8){
          for(const r of sides){
            b.block(2,x+.73*r,h,9.001*d,.416,.405,.47,C.brass);
            b.block(2,x+s*2.11,h,d*6.96+r*.93,.43,.473,.47,C.brass);
          }
        }
      }
      for(const k of [-.54,.54])b.column(2,11.31*s,h+k,-1.68,[[1.47,-.18],[1.47,.18]],12,C.copper);
      b.block(3,7.92*s,h,13.68,1.513,1.64,1.751,C.iron);
      b.block(2,7.92*s,h,14.62,1.51,.47,.18,C.brass);
      if(i%3===0) {
        b.block(1,x+s*2.1,h+1.03,7.72,7.16,.668,7.51,C.cypress);
        b.beamOf(1,[x,h-5.016,6.98],[x+s*5.17,h+.76,6.98],.73,C.red);
        rail(b,x+s*2.9,h+1.32,11.27,5.49,.95,2);
        b.place(x+s*(5.58),h+1.32,7.6,pi/2,()=>rail(b,0,0,0,7.52,.95,1));
        b.block(1,x+s*5.01,h+3.97,7.54,.49,5.64,.49,C.scarlet);
        b.block(3,x+s*5.01,h+6.66,9.85,.23,.28,5.24,C.iron);
        lantern(b,x+s*5.01,h+5.39,11.83,1.873);
        if(i>10)worker(b,x+s*4.35,h+1.381,9.63,s*.65,i===15?C.chalk:C.red,1);
      }
      if(i>7&&fine){
        // 側面腳梯和銅條，越靠近觀眾的範圍，梯階愈清晰。
        for(const e of sides)b.block(3,s*11.156,h+7.18,5.14+e*.783,.182,14.38,.197,C.iron);
        for(let j=0;j<28;j++)b.block(2,s*11.16,h+j*.513,5.14,.147,.116,1.71,C.bronze);
      }
    }
  }
  b.block(1,0,H-10.48,-1.1,31,2.27,18.4,C.cypress);
  b.block(2,0,H-11.57,-1.1,32,.48,18.67,C.copper);
  b.block(1,0,H+18,3,32,4.86,30,C.red);
  b.block(2,0,H+15.7,3,33,.65,30.46,C.copper);
  for(const s of sides){
    b.block(3,9.78*s,H+6,6.5,3.21,17.1,4.52,C.iron);
    b.beamOf(1,[9.53*s,H-5,-6.9],[9.52*s,H+5.75,6.5],2.27,C.red,2.08);
    b.beamOf(1,[9.53*s,H-6,12],[9.52*s,H+5.75,6.5],2.06,C.red,2.21);
    b.place(11.2*s,H+5.41,6.5,pi*.5*s,()=>dial(b,0,0,0,3.713,fine));
  }
  b.place(0,H+20,3,0,()=>{
    pavilion(b,0,26,23,10,fine?3:2,C.scarlet,C.chalk,false);
    roof(b,0,9.96,0,36.51,31,9.33,C.tile,fine?3:2,.47);
    roof(b,0,6.072,0,31,25,6.44,C.black,2);
    pinnacle(b,0,19.36,0,8.47,2);
  });
}

function freightCar(b,fine){
  const n=fine?32:8;
  b.block(3,0,-.526,0,14.46,1.18,9.064,C.iron);
  b.block(2,0,-1.112,0,14.78,.25,9.36,C.copper);
  b.block(1,0,-.011,0,13.8,.31,8.72,C.oiled);
  for(let i=0;i<=n;i++)b.block(1,13.71*(i/n-.5),.124,0,.036,.123,8.7,C.cedar);
  for(const s of sides) {
    const x=s*6.42;
    b.block(3,x,4.82,0,.87,12.57,1.37,C.iron);
    b.block(2,x+s*.44,5.037,0,.267,12.4,.96,C.copper);
    for(const d of sides){
      b.block(1,x,3.698,3.705*d,.72,8.73,.76,C.scarlet);
      b.block(3,x,.967,3.705*d,.81,.775,.85,C.iron);
      b.block(2,x,6.79,3.705*d,.94,.574,.96,C.brass);
      b.beamOf(3,[x,7.46,3.702*d],[s*4.73,11.359,.1*d],.436,C.iron,.437);
      if(s===1){
        b.block(1,0,7.288,3.706*d,13.41,1.282,.664,C.scarlet);
        b.block(2,0,6.71,3.71*d,13.81,.169,.779,C.brass);
        for(let j=0;j<3;j++){
          const x0=(j-1)*4.09;
          b.block(1,x0,3.472,d*3.73,.42,6.76,.442,C.red);
        }
        rail(b,0,.24,4.169*d,12.99,1,2);
        grate(b,0,5.75,d*3.75,12,1.01,22,.134,C.red);
      }
      lantern(b,x*.809,5.81,4.17*d,1.19,fine);
      lantern(b,x*.86,-1.91,4.36*d,1.227,fine);
      b.beamOf(1,[x,-2.26,d*2.88],[0,-1.16,d*2.87],.48,C.red,.56);
    }
    b.block(3,s*6.15,-1.65,0,1.42,1.44,9.362,C.iron);
    b.block(2,s*6.17,-2.4,0,1.42,.26,9.49,C.bronze);
    b.block(3,x,2.823,0,1.56,.43,2.44,C.iron);
    b.place(x,1.26,0,s*pi*.5,()=>dial(b,0,0,.51,1.558,fine));
    b.place(x,7.46,0,s*pi*.5,()=>dial(b,0,0,.51,1.427,fine));
    b.beamOf(2,[0,0,s*4.28],[s*5.94,-.451,s*4.28],.123,C.copper);
    b.block(2,s*4.77,10.107,0,1.23,3.094,1.216,C.copper);
    b.column(3,s*4.77,11.43,0,[[.33,-.275],[.77,0],[.81,.671],[.261,1.22]],12,C.iron);
  }
  b.block(1,0,7.882,0,13.65,.456,8.11,C.cypress);
  roof(b,0,7.883,0,14.23,10,2.49,C.turquoise,2,.46,C.brass);
  b.block(3,0,10.968,0,13.4,.673,.732,C.iron);
  b.block(2,0,11.346,0,13.57,.186,.781,C.copper);
  dial(b,0,7.141,4.294,1.23,true);
  b.block(6,0,6.095,3.917,8.3,.86,.134,C.scarlet);
  b.block(6,0,5.667,3.925,8.37,.146,.143,C.gold);
  let r=createPRNG(4437);
  for(let k=0;k<4;k++){
    const x=2.65*(k-1.5);
    crate(b,x,.18,-1.16,2.53,3.04,3.31,true,k%2?C.oiled:C.red);
    if(k!==1)crate(b,x,3.328,-1.12,2.34,1.65*r()+.73,2.83,true,k%2?C.cedar:C.oiled);
  }
  crate(b,-1.38,.195,1.81,2.77,2.184,2.318);
  crate(b,-4.32,.195,1.834,2.78,3.281,2.334,true,0x3a655e);
  worker(b,4.918,.19,2.663,-.62,C.chalk,1);
  // 前廂報信台。腳凳讓舉高的旗面能越過扶手，正面仍保留腰高的欄杆。
  b.block(1,2.18,.352,3.21,1.87,.336,1.387,C.cedar);
  b.block(1,2.18,.554,3.21,1.965,.068,1.401,C.oiled);
  for(const s of sides)b.block(2,2.18+s*.753,.388,3.21,.102,.399,1.42,C.bronze);
  if(!fine)worker(b,1.92,.59,3.48,.154,C.chalk);
  worker(b,.566,.19,2.203,.712,C.turquoise,2);
}

function sheave(b) {
  // 軸向為 X，每個輪槽對應兩條垂直索。將半周鋼纜留在固定框架內。
  const r=6.5;
  for(const x of [-4.77,4.77]){
    function hoop(profile,mode,color){
      b.mode=mode;
      b.grid(48,profile.length-1,(u,v,i,j)=>{
        const [a,h]=profile[j];
        return [x+h,r*a*Math.sin(2*pi*u),r*a*Math.cos(2*pi*u)];
      },color,false,true);
    }
    hoop([[.846,-.77],[1.071,-.77],[1.071,-.23],[.96,-.23],[.96,.23],[1.071,.23],
          [1.071,.77],[.846,.77],[.846,-.77]],3,C.iron);
    hoop([[0,-1],[.315,-.98],[.24,-.71],[.24,.71],[.315,.98],[0,1]],2,C.brass);
    for(const s of sides)hoop([[.873,.768*s],[.919,.903*s],[1.033,.772*s]],2,C.copper);
    for(let i=0;i<12;i++){
      const a=i*pi/6,at=(r,f)=>[x,r*Math.sin(a+f),r*Math.cos(a+f)];
      b.beamOf(1,at(1,0),at(6,.061),.756,C.red,.85);
      b.beamOf(2,at(2,0),at(5.6,.521),.266,C.brass,.471);
    }
  }
  b.beamOf(3,[-10.076,0,0],[10.075,0,0],2.367,C.iron);
}

function updraft(world,light,fine){
  const mount=new T.Group();mount.position.set(X,0,Z);mount.rotation.y=yaw;
  const frame=new Shop();liftFrame(frame,fine);
  const gear=new Shop();sheave(gear);
  const car=new Shop();freightCar(car,fine);
  const pulley=gear.mesh(light.solid);
  pulley.position.set(0,H+5.41,7.18);
  pulley.name='兩道絞索';
  const interior=light.build(light.solid.vertexShader,light.solid.fragmentShader,
    {vertexColors:true,defines:{...light.defines,HATCH:1},side:T.DoubleSide});
  const carrier=car.mesh(interior);
  carrier.name='上行貨廂';
  carrier.position.z=13.68;
  const signal=fine?signalman(carrier,interior,1.92,.59,3.48,.154):null;
  const rope=new Shop(),weight=new Shop();
  for(const s of sides){
    const x=s*4.77;
    const at=a=>[x,H+5.41+6.5*Math.sin(a),7.18+6.5*Math.cos(a)];
    for(let i=0;i<32;i++)frame.beamOf(3,at(i*pi/32),at((i+1)*pi/32),.329,C.cypress);
    rope.block(3,x,-.5,0,.336,1,.336,C.cypress);
    rope.block(2,x+.105,-.5,.156,.078,1,.083,C.bronze);
    weight.block(2,x,4.65,0,.886,9.47,2.61,C.copper);
  }
  for(let j=0;j<9;j++)weight.block(3,0,.995*j,0,12.26,.88,2.48,C.iron);
  const ballast=weight.mesh(light.solid);
  ballast.position.z=.68;ballast.name='下行配重';
  const going=rope.mesh(light.solid),back=going.clone();
  for(const [line,z] of [[going,13.68],[back,.68]]){
    line.name='吊索';line.position.set(0,H+5.41,z);
  }
  const railLight=light.build(light.solid.vertexShader,light.solid.fragmentShader,
    {vertexColors:true,defines:{...light.defines,LIFT:1},side:T.DoubleSide});
  const gallery=frame.mesh(railLight);
  gallery.name='聯運軌道';
  gallery.rotation.y=yaw;gallery.position.set(X,0,Z);
  world.add(gallery);light.moving.add(mount);
  mount.add(carrier,pulley,ballast,going,back);
  return t=>{
    const y=cageHeight(t);
    signal?.(t);
    carrier.position.y=y;
    ballast.position.y=245-y;
    going.scale.y=going.position.y-(y+12.43);
    back.scale.y=back.position.y-(ballast.position.y+8.98);
    pulley.rotation.x=-y/6.5;
  };
}

export function harbour(world,water,light,fine){
  const elevator=updraft(world,light,fine);
  const port=wharf(world,water,light,fine);
  return t=>{elevator(t);port(t)};
}

// 從升降塔接回東崖的連廊。坡度讓主艇能從上方通過，後方水輪亦可完整轉動。
function gangway(world,light){
  const b=new Shop();
  const top=x=>289-(x-184)*.175;
  for(let i=0;i<14;i++){
    const x=184+i*10,z=Z-4;
    const point=(u,v,w)=>[x+u,top(x+u)+v,z+w];
    b.beamOf(1,point(0,-.61,0),point(10,-.61,0),1.71,C.cedar,12.24);
    for(const s of sides) {
      b.beamOf(3,point(0,.22,1.71*s),point(10,.22,1.71*s),.21,C.iron,.26);
      b.beamOf(1,point(0,1.61,s*5.986),point(10,1.61,s*5.986),.299,C.scarlet);
      b.beamOf(1,point(0,-6,s*5.572),point(10,-6,s*5.572),.81,C.cypress,1.32);
      b.beamOf(2,point(0,-5.86,s*5.94),point(10,-5.86,s*5.94),.22,C.bronze);
      b.beamOf(2,point(0,-3.61,s*4.124),point(10,-3.61,s*4.124),1.87,C.copper);
      for(let j=0;j<2;j++){
        const u=5*j;
        b.beamOf(3,point(u,-6,s*5.53),point(u+2.5,-1,s*5.53),.68,C.iron);
        b.beamOf(3,point(u+2.5,-1,s*5.53),point(u+5,-6,s*5.53),.68,C.iron);
        b.block(1,...point(u,.936,s*5.964),.31,1.88,.375,C.red);
      }
      if(i%2===0){
        b.block(1,...point(0,2.43,s*5.99),.522,5.5,.5,C.red);
        b.block(2,...point(0,4.77,s*6.76),.329,.391,1.98,C.copper);
        lantern(b,...point(0,3.63,s*7.44),1.43);
      }
    }
  }
  for(const e of sides) {
    b.beamOf(1,[190,251,Z+e*5-2],[233,276,Z+e*6-4],2.18,C.red,1.991);
    b.beamOf(1,[187,250,Z+e*5-2],[190,283,Z+e*5-2],2.71,C.red,2.78);
    b.beamOf(2,[201,271,Z+e*5-2],[193,280,Z+e*5-2],1.613,C.copper,1.91);
    b.beamOf(1,[307,246,Z+e*6-4],[269,268,Z+e*6-4],2.18,C.red,1.991);
  }
  b.place(321,top(323),Z-4,0,()=>{
    b.block(7,0,-158,0,41,304,39.87,0x686459,25.77,23.17);
    b.block(7,0,-21,0,32,32,28,C.stone,34,32);
    b.block(1,0,-4.45,0,37.77,8.66,33.19,C.red);
    b.block(2,0,-7.83,0,38.81,1.39,34,C.bronze);
    for(const k of sides) {
      b.column(2,-14,0,k*11.79,[[1.61,-107],[1.51,-1]],13,C.copper);
      for(let j=0;j<7;j++)b.block(3,-10.286,-10-j*8.519,k*8,12.182,1.68,10.561,C.iron);
      b.beamOf(1,[-12,-26,k*10.41],[-21,-6,k*11.88],1.911,C.cedar);
    }
    b.block(1,-1,-.336,0,42.62,.758,37,C.oiled);
    b.place(-1,0,0,-pi*.5,()=>{
      pavilion(b,0,24.68,26.93,9.64,2,C.scarlet,C.cloud,true);
      roof(b,0,8.67,0,33,34.5,8.277,C.tile,2,.65);
      lantern(b,-8.36,6.16,13.82,2.649);
      lantern(b,8.36,6.16,13.82,2.649);
    });
  });
  const deck=b.mesh(light.solid);deck.name='卸貨斜橋';world.add(deck);
}

// 起重機在岸邊保持收臂位置。兩片桁架與桅頂的絞索分攤吊具的荷重。
function derrick(b,q,side){
  const h=37+side*5;
  b.column(7,0,0,0,[[7.86,-4.71],[7.37,1.213],[6.5,3.5],[0,3.5]],12,C.stone);
  b.column(3,0,3.3,0,[[5.82,0],[5.67,3.68],[4.81,5.6]],16,C.iron);
  b.column(2,0,6.63,0,[[5.28,0],[6.25,.399],[6.25,1.6],[4.76,1.87]],16,C.copper);
  b.column(3,0,0,0,[[2.84,4],[1.27,h+14.92],[.57,h+19.14]],13,C.iron);
  b.block(1,0,h+14.63,0,6.65,2.79,6.63,C.red);
  for(let s of sides){
    const z=3.86*s;
    for(let d of sides) {
      b.beamOf(1,[d*3.64,6,z],[d*1.66,h+15,s*1.22],1.271,C.red,1.721);
      b.beamOf(2,[d*4,6,z],[d*1.886,h+15,s*1.681],.499,C.copper);
      for(let k=0;k<5;k++){
        const y=k*.2*(h+7)+7;
        b.beamOf(3,[d*3.4,y,s*3.5],[d*2.96,y+.2*(h+7),-s*3.42],.522,C.iron);
      }
    }
    const p=(f,k)=>[15-43*f,h-7+f*20+k-3.3*Math.sin(f*pi),z*(1.1-.75*f)];
    for(let j=0;j<10;j++){
      const u=j*.1,v=u+.1,e=3*(1-u)+1.719;
      b.beamOf(1,p(u,0),p(v,0),1.11,C.cypress,1.29);
      b.beamOf(1,p(u,e),p(v,e-.3),.844,C.red,1.067);
      b.beamOf(2,p(u,0),p(v,e-.3),.53,C.copper);
      b.beamOf(3,p(u,e),p(v,0),.472,C.iron);
      if(j%3===0)b.beamOf(3,p(u,0),[p(u,0)[0],p(u,0)[1],-p(u,0)[2]],.63,C.iron);
    }
    b.beamOf(3,p(.92,1.9),[0,h+25,s*1.247],.272,C.iron);
    b.beamOf(3,p(.647,3),[0,h+25,s*1.247],.163,C.iron);
    b.beamOf(3,p(0,3.62),[0,h+25,s*1.247],.271,C.iron);
    b.beamOf(3,[0,h+11,0],[0,h+26,s*1.247],.597,C.iron);
    b.beamOf(2,[0,h+21,0],[0,h+26,s*1.247],.724,C.copper);
    b.block(3,-28,h+6.76,s*1.11,.246,14.5,.246,C.iron);
    b.block(2,-28,h+13.743,s*1.08,2.21,2.69,1.6,C.copper);
    b.block(3,13,h-12,s*1.813,7.6,12.846,3.61,C.iron);
    b.block(2,13,h-13,s*1.813,7.85,1.053,4.01,C.bronze);
    b.block(1,0,h*.66,s*3.29,12.6,1.44,7.7,C.cypress);
    b.place(0,h*.65,s*6.84,s<0?pi:0,()=>dial(b,0,0,0,4.11,q));
    if(s===1)for(let j=0;j<4;j++){
      b.block(2,0,9+j*(h-9)*.231,0,8.88-.39*j,.668,8.73-.714*j,C.copper);
    }
    lantern(b,-27.74,h+11.561,s*1.08,1.81);
  }
  b.block(2,-28,h-.51,0,2.258,1.66,3.641,C.bronze);
  b.block(3,-28,h-2.84,0,1.81,2.931,1.517,C.iron);
  b.block(5,0,h+26.24,0,1.28,1.441,1.92,0xff6225);
  b.place(-6.17,10,0,pi*.5,()=>{
    b.block(1,0,-1,0,11.43,2.444,13.981,C.cypress);
    pavilion(b,0,8.243,8.7,6.71,2,C.red,0xbe8862);
    roof(b,0,6.81,0,11.98,11.81,4.42,C.black,2);
    rail(b,0,.531,6.42,11.36,1.13);
  });
  roof(b,0,h+15,0,10.811,10.47,4.22,C.turquoise,2);
  b.block(1,3.11,h+20,0,.284,8,.34,C.red);
}

function wharf(world,water,light,fine) {
  gangway(world,light);
  const berths=new T.Group();
  berths.name='雲港';world.add(berths);
  const signals=new T.Group();light.moving.add(signals);
  const streamers=[];
  const r=createPRNG(6204432);
  for(let k=0;k<6;k++){
    const z=-1246-48*k,x=333+(k%2)*2,floor=282,side=k%3-1;
    const b=new Shop();
    b.block(7,0,-9.41,0,49.622,14.477,49.301,C.stone,62.82,48);
    b.block(1,0,-1.84,0,63.136,3.71,48.231,C.cedar);
    b.block(2,-31.622,-3.783,0,1.38,.562,48.17,C.bronze);
    b.block(1,-28,-12.731,0,3.68,1.887,48.34,C.cypress);
    b.block(3,-30,-7.63,0,3.47,.827,48.807,C.iron);
    // 岸柱有平臺、封口、管道、外挑支撐和起重機司機室。用磚石落到谷底。
    b.block(7,4,-167,0,35.12,318,31.37,C.stone,23.82,19.31);
    b.block(7,3,-33,0,26.34,33.54,24.11,C.stone,40.27,31.76);
    for(let s of sides){
      b.beamOf(1,[-8,-34,s*10],[-31,-4,s*14],2.68,C.red,2.73);
      b.beamOf(2,[-10,-27,s*9.8],[-30,-4,s*9.8],1.436,C.bronze,1.693);
      b.beamOf(1,[-8,-27,s*8.83],[-25,-11,s*22],1.87,C.cedar,1.621);
      b.column(2,-8,-6,s*8.17,[[1.51,-176],[1.57,-127],[1.161,.64]],11,C.copper);
    }
    for(let j=0;j<8;j++) {
      const y=-18-j*26.87;
      b.block(1,-1,y,0,27+j*1.43,2.06,26+j*.73,C.red);
      b.block(2,-2,y+.98,0,26.3+j*1.425,.872,25+j*.71,C.bronze);
    }
    const inland=Math.max(3.2,16-2.68*k);
    b.place(inland,0,0,0,()=>derrick(b,fine&&k<4,side));
    for(const s of sides){
      b.block(3,-21+s*1.541,.33,0,.21,.28,48.13,C.iron);
      b.place(-31.4,.131,s*12.81,pi*.5,()=>rail(b,0,.21,0,18.622,1.117,1));
      b.block(1,-29.3,3.69,s*21.84,.459,7.861,.523,C.red);
      b.block(2,-30,7.328,s*21.841,3.16,.45,.467,C.copper);
      lantern(b,-31.57,5.919,s*21.84,1.64);
      if(k%2===1) {
        b.place(6,0,16*s,-pi*.5,()=>{
          pavilion(b,0,11.66,17.64,6.98,1,C.red,C.chalk);
          roof(b,0,6.756,0,16.31,22,6.213,C.tile,2,.6);
        });
      }
    }
    for(let j=0;j<19;j++){
      const u=2.38*j-21.65;
      b.block(1,-21,.183,u,5.26,.286,.742,C.cypress);
      if(j%2===0){
        const w=2.87+.89*r(),h=2.3+r()*2.117;
        crate(b,-15,.32,u,w,h,3.62,fine,j%3?C.oiled:0x365350);
        if(r()>.43)crate(b,-15,h+.513,u,w*.84,1.92,3.11,false,C.red);
      }
      if(j%3===1)crate(b,-26.69,.213,u,2.91,1.83+r()*2.97,3.183,false,C.cedar);
      if(j%3===0&&k<4)worker(b,-28-.73*r(),.128,u,.42+k*1.3,j%4?C.red:C.chalk,j%2?2:0);
    }
    const bulk=b.mesh(light.solid);
    bulk.name='吊臂 '+(k+1);bulk.position.set(x,floor,z);berths.add(bulk);
    streamers.push([x+inland+3.11,floor+59.7+5*side,z,12.374,2.09,.631,7.1*k,k%2?C.red:0xa44726]);
    if(k%2===0)water.vent(water.all,x-6,floor+2,z-9,10.67,-5.33,24.65,3.7,11,.11);
  }
  return pennants(signals,light,streamers);
}
