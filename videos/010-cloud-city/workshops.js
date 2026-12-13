import { THREE as T } from '../../engine/three.js';
import { createPRNG } from '../../engine/core.js';
import { Shop, colors as C, lantern, roof, rail, pinnacle, intake } from './architecture.js?v=56b5e6153531';
import { wards, tide, release, sluices } from './layout.js?v=56b5e6153531';
import { value } from './masonry.js?v=56b5e6153531';

const tau=2*Math.PI;

// 中轉爐、銅管、通風百葉與小煙囪。高塔下端退進平台，埋入地下一層。
function furnace(b,w,d,h,q,id,r){
  const base=h*.37,dx=w*.231,radius=Math.min(d*.212,w*.22);
  b.block(7,0,base*.5,0,w,base,d,C.stone,w*.9,d*.91);
  b.block(3,0,base*.73,0,w*1.1,base*.53,d*1.14,C.iron);
  b.block(12,0,base*.72,0,w*1.121,base*.32,d*1.16,0xa75429);
  b.block(1,0,base*.97,0,w*1.14,.79,d*1.18,C.red);
  b.block(2,0,base,0,w*1.21,.31,d*1.22,C.copper);
  const color=id%3?C.copper:0x548a7d;
  if(q)rail(b,0,base,d*.567,w*1.09,1);
  for (const s of [-1,1]){
    const x=s*dx,z=d*(s<0?.19:-.117);
    const y=(h-base)*(s<0?.63:1);
    const R=radius*(s<0?.93:.69);
    const flue=s===1||id%2;
    b.column(3,x,base,z,[[R,0],[R,3.4],[R*.82,4.2],[R*.62,y*.66],[R*.48,y-2],[R*.71,y-.94],[R*.69,y],[0,y]],14,C.iron);
    if(flue){
      for(let j=0;j<4;j++){
        const k=j/4,span=R*(.87-.25*k);
        b.column(2,x,base+y*k,z,[[span,0],[span*1.12,.37],[span*1.13,1.4],[span,.17*R+1.52]],14,j%3?color:C.brass);
      }
      b.column(2,x,base+y,z,[[R*.48,-1.4],[R*.79,-1.24],[R*.79,.23],[R*.61,.29],[R*.58,-.91]],14,C.brass);
    }else{
      b.column(2,x,base,z,[[R,0],[R*1.2,y*.23],[R*1.2,y*.71],[R*1.09,y*.84],[R*.73,y*.96],[0,y]],18,color);
      for(let j=0;j<4;j++)b.column(3,x,base+y*(j*.21+.21),z,[[R*1.27,-.5],[R*1.27,.33],[R,.48]],16,C.iron);
      pinnacle(b,x,base+y,z,3.67);
    }
    if(q===2){
      for(let j=0;j<6;j++){
        const a=j/6*tau;
        const u=R*Math.cos(a)+x,v=R*Math.sin(a)+z;
        b.column(2,u,base,v,[[.26,0],[.26,y*.56],[.42,y*.57]],6,color);
        b.beamOf(2,[u,base+y*.56,v],[x,base+y*.61,z],.45,C.bronze);
      }
    }
  }
  for(const s of [-1,1]) {
    const x=.406*w*s;
    b.block(1,x,base*.54,d*.568,1.01,1.08*base,1.16,C.red);
    b.block(2,x,base*.56,d*.579,.63,.29*base,1.38,C.bronze);
    if(q)lantern(b,x,base*.73,d*.647);
  }
  if(q&&r()<.48)roof(b,0,base*.34,d*.6,w*1.12,d*.442,2.63,C.tile,0,.77);
}

export function workshops(world,water,town,light,fine) {
  const group=new T.Group();world.add(group);group.name='工坊';
  const R=createPRNG(64601);
  // 依照位置分批，沿岸窯爐的煙只需畫出看得到的部分。
  const blocks=new Map();
  const where=(x,z)=>{
    const key=Math.floor(x/410)+'/'+Math.floor(z/410);
    if(!blocks.has(key))blocks.set(key,new Shop());
    return blocks.get(key);
  };
  function stack(x,y,z,width,height,dense) {
    water.vent(water.all,x,y,z,width,7+height*.17,height,-.119*height,dense?17:8,dense?.28:.235);
  }
  for(const [i,{x,y,z,a,w,h,d,close}] of town.chimneys.entries()){
    const b=where(x,z);
    b.place(x,y,z,a,()=>furnace(b,w,d,h,close,i,R));
    const px=x+.231*w*Math.cos(a)-.117*d*Math.sin(a);
    const pz=z-.231*w*Math.sin(a)-.117*d*Math.cos(a);
    stack(px,y+h,pz,w*.72,25+R()*39,close&&fine);
  }
  for(const id of [2,6,11,12,16,19]){
    const [x,z,y,,,,h]=wards[id];
    const a=x<0?1.16:x>240?-1.01:-.48;
    for(const s of [-1,1]){
      const u=s*.42*.48*h,v=-.32*.48*h;
      stack(x+u*Math.cos(a)+v*Math.sin(a),y+(s<0?.87:.99)*h,z-u*Math.sin(a)+v*Math.cos(a),.245*h,h*.86,true);
    }
  }
  // 住家有不同尺寸的雨棚、水罐與懸吊燈籠，並在部分露台上安排堆好的木箱。
  for(const [i,{x,y,z,az,extent:w}] of town.places.entries()){
    const b=where(x,z);
    b.place(x,y,z,az,()=>{
      if(i%3===1){
        const color=R()>.54?C.copper:0x497d78;
        const s=.469*w;
        b.column(2,s,0,.23*w,[[1.87,0],[1.75,5.27],[1.14,5.91],[0,6.44]],10,color);
        for(const h of [1,4.48])b.column(3,s,h,.23*w,[[1.93,0],[1.93,.36]],10,C.iron);
      }else{
        const z=.39*w,h=4+R()*.92,width=Math.min(9.2,.73*w);
        b.block(6,0,h,z,width,.21,3.16,[0xc63b24,0xcc8a37,0x985929,0xc5b798,0x375856][i%5]);
        for(const s of [-1,1]){
          b.block(1,width*s*.474,h*.5,z+1.47,.148,h+.14,.17,C.cypress);
          lantern(b,width*s*.39,h-.76,z+1.55,.91);
          for(let j=0;j<2;j++)b.block(1,width*s*.33,.619+j*1.16,z+R(),1.31,1.11,1.33,value(C.oiled,.66+R()*.68));
        }
      }
    });
  }
  for(const [key,b] of blocks){
    if(!b.index.length)continue;
    const m=b.mesh(light.solid);m.name='煙囪與小舖 '+key;group.add(m);
  }
  return group;
}

// 幾條高架步道與送水線連接相鄰山頭。懸索用雙曲餘弦，吊杆依各自的標高截長。
const spans=[
  [[355,174,-399],[360,174,-682],2],
  [[397,224,-771],[581,237,-527],0],
  [[502,269,-830],[812,278,-687],1],
  [[464,289,-815],[341,223,-1079],0],
  [[347,158,-711],[302,158,-1081],1],
  [[-81,143,-771],[-126,167,-1135],0],
  [[-124,232,-1140],[135,243,-1222],0],
  [[-97,114,-1143],[130,114,-1210],2],
  [[-80,91,-549],[-118,94,-777],1],
  [[-531,198,-1732],[-102,134,-1542],0],
  [[-758,164,-2060],[-543,168,-1775],1],
  [[-285,190,-2310],[99,172,-2034],0],
  [[379,243,-1260],[356,242,-1512],1],
  [[350,203,-1082],[385,203,-1307],2],
  [[-181,147,-363],[-65,111,-566],0],
  [[-815,196,-2072],[-313,235,-2374],0],
];
function span(b,start,end,kind) {
  const [x,y,z]=start,[x2,y2,z2]=end,dx=x2-x,dz=z2-z;
  const L=Math.hypot(dx,dz),a=Math.atan2(-dz,dx);
  const n=Math.ceil(L/12),w=kind===2?6.6:kind===1?5.23:3.6;
  const arch=kind!==0;
  const top=u=>u*(y2-y);
  const deck=(u,offset=0,k=0)=>[u*L,top(u)+offset,k];
  b.place(x,y,z,a,()=>{
    b.beamOf(1,deck(0),deck(1),2,C.cedar,2*w);
    if(kind===2){
      b.channel(.5*L,0,1.57*w,L,Math.PI*.5,2.42,
        ()=>b.beamOf(9,deck(0,1.24),deck(1,1.24),.2,0x6caba0,1.57*w),50,a);
    }
    // 端跨也有落到底座的橋臺。開放側看過去時不讓拱腳或懸索塔浮在水面上。
    for(const u of [0,1]){
      const H=y+top(u)-tide+7;
      const d=arch?2*w+6.4:16.37;
      const width=arch?15.81:16.3;
      b.block(7,u*L,top(u)-H*.5,0,width+7,H,d+6,C.stone,width*.79,d*.82);
      for(const k of [3.5,19.3,39.8,52.3,93.6,138.2]){
        if(k>=H)continue;
        b.block(7,u*L,top(u)-k,0,width+1.41,1.78,d+1.92,C.plinth);
        b.block(1,u*L,top(u)-k+1.36,0,width+1.78,1.07,d+2.26,C.red);
      }
      if(arch){
        b.block(1,u*L,top(u)-39.53,0,18,6.1,2*w+8.27,C.red);
        b.block(2,u*L,top(u)-42.27,0,18.74,1.46,2*w+8.91,C.copper);
      }
    }
    for(const s of [-1,1]){
      const f=s*w;
      b.beamOf(2,deck(0,1.01,f),deck(1,1.01,f),1.34,C.bronze,1.14);
      b.beamOf(1,deck(0,2.84,f),deck(1,2.84,f),.45,C.red,.53);
      if(!arch) {
        const hang=u=>deck(u,7+L*.227*(Math.cosh(2.23*(u-.5))-1),f);
        for(let i=0;i<n;i++){
          b.beamOf(3,hang(i/n),hang((i+1)/n),.79,C.iron);
          b.beamOf(3,hang(i/n),deck(i/n,1.51,f),.29,C.iron);
        }
      }else{
        const spanCount=Math.round(L/108);
        for(let j=0;j<spanCount;j++){
          const curve=u=>deck((j+.5-.5*Math.cos(u*Math.PI))/spanCount,-42+38*Math.sin(u*Math.PI),f);
          for(let i=0;i<14;i++){
            b.beamOf(1,curve(i/14),curve((i+1)/14),2.64,C.red,2.39);
            const p=curve(i/14);
            if(i%2===1)b.beamOf(1,p,deck(p[0]/L,1,f),1.16,C.cedar);
          }
          if(s===1&&j>0) {
            const u=j/spanCount,h=top(u)+y-tide+6;
            b.block(7,u*L,top(u)-h*.5,0,14,h,21,C.stone,7,14);
            b.block(1,u*L,top(u)-37,0,17,7.29,18,C.red);
            b.block(2,u*L,top(u)-41.5,0,16,1.8,18,C.copper);
          }
        }
      }
      for(let i=0;i<=n;i++){
        const p=deck(i/n,2,f);
        b.block(1,p[0],p[1],p[2],.53,3.6,.61,C.red);
        if(i%4===0)b.block(5,p[0],p[1]+2.01,p[2],1.08,1.49,1.08,C.lantern);
      }
    }
    if(!arch){
      for(const u of [0,1]){
        const h=L*.161+8;
        b.block(7,L*u,top(u)-26,0,19,52,17,C.stone,12,13);
        for(const f of [-w,w])b.block(1,L*u,top(u)+.5*h,f,2.14,h,2.26,C.red);
        b.block(1,L*u,top(u)+h,0,4.76,1.34,w*3,C.cedar);
        roof(b,L*u,top(u)+h,0,9.42,w*3.46,4.71,C.tile,0,.3);
      }
    }
  });
}

// 閘樓由石壩、檢修台、長槽和兩側絞盤構成。管道隨壩體收分，橋式桁架把水槽接回山壁。
function headgate(b,w,h,depth,fine) {
  const m=Math.ceil((h-19)/31),dy=(h-19)/m;
  const edge=y=>-6-6.5*y/h;
  b.block(7,0,-h*.5,-18,w+21,h,37,C.stone,w+11,24);
  b.block(1,0,-4,-.5*depth,w+4,8,depth,C.red);
  b.channel(0,-.5*depth,w,depth,0,release.speed,
    ()=>b.block(9,0,.06,-.5*depth,w,.21,depth,0x54999d));
  const steps=Math.round((depth-21)/14),unit=(depth-21)/steps;
  const span=w+8;
  for(let j=0;j<steps;j++){
    const z=-21-unit*(j+.5);
    b.block(1,0,-8.63,z,span,1.63,1.69,C.cypress);
    b.block(2,0,-9.49,z,span+.3,.54,1.73,C.copper);
    if(j%2===0)b.block(1,0,-20.2,z,w+2,1.15,1.27,C.cedar);
  }
  for(let j=0;j<m;j++){
    const y=-18-dy*j,d=edge(y),a=.5*w+6+4.*(-y/h);
    // 背水面有鐵鎖箍，臨河面留出壩內巡檢室的木格窗。
    b.block(7,0,y-1.28,-18,2*a+1.71,2.64,(18+d)*2+1.72,C.plinth);
    b.block(1,0,y,-18,2*a+2,.74,(18+d)*2+2.41,C.red);
    b.block(1,0,y,d+2,w+3,.89,5.14,C.cypress);
    rail(b,0,y+.37,d+4.31,w+2,1.2,fine?2:1);
    b.block(10+j%4,0,y+4.51,d-.22,w*.78,8.82,1.79,C.oiled);
    b.block(1,0,y+8.63,d+.29,w*.92,1.18,2.65,C.red);
    b.block(2,0,y+9.33,d+.5,w+1,.39,4.17,C.bronze);
    for(const s of [-1,1]){
      const x=s*(.5*w+1.43);
      b.beamOf(2,[x,y+10,d+1.34],[x,y-dy+10,edge(y-dy)+1.34],1.97,C.bronze);
      b.block(2,x,y+3.75,d+1.34,3.66,1.22,3.61,C.copper);
      b.block(1,x,y+7,d,2.67,5.85,3.78,C.red);
      b.beamOf(1,[x*.77,y-.1,d+4.23],[x*.77,y-6,d+.18],.8,C.cedar);
      b.block(1,s*w*.385,y+4.51,d+.81,.74,8.85,1.09,C.red);
      b.block(1,s*a,y+4.61,-18,1.36,9.21,15.93,C.cypress);
      b.block(11+j%2,s*a,y+4.66,-18,1.55,7.37,13.68,C.oiled);
      if(fine)lantern(b,s*w*.298,y+6.91,d+1.79,1.64);
    }
  }
  for(const s of [-1,1]){
    const u=(w*.5+.94)*s;
    b.block(7,u,.55,-.5*depth,2.3,3.63,depth,C.plinth);
    b.block(1,u,3,-.5*depth,1.23,.86,depth,C.red);
    b.block(1,u,-19.63,-(depth+21)*.5,1.7,1.86,depth-21,C.red);
    for(let j=0;j<steps;j++){
      const z=-21-unit*j;
      b.beamOf(1,[u,-7.93,z],[u,-19.63,z-.5*unit],1.21,C.cedar);
      b.beamOf(1,[u,-19.63,z-.5*unit],[u,-7.93,z-unit],1.21,C.red);
      b.block(2,u,-19.75,z-.5*unit,2.1,2.34,2.76,C.copper);
      b.block(1,u,1.5,z,2.91,5.31,2.61,C.red);
    }
    b.block(1,u,6.1,-4,2.19,22.71,2.73,C.red);
    b.block(1,u,7.41,-11,1.91,16.74,2.73,C.scarlet);
    b.beamOf(1,[u,7.8,-4],[u,15.3,-11],1.36,C.cedar);
    b.block(1,u,14,-7.2,4.59,1.12,17.36,C.cypress);
    b.block(2,u,4.5,-4,2.94,1.43,3.33,C.copper);
    // 一根縱軸穿過繩鼓和銅箍手輪。輪輻下的繫繩連到閘板。
    const circle=(i,r)=>[u+r*Math.cos(tau*i),8.88+r*Math.sin(tau*i),-1.16];
    b.block(3,u,8.88,-5.77,1.17,1.17,11.64,C.iron);
    b.block(2,u,8.88,-.29,1.54,1.54,1.43,C.brass);
    for(let j=0;j<16;j++){
      b.beamOf(2,circle(j/16,3.04),circle((j+1)/16,3.04),.52,C.copper,.71);
      if(j%2===0)b.beamOf(1,circle(0,0),circle(j/16,3.04),.31,C.cedar,.4);
    }
    b.block(3,u-s*2.27,7.52,-3.11,.23,13.48,.29,C.iron);
    lantern(b,u*.682,12.31,-1.08,fine?2.1:1.69);
  }
  b.block(1,0,15.3,-6,w+8,2.61,8.67,C.cypress);
  b.block(1,0,14.49,-1.23,w+10,.81,1.68,C.scarlet);
  b.block(2,0,13.95,-1.14,w+7,.31,1.71,C.copper);
  b.block(1,0,2.71,-3.36,w+1,1.47,1.21,C.cedar);
  b.block(2,0,1.94,-3.36,w+1,.38,1.39,C.bronze);
  roof(b,0,16,-6.17,w+14,20,7.35,C.turquoise,fine?2:1,.62,C.copper,fine);
}

export function skyroads(world,water,light) {
  const group=new T.Group();
  group.name='廊橋與引水閘';
  world.add(group);
  for(const [i,[start,end,type]] of spans.entries()){
    const b=new Shop();span(b,start,end,type);
    const mesh=b.channelMesh(light);mesh.name='廊橋 '+i;
    group.add(mesh);
  }
  for(const [i,[x,y,z,a,w,depth]] of sluices.entries()) {
    const b=new Shop();
    headgate(b,w,y-tide+4,depth,i===1||i===4);
    if(i===4)b.place(0,0,-depth,0,()=>intake(b,w,61,true));
    const mesh=b.channelMesh(light);mesh.position.set(x,y,z);mesh.rotation.y=a;
    mesh.name='溢洪道 '+(i+1);group.add(mesh);
    water.pour(x,y,z,w,a,release.speed,release.down,tide,2,0,1);
  }
  return group;
}
