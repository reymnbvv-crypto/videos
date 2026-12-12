// 修傘舖。傘與紙鯨共用三維空間，景片依距離分開移動，水珠裡還有另一幅倒過來的舖景。
import { THREE } from '../../engine/three.js';
import { causticLight, rain, ripples, crown, ring } from './rain.js?v=55483027284a';
import { texture, craft } from './craft.js?v=55483027284a';
import { TAU, createPRNG, rise, pulse, lerp, wrap, canvas, oval, group, wash, palette, pen, path,
  halo, soft, dew, finish } from './art.js?v=55483027284a';

const { PI, sin, cos, exp, sqrt } = Math;
const brass = '#fdbf61', red = '#db3624', dark = '#211825', bamboo = '#d68a3c';
const ribs = 48;
function parasolPrint() {
  const img = canvas(1536, 1536), c = img.getContext('2d');
  const rand = createPRNG(392);
  c.translate(768, 768);
  c.fillStyle = palette(c.createRadialGradient(0, 0, 24, 0, 0, 768), '#8d1921', '#ee4827', '#ed3526', '#ae1825');
  c.fillRect(-768, -768, 1536, 1536);
  for (let i = 0; i < ribs; i++) {
    c.save();
    c.rotate(i * TAU / ribs);
    c.fillStyle = i % 2 ? '#ffce6225' : '#76122920';
    c.beginPath(); c.moveTo(0, 0); c.arc(0, 0, 770, 0, TAU / ribs); c.fill();
    pen(c, '#ff962f8f', 5, 0, 0, 770, 0);
    pen(c, '#5f163baa', 6, 0, 0, 770, -4);
    c.restore();
  }
  for (let i = 0; i < 8; i++) {
    c.save();
    c.rotate(i * PI / 4);
    path(c, 'M766 -197 Q624 -71 495 -85 Q379 -96 275 3 Q361 -64 454 -69 Q620 -49 791 -184Z', '#611827ae');
    path(c, 'M595 -89 Q522 4 530 137 Q506 -9 578 -86Z', '#631621');
    path(c, 'M477 -78 Q445 -130 305 -115 Q440 -119 463 -62Z', '#631621');
    for (const [x, y, r] of [[347, -52, 29], [401, -118, 19], [529, 93, 24], [490, -75, 39],
      [538, -10, 22], [575, -90, 31], [538, 39, 15], [340, -94, 15]]) {
      for (let j = 0; j < 5; j++) {
        const a = j * TAU / 5 + x;
        oval(c, j % 2 ? '#ffe395' : '#ffcf78', x + cos(a) * r * .55, y + sin(a) * r * .55, r * .57, r * .37, a);
        pen(c, '#d96238', 1.7, x, y, x + cos(a) * r * .69, y + sin(a) * r * .69);
      }
      oval(c, '#f48841', x, y, r * .25);
    }
    for (let j = 0; j < 24; j++) {
      const x = 267 + rand() * 400, y = (rand() - .5) * x * .71;
      oval(c, '#ffc786ad', x, y, 6 + rand() * 8, 3.5, rand() * PI);
    }
    c.restore();
  }
  for (const [r, w, color] of [[102, 7, '#fedc98'], [146, 46, '#532330'], [176, 3, brass],
    [250, 1.8, brass], [670, 3, brass], [686, 7, brass], [747, 32, '#63202a'], [724, 4, '#ffe99f']]) {
    oval(c, color, 0, 0, r, r, 0, w);
  }
  for (let i = 0; i < 36000; i++) {
    const x = rand() * 1536 - 768, y = rand() * 1536 - 768;
    c.fillStyle = i % 2 ? '#fff69d23' : '#260f3222';
    c.fillRect(x, y, rand() * 9, 1.4);
  }
  return img;
}

export function umbrella(stage) {
  const group = new THREE.Group();
  group.name = '梅花油紙傘';
  const { rod, bead, build } = craft(group);
  const pos = [], uv = [], indices = [];
  const segments = ribs * 2;
  function edge(a, r, lower = 0) {
    return [r * cos(a), -r * (.249 + .026 * r) - lower, r * sin(a)];
  }
  for (let i = 0; i < segments; i++) {
    const a = i * TAU / segments;
    for (let j = 0; j <= 5; j++) {
      const r = .09 + j * .982;
      const p = edge(a, r, (i % 2) * .012 * r);
      pos.push(...p);
      uv.push(.5 + p[0] * .099, .5 - p[2] * .099);
      const b = i * 6 + j, d = (i + 1) % segments * 6 + j;
      if (j) indices.push(b - 1, d - 1, b, b, d - 1, d);
    }
    if (i % 2) continue;
    const color = i % 6 ? '#9d5127' : '#542434';
    for (let j = 0; j < 5; j++) rod(color, edge(a, j, .044), edge(a, j + 1, .046), .026);
    rod('#c8803c', [0, -2.11, 0], edge(a, 2.65, .057), .021);
    rod('#672132', edge(a, 4.92), edge(a, 5.125, .033), .05);
    bead('#efac53', ...edge(a, 5.125, .033), .051);
    rod('#f8d294', edge(a, 4.73, .045), edge(a + TAU / ribs, 4.73, .045), .012);
    for (let j = 0; j < 4; j++) {
      const r = .43 + .129 * j;
      const lower = 2.105 - .73 * r;
      rod(j % 2 ? '#fae1a0' : '#bf1f25', edge(a, r, lower), edge(a + TAU / ribs, r, lower), .03);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  const material = new THREE.MeshStandardMaterial({ map: texture(parasolPrint()), side: THREE.DoubleSide,
    flatShading: true, emissiveMap: null, emissive: 0xffa688, emissiveIntensity: .42, roughness: .72 });
  material.emissiveMap = material.map;
  group.add(new THREE.Mesh(geo, material));
  rod('#682e20', [0, -7.52, 0], [0, .42, 0], .127);
  rod(bamboo, [0, -7.31, 0], [0, -2.26, 0], .13);
  for (const [h, thick, width] of [[.19, .18, .18], [.054, .13, .35], [-.12, .19, .25],
    [-2.14, .22, .27], [-2.38, .28, .18], [-7.38, .17, .17]]) {
    rod(h > 0 ? '#30212d' : '#703124', [0, h, 0], [0, h + thick, 0], width);
    rod('#e6a154', [0, h, 0], [0, h + .041, 0], width + .018);
  }
  stage.scene.add(build());
  return group;
}

// 斜放在牆上的彩傘、透雕窗格和修補用的針線。深景先作模糊，近景另外保留。
function shop() {
  const rand = createPRNG(67261);
  const wall = canvas(2380, 1400), c = wall.getContext('2d');
  c.fillStyle = wash(c, 0, 1400, '#141021', '#622c28', '#8f4a28', '#452021');
  c.fillRect(0, 0, 2380, 1400);
  for (let j = 0; j < 3; j++) {
    const x = j * 390 - 21, y = 290 - j * 94, radius = j === 2 ? 345 : 285;
    group(c, x, y, .22 * j, 1, .96, () => {
      const tint = ['#93332d', '#234756', '#ce6634'][j];
      oval(c, '#0e1421', 9, 18, radius + 10);
      oval(c, tint, 0, 0, radius);
      for (let i = 0; i < 42; i++) {
        c.rotate(TAU / 42);
        pen(c, '#21082374', 7, 0, 0, radius, 0);
        pen(c, '#ffd9956b', 2.7, 0, 2, radius, 2);
        oval(c, '#ffd28489', radius * .74, 5, 11.4, 4.5, -.5);
      }
      for (const ratio of [.35, .39, .81, .87, .98]) {
        oval(c, '#fcc56c9e', 0, 0, radius * ratio, radius * ratio, 0, ratio * 8);
      }
      oval(c, '#4d2224', 0, 0, 31);
      oval(c, bamboo, -1, -2, 18);
    });
  }
  // 夕陽從百葉窗與山間透入，遠處砌滿小小的屋頂。
  c.fillStyle = wash(c, 0, 1160, '#146286', '#66b4ba', '#ffdf92', '#fca04f');
  c.fillRect(991, 0, 1389, 1190);
  halo(c, 1764, 612, 820, '#fff199', .92);
  oval(c, '#fffdea', 1754, 583, 155);
  for (let j = 0; j < 5; j++) {
    const base = 565 + j * 124;
    for (let x = 980; x < 2380;) {
      const w = 34 + rand() * (57 + j * 28);
      const y = base - 174 * cos((x - 995) / 231 + j * .45) + 42 * sin(x * .043 + j);
      c.fillStyle = ['#9eb9a1', '#729e91', '#427782', '#294457', '#292335'][j];
      c.fillRect(x, y, w, 1350 - y);
      c.fillStyle = '#ffe5a1';
      for (let k = 0; k < w - 17; k += 22) if (rand() > .29) c.fillRect(x + k + 6, y + 17, 12, 18);
      pen(c, '#17364280', 12, x - 8, y - 8, x + w / 2, y - 26, x + w + 8, y - 7);
      x += w;
    }
  }
  halo(c, 1754, 673, 409, '#ffcf79', .83);
  for (let i = 0; i < 10; i++) {
    const x = 1000 + i * 159;
    pen(c, '#372032', i % 3 ? 15 : 48, x, 0, x, 1184);
    pen(c, '#cf7a43', 3, x + 9, 0, x + 9, 1184);
    for (const y of [0, 159, 933]) {
      pen(c, '#482532', 11, x, y + 77, x + 79, y, x + 159, y + 77, x + 79, y + 156, x, y + 77);
      pen(c, '#542632', 13, x, y + 159, x + 159, y + 159);
      oval(c, '#582638', x + 79, y + 78, 34, 34, 0, 7);
    }
  }
  for (let j = 0; j < 10; j++) {
    const x = 978 + j * 159;
    pen(c, '#441f29', 17, x, 716, x + 162, 716);
    pen(c, '#fde7a379', 4, x, 704, x + 162, 704);
  }
  for (const x of [108, 520, 982, 2117]) {
    c.fillStyle = palette(c.createLinearGradient(x, 0, x + 88, 0), '#1e1929', '#622427', '#35202b', '#d8723b');
    c.fillRect(x, 0, 88, 1220);
    for (let k = 0; k < 110; k++) {
      const u = x + rand() * 88, y = rand() * 1210;
      pen(c, '#e5853f30', 1 + rand() * 4, u, y, u + 2, y + rand() * 160);
    }
  }
  for (const y of [97, 424, 732, 1042]) {
    c.fillStyle = wash(c, y - 4, y + 71, '#d28448', '#69332c', '#221625', '#24152a');
    c.fillRect(0, y, 983, 82);
    if (y < 420) continue;
    for (let i = 0; i < 9; i++) {
      const x = i * 119 + 17;
      for (let k = 0; k < 3; k++) {
        const u = x + rand() * 26, h = 23 + rand() * 49;
        const v = y - k * 61 - 2;
        c.fillStyle = ['#994c32', '#205865', '#f4b359', '#c13e27', '#8c5030'][(i * 3 + k) % 5];
        c.fillRect(u, v - h, 83, h);
        pen(c, '#fbc07498', 5, u, v - h + 7, u + 82, v - h + 7);
        c.fillStyle = '#eece8e';
        c.fillRect(u + 22, v - h + 12, 31, 14);
        pen(c, '#491f29', 8, u - 6, v, u + 88, v);
      }
    }
  }
  c.fillStyle = wash(c, 1030, 1400, '#ab5832', '#3c1e27', '#1c1827');
  c.fillRect(0, 1118, 2380, 300);
  halo(c, 744, 767, 674, '#e25828', .31);
  halo(c, 1595, 585, 911, '#ffe880', .32);
  return { mid: soft(wall, 6.1), deep: soft(wall, 34), reflection: wall };
}

function table() {
  const img = canvas(2560, 832), c = img.getContext('2d'), rand = createPRNG(9165);
  const glazes = ['#102337', '#17606b', '#489f93', '#238b88', '#1f3146'];
  const shade = (x, y, w) => oval(c, '#24142181', x, y, w, .15 * w);
  function pot(x, y, s, sprigs = false) {
    group(c, x, y, 0, s, s, () => {
      shade(0, 0, 155);
      oval(c, '#123242', 0, -213, 96, 21);
      oval(c, '#071929', 0, -211, 89, 16);
      for (let i = 0; i < (sprigs ? 9 : 27); i++) {
        const a = (rand() - .5) * 1.04, h = 224 + rand() * (sprigs ? 134 : 181);
        group(c, rand() * 94 - 47, -112, a, 1, 1, () => {
          pen(c, '#49262b', 19, 0, 0, 0, -h);
          pen(c, sprigs ? '#7b8c49' : bamboo, 8, 3, 0, 3, -h);
          if (!sprigs) {
            pen(c, '#2d202e', 20, 0, -h, 0, 34 - h);
            pen(c, '#c29b55', 5, 0, -h + 7, 0, -h + 12);
            path(c, 'M-7 ' + -h + ' q-8 -43 14 -69 q-9 27 1 69', i % 3 ? '#ffde9d' : '#d13825');
            return;
          }
          for (let k = 0; k < 4; k++) {
            group(c, 0, -h * (1 - .17 * k), (k % 2 ? .74 : -.61) + rand() * .36, 1.3, 1.6, () => {
              path(c, 'M0 0Q-60 -60 2 -136Q52 -21 0 0', wash(c, -123, 4, '#b69e4e', '#176453', '#072b37'));
              pen(c, '#d5b4549e', 2, 0, 0, 2, -128);
              for (let j = 1; j < 6; j++) pen(c, '#ffe5814a', 1.5, -15, -j * 16 - 13, 0, -j * 16, 15, -j * 16 - 13);
            });
          }
        });
      }
      const paint = palette(c.createLinearGradient(-113, 0, 121, 0), ...glazes);
      path(c, 'M-96 -212Q0 -174 96 -212L85 -172Q149 -69 81 -5Q0 16 -81 -5Q-146 -83 -85 -172Z', paint, '#bca066', 4);
      for (const v of [-201, -191, -154, -38]) path(c, 'M-91 ' + v + ' q91 31 182 0', null, '#f3d683ab', 4);
      for (let i = 0; i < 7; i++) {
        const x = i * 33 - 96, y = -119 + 17 * cos(i * .52 - 1.56);
        pen(c, '#d3d7a298', 3, x, y + 21, x + 14, y, x, y - 21, x - 14, y, x, y + 21);
      }
      oval(c, '#fff2a578', 76, -122, 11, 28, .39);
    });
  }
  c.fillStyle = wash(c, 520, 830, '#db8b43', '#9f492d', '#40202a', '#171528');
  c.fillRect(0, 524, 2560, 320);
  for (let i = 0; i < 374; i++) {
    const x = rand() * 2560, y = 529 + rand() * 263;
    pen(c, i % 2 ? '#fec27932' : '#46152939', rand() * 5, x, y, x + rand() * 372, y - 1);
  }
  pot(444, 602, 1.01);
  pot(2256, 624, .87, true);
  for (let i = 0; i < 7; i++) {
    const x = i < 3 ? 750 + 81 * i : 1463 + 114 * i, y = 629 - (i % 2) * 69, h = 66 + i * 13;
    shade(x, y + 20, 82);
    c.fillStyle = palette(c.createLinearGradient(x - 39, 0, x + 45, 0), '#142435',
      ['#d63221', '#db8621', '#268d8d'][i % 3], '#fac77c');
    c.fillRect(x - 41, y - h, 82, h);
    for (let j = 0; j < 13; j++) pen(c, '#ffd8876e', 1.7, x - 40, y - j * h / 13, x + 40, y - j * h / 13 - 4);
    for (const end of [y, y - h]) {
      oval(c, '#77322b', x, end, 53, 11);
      pen(c, '#f1ba69', 5, x - 50, end - 5, x + 50, end - 5);
    }
    oval(c, dark, x, y - h - 3, 12, 6);
  }
  // 一張捲起的圖、一把刀尺和幾根散落的傘骨。
  for (let i = 0; i < 6; i++) {
    const x = 1010 + i * 23, y = 590 + i * 17;
    pen(c, '#1c172c7f', 16, x - 43, y + 8, x + 490, y + sin(i) * 27);
    pen(c, '#f8bf71', 10, x - 35, y, x + 490, y + sin(i) * 27 - 7);
    pen(c, '#c94e2d', 11, x - 35, y, x - 5, y);
  }
  for (const x of [564, 1688]) group(c, x, 647, -.086, .82, .82, () => {
    shade(165, 0, 301);
    c.fillStyle = wash(c, -115, -2, '#a96a43', '#ffe6a7', '#d58544', '#8e492f');
    c.fillRect(-110, -112, 378, 111);
    for (let j = 0; j < 6; j++) oval(c, j % 2 ? '#865234' : '#ffe3a3', -111, -56, 48 - j * 6, 56 - j * 7);
    pen(c, red, 17, 158, -112, 158, 0);
  });
  return soft(img, 3.6);
}

function light(c, stage, t, macro, dx = 0, dy = 0) {
  const images = stage.once('shop', shop);
  if (stage.show('city')) {
    c.drawImage(macro ? images.deep : images.mid, -230 + dx, -130 + dy);
    if (macro) {
      c.fillStyle = '#33132774'; c.fillRect(0, 0, 1920, 1080);
    }
  }
  if (stage.show('lights')) {
    c.save();
    c.globalCompositeOperation = 'screen';
    halo(c, 1528 + dx, 474 + dy, macro ? 540 : 801, '#ffd275', macro ? .27 : .47);
    for (const x of [936, 1102, 1364, 1717, 1884]) {
      const u = x + dx, w = 54 + 34 * cos(x);
      c.beginPath();
      c.moveTo(u, 0); c.lineTo(u + w, 0); c.lineTo(u - 1083 + w * 3, 1080); c.lineTo(u - 1285, 1080);
      c.fillStyle = wash(c, 44, 1060, '#ffd4762b', '#ffe99b10', '#ffaa4900'); c.fill();
    }
    for (let i = 0; i < 134; i++) {
      const x = wrap(i * 93.832 - 8 * t + 33 * sin(t * .62 + i), 2060) - 64;
      const y = wrap(i * 223.11 + 21 * cos(i + t) + t * (10 + i % 24), 1170) - 41;
      const size = i % 13 ? 1 + .31 * (i % 11) : (macro ? 68 : 16);
      c.globalAlpha = (.53 + .38 * sin(i * 17 + 1.94 * t)) * (i % 13 ? .75 : .4);
      oval(c, '#ffcd77', x, y, size, size * .97);
      if (!(i % 13)) oval(c, '#fff1aa', x, y, size, size, 0, 2.1);
    }
    c.restore();
  }
  stage.lights({ key: 0xffe0a4, fill: 0xffb69a, rim: 0xffeeae, power: [2.33, 1.21, 5.31, .55],
    from: [4.2, 5, 4], edge: [3, 3, -5], exposure: 1.02 });
  return images;
}

const patch = [-.7147, .23567, 1.16634];
function drop(c, t, stage) {
  const settle = rise(2.29, 5.95, t);
  const shiver = [2.55, 3, 3.65, 5.38].reduce((v, at) => {
    const u = Math.max(0, t - at);
    return v + sin(u * 20) * exp(-u * 6);
  }, 0);
  const strike = pulse(2.1, 2.21, 2.22, 2.43, t);
  const swerve = rise(3.47, 6.31, t);
  const x = 839 + 26 * cos(t * 1.81) + 31 * shiver - 234 * swerve;
  const y = 743 - 52 * rise(0, 1.9, t) + 26 * strike - 81 * shiver - 306 * swerve;
  const background = light(c, stage, t, true, 19 * sin(t * .51), -70 * settle);
  stage.point([-3.71 + settle * 2.7, 3.46 + .71 * settle, 3.42 + 2.31 * settle], [-2.4, .68, -.79],
    23 - 3 * rise(0, 2.26, t) + 8 * settle, -.12 + .21 * swerve);
  const root = stage.hero(.55 + t * .47, { stroke: .22, curl: .06 + .29 * swerve,
    flap: -.19 * strike + .126 * shiver, drop: .05 * rise(2.1, 2.19, t) + .285 * sqrt(rise(2.1, 4.3, t)) });
  root.rotation.set(-.14 + .123 * shiver, -.12 - .25 * settle, -.02);
  stage.anchor(root, stage.whale.flaps[1], patch, x, y);
  stage.draw(c);
  // 一根傘骨停在畫框上緣。扣線和油紙都跟著傘骨輕顫。
  const pinX = 817 + 11 * sin(t * 3) - 303 * swerve;
  const pinY = 228 + 9 * sin(t * 4) - 45 * rise(1.76, 2.1, t) - 251 * settle;
  if (stage.show('city')) group(c, pinX, pinY, .21, 1, 1, () => {
    path(c, 'M-1340 -89L-1273 -981H1314L436 -589L-24 -136Z', wash(c, -501, -119, '#7c1529', '#f13923'));
    for (let i = 0; i < 16; i++) pen(c, i % 2 ? '#e6a357' : '#aa3029', 6, -1300, -104 - i * 12, -51, -123 - i * 7);
    path(c, 'M-1134 -129Q-497 -38 -110 -86L-11 -176L-1382 -210Z', wash(c, -175, -71, '#612333', '#d53b26', '#681927'), brass, 4);
    group(c, -8, -2, -.76, 1, 1, () => {
      c.fillStyle = palette(c.createLinearGradient(-64, 0, 63, 0), '#321a2a', '#59201d', '#c16a31', '#fbbe5b', '#834026');
      c.fillRect(-63, -743, 126, 668);
      for (let i = 0; i < 34; i++) {
        const a = 119 * wrap(i * .11383) - 60;
        pen(c, '#ffda7950', 1 + (i % 3), a, -631 + 127 * sin(i), a + 5, -204 + 113 * cos(i));
      }
      c.fillStyle = palette(c.createLinearGradient(-71, 0, 71, 0), '#201727', '#a35129', '#ffcc69', '#803728', '#241525');
      c.fillRect(-71, -168, 142, 114);
      oval(c, '#84402c', 0, -54, 71, 49);
      oval(c, '#261725', 0, -52, 54, 34);
      for (let i = 0; i < 9; i++) {
        oval(c, i % 2 ? '#bf3422' : '#ec4822', 0, -252 + i * 12, 69, 21, -.15, 14);
        oval(c, '#ffb559', 0, -258 + i * 12, 70, 19, -.15, 2.3);
      }
    });
  });
  if (stage.show('water')) {
    const fall = Math.min(1, Math.max(0, (t - 1.755) / .345));
    const hit = rise(2.103, 2.254, t);
    const r = 26 + 78 * rise(-.26, 1.764, t);
    const stretch = 1 + .17 * sin(t * 7) + .29 * pulse(1.36, 1.783, 1.83, 2.082, t);
    const neck = .31 + 1.02 * pulse(1.34, 1.753, 1.756, 1.85, t);
    const dy = lerp(pinY + r * (1 + neck) * stretch - 30, y - r * stretch + 113 * hit, fall * fall);
    if (hit < 1) {
      const dx = lerp(pinX - 27, x, fall);
      halo(c, dx, dy, r * 1.83, '#acfff6', .12 * (1 - hit));
      dew(c, dx, dy, r * (1 - hit), stretch * (1 - .68 * hit), neck * (1 - fall), background.reflection);
    }
    for (let i = 0; i < 49; i++) {
      const dt = (t - 2.101 - i * .0019) * (1.14 + .62 * sin(i * .39));
      if (dt < 0 || dt > .56) continue;
      const u = sin(i * 9.863) * dt * 784;
      const v = (-762 + 261 * cos(i * 372) + 1117 * dt) * dt;
      dew(c, x + u, y + v, (16.3 + 10 * cos(i)) * (1 - dt / .56) ** 2, 1.1);
    }
    halo(c, x, y, 217, '#a2feff', .42 * pulse(2.1, 2.13, 2.14, 2.64, t));
  }
  finish(c, stage, .82);
  if (t < .4) {
    c.fillStyle = 'rgba(12,10,24,' + (1 - rise(-.09, .4, t)) + ')';
    c.fillRect(0, 0, 1920, 1080);
  }
}

export function workshop(c, t, stage, id) {
  if (id === 'bead') drop(c, t, stage);
  else if (id === 'thread') thread(c, t, stage);
  else if (id === 'return') returnHome(c, t, stage);
  else if (id === 'title') title(c, t, stage);
  else shelter(c, t, stage, id === 'leave');
}

// 懸在窗前的風鈴與題籤。鐘舌先動，籤紙落後一小段。
function chime(c, t, x, y, swing) {
  group(c, x, y, .069 * sin(2.27 * t) + swing, 1, 1, () => {
    pen(c, '#4d2626', 7, 0, -519, 0, 4);
    pen(c, '#e9a351', 2, 3, -519, 3, 4);
    oval(c, '#352531', 0, -4, 14, 14, 0, 7);
    const bronze = palette(c.createLinearGradient(-73, 0, 74, 0), '#221725', '#8e4b27', '#ffe086', '#572f21');
    path(c, 'M-67 96C-38 83 -73 4 0 4C65 4 43 80 67 96Z', bronze, '#703925', 3);
    oval(c, '#2f1920', 0, 96, 68, 13, 0);
    oval(c, brass, 0, 96, 68, 13, 0, 4);
    for (const h of [38, 70]) path(c, 'M-45 ' + h + ' q45 -11 90 0', null, '#502421aa', 3);
    group(c, 0, 80, .19 * sin(2.91 * t) + .56 * swing, 1, 1, () => {
      pen(c, '#a93c24', 3, 0, 0, 0, 180);
      oval(c, bronze, 0, 37, 21, 26);
      oval(c, red, 0, 102, 10);
      group(c, 0, 144, .118 * sin(t * 4.1), .8 + .19 * sin(2.76 * t), 1, () => {
        path(c, 'M-31 0H31Q49 121 25 218H-36Q-9 122 -31 0', wash(c, 0, 219, '#f6da98', '#f6b563', '#c44232'));
        oval(c, '#9c3923', 0, 12, 4);
        pen(c, '#80482f', 2, -26, 5, 25, 5, 28, 49);
        for (let j = 0; j < 3; j++) {
          const v = j * 42 + 52;
          oval(c, '#e13d27', 4, v, 17);
          for (let k = 0; k < 5; k++) oval(c, '#fff2ba', 4 + 7 * cos(k * 1.26), v + 7 * sin(k * 1.26), 6, 3, k * 1.26);
        }
      });
    });
  });
}

function shelter(c, t, stage, leaving) {
  const dart = rise(47.63, 49.71, t), turn = rise(45.12, 47.43, t);
  const retreat = rise(6.09, 7.44, t);
  const recoil = pulse(6.04, 6.39, 7.41, 9.68, t);
  const fear = pulse(6.28, 6.81, 7.2, 7.94, t);
  const look = rise(10.9, 13.43, t);
  const anticipation = pulse(47.18, 47.86, 47.96, 48.8, t);
  const dx = leaving ? 83 - 246 * dart : 91 * retreat - 46 * look;
  light(c, stage, t, false, dx * .35, leaving ? 0 : 36 * retreat);
  const swing = (leaving ? -.76 * dart : -.172 * recoil) + .09 * sin(t * 1.47);
  if (stage.show('city')) chime(c, t, 1611 + dx, 118 + 9 * sin(t * 2), swing);
  stage.point([1.21 - retreat * 2.73 + 3.37 * dart, -2.1 + 1.07 * turn, 12.8 + 1.74 * turn],
    [0, 0, 0], 38 + 3.6 * turn + .64 * cos(t * 1.65), -.016 + .024 * fear - .12 * dart);
  const parasol = stage.once('parasol', () => umbrella(stage));
  parasol.visible = stage.show('city');
  const conceal = rise(49.29, 50.15, t);
  stage.place(parasol, (leaving ? 737 : 432) + dx + 103 * fear + 530 * conceal,
    (leaving ? 107 : -33) + 38 * sin(t * .87) + 530 * conceal, (leaving ? 15.4 : 14.36) - 11.6 * conceal);
  parasol.rotation.set(-.036 + .027 * sin(t * 1.73) + .26 * turn + 1.38 * conceal,
    .064 * t + 1.27 * dart + 2.36 * conceal, .207 + .068 * fear + .037 * cos(t * 3.28) - .38 * dart, 'ZXY');
  parasol.scale.setScalar(leaving ? 1.06 : 1.34);
  const blink = Math.max(...[6.32, 6.85, 7.35, 8.88, 11.55, 12.81, 45.35, 46.66, 47.8].map(at =>
    pulse(at - .089, at, at + .02, at + .11, t)));
  const root = stage.hero(t + .43 * dart, { curl: .42 * recoil + .42 * fear + .31 * anticipation, stroke: .36 + .72 * dart,
    drop: leaving ? .16 : .33 - .12 * look, blink: Math.max(fear * .96, blink), flap: -.32 * anticipation });
  let x, y, yaw, pitch, bank;
  if (leaving) {
    x = 804 - 174 * sin(PI * turn) - 181 * anticipation + 1674 * dart;
    y = 604 + 39 * cos(2.46 * t) + 127 * anticipation - 342 * dart;
    yaw = -2.71 + 2.85 * turn + .14 * sin(1.29 * t) - 1.25 * dart;
    pitch = -.139 + .34 * turn - .24 * anticipation + .11 * dart;
    bank = -.31 + .45 * turn - .58 * dart;
  } else {
    x = 1223 - 501 * retreat + 86 * fear + 139 * look;
    y = 548 + 56 * retreat - 42 * sin(t * 3.42) + 37 * fear + 31 * look;
    yaw = -.45 - .46 * retreat + .87 * look + .19 * sin(.93 * t);
    pitch = -.07 + .23 * fear - .119 * look + .079 * cos(2.81 * t);
    bank = -.29 + .1 * retreat + .25 * sin(1.91 * t) + .55 * look;
  }
  root.rotation.set(bank, yaw, pitch, 'ZYX');
  stage.place(root, x, y, (leaving ? 13.81 : 12.23) - (leaving ? 7.9 * dart : .73 * retreat));
  stage.draw(c);
  if (stage.show('city') && conceal < 1) {
    c.save();
    c.globalAlpha = 1 - conceal;
    c.drawImage(stage.once('tools', table), -316 + 1.48 * dx, 355 + 37 * turn);
    if (stage.show('lights')) {
      c.scale(1, .127);
      halo(c, x + 62, 941 / .127, (leaving ? 416 : 505), '#1a1124', .59 * (1 - dart));
    }
    c.restore();
  }
  if (stage.show('lights')) {
    c.save(); c.globalCompositeOperation = 'screen';
    halo(c, 1479 + dx, 431, 470, '#ffd489', .47);
    halo(c, 1227 + dx, 502, 196, '#ff8c3b', .19);
    c.restore();
  }
  finish(c, stage, .92);
}

function thread(c, t, stage) {
  const move = rise(12.67, 19.73, t), listen = rise(17.27, 19.95, t);
  const startle = pulse(18.6, 18.75, 18.78, 19.35, t);
  light(c, stage, t, true, -170 * move);
  const x = -.894 + 2.48 * move;
  const y = .21 + .084 * sin(move * TAU * 1.72) - .188 * listen;
  stage.point([x + .837 - 1.26 * move, 2.05 - 2.15 * move, 2.16 + .58 * listen + .26 * cos(move * TAU)],
    [x, y, .39 + .48 * move], 31 + 6.2 * listen, .19 - .27 * move);
  const root = stage.hero(t, { stroke: .235, drop: .18, blink: pulse(18.69, 18.79, 18.83, 18.96, t) });
  root.rotation.set(-.036 + .145 * startle, .08 * listen, -.068 * listen + .026 * cos(t * 2.64), 'ZYX');
  stage.draw(c);
  if (stage.show('lights')) {
    c.save();
    c.globalCompositeOperation = 'screen';
    halo(c, 1165 - 759 * move, 262 + 51 * sin(t * 1.83), 921, '#f4a836', .136);
    c.restore();
  }
  finish(c, stage, .83);
}

function returnHome(c, t, stage) {
  const view = rise(168.51, 174.36, t), retreat = rise(172.78, 174.27, t);
  const flick = pulse(172.77, 172.96, 173.04, 173.39, t);
  const image = light(c, stage, t, false, -36, -100);
  c.fillStyle = '#0f416e83'; c.fillRect(0, 0, 1920, 1080);
  if (stage.show('city')) {
    chime(c, t, 1677 - 59 * view, 66, -.21 * sin(t * 3.15));
    c.drawImage(stage.once('tools', table), -356, 329);
  }
  if (stage.show('particles')) rain(c, t, .86, stage.detail, .57);
  stage.point([-.76 + 1.34 * view, 7.9 + 1.34 * view, 5.43 + 8.3 * view], [0, 0, 0], 33.5 + 4 * view);
  stage.lights({ key: 0xffe098, fill: 0x8cdfef, rim: 0xffd586, power: [2.36, 1.34, 3.94, .5] });
  const parasol = stage.once('parasol', () => umbrella(stage));
  parasol.visible = stage.show('city');
  parasol.scale.setScalar(1.28);
  parasol.rotation.set(PI, .084 * t, -.059 + .012 * sin(t * 2), 'XYZ');
  stage.place(parasol, 955 + 86 * (1 - view), 817 - 183 * view, stage.camera.position.length() + 1.7 * view);
  const scene = stage.buffer('return');
  stage.draw(scene);
  c.drawImage(scene.canvas, 0, 0, 1920, 1080);
  const h = -(1.393 + .12 * view), r = 4.06 + .25 * view;
  const mid = stage.project(parasol, 0, h, 0);
  const rim = new Path2D();
  let minX = 1920, maxX = 0;
  for (let j = 0; j <= ribs; j++) {
    const a = j * TAU / ribs;
    const [x, y] = stage.project(parasol, r * cos(a), h, r * sin(a));
    rim.lineTo(x, y + 2.5 * sin(t * 4 + a * 6));
    minX = Math.min(minX, x);
    maxX = Math.max(maxX, x);
  }
  rim.closePath();
  const w = (maxX - minX) * .5;
  const edge = stage.project(parasol, 0, -7.41, 0);
  const rodRadius = .146 * w / r;
  c.save();
  c.clip(rim);
  if (stage.show('water')) {
    c.fillStyle = wash(c, mid[1] - w * .6, mid[1] + w * .47, '#193855a8', '#257788d9', '#0a4554ed', '#112c4ce6');
    c.fillRect(0, 0, 1920, 1080);
    c.save(); c.globalCompositeOperation = 'screen'; c.globalAlpha = .23;
    c.scale(-1, -1); c.drawImage(image.mid, -2020, -1222); c.restore();
    halo(c, mid[0] + w * .34, mid[1] - w * .12, w, '#84edd3', .66);
  }
  parasol.visible = false;
  const root = stage.hero(1.2 * t, { stroke: .29, flap: .61 * flick, fold: .32, wet: 1, blink: .35 * retreat });
  const size = w * (.144 - .031 * view) * stage.units(stage.camera.position.length());
  root.scale.setScalar(size);
  const drift = (t - 168.5) / 5.5;
  root.rotation.set(-.41 + .5 * view, -.38 - drift * .29, .08 - .23 * view + .22 * flick, 'ZYX');
  stage.place(root, mid[0] + w * (-.81 + 1.34 * drift + .32 * retreat), mid[1] + w * (.042 + .11 * sin(drift * 5.1)));
  const shade = stage.buffer('silhouette');
  stage.draw(shade);
  shade.globalCompositeOperation = 'source-atop';
  shade.fillStyle = '#051c37e2'; shade.fillRect(0, 0, 1920, 1080);
  shade.globalCompositeOperation = 'source-over';
  if (stage.show('model')) {
    const [x, y] = stage.project(stage.whale.eyes[0], 0, 0, .1);
    oval(shade, '#fff8c7', x, y, .014 * w);
    halo(shade, x, y, w * .11, '#ffe48e', .53);
    c.save();
    c.globalAlpha = .93 - .39 * retreat;
    const bands = stage.detail ? 360 : 142, sheet = shade.canvas;
    for (let i = 0; i < bands; i++) {
      const v = i / bands, offset = 4 * sin(126 * v + 4 * t) + 1.52 * cos(v * 212 - 6.5 * t);
      c.drawImage(sheet, 0, v * sheet.height, sheet.width, sheet.height / bands,
        offset, v * 1080, 1920, 1080 / bands + .8);
    }
    c.restore();
  }
  if (stage.show('water')) {
    if (stage.show('lights')) causticLight(c, t, stage, .36, .67);
    ripples(c, t, 34, mid[0] - w, mid[1] - w * .61, w * 2, w * 1.38, .54, 1.35);
    ring(c, mid[0] + w * .078, mid[1], (t - 172.91) * 398, .55, .83 * pulse(172.91, 173.03, 173.22, 173.92, t), 1.24);
  }
  // 把傘柄在水面以上的一段放回最上層。下半段仍隔著水色。
  if (stage.show('city')) {
    c.beginPath();
    c.moveTo(mid[0] - rodRadius, mid[1]); c.lineTo(edge[0] - rodRadius * 1.79, edge[1]);
    c.lineTo(edge[0] + rodRadius * 1.79, edge[1]); c.lineTo(mid[0] + rodRadius, mid[1]); c.closePath();
    c.clip(); c.drawImage(scene.canvas, 0, 0, 1920, 1080);
  }
  c.restore();
  if (stage.show('water')) {
    path(c, rim, null, '#ffbf87a8', 8);
    path(c, rim, null, '#f7fffecd', 2);
    ring(c, mid[0], mid[1], rodRadius * 1.37, .6, .79);
    for (let j = 0; j < 9; j++) {
      const a = j * .49;
      const [x, y] = stage.project(parasol, r * cos(a), h, r * sin(a));
      crown(c, x, y, wrap(.91 * t + j * .431), 1.24);
    }
  }
  if (stage.show('particles')) rain(c, t, .68, stage.detail, 1.43);
  finish(c, stage, .78);
  c.fillStyle = 'rgba(6,27,45,' + rise(173.61, 174.21, t) + ')';
  c.fillRect(0, 0, 1920, 1080);
}

// 片名直接寫成筆勢和筆壓。每一筆由多束分叉的筆毫掃過，不依賴使用者的系統字型。
function lettering() {
  const img = canvas(1536, 820), c = img.getContext('2d'), rand = createPRNG(3059);
  c.translate(96, 88); c.scale(6.22, 6.22); c.transform(1, -.061, -.062, 1, 0, 11);
  function brush(...keys) {
    const points = [];
    for (let i = 0; i + 1 < keys.length; i++) {
      const a = keys[i - 1] || keys[i], b = keys[i], d = keys[i + 1], e = keys[i + 2] || d;
      const count = 6 + Math.ceil(Math.hypot(b[0] - d[0], b[1] - d[1]));
      for (let j = 0; j < count; j++) {
        const t = j / count;
        points.push(a.map((v, k) => b[k] + .5 * t * ((d[k] - v) + t * (2 * v - 5 * b[k] +
          4 * d[k] - e[k] + t * (3 * (b[k] - d[k]) + e[k] - v)))));
      }
    }
    points.push(keys.at(-1));
    for (let j = 0; j < 53; j++) {
      const ratio = (j - 26) / 26;
      const stray = Math.abs(ratio) > .8;
      c.beginPath();
      const cutoff = stray ? rand() * .23 : rand() * .046;
      const offset = stray ? rand() * .64 : rand() * .23;
      points.forEach(([x, y, w], i) => {
        if (i / points.length > 1 - cutoff) return;
        const prev = points[Math.max(0, i - 1)], next = points[Math.min(i + 1, points.length - 1)];
        const tilt = Math.atan2(next[1] - prev[1], next[0] - prev[0]) + .44;
        const scale = w * ratio * .61 + offset + rand() * .16;
        c.lineTo(x - scale * sin(tilt), y + scale * cos(tilt));
      });
      c.lineWidth = stray ? .12 + rand() * .19 : .43 + rand() * .27;
      c.strokeStyle = stray ? '#f2d17baf' : (j % 8 ? '#fff2cd' : '#f9df9e');
      c.stroke();
    }
  }
  brush([26, -3, 2], [27, 3, 7], [11, 23, 5], [8, 26, 6], [25, 25, .3]);
  brush([37, 14, 1], [37, 19, 8], [20, 39, 4], [6, 52, 8], [18, 50, 4], [38, 46, .2]);
  brush([31, 37, .5], [36, 43, 6], [40, 53, 2]);
  brush([22, 49, 1], [24, 57, 7], [22, 82, 5], [19, 93, 6], [13, 87, .1]);
  brush([11, 63, .5], [8, 72, 7], [2, 79, 3]);
  brush([31, 61, .4], [37, 68, 7], [40, 77, .6]);
  brush([85, 2, 2], [87, 7, 8], [67, 16, 4], [48, 20, .5]);
  brush([46, 16, 1], [51, 24, 8], [48, 69, 6], [48, 81, 8], [66, 67, .35]);
  brush([50, 47, 1], [63, 46, 4], [84, 40, 7], [96, 42, 2]);
  brush([64, 15, 1], [68, 25, 8], [76, 64, 5], [83, 81, 7], [99, 96, 9], [99, 75, .1]);
  brush([76, 84, .4], [112, 54, .2], [139, 9, .05]);
  // 鯨
  c.translate(113, 1);
  brush([25, -3, .3], [26, 2, 8], [14, 19, 4], [0, 32, .3]);
  brush([17, 16, 2], [36, 11, 6], [40, 14, 7], [25, 32, 2]);
  brush([9, 30, 1], [12, 38, 6], [12, 65, 4], [14, 71, 1]);
  brush([13, 35, 2], [40, 30, 6], [45, 33, 7], [41, 63, 4], [38, 68, .8]);
  brush([12, 49, 1], [31, 46, 4], [40, 47, .6]);
  brush([23, 35, 1], [27, 39, 5], [24, 66, 2]);
  brush([11, 67, 3], [36, 62, 5], [44, 64, 1]);
  brush([10, 77, 1], [8, 86, 7], [2, 91, 2]);
  brush([18, 77, .4], [21, 84, 6], [22, 91, .5]);
  brush([29, 74, .7], [33, 80, 6], [35, 87, .4]);
  brush([39, 71, .4], [44, 75, 7], [48, 81, 1]);
  brush([65, -1, .2], [74, 5, 7], [75, 14, 2]);
  brush([45, 20, .2], [52, 23, 5], [87, 17, 6], [101, 19, 1]);
  brush([55, 33, .7], [59, 40, 6], [59, 55, 5], [62, 60, .3]);
  brush([57, 37, 1], [88, 31, 6], [91, 35, 7], [86, 54, 3]);
  brush([59, 55, 2], [82, 51, 5], [91, 53, 1]);
  brush([70, 53, 2], [74, 59, 7], [72, 90, 6], [69, 96, 7], [56, 87, 0]);
  brush([60, 65, .4], [59, 72, 7], [48, 87, .2]);
  brush([81, 64, .3], [91, 71, 5], [101, 88, 7], [112, 93, .2]);
  return img;
}

function title(c, t, stage) {
  c.fillStyle = '#061b2d'; c.fillRect(0, 0, 1920, 1080);
  const clear = rise(174, 175.17, t);
  c.save();
  c.globalAlpha = clear;
  if (stage.show('lights')) {
    halo(c, 983, 460, 934, '#12596a', .69);
    halo(c, 770, 233, 491, '#309dac', .19);
  }
  if (stage.show('particles')) {
    for (let i = 0; i < 319; i++) {
      const x = wrap(i * 399.342 - t * (3 + i % 13), 2000) - 40;
      const y = wrap(i * 673.883 + 6 * sin(i + t) + t * 7, 1120) - 20;
      const r = (1.66 + 1.36 * sin(i * 168.45 + t)) * Math.min(1, Math.abs(y - 451) / 290);
      if (i % 7 === 0) halo(c, x, y, r * 11, '#ffdc85', .26);
      oval(c, i % 7 ? '#9de9dba2' : '#fff4bd', x, y, r);
    }
  }
  c.restore();
  if (stage.show('water')) for (const [j, at] of [175.75, 176.2, 176.85].entries()) {
    const dt = t - at;
    const x = 621 + 337 * j, y = j === 1 ? 832 : 767;
    if (dt < 0 && dt >= -.53) {
      const h = y + (dt + .21 * dt * dt) * 1757;
      dew(c, x, h - 7, 8.5, 2.73);
      pen(c, '#e9ebbb6f', 2, x, h - 29, x, h - 123);
    }
    if (dt >= 0) {
      const size = sqrt(dt) * 623;
      const k = 1 - rise(.02, 2.56, dt);
      halo(c, x, y, 153, '#ffc45a', .39 * exp(-2.99 * dt));
      crown(c, x, y, dt, 1.34, '#fff9ce');
      ring(c, x, y, size, .21, k, 1.93);
      ring(c, x, y, size * .61, .218, k * .81, 1.52);
    }
  }
  const tint = rise(175.62, 177.29, t);
  c.save();
  c.globalAlpha = tint;
  const w = 889 + 92 * (1 - tint);
  c.drawImage(stage.once('lettering', lettering), 929 - w / 2, 438 - w * .267, w, w * .534);
  c.globalAlpha *= rise(176.83, 177.46, t);
  group(c, 1405, 578, -.066, .8, .8, () => {
    c.fillStyle = '#d53f2a'; c.fillRect(-40, -55, 80, 110);
    c.strokeStyle = '#ffe39c'; c.lineWidth = 3; c.strokeRect(-35, -49, 70, 98);
    path(c, 'M-19 -32Q-14 18 -25 30M0 -24L0 22M20 -31L20 33', null, '#fff2c0', 7);
  });
  c.restore();
  finish(c, stage, .87);
  if (t > 179.07) {
    c.fillStyle = 'rgba(2,7,16,' + rise(179.07, 179.997, t) + ')';
    c.fillRect(0, 0, 1920, 1080);
  }
}
