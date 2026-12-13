// 上游的山城由連續的山脊與梯街承托。相同的 3.4 公尺樓高一路從渡口延伸到遠山。
import { createPRNG } from '../../engine/core.js';
import { Shop, colors as C, roof, pavilion, pagoda, pinnacle } from './architecture.js?v=56b5e6153531';
import { value } from './masonry.js?v=56b5e6153531';
import { noise, fbm } from './erosion.js?v=56b5e6153531';
import { tide } from './layout.js?v=56b5e6153531';

// 上街中心、臨谷方向、沿山長度、進深、街數、高差、配色、最高閣樓。
// 水府的三座高街在內谷，北方兩側的城臺把峰間空隙讓給懸泉和晨曦。
export const capitals=[
  [946,502,-1108,-.646,578,239,14,222,0,92],
  [1058,543,-1694,-.706,363,183,11,247,2,78],
  [-333,563,-3028,.22,761,319,18,281,0,146],
  [256,436,-2797,-.18,341,219,13,242,1,61],
  [-1328,432,-2450,.94,471,218,13,285,1,94],
];
const dyes=[
  [0x733429,0x884331,0xb7987c,0x936b52,0xc8b092],
  [0xd7bd8f,0x865035,0xd5a16f,0xf6e6be,0xf3d2a3],
  [0x8e644b,0xc5763d,0xb9946c,0x8b4028,0x615644]
];
const tile=[0x334f50,0x373f44,0x2f5258,0x4a524f,0x4d4038,0x7a452f];

// 大殿有實心的下層城門與通風的上廊。主脊按用途分成橫展的庫殿和高聳的望樓。
function audience(b,w,h,province,storeys,fine) {
  const d=w*.586;
  const floor=h/(storeys+.47);
  const colour=province===2?C.cedar:C.scarlet;
  const cap=province===1?C.black:province===2?C.tile:0x33655f;
  for(let i=0;i<storeys;i++){
    const y=i*floor,top=i===storeys-1;
    const front=w*(1-i*.124),depth=d*(1-i*.08);
    b.block(7,0,y,0,front,2.35,depth,C.plinth);
    b.block(1,0,y+1.16,0,front+.84,1.11,depth+.61,colour);
    pavilion(b,y+1.49,front-1.92,depth-1.81,floor*.76,1,colour,top?C.oiled:C.chalk,top&&province===2);
    const eave=Math.min(11,front*.175);
    if(!top||storeys===1)roof(b,0,y+floor*.49,0,front+eave*.76,depth+eave*.85,floor*.39,C.black,1,.66);
    roof(b,0,y+floor*.76,0,front+eave,depth+eave*1.175,floor*(top?.804:.58),cap,fine&&top?2:1,.61);
    if(top)for(const x of [-.3,.3])pinnacle(b,front*x,y+floor*1.52,0,Math.min(8,floor*.42));
  }
}

function crown(b,tall,province,large,fine) {
  const w=large?163:136;
  const height=tall*.198;
  for(let i=0;i<3;i++) {
    const k=1-i*.051;
    b.block(7,0,-4.3*i-1,0,w*(1.09-k*.106)+8*i,4.59,77+6*i,C.plinth);
    b.block(1,0,-4.3*i-2.91,0,w+9*i,1.43,78+6*i,C.red);
  }
  // 城門在中軸上，後排閣樓和兩翼角樓不等高。
  b.block(7,0,height*.5,-8,w*.79,height,48,C.stone,w*.72,42);
  b.block(12,0,height*.617,-8,w*.756,height*.444,47,C.red);
  b.block(4,0,height-.21,-8,w*.81,3.27,51,C.black,w*.74,45);
  b.place(0,height,-7,0,()=>{
    if(large){
      audience(b,83,55,province,2,fine);
      // 水府高閣以合攏的覆缽和金剎，區別於近處逐層出挑的廟塔。
      b.column(2,0,50,0,[[20,-13],[19,-1],[17,4],[14,9],[7,13],[0,16]],24,0x558979);
      for(let j=0;j<12;j++) {
        const a=Math.PI*j/6;
        const rib=(r,h)=>[Math.sin(a)*r,h,Math.cos(a)*r];
        b.beamOf(2,rib(20,48),rib(15,59),1.37,C.copper);
        b.beamOf(2,rib(15,59),rib(2,66),1.12,C.brass);
      }
      pinnacle(b,0,63,0,tall-height-63,2);
      for(const s of [-1,1])b.place(s*53,0,-5,0,()=>audience(b,23,30,province,2,false));
    } else audience(b,w*.554,tall*.77,province,province===2?2:3,fine);
  });
  b.place(0,1.1,26,0,()=>audience(b,large?53:37,large?31:21,1,1,false));
  for(const s of [-1,1]){
    b.place(s*w*.36,1.1,25,0,()=>{
      pavilion(b,0,w*.245,11,6.23,0,C.scarlet,C.cloud,true);
      roof(b,0,5.63,0,w*.258,14.98,3.92,C.tile,1,.85);
    });
    pagoda(b,s*w*.457,1.4,-3,tall*(s===1?.49:.41),large?4:3,1,s>0?1:0);
  }
}

function terrace(city,houses,light,fine,arc,id) {
  const [x,h,z,a,width,depth,rows,drop,province,tall]=capitals[id];
  const b=new Shop(),rand=createPRNG(921634+343*id);
  const k=depth/rows,step=drop/rows;
  const sn=Math.sin(a),cs=Math.cos(a);
  const at=(u,v)=>[x+cs*u+sn*v,z-sn*u+cs*v];
  const clan=dyes[province],bed=id*73.5;
  const large=id===2;
  // 面向兩個斜坡。上層街沿山脊行走，外坡開闊，背面縮回山體。
  function ridge(u){
    const t=Math.abs(u/width);
    const base=Math.max(0,t-.09);
    return -width*(.34*base+.62*base*base)
        +(15*Math.sin(23*u/width)+20*noise(6*u/width,bed))*Math.min(1,t*6.8);
  }
  function curve(u){return 29*Math.sin(5.7*u/width+.6)+.061*u+.064*width*noise(4*u/width+1.78,bed)}
  const center=curve(0);
  b.place(x,h,z,a,()=>crown(b,tall,province,large,fine));
  for(let j=-3;j<rows;j++){
    const level=Math.abs(j),t=level/rows;
    const pitch=j<0?16.6:k;
    const n=Math.round(width/(13.1+rand()*3.06)*(1.02+.136*Math.sin(t*5.1)));
    const dx=width/n;
    const leaning=(.48-rand())*dx;
    const padWidth=width*(1.03+.064*Math.sin(5*t+id));
    const v0=j*k+6;
    // 街坊在橫向石階之間分組。盡頭的宅院退到小徑後方，保留斜向的空隙。
    for(let i=0;i<n;i++){
      const u=(i+.5)*padWidth/n-padWidth*.5+leaning;
      const curveZ=curve(u)-center;
      const stair=fbm(u*.009+bed,j*.17,3);
      const v=v0+curveZ+(9.3+6*t)*stair;
      // 橫向的峽口在下游合流。岸壁逐層錯動，不讓整條山脊堆成一面屋牆。
      const bank=u/width,channel=bank+.097*Math.sin(t*4+id)+.058*stair;
      if(t>.12&&Math.abs(channel-.29)<.042+t*.061)continue;
      if(t>.26&&Math.abs(channel+.23)<.033+t*.072)continue;
      if(id===1&&bank<-.149-.287*(1-t))continue;
      const angle=Math.atan2(curve(u-5)-curve(u+5),10)*.56;
      const [px,pz]=at(u,v);
      const scale=Math.max(0,Math.min(1,t*3+Math.abs(bank)*5-.6));
      const sweep=-.059*width*scale*(.89*Math.sin(12.34*bank+id)+.63*Math.cos(20.74*bank+.26*t));
      const y=h-step*level+ridge(u)+8.1*stair+sweep;
      if(y<tide+24)continue;
      const blockWidth=padWidth/n*1.305,blockDepth=pitch*1.42+3.1;
      const length=y-tide+6;
      const orient=a+angle;
      const tone=clan[Math.floor(rand()*clan.length)];
      const shade=value(tone,.45+.38*rand());
      const shop=rand(),size=rand(),market=rand(),style=Math.floor(rand()*12);
      const room=level<3&&Math.abs(u)<79;
      b.place(px,y,pz,orient,()=>{
        // 石墩向下放腳直到谷底，頂部砌出帶排窗的筒倉。
        b.block(7,0,-length*.5,0,blockWidth*1.037,length,blockDepth+.45,
          value(C.stone,.55+market*.397),blockWidth*.932,blockDepth*.982);
        if(!room){
          const depth=Math.min(length-1,step*(1.07+.59*size));
          b.block(10+style%4,0,-depth*.51,blockDepth*.46,blockWidth*.92,depth,4.4,shade);
          b.block(4,0,-1.24,blockDepth*.51,blockWidth,2.07,6.17,tile[style%6],blockWidth*.91,3.82);
          if(i%3===0)b.block(1,0,-depth*.57,blockDepth*.508,blockWidth*1.26,1.28,3.96,C.red);
        }
      });
      arc.footing(px,y,pz,orient,blockWidth*.93,blockDepth,length);
      if(id===1&&px<1116){
        // 近港的山崖從飛艇背後露出，前廊和角樓包住工坊突出的墩腳。
        for(const side of [0,-1,1]){
          if(side===1&&angle<.362)continue;
          const face=orient+Math.PI*.5*side;
          const radius=(side?blockWidth:blockDepth)*.476;
          const reach=side?blockDepth:blockWidth;
          const count=Math.min(16,Math.ceil((y-226)/13.27));
          for(let k=0;k<count;k++){
            const dy=(room?5:23)+k*13.27;
            if(y-dy<tide+16)break;
            arc.add(px+Math.sin(face)*radius,y-dy,pz+Math.cos(face)*radius,face,
              reach*.91,12.96,(style+k)%6,538,.641+market*.254);
          }
        }
      }
      if(room||market<.073)continue;
      if(j>0&&shop>.951&&i>1&&i<n-2){
        const H=22+size*16;
        b.place(px,y,pz,orient,()=>{
          if(style%3)pagoda(b,0,0,0,H,3,0,style%5);
          else audience(b,17,H*.658,province,2,false);
        });
        continue;
      }
      const w=dx*(.61+.281*shop),d=pitch*(.61+.26*market);
      const height=(style%3+2)*(3.14+.61*size);
      houses.add(px,y+.24,pz,orient,w,d,height,style,.59+size*.47,600);
    }
  }
  const mesh=b.mesh(light.solid);
  mesh.name='上城 '+id;city.add(mesh);
}

// 雙層長渡橋。上層是有頂的驛道，下層的水道穿過拱間的石室。
function causeway(city,light,start,end,spans,gate,fine){
  const b=new Shop();
  const [x,y,z]=start;
  const dx=end[0]-x,dz=end[2]-z,dy=end[1]-y;
  const length=Math.hypot(dx,dz),a=Math.atan2(-dz,dx);
  const step=length/spans;
  const deck=(u,h,v)=>[u*length,u*dy+h,v];
  const rise=step*.411;
  b.place(x,y,z,a,()=>{
    for(let j=0;j<=spans;j++){
      const u=j/spans;
      const [cx,h]=deck(u,0,0);
      const strong=j===gate||j===0||j===spans;
      const s=strong?1.291:1;
      const H=y+h-tide+3;
      b.block(7,cx,h-.5*H,0,33*s,H,45*s,C.stone,14*s,24*s);
      for(let k=0;k<4;k++){
        const level=h-13-k*(rise+.71);
        if(level<h-H+13)continue;
        b.block(7,cx,level,0,(23+k)*s,3.86,(28+k)*s,C.plinth);
        b.block(1,cx,level+3,0,(25+k)*s,3,(29+k)*s,C.red);
        b.block(12,cx,level+9,0,(22+k)*s,9,(28+k)*s,C.oiled);
      }
      if(j===gate){
        b.block(7,cx,h-44,0,42,104,46,C.stone,28,41);
        b.block(7,cx,h+1,0,47,7,52,C.plinth);
        b.place(cx,h+4,0,0,()=>audience(b,39,41,0,3,fine));
      } else if(j>0&&j<spans){
        b.block(1,cx,h,0,17,11,26,C.red);
        pagoda(b,cx,h+4,0,23+5*(j%2),2,0,0);
      }
      if(j===spans)continue;
      const viaduct=(t,h,v)=>deck((j+t)/spans,h,v);
      for(const s of [-1,1]){
        const side=s*9.1;
        const arc=a=>viaduct(.5-.5*Math.cos(Math.PI*a),-rise-12+rise*Math.sin(Math.PI*a),side);
        for(let k=0;k<20;k++){
          const p=arc(k/20),q=arc((k+1)/20);
          b.beamOf(7,p,q,5.88,C.plinth,4.31);
          b.beamOf(1,[p[0],p[1]+3.06,side],[q[0],q[1]+3.06,side],1.93,C.red,4.77);
          if(k%2===0)b.beamOf(7,p,viaduct(.5-.5*Math.cos(k*Math.PI/20),-7,side),2.416,C.stone,3.217);
        }
        b.beamOf(2,viaduct(0,-4.73,side),viaduct(1,-4.73,side),1.44,C.copper,1.27);
        b.beamOf(1,viaduct(0,.69,side),viaduct(1,.69,side),1.62,C.red,1.38);
      }
      b.beamOf(7,viaduct(0,-6,0),viaduct(1,-6,0),9.5,C.stone,20.36);
      b.beamOf(1,viaduct(0,-.68,0),viaduct(1,-.68,0),2.41,C.cedar,21);
      const bays=Math.round(step/8);
      for(let k=0;k<bays;k++){
        const [X,Y]=viaduct((k+.5)/bays,0,0);
        for(const s of [-1,1])b.block(1,X,Y+3.4,s*5,1.12,8,1.21,C.red);
        if(k%2)b.block(5,X,Y+4.3,5.72,1.54,2.36,1.38,C.lantern);
      }
      const p=viaduct(.5,6.49,0);
      roof(b,...p,step-8.35,15.1,5.7,C.black,1,.928);
    }
  });
  const mesh=b.mesh(light.solid);
  mesh.name='水府長橋';city.add(mesh);
}

export function highlands(city,houses,light,fine,arc){
  for(let i=0;i<capitals.length;i++)terrace(city,houses,light,fine,arc,i);
  causeway(city,light,[545,381,-1240],[936,385,-975],4,2,fine);
  causeway(city,light,[-1279,347,-2489],[-595,353,-2952],7,3,fine);
  causeway(city,light,[-300,433,-2806],[259,437,-2743],5,2,fine);
  causeway(city,light,[-547,362,-2737],[-319,363,-2850],2,1,fine);
  causeway(city,light,[211,217,-2772],[115,222,-2159],5,4,fine);
  causeway(city,light,[931,288,-1589],[375,281,-1453],6,2,fine);
}
