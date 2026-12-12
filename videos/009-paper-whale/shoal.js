// 魚群從水柱深處游到前景。每尾金魚沿相同三維螺線的鄰近軌道游動，沿切線轉身。
// 將小魚的魚身、尾絲和金箔高光預繪成不同拍尾幅度，近景主角另用立體網格。
import { TAU, createPRNG, canvas, rise, clamp, pulse, halo, oval, pen, path, palette, lerp, wrap } from './art.js?v=a2391a5ecd9d';

const { sin, cos, atan2, hypot } = Math;
function fry(tint, sweep) {
  const img = canvas(208, 128);
  const c = img.getContext('2d');
  c.translate(120, 64);
  const vermilion = tint === 1;
  const ember = vermilion ? '#e83e27' : tint === 0 ? '#f59832' : '#439dbe';
  const top = vermilion ? '#ffba39' : tint === 0 ? '#ffe77c' : '#9bfff6';
  c.lineCap = c.lineJoin = 'round';
  halo(c, -4, 1, 64, top, .36);
  c.save();
  c.translate(-24, 0); c.rotate(.38 * sweep);
  c.scale(.94 + .23 * sweep, .9 + .19 * sweep);
  const tail = palette(c.createLinearGradient(0, 0, -74, 0), ember, top, top + '29');
  path(c, 'M9 -4 Q-17 -38 -68 -36 Q-36 -19 -69 -2 Q-48 -7 -33 5 Q-60 28 -79 29 Q-21 42 9 0Z', tail, top + 'ba', 1.1);
  path(c, 'M8 2 Q-36 4 -94 -48 Q-56 -19 4 -4Z', top);
  path(c, 'M-1 -2 Q-2 32 -70 52 Q-16 25 6 -4Z', ember);
  pen(c, '#ffecaa', 1.4, 3, 0, -38, 15, -68, 30);
  c.restore();
  path(c, 'M-19 -6 Q-26 -17 -21 -33 Q5 -23 20 -13', top);
  const body = palette(c.createLinearGradient(0, -23, 0, 14), '#fffddd', top, ember, '#ffdf95');
  path(c, 'M-34 2 Q8 -40 42 -6 Q57 9 33 15 Q10 24 -34 4Z', body, '#fff0c1', 1.4);
  path(c, 'M18 9 Q6 28 -19 23 L-2 12Z', top);
  path(c, 'M20 -11 Q7 -4 14 12', null, '#fff5bca6', 2);
  if (vermilion) path(c, 'M-6 -12 Q-1 -7 -9 8 L2 15 Q5 4 2 -14Z', '#fff1d4d9');
  oval(c, '#fff8cb', 33, -3, 5.2);
  oval(c, '#703820', 34, -3, 3.1);
  return img;
}

export function createShoal(stage) {
  const rand = createPRNG(12781);
  const strokes = [-1, -.72, -.35, 0, .35, .72, 1];
  const sprites = [0, 1, 2].map(i => strokes.map(s => fry(i, s)));
  const pin = canvas(112, 112);
  const g = pin.getContext('2d');
  halo(g, 56, 56, 56, '#ffc150', .69, .08);
  oval(g, '#ffefab', 56, 56, 6);
  const members = Array.from({ length: 928 }, (_, i) => {
    const main = i % 7 < 5;
    return { s: rand(), p: rand() * TAU, q: rand(), d: rand() + rand() - 1,
      hue: rand() < .48 ? 0 : rand() < .84 ? 1 : 2, layer: main ? 0 : i % 7 - 4, size: rand() ** 1.64 };
  });

  function shoal(ctx, t, shot, near) {
    if (t < 7.7 || !stage.show('particles')) return;
    const gain = rise(7.74, 8.61, t) * (1 - rise(19.85, 21.51, t));
    const stream = rise(16.41, 19.73, t), narrow = rise(19.26, 21.35, t);
    const swirl = rise(8.4, 10.65, t), release = rise(10.14, 14.9, t);
    const approach = rise(14.7, 21.1, t);
    const spin = shot.roll * .61 + 1.94 * release - approach * .67;
    const tilt = sin(spin), yaw = cos(spin);
    const radius = (540 + 315 * swirl + 370 * approach);
    const scale = (.52 + .54 * swirl + .14 * release + .31 * approach);
    const distance = 4.6 + 4.93 * (1 - swirl) - .84 * approach;
    const centre = [shot.axis[0], shot.axis[1] + 165 * release];
    const flow = .18 * (t - 8) + .79 * rise(8.34, 11.34, t) + .24 * rise(15.46, 19.12, t);
    const cosTurn = cos(t * .63), sinTurn = sin(t * .63);
    const move = (v, fish) => {
      const { p, q, layer, d } = fish;
      const angle = 6.24 * v + .62 * sin(v * 4 + t * .84) - .65 * t + layer * 1.87;
      const elev = 2.29 * sin(angle + t * .31) + .3 * sin(t + v * 13);
      const r = radius * (.66 + .23 * sin(2.5 * v - t * .83) + .13 * v + .17 * layer);
      const width = (38 + .156 * r) * (.77 + .46 * sin(v * 4 + t + layer));
      const x = (r + d * width) * cos(angle);
      const y = (r * (.78 - .40 * release) + d * width) * sin(angle)
        + 111 * sin(t + v * 6 + q * .54) + 48 * cos(p) + 22 * cos(v * 12 + t * 1.73 + p);
      const z = elev - 1.6 * layer - .4 - .54 * d + .51 * sin(p);
      const zoom = 4.69 / Math.max(.83, distance - z);
      const wobble = sin(p + t * 2.09);
      const sx = centre[0] + zoom * (x * yaw - y * tilt + 12 * wobble + 33 * cosTurn);
      const sy = centre[1] + zoom * (x * tilt + y * yaw + 17 * sinTurn);
      const limit = 381 + 64 * q + 25 * sin(.0045 * sx + t);
      // 揭露山城後，魚群開始沿水面游。接近海面時逐漸轉向，保留前景的視差。
      const k = Math.max(0, limit + 139 - sy);
      const height = sy + rise(10.8, 12.2, t) * k * k / (k + 138);
      const px = lerp(-186, 2196 - 1221 * narrow, v) + 44 * cos(p);
      const py = lerp(826, 156 + 207 * narrow, v) + (112 - 91 * narrow) * sin(14 * v + t) +
        (d * 139 + 81 * sin(p) - 52 * layer) * (1 - .91 * narrow);
      return { x: lerp(sx, px, stream), y: lerp(height, py, stream), z: lerp(z, 1.14 - layer, stream),
        zoom: lerp(zoom, (.61 + .67 * q) * (1 - .94 * narrow), stream) };
    };
    ctx.save();
    const stride = stage.detail ? 1 : 2;
    for (let i = 0; i < members.length; i += stride) {
      const fish = members[i];
      const { s, p, q, d, layer, hue } = fish;
      const v = wrap(s + flow + .011 * sin(p + t), 1);
      const { x, y, zoom, z } = move(v, fish);
      if (x < -200 || y < -200 || x > 2120 || y > 1280) continue;
      if ((z > .73 && t > 8.38) !== near) continue;
      const k = gain * Math.min(1, v * 12, (1 - v) * 8) *
        rise(7.76 + 1.42 * s, 8.54 + 1.41 * s, t) * (.78 + .22 * sin(v * 3 + p + t * .72));
      if (k < .02) continue;
      const head = move(v + .007, fish);
      const angle = atan2(head.y - y, head.x - x);
      const size = (.082 + .35 * fish.size) * scale * zoom / (1 + .4 * layer);
      const r = 1.17 * size;
      const sparkle = (1 + cos(p + 4 * t)) * .48;
      const avoid = near ? lerp(rise(92, 324, hypot(x - shot.x, y - shot.y)), .81, stream) : 1;
      const dist = clamp(zoom * 1.5, .48, 1);
      ctx.globalAlpha = clamp(k * dist * avoid * 1.39);
      if (size < .079 || i % 4 === 1 || (i % 6 === 0 && q < .5)) {
        const radius = (6 + 85 * size) * (.71 + .55 * sparkle);
        ctx.drawImage(pin, x - radius, y - radius, radius * 2, radius * 2);
        continue;
      }
      const phase = Math.round(3 + 3 * sin(p + t * (5.22 + 1.21 * q)));
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(angle);
      ctx.scale(r * (1 + .14 * d), r);
      ctx.globalAlpha *= Math.min(1, .89 + .24 * sparkle);
      ctx.drawImage(sprites[hue][phase], -120, -64);
      if (size > .18 && sparkle > .59) {
        ctx.globalAlpha *= .54 * sparkle;
        ctx.drawImage(pin, -68, -92, 186, 186);
      }
      ctx.restore();
    }
    ctx.restore();
  }

  function light(ctx, t, shot) {
    if (t <= 7.52 || !stage.show('lights')) return;
    const a = pulse(7.54, 8.29, 10.92, 13.73, t);
    const [x, y] = shot.axis;
    ctx.save();
    const intensity = .88 * a;
    ctx.globalCompositeOperation = 'lighter';
    halo(ctx, x, y - 20, 588, '#167fa4', intensity);
    halo(ctx, x, y - 65, 296, '#43d3bc', .66 * intensity);
    ctx.translate(x, y);
    ctx.rotate(shot.roll * .83 + .27);
    for (let i = 0; i < 96; i++) {
      const k = members[i], seed = k.s * TAU;
      const at = seed + sin(k.q + .6 * t) * .15;
      const d = 710 + k.q * 646;
      const w = .03 + k.size * .11;
      const ax = d * cos(at), ay = d * sin(at);
      const beam = palette(ctx.createLinearGradient(0, 0, ax, ay),
        '#ffefacbf', [.2, '#87dfd4b3'], [.65, '#28c2dc5d'], '#007aae00');
      ctx.globalAlpha = intensity * (.021 + .064 * (.5 + .5 * cos(t * 2.15 + k.p)));
      ctx.beginPath();
      ctx.moveTo(seed, 6);
      ctx.lineTo(ax, ay);
      ctx.lineTo(d * cos(at + w), d * sin(at + w));
      ctx.fillStyle = beam;
      ctx.fill();
    }
    ctx.restore();
  }
  return { shoal, light };
}
