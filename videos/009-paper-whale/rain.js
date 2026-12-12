// 室外雨幕、溢水和池底。位置由單顆雨滴的相位回推，倒帶不必重跑粒子狀態。
import { pulse, wrap, TAU, halo, pen, oval, group } from './art.js?v=55483027284a';
import { caustics } from './tide.js?v=55483027284a';
const { sin, cos, sqrt, pow } = Math;

export function rain(c, t, intensity, detail, scale = 1, shift = 0) {
  if (intensity <= 0) return;
  c.save();
  c.translate(shift, 0);
  c.globalAlpha *= intensity;
  c.lineCap = 'round';
  const n = detail ? 380 : 211;
  for (let layer = 0; layer < 5; layer++) {
    const z = scale * (.24 + layer ** 2 * .143);
    const len = 52 * z, speed = 1744 * z;
    const wind = .126 - .039 * cos(layer * .53 + 1.43 * t) - .05 * sin(3.29 * t);
    const count = Math.ceil(n / (.64 + z * 3.1));
    const w = (detail ? 1 : 1.31) * (.42 + 1.41 * z);
    c.strokeStyle = ['#d3fff840', '#b6ffff62', '#ebffff8b', '#efffff60', '#c7f3ff38'][layer];
    c.lineWidth = w;
    c.beginPath();
    for (let j = 0; j < count; j++) {
      const f = j + layer * 192;
      const h = 1290 + z * 71;
      const yy = 231.147 * f + speed * t * (.96 + .21 * sin(f * 759.3));
      const y = wrap(yy, h) - 79;
      const x = wrap(2534.231 * f + 79 * Math.floor(yy / h) - y * wind - t * speed * .103, 2130) - 101;
      const l = len * (1 + .41 * cos(f * 1.889));
      c.moveTo(x, y); c.lineTo(x - l * wind, y + l);
    }
    c.stroke();
  }
  c.restore();
}

export function ring(c, x, y, r, aspect, k, s = 1) {
  if (k <= 0 || r <= 0) return;
  c.save();
  c.translate(x, y);
  c.scale(1, aspect);
  c.globalAlpha *= Math.min(1, k);
  c.lineCap = 'round';
  const line = (a, arc, radius, color, w) => {
    c.beginPath();
    c.arc(0, 0, radius, a, a + arc);
    c.lineWidth = w * s;
    c.strokeStyle = color;
    c.stroke();
  };
  line(0, TAU, r, '#04274297', 5);
  line(-.41, 1.42, r * .976, '#e4ffec', 3.7);
  line(1.29, 1.38, r * .96, '#ffd69f', 3.3);
  line(2.8, 2.23, r, '#aff8f3', 2.8);
  line(-1.66, 2.43, r * .74, '#5dcedbcc', 2.5);
  line(.74, 3.71, r * .72, '#deffeab2', 2);
  c.restore();
}

export function crown(c, x, y, age, size = 1, color = '#d8fffa', amount = 17) {
  if (age < 0 || age > 1.1) return;
  group(c, x, y, 0, size, size, () => {
    for (let i = 0; i < amount; i++) {
      const dt = (age - .0031 * (i % 11)) * (.99 + .25 * cos(i * 2.72));
      if (dt < 0) continue;
      const dx = sin(139.721 * i) * 223;
      const vy = -171 - 262 * wrap(.813 * i);
      const dy = dt * (vy + dt * 716);
      const px = dx * dt, py = dy + 18 * cos(i * 7);
      if (dy > 0) continue;
      const w = 1.77 + 2.5 * wrap(9.1341 * i);
      const blur = (vy + 1432 * dt) * .017;
      pen(c, '#7be4ed9a', w, px, py, px - dx * .017, py - blur);
      oval(c, color, px, py, w, w * 1.17);
    }
  });
}

export function ripples(c, t, count, left, top, width, height, aspect = .25, scale = 1) {
  for (let i = 0; i < count; i++) {
    const u = t * (.77 + wrap(i * .1763) * .72) + i * .63668;
    const j = Math.floor(u) + i * 63;
    const x = left + width * wrap(j * .741895);
    const y = top + height * wrap(j * .5786);
    const dt = wrap(u);
    const size = scale * (.55 + .72 * wrap(i * .3417));
    const r = 81 * size * pow(dt, .78);
    ring(c, x, y, r, aspect, .76 * pulse(0, .05, .14, .92, dt), size * .73);
    if (dt < .55) crown(c, x, y, dt, .49 * size, '#f2fffb', 6);
  }
}

export function causticLight(c, t, stage, gain = .39, stretch = 1) {
  const tile = stage.once('caustics', caustics);
  c.save();
  c.globalCompositeOperation = 'screen';
  for (let i = 0; i < 2; i++) {
    c.save();
    c.globalAlpha *= gain * (i ? .61 : 1);
    c.translate(960 + 76 * sin(t * 1.12), 509 + 79 * cos(t * .82));
    c.rotate((i ? .67 : -.38) + .15 * sin(t + i));
    c.scale(1.37 + .32 * i, (.76 + .094 * sin(t + i)) * stretch);
    c.translate(wrap(t * (i ? -61 : 74), 512), wrap(t * 22, 512));
    c.fillStyle = c.createPattern(tile, 'repeat');
    c.fillRect(-3130, -3840, 5770, 6990);
    c.restore();
  }
  c.restore();
}

// 小氣泡和水中的懸浮物。保留慢速層，鏡頭靜止時也能辨認水流方向。
export function motes(c, t, count = 145, speed = 1, tint = '#d0fffa') {
  c.save();
  const opacity = c.globalAlpha;
  for (let i = 0; i < count; i++) {
    const depth = .17 + 1.72 * wrap(i * .17433) ** 2;
    const x = wrap(411.563 * i + 83 * sin(i * .725 + t * 1.33) - speed * t * 65 * depth, 2120) - 100;
    const y = wrap(i * 382.87 + 76 * cos(i * 172.61 + .72 * t) - t * (22 + 78 * depth), 1320) - 120;
    const size = depth * (i % 17 ? 1.6 : 13);
    c.globalAlpha = opacity * (.33 + .22 * sin(t * 2.89 + i));
    if (size > 7) {
      oval(c, tint, x, y, size, size * .93, .4, 1.6);
      oval(c, '#ffffff', x - size * .47, y - size * .48, size * .26, size * .14, -.7);
    } else {
      if (size > 2) halo(c, x, y, 10 * size, tint, .46);
      oval(c, tint, x, y, size);
    }
  }
  c.restore();
}
