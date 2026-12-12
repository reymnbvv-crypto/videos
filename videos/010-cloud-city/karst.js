import { createPRNG, smoothstep } from '../../engine/core.js';
import { Block, value } from './masonry.js?v=22a1e077d36b';
import { ridges, isles, wards, mills, tide, cataracts } from './layout.js?v=22a1e077d36b';
import { fbm, noise } from './erosion.js?v=22a1e077d36b';

const tau=2*Math.PI;
const clamp=x=>Math.min(1,Math.max(0,x));
// 預留沿岩壁開鑿的機坑。只移動輪緣近旁的頂點，保留兩側的天然走向。
const cuts=mills.map(([x,y,z,r,a],i)=>({x,y,z,r,i,u:Math.sin(a),v:Math.cos(a)}));
function quarry(x,y,z,boxes) {
  for(const c of boxes){
    const u=(x-c.x)*c.v-(z-c.z)*c.u;
    const h=(x-c.x)*c.u+(z-c.z)*c.v;
    const d=Math.hypot(u,y-c.y)-c.r;
    if(h<-25 || h>113 || d>82)continue;
    if(c.i===2||c.i===7){
      const depth=(h+25)*(1-smoothstep(43,82,d));
      x-=c.u*depth; z-=c.v*depth;
      continue;
    }
    if(d>42)continue;
    const inset=(h+25)*(1-smoothstep(6,42,d))*(1-smoothstep(16,68,h));
    // 山嘴從葉輪側面讓開，避免前側的岩層被壓到主軸上。
    const edge=Math.sqrt(Math.max(0,(c.r+18)**2-(y-c.y)**2));
    const cut=Math.max(0,edge-Math.abs(u))*Math.sign(u)*smoothstep(-6,27,h)*(1-smoothstep(76,113,h));
    x+=c.v*cut-c.u*inset; z-=c.u*cut+c.v*inset;
  }
  // 相鄰機坑的緩坡會相交，最後只校正落入機坑內部的頂點。
  if(boxes.length>1)for(const c of boxes){
    const u=(x-c.x)*c.v-(z-c.z)*c.u;
    const h=(x-c.x)*c.u+(z-c.z)*c.v;
    if(Math.abs(h)<15&&Math.hypot(u,y-c.y)<c.r+9){
      x-=c.u*(h+19);z-=c.v*(h+19);
    }
  }
  return [x,y,z];
}

function cliff(b,seed,anchor,slices,rows,base,ratio=1) {
  const [x,h,z,rx,rz,cap]=anchor;
  const salt=seed*19.34;
  const boxes=cuts.filter(c=>Math.hypot(x-c.x,z-c.z)<1.62*Math.max(rx,rz)+c.r+130);
  const rand=createPRNG((seed+401)*9667);
  const tiltX=(rand()-.49)*.28,tiltZ=(rand()-.5)*.31;
  const slope=.62+rand()*.98;
  const spire=rand()**1.6;
  const height=h-base, relief=Math.min(height,(rx+rz)*.37);
  const rock=rand()<.3?0x827967:rand()<.74?0x7a7b72:0x585d54;
  const count=rows+Math.max(4,Math.round(rows*.25));
  const headings=Array.from({length:slices},(_,k)=>{
    const sn=Math.sin(k*tau/slices),cs=Math.cos(k*tau/slices);
    const bulge=.19*fbm(2.08*sn+salt,2.08*cs)+.11*noise(salt+cs*6,7*sn);
    return [sn,cs,bulge];
  });
  const geo=(u,v,i,j)=>{
    const [sn,cs,bulge]=headings[i];
    const along=clamp(j/rows),top=clamp((j-rows)/(count-rows));
    const a=along,bend=Math.sin(a*Math.PI);
    const cliffHead=1-.073*Math.sin(a*13+salt)-.094*noise(a*11,salt);
    // 垂直的節理和近水平的岩層分開決定。峰頂收成有裂縫的林地。
    const width=cap*(1-spire*.61);
    const fan=.38*(1-smoothstep(.055,.43,a))*(.81+.27*bulge);
    const r=(width+fan+(1-width)*(1-Math.pow(a,slope))*(1-.23*bend))*Math.cos(top*1.57079632679);
    const dx=r*sn, dz=r*cs;
    const joint=fbm(salt+sn*6.1+.31*a,cs*6.1+salt+a*.72,4);
    const cleft=-Math.pow(Math.max(0,.82-Math.abs(joint)),2)*.29;
    const vertical=noise(sn*3.4+a*7+salt,cs*4+salt);
    const scaled=along*13+sn*1.13+cs*.68+vertical*.37;
    const stratum=-.036*Math.abs(Math.sin(scaled*3.14159))+.041*noise(scaled,salt);
    const factor=(1+bulge+.104*joint+cleft+stratum)*cliffHead;
    const px=x+rx*(tiltX*(a-.71)+dx*factor);
    const pz=z+rz*(tiltZ*(a-.71)+dz*factor);
    const rough=fbm(.062*px+.016*a*height+salt,pz*.056+.029*height*a,4);
    const crown=fbm(salt+px*.01,pz*.012,5);
    const upland=seed===20?.071:seed<39?.57:seed<300?.324:.408;
    const weather=fbm(.019*px-salt,.021*pz+.041*height*a,3);
    const slab=.018*weather+.022*rough;
    const crest=(.36*crown+.101*rough+.17*weather)*upland;
    const topIrregularity=smoothstep(.59,1.,a)*crest;
    const py=base+height*a+relief*(.129*crown+.034*rough+topIrregularity-(.16+spire*.49)*Math.pow(1-top,1.85)*a);
    const bench=Math.sin((scaled+weather*.47)*tau);
    const chip=.48*rough+.64*weather+.47*bench+.22*joint;
    const offset=chip*Math.min(8.9,relief*.085)*(1-top)*ratio;
    return quarry(px+sn*offset,py+slab*relief,pz+cs*offset,boxes);
  };
  const palette=(u,v,p,i,j)=>{
    const [px,y,pz]=p;
    const plant=smoothstep(.2,.9,fbm(px*.017+salt,pz*.014-y*.005,3)+.45);
    const moist=(.55+smoothstep(tide,tide+225,y)*.45);
    const brightness=moist*(.75+.43*noise(.02*px+.018*pz,y*.01)+.21*noise(.07*px,.051*y)+.16*rand());
    if(j>=rows) return value(plant>.5?0x36543c:0x55583d,brightness);
    return value(plant>.94?0x385044:rock,brightness);
  };
  const first=b.xyz.length;
  b.grid(slices,count,geo,palette,false,true);
  // 收斂孤立的尖角，讓兩側岩層連續。保留山嘴和平台，不把峭壁磨成圓錐。
  const stride=slices*3;
  for(let pass=0;pass<2;pass++) {
    const xyz=b.xyz.slice(first);
    for(let j=1;j<count;j++)for(let i=0;i<stride;i++){
      const v=stride*j+i;
      const pair=xyz[v-stride]+xyz[v+stride];
      const edge=xyz[i<3?v-3+stride:v-3]+xyz[i>=stride-3?v+3-stride:v+3];
      b.xyz[first+v]=xyz[v]*.56+.11*(pair+edge);
    }
  }
}

const streams=cataracts.map(([x,y,z,w,a,v])=>({x,y,z,w,v,s:Math.sin(a),c:Math.cos(a)}));
export function roomForTree(x,y,z,size) {
  for(const q of streams){
    if(y>q.y+1.8||Math.abs(x-q.x)>153||Math.abs(z-q.z)>153)continue;
    const t=Math.sqrt(2*Math.max(0,q.y-y)/9.81);
    const depth=t*q.v/(1+.052*t);
    const dz=(x-q.x)*q.s+(z-q.z)*q.c-depth;
    const dx=(x-q.x)*q.c-(z-q.z)*q.s;
    if(Math.abs(dz)<.74*size+9+Math.min(14,q.w*.4)&&Math.abs(dx)<q.w*(.55+.023*t)+size*.52+2)return false;
  }
  for(const c of cuts){
    if(Math.abs((x-c.x)*c.u+(z-c.z)*c.v)>size+c.r*.23)continue;
    if(Math.hypot((x-c.x)*c.v-(z-c.z)*c.u,y-c.y)<c.r+1.37*size+3)return false;
  }
  return true;
}

export function stoneForest(root,lighting,fine) {
  const parcels=[];
  function add(anchor,key,minor=false) {
    const b=new Block();
    const [x,y,z,rx,rz,cap]=anchor;
    const near=key<15||key===17||key===18;
    const far=key>=39&&!minor;
    const segments=minor?48:far?(key<75?39:22):near?126:69;
    const rows=minor?25:far?(key<75?28:15):near?74:44;
    const q=fine?1:.62;
    const rand=createPRNG(6431+key);
    cliff(b,key,anchor,Math.floor(segments*q),Math.floor(rows*q),-126);
    if(!far){
      const n=minor?4:near?10:7;
      for(let j=0;j<n;j++){
        const a=tau*(j+rand()*.65)/n, k=.34+rand()*.43;
        const r=.13+.26*rand();
        const hcap=Math.min(.95,1.1-k*.66+.18*rand());
        const seg=minor?15:near?30:22;
        cliff(b,key*1000+j+147,[x+rx*Math.sin(a)*k,y*hcap,z+rz*Math.cos(a)*k,
          rx*r,rz*r,.27+.48*rand()],Math.floor(q*seg),Math.floor(q*seg*.87),-102,.62);
      }
    }
    const mesh=b.mesh(lighting.rock);
    mesh.name='峰 '+key;
    root.add(mesh);
    if(!far) parcels.push({mesh,key,anchor});
  }
  ridges.forEach((p,index)=>add(p,index));
  for (let i=0;i<wards.length;i++){
    const [x,z,h,rx,rz]=wards[i];
    add([x,h-8,z,rx*1.04,rz*1.04,.22],300+i,true);
  }
  for (let i=0;i<isles.length;i++) {
    const [x,y,z,r,h]=isles[i];
    const b=new Block();
    const rand=createPRNG(770+i);
    // 風蝕之後的錐形岩根，朝下逐漸分岔。
    for(let j=0;j<11;j++){
      const a=tau*j/11;
      const d=j===0?0:r*(.36+rand()*.58), len=j===0?h:h*(.21+rand()*.58);
      const radius=j===0?r:r*(.17+rand()*.28);
      const cx=x+d*Math.sin(a),cz=z+d*Math.cos(a);
      b.grid(33,22,(u,v)=>{
        const edge=Math.max(0,1-Math.max(0,(v-.85)/.15)**2);
        const sn=Math.sin(tau*u),cs=Math.cos(tau*u);
        const rr=radius*(.03+v**1.38)*edge*(1+.22*fbm(sn*2.81+v,cs*2+.5*v));
        return [cx+rr*sn, y+len*(v-1)+radius*.11*fbm(sn*3,cs*4),cz+rr*cs];
      },(u,v)=>value(v>.93?0x465630:0x686e6a,.39+.45*v+.21*rand()),false,true);
    }
    const mesh=b.mesh(lighting.rock);
    root.add(mesh);parcels.push({mesh,key:400+i,anchor:[x,y,z,r,r,1]});
  }
  return parcels;
}
