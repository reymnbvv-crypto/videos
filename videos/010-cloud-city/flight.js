// 單位為公尺和秒。北方是 -Z，方位角向東增加。沿航線的速度與鏡頭朝向各有獨立時間表。
const radians = Math.PI / 180;
const rate = 240;
export const length = 54;

// 兩次俯衝。入口提前收速，保留出谷的慣性，並飛時持續前進。
const speeds = [[-3,19],[3,23],[5,28],[9.4,68],[10.5,70],[15.7,27],[18,24],[21,27],
  [23,33],[27.7,82],[29,84],[32,75],[37.5,34],[40.8,23],[43.5,23],[49,39],[56,22]];
const courses = [[-3,-5],[2.5,-14],[7,-31],[9,-27],[13.8,22],[17,25],[21,17],
  [25.7,-9],[28.8,-5],[32.2,21],[35,27],[38,9],[41,0],[43,-1],[49,-43],[54,-60]];
const grades = [[-2,-7],[3,-6],[6,-14],[9.4,-28],[11,-23],[14,-2],[17,2],[20,-4],
  [23,-18],[26.4,-26],[28,-13],[29.5,5],[32.8,40],[34,42],[37,29],[40,6],[43,3],[47,17],[54,3]];

// 相機在入彎之前先找出口，傾斜角隨後回正。在山壁和天空之間維持穩定的地平線。
const gaze = [[-3,-59],[2,-52],[5.7,-39],[8,-25],[10,-7],[13.7,26],[16.2,31],[19,28],
  [22.6,8],[25.9,-8],[27.4,-7],[31.2,23],[33,30],[35,26],[38.5,12],[41,24],[43.5,30],
  [45,20],[48,-11],[51,-29],[56,-44]];
const pitch = [[-2,2],[3,-5],[6,-15],[8.5,-20],[10,-15],[13.6,3],[16,3],[20,-8],
  [23,-21],[25.4,-24],[28,-5],[29.2,8],[32.2,33],[34,34],[37,19],[39.24,5.38],[42.7,9.1],[45.68,.35],[47.36,-.22],[50,-4],[55,-8]];
const bank = [[-1,0],[4.7,5],[6,5],[8,0],[10.6,-14],[11.5,-14],[15,-2],[17,0],[20,3],[23.7,9],
  [26.1,0],[29.8,-13],[31,-12],[33.3,-2],[36,6],[39,0],[43,0],[46.5,6],[50,2],[54,0]];
const lens = [[0,51],[5,52],[10.5,60],[16,50],[20,50],[27.8,62],[32,59],[38.5,51],[42.75,57.9],[45.66,55],[52,54]];

function sample(keys,t,radius=1.25) {
  // 斜率變化用 smoothstep 過渡，積分後保持位置、一階與二階導數連續。
  let value = keys[0][1], slope = 0;
  for (let i=0; i<keys.length; i++) {
    const [x,y] = keys[i], dt=t-x;
    if (dt <= -radius) break;
    const next = i+1 < keys.length ? (keys[i+1][1]-y)/(keys[i+1][0]-x) : 0;
    const u = Math.min(1,(dt+radius)/(2*radius));
    value += (next-slope) * (dt>=radius ? dt : radius*u**3*(2-u));
    slope=next;
  }
  return value;
}

// 以切線方向和弧長做中點積分。只建立一次查表，倒拖與逐格匯出使用相同的絕對時間。
const table = new Float64Array((length*rate+1)*4);
for (let i=1; i<=length*rate; i++) {
  const t = (i-.5)/rate, a=sample(courses,t)*radians, b=sample(grades,t)*radians;
  const ds=sample(speeds,t)/rate, h=ds*Math.cos(b);
  const k=i*4;
  table[k]=table[k-4]+h*Math.sin(a);
  table[k+1]=table[k-3]+ds*Math.sin(b);
  table[k+2]=table[k-2]-h*Math.cos(a);
  table[k+3]=table[k-1]+ds;
}
const origin = rate*12*4;
export function flight(seconds) {
  const t=Math.max(0,Math.min(length,seconds)), f=t*rate, k=Math.min(Math.floor(f),length*rate-1)*4;
  const read=j=>table[k+j]+(f-k/4)*(table[k+4+j]-table[k+j]);
  return {
    x:read(0)-table[origin], y:read(1)-table[origin+1]+210, z:read(2)-table[origin+2],
    distance:read(3), speed:sample(speeds,t), course:sample(courses,t), grade:sample(grades,t),
    yaw:sample(gaze,t,1.42), pitch:sample(pitch,t,1.36), bank:sample(bank,t,1.12), fov:sample(lens,t,1.4)
  };
}

export function pilot(camera, t) {
  const pose=flight(t);
  camera.position.set(pose.x,pose.y,pose.z);
  camera.rotation.set(pose.pitch*radians,-pose.yaw*radians,pose.bank*radians,'YXZ');
  camera.fov=pose.fov;
  camera.updateProjectionMatrix();
  camera.updateMatrixWorld();
  return pose;
}
