async () => {
  const {THREE:T}=await import('./engine/three.js');
  const {fleet,voyage}=await import('./videos/010-cloud-city/layout.js');
  const {layer,world,grove,islands,town}=window.valley;
  const pt=new T.Vector3(),item=new T.Matrix4(),m=new T.Matrix4(),local=new T.Matrix4();
  const s=new T.Sphere(),tri=new T.Triangle();
  const records=fleet.map(()=>({}));
  const bounds=[[25.5,-28,31,-76,76],[24,-38,-18,-32,37],[14,-47,-18,-64,69],
                [41,-8,16,35,78],[3,-32,42,34,79]];
  // 逐點核對兩種網格。將兩軸擺動上限及垂直漂移加到原點，槳葉取完整的旋轉直徑。
  const sphereRadius=78.25;
  const tested=new Set();
  for(const ship of window.valley.ships.rigs){
    const mesh=ship.deck.geometry;
    if(tested.has(mesh))continue;
    tested.add(mesh);
    const check=(x,y,z)=>{
      const dx=.0191*Math.abs(y)+.00019*Math.abs(x);
      const side=.0191*Math.abs(x)+.00019*Math.abs(y);
      const dy=side+.0131*Math.abs(z)+.000085*(Math.abs(y)+side)+2.4;
      const dz=.0131*(Math.abs(y)+side)+.000085*Math.abs(z);
      if(Math.hypot(x,y,z)>sphereRadius||!bounds.some(([w,low,high,north,south])=>
         Math.abs(x)+dx<=w&&y-dy>=low&&y+dy<=high&&z-dz>=north&&z+dz<=south)){
        throw Error(ship.deck.name+' 超出航道檢查範圍 '+[x,y,z]);
      }
    };
    const points=mesh.attributes.position;
    for(let j=0;j<points.count;j++)check(points.getX(j),points.getY(j),points.getZ(j));
    for(const blade of ship.rotors){
      const p=blade.geometry.attributes.position;
      let radius=0,lo=Infinity,hi=-Infinity;
      for(let j=0;j<p.count;j++){
        radius=Math.max(radius,Math.hypot(p.getX(j),p.getY(j)));
        lo=Math.min(lo,p.getZ(j));hi=Math.max(hi,p.getZ(j));
      }
      const {x,y,z}=blade.position;
      for(const dx of [-radius,radius])for(const dy of [-radius,radius])
        for(const dz of [lo,hi])check(x+dx,y+dy,z+dz);
    }
  }
  // 五個掃掠盒涵蓋氣囊、引擎、艙底、水平翼和尾舵，留出姿態變化餘量。
  // 這是美術構圖的保守檢查，不包含柔性絲帶、透明尾流和移動的機械。
  const lanes=fleet.map((ship,i)=>{
    const [,y,,a,speed,len]=ship;
    const [x0,,z0]=voyage(i,0);
    const k=len/150;
    const transform=new T.Matrix4().makeRotationY(a).multiply(new T.Matrix4().makeTranslation(-x0,-y,-z0));
    const box=(w,low,h,j,k0)=>new T.Box3(new T.Vector3(-w*k,low*k,j*k-54*speed),new T.Vector3(w*k,h*k,k0*k));
    const hull=bounds.map(b=>box(...b));
    const all=box(41,-47,42,-76,79);
    return {i,transform,hull,all,speed,k}
  });
  function check(obj){
    if(!obj.isMesh||obj.material.transparent)return;
    const g=obj.geometry,id=(obj.parent.name+' '+obj.name).trim()||'近景松木';
    if(!g.boundingSphere)g.computeBoundingSphere();
    const p=g.attributes.position,index=g.index.array;
    function inspect(M){
      for(const {i,hull,transform,all,speed,k} of lanes){
        local.multiplyMatrices(transform,M);
        s.copy(g.boundingSphere).applyMatrix4(local);
        if(!all.intersectsSphere(s))continue;
        for(let j=0;j<index.length;j+=3){
          tri.a.fromBufferAttribute(p,index[j]).applyMatrix4(local);
          tri.b.fromBufferAttribute(p,index[j+1]).applyMatrix4(local);
          tri.c.fromBufferAttribute(p,index[j+2]).applyMatrix4(local);
          for(let r=0;r<hull.length;r++){
            if(!hull[r].intersectsTriangle(tri))continue;
            let o=records[i][id];
            if(!o)o=records[i][id]=[0,1000,-1000,pt.fromBufferAttribute(p,index[j]).applyMatrix4(M).toArray().map(Math.round),r];
            o[0]++;o[1]=Math.min(o[1],Math.round((-tri.a.z-75*k)/speed));o[2]=Math.max(o[2],Math.round((-tri.a.z+75*k)/speed));
            break;
          }
        }
      }
    }
    if(obj.isInstancedMesh){
      for(let i=0;i<obj.count;i++){
        obj.getMatrixAt(i,item);
        inspect(m.multiplyMatrices(obj.matrixWorld,item));
      }
    }else inspect(obj.matrixWorld);
  }
  layer.scene.updateMatrixWorld(true);
  world.traverseVisible(check);grove.trees.traverseVisible(check);
  // 子午圈與銅柱已列入固定建築。兩個轉軸同心，徑向距離不受黃道圈及窺衡角度影響。
  let reach=0;
  const clock=town.clock.moving;
  clock.traverseVisible(obj=>{
    if((obj!==clock && obj.position.lengthSq()>0)||obj.scale.distanceToSquared(new T.Vector3(1,1,1))>0)throw Error('請重新檢查渾儀軸心');
    if(!obj.isMesh)return;
    const p=obj.geometry.attributes.position;
    for(let i=0;i<p.count;i++)reach=Math.max(reach,pt.fromBufferAttribute(p,i).length());
  });
  if(reach<=20||reach>=24.7)throw Error('渾儀轉動部件過小或可能碰到外圈 '+reach);
  for(const {i,hull,transform} of lanes){
    s.center.setFromMatrixPosition(clock.matrixWorld).applyMatrix4(transform);
    s.radius=reach*clock.matrixWorld.getMaxScaleOnAxis();
    if(hull.some(box=>box.intersectsSphere(s)))records[i][clock.name]='進入渾儀的轉動範圍';
  }
  // 所有轉輪以涵蓋整周的包圍球測航道。島底的平環再按中心座標配對各自的岩根。
  const measuredIslands=new Set();
  if(islands)for(const belt of islands.rings.children){
    const bp=belt.geometry.attributes.position;
    let inner=Infinity,radius=0,low=Infinity,high=-Infinity;
    for(let k=0;k<bp.count;k++){
      pt.fromBufferAttribute(bp,k);
      inner=Math.min(inner,Math.hypot(pt.x,pt.z));
      radius=Math.max(radius,pt.length());
      low=Math.min(low,pt.y);high=Math.max(high,pt.y);
    }
    for(const {i,hull,transform} of lanes){
      s.center.copy(belt.position).applyMatrix4(transform);
      s.radius=radius;
      if(hull.some(box=>box.intersectsSphere(s)))records[i][belt.name]='進入銅環範圍';
    }
    // 垂直的日月輪有獨立的轉軸，與地形、支架和樹冠的間距由 rotor_clearance.js 量測。
    if(belt.name==='日月輪')continue;
    const parcel=islands.parcels.find(({anchor:[x,,z]})=>x===belt.position.x&&z===belt.position.z);
    if(!parcel||measuredIslands.has(parcel))throw Error('島底齒環的中心無法對應 '+belt.name);
    measuredIslands.add(parcel);
    const g=parcel.mesh.geometry,pos=g.attributes.position;
    for(let k=0;k<g.index.count;k+=3){
      const poly=[tri.a,tri.b,tri.c];
      for(let l=0;l<3;l++)poly[l].fromBufferAttribute(pos,g.index.array[k+l]).sub(belt.position);
      if(poly.every(p=>p.y>high)||poly.every(p=>p.y<low))continue;
      // 裁到齒環上下緣以內才檢查半徑，否則島上寬大的平台會誤報。
      const edge=poly.filter(p=>p.y>=low&&p.y<=high);
      for(let n=0;n<3;n++){
        const a=poly[n],b=poly[(n+1)%3];
        for(const y of [low,high]){
          if((a.y-y)*(b.y-y)<0)edge.push(a.clone().lerp(b,(y-a.y)/(b.y-a.y)));
        }
      }
      if(edge.some(p=>Math.hypot(p.x,p.z)>inner-.3))throw Error(belt.name+' 可能碰及岩根');
    }
  }
  if(islands&&measuredIslands.size!==islands.parcels.length)throw Error('有浮島缺少齒環');
  // 船與船以包圍球在 60 fps 下逐格量距。
  for(let n=0;n<=54*60;n++) {
    const pos=lanes.map(({i})=>new T.Vector3().fromArray(voyage(i,n/60)));
    for(const me of lanes)for(const other of lanes.slice(me.i+1)){
      if(pos[me.i].distanceTo(pos[other.i])<sphereRadius*(me.k+other.k)){
        const id='接近第 '+(other.i+1)+' 艘';
        records[me.i][id]??=n/60;
      }
    }
  }
  return records;
}
