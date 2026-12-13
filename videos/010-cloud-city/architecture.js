// 建築採公尺制。屋面沿歇山脊向四面放樣，底下另設瓦當、挑檐、柱列與廊道。
import { THREE as T } from '../../engine/three.js';
import { Block, value } from './masonry.js?v=b26cc527a80b';
import { createPRNG } from '../../engine/core.js';

const pi=Math.PI;
export const colors={
  scarlet:0xa33a23,red:0x772819,cedar:0x67422d,cypress:0x392722,soot:0x2d2825,gold:0xf4b760,
  copper:0xb66e3d,bronze:0x885538,brass:0xedb264,iron:0x303939,stone:0x706c5e,
  tile:0x305459,black:0x213638,turquoise:0x347c78,chalk:0xefd3a8,oiled:0x97633b,
  cloud:0xdac5a3,lantern:0xffab35,plinth:0x9d9079,
};
const C=colors;
const mix=(a,b,t)=>a+t*(b-a);
export class Shop extends Block {
  // 讓相互依附的屋簷、門窗、挑梁共用同個局部座標系。
  place(x,y,z,a,fn) {
    const start=this.xyz.length,first=this.wicks?.length||0;
    const s=Math.sin(a),c=Math.cos(a);
    fn(this);
    for(let k=start;k<this.xyz.length;k+=3){
      const u=this.xyz[k],v=this.xyz[k+2];
      this.xyz[k]=x+u*c+v*s;
      this.xyz[k+1]+=y;
      this.xyz[k+2]=z-u*s+v*c;
    }
    for(let k=first;k<(this.wicks?.length||0);k++){
      const [u,h,v,r]=this.wicks[k];
      this.wicks[k]=[x+u*c+v*s,y+h,z-u*s+v*c,r];
    }
  }
  wick(x,y,z,k) {
    (this.wicks??=[]).push([x,y,z,k]);
  }
  mesh(material){
    const mesh=super.mesh(material);
    if(this.wicks)mesh.geometry.userData.wicks=this.wicks;
    return mesh;
  }
  // 渠面和支架仍用原來的批次。另存橫斷面位置、離下游端口的距離、流速、流向。
  // 改變槽身方向時沿用構件的局部座標，水紋才會順著槽壁移動。
  channel(x,z,w,d,angle,speed,emit,remaining=0,yaw=0) {
    const first=this.mat.length,s=Math.sin(angle),c=Math.cos(angle);
    emit();
    const stream=this.stream??=[];
    for(let i=first;i<this.mat.length;i++){
      const dx=this.xyz[i*3]-x,dz=this.xyz[i*3+2]-z;
      stream.push([i,2*(dx*c-dz*s)/w,dx*s+dz*c-d*.5-remaining,speed,angle+yaw]);
    }
  }
  channelMesh(light) {
    if(!this.stream)return this.mesh(light.solid);
    const mesh=this.mesh(light.canal);
    const stream=new T.BufferAttribute(new Float32Array(4*this.mat.length),4);
    for(const [i,s,t,v,a] of this.stream)stream.setXYZW(i,s,t,v,a);
    mesh.geometry.setAttribute('stream',stream);
    return mesh;
  }
  beamOf(m,p,q,w,c,d=w) {this.mode=m;this.beam(p,q,w,d,c);}
  block(m,x,y,z,w,h,d,c,tw=w,td=d) {this.mode=m;this.box(x,y,z,w,h,d,c,0,tw,td);}
  column(m,x,y,z,pr,n,c) {this.mode=m;this.turn(x,y,z,pr,n,c);}
}

function point(a,b,t) {return [mix(a[0],b[0],t),mix(a[1],b[1],t),mix(a[2],b[2],t)];}
export function lantern(b,x,y,z,k=1,framed=k>=1.8) {
  b.wick(x,y,z,k);
  // 大燈的光透過薄紗，外面另有八條壓骨、上蓋和銅托。遠街小燈只保留外形。
  if(framed){
    const point=(a,r,h)=>[x+k*r*Math.sin(a),y+k*h,z+k*r*Math.cos(a)];
    const shell=(m,pr,c)=>b.column(m,x,y,z,pr.map(([r,h])=>[r*k,h*k]),16,c);
    shell(14,[[.252,-.527],[.397,-.36],[.442,-.07],[.424,.15],[.328,.359],[.245,.449]],0xff9634);
    shell(2,[[.329,-.594],[.336,-.532],[.27,-.476]],C.copper);
    shell(2,[[.35,.331],[.413,.394],[.415,.413],[.286,.517],[.23,.54]],C.bronze);
    shell(3,[[.24,.535],[.183,.61],[.083,.618]],C.iron);
    shell(3,[[.435,-.271],[.44,-.241]],C.bronze);
    for(let i=0;i<8;i++){
      const a=i*.25*pi;
      const span=[point(a,.271,-.523),point(a,.411,-.35),point(a,.451,-.077),
        point(a,.437,.143),point(a,.33,.374)];
      for(let j=1;j<span.length;j++)b.beamOf(2,span[j-1],span[j],.034*k,C.bronze);
    }
    shell(1,[[.051,-1.16],[.102,-1.13],[.056,-.76],[.084,-.693],[.081,-.543]],C.scarlet);
    shell(2,[[.082,-.839],[.081,-.726]],C.gold);
    return;
  }
  b.column(5,x,y,z,[[.26,-.55],[.42,-.36],[.45,.12],[.35,.4],[.26,.44]].map(([r,h])=>[r*k,h*k]),8,C.lantern);
  b.block(2,x,y+.54*k,z,.61*k,.21*k,.61*k,C.copper);
  b.block(1,x,y-.61*k,z,.43*k,.14*k,.43*k,C.red);
  b.block(1,x,y-.87*k,z,.11*k,.51*k,.11*k,C.scarlet);
}

// q=0 是遠岸薄影，q=1 附加垂脊，q=2 補齊屋面收邊，q=3 為主殿與橋樓。
export function roof(b,x,y,z,w,d,h,tile=C.tile,q=1,ridge=.48,crown=C.copper,ribs=false) {
  const a=w*.5,k=d*.5,lip=Math.min(w,d)*.053;
  const tip=Math.min(.54*h,lip*1.23);
  const t=.5*w*ridge,e=Math.min(t*.46,d*.056),peak=y+h;
  const foot=[[-a,0,k],[a,0,k],[a,0,-k],[-a,0,-k]];
  const head=[[-t,0,e],[t,0,e],[t,0,-e],[-t,0,-e]];
  const count=[4,5,7,11][q],rows=[2,3,4,6][q];
  const edge=q>1?Math.min(.39,h*.058):.18;
  for(let i=0;i<4;i++) {
    const j=(i+1)%4;
    const at=(u,v)=>{
      const p=point(point(foot[i],foot[j],u),point(head[i],head[j],u),v);
      const lift=tip*(Math.abs(2*u-1)**3)*((1-v)**2);
      return [x+p[0],y+lift+h*v*(.31+.69*v),z+p[2]];
    };
    b.mode=4;
    b.grid(count,rows,at,(u,v)=>value(tile,.56+.53*v+.088*Math.cos(2*u*pi)));
    if(ribs) {
      // 近宅每兩列筒瓦抬起一條承水稜。以二折弧面接到滴水，四角隨飛簷上翹。
      const n=Math.ceil((i%2?d:w)/.91);
      const tint=value(tile,1.21);
      for(let j=1;j<n;j++){
        b.grid(2,rows,(u,v)=>{
          const p=at((j+(u-.5)*.34)/n,v);
          p[1]+=.021+.125*(1.-Math.abs(2.*u-1.));
          return p;
        },tint);
        const [a,bottom,c]=at(j/n,0);
        const dx=i===1?1:i===3?-1:0,dz=i===0?1:i===2?-1:0;
        b.block(4,a+dx*.086,bottom+.022,c+dz*.086,.244,.174,.244,tint);
      }
    }
    b.mode=1;
    const depth=Math.min(.67,lip*.49);
    for(let f=0;f<(q?count:0);f++){
      const p=at(f/count,0),r=at((f+1)/count,0);
      const under=p=>[p[0],p[1]-depth,p[2]];
      b.quad(p,under(p),under(r),r,C.cypress);
      b.quad(under(r),under(p),[x,y-.24,z],[x,y-.24,z],C.red);
    }
    if(q){
      for(let v=0;v<rows;v++){
        const p=at(0,v/rows),r=at(0,(v+1)/rows);
        b.beamOf(q>1?2:4,p,r,edge*1.53,q>1?crown:C.black,edge*1.24);
      }
      if(q>1) {
        const p=at(0,0),u=at(0,.16);
        const point=[p[0]+(p[0]-u[0])*.87,p[1]+h*.23,p[2]+(p[2]-u[2])*.87];
        b.beamOf(2,p,point,edge*1.52,crown);
        b.beamOf(2,point,[point[0],point[1]+h*.12,point[2]],edge*.96,C.gold);
        for(let j=0;j<count;j++)b.beamOf(2,at(j/count,0),at((j+1)/count,0),edge*.69,crown);
      }
      if(q>2) {
        // 瓦壟、抱頭梁與斜向如意斗拱。近看的屋角下方懸一盞燈。
        const n=Math.min(62,Math.ceil((i%2?d:w)/1.15));
        for(let j=1;j<n;j++){
          for(const [v0,v1] of [[0,.27],[.27,.6],[.6,1]]){
            b.beamOf(4,at(j/n,v0),at(j/n,v1),.14,value(tile,1.26),.13);
          }
        }
        for(let j=0;j<10;j++) {
          const p=at((j+.5)/10,0);
          const inner=s=>[mix(p[0],x,s),p[1]-.51-.62*s,mix(p[2],z,s)];
          b.beamOf(1,inner(0),inner(.54),.29,C.oiled,.36);
        }
        const p=at(0,0),len=Math.min(1.85,w*.05);
        b.block(3,p[0],p[1]-len*.5,p[2],.086,len,.086,C.iron);
        lantern(b,p[0],p[1]-len-.45,p[2],Math.min(1.71,.058*w));
      }
    }
  }
  b.block(q>1?2:4,x,peak,z,Math.max(.4,t*2+edge),edge*1.68,e*2+.13,q>1?crown:C.black);
  if(q>=2)for(const s of [-1,1]){
    const p=[x+s*t,peak,z],p1=[x+s*(t+.136*h),peak+h*.15,z];
    b.beamOf(2,p,p1,edge*1.6,crown,edge*1.66);
    b.beamOf(2,p1,[p1[0]-s*h*.043,p1[1]+.093*h,z],edge,C.gold);
  }
}

// 一戶的尺寸用 16 公尺面寬、12 公尺進深做基準。由街坊實例決定各自的比例。
const plaster=[0xe6c3a0,0xd0ba91,0xf2e3c4,0xb87c52,0xa77350,0x954127,0xbf8e71,0x8a6650];
const glaze=[0x24333d,0x434944,0x355659,0x2b5a58,0x26605d,0x393539,0x5f5141,0x784839];
function house(style,q) {
  const b=new Shop(),r=createPRNG(style*182+42);
  const floors=2+style%3,front=style%4,body=plaster[(style*5+3)%8];
  const tile=glaze[(2*style+Math.floor(style/3))%8],h=floors*3.66,deck=front%2===0;
  b.block(7,0,-.4,0,16.25,2.2,12.19,C.stone,15.68,11.74);
  b.block(10+front,0,h*.5,0,15.45,h,11.47,body);
  b.block(1,0,h-.56,0,16.29,1.12,12.34,C.cypress);
  if(front===3||q>0){
    const balcony=h-3.95;
    b.block(1,0,balcony,deck?.63:0,16.33,.77,deck?13.12:12.31,C.red);
    if(floors>2&&front!==3) {
      b.block(4,0,3.68,0,17.22,.81,13.35,tile,15.36,11.49);
    }
  }
  // 倉房的屋脊較長，商舖在街邊收成陡坡。相鄰人家的簷口錯開。
  const eave=2.78+1.43*r()+.79*(style%4===0);
  const span=front===1?.838:front===3?.322:.54;
  const width=front===2?19.03:18.29;
  const close=q===3;
  roof(b,0,h,0,width,14.2,eave,tile,close?2:q===2?1:0,span,
    front===1?C.bronze:value(tile,1.41),close);
  if(front===2&&q){
    // 迎水的屋頂壓兩塊馬頭牆。藍瓦下緣留出灰白色防火帶。
    for(const s of [-1,1]){
      b.block(0,s*7.76,h+.31,0,.59,2.13,11.71,0xc9b997);
      b.block(0,s*7.76,h+1.43,0,.59,1.22,6.64,0xd4ccb4);
      b.block(4,s*7.76,h+2.09,0,.83,.44,7.11,C.black);
    }
  }
  if(q>0) {
    for(const i of [-1,1]) {
      for(const j of [-1,1])b.block(1,i*7.64,h*.5,j*5.66,.52,h,.54,C.red);
    }
    if(front===0||front===3){
      b.block(7,-5,h+2.34,-.4,1.47,5.7,1.73,C.stone);
      b.block(3,-5,h+5.22,-.4,1.82,.57,2.08,C.iron);
      if(close) {
        b.block(7,-5,h+5.65,-.4,1.71,.42,1.93,C.stone);
        b.block(3,-5,h+5.87,-.4,1.27,.09,1.56,C.soot);
        for(const s of [-1,1])b.block(2,-5,h+4.59,s*.846-.4,1.49,.17,.155,C.bronze);
      }
    }
    if(front===1||front===3){
      b.block(1,0,4.13,6.54,13,.23,2.71,C.oiled);
      b.block(6,0,3.82,7.82,13,.69,.14,style%2?C.red:C.oiled);
    }
  }
  if(q>=2){
    for(let j=0;j<5;j++){
      const x=(j-2)*3.5;
      b.block(1,x,h/2,5.94,.36,h,.43,C.red);
      b.block(2,x,h-.91,6.06,.58,.44,.45,C.bronze);
      b.beamOf(1,[x,h-1.52,5.55],[x,h-.13,7.05],.43,C.red);
      if(deck)b.beamOf(1,[x,h-5.21,5.41],[x,h-4.16,7.14],.34,C.cypress);
    }
    if(deck){
      b.block(1,0,h-2.53,7.02,16.37,.19,.14,C.red);
      for(let i=-7;i<=7;i++)b.block(1,i*1.11,h-3.17,7.03,.17,1.22,.17,C.red);
      for(const s of [-1,1])lantern(b,s*6.34,h-1.53,6.83,.83);
    }
    if(style%3===2) {
      b.block(11,4,h+3.22,0,4.38,3.76,4.41,body);
      b.block(1,4,h+5.03,0,4.96,.58,5.14,C.red);
      for(const x of [-2.17,2.17])for(const z of [-2.21,2.21]){
        b.block(1,4+x,h+3.31,z,.366,3.63,.365,C.red);
      }
      roof(b,4,h+5.23,0,6.75,6.91,2.34,tile,close?1:0,.24);
    }
  }
  if(close){
    // 檐下的雙層托木、側壁窗桁與接住雨水的銅檐溝。
    for(let i=0;i<4;i++)b.place(0,0,0,i*pi*.5,()=>{
      const width=i%2?11.47:15.45,z=i%2?7.73:5.74;
      const n=i%2?4:5;
      b.block(1,0,h-.743,z+.314,width+.57,.39,.74,C.oiled);
      b.block(2,0,h-.537,z+.739,width+.49,.179,.131,C.bronze);
      for(let j=0;j<=n;j++){
        const x=width*(j/n-.5);
        if(i!==0)b.block(1,x,h*.53,z+.107,.257,h*.94,.31,C.red);
        b.block(1,x,h-.581,z+.629,.501,.349,1.524,C.red);
        b.block(1,x,h-.344,z+.997,1.352,.271,.61,C.cedar);
        b.beamOf(1,[x,h-1.25,z+.086],[x,h-.39,z+1.22],.224,C.oiled);
      }
      for(let y=3.62;y<h-1.8;y+=3.66) {
        b.block(1,0,y,z+.184,width+.156,.21,.361,C.oiled);
        b.block(1,0,y+.721,z+.21,width+.123,.18,.388,C.cedar);
      }
    });
    if(deck) {
      for(const s of [-1,1]){
        b.block(2,s*6.34,h-.604,6.83,.071,1.093,.078,C.iron);
        b.block(1,s*5.217,1.26,5.847,1.11,2.56,.431,C.cypress);
      }
    } else {
      // 街舖共用木桿。以不同長短的靛藍布簾、銅扣和招幌收尾。
      const indigo=style===3||style===9?0x205765:style===1?C.oiled:0x9b3425;
      b.mode=6;
      b.grid(12,3,(u,v)=>[(u-.5)*12.9,4.82-.733*v+.16*v*v+.067*Math.cos(12*pi*u),5.74+v*2.11],indigo);
      for(let j=0;j<6;j++){
        const x=(j-2.5)*2.13;
        b.block(6,x,3.903,7.863,2.076,.72,.115,indigo);
        b.block(6,x,3.618,7.933,2.074,.081,.044,C.chalk);
      }
      for(const s of [-1,1]){
        b.beamOf(1,[6.34*s,3.224,5.69],[6.34*s,4.087,7.88],.142,C.oiled);
        b.block(2,6.34*s,4.176,7.87,.218,.196,.233,C.brass);
      }
    }
  }
  return b;
}

export function dwellings(world,light,fine,exposure){
  const entries=new Map(),patterns=new Map();
  let count=0;
  function add(x,y,z,a,w,d,height,style,scale,dist){
    // 以實際入鏡的距離分配瓦當和格柵。掠過背面而從未近看的街屋保留較簡的簷線。
    if(dist<512&&exposure)dist=Math.max(dist,exposure(x,y+height*.5,z,null,568)-17);
    const q=dist<168&&fine?3:dist<227&&fine?2:dist<(fine?512:272)?1:0;
    const pattern=style+'-'+q;
    const region=[pattern,Math.floor((x+125)/642),Math.floor((z+21)/642)].join('/');
    if(!entries.has(region))entries.set(region,{pattern,style,q,houses:[]});
    entries.get(region).houses.push([x,y,z,a,w,d,height,scale]);
    count++;
  }
  function finish(){
    const m=new T.Object3D(),windows=new Map();
    for(const {pattern,style,q,houses} of entries.values()){
      if(!patterns.has(pattern))patterns.set(pattern,house(style,q).mesh(light.solid).geometry);
      if(!windows.has(pattern))windows.set(pattern,light.homes(2+style%3,style%4,q));
      const mesh=new T.InstancedMesh(patterns.get(pattern),windows.get(pattern),houses.length);
      mesh.name='民居 '+pattern;
      houses.forEach(([x,y,z,a,w,d,h,scale],i)=>{
        m.position.set(x,y,z);
        m.rotation.y=a;
        m.scale.set(w/16,h/(3.66*(2+style%3)),d/12);
        m.updateMatrix();
        mesh.setMatrixAt(i,m.matrix);
        // 同一巷的木料與瓦色相近，街口隨風化日曬偏暖。
        const patina=.126*Math.sin(.042*x-.068*z)+.067*Math.sin(.401*z+.167*x);
        mesh.setColorAt(i,new T.Color(scale*(1+patina),scale*.963,scale*(.918-.61*patina)));
      });
      mesh.computeBoundingSphere();
      world.add(mesh);
    }
    return count;
  }
  return {add,finish};
}

// 廊柱、飛簷與迴廊共用樓面標高。高階細節只留在觀眾能看見的牌樓和雲港。
export function rail(b,x,y,z,width,k=1,q=1) {
  b.block(1,x,y+1.27*k,z,width,.19*k,.23*k,C.red);
  b.block(1,x,y+.28*k,z,width,.21*k,.25*k,C.cypress);
  const n=Math.ceil(width/(3.3*k));
  for(let j=0;j<=n;j++){
    const f=x+width*(j/n-.5);
    b.block(1,f,y+.77*k,z,.21*k,1.51*k,.22*k,C.scarlet);
    if(q>1)b.block(2,f,y+1.53*k,z,.31*k,.21*k,.31*k,C.brass,.19*k,.19*k);
    if(j===n||q<2)continue;
    const half=width/n*.5;
    b.beamOf(1,[f,y+.79*k,z],[f+half,y+1.23*k,z],.133*k,C.red);
    b.beamOf(1,[f+half,y+1.23*k,z],[f+2*half,y+.79*k,z],.133*k,C.red);
  }
}

export function pavilion(b,y,w,d,h,q=1,paint=C.red,body=C.cloud,open=false) {
  const e=Math.min(2.77,w*.139);
  if(!open){
    b.block(11,0,y+h*.49,0,w-e*2,h*.95,d-e*2,body);
    b.block(1,0,y+h*.36,0,w-e*1.92,h*.13,d-e*1.92,paint);
  }
  b.block(1,0,y+h*.94,0,w+1.84,h*.134,d+1.74,C.cypress);
  b.block(1,0,y+h*.81,0,w+.32,h*.125,d+.34,paint);
  b.block(1,0,y+h*.05,0,w+.72,h*.1,d+.78,paint);
  for(let i=0;i<4;i++){
    const width=i%2?d:w,depth=i%2?w:d;
    b.place(0,y,0,i*pi/2,()=>{
      const amount=Math.max(3,Math.round(width/(q>1?5.96:8.3)));
      const k=Math.min(1.68,h*.114),z=depth*.5-.55*k;
      for(let j=0;j<amount;j++){
        const x=(width-1.1*k)*(j/amount-.5);
        b.block(1,x,.436*h,z,k,h*.843,k,paint);
        if(q>=2) {
          b.block(7,x,.1*h,z,k*1.37,h*.15,k*1.37,C.plinth);
          b.block(2,x,h*.707,z,k*1.3,k*.53,k*1.34,C.brass);
          for(let step=0;step<(q===3?3:1);step++){
            const e=step*.65*k;
            b.block(1,x,h*.78+step*.57*k,z+k*.41+e*.25,2.16*k+e,k*.63,2.3*k+e,C.red);
          }
          if(q===3) {
            for(const s of [-1,1])b.beamOf(1,[x,h*.72,z+.4*k],[x+s*k*1.8,h*.9,z+k*1.21],.52*k,C.oiled);
            if(j%2===1)lantern(b,x,h*.62,z+1.57*k,k*1.39);
          }
        }
      }
      if(q>=2)rail(b,0,h*.088,depth*.5,width,Math.min(1.6,h*.134),q-1);
    });
  }
}

export function pinnacle(b,x,y,z,h,q=1){
  const p=[[.14,0],[.128,.077],[.052,.137],[.039,.28],[.077,.307],[.042,.37],[.031,.64],[.015,.82],[0,1]];
  b.column(2,x,y,z,p.map(([r,v])=>[h*r,v*h]),q>=2?12:7,C.brass);
  for(let k=0;k<(q>1?7:3);k++){
    const a=.38+k*.045,r=.11-h*.0004-k*.007;
    b.column(2,x,y,z,[[r*.46,a-.019],[r,a],[r*.6,a+.015]].map(([u,t])=>[h*u,h*t]),10,C.copper);
  }
  if(q>=2)b.column(5,x,y,z,[[.016,.685],[.048,.719],[.036,.758],[.013,.774]].map(([u,v])=>[u*h,v*h]),9,C.lantern);
}

export function pagoda(b,x,y,z,height,n=5,q=1,variant=0) {
  const tile=[0x285555,0x315c62,0x25383f,0x713421,0x33736b][variant%5];
  const trim=variant===2?C.cedar:C.scarlet;
  const rise=height*.905/(n+.18);
  const radius=height*(.68-.032*n);
  const wide=variant===1?1.36:variant===4?1.19:1;
  b.place(x,y,z,0,()=>{
    b.block(7,0,.28*rise,0,radius*1.23*wide,rise*.61,radius*1.23,C.stone,radius*wide,radius);
    b.block(7,0,.54*rise,0,radius*1.13*wide,rise*.13,radius*1.13,C.plinth);
    let h=.56*rise;
    for(let j=0;j<n;j++){
      const f=j/(n+.58),d=radius*(1-.57*f);
      const w=d*(wide-.65*f*(wide-1));
      const k=(j===n-1?1.18:j===0?1.07:.91)*rise;
      const span=(j===0?1.12:1)*w;
      const grade=q===3&&j!==0&&j!==n-1?2:q;
      pavilion(b,h,w*.79,d*.8,k*.684,grade,trim,j%2?C.oiled:C.chalk,j===n-1&&n>3);
      roof(b,0,h+k*.67,0,span*1.26,d*1.28,k*(j===n-1?.63:.472),tile,grade,j===n-1?.122:.29,
           q>1&&j%2?C.copper:C.brass);
      if(j===0&&q>=2&&height>42){
        roof(b,0,h+k*.421,0,w*1.05,d*1.13,k*.33,C.black,2,.52,C.copper);
      }
      h+=k;
    }
    pinnacle(b,0,h+.22*rise,0,height*.19,q);
  });
}

// 導水線的上游立在調壓井上。背後的雙管通到集水室，前面的扇閘壓住水面。
// x=0、z=0 是明渠的起點，正 Z 為出水方向，y=0 為水線。
export function intake(b,width,depth,large=false) {
  const span=width+5.12,d=large?20:11.6,zc=-d*.342,front=zc+d*.5;
  const level=large?10.4:6.47;
  const n=large?4:2,spacing=width/n;
  const buttress=span*.414;
  if(depth>15){
    b.block(7,0,-(depth+4)*.5,zc,span*.957,depth-3.81,d*.91,C.stone,span*.736,d*.812);
    for(let y=12;y<depth-3;y+=large?22:31){
      const rate=(y-4)/(depth-4);
      b.block(7,0,-y,zc,span*(.796+.224*rate),1.96,d*(.916+.098*rate),C.plinth);
      b.block(2,0,-y+1.136,zc,span*(.799+.224*rate),.44,d*(.929+.098*rate),C.bronze);
    }
  }
  b.block(3,0,-4.98,zc,span,5.36,d+1.21,C.iron);
  b.block(1,0,-2.22,zc,span+1.43,1.83,d+1.94,C.red);
  b.block(7,0,-.87,zc,span,1.39,d+1.36,C.plinth);
  b.block(3,0,level*.328,-d*.384,width+1.64,level*.664,d*.69,C.soot);
  for(let j=0;j<n;j++){
    const x=spacing*(j+.5-.5*n),h=level*.47;
    b.block(3,x,h*.45,.312,spacing-.74,h,1.07,C.iron);
    for(let i=0;i<3;i++)b.block(2,x,1.14+i*.276*h,.926,spacing-.74,.229,.343,C.bronze);
    b.block(1,x,level*.652,.36,spacing-.72,level*.346,1.62,C.red);
    b.block(3,x,level*.668,1.386,.298,level*.477,.367,C.iron);
    b.column(2,x,level*.82,1.394,[[.537,-.44],[.54,.372],[.293,.46]],10,C.copper);
  }
  for(let j=0;j<=n;j++){
    const x=spacing*(j-.5*n);
    b.block(7,x,level*.421,.27,1.28,level*.944,2.97,C.stone);
    b.block(1,x,level*.477,1.823,.846,level*.952,1.074,C.red);
    b.block(2,x,level*.442,1.879,1.193,.705,1.37,C.bronze);
  }
  for(const s of [-1,1]){
    const x=buttress*s;
    const r=large?2.22:1.36;
    b.block(7,s*(width*.5+1),level*.37,zc,2.79,level*.781,d,C.plinth);
    const px=s*span*.484;
    b.column(2,px,0,zc,[[r,-depth],[r,level*.559],[.838*r,level*.654],[0,level*.658]],14,0x427069);
    for(let j=0;j<depth;j+=14.68){
      b.column(2,px,-j,zc,[[r*1.07,-.782],[1.28*r,-.6],[1.28*r,.19],[r,.27]],14,C.bronze);
      b.block(3,x,-j-.23,zc,span*.181,.716,r*1.109,C.iron);
    }
    b.beamOf(1,[x,-13.47,zc],[x,-3.56,front+8.7],1.62,C.cedar);
    b.block(1,x,-3.457,front+4.62,1.36,2.64,10.246,C.cedar);
    b.beamOf(2,[px,level*.506,zc],[x-.165*span*s,level*.506,zc],r*1.69,C.bronze);
    lantern(b,x,level*.806,front+1.932,large?2.3:1.3,large);
  }
  b.block(1,0,level-.664,zc,span+.54,1.62,d+.66,C.cypress);
  b.block(2,0,level-.436,front+.478,span+1.22,.426,.573,C.copper);
  b.place(0,level,zc,0,()=>{
    const h=large?8.2:5.67;
    pavilion(b,0,span-.7,d-.51,h,large?2:1,C.red,large?0xb28361:C.oiled);
    roof(b,0,h,0,span+6.2,d+6,large?7.1:5.23,large?C.black:C.tile,large?2:1,.51,C.copper);
    if(large){
      pavilion(b,h+2,span*.427,d*.571,6.5,1,C.red,C.cloud,true);
      roof(b,0,h+8.4,0,span*.632,d*.967,5.49,C.tile,2,.39,C.brass);
      pinnacle(b,0,h+13.84,0,2.21);
    }
  });
}
