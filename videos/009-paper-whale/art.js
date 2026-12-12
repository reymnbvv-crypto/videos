// 各景共用的紙張與光線工具。所有座標都採 1920 × 1080 的畫幅。
import { createPRNG, smoothstep } from '../../engine/core.js';
export { lerp, clamp, smoothstep as rise, createPRNG } from '../../engine/core.js';
export const TAU = Math.PI * 2;
export const pulse = (a, b, c, d, t) => smoothstep(a, b, t) - smoothstep(c, d, t);
export const wrap = (x, size = 1) => x - size * Math.floor(x / size);
export function canvas(w = 1, h = 1) {
  const image = document.createElement('canvas');
  image.width = w;
  image.height = h;
  return image;
}

export function palette(g, ...stops) {
  stops.forEach((s, i) => {
    if (typeof s === 'string') g.addColorStop(i / (stops.length - 1), s);
    else g.addColorStop(s[0], s[1]);
  });
  return g;
}
export function wash(c, from, to, ...stops) {
  return palette(c.createLinearGradient(0, from, 0, to), ...stops);
}
export function halo(c, x, y, r, color, alpha = 1, falloff = .26) {
  if (alpha <= 0 || r <= 0) return;
  const a = c.globalAlpha;
  c.globalAlpha *= alpha;
  c.fillStyle = palette(c.createRadialGradient(x, y, 0, x, y, r), color, [falloff, color + '80'], color + '00');
  c.fillRect(x - r, y - r, 2 * r, 2 * r);
  c.globalAlpha = a;
}
export function oval(c, color, x, y, w, h = w, angle = 0, line = 0) {
  c.beginPath();
  c.ellipse(x, y, w, h, angle, 0, TAU);
  if (line) { c.strokeStyle = color; c.lineWidth = line; c.stroke(); }
  else { c.fillStyle = color; c.fill(); }
}
export function pen(c, color, width, ...points) {
  c.beginPath();
  for (let j = 0; j < points.length; j += 2) c.lineTo(points[j], points[j + 1]);
  c.strokeStyle = color;
  c.lineWidth = width;
  c.stroke();
}
export function path(c, d, fill, color, line = 1) {
  const p = typeof d === 'string' ? new Path2D(d) : d;
  if (fill) { c.fillStyle = fill; c.fill(p); }
  if (color) { c.strokeStyle = color; c.lineWidth = line; c.stroke(p); }
}
export function group(c, x, y, angle, sx, sy, draw) {
  c.save();
  c.translate(x, y);
  c.rotate(angle);
  c.scale(sx, sy);
  draw(c);
  c.restore();
}

export function makeGrain(seed = 9812) {
  const rand = createPRNG(seed);
  const tile = canvas(384, 384), c = tile.getContext('2d');
  const p = c.createImageData(tile.width, tile.height);
  for (let i = 0; i < p.data.length; i += 4) {
    p.data[i] = p.data[i + 1] = p.data[i + 2] = rand() < .5 ? 255 : 0;
    p.data[i + 3] = rand() * 14;
  }
  c.putImageData(p, 0, 0);
  return tile;
}
export function finish(c, stage, weight = .68) {
  if (!stage.show('post')) return;
  c.save();
  c.globalAlpha *= weight;
  c.fillStyle = palette(c.createRadialGradient(950, 480, 358, 960, 530, 1150),
    '#06183300', [.61, '#0715383c'], '#02051fb7');
  c.fillRect(0, 0, 1920, 1080);
  if (stage.detail) {
    c.fillStyle = c.createPattern(stage.grain, 'repeat');
    c.fillRect(0, 0, 1920, 1080);
  }
  c.restore();
}

// 離焦景片只在建立時進行柔化。同一份圖像可用不同景深重複取樣。
export function soft(img, blur) {
  const plate = canvas(img.width, img.height);
  const c = plate.getContext('2d');
  c.filter = 'blur(' + blur + 'px)';
  c.drawImage(img, 0, 0);
  return plate;
}

// 逆像、水珠的暗邊、透射光及兩道反光分層處理。以單位半徑繪製，便於沿重力方向拉長。
export function dew(c, x, y, r, elongate, neck = 0, plate = null, tint = '#9af8ff') {
  if (r <= .02) return;
  group(c, x, y, 0, r, r * elongate, () => {
    const shell = new Path2D();
    shell.moveTo(0, -1 - neck);
    shell.bezierCurveTo(.37, -.87 + neck * .16, 1, -.64, 1, .04);
    shell.bezierCurveTo(1, 1.34, -1, 1.34, -1, .04);
    shell.bezierCurveTo(-1, -.64, -.37, -.87 + neck * .16, 0, -1 - neck);
    c.save();
    c.clip(shell);
    c.fillStyle = wash(c, -1, 1, '#b3edeb', '#14314c', '#79d7ce');
    c.fillRect(-1, -1 - neck, 2, 2 + neck);
    if (plate) {
      c.save();
      c.rotate(Math.PI);
      c.globalAlpha *= .84;
      c.drawImage(plate, -1.82, -1.09, 3.64, 2.18 + neck);
      if (neck) {
        c.fillStyle = wash(c, .48, 1 + neck, '#a9ffff00', '#d4fffa99', '#f7f1b5');
        c.fillRect(-1, .48, 2, 1 + neck);
      }
      c.restore();
    }
    c.fillStyle = palette(c.createRadialGradient(0, .12, .09, 0, .01, 1.02),
      '#14243a10', [.68, '#18497928'], [.90, '#031a36d0'], '#eefff4');
    c.fillRect(-1, -1 - neck, 2, 2 + neck);
    halo(c, -.39, .55, .69, tint, .91);
    halo(c, .5, -.43, .77, '#fdfcce', .57);
    c.restore();
    path(c, shell, null, '#e4fff0c2', .018);
    path(c, 'M-.89 .08Q-.77 -.67 -.19 -.72Q-.67 -.49 -.89 .08', '#ffffffc5');
    path(c, 'M.85 -.37Q1.22 .6 .11 .95Q.97 .49 .85 -.37', tint);
    oval(c, '#fffff1', .43, -.51, .21, .082, .58);
    oval(c, '#ffffff', .71, -.192, .045);
    oval(c, tint, -.41, .76, .137, .041, .52);
    oval(c, '#fbfffc', -.65, .62, .036);
  });
}
