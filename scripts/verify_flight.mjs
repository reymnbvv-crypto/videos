/** 逐格量測機位，並對比例分鏡的動態三角面檢查淨空。以 node scripts/verify_flight.mjs 執行。 */
import { strict as assert } from 'node:assert';
import { THREE as T } from '../engine/three.js';
import { flight, pilot, length } from '../videos/010-cloud-city/flight.js';
import { blockout } from '../videos/010-cloud-city/storyboard.js';
import { chapters } from '../videos/010-cloud-city/shots.js';

const camera=new T.PerspectiveCamera(50,16/9,.48,11300);
const map = new T.Group();
const move=blockout(map);
const triangle = new T.Triangle(), local=new T.Vector3(), inverse=new T.Matrix4(), hit=new T.Vector3();
function clearance(t) {
  move(t);
  map.updateMatrixWorld(true);
  let closest=200, object=-1;
  map.children.forEach((mesh,i)=>{
    const {geometry:g,matrixWorld:m}=mesh;
    // 分鏡只有剛體變換，直接在各自的局部座標量距。
    local.copy(camera.position).applyMatrix4(inverse.copy(m).invert());
    if(g.boundingSphere.distanceToPoint(local)>=closest)return;
    const pos=g.attributes.position, index=g.index.array;
    for(let k=0;k<index.length;k+=3){
      triangle.a.fromBufferAttribute(pos,index[k]);
      triangle.b.fromBufferAttribute(pos,index[k+1]);
      triangle.c.fromBufferAttribute(pos,index[k+2]);
      triangle.closestPointToPoint(local,hit);
      const d=hit.distanceToSquared(local);
      if(d<closest*closest) {closest=Math.sqrt(d);object=i;}
    }
  });
  return {closest,object};
}
const checks=chapters.map(c=>({chapter:c.title,near:Infinity,at:null,object:-1}));
const fps=60;
let last,savedQ,speed=0,rate=0,accel=0,angular=0,peakAt=0,dist=0;
assert.equal(chapters[0].start,0);
assert.equal(chapters.at(-1).end,length);
for(let frame=0;frame<=length*fps;frame++) {
  const t=frame/fps, pose=pilot(camera,t);
  const shot=chapters.findIndex(c=>t<=c.end);
  const {closest,object}=clearance(t);
  if(closest<checks[shot].near) Object.assign(checks[shot],{near:closest,at:t,object});
  if(last){
    const v=last.distanceTo(camera.position)*fps;
    const r=savedQ.angleTo(camera.quaternion)*fps*180/Math.PI;
    assert(Math.abs(v-flight(t-.5/fps).speed)<.01,'速率表與機位不符 '+t);
    if(frame>1){
      accel=Math.max(accel,Math.abs(v-speed)*fps);
      angular=Math.max(angular,Math.abs(r-rate)*fps);
    }
    if(r>peakAt)peakAt=r;
    speed=v;rate=r;dist+=v/fps;
  }
  last=camera.position.clone();savedQ=camera.quaternion.clone();
}
console.table(checks.map(c=>({...c,near:c.near.toFixed(2),at:c.at.toFixed(2)})));
console.log({metres:dist,accel,maxDegreesPerSecond:peakAt,angular});
assert(checks.every(c=>c.near>3),'分鏡機位距離表面過近');
assert(accel<16 && peakAt<25 && angular<32,'檢查速度與視線曲線');
for (const t of [52,48,34.1,20,16.7,3.5,0,20]) {
  const p=flight(t);
  pilot(camera,52);
  assert.deepEqual(p,pilot(camera,t));
}
