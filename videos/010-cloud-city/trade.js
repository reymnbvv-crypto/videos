// 隨船、貨架與港台移動的工人，足底為各自的局部原點。身高約 1.7 公尺。
import { THREE as T } from '../../engine/three.js';
import { Shop, colors as C } from './architecture.js?v=9413a5367f1b';

export function worker(b,x,y,z,yaw,coat=C.scarlet,job=0) {
  const skin=0xb16c42,cloth=0x32333b;
  b.place(x,y,z,yaw,()=>{
    b.column(6,0,0,0,[[.287,.54],[.189,.937],[.236,1.276],[.162,1.392],[.117,1.421]],10,coat);
    b.column(1,0,0,0,[[.224,.918],[.222,1.022]],10,cloth);
    b.column(0,0,0,.042,[[.096,1.318],[.11,1.455],[.132,1.49],[.135,1.628],[.082,1.714]],9,skin);
    b.column(6,0,0,0,[[.142,1.553],[.151,1.677],[.101,1.724],[0,1.76]],9,C.soot);
    if(job!==1){
      b.column(1,0,0,0,[[.053,1.56],[.326,1.627],[.323,1.66],[.076,1.826],[0,1.837]],13,0xc49a61);
    }else{
      b.column(6,0,0,-.131,[[.061,1.588],[.096,1.672],[0,1.76]],8,0x35222a);
      b.column(6,0,0,.02,[[.156,1.609],[.157,1.655]],8,C.chalk);
    }
    b.beamOf(6,[-.154,1.34,.117],[.136,1.009,.181],.053,C.chalk);
    for(const k of [-1,1]){
      const step=.141*k;
      b.beamOf(6,[k*.13,.69,0],[step,.112,step],.163,cloth);
      b.block(1,step,.067,step+.046,.171,.133,.305,C.cypress);
      const up=k===1&&job===1,carry=job===2;
      const elbow=[k*.324,up?1.43:1.019,up?.116:carry?.162:.085];
      const hand=[k*(up?.323:carry?.201:.276),up?1.772:carry?1.027:.831,up?.361:carry?.407:.209];
      b.beamOf(6,[k*.15,1.337,0],elbow,.188,coat);
      b.beamOf(6,elbow,hand,.156,coat);
      b.block(0,...hand,.123,.164,.17,skin);
    }
    if(job===2)b.block(1,0,1.043,.394,.422,.46,.353,C.oiled);
  });
}

export function crate(b,x,y,z,w,h,d,trim=true,c=C.oiled) {
  b.block(1,x,y+h*.5,z,w,h,d,c);
  const e=Math.min(.17,w*.046);
  for(const a of [-.36,.36])b.block(3,x+a*w,y+h*.5,z,e,h+e*.81,d+e*.66,C.iron);
  for(const a of [-.41,.41])b.block(1,x,y+h*(.5+a),z,w+.13,e*.89,d+.15,C.cedar);
  if(trim)for(const s of [-1,1]){
    b.beamOf(1,[x-.32*w,y+.096*h,z+s*d*.5],[x+.32*w,y+.91*h,z+s*d*.5],e,C.cedar);
    b.block(0,x+.172*w,y+.67*h,z+s*(d*.5+.023),e*2.26,e*1.51,.058,C.chalk);
  }
}

// 把多面旗幟縫成一份可變形網格。以弧長積分布面切線，減少橫風吹動時的不自然拉伸。
export function pennants(parent,light,list) {
  const b=new Shop();
  const boards=[];
  for(const [x,y,z,span,height,wind,seed,hue=C.scarlet] of list) {
    const first=b.mat.length;
    const rows=8,n=30;
    b.mode=6;
    b.grid(n,rows,(u,v)=>[span*u,height*(v-.5),0],(u,v,p,i,j)=>{
      if(i===3||i===5||j===1||j===rows-1)return 0xe0aa52;
      if(j===0||j===rows||i<2)return 0x562324;
      if((Math.abs(i-12)+Math.abs(j-4)*1.6)<3)return C.chalk;
      return hue;
    });
    boards.push({x,y,z,span,height,wind,seed,first,rows,n});
  }
  const flag=b.mesh(light.solid);flag.name='引風旗';parent.add(flag);
  const geom=flag.geometry,attr=geom.attributes.position;
  attr.setUsage(T.DynamicDrawUsage);
  geom.attributes.normal.setUsage(T.DynamicDrawUsage);
  function flutter(t){
    for(const {x,y,z,span,height,wind,seed,first,rows,n} of boards) {
      for(let j=0;j<=rows;j++){
        const v=j/rows-.5;
        let X=x,Y=y+v*height,Z=z;
        for(let i=0;i<=n;i++){
          const u=i/n,phase=9.2*u-t*4.67+seed+.41*v;
          const yaw=wind+Math.sin(seed+t*1.63)*.117+.535*Math.sin(phase)*u+.103*Math.sin(phase*2.71);
          const tilt=-.063+.157*Math.cos(phase*.62+.99)*u+.088*Math.sin(phase*1.18-v*.515);
          const l=span/n*(1.-.126*(1.-Math.abs(2*v)));
          if(i){
            X+=l*Math.sin(yaw)*Math.cos(tilt);
            Y+=l*Math.sin(tilt)-v*height*.41/n;
            Z+=l*Math.cos(yaw)*Math.cos(tilt);
          }
          attr.setXYZ(first+j*(n+1)+i,X,Y,Z);
        }
      }
    }
    attr.needsUpdate=true;
    geom.computeVertexNormals();geom.computeBoundingSphere();
  }
  flutter(0);return flutter;
}
