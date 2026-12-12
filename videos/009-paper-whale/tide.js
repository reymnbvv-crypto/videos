// 懸海的世界座標以鏡頭中央為原點。海在負 Y，倒轉鏡頭後，城在上、魚群在下。
import { createPRNG, rise as smoothstep, pulse, halo } from './art.js?v=47a3895bfe57';
import { createSpray } from './spray.js?v=47a3895bfe57';

const { sin, cos, PI, pow, exp } = Math;
const TAU = 2 * PI;
const extent = 1140;
const wrap = (x, size) => x - size * Math.floor(x / size);

function surface(width, height) {
  const c = document.createElement('canvas');
  c.width = width;
  c.height = height;
  return c;
}
function ramp(gradient, stops) {
  for (const [pos, color] of stops) gradient.addColorStop(pos, color);
  return gradient;
}
function glow(ctx, x, y, r, rgb, intensity) {
  ctx.fillStyle = ramp(ctx.createRadialGradient(x, y, 0, x, y, r),
    [[0, 'rgba(' + rgb + ',' + intensity + ')'], [.5, 'rgba(' + rgb + ',' + intensity * .28 + ')'],
      [1, 'rgba(' + rgb + ',0)']]);
  ctx.fillRect(x - r, y - r, r * 2, r * 2);
}

// 將規律波與短波的折射方向累加到光子密度圖，光線交會的地方留下明亮焦散。
// 在 setup 一次完成；每格只需重投影並依水流改變兩層紋理的相位。
export function caustics() {
  const n = 512, image = surface(n, n), c = image.getContext('2d');
  const pixels = c.createImageData(n, n);
  const density = new Float32Array(n * n);
  const waves = [[4, 2, 17], [-2, 5, 10], [3, -4, 9], [6, 3, 6], [9, -4, 3], [-8, 9, 2], [2, 13, 2]];
  const table = Float32Array.from({ length: n }, (_, i) => sin(TAU * i / n));
  for (let v = 0; v < n * 2; v++) {
    for (let u = 0; u < n * 2; u++) {
      let x = u * .5, y = v * .5;
      for (const [a, b, power] of waves) {
        const displacement = power * table[((u * a + v * b) >> 1) & 511];
        x += displacement * a / 5;
        y += displacement * b / 5;
      }
      const ix = Math.floor(x), iy = Math.floor(y);
      const fx = x - ix, fy = y - iy;
      for (let j = 0; j <= 1; j++) {
        const row = ((iy + j) & 511) * n;
        const weight = j ? fy : 1 - fy;
        density[row + (ix & 511)] += (1 - fx) * weight;
        density[row + ((ix + 1) & 511)] += fx * weight;
      }
    }
  }
  for (let i = 0; i < density.length; i++) {
    const k = i * 4;
    pixels.data[k] = 169;
    pixels.data[k + 1] = 255;
    pixels.data[k + 2] = 239;
    pixels.data[k + 3] = Math.min(255, pow(Math.max(0, density[i] - 3.5), 1.26) * 6.5);
  }
  c.putImageData(pixels, 0, 0);
  return image;
}

export function makeSky(rand) {
  const sky = surface(2360, 1520), ctx = sky.getContext('2d');
  ctx.translate(1180, 760);
  ctx.fillStyle = ramp(ctx.createLinearGradient(0, -460, 0, 445), [
    [0, '#113c59'], [.28, '#275e78'], [.50, '#77a4aa'], [.69, '#e9b691'],
    [.82, '#ffdc9a'], [1, '#dea17c'],
  ]);
  ctx.fillRect(-1180, -760, 2360, 1520);
  glow(ctx, 505, 78, 570, '255,196,121', .94);
  glow(ctx, 505, 78, 210, '255,245,180', .84);
  ctx.fillStyle = '#fff4c4';
  ctx.beginPath();
  ctx.arc(505, 78, 82, 0, TAU);
  ctx.fill();
  // 撕紙狀卷雲，近地平線時層次會更細。
  for (let i = 0; i < 138; i++) {
    const x = rand() * 2600 - 1300, y = rand() * 520 - 285;
    const w = 45 + rand() * 360, h = 4 + 28 * rand();
    ctx.fillStyle = i % 3 ? '#ffe2b02f' : '#fff4d84c';
    ctx.beginPath();
    ctx.moveTo(x, y);
    for (let j = 0; j < 28; j++) {
      const a = j / 28;
      ctx.lineTo(x + a * w, y - h * (0.2 + 0.8 * pow(sin(PI * a), 3)) *
        (.6 + sin(a * 23 + i) * .25 + rand() * .25) + 3 * sin(a * 4));
    }
    ctx.lineTo(x + w, y - 4);
    ctx.fill();
  }
  return sky;
}

// 同一條波線同時用於海水遮罩、倒影及穿水前景。尾鰭接觸會激起兩側傳播的波。
export function wave(x, t) {
  const a = Math.abs(x - 248);
  const dt = t - 4.8;
  const ripple = dt < 0 ? 0 : 29 * smoothstep(0, .136, dt) * exp(-dt * 1.21 - Math.abs(a - dt * 448) / 100)
    * sin(a * .064 - dt * 19);
  // 低垂的浪腹。高速衝撞時中間被托高，兩側水唇回捲，讓後方浪頭帶走波環。
  const swell = (1 - smoothstep(3.32, 3.5, t)) * (72 * sin(x * .004 - t * 1.97) +
    32 * sin(.0026 * x + t * 2) + 7 * cos(.027 * x - 3 * t));
  const front = Math.abs(x + 73 + 63 * smoothstep(7.07, 7.58, t));
  const hit = pulse(7.07, 7.45, 7.49, 7.88, t);
  const width = 101 + 430 * smoothstep(7.05, 7.74, t);
  const hollow = -155 * exp(-((front / width) ** 2));
  const crown = (104 + 46 * sin(x * .031 + 8 * t)) * exp(-(((front - width) / 91) ** 2));
  const pull = 22 * exp(-((a / 96) ** 2)) * pulse(4.53, 4.8, 4.84, 5.12, t);
  return swell + pull + hit * (hollow + crown) + 19 * sin(x * .0082 + t * 1.35) + 10 * sin(x * .017 - t * 1.51) +
    4.5 * sin(x * .030 + t * 2.27) + 1.2 * sin(x * .1 - 4 * t) + ripple;
}
function foamPath(s, t, offset) {
  const p = new Path2D();
  p.moveTo(-extent, -1250);
  for (let x = -extent; x <= extent; x += 5) {
    p.lineTo(x, s + wave(x, t) + offset * (1.2 + .38 * sin(2.3 * t + x * .019)));
  }
  p.lineTo(extent, -1250);
  return p;
}

function water(ctx, t, s, mask, light, flecks, detail) {
  ctx.save();
  ctx.clip(mask);
  ctx.fillStyle = ramp(ctx.createLinearGradient(0, s - 1070, 0, s + 20), [
    [0, '#051633'], [.43, '#08345a'], [.72, '#086079'], [.88, '#0a8e9a'],
    [.96, '#47c3bc'], [1, '#96ebcc'],
  ]);
  ctx.fillRect(-extent, -extent, 2 * extent, s + extent + 260);
  glow(ctx, 455 - 42 * t, s - 40, 720, '112,243,213', .51);
  glow(ctx, -630, s - 112, 314, '52,183,223', .34);
  // 光束隨折射法線擺動，從海面向深處延伸。
  ctx.save();
  ctx.translate(0, s);
  const rays = ramp(ctx.createLinearGradient(0, 0, 0, -965),
    [[0, '#defff6'], [.36, '#a1f3ff98'], [1, '#8aeae300']]);
  ctx.fillStyle = rays;
  for (let i = -13; i <= 13; i++) {
    const x = i * 87 + 46 * sin(i * 235.7 + t * .32);
    const end = x * 1.56 - 200 + 88 * cos(i * 2 + t * .45);
    const w = 14 + 48 * (1 + sin(i * 56.9 + t * .6));
    ctx.globalAlpha = .045 + .057 * (.5 + .5 * cos(i + t));
    ctx.beginPath();
    ctx.moveTo(x, 50);
    ctx.lineTo(x + w, 30);
    ctx.lineTo(end + w * 2.3, -965);
    ctx.lineTo(end, -965);
    ctx.fill();
  }
  ctx.restore();
  // 水平面上的波紋由近至遠壓縮。
  for (let i = 0; i < (detail ? 2 : 1); i++) {
    ctx.save();
    ctx.globalAlpha = i ? .16 : .29;
    ctx.translate(i ? 72 * t : -44 * t, s + 20 * sin(t * .73 + i));
    ctx.transform(i ? -1.5 : 1.9, .017 * sin(t), .2 * sin(t + i), .35 + .08 * i, 0, 0);
    ctx.fillStyle = ctx.createPattern(light, 'repeat');
    ctx.fillRect(-1800, -890, 3600, 1230);
    ctx.restore();
  }
  ctx.lineCap = 'round';
  for (let i = 0; i < flecks.length; i += detail ? 1 : 2) {
    const { x, y, k, r } = flecks[i];
    const u = wrap(x + 42 * t + 15 * cos(t + k), 2280) - 1140;
    const v = s + wave(u, t) * (1 - y) - 274 * y * y - 4;
    ctx.strokeStyle = k < 3 ? '#c5fff5' : '#fff5c8';
    ctx.globalAlpha = (.14 + .52 * pow(.5 + .5 * sin(t * 2 + k), 4)) * (1 - y);
    ctx.lineWidth = .8 + r;
    ctx.beginPath();
    ctx.moveTo(u, v);
    ctx.quadraticCurveTo(u + r * 8, v + 3 * sin(k + t), u + 16 * r, v - cos(k) * 3);
    ctx.stroke();
  }
  ctx.restore();
}

function fish(ctx, t, s, school) {
  ctx.save();
  for (const { x, y, k, r } of school) {
    const u = wrap(x + 126 * t, 2940) - 1470;
    const v = s - 95 - y * 292 + sin(1.8 * t + k) * 14 - 110 * cos(u * .0038 + k * .1);
    if (v < -1120 || v > s - 36) continue;
    ctx.save();
    ctx.translate(u, v);
    ctx.rotate(.24 * sin(.004 * u) + .1 * cos(t * 1.8));
    ctx.scale(r * (1 + .12 * sin(k + t * 9)), r);
    ctx.fillStyle = k > 5.7 ? '#ffdfa2da' : '#043754a3';
    ctx.beginPath();
    ctx.moveTo(-12, 0);
    ctx.quadraticCurveTo(2, -9, 14, 0);
    ctx.quadraticCurveTo(4, 7, -12, 0);
    ctx.lineTo(-19, 5);
    ctx.lineTo(-18, -6);
    ctx.fill();
    ctx.restore();
  }
  ctx.restore();
}

function world(ctx, roll) {
  ctx.translate(960, 540);
  ctx.rotate(roll);
}
function unworld(ctx, roll) {
  ctx.rotate(-roll);
  ctx.translate(-960, -540);
}

export function createTide(stage) {
  const { env } = stage;
  const spray = createSpray(stage);
  const rand = createPRNG(902174);
  const sky = stage.once('sky', () => makeSky(createPRNG(902174)));
  const light = stage.once('caustics', caustics);
  const seed = () => ({ x: rand() * 2280, y: rand(), k: rand() * TAU, r: .25 + rand() * 1.62 });
  const flecks = Array.from({ length: 410 }, seed);
  const school = Array.from({ length: 62 }, () => {
    const f = seed();
    f.x = 880 + 390 * (rand() + rand() - 1) + (f.x < 990 ? 1050 : 0);
    f.r *= .73;
    return f;
  });
  const drawBackground = (ctx, t, shot, city) => {
    const { sea, roll, town } = shot;
    const mask = foamPath(sea, t, 0);
    ctx.save();
    world(ctx, roll);
    ctx.fillStyle = '#092d4b';
    ctx.fillRect(-extent, -extent, 2280, 2280);
    const focus = pulse(3.45, 4.83, 5.28, 6.45, t);
    const zoom = 1.08 + .42 * focus + .16 * pulse(6.71, 7.33, 7.55, 8.32, t);
    const pan = -37 * sin(t * .84) - 330 * focus;
    ctx.save();
    ctx.translate(pan, town);
    ctx.scale(zoom, zoom);
    ctx.drawImage(sky, -1180, -1060);
    if (stage.show('city')) city(ctx, t);
    ctx.restore();
    if (stage.show('water')) {
      water(ctx, t, sea, mask, light, flecks, stage.detail);
      ctx.clip(mask);
      fish(ctx, t, sea, school);
    }
    ctx.restore();
    return mask;
  };

  function composite(ctx, t, shot, mask, hero) {
    const { sea, roll } = shot;
    ctx.save();
    world(ctx, roll);
    // 在水線映出被漣漪壓縮的倒影。
    ctx.save();
    ctx.clip(mask);
    ctx.globalAlpha = (.24 + .20 * shot.tap) * (1 - smoothstep(7.04, 7.55, t));
    ctx.translate(0, (sea + (shot.setup === 1 ? wave(252, t) : 0)) * 1.73 - 6);
    ctx.scale(1, -.73);
    unworld(ctx, roll);
    ctx.drawImage(hero, 0, 0, 1920, 1080);
    ctx.restore();
    ctx.restore();
    ctx.drawImage(hero, 0, 0, 1920, 1080);

    ctx.save();
    world(ctx, roll);
    ctx.save();
    ctx.clip(mask);
    ctx.fillStyle = ramp(ctx.createLinearGradient(0, sea - 900, 0, sea + 22), [
      [0, '#034b7b50'], [.82, '#19cdcc1a'], [.975, '#baffec42'], [1, '#fff9cbaa'],
    ]);
    ctx.fillRect(-extent, -extent, 2280, 2280);
    // 近水線出現一小段折射位移，將水內的輪廓與空氣中的部分分開。
    if (t > 3.8 && t < 8.45 && stage.show('post')) {
      ctx.globalAlpha = .16;
      ctx.transform(1, 0, .016, 1, 10 * sin(t * 6), -6);
      unworld(ctx, roll);
      ctx.drawImage(hero, 0, 0, 1920, 1080);
    }
    ctx.restore();
    ctx.lineJoin = 'round';
    for (const [d, color, w] of [[-18, '#bcfff483', 2], [-8, '#ebfff091', 3],
      [0, '#d6fff0ac', 14], [0, '#fffddd', 3], [6, '#fff3bd95', 1.5]]) {
      ctx.strokeStyle = color;
      ctx.lineWidth = w;
      ctx.stroke(d ? foamPath(sea, t, d) : mask);
    }
    spray.launch(ctx, t, shot, wave);
    ctx.restore();
    halo(ctx, ...shot.axis, 515, '#76ffef', .23 * pulse(7.14, 7.51, 7.57, 7.93, t));
  }

  // 焦散只落在紙面上，受光強度跟隨入水深度。
  function illuminate(ctx, t) {
    if (t <= 6.9 || env.target.quality !== 'high') return;
    ctx.save();
    ctx.globalCompositeOperation = 'source-atop';
    ctx.globalAlpha = .48 * smoothstep(6.9, 8.4, t);
    ctx.translate(85 * t, 24 * sin(t * 1.7));
    ctx.transform(1.2, .24 * sin(.62 * t), -.47, .91 + .14 * sin(t * 1.7), 0, 0);
    ctx.fillStyle = ctx.createPattern(light, 'repeat');
    ctx.fillRect(-1700, -800, 4500, 3200);
    ctx.restore();
  }
  return { drawBackground, composite, illuminate, passage: spray.passage };
}
