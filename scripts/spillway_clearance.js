// 每半公尺取一個水平斷面。以水束的寬度、風偏和兩層落水的速度差，估算主水流的包圍矩形。
// 透明的細霧、潮水和雜訊造成的極端偏移另以抽格確認。
import {THREE as T} from '../engine/three.js';
import {sluices,release,mills,tide,fleet,voyage} from '../videos/010-cloud-city/layout.js';
import {flight,length} from '../videos/010-cloud-city/flight.js';

export function drainCheck(root,sources=sluices){
  const groups=Array.isArray(root)?root:[root];
  for(const node of groups)node.updateMatrixWorld(true);
  const spouts=sources.map(([x,y,z,angle,width],i)=>{
    const c=Math.cos(angle),s=Math.sin(angle);
    const transform=new T.Matrix4().makeRotationY(-angle).multiply(new T.Matrix4().makeTranslation(-x,-y,-z));
    const span=Math.ceil((y-tide)*2);
    const {down,speed}=release;
    const time=height=>(Math.sqrt(down*down+19.62*height)-down)/9.81;
    const duration=time(y-tide);
    const rows=Array.from({length:span},(_,k)=>{
      const t=time((k+.5)/2),u=t/duration;
      const v=speed*t/(1+.052*t),w=.49*width*(1.+.186*u+.32*u*u)+1.21*u,o=.108*u*width;
      return [o-w,o+w,v-(2.67+2.4*u),v+(1.75+1.24*u)];
    });
    return {x,y,z,i,c,s,transform,angle,rows,span,stats:{},size:width};
  });
  const box=new T.Box3(),m=new T.Matrix4(),local=new T.Matrix4(),q=new T.Vector3();
  const p=[new T.Vector3(),new T.Vector3(),new T.Vector3()];
  // 把實景三角形轉到水閘的座標，按高度切出線段，先做包圍盒粗篩再裁到水流邊界。
  const test=(mesh,mat)=>{
    const name=mesh.name||mesh.parent?.name||'未命名',g=mesh.geometry;
    if(!g.boundingBox)g.computeBoundingBox();
    const index=g.index.array,coords=g.attributes.position;
    for(const {transform,span,rows,stats,size,y} of spouts) {
      m.multiplyMatrices(transform,mat);
      box.copy(g.boundingBox).applyMatrix4(m);
      if(box.min.x>size||box.max.x< -size||box.min.z>65||box.max.z< -1||box.min.y> -1||box.max.y< -span*.5)continue;
      const tmp=new Float32Array(coords.count*3);
      for(let i=0;i<coords.count;i++){
        q.fromBufferAttribute(coords,i).applyMatrix4(m);
        tmp[3*i]=q.x;tmp[3*i+1]=-q.y;tmp[3*i+2]=q.z;
      }
      for(let j=0;j<index.length;j+=3){
        const a=index[j]*3,b=index[j+1]*3,d=index[j+2]*3;
        if(Math.min(tmp[a],tmp[b],tmp[d])>size||Math.max(tmp[a],tmp[b],tmp[d])< -size)continue;
        if(Math.min(tmp[a+2],tmp[b+2],tmp[d+2])>65||Math.max(tmp[a+2],tmp[b+2],tmp[d+2])< -2)continue;
        const low=Math.max(3,Math.ceil(2*Math.min(tmp[a+1],tmp[b+1],tmp[d+1])-.5));
        const high=Math.min(span-1,Math.floor(2*Math.max(tmp[a+1],tmp[b+1],tmp[d+1])-.5));
        if(high<low)continue;
        p[0].fromArray(tmp,a);p[1].fromArray(tmp,b);p[2].fromArray(tmp,d);
        for(let k=low;k<=high;k++){
          const h=(k+.5)/2;
          let x0,z0,x1,z1,n=0;
          for(let v=0;v<3;v++){
            const u=p[v],w=p[(v+1)%3];
            if((h>=u.y)===(h>=w.y))continue;
            const t=(h-u.y)/(w.y-u.y);
            const x=u.x+t*(w.x-u.x),z=u.z+t*(w.z-u.z);
            if(n++===0){x0=x;z0=z}else{x1=x;z1=z}
          }
          if(n<2)continue;
          const [L,R,F,B]=rows[k];
          const dx=x1-x0||1e-11,dz=z1-z0||1e-11;
          const s0=(L-x0)/dx,s1=(R-x0)/dx,t0=(F-z0)/dz,t1=(B-z0)/dz;
          if(Math.max(0,Math.min(s0,s1),Math.min(t0,t1))>Math.min(1,Math.max(s0,s1),Math.max(t0,t1)))continue;
          const r=stats[name]??=[0,10000,-1000];
          r[0]++;
          r[1]=Math.min(r[1],y-h);r[2]=Math.max(r[2],y-h);
        }
      }
    }
  };
  for(const node of groups)node.traverseVisible(obj=>{
    if(!obj.isMesh||obj.material.transparent||!obj.geometry.index)return;
    if(obj.isInstancedMesh){
      for(let i=0;i<obj.count;i++){
        obj.getMatrixAt(i,local);test(obj,local.premultiply(obj.matrixWorld));
      }
    }else test(obj,obj.matrixWorld)
  });
  // 以分離軸檢驗水流切面和水輪掃掠體，並將整艘飛艇的航程包在一個沿航向的盒子裡。
  function near(e,x,y,z,a,height,reach,width,name) {
    const u=(x-e.x)*e.c-(z-e.z)*e.s;
    const v=(x-e.x)*e.s+(z-e.z)*e.c;
    const c=Math.cos(a-e.angle),s=Math.sin(a-e.angle),C=Math.abs(c),S=Math.abs(s);
    for(let k=0;k<e.span;k++){
      const h=e.y-(k+.5)*.5,dy=Math.abs(h-y);
      if(dy>=height)continue;
      const r=reach||Math.sqrt(height*height-dy*dy);
      const [l,b,f,t]=e.rows[k];
      const X=.5*(b-l),Z=.5*(t-f),dx=(l+b)*.5-u,dz=(f+t)*.5-v;
      if(Math.abs(dx)>X+r*C+width*S||Math.abs(dz)>Z+r*S+width*C)continue;
      if(Math.abs(c*dx-s*dz)>r+X*C+Z*S||Math.abs(s*dx+c*dz)>width+X*S+Z*C)continue;
      e.stats[name]=[1,h,h];
      break;
    }
  }
  for(const e of spouts) {
    mills.forEach(([x,y,z,r,a],i)=>near(e,x,y,z,a,r+.31,0,r*.109,'水輪 '+(i+1)));
    fleet.forEach(([,y,,,speed,L],i)=>{
      const [x,,z,yaw]=voyage(i,length*.5);
      near(e,x,y,z,yaw,L*.33,L*.275,(speed*length)*.5+L*.55,'航道 '+(i+1));
    });
  }
  let distance=Infinity,time,index;
  for(let i=0;i<=length*60;i++){
    const t=i/60,{x,y,z}=flight(t);
    for(const e of spouts){
      const u=(x-e.x)*e.c-(z-e.z)*e.s;
      const v=(x-e.x)*e.s+(z-e.z)*e.c;
      if(u>e.size+distance||u< -e.size-distance||v>65+distance||v< -3-distance)continue;
      for(let k=0;k<e.span;k++){
        const dy=Math.max(0,Math.abs(y-e.y+(k+.5)*.5)-.25);
        if(dy>distance)continue;
        const [l,b,f,back]=e.rows[k];
        const dx=Math.max(0,l-u,u-b),dz=Math.max(0,f-v,v-back);
        const d=Math.sqrt(dx*dx+dy*dy+dz*dz);
        if(d<distance){distance=d;time=t;index=e.i+1;}
      }
    }
  }
  return {hits:spouts.map(e=>e.stats),distance,time,index};
}

// 明渠幾何和瀑布由不同程式生成。在世界座標檢查渠寬、流向、流速和出水點。
export function channelCheck(world,pours){
  const position=new T.Vector3(),axis=new T.Vector3(),centre=new T.Vector3();
  let boxes=0,gap=0,mouths=0;
  const matched=new Set();
  world.traverseVisible(mesh=>{
    if(!mesh.isMesh||!mesh.material.defines?.CANAL)return;
    const {position:points,kind,stream}=mesh.geometry.attributes;
    if(stream?.itemSize!==4||stream.count!==points.count)throw Error('明渠資料不完整 '+mesh.name);
    const scale=mesh.matrixWorld.getMaxScaleOnAxis();
    const spans=new Map();
    for(let i=0;i<kind.count;i++){
      if(kind.getX(i)!==9)continue;
      const u=stream.getX(i),d=stream.getY(i),v=stream.getZ(i),a=stream.getW(i);
      if(!(Math.abs(Math.abs(u)-1)<.00001&&d<.0001&&v>0&&Number.isFinite(a)))
        throw Error('明渠寬度或水流方向異常 '+mesh.name);
      if(!spans.has(a))spans.set(a,[]);
      spans.get(a).push({i,u,d,v,a});
    }
    for(const [a,pointsOnBox] of spans){
      if(pointsOnBox.length!==24)throw Error('請逐段檢查明渠 '+mesh.name);
      boxes++;
      const edge=Math.max(...pointsOnBox.map(p=>p.d));
      if(edge<-.31)continue;
      axis.set(Math.sin(a),0,Math.cos(a)).transformDirection(mesh.matrixWorld);
      centre.set(0,0,0);
      let count=0;
      for(const {i,d} of pointsOnBox)if(Math.abs(d-edge)<.01){
        centre.add(position.fromBufferAttribute(points,i).applyMatrix4(mesh.matrixWorld));
        count++;
      }
      centre.divideScalar(count).addScaledVector(axis,-scale*edge);
      const candidate=pours.map(s=>{
        // 浮島的泉水先穿過龍口的短槽，再沿同一方位離開。
        const error=Math.hypot(centre.x-s.x,centre.y-s.y,centre.z-s.z);
        const alignment=axis.x*Math.sin(s.a)+axis.z*Math.cos(s.a);
        return {s,error,alignment};
      }).sort((a,b)=>a.error-b.error)[0];
      const {s,error,alignment}=candidate;
      if(!(alignment>.99999&&Math.abs(s.speed-pointsOnBox[0].v)<.0001&&error<(s.wild?4.81:.24)))
        throw Error(mesh.name+' 水紋與瀑口不符 '+JSON.stringify(candidate));
      if(matched.has(s))throw Error('重複出水口 '+mesh.name);
      matched.add(s);
      if(!s.wild)gap=Math.max(gap,error);
      mouths++;
    }
  });
  if(mouths!==sluices.length+mills.length+3||boxes!==33)throw Error('缺少明渠或瀑口 '+boxes+' / '+mouths);
  return {boxes,mouths,gap};
}
