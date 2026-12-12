// 山城街道。攝影機、紙鯨、挑簷和纜線都用同一座標系，沿 -Z 方向入巷。
// 樓板、木料和瓦壟分段合併實例，廊燈、門面、路面另有各自的手繪材質。
import { THREE } from '../../engine/three.js';
import { texture, craft } from './craft.js?v=55483027284a';
import { canvas, TAU, createPRNG, rise, pulse, clamp, lerp, wrap, oval, pen, path, wash, palette, halo,
  group, finish } from './art.js?v=55483027284a';
import { makeSky } from './tide.js?v=55483027284a';
import { rain, ripples, crown, ring } from './rain.js?v=55483027284a';

const { PI, sin, cos, sqrt, abs } = Math;
const ink = '#101e30', patina = '#21505a', chestnut = '#702c21';
const facadeWidth = 6.72, count = 26;
// 為直式木牌刻的單線字，保證網站、手機與離線交付共用筆畫。
const glyphs = {
  川: 'M21 12Q26 66 9 90M49 14V79M82 8V92',
  月: 'M21 8Q26 76 8 92M23 10H79V90L63 86M23 37H77M22 64H77',
  日: 'M21 12V91M20 14H81V91M24 48H81M22 86H81',
  山: 'M49 8V79M13 32V85L85 78M86 30V88',
  三: 'M18 17H78M24 47H71M10 82H91',
  井: 'M9 29H89M4 59H94M34 9Q41 71 15 92M66 7V92',
  青: 'M17 13H82M22 27H77M7 41H92M50 4V41M26 52V93M26 51H74V94L61 91M29 65H71M28 77H71',
  茶: 'M8 17H92M32 5V28M68 5V28M50 28Q30 49 5 54M49 30L94 53M21 61H79M50 48V95M32 75L12 89M69 75L87 90',
  木: 'M10 31H89M51 6V94M47 32Q31 66 6 79M55 32Q71 66 94 77',
  米: 'M7 43H92M50 6V94M46 43Q34 67 7 84M54 45Q68 69 92 81M16 12L32 31M82 12L66 31',
  雨: 'M8 11H92M14 31V92M15 31H85V93L74 91M50 14V91M26 46L37 52M61 46L73 52M26 67L37 73M61 67L73 73',
  舟: 'M44 5L36 18M24 18Q27 81 10 94M24 19H76V92L61 89M6 52H95M42 29L54 42M41 62L55 76',
};
const slats = ['山月', '茶', '三井', '米', '青山', '日月', '木舟', '雨川'];
function signboard(i) {
  const img = canvas(192, 448), c = img.getContext('2d'), rand = createPRNG(220 + i);
  const v = i % 4, s = slats[i];
  const lit = v < 2;
  c.fillStyle = [wash(c, 0, 432, '#98362d', '#e54219', '#aa2f33'), wash(c, 0, 432, '#ffc258', '#ffeebe', '#e89d39'),
    wash(c, 0, 432, '#192638', '#2a6368', '#142637'), wash(c, 0, 432, '#4a1b27', '#76272b', '#271825')][v];
  c.fillRect(0, 0, 192, 448);
  const print = v === 1 ? '#9a2923' : lit ? '#fff7c7' : '#ffd787';
  c.strokeStyle = print;
  c.lineWidth = 4; c.strokeRect(9, 9, 174, 430);
  c.lineWidth = 2; c.strokeRect(16, 16, 160, 416);
  c.lineJoin = 'round'; c.lineCap = 'round';
  for (let j = 0; j < s.length; j++) group(c, 31, 65 + 171 * j + 87 * (2 - s.length), -.052, 1.36, 1.43, () => {
    c.transform(1, -.021, -.041, 1, 0, 0);
    path(c, glyphs[s[j]], null, print, 8.13);
  });
  for (const y of [38, 411]) {
    oval(c, print, 96, y, 8);
    pen(c, print, 2.7, 34, y, 78, y);
    pen(c, print, 2.7, 113, y, 158, y);
  }
  for (let j = 0; j < 4708; j++) {
    c.fillStyle = j % 3 ? '#0a0c1328' : '#ffeeb437';
    c.fillRect(192 * rand(), 448 * rand(), rand() * 4, rand() * 3);
  }
  return texture(img);
}

function panelPaint(i) {
  const img = canvas(768, 768), c = img.getContext('2d'), rand = createPRNG(78511 + i);
  c.fillStyle = ['#255462', '#8f422c', '#374457', '#476764', '#6d3530', '#316167'][i];
  c.fillRect(0, 0, 768, 768);
  for (let j = 0; j < 22; j++) {
    const y = j * 36;
    for (let k = 0; k < 13; k++) {
      const x = k * 69 - (j % 2) * 34;
      c.fillStyle = rand() < .66 ? '#ffec9a19' : '#08142732';
      c.fillRect(x, y, 68, 34);
      pen(c, '#172a3593', 3, x, y, x + 69, y, x + 69, y + 36);
      pen(c, '#e9f7d442', 2, x, y + 4, x + 66, y + 4);
    }
  }
  const frames = i % 3 === 1 ? 3 : 2;
  for (let j = 0; j < frames; j++) {
    const w = (688 - 26 * (frames - 1)) / frames, h = 381 + 51 * sin(i * 1.76 + j);
    const x = 40 + (w + 26) * j, y = 146;
    c.fillStyle = '#101b26'; c.fillRect(x - 19, y - 23, w + 38, h + 69);
    c.fillStyle = '#742e22'; c.fillRect(x - 13, y - 12, w + 32, h + 46);
    c.save();
    c.beginPath(); c.rect(x, y, w, h); c.clip();
    const lit = rand() > .23;
    c.fillStyle = lit ? wash(c, y, y + h, '#bd532a', '#ffe497', '#fda137', '#ce5725')
      : wash(c, y, y + h, '#142234', '#21516c', '#5aa3a1', '#162133');
    c.fillRect(x, y, w, h);
    if (lit) {
      for (let a = 0; a < 6; a++) {
        const v = x + w * rand();
        const ht = 25 + rand() * 113;
        c.fillStyle = '#8f4c3099';
        c.fillRect(v, y + h - ht, 45, ht);
        oval(c, '#7637289e', v + 22, y + h - ht, 22);
      }
      halo(c, x + w * rand(), y + 161, 190, '#fff1b0', .77);
    }
    const wood = lit ? '#51242a' : '#0e2231';
    for (let k = 0; k < 4; k++) {
      const left = x + w * k / 4;
      pen(c, wood, 11, left, y, left, y + h);
      for (const v of [y, y + h - 101]) {
        pen(c, wood, 6, left, v + 42, left + w / 8, v - 2, left + w / 4, v + 42, left + w / 8, v + 96, left, v + 42);
        if (i % 2) oval(c, wood, left + w / 8, v + 43, 20, 28, 0, 5);
      }
    }
    for (const u of [.26, .49, .74]) pen(c, wood, 12, x, y + h * u, x + w, y + h * u);
    c.restore();
    for (const v of [y - 15, y + h + 15]) {
      pen(c, '#381925', 11, x - 12, v, x + w + 12, v);
      pen(c, '#ea9351', 3, x - 12, v - 6, x + w + 12, v - 6);
    }
    if (lit) halo(c, x + w * .5, y + h * .66, w * .9, '#f39823', .23);
  }
  for (const y of [65, 89, 663, 718]) {
    pen(c, '#122335', 21, 0, y, 768, y); pen(c, '#ffc46c97', 3, 0, y + 9, 768, y + 9);
  }
  for (let j = 0; j < 13; j++) {
    const x = 26 + j * 61;
    pen(c, '#ffac6094', 3.4, x, 667, x + 29, 693, x + 57, 667);
    oval(c, '#ffaa588e', x + 29, 700, 6);
  }
  c.fillStyle = wash(c, 0, 768, '#041027df', [.29, '#06122a00'], [.74, '#04112200'], '#08142366');
  c.fillRect(0, 0, 768, 768);
  for (let n = 0; n < 43971; n++) {
    c.fillStyle = n % 2 ? '#fff6b124' : '#07122a37';
    c.fillRect(rand() * 768, rand() * 768, 1 + rand() * 4, 1 + rand() * 6);
  }
  return texture(img);
}

function lanternPaint() {
  const img = canvas(512, 384), c = img.getContext('2d');
  c.fillStyle = wash(c, 0, 384, '#310f18', '#a81a15', '#f51d13', '#bc131a', '#3b1121');
  c.fillRect(0, 0, 512, 384);
  for (const x of [0, 128, 256, 384, 512]) {
    group(c, x, 193, 0, .49, 1, () => {
      halo(c, 0, 0, 182, '#ff9416', .93, .26);
      halo(c, 0, 0, 103, '#ffeeb2', .54);
    });
  }
  for (let i = 0; i <= 34; i++) {
    const y = i * 384 / 34;
    pen(c, '#7a1b2398', 2.07, 0, y, 512, y);
    pen(c, '#ffaa634f', 1.91, 0, y + 3, 512, y + 3);
  }
  for (let x = 0; x < 512; x += 64) pen(c, '#7a1b2348', 1.8, x, 0, x, 384);
  for (const y of [56, 71, 313, 328]) pen(c, '#fd9239', 5, 0, y, 512, y);
  return texture(img);
}

function paving() {
  const img = canvas(1024, 1024), c = img.getContext('2d'), rand = createPRNG(74561);
  c.fillStyle = '#111c29'; c.fillRect(0, 0, 1024, 1024);
  for (let j = 0; j < 22; j++) for (let i = 0; i < 9; i++) {
    const x = (i - .5 * (j % 2)) * 128 + 2, y = j * 1024 / 22 + 1;
    c.fillStyle = ['#526371', '#374759', '#5a6264', '#485466', '#384f5b'][Math.floor(5 * rand())];
    c.beginPath(); c.roundRect(x, y, 124, 43, 4); c.fill();
    pen(c, '#9ac7b38a', 2, x + 4, y + 41, x + 3, y + 1, x + 117, y + 1);
    for (let n = 0; n < 130; n++) {
      c.fillStyle = rand() < .52 ? '#ffe2982c' : '#1c0e263d';
      c.fillRect(x + rand() * 125, y + rand() * 41, rand() * 6, rand() * 3);
    }
  }
  c.fillStyle = palette(c.createLinearGradient(0, 0, 1024, 0), '#060e18ea', '#0910235e', '#5790a002', '#09102361', '#08101ace');
  c.fillRect(0, 0, 1024, 1024);
  for (let i = 0; i < 6; i++) {
    const x = i % 2 ? 787 : 231;
    halo(c, x, 24 + 169 * i, 229, '#ff8929', .29);
  }
  return texture(img, true);
}

function lane(stage) {
  const root = new THREE.Group();
  root.name = '雨川老街';
  stage.scene.add(root);
  const rand = createPRNG(901483);
  const panels = Array.from({ length: 6 }, (_, i) => panelPaint(i));
  const signs = slats.map((_, i) => signboard(i));
  const floor = road(stage);
  root.add(floor.mesh);
  const clusters = [], lamps = [];
  const plane = new THREE.PlaneGeometry(), moon = new THREE.SphereGeometry(1, 24, 18);
  const lanternMat = new THREE.MeshBasicMaterial({ toneMapped: false, map: lanternPaint() });
  const sheets = new Map();
  function sheet(parent, map, x, y, z, w, h, angle, tilt = 0) {
    if (!sheets.has(map)) sheets.set(map, new THREE.MeshBasicMaterial({ map, side: THREE.DoubleSide, toneMapped: false }));
    const mesh = new THREE.Mesh(plane, sheets.get(map));
    mesh.position.set(x, y, z); mesh.scale.set(w, h, 1); mesh.rotation.set(tilt, angle, 0, 'YXZ');
    parent.add(mesh);
  }
  for (let cluster = 0; cluster < count; cluster += 3) {
    const batch = new THREE.Group(), { box, rod, bead, build } = craft(batch);
    root.add(batch);
    clusters.push({ batch, begin: cluster * facadeWidth, end: (cluster + 3) * facadeWidth });
    const attachLantern = (x, y, z, r, cord) => {
      const lamp = new THREE.Mesh(moon, lanternMat);
      lamp.position.set(x, y, z); lamp.scale.set(r, r * 1.22, r);
      batch.add(lamp);
      lamps.push({ lamp, x, y, z, r, cord });
      rod(ink, [x, y + r, z], [x, y + cord, z], .019);
      for (const sign of [-1, 1]) {
        const a = y + sign * 1.06 * r;
        rod('#311a2a', [x, a - .077, z], [x, a + .077, z], r * .52);
        rod('#cd7c26', [x, a - .033, z], [x, a + .033, z], r * .535);
      }
      rod('#cd4222', [x, y - 1.11 * r, z], [x, y - 2.18 * r, z], .033);
      bead('#f6b044', x, y - r * 1.45, z, .069, .078, .069, true);
    };
    for (let i = cluster; i < Math.min(count, cluster + 3); i++) {
      const center = -(i - .63) * facadeWidth, w = facadeWidth;
      for (const side of [1, -1]) {
        const deep = 4.21 + .93 * rand(), x = side * deep;
        const levels = 2 + Math.floor(rand() * 3.1);
        const height = 3.67 + rand() * .33;
        const panel = Math.floor(rand() * panels.length);
        const trim = [patina, chestnut, '#244656', '#373352'][i % 4];
        const roof = i % 3 ? '#203749' : '#24414b';
        const wood = i % 2 ? '#57272a' : '#342431';
        box(trim, x + side * 3.11, height * levels * .5 - .21, center, 6.21, height * levels + .37, w + .028);
        for (let j = 0; j < levels; j++) {
          const base = height * j, ceil = height + base;
          sheet(batch, panels[(panel + j * 2) % panels.length], x - side * .017, base + height * .5, center,
            w, height, -side * PI / 2);
          // 牆外的梁、窗楣和直立半圓柱打破門面平面，燈籠穿過時可見前後視差。
          for (const d of [-1, 1]) {
            const z = center + d * (w / 2 - .183);
            rod(wood, [x, base, z], [x, ceil, z], .173);
            box('#af6636', x - .04 * side, ceil - .437, z, .41, .104, .411);
            box('#51272a', x - .04 * side, ceil - .21, z, .46, .31, .461);
          }
          box(wood, x, ceil - .155, center, .421, .338, w);
          box('#a76036', x - side * .096, ceil - .306, center, .243, .061, w);
          const balcony = j > 0 && (j + i + side) % 3 !== 0;
          const p = balcony ? 1.09 : .31;
          box(ink, x - side * p / 2, base + .134, center, p + .28, .27, w);
          if (balcony) {
            const frame = x - side * p;
            for (const h of [.38, .53, 1.33]) box(h > 1 ? wood : ink, frame, base + h, center, .087, .092, w);
            for (let k = -8; k <= 8; k++) {
              const z = center + w * k / 17;
              box(ink, frame, base + .84, z, .062, .96, .062);
              if (k % 3 === 1) box('#f98531', frame, base + 1.21, z, .089, .091, .091);
            }
            if (rand() < .81) {
              const z = center + 1.58 * sin(i * .61 + j);
              box('#903720', frame + side * .21, base + .61, z, .53, .57, 1.26);
              for (let l = 0; l < 10; l++) {
                const d = rand() - .5, h = .27 + rand() * .49;
                bead(l % 3 ? '#1c5348' : '#647c41', frame + .21 * side + d * .69, base + h + .78, z + rand() * 1.42 - .7,
                  .24 + rand() * .11, h, .29);
              }
            }
          }
          if (!j || j === levels - 1 || rand() < .46) {
            const eave = j === levels - 1 ? 1.65 : 1.31;
            const ridge = [x - side * .01, ceil + .022];
            const lower = [x - side * eave, ceil - .477];
            box(roof, x - side * eave * .48, ceil - .282, center, eave * 1.079, .121, w, 0, 0, side * .334);
            for (let k = 0; k < 19; k++) {
              const z = center + (k / 18 - .5) * (w - .14);
              const lift = .132 * (k / 9 - 1) ** 6;
              const tone = k % 2 ? '#415f65' : '#233549';
              rod(tone, [ridge[0], ridge[1], z], [lower[0], lower[1] + lift, z], k % 2 ? .079 : .105);
              if (j === 0 && k % 3 === 0) {
                rod(wood, [x, ceil - 1.28, z], [lower[0], lower[1] - .08, z], .066);
                rod('#b76535', [lower[0], lower[1] + .04, z], [lower[0], lower[1] + .041, z + .144], .08);
              }
            }
            rod(ink, [lower[0], lower[1] - .072, center - w * .5], [lower[0], lower[1] - .072, center + w * .5], .119);
          }
        }
        const top = height * levels;
        // 雙坡瓦頂、脊樑與水塔。
        for (const d of [-1, 1]) {
          box(roof, x + side * 3.05, top + .61, center + d * 1.72, 8.24, .17, 3.78, d * .411);
          for (let k = 0; k < 16; k++) {
            const u = x + side * (k * .537 - 1);
            rod('#365369', [u, top + 1.45, center], [u, top - .076, center + 3.37 * d], .092);
          }
        }
        rod(ink, [x - side * 1.48, top + 1.44, center], [x + side * 7.28, top + 1.44, center], .19);
        if (i % 2) {
          const tx = x + side * 2.51;
          rod('#74878a', [tx, top + .7, center], [tx, top + 2.83, center], .89);
          for (let h = 1; h < 3; h += .53) rod('#33505c', [tx, top + h, center], [tx, top + h + .062, center], .916);
          rod('#292e3a', [x, top, center + 2], [x, top + 3.83, center + 2], .062);
          for (let n = 0; n < 4; n++) rod(ink, [x, top + 3.7 - n * .19, center + 1.48], [x, top + 3.7 - n * .19, center + 2.52], .023);
        }
        const lampX = x - side * (1.19 + .139 * cos(i)), lampY = height - 1.33;
        attachLantern(lampX, lampY, center + 1.77, .39 + rand() * .13, .91);
        if (i % 3 !== 0) attachLantern(lampX, lampY + .065, center - 1.45, .355, .92);
        const sx = x - side * 1.88, sz = center - 2.878;
        const signH = i % 3 === 1 ? 2.01 : 2.844, sy = 3.82 + .93 * sin(5.167 * i + side);
        const banner = signs[(i * 3 + (side > 0 ? 5 : 0) + Math.floor(i / 4)) % signs.length];
        box(wood, sx, sy, sz, 1.322, signH + .11, .241);
        for (const d of [-1, 1]) {
          sheet(batch, banner, sx, sy, sz + d * .131, 1.237, signH, d > 0 ? 0 : PI);
          box('#272338', x - side * 1.29, sy + d * (signH * .5 + .112), sz, 2.82, .091, .147);
        }
        // 實體巷邊石階、雨槽和門前長凳。
        box('#42545c', x, .185, center, 1.83, .37, w);
        box('#8c8164', x - side * .76, .325, center, .46, .105, w);
        box('#13212c', x - side * 1.12, .006, center, .28, .026, w);
        for (let k = -5; k <= 5; k++) box('#394046', x - side * 1.12, .029, center + k * .614, .328, .032, .104);
        if (rand() < .68) {
          box(wood, x - side * .71, .852, center + .96, .76, .154, 1.95);
          for (const offset of [.19, 1.71]) box(chestnut, x - side * .71, .516, center + offset, .61, .68, .115);
        }
      }
      // 電線以等分懸鏈垂弧連到下一座門樓，另有跨巷的燈籠。
      if (i % 2) {
        const h = 6.92 + sin(i * 1.72) * .74;
        const cable = (u, j) => [10 * (u - .5), h - 1.18 * sin(PI * u) + .143 * j,
          center + u * 1.36 + j * .235];
        for (let j = 0; j < 3; j++) for (let k = 0; k < 13; k++) rod(ink, cable(k / 13, j), cable((k + 1) / 13, j), .024 + j * .008);
        for (let k = 0; k < 5; k++) {
          const [x, y, z] = cable(.19 + .154 * k, 0);
          attachLantern(x, y - .84, z, .321, .867);
        }
      }
      const side = i % 4 ? 1 : -1;
      if (i % 3 === 0) {
        const pole = -3.74 * side, top = i < 17 ? 8.68 : 11.32;
        rod('#393238', [pole, 0, center], [pole, top + .41, center], .14);
        box(ink, pole, top, center, 2.26, .082, .16);
        for (let strand = -2; strand <= 2; strand++) {
          const x = pole + .49 * strand;
          bead('#8ea891', x, top + .12, center, .09, .19, .09);
          const line = u => [x + u * (i % 4 === 0 ? -7.48 : i % 4 === 1 ? 7.48 : 0),
            top + .24 + u * (i === 15 ? 2.64 : 0) - (1.42 + .15 * strand) * sin(PI * u), center - 3 * w * u];
          for (let k = 0; k < 14; k++) rod(ink, line(k / 14), line((k + 1) / 14), .024);
        }
      }
    }
    if (cluster === 12) {
      for (const [z, y, r] of [[-63.08, 3.59, .421], [-68.74, 2.72, .37], [-75.1, 3.05, .43],
        [-81.08, 3.11, .39], [-87.21, 2.54, .43], [-92.4, 3.64, .417]]) {
        const x = .41 + .1 * sin(z);
        const cord = 4.69 - y;
        attachLantern(x, y, z, r, cord);
        rod(ink, [4.74, 5.21, z], [x, 4.69, z], .023);
        rod(ink, [x, 4.69, z], [-4.74, 5.63, z + .53], .023);
      }
    }
    build();
  }
  return { root, clusters, lamps, floor };
}

// 倒置相機在石板下拍到同一排燈，片段著色器在真正的路面座標內擾動倒影。
// 各水圈有獨立的週期與落點，鏡頭向前移動時仍然黏在地面。
function road(stage) {
  const tile = paving();
  const uniforms = {
    stones: { value: tile }, mirror: { value: null }, wet: { value: 0 }, time: { value: 0 },
  };
  const material = new THREE.ShaderMaterial({
    uniforms,
    vertexShader: `
      varying vec3 pavement;
      varying vec4 clip;
      void main() {
        vec4 world = modelMatrix * vec4(position,1.);
        pavement = world.xyz;
        gl_Position = clip = projectionMatrix * viewMatrix * world;
      }`,
    fragmentShader: `
      uniform sampler2D stones;
      uniform sampler2D mirror;
      uniform float wet;
      uniform float time;
      varying vec3 pavement;
      varying vec4 clip;
      vec2 rand2(vec2 p){
        vec3 p3 = fract(vec3(p.xyx) * vec3(.1031,.1030,.0973));
        p3 += dot(p3, p3.yzx + 33.33);
        return fract((p3.xx+p3.yz)*p3.zy);
      }
      void main() {
        vec2 p = pavement.xz;
        vec2 screen = clip.xy / clip.w * .5 + .5;
        float distanceToEye = length(pavement - cameraPosition);
        vec3 color = texture2D(stones, vec2(.5,.0) + p / vec2(10.93,11.21)).rgb;
        if (wet > .0) {
          vec2 current = .7 * sin(p * vec2(72.,36.) + 2.3*time) + sin(p.yx*vec2(56.,39.)-1.8*time);
          vec2 slope = .009 * current + vec2(0.,.02 * sin(p.y * 14. + current.y + time));
          float light = 0.;
          for(int i=0; i<2; i++) {
            vec2 q = p * 1.27 + vec2(17.56,43.17) * float(i);
            vec2 cell = floor(q);
            vec2 center = .16 + .68 * rand2(cell);
            float age = fract(.82 * time + 2.36 * center.y + 3.9*center.x);
            vec2 local = fract(q) - center;
            float dist = length(local);
            float a = dist - .39 * age;
            float r = (1. - smoothstep(.012,.082,abs(a))) * (1. - age) * smoothstep(.0,.07,age);
            float ripple = r * sin(124. * a);
            slope += .079 * local / max(dist,.0001) * ripple;
            light += max(.0, ripple) * .57;
          }
          slope *= 1. - smoothstep(7.,25.,distanceToEye);
          vec2 uv = vec2(screen.x, 1. - screen.y) + slope;
          vec4 image = texture2D(mirror,uv);
          vec3 gloss = image.rgb + (1.-image.a) * vec3(.3,.62,.77);
          float fill = smoothstep(.011,.109,color.g);
          color = .43*color + gloss*(.45 + fill * .38) + vec3(.28,.78,.91)*light;
        }
        color = mix(color,vec3(.139,.379,.443),.86*smoothstep(13.,56.,distanceToEye));
        gl_FragColor = vec4(color,1.);
        #include <colorspace_fragment>
      }`,
  });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(12, 192), material);
  mesh.rotation.x = -PI / 2;
  mesh.position.set(0, -.005, -80);
  const mirror = new THREE.PerspectiveCamera();
  let target;
  function reflect(t, active) {
    const { renderer, camera, scene } = stage;
    uniforms.wet.value = +active;
    uniforms.time.value = t;
    if (!active) return;
    if (!target) {
      target = new THREE.WebGLRenderTarget(16, 9);
      stage.env.onDispose(() => { uniforms.mirror.value = null; target.dispose(); });
    }
    const w = Math.min(stage.detail ? 1232 : 560, stage.env.target.width);
    target.setSize(w, Math.round(w * 9 / 16));
    mirror.copy(camera);
    mirror.position.y *= -1;
    mirror.quaternion.x *= -1;
    mirror.quaternion.z *= -1;
    mirror.updateMatrixWorld();
    const saved = renderer.getRenderTarget();
    try {
      mesh.visible = false;
      renderer.setRenderTarget(target);
      renderer.render(scene, mirror);
    } finally {
      renderer.setRenderTarget(saved);
      mesh.visible = true;
    }
    uniforms.mirror.value = target.texture;
  }
  return { mesh, reflect };
}

function chase(stage, t, wet, climb) {
  const u = t - (wet ? 149 : climb ? 63.5 : 50);
  if (wet) {
    const advance = rise(0, 6.7, u);
    const z = -16 - u * 4.46;
    const eye = [1.41 - 2.31 * advance, .39 + .47 * advance, z];
    stage.point(eye, [.66 * cos(u), 2.19 - .76 * advance, z - 10.2], 56 - 6 * advance, -.054 * sin(1.7 * u));
    return;
  }
  const z = climb ? -99.43 - 6.93 * u : -3 - 8.13 * u;
  const lift = climb ? rise(.37, 5.87, u) : 0;
  const up = climb ? rise(.19, 7.31, u) : 0;
  const slalom = climb ? 2.76 * u : 2.21 * u;
  const x = (1.03 - .54 * lift) * sin(slalom) + .16 * sin(3 * slalom);
  const y = 2.426 + .63 * sin(1.48 * u + .26) + .32 * sin(3.161 * u) + 19.14 * up;
  const whale = stage.hero(1.47 * t, { stroke: .92 + .21 * cos(slalom), drop: .16, flap: .21 * sin(4.13 * u) });
  whale.position.set(x, y, z);
  whale.scale.setScalar(.572 - .044 * lift);
  const pitch = .148 * cos(1.48 * u) + .163 * cos(3.16 * u) + 1.17 * lift;
  const yaw = PI / 2 - .5 * cos(slalom) - .203 * cos(u * 3.91);
  const bank = .56 * sin(slalom - .21) - .27 * sin(slalom * 1.74) + (climb ? TAU * rise(2.18, 4.63, u) : 0);
  whale.rotation.set(bank, yaw, pitch, 'YZX');
  const slip = climb ? .57 * sin(u * 1.27) : .84 * sin(1.31 * u + 1.18);
  const dist = 5.89 - .83 * sin(2.11 * u) - .56 * lift;
  const target = [x * .54 + .19 * sin(u * 4), y + .24 * cos(u * 2.11) + lift * .28, z - .45];
  const eye = [x * .56 + 1.41 * slip, 2.66 + .52 * sin(1.41 * u) + 19.14 * up - 4.79 * lift,
    z + dist - 3.46 * lift];
  const roll = .169 * sin(slalom - .54) - .07 * sin(3.76 * u) +
    (climb ? -TAU * rise(2.87, 5.86, u) : 0);
  stage.point(eye, target, 51.8 + 8.17 * lift + 3.1 * cos(u * 1.84), roll);
}

function facade(stage, t) {
  const u = t - 57;
  const z = -59.91 - 5.731 * u;
  const x = -.93 + .41 * sin(u * 1.77), y = 2 + .77 * sin(2.38 * u + .28) + .73 * rise(4.18, 6.35, u);
  const whale = stage.hero(t * 1.43, { stroke: .93, drop: .16, blink: pulse(60.01, 60.12, 60.14, 60.26, t) });
  whale.position.set(x, y, z);
  whale.scale.setScalar(.536);
  whale.rotation.set(.29 * sin(2.54 * u), PI / 2 - .37 + .14 * sin(2.38 * u + .35), .246 * cos(2.38 * u + .18), 'YZX');
  const pan = .66 * cos(u * 1.77) - .46 * sin(4.18 * u);
  stage.point([1.56 + .207 * cos(u * 1.64) - .57 * pulse(3.12, 3.7, 3.92, 4.44, u), 2.12 + .54 * sin(2.38 * u), z + 1.86 + .77 * pan],
    [x, y - .079 * cos(t * 2.55), z - .24 - .39 * sin(1.14 * u)], 53 + 4.6 * cos(2.69 * u), .077 * sin(2.53 * u));
}

function lightLeak(c, street, stage) {
  if (!stage.show('city') || !stage.show('lights')) return;
  c.save();
  c.globalCompositeOperation = 'screen';
  for (const { lamp, r } of street.lamps) {
    if (!lamp.parent.visible) continue;
    const [x, y, z] = stage.project(lamp);
    if (z < 0 || z >= .997 || x < -212 || x > 2132 || y < -156 || y > 1236) continue;
    const dist = stage.camera.position.distanceTo(lamp.position);
    const radius = r / stage.units(dist);
    const intensity = .45 * rise(.54, 1.97, dist) * (1 - rise(20, 39, dist));
    halo(c, x, y, radius * 3.16, '#ff310a', intensity, .36);
    halo(c, x, y, radius * 1.6, '#ff7219', intensity * .53);
  }
  c.restore();
}

export function alley(c, t, stage, id) {
  const wet = id === 'gutter', climb = id === 'climb', side = id === 'lantern';
  const { camera, scene } = stage;
  const street = stage.once('lane', () => lane(stage));
  street.root.visible = stage.show('city');
  if (side) facade(stage, t);
  else chase(stage, t, wet, climb);
  const up = climb ? rise(64.72, 69.39, t) : 0;
  const travel = -camera.position.z;
  for (const { batch, begin, end } of street.clusters) {
    batch.visible = end >= travel - (climb ? 42 : 9) && begin < travel + (side ? 39 : 58);
  }
  const lift = 37 * sin(t * 1.14) + 353 * up;
  const sky = stage.once('sky', () => makeSky(createPRNG(902174)));
  c.fillStyle = '#154465'; c.fillRect(0, 0, 1920, 1080);
  c.save();
  c.translate(960, 540);
  c.rotate((climb ? -TAU * rise(66.37, 69.36, t) : 0) + (side ? .077 : .11) * sin(t * 2.19));
  c.scale(1.127, 1.127);
  c.drawImage(sky, -1180 + 96 * sin(t * .43), -1185 + lift, 2360, 2380);
  if (stage.show('city')) {
    c.save();
    c.translate(82 * cos(t * .93), (wet ? 192 : 78) + 1027 * up);
    c.scale(1.04, 1.04);
    stage.city(c, .33 * (t - 50));
    c.restore();
    c.fillStyle = wash(c, -340 + up * 986, 479 + up * 926, '#97c4be00', '#85b4b4d1', '#85b4b4');
    c.fillRect(-1290, -454, 2580, 1780);
  }
  c.restore();
  if (wet) {
    c.fillStyle = '#294c659c'; c.fillRect(0, 0, 1920, 1080);
  }
  scene.fog = new THREE.FogExp2(wet ? 0x508695 : 0x85b4b4, (side ? .059 : .038) + .03 * up);
  stage.lights({ key: wet ? 0xb8edfe : 0xffedbf, fill: wet ? 0x9cfbff : 0xffb663, rim: 0xbbedff,
    power: [1.83, 1.2, 2.76, 1.11], exposure: .99, from: [4, 9, 5], edge: [-2, 4, -6] });
  street.floor.reflect(t, wet && stage.show('city') && stage.show('water'));
  const buffer = stage.buffer('lane');
  stage.draw(buffer);
  c.drawImage(buffer.canvas, 0, 0, 1920, 1080);
  if (stage.show('post') && !wet && stage.detail) {
    c.save();
    // 只讓畫面兩側留下短小的徑向拖影，中心的紙鯨與眼睛維持清楚。
    c.globalAlpha = .11;
    for (const zoom of [.977, 1.021]) {
      const x = side ? (zoom - 1) * 996 : 0;
      const w = side ? 1920 : 1920 * zoom;
      c.drawImage(buffer.canvas, 960 + x - w / 2, 540 - 540 * zoom, w, 1080 * zoom);
    }
    c.restore();
  }
  lightLeak(c, street, stage);
  if (stage.show('lights')) {
    c.save(); c.globalCompositeOperation = 'screen';
    halo(c, side ? 1437 : 996, (side ? 343 : 371) + up * 282, 563,
      wet ? '#9ceaff' : '#ffd68b', (side ? .16 : .32) + .24 * up);
    c.restore();
  }
  if (wet) {
    if (stage.show('particles')) {
      rain(c, t, 1, stage.detail, .81);
      rain(c, t + 22.08, .82, stage.detail, 1.57, 12);
    }
    if (stage.show('water')) {
      ripples(c, t, stage.detail ? 62 : 32, -62, 752, 2052, 387, .13, 1.45);
      for (const [i, at] of [149.54, 150.74, 151.89, 153.05, 153.94].entries()) {
        const dt = t - at, x = i % 2 ? 1494 : 441, y = 795 + 41 * cos(i);
        crown(c, x, y, dt, 1.54);
        ring(c, x, y, dt * 346, .15, pulse(0, .05, .28, 1, dt), 2.91);
      }
    }
  }
  finish(c, stage, .81);
}

// 只取攝影機和替身的位置。運鏡與成片使用同一條巷道曲線。
export function lanePath(shot) {
  const proxy = new THREE.Object3D();
  const path = [];
  const probe = {
    hero: () => proxy,
    point: eye => path.push(new THREE.Vector3(...eye)),
  };
  for (let i = 0; i <= 100; i++) {
    const t = lerp(shot.start, shot.end, i / 100);
    if (shot.id === 'lantern') facade(probe, t);
    else chase(probe, t, shot.id === 'gutter', shot.id === 'climb');
  }
  return path;
}
