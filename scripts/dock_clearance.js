async () => {
  const {THREE:T}=await import('./engine/three.js');
  const {fleet,voyage}=await import('./videos/010-cloud-city/layout.js');
  const {layer,world,grove}=window.valley;
  const pt=new T.Vector3(),item=new T.Matrix4(),m=new T.Matrix4(),local=new T.Matrix4();
  const s=new T.Sphere(),tri=new T.Triangle();
  const records=fleet.map(()=>({}));
  // 五個掃掠盒涵蓋氣囊、引擎、艙底、水平翼和尾舵，留出姿態變化餘量。
  // 這是美術構圖的保守檢查，不包含柔性絲帶、透明尾流和移動的機械。
  const lanes=fleet.map((ship,i)=>{
    const [,y,,a,speed,len]=ship;
    const [x0,,z0]=voyage(i,0);
    const k=len/150;
    const transform=new T.Matrix4().makeRotationY(a).multiply(new T.Matrix4().makeTranslation(-x0,-y,-z0));
    const box=(w,low,h,j,k0)=>new T.Box3(new T.Vector3(-w*k,low*k,j*k-54*speed),new T.Vector3(w*k,h*k,k0*k));
    const hull=[box(24,-27,27,-72,72),box(24,-37,-19,-31,36),box(13,-46,-18,-55,53),box(41,-8,15,39,78),box(3,-32,41,34,79)];
    const all=box(41,-46,41,-74,79);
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
  // 船與船以包圍球在 60 fps 下逐格量距。
  for(let n=0;n<=54*60;n++) {
    const pos=lanes.map(({i})=>new T.Vector3().fromArray(voyage(i,n/60)));
    for(const me of lanes)for(const other of lanes.slice(me.i+1)){
      if(pos[me.i].distanceTo(pos[other.i])<78*(me.k+other.k)){
        const id='接近第 '+(other.i+1)+' 艘';
        records[me.i][id]??=n/60;
      }
    }
  }
  return records;
}
