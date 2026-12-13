// 天河渡槽。兩側石拱承重，內弧另有木楔、箍條與銅管。中間的拱口就是航線穿越的位置。
import { THREE as T } from '../../engine/three.js';
import { createPRNG } from '../../engine/core.js';
import { viaduct, tide } from './layout.js?v=56b5e6153531';
import { Shop, colors as C, roof, lantern, pavilion, rail, pinnacle } from './architecture.js?v=56b5e6153531';
import { value } from './masonry.js?v=56b5e6153531';
import { worker } from './trade.js?v=56b5e6153531';
import { air } from './daylight.js?v=56b5e6153531';

const pi=Math.PI,tau=pi*2;
const {span,cap,rise,base}=viaduct;
const half=(span-16)*.5;

// 迎水面的巡檢迴廊。每一層包住石墩，兩側鐵爬梯可直達水尺與底層閥室。
function gauge(b,x,detail){
  const z=16.6;
  for(let k=0;k<4;k++){
    const y=base-16.4-25.97*k;
    const w=17.77+1.113*k,reach=z+8.741+k*.587;
    b.block(1,x,y+.78,reach-3.187,w,.637,7.459,C.cypress);
    b.block(2,x,y+.516,reach+.491,w+.242,.289,.42,C.copper);
    rail(b,x,y+1.106,reach+.354,w-.346,1.241,detail?2:1);
    for(const s of [-1,1]){
      const u=x+s*(w*.5-.842);
      b.place(u,y,reach-2.851,pi*s*.5,()=>rail(b,0,1.106,0,6.47,1.241));
      b.beamOf(1,[u,y+.364,reach],[x+s*5.183,y-5.88,z-.71],.724,C.red);
      b.beamOf(2,[x+s*3.76,y+.36,reach],[x+s*2.44,y-4.23,z+2.74],.391,C.bronze);
      b.block(1,u,y-.047,reach-3.236,.654,.843,8.155,C.red);
      b.block(2,u,y-.047,reach+.822,.786,.662,.268,C.copper);
      if(k%2===0){
        b.block(3,u,y-.837,reach,.132,1.483,.138,C.iron);
        lantern(b,u,y-2.435,reach,1.69,detail);
      }
      if(detail){
        for(let j=0;j<4;j++){
          const h=y-5.858-5.982*j;
          b.block(3,x+s*6.847,h,z+2.619,1.958,.448,5.72,C.iron);
          b.block(2,x+s*6.847,h,z+5.414,1.716,.734,.364,C.bronze);
        }
      }
    }
    if(k%2===1){
      b.block(11,x,y+4.411,reach-3.814,13.079,6.548,3.44,k===3?0x76482c:0x906852);
      b.block(1,x,y+7.72,reach-3.49,15.416,1.072,4.649,C.cypress);
      roof(b,x,y+8.094,reach-3.291,18.164,7.811,3.22,C.black,detail?2:1,.612);
      for(const s of [-1,1]){
        b.block(1,x+6.603*s,y+4.436,reach-1.438,.468,6.766,.414,C.red);
        b.block(2,x+6.599*s,y+6.983,reach-1.438,.83,.72,.881,C.bronze);
      }
    }
    if(detail&&k<2)worker(b,x+5.197*(k===0?1:-1),y+1.097,reach-.612,.48,k?C.turquoise:C.chalk,k);
  }
  b.block(3,x,base+37.439,z+2.43,7.933,15.139,.919,C.iron);
  for(let i=0;i<9;i++){
    b.block(1,x,base+31.047+1.581*i,z+3.07,7.132,.688,.693,C.cypress);
    b.block(2,x,base+31.176+1.581*i,z+3.521,7.099,.114,.831,C.bronze);
  }
  for(const s of [-1,1]){
    const at=x+s*6.866;
    b.column(3,at,0,z+4.807,[[.486,tide+4],[.486,base-12.177]],10,0x354341);
    b.block(1,x+s*3.842,base+37.319,z+3.352,.48,15.549,.716,C.red);
    b.beamOf(2,[x+s*3.766,base+31.066,z+3.816],[x,base+37.618,z+3.834],.415,C.copper);
    b.beamOf(2,[x+s*3.766,base+43.872,z+3.816],[x,base+37.618,z+3.834],.415,C.copper);
  }
  if(detail)for(const p of [-1,1]){
    const u=x+10.793*p;
    for(const v of [-.598,.598])b.block(3,u+v,6.71,z,.163,105.38,.195,C.iron);
    for(let step=0;step<121;step++)b.block(2,u,-43.61+step*.85,z,1.321,.144,.231,C.bronze);
    for(let step=0;step<16;step++)b.block(3,u,-43.61+step*6.69,z-1.916,1.719,.53,4.018,C.iron);
  }
}

// 銅格燈嵌在每四片拱券的橫梁裡。罩口依弧面轉向拱心，燈芯留在遮雨檐下。
function soffit(b,x,y,z,angle){
  const start=b.xyz.length;
  b.block(3,0,.032,0,2.028,.731,2.224,C.iron);
  b.block(2,0,-.303,0,2.162,.242,2.327,C.copper);
  b.block(14,0,-.738,0,1.557,.739,1.543,C.lantern,1.823,1.814);
  for(const s of [-1,1]){
    b.block(3,s*.801,-1.089,0,.113,.196,1.807,C.iron);
    b.block(3,0,-1.09,s*.799,1.73,.188,.142,C.iron);
    b.block(2,s*.349,-1.142,0,.124,.102,1.595,C.bronze);
    b.block(2,0,-1.142,s*.349,1.614,.102,.115,C.bronze);
    for(const t of [-1,1])b.beamOf(3,[s*.891,-.309,t*.866],[s*.788,-1.108,t*.792],.146,C.iron);
  }
  const c=Math.cos(angle),s=Math.sin(angle);
  b.wick(x+1.065*s,y-1.065*c,z,1.11);
  for(let j=start;j<b.xyz.length;j+=3){
    const u=b.xyz[j],v=b.xyz[j+1];
    b.xyz[j]=x+u*c-v*s;b.xyz[j+1]=y+u*s+v*c;b.xyz[j+2]+=z;
  }
}

function pier(b,x,central,fine) {
  if(central)gauge(b,x,fine);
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
            b.wick(0,y+3.94,outer+1.041,1.52);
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
      roof(b,x,base+26,z+2.05*sign,16,10.43,5.1,C.tile,fine?3:2,.5);
      // 燈下巡檢台的窗櫺和上渠的階口。
      if(fine)b.place(x,base,z,sign<0?pi:0,()=>{
        b.block(0,0,23.23,2.66,7.86,3.76,.41,C.soot);
        b.block(1,0,23.14,2.75,1.87,3.36,.38,C.cedar);
        b.block(3,0,23.11,2.97,.12,3.54,.095,C.iron);
        for(const k of [-1,1]){
          const u=2.31*k;
          b.wick(u,23.55,3.013,1.04);
          b.block(5,u,23.55,2.82,1.93,1.31,.126,0xb6541a);
          for(let n=-2;n<=2;n++)b.block(1,u+.456*n,23.53,2.99,.156,2.03,.159,C.cypress);
          for(let j=0;j<3;j++)b.block(1,u,22.79+.692*j,2.99,2.372,.122,.172,C.red);
          b.block(2,.248*k,22.734,2.99,.135,.309,.14,C.brass);
          b.block(1,4.82*k,23.48,4.54,.396,4.62,.39,C.red);
          b.block(2,4.82*k,25.51,4.54,.64,.61,.62,C.bronze);
        }
        if(sign>0) {
          worker(b,x>viaduct.x?-2.46:1.83,21.38,4.641,x>viaduct.x?-.431:.266,C.chalk,1);
          if(x>viaduct.x)worker(b,.079,21.38,3.581,.145,C.turquoise,2);
        }
      });
      for(const u of [-1,1])lantern(b,x+4*u,base+19,z+5.44*sign,2.01);
    }
  }
}

// 承重石塊面向河谷磨出兩道斜角，拱頂的鎖石加厚。灰縫有實際深度。
function voussoir(b,point,i,n,random){
  const upper=i===n/2||i===n/2-1;
  const z=upper?15.471:14.91+.26*random();
  const tint=value(upper?0xa78a61:0x897f6d,.795+.39*random());
  const edge=(gap,margin,depth)=>[
    point((i+gap)/n,depth,.404+margin),point((i+gap)/n,depth,5.216-margin),
    point((i+1-gap)/n,depth,5.216-margin),point((i+1-gap)/n,depth,.404+margin)
  ];
  const hidden=edge(.014,0,14.39),front=edge(.022,.019,z-.117),finish=edge(.071,.164,z);
  b.mode=7;
  b.quad(...finish,tint);
  for(let j=0;j<4;j++){
    const k=(j+1)%4;
    b.quad(hidden[j],hidden[k],front[k],front[j],C.stone);
    b.quad(front[j],front[k],finish[k],finish[j],tint);
  }
  if(i%3===1||upper){
    const u=(i+.5)/n;
    b.beamOf(2,point(u,z,1.116),point(u,z,4.691),.651,upper?C.brass:C.bronze,.439);
    for(const shift of [1.649,4.087]){
      const [x,y]=point(u,z,shift);
      b.mode=3;
      b.grid(8,3,(a,_,k,j)=>{
        const r=[.463,.417,.393,.031][j],d=[.126,.376,.475,.475][j];
        return [x+r*Math.cos(a*tau),y+r*Math.sin(a*tau),z+d];
      },C.iron,false,true);
    }
  }
}

// 渠中壓力水經拱上兩道管線沿墩壁引入城內。巡檢台懸挑在主管的正下方。
function outlets(b,x,q){
  const r=createPRNG(71931+Math.floor(x)*11);
  for(const s of [-1,1]){
    const at=(u,v,w)=>[x+u*s,v,w];
    const pipe=(radius,y,z,turn,metal)=>{
      const start=5.259,first=turn-3.47;
      const band=(a,b0,f,n=16)=>{
        b.mode=f?2:3;
        b.grid(n,a.length-1,(t,_,j,k)=>b0(a[k][0],a[k][1]*radius*Math.cos(t*tau),
          a[k][1]*radius*Math.sin(t*tau)),f||metal,s<0,true);
      };
      const straight=(u,h,d)=>at(u,y+h,z+d);
      const down=(v,h,d)=>at(turn+h,v,z+d);
      const collar=[[-.615,1],[-.521,1.232],[-.261,1.267],[-.218,1.471],[.196,1.469],[.278,1.239],[.541,1.2],[.632,1]];
      band([[start,1],[first,1]],straight);
      b.mode=3;
      b.grid(16,12,(u,v)=>{
        const a=v*pi*.5,d=3.47+radius*Math.cos(tau*u);
        return at(first+d*Math.sin(a),y-3.47+d*Math.cos(a),z+radius*Math.sin(tau*u));
      },metal,s<0,true);
      band([[y-3.47,1],[105.54,1]],down);
      for(const u of [11.285,18.425,26.616,33.489,39.53]){
        if(u>first-1)continue;
        band(collar,(a,h,d)=>straight(a+u,h,d),u<13?C.copper:C.bronze);
      }
      for(const level of [107.016,114.271,120.757]){
        if(level>y-4.136)continue;
        band(collar,(a,h,d)=>down(a+level,h,d),C.copper);
      }
      // 末端用回彎入牆，免去空中截斷的管口。
      b.mode=3;
      b.grid(16,12,(u,v)=>{
        const a=v*pi*.5,d=z-13.24+radius*Math.sin(tau*u);
        return at(turn+radius*Math.cos(tau*u),105.54-d*Math.sin(a),13.24+d*Math.cos(a));
      },metal,s<0,true);
    };
    pipe(1.05,124.03,17.692,44.167,0x31504e);
    pipe(.588,126.886,17.94,47.373,0x69402b);
    for(const u of [12.612,21.833,31.139,40.428]){
      b.block(1,...at(u,122.176,16.163),1.14,.676,6.021,C.cedar);
      b.beamOf(3,at(u,125.962,14.127),at(u,122.149,19.174),.427,C.iron);
      b.block(2,...at(u,124.666,19.049),.462,5.807,.349,C.bronze);
    }
    b.block(1,...at(33.672,118.174,20.518),32.731,.65,3.202,C.cypress);
    b.block(2,...at(33.67,117.874,22.143),32.762,.462,.237,C.bronze);
    rail(b,...at(33.67,118.517,21.923),32.64,1.387,q);
    for(let j=0;j<7;j++){
      const u=18.681+4.951*j;
      if(j===5)continue;
      b.block(1,...at(u,117.456,17.421),.693,.967,10.246,C.red);
      b.beamOf(3,at(u,114.015,13.672),at(u,117.391,21.413),.447,C.iron);
      b.block(2,...at(u,117.492,22.551),.441,.617,.266,C.copper);
      if(q===2&&j%3===1){
        b.block(3,...at(u,116.884,21.611),.116,1.251,.112,C.iron);
        lantern(b,...at(u,115.578,21.634),1.462,true);
      }
    }
    // 減壓閥前的閥桿與可供兩人操作的手輪。銅柱上留出轉動餘量。
    for(const u of [24.886,36.387]){
      b.column(3,...at(u,121.29,17.72),[[1.24,-2.843],[1.031,-2.277],[.94,-.413],
        [1.378,-.202],[1.46,.329],[1.239,2.729]],13,C.iron);
      const y=120.282,z=19.369;
      b.block(2,...at(u,y,z-1),.432,.431,2.197,C.copper);
      b.mode=2;
      b.grid(24,5,(v,_,i,j)=>{
        const [a,w]=[[1.055,-.117],[1.245,-.106],[1.263,.111],[1.076,.156],[1.044,.03],[1.055,-.117]][j];
        return at(u+a*Math.cos(v*tau),y+a*Math.sin(v*tau),z+w);
      },C.copper,s<0,true);
      for(let j=0;j<5;j++)b.beamOf(2,at(u,y,z),at(u+1.211*Math.cos(tau*j/5),y+1.211*Math.sin(tau*j/5),z),.146,C.brass);
      b.block(3,...at(u,y,z+.041),.571,.544,.455,C.iron);
      if(q===2){
        worker(b,...at(u-1.994,118.505,20.452),s*1.812,r()>.49?C.chalk:C.turquoise,1);
        for(let k=0;k<8;k++)b.block(2,...at(u-1.17+.334*k,118.526,20.102),.116,.078,2.663,C.bronze);
      }
    }
    if(q===2){
      for(let n=0;n<24;n++){
        b.block(1,...at(48.926,119.13+n*.822,20.369),1.751,.159,.219,C.cedar);
      }
      for(const h of [-.813,.813])b.block(3,...at(48.926+h,129.112,20.33),.17,21.264,.219,C.iron);
    }
  }
}

function arch(b,x,q,id){
  const n=q===2?44:24,thick=13.4;
  const point=(f,z,dr=0)=>[x+(half+dr)*Math.cos(f*pi),base+(rise+dr)*Math.sin(f*pi),z];
  const r=createPRNG(741+id*393),stone=createPRNG(117+id*7);
  if(q)outlets(b,x,q);
  for(let i=0;i<n;i++){
    const u=i/n,v=(i+1)/n;
    if(q)voussoir(b,point,i,n,stone);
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
            soffit(b,ux,y,z,u*pi-pi*.5);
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
  ring([[.21,.48],[.14,.61],[0,.64]],q===2?14:5,q?0xe8a253:0xb98249);
  for(let i=0;i<24;i++){
    const u=tau*i/24;
    const p=(d,a,h)=>[x+r*d*Math.cos(a),y+r*d*Math.sin(a),z+r*h];
    if(i%2===0)b.beamOf(2,p(.31,u,.21),p(.89,u+.23,.18),r*.080,C.copper,r*.104);
    b.beamOf(i%3||q===2?2:5,p(.81,u,.14),p(.95,u,.19),r*.032,C.brass,r*.085);
    if(q&&i%3===0)b.beamOf(2,p(.96,u,.15),p(1.29,u,.171),r*.085,C.brass,r*.091);
  }
}

// 主跨的鎖石嵌一面日晷，旁跨保留銅色的導水輪。弧形刻度按十二時辰分組。
function gnomon(b,x,y,z,q){
  const point=(a,r,h)=>[x+Math.cos(a)*r,y+Math.sin(a)*r,z+h];
  const ring=(profile,c)=>{
    b.mode=2;
    b.grid(q===2?96:48,profile.length-1,(u,v,k,j)=>point(u*tau,...profile[j]),c,false,true);
  };
  ring([[1.43,-1.47],[8.66,-1.47],[9.71,-.872],[9.328,.042],[8.84,.497],[7.33,.323]],0x374542);
  ring([[8.97,.291],[9.18,.631],[9.453,.541],[9.614,.225]],C.bronze);
  for(let k=0;k<12;k++){
    const a=k*tau/12;
    b.beamOf(2,point(a,8.369,.323),point(a,10.162,.293),k%3?.68:1.476,C.bronze,.921);
    b.beamOf(2,point(a,8.634,.792),point(a,9.613,.813),.313,C.brass,.147);
    const outward=k%3===0?11.163:10.128;
    for(const side of [-1,1]){
      b.beamOf(2,point(a+side*.164,8.653,.203),point(a,outward,.131),.382,C.copper);
      if(q===2)for(let j=1;j<=3;j++){
        const f=a+side*j*tau/84;
        b.beamOf(2,point(f,8.481,.377),point(f,8.99,.464),.13,C.copper,.176);
      }
    }
  }
  b.beamOf(2,point(0,0,3.29),point(.767,6.63,5.832),.427,C.brass,.677);
  b.beamOf(2,point(.767,3.721,1.384),point(.767,6.63,5.832),.279,C.bronze);
}

function channel(b,x,q) {
  b.block(7,x,cap-1.96,0,span,4.08,32.3,C.stone);
  // 沿同一條渠計算距離。五座拱口交界處，側流及水紋的相位連續。
  b.channel(x,0,15.78,span,Math.PI*.5,3.66,
    ()=>b.block(9,x,cap+1.9,0,span,.21,15.78,0x668688),50+viaduct.x+2*span-x);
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
      b.block(3,u+1.45,cap+6.726,s*18,.124,.641,.122,C.iron);
      lantern(b,u+1.45,cap+5.61,s*18,1.6,q===2);
      if(q===2){
        b.block(3,u,cap-2.866,s*19.7,.136,.533,.143,C.iron);
        lantern(b,u,cap-3.78,s*19.7,1.45,true);
      }
    }
  }
  // 日輪背後的交叉抱箍和兩道穿牆梁，承托離牆的輪軸。
  const y=cap-12.71;
  for(const side of [-1,1]) {
    b.block(3,x+side*4.77,y+.34,15.17,1.82,11.31,4.67,C.iron);
    b.block(1,x+side*4.77,y+.42,15.48,1.42,12.96,4.31,C.red);
    b.beamOf(2,[x-5.71,y-side*4.83,16.13],[x+5.73,y+side*4.83,16.13],1.48,C.bronze,1.25);
  }
  b.block(2,x,y,15.07,4.17,4.17,4.66,C.copper);
  const principal=x===viaduct.x;
  if(principal)gnomon(b,x,y,17.82,q);
  dial(b,x,y,17.82,principal?7.85:6.592,principal?q:false);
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
    if(x===viaduct.x-1.5*span){
      // 第五輪向渡槽取水。北半為值房，南半改設平臺，雙管得以穿過樓板。
      b.place(0,.93,-11.25,0,()=>{
        pavilion(b,0,16.21,15.82,6.36,1,C.red,C.oiled);
        roof(b,0,6.33,0,21.62,19.36,5.67,C.tile,1,.29,C.copper);
      });
      b.block(7,-1.79,4.18,10.11,20.15,6.08,16.8,C.stone);
      b.block(1,-1.86,7.63,11.87,25.38,1.49,21.48,C.cypress);
      b.block(2,-1.86,8.43,11.87,25.71,.45,21.79,C.bronze);
      b.block(11,-1.71,4.29,18.54,15.96,5.37,.81,C.oiled);
      for(const s of [-1,1]){
        const u=-2.33+s*7.15;
        b.block(3,u,10.89,12.61,1.44,5.05,14.39,C.iron);
        b.block(1,u,12.72,13.62,2.09,1.54,18.34,C.red);
        b.block(2,u,11.26,18.49,2.14,.62,1.57,C.brass);
        b.beamOf(1,[u,1.19,14.73],[u,7.13,21.18],1.19,C.cedar);
        b.beamOf(1,[u,2.14,10.73],[u+4.22*s,7.08,10.73],1.21,C.scarlet);
        b.block(1,u,4.23,18.86,1.17,6.42,1.48,C.scarlet);
        lantern(b,u*.71,5.64,19.47,1.64);
      }
      rail(b,-1.86,8.59,22.28,24.94,1.28);
    }else{
      b.place(0,0,0,pi/2,()=>{
        pavilion(b,1.14,35.91,16.23,9.11*scale,q,C.scarlet,C.chalk);
        roof(b,0,8.91*scale,0,40.61,22.73,6.26*scale,C.turquoise,q,.61);
      });
    }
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
  // 臂座穿入石拱。斜撐向上吃進胸牆，鏈環從外端的銅叉間落下。
  const a=elevation;
  b.block(3,x,a+1.97,14.05,3.91,5.87,2.24,C.iron);
  b.block(1,x,a+1.24,16.37,2.77,2.51,8.09,C.cypress);
  b.block(1,x,a+1.28,17.198,2.791,.56,6.87,C.red);
  for(const k of [-1,1]){
    b.beamOf(3,[x+k*1.01,a+1.74,19.23],[x+k*1.12,a+6.63,13.01],.45,C.iron,.65);
    b.beamOf(2,[x+k*1.09,a+2.53,19.53],[x+k*1.09,a+6.75,13.41],.21,C.brass,.28);
    b.block(3,x+k*.777,a-.34,z,.44,1.77,1.37,C.iron);
    b.block(2,x+k*.774,a-1.08,z,.59,.57,1.29,C.copper);
    b.column(2,x+k*1.062,a+2.537,z,[[.321,-.319],[.29,.152],[.147,.269],[0,.437]],9,C.brass);
  }
  b.beamOf(2,[x-1.326,a-1.021,z],[x+1.326,a-1.021,z],.478,C.copper);
  for(const d of [15.68,18.31,20.069]){
    b.block(2,x,a+1.24,d,2.934,2.59,.391,d===18.31?C.copper:C.bronze);
    for(const r of [-1,1]){
      b.block(2,x+1.48*r,a+1.51,d,.097,.258,.256,C.brass);
      b.block(2,x+1.48*r,a+.697,d,.097,.258,.256,C.brass);
    }
  }
  // 端面用三圈同心的銅鉚盤封住榫頭。
  b.mode=2;
  b.grid(24,7,(u,v,i,j)=>{
    const r=[0,1.276,1.24,.929,.78,.38,.24,0][j];
    const d=[.0,.02,.26,.18,.34,.29,.56,.58][j];
    return [x+r*Math.cos(tau*u),a+1.241+r*Math.sin(tau*u),20.45+d];
  },(u,v,p,i,j)=>[C.bronze,C.bronze,C.brass,C.iron,C.copper,C.brass,C.brass,C.gold][j],false,true);
  for(let k=1;k<19;k++){
    const y=elevation-k*1.04;
    const sin=k%2?.113:.955;
    b.mode=3;
    b.grid(12,4,(a,l,i,j)=>{
      const u=a*tau, v=l*tau;
      const d=(.33+.19*Math.cos(v))*Math.cos(u),p=(.89+.18*Math.cos(v))*Math.sin(u);
      return [x+d*sin+.135*Math.sin(v),y+p,z+d*(1-sin)+.136*Math.sin(v)];
    },C.iron,false,true);
  }
  // 鏤空燈籠的攢尖頂、壓條與銅質垂飾。
  b.wick(x,h-1.15,z,2.76);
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

// 拱門正面的織錦。邊飾收成波紋，日輪與飛艇側面的印記相呼應。
const silkVert=/* glsl */`
varying vec3 land;
varying vec3 N;
varying vec2 mark;
void main(){
  mark=uv;
  N=mat3(modelMatrix)*normal;
  land=(modelMatrix*vec4(position,1.)).xyz;
  gl_Position=projectionMatrix*viewMatrix*vec4(land,1.);
}
`;
const silkFrag=air+/* glsl */`
varying vec3 N;
varying vec2 mark;
float line(float d,float halfWidth,float pixel){
  return 1.-smoothstep(halfWidth-.46*pixel,halfWidth+.57*pixel,abs(d));
}
void main(){
  vec2 q=vec2(mark.x-.5,mark.y*3.247);
  float width=clamp(length(fwidth(q)),.002,.135);
  float edge=.5-abs(q.x);
  float braid=max(line(edge-.071,.017,width),line(edge-.039,.005,width));
  braid=max(braid,line(q.y-.124,.029,width));
  vec2 p=q-vec2(0.,.824);
  float r=length(p);
  float wheel=line(r-.315,.019,width)+line(r-.171,.032,width);
  wheel+=line(r-.056,.062,width)+line(r-.366,.012,width);
  float turn=atan(p.y,p.x+.0001)*1.909859;
  float vane=abs(fract(turn+.5)-.5)*.136+.195-r*.11;
  wheel+=line(vane-.17,.023,width)*line(r-.251,.060,width);
  vec2 mountain=vec2(q.x,q.y-1.823);
  float fold=mountain.y+.863*abs(mountain.x);
  float trail=line(fold,.017,width)+line(fold+.142,.037,width);
  float tide=line(fract(q.y*4.4-.31*cos(q.x*14.)+.5)-.5,.089,width*4.4)*smoothstep(2.235,2.367,q.y);
  float medal=max(braid,min(1.,wheel+trail+tide)*smoothstep(.074,.109,edge));
  vec4 dyeLot=texture(grain,q*vec2(.822,.186));
  float pleat=sin(20.31*q.x+1.13*q.y+.14*dyeLot.a);
  float silk=(.67+.39*texture(grain,q*vec2(.17,.58)).g+.171*dyeLot.r)*(.91+.11*pleat);
  vec3 n=normalize(N)*(gl_FrontFacing?1.:-1.);
  float gild=sat(medal*silk);
  vec3 dye=mix(vec3(.436,.029,.015),vec3(.199,.009,.006),step(edge,.085))*(1.-.35*smoothstep(1.306,2.242,q.y));
  dye=mix(dye,vec3(1.,.474,.069),gild)*silk;
  float lamp=1./(1.+sq(4.-abs(q.x*4.64))*.13+sq(q.y*4.64)*.032);
  float lightness=.412+.35*abs(n.z)+.29*n.y+.06*pleat;
  vec3 lit=surface(dye,land,n,.67-.26*gild,.31*gild,.93,.0);
  lit+=dye*vec3(.388,.186,.055)*(.30+1.63*lamp)*lightness*(1.-clay);
  gl_FragColor=vec4(film(scatter(lit,land)),1.);
}
`;

// 各縱線由懸桿往下積分。先固定每小段的弧長，再沿法線添出細褶。
export function standards(bridge,light,fine) {
  const rail=new Shop(),b=new Shop(),flags=[],uv=[];
  const nx=fine?26:12,ny=fine?52:18,W=4.64,L=15.066,z=24.06,y=89.48;
  for(const side of [-1,1]){
    const x=viaduct.x+span*.5*side;
    rail.beamOf(1,[x-3.35,y,z],[x+3.35,y,z],.277,C.oiled);
    for(const k of [-1,1]){
      const u=x+2.822*k;
      rail.beamOf(3,[u,y,z],[u,y+.36,z-4.31],.241,C.iron,.31);
      rail.beamOf(2,[u,y,z],[u,y+1.44,z-2.04],.249,C.brass,.23);
      rail.block(2,u,y,z,.416,.523,.547,C.bronze);
      rail.block(2,x+k*3.32,y,z,.34,.511,.483,C.brass);
    }
    for(let i=0;i<7;i++){
      const a=x+W*((i+.27)/6.54-.5);
      rail.block(6,a,y-.186,z,.36,.761,.33,C.scarlet);
      rail.block(2,a,y-.11,z+.179,.11,.156,.053,C.gold);
    }
    flags.push({x,side,first:b.mat.length});
    b.mode=6;
    b.grid(nx,ny,(u,v)=>{
      uv.push(u,v*(1.-(1.-2.*Math.abs(u-.5))*1.96/L));
      return [x+(u-.5)*W,y-.47-v*L,z];
    },C.red,true);
  }
  const rods=rail.mesh(light.solid);
  rods.name='掛幡橫桿';bridge.add(rods);
  const silk=b.mesh(light.build(silkVert,silkFrag,{side:T.DoubleSide}));
  const g=silk.geometry,p=g.attributes.position;
  g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
  p.setUsage(T.DynamicDrawUsage);
  g.attributes.normal.setUsage(T.DynamicDrawUsage);
  silk.position.z=viaduct.z;silk.name='水門日輪幡';light.moving.add(silk);
  const sin=Math.sin,cos=Math.cos;
  function sway(t){
    for(const {x,side,first} of flags){
      const time=t+.718*side;
      const gust=.88+.37*sin(time*1.483)+.249*cos(time*2.33);
      for(let i=0;i<=nx;i++){
        const u=i/nx-.5,dx=u*W;
        const length=L-(1-2*Math.abs(u))*1.96;
        const section=length/ny;
        let X=x+dx,Y=y-.477,Z=z;
        p.setXYZ(first+i,X,Y,Z);
        for(let j=1;j<=ny;j++){
          const f=(j-.5)*section/L;
          const phase=9.37*f-time*2.06;
          const fold=.033*sin(20.31*u+.56*sin(phase)+3.12*f)*(1-Math.exp(-14.1*f));
          const tilt=.037+.211*gust*f+.399*f*sin(phase)+.10*f*cos(phase*1.93);
          const sway=.003*gust*f+.005*f*sin(.68*phase+1.14);
          const len=section*cos(tilt);
          X+=len*sin(sway);Y-=len*cos(sway);Z+=section*sin(tilt);
          p.setXYZ(first+j*(nx+1)+i,X,Y+fold*sin(tilt),Z+fold*cos(tilt));
        }
      }
    }
    p.needsUpdate=true;
    g.computeVertexNormals();
    g.computeBoundingSphere();
  }
  sway(0);return sway;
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
    const mesh=b.channelMesh(light);mesh.name='拱口 '+i;bridge.add(mesh);
  }
  return bridge;
}

// 裝卸軌道和水面平行。車架是剛體，車輪的角度直接用實際行程除以半徑。
export function freight(water,light) {
  const b=new Shop(),train=new T.Group(),emitter=new T.Group();
  const wheels=[],rods=[];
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
    for(const side of [-1,1])for(const sign of i?[-1,1]:[-1,-1/3,1/3,1]){
      const m=new T.Mesh(geometry,light.solid);
      m.position.set(x+sign*(len*.336),.795,side*1.577);
      m.name='行走輪';m.scale.z=side;train.add(m);wheels.push(m);
    }
    if(!i){
      // 曲柄銷接到兩側的聯動杆，帶著汽缸和四組動輪一起跑。
      for(const s of [-1,1]){
        const g=new Shop();
        g.block(2,0,0,0,len*.679,.177,.145,C.copper);
        for(const k of [-1,-1/3,1/3,1])g.block(3,k*len*.336,0,0,.324,.336,.237,C.iron);
        const rod=g.mesh(light.solid);
        rod.name='驅動連杆';rod.position.z=s*1.937;
        rods.push(rod);train.add(rod);
        b.block(2,-6.724,1.176,1.786*s,1.904,.807,.507,C.bronze,1.71,.29);
        b.block(1,0,1.79,1.869*s,len,.136,.105,C.scarlet);
        b.beamOf(2,[-6.452,2.97,1.56*s],[2.17,2.971,1.56*s],.087,C.bronze);
      }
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
      b.column(2,-2.19,4.34,0,[[.74,0],[.673,.617],[.68,.79],[.431,.948],[0,1.12]],12,C.bronze);
      for(let j=0;j<3;j++)b.column(2,1.291,4.213,(j-1)*.31,[[.124,0],[.138,.81+j*.15],[.207,.95+j*.15]],9,C.copper);
      b.block(5,-7.73,3.09,0,.42,1.17,1.1,C.lantern);
      b.block(1,4.46,3.2,0,5.14,3.45,3.33,C.red);
      b.block(5,4.2,3.81,0,3.79,.96,3.42,0xffcc67);
      roof(b,4.32,4.914,0,6.57,4.35,.961,C.tile,1,.63);
      for(let j=0;j<4;j++)b.block(1,2.7+j,3.84,0,.18,1.41,3.46,C.cypress);
    }else if(i%3===1){
      b.block(1,x,2.71,0,11.33,2.27,3.54,C.cypress);
      b.block(5,x,3.46,0,10.52,1.05,3.59,0xffca89);
      roof(b,x,4.154,0,11.91,4.22,1.14,C.black,1,.674);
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
  water.exhaust(emitter);
  return t=>{
    const travel=(t-17)*13.76;
    train.position.set(86-travel,cap+.954,viaduct.z+12.05);
    train.visible=emitter.visible=t>=3.1&&t<36;
    emitter.position.copy(train.position);
    const a=travel/.815;
    for(const w of wheels)w.rotation.z=a;
    for(const rod of rods){rod.position.x=.407*Math.cos(a);rod.position.y=.795+.407*Math.sin(a);}
  };
}
