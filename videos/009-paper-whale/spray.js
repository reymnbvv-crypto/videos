// 同一條拋物線產生水片、拉絲和破碎水滴。用鏡頭到飛沫的距離控制投影、虛焦和拖尾。
import { TAU, createPRNG, canvas, rise, clamp, pulse, halo, oval, pen, palette, wrap } from './art.js?v=a2391a5ecd9d';
const { sin, cos, sqrt, atan2 } = Math;

export function globe() {
  const image = canvas(156, 156);
  const c = image.getContext('2d');
  c.translate(78, 78);
  halo(c, 0, 2, 78, '#92fffd', .18);
  const g = palette(c.createRadialGradient(4, 3, 13, 0, 0, 65), '#1973900c',
    [.56, '#06467838'], [.82, '#05446777'], [.92, '#6de8ebbf'], '#f1fff9');
  oval(c, g, 0, 0, 65);
  for (const [a, b, r, color, w] of [[-2.74, -1.6, 55, '#146382', 8], [-2.84, -2.3, 56, '#edfff5d9', 3],
    [-2.51, -1.74, 52, '#effffc', 8], [.12, 1.36, 56, '#affff8', 2], [.38, .94, 47, '#40eff0aa', 7],
    [1.61, 2.37, 60, '#f1ffff8c', 3]]) {
    c.beginPath();
    c.arc(0, 0, r, a, b);
    c.strokeStyle = color;
    c.lineWidth = w;
    c.lineCap = 'round';
    c.stroke();
  }
  oval(c, '#ffffff', -21, -43, 8, 5, -.35);
  oval(c, '#fffbdeba', 21, 32, 8, 4, -.35);
  return image;
}

export function createSpray(stage) {
  const rand = createPRNG(6779);
  const specks = Array.from({ length: 1680 }, (_, i) => ({
    a: rand() * TAU, speed: rand(), phase: rand(), lag: rand(), size: rand() ** 3,
    sign: i % 2 ? 1 : -1,
  }));
  const glass = stage.once('globe', globe);
  const glint = canvas(84, 84), c = glint.getContext('2d');
  halo(c, 42, 42, 42, '#abfff6', .71, .15);
  oval(c, '#f9ffff', 42, 42, 7);
  const diffuse = canvas(120, 120), b = diffuse.getContext('2d');
  halo(b, 60, 60, 60, '#d7fffc', .7, .64);

  // 沿著懸海的表面發射一簇水花。潮水的重力朝上，愈靠近空氣的一側，霧愈薄。
  function crown(ctx, shot, wave, t, at, cx, scale) {
    const elapsed = t - at;
    if (elapsed <= 0 || elapsed > 1.67) return;
    const speed = scale > 2 ? 1.36 : 1;
    const dt = elapsed * speed;
    const cx0 = cx + (scale > 1 ? -94 : -32) * dt;
    const cy = shot.sea + wave(cx0, t);
    const fade = (1 - rise(.37, 1.23, dt)) * rise(0, .047, dt);
    if (!fade) return;
    ctx.save();
    ctx.translate(cx0, cy);
    const wall = scale > 2;
    ctx.lineCap = 'round';
    for (let i = 0; i < (wall ? 54 : 24); i++) {
      const { a, phase, lag, sign, size } = specks[i];
      const time = Math.max(0, dt - lag * .09);
      const left = sign * (1 + .42 * sin(a));
      const r = (97 + 352 * phase) * time * scale;
      const v = (281 + size * 297) * time * scale - 512 * scale * time * time;
      if (v <= 0) continue;
      // 從水底的根部到指狀的端點，每條水片後方都有一道明亮的外緣。
      const x = r * left * 1.39, y = v * (.76 + .4 * cos(a));
      const root = x * (.13 + .19 * size);
      const rootY = wave(root + cx0, t) - wave(cx0, t);
      const h = (5 + 8 * lag) * scale * (1 - rise(.11, .48, time));
      const tint = palette(ctx.createLinearGradient(root, rootY - 6, x, y),
        '#8cf1fb00', '#b6ffff85', '#1481a84c', '#dbfff4e6');
      ctx.globalAlpha = fade * (1 - rise(.19, .49, time)) * (.53 + .36 * sin(a));
      const sheet = new Path2D();
      sheet.moveTo(root - h, rootY - 5);
      sheet.bezierCurveTo(.56*x, rootY + .17*y, x*.61 - h*.93, .91*y, x, y);
      ctx.fillStyle = tint;
      ctx.strokeStyle = tint;
      ctx.lineWidth = scale * 1.47;
      ctx.stroke(sheet);
      sheet.quadraticCurveTo(x * .71 + h, .51*y, root + h, rootY - 4);
      ctx.fill(sheet);
      oval(ctx, '#ebfff5', x, y, 1.95*scale, 3.56*scale, -atan2(x, y));
    }
    const count = wall ? 1070 : 242;
    for (let i = 0; i < count; i += stage.detail ? 1 : 2) {
      const { a, phase, lag, speed: impulse, sign, size } = specks[i];
      const age = dt - lag * (wall ? .42 : .16);
      if (age <= 0) continue;
      const depth = 1 + .64 * sin(a) - age * .33;
      if (depth < .14) continue;
      const k = scale / depth;
      const x = sign * age * k * (14 + 324 * phase);
      const y = age * k * ((55 + 465 * impulse) - 563 * age);
      if (y < 0) continue;
      const radius = (.77 + 4.2 * size) * k;
      ctx.globalAlpha = fade * (.64 + .35 * cos(a)) * clamp(y * .045);
      if (radius > 3) {
        const w = .93 * radius, h = (1 + .41 * impulse) * radius;
        ctx.drawImage(depth < .31 ? diffuse : glass, x - w, y - h, w * 2, h * 2);
      } else {
        oval(ctx, i % 3 ? '#f9fff8' : '#98ecef', x, y, radius, radius * (1 + 1.5 * impulse), -atan2(x, y));
      }
    }
    ctx.restore();

    // 湧向兩側的波列貼著變形後的海面跑，不能在鏡頭翻轉時滑離接觸點。
    ctx.save();
    ctx.lineCap = 'round';
    for (let j = 0; j < 5; j++) {
      const w = (610 - 70 * j) * scale * dt;
      ctx.globalAlpha = (1 - rise(.04, 1.27, dt)) * (.78 - j * .11);
      ctx.strokeStyle = j % 2 ? '#ffffe8' : '#bef9ff';
      ctx.lineWidth = (.9 + j * .58) * sqrt(scale);
      ctx.beginPath();
      for (let a = 0; a <= 108; a++) {
        const phase = a / 108 * TAU;
        const x = cx + cos(phase) * w;
        ctx.lineTo(x, shot.sea + wave(x, t) * .84 - scale * 16 + .138 * sin(phase) * w);
      }
      ctx.stroke();
    }
    ctx.restore();
  }
  function launch(ctx, t, shot, wave) {
    if (!stage.show('particles')) return;
    crown(ctx, shot, wave, t, 4.8, 252, 1.25);
    crown(ctx, shot, wave, t, 7.09, -69, 3.37);
    crown(ctx, shot, wave, t, 7.43, -144, 3.13);
    // 尾梢離開海面時，最後一根水絲斷裂。
    if (t > 5.62 && t < 6.35 && shot.contact) {
      const [x, y] = shot.contact;
      const a = shot.sea + wave(x, t), tail = t - 5.62;
      const h = 27 * pulse(5.62, 5.72, 5.73, 5.92, t);
      ctx.save();
      ctx.globalAlpha = pulse(5.62, 5.74, 5.95, 6.29, t);
      if (h > .4) {
        const k = (y - a) * .56;
        ctx.beginPath();
        ctx.moveTo(x - h, a - 12);
        ctx.bezierCurveTo(x + 4, a + k, x - 6, a + k, x - 10, y + 5);
        ctx.quadraticCurveTo(x + h * .18, y + 12, x + h * .21, y);
        ctx.quadraticCurveTo(x - h * .23, a + k, x + h, a - 8);
        ctx.fillStyle = '#8afaf59c'; ctx.fill();
        ctx.lineWidth = 2.6; ctx.strokeStyle = '#ffffec'; ctx.stroke();
      }
      if (tail > .16) {
        const by = a + 22 + tail * 147 - 220 * tail * tail;
        ctx.drawImage(glass, x - 18 - (tail - .16) * 434, by - 16, 29, 36);
      }
      ctx.restore();
    }
  }

  // 軸向速度改變前後景的視差。入水後水珠消速，近處氣泡衝出畫幅，遠處的漂浮物慢慢上升。
  function passage(ctx, t, shot) {
    if (!stage.show('particles')) return;
    const [x0, y0] = shot.axis;
    ctx.save();
    const punch = pulse(6.72, 7.43, 7.63, 8.42, t);
    const deep = pulse(7.54, 8.24, 10.4, 12.32, t);
    const travel = rise(6.52, 8.35, t) * 2.14 + rise(8.35, 11.4, t) * .52;
    ctx.lineCap = 'round';
    for (let i = 0; i < (punch || deep ? 1380 : 372); i += stage.detail ? 1 : 3) {
      const { a, size, speed, lag, phase } = specks[i];
      const z = wrap(lag - travel * .79 - t * .026);
      const distance = z * 2.15 + .048;
      const x = (1226 + speed * 406) * sqrt(phase);
      const heading = a + .39 * shot.roll + sin(t * .62 + i) * .021;
      const dx = cos(heading) * x / distance, dy = sin(heading) * .77 * x / distance;
      const u = x0 + dx, v = y0 + dy;
      if (u < -85 || u > 2000 || v < -112 || v > 1200) continue;
      const m = Math.min(1, z * 14, (1 - z) * 7);
      ctx.globalAlpha = m * (.48 + .45 * sin(1.5 * t + i)) * (i < 372 ? .69 : .9 * punch + .53 * deep);
      const r = (.47 + size * 3.13) / distance;
      if (punch > .06) {
        const k = .014 + .13 * punch / distance;
        pen(ctx, i % 4 ? '#bffafa' : '#fff2c7', r, u, v, u + k * dx, v + k * dy);
      }
      const w = 4.15 * r;
      ctx.drawImage(i % 11 || punch ? glint : diffuse, u - w, v - w, 2 * w, 2 * w);
    }
    ctx.restore();
    if (t < 7.16) return;
    ctx.save();
    for (let i = 0; i < 598; i += stage.detail ? 1 : 2) {
      const { a, size, speed, lag, phase } = specks[i + 317];
      const dt = t - (7.17 + lag ** 3 * 8);
      if (dt < 0 || dt > 4.08) continue;
      const burst = 1 - rise(7.56, 8.82, t - dt);
      const depth = 1.54 - .89 * speed - dt * (.11 + burst * .28);
      if (depth < .08) continue;
      const r = (3 + 21 * size ** 2) * (.6 + burst * .77) / depth;
      const w = 1.18 * r;
      const h = r * (1 + .19 * cos(t * 4 + a));
      const distance = (120 + 654 * phase + dt * 214) / depth;
      const x = x0 + cos(a + shot.roll * .58) * distance - dt * 59;
      const y = y0 + sin(a + shot.roll * .58) * distance * .71 - dt * 114 + 41 * cos(t * 2 + a);
      if (x < -w || x > 1920 + w || y < -h || y > 1080 + h) continue;
      ctx.globalAlpha = rise(0, .18, dt) * (1 - rise(1.72, 4.08, dt)) * rise(.09, .32, depth) * (.51 + .43 * speed);
      ctx.drawImage(w > 106 ? diffuse : glass, x - w, y - h, 2 * w, 2 * h);
    }
    ctx.restore();
  }
  return { launch, passage };
}
