// 淺池。池壁、殘留水線和池底供旱季與雨後兩個鏡頭共用。
import { TAU, createPRNG, rise, pulse, wrap, lerp, canvas, palette, wash, pen, path, group, oval, halo,
  finish, dew, soft } from './art.js?v=55483027284a';
import { fish } from './fish.js?v=55483027284a';
import { causticLight, crown, motes, ring, rain, ripples } from './rain.js?v=55483027284a';
import { globe } from './spray.js?v=55483027284a';
import { createTide, makeSky } from './tide.js?v=55483027284a';

const { PI, sin, cos, exp, sqrt, abs } = Math;
const gulps = [26.39, 27.98, 29.23, 30.31, 31.21], knocks = [27.32, 28.91, 30.64, 31.72];

function pebble(c, rand, x, y, w, h, tilt, cool) {
  group(c, x, y, tilt, w, h, () => {
    oval(c, '#0d1a1d77', -.12, .19, 1.26, 1.11);
    oval(c, '#12161c94', -.046, .12, 1.1, .97);
    const edge = new Path2D();
    for (let i = 0; i < 12; i++) {
      const r = .87 + rand() * .195, a = TAU * i / 12;
      edge.lineTo(r * cos(a), r * sin(a));
    }
    edge.closePath();
    c.clip(edge);
    const clay = cool ? ['#a7b997', '#537575', '#2e4954', '#0f293e'] : ['#d5b47d', '#9e7757', '#534335', '#402d2b'];
    c.fillStyle = wash(c, -1, .87, ...clay); c.fillRect(-1.1, -1.1, 2.2, 2.2);
    path(c, 'M-1 -1L-.03 -.18L.78 -.37L1 -1Z', '#fffab239');
    path(c, 'M-.5 -1L-.32 -.36L-.91 .38L-1.1 -.91Z', '#1c263638');
    path(c, 'M-.91 .43L-.25 .09L.194 .79L.61 .33L1 .74L1 1H-1Z', '#02193736');
    for (let i = 0; i < Math.min(246, w * 1.8); i++) {
      oval(c, i % 2 ? '#fcf8b54d' : '#0a283950', rand() * 2 - 1, rand() * 2 - 1, .009 + .027 * rand(), .013);
    }
  });
}

function weeds(c, t, x, y, s, dark = false) {
  group(c, x, y, 0, s, s, () => {
    for (let i = 0; i < 9; i++) {
      const sway = 24 * sin(t * 1.68 + i * .15 + x), h = 127 + 212 * wrap(i * .711 + x * .13);
      group(c, i * 19, 0, i * .15 - .71 + sway * .0037, 1, 1, () => {
        const reed = new Path2D();
        reed.moveTo(0, 0); reed.bezierCurveTo(-66, -h * .41, -21 + sway, -h * .78, 12 + sway, -h);
        reed.bezierCurveTo(8 + sway, -h * .64, 68, -.36 * h, 0, 0);
        path(c, reed, dark ? wash(c, -h, 0, '#186362', '#052c41', '#0b192d')
          : wash(c, -h, 0, i % 2 ? '#9cb854' : '#6bb370', '#08726a', '#064254'));
        const vein = new Path2D();
        vein.moveTo(0, 0); vein.quadraticCurveTo(-6, -h * .43, 7 + sway, -.93 * h);
        path(c, vein, null, dark ? '#458789' : '#e0db71a6', 2.3);
      });
    }
  });
}

function pondFloor() {
  const rand = createPRNG(2643), img = canvas(2360, 1350), c = img.getContext('2d');
  c.translate(220, 110);
  for (let i = 0; i < 60; i++) {
    const x = rand() * 2620 - 320;
    const y = rand() * 436 + 727, w = 48 + 173 * rand();
    pebble(c, rand, x, y, w, w * (.53 + .42 * rand()), (rand() - .5) * .71, true);
  }
  return soft(img, 4.1);
}

function waterline(c, t, height, boost = 0) {
  const level = x => height + 6.4 * sin(.009 * x - t * 1.64) + 3.15 * sin(.032 * x + t * 3.48)
    + .85 * sin(x * .121 + t * 6.72) + boost * 32 * sin(.022 * x - t * 9.45) * exp(-(((x - 1168) / 469) ** 2));
  const shore = new Path2D();
  for (let i = -12; i <= 1932; i += 6) shore.lineTo(i, level(i));
  // 曲線與填色遮罩分開，水線在空氣與池水間只有一條。
  const mask = new Path2D(shore);
  mask.lineTo(1930, 1100); mask.lineTo(-10, 1100); mask.closePath();
  return { level, mask, shore };
}

function beams(c, t, strength, high = false) {
  c.save();
  c.globalCompositeOperation = 'screen'; c.globalAlpha *= strength;
  for (let k = 0; k < 27; k++) {
    const x = 956 + 1164 * cos(k * 444.62) + 147 * cos(t * .83 + k * .59);
    const base = x + (x - 1492) * .82 + 45 * sin(k * .57 + t * 1.07);
    const w = 12 + 212 * wrap(k * .429) ** 2;
    const y = high ? 0 : 64;
    const ray = new Path2D();
    ray.moveTo(x - .56 * w, y); ray.lineTo(x + w, y);
    ray.lineTo(base + w * 2.5, 1080); ray.lineTo(base - w, 1080); ray.closePath();
    path(c, ray, wash(c, y, 1050, k % 2 ? '#ffe9b321' : '#acfef31c', '#71ffce0d', '#83cce600'));
  }
  c.restore();
}

function bubbleColumn(c, t, stage, events, x, y, size = 1) {
  if (!stage.show('particles')) return;
  const sprite = stage.once('globe', globe);
  for (const at of events) for (let i = 0; i < 13; i++) {
    const dt = (t - at - i * .016) * (1 + .25 * cos(at * 61.3 + i * 849.43));
    if (dt < 0 || dt > 1.26) continue;
    const dx = (75 + 156 * sin(i * 1.73)) * dt + 41 * sin(i * 127.42 + 9 * dt);
    const dy = dt * (345 + 256 * dt);
    const r = size * (i ? 5 + 17 * wrap(i * .5776) : 39) * pulse(0, .064, .87, 1.21, dt);
    c.drawImage(sprite, x + dx - r, y - dy - r, 2 * r, 2 * r);
  }
}

function below(c, t, stage, free) {
  const move = free ? rise(161.6, 168.94, t) : rise(26, 32.13, t);
  const surge = free ? .5 * (1 + sin((t - 162.65) * 3.67)) : Math.max(...knocks.map(at =>
    pulse(at - .22, at - .01, at, at + .31, t)));
  const gasp = free ? 0 : Math.max(...gulps.map(at => pulse(at - .21, at - .046, at + .056, at + .29, t)));
  const face = free ? .24 : .31;
  const yTop = free ? -155 : 154 - 38 * move;
  const { shore, mask } = waterline(c, t, yTop, .19 * gasp);
  c.fillStyle = wash(c, 0, 206, '#ef9b53', '#fff8ad', '#b9ffd8'); c.fillRect(0, 0, 1920, 1080);
  c.save();
  c.clip(mask);
  c.fillStyle = free ? wash(c, 0, 1080, '#5ce7c8', '#178592', '#075471', '#0a2649')
    : wash(c, 131, 1071, '#ffde85', '#7fae82', '#28747e', '#153c51');
  c.fillRect(0, 0, 1920, 1080);
  if (stage.show('city')) {
    for (let i = 0; i < 5; i++) weeds(c, t, i * 545 - 76 - 174 * move, 1070, 1.18 + .29 * sin(i));
    c.drawImage(stage.once('floor', pondFloor), -134 - 156 * move, free ? 96 : -26);
    if (!free) {
      const rand = createPRNG(3157);
      pebble(c, rand, 82 - move * 279, 1094, 708, 363, -.19, true);
      pebble(c, rand, 1766 - move * 29, 952, 317, 245, .42, true);
    }
  }
  if (stage.show('water')) causticLight(c, t, stage, free ? .29 : .25, .81);
  if (stage.show('lights')) {
    halo(c, 1540, 172, 935, free ? '#a1ffce' : '#fff6b7', .57);
    beams(c, t, 1.18, free);
  }
  c.save();
  c.translate(0, yTop + 19); c.scale(1, .21);
  if (stage.show('water')) causticLight(c, t, stage, .78);
  c.restore();
  if (free && stage.show('model')) {
    const shadow = stage.hero(.84 * t, { stroke: .72, flap: .43 * pulse(165.38, 165.94, 166.04, 166.47, t) });
    const x = lerp(-1089, 2999, (t - 162.08) / 6.46);
    stage.point([.12, -5.61, 5.27]);
    stage.place(shadow, x, 309 + 53 * sin(t * 1.67));
    shadow.scale.setScalar(1.045); shadow.rotation.set(-.62, -.06, .17 * cos(2.83 * t));
    const ink = stage.buffer('silhouette', .48);
    stage.draw(ink);
    ink.globalCompositeOperation = 'source-in'; ink.fillStyle = '#062542'; ink.fillRect(0, 0, 1920, 1080);
    ink.globalCompositeOperation = 'source-over';
    c.save(); c.globalAlpha = .59; c.filter = 'blur(5px)'; c.drawImage(ink.canvas, 0, 0, 1920, 1080); c.restore();
    shadow.visible = false;
  }
  // 由開口呼吸逐漸加速。每一次魚尾打到石頭，帶起另一層細泡。
  stage.point([1.74 + .69 * move, .41 + .69 * move, free ? 8.38 + 1.28 * move : 5.64 + .63 * move],
    [0, 0, 0], free ? 35 : 34 - 2.7 * move, free ? .072 * sin(2.17 * t) : -.079 * move);
  stage.lights({ key: 0xffdeac, rim: 0xffe7ad, fill: 0xa7effd, power: [2.06, 1.21, 4.27, .49],
    from: [-2, 4, 5], edge: [4, 4, -4], exposure: 1.09 });
  const front = fish(stage);
  const body = front.swim(t, { power: free ? 1.21 : .42 + .54 * surge, gape: .085 + .83 * gasp, look: face + .64 * gasp });
  body.scale.setScalar(free ? 1.13 : 1.18);
  body.rotation.set(-.09 + .117 * sin(2.62 * t), free ? .15 * cos(2.1 * t) : -.48 + .17 * surge - .22 * gasp,
    free ? -.04 + .267 * sin(2.06 * t) : .42 + .124 * move + .182 * gasp + .078 * surge, 'ZYX');
  if (free) {
    stage.place(body, 575 + move * 839 + 41 * sin(t * 2.86), 668 + 66 * sin(t * 2.07));
    for (let i = 1; i < 3; i++) {
      const other = fish(stage, i).swim(t + .34 * i, { power: 1.04 });
      other.scale.setScalar(.65 + .17 * cos(i));
      other.rotation.set(-.16, -.37, .27 * sin(2.04 * t + i));
      stage.place(other, -106 - 331 * i + move * 1674, 206 + i * 199 + 61 * sin(t * 3.08 + i), 10.74 + i);
    }
  } else {
    stage.anchor(body, front.lips, [0, 0, .036], 1274 + 82 * move + 51 * cos(t * 2.54),
      yTop + 197 + 31 * sin(t * 4) - 63 * gasp + 62 * surge);
  }
  stage.draw(c);
  if (stage.show('lights')) {
    c.save(); c.globalCompositeOperation = 'screen';
    halo(c, 1273, 259, 479, '#ffd68a', free ? .05 : .24);
    beams(c, t, .42, free);
    c.restore();
  }
  if (stage.show('particles')) {
    motes(c, t, stage.detail ? 191 : 93, free ? 2.5 : .61, free ? '#cbfff5' : '#fffbc9');
    if (!free) {
      bubbleColumn(c, t, stage, knocks, 441 - 151 * move, 835, 1.04);
      const [x, y] = stage.project(front.lips, 0, 0, .053);
      bubbleColumn(c, t, stage, gulps, x, y, 1.46);
    } else bubbleColumn(c, t, stage, [162.39, 164.57, 165.69, 167.43], 1517 - 853 * move, 1099, 1.63);
  }
  if (stage.show('city')) {
    weeds(c, t, -91 - 277 * move, 1201, 1.82, true);
    weeds(c, t, 1893 + 268 * (1 - move), 1194, 1.93, true);
  }
  c.restore();
  if (!free) {
    if (stage.show('water')) {
      path(c, shore, null, '#e6da8fab', 27);
      path(c, shore, null, '#ffffcd', 8);
    }
    halo(c, 1421, 73, 489, '#ffe999', .37);
  }
  finish(c, stage, .94);
}

export function pond(c, t, stage, id) {
  if (id === 'drought' || id === 'fill') basin(c, t, stage, id === 'fill');
  else if (id === 'gasp' || id === 'free') below(c, t, stage, id === 'free');
  else if (id === 'meet') meet(c, t, stage);
  else reflection(c, t, stage);
}

function shorePath(level, t, scale = 1) {
  const p = new Path2D();
  for (let i = 0; i <= 256; i++) {
    const a = TAU * i / 256;
    const bank = 1 + (1 - level) * (.087 * sin(4 * a + 1) + .052 * sin(7 * a + .41) + .03 * cos(17 * a));
    const wave = 3.26 * sin(13 * a - 3.73 * t) + 2.1 * sin(22 * a + t * 2.64);
    p.lineTo(960 + scale * (bank * (327 + 498 * level) + wave) * cos(a),
      539 + scale * (bank * (174 + 309 * level) + wave) * sin(a));
  }
  p.closePath();
  return p;
}

function masonry() {
  const img = canvas(2220, 1290), c = img.getContext('2d');
  const rand = createPRNG(61132);
  c.translate(150, 105);
  c.fillStyle = wash(c, 0, 1080, '#412a2a', '#313439', '#332f2f');
  c.fillRect(-150, -105, 2220, 1290);
  for (let j = 0; j < 18; j++) for (let i = 0; i < 19; i++) {
    const x = i * 134 + (j % 2) * 67 - 258, y = j * 78 - 145;
    c.fillStyle = ['#a96239', '#ae663a', '#825138', '#7c4030'][Math.floor(rand() * 4)];
    c.fillRect(x, y, 128, 73);
    pen(c, '#efb568', 3, x + 1, y + 71, x + 1, y + 2, x + 126, y + 2);
  }
  oval(c, '#1d2027a9', 930, 568, 986, 612);
  oval(c, '#17323d', 960, 540, 969, 598);
  for (let i = 0; i < 84; i++) {
    const a = TAU * (i + .5) / 84;
    const p = new Path2D();
    for (const [d, inner] of [[-.034, 0], [.034, 0], [.034, 1], [-.034, 1]]) {
      p.lineTo(960 + cos(a + d) * (954 - inner * 103), 540 + sin(a + d) * (588 - inner * 85));
    }
    p.closePath();
    path(c, p, ['#376668', '#244a5c', '#487573', '#23656b'][i % 4], '#f7c783', 4.4);
    group(c, 960 + cos(a) * 902, 540 + sin(a) * 548, a, 1, 1, () => {
      pen(c, '#f1c07e', 3, -29, 0, 0, -15, 30, 0, 0, 15, -29, 0);
      oval(c, '#ffe7a9', 0, 0, 6);
    });
  }
  oval(c, '#142b39', 960, 540, 848, 499);
  oval(c, '#56685b', 960, 552, 829, 471);
  oval(c, '#2f423f', 960, 562, 821, 449);
  const earth = palette(c.createRadialGradient(864, 441, 36, 936, 483, 858), '#c19159', '#deae65', '#c2864b', '#522f23');
  oval(c, earth, 960, 572, 809, 425);
  c.save();
  c.beginPath(); c.ellipse(960, 572, 810, 425, 0, 0, TAU); c.clip();
  // 每條乾裂紋分支，再由細小的碎石和葉屑打破規律。
  function crack(x, y, angle, thick, n) {
    while (n-- > 0) {
      const len = (9 + rand() * 42) * Math.min(1, .43 + thick * .2);
      angle += (rand() - .5) * 1.29;
      const dx = x + len * cos(angle), dy = y + len * sin(angle);
      pen(c, '#ffe3a372', thick * 1.31, x, y + 2, dx, dy + 2);
      pen(c, '#592f26ab', thick, x, y, dx, dy);
      if (thick > 2 && rand() < .24) crack(dx, dy, angle + (rand() < .5 ? -1 : 1) * 1.21, thick * .44, 7);
      x = dx; y = dy; thick *= .964;
    }
  }
  for (let i = 0; i < 96; i++) {
    const a = rand() * TAU, radius = .39 + rand() * .69;
    crack(960 + 816 * radius * cos(a), 546 + 424 * radius * sin(a), a + PI * rand(), 1 + rand() * 5.2, 8 + Math.floor(rand() * 9));
  }
  for (let i = 0; i < 1354; i++) {
    const x = 128 + rand() * 1668, y = 117 + rand() * 872;
    oval(c, rand() < .5 ? '#fff4b85c' : '#601d133b', x, y, 1 + rand() ** 3 * 9, .78 + rand() * 3, .42);
  }
  for (let i = 0; i < 10; i++) path(c, shorePath(i * .096, 0), null, '#90572f43', 9);
  for (let i = 0; i < 615; i++) {
    const a = i * .623174, r = .958 - rand() ** 3 * .33;
    const w = 3 + 47 * rand() ** 3;
    pebble(c, rand, 960 + r * 798 * cos(a), 557 + r * 469 * sin(a), w, w * (.5 + rand() * .31), rand() * 1.61, i % 3);
  }
  for (const [x, y, w] of [[450, 710, 122], [607, 771, 88], [489, 813, 54], [1378, 277, 102], [1456, 334, 79]]) {
    pebble(c, rand, x, y, w, w * .72, rand() * 2, true);
  }
  c.restore();
  // 水泥池邊潮濕的苔點和陰影。
  for (let i = 0; i < 1688; i++) {
    const a = rand() * TAU, off = 33 * rand() + 15 * sin(a * 16.2);
    oval(c, i % 2 ? '#4780597d' : '#b2a13d87', 960 + (803 + off) * cos(a), 539 + (453 + off) * sin(a), rand() * 13, rand() * 8, a);
  }
  for (let i = 0; i < 54014; i++) {
    c.fillStyle = i % 3 ? '#4a251929' : '#ffdd8734';
    c.fillRect(rand() * 2220 - 150, rand() * 1290 - 105, rand() * 7, .69 + rand() * 3.8);
  }
  return img;
}

function lily(c, x, y, r, a, dead = false) {
  group(c, x, y, a, r, r * .89, () => {
    oval(c, '#142b2882', -.029, .096, 1.044, 1.01);
    const leaf = new Path2D();
    leaf.moveTo(-.14, .06); leaf.arc(0, 0, 1, .27, TAU - .23); leaf.closePath();
    path(c, leaf, dead ? wash(c, -1, 1, '#be8e34', '#91461f', '#66392c') : wash(c, -1, 1, '#a0be50', '#457946', '#0a5542'),
      dead ? '#f6af4b' : '#dec962', .021);
    for (let i = 1; i < 16; i++) {
      const theta = i * TAU / 16;
      pen(c, '#fde28e55', .014, -.14, .06, .85 * cos(theta), .85 * sin(theta));
    }
    oval(c, '#faf0a8', -.14, .06, .046);
    if (!dead) {
      oval(c, '#18584d8b', -.29, -.39, .156);
      dew(c, -.26, -.43, .14, .93);
    }
  });
}

function spout(c, t, empty) {
  group(c, 421 + empty * 4.1 * sin(t * 81), 329, .541, 1, 1, () => {
    oval(c, '#1729387a', -293, 103, 431, 91);
    c.fillStyle = wash(c, -78, 78, '#372c25', '#e8aa5a', '#7e4531', '#255351', '#252431');
    c.fillRect(-780, -74, 749, 148);
    for (const x of [-351, -324, -311, -166, -155]) {
      c.fillStyle = wash(c, -86, 91, '#593833', '#ffcb73', '#83472e', '#33655b', '#181e24');
      c.fillRect(x, -86, 12, 172);
    }
    oval(c, wash(c, -89, 93, '#8a4935', '#fcc679', '#716248', '#3c2526'), -57, 0, 107, 97);
    oval(c, '#164445', -41, 0, 78, 88);
    oval(c, '#110f19', -29, 1, 66, 70);
    oval(c, '#d8a551', -37, 1, 72, 82, 0, 6);
    oval(c, '#71b4a2', -37, 1, 78, 89, 0, 2.4);
    for (let j = 0; j < 6; j++) {
      const a = j * TAU / 6;
      oval(c, '#44302a', -73 + 78 * cos(a), 84 * sin(a), 11);
      oval(c, '#e7bb70', -70 + 79 * cos(a), 85 * sin(a), 6);
    }
  });
}

function basin(c, t, stage, full) {
  const refill = rise(155.19, 161.21, t);
  const strength = full ? 0 : 1 - rise(20.29, 24.6, t);
  const focus = full ? 1 - rise(155, 160.68, t) : 1 - rise(20.48, 25.76, t);
  const level = full ? refill : .45 * strength;
  const zoom = 1.031 + .49 * focus;
  const x = full ? 960 : 960 - 277 * focus, y = full ? 539 : 539 - 123 * focus;
  c.save();
  c.translate(960, 540); c.scale(zoom, zoom); c.translate(-x, -y);
  if (stage.show('city')) {
    c.drawImage(stage.once('basin', masonry), -150, -105);
    for (const [x, y, r, a] of [[1434, 653, 68, -.71], [1511, 691, 51, .51], [518, 417, 89, .93],
      [398, 584, 46, .81], [1307, 293, 61, -1.28]]) lily(c, x, y, r, a, true);
  }
  const shoreline = shorePath(level, t);
  c.save();
  if (stage.show('water')) {
    path(c, shoreline, '#073e43b9', '#4e412485', 29 - 9 * level);
    path(c, shoreline, wash(c, 187, 883, '#219a9894', '#065867a9', '#03274586'), '#66cbbe', 7);
  }
  c.clip(shoreline);
  if (stage.show('water')) {
    halo(c, 937, 371, 541, '#ffce57', .32 - .17 * level);
    causticLight(c, t, stage, .47, 1.17);
  }
  stage.point([0, 10.7, .21], [0, 0, 0], 37.3);
  stage.lights({ key: 0xffecb3, rim: 0xffd598, power: [2.09, 1.48, 3.17, .49] });
  for (let i = 0; i < 3; i++) {
    const f = fish(stage, i);
    const a = i * TAU / 3 + (t - (full ? 155 : 26)) * (full ? .99 : .73) + .13 * sin(t * 2.4 + i);
    const r = 151 + 353 * level + 39 * cos(2.1 * i + t * 2.78);
    const cx = 960 + r * cos(a), cy = 537 + .52 * r * sin(a);
    const body = f.swim(t + .43 * i, { power: .71 + .52 * level, gape: .31 + .18 * cos(4 * t + i) });
    const s = .321 + .013 * cos(i * 3.1) + .098 * level;
    body.scale.setScalar(s);
    const yaw = Math.atan2(-.52 * cos(a), -sin(a));
    body.rotation.set(.16, yaw, -.12 + .23 * sin(3.37 * t + i), 'YXZ');
    stage.place(body, cx, cy);
    if (stage.show('model')) oval(c, '#0d293c74', cx - 27, cy + 24, 103 * s / .37, 37 * s / .37, -yaw);
  }
  stage.draw(c);
  if (stage.show('water')) {
    c.save();
    c.globalAlpha = .43; c.globalCompositeOperation = 'screen';
    c.fillStyle = wash(c, 158, 891, '#b0ffea77', '#41668168', '#5ee6ef6a'); c.fillRect(0, 0, 1920, 1080);
    for (let i = 0; i < 5; i++) pen(c, '#ffecb950', 51 + 67 * wrap(i * .71), 813 + i * 219, 51, 243 + i * 188, 1061);
    c.restore();
    if (full) ripples(c, t, stage.detail ? 84 : 46, 117, 53, 1688, 939, .83, 1.22);
    else for (const at of [20.56, 21.21, 21.69, 22.46, 23.63, 24.35]) {
      const dt = t - at;
      ring(c, 568 + 139 * (1 - strength), 421, 406 * dt, .68, pulse(0, .022, .31, 1.34, dt), 1.15);
    }
  }
  c.restore();
  if (stage.show('water')) {
    path(c, shoreline, null, '#c4fff1b6', 3.5);
    for (let j = 0; j < 4; j++) {
      const a = .83 * j + .194 + .07 * sin(t * 2.13 + j);
      lily(c, 960 + (267 + 414 * level) * cos(a), 539 + (135 + 217 * level) * sin(a),
        34 + 16 * sin(j * 6.68), a + .44 * sin(t * .92 + j), !full);
    }
  }
  if (stage.show('city')) spout(c, t, strength);
  if (!full && stage.show('water')) {
    const x = 438, y = 339;
    for (let i = 0; i < 19; i++) {
      const dt = wrap(t * 2.87 + i * .6115), r = (1 - rise(20.45, 22.66, t)) * .74;
      if (r > 0) dew(c, x + dt * (116 + 61 * cos(i)), y + 24 * cos(i) + 116 * dt * dt, r * (3 + 4 * cos(i) ** 2), 1.14);
    }
    for (const at of [20.56, 21.21, 21.69, 22.46, 23.63, 24.35]) {
      const dt = t - at;
      if (dt >= -.31 && dt < 0) {
        const p = rise(-.31, 0, dt);
        dew(c, x + p * (139 + 139 * (1 - strength)), y + p * p * 85, at === 21.69 ? 27 : 13, 1);
      }
      crown(c, 577 + 139 * (1 - strength), 424, dt, .82);
    }
  }
  c.restore();
  if (full) {
    c.fillStyle = '#19648a33'; c.fillRect(0, 0, 1920, 1080);
    if (stage.show('particles')) rain(c, t, .79, stage.detail, .69);
  } else {
    if (stage.show('lights')) {
      halo(c, 1454, 130, 1263, '#ffd58d', .23);
      beams(c, t, .22, true);
    }
  }
  finish(c, stage, .94);
}

// 池外看出去的騎樓，左右深色木柱形成一扇取景窗。看天時逐漸把屋脊移出畫面。
function arcade(c, t, stage, dy) {
  if (!stage.show('city')) return;
  const sky = stage.once('sky', () => makeSky(createPRNG(902174)));
  c.save();
  c.translate(0, dy);
  c.drawImage(sky, -201, -332);
  group(c, 933 - 12 * (t - 36), 554, 0, 1.08, 1.08, () => stage.city(c, t - 32));
  halo(c, 1280, 412, 967, '#fff098', .29);
  for (const x of [-103, 1743]) {
    const g = palette(c.createLinearGradient(x, 0, x + 232, 0), '#13182b', '#3b1f28', '#773323', '#ba5b32', '#4b2330');
    c.fillStyle = g; c.fillRect(x, -1337, 232, 2223);
    for (const h of [35, 48, 312, 491, 504]) {
      pen(c, '#7a4330', 26, x - 5, h, x + 237, h);
      pen(c, '#efa736', 4, x - 5, h - 6, x + 237, h - 6);
      pen(c, '#321a2e', 6, x - 5, h + 11, x + 237, h + 11);
    }
  }
  for (let i = 0; i < 20; i++) {
    const x = i * 102 - 21;
    c.fillStyle = wash(c, 533, 731, '#cbb884', '#688079', '#265863', '#1e3552');
    c.fillRect(x, 534, 103, 198);
    pen(c, '#154558', 3, x, 545, x, 704);
    pen(c, '#ffdf97ac', 2.4, x + 4, 548, x + 4, 714);
    for (const y of [569, 593, 617, 641]) {
      path(c, 'M' + x + ' ' + y + 'q25 -24 51 0t51 0', null, '#ffd19699', 2.4);
    }
  }
  c.fillStyle = wash(c, 0, 512, '#0c385100', '#10354a32'); c.fillRect(0, -541, 1920, 1110);
  c.restore();
}

function meet(c, t, stage) {
  const lean = rise(32.02, 35.4, t);
  const leap = pulse(34.77, 35.56, 35.62, 36.36, t);
  const recoil = pulse(35.73, 36.095, 36.28, 37.85, t);
  const wave = pulse(35.37, 35.57, 35.66, 37.41, t);
  const h = 611 + .87 * sin(t * 2.95);
  const { mask, shore } = waterline(c, t, h, wave);
  arcade(c, t, stage, -34);
  if (stage.show('lights')) halo(c, 1423, 177, 801, '#ffe7a2', .42);
  stage.point([1.03 - 2.67 * lean, 1.29, 9.67 + .86 * recoil], [0, 0, 0], 35 + 2 * (1 - lean));
  const blink = pulse(32.66, 32.78, 32.82, 32.98, t) + pulse(35.76, 35.89, 36.31, 36.59, t);
  const whale = stage.hero(t, { stroke: .43, curl: recoil * .83, blink, drop: .172 });
  whale.rotation.set(.11 * sin(2.67 * t) + recoil * .34, -.164 - .131 * lean - .52 * recoil,
    -.191 - .272 * lean + .059 * sin(t * 2.67) + .39 * recoil);
  const eye = stage.whale.eyes[0];
  stage.anchor(whale, eye, [0, 0, .119], 509 + 238 * lean - 182 * recoil,
    262 + 136 * lean + 31 * sin(3.096 * t) - 205 * recoil);
  const hc = stage.buffer('whale');
  stage.draw(hc);
  c.drawImage(hc.canvas, 0, 0, 1920, 1080);
  whale.visible = false;
  const turn = rise(37.09, 39.16, t);
  const gold = fish(stage);
  const body = gold.swim(t, { power: .49 + .51 * leap, gape: .22 + .72 * leap + .17 * sin(6.38 * t), look: .81 });
  body.scale.setScalar(1.39 - .087 * recoil);
  body.rotation.set(.19 * sin(2.17 * t), -PI + .41 - .21 * leap + .38 * turn, -.48 - .181 * leap + 1.11 * turn, 'ZYX');
  const bubbleX = 1375 - 238 * lean - 67 * leap + 39 * sin(2.5 * t), bubbleY = 733 - 74 * lean - 152 * leap + 32 * sin(4.21 * t) + 399 * rise(38.22, 39.17, t);
  stage.anchor(body, gold.lips, [0, 0, .025], bubbleX, bubbleY);
  const fc = stage.buffer('fish');
  stage.draw(fc);
  c.save();
  c.clip(mask);
  c.fillStyle = wash(c, h, 1117, '#8ac9ac', '#327e87', '#104f6d', '#0b2f4e');
  c.fillRect(0, 446, 1920, 686);
  if (stage.show('water')) {
    c.save();
    c.translate(0, 2 * h); c.scale(1, -1);
    c.globalAlpha = .31;
    c.drawImage(hc.canvas, 0, 0, 1920, 1080);
    c.restore();
    causticLight(c, t, stage, .38, .76);
    beams(c, t, .91, true);
  }
  if (stage.show('particles')) {
    motes(c, t, stage.detail ? 127 : 67);
    bubbleColumn(c, t, stage, [34.36, 35.73, 37.07], bubbleX, bubbleY + 135, .87);
  }
  if (stage.show('city')) weeds(c, t, 94, 1131, 1.21, true);
  c.restore();
  c.drawImage(fc.canvas, 0, 0, 1920, 1080);
  if (stage.show('water')) {
    c.save(); c.clip(mask);
    c.fillStyle = wash(c, 590, 1120, '#5cd5c571', '#107a8d10', '#092f5379'); c.fillRect(0, 528, 1920, 604);
    path(c, shore, null, '#bafdd7', 18);
    c.restore();
    path(c, shore, null, '#f5fff2', 5);
    for (const at of [34.36, 35.49, 35.63, 36.01, 37.07]) {
      const dt = t - at, powerful = at > 35 && at < 36.1;
      ring(c, 1157, h, (powerful ? 607 : 247) * dt, .14, pulse(0, .021, .25, 1.43, dt), 2.4);
      if (powerful) crown(c, 1171, h, dt, 2.67, '#f8fff2', 44);
    }
    const dt = (t - 35.55) / .68;
    if (dt >= 0 && dt < 1) {
      dew(c, 1105 - 451 * dt, h - 289 * sin(dt * PI), 27, 1.17);
      dew(c, 1116 - 339 * dt, h - 249 * sin(dt * PI), 11, 1.09);
    }
  }
  if (stage.show('city')) weeds(c, t, 1837, 1151, 1.22, true);
  finish(c, stage);
}

function reflection(c, t, stage) {
  const wave = rise(39, 40.76, t);
  const look = rise(41.59, 44.53, t);
  const y = 357 + 814 * look;
  const { mask, shore } = waterline(c, t, y);
  arcade(c, t, stage, y - 592);
  if (look > .03) {
    const real = stage.buffer('distant');
    const sea = stage.once('tide', () => createTide(stage));
    sea.drawBackground(real, 1.78 + look, { sea: -595 + 303 * look, town: 473 + 307 * (1 - look), roll: -.13 * (1 - look) }, stage.city);
    c.save();
    c.globalAlpha = rise(.03, .78, look);
    c.drawImage(real.canvas, 0, 0, 1920, 1080);
    c.restore();
  }
  c.save();
  c.clip(mask);
  c.fillStyle = wash(c, y, y + 720, '#137580', '#064469', '#051f39');
  c.fillRect(0, 300, 1920, 821);
  if (stage.show('water')) {
    causticLight(c, t, stage, .28, .62);
    const inner = stage.buffer('reflection');
    const sea = stage.once('tide', () => createTide(stage));
    sea.drawBackground(inner, .28 + .44 * (t - 39), { sea: -216, town: 149, roll: -.043 }, stage.city);
    const cx = 1057 - 73 * wave, cy = y + 348, radius = 914 * wave;
    const mirror = stage.buffer('mirror');
    const n = stage.detail ? 128 : 72;
    for (let i = 0; i < n; i++) {
      const u = i / n;
      const dx = (19 * sin(49 * u + 6 * t) + 17 * sin(u * 69 + 6 * t)) * (1.22 - .83 * wave);
      const v = 1 - u + .008 * sin(82 * u + 5 * t);
      const sheet = inner.canvas;
      mirror.drawImage(sheet, 0, sheet.height * v, sheet.width, sheet.height * 1.51 / n,
        dx - 31, y + u * 734, 1982, 734 / n + 1);
    }
    mirror.fillStyle = '#16b4ce29'; mirror.fillRect(0, y, 1920, 810);
    if (radius > 0) {
      mirror.save();
      mirror.translate(cx, cy); mirror.scale(1, .384);
      mirror.globalCompositeOperation = 'destination-in';
      mirror.fillStyle = palette(mirror.createRadialGradient(0, 0, 0, 0, 0, radius),
        '#fff', [.58, '#fffffffa'], [.81, '#ffffffba'], '#ffffff00');
      mirror.fillRect(-1480, -1560, 2960, 3120);
      mirror.restore();
      c.drawImage(mirror.canvas, 0, 0, 1920, 1080);
    }
    ring(c, cx, cy, radius, .364, pulse(39, 39.23, 40.65, 41.7, t) * .75, 1.43);
    for (let i = 0; i < 3; i++) {
      const dt = t - 39 - i * .43;
      ring(c, cx + 87, cy + .69 * sin(t), dt * 395, .31, pulse(0, .08, .26, 1.81, dt), 1.72);
    }
  }
  c.restore();
  if (stage.show('water')) path(c, shore, null, '#cbffd9', 6);
  stage.point([3.69 - 5.83 * look, .61 + .41 * wave, 12.86 - 2.28 * look], [0, 0, 0], 36, -.095 * look);
  const root = stage.hero(t, { stroke: .33, blink: pulse(41.57, 41.69, 41.71, 41.84, t), drop: .16 });
  root.rotation.set(-.09 - .64 * look, -.35 - .14 * look, -.341 + .21 * wave + 1.12 * look, 'ZYX');
  stage.place(root, 527 + 271 * look, 139 + 484 * look + 18 * sin(t * 2.2));
  stage.draw(c);
  finish(c, stage);
}
