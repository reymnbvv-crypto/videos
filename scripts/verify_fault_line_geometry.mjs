// node scripts/verify_fault_line_geometry.mjs。純幾何測試，不需啟動瀏覽器或繪製全片。
import assert from 'node:assert/strict';
import { THREE as T } from '../engine/three.js';
import { Cuts,slope } from '../videos/012-fault-line/fracture.js';
import { grid,bridge,splitFacade,splitRoof,splitCity,separate } from '../videos/012-fault-line/damage.js';
import { driving,viaduct } from '../videos/012-fault-line/viaduct.js';
import { beacon } from '../videos/012-fault-line/city.js';
import { hits } from '../videos/012-fault-line/shots.js';

const planes=grid.map(p=>slope(...p));
function inspect({children},checkVolume=false){
  let volume=0;
  const p=new T.Vector3(),a=p.clone(),b=p.clone(),c=p.clone();
  const caps=new Set();
  for(const item of children) {
    const {id,center}=item.userData, {attributes:g,index}=item.geometry;
    for(const attr of Object.values(g))assert.ok(attr.array.every(Number.isFinite));
    for(let i=0;i<g.position.count;i++){
      p.fromBufferAttribute(g.position,i).add(center);
      const xyz=p.toArray();
      for(const [j,pl] of planes.entries()){
        const d=pl.distance(xyz)*(id&(1<<j)?1:-1);
        assert.ok(d>=-.00002,'碎塊跨過斬面 '+j);
        if(g.marks.getY(i)>0&&Math.abs(d)<.00002)caps.add(j);
      }
    }
    if(checkVolume)for(let i=0;i<index.count;i+=3){
      a.fromBufferAttribute(g.position,index.getX(i));
      b.fromBufferAttribute(g.position,index.getX(i+1));
      c.fromBufferAttribute(g.position,index.getX(i+2));
      volume+=a.dot(b.cross(c))/6;
    }
  }
  assert.equal(caps.size,hits.grid.length);
  return volume;
}
const sample=new Cuts(planes);
sample.box(-1,63,0,28,63,14,0xffffff);
const relativeError=Math.abs(inspect(sample.finish({}),true)/(28*63*14)-1);
assert.ok(relativeError<.000001);
const {pieces}=splitFacade({});
inspect(pieces);
const city=splitCity({});
assert.ok(separate(city,31.98)[0]<-29);
assert.deepEqual(separate(city,27.75),beacon);

// 沿筒軸取樣，切口和補強圈都不能封住水塔的內部。
const {parts}=splitRoof(new T.MeshBasicMaterial({side:T.DoubleSide}));
parts.updateMatrixWorld(true);
for(let i=-2;i<=2;i++)for(let j=-2;j<=2;j++){
  const test=new T.Raycaster(new T.Vector3(i*.75,7.53,j*.75),new T.Vector3(0,-1,0));
  const first=test.intersectObject(parts,true)[0];
  assert.ok(first&&first.point.y<3.83&&first.point.y>3.74,'筒內被斷面封住');
}
assert.ok(new T.Raycaster(new T.Vector3(0,6.1,0),new T.Vector3(0,0,-1))
  .intersectObject(parts,true)[0]?.distance<2.8,'鋼殼未封閉');

// 以橋面的局部座標檢查俯衝時的淨距。越過遠端切口後鏡頭要在樑下、橋墩側邊。
const camera=new T.PerspectiveCamera(40,16/9,.075,1250);
const u={depth:{value:new T.Vector2()},fog:{value:new T.Vector3()}};
const road=viaduct({});
let clearance=Infinity;
for(let f=12*60;f<16.25*60;f++){
  const t=f/60;
  driving(t,camera,u);bridge(road,t);
  const {x,y,z}=camera.position;
  assert.ok(Math.abs(x)<6.7);
  let gap;
  if(z>=-6)gap=y-10;
  else if(z>=-40)gap=road.island.worldToLocal(camera.position.clone()).y-10;
  else {
    gap=Math.min(8-y,y);
    if(Math.abs(z+57)<1.8)gap=Math.min(gap,Math.abs(x)-1.16);
  }
  clearance=Math.min(clearance,gap);
}
assert.ok(clearance>.55);
console.log('斷面 '+planes.length+' 組，立面 '+pieces.children.length+' 塊，相對體積誤差 '+relativeError.toExponential(2)+'，橋面最小淨距 '+clearance.toFixed(3)+' 公尺。');
