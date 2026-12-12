// 比例分鏡也用實際的透視相機。刻意省略細部，先讀輪廓、遠近、遮擋與飛行方向。
import { THREE as T, createThreeLayer } from '../../engine/three.js';
import { createPRNG } from '../../engine/core.js';
import { Block, value } from './masonry.js?v=5b0028bcc2bb';
import { pilot } from './flight.js?v=5b0028bcc2bb';
import { ridges, wards, mills, lift, cageHeight, viaduct, isles, fleet, voyage, tide, cataracts } from './layout.js?v=5b0028bcc2bb';

const red=0xca5832, ink=0x21404a, copper=0xc3945e, stone=0x977e6b;
const tau=Math.PI*2;
function summit(b,x,y,z,rx,rz,width,seed) {
  const rand=createPRNG(seed+143);
  const r=Array.from({length:13},()=>.88+rand()*.24);
  const levels=[[-105,1],[y*.4,.8+width*.24],[y*.88,width*1.18],[y,width],[y+.1,0]];
  b.grid(13,4,(u,v,i,j)=>{
    const [h,k]=levels[j],a=u*tau;
    return [x+rx*k*r[i]*Math.sin(a),h+(.5-rand())*Math.min(42,y*.1),z+rz*k*r[i]*Math.cos(a)];
  },(u,v)=>value(v>.72?0x4e8072:0x506570,.57+v*.62),false,true);
}
function ward(b,x,z,h,rx,rz,levels,height,palette) {
  const rand=createPRNG(30373+z);
  const tint=[0xe0bb92,0xdc9b7b,0x999488][palette];
  for(let j=0;j<levels;j++) {
    const r=1-.83*j/levels,y=h-(h+28)*(1-j/levels), step=(h+28)/levels;
    b.turn(x,0,z,[[r*rx,y-28],[r*rx,y+step],[0,y+step]],18,stone,0,rz/rx);
    const n=Math.floor(tau*r*(rx+rz)/70);
    for(let i=0;i<n;i++) {
      const a=tau*i/n, u=x+rx*r*.95*Math.sin(a),v=z+rz*r*.95*Math.cos(a);
      const w=12+rand()*17,d=13+rand()*11,f=10+rand()*15;
      b.box(u,y+step+f*.5,v,w,f,d,tint,a);
      b.box(u,y+step+f+2,v,w+5,6,d+4,ink,a,w*.65,2);
    }
  }
  tower(b,x,h,z,height);
}
function tower(b,x,y,z,h) {
  for(let i=0;i<5;i++) {
    const w=h*(.47-.053*i);
    b.box(x,y+h*.082,z,w*.7,h*.17,w*.7,red);
    b.box(x,y+h*.175,z,w,h*.083,w,ink,0,w*.45,w*.45);
    y+=.17*h;
  }
  b.box(x,y+h*.07,z,h*.024,h*.2,h*.024,copper);
}
function arch(b) {
  const {x,z,span:w,rise,cap,base}=viaduct;
  for(let k=-4;k<=4;k++) {
    const cx=x+k*w;
    b.box(cx-w*.5,(base-83)*.5,z,23,base+83,32,stone,0,15,25);
    for(let j=0;j<12;j++) {
      const section=(l,side,top=false)=>{
        const a=Math.PI*l/12;
        return [cx+(w-14)*.5*Math.cos(a),top?cap:base+rise*Math.sin(a),z+side*13];
      };
      for(const side of [-1,1]) b.quad(section(j,side),section(j+1,side),section(j+1,side,true),section(j,side,true),stone);
      b.quad(section(j,1),section(j,-1),section(j+1,-1),section(j+1,1),ink);
    }
    b.box(cx,cap+2,z,w,5,30,red);
    b.box(cx,cap+5,z,w,1,26,0xb4e8d5);
    tower(b,cx-w/2,cap,z,33);
  }
}
export function blockout(root) {
  const material=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide,flatShading:true});
  const add=(b,x=0,y=0,z=0,angle=0)=>{
    const m=b.mesh(material); m.position.set(x,y,z); m.rotation.y=angle;
    root.add(m);return m;
  };
  for(const [i,ridge] of ridges.entries()) {
    const b=new Block(); summit(b,...ridge,i); add(b);
  }
  const terrain=new Block();
  terrain.box(0,tide-1,0,20000,2,20000,0x4e99a0);
  arch(terrain);
  for(const [x,h,z,w,a] of cataracts) terrain.box(x,(h+tide)/2,z,w,h-tide,6,0xbae4e4,a);
  for(const [x,y,z,r,d] of isles) {
    terrain.turn(x,y,z,[[0,-d],[.28*r,-d*.55],[r,-.2*d],[r,0],[0,0]],11,0x69786e);
    tower(terrain,x,y,z,r*.83);
  }
  // 空港棧橋與釋放纜索的兩座吊臂。
  terrain.box(334,282,-1380,62,11,297,stone);
  for (let k=0;k<6;k++) {
    const z=-1257-48*k;
    terrain.box(334,112,z,14,331,16,ink);
    terrain.box(318,310,z,6,52,6,red);
    terrain.beam([318,331,z],[303,342,z],3,3,copper);
  }
  const [lx,lz,lh]=lift;
  terrain.box(lx,(lh+tide)/2,lz,14,lh-tide,13,red);
  terrain.beam([lx,lh-11,lz],[310,lh-11,lz],11,21,ink);
  tower(terrain,lx,lh,lz,42);
  add(terrain);
  for(const entry of wards) { const b=new Block(); ward(b,...entry);add(b); }
  const wheels=mills.map(([x,y,z,r,a])=>{
    const b=new Block();
    for(let i=0;i<24;i++){
      const u=tau*i/24, p=j=>[r*Math.cos(u+j*tau/24),r*Math.sin(u+j*tau/24),0];
      b.beam([0,0,0],p(0),r*.044,r*.14,red);
      b.beam(p(0),p(1),r*.089,r*.21,copper);
    }
    b.beam([0,0,-.65*r],[0,0,.22*r],r*.21,r*.21,ink);
    return add(b,x,y,z,a);
  });
  const ships=fleet.map((row)=>{
    const b=new Block(),l=row[5];
    b.grid(12,12,(u,v)=>{
      const r=l*.149*Math.sin(v*Math.PI);
      return [r*Math.sin(u*tau),r*Math.cos(u*tau),l*.5*Math.cos(v*Math.PI)];
    },(u,v)=>v<.14||v>.81||u<.18||u>.82?red:0xefd0a5,false,true);
    b.box(0,-.185*l,0,l*.12,l*.093,l*.52,ink);
    b.box(0,.085*l,l*.38,.01*l,.25*l,.14*l,red);
    return add(b);
  });
  const cage=new Block();
  cage.box(0,0,0,11,14,10,copper);
  cage.box(0,6,0,13,2,12,ink);
  const hoist=add(cage,lx-8,215,lz+9,lift[3]);
  return t=>{
    hoist.position.y=cageHeight(t)+6;
    wheels.forEach((w,i)=>w.rotation.z=t*mills[i][5]);
    ships.forEach((ship,i)=>{
      const [x,y,z,a]=voyage(i,t);
      ship.position.set(x,y,z);ship.rotation.y=a;
    });
  };
}

export function makeBoard(scene) {
  const root=new T.Group();scene.add(root);
  const ambient=new T.HemisphereLight(0xfff5e3,0x7699b3,1.61);
  const sun=new T.DirectionalLight(0xffe3ae,2.84);
  sun.position.set(710,910,421);
  root.add(sun,ambient);
  const move=blockout(root);
  const fog=new T.FogExp2(0xbcd3d5,.001);
  const sky=new T.Color(0xc7dee2);
  return {root,paint(t,camera){
    scene.background=sky;scene.fog=fog;move(t);
    return pilot(camera,t);
  }};
}
export function setup(env) {
  const layer=createThreeLayer(env,{near:.48,far:11300,exposure:1.12});
  return {layer,board:makeBoard(layer.scene)};
}
export function render(ctx,t,env,{layer,board}) {
  board.paint(t,layer.camera);layer.draw(ctx);
}
