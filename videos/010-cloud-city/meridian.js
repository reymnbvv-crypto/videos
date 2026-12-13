// 第一座浮島後方的子午儀。赤銅表圈固定在山上，內圈托著日月兩顆球。
// 本地零點在儀器中央，Z 軸穿過觀看面。它的進深和道觀、屋脊及島底的平環分開。
import { Shop, colors as C, roof } from './architecture.js?v=cf48d3437245';
import { isles } from './layout.js?v=cf48d3437245';

const tau=2*Math.PI;
const {sin,cos}=Math;
const bearing=.628;
const height=63.7,back=42.6;

export function ledge(side,heading) {
  const a=bearing-heading;
  return [side*48.2*cos(a)-(back-2.77)*sin(a),-(back-2.77)*cos(a)-side*48.2*sin(a)];
}
const point=(a,r,z)=>[sin(a)*r,cos(a)*r,z];

// 環的剖面是半徑與軸向位置。刻度的底座和表尺分開，讓金屬邊緣接光。
function circle(b,n,profile,c,kind=2){
  b.mode=kind;
  b.grid(n,profile.length-1,(u,v,i,j)=>point(tau*u,...profile[j]),c,true,true);
}
function stripe(b,n,r,z,width,d,c,kind=2){
  const a=r-.5*width,k=r+.5*width,u=z-.5*d,v=z+.5*d;
  circle(b,n,[[a,u],[k,u],[k,v],[a,v],[a,u]],c,kind);
}
function frame(b,n){
  circle(b,n,[[55.31,-1.91],[57.33,-1.91],[58.07,-1.3],[58.07,1.31],
    [57.39,1.96],[55.31,1.96],[55.31,-1.91]],0x477970);
  stripe(b,n,57.71,1.94,.63,.84,C.brass);
  stripe(b,n,55.49,1.96,.56,.69,C.copper);
  for(let j=0;j<96;j++){
    const a=tau*j/96;
    b.beamOf(2,point(a,56.91,2.11),point(a,j%8===0?62.6:j%4===0?60.17:58.24,2.11),
      j%8===0?1.53:.57,j%4?C.copper:C.brass,.97);
    if(j%8)continue;
    const tip=point(a,61.93,2.11);
    for(const s of [-1,1])b.beamOf(2,tip,point(a+s*.051,57.5,2.11),.69,C.brass);
    b.beamOf(5,point(a,57.12,2.36),point(a,59.38,2.36),1.16,0xffc96d,.35);
  }
  for(const s of [-1,1]){
    // 一對梯形門架各自落在火成岩基座上，跨過齒環前後的兩道軌道。
    for(const x of [18.4,39.3,52.5]){
      const high=-Math.sqrt(57.72**2-x*x),w=x>48?7.48:6.9;
      b.block(7,s*x,-height-8.9,0,w+4.7,24.8,19.32,C.stone,w+1.38,15.47);
      for(const d of [-1,1]){
        b.beamOf(1,[s*x,-height,d*4.35],[s*x,high,d*4.35],2.39,C.red);
        b.beamOf(2,[s*x,high,d*4.68],[s*x,high,0],2.59,C.bronze);
        b.beamOf(3,[s*x*.764,-height+1,d*4.35],[s*x,high,d*4.35],1.32,C.iron);
      }
      b.block(2,s*x,high-1,0,4.37,2.78,11.7,C.copper);
    }
    b.block(7,s*54.6,-height-6.9,8.4,16.2,27.6,22.1,C.plinth,11.3,14.3);
    b.block(12,s*54.6,-height+9.8,10,8.29,7.34,9.77,C.cedar);
    roof(b,s*54.6,-height+13,10,15.63,15.9,5.11,C.black,2,.213);
    for(const d of [-1,1]){
      b.beamOf(2,[s*56,-height+5,d*4.37],[s*58,0,d*4.37],1.61,C.bronze);
      b.beamOf(3,[s*62,-height+2,d*4.37],[s*58,0,d*4.37],1.27,C.iron);
      b.beamOf(2,[s*57,0,d*4.37],[s*57,0,0],3.15,C.copper);
    }
  }
}

function orrery(b,fine,n) {
  const jade=0x2d675c;
  stripe(b,n,53.14,0,2.19,2.74,C.copper);
  stripe(b,n,52.31,1.37,.75,.61,C.gold);
  stripe(b,n,53.82,1.43,.54,.61,C.brass);
  stripe(b,n,49.62,.74,.85,1.21,jade);
  for(let j=0;j<48;j++){
    const a=tau*j/48;
    const heavy=j%6===0;
    b.beamOf(2,point(a,49.54,.836),point(a,52.31,.836),heavy?1.4:.76,heavy?C.brass:C.copper,1.1);
    if(heavy)for(const s of [-1,1]){
      b.beamOf(2,point(a,49.53,.836),point(a+s*.094,52.21,.836),.57,C.copper);
    }
  }
  // 在每顆球的赤道套上一個細環。軸座和兩側長臂也跟隨大環轉動。
  function globe(a,r,bright){
    const distance=48.16-r;
    const [x,y]=point(a,distance,0);
    for(const s of [-1,1]){
      b.beamOf(2,[x,y,-1.3],point(a+s*.219,52.34,-.832),1.24,C.copper);
      b.beamOf(2,point(a+s*.086,distance-.14*r,1),point(a+s*.101,49.62,1),.79,jade);
    }
    b.mode=2;
    const seg=fine?24:13;
    b.grid(seg,seg,(u,v)=>{
      const theta=(v-.5)*Math.PI,R=r*cos(theta);
      return [x+R*sin(tau*u),y+r*sin(theta),R*cos(tau*u)];
    },(u,v)=>v>.481&&v<.537?C.copper:bright?C.gold:0xb4d5c5,false,true);
    b.place(x,y,0,0,()=>{
      stripe(b,36,r+1.53,0,.74,.89,C.brass);
      for(let j=0;j<12;j++){
        const k=tau*j/12;
        b.beamOf(2,point(k,r*.97,0),point(k,r+1.67,0),.53,j%3?C.copper:C.brass);
      }
      stripe(b,36,r*.784,r*.624,.43,.33,bright?C.lantern:C.cloud,5);
    });
  }
  globe(0,5.33,true);
  globe(Math.PI,4.16,false);
}

export function clearMeridian(x,y,z,size){
  const [ix,iy,iz]=isles[0];
  if(x<ix-100||x>ix+100||y<iy-61||z<iz-131||z>iz+46)return true;
  const dx=x-ix,dz=z-iz,c=cos(bearing),s=sin(bearing);
  const across=dx*c-dz*s,along=dx*s+dz*c+back;
  if(Math.abs(along)>7.4+1.11*size)return true;
  const gap=Math.hypot(across,y-iy-height);
  return gap>58.4+1.68*size;
}

export function meridian(b,light,rings,fine){
  const [x,y,z]=isles[0],a=bearing;
  const n=fine?144:72;
  const px=x-back*sin(a),pz=z-back*cos(a);
  b.place(px,y+height,pz,a,()=>frame(b,n));
  const band=new Shop();
  orrery(band,fine,n);
  const wheel=band.mesh(light.solid);
  wheel.name='日月輪';
  wheel.position.set(px,y+height,pz);
  rings.add(wheel);
  return t=>wheel.rotation.set(0,a,-.39+(t-52)*.051,'YXZ');
}
