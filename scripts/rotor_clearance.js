// 由 verify_valley.py 在瀏覽器中執行。輪面和軸向都須留出空間，避免只比頂點漏掉穿過機坑的長梁。
async () => {
  const {THREE:T}=await import('./engine/three.js');
  const {mills}=await import('./videos/010-cloud-city/layout.js');
  const {layer,world,grove}=window.valley;
  layer.scene.updateMatrixWorld(true);
  const point=new T.Vector3(),matrix=new T.Matrix4(),item=new T.Matrix4(),sphere=new T.Sphere();
  const records=mills.map(()=>({}));
  const u=new T.Vector3(),v=new T.Vector3(),w=new T.Vector3();
  const cuts=mills.map(([x,y,z,r,a],i)=>({
    i,center:new T.Vector3(x,y,z),r,
    transform:new T.Matrix4().makeRotationY(-a).multiply(new T.Matrix4().makeTranslation(-x,-y,-z))
  }));
  function clip(polygon,sign,z){
    const out=[];
    let a=polygon.at(-1);
    for(const b of polygon){
      const da=z-sign*a.z,db=z-sign*b.z;
      if((da>0)!==(db>0))out.push(a.clone().lerp(b,da/(da-db)));
      if(db>0)out.push(b);
      a=b;
    }
    return out;
  }
  function hit(r){
    const depth=.105*r;
    if(Math.min(u.z,v.z,w.z)>=depth||Math.max(u.z,v.z,w.z)<=-depth||
       Math.max(u.y,v.y,w.y)<-r||Math.min(u.y,v.y,w.y)>r||
       Math.min(u.x,v.x,w.x)>r||Math.max(u.x,v.x,w.x)<-r)return false;
    const poly=clip(clip([u,v,w],1,depth),-1,depth);
    let a=poly.at(-1),cw=false,ccw=false;
    for(const b of poly) {
      const dx=b.x-a.x,dy=b.y-a.y;
      const t=Math.max(0,Math.min(1,-(a.x*dx+a.y*dy)/(dx*dx+dy*dy+1e-9)));
      if((a.x+t*dx)**2+(a.y+t*dy)**2<r*r)return true;
      const area=a.x*b.y-a.y*b.x;
      cw ||= area<0;ccw ||= area>0;
      a=b;
    }
    return cw!==ccw;
  }
  const check=obj=>{
    if(!obj.isMesh||obj.material.transparent)return;
    const g=obj.geometry,id=(obj.parent.name+' '+obj.name).trim()||'近景松木';
    if(!g.boundingSphere)g.computeBoundingSphere();
    function inspect(M){
      sphere.copy(g.boundingSphere).applyMatrix4(M);
      const p=g.attributes.position,index=g.index.array;
      const view=new T.Matrix4();
      for(const {i,center,r,transform} of cuts){
        if(sphere.distanceToPoint(center)>r*1.02)continue;
        view.multiplyMatrices(transform,M);
        for(let j=0;j<index.length;j+=3){
          u.fromBufferAttribute(p,index[j]).applyMatrix4(view);
          v.fromBufferAttribute(p,index[j+1]).applyMatrix4(view);
          w.fromBufferAttribute(p,index[j+2]).applyMatrix4(view);
          if(hit(r)){
            if(!records[i][id])records[i][id]=[0,point.fromBufferAttribute(p,index[j]).applyMatrix4(M).toArray().map(Math.round)];
            records[i][id][0]++;
          }
        }
      }
    }
    if(obj.isInstancedMesh){
      for(let i=0;i<obj.count;i++){
        obj.getMatrixAt(i,item);
        inspect(matrix.multiplyMatrices(obj.matrixWorld,item));
      }
    }else inspect(obj.matrixWorld);
  };
  world.traverseVisible(check);grove.trees.traverseVisible(check);
  for(const {i,center,r} of cuts)for(const other of cuts.slice(i+1)){
    if(center.distanceTo(other.center)<r+other.r)records[i].overlap=other.i;
  }
  return records;
}
