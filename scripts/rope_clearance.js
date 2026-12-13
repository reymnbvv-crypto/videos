// 連同車頂、乘客、燈籠和搖擺，沿路每兩公尺合併一格實景外廓。只略過機件本來就會接觸的鋼索。
import { THREE as T } from '../engine/three.js';
import { length, pilot } from '../videos/010-cloud-city/flight.js';

export function ropeCheck({world,grove,line,layer}){
  const [west,east]=['西行車','東行車'].map(name=>line.moving.getObjectByName(name));
  const cars=[west,east].map(pod=>({
    pod,bogie:line.moving.children[line.moving.children.indexOf(pod)-1],
    last:null,cells:new Map(),visible:0,speed:0
  }));
  const {camera}=layer;
  const box=new T.Box3(),total=new T.Box3(),point=new T.Vector3();
  let gap=Infinity;
  for(let i=0;i<=60*length;i++){
    const t=i/60;
    line.update(t);
    line.moving.updateMatrixWorld(true);
    pilot(camera,t);
    for(const c of cars){
      box.setFromObject(c.pod,true).expandByObject(c.bogie,true);
      const k=Math.floor(c.pod.position.x*.5);
      if(!c.cells.has(k))c.cells.set(k,new T.Box3());
      c.cells.get(k).union(box);
      if(c.last)c.speed=Math.max(c.speed,c.last.distanceTo(c.bogie.position)*60);
      else c.last=new T.Vector3();
      c.last.copy(c.bogie.position);
      box.getCenter(point).project(camera);
      if(t>=19&&t<24&&Math.max(Math.abs(point.x),Math.abs(point.y),Math.abs(point.z))<1)c.visible++;
    }
    gap=Math.min(gap,east.position.distanceTo(west.position));
  }
  const swept=cars.flatMap(c=>[...c.cells.values()]);
  for(const b of swept)total.union(b.expandByScalar(.035));
  const hits={},a=new T.Vector3(),b=new T.Vector3(),c=new T.Vector3();
  const tri=new T.Triangle(a,b,c),m=new T.Matrix4();
  function inspect(mesh,matrix){
    const geom=mesh.geometry;
    if(!geom.boundingBox)geom.computeBoundingBox();
    box.copy(geom.boundingBox).applyMatrix4(matrix);
    if(!total.intersectsBox(box))return;
    const near=swept.filter(cell=>cell.intersectsBox(box));
    if(!near.length)return;
    const p=geom.attributes.position,index=geom.index.array;
    for(let i=0;i<index.length;i+=3){
      a.fromBufferAttribute(p,index[i]).applyMatrix4(matrix);
      b.fromBufferAttribute(p,index[i+1]).applyMatrix4(matrix);
      c.fromBufferAttribute(p,index[i+2]).applyMatrix4(matrix);
      box.setFromPoints([a,b,c]);
      if(!total.intersectsBox(box))continue;
      for(const cell of near){
        if(!cell.intersectsBox(box)||!cell.intersectsTriangle(tri))continue;
        const id=mesh.name||mesh.parent.name||'近景松木';
        hits[id]??={p:a.toArray().map(x=>+x.toFixed(2)),n:0};
        hits[id].n++;
        break;
      }
    }
  }
  for(const group of [world,grove.trees]){
    group.updateMatrixWorld(true);
    group.traverseVisible(mesh=>{
      if(!mesh.isMesh||mesh.material.transparent||!mesh.geometry.index||mesh.name==='兩岸牽引索')return;
      if(mesh.isInstancedMesh){
        for(let i=0;i<mesh.count;i++){
          mesh.getMatrixAt(i,m);
          inspect(mesh,m.premultiply(mesh.matrixWorld));
        }
      }else inspect(mesh,mesh.matrixWorld);
    });
  }
  line.update(0);pilot(camera,0);
  return {hits,gap,speeds:cars.map(c=>c.speed),visible:cars.map(c=>c.visible),sections:swept.length};
}
