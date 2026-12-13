// 抽查早期回聲的兩段傳播路徑。和烘焙山谷時相同，只查固定的實體表面。
// 屋簷、立柱和山壁雙面計入，忽略樹葉、飛艇、薄霧與水面。
async paths=>{
  const {THREE:T}=await import('./engine/three.js');
  const {world}=window.valley;
  world.updateMatrixWorld(true);
  const geometry=new Map(),instances=[];
  const p=new T.Vector3(),a=new T.Vector3(),b=new T.Vector3(),c=new T.Vector3();
  const point=new T.Vector3(),ray=new T.Ray(),matrix=new T.Matrix4();
  world.traverseVisible(m=>{
    if(!m.isMesh||m.material.transparent)return;
    const g=m.geometry,pos=g.attributes.position,ix=g.index.array;
    if(!geometry.has(g)){
      const boxes=[];
      for(let i=0;i<ix.length;i+=288){
        const end=Math.min(ix.length,i+288),box=new T.Box3();
        for(let j=i;j<end;j++)box.expandByPoint(p.fromBufferAttribute(pos,ix[j]));
        boxes.push({i,end,box});
      }
      if(!g.boundingSphere)g.computeBoundingSphere();
      geometry.set(g,boxes);
    }
    const add=M=>instances.push({
      boxes:geometry.get(g),pos,ix,forward:M.clone(),inverse:M.clone().invert(),
      sphere:g.boundingSphere.clone().applyMatrix4(M),name:m.name||m.parent.name
    });
    if(m.isInstancedMesh){
      for(let i=0;i<m.count;i++){
        m.getMatrixAt(i,matrix);
        add(matrix.premultiply(m.matrixWorld));
      }
    }else add(m.matrixWorld);
  });

  // 從反射點向外查遮擋物，並在原點量測到實景最近的距離。
  const start=new T.Vector3(),stop=new T.Vector3(),local=new T.Vector3();
  const segment=new T.Line3(start,stop),triangle=new T.Triangle(a,b,c);
  let far=0,tests=0;
  const misses=[];
  for(const {name,via,rays} of paths){
    start.fromArray(via);
    let nearest=Infinity;
    let witness;
    for(const end of rays){
      stop.fromArray(end);
      const length=segment.distance();
      for(const g of instances){
        segment.closestPointToPoint(g.sphere.center,true,p);
        if(g.sphere.distanceToPoint(p)>.1)continue;
        ray.origin.copy(start).applyMatrix4(g.inverse);
        local.copy(stop).applyMatrix4(g.inverse);
        ray.direction.subVectors(local,ray.origin);
        const scale=length/ray.direction.length();
        ray.direction.normalize();
        for(const cell of g.boxes){
          const close=cell.box.distanceToPoint(ray.origin)*scale<.28;
          if(!close&&!ray.intersectsBox(cell.box))continue;
          for(let i=cell.i;i<cell.end;i+=3){
            a.fromBufferAttribute(g.pos,g.ix[i]);
            b.fromBufferAttribute(g.pos,g.ix[i+1]);
            c.fromBufferAttribute(g.pos,g.ix[i+2]);
            if(close){
              const gap=triangle.closestPointToPoint(ray.origin,point).applyMatrix4(g.forward).distanceTo(start);
              if(gap<nearest){nearest=gap;witness=g.name;}
            }
            if(ray.intersectTriangle(a,b,c,false,point)&&point.distanceTo(ray.origin)*scale<length-.08)
              throw Error(name+' 聲路穿過 '+g.name+' '+via+' → '+end);
          }
        }
      }
      tests++;
    }
    if(!(nearest<=.065))misses.push([name,via,witness,nearest]);
    far=Math.max(nearest,far);
  }
  if(misses.length)throw Error('未找到原來的反射面 '+JSON.stringify(misses));
  return {count:paths.length,tests,far};
}
