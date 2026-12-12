// 九份山城。依距離預繪四張透明景片，鏡頭可在景片外另作平移與翻轉。
import { createPRNG, lerp, smoothstep } from '../../engine/core.js';

const extent = 1580;
const ink = '#071c30';
const tau = Math.PI * 2;

function line(c, color, width, ...p) {
  c.beginPath();
  for (let i = 0; i < p.length; i += 2) c.lineTo(p[i], p[i + 1]);
  c.strokeStyle = color;
  c.lineWidth = width;
  c.stroke();
}

function shape(c, color, ...p) {
  c.beginPath();
  for (let i = 0; i < p.length; i += 2) c.lineTo(p[i], p[i + 1]);
  c.closePath();
  c.fillStyle = color;
  c.fill();
}

function oval(c, color, x, y, w, h) {
  c.fillStyle = color;
  c.beginPath();
  c.ellipse(x, y, w, h, 0, 0, tau);
  c.fill();
}

function wash(c, y1, y2, ...colors) {
  const g = c.createLinearGradient(0, y1, 0, y2);
  colors.forEach((color, i) => g.addColorStop(i / (colors.length - 1), color));
  return g;
}

function glow(c, x, y, r, alpha) {
  const g = c.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, '#ffcf68');
  g.addColorStop(0.28, '#ff923d88');
  g.addColorStop(1, '#ff693000');
  const a = c.globalAlpha;
  c.globalAlpha *= alpha;
  c.fillStyle = g;
  c.fillRect(x - r, y - r, 2 * r, 2 * r);
  c.globalAlpha = a;
}

function lantern(c, x, y, r) {
  line(c, ink, r * 0.13, x, y - 2 * r, x, y + r);
  line(c, '#ff8037', r * 0.21, x, y, x, y + 1.83 * r);
  oval(c, '#bb2830', x, y, r, 1.13 * r);
  oval(c, '#ff5e27', x, y, 0.87 * r, r);
  oval(c, '#ffb031', x, y, 0.56 * r, r);
  oval(c, '#ffe295', x, y, 0.22 * r, r * 0.95);
  for (const sign of [-1, 1]) line(c, '#5b2730', r * 0.27, x - 0.53 * r, y + sign * r, x + 0.53 * r, y + sign * r);
  glow(c, x, y, r * 4.1, 0.55);
}

// 由屋脊、瓦壟與滴水三條曲線插值，燕尾兩端依屋幅上翹。
function roof(c, w, height, lift, tone, edge) {
  function point(u, v) {
    const x = (u - 0.5) * w * (0.77 + 0.23 * v) + 0.06 * w * (1 - v);
    const y = -height * (1 - v) ** 1.4 - lift * (2 * u - 1) ** 6 * (1.25 - 0.29 * v);
    return [x, y];
  }
  function curve(v) {
    const p = [];
    for (let i = 0; i <= 40; i++) p.push(...point(i / 40, v));
    return p;
  }
  const ridge = curve(0);
  const eaves = curve(1);
  const top = [];
  for (let i = 40; i >= 0; i--) top.push(...point(i / 40, 0));
  shape(c, wash(c, -height, 0, tone, '#102c3c'), ...eaves, ...top);
  const n = Math.ceil(w / 5);
  for (let k = 1; k < n; k++) {
    const u = k / n;
    line(c, k % 3 ? '#76cfc54f' : '#8fd4c999', 0.9, ...point(u, 0), ...point(u, 0.54), ...point(u, 1));
  }
  for (let i = 1; i < 4; i++) line(c, '#09243799', 0.87, ...curve(i / 4));
  line(c, ink, 4.7, ...eaves);
  line(c, edge, 1.2, ...eaves);
  line(c, ink, 4.4, ...ridge);
  line(c, edge, 1.8, ...ridge);
}

function shrine(c, x, y, scale) {
  c.save();
  c.translate(x, y);
  c.scale(scale, scale);
  line(c, ink, 3, 0, -131, 0, 22);
  for (let i = 0; i < 4; i++) oval(c, '#163e4b', 0, -104 - i * 6, 7 - i, 2);
  for (let i = 0; i < 3; i++) {
    const w = 75 - i * 13;
    c.fillStyle = '#102e3e';
    c.fillRect(-w / 2, -30, w, 55);
    for (let k = -2; k <= 2; k++) {
      c.fillStyle = k % 2 ? '#f3ab53' : '#ffdd80';
      c.fillRect(k * w / 6 - 3, 3, 6, 12);
    }
    roof(c, w * 1.72, 18, 10, '#316566', '#c4c396');
    c.translate(0, -31);
  }
  glow(c, 0, -37, 13, 0.74);
  c.restore();
}

function ridge(c, random, profile, top, bottom) {
  const pts = [];
  for (let x = -extent; x <= extent; x += 4) {
    const y = profile(x) + Math.sin(x * 0.057) * 3 + Math.sin(x * 0.165) * 2 + random() * 6;
    pts.push(x, y);
  }
  shape(c, wash(c, -190, 90, top, bottom), ...pts, extent, 400, -extent, 400);
  line(c, '#b7fff82c', 1.6, ...pts);
  for (let i = 0; i < pts.length - 22; i += 14) {
    const x = pts[i], y = pts[i + 1];
    const dx = 57 * random() - 73 * Math.sin(x / 121);
    const facet = wash(c, y, y + 53 + 55 * random(), '#072c3d12', '#072c3d00');
    shape(c, facet, x, y + 3, pts[i + 20], pts[i + 21] + 2, x + dx, y + 87);
  }
}

function mist(c, x, y, r, h) {
  c.save();
  c.translate(x, y);
  c.scale(r, h);
  const fog = c.createRadialGradient(0, 0, 0, 0, 0, 1);
  fog.addColorStop(0, '#b3f3db6d');
  fog.addColorStop(1, '#b3f3db00');
  c.fillStyle = fog;
  c.fillRect(-1, -1, 2, 2);
  c.restore();
}

function crown(random) {
  const canvas = document.createElement('canvas');
  canvas.width = 240;
  canvas.height = 232;
  const c = canvas.getContext('2d');
  c.setTransform(2, 0, 0, 2, 120, 80);
  line(c, '#102535', 5, 1, 73, 2, 12, -6, -15);
  for (const sign of [-1, 1]) line(c, '#102535', 2, -1, 28, 19 * sign, 4, 32 * sign, 0);
  for (let j = 0; j < 11; j++) {
    const x = 68 * random() - 34;
    const y = 24 * random() - 11 + Math.abs(x) / 4;
    const color = wash(c, y - 19, y + 9, j % 3 ? '#166568' : '#247c70', '#0b3642', '#082536');
    oval(c, color, x, y, 18, 14);
    for (let k = 0; k < 26; k++) {
      const a = k * tau / 26;
      const u = x + Math.cos(a) * (15 + random() * 4);
      const v = y + Math.sin(a) * (11 + random() * 4);
      oval(c, color, u, v, 1 + random() * 4, 2.6);
      if (k > 12 && k < 20) line(c, '#a5e0bf4a', 1.3, u, v - 2, u + 4, v - 3.5);
    }
  }
  return canvas;
}

function mountains(c, rand, grove) {
  ridge(c, rand, x => -165 + 64 * Math.sin(x / 169 + 0.4) - 33 * Math.cos(x / 81) - 13 * Math.sin(x / 27), '#4c929fa3', '#82cdc8a6');
  mist(c, -247, -64, 530, 33);
  mist(c, 791, -124, 428, 29);
  ridge(c, rand, x => -110 + 80 * Math.cos(x / 228 - 0.5) + 25 * Math.sin(x / 57), '#286b80d0', '#89d3c9f2');
  shrine(c, -547, -103, 0.91);
  const leaves = createPRNG(1024);
  for (let i = 0; i < 75; i++) {
    const x = leaves() * 2400 - 1200;
    grove(c, leaves, x, -37 + 74 * Math.cos(x / 227) + 16 * Math.sin(x / 64), 6 + 13 * leaves());
  }
  ridge(c, rand, x => -46 + 77 * Math.cos(x / 227) + 16 * Math.sin(x / 64), '#13435a', '#4c9397');
  mist(c, -483, -28, 390, 49);
  mist(c, 80, -72, 237, 22);
  mist(c, 642, -44, 234, 45);
  for (let i = 0; i < 160; i++) {
    const x = rand() * extent * 2 - extent;
    const y = 14 + 59 * Math.cos(x / 227) + 79 * rand();
    oval(c, '#fff499cc', x, y, 1.55, 1);
    glow(c, x, y, 11, 0.5);
  }
  c.globalCompositeOperation = 'source-atop';
  c.fillStyle = wash(c, -239, 57, '#b2f9ed00', '#8bdfd12e', '#9bfbdfb0');
  c.fillRect(-extent, -239, 2 * extent, 420);
  c.globalCompositeOperation = 'source-over';
}

// 屋面採斜投影。正面嵌窗，山牆另作背光暗面。
export function house(c, rand, x, y, w, floors, ornate = false) {
  c.save();
  c.translate(x, y);
  const dir = rand() < 0.5 ? -1 : 1;
  const scale = w / 120;
  c.transform(dir * scale, (rand() - 0.5) * scale * 0.14, 0, scale, 0, 0);
  const h = 36 * floors + 13;
  const tone = ['#2e6c72', '#375968', '#23515f', '#1e7980', '#4a7377'][Math.floor(rand() * 5)];
  c.fillStyle = '#0a2336';
  c.fillRect(-51, h - 3, 130, 227);
  shape(c, '#0c2435', 48, -19, 79, -13, 79, h, 48, h + 10);
  for (let j = 1; j < h; j += 5) line(c, '#70999630', 1, 49, j, 78, j - 10);
  c.fillStyle = wash(c, 0, h, tone, '#112f42', '#071b2e');
  c.fillRect(-51, -15, 103, h + 18);
  for (let j = 0; j < h; j += 5.5) {
    for (let i = 0; i < 7; i++) {
      c.fillStyle = rand() > 0.45 ? '#a0dcc510' : '#00031a23';
      c.fillRect(-50 + 15 * i + ((j / 5.5) % 2) * 5, j, 13.5, 4);
    }
  }
  const panels = 3 + Math.floor(rand() * 3);
  const step = 92 / panels;
  for (let f = 0; f < floors; f++) {
    const p = f * 36;
    const busy = ornate || rand() < 0.48;
    c.fillStyle = '#071d30be';
    c.fillRect(-51, p, 103, 8);
    for (let i = 0; i < panels; i++) {
      const a = -46 + step * i;
      const lit = rand() < (busy ? 0.83 : 0.24);
      c.fillStyle = ink;
      c.fillRect(a, p + 6, step - 2, 23);
      c.fillStyle = lit ? wash(c, p + 7, p + 27, '#fc773e', rand() > 0.3 ? '#ffe48c' : '#f6b559') : '#1b4451';
      c.fillRect(a + 2, p + 8, step - 6, 18);
      c.fillStyle = '#102130c9';
      c.fillRect(a + 2, p + 14, step - 6, 1.4);
      for (let k = 1; k <= 2; k++) c.fillRect(a + 2 + k * (step - 6) / 3, p + 8, 1, 18);
      if (lit) glow(c, a + step / 2, p + 19, 24, 0.26);
      if (ornate) lantern(c, a + 1, p + 10, 4.6);
    }
    if (ornate || rand() > 0.5) {
      for (let i = -55; i <= 55; i += 5) line(c, ink, 1.6, i, p + 23, i, p + 36);
      line(c, '#a5633b', 1.9, -57, p + 23, 55, p + 23);
      line(c, ink, 4, -56, p + 35, 57, p + 35, 82, p + 25);
    }
  }
  for (const xx of [-49, 50]) line(c, '#0e2430', 4.5, xx, -5, xx, h);
  const lift = ornate ? 14 : rand() < 0.45 ? rand() * 3 : 4 + rand() * 6;
  const pitch = ornate ? 22 : 9 + rand() * 20;
  shape(c, '#102839', 52, -pitch - lift, 86, -7 - lift, 51, 1);
  line(c, '#77a399', 1.5, 51, -pitch - lift, 86, -7 - lift);
  roof(c, 130, pitch, lift, tone, ornate ? '#e4b974' : '#74bdb5');
  if (!ornate && pitch > 23.8 && w > 57) {
    // 迎街山牆的木構、氣窗與兩邊翹角。
    shape(c, '#0e3041', -46, -2, -18, -34, 21, -2);
    shape(c, '#78372d', -26, -4, -18, -24, 1, -4);
    for (let i = -21; i < -7; i += 4) line(c, '#ffaf4e', 2, i, -5, i, -13);
    line(c, ink, 6, -51, -2, -18, -34, 24, -1);
    line(c, '#69afa6', 1.8, -51, -2, -18, -34, 24, -1);
  }
  if (ornate) {
    for (const i of [-1, 1]) lantern(c, 54 * i, 0, 7);
  }
  c.restore();
}

function terrace(x) {
  return 96 - Math.min(1, Math.abs(x) / 760) * 158 + 26 * Math.sin(x / 134) + 12 * Math.sin(x / 55);
}

function village(c, rand, grove, size, offset, scatter) {
  const leaves = createPRNG(75 + size);
  const bank = [];
  for (let x = -extent - size; x <= extent + size; x += size * 0.32) {
    bank.push(x, terrace(x) + offset + size * 0.42);
  }
  shape(c, '#0b2337', ...bank, 1900, 700, -1900, 700);
  for (let x = -extent - size; x < extent + size;) {
    const w = size * (0.51 + 0.7 * rand());
    const y = terrace(x) + offset + scatter * (rand() - 0.5);
    house(c, rand, x, y, w, 2 + Math.floor(rand() * 2));
    if (leaves() < 0.61) grove(c, leaves, x + w * 0.49, y + w * (leaves() - 0.09), size * (0.18 + 0.13 * leaves()));
    x += w * (0.76 + rand() * 0.23);
  }
}

function wires(c, x1, y1, x2, y2, count) {
  for (const [x, y] of [[x1, y1], [x2, y2]]) {
    line(c, ink, 4.3, x + 4, y - 14, x, y + 178);
    line(c, ink, 3, x - 10, y, x + 13, y);
    for (const dx of [-7, 3, 11]) line(c, '#254556', 4, x + dx, y, x + dx, y - 6);
  }
  for (const sag of [31, 39, 62]) {
    c.beginPath();
    c.moveTo(x1, y1);
    c.quadraticCurveTo((x1 + x2) / 2, (y1 + y2) / 2 + sag, x2, y2);
    c.lineWidth = 1.5;
    c.strokeStyle = ink;
    c.stroke();
  }
  for (let i = 0; i < count; i++) {
    const u = (i + 0.5) / count;
    lantern(c, lerp(x1, x2, u), lerp(y1, y2, u) + 124 * u * (1 - u) + 10, 6.2);
  }
}

function parasol(c, x, y, tilt) {
  c.save();
  c.translate(x, y + 108);
  c.rotate(tilt);
  c.translate(0, -108);
  line(c, '#4a2530', 5, 0, -10, 0, 110);
  line(c, '#f6bd79', 1.5, -1, -10, -1, 110);
  const rim = i => [89 * Math.cos(i * tau / 28), 32 + 19 * Math.sin(i * tau / 28)];
  for (let i = 0; i < 28; i++) {
    const j = (i + 14) % 28;
    const a = rim(j), b = rim(j + 1);
    const color = j >= 14 ? '#c92332' : (j % 2 ? '#ff5330' : '#f33a23');
    shape(c, color, 0, 0, ...a, ...b);
    line(c, '#ff9d52', 1.3, ...a, 0, 0, ...b);
    line(c, '#a21929', 2.8, ...a, ...b);
    if (j < 14) {
      line(c, '#ffca6d', 1.5, a[0] * 0.89, a[1] * 0.89, b[0] * 0.89, b[1] * 0.89);
    }
  }
  oval(c, '#4e1c28', 0, 0, 6, 4);
  oval(c, '#ffd371', 0, -3, 4, 2);
  c.restore();
}

function balcony(c, x, y) {
  c.save();
  c.translate(x, y);
  c.transform(1, -0.055, 0, 1, 0, 0);
  c.fillStyle = '#0d2232';
  c.fillRect(-129, 0, 258, 203);
  for (let i = -126; i <= 126; i += 42) {
    line(c, ink, 5, i, -38, i, 3);
    oval(c, '#ca8c49', i, -38, 3, 2);
    if (i === 126) break;
    c.fillStyle = wash(c, 7, 95, '#ffe28b', '#f28036', '#78302a');
    c.fillRect(i + 4, 12, 34, 65);
    for (const dx of [11, 21, 31]) line(c, '#482f2c', 2.7, i + dx, 12, i + dx, 78);
    line(c, ink, 4, i, -4, i + 42, -27);
    line(c, ink, 4, i, -27, i + 42, -4);
  }
  for (const h of [-31, 0, 32, 74]) line(c, '#142636', h ? 5 : 14, -137, h, 137, h);
  line(c, '#b07848', 2.5, -139, -34, 139, -34);
  line(c, '#4c9997', 2.5, -139, -7, 139, -7);
  for (let i = -2; i <= 2; i++) lantern(c, i * 55, 19, 9);
  c.restore();
}

export function createCity(env) {
  const rand = createPRNG(2356);
  const canopySeed = createPRNG(780);
  const trees = Array.from({ length: 8 }, () => crown(canopySeed));
  function grove(c, random, x, y, r) {
    const tree = trees[Math.floor(random() * trees.length)];
    c.drawImage(tree, x - r * 2, y - r * 4 / 3, r * 4, r * 232 / 60);
  }
  function sheet(top, bottom, paint) {
    const canvas = document.createElement('canvas');
    canvas.width = extent * 2;
    canvas.height = bottom - top;
    const c = canvas.getContext('2d');
    c.translate(extent, -top);
    c.lineJoin = 'round';
    paint(c);
    env.onDispose?.(() => { canvas.width = canvas.height = 0; });
    return { canvas, top };
  }
  const hills = sheet(-334, 265, c => mountains(c, createPRNG(2356), grove));
  const far = sheet(-230, 340, c => {
    village(c, rand, grove, 43, -16, 58);
    village(c, rand, grove, 54, 12, 50);
    c.globalCompositeOperation = 'source-atop';
    c.fillStyle = wash(c, -147, 158, '#44949ea0', '#56b1ae88', '#8bd7ca97');
    c.fillRect(-extent, -230, 2 * extent, 570);
  });
  const mid = sheet(-230, 456, c => {
    village(c, rand, grove, 83, 54, 80);
    house(c, rand, -733, -77, 159, 4, true);
    house(c, rand, -694, -30, 169, 3, true);
    village(c, rand, grove, 112, 99, 70);
    wires(c, -534, -35, -181, 54, 12);
    wires(c, 291, 25, 685, -73, 0);
    c.globalCompositeOperation = 'source-atop';
    c.fillStyle = wash(c, -90, 205, '#328b940f', '#4b909f44', '#6fbfb47c');
    c.fillRect(-extent, -230, 2 * extent, 686);
  });
  const near = sheet(-170, 686, c => {
    village(c, rand, grove, 170, 180, 98);
    for (const x of [-876, -801, -513, -70, 408, 765, 849]) {
      grove(c, canopySeed, x, terrace(x) + 138, 32 + canopySeed() * 12);
    }
    balcony(c, 595, 147);
    village(c, rand, grove, 239, 316, 86);
    c.fillStyle = wash(c, 292, 652, '#06162b00', '#051325');
    c.fillRect(-extent, 292, 2 * extent, 376);
  });
  const lights = Array.from({ length: 34 }, () => {
    const x = rand() * 2150 - 1075;
    return { x, y: terrace(x) + 37 + 95 * rand(), phase: rand() * tau, r: 12 + 18 * rand() };
  });
  return function drawCity(ctx, t, between) {
    const pan = 0.5 - smoothstep(0, 15, t);
    function show({ canvas, top }, amount) {
      ctx.drawImage(canvas, -extent + amount * pan, top);
    }
    show(hills, 18);
    between?.(0);
    show(far, 51);
    between?.(1);
    show(mid, 94);
    for (const { x, y, phase, r } of lights) {
      glow(ctx, x + 94 * pan, y, r, 0.18 + 0.13 * Math.sin(phase + t * 1.7));
    }
    between?.(2);
    show(near, 182);
    parasol(ctx, 595 + 182 * pan, 17, -0.16 + Math.sin(t * 1.8) * 0.034);
  };
}
