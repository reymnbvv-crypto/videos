// 山城的窄面街舖、後院和懸街。開間隨地塊改變，樓板高度仍維持在約三公尺半。
import { THREE as T } from '../../engine/three.js';
import { createPRNG } from '../../engine/core.js';
import { Shop, colors as C, rail, lantern, roof } from './architecture.js?v=56b5e6153531';

const fabric=[0x9e4326,0x28585c,0xddb27a,0x8a3426,0x344e61,0xc6803d];
const walls=[0xa36b4b,0xc58f64,0x815237,0xcbab87,0x934634,0x9b7961];
const slate=[C.black,0x25454b,0x453e38,0x27565a,0x513837,0x393f3d];

export function shopfronts(houses,plot) {
  const {x,y,z,a,w,d,ww,depth,hh,style,hue,near,seed,back}=plot;
  const r=createPRNG(seed),c=Math.cos(a),s=Math.sin(a);
  const put=(u,v,angle,width,span,height,pattern,tint,lod)=>{
    houses.add(x+u*c+v*s,y+.66,z-u*s+v*c,a+angle,width,span,height,pattern,tint,lod);
  };
  // 殿前留大院和長倉。其餘地塊開成一至三間商舖，巷底再接一排較高的宅院。
  const court=r()<.192||d<13||w<11;
  if(court){
    put(0,0,0,ww,depth,hh,style,hue,near);
    if(back)put(0,-d*.373,0,ww*.77,7,hh*1.29,(style+2)%12,back,near);
    return;
  }
  const rear=!!back||d>23.1&&r()>.18;
  const bays=w>27.3&&r()>.27?3:w>16.41&&r()>.061?2:1;
  const pitch=w/bays,span=Math.min(16.1,d*(rear?.393:.662));
  const center=rear?d*.222:d*(.031+.083*r());
  const cut=(r()-.5)*.19*pitch;
  for(let i=0;i<bays;i++) {
    const start=(i-bays*.5)*pitch+(i===0?0:cut);
    const end=(i+1-bays*.5)*pitch+(i===bays-1?0:cut);
    const front=(start+end)*.5;
    const st=i===0?style:Math.floor(12*r());
    const top=(st%3+2)*(3.13+.79*r())*(i===0?1.08:1);
    // 深淺錯落的簷線和窄巷。只有最靠近航道的門面才需要逐根建斗栱。
    const dist=i===0?near:Math.max(near,178);
    put(front,center+2*r()-1,.081*(r()-.5),(end-start)*(.787+.132*r()),
      span*(.83+.21*r()),top,st,hue*(.753+.437*r()),dist);
  }
  if(rear) {
    const rearBays=w>22.7&&r()<.61?2:1;
    const rearPitch=w/rearBays;
    for(let j=0;j<rearBays;j++){
      const sign=j?1:-1,st=(style+5+j)%12;
      const across=rearBays===1&&w>21&&r()<.21;
      put(sign*(w-rearPitch)*.5,-d*.26,(across?Math.PI*.5:0)+.137*(r()-.5),
        Math.min(18,across?d*.324:rearPitch*.86),Math.min(15.72,across?w*.713:d*.329),
        (st%3+2)*(3.49+1.11*r()),st,back||.63+.44*r(),Math.max(near,204));
    }
  }
}

// 以 18m 寬、11m 高的山壁為基準。腰簷下方是可通行的外廊，三角懸臂托住下層。
function gallery(style,level){
  const b=new Shop(),wood=style%2?C.red:C.cedar;
  const pigment=walls[style],metal=style===2||style===5;
  const trim=slate[style],paint=fabric[style],span=style%3?15.86:13.58;
  const floor=-10,front=style===1?3.64:2.67;
  b.block(7,0,-6.13,-.56,17.46,10.1,2.29,C.stone);
  b.block(10+style%4,0,-5.82,front*.42,span,8.59,front*1.186,pigment);
  b.block(1,0,floor,1.17,18.82,1.07,8.12,C.cypress);
  b.block(1,0,floor+.43,2.33,19.02,.46,6.17,wood);
  b.block(1,0,-6.32,front+.13,span+.5,.48,1.24,wood);
  b.block(1,0,-1.84,2,18.07,.78,5.87,C.cypress);
  if(level===0)b.block(4,0,-.92,2.08,19.06,1.83,7.1,trim,17.39,2.67);
  else roof(b,0,-1.58,2.39,18.83,6.57,2.01,trim,0,.826);
  for(const s of [-1,1]){
    const x=s*span*.386;
    b.beamOf(1,[x,-14.36,-.14],[x,-10.4,4.89],.78,wood);
    b.block(1,x,-5.93,4.64,.6,8.76,.61,wood);
  }
  if(!level)return b;
  for(const s of [-1,1]) {
    b.block(1,s*span*.494,-5.37,front,.51,8.43,.53,C.cypress);
    b.block(2,s*span*.386,-2.38,4.64,.82,.45,.82,C.copper);
    b.block(1,s*3.69,-10.72,2.06,.71,.74,6.67,C.oiled);
    if(metal){
      b.block(3,s*8.31,-7,.99,.79,14,1.07,C.iron);
      b.block(2,s*8.31,-5.67,1.11,1.17,1.25,1.43,C.copper);
    }
  }
  if(level===1){
    b.block(1,0,-8.49,5.19,18.23,.38,.38,C.red);
    b.block(6,-2.56,-6.67,front+1.53,8.46,.94,.29,paint);
    b.block(5,5.68,-3.56,4.62,.86,1.13,.91,C.lantern);
    return b;
  }
  rail(b,0,-9.32,5.23,18.08,1.12);
  for(const s of [-1,1]){
    b.beamOf(1,[s*span*.386,-4.01,4.63],[s*(span*.386-2.04),-1.98,4.63],.29,C.oiled);
    b.beamOf(1,[s*span*.386,-10.37,4.91],[s*span*.207,-12.83,1.89],.412,C.cypress);
    lantern(b,s*5.11,-3.12,4.18,.91);
  }
  b.mode=6;
  b.grid(15,3,(u,v)=>[(u-.5)*9.52-1.75,-5.32-v*.662+.086*Math.sin(31*u),front+v*(5.57-front)],paint);
  for(let i=0;i<5;i++){
    const x=(i-2)*1.91-1.75;
    b.block(6,x,-6.38,5.57,1.84,.82,.15,paint);
    b.block(6,x,-6.67,5.66,1.84,.093,.054,C.chalk);
  }
  // 一側是沿牆直上的檢修梯，另一側設有可以探出去吊貨的桿架。
  for(const x of [6.68,7.76])b.block(1,x,-6.19,front+.85,.18,12.32,.18,C.oiled);
  for(let i=0;i<25;i++)b.block(1,7.22,-.5*i-.36,front+.86,1.17,.096,.136,C.cedar);
  b.block(1,-5.77,-2.63,4.2,.31,.31,5.69,C.oiled);
  b.beamOf(1,[-5.77,-4.12,4.56],[-5.77,-2.59,6.62],.23,C.cedar);
  b.block(3,-5.77,-4.87,6.91,.061,4.34,.061,C.iron);
  b.block(2,-5.77,-7.07,6.91,.36,.53,.43,C.copper);
  return b;
}

// 同一街式共用網格。鏡頭移動途中保留同樣的房屋、燈窗和幾何細節。
export function arcades(city,light,fine,path){
  const groups=new Map(),shapes=new Map();
  // 建造時只做一次。將台地的實心部分放入平面格網，讓相鄰台地遮住的懸街免於繪製。
  const bins=new Map();
  const cell=(x,z)=>Math.floor(x/32)+Math.floor(z/32)*512;
  function footing(x,y,z,a,w,d,h){
    const c=Math.cos(a),s=Math.sin(a);
    const half=Math.hypot(w,d)*.5;
    const solid={x,z,top:y-1.74,base:y-h+1.12,c,s,u:w*.479,v:d*.471};
    for(let u=Math.floor((x-half)/32);u<=Math.floor((x+half)/32);u++)
      for(let v=Math.floor((z-half)/32);v<=Math.floor((z+half)/32);v++){
        const key=u+512*v;
        if(!bins.has(key))bins.set(key,[]);
        bins.get(key).push(solid);
      }
  }
  function blocked(x,y,z){
    const boxes=bins.get(cell(x,z));
    if(!boxes)return false;
    for(const b of boxes){
      if(y>b.top||y<b.base)continue;
      const dx=x-b.x,dz=z-b.z;
      if(Math.abs(b.c*dx-b.s*dz)<b.u&&Math.abs(b.s*dx+b.c*dz)<b.v)return true;
    }
    return false;
  }
  function clear(eye,x,y,z){
    const dx=eye.x-x,dy=eye.y-y,dz=eye.z-z;
    const step=8.5/Math.hypot(dx,dy,dz);
    for(let i=0;i<1;i+=step)if(blocked(x+dx*i,y+dy*i,z+dz*i))return false;
    return true;
  }
  function hidden(x,y,z,a,width,drop){
    const s=Math.sin(a),c=Math.cos(a);
    // 在頂簷兩端、正中與最下層各測一條。接近轉角的側面也能留下來。
    for(const p of path){
      if((p.x-x)*s+(p.z-z)*c<-.45*width)continue;
      for(const u of [0,-width*.519,width*.519]){
        const px=x+c*u+s*6.33,pz=z-s*u+c*6.33;
        if(clear(p,px,y+.15,pz)||clear(p,px,y-drop,pz))return false;
      }
    }
    return true;
  }
  function add(x,y,z,a,width,drop,style,dist,dye){
    const level=fine&&dist<212?2:dist<(fine?494:265)?1:0;
    const mold=level*6+style;
    const key=[mold,Math.floor(x/760),Math.floor(z/690)].join('/');
    if(!groups.has(key))groups.set(key,{level,style,mold,homes:[]});
    groups.get(key).homes.push([x,y,z,a,width,drop,dye]);
  }
  function finish(){
    const pose=new T.Object3D();
    let count=0;
    for(const {level,style,mold,homes:all} of groups.values()){
      const homes=all.filter(h=>!hidden(...h));
      if(!homes.length)continue;
      if(!shapes.has(mold))shapes.set(mold,gallery(style,level).mesh(light.solid).geometry);
      const m=new T.InstancedMesh(shapes.get(mold),light.solid,homes.length);
      m.name='懸街 '+style+'-'+level;
      homes.forEach(([x,y,z,a,width,drop,dye],i)=>{
        pose.position.set(x,y,z);pose.rotation.y=a;
        pose.scale.set(width/18,drop/11,Math.min(1.11,width/14.3));
        pose.updateMatrix();
        m.setMatrixAt(i,pose.matrix);
        m.setColorAt(i,new T.Color(dye,dye*.984,dye*.957));
      });
      m.computeBoundingSphere();
      city.add(m);count+=homes.length;
    }
    return count;
  }
  return {add,finish,footing};
}

const rad=Math.PI/180;
// 以整條航線挑選面向河面和鏡頭的外牆。取樣區域比實際鏡頭寬，留給壓彎與側移。
export function prospects(path){
  const eyes=path.map(({x,y,z,pitch,yaw})=>({
    x,y,z,i:Math.sin(yaw*rad)*Math.cos(pitch*rad),j:Math.sin(pitch*rad),k:-Math.cos(yaw*rad)*Math.cos(pitch*rad)
  }));
  return function visible(x,y,z,a,reach){
    const sn=Math.sin(a),cs=Math.cos(a);
    let near=Infinity;
    for(const eye of eyes){
      const u=eye.x-x,v=eye.y-y,w=eye.z-z;
      const d=u*u+v*v+w*w;
      if(d>reach*reach||d>=near)continue;
      const ahead=-(u*eye.i+v*eye.j+w*eye.k);
      if(a===null){
        // 整棟民居連屋角和高出屋脊的小閣，向畫幅四周再留 21m 餘量。
        if(ahead+21<0||(ahead+21)**2<d*.279)continue;
      }else{
        const angle=u*sn+w*cs;
        if(ahead<1||ahead*ahead<d*.276||angle<7||angle*angle<.073*d)continue;
      }
      near=d;
    }
    return Math.sqrt(near);
  };
}
