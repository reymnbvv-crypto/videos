// 峰後三處舊觀。上層以泉水養林，下層仍有緩慢轉動的銅環和垂錘。
import { THREE as T } from '../../engine/three.js';
import { createPRNG, smoothstep } from '../../engine/core.js';
import { isles, spring } from './layout.js?v=b26cc527a80b';
import { Shop, colors as C, roof, pavilion, pagoda, pinnacle, rail, lantern } from './architecture.js?v=b26cc527a80b';
import { meridian, ledge } from './meridian.js?v=b26cc527a80b';
import { fbm } from './erosion.js?v=b26cc527a80b';
import { Block, value } from './masonry.js?v=b26cc527a80b';

const tau=2*Math.PI, {sin,cos}=Math;
const jade=0x296962,verdigris=0x4a8f7d,ochre=0xa96e34;

// 島底由幾塊互相咬合的岩脈斷面構成。節理和色帶共用世界座標。
function bed(i,light,fine){
  const [x,y,z,r,h]=isles[i],b=new Block(),rng=createPRNG(9563+i);
  const dir=.77-.71*i;
  function crag(dx,dz,w,l,deep,top,key,lean=0){
    const a=key*7.136+.36;
    // 顏色的取樣次數會隨精度改變，不要讓它影響下一塊岩層的位置。
    const tint=createPRNG(5183+i*511+key);
    const column=!key?84:key<6?36:17;
    const rows=key===0?49:key<6?34:17;
    const tip=.066+rng()*.239;
    const strata=rng()*.47;
    b.grid(fine?column:Math.round(column*.68),fine?rows:Math.round(rows*.78),(u,v)=>{
      const sn=sin(u*tau),cs=cos(u*tau);
      const knee=.514+.274*fbm(sn*2.37+a,cs*2.27+v*.64);
      const strataY=v*6.83+sn*.27-cs*.35+a;
      const grooves=.137*fbm(sn*4.74+a+v*.37,cs*3.98-a);
      const scale=tip+.25*v+.18*smoothstep(0.,.21,v)+.44*smoothstep(knee-.126,knee+.157,v);
      const edge=smoothstep(0,.064,v)*(1-smoothstep(.862,1,v));
      const profile=scale*(1+.18*fbm(sn*1.94+a,cs*2.12-a)+grooves-.057*Math.abs(sin(strataY*3.14159)));
      const dist=profile*edge;
      const px=dx+w*sn*dist+lean*(1-v);
      const pz=dz+l*cs*dist-.37*lean*(1-v);
      const noise=fbm(px*.072+i+v,pz*.049+v*.49);
      const shelf=.15*noise+.071*fbm(v*9+sn,cs+strata);
      const swell=(1-smoothstep(.82,1,v))*shelf;
      const py=(top+deep)*v-deep+w*(swell+.087*noise+.058*sn*edge);
      // 石匠沿著銅環運轉範圍削出一圈退縮的承台，外緣保留破碎岩塊。
      const shoulder=smoothstep(-.389,-.213,py/h);
      const upper=key>=80?.689:.546+.163*fbm(px*.051,pz*.036+i,3)-.171*sn*noise;
      const limit=r*(.572+.038*noise+upper*shoulder);
      const trim=Math.min(1,limit/Math.max(.01,Math.hypot(px,pz)));
      return [x+trim*(px*cos(dir)+pz*sin(dir)),y+py,z+trim*(pz*cos(dir)-px*sin(dir))];
    },(u,v,[px,py,pz])=>{
      const chips=fbm(px*.11+py*.07, pz*.18-py*.12);
      const warm=.64+.14*chips+.29*v+.136*tint();
      return value(v>.88?0x485934:chips>.29?0x967f67:0x6a7165,warm);
    },false,true);
  }
  crag(0,0,r*.979,r*.879,h*.626,0,0,-r*.157);
  for(let j=1;j<=5;j++){
    const t=(j-3)/3,d=Math.abs(t);
    const w=r*(.332+rng()*.155);
    const len=h*(.36+(1-d)*.31+rng()*.126+(j===[2,4,3][i]?.237:0));
    crag(r*t*.57,(rng()-.5)*r*.56,w,w*.76,len,-.091*r,j,-.149*r+.22*r*rng());
  }
  for(let j=0;j<19;j++){
    const a=tau*j/19+.5*i+.084*rng(),dist=r*(.48+.39*rng());
    const w=r*(.136+.173*rng()),l=w*(.59+rng()*.57);
    const d=(.217+.22*rng())*h, rise=(a>3.1&&a<5?.21:.094)*r;
    crag(sin(a)*dist,cos(a)*dist,w,l,d,rise*(rng()-.19),j+6,.13*r*cos(a+.49));
  }
  // 島下留下陡直的斷面和細長石筍。石筍先與大塊岩層相接，末端朝風口側傾斜。
  const scatter=createPRNG(35140+i);
  for(let j=0;j<17;j++){
    const a=tau*j/17+i*.73,dist=r*(.188+.251*scatter());
    const w=r*(.077+scatter()*.124);
    const length=.63+.21*scatter()+.185*scatter()**3;
    crag(sin(a)*dist,cos(a)*dist,w,w*.9,h*length,-.453*h,40+j,-.067*r*(1+scatter()));
  }
  // 外側的斜岩像在大山的斷層裡伸出來。保留取水口和道觀的平臺。
  for(const [j,side] of [-1,1].entries()){
    for(let k=0;k<5;k++){
      const dist=r*(.79+.146*scatter());
      const height=r*(.091+scatter()*.29)*(j===i%2?1:.364);
      const w=r*(.133+.105*scatter());
      crag(side*dist,(k-2)*.179*r,w,w*.81,h*(.213+.098*scatter()),height,61+j*7+k,-side*w*.47);
    }
  }
  if(i===0)for(const side of [-1,1]){
    const [u,v]=ledge(side,dir);
    crag(u,v,23.7,20.1,39.4,1.95,81+side,-side*4.2);
    crag(u+side*8.1,v+9.8,12.8,13.3,32.7,.82,85+side,-side*3.6);
  }
  const mesh=b.mesh(light.rock);mesh.name='浮島斷崖 '+(i+1);
  return {mesh,key:400+i,anchor:[x,y,z,r*1.16,r*1.11,1]};
}

function stoneLanding(b,width,depth){
  b.block(7,0,-4,0,width,8,depth,C.stone,width*1.11,depth*1.09);
  b.block(7,0,-.15,0,width*1.16,1.3,depth*1.17,C.plinth);
  for(const j of [-1,1]){
    const x=width*.419*j;
    b.block(7,x,-5,depth*.47,2,11,4.6,C.cloud);
    b.block(2,x,-1.23,depth*.54,2.86,1.41,2.84,C.copper);
  }
}

function spillway(b,i){
  const [x,y,z,w,a,speed]=spring(i);
  b.place(x,y,z,a,()=>{
    const width=w*1.74,depth=w*1.12+5;
    b.place(0,5.81,-depth*.46,0,()=>{
      stoneLanding(b,width,depth);
      pavilion(b,.62,width*.781,depth*.72,6.3,2,C.red,C.cloud,true);
      roof(b,0,6.3,0,width*1.26,depth*1.21,4.55,C.tile,2,.42,C.brass);
      for(const side of [-1,1]){
        rail(b,side*width*.365,.31,depth*.541,width*.331,1.32,1);
        lantern(b,side*width*.384,4.84,depth*.46,1.264);
      }
    });
    b.block(3,0,-.24,depth*.128,w*1.27,5.73,.932,C.soot);
    b.channel(0,depth*.126,w*1.03,1.74,0,speed,
      ()=>b.block(9,0,.242,depth*.126,w*1.03,.271,1.74,0x5ba19c),0,a);
    for(const side of [-1,1]){
      b.block(7,side*w*.643,.6,depth*.175,w*.23,8.6,3.45,C.plinth);
      b.block(2,side*w*.643,2.49,depth*.21,w*.257,1.151,3.13,C.brass);
      b.block(1,side*w*.645,-3.27,depth*.14,w*.318,1.61,3.48,C.red);
      for(let j=0;j<4;j++){
        b.beamOf(2,[side*w*.514,.75,j-1.41],[side*w*.514,3.27,j+.47],.29,C.copper);
      }
    }
    b.block(7,0,3.27,depth*.139,w*1.21,1.86,2.19,C.stone);
    b.block(2,0,2.88,depth*.208,w*1.19,.43,.65,C.brass);
  });
}

function summit(b,i,trees){
  const [x,y,z,r]=isles[i],a=.74-i*.22;
  const height=[63,105,32][i];
  b.place(x,y,z,a,()=>{
    b.column(7,0,0,0,[[r*.56,-.291*r],[r*.527,-.45],[r*.542,.647],[0,.647]],18,C.stone);
    b.column(7,0,.8,0,[[r*.553,-.476],[r*.544,.78],[0,.78]],18,C.plinth);
    const dx=i===1?-.12*r:.039*r;
    pagoda(b,dx,1.42,(i?-.086:.047)*r,height,[3,7,2][i],2,[4,2,1][i]);
    if(i!==2){
      // 正殿兩翼保留空隙，讓背光穿過廊柱與小樓。
      for(const side of [-1,1]){
        const dist=side*r*(i?.58:.568);
        const w=r*(side>0?.18:.134);
        b.place(dist,.39,.13*r,.28*side,()=>{
          stoneLanding(b,w*1.41,w*1.31);
          if(i===1&&side>0)pagoda(b,0,.43,0,r*.412,3,1,0);
          else{
            pavilion(b,.41,w,w*.91,w*.71,1,C.red,C.chalk,true);
            roof(b,0,w*.71,0,w*1.61,w*1.61,w*.58,C.black,2,.11,C.brass);
            pinnacle(b,0,w*1.09,0,w*.49);
          }
        });
      }
      for(let j=0;j<11;j++){
        const a=tau*(j+.29)/11;
        const k=.528*r;
        b.place(sin(a)*k,1.37,cos(a)*k,a,()=>rail(b,0,0,0,k*.57,1.47,2));
      }
      // 景深裡的觀象柱，有側逆光時可和山尖分開。
      for(const side of [-1,1])b.place(side*r*.394,1,r*.352,0,()=>{
        const h=r*(i?.265:.314);
        b.column(7,0,0,0,[[h*.077,-4],[h*.057,h*.79]],8,C.chalk);
        pinnacle(b,0,h*.65,0,h*.697);
        lantern(b,0,h*.71,0,2.1);
      });
    }
  });
  const grove=createPRNG(548+i);
  for(let j=0;j<10;j++){
    const a=.484+.624*j, d=r*(.524+grove()*.189),w=r*(.046+grove()*.037);
    trees.push([x+d*sin(a),y-.42,z+d*cos(a),w]);
  }
  spillway(b,i);
}

// 青銅表尺沿外圈等分。鉚接的軌道人字架固定在岩壁，帶垂錘的齒環繞共同的軸轉動。
function bearings(b,light,i,group,fine){
  const [x,y,z,r,h]=isles[i],s=i===2?.69:1;
  const under=y-h*(i===0?.475:.467);
  const radius=r*(i===0?.887:.836),girth=radius*(i===0?.076:.057);
  const n=fine?96:48;
  const ring=(shop,R,at,t,thick,col,metal=2)=>{
    const hi=at+t/2,lo=at-t/2;
    shop.column(metal,0,0,0,[[R-thick,lo],[R,lo],[R,hi],[R-thick,hi],[R-thick,lo]],n,col);
  };
  b.place(x,under,z,0,()=>{
    const rr=radius*.881;
    ring(b,rr,0,girth*1.25,girth*1.15,jade);
    for(const dy of [-.68,.68])ring(b,rr+.54,dy*girth,girth*.223,girth*1.23,C.copper);
    for(let j=0;j<8;j++){
      const a=tau*j/8+.531;
      b.place(0,0,0,a,()=>{
        const up=h*.303;
        b.beamOf(2,[0,.42,rr-2],[0,up,r*.89],2.04*s,C.bronze,2.91*s);
        b.beamOf(3,[0,up*.317,rr],[0,up*.713,r*.56],1.79*s,C.iron);
        b.block(2,0,up,r*.849,3.3*s,4.6*s,r*.35,C.copper);
        b.block(2,0,0,rr*.827,2.7*s,3.6*s,rr*.27,C.brass);
        for(const side of [-1,1]){
          b.beamOf(2,[side*6.57*s,up+.6,r*.858],[0,girth*1.04,rr*.977],.78*s,C.brass);
          b.beamOf(3,[side*1.08*s,-girth*.27,rr*.91],[side*2.1*s,-.196*h,r*.344],1.22*s,C.iron);
        }
      });
    }
    // 兩個大島的斜環採不同傾角，從谷口回望時可讀出正面與背面的距離。
    if(i!==2)b.place(0,0,0,i===0?.81:.28,()=>{
      const first=b.xyz.length,R=r*(i===0?1.155:1.12);
      const tilt=i===0?-.331:.248;
      ring(b,R,0,1.84,1.94,C.copper);
      for(const v of [-1,1])ring(b,R+.218,v*.849,.42,1.4,C.brass);
      for(let j=0;j<24;j++)b.place(0,0,0,tau*j/24,()=>{
        b.block(2,0,0,R,1.3,2.92,2.93,verdigris);
        if(j%6===0){
          b.column(2,0,0,R,[[.21,-5],[2.39,-1.93],[2.39,1.93],[.21,5]],9,C.brass);
          b.block(5,0,0,R+2.32,1.14,1.12,.34,C.lantern);
        }
      });
      for(let n=first;n<b.xyz.length;n+=3){
        const u=b.xyz[n],v=b.xyz[n+1];
        b.xyz[n]=u*cos(tilt)-v*sin(tilt);
        b.xyz[n+1]=u*sin(tilt)+v*cos(tilt);
      }
      // 固定叉架留在旋轉圈上方。
      for(const j of [-1,1]){
        b.beamOf(2,[0,1.18,j*R],[0,.165*h,j*rr],1.92,C.bronze);
        b.beamOf(2,[0,.165*h,j*rr],[0,.175*h,j*r*.41],2.15,C.copper);
      }
    });
    // 一條較小的承力圈箍住島底，不讓下層只剩單一尖角。
    ring(b,r*.418,-h*.231,girth*.68,girth*.632,C.bronze);
    ring(b,r*.431,-h*.222,girth*.227,girth*.68,verdigris);
    for(let j=0;j<10;j++){
      const a=tau*(j+.34)/10;
      b.place(0,0,0,a,()=>{
        const length=h*(.129+.07*(j%3)),z=r*.411;
        b.beamOf(3,[0,-h*.219,z],[0,-h*.219-length,z],.32*s,C.iron);
        lantern(b,0,-h*.219-length,z,1.84*s);
        b.column(2,0,-h*.219-length,z,[[.15,-3],[.913,-.83],[.3,-.49]],7,C.brass);
      });
    }
  });
  const belt=new Shop();
  ring(belt,radius,0,girth*.763,girth*.98,jade);
  ring(belt,radius+.1,0,girth*.174,girth*.34,0x478879,5);
  for(const side of [-1,1]){
    ring(belt,radius+.21,girth*.427*side,girth*.19,girth*1.16,C.brass);
  }
  for(let j=0;j<72;j++){
    belt.place(0,0,0,tau*j/72,()=>{
      const h=girth*(j%6?.731:1.52);
      belt.block(2,0,0,radius+.27,.79*s,h,.74*s,j%6?ochre:C.gold);
      if(j%9===0){
        belt.block(2,0,0,radius+.29,4.92*s,girth*1.34,2.68*s,C.bronze,3.1*s,3.08*s);
        belt.block(5,0,0,radius+1.83*s,1.66*s,1.74*s,.351*s,0xffc16f);
        belt.column(2,0,-.47*girth,radius,[[.18,-7.84*s],[1.49*s,-1.91*s],[1.32*s,0]],8,C.copper);
      }
    });
  }
  const rotor=belt.mesh(light.solid);
  rotor.name='司辰環 '+(i+1);rotor.position.set(x,under,z);group.add(rotor);
  return t=>{rotor.rotation.y=i*.41+t*[.102,-.043,.127][i];};
}

function ropeway(b){
  const [x,y,z,r]=isles[1],[u,v,w,k]=isles[2],dx=u-x,dz=w-z;
  const yaw=Math.atan2(dx,dz),length=Math.hypot(dx,dz);
  b.place(x,y,z,yaw,()=>{
    const begin=r*.783,stop=length-k*.731;
    const drop=v-y;
    const point=(f,side,raised=0)=>[side,drop*f-17.4*4*f*(1-f)+raised,begin+(stop-begin)*f];
    for(let j=0;j<24;j++){
      const a=j/24,c=(j+1)/24;
      b.beamOf(1,point(a,0),point(c,0),3.94,C.cedar,1.12);
      for(const side of [-1,1]){
        const q=side*1.86;
        b.beamOf(2,point(a,q,2.11),point(c,q,2.11),.278,C.brass);
        const p=f=>point(f,q,16.71-48*f*(1-f));
        b.beamOf(3,p(a),p(c),.48,C.iron);
        b.beamOf(3,p(a),point(a,q),.21,C.copper);
      }
    }
    for(const f of [0,1])b.place(...point(f,0),0,()=>{
      stoneLanding(b,8.97,13.72);
      for(const s of [-1,1])b.block(1,s*2.46,8.11,0,1.52,17.35,1.51,C.red);
      b.block(1,0,16.73,0,10.72,1.74,2.83,C.red);
      roof(b,0,17.46,0,12.78,8.33,4.13,C.tile,2,.28,C.copper);
    });
  });
}

export function sanctuaries(city,world,light,fine){
  const parcels=[],trees=[],drives=[];
  const rings=new T.Group();light.moving.add(rings);
  for(const i of isles.keys()){
    const parcel=bed(i,light,fine);
    parcels.push(parcel);world.add(parcel.mesh);
    const b=new Shop();
    summit(b,i,trees);
    drives.push(bearings(b,light,i,rings,fine));
    if(i===0)drives.push(meridian(b,light,rings,fine));
    if(i===1)ropeway(b);
    const mesh=b.channelMesh(light);mesh.name='山巔道觀 '+(i+1);city.add(mesh);
  }
  return {parcels,trees,rings,update(t){for(const step of drives)step(t);}};
}
