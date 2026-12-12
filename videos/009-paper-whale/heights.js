// 屋脊以上。燕群帶出山城尺度，懸海在遠景才完整露面，降雨後回到同一個山谷。
import { THREE } from '../../engine/three.js';
import { TAU, canvas, halo, createPRNG, pulse, rise, wrap, lerp, oval, pen, path, group, wash, palette, soft,
  finish, dew } from './art.js?v=55483027284a';
import { makeSky, createTide } from './tide.js?v=55483027284a';
import { atlasImage } from './atlas.js?v=55483027284a';
import { house } from './city.js?v=55483027284a';
import { fish } from './fish.js?v=55483027284a';
import { motes, rain, crown, ring, causticLight } from './rain.js?v=55483027284a';

const { PI, sin, cos, abs, exp, sqrt } = Math;
function houses() {
  const rand = createPRNG(862);
  return [0, 1, 2].map(i => {
    const img = canvas(2120, 1080), c = img.getContext('2d');
    house(c, rand, 1024, 561, 1308 + i * 43, 3, i !== 1);
    return soft(img, i === 0 ? 1 : 3.1);
  });
}

// 長翼和分岔的尾羽。肱骨帶動腕部，翼尖落後一小段；尾羽向反方向修正俯仰。
// 一隻燕子用一個共用頂點色的網格，每格只更新關節影響的三角形。
function swallows(stage) {
  const rr = createPRNG(5083);
  const scene = new THREE.Group();
  scene.name = '越過屋脊的家燕';
  stage.scene.add(scene);
  const material = new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, vertexColors: true, roughness: .62, flatShading: true });
  const dark = new THREE.Color(0x091629), blue = new THREE.Color(0x183856), bright = new THREE.Color(0x326786);
  const cream = new THREE.Color(0xffe5b0), throat = new THREE.Color(0xc54b24), glint = new THREE.Color(0xffd886);
  const flock = Array.from({ length: 29 }, (_, i) => {
    const geo = new THREE.BufferGeometry(), mesh = new THREE.Mesh(geo, material);
    scene.add(mesh);
    mesh.frustumCulled = false;
    const pos = [], colors = [];
    function pose(phase, strength, turn) {
      pos.length = 0;
      function tri(a, b, d, tint) {
        pos.push(...a, ...b, ...d);
        if (!geo.attributes.color) for (let j = 0; j < 3; j++) colors.push(tint.r, tint.g, tint.b);
      }
      const lift = .063 * sin(phase) * strength;
      const tail = [-.63, -.097 + lift, 0], beak = [.838, .048, 0];
      for (const side of [-1, 1]) {
        const neck = [.367, .013, .154 * side], chest = [.104, -.179, 0];
        const head = [.541, .224, 0], chin = [.61, -.117, 0];
        const cheek = [.573, .059, side * .159], nape = [.191, .171, 0], body = [-.11, 0, .166 * side];
        tri(chin, beak, cheek, dark); tri(cheek, head, beak, dark); tri(cheek, head, nape, blue);
        tri(cheek, nape, neck, dark); tri(chin, cheek, neck, throat); tri(chin, neck, chest, cream);
        tri(neck, body, chest, cream); tri(neck, nape, body, bright);
        tri(body, nape, tail, blue); tri(body, tail, chest, cream);
        const eye = [.576, .086, .138 * side];
        tri(eye, [.54, .102, .136 * side], [.555, .063, .137 * side], glint);
        const end = [-1.29, .051 + lift * 2 + .091 * turn * side, .491 * side];
        tri(tail, body, end, dark); tri(tail, end, [-.79, -.05 + lift, side * .11], blue);
        tri([-.45, -.032 + lift, .188 * side], [-.65, .014 + lift, .245 * side], [-.52, -.019 + lift, side * .2], cream);
        const angle = strength * 1.17 * sin(phase) + .069 + side * turn * .24;
        const tip = strength * 1.38 * sin(phase - .81) - .073 + side * turn * .21;
        const elbow = (x, u, h) => [x, h + u * sin(angle), side * (.09 + u * cos(angle))];
        const wrist = elbow(.157, .727, .126);
        const back = elbow(-.29, .547, -.044);
        const feather = (j, shift) => {
          const q = j / 6, length = .891 - .52 * q + shift;
          return [.174 - .43 * q - .69 * length, wrist[1] + length * sin(tip) - .226 * q,
            wrist[2] + side * (length * cos(tip) - .49 * q)];
        };
        tri(body, neck, wrist, dark); tri(body, wrist, back, blue);
        for (let j = 0; j < 6; j++) {
          tri(wrist, feather(j, .015), feather(j + 1, -.019), j % 2 ? dark : blue);
          if (j === 5) tri(wrist, back, feather(6, -.019), dark);
        }
        tri(back, tail, body, dark);
      }
      if (geo.attributes.position) {
        geo.attributes.position.array.set(pos);
        geo.attributes.position.needsUpdate = true;
      } else {
        geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
        geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
      }
      geo.computeVertexNormals();
    }
    pose(0, 0, 0);
    return { mesh, pose, phase: rr() * TAU, z: i > 4 ? 20 + 41 * rr() : 6.7 + i * 1.34,
      size: .45 + .46 * rr(), altitude: rr(), lead: rr() };
  });
  return t => {
    scene.visible = stage.show('particles');
    if (!scene.visible) return;
    for (let i = 0; i < flock.length; i++) {
      const { mesh, pose, phase, z, size, altitude, lead } = flock[i];
      const glide = .62 + .32 * sin(phase + t * 2.34);
      const beat = phase + (25.17 + size * 2) * t;
      const bank = .73 * sin(2.9 * t + phase) - .31;
      pose(beat, glide, bank);
      const close = i < 5;
      const flight = (t - (close ? .14 + i * .716 : -2.06 + lead * 5.43));
      const x = close ? flight * (463 + i * 37) - 242 : 281 * flight + 615 * lead - 272;
      const y = (close ? [677, 212, 524, 67, 295][i] : 119 + 499 * altitude) + 73 * sin(t * 2.11 + phase) -
        78 * cos(t * 1.57 - i) - 91 * rise(4.31, 7.58, t);
      mesh.visible = x > -650 && x < 2660;
      mesh.scale.setScalar(size);
      mesh.rotation.set(bank - .21, .46 * cos(t * 1.83 + i), .29 * sin(1.66 * t + phase) + .13, 'ZYX');
      stage.place(mesh, x, y, z + 1.26 * sin(t * 1.04 + i));
    }
  };
}

function ridge(c, time, stage) {
  const t = time - 70;
  const arc = rise(1.31, 7.72, t);
  const far = rise(4.41, 7.64, t);
  const sky = stage.once('sky', () => makeSky(createPRNG(902174)));
  c.drawImage(sky, -110 - 156 * arc, -551 + 203 * arc);
  if (stage.show('city')) group(c, 1325 - t * 113, 710 + 155 * arc, -.043 + .063 * far, 1.19, 1.19, () => {
    stage.city(c, t * 1.57);
  });
  if (stage.show('lights')) {
    halo(c, 1367 - 160 * arc, 371 + 68 * arc, 486, '#ffdf94', .32);
    group(c, 769, 604 + 16 * t, .011, 1, .15, () => halo(c, 0, 0, 1038, '#e9de9f', .37));
  }
  stage.point([2.1 - 4.91 * arc, 5.21 - 8.18 * arc, 11.72 + 10.31 * far], [0, 0, 0], 36 + 1.61 * arc,
    -.112 + .161 * arc);
  stage.lights({ from: [2, 7, 4], key: 0xffdeb0, rim: 0xffdc7c, power: [2.43, 1.36, 5.1, .47] });
  const root = stage.hero(1.09 * time, { stroke: .75, drop: .139 });
  root.rotation.set(.33 * sin(t * 1.39), -.113 + .21 * sin(t * 1.14) + 1.21 * far,
    -.024 + .147 * sin(t * 1.77) + .37 * far, 'YZX');
  stage.place(root, 596 + 367 * arc + 211 * far, 444 - 56 * sin(t * 2.61) - 127 * far);
  stage.once('swallows', () => swallows(stage))(t);
  stage.draw(c);
  if (stage.show('city')) {
    const front = stage.once('front', houses);
    for (let i = 0; i < 7; i++) {
      const x = 367 + 1512 * i - 1309 * t;
      if (x < -1311 || x > 3181) continue;
      const y = 1007 + 184 * sin(4 * i) + 247 * far;
      c.drawImage(front[i % 3], x - 1060, y - 470);
    }
  }
  if (stage.show('lights')) {
    c.save(); c.globalCompositeOperation = 'screen';
    halo(c, 1314 - 76 * t, 359 + 66 * arc, 416, '#ff963f', .29 * pulse(.73, 2.51, 3.17, 5.4, t));
    c.restore();
  }
  finish(c, stage, .78);
}

export function heights(c, t, stage, id) {
  if (id === 'ridge') ridge(c, t, stage);
  else if (id === 'vast') summit(c, t, stage);
  else if (id === 'resolve') resolve(c, t, stage);
  else if (id === 'pearl') pearl(c, t, stage);
  else storm(c, t, stage);
}

// 先在數層不同透明度的紙上堆出雲頭，移動時保留通光邊和內部的陰影。
function fogbank() {
  const img = canvas(1440, 595), c = img.getContext('2d');
  const rand = createPRNG(2938);
  for (let j = 0; j < 3; j++) for (let i = 0; i < 102; i++) {
    const x = 195 + 1010 * rand(), y = 319 + 54 * j - 196 * sin(((x - 198) / 1034) * PI) ** 2 + 45 * rand();
    const r = 11 + 118 * rand() ** 2;
    const body = wash(c, y - r, y + r, '#ffebac', '#f9be8a', '#6c9ba2', '#56899f69');
    oval(c, body, x, y, r * 1.5, r * .91, -.097);
    for (let k = 0; k < 13; k++) {
      const a = (rand() + 1.03) * PI;
      oval(c, body, x + r * cos(a) * 1.3, y + .87 * r * sin(a), (.1 + rand() * .37) * r, rand() * r * .22);
    }
  }
  c.globalCompositeOperation = 'destination-in';
  c.fillStyle = wash(c, 111, 525, '#fff', '#ffffffaa', '#ffffff00');
  c.fillRect(0, 0, 1440, 595);
  return soft(img, 3.68);
}

function drift(c, stage, t, opened, rain = false) {
  const clouds = stage.once('clouds', fogbank);
  for (let j = 0; j < 6; j++) {
    const side = j % 2 ? -1 : 1;
    const far = j < 2;
    const x = 960 + side * ((far ? 733 : j < 4 ? 237 : 197) + (far ? 137 : 1411) * opened + 17 * t);
    const y = (far ? 648 : j < 4 ? 301 : 786) - 136 * (j % 2) + 58 * sin(j + t * .51);
    const s = far ? .79 : 1.73 - .56 * opened;
    c.save();
    c.translate(x, y);
    c.rotate(side * .047);
    c.scale(s * side, s * (far ? .32 : .63));
    c.globalAlpha = (far ? .48 : (.87 - .58 * opened)) * (rain ? .35 : 1);
    c.drawImage(clouds, -695, -259);
    c.restore();
  }
}

function rays(c, x, y, s, t, angle) {
  const roll = .71 * sin(1.97 * t);
  group(c, x, y, angle, s, s, () => {
    const pigment = wash(c, -121, 126, '#154469', '#0c3658', '#034660');
    for (const side of [-1, 1]) {
      group(c, 0, 0, 0, 1, side * (1 + .36 * roll * side), () => {
        const sway = 48 * sin(t * 2.21 + side * .18);
        const wing = new Path2D();
        wing.moveTo(-66, 0); wing.bezierCurveTo(-37, 62, -22, 59, -71 + sway, 151 + sway);
        wing.bezierCurveTo(24, 114 + sway, 13, 47, 81, 21);
        wing.lineTo(98, 29); wing.quadraticCurveTo(82, 4, 72, -.5); wing.closePath();
        path(c, wing, pigment, '#6aceca', 1.4);
        for (let j = 0; j < 32; j++) {
          const u = -13 + 47 * sin(j * 19.37), v = j * 1.267;
          oval(c, '#c3fff783', u * .72 + 9, v, 1.14 + .52 * cos(j));
        }
      });
    }
    c.beginPath();
    c.moveTo(-44, 0); c.bezierCurveTo(-107, -4, -164, 45 * sin(2.9 * t + .56), -285, 67 * sin(t * 2.64));
    c.strokeStyle = '#073956'; c.lineWidth = 4.6; c.stroke();
  });
}

function summit(c, time, stage) {
  const t = time - 77.5;
  const open = rise(0, 2.97, t), scale = 1 + 1.41 * (1 - rise(-.47, 4.51, t));
  const sea = stage.once('tide', () => createTide(stage));
  const position = -76 + 61 * cos(.71 * t) - 146 * (1 - open);
  const shot = { sea: position, town: 399 - 58 * open, roll: .066 * cos(.51 * t) };
  const plate = stage.buffer('distant');
  const mask = sea.drawBackground(plate, .07 + .411 * t, shot, stage.city);
  if (stage.show('water')) {
    plate.save();
    plate.translate(960, 540);
    plate.rotate(shot.roll);
    plate.clip(mask);
    if (stage.show('particles')) {
      for (let j = 0; j < 12; j++) {
        const x = -1229 + 253 * j + (99 - 44 * cos(j)) * t;
        const y = -358 + sin(.49 * t + j * 7.1627) * 83 + 56 * cos(j * 15.7 + t);
        const w = .58 + .28 * sin(j * 11.53);
        plate.globalAlpha = .49 + .18 * sin(j * 44.3);
        rays(plate, x, y, w, t + j, .143 * sin(t * .77 + j));
      }
      plate.globalAlpha = .74;
      rays(plate, -1274 + t * 265, -331 - 21 * cos(t * 1.17), 1.41, t * .74, -.16);
    }
    plate.restore();
  }
  c.drawImage(plate.canvas, 0, 0, 1920, 1080);
  if (stage.show('lights')) {
    c.save(); c.globalCompositeOperation = 'screen';
    for (let i = 0; i < 34; i++) {
      const x = 1237 + 691 * sin(i * 3.461 + .44 * t);
      const dx = 146 * sin(t * .54 + i * 1.37);
      const from = 351 + 83 * cos(t + i);
      const ray = new Path2D();
      ray.moveTo(x, from); ray.lineTo(x + 21 + i % 8, from);
      ray.lineTo(x - 543 + dx + 154, 903); ray.lineTo(x - 543 + dx, 903);
      path(c, ray, wash(c, from, 890, '#dffff500', '#b8fbce1b', '#ffbe7700'));
    }
    halo(c, 1464, 671, 733, '#ffb47b', .31);
    halo(c, 972, 437, 1321, '#6dcdf6', .121);
    c.restore();
  }
  if (stage.show('city')) drift(c, stage, t, open);
  stage.point([-12 + 24 * open, 6.1, 59 + 21 * open], [0, 0, 0], 45, 0);
  stage.lights({ power: [3.63, 2.21, 5.61, .82], exposure: 1.32 });
  const root = stage.hero(t + 3.82, { stroke: .68, drop: .13 });
  root.rotation.set(.29 * sin(t * 3.18), .88 - .94 * open - .14 * sin(1.41 * t),
    .191 + .146 * cos(t * 1.68) + .38 * rise(5.78, 7.58, t), 'YZX');
  root.scale.setScalar(scale);
  const x = 612 + 88 * t + 118 * sin(.67 * t), y = 689 - 109 * open + 19 * sin(t * 1.79) - 127 * rise(4.91, 7.87, t);
  stage.place(root, x, y);
  if (stage.show('lights') && stage.show('model')) {
    halo(c, x + 18, y, 186 * scale, '#245979', .5);
    halo(c, x + 41, y - 2, 84 * scale, '#ffd594', .46);
  }
  stage.draw(c);
  if (stage.show('particles')) {
    for (let i = 0; i < 157; i++) {
      const px = 1936 * wrap(i * .16637) + 33 * sin(t + i), u = wrap(i * .6994 - t * (.28 + .177 * sin(i)));
      const py = 540 + position + u * 364 + 16 * sin(i * 1.34 + t * .82);
      const r = 1.31 + 2.1 * wrap(i * .7431) ** 2;
      c.save(); c.globalAlpha = pulse(0, .25, .53, .92, u) * .82;
      oval(c, '#d4fff4', px, py, r * .66, r * 1.76, .14);
      c.restore();
    }
  }
  finish(c, stage, .85);
}

function resolve(c, time, stage) {
  const t = time - 91, blink = pulse(2.199, 2.38, 2.52, 2.80, t);
  const calm = rise(.49, 5.41, t);
  const sky = stage.once('sky', () => makeSky(createPRNG(902174)));
  c.drawImage(sky, -260, -380);
  // 先畫眼中的金魚，再換回紙鯨的鏡位。反光與眼皮一起縮放。
  const echo = stage.buffer('fish');
  if (stage.show('model')) {
    const gold = fish(stage);
    stage.point([1.2, 1.48, 4.3]);
    const body = gold.swim(t, { gape: .29 * (1 + cos(t * 4.38)), power: .47 });
    body.rotation.set(-.36, -.36, .36 + .116 * sin(t * 1.69));
    stage.place(body, 1062, 572);
    stage.draw(echo);
    body.visible = false;
  }
  const root = stage.hero(t, { stroke: .21, blink, curl: .48 * (1 - calm), drop: .14 });
  stage.lights({ from: [3, 6, 4], edge: [2, 4, -5], power: [1.36, 2.18, 4.16, .63],
    rim: 0x70ffed, key: 0xfff0b8 });
  const eye = stage.whale.eyes[0];
  const distance = 1.42 + .45 * (1 - rise(0, 1.82, t)) + 4.29 * rise(2.34, 5.51, t);
  const pivot = [1.67, -.025, .904];
  stage.point([1.71 + distance * (.41 - .62 * calm), .11 + .49 * calm, .232 + distance], pivot,
    29.75 + 3.1 * calm, .02 - .221 * calm);
  root.rotation.set(-.02 + .049 * calm, -.09 + .116 * calm, -.02 + .117 * calm, 'ZYX');
  stage.anchor(root, eye, [0, 0, .132], 948 + 146 * calm, 538 - 84 * calm - 18 * sin(1.74 * t));
  stage.draw(c);
  if (stage.show('model') && stage.show('lights')) {
    const [x, y] = stage.project(eye, 0, 0, .128);
    const [v] = stage.project(eye, .123, 0, .12);
    const r = abs(v - x);
    const fade = (1 - rise(1.91, 2.58, t)) * (1 - .92 * blink);
    c.save();
    c.translate(x, y); c.rotate(-.037 * t); c.scale(1, 1 - .96 * blink * blink);
    c.beginPath(); c.ellipse(0, 0, r, r, 0, 0, TAU); c.clip();
    c.globalCompositeOperation = 'screen';
    c.globalAlpha = .235 * fade;
    c.drawImage(sky, -2.14 * r, -1.69 * r, 3.93 * r, 3.33 * r);
    c.globalAlpha = .86 * fade;
    c.drawImage(echo.canvas, -1.47 * r, -.69 * r + .116 * r * sin(t * 2.1), 2.83 * r, 1.592 * r);
    c.restore();
    halo(c, x + r * .39, y - r * .49, r * 1.03, '#fff2ba', .32);
  }
  finish(c, stage, .82);
}

// 讓城市透過一顆真正會拉出水頸的旋轉體。折射、全反射邊及天光受曲面法線控制。
function liquidLens(stage) {
  const geo = new THREE.BufferGeometry();
  const w = 96, h = 76;
  const pos = new THREE.Float32BufferAttribute(new Float32Array(3 * w * (h + 1)), 3);
  const faces = [];
  for (let i = 0; i < h; i++) for (let j = 0; j < w; j++) {
    const a = i * w + j, b = i * w + (j + 1) % w;
    faces.push(a, b, a + w, b, b + w, a + w);
  }
  geo.setAttribute('position', pos);
  geo.setIndex(faces);
  const plate = new THREE.CanvasTexture(canvas(1, 1));
  plate.generateMipmaps = false;
  plate.minFilter = THREE.LinearFilter;
  const uniforms = { view: { value: plate }, light: { value: 1 }, ink: { value: 1 }, t: { value: 0 } };
  const material = new THREE.ShaderMaterial({
    toneMapped: false, uniforms,
    vertexShader: `
      varying vec3 norm, eye;
      void main() {
        vec4 p = modelViewMatrix * vec4(position, 1.);
        eye = -p.xyz;
        norm = normalMatrix * normal;
        gl_Position = projectionMatrix * p;
      }
    `,
    fragmentShader: `
      uniform sampler2D view;
      uniform float light, t, ink;
      varying vec3 norm, eye;
      float arc(vec3 n, vec3 a, float width) {
        vec3 q = normalize(a);
        return pow(max(0., dot(n, q)), width);
      }
      void main() {
        vec3 v = normalize(eye), n = normalize(norm);
        float facing = clamp(dot(n, v), .0, 1.);
        vec3 pass = refract(-v, n, 1./1.333);
        vec3 env = reflect(-v, n);
        float rim = pow(1. - facing, 2.8);
        vec2 uv = vec2(.535 + .054 * sin(1.93 * t), .362 - .044 * cos(2.01 * t))
          + (pass.xy + v.xy * .61) * vec2(1.04, 1.37);
        vec2 rgb = vec2(.007, .013) * (1. - facing) * n.xy;
        vec3 image = vec3(texture2D(view, uv - rgb).r, texture2D(view, uv).g, texture2D(view, uv + rgb).b);
        vec3 color = mix(vec3(.05, .29, .39), image * vec3(1.04, 1., 1.04), ink);
        color *= (.29 + .88 * smoothstep(.12, .67, facing));
        float caustic = arc(n, vec3(-.44, -.71, .58), 12.);
        color += vec3(.18, .83, .96) * caustic;
        color += vec3(.5, .94, .94) * smoothstep(.17, .63, rim);
        color += vec3(.024, .121, .142) * smoothstep(-.89, .37, env.y);
        float band = env.y + env.x*.21;
        float silver = smoothstep(-.095, .0, band - .56) - smoothstep(.0, .078, band - .56);
        color += light * (vec3(.38,.35,.18) * arc(n, vec3(.45, .54, .62), 14.)
          + vec3(.68, .96, 1.) * silver * (1. - facing)
          + vec3(1., 1., .91) * (arc(n, vec3(.37+.067*sin(t*2.),.5,.86), 332.) * 1.79
          + 2.2 * arc(n, vec3(.52,.33,.76), 730.) + 1.29 * arc(n, vec3(-.53,-.63,.56), 451.)));
        gl_FragColor = vec4(color,1.);
      }
    `,
  });
  const water = new THREE.Mesh(geo, material);
  water.frustumCulled = false;
  stage.scene.add(water);
  return (c, t, img, x, y, size, stretch, neck) => {
    plate.image = img;
    plate.needsUpdate = true;
    uniforms.light.value = +stage.show('lights');
    uniforms.ink.value = +stage.show('texture');
    uniforms.t.value = t;
    for (let i = 0; i <= h; i++) {
      const a = PI * i / h, sy = cos(a), top = Math.max(0, sy);
      const radius = sin(a) * (1 - .81 * neck * top ** 3);
      const height = (sy + neck * top ** 7) * stretch;
      for (let j = 0; j < w; j++) {
        const theta = TAU * j / w;
        const r = radius * (1 + .011 * sin(3 * theta + t * 4.7) * cos(a * 7.0));
        pos.setXYZ(i * w + j, r * cos(theta) - .032 * neck * top ** 3, height, r * sin(theta));
      }
    }
    pos.needsUpdate = true;
    geo.computeVertexNormals();
    stage.point([0, 0, 9], [0, 0, 0], 33);
    water.visible = stage.show('water');
    water.scale.setScalar(size * stage.units(9));
    stage.place(water, x, y, 9);
    stage.draw(c);
  };
}

function tornPaper(stage) {
  const raw = atlasImage(stage);
  const img = canvas(2440, 476), c = img.getContext('2d');
  const rand = createPRNG(38135);
  const edge = new Path2D();
  edge.moveTo(0, 0);
  for (let i = 0; i <= 2440; i += 2) {
    const y = 393 + 7 * sin(i * .018) + 3.8 * cos(i * .031) + 5 * rand();
    edge.lineTo(i, y);
    pen(c, rand() < .3 ? '#ffdd85a1' : '#cbf3e2b5', .8 + rand() * 2.3, i, y - 3,
      i - 34 + 56 * rand(), y + 24 * rand() ** 3);
  }
  edge.lineTo(2440, 0); edge.closePath();
  c.clip(edge);
  c.drawImage(raw, 1659, 42, 389, 92, 0, 0, 2440, 405);
  path(c, 'M925 -24 C951 152 1165 115 1218 408', null, '#ffdf904f', 149);
  path(c, 'M925 -24 C951 152 1165 115 1218 408', null, '#155665', 76);
  path(c, 'M925 -24 C951 152 1165 115 1218 408', null, '#4abec7', 42);
  c.fillStyle = wash(c, 102, 407, '#03182d33', '#21546936', '#0d3554c3', '#472a25bd', '#fffac8d9');
  c.fillRect(0, 0, 2440, 476);
  for (let i = 0; i < 3389; i++) {
    const x = 2440 * rand(), y = 133 + rand() * 267;
    pen(c, i % 2 ? '#ffd78544' : '#311e1541', 1 + rand() * 2, x, y, x - 21 + 35 * rand(), y + 14 * rand() - 7);
  }
  return img;
}

function pearl(c, time, stage) {
  const t = time - 137;
  const load = .22 + .43 * rise(-.26, 1.33, t) + .35 * rise(.83, 3.95, t);
  const dt = Math.max(0, t - 4.41);
  const fall = dt ** 2;
  const focus = rise(4.38, 5.61, t);
  const x = 938 + 43 * sin(.86 * t) + 56 * cos(t * 2.93) * (1 - load) - 396 * fall;
  const edge = 398 - 215 * load - 1223 * fall;
  const neck = (.15 + .2 * load + .51 * rise(3.49, 4.41, t)) * (1 - rise(0, .194, dt));
  const stretch = 1.043 + .042 * sin(4 * t) + .132 * rise(3.79, 4.41, t) - .136 * focus
    + .152 * sin(dt * 22.4) * exp(-dt * 3.74);
  const size = 199 * load * (1 - .72 * focus);
  const y = t < 4.41 ? edge + size * stretch * (1 + neck) - 6 :
    596 + 157 * dt + 199 * fall - 103 * rise(0, .48, dt);
  const plate = stage.buffer('vista', .66);
  const sky = stage.once('sky', () => makeSky(createPRNG(902174)));
  plate.drawImage(sky, -142 - 42 * t, -290);
  if (stage.show('city')) group(plate, 1051 - 61 * t, 611 - 76 * focus, .027 * sin(t), 1.28, 1.28,
    () => stage.city(plate, 1.36 * t));
  const blur = stage.buffer('defocus', .29);
  blur.filter = 'blur(' + Math.max(1, Math.round((11 - 9 * focus) * blur.canvas.width / 550)) + 'px)';
  blur.drawImage(plate.canvas, -68, -48, 2056, 1176);
  blur.filter = 'none';
  c.drawImage(blur.canvas, -36 - 284 * focus, -57 - 286 * fall, 2048 + 569 * focus, 1321 + 605 * focus);
  if (stage.show('lights')) {
    c.save(); c.globalCompositeOperation = 'screen';
    for (let i = 0; i < 136; i++) {
      const px = wrap(i * 1382.131 - 66 * t, 2114) - 77;
      const py = 709 + 513 * sin(12.16 * i) ** 2 - 29 * cos(i + t * 1.21) - fall * 549;
      const k = (.53 + .51 * cos(6.12 * i)) * (1 - .85 * focus);
      oval(c, i % 4 ? '#ffcb7229' : '#8cfcee41', px, py, 4 + 37 * k);
      halo(c, px, py, 9 + 91 * k, '#ffc774', .36 * k);
    }
    c.restore();
  }
  if (stage.show('particles')) motes(c, t, 128, 1.17, '#cafff4');
  if (stage.show('model')) {
    const page = stage.once('wetEdge', () => tornPaper(stage));
    group(c, x, edge, -.063 + .03 * sin(.93 * t), 1.01 + .07 * load, 1.03, () => {
      c.drawImage(page, -1220, -394);
      if (!stage.show('water')) return;
      halo(c, -6, -28, 211, '#64fff2', .58 + .21 * cos(2.87 * t));
      for (let j = -11; j <= 11; j++) {
        const u = j * 113 + 44 * cos(j * 39);
        if (abs(u) < 126) continue;
        const r = 7 + (21 + 11 * sin(j * 4.68)) * (.52 + .44 * sin(j * 3.64 + t * 1.44));
        dew(c, u, r * 1.09 - 7 + 7 * cos(u * .013), r, 1.22, .31, plate.canvas);
      }
      if (dt > 0 && dt < .35) dew(c, 0, 31, 21.5, 1.22, .42, plate.canvas);
    });
  }
  if (stage.show('water')) {
    if (stage.show('lights')) {
      halo(c, x - .38 * size, y + size * .4, size * 2.8, '#8ffbff', .37);
      halo(c, x + size * .73, y - size * .51, size * .83, '#ffdb88', .4);
    }
    if (dt > 0 && dt < .44) {
      for (let i = 0; i < 13; i++) {
        const u = x + dt * 306 * sin(i * 9.46);
        const v = edge + 5 + dt * (496 - i * 46) + 914 * fall;
        dew(c, u, v, (4 + 6 * wrap(i * .36)) * (1 - rise(.13, .44, dt)), 1.26);
      }
    }
    stage.once('pearl', () => liquidLens(stage))(c, t, plate.canvas, x, y, size, stretch, neck);
  }
  finish(c, stage, .88);
}

// 近處瓦壟逐列張開。高光沿著圓弧偏一側，雨水聚在較暗的兩瓦之間。
function tiles() {
  const img = canvas(3312, 715), c = img.getContext('2d');
  const rand = createPRNG(62731);
  for (let j = 0; j < 7; j++) {
    const y = 589 - j * 95 + j * j * 2.77;
    const w = 67 - j * 3.9, h = 153 - j * 11;
    const dx = w * .86;
    for (let i = -27; i <= 39; i++) {
      const x = 1166 + w * 2 * i;
      const shift = x * .061 - 73.2;
      if (x < -112 || x > 3430) continue;
      group(c, x, y, 0, 1, 1, () => {
        const band = new Path2D();
        band.moveTo(-w, 0); band.lineTo(-w - shift, h);
        band.quadraticCurveTo(-shift, h + 41, w - shift + 2, h);
        band.lineTo(w + 2, 0); band.closePath();
        const base = palette(c.createLinearGradient(-w, 0, w, shift), '#143541', '#41727a',
          '#1c3c4e', '#133246', '#162635');
        path(c, band, base, '#0c1b28', 4.2);
        if (rand() < .71) path(c, band, rand() < .5 ? '#9ccab824' : '#090f252a');
        const f = new Path2D();
        f.moveTo(-w - shift, h);
        f.quadraticCurveTo(-shift, h + 41, w - shift, h);
        f.lineTo(w - shift, h + 9);
        f.quadraticCurveTo(-shift, h + 48, -w - shift, h + 9);
        path(c, f, '#0c1c29', '#091926', 2.2);
        pen(c, '#7cf6f280', 2.4, -w + 4, 0, -shift - w + 3, h);
        // 仰瓦的亮邊與半圓筒瓦。
        c.save();
        c.transform(1, 0, -shift / h, 1, dx, 0);
        const tone = palette(c.createLinearGradient(-.43 * w, 0, .43 * w, 0),
          '#0e2b40', '#589495', '#a0cabe', '#416775', '#193a4b', '#101f2e');
        c.fillStyle = tone; c.fillRect(-w * .43, -11, w * .86, h + 21);
        oval(c, '#071725', 0, h + 11, w * .43, 17);
        oval(c, '#487281', 0, h + 7, w * .4, 13);
        oval(c, '#0d2837', 0, h + 6, w * .31, 10);
        pen(c, '#baffff89', 2.1, -.16 * w, 5, -.16 * w, h - 4);
        c.restore();
        for (let p = 0; p < 49; p++) {
          const u = .91 * w * (rand() * 2 - 1), v = h * rand();
          pen(c, rand() < .5 ? '#03163536' : '#e8f8c52e', .7 + rand() * 2.4,
            u - v * shift / h, v, u - v * shift / h + 7 * rand(), v + 1.7);
        }
      });
    }
  }
  c.fillStyle = wash(c, 84, 164, '#172f40', '#80b6b9', '#38606d', '#172c46', '#091a2b');
  c.fillRect(0, 84, img.width, 61);
  for (let i = -1; i < 55; i++) {
    const x = 17 + i * 63;
    pen(c, '#17364d', 7, x, 85, x, 147);
    pen(c, '#8aac9a9c', 3, x + 6, 86, x + 6, 145);
    oval(c, '#132738', x + 34, 112, 20, 23);
    oval(c, '#5e8982', x + 34, 112, 15, 16);
    oval(c, '#163648', x + 34, 112, 11, 12);
    for (let j = 0; j < 5; j++) {
      const a = j * TAU / 5 + .3;
      oval(c, '#709992', x + 34 + cos(a) * 6, 112 + sin(a) * 7, 4, 2.3, a);
    }
    oval(c, '#a99960', x + 34, 112, 3);
  }
  pen(c, '#ddc685', 2.3, 0, 87, img.width, 87);
  for (let i = 0; i < 1053; i++) {
    const x = img.width * rand(), y = 79 + 176 * rand();
    if (y > 145 && rand() < .82) continue;
    oval(c, i % 2 ? '#90a06bb8' : '#293c16a8', x, y, 1.3 + 2.8 * rand(), 1.2 + 2.2 * rand());
  }
  return img;
}

// 把雨簾插在山景、遠街、近街之間。抵達順序從山後到頭頂，屋簷仍保有暖色燈光。
function shower(c, t, depth) {
  const at = [.06, 1.36, 2.12, 3.32][depth];
  const gain = rise(at, at + 1.9, t);
  if (!gain) return;
  const x = 1823 - 3914 * rise(at - .18, at + 3.23, t);
  c.save();
  c.translate(x, 0);
  c.transform(1, 0, -.156, 1, -66 * t, 0);
  const fog = palette(c.createLinearGradient(-376, 0, 1229, 0),
    '#2580a300', '#58a7b0aa', '#2d7898ac', '#1a536879');
  c.globalAlpha = gain * (.82 - depth * .137);
  c.fillStyle = fog;
  c.fillRect(-380, -1694, 5936, 2787);
  c.globalCompositeOperation = 'screen';
  for (let i = 0; i < 131; i++) {
    const u = 38 * i + 46 * sin(i * .39 + t * .83), w = 11 + 126 * wrap(i * .34);
    c.globalAlpha = .136 * gain * (.33 + .33 * cos(i * 26.51 + t * .67)) * rise(-16, 389, u);
    const streak = palette(c.createLinearGradient(u, 0, u + w, 0), '#67e6fe00', '#c1fff4ff', '#52cefb00');
    c.fillStyle = streak;
    const v = -249 + 408 * cos(i * 1.51) + 122 * wrap(i * .197 + t * .67);
    c.fillRect(u, -1650, w, 1713 + v);
  }
  c.restore();
}

function storm(c, time, stage) {
  const t = time - 142.5;
  const far = rise(.42, 4.82, t), full = rise(2.16, 6.8, t), wet = rise(2.79, 5.66, t);
  const sky = stage.once('sky', () => makeSky(createPRNG(902174)));
  c.drawImage(sky, -320 + 98 * far, -423 + 286 * far);
  c.fillStyle = wash(c, 0, 936, '#022331d6', '#14457472', '#277b9a37');
  c.fillRect(0, 0, 1920, 1080);
  if (stage.show('city')) {
    const s = 1.52 - .458 * far;
    group(c, 1184 - 212 * far, 635 + 183 * far - 107 * full, -.065 + .084 * far, s, s, () => {
      stage.city(c, t * 1.82 + 2, stage.show('water') ? d => shower(c, t, d) : undefined);
      if (stage.show('water')) shower(c, t, 3);
    });
  }
  if (stage.show('lights')) {
    c.save();
    c.globalCompositeOperation = 'screen';
    halo(c, 1342 - 481 * far, 447 - 166 * far, 949, '#ffd8a2', .45 * (1 - .87 * wet));
    halo(c, 581, 273, 1270, '#85efff', .15 + .124 * sin(t * 1.34));
    group(c, 845, 534 + 72 * far, -.06, 1.9, .29, () => halo(c, 0, 0, 773, '#8bebf1', .42));
    c.restore();
  }
  if (stage.show('city')) drift(c, stage, t, .37 + .38 * far, true);
  if (stage.show('particles')) rain(c, t, rise(1.73, 4.42, t), stage.detail, .57);
  // 屋瓦接住第一滴的座標固定在第一列，之後鏡頭升起，讓整面雨幕通過山谷。
  if (stage.show('city')) {
    const roof = stage.once('tiles', tiles);
    const s = 1.28 - .381 * far;
    const px = 449 - 592 * far, py = 895 + 259 * far - 96 * full;
    group(c, px, py, -.084 + .137 * far, s, s, () => {
      c.drawImage(roof, -614, -359);
      if (!stage.show('water')) return;
      group(c, 0, 0, .07, 1, .39, () => halo(c, 0, 0, 149, '#14314e', .62 * rise(0, .213, t)));
      ring(c, 0, 0, 99 * rise(0, .43, t), .29, 1 - rise(.039, .58, t));
      splash(c, t);
      for (let j = 0; j < 68; j++) {
        const x = -116 + 2544 * wrap(j * .753);
        const dt = wrap(.89 * t + j * .84857);
        const h = dt * dt * 433;
        c.save();
        c.globalAlpha = wet * pulse(0, .17, .59, 1, dt);
        pen(c, '#74ebef85', 1.7 + 4.8 * wrap(j * .372), x, -212, x + (.0029 * (552 - x)) * h * .17, -212 + h);
        oval(c, '#cbe6eaca', x + (.0029 * (552 - x)) * h * .17, -212 + h, 2.63, 4.3);
        c.restore();
      }
      if (stage.show('particles')) {
        for (let i = 0; i < 172; i++) {
          const at = 4.29 + 2.91 * wrap(.6113 * i) - .67 * sin(i * 3.77);
          const x = -218 + 2937 * wrap(i * .731), y = -252 + wrap(i * .4961) * 319;
          const dt = t - at;
          if (dt >= 0 && dt <= .88) {
            crown(c, x, y, dt, .36 + .71 * wrap(i * .376), '#cdfffe', 9);
            ring(c, x, y, 46 * rise(0, .52, dt), .31, .68 * (1 - rise(.06, .5, dt)), .65);
          }
        }
      }
    });
  }
  if (stage.show('particles')) rain(c, t + .61, wet, stage.detail, 1.27);
  finish(c, stage, .9);
}

function splash(c, t) {
  if (t > 1.14) return;
  if (t < .08) dew(c, 0, -24 + 318 * t, 44 * (1 - t / .08), 1.12);
  const sheet = pulse(0, .079, .118, .311, t);
  if (sheet > 0) {
    c.save();
    c.globalAlpha = Math.sqrt(sheet);
    const r = 12 + 94 * rise(0, .315, t);
    const p = new Path2D();
    p.moveTo(-.72 * r, 9);
    for (let k = 0; k <= 84; k++) {
      const a = k / 84;
      const h = sheet * (35 + 32 * (1 + sin(k * .717)) ** 2 * (.51 + .36 * sin(k * 32.11)));
      p.lineTo((a * 2 - 1) * (r + h * .316), -h - 25 * sin(a * PI));
    }
    p.lineTo(.61 * r, 10); p.quadraticCurveTo(0, 31, -.72 * r, 9);
    path(c, p, wash(c, -113, 24, '#d6fffcb9', '#52c6db76', '#0c445fa5', '#b4fbffe1'), '#d6fffcd9', 2.7);
    c.restore();
  }
  for (let i = 0; i < 119; i++) {
    const dt = t - .0032 * (i % 23);
    if (dt < 0) continue;
    const vx = 501 * sin(7.18 * i), vy = 349 + 463 * wrap(i * .822);
    const y = dt * (dt * 1174 - vy);
    if (y > 0) continue;
    const r = 1.7 + 4.5 * wrap(i * .4199) ** 3;
    const x = dt * vx;
    pen(c, '#80dee88c', r * .76, x, y, x - .017 * vx, y - .017 * (2348 * dt - vy));
    oval(c, '#74c6d789', x, y, r * 1.15, r * 1.41);
    oval(c, '#e5ffff', x + r * .41, y - r * .32, r * .74, r * .47, .91 * i);
    oval(c, '#8eefed', x, y + r * .88, r * .57, r * .39);
  }
}
