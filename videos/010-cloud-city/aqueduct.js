// 天河渡槽。兩側石拱承重，內弧另有木楔、箍條與銅管。中間的拱口就是航線穿越的位置。
import { THREE as T } from '../../engine/three.js';
import { createPRNG } from '../../engine/core.js';
import { viaduct, tide } from './layout.js?v=9413a5367f1b';
import { Shop, colors as C, roof, lantern, pavilion, rail, pinnacle } from './architecture.js?v=9413a5367f1b';
import { value } from './masonry.js?v=9413a5367f1b';

const pi=Math.PI,tau=pi*2;
const {span,cap,rise,base}=viaduct;
const half=(span-16)*.5;

function pier(b,x,central,fine) {
  const height=base-tide+6;
  const y=(base+tide-6)*.5;
  // 漲水線、破水尖端、抱柱與拱腳朝向前方的補強層。
  b.block(7,x,y,0,28,height,39,0x756e5c,16,28);
  b.block(7,x,tide+1,0,31,16,43,0x454c48,29,41);
  for(let j=0;j<5;j++){
    const f=j*.21;
    const depth=39-f*10,w=27-f*11;
    b.block(7,x,tide+13+height*f,0,w+2.18,2.13,depth+2.33,C.plinth);
    b.block(2,x,tide+11+height*f,0,w+1.67,1.03,depth+2.21,C.bronze);
  }
  if(central&&fine) {
    // 穿越拱洞時從側面看見檢修洞、滑輪和爬梯。縱向的水尺跨越各樓層的石基。
    for(const s of [-1,1]){
      b.place(x,base,0,s*pi*.5,()=>{
        const face=u=>8.23+.0484*u;
        for(let k=0;k<4;k++) {
          const h=6+26*k,z=face(h);
          b.block(3,0,-h-8,z,13.25,15.71,1.09,C.iron);
          b.block(1,0,-h-7,z+.37,10.47,12.77,.86,C.cypress);
          b.block(13,0,-h-5.47,z+1,9.58,7.92,.58,C.oiled);
          b.block(1,0,-h-9.11,z+.97,12.8,.96,2.96,C.red);
          for(const e of [-1,1]){
            b.block(1,5.91*e,-h-8,z+1,.88,15.48,1.32,C.scarlet);
            b.beamOf(1,[e*5,-h-14,z],[e*5,-h-9.2,z+2.4],.72,C.cedar);
            lantern(b,e*4.86,-h-3,z+2.37,1.13);
          }
          rail(b,0,-h-8.59,z+2.31,12.6,1.16);
          b.block(4,0,-h-1.36,z+.12,16,1.41,5.97,C.black,13.24,2.31);
          b.block(2,0,-h-1.86,z+2.95,15.8,.29,.42,C.bronze);
        }
        for(const f of [-1,1]){
          const u=f*10.14;
          for(const g of [-.61,.61])b.beamOf(2,[u+g,1,face(0)+1.86],[u+g,-107,face(107)+1.86],.23,C.copper);
          for(let j=0;j<106;j++)b.block(3,u,-j,face(j)+1.87,1.62,.173,.27,C.iron);
          for(let j=0;j<13;j++)b.block(2,u,-8*j,face(8*j)+.84,1.92,.63,2.23,C.bronze);
        }
      });
    }
  }
  b.block(7,x,base-2,0,19,6,31,C.plinth,24,35);
  b.block(7,x,base+1,0,22,2.84,35.3,C.stone);
  for(const sign of [-1,1]) {
    const z=sign*16.6;
    b.column(7,x,tide,z,[[8.1,-2],[8.1,12],[6.7,31],[5.73,height-11],[4.63,height-4]],8,C.stone);
    b.column(2,x,tide,z,[[7.56,27],[7.86,29],[7.12,30]],8,C.copper);
    if(central) {
      b.place(x,base,z,sign<0?Math.PI:0,()=>{
        for(let j=0;j<4;j++){
          const y=-16.4-25.97*j;
          const outer=5.98+j*.72;
          b.column(2,0,y,0,[[outer-.6,-2.32],[outer+.51,-1.43],[outer+.54,-.32],[outer+.28,.4]],12,C.bronze);
          b.column(3,0,y,0,[[outer+.29,.14],[outer+.56,.48],[outer+.27,1.6]],12,C.iron);
          if(j===0||j===2) {
            b.block(1,0,y+1.06,outer,6.38,1.01,2.36,C.red);
            b.block(1,0,y+3.37,outer-.28,5.93,4.08,1.64,C.soot);
            b.block(5,0,y+3.94,outer+.59,4.28,1.43,.61,0xff8e34);
            for(let i=-2;i<=2;i++)b.block(1,i*1.07,y+3.44,outer+.83,.217,4.78,.32,C.red);
            roof(b,0,y+5.35,outer-.38,9.83,6.36,3.08,C.tile,1,.52);
          }
        }
      });
    }
    b.block(1,x,base+23,z,8.87,46,5.16,C.red,6.4,4.41);
    for(const u of [-1,1]){
      const px=x+7.72*u;
      b.column(1,px,base,sign*13.78,[[1.43,-7],[1.39,3],[1.08,cap-base]],8,C.red);
      for(let k=0;k<3;k++)b.column(2,px,base+18.47*k,sign*13.78,[[1.74,-1.54],[1.74,.88]],8,C.copper);
      b.beamOf(1,[x+u*8,base+36,sign*13],[x+u*27,cap-7,sign*14],2.03,C.cedar,2.36);
      b.beamOf(2,[x+u*8,base+19,sign*14],[x+u*26,cap-11,sign*14],.89,C.bronze,1.16);
      if(central) {
        b.column(2,x+5.48*u,base,sign*17.1,[[.98,-56],[1.22,-53],[.86,-4],[1.18,4],[.89,cap-base]],12,C.copper);
        for(let j=0;j<10;j++){
          const h=base-38+j*10.72;
          b.column(3,x+5.48*u,h,sign*17.1,[[1.34,-.4],[1.34,.49]],10,C.iron);
        }
        for(let k=0;k<6;k++){
          const h=base-k*18.32;
          b.block(7,x+u*(9.1+.87*k),h-9,sign*(14.6+k*.75),2.03,20.4,1.78,0x564e47);
        }
      }
    }
    for(const y of [base-1.7,base+25.6,base+48]){
      b.block(3,x,y,z,14,2.86,7.06,C.iron);
      b.block(2,x,y+1.32,z,14.5,.65,7.53,C.brass);
    }
    if(central) {
      b.block(1,x,base+21,z+3.44*sign,11.26,.75,4.8,C.cedar);
      rail(b,x,base+21.2,z+5.81*sign,11.38,1.19,fine?2:1);
      roof(b,x,base+26,z+2.05*sign,16,10.43,5.1,C.tile,2,.5);
      for(const u of [-1,1])lantern(b,x+4*u,base+19,z+5.44*sign,2.01);
    }
  }
}

function arch(b,x,q,id){
  const n=q===2?44:24,thick=13.4;
  const point=(f,z,dr=0)=>[x+(half+dr)*Math.cos(f*pi),base+(rise+dr)*Math.sin(f*pi),z];
  const r=createPRNG(741+id*393);
  for(let i=0;i<n;i++){
    const u=i/n,v=(i+1)/n;
    b.mode=7;
    b.quad(point(v,-thick),point(u,-thick),point(u,thick),point(v,thick),value(0x584e40,.84+r()*.21));
    for(const s of [-1,1]){
      b.mode=7;
      const z=s*thick;
      const p=point(u,z),a=point(v,z);
      b.quad(p,a,[a[0],cap,a[2]],[p[0],cap,p[2]],value(0x87775f,.85+r()*.17));
      const face=z+1.18*s;
      b.quad(point(u,z),point(u,face),point(v,face),point(v,z),C.stone);
      b.quad(point(u,face),point(v,face),point(v,face,5.6),point(u,face,5.6),
        value(C.plinth,i%2?.971:.763));
      b.quad(point(u,face,5.6),point(v,face,5.6),point(v,z,5.6),point(u,z,5.6),C.stone);
      b.beamOf(2,point(u,face,5.7),point(v,face,5.7),.99,C.bronze,1.12);
      b.beamOf(1,point(u,face,-.22),point(v,face,-.22),1.25,C.red,1.46);
      if(q){
        b.beamOf(2,point(u,face,-.84),point(v,face,-.84),.39,C.brass,.53);
        const a0=point(u,face,2.7);
        b.mode=3;
        b.box(a0[0],a0[1],a0[2],.62,.64,1.16,C.iron);
      }
    }
    if(q){
      // 內弧石塊與橫向的木拱券分開，從拱心下方經過時看到縱深。
      for(let z=-10;z<=11;z+=5){
        b.beamOf(z===0?1:3,point(u,z,-.46),point(v,z,-.46),1.22,z?C.iron:C.red,1.11);
        if(q===2)b.beamOf(2,point(u,z,-1.03),point(v,z,-1.03),.28,C.bronze,.39);
      }
      b.beamOf(1,point(u,-14,-.28),point(u,14,-.28),.91,C.cedar,.87);
      if(i%4===2||i===n/2) {
        b.beamOf(1,point(u,-14.26,-1),point(u,14.26,-1),1.29,C.red,1.36);
        if(q===2){
          for(const z of [-9.92,0,9.92]){
            const [ux,y]=point(u,z,-1.2);
            b.block(2,ux,y-.46,z,2.26,.72,2.36,C.copper);
            b.block(5,ux,y-1.03,z,1.34,.61,1.46,C.lantern);
          }
        }
      }
    }
  }
  for(const s of [-1,1]){
    const z=s*14.3;
    for(const u of [-1,1]){
      b.block(7,x+u*(half+4),cap-(cap-base)*.5,0,8,cap-base,2*thick,C.stone);
      b.beamOf(1,[x+u*43,cap-29,z],[x+u*27,cap-5,z],3,C.cedar,2.45);
      // 胸牆的挑梁向外托住巡渠步道。
      for(let j=0;j<8;j++){
        const dx=u*(3.56+6.98*j);
        b.beamOf(1,[x+dx,cap-10.43,z-s],[x+dx,cap-2.43,z+4.92*s],1.22,C.red);
        b.beamOf(1,[x+dx,cap-3.11,z-2.47*s],[x+dx,cap-2.98,z+6.04*s],1.26,C.cypress);
        if(q)b.block(2,x+dx,cap-3.15,z+s*6.01,1.3,1.25,.33,C.brass);
      }
    }
    b.block(3,x,cap-8,z,span,6.42,1.55,C.iron);
    b.block(1,x,cap-6.31,z+.34*s,span,2.26,1.63,C.red);
    b.block(2,x,cap-10.95,z+s,span,.63,1.07,C.copper);
  }
}

// 穿過主拱時掠過的日晷，以及後方可以辨認的兩道導流管。
export function dial(b,x,y,z,r,q) {
  function ring(profile,mode,c){
    b.mode=mode;
    b.grid(q?48:24,profile.length-1,(u,v,i,j)=>{
      const a=u*tau,[d,k]=profile[j];
      return [x+r*d*Math.cos(a),y+r*d*Math.sin(a),z+k*r];
    },c,false,true);
  }
  ring([[0,-.11],[.96,-.11],[1.09,-.06],[1.09,.04],[.95,.12],[0,.12]],3,C.iron);
  ring([[.88,.1],[1.06,.09],[1.041,.23],[.98,.271],[.91,.19],[.86,.12]],2,C.brass);
  ring([[.58,.12],[.63,.18],[.7,.19],[.71,.12]],2,C.copper);
  ring([[.2,.13],[.31,.18],[.39,.31],[.27,.48],[.12,.56],[.05,.57]],2,C.brass);
  ring([[.21,.48],[.14,.61],[0,.64]],5,0xffcd64);
  for(let i=0;i<24;i++){
    const u=tau*i/24;
    const p=(d,a,h)=>[x+r*d*Math.cos(a),y+r*d*Math.sin(a),z+r*h];
    if(i%2===0)b.beamOf(2,p(.31,u,.21),p(.89,u+.23,.18),r*.080,C.copper,r*.104);
    b.beamOf(i%3?2:5,p(.81,u,.14),p(.95,u,.19),r*.032,C.brass,r*.085);
    if(q&&i%3===0)b.beamOf(2,p(.96,u,.15),p(1.29,u,.171),r*.085,C.brass,r*.091);
  }
}

function channel(b,x,q) {
  b.block(7,x,cap-1.96,0,span,4.08,32.3,C.stone);
  b.block(9,x,cap+1.9,0,span,.21,15.78,0x668688);
  for(const s of [-1,1]){
    b.block(7,x,cap+1.04,s*8,span,3.17,1.43,C.plinth);
    b.block(2,x,cap+2.74,s*8,span,.3,1.68,C.copper);
    b.block(1,x,cap-.46,s*13.68,span,1.39,10.98,C.cedar);
    b.block(1,x,cap+.43,s*13.68,span,.6,11.41,C.oiled);
    b.block(1,x,cap-1.45,s*18.68,span,1.62,2.73,C.red);
    b.block(2,x,cap-2.57,s*19.18,span,.73,1.23,C.bronze);
    b.block(1,x,cap-1.58,s*20.27,span,2.19,.48,C.cypress);
    if(q)rail(b,x,cap+.79,s*18.97,span,1.46,1);
    else b.block(1,x,cap+1.37,s*18.93,span,1.42,.35,C.red);
    for(const k of [-1,1]){
      const z=s*(12.05+k*1.57);
      b.block(3,x,cap+.83,z,span,.26,.23,C.iron);
      if(q)for(let j=0;j<50;j++)b.block(1,x+span*((j+.5)/50-.5),cap+.76,z,.22,.19,1.72,C.cypress);
    }
    for(let k=-3;k<=3;k++){
      const u=x+k*14.25;
      b.block(1,u,cap+4,s*18,.42,7.1,.43,C.red);
      b.block(1,u+.55,cap+7,s*18,2.83,.36,.38,C.soot);
      b.block(2,u,cap+7.7,s*18,.62,.55,.62,C.brass);
      lantern(b,u+1.45,cap+5.61,s*18,1.6);
      if(q===2)lantern(b,u,cap-3.78,s*19.7,1.45);
    }
  }
  dial(b,x,cap-12.71,17.82,7.85,q);
}

function gate(b,x,main,fine) {
  const scale=main?1:.74;
  const q=fine&&main?3:1;
  for(const s of [-1,1]){
    b.place(x,cap+1.06,14.14*s,0,()=>{
      // 雙側水閘樓間留著能讓貨車穿過的底層拱廊。
      for(const side of [-1,1]){
        for(const f of [-1,1]){
          b.block(1,side*6.34,3.3,f*5.1,.87,7.83,.89,C.red);
          b.block(7,side*6.34,.24,f*5.1,1.3,1.11,1.34,C.stone);
          b.block(2,side*6.34,6.42,f*5.1,1.29,.78,1.28,C.brass);
        }
        b.block(1,0,6.99,side*4.73,15.87,1.26,1.38,C.red);
      }
      b.block(1,0,7.12,0,14.61,1.31,12.5,C.cypress);
      roof(b,0,7.4,0,19.52,15.86,4.71,C.tile,q>1?2:1,.54);
      if(main){
        for(const u of [-1,1])b.block(1,u*4,5.65,4.95*s,.46,7.97,.58,C.red);
      }
    });
  }
  b.place(x,cap+11.22,0,0,()=>{
    b.block(1,0,0,0,19.74,2.13,39.8,C.red);
    b.block(2,0,1.04,0,20.24,.37,40.36,C.bronze);
    b.place(0,0,0,pi/2,()=>{
      pavilion(b,1.14,35.91,16.23,9.11*scale,q,C.scarlet,C.chalk);
      roof(b,0,8.91*scale,0,40.61,22.73,6.26*scale,C.turquoise,q,.61);
    });
    if(main) {
      pavilion(b,12.4,14.11,11.64,7.28,2,C.red,C.chalk,true);
      roof(b,0,18.91,0,21.84,18.81,6.89,C.tile,q,.26,C.brass);
      pinnacle(b,0,25.69,0,6.87,2);
    }
  });
}

function chains(b,side){
  const x=viaduct.x+side*33.4;
  const elevation=base+rise*Math.sqrt(1-(33.4/half)**2);
  const h=elevation-21;
  const z=18.32;
  b.block(2,x,elevation,z,2.97,2.53,4.61,C.copper);
  for(let k=0;k<19;k++){
    const y=elevation-k*1.04;
    const sin=k%2?.955:.113;
    b.mode=3;
    b.grid(12,4,(a,l,i,j)=>{
      const u=a*tau, v=l*tau;
      const d=(.33+.19*Math.cos(v))*Math.cos(u),p=(.89+.18*Math.cos(v))*Math.sin(u);
      return [x+d*sin+.135*Math.sin(v),y+p,z+d*(1-sin)+.136*Math.sin(v)];
    },C.iron,false,true);
  }
  // 鏤空燈籠的攢尖頂、壓條與銅質垂飾。
  b.column(3,x,h,z,[[2.38,.16],[1.71,.55],[1.25,1.06],[.61,2.11],[.32,3.6]],16,C.iron);
  b.column(2,x,h,z,[[1.69,-.28],[2.22,-.11],[2.39,.12],[2.37,.24]],16,C.brass);
  b.column(2,x,h,z,[[.64,1.94],[.98,2.1],[.91,2.44],[.48,2.58]],12,C.brass);
  for(let j=0;j<8;j++){
    const u=tau*j/8;
    const p=(r,y)=>[x+Math.sin(u)*r,h+y,z+Math.cos(u)*r];
    b.beamOf(2,p(.45,2.41),p(1.37,1.02),.182,C.bronze);
    b.beamOf(2,p(1.37,1.02),p(2.52,.37),.177,C.brass);
    b.beamOf(1,p(2.11,.16),p(2.11,-.91),.066,C.red);
    const [X,Y,Z]=p(2.11,-1.03);
    b.column(2,X,Y,Z,[[.29,-.121],[.22,.11],[.04,.27]],6,C.copper);
  }
  b.column(5,x,h,z,[[.62,-2.94],[1.1,-2.55],[1.57,-.63],[1.45,.38],[0,.77]],12,0xff922c);
  for(let j=0;j<6;j++) {
    const r=1.169+j*.081,y=-2.65+.398*j;
    b.column(1,x,h,z,[[r,y],[r+.01,y+.073]],12,0x8a3627);
  }
  b.column(2,x,h,z,[[.23,-5.4],[.78,-3.9],[1.06,-3.2],[.9,-2.92]],10,C.copper);
  for(let j=0;j<7;j++){
    const u=j*tau/7;
    b.beamOf(2,[x+1.1*Math.sin(u),h-3,z+1.1*Math.cos(u)],
              [x+1.83*Math.sin(u),h+.17,z+1.83*Math.cos(u)],.146,C.iron);
  }
}

export function aqueduct(world,light,fine) {
  const bridge=new T.Group();bridge.name='天河渡槽';
  bridge.position.z=viaduct.z;
  world.add(bridge);
  for(let i=-2;i<=2;i++) {
    const x=viaduct.x+span*i,q=i===0&&fine?2:Math.abs(i)<2?1:0;
    const b=new Shop();
    arch(b,x,q,i); channel(b,x,q);
    const main=i===0||i===1;
    pier(b,x-span*.5,main,fine);
    gate(b,x-span*.5,main,fine);
    if(i===2)pier(b,x+span*.5,false,fine);
    if(i===0)for(const s of [-1,1])chains(b,s);
    const mesh=b.mesh(light.solid);mesh.name='拱口 '+i;bridge.add(mesh);
  }
  return bridge;
}

// 裝卸軌道和水面平行。車架是剛體，車輪的角度直接用實際行程除以半徑。
export function freight(water,light) {
  const b=new Shop(),train=new T.Group(),emitter=new T.Group();
  const wheels=[];
  const wheel=new Shop();
  wheel.mode=3;
  wheel.grid(16,5,(u,v,i,j)=>{
    const [r,d]=[[0,-.12],[.763,-.12],[.817,.14],[.711,.21],[.32,.19],[0,.27]][j];
    return [r*Math.cos(u*tau),r*Math.sin(u*tau),d];
  },C.iron,false,true);
  for(let i=0;i<5;i++){
    const a=i*tau/5;
    wheel.beamOf(2,[0,0,.254],[Math.cos(a)*.66,Math.sin(a)*.66,.246],.12,C.brass);
  }
  const geometry=wheel.mesh(light.solid).geometry;
  for(let i=0;i<6;i++){
    const x=i===0?0:i*12.7+2.08;
    const len=i===0?15.97:11.64;
    b.block(3,x,1.13,0,len,.64,3.69,C.iron);
    b.block(1,x,1.59,0,len,.39,3.83,C.red);
    b.block(2,x,1.39,0,len,.13,3.89,C.brass);
    if(i>0)b.block(3,x-6.38,.93,0,2.71,.26,.88,C.iron);
    for(const side of [-1,1])for(const sign of [-1,1]){
      const m=new T.Mesh(geometry,light.solid);
      m.position.set(x+sign*(len*.336),.795,side*1.577);
      m.name='行走輪';m.scale.z=side;train.add(m);wheels.push(m);
    }
    if(!i){
      b.mode=3;
      b.grid(16,6,(u,v,k,j)=>{
        const [r,x]=[[0,-7.7],[1.18,-7.69],[1.54,-7.26],[1.57,1.8],[1.21,2.66],[.5,2.94],[0,3.21]][j];
        return [x,3.08+r*Math.sin(u*tau),r*Math.cos(u*tau)];
      },C.iron,false,true);
      for(let i=0;i<5;i++){
        b.mode=2;
        b.grid(16,1,(u,v)=>[-7+i*1.99+v*.33,3.08+1.65*Math.sin(u*tau),1.65*Math.cos(u*tau)],C.brass,false,true);
      }
      b.column(2,-5.71,4.1,0,[[.62,0],[.46,1.11],[.79,1.49],[.84,1.66],[.52,1.72]],10,C.copper);
      b.block(5,-7.73,3.09,0,.42,1.17,1.1,C.lantern);
      b.block(1,4.46,3.2,0,5.14,3.45,3.33,C.red);
      b.block(5,4.2,3.81,0,3.79,.96,3.42,0xffcc67);
      b.block(4,4.32,4.97,0,6.49,.414,4.31,C.black,5.94,3.18);
      for(let j=0;j<4;j++)b.block(1,2.7+j,3.84,0,.18,1.41,3.46,C.cypress);
    }else if(i%3===1){
      b.block(1,x,2.71,0,11.33,2.27,3.54,C.cypress);
      b.block(5,x,3.46,0,10.52,1.05,3.59,0xffca89);
      b.block(4,x,4.18,0,11.71,.81,4.12,C.black,11.08,2.91);
      for(let j=0;j<8;j++)b.block(1,x-5.14+j*1.47,3.45,0,.41,1.33,3.64,C.red);
    }else{
      for(let j=0;j<4;j++){
        b.block(1,x-4+j*2.66,2.71,0,2.41,2.03,3.23,i%2?C.oiled:C.red);
        b.block(3,x-4+j*2.66,2.71,0,.23,2.16,3.36,C.iron);
      }
      b.block(6,x,3.92,0,11.01,.62,3.77,i%2?0xe09942:0xa2251d,9.1,1.73);
    }
  }
  const cars=b.mesh(light.solid);cars.name='山線貨車';
  train.add(cars);light.moving.add(train);
  water.all.add(emitter);
  water.vent(emitter,-5.71,5.84,0,5.62,16,8,-1,24,.44);
  water.vent(emitter,3.17,9.72,0,11.47,26,11,-1,18,.28);
  return t=>{
    const travel=(t-17)*13.76;
    train.position.set(86-travel,cap+.954,viaduct.z+12.05);
    train.visible=emitter.visible=t>=3.1&&t<36;
    emitter.position.copy(train.position);
    for(const w of wheels)w.rotation.z=travel/.815;
  };
}
