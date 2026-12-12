// 《紙鯨》動態分鏡。每秒十二張，以視線、形狀與明暗驗證無聲敘事。
// 鏡次表與正片共用，工作線條與色塊獨立繪製，在沒有 WebGL 的機器也能看。
import { smoothstep as step, createPRNG, lerp, clamp } from '../../engine/core.js';
import { getTheme, drawThemeBackground } from '../../engine/themes.js';
import { shotAt, shots } from './shots.js?v=a2391a5ecd9d';

export const chapters = shots;
const { cos, sin, PI, abs, pow } = Math;
const night = '#142a40', line = '#203548', teal = '#317983', air = '#96c8bf';
const gold = '#ffd284', red = '#d54a35', paper = '#fff0c3', water = '#7bd9d6';
const tau = 2 * PI;

export function setup() {
  const rand = createPRNG(9007);
  const stipple = document.createElement('canvas');
  stipple.width = stipple.height = 256;
  const c = stipple.getContext('2d');
  for (let i = 0; i < 4200; i++) {
    c.fillStyle = i % 2 ? '#fff6bf25' : '#08213e28';
    c.fillRect(256 * rand(), 256 * rand(), 1 + rand() * 3, 1.7);
  }
  const seeds = Array.from({ length: 220 }, () => [rand(), rand(), rand()]);
  return { seeds, stipple, theme: getTheme('cinema-dark') };
}

export function render(c, time, env, state) {
  const { seeds, stipple, theme } = state;
  const t = Math.floor(time * 12 + 1e-6) / 12;
  const shot = shotAt(t);
  const u = (t - shot.start) / (shot.end - shot.start);
  const e = step(0, 1, u);
  const id = shot.id;
  const beat = (a, b) => step(a, b, t);
  const recoil = (a, b, d, f) => beat(a, b) - beat(d, f);
  drawThemeBackground(c, env.width, env.height, theme, time, { intensity: .2 });
  c.lineJoin = c.lineCap = 'round';

  function ink(path, fill, stroke = line, w = 5) {
    const p = typeof path === 'string' ? new Path2D(path) : path;
    if (fill) { c.fillStyle = fill; c.fill(p); }
    if (stroke) { c.strokeStyle = stroke; c.lineWidth = w; c.stroke(p); }
  }
  function oval(x, y, w, h, fill, stroke, weight, angle = 0) {
    const p = new Path2D();
    p.ellipse(x, y, w, h, angle, 0, tau);
    ink(p, fill, stroke, weight);
  }
  function mark(x, y, x2, y2, color, width = 4) {
    c.beginPath(); c.moveTo(x, y); c.lineTo(x2, y2);
    c.strokeStyle = color; c.lineWidth = width; c.stroke();
  }
  function group(x, y, angle, sx, sy, draw) {
    c.save(); c.translate(x, y); c.rotate(angle); c.scale(sx, sy);
    draw();
    c.restore();
  }
  function sky(top, low) {
    const g = c.createLinearGradient(0, 0, 0, 1080);
    g.addColorStop(0, top); g.addColorStop(1, low);
    c.fillStyle = g; c.fillRect(0, 0, 1920, 1080);
  }
  function drop(x, y, r) {
    group(x, y, 0, r / 50, r / 50, () => {
      ink('M0 -80 C-17 -40 -52 -23 -51 2 A51 51 0 1 0 51 2 C51 -24 14 -53 0 -80Z', water, paper, 4);
      oval(-19, -10, 9, 14, paper, null, 0, .52);
    });
  }
  function ring(x, y, d, start, spread, aspect = .22) {
    const z = (t - start) / d;
    if (z <= 0 || z >= 1) return;
    c.save();
    c.globalAlpha *= 1 - z;
    for (let i = 1; i <= 3; i++) oval(x, y, z * spread * i / 3, aspect * z * spread * i / 3, null, paper, 2 + i * 2);
    c.restore();
  }
  function river() {
    ink('M-265 -20 Q-225 -70 -169 -50 T-45 -87 T90 -130', null, teal, 7);
    c.fillStyle = red; c.fillRect(-10, -76, 32, 42);
    mark(-1, -66, -3, -43, paper, 3); mark(11, -67, 12, -44, paper, 3);
  }
  function whale(x, y, k, turn = 0, curl = 0, wing = 1, shade = false) {
    const tail = sin(3.75 * t) * 33 + 106 * curl;
    const base = shade ? line : paper;
    group(x, y, turn, k, abs(k), () => {
      group(-191, -18, -.0037 * tail, 1, 1, () => {
        ink('M-19 -34 L-177 -103 L-129 -31 L-202 4 L-97 14 L6 15', base);
        mark(-29, -19, -133, -33, line);
      });
      const body = new Path2D('M -222 -46 C -44 -29 -72 -133 98 -132 Q252 -132 280 -11 Q282 119 105 116 Q-37 116 -209 -1 Z');
      ink(body, base);
      if (!shade) {
        c.save(); c.clip(body); river();
        ink('M-22 75 L40 -150 L89 -3 L298 -12 L0 150Z', '#bfa67966', '#ba9c66', 2);
        c.restore();
        ink('M167 29 Q201 55 272 13', null, line);
        oval(127, 12, 19, 19 - 16 * curl, night, '#cf883e', 4);
        oval(133, 5, 6, 5, '#fff', null);
      }
      group(-10, 36, -.23 * sin(t * 3.6) - wing * .21, 1, .46 + .56 * wing, () => {
        ink('M48 0 L10 63 L-146 107 L-39 9 Z', base);
        if (!shade) mark(19, 18, -85, 72, teal, 4);
      });
    });
  }
  function fish(x, y, k, turn = 0) {
    group(x, y, turn, k, abs(k), () => {
      group(-57, 0, .34 * sin(t * 6 + x * .003), 1, 1, () => ink('M6 0 Q-32 -51 -79 -48 L-63 -5 L-91 34 Q-36 49 6 0', '#f08339'));
      oval(0, 0, 77, 44, red);
      ink('M-44 -39 Q3 -60 11 9 L-10 42 L-45 30 Q-14 11 -44 -39', gold, null);
      oval(47, -10, 11, 11, line, paper);
      oval(75, 6, 7, 9 + sin(t * 6) * 4, line, gold, 3);
    });
  }
  function umbrella(x, y, size, angle, down = false) {
    group(x, y, angle, size, down ? -size : size, () => {
      mark(0, -165, 0, 440, line, 15);
      ink('M-587 73 Q-261 -35 0 -142 Q329 -12 587 73 Q420 42 321 83 Q160 44 0 86 Q-145 45 -308 81 Q-456 41 -587 73Z', red);
      for (let i = -3; i <= 3; i++) mark(0, -136, i * 158, 53, '#ffc575', 3);
    });
  }
  function town(y, dx, size) {
    group(960, y, 0, size, size, () => {
      for (let j = 0; j < 3; j++) for (let i = 0; i < 22; i++) {
        const [b, a, w] = seeds[i + 22 * j];
        const x = (i * 126 + 3100 - dx * (j + 1) % 2772) % 2772 - 1386;
        const ry = 119 * j - (120 + 275 * w) - 100 * sin(x * .005 + j);
        group(x, ry, 0, 1, 1, () => {
          c.fillStyle = [teal, line, night][j];
          c.fillRect(-62, 0, 142, 1100);
          ink('M-84 12 L-34 -27 L53 -27 L92 10 Z', night, '#e3b16d', 2);
          for (let k = 0; k < 4; k++) mark(-36 + k * 22, 25, -36 + k * 22, a * 28 + 42, b < .6 ? gold : teal, 10);
        });
      }
    });
  }
  function spray(strength) {
    for (const [x, y, f] of seeds) {
      const a = x * 2150, b = ((y + t * (.76 + f)) % 1) * 1160;
      if (x > strength) continue;
      mark(a, b, a - 45 * f, b + f * 114, '#cbf6eebe', f * 6 + 1);
    }
  }
  function sea(y, angle = 0) {
    group(960, y, angle, 1, 1, () => {
      const wave = new Path2D('M-1640 -1750');
      for (let i = -1640; i <= 1640; i += 16) wave.lineTo(i, 28 * sin(i * .009 + t * 2) + 14 * sin(.018 * i - t));
      wave.lineTo(1640, -1750);
      ink(wave, '#0d697f', air, 12);
      for (const [a, b, f] of seeds) {
        const x = (a + .02 * t) % 1 * 3300 - 1650;
        const v = -55 - b * b * 880;
        mark(x, v, x + 96 * f, v + 8 * sin(t + a * 88), '#afe4d594', f * 6);
      }
    });
  }
  sky('#b55b36', '#edbc75');
  if (id === 'bead') {
    ink('M-18 45 L784 181 L861 125 L1971 45 L1971 -1 L-20 -4Z', red);
    const flinch = beat(2.15, 2.48) - .46 * beat(2.73, 5.45);
    group(0, flinch * 198, .14 * flinch, 1, 1, () => {
      ink('M256 502 L905 602 L1944 515 L2000 1099 L1113 802 L648 920 Z', paper);
      ink('M460 595 Q709 734 961 690 T1952 766', null, teal, 22);
      const r = beat(2.1, 4.4);
      oval(788, 595 + r * 116, 145 * r, 72 * r, '#279da3bd', null);
    });
    if (t < 2.1) drop(785, 215 + 323 * pow(clamp((t - 1.62) / .48), 2), 16 + 43 * beat(0, 1.8));
    ring(785, 575, .54, 2.1, 300, .5);
  } else if (['shelter', 'leave', 'thread'].includes(id)) {
    for (let j = 0; j < 10; j++) mark(j * 223, 0, j * 223, 1080, '#803938', 36);
    umbrella(770, 261, 1.2, -.08);
    if (id === 'thread') whale(1321 - 927 * e, 726 - 230 * e, 5 - e, -.07);
    else {
      const flee = beat(6.06, 7.8);
      const launch = pow(clamp((t - 46.2) / 3.6), 2);
      whale(1310 - 420 * flee + launch * 1420, 538 + 60 * sin(t * 2.8) + 139 * recoil(44.5, 46.8, 46.8, 48.3) - 465 * launch,
        1.19 + .12 * cos(t), -.46 * launch, recoil(6.09, 6.71, 9, 12));
      if (id === 'leave') umbrella(1000, 1760 - 1340 * beat(48, 50), 3.6, .75 * beat(47, 50));
    }
  } else if (id === 'drought' || id === 'fill') {
    const level = id === 'drought' ? 1 - e : e;
    sky('#ac7551', '#f7cf78');
    for (const [a, b, f] of seeds) mark(a * 2000, b * 1140, a * 2000 - 110 * f, b * 1140 + f * 98, '#71443188', 6 * f);
    oval(960, 533, 855, 500, null, night, 49);
    oval(960, 533, 296 + 544 * level, 151 + 326 * level, teal, water, 13);
    mark(124, -66, 432, 297, night, 95);
    for (let i = 0; i < 4; i++) {
      const a = t * .93 + i * PI / 2, r = 128 + level * 443;
      fish(960 + r * cos(a), 534 + .55 * r * sin(a), .94 + level * .35, a + PI / 2);
      if (id === 'fill') ring(400 + i * 375, 614 - 130 * sin(i), 1.4, t - (t + i * .33) % 1.45, 270);
    }
    if (id === 'fill') spray(1);
    if (t < 21.66) drop(439, 313 + 177 * beat(21.32, 21.66), 19);
  } else if (id === 'gasp' || id === 'free') {
    const free = id === 'free';
    sky(water, night);
    if (free) whale(-871 + 3610 * u, 338, 2.42, -.02, 0, 1, true);
    else {
      mark(0, 144, 1920, 119, paper, 8);
      oval(33, 983, 782, 407, line);
    }
    fish(free ? 456 + e * 822 : 924, (free ? 646 : 502) + 37 * sin(t * 2.1), free ? 2.74 : 5.2 - e, free ? .14 * cos(t * 2) : -.58 - .4 * e);
    for (let j = 0; j < 8; j++) oval(1122 + 156 * sin(t + j), 500 - (t * .65 + j * .125) % 1 * 646, 6 + j * 3, 6 + j * 3, null, paper, 3);
  } else if (id === 'meet' || id === 'answer') {
    sky(air, gold);
    const look = beat(41.7, 44.24);
    town(985 + 260 * look, 0, .92);
    if (id === 'answer') sea(-315 + 579 * look);
    const flinch = recoil(35.57, 35.99, 36.25, 38.74);
    whale(404 + 191 * e - 147 * flinch, 342 + 48 * sin(t * 2) - 156 * flinch + 169 * look, 1.37, .41 - .25 * flinch - 1.14 * look);
    group(0, 349 * look, 0, 1, 1, () => {
      c.fillStyle = teal; c.fillRect(0, 650, 1920, 600);
      mark(0, 650, 1920, 650, air, 10);
      fish(1354 - 80 * sin(t), 767 - 108 * recoil(34.8, 35.6, 35.75, 36.6), -1.92, .41);
      if (id === 'answer') {
        oval(931, 784, 581 * beat(39, 40.2), 104, air, paper, 7);
        c.save();
        c.beginPath(); c.ellipse(931, 784, 581 * beat(39, 40.2), 103, 0, 0, tau); c.clip();
        group(942, 876, .03, .52, -.28, () => {
          town(644, t, 1);
          sea(154);
        });
        c.restore();
      }
      if (id === 'meet' && t >= 35.55 && t < 36.27) drop(1198 - 510 * beat(35.55, 36.27), 651 - 244 * sin((t - 35.55) / .72 * PI), 21);
      ring(1250, 650, 2, 35.46, 661);
      ring(1014, 768, 3.8, 39.06, 850);
    });
  } else if (['street', 'lantern', 'climb', 'gutter'].includes(id)) {
    const side = id === 'lantern', climb = id === 'climb', wet = id === 'gutter';
    sky(wet ? night : '#5d98a8', wet ? teal : gold);
    const y = climb ? 431 + 968 * e : 542;
    group(960, 540, climb ? -1.62 * e : -.12 * sin(3 * t), 1, 1, () => {
      c.translate(-960, -540);
      if (!side) {
        for (let i = 0; i < 15; i++) {
          const speed = ((t * .54 + i / 15) % 1);
          const z = 1 / (1.12 - speed);
          for (const sign of [-1, 1]) {
            const x = 960 + 198 * sign * z;
            const h = y + 90 * z;
            c.fillStyle = night;
            c.fillRect(x, h - 412 * z, sign * 194 * z, 720 * z);
            mark(x, h - 422 * z, x + 56 * z * sign, h - 102 * z, teal, 14 * z);
            if (i % 3) oval(x - sign * 7 * z, h - 180 * z, z * 28, z * 42, red, gold, 4);
            if (wet) mark(x, h, x + 34 * z * sign, h + 135 * z, gold, z * 7);
          }
        }
      } else {
        sky(teal, night);
        town(689, t * 120, 1);
      }
      if (!wet) whale(960 + 222 * sin(t * 2), 543 + sin(3 * t) * 81, side ? 1.35 : .92, climb ? -1.28 * e : -.24 * cos(t * 2.5));
      if (side) for (let i = 0; i < 3; i++) {
        const x = ((i / 3 + 68 - .59 * t) % 1) * 3360 - 650;
        mark(x, -145, x, 1497, night, 113);
        oval(x, 254, 165, 218, red, gold, 13, .07);
      }
    });
    if (wet) spray(1);
  } else if (['ridge', 'vast', 'storm'].includes(id)) {
    const far = id === 'vast', wet = id === 'storm';
    sky(wet ? night : teal, wet ? air : gold);
    oval(1490, 456, 139, 139, paper, null);
    if (far || wet) sea(200 + 136 * e);
    town(1060 + 39 * sin(t), 98 * t, 1.4);
    if (wet) spray(e);
    else {
      whale(442 + 771 * e, 547 - 160 * e, far ? .58 - .39 * e : 1.03, -.23);
      if (!far) {
        for (let i = 0; i < 14; i++) {
          const x = (t * 410 + i * 263) % 1981;
          const y = 214 + 129 * sin(2 + i);
          const f = 24 * sin(t * 6 + i);
          mark(x - 38, y + f, x, y, night, 7); mark(x, y, x + 52, y + f, night, 7);
        }
        town(1320, t * 521, 1);
      }
    }
  } else if (id === 'height' || id === 'relief') {
    const relief = id === 'relief';
    sky(relief ? paper : night, relief ? gold : teal);
    const k = relief ? 1.7 - .6 * e : 1.18 + .7 * e;
    group(960, 521, .31 * e, k, k, () => {
      for (const [x, y, r] of seeds) {
        const a = (x - .5) * 2018, b = (y - .5) * 1220;
        if (a * a + 1.54 * b * b < 71000) continue;
        const size = 22 + r * 42;
        const lift = relief ? e * r * 119 : 32;
        mark(a, b, a, b - lift, line, size);
        mark(a, b - lift, a + size, b - lift, '#995444', size);
        mark(a, b - lift - .43 * size, a + size, b - lift - .43 * size, gold, 4);
      }
      oval(-52, 49, 139, 85, night, paper, 11);
      oval(-52, 49, relief ? 124 : 52, relief ? 78 : 32, teal, water, 6);
      oval(135, -61, 74, 74, red, gold);
      for (let i = 0; i < 12; i++) mark(135, -61, 135 + 68 * cos(i * PI / 6), -61 + 68 * sin(i * PI / 6), gold, 2);
    });
  } else if (id === 'resolve') {
    whale(-186, 423, 8.6, 0, recoil(93.2, 93.44, 93.5, 93.81));
    c.globalAlpha = .82 * (1 - beat(92.92, 93.26));
    fish(935, 543, .87, -.16);
    c.globalAlpha = 1;
  } else if (t < 117.5) {
    sky(teal, gold);
    const hit = beat(103.14, 103.94);
    const roll = -PI * beat(104.11, 108.68);
    const lift = 191 + 130 * beat(96, 98) + 604 * hit - 153 * beat(106.1, 109);
    group(960, 540, roll, 1, 1, () => {
      c.translate(-960, -540);
      town(1098 + 368 * hit - 300 * beat(106.94, 110), t * 31, 1.15);
      sea(lift);
    });
    const turn = cos(PI * beat(97.2, 99.48));
    if (id === 'touch') {
      group(0, 174 * (1 - beat(99.56, 100.84)) + 285 * beat(101.27, 102.43), 0, 1, 1, () => {
        ink('M-59 492 L654 466 L1216 309 L941 524 L1462 648 L560 610 L-187 994Z', paper);
        ink('M13 647 Q483 546 626 568 T1127 361', null, teal, 24);
      });
      ring(1203, 311, 1.77, 100.8, 665);
    } else {
      const k = id === 'pause' ? .76 + e * .36 : 1.91 - 1.51 * beat(102.52, 104.8) + .77 * beat(105.2, 109.8);
      whale(911 + cos(t * 1.74) * 72, 601 - 303 * recoil(102.6, 103.54, 103.71, 105.36),
        k * (abs(turn) > .29 ? turn : .29) * (t < 105.3 ? 1 : -1), .85 * recoil(102.44, 103.49, 104.19, 105.34), recoil(96.42, 96.93, 97.3, 98.7));
    }
    const burst = recoil(103.3, 103.57, 103.59, 104.94);
    if (burst > 0) {
      for (const [a, b, z] of seeds) {
        const angle = a * tau, r = (t - 103.27) * (370 + z * 917);
        const h = 50 * burst * b;
        oval(923 + r * cos(angle), 405 + r * sin(angle), h, 1.84 * h, '#8ee5eed1', paper, 3, angle + PI / 2);
      }
      ring(939, 481, 1.41, 103.47, 1658, .79);
    }
    if (t >= 105) for (let i = 0; i < 36; i++) {
      const a = t * 1.6 + .17 * i;
      const r = 160 + i * 15;
      fish(921 + r * 1.7 * cos(a), 551 + r * .69 * sin(a), (.54 + .18 * cos(a)) * beat(105 + i * .078, 105.72 + i * .078),
        a + PI / 2);
    }
  } else if (id === 'open' || id === 'ink') {
    sky(night, teal);
    const f = beat(118.93, 123.88);
    whale(917, 531, 1.31 * (1 - f), -.17, 0, 1 + 1.5 * e);
    const k = (1.74 + .86 * beat(124, 127.7)) * f;
    group(1100 - 528 * beat(124.5, 131), 588 + 240 * beat(124.5, 131), -.17 * (1 - f), k, k * f, () => {
      ink('M-361 -147 L300 -147 L300 163 L-361 163Z', paper);
      for (let i = -3; i < 3; i++) mark(i * 100, -144, i * 100, 157, '#b38e5e', 2);
      river();
      c.fillStyle = '#22adb16e'; c.fillRect(-350, -146, 633 * beat(124.5, 131), 298);
      if (id === 'ink') drop(lerp(-242, 91, e), lerp(-33, -139, e), 13);
    });
  } else if (id === 'pearl') {
    sky(night, teal);
    town(1164, 0, 1.1);
    ink('M-31 -9 L2078 -9 L1967 78 L947 251 L-60 302Z', paper);
    const r = 35 + 131 * beat(137, 141);
    const y = 245 + r + 821 * pow(beat(141.53, 142.5), 2);
    drop(951, y, r);
    c.save();
    c.beginPath(); c.ellipse(951, y, r, r, 0, 0, tau); c.clip();
    group(951, y + r * .13, -.02, r / 970, -r / 970, () => town(260, .01, 1));
    c.restore();
  } else if (id === 'return') {
    sky(night, teal); town(1099, 0, .98);
    umbrella(944, 685, 1.26, .018, true);
    oval(944, 581, 695, 195, teal, red, 30);
    whale(570 + 762 * e, 563, .87, -.09, 0, 1, true);
    spray(1);
  } else {
    sky(night, teal);
    c.globalAlpha = beat(174.38, 175.36);
    c.font = 'bold 238px serif'; c.fillStyle = paper; c.textAlign = 'center';
    c.fillText('紙 鯨', 960, 565);
    c.globalAlpha = 1;
    for (const [x, a] of [[709, 175.75], [955, 176.2], [1140, 176.85]]) ring(x, 704, 3.2, a, 704);
  }
  c.fillStyle = c.createPattern(stipple, 'repeat');
  c.fillRect(0, 0, 1920, 1080);
}
