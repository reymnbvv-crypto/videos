// 單位為公尺和秒。北方是 -Z，方位角向東增加。沿航線的速度與鏡頭朝向各有獨立時間表。
const radians = Math.PI / 180;
const rate = 240;
export const length = 54;

// 這三條曲線只定義山谷裡的空間路線。實際速度在下方另行決定。
const arc = [[-3,19],[3,23],[5,28],[9.4,68],[10.5,70],[15.7,27],[18,24],[21,27],
  [23,33],[27.7,82],[29,84],[32,75],[37.5,34],[40.8,23],[43.5,23],[49,39],[56,22]];
const courses = [[-3,-5],[2.5,-14],[7,-31],[9,-27],[13.8,22],[17,25],[21,17],
  [25.7,-9],[28.8,-5],[32.2,21],[35,27],[38,9],[41,0],[43,-1],[49,-43],[54,-60]];
const grades = [[-2,-7],[3,-6],[6,-14],[9.4,-28],[11,-23],[14,-2],[17,2],[20,-4],
  [23,-18],[26.4,-26],[28,-13],[29.5,5],[32.8,40],[34,42],[37,29],[40,6],[43,3],[47,17],[54,3]];

// 相機在入彎之前先找出口，傾斜角隨後回正。在山壁和天空之間維持穩定的地平線。
const gaze = [[-3,-59],[2,-52],[5.7,-39],[8,-25],[10,-7],[13.7,26],[16.2,31],[19,28],
  [22.6,8],[25.9,-8],[27.4,-7],[31.2,25.2],[33.36,36.86],[35.52,26.5],[38.61,10.8],[41,24],[43.5,30],
  [45,20],[48,-11],[51,-29],[56,-44]];
const pitch = [[-2,2],[3,-5],[6,-15],[8.5,-20],[10,-15],[13.6,3],[16,3],[20,-8],
  [23,-21],[25.4,-24],[28,-5],[29.2,8],[32.2,31.97],[34,32.41],[37,18.72],[39.16,5.33],[42.91,12.36],[45.68,.35],[47.36,-.22],[50,-4],[55,-8]];
const bank = [[-1,0],[4.7,5],[6,5],[8,0],[10.6,-14],[11.5,-14],[15,-2],[17,0],[20,3],[23.7,9],
  [26.1,0],[29.8,-13],[31,-12],[33.3,-2],[36,6],[39,0],[43,0],[46.5,6],[50,2],[54,0]];
const lens = [[0,51],[5,52],[10.5,60],[16,50],[20,50],[27.8,62],[32.86,60.55],[38.3,50.9],[42.79,63.71],[45.66,55],[52,54]];

// 航速控制點（秒、公尺／秒）。提早收住第一趟俯衝，留出看城時間。
// 穿拱後保留慣性，拉升時先收速。飛艇入畫後輕跟，船艙讓開再加速向山外。
const speeds=[[-3,14.71],[2,20.95],[4.7,26.99],[8.3,64.47],[9.55,73.98],[10.4,68.48],
  [12.7,45.39],[15.9,25.06],[18,24.65],[20.7,27.7],[22.8,31.53],[24.7,51.47],
  [27.8,83.48],[29.4,83.72],[31.7,75.64],[34.15,56.29],[36.8,42.32],[39.7,23.95],
  [41.1,21.69],[43.1,19.35],[45,23.26],[47.55,39.13],[49.45,45.49],[51.6,32.33],[56,13.96]];
const speedAt=t=>sample(speeds,t,1.88);

function sample(keys,t,radius=1.25) {
  // 斜率變化用 smoothstep 過渡，積分後保持位置、一階與二階導數連續。
  let value = keys[0][1], slope = 0;
  for (let i=0; i<keys.length; i++) {
    const [x,y] = keys[i], dt=t-x;
    if (dt <= -radius) break;
    const next = i+1 < keys.length ? (keys[i+1][1]-y)/(keys[i+1][0]-x) : 0;
    const u = Math.min(1,(dt+radius)/(2*radius));
    value += (next-slope)*(dt>=radius ? dt : radius*u**3*(2-u));
    slope=next;
  }
  return value;
}

// 以切線方向和弧長做中點積分。只建立一次查表，倒拖與逐格匯出使用相同的絕對時間。
const last=length*rate;
const table = new Float64Array((last+1)*4);
const phase = new Float64Array(last+1);
for (let i=1; i<=length*rate; i++) {
  const t = (i-.5)/rate, a=sample(courses,t)*radians, b=sample(grades,t)*radians;
  const ds=sample(arc,t)/rate, h=ds*Math.cos(b);
  phase[i]=phase[i-1]+speedAt(t)/rate;
  const k=i*4;
  table[k]=table[k-4]+h*Math.sin(a);
  table[k+1]=table[k-3]+ds*Math.sin(b);
  table[k+2]=table[k-2]-h*Math.cos(a);
  table[k+3]=table[k-1]+ds;
}
const origin=rate*12*4;

// 每段以相鄰切線做三次插值。非整格時間也有平滑的速度，並保留端點的曲率。
function cubic(data,k,u,step=1){
  const a=data[k],b=data[k+step];
  const d0=k>=step?(b-data[k-step])*.5:2*(b-a)-(data[k+step*2]-a)*.5;
  const d1=k+step*2<data.length?(data[k+step*2]-a)*.5:2*(b-a)-d0;
  return a+u*(d0+u*(3*(b-a)-2*d0-d1+u*(d0+d1-2*(b-a))));
}

// 將速度積分對齊完整弧長，然後把行進距離換成沿線位置。
// 先從相鄰兩點間線性估值，再以局部弧長修正，避免分段交界的速度跳階。
const speedScale=table[last*4+3]/phase[last];
let segment=0;
for(let i=1;i<last;i++){
  const d=phase[i]*speedScale;
  while(table[segment*4+7]<d)segment++;
  const k=segment*4+3,ds=table[k+4]-table[k];
  const u=(d-table[k])/ds;
  phase[i]=(segment+u+(d-cubic(table,k,u,4))/ds)/rate;
}
phase[last]=length;

// 樹木與街區用固定的空間路線量距，不隨運鏡節奏改變位置。
export function routePoint(at){
  const t=Math.max(0,Math.min(length,at)),f=t*rate,k=Math.min(last-1,Math.floor(f));
  const read=j=>cubic(table,4*k+j,f-k,4);
  return {
    x:read(0)-table[origin], y:read(1)-table[origin+1]+210, z:read(2)-table[origin+2],
    distance:read(3),course:sample(courses,t),grade:sample(grades,t),
    yaw:sample(gaze,t,1.81),pitch:sample(pitch,t,1.698),bank:sample(bank,t,1.37),fov:sample(lens,t,1.578)
  };
}

export function flight(seconds) {
  const t=Math.max(0,Math.min(length,seconds)),f=t*rate,k=Math.min(last-1,Math.floor(f));
  const pose=routePoint(cubic(phase,k,f-k));
  pose.speed=speedScale*speedAt(t);
  return pose;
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
