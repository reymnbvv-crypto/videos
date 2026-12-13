import { createPRNG, smoothstep } from '../../engine/core.js';
import { clearMeridian } from './meridian.js?v=56b5e6153531';
import { fold, watershed } from './ranges.js?v=56b5e6153531';
import { Block, value } from './masonry.js?v=56b5e6153531';
import { ridges, wards, mills, tide, cataracts, sluices, fleet, voyage } from './layout.js?v=56b5e6153531';
import { fbm, noise } from './erosion.js?v=56b5e6153531';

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
const channels=sluices.map(([x,y,z,a,w,length])=>({x,y,z,w,length,s:Math.sin(a),c:Math.cos(a)}));
// 依各艇的出航位置和航向預留一條安全帶，包含艙底、尾翼及葉尖的伸展範圍。
const routes=fleet.map(([,y,,a,speed,len],i)=>{
  const [x,,z]=voyage(i,0);
  return {x,y,z,c:Math.cos(a),s:Math.sin(a),k:len/150,d:speed*54};
});
export function roomForTree(x,y,z,size) {
  if(!clearMeridian(x,y,z,size))return false;
  for(const r of routes){
    if(y+1.46*size<r.y-46*r.k||y-.83*size>r.y+41*r.k)continue;
    if(Math.abs((x-r.x)*r.c+(z-r.z)*r.s)>41*r.k+1.23*size)continue;
    const along=(z-r.z)*r.c-(x-r.x)*r.s;
    if(along>=-75*r.k-r.d-1.23*size&&along<=79*r.k+1.23*size)return false;
  }
  for(const q of channels){
    if(y>q.y+14||Math.abs(x-q.x)>q.length+71||Math.abs(z-q.z)>q.length+71)continue;
    const along=(x-q.x)*q.s+(z-q.z)*q.c;
    const across=Math.abs((x-q.x)*q.c-(z-q.z)*q.s);
    if(along<5&&along> -q.length-size&&across<q.w*.5+size&&y+1.4*size>q.y-14)return false;
    const t=Math.sqrt(2*Math.max(0,q.y-y)/9.81);
    if(Math.abs(along-9.63*t/(1+.052*t))<size+11&&across<q.w*(.61+.025*t)+size)return false;
  }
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

// 峽口的落水在岩壁留下凹槽。沿水流切出局部通道，不去除更遠的前景山頭。
const ravines=new Map([[8,[[0,22,245]]],[9,[[14,17,308]]],[13,[[1,17,145]]],[14,[[3,28,185]]],[19,[[11,19,175]]],[36,[[12,23,141]]]]);
function erode(b,key){
  if(!ravines.has(key))return;
  for(const [id,start,end] of ravines.get(key)){
    const q=streams[id];
    for(let k=0;k<b.xyz.length;k+=3){
      const x=b.xyz[k]-q.x,z=b.xyz[k+2]-q.z,d=q.y-b.xyz[k+1];
      if(d<start-8||d>end+38)continue;
      const t=Math.sqrt(2*d/9.81);
      const dx=x*q.c-z*q.s,dz=x*q.s+z*q.c-q.v*t/(1+.052*t);
      if(dz<-9||dz>56||Math.abs(dx)>1.62*q.w)continue;
      const edge=.534*q.w+.066*d+1.42*noise(.19*x,.11*d);
      const along=smoothstep(start-8,start+7,d)*(1-smoothstep(end,end+38,d));
      const across=1-smoothstep(edge,edge+Math.max(14,q.w*.73),Math.abs(dx));
      const deep=Math.max(0,dz+5.9+2.91*noise(dx*.154,d*.16));
      const push=along*across*(1-smoothstep(36,56,dz))*deep;
      b.xyz[k]-=q.s*push;b.xyz[k+2]-=q.c*push;
    }
  }
}

// 水門西側兩段外露的岩臺沿斜層剝落，坡頂和豎直節理共用走向。
function ledges(b,key){
  const first=key===13;
  const x0=first?-96:-51,z0=first?-79:-885;
  const radius=first?56:124,base=first?126:198,scale=first?1:2.34;
  for(let i=0;i<b.xyz.length;i+=3){
    const x=b.xyz[i],y=b.xyz[i+1],z=b.xyz[i+2];
    const k=smoothstep(base,base+89*scale,y)*(1-smoothstep(.46,1,Math.hypot(x-x0,z-z0)/radius));
    if(k<.0001)continue;
    const u=(x-x0)/scale,v=(z-z0)/scale,h=(y-base)/scale;
    const face=fbm(u*.123+v*.057+h*.003,v*.16-h*.0047,3);
    const slit=1-Math.min(1,Math.abs(noise(.271*u-.071*v,-.157*v+.011*h))*6.5);
    const tier=noise(.19*h+.021*u,(u+v)*.083);
    const fault=fbm(.071*u,.072*v+key,4);
    const lift=first?-.286*u:-.151*u-.22*v;
    const depth=face*3.53+1.67*tier-1.79*slit;
    b.xyz[i]+=scale*k*(depth+.031*h);
    b.xyz[i+1]+=scale*k*(lift+5.31*face+8.44*fault-2.013*slit);
    b.xyz[i+2]+=scale*k*(depth*.751+1.91*fault-.017*h);
  }
}

// 霧滴在岩壁上形成深色水痕。沿著水幕拋物線算出接近濺水帶的程度，保存在岩石的頂點上。
// 同一個欄位在建築用於材質編號，岩壁只使用 0–1 的濕度，不增加頂點大小。
function sprayZone(b,[x,,z,rx,rz]){
  const sources=streams.filter(q=>Math.hypot(q.x-x,q.z-z)<Math.max(rx,rz)*1.8+174);
  if(!sources.length)return;
  for(let i=0;i<b.mat.length;i++){
    const px=b.xyz[i*3],y=b.xyz[i*3+1],pz=b.xyz[i*3+2];
    for(const q of sources){
      const drop=q.y-y,dx=px-q.x,dz=pz-q.z;
      if(drop<-18||Math.abs(dx)>176||Math.abs(dz)>176)continue;
      const side=(dx*q.c-dz*q.s)/q.w;
      if(Math.abs(side)>1.46)continue;
      const t=Math.sqrt(Math.max(0,drop)/4.905);
      const reach=q.v*t/(1+.052*t);
      const f=(dx*q.s+dz*q.c-reach)/(18+q.w*.487+.154*t*t);
      const d=side*side+f*f+Math.min(0,drop)**2/193;
      b.mat[i]=Math.max(b.mat[i],1-smoothstep(.16,1.96,d));
    }
  }
}

// 接水的崖唇上高下窄。出水口藏在裂縫裡，讓泉水離岸時能看見潮濕的岸邊。
function lip(q,id,fine){
  const b=new Block(),r=createPRNG(746219+id);
  for(let j=-2;j<3;j++){
    const k=Math.abs(j);
    const dx=q.w*j*.319,span=q.w*(k===2?.398:.492);
    const depth=Math.max(31,Math.min(69,q.w*1.59))+(k===2?13:0);
    const rise=.152*depth+3.1+k*k*1.25+1.09*r();
    b.grid(fine?33:21,fine?18:10,(u,v)=>{
      const sn=Math.sin(tau*u),cs=Math.cos(tau*u);
      const grain=fbm(sn*2.2+j+v*.59,cs*2.1+v*.318);
      const t=smoothstep(0,.72,v)*(1-smoothstep(.81,1.,v));
      const factor=1+.14*grain+.09*fbm(cs*6+v,j+sn*7);
      const across=dx+span*sn*t*factor;
      const along=-depth*.585+(depth*.755+2.*k)*cs*t*factor;
      const forward=along>0?Math.min(4.3+.067*q.w,along):along;
      const py=rise+depth*(.66*(v-1)+.016*grain+.02*cs);
      return [q.x+q.c*across+q.s*forward,q.y+py,q.z-q.s*across+q.c*forward];
    },(u,v)=>value(v>.86?0x335134:0x505954,.86+.32*r()),false,true);
  }
  // 濕潤的薄岩床連接各塊石頭。中心沒入瀑口，外緣比水幕寬，底部向山壁退縮。
  const depth=Math.max(31,Math.min(69,q.w*1.59));
  b.grid(fine?43:26,fine?22:14,(u,v)=>{
    const rad=tau*u,sn=Math.sin(rad),cs=Math.cos(rad);
    const side=Math.sign(sn)*Math.abs(sn)**.542;
    const along=Math.sign(cs)*Math.abs(cs)**.532;
    const radius=smoothstep(0,.55,v)*(1-smoothstep(.87,1.,v));
    const variation=noise(sn*3.7+id*7+v*.187,cs*2.19);
    const x=side*.733*q.w*radius;
    const f=depth*(.566*along*radius-.513)+.48*variation;
    const h=(v-.777)*depth*.602+.418*variation;
    return [q.x+x*q.c+q.s*f,q.y+h,q.z-x*q.s+q.c*f];
  },(u,v)=>value(0x354340,.719+.357*r()),false,true);
  return b;
}

// 從可見的陡壁取樣。稜角靠跨越數層岩理的石肋和短岩棚形成，抽樣面本身仍留在背後。
function crags(b,key,anchor,far,faces,shelf=false) {
  const [cx,cy,cz,rx,rz]=anchor,rand=createPRNG(3907+key+(shelf?7877:0));
  const remote=far||Math.hypot(cx,cz-Math.max(-1490,Math.min(396,cz)))>987;
  const size=shelf?(key===13?.625:1.073):far?3.26:remote?2.11:Math.min(1.68,.46+Math.max(rx,rz)*.0041);
  const spacing=size*size*(shelf?159:far?318:627);
  const yLow=far?204:remote?99:34;
  const yHigh=key===20?130:1140;
  for(let i=0;i<faces;i+=3){
    const j=3*b.index[i],k=3*b.index[i+1],l=3*b.index[i+2],a=b.xyz;
    const x=a[j],y=a[j+1],z=a[j+2];
    if(y<yLow||y>yHigh)continue;
    if(shelf&&(key===13?y<96||Math.hypot(x+96,z+79)>86:y<148||Math.hypot(x+51,z+885)>129))continue;
    const ax=a[k]-x,ay=a[k+1]-y,az=a[k+2]-z,bx=a[l]-x,by=a[l+1]-y,bz=a[l+2]-z;
    const dx=ay*bz-az*by,dy=az*bx-ax*bz,dz=ax*by-ay*bx;
    const length=Math.hypot(dx,dz);
    if(length<.001||Math.abs(dy)>.964*length)continue;
    const nx=dx/length,nz=dz/length;
    if((x-cx)*nx+(z-cz)*nz<-.13*rx)continue;
    if(x*nx+(z-Math.min(324,Math.max(-1592,z)))*nz>size*109)continue;
    const threshold=(length*.5)/spacing;
    if(rand()>threshold)continue;
    const climate=fbm(.019*x+.012*y,.032*z+.002*x,3);
    if(climate<-.247)continue;
    const u=.125+.473*rand(),v=.15+.72*(1-u)*rand();
    const px=x+ax*u+bx*v,py=y+ay*u+by*v,pz=z+az*u+bz*v;
    const w=size*(1.65+rand()**1.21*6.73);
    const ledge=rand()<.296;
    const h=ledge?w*(.318+.29*rand()):w*(1.84+3.46*rand());
    if(!roomForTree(px,py,pz,Math.max(1.09*w,h*.63)))continue;
    const r=w*(.55+.54*rand()),shape=.49+rand()*.29;
    const sn=x=>Math.sign(x)*Math.abs(x)**shape;
    const lean=Math.max(-.22,Math.min(.22,-dy/length))+.131*(rand()-.5);
    const yaw=.43*(rand()-.5),tilt=w*(.13+.49*rand());
    const extent=.22+.27*rand(), drift=rand()-.5;
    const floor=rand()*.36,lichens=climate>.327;
    const n=far?9:7;
    const pigment=b.rgb.slice(j,j+3);
    const flanks=Array.from({length:n},(_,s)=>{
      const a=tau*(s+rand()*.55)/n+yaw;
      return [sn(Math.sin(a))*(.74+rand()*.46),sn(Math.cos(a))*(.79+rand()*.41),rand()-.52];
    });
    const facet=.59+rand()*.55;
    b.grid(n,5,(u,v,i,j)=>{
      const [a,c,p]=flanks[i],seam=p+.523*c-.29*a;
      const level=[-1.,-.71-floor,-.146,.36,.85,1][j];
      const high=h*level+(j>0&&j<5?seam*.091*h+tilt*a:0);
      const width=[0,.61,1,.91,.711,0][j]*(1+rand()*.22);
      const out=r*(width*c-extent-.447*level**2)+lean*high;
      const side=w*(width*a+drift*level);
      return [px+nx*out+nz*side,py+high,pz+nz*out-nx*side];
    },(u,v,q,i,j)=>{
      const side=flanks[i][1];
      const tone=facet*(.541+.31*v+.25*side+.271*rand());
      return value(j===5&&lichens?0x445837:pigment,tone);
    },false,true);
  }
}

export function stoneForest(root,lighting,fine) {
  const parcels=[];
  function add(anchor,key,minor=false) {
    const b=new Block();
    const [x,y,z,rx,rz]=anchor;
    const near=key<15;
    const far=key>=39&&!minor;
    const ranges=key>=62&&key<=68;
    const split=far||key>=221&&key<240||[6,17,18,22,24,25,30,32,33,35,37,38].includes(key);
    if(split)fold(b,anchor,key,fine,far);
    else {
      const segments=minor?48:near?126:69,rows=minor?25:near?74:44;
      const q=fine?1:.62;
      const rand=createPRNG(6431+key);
      cliff(b,key,anchor,Math.floor(segments*q),Math.floor(rows*q),-126);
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
    if(key===13||key===21)ledges(b,key);
    erode(b,key);
    if(fine&&!minor&&(key>=6&&!far||ranges)){
      const faces=b.index.length;
      crags(b,key,anchor,far,faces);
      if(key===13||key===21)crags(b,key,anchor,false,faces,true);
    }
    if(!far)sprayZone(b,anchor);
    const mesh=b.mesh(lighting.rock);
    mesh.name='峰 '+key;
    root.add(mesh);
    if(!far||ranges) parcels.push({mesh,key,anchor});
  }
  ridges.forEach((p,index)=>add(p,index));
  watershed(root,lighting.rock,fine);
  // 峽口兩岸露出的石骨，接續主峰與階梯城。給每座岩丘獨立的地貌與植群種子。
  const outcrops=[
    [781,354,-969,87,76,.48],[1026,501,-972,99,136,.27],
    [916,407,-1551,112,117,.57],[862,389,-1708,121,104,.46],[1004,448,-1473,97,111,.36],
    [-611,481,-2849,146,144,.38],[-530,368,-2677,68,135,.35],[-407,426,-2821,95,130,.37],
    [-164,511,-2811,119,163,.54],[-31,377,-2609,89,147,.55],
    [203,316,-2563,113,87,.34],[311,416,-2627,117,134,.37],
  ];
  outcrops.forEach((p,i)=>add(p,209+i,true));
  for (let i=0;i<wards.length;i++){
    const [x,z,h,rx,rz]=wards[i];
    add([x,h-8,z,rx*1.04,rz*1.04,.22],300+i,true);
  }
  // 兩級石台和支峰托起正對晨光的瀑口，在瀑後抬高一側分水嶺。
  const shoulders=[
    [-706,423,145,149,143,.39],[-566,291,228,89,83,.33],[-609,306,69,81,109,.29],
    [-248,364,-129,96,101,.37],[-312,319,-84,115,121,.47],[-147,276,-177,78,73,.36],
  ];
  shoulders.forEach((p,i)=>add(p,221+i,true));
  // 上游三條斷層延伸到瀑口。第十二號瀑與主峰之間的山脊低於水源，另建一段外凸支脈。
  for(const [i,depth,width,rise] of [[7,87,74,35],[11,52,46,22],[12,123,121,56]]){
    const q=streams[i],key=241+i;
    const x=q.x-q.s*depth*.49,z=q.z-q.c*depth*.49;
    const anchor=[x,q.y+rise,z,width,depth,.47];
    const b=new Block();
    cliff(b,key,anchor,fine?79:47,fine?61:32,-106);
    sprayZone(b,anchor);
    const mesh=b.mesh(lighting.rock);
    mesh.name='瀑壁 '+i;root.add(mesh);
    parcels.push({mesh,key,anchor});
  }
  for(const i of [0,2,3,4,6,7,9,11,12,14]){
    const b=lip(streams[i],i,fine),q=streams[i];
    sprayZone(b,[q.x,q.y,q.z,q.w*1.5,q.w*2]);
    const mesh=b.mesh(lighting.rock);mesh.name='泉口 '+i;root.add(mesh);
    parcels.push({mesh,key:170+i,anchor:[q.x,q.y,q.z,q.w*1.5,q.w*2,1]});
  }
  return parcels;
}
