// 山城沿等高線生長。每個街坊保留下層的擋土牆、外廊、街屋與上層的殿堂，並讓出轉輪的機坑。
import { THREE as T } from '../../engine/three.js';
import { createPRNG } from '../../engine/core.js';
import { routePoint } from './flight.js?v=11a2655e4e88';
import { fbm, noise } from './erosion.js?v=11a2655e4e88';
import { mills, tide, wards, viaduct, lift } from './layout.js?v=11a2655e4e88';
import { Shop, colors as C, roof, pavilion, dwellings, pagoda, pinnacle, rail, lantern } from './architecture.js?v=11a2655e4e88';
import { arcades, prospects, shopfronts } from './streets.js?v=11a2655e4e88';
import { highlands } from './highlands.js?v=11a2655e4e88';
import { value } from './masonry.js?v=11a2655e4e88';
import { dial } from './aqueduct.js?v=11a2655e4e88';

const tau=Math.PI*2,pi=Math.PI;
const path=Array.from({length:109},(_,i)=>routePoint(i*.5));
const exposure=prospects(path);
function fromPath(x,y,z) {
  let best=Infinity;
  for(const p of path)best=Math.min(best,(p.x-x)**2+(p.y-y)**2+(p.z-z)**2);
  return Math.sqrt(best);
}
function conflict(x,z,y,top,r) {
  for(const [mx,my,mz,R,a] of mills) {
    const c=Math.cos(a),s=Math.sin(a);
    const v=(x-mx)*s+(z-mz)*c;
    if(v<-.29*R-r||v>1.3*R+r)continue;
    const u=(x-mx)*c-(z-mz)*s;
    if(Math.abs(u)>R+r+4)continue;
    const dy=Math.max(0,y-my,my-top);
    if(Math.hypot(u,dy)<R+r+8)return true;
  }
  if(Math.hypot(x-lift[0],z-lift[1])<r+15)return true;
  if(Math.abs(z-viaduct.z)<r+17&&x>-181&&x<322&&y<145&&top>67)return true;
  if(z<-1200&&z>-1550&&x>223-r&&x<311+r&&top>271)return true;
  return false;
}

function limit(x,z,skip){
  let high=-100;
  for(let i=0;i<wards.length;i++){
    if(i===skip)continue;
    const [u,v,h,rx,rz]=wards[i];
    const f=Math.hypot((x-u)/rx,(z-v)/rz);
    if(f<1.05)high=Math.max(high,Math.min(h,(1.06-f)*1.069*h));
  }
  return high;
}

function quay(b,w,h,z,q) {
  const floor=9-h,deck=z+3.7;
  const H=Math.max(14,h-19);
  const n=Math.max(2,Math.floor(w/6.33));
  const level=floor+H*.57;
  // 下層是可通行的棧道，間隔開著用於收貨的雙扇排門。
  for(const y of [floor,level]){
    b.block(7,0,y-.86,deck,w*1.057,1.21,7.73,C.stone);
    b.block(1,0,y,deck,w*1.131,.56,8.22,C.oiled);
    b.block(2,0,y-.33,deck+4.1,w*1.13,.44,.26,C.bronze);
  }
  b.block(10,0,floor+.492*H,z+.36,w*.87,.96*H,1.37,C.oiled);
  b.block(1,0,floor+8,z+1.46,w*.82,14.15,.62,C.cypress);
  b.block(1,0,floor+14.85,z+2.05,w*.89,.56,2.82,C.red);
  b.block(4,0,level+4.71,z+2.24,w*1.041,2.01,6.34,C.tile,w*.93,2.71);
  for(let i=0;i<=n;i++){
    const x=w*(i/n-.5);
    b.block(1,x,floor+H*.43,z+1.76,.83,H*.957,1.13,C.cedar);
    b.block(1,x,floor+H*.281,deck+2.71,.82,H*.591,.92,C.red);
    b.block(3,x,level-.36,deck+2.67,1.25,1.63,1.31,C.iron);
    b.beamOf(1,[x,level-6,deck+2.71],[x,level-.32,deck-1.26],.49,C.oiled);
    if(q===2){
      b.block(1,x,floor-2,deck+4.32,.74,6.97,.74,C.soot);
      b.block(2,x,floor+1.32,deck+4.32,.87,.49,.85,C.brass);
      b.block(1,x,level+2.5,deck,.54,4.73,.54,C.red);
      if(i%2===0)lantern(b,x,level+3.27,deck+.62,1.26);
    }
  }
  if(q===2){
    rail(b,0,level+.21,deck+3.62,w,1.28,1);
    for(let i=0;i<4;i++){
      const x=-w*.33+Math.sin(i*2.3)*2.99;
      b.block(1,x,floor+1.09,deck+Math.cos(i)*1.84,2.51,1.84,1.89,C.oiled);
      b.block(3,x,floor+1.11,deck+Math.cos(i)*1.84,.21,1.93,1.97,C.iron);
    }
    for(const s of [-1,1])b.beamOf(1,[s*w*.5,floor+.21,deck+3.47],[s*w*.235,level-1.14,deck+3.47],.68,C.cypress);
  }
}

// 讓相鄰地塊以柱廊和木架銜接。水岸的機房有高樁和深色的船塢門洞。
function footing(b,w,h,d,q,waterfront,r) {
  const tone=value(C.stone,.69+.48*r()),z=.5*d;
  b.block(7,0,-h*.5-.48,0,w,h,d,tone,w*.983,d*.971);
  b.block(7,0,-1.36,0,w+1,.93,d+.82,C.plinth);
  b.block(1,0,-.58,.35,w+.46,.96,d+1.49,C.cypress);
  if(!q&&!waterfront)return;
  const space=Math.min(h-3,waterfront?32:15);
  b.block(1,0,-space*.56-1.91,z+.17,w*.78,space,.43,C.soot);
  if(q&&space>11) {
    const lintel=-space*.56-1.87;
    b.block(11,0,lintel+.191*space,z+.52,w*.619,space*.417,.57,0x714331);
    b.block(1,0,lintel-.104*space,z+.64,w*.71,.84,1.39,C.cypress);
    if(q===2) {
      b.block(2,0,lintel-.14*space,z+.98,w*.63,.17,.36,C.bronze);
      for(let j=-1;j<=1;j++)b.block(1,.152*w*j,lintel+.166*space,z+.84,.47,space*.538,.43,C.red);
    }
  }
  if(waterfront){
    if(q)quay(b,w,h,z,q);
    b.block(3,0,-7.42,z+.52,w*1.03,1.87,1.52,C.iron);
    b.block(2,0,-8.42,z+.68,w,.57,1.27,C.bronze);
    for(const s of [-1,1]){
      b.block(7,s*w*.419,-h*.5,z+.65,w*.158,h,3.13,C.stone,w*.12,2.87);
      if(q===2)b.beamOf(1,[s*w*.48,-21,z+1.62],[s*w*.096,-8,z+1.62],.76,C.cedar);
    }
  }
  if(q) {
    for(const s of [-1,1]){
      b.block(1,s*w*.324,-space*.48-1.19,z+.64,.81,space,1.02,C.cedar);
      b.beamOf(1,[s*w*.28,-space*.64,z],[s*w*.28,-1.27,z+2.6],.56,C.red,.78);
    }
    b.block(1,0,-.47,z+.86,w,.84,3.52,C.oiled);
    if(q===2)rail(b,0,.04,z+2.16,w,1);
  }
}

// 高差很大的街區用倉房承托。靠近水面的孔洞收下排水管，樓上有檢修廊和漏窗。
// 按實際可見的面添置構件，避免把整排倉房埋進相鄰的山體。
function reservoir(b,x,y,z,az,w,h,d,id,j,k,q) {
  const deep=id===12;
  const skyline=id===4&&y>257&&x<886&&z>-798;
  if(!deep&&(q<1||h<52))return;
  const line=deep?4:2;
  const story=deep?22:17;
  for(const side of [0,-1,1]){
    const a=az+pi*.5*side,s=Math.sin(a),c=Math.cos(a);
    const W=side?d:w,r=(side?w:d)*.5;
    let watched=false;
    for(const v of path){
      const dx=v.x-x,dz=v.z-z;
      const dist=dx*dx+dz*dz;
      const margin=dx*s+dz*c;
      if(dist> (deep?560:skyline?1150:side?203:307)**2||margin<r+17||margin*margin<dist*.136)continue;
      if(v.y>y+136||v.y<y-h-121)continue;
      watched=true;
      break;
    }
    if(!watched)continue;
    const door=(id+j+k+side+1)%4;
    const n=Math.min(line,Math.floor((h-(j===0?39:17))/story));
    if(n<=0)continue;
    b.place(0,0,0,side*pi*.5,()=>{
      const length=Math.min(h-4,story*n+14);
      // 各一根角柱和配有止水箍的銅製立管。篷下在不同樓層打開漏窗。
      const pipe=door===2||deep;
      for(const edge of [-1,1]){
        const dx=edge*.431*W;
        b.block(7,dx,-length*.5-1,r+.09,W*.121,length,2.09,C.plinth,W*.094,1.95);
        if(pipe&&edge===(k%2?1:-1)){
          const bands=deep?9:4,rad=Math.min(1.17,W*.049);
          const profile=[[rad,-length-.54],[rad,.13]];
          b.column(2,dx,-.96,r+1.412,profile,deep?10:6,0xab6540);
          for(let g=0;g<bands;g++) {
            const H=-2-length*(g+.23)/bands;
            b.block(3,dx,H,r+1.06,rad*2.67,1.48,3.11,C.iron);
            if(deep)b.block(2,dx,H+.07,r+2.57,rad*2.18,.41,.31,C.brass);
          }
        }
      }
      for(let f=0;f<n;f++) {
        const H=-(14.57+story*(f+.89));
        const paint=(door+f)%3?C.cedar:C.red;
        const lip=deep?3.33:2.51;
        b.block(7,0,H-.51,r,W*1.036,1.69,3.03,0x968167);
        b.block(1,0,H+.183,r+1.11,W*.945,.97,lip+.69,paint);
        // 正面是抬高的排門，側牆於樓板之間留有暖燈，門楣另加短遮檐。
        const show=deep||door===3||(door+f)%2===0;
        if(show) {
          const height=deep?11.82:8.17;
          const body=deep?0xb3804f:0x8d6042;
          b.block(10+((door+f)%4),0,H+height*.5+.63,r+.245,W*.742,height,1.63,body);
          b.block(1,0,H+height+.33,r+.141,W*.83,1.59,2.74,paint);
          if(deep||q===2){
            b.block(4,0,H+height+1.24,r+.629,W*.936,1.57,4.35,C.tile,W*.727,1.69);
            for(let i=-1;i<=1;i++)b.block(1,i*W*.334,H+height*.49+.32,r+1.38,1.02,height,.87,paint);
          }
        }
        if(deep&&(k+j+f)%3!==0){
          for(const u of [-1,1]){
            const e=W*.283*u;
            b.beamOf(1,[e,H-5.34,r+.24],[e,H,r+2.86],.69,C.cypress);
            if(door===1||f%2===1)lantern(b,e,H+7.89,r+2.06,1.43);
          }
          rail(b,0,H+.57,r+2.85,W*.74,1.11);
        }
      }
    });
  }
}

// 水運儀象臺。逐層引水的銅管藏在兩側抱廈旁，天文臺在最上面一層。
const orbitZ=-9,orbitY=113,orbitAngle=-1.01;
function skyHall(b,q){
  b.place(0,0,orbitZ,0,()=>{
    b.block(7,0,6,0,79,11,52,C.stone,68,45);
    b.block(7,0,10,0,74,2,48,C.plinth);
    for(const [y,w,d,h,span] of [[11,66,42,15.69,94],[28,55,35,13.76,79],
      [43.5,46,31.7,13.48,71],[58.42,40,29.87,12.8,65]]){
      const tile=y===11||y>56?C.turquoise:C.tile;
      b.block(1,0,y-1,0,w+1,4.23,d+1,C.red);
      b.block(2,0,y+.37,0,w+4,.69,d+4,C.bronze);
      pavilion(b,y,w,d,h,q,C.scarlet,y===28?C.oiled:C.chalk);
      roof(b,0,y+.711*h,0,span,d*1.45,h*.63,tile,q,.47,C.brass);
      if(y===11)roof(b,0,y+6.32,0,81,57,6.63,C.black,q,.58,C.copper);
      for(const s of [-1,1]){
        rail(b,0,y+1.14,s*(d*.5+1.34),w+4.3,1.47);
        for(let i=-2;i<=2;i++){
          const x=.177*w*i;
          b.beamOf(2,[x,y+h*.548,s*d*.47],[x,y+h*.736,s*d*.64],.68,C.brass);
          lantern(b,x,y+h*.661,s*d*.604,1.64);
        }
      }
    }
    // 平座、檐下斗拱、傳水管。觀星臺開口保留給子午圈的下緣。
    b.column(3,0,71,0,[[21,-3],[23,4.57],[25,5.22],[28,8.2],[27,9.73],[0,9.73]],12,C.iron);
    b.column(2,0,79,0,[[26,-1.44],[29,-.756],[29,.25],[27,.64]],12,C.brass);
    b.column(7,0,80,0,[[28,0],[29,1.81],[29,2.56],[0,2.56]],12,C.plinth);
    b.column(2,0,82,0,[[17,-1],[17.6,1.32],[0,1.32]],16,C.bronze);
    for(let k=0;k<12;k++)b.place(0,0,0,(k+.5)*pi/6,()=>{
      b.block(1,0,77,24,4.1,4.74,2.73,C.red);
      b.block(2,0,78.24,24.72,6,1.21,3.61,C.copper);
      rail(b,0,82.57,27.42,14.8,1.36);
      if(k%3===1) {
        pinnacle(b,5.732,82.65,27.1,8.46,1);
        pinnacle(b,-5.732,82.65,27.1,8.46,1);
      }
    });
    for(const s of [-1,1]) {
      // 立管的弧彎沿山牆層層退進。
      const path=[[44,-1],[44,21.3],[36,28.5],[36,40.8],[31.47,46.45],[31.47,56],
                  [28,61.6],[28,66.93],[24,73.83],[23.18,79.3]];
      const pt=([u,h])=>[u*s,h,1.66];
      for(let i=1;i<path.length;i++) {
        const [x,y,z]=pt(path[i]);
        b.beamOf(2,pt(path[i-1]),[x,y,z],2.41,C.copper,2.51);
        b.column(2,x,y,z,[[1.77,-1.6],[1.99,-1.1],[1.99,1.17],[1.72,1.55]],10,C.brass);
        b.block(3,x,y,z,4.29,1.14,4.27,C.iron);
      }
    }
  });
}

// 正殿前有伸出山壁的石階，左右角樓和觀象臺夾出山頂的輪廓。
function palace(b,high) {
  const detail=high?3:2;
  for(let i=0;i<4;i++){
    b.block(7,0,-12+i*4,0,148-i*9,4.5,113-i*6,i%2?0x928675:0xc0a486);
    b.block(7,0,-9.92+i*4,0,150-i*9,1.18,115-i*6,C.plinth);
  }
  for(const s of [-1,1]){
    pagoda(b,51*s,1,17,48,4,2,3);
    b.place(s*42,1,-19,0,()=>{
      pavilion(b,0,21,14,12,2,C.red,C.chalk);
      roof(b,0,11.83,0,26,20,8.47,C.turquoise,2);
    });
    b.place(s*35,2,20,-Math.PI*.5,()=>{
      pavilion(b,0,41,9.43,6.4,1,C.scarlet,C.cloud,true);
      roof(b,0,6.27,0,46,12,5.88,C.black,1,.88);
    });
  }
  skyHall(b,detail);
  b.place(0,2.14,32,0,()=>{
    pavilion(b,0,61,21,13.6,2,C.scarlet,C.chalk);
    roof(b,0,12.93,0,69,26,10,C.turquoise,2,.64,C.brass);
    roof(b,0,7.37,0,65,27,6.11,C.tile,1,.74);
  });
  for(let i=0;i<28;i++) {
    b.block(7,0,1.76-.43*i,43+i*.83,39,.52,1.4,i%4?C.cloud:C.plinth);
    b.block(1,0,2.16-.43*i,43+i*.83,10,.12,1,C.scarlet);
  }
  for(const s of [-1,1]) {
    b.beamOf(7,[s*19,3,43],[s*19,-9,67],1.7,C.plinth,1.84);
    for(const x of [7,15,25])pinnacle(b,s*x,2,45,7.81,1);
  }
}

function watch(b,id,x,y,z,ht,close,fine,a) {
  const q=close&&fine?2:1;
  b.place(x,y,z,a,()=>{
    if(id===0){palace(b,fine);return;}
    // 以同一組廊柱和屋面做書院、鼓樓與佛塔，平頂水廠留給工業區。
    if([2,6,11,12,16,19].includes(id)){
      const w=ht*.48;
      b.block(7,0,.16*ht,0,w*1.43,.37*ht,w*1.09,C.stone,w,w*.8);
      pavilion(b,.34*ht,w,w*.76,ht*.241,q,C.red,C.chalk);
      roof(b,0,.567*ht,0,w*1.29,w*.96,ht*.162,C.tile,q);
      for(let i=0;i<2;i++) {
        const x=w*(i?.42:-.42);
        const h=ht*(i?.99:.87);
        b.column(3,x,.47*ht,-w*.32,[[w*.112,0],[w*.091,h-.47*ht]],14,C.iron);
        for(let k=0;k<4;k++){
          const y=h-k*.094*ht;
          b.column(2,x,y,-w*.32,[[w*.11,-1.04],[w*.118,0],[w*.072,.35]],14,k?C.bronze:C.brass);
        }
      }
      return;
    }
    if([3,9,10,14,20].includes(id)){
      const w=ht*.96;
      pavilion(b,0,w,w*.62,ht*.31,q,C.red,C.chalk);
      roof(b,0,ht*.3,0,w*1.13,w*.74,ht*.26,C.black,q);
      pagoda(b,0,ht*.34,0,ht*.66,2,q,id%5);
      return;
    }
    pagoda(b,0,0,0,ht,[4,8,15,17].includes(id)?6:4,q,id%5);
  });
}

// 山頂的邊牆向山下分解成數層庫房。中層有飛廊，上層回收成欄牆和花園。
function citadel(b,id,cx,h,cz,r,a,q,trees){
  const n=id===0?12:id%2?8:10;
  const w=2*r*Math.sin(pi/n),z=r*Math.cos(pi/n);
  const high=id===0||q===2;
  const tall=h>246;
  const k=tall?1:.75;
  const count=tall?4:3;
  const masonry=0x716657;
  const band=(y,pr,color,kind=7)=>{
    b.mode=kind;
    b.turn(0,y,0,pr.map(([x,v])=>[r*x,v]),n,color,-pi/n);
  };
  b.place(cx,h,cz,a,()=>{
    band(0,[[1.18,-h-4],[1.14,-168*k],[.926,-47*k],[.957,-15],[.899,.07],[0,.07]],masonry);
    band(0,[[.91,-9.4],[1.022,-4.8],[1.05,-3.6],[1.12,-1.84],[1.12,.275],[0,.275]],C.plinth);
    band(0,[[1.05,-3.7],[1.1,-3.65],[1.1,-2.49],[1.077,-2.04]],C.bronze,2);
    for(let i=0;i<n;i++){
      const orient=tau*i/n;
      b.place(0,0,0,orient,()=>{
        const dark=i%3===2?C.red:C.cedar;
        const strut=i%2?.83:1.16;
        const balcony=w*.963;
        for(let layer=0;layer<count;layer++){
          const highWall=layer===0;
          const y2=-(layer*31+5)*k;
          const y=y2-(highWall?26:27)*k;
          const Z=z*(.96+.039*layer);
          const size=(highWall?1.045:1.012)+layer*.057;
          const depth=(y2-y)*.96;
          const ext=highWall?3.7:2.21;
          const W=w*size;
          b.block(7,0,y+depth*.5,Z-1.68,W,depth,5.68,masonry,W*.971,5.48);
          b.block(1,0,y+depth*.736,Z+1.46,W*.966,depth*.355,2.63,dark);
          b.block(13,0,y+depth*.757,Z+2.43,W*.894,depth*.237,1.23,C.oiled);
          b.block(4,0,y+depth*.961,Z+1.44,W*1.1,1.83,ext*2.08,C.black,W*.93,ext*.92);
          b.block(2,0,y+depth*.894,Z+ext*1.23,W*1.054,.33,.61,C.copper);
          b.block(7,0,y+depth*.52,Z,W*1.09,1.84,5.98,C.plinth);
          b.block(1,0,y+depth*.57,Z+1.09,W*1.23,.89,ext*2,C.red);
          const outer=i%2?C.cypress:C.soot;
          b.block(1,0,y+depth*.276,Z+1.33,W*.74,depth*.397,1.16,outer);
          const bars=q?5:3;
          for(let j=0;j<bars;j++){
            const x=(j/(bars-1)-.5)*W*.781;
            b.block(1,x,y+depth*.31,Z+1.93,.86,depth*.48,.87,C.red);
            if(high&&layer<2) {
              b.block(1,x,y+depth*.723,Z+3.22,.5,depth*.369,.63,C.red);
              b.beamOf(1,[x,y+depth*.34,Z+2],[x,y+depth*.563,Z+4.66],.48,C.cypress);
            }
          }
          if(high&&layer<2)rail(b,0,y+depth*.592,Z+ext+1,w*1.06,1.18);
          if(id===0&&layer===0&&i===1) {
            // 青銅漏刻對準宮前的階口，兩側立管延伸到下方機房。
            const z=Z+7.76;
            b.block(1,0,-29,z-4.79,32.62,20.67,6.21,C.cypress);
            b.block(3,0,-28,z-.94,15.64,19.91,2.36,C.iron);
            b.block(1,0,-27,z-1.07,39.27,15.21,1.51,C.red);
            b.block(2,0,-18.12,z-1.49,42.81,.83,4.63,C.bronze);
            b.block(4,0,-17.91,z-3.48,42.33,2.38,9.32,C.tile,40.18,3.16);
            dial(b,0,-27.5,z+.86,7.31,true);
            for(const s of [-1,1]){
              const w=16.78*s;
              b.column(2,w,-32,z+.078,[[1.14,-25.61],[1.14,13.27]],12,C.copper);
              for(let j=0;j<5;j++){
                b.column(2,w,-20.71-j*8.26,z+.078,[[1.41,-1.12],[1.86,-.84],[1.86,.69],[1.24,1.34]],10,C.brass);
              }
              b.block(1,s*11.27,-26.79,z+.156,3.27,16.61,1.27,C.scarlet);
              b.block(2,s*11.27,-23.16,z+.77,.682,8.52,.64,C.brass);
              lantern(b,s*11.27,-28.61,z+.883,2.38);
              b.beamOf(1,[s*14.21,-40.56,Z+.92],[s*14.21,-33.81,z],1.24,C.red);
            }
          }
          if(layer===0&&i%2===0){
            // 小門樓出挑於環廊，打破主體規則的多邊形。
            const e=Math.min(13.6,w*.324);
            b.block(7,0,y-7,Z+3,1.67*e,44,e*1.49,C.stone,1.214*e,e*1.26);
            if(id===0||high) {
              // 角樓倉廊在主殿下方還有兩層，給高聳的轉角留出收邊與檢修門。
              for(const j of [0,1]){
                const H=y+8.96-16.93*j;
                b.block(7,0,H-8.11,Z+3,e*(j?1.79:1.64),1.8,e*(j?1.61:1.56),C.plinth);
                b.block(1,0,H-7.21,Z+3,e*(j?1.74:1.63),.96,e*(j?1.72:1.62),C.scarlet);
                for(const k of [0,-1,1]){
                  b.place(0,H,Z+3,k*pi*.5,()=>{
                    const width=e*(k?1.32:1.45),D=e*(k?.792:.714)+.87*j;
                    b.block(12,0,0,D-.98,width*.917,11.8,2.91,0xb38353);
                    b.block(4,0,5.26,D,width,1.53,4.19,C.black,width*.96,1.72);
                    b.block(2,0,4.61,D+1.836,width,.33,.63,C.copper);
                    for(const s of [-1,1]){
                      b.block(1,width*.377*s,.11,D+.76,1.02,12.86,.93,C.red);
                      if(!k)lantern(b,width*.325*s,2.92,D+1.364,1.49);
                    }
                  });
                }
              }
            }
            b.place(0,y+15,Z+5,0,()=>{
              pavilion(b,0,e*1.25,e,7,high?1:0,C.scarlet,C.cloud);
              roof(b,0,6.61,0,e*1.63,e*1.38,6.24,i%4?C.tile:C.turquoise,high?1:0,.48);
            });
          }
        }
        const edgeX=-(w*.494),height=k*130;
        b.block(7,edgeX,-height*.5-7,z*1.035,4*strut,height,6.24,C.stone,3.48*strut,5.4);
        b.block(1,edgeX,-41,z*1.035+2.74,1.11,71,1.28,C.red);
        for(let j=0;j<(q?6:3);j++) {
          const y=-4.7-j*14;
          b.block(2,edgeX,y,z*1.035+2.27,2.61,.82,2.64,C.brass);
        }
        b.block(7,0,.687,z*1.089,w*1.13,.88,1.42,C.plinth);
        if(q||id===0){
          rail(b,0,1.05,z*1.089,balcony*1.15,1.12,high?2:1);
          b.block(7,edgeX*1.09,1.64,z*1.081,1.54,3.6,1.53,C.cloud);
          b.block(2,edgeX*1.09,3.8,z*1.081,1.99,.79,2,C.brass,1.24,1.31);
          if(high)pinnacle(b,edgeX*1.09,4,z*1.081,4.31);
        }
        const garden=r*.885;
        if(id!==0)trees.push([cx+garden*Math.sin(orient+a),h+.36,cz+garden*Math.cos(orient+a),r*.12]);
      });
    }
  });
}

// 外層子午圈和地平圈都固定在銅柱上。黃道圈與窺衡的軸線相交於天球中心。
function armillary(city,light,fine) {
  const [x,z,y]=wards[0];
  const moving=new T.Group();
  const fixed=new T.Group();
  for(const root of [fixed,moving]){
    root.position.set(x+orbitZ*Math.sin(orbitAngle),y+orbitY,z+orbitZ*Math.cos(orbitAngle));
    root.rotation.y=orbitAngle+.277;
    root.name='水運儀象臺';
  }
  city.add(fixed);light.moving.add(moving);
  const pi2=Math.PI*.5;
  function ring(b,r,w,h,tilt,color,marks=0){
    const n=fine?96:48;
    const point=(a,R,u)=>{
      const fy=R*Math.sin(a),c=Math.cos(tilt),s=Math.sin(tilt);
      return [R*Math.cos(a),fy*c-u*s,fy*s+u*c];
    };
    b.mode=2;
    const widths=[-.91,-1,-1,-.91,.91,1,1,.91,-.91];
    const offsets=[.99,.77,-.77,-1,-1,-.77,.77,.99,.99];
    b.grid(n,8,(u,v,i,j)=>point(tau*u,r+widths[j]*w,h*offsets[j]),
      (u,v,p,i,j)=>j===7||j===4||j===1?C.brass:color,false,true);
    if(marks){
      for(let i=0;i<marks;i++){
        const a=tau*i/marks;
        const l=i%6===0?1.71:i%3===0?1.07:.438;
        b.beamOf(2,point(a,r+w-.35,0),point(a,r+w+l,0),i%3===0?.81:.43,C.brass,.92*h);
      }
    }
  }
  const base=new Shop();
  ring(base,25.86,1.05,1.28,.0,C.bronze,72);
  ring(base,25.79,.93,1.28,pi2,C.copper,48);
  for(let k=0;k<4;k++){
    base.place(0,0,0,k*pi2,()=>{
      base.column(2,0,0,25.81,[[2.98,-30.63],[2.19,-29.13],[1.43,-26],[.82,-3.12],
        [2.24,-2.54],[2.15,.18],[1.44,1.69],[0,2.78]],12,C.copper);
      for(const h of [-28.73,-25.76,-14.77,-3.64]){
        base.column(2,0,h,25.81,[[1.1,-1.3],[2.09,-.69],[2.066,.61],[1.09,1.41]],12,C.brass);
      }
      for(const s of [-1,1]){
        base.beamOf(3,[0,-24,25.81],[s*12,-.27,22.57],.628,C.iron);
        base.beamOf(2,[0,-28.78,25.81],[s*8.4,-.48,24.55],.453,C.brass);
      }
    });
  }
  for(const s of [-1,1])base.column(3,0,s*23.86,0,[[.57,-2.75],[.57,2.78],[0,3.16]],12,C.iron);
  base.column(2,0,0,0,[[3.85,-30.03],[4.97,-28.82],[2.78,-26.44],[1.19,-23.85]],16,C.copper);
  pinnacle(base,0,26.64,0,5.55,2);
  const steady=base.mesh(light.solid);
  steady.name='子午圈與銅柱';fixed.add(steady);
  const ball=new Shop();
  ring(ball,20.74,.928,.78,.421,C.copper);
  ring(ball,20.74,.72,.87,pi2+.37,C.brass,36);
  ring(ball,20.78,.69,.86,0,C.bronze);
  ball.beamOf(2,[-23.12,0,0],[23.12,0,0],.775,C.brass);
  for(const s of [-1,1]){
    ball.column(2,0,s*21.35,0,[[1.91,-2.08],[2.14,0],[1.97,2.24],[0,2.4]],12,C.brass);
    ball.column(2,s*21.42,0,0,[[1.4,-1.72],[1.87,-.63],[1.87,.63],[1.4,1.63],[0,1.92]],12,C.brass);
  }
  const ecliptic=ball.mesh(light.solid);
  ecliptic.name='黃道圈';moving.add(ecliptic);
  const sight=new Shop();
  ring(sight,15.85,.689,.72,0,C.brass);
  const globe=[];
  for(let j=0;j<=20;j++){
    const a=pi*j/20;
    globe.push([5.62*Math.sin(a),-5.62*Math.cos(a)]);
  }
  sight.column(14,0,0,0,globe,32,0xffb83b);
  ring(sight,6.04,.47,.4,pi2,C.brass);
  for(const s of [-1,1]) {
    sight.beamOf(2,[s*5.31,0,0],[s*14.75,0,0],.946,C.copper);
    sight.beamOf(3,[0,s*5.6,0],[0,s*15.82,0],.621,C.iron);
  }
  const spy=sight.mesh(light.solid);
  spy.name='天球與窺衡';ecliptic.add(spy);
  const update=t=>{
    ecliptic.rotation.y=(t-16)*.146+.87;
    spy.rotation.x=(t-16)*.341-.512;
  };
  update(0);
  return {moving,update};
}

// 把通風的兩層店屋掛在較高的裸牆上，為維修通道、落水、輪緣和吊籠留出空間。
function hang(arc,x,y,z,a,w,d,h,id,j,seed){
  if(id===12||j===0||h<32)return;
  const r=createPRNG(seed+13);
  for(const side of [0,-1,1]){
    const az=a+side*pi*.5,sn=Math.sin(az),cs=Math.cos(az);
    const width=side?d:w,depth=(side?w:d)*.49;
    const X=x+sn*depth,Z=z+cs*depth;
    const near=exposure(X,y-12,Z,az,side?569:908);
    if(!Number.isFinite(near)||r()<(side?.493:.188))continue;
    const bays=width>29?2:1,pitch=width/bays;
    const num=Math.min(3,Math.floor(h*.563/11.84));
    for(let k=0;k<bays;k++){
      const dx=(k-.5*(bays-1))*pitch+(.5-r())*1.57;
      const px=X+cs*dx,pz=Z-sn*dx;
      let level=y-1.73-3.92*r();
      for(let m=0;m<num;m++){
        const height=9.94+r()*3.14;
        const width=pitch*(.727+.217*r());
        if(!conflict(px+sn*3,pz+cs*3,level-height-5,level+1,width*.54)){
          if(m===0||r()>.37)arc.add(px,level,pz,az,width,height,Math.floor(6*r()),near,.69+.439*r());
        }
        level-=height+1.22;
      }
    }
  }
}

export function metropolis(world,light,fine) {
  const city=new T.Group();city.name='山城';
  const houses=dwellings(city,light,fine,exposure);
  const arc=arcades(city,light,fine,path);
  const places=[],trees=[],chimneys=[];
  world.add(city);
  for(const [id,[cx,cz,h,rx,rz,n,ht,palette]] of wards.entries()) {
    const R=(rx+rz)*.5;
    const r=createPRNG(7141+id*319);
    const b=new Shop();
    const offset=r()*tau,lean=r()*.46,phase=r()*tau;
    const step=R*.849/n;
    const gap=.798/n;
    const toward=cx<0?1.16:cx>240?orbitAngle:-.48;
    const land=(u,t,a)=>{
      const sn=Math.sin(u),cs=Math.cos(u);
      const weather=fbm(sn*2.11+id*4.8+t*.32,cs*2.54+t*.53,3);
      const factor=1+.15*weather+.063*Math.sin(4*u+offset)+.084*Math.cos(3*u+phase);
      const distance=a*(.137+.863*factor);
      return [cx+rx*(distance*(sn+.066*cs)+lean*.28*(1-t)),cz+rz*distance*cs];
    };
    const apex=fromPath(cx,h,cz);
    const bound=id===0?76:id===4?41:Math.min(43,ht*.357);
    for(let j=0;j<n;j++){
      const t=(j+.5)/n,ra=.982-gap*(j+.5);
      const spacing=18.2+4.3*r()+4*palette;
      const lumps=Math.max(7,Math.round(tau*R*ra/spacing));
      const start=r()*tau;
      const dz=Math.max(11.41,step*1.21);
      const top=4+(h-8)*((j+.77)/n)**1.13;
      for(let k=0;k<lumps;k++){
        const a=start+tau*k/lumps;
        const [x,z]=land(a,t,ra);
        const [x0,z0]=land(a-pi/lumps,t,ra);
        const [x1,z1]=land(a+pi/lumps,t,ra);
        const toRiver=Math.atan2(x1-x0,z1-z0)-Math.PI*.5;
        const w=Math.min(36,Math.max(10,Math.hypot(x1-x0,z1-z0)));
        const scatter=noise(2.3*Math.sin(a)+id*.64+j*.44,2.18*Math.cos(a)-.48*j);
        const y=top+scatter*Math.min(15,h*.139)+r()*3.78-1.98;
        const wall=j===0?y-tide+6:Math.max(21,(h+18)/n*1.64)+11;
        const near=fromPath(x,y,z);
        const second=limit(x,z,id);
        if(second>y+12.5 || Math.hypot(x-cx,z-cz)<bound*.91 || near<42)continue;
        if(conflict(x,z,y-wall,y+23,.51*w))continue;
        const skyline=id===4&&y>257&&x<886&&z>-798;
        const q=near<225&&fine?2:near<(fine?449:253)||skyline?1:0;
        const front=dz*1.19;
        b.place(x,y,z,toRiver,()=>{
          footing(b,w*1.18,wall,front,q,j===0,r);
          reservoir(b,x,y,z,toRiver,w*1.18,wall,front,id,j,k,q);
        });
        const seed=107801+id*38603+j*731+k;
        arc.footing(x,y,z,toRiver,w*1.18,front,wall);
        hang(arc,x,y,z,toRiver,w*1.18,front,wall,id,j,seed);
        const op=r();
        if(op<.096||second>y-8) {
          trees.push([x,y,z,Math.min(w,dz)*.39]);
          continue;
        }
        const style=Math.floor(r()*12);
        const ww=Math.min(24,w*(.61+.31*r()));
        const hh=(2+style%3)*3.66*(.91+.62*r())*(1+palette*.14);
        const depth=Math.min(23.7,dz*(.61+.21*r()));
        const az=toRiver+(r()-.5)*.188;
        if(op>.917&&ww>13&&j!==0){
          if(op>.96&&palette!==0){
            chimneys.push({x,y,z,a:az,w:ww,d:dz*.81,close:q,h:hh*2+14});
          }else {
            b.place(x,y,z,az,()=>pagoda(b,0,0,0,hh+14,3,q?1:0,style%4));
          }
        }else {
          const hue=.79+.46*r(),back=dz-depth>11.86&&w>16&&r()<.65?.78+.37*r():0;
          shopfronts(houses,{x,y,z,a:az,w,d:dz,ww,depth,hh,style,hue,near,seed,back});
        }
        if(r()>.78&&q)places.push({x,y,z,az,extent:w});
      }
    }
    const base=id===0?79:bound*1.219;
    citadel(b,id,cx,h,cz,base,toward,apex<352&&fine?2:apex<619?1:0,trees);
    watch(b,id,cx,h,cz,ht,apex<594||id===4,fine,toward);
    const mesh=b.mesh(light.solid);
    mesh.name='街坊 '+id;
    city.add(mesh);
  }
  highlands(city,houses,light,fine,arc);
  return {city,count:houses.finish(),galleries:arc.finish(),places,trees,chimneys,clock:armillary(city,light,fine)};
}
