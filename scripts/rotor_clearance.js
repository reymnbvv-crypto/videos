// 由 verify_valley.py 在瀏覽器中執行。輪面和軸向都須留出空間，避免只比頂點漏掉穿過機坑的長梁。
async () => {
  const {THREE:T}=await import('./engine/three.js');
  const {mills,isles}=await import('./videos/010-cloud-city/layout.js');
  const {layer,world,grove,mills:plant,islands}=window.valley;
  islands.update(0);
  layer.scene.updateMatrixWorld(true);
  const point=new T.Vector3(),matrix=new T.Matrix4(),item=new T.Matrix4(),sphere=new T.Sphere();
  const records=mills.map(()=>({}));
  const u=new T.Vector3(),v=new T.Vector3(),w=new T.Vector3();
  // 連同輪緣包銅、扣件和每片水斗一起測量。轉動角不影響半徑，輪心和比例依實景取得。
  const stats=[];
  const cuts=mills.map(([x,y,z,r,a],i)=>{
    const root=plant.wheels.children[i];
    const drum=root.getObjectByName('Rotor')||root.getObjectByName('RotorFar');
    const transform=new T.Matrix4().makeRotationY(-a).multiply(new T.Matrix4().makeTranslation(-x,-y,-z));
    let radius=0,width=r*.105,triangles=0;
    drum.traverseVisible(m=>{
      if(!m.isMesh)return;
      const v=m.geometry.attributes.position;
      const local=new T.Matrix4().multiplyMatrices(transform,m.matrixWorld);
      for(let j=0;j<v.count;j++){
        point.fromBufferAttribute(v,j).applyMatrix4(local);
        const d=Math.hypot(point.x,point.y);
        radius=Math.max(radius,d);
        if(d>.83*r)width=Math.max(width,Math.abs(point.z));
      }
      triangles+=m.geometry.index.count/3;
    });
    if(Math.abs(r-radius)>1.5||!triangles)throw Error('主輪尺寸不符 '+(i+1));
    stats.push({radius,width,triangles});
    return {i,center:new T.Vector3(x,y,z),r:Math.max(radius,r),width,transform};
  });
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
  function hit(r,depth){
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
  // 島上子午儀的球面比軌道厚，分別用兩段同軸的掃掠體。半徑和厚度按實際網格取得。
  const face=layer.scene.getObjectByName('日月輪');
  const journal=face.matrixWorld.clone().invert(),hub=face.getWorldPosition(new T.Vector3());
  const dials=[1.84,6].map(width=>({center:hub,width,r:0,transform:journal,hits:{}}));
  const pos=face.geometry.attributes.position,indices=face.geometry.index.array;
  for(let i=0;i<indices.length;i+=3){
    let radius=0,width=0;
    for(let k=0;k<3;k++){
      point.fromBufferAttribute(pos,indices[i+k]);
      radius=Math.max(radius,Math.hypot(point.x,point.y));
      width=Math.max(width,Math.abs(point.z));
    }
    const d=dials.find(d=>width<=d.width);
    if(!d)throw Error('日月輪超出分段範圍');
    d.r=Math.max(d.r,radius+.04);
  }
  if(dials.some(d=>!d.r))throw Error('日月輪沒有量到兩組網格');
  // 沿兩側柱礎和兩座角樓的四角、邊中與中心向下探測，基座必須穿入實際岩面。
  const landing=new T.Raycaster(),down=new T.Vector3(0,-1,0),axis=new T.Vector3(0,1,0);
  const ground=world.getObjectByName('浮島斷崖 1');
  let footing=Infinity;
  for(const side of [-1,1])for(const [x,z,pad,bottom] of [[18.4,0,5,21.3],[39.3,0,5,21.3],[52.5,0,5,21.3],[54.6,8.4,7,20.7]]){
    for(const j of [-1,0,1])for(const k of [-1,0,1]){
      point.set(side*x+j*pad,0,z+6*k).applyAxisAngle(axis,face.rotation.y).add(hub);
      landing.set(point,down);
      const contact=landing.intersectObject(ground,false)[0];
      if(!contact)throw Error('子午儀的柱礎外懸 '+x*side);
      footing=Math.min(footing,contact.point.y-isles[0][1]+bottom);
    }
  }
  if(footing<.25)throw Error('子午儀的基座沒有接上岩面 '+footing);
  const sweeps=cuts.map(c=>({...c,hits:records[c.i]})).concat(dials);
  const check=obj=>{
    if(!obj.isMesh||obj.material.transparent)return;
    const g=obj.geometry,id=(obj.parent.name+' '+obj.name).trim()||'近景松木';
    if(!g.boundingSphere)g.computeBoundingSphere();
    function inspect(M){
      sphere.copy(g.boundingSphere).applyMatrix4(M);
      const p=g.attributes.position,index=g.index.array;
      const view=new T.Matrix4();
      for(const {hits,center,r,width,transform} of sweeps){
        if(sphere.distanceToPoint(center)>r*1.02)continue;
        view.multiplyMatrices(transform,M);
        for(let j=0;j<index.length;j+=3){
          u.fromBufferAttribute(p,index[j]).applyMatrix4(view);
          v.fromBufferAttribute(p,index[j+1]).applyMatrix4(view);
          w.fromBufferAttribute(p,index[j+2]).applyMatrix4(view);
          if(hit(r,width)){
            if(!hits[id])hits[id]=[0,point.fromBufferAttribute(p,index[j]).applyMatrix4(M).toArray().map(Math.round)];
            hits[id][0]++;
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
  // 小齒輪軸和曲柄飛輪位於大水輪前面，另用各自的圓柱體掃過前架。
  const drives=[];
  for(const {i} of cuts){
    const root=plant.wheels.children[i];
    const drum=root.getObjectByName('Rotor')||root.getObjectByName('RotorFar');
    const gear=root.getObjectByName('Output')||root.getObjectByName('OutputFar');
    const fly=root.getObjectByName('曲柄飛輪');
    const d=gear.position;
    if(Math.abs(Math.hypot(d.x,d.y)-49.6)>.0001)throw Error('主、小齒輪節圓未相切');
    const circles=[[13.22,7.126,10.29,'副輪']];
    if(fly){
      const arm=root.getObjectByName('抽水連桿'),piston=root.getObjectByName('往復活塞');
      const a=fly.geometry.attributes.position;
      let radius=0,minX=Infinity,maxX=-Infinity;
      for(let j=0;j<a.count;j++){
        radius=Math.max(radius,Math.hypot(a.getX(j),a.getY(j)));
        if(a.getZ(j)>19.16){
          minX=Math.min(minX,a.getX(j));maxX=Math.max(maxX,a.getX(j));
        }
      }
      const throwR=(minX+maxX)*.5;
      if(!Number.isFinite(throwR)||throwR<3||throwR>5)throw Error('曲柄行程不符');
      circles.push([1.764,14,18.24,'副軸'],[2.221,18.24,22.3,'軸套'],[radius+.015,22.225,24.94,'飛輪']);
      drives.push({i,arm,piston,gear,drum,throwR,high:-Infinity,low:Infinity});
    }
    const structure=world.getObjectByName('水輪臺座 '+(i+1));
    const p=structure.geometry.attributes.position,index=structure.geometry.index.array;
    for(let j=0;j<index.length;j+=3){
      for(const [r,low,high,part] of circles){
        u.fromBufferAttribute(p,index[j]);v.fromBufferAttribute(p,index[j+1]);w.fromBufferAttribute(p,index[j+2]);
        if(Math.min(u.z,v.z,w.z)>high||Math.max(u.z,v.z,w.z)<low)continue;
        point.set(d.x,d.y,(low+high)/2);
        u.sub(point);v.sub(point);w.sub(point);
        if(hit(r,(high-low)/2)){
          const id='傳動'+part;
          if(!records[i][id])records[i][id]=[0,u.clone().add(point).toArray().map(n=>+n.toFixed(2))];
          records[i][id][0]++;
        }
      }
    }
  }
  let error=0;
  for(let j=0;j<=54*60;j++){
    plant.update(j/60);
    for(const rig of drives){
      const {gear,arm,piston,drum,throwR}=rig;
      const q=gear.rotation.z;
      const x=gear.position.x+throwR*Math.cos(q),y=gear.position.y+throwR*Math.sin(q);
      const join=point.set(0,-14.38,0).applyQuaternion(arm.quaternion).add(arm.position);
      error=Math.max(error,Math.hypot(arm.position.x-x,arm.position.y-y),join.distanceTo(piston.position),
        Math.abs(piston.position.x-gear.position.x),Math.abs(q+3*drum.rotation.z-Math.PI/24));
      rig.low=Math.min(rig.low,piston.position.y);rig.high=Math.max(rig.high,piston.position.y);
    }
  }
  plant.update(0);
  if(drives.length!==5||error>.00001||drives.some(d=>Math.abs(d.high-d.low-2*d.throwR)>.001))
    throw Error('往復泵偏離曲柄銷或未完成全行程 '+error);
  return {stats,records,pumps:drives.length,error,footing,dials:dials.map(({r,width,hits})=>({r,width,hits}))};
}
