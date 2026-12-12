// 教學視圖僅在劇院預覽期間呼叫。幕後改動保留在此播放工作階段內。
import { THREE } from '../../engine/three.js';
import { shotAt } from './shots.js?v=55483027284a';
import * as board from './storyboard.js?v=55483027284a';
import { seaPath } from './crossing.js?v=55483027284a';
import { lanePath } from './alley.js?v=55483027284a';
import { wash, path, pen, oval, halo, clamp } from './art.js?v=55483027284a';

export const studyGuide = {
  modes: { film: '成片', board: '分鏡', split: '左右比對', wire: '線框', clay: '素模', camera: '機位' },
  layers: { model: '角色', texture: '立體材質', city: '場景與道具', lights: '燈光',
    water: '水', particles: '粒子', post: '後製' },
  marks: [
    [2.1, '第一滴水'], [35.55, '濺水'], [66.37, '沿線翻身'], [81.2, '海在上面'],
    [100.8, '尾尖觸水'], [103.55, '鏡頭入水'], [108.85, '倒懸山城'], [121.67, '展紙'],
    [127.63, '墨流'], [135.8, '立體山城'], [141.41, '水珠脫離'], [142.5, '第一聲瓦響'],
    [172.91, '影子拍尾'], [175.75, '三聲雨'],
  ],
};

const { sin, cos, PI, tan } = Math;
const V = THREE.Vector3;
const cream = '#fff5d9', brass = '#ffc467', teal = '#61e6d7', fog = '#91b1bf';

function write(c, text, x, y, size, color = cream, mono = false) {
  c.fillStyle = color;
  c.font = '600 ' + size + 'px ' + (mono ? '"JetBrains Mono", monospace' : '"Noto Sans TC", sans-serif');
  c.fillText(text, x, y);
}

function label(c, text, x, y, color) {
  c.fillStyle = '#071324df';
  const w = 42 + text.length * 31;
  c.beginPath(); c.roundRect(x - w / 2, y - 41, w, 60, 13); c.fill();
  write(c, text, x - w / 2 + 21, y, 29, color);
}

// 使用世界座標的正交投影。攝影機和四個取景角落來自正式相機的同一格資料。
// 紙鯨使用變形後的實際三角面，不在時間軸上累積任何歷史位置。
function diagram(c, t, stage, shot, img, orbit) {
  const { camera, focus, roll } = stage;
  const eye = camera.position;
  const dir = camera.getWorldDirection(new V());
  const depth = Math.max(.19, eye.distanceTo(focus));
  const center = eye.clone().addScaledVector(dir, depth);
  const mid = eye.clone().lerp(center, .638);
  const up = new V(0, 1, 0).applyQuaternion(camera.quaternion);
  const right = new V(1, 0, 0).applyQuaternion(camera.quaternion);
  const h = tan(camera.fov * PI / 360) * depth;
  const corners = [[-1, 1], [1, 1], [1, -1], [-1, -1]].map(([x, y]) =>
    center.clone().addScaledVector(up, y * h).addScaledVector(right, x * h * camera.aspect));
  const az = orbit * PI / 180, incl = .499;
  const side = new V(cos(az), 0, sin(az)), down = new V(-sin(incl) * sin(az), -cos(incl), sin(incl) * cos(az));
  const xy = v => {
    const p = v.clone().sub(mid);
    return [p.dot(side), p.dot(down)];
  };
  const bounds = [eye, ...corners].map(xy);
  const root = stage.whale.root;
  const faces = [];
  if (root.visible) {
    const a = new V();
    root.traverseVisible(part => {
      const geo = part.geometry;
      if (!part.isMesh || !geo.attributes.hit || geo.index) return;
      const pos = geo.attributes.position;
      for (let i = 0; i < pos.count; i++) {
        const vertex = xy(a.fromBufferAttribute(pos, i).applyMatrix4(part.matrixWorld));
        faces.push(vertex);
        bounds.push(vertex);
      }
    });
  }
  const minX = Math.min(...bounds.map(p => p[0])), maxX = Math.max(...bounds.map(p => p[0]));
  const minY = Math.min(...bounds.map(p => p[1])), maxY = Math.max(...bounds.map(p => p[1]));
  const s = Math.min(1030 / (maxX - minX), 699 / (maxY - minY), 1102 / depth);
  const fit = ([x, y]) => [685 + s * (x - .5 * (minX + maxX)), 553 + s * (y - .5 * (minY + maxY))];
  const project = v => fit(xy(v));
  const stroke = (a, b, tint, w) => pen(c, tint, w, ...project(a), ...project(b));
  const to = (v, x, y, z) => v.clone().add(new V(x, y, z));
  const base = center.clone();
  base.y -= .72 * h;
  const step = 2 ** Math.floor(Math.log2(depth / 4));
  const street = ['street', 'lantern', 'climb', 'gutter'].includes(shot.id);
  const dive = t >= 96 && t < 117.5;
  const rail = (street || dive) && stage.once('rail:' + shot.id, () => street ? lanePath(shot) : seaPath(t - 96));

  c.fillStyle = wash(c, 0, 1080, '#071f2b', '#0b2431', '#081825');
  c.fillRect(0, 0, 1920, 1080);
  halo(c, 681, 503, 801, '#0f5260', .47);
  c.save();
  c.beginPath(); c.rect(39, 135, 1255, 813); c.clip();
  for (let i = -31; i <= 31; i++) {
    const k = i * step;
    const color = i % 5 ? '#a0dfce21' : '#a0dfce4c';
    stroke(to(base, k, 0, -28 * step), to(base, k, 0, 28 * step), color, 1.7);
    stroke(to(base, -28 * step, 0, k), to(base, 28 * step, 0, k), color, 1.7);
  }
  if (rail) {
    const track = new Path2D();
    for (const p of rail) track.lineTo(...project(p));
    path(c, track, null, '#003340', 16);
    path(c, track, null, teal, 6);
    for (let i = 0; i < rail.length; i += 5) oval(c, teal, ...project(rail[i]), 6);
  }
  const pts = corners.map(project);
  const [origin, end, , lower] = pts;
  // 正交投影的畫框為平行四邊形，可直接以兩個基底放入目前的合成畫面。
  c.save();
  c.transform((end[0] - origin[0]) / img.width, (end[1] - origin[1]) / img.width,
    (lower[0] - origin[0]) / img.height, (lower[1] - origin[1]) / img.height, ...origin);
  c.globalAlpha = .33;
  c.drawImage(img, 0, 0);
  c.restore();
  const [cx, cy] = project(eye);
  for (let j = 0; j < 4; j++) {
    const p = corners[j], q = corners[(j + 1) % 4];
    stroke(eye, p, '#ffcf7788', 2.8);
    stroke(p, q, j ? '#a3d6dd' : brass, j ? 3 : 7);
    oval(c, cream, ...pts[j], 6);
  }
  c.setLineDash([16, 13]); stroke(eye, center, brass, 3.5); c.setLineDash([]);
  if (faces.length) {
    const mesh = new Path2D();
    for (let i = 0; i < faces.length; i += 3) {
      mesh.moveTo(...fit(faces[i]));
      mesh.lineTo(...fit(faces[i + 1]));
      mesh.lineTo(...fit(faces[i + 2]));
      mesh.closePath();
    }
    path(c, mesh, '#eed19748', '#fff1c5ab', 1.54);
  }
  const a = project(center);
  oval(c, teal, ...a, 13);
  oval(c, '#052338', ...a, 6);
  halo(c, cx, cy, 117, '#f48444', .56);
  oval(c, '#ff7942', cx, cy, 25);
  oval(c, cream, cx, cy, 14);
  oval(c, '#0d2e40', cx, cy, 8);
  label(c, '攝影機', cx, cy < 692 ? cy + 75 : cy - 58, brass);
  c.restore();

  write(c, 'CAM ' + String(shot.number).padStart(2, '0'), 74, 91, 38, teal, true);
  write(c, shot.title + '　/　' + shot.lens, 280, 92, 39);
  write(c, '●  鏡頭　┄  光軸　━  畫框頂邊', 76, 1008, 31, brass);
  write(c, rail ? '綠線為相機路徑' : '每格 ' + step + ' 世界單位', 847, 1008, 30, teal);
  pen(c, '#5a83876b', 2, 1313, 59, 1313, 1018);
  c.drawImage(img, 1364, 90, 480, 270);
  const rows = [
    ['垂直視角', camera.fov.toFixed(1) + '°'],
    ['滾轉', (roll * 180 / PI).toFixed(1) + '°'],
    ['觀測距離', depth.toFixed(2)],
  ];
  for (let i = 0; i < rows.length; i++) {
    const y = 451 + 119 * i;
    write(c, rows[i][0], 1364, y, 33, fog);
    write(c, rows[i][1], 1621, y, 43, cream, true);
    pen(c, '#4565718c', 1.7, 1364, y + 39, 1844, y + 39);
  }
  write(c, '攝影機座標　X / Y / Z', 1364, 809, 31, fog);
  write(c, eye.toArray().map(v => v.toFixed(1)).join('  '), 1364, 879, 30, cream, true);
  write(c, '正交觀察　' + orbit + '°', 1364, 1008, 30, teal);
}

export function showStudy(c, t, stage, paint) {
  const { mode, split = .5, orbit = -52 } = stage.env.study;
  const story = () => board.render(c, t, stage.env, stage.once('board', board.setup));
  if (mode === 'board') return story();
  if (mode === 'camera') {
    const plate = stage.buffer('camera-study');
    paint(plate, t, stage);
    if (stage.hasFrame) return diagram(c, t, stage, shotAt(t), plate.canvas, orbit);
    c.drawImage(plate.canvas, 0, 0, 1920, 1080);
    label(c, '此鏡以平面圖層合成', 222, 86, cream);
    return;
  }
  paint(c, t, stage);
  if (mode !== 'split') return;
  const x = 1920 * clamp(split);
  c.save();
  c.beginPath(); c.rect(0, 0, x, 1080); c.clip();
  story();
  c.restore();
  pen(c, '#11101577', 11, x, 0, x, 1080);
  pen(c, cream, 4, x, 0, x, 1080);
  if (x > 218) label(c, '動態分鏡', 113, 82, cream);
  if (x < 1751) label(c, '成片', 1834, 82, brass);
}
