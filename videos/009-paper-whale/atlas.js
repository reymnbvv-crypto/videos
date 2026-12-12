// 地圖、墨暈與山城以紙面座標共用一條河。每張 2048 × 1280 的版畫對應 7.68 × 4.8 世界單位。
import { THREE } from '../../engine/three.js';
import { TAU, canvas, halo, createPRNG, pulse, rise, lerp, oval, pen, path, group, wash, finish, dew, wrap } from './art.js?v=55483027284a';
import { umbrella } from './workshop.js?v=55483027284a';
import { choreography, swim, seascape } from './crossing.js?v=55483027284a';
import { RIVER_LINE, stamp } from './whale.js?v=55483027284a';
import { texture, craft } from './craft.js?v=55483027284a';
import { motes, causticLight } from './rain.js?v=55483027284a';

const { sin, cos, PI, abs } = Math;
const unit = .00375;
const X = x => (x - 1024) * unit;
const Z = y => (y - 640) * unit;
const waterway = RIVER_LINE + ' C1557 -138 1486 -516 1697 -458 S1849 -772 2060 -725';

function course() {
  const curve = document.createElementNS('http://www.w3.org/2000/svg', 'path');
  curve.setAttribute('d', waterway);
  const length = curve.getTotalLength(), count = 768;
  const points = Array.from({ length: count + 1 }, (_, i) => {
    const p = curve.getPointAtLength(i / count * length);
    return [p.x, 640 + p.y * .625];
  });
  return t => {
    const index = Math.max(0, Math.min(count, t * count));
    const i = Math.min(count - 1, Math.floor(index));
    const [x, y] = points[i], [a, b] = points[i + 1];
    return [lerp(x, a, index - i), lerp(y, b, index - i), Math.atan2(b - y, a - x)];
  };
}

// 同一批山稜的輪廓會在紙上拔起。各層共用擾動，刻線在低處疏、高處密。
const peaks = [
  [304, 291, 325, 153, 178], [180, 533, 162, 159, 153], [1100, 203, 317, 166, 295],
  [734, 351, 268, 126, 143], [939, 499, 170, 116, 95], [1392, 237, 119, 143, 131],
  [1666, 1003, 316, 183, 221], [1816, 741, 190, 132, 152], [474, 1117, 273, 98, 135],
  [1376, 1133, 191, 79, 137], [1784, 119, 143, 70, 96],
];
function contour([x, y, w, h], a, radius) {
  const r = radius * (1 + .18 * cos(a * 3.0 + x) + .12 * sin(a * 7.0 + y) + .06 * cos(a * 11.0 + 1.8 * radius));
  return [x + w * (cos(a) * r + .29 * (1 - radius)), y + h * (sin(a) * r - .12 * (1 - radius))];
}

function compass(c) {
  for (const [r, line] of [[120, 3], [114, 1], [100, 1], [94, 2], [81, 1]]) {
    oval(c, '#624735', 0, 0, r, r, 0, line);
  }
  for (let j = 0; j < 120; j++) {
    group(c, 0, 0, j * PI / 60, 1, 1, () => pen(c, '#412a21', j % 5 ? 1 : 3, 0, -114, 0, j % 5 ? -108 : -101));
  }
  for (let j = 15; j >= 0; j--) {
    const h = j % 2 ? .35 : j % 4 ? .62 : 1;
    group(c, 0, 0, j * PI / 8, 1, h, () => {
      path(c, 'M0 -149L17 -35L0 0L-17 -35Z', j % 4 ? '#ffe1a0' : '#bd4821', '#523327', 2);
      path(c, 'M0 -149L0 0L-17 -35Z', '#252c31');
    });
  }
  oval(c, '#f8db97', 0, 0, 34);
  oval(c, '#73452b', 0, 0, 28, 28, 0, 3);
  oval(c, '#942311', 0, 0, 19);
  oval(c, '#ffe38c', -6, -7, 4);
}

function blockPrint(c, rand, x, y) {
  group(c, x, y, -.15, 1, 1, () => {
    c.strokeStyle = '#6e5237a9';
    c.lineWidth = 2;
    c.beginPath();
    for (let j = -4; j <= 4; j++) {
      const d = j * 29, r = 129 - 5 * j * j;
      c.moveTo(-r * 1.3, d);
      c.lineTo(r * 1.3, d);
      c.moveTo(d * 1.3, -r);
      c.lineTo(d * 1.3, r);
    }
    c.stroke();
    for (let j = -4; j < 4; j++) for (let k = -4; k < 4; k++) {
      if (Math.hypot(k + .5, j + .5) > 4.51 || rand() < .16) continue;
      const u = j * 37.7, v = k * 29;
      c.fillStyle = rand() < .12 ? '#b34e2bdb' : '#77583477';
      c.fillRect(u + 5, v + 4, 10 + 20 * rand(), 8 + 13 * rand());
      c.fillStyle = '#efd293';
      c.fillRect(u + 11, v + 9, 6, 3);
    }
  });
}

// 版畫由褪色的棉紙、套色等高線、街廓、河堤與最後的纖維疊成。
function print(run) {
  const img = canvas(2048, 1280), c = img.getContext('2d');
  const rand = createPRNG(26037);
  c.fillStyle = wash(c, 0, 1280, '#b8793b', '#fff1c9', '#f7dfa2', '#efcb8c', '#b27844');
  c.fillRect(0, 0, 2048, 1280);
  c.lineJoin = c.lineCap = 'round';
  for (let i = 0; i < 1300; i++) {
    halo(c, 2048 * rand(), 1280 * rand(), 11 + 114 * rand() ** 3, i % 3 ? '#996025' : '#fffce7', rand() * .17);
  }
  group(c, 1024, 640, -.15, 1, 1, () => {
    for (let i = -11; i <= 11; i++) {
      const d = i * 117;
      pen(c, '#4f584351', 1.4, d, -1140, d, 1140);
      pen(c, '#4f584351', 1.4, -1600, d, 1600, d);
    }
  });
  for (const peak of peaks) {
    for (let i = 0; i < 14; i++) {
      const p = new Path2D();
      for (let j = 0; j <= 96; j++) {
        p.lineTo(...contour(peak, j * TAU / 96, (14 - i) / 14));
      }
      p.closePath();
      path(c, p, i % 3 ? '#534d3015' : '#2f734f30', i % 4 ? '#6b4c2bab' : '#514728e3', i % 4 ? 1 : 2.8);
    }
    for (let j = 0; j < 119; j++) {
      const a = rand() * TAU, r = .56 + .61 * rand();
      const [x, y] = contour(peak, a, r);
      if (x < 46 || x > 2000 || y < 45 || y > 1238) continue;
      const s = .37 + 1.43 * rand();
      group(c, x, y, -.1, s, s, () => {
        path(c, 'M-4 0L0 -10L4 0L1 -1V2H-1V-1Z', rand() < .65 ? '#354b36af' : '#937345a1');
      });
    }
  }
  for (let i = 0; i < 20; i++) {
    const [x, y, a] = run((i + .69) / 20);
    const side = i % 2 ? 1 : -1;
    blockPrint(c, rand, x - side * sin(a) * 144, y + side * cos(a) * 144);
  }
  // 在同樣的 UV 頂點上補上另一側紙面，保留原來的墨線與「川」字印章。
  group(c, 0, 640, 0, 1, .625, () => {
    for (const d of [
      'M123 439 Q174 377 187 207 T295 -12 C388 -146 209 -369 371 -562 S520 -840 611 -1024',
      'M531 365 C628 317 576 179 730 181 S858 178 911 -12 Q938 -236 657 -164 T445 -303',
      'M915 303 C944 417 1088 359 1116 460 S1192 521 1261 568 Q1320 600 1216 1035',
      'M1490 -38 C1674 -37 1658 -229 1801 -104 Q1958 14 2054 -272',
    ]) {
      path(c, d, null, '#fbdeaa', 15);
      path(c, d, null, '#245d6a', 8);
      path(c, d, null, '#5aa8a7', 4);
    }
    for (const [wd, color] of [[38, '#87643b'], [32, '#fcd69e'], [24, '#205669'], [14, '#1f829b'], [5, '#63bcbf']]) {
      path(c, waterway, null, color, wd);
    }
    c.setLineDash([10, 12]);
    path(c, 'M154 673 Q711 315 916 470 T1432 697 Q1615 826 1855 281 L1795 -758', null, '#b34722', 4);
    c.setLineDash([]);
    stamp(c);
  });
  for (const t of [.056, .156, .276, .326, .392, .54, .69, .84, .944]) {
    const [x, y, a] = run(t);
    group(c, x, y, a, 1, 1, () => {
      c.fillStyle = '#e3b36e';
      c.fillRect(-9, -28, 18, 56);
      for (const j of [-9, 9]) pen(c, '#95341a', 4, j, -33, j, 33);
      for (let j = -27; j <= 27; j += 5) pen(c, '#6d462b', 1, -8, j, 8, j);
    });
  }
  group(c, 1878, 1097, -.15, .9, .9, () => compass(c));
  // 尺規、咬口和雙色印邊。
  for (const d of [17, 24, 42, 46]) {
    c.strokeStyle = d === 24 ? '#973b27' : '#5b4836';
    c.lineWidth = d === 24 ? 6 : 2;
    c.strokeRect(d, d, 2048 - 2 * d, 1280 - 2 * d);
  }
  for (let j = 0; j < 167; j++) {
    const x = 28 + j * 12;
    for (const y of [31, 1249]) pen(c, '#584835', 2, x, y, x, y + Math.sign(640 - y) * (j % 5 ? 5 : 10));
  }
  for (let i = 1; i < 8; i++) {
    const x = i * 256;
    pen(c, '#6c40174d', 5, x, 0, x, 1280);
    pen(c, '#fffbe59f', 4, x + 3, 0, x + 3, 1280);
    const w = i % 2 ? 1 : -1;
    const g = c.createLinearGradient(x, 0, x + w * 56, 0);
    g.addColorStop(0, '#6d2d1125');
    g.addColorStop(1, '#6d2d1100');
    c.fillStyle = g;
    c.fillRect(x, 0, w * 56, 1280);
  }
  for (let i = 0; i < 42000; i++) {
    const x = rand() * 2048, y = rand() * 1280;
    pen(c, rand() < .48 ? '#fff5ce72' : '#54220e32', .45 + rand() * 1.66, x, y,
      x + 9 * rand() - 4, y + rand() * 6 - 3);
  }
  return img;
}

function chart(stage) {
  const run = course();
  const ink = texture(print(run));
  stage.env.onDispose(() => ink.dispose());
  return { ink, run };
}

function deep(c, t, stage) {
  c.fillStyle = wash(c, -80, 1080, '#197b91', '#0b3658', '#031632', '#010e23');
  c.fillRect(0, 0, 1920, 1080);
  if (stage.show('lights')) {
    halo(c, 833 + 187 * sin(.39 * t), -153, 1299, '#53e5dd', .51);
    causticLight(c, t, stage, .116, 1.7);
  }
  if (stage.show('particles')) motes(c, t, 254, .61);
}

function opening(c, time, stage, ink) {
  const t = time - 117.5;
  const k = t / 7;
  const lift = rise(.11, 6.54, t);
  const flash = pulse(2.19, 3.75, 3.85, 5.73, t);
  deep(c, t, stage);
  if (stage.show('lights')) halo(c, 925, 674, 1015, '#fff7aa', flash * .59);
  // 先解出穿海結尾相對鏡頭的四元數，再把世界轉回正向。對準後才升鏡。
  const mix = rise(0, 1.42, t);
  const timeInSea = 21.5 + Math.min(t, 1.42);
  const shot = choreography(timeInSea);
  let relative, distance;
  if (mix < 1) {
    swim(timeInSea, shot, stage);
    relative = stage.camera.quaternion.clone().invert().multiply(stage.whale.root.quaternion);
    distance = stage.camera.position.length();
  }
  const stroke = .38 + .16 * sin(2.89 * timeInSea);
  const root = stage.hero(21.5 + t, { stroke: lerp(stroke, .39, mix) * (1 - lift), blink: rise(.39, .91, t),
    wet: 1 - lift, ink: 1.1 * (1 - lift), fold: 1 - lift, spread: k, atlas: ink });
  root.rotation.set(.11 * sin(2.64 * t + .1) * (1 - lift), -.24 * sin(t * .97) * (1 - lift),
    (.141 + .064 * sin(t * 3.3)) * (1 - lift), 'ZYX');
  stage.point([.72 * (1 - lift) + 2 * sin(PI * lift), 3.24 + 5.62 * lift, 7.46 - 6.87 * lift],
    [0, 0, 0], 36 - 1.5 * mix + 1.3 * lift + 6 * flash, -.18 * sin(PI * lift));
  if (mix < 1) {
    root.quaternion.slerp(stage.camera.quaternion.clone().multiply(relative), 1 - mix);
    stage.place(root, lerp(shot.x, 960, mix), lerp(shot.y, 540, mix), lerp(distance, stage.camera.position.length(), mix));
  }
  stage.lights({ key: 0xffe9c7, fill: 0x9fdcff, from: [2, 7, 3], rim: 0x8ffbfb,
    power: [2.25 - .54 * lift, 1.34, 2.43 + flash * 1.22 - .9 * lift, .51], exposure: .92 + .143 * flash });
  if (t < .84) {
    const sea = stage.buffer('opening-blend'), model = stage.buffer('unfold');
    stage.draw(model);
    c.drawImage(model.canvas, 0, 0, 1920, 1080);
    seascape(sea, timeInSea, stage, shot, model.canvas);
    c.save();
    c.globalAlpha = 1 - rise(0, .84, t);
    c.drawImage(sea.canvas, 0, 0, 1920, 1080);
    c.restore();
  } else stage.draw(c);
  // 被展開的紙緣帶起的細光。速度由各自離開摺線的時刻起算。
  if (stage.show('particles')) {
    c.save(); c.globalCompositeOperation = 'screen';
    for (let i = 0; i < 418; i++) {
      const a = i * 8.16, age = t - 1.23 - 2.94 * wrap(i * .618034);
      if (age < 0 || age > 4) continue;
      const k = .38 + .81 * wrap(i * .3819);
      const d = (89 + 377 * age - 41 * age ** 2) * k;
      const x = 959 + cos(a) * d * 1.28, y = 542 + sin(a) * d * .75 - 32 * age;
      const size = pulse(0, .43, 1.74, 3.98, age) * (1 + 2.5 * k);
      halo(c, x, y, 6.5 * size, '#ffab51', .49);
      oval(c, '#fff7be', x, y, size * 1.37, size * .49, a + age * i * .053);
    }
    c.restore();
  }
}

function river(c, time, stage, { ink, run }) {
  const t = time - 124.5;
  const progress = .039 + .937 * (.22 * rise(0, 6.5, t) + .78 * t / 6.5);
  const [x, y] = run(progress);
  const [a, b] = run(progress + .026);
  const [h, k] = run(progress - .027);
  const angle = Math.atan2(b - k, a - h);
  deep(c, time, stage);
  const root = stage.hero(time, { spread: 1, atlas: ink, river: x / 2048 });
  const lift = rise(3.42, 6.61, t);
  stage.point([X(x) + .36 * cos(t * 1.3) - .5, 1.32 + 1.31 * lift, Z(y) + 1.31 - .31 * lift],
    [X(x), 0, Z(y)], 32 + 7 * lift, .073 * sin(t * 1.32) - angle * .17);
  stage.lights({ key: 0xffe9c7, fill: 0x9fdcff, from: [2, 7, 3], rim: 0x8ffbfb,
    power: [1.4, 1.16, .95, .51], exposure: .93 });
  stage.draw(c);
  if (!stage.show('model') || !stage.show('water')) return;
  const [u, v] = stage.project(root, X(x), .023, Z(y));
  const r = 39 - 19 * lift;
  c.save();
  c.globalCompositeOperation = 'screen';
  for (let i = 38; i >= 0; i--) {
    const [px, py] = run(progress - i * .0014);
    const [sx, sy] = stage.project(root, X(px), .013, Z(py));
    halo(c, sx, sy, r * (1 + .013 * i), '#2ffbff', .27 * (1 - i / 39));
  }
  halo(c, u, v, r * 3.7, '#57ffff', .82);
  halo(c, u, v, r * 1.74, '#ffffff', .71);
  c.restore();
  dew(c, u, v, r, .83, 0, null, '#8dfcf5');
  if (stage.show('particles')) {
    for (let i = 0; i < 114; i++) {
      const age = wrap(.93 * t + i * .618);
      const [px, py] = run(progress - age * .083);
      const [sx, sy] = stage.project(root, X(px) + .109 * age * sin(2.83 * i), .062 + .18 * age * (1 - age) *
        (1 + sin(57 * i)), Z(py) + .29 * age * sin(i * 4.43));
      const d = (1.08 + wrap(i * .319) * 4.11) * (1 - age);
      halo(c, sx, sy, d * 4.2, '#37ffff', .74);
      oval(c, '#fcfff8', sx, sy, d);
    }
  }
}

export function atlasImage(stage) {
  return stage.once('atlas', () => chart(stage)).ink.image;
}

export function atlas(c, time, stage, id) {
  const data = stage.once('atlas', () => chart(stage));
  if (id === 'height') birdseye(c, time, stage, data);
  else if (id === 'open') opening(c, time, stage, data.ink);
  else if (id === 'ink') river(c, time, stage, data);
  else relief(c, time, stage, data);
  finish(c, stage, .88);
}

// 把印版的等高線切成階梯。高處用較淡的顏色，紙張的竪邊保留茶色。
function ridge(peak, parent) {
  const geo = new THREE.BufferGeometry(), points = [], colors = [];
  const levels = 9, steps = 42;
  function tri(tint, a, b, d) {
    points.push(...a, ...b, ...d);
    const color = new THREE.Color(tint);
    for (let i = 0; i < 3; i++) colors.push(color.r, color.g, color.b);
  }
  function tile(level, theta, elev) {
    const [x, z] = contour(peak, theta * TAU / steps, 1 - level / levels);
    return [x, peak[4] * elev / levels, z];
  }
  for (let i = 0; i < levels; i++) for (let j = 0; j < steps; j++) {
    const a = tile(i, j, i), b = tile(i, j + 1, i);
    const d = tile(i, j, i + 1), e = tile(i, j + 1, i + 1);
    const f = tile(i + 1, j, i + 1), g = tile(i + 1, j + 1, i + 1);
    const paper = [0x806743, 0x665139, 0xb08452][i % 3];
    const moss = [0x153c40, 0x205552, 0x275e58, 0x307165, 0x4d907c, 0x75a379, 0x9faf78, 0xa1ae86, 0xf3ce89][i];
    tri(paper, a, d, b); tri(paper, b, d, e);
    tri(moss, d, f, e); tri(moss, e, f, g);
  }
  geo.setAttribute('position', new THREE.Float32BufferAttribute(points, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geo.computeVertexNormals();
  parent.add(new THREE.Mesh(geo, new THREE.MeshStandardMaterial({
    vertexColors: true, roughness: .87, flatShading: true, side: THREE.DoubleSide,
  })));
}

function littleHouse(set, x, z, w, d, floors, yaw, rand) {
  const wall = [0x723529, 0xb77a42, 0xc08b50, 0x95382e, 0x5c3331, 0x375053][Math.floor(6 * rand())];
  const roof = rand() < .18 ? 0x88261f : rand() < .46 ? 0x163740 : 0x225257;
  const box = (color, u, y, v, size, h, depth, rx = 0, lit = false) => {
    set.box(color, x + u * cos(yaw) + v * sin(yaw), y, z + v * cos(yaw) - u * sin(yaw),
      size, h, depth, rx, yaw, 0, lit);
  };
  const h = 29 * floors;
  box(0x372726, 3, .17, -3, w + 12, .32, d + 10);
  box(wall, 0, h / 2, 0, w, h, d);
  for (let j = 0; j < floors; j++) {
    const y = j * 29;
    box(0x402423, 0, y + 2.7, 0, w + 4, 4.8, d + 5);
    for (const side of [-1, 1]) {
      box(0xffbf68, 0, y + 16, side * d * .5, w * .74, 12, 1.6, 0, true);
      for (let k = -2; k <= 2; k++) box(0x4f362f, w * k * .168, y + 16, side * (d * .5 + 1), 2.1, 14, 1.6);
    }
  }
  for (const side of [-1, 1]) {
    box(roof, 0, h + 3.7, side * d * .27, w + 10, 4.6, d * .65, side * .4);
    box(0xca9455, 0, h - d * .13 + 4, side * d * .58, w + 12, 2.3, 2.8);
  }
  box(0x9c6e40, 0, h + d * .11 + 6.6, 0, w + 14, 3.5, 4.3);
  if (rand() < .27) {
    box(0xab5027, w * .542, h - 18, d * .43, 6, 26, 4);
    box(0xffba60, w * .542, h - 18, d * .43 + 2, 3.8, 19, .72, 0, true);
  }
}

function courtyard(set, parent, stage) {
  // 紅傘中心與「川」字固定相對位置。邊上留出一只水池，供第一次俯望時辨認。
  const x = 1137, z = 640 + 337 * .625;
  const p = x + 111, q = z + 30;
  set.rod(0x734030, [x, 0, z], [x, 87, z], 2);
  // 共用舖裡那把傘的傘面網格、梅花版和材質。傘骨在俯望鏡頭由竹條的投影代替。
  const full = stage.once('parasol', () => umbrella(stage));
  full.visible = false;
  const canopy = full.children.find(o => o.isMesh && !o.isInstancedMesh).clone();
  canopy.position.set(x, 86, z);
  canopy.scale.setScalar(11);
  parent.add(canopy);
  set.bead(0xd5a445, x, 87, z, 4.6, 4.3, 4.6);
  set.bead(0x776246, p, 1, q, 47, 4, 39);
  set.bead(0x1b6a78, p + 1, 3.2, q, 31, 2.2, 22);
  for (let i = 0; i < 32; i++) {
    const a = TAU * i / 32;
    const w = p + 43 * cos(a), d = q + 35 * sin(a);
    set.box(i % 2 ? 0xcbab80 : 0xac956f, w, 5, d, 8.4, 10, 7.33, 0, -a);
    if (i % 3) {
      const r = .73 + .13 * sin(i * 4.8);
      set.bead(i % 2 ? 0x66513c : 0x9b8057, p + 43 * r * cos(a), 5, q + 35 * r * sin(a), 1.47, 1.71, 2.53);
    }
  }
  for (let i = 0; i < 48; i++) {
    const a = TAU * i / 48;
    set.bead(0xffbd57, x + 55 * cos(a), 65, z + 55 * sin(a), .89);
  }

  // 背部、眼睛和兩葉尾鰭組成的小金魚。藉不同水深和相位避免排成同心圓。
  const fish = Array.from({ length: 3 }, (_, i) => {
    const body = new THREE.Group();
    const size = 1.11 + .16 * wrap(.37 * i);
    body.scale.setScalar(size);
    const tiny = craft(body);
    tiny.bead(i % 3 ? 0xff7023 : 0xffb038, 0, 0, 0, 4.8, 1.51, 2.35, true);
    tiny.bead(0xffecb4, -.8, 1.11, 0, 1.8, .67, 1.15, true);
    for (const side of [-1, 1]) {
      tiny.bead(0x29171b, 3.11, 1.09, side * 1.48, .61);
      tiny.box(0xf25c0e, -5.47, 0, 1.2 * side, 5.6, .82, 1.81, 0, side * .43, 0, true);
    }
    parent.add(tiny.build());
    return body;
  });
  return t => {
    canopy.rotation.y = .064 * sin(t * 1.43);
    for (const [i, body] of fish.entries()) {
      const a = i * TAU / 3 + t * .73 + .22 * sin(i + 2.18 * t);
      const r = 14.68 + 3.83 * cos(i * 2.1 + t * 2.78);
      body.position.set(p + r * cos(a), 6.11 + .74 * sin(a * 1.5), q + .73 * r * sin(a));
      body.rotation.y = -a - PI / 2 + .19 * sin(8 * t + i);
    }
  };
}

function district(stage, data) {
  const world = new THREE.Group();
  world.position.set(X(0), 0, Z(0));
  world.scale.setScalar(unit);
  stage.scene.add(world);
  const rand = createPRNG(4401);
  const sections = Array.from({ length: 32 }, (_, j) => {
    const cluster = new THREE.Group();
    world.add(cluster);
    return { cluster, at: j * .174, set: craft(cluster) };
  });
  // 一處一拍，從源頭順流到修傘舖。主導動作與木片共鳴共用 174 ms 的間距。
  for (const peak of peaks) {
    const section = sections[Math.floor(26 * (1 - peak[0] / 2048))];
    ridge(peak, section.cluster);
  }
  const curve = Array.from({ length: 192 }, (_, i) => data.run(i / 191));
  const palette = canvas(2048, 1280), c = palette.getContext('2d');
  c.fillStyle = '#122a37';
  c.fillRect(0, 0, 2048, 1280);
  c.globalAlpha = .111;
  c.drawImage(data.ink.image, 0, 0);
  c.globalAlpha = 1;
  group(c, 0, 640, 0, 1, .625, () => {
    path(c, waterway, null, '#091f29', 61);
    path(c, waterway, null, '#55c6c7', 42);
    path(c, waterway, null, '#0b5965', 37);
  });
  for (let i = 0; i < 57; i++) {
    const w = 22 + 41 * rand(), x = 982 + 439 * rand(), y = 753 + 289 * rand();
    c.strokeStyle = '#0b191cb8';
    c.lineWidth = 1.31;
    c.strokeRect(x, y, w, w * .51);
  }
  // 暖燈下的石板、傘面長影和池沿的天光。
  oval(c, '#091922d9', 1161, 823, 63, 58);
  halo(c, 1099, 863, 135, '#ff9a38', .39);
  halo(c, 1248, 883, 98, '#59cfcd', .33);
  const map = new THREE.Mesh(new THREE.PlaneGeometry(2048, 1280),
    new THREE.MeshStandardMaterial({ map: texture(palette), roughness: .88 }));
  map.rotation.x = -PI / 2;
  map.position.set(1024, -.5, 640);
  world.add(map);
  for (let row = 0; row < 19; row++) for (let j = 0; j < 26; j++) {
    const u = -953 + j * 76 + 14 * sin(row * .83) + 9 * rand();
    const v = -584 + 63 * row + 11 * rand();
    const x = 1024 + u * cos(.15) + v * sin(.15), z = 640 + v * cos(.15) - u * sin(.15);
    if (x < 54 || x > 1983 || z < 45 || z > 1220) continue;
    if (x > 1048 && x < 1346 && z > 783 && z < 950) continue;
    if (peaks.some(([px, py, w, h]) => Math.hypot((x - px) / w, (z - py) / h) < .91)) continue;
    let d = 1e5;
    for (const [a, b] of curve) d = Math.min(d, Math.hypot(x - a, z - b));
    if (d < 48 || d > 363 || rand() < .13) continue;
    c.fillStyle = '#000812ab';
    c.fillRect(x - 29, z - 42, 72, 67);
    const id = Math.floor((1 - x / 2048) * 21 + 10 * rand());
    const set = sections[id].set;
    const w = 34 + 24 * rand(), depth = 29 + 16 * rand();
    const floors = 1 + Math.floor(2.86 * rand() ** 1.44);
    halo(c, x - 9, z + 21, w * 1.28, '#ffa347', .58);
    littleHouse(set, x, z, w, depth, floors, .15 + (rand() - .5) * .29, rand);
    if (rand() < .25) {
      set.rod(0x531f17, [x - w / 2, 0, z + 29], [x - w / 2, 45, z + 29], 1.5);
      set.bead(0xff5d1a, x - w / 2, 41, z + 29, 5.8, 8.12, 5.8, true);
    }
  }
  const tails = courtyard(sections[25].set, sections[25].cluster, stage);
  for (const { set } of sections) set.build();
  return (elapsed, night = false) => {
    tails(elapsed);
    world.visible = stage.show('city');
    map.visible = night;
    for (const { cluster, at } of sections) {
      const k = rise(at, at + .64, elapsed);
      cluster.visible = k > .002;
      cluster.scale.y = k * (1 + .052 * sin(PI * k) - .073 * sin(2 * PI * k));
    }
    return world;
  };
}

function birdseye(c, time, stage, data) {
  const t = time - 85;
  const k = rise(.4, 6.36, t);
  deep(c, time, stage);
  const look = [X(1106 + 85 * k), 0, Z(754 + 98 * k)];
  stage.point([look[0] + .86 - .77 * k, 5.44 - 4.47 * k, look[2] + .88 - .54 * k], look,
    32 + k * 4, .31 - .56 * k);
  stage.lights({ key: 0xffcb88, rim: 0xb0faff, fill: 0x316c91, from: [-2, 3, 6], edge: [5, 2, -5],
    power: [1.4, .98, 2.17, .26], exposure: .84 });
  stage.scene.fog = new THREE.FogExp2(0x32879d, .092);
  const world = stage.once('district', () => district(stage, data))(6.22 + t, true);
  const root = stage.hero(t, { stroke: .38 + .34 * cos(t * 1.87), drop: .14 });
  root.rotation.set(.24 + .23 * cos(t * 2.1), .412 + .27 * sin(t * 1.48), -.24 + .13 * sin(t * 2.36), 'YZX');
  const distance = .31 * stage.camera.position.distanceTo(new THREE.Vector3(...look));
  root.scale.setScalar(.096 * distance);
  stage.place(root, -222 + 542 * t + 77 * sin(t), 685 + 62 * sin(t * 1.32) + 921 * rise(1.19, 3.79, t), distance);
  if (t > 3.98) root.visible = false;
  stage.draw(c);
  if (stage.show('city') && stage.show('lights')) {
    const [x, y] = stage.project(world, 1137, 77, 850.62);
    halo(c, x, y, 131 + 249 * k, '#ff7029', .28 - .09 * k);
    c.save();
    c.globalCompositeOperation = 'screen';
    for (let i = 0; i < 66; i++) {
      const [px, py, z] = stage.project(world, 53 + 1923 * wrap(i * .38197), 66, 90 + 1054 * wrap(i * .7339));
      if (z >= 1 || z < 0) continue;
      halo(c, px, py, (31 + k * 47) * (1.12 + .18 * sin(i * 1.1 + t)), '#ff9937', .22 + .074 * sin(i + t));
    }
    c.restore();
  }
  if (stage.show('water')) {
    c.save();
    c.globalAlpha = .91 - .89 * k;
    causticLight(c, time, stage, .17, 1.14);
    c.restore();
  }
  if (stage.show('particles')) motes(c, t, 77, .75, '#ffd09d');
}

function relief(c, time, stage, data) {
  const t = time - 131;
  const slide = rise(-.93, 4.89, t), dive = rise(3.69, 6.67, t);
  const home = rise(2.6, 5.91, t);
  deep(c, time, stage);
  const look = [X(1717 - 941 * slide + 377 * home), .05 + .13 * home, Z(562 + 173 * slide + 93 * home)];
  stage.point([look[0] + (2.26 - 3.78 * slide) * (1 - .4 * dive), 1.53 + 1.86 * slide - 2.43 * dive,
    look[2] + 2.73 + 1.75 * slide - 3.25 * dive], look, 43 + 2.74 * dive, -.18 + .32 * slide - .17 * dive);
  stage.lights({ from: [-3, 3, 6], fill: 0x97fafa, key: 0xffd38e, rim: 0x8ff6ff,
    power: [2.27, 1.43, 2.11, .49], exposure: .857 });
  stage.scene.fog = new THREE.FogExp2(0x3b9ca6, .061);
  const root = stage.hero(time, { spread: 1, atlas: data.ink, river: 1.14 });
  const world = stage.once('district', () => district(stage, data))(t);
  stage.draw(c);
  if (stage.show('water') && stage.show('model')) {
    c.save();
    c.globalCompositeOperation = 'screen';
    const n = stage.detail ? 297 : 137;
    for (let i = 0; i < n; i++) {
      const u = wrap(i * .38201 + .111 * t), age = wrap(i * .1792 + t * .446);
      const [x, y] = data.run(u);
      const height = .029 + age * age * (1 + .41 * sin(i * 4.94));
      const [px, py, dz] = stage.project(root, X(x) + .04 * sin(i + t), height, Z(y) + .058 * sin(i * 1.78 + t));
      if (dz >= 1 || dz < 0 || px < -60 || px > 1980 || py < -60 || py > 1140) continue;
      const size = (1.04 + 4.23 * wrap(i * .763)) * (1 + dive) * pulse(0, .14, .69, 1, age);
      halo(c, px, py, size * 6.5, '#27faff', .51);
      oval(c, '#adffff', px, py, size * .66, size * 1.37);
    }
    c.restore();
  }
  if (stage.show('city') && stage.show('lights')) {
    const [x, y] = stage.project(world, 1137, 85, 850.62);
    halo(c, x, y, 269, '#ff852d', .33 * rise(4.26, 5.31, t));
  }
}
