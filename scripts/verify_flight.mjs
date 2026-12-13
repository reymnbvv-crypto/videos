/** 逐格量測機位，並對比例分鏡的動態三角面檢查淨空。以 node scripts/verify_flight.mjs 執行。 */
import { strict as assert } from 'node:assert';
import { THREE as T } from '../engine/three.js';
import { flight, pilot, length, routePoint } from '../videos/010-cloud-city/flight.js';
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
// 雲帶預算 ±120 度。連同相機平移、風速與傾斜角，量測每格天空的有效範圍。
const ray=new T.Vector3(),origin=new T.Vector3();
let west=180,east=-180;
function checkSky(t){
  origin.set(66+6.6*t,190,-760-1.91*t);
  for(const x of [-1,1])for(let j=-10;j<=10;j++){
    ray.set(x,j/10,.5).unproject(camera).sub(camera.position).normalize();
    if(ray.y<=0)continue;
    ray.multiplyScalar((4010-camera.position.y)/ray.y).add(camera.position).sub(origin);
    const angle=Math.atan2(ray.x,-ray.z)*180/Math.PI;
    west=Math.min(west,angle);east=Math.max(east,angle);
  }
}
const fps=60;
let last,savedQ,speed=0,rate=0,accel=0,angular=0,maxRate=0,dist=0;
let velocity,previous,acceleration=0,jerk=0,peak=0,when=0;
let spin,turn,maxTurn=0,turnJerk=0,zoom=0,prevFov,prevDistance;
const step=new T.Quaternion();
assert.equal(chapters[0].start,0);
assert.equal(chapters.at(-1).end,length);
for(let frame=0;frame<=length*fps;frame++) {
  const t=frame/fps, pose=pilot(camera,t);
  checkSky(t);
  if(pose.speed>peak){peak=pose.speed;when=t}
  const shot=chapters.findIndex(c=>t<=c.end);
  const {closest,object}=clearance(t);
  if(closest<checks[shot].near) Object.assign(checks[shot],{near:closest,at:t,object});
  if(last){
    const v=last.distanceTo(camera.position)*fps;
    const r=savedQ.angleTo(camera.quaternion)*fps*180/Math.PI;
    assert(Math.abs(v-flight(t-.5/fps).speed)<.01,'速率表與機位不符 '+t);
    assert(pose.distance>prevDistance&&Math.abs(v-(pose.distance-prevDistance)*fps)<.001,'弧長與速率不符 '+t);
    zoom=Math.max(zoom,Math.abs(pose.fov-prevFov)*fps);
    // 只比較轉速的大小會漏掉方向突然改變的瞬間，另在世界座標比對角速度向量。
    step.copy(savedQ).invert().premultiply(camera.quaternion);
    const axis=new T.Vector3(step.x,step.y,step.z);
    if(axis.lengthSq()>1e-20)axis.setLength(r*Math.sign(step.w));
    if(spin){
      const change=axis.clone().sub(spin).multiplyScalar(fps);
      maxTurn=Math.max(maxTurn,change.length());
      if(turn)turnJerk=Math.max(turnJerk,change.distanceTo(turn)*fps);
      turn=change;
    }
    spin=axis;
    if(frame>1){
      accel=Math.max(accel,Math.abs(v-speed)*fps);
      angular=Math.max(angular,Math.abs(r-rate)*fps);
    }
    // 速率的一階差分只記錄前進方向的變化。另記入轉向和拉升引起的三維加速度。
    const vector=camera.position.clone().sub(last).multiplyScalar(fps);
    if(velocity){
      const current=vector.clone().sub(velocity).multiplyScalar(fps);
      acceleration=Math.max(acceleration,current.length());
      if(previous)jerk=Math.max(jerk,current.distanceTo(previous)*fps);
      previous=current;
    }
    velocity=vector;
    maxRate=Math.max(maxRate,r);
    speed=v;rate=r;dist+=v/fps;
  }
  prevDistance=pose.distance;prevFov=pose.fov;
  last=camera.position.clone();savedQ=camera.quaternion.clone();
}
console.table(checks.map(c=>({...c,near:c.near.toFixed(2),at:c.at.toFixed(2)})));
console.log({metres:dist,peak,when,accel,acceleration,jerk,maxDegreesPerSecond:maxRate,angular,maxTurn,turnJerk,zoom,west,east});
assert(west> -120&&east<120,'請檢查天空取樣是否超出預算範圍');
assert(checks.every(c=>c.near>3),'分鏡機位距離表面過近');
assert(accel<16 && acceleration<25 && jerk<25 && maxRate<25 && angular<32,'檢查速度與視線曲線');
assert(maxTurn<12&&turnJerk<20&&zoom<4,'檢查轉向與視角的銜接');
assert(Math.abs(dist-routePoint(length).distance)<.01,'變速後總里程改變');
for(const t of [0,length]){
  const {speed,...pose}=flight(t);
  assert.deepEqual(pose,routePoint(t));
  assert(speed>0);
}
// 刻意避開 240 Hz 路徑查表的整數點，涵蓋 24、30、60 fps 及不規則的倒拖。
for(let i=1;i<3117;i++){
  const t=(length-.001)*i/3117,h=.0005;
  const diff=(flight(t+h).distance-flight(t-h).distance)/(.001);
  assert(Math.abs(diff-flight(t).speed)<.0001,'非整格速率有落差 '+t);
}
for (const t of [52,48,34.1,20,16.7,3.5,0,20]) {
  const p=flight(t);
  pilot(camera,52);
  assert.deepEqual(p,pilot(camera,t));
}
