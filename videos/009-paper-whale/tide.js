// 懸海的世界座標以鏡頭中央為原點。海在負 Y，倒轉鏡頭後，城在上、魚群在下。
import { createPRNG, smoothstep, clamp, lerp } from '../../engine/core.js';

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
function caustics() {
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

function makeSky(rand) {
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

function makeGrain(rand) {
  const c = surface(288, 288), ctx = c.getContext('2d');
  const p = ctx.createImageData(c.width, c.height);
  for (let i = 0; i < p.data.length; i += 4) {
    const shade = rand() < .5 ? 255 : 0;
    p.data[i] = p.data[i + 1] = p.data[i + 2] = shade;
    p.data[i + 3] = rand() * 13;
  }
  ctx.putImageData(p, 0, 0);
  return c;
}

// 同一條波線同時用於海水遮罩、倒影及穿水前景。尾鰭接觸會激起兩側傳播的波。
function wave(x, t) {
  const a = Math.abs(x - 690);
  const dt = t - 4.8;
  const ripple = dt < 0 ? 0 : 19 * exp(-dt * 1.4 - Math.abs(a - dt * 290) / 87)
    * sin(a * .064 - dt * 19);
  return 19 * sin(x * .0082 + t * 1.35) + 10 * sin(x * .017 - t * 1.51) +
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
  ctx.fillRect(-extent, -extent, 2 * extent, s + extent + 65);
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

export function createTide(env) {
  const rand = createPRNG(902174);
  const sky = makeSky(rand), light = caustics(), grain = makeGrain(rand);
  const seed = () => ({ x: rand() * 2280, y: rand(), k: rand() * TAU, r: .25 + rand() * 1.62 });
  const flecks = Array.from({ length: 410 }, seed);
  const school = Array.from({ length: 62 }, () => {
    const f = seed();
    f.x = 880 + 390 * (rand() + rand() - 1) + (f.x < 990 ? 1050 : 0);
    f.r *= .73;
    return f;
  });
  const motes = Array.from({ length: 550 }, seed);
  const bubbles = Array.from({ length: 135 }, seed);
  const drawBackground = (ctx, t, shot, city) => {
    const { sea, roll, town } = shot;
    const mask = foamPath(sea, t, 0);
    ctx.save();
    world(ctx, roll);
    ctx.fillStyle = '#092d4b';
    ctx.fillRect(-extent, -extent, 2280, 2280);
    ctx.drawImage(sky, -1180, town - 1060);
    ctx.save();
    ctx.translate(0, town);
    city(ctx, t);
    ctx.restore();
    water(ctx, t, sea, mask, light, flecks, env.target.quality === 'high');
    fish(ctx, t, sea, school);
    ctx.clip(mask);
    unworld(ctx, roll);
    if (t > 8) for (let i = 0; i < 9; i++) goldfish(ctx, t, i);
    ctx.restore();
    return mask;
  };

  function composite(ctx, t, shot, mask, hero) {
    const { sea, roll, x, y } = shot;
    const detail = env.target.quality === 'high';
    ctx.save();
    world(ctx, roll);
    // 在水線映出被漣漪壓縮的倒影。
    ctx.save();
    ctx.clip(mask);
    ctx.globalAlpha = .145 * (1 - smoothstep(6.6, 7.75, t));
    ctx.translate(0, sea * 1.73 - 6);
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
    if (t > 3.8 && t < 8.45) {
      ctx.globalAlpha = .33;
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
    // 尾鰭初碰與入水時，在水面繪製透視波環及成串的飛沫。
    for (const [at, cx] of [[4.8, 690], [6.96, -343], [7.55, -140]]) {
      const dt = t - at;
      if (dt <= 0 || dt > 1.88) continue;
      const cy = sea + wave(cx, t);
      ctx.save();
      ctx.globalAlpha = pow(1 - dt / 1.88, 1.45);
      ctx.strokeStyle = '#fffde5';
      for (let i = 0; i < 3; i++) {
        const radius = dt * (340 - 60 * i);
        ctx.lineWidth = 3.5 - i;
        ctx.beginPath();
        ctx.ellipse(cx, cy, radius, radius * .135, 0, 0, TAU);
        ctx.stroke();
      }
      ctx.fillStyle = '#edfff7';
      for (const { x: a, y: b, k, r } of bubbles) {
        const dx = (a / 1140 - 1) * 550 * dt;
        const dy = (45 + b * 385) * dt - 470 * dt * dt;
        if (dy < 0) continue;
        ctx.beginPath();
        ctx.ellipse(cx + dx, cy + dy, r * 1.5, r * 3.3, k, 0, TAU);
        ctx.fill();
      }
      ctx.restore();
    }
    ctx.restore();

    // 鏡頭自身掠過界面時被一層水膜罩住，再由邊緣退開。
    const wash = smoothstep(7.3, 7.55, t) - smoothstep(7.55, 8.14, t);
    if (wash > 0) {
      ctx.save();
      ctx.globalAlpha = wash * .52;
      ctx.translate(-230 * t, t * 80);
      ctx.scale(5.45, 3.4);
      ctx.fillStyle = ctx.createPattern(light, 'repeat');
      ctx.fillRect(0, -400, 900, 800);
      ctx.restore();
      glow(ctx, 725, 580, 1260, '189,255,236', wash * .46);
    }

    // 浮游光點和擦過鏡頭的失焦碎屑。
    ctx.save();
    for (let i = 0; i < motes.length; i += detail ? 1 : 2) {
      const f = motes[i], a = f.k + t;
      const u = wrap(f.x + sin(a) * 12 - t * f.r * 38, 2180) - 130;
      const v = wrap(1210 * f.y - t * (20 + f.r * 10) + 14 * sin(a * .7), 1210) - 65;
      ctx.globalAlpha = (.3 + .3 * sin(a * 1.72)) * (i % 31 ? .88 : .2);
      ctx.fillStyle = i % 3 ? '#fff1ba' : '#d3ffff';
      ctx.beginPath();
      ctx.arc(u, v, i % 31 ? f.r * 1.07 : f.r * 11, 0, TAU);
      ctx.fill();
    }
    ctx.restore();
    if (t > 6.72) {
      for (const { x: a, y: b, k, r } of bubbles) {
        const dt = t - (6.72 + pow(b, 2) * 6.8);
        if (dt <= 0 || dt > 3.3) continue;
        const born = t - dt;
        const burst = 1 - smoothstep(7.7, 8.7, born);
        const drift = a / 1140 - 1;
        const u = lerp(x - 260, 920, burst) + drift * (130 + burst * 346 + dt * 490)
          - dt * 180 + 32 * sin(dt * 5 + k);
        const v = lerp(y + 35, 520, burst) + (k - PI) * (28 + burst * 66) -
          (86 + 68 * r + burst * 47) * dt;
        const size = (3.5 + burst * 6.8) * pow(r, 1.85) * (.63 + dt * .55);
        ctx.save();
        ctx.translate(u, v);
        ctx.scale(1, .93 + .13 * sin(k + dt * 7));
        ctx.globalAlpha = clamp(dt * 6) * (1 - smoothstep(1, 2.8, dt)) * .78;
        ctx.strokeStyle = '#bcfff4a0';
        ctx.lineWidth = Math.min(1.6, size * .15);
        ctx.beginPath();
        ctx.arc(0, 0, size, 0, TAU);
        ctx.stroke();
        ctx.strokeStyle = '#eeffff';
        ctx.lineWidth = size * .17;
        ctx.beginPath();
        ctx.arc(0, 0, .84 * size, 3.78, 4.78);
        ctx.stroke();
        ctx.restore();
      }
    }

    ctx.save();
    const vignette = ctx.createRadialGradient(960, 490, 322, 960, 490, 1140);
    ctx.fillStyle = ramp(vignette, [[0, '#041a3100'], [.66, '#07133029'], [1, '#03081e97']]);
    ctx.fillRect(0, 0, 1920, 1080);
    if (detail) {
      ctx.fillStyle = ctx.createPattern(grain, 'repeat');
      ctx.fillRect(0, 0, 1920, 1080);
    }
    ctx.restore();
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
  return { drawBackground, composite, illuminate };
}

// 金魚的背、腹和尾扇共用同一條脊線。前端領游，尾尖以落後半拍的波動推進。
// 群體的游向先跟隨水面轉折，隨後在鯨魚背後匯合。
function goldfish(ctx, t, i) {
  const k = i * 2.399;
  const z = .63 + .29 * cos(k) + .09 * sin(t * 2 + k);
  const age = t - 8.32 - .35 * i;
  const a = Math.max(0, age);
  const x = -125 + 140 * a + 185 * sin(.39 * a) + 68 * cos(k) + 49 * sin(k + t * .9);
  if (x < -126 || age < 0) return;
  const y = 684 + 135 * cos(k) + 110 * sin(.96 * a + 1.25) + 32 * sin(t * 2.4 + k) + 25 * cos(k * 5);
  const heading = .49 * cos(.96 * a + 1.25) + .19 * cos(t * 2.4 + k);
  const beat = t * (6.8 - z * .8) + k;
  const flick = .7 + .26 * sin(beat);
  const body = 1.6 * sin(beat - 1.1);
  const tip = -34 - flick * 39;
  const pitch = 9 * cos(beat - 1.4);
  const colors = i % 3 === 1 ?
    ['#ffe7a0', '#df9a3a', '#ffcf62', '#fff6c6'] :
    ['#ffb756', '#bd392a', '#fa592d', '#ffe59d'];
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(heading);
  ctx.scale(z, z);
  ctx.globalAlpha = (.58 + .42 * z) * smoothstep(0, .35, age);
  const shard = (color, ax, ay, bx, by, cx, cy) => {
    ctx.beginPath();
    ctx.moveTo(ax, ay);
    ctx.lineTo(bx, by);
    ctx.lineTo(cx, cy);
    ctx.fillStyle = color;
    ctx.fill();
  };
  shard(colors[1], -14, body, tip - 5, pitch + 24, -42, pitch * .7);
  shard(colors[2], -14, body, tip, pitch - 21, -34, pitch + 6);
  shard(colors[0], -14, body, tip, pitch - 21, -37, pitch - 5);
  shard(colors[0], -18, -7, -20, -24, 13, -11);
  shard(colors[2], -32, body, 12, -16, 41, 1);
  shard(colors[1], -32, body, 41, 1, 8, 15);
  shard(colors[0], 12, -16, 41, 1, 6, body);
  shard(colors[3], 6, body, 41, 1, 8, 15);
  shard(colors[0], 6, body, -19, 16 * flick, -5, 8);
  ctx.fillStyle = '#14334a';
  ctx.beginPath();
  ctx.arc(24, -3, 2.35, 0, TAU);
  ctx.fill();
  ctx.restore();
}
