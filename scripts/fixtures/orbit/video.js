// 原生 3D 校準場景。由水平視角跟拍到俯視，觀察瓷球越過日輪與軸臂在琺瑯盤面的投影。
import { createPRNG } from '../../../engine/core.js';
import { getTheme, drawThemeBackground } from '../../../engine/themes.js';
import {
  THREE as T, createThreeLayer, createCameraTrack, addStudioLights, createPBRMaterial,
} from '../../../engine/three.js';

export const chapters = [
  { id: 'conjunction', title: '交會', start: 0, end: 2.5 },
  { id: 'reveal', title: '星軌', start: 2.5, end: 5 },
];
const beat = 0.5;
const firstTick = 0.04;
export const audioCues = [
  ...Array.from({ length: 10 }, (_, i) => ({
    at: firstTick + i * beat, sfx: 'tick', pitch: i % 2 ? 0.66 : 0.48, gain: 0.2,
  })),
  { at: 0.04, sfx: 'rise', gain: 0.22, pitch: 0.63 },
  { at: 0.5, sfx: 'chime', gain: 0.3, pitch: 0.5 },
  { at: 1.5, sfx: 'chime', gain: 0.24, pitch: 0.75 },
  { at: 2.5, sfx: 'sparkle', gain: 0.38, pitch: 0.89 },
  { at: 3.5, sfx: 'chime', gain: 0.24, pitch: 1 },
  { at: 4.04, sfx: 'chime', gain: 0.32, pitch: 0.5 },
];

const TAU = Math.PI * 2;
const flat = -Math.PI / 2;

// 在 setup 畫出同源材質，讓預覽、跳轉與離線算圖共用固定圖樣。
function texture(w, h, paint) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  paint(c.getContext('2d'));
  const map = new T.CanvasTexture(c);
  map.colorSpace = T.SRGBColorSpace;
  return map;
}

function lightBox() {
  const map = texture(256, 128, c => {
    c.fillStyle = '#071726';
    c.fillRect(0, 0, 256, 128);
    for (const [x, y, w, h, color] of [
      [0, 0, 256, 28, '#779693'], [0, 81, 256, 47, '#492013'],
      [15, 10, 23, 65, '#ffedbc'], [48, 15, 60, 6, '#ffca83'],
      [120, 20, 9, 61, '#cfb093'], [164, 44, 40, 24, '#8dd5f6'],
      [199, 12, 30, 37, '#fffdf3'], [48, 70, 87, 9, '#d79657'],
    ]) {
      c.fillStyle = color;
      c.fillRect(x, y, w, h);
    }
  });
  map.mapping = T.EquirectangularReflectionMapping;
  return map;
}

function dialMap(random) {
  return texture(1024, 1024, c => {
    c.translate(512, 512);
    c.fillStyle = '#05465a';
    c.fillRect(-512, -512, 1024, 1024);
    c.strokeStyle = '#ca9b50';
    c.fillStyle = '#f3da99';
    c.lineWidth = 1.6;
    for (const r of [106, 112, 209, 336, 358, 440, 448, 503]) {
      c.beginPath();
      c.arc(0, 0, r, 0, TAU);
      c.stroke();
    }
    for (let i = 0; i < 240; i++) {
      c.rotate(TAU / 240);
      c.fillRect(-1, 453, 2, i % 20 === 0 ? 46 : i % 5 === 0 ? 32 : 14);
      if (i % 10 === 0) {
        c.beginPath();
        c.moveTo(0, 118);
        c.lineTo(-7, 160);
        c.lineTo(0, i % 30 ? 227 : 320);
        c.lineTo(7, 160);
        c.closePath();
        c.stroke();
      }
      if (i % 20 === 0) {
        c.font = '28px serif';
        c.textAlign = 'center';
        c.fillText(String(i / 20 || 12).padStart(2, '0'), 0, -391);
        c.fillRect(-1, -384, 2, 24);
        c.fillRect(-1, -438, 2, 20);
      }
    }
    for (let i = 0; i < 440; i++) {
      c.rotate(TAU * random());
      const r = 220 + random() * 113;
      const size = i % 8 ? 1.5 : 4;
      c.fillRect(-size, r, size * 2, 2);
      c.fillRect(-1, r - size, 2, 2 * size);
    }
    const shade = c.createRadialGradient(0, 0, 142, 0, 0, 512);
    shade.addColorStop(0, '#00091bdd');
    shade.addColorStop(0.28, '#00091b00');
    shade.addColorStop(0.9, '#00091b00');
    shade.addColorStop(1, '#00091b9a');
    c.fillStyle = shade;
    c.fillRect(-512, -512, 1024, 1024);
  });
}

function glassMap(random, colors) {
  return texture(512, 256, c => {
    c.fillStyle = colors[0];
    c.fillRect(0, 0, 512, 256);
    for (let i = 0; i < 290; i++) {
      c.strokeStyle = colors[i % colors.length];
      c.globalAlpha = 0.15 + random() * 0.55;
      const y = random() * 260, a = random() * 10;
      c.lineWidth = 0.7 + random() * 7;
      c.beginPath();
      for (let x = 0; x <= 512; x += 4) {
        c.lineTo(x, y + a * Math.sin(x * TAU / 256 + y / 32) + Math.sin(x * TAU / 64 + y / 24) * 2);
      }
      c.stroke();
    }
  });
}

function mesh(group, geometry, material, x, y, z = 0) {
  const obj = new T.Mesh(geometry, material);
  obj.position.set(x, y, z);
  obj.castShadow = obj.receiveShadow = true;
  group.add(obj);
  return obj;
}

function buildInstrument(scene, random) {
  const brush = texture(32, 256, c => {
    const grain = createPRNG(2718);
    for (let y = 0; y < 256; y++) {
      c.fillStyle = `hsl(0 0% ${83 + grain() * 17}%)`;
      c.fillRect(0, y, 32, 1);
    }
  });
  const brass = createPBRMaterial({ color: 0xffce7a, map: brush, metalness: 0.86, roughness: 0.24 });
  const enamel = createPBRMaterial({ color: 0x056077, metalness: 0.48, roughness: 0.42, specularIntensity: 0.55 });
  const dial = createPBRMaterial({ map: dialMap(random), metalness: 0.15, roughness: 0.85, specularIntensity: 0.2 });
  dial.map.anisotropy = 4;
  const gold = createPBRMaterial({
    map: glassMap(random, ['#fffbd6', '#ffdf90', '#ffbc44', '#f48322']),
    emissive: 0xff9b2b, emissiveIntensity: 0.72, roughness: 0.35,
  });
  const lapis = createPBRMaterial({
    map: glassMap(random, ['#01968e', '#062351', '#025581', '#74f7f0']), roughness: 0.19,
  });
  const jasper = createPBRMaterial({
    map: glassMap(random, ['#a53921', '#e6783f', '#ffd894', '#fb9953']), roughness: 0.35,
  });
  const ivory = createPBRMaterial({ color: 0xffebcd, roughness: 0.28 });
  const cylinder = (group, x, y, r, h, mat, segments = 32) =>
    mesh(group, new T.CylinderGeometry(r, r, h, segments), mat, x, y);
  const ring = (group, y, r, size) => {
    const m = mesh(group, new T.TorusGeometry(r, size, 8, 96), brass, 0, y);
    m.rotation.x = flat;
    return m;
  };
  const ball = (group, x, y, r, mat) =>
    mesh(group, new T.SphereGeometry(r, 40, 24), mat, x, y);
  cylinder(scene, 0, -0.26, 2.47, 0.28, enamel, 96);
  for (const [y, r, size] of [[-0.4, 2.42, 0.055], [-0.32, 2.47, 0.012], [-0.16, 2.47, 0.018], [-0.1, 2.45, 0.047]]) {
    ring(scene, y, r, size);
  }
  const face = mesh(scene, new T.CircleGeometry(2.46, 96), dial, 0, -0.117);
  face.rotation.x = flat;
  const cog = new T.Group();
  scene.add(cog);
  const teeth = new T.InstancedMesh(new T.BoxGeometry(0.08, 0.078, 0.054), brass, 64);
  const matrix = new T.Matrix4();
  for (let i = 0; i < teeth.count; i++) {
    const a = i * TAU / teeth.count;
    teeth.setMatrixAt(i, matrix.makeRotationY(a).setPosition(0.9 * Math.cos(a), 0, -0.9 * Math.sin(a)));
  }
  teeth.position.y = -0.059;
  cog.add(teeth);
  cylinder(cog, 0, -0.055, 0.88, 0.084, brass, 64);
  cylinder(cog, 0, -0.007, 0.81, 0.02, enamel, 64);
  for (const r of [0.51, 0.65, 0.78]) ring(cog, 0.006, r, 0.013);
  cylinder(scene, 0, 0.32, 0.13, 0.68, brass);
  const sun = ball(scene, 0, 1.26, 0.56, gold);
  const cage = new T.Group();
  cage.position.y = 1.26;
  scene.add(cage);
  ring(cage, 0, 0.77, 0.018).rotation.x = 0;
  ring(cage, 0, 0.73, 0.021).rotation.set(0.4, 0.86, 0);
  ring(cage, 0, 0.8, 0.011).rotation.x += 0.25;
  for (const dy of [-0.7, 0.7]) cylinder(cage, 0, dy, 0.043, 0.3, brass);
  ball(cage, 0, 0.89, 0.06, brass);
  const planets = [
    { r: 1.15, y: 0.68, radius: 0.16, material: ivory, phase: -0.62, speed: -0.68 },
    { r: 1.71, y: 1.26, radius: 0.34, material: lapis, phase: 3.09, speed: 0.69 },
    { r: 2.17, y: 0.71, radius: 0.29, material: jasper, phase: 0.05, speed: 0.78 },
  ];
  for (const [i, planet] of planets.entries()) {
    const { r, y, radius, material } = planet;
    const arm = new T.Group();
    scene.add(arm);
    const h = 0.14 + (2 - i) * 0.12;
    cylinder(arm, 0, h, 0.2, 0.11, brass);
    cylinder(arm, 0, h, 0.202, 0.044, enamel);
    mesh(arm, new T.BoxGeometry(r + 0.42, 0.046, 0.08), brass, (r - 0.42) / 2, h);
    cylinder(arm, -0.42, h, 0.088, 0.08, brass);
    cylinder(arm, r, h, 0.1, 0.09, brass);
    cylinder(arm, r, (y + h) / 2, 0.029, y - h, brass);
    cylinder(arm, r, y - radius, radius * 0.32, 0.079, brass);
    const body = ball(arm, r, y, radius, material);
    body.rotation.z = -0.27;
    if (i === 1) {
      const moon = new T.Group();
      moon.position.set(r, y, 0);
      arm.add(moon);
      mesh(moon, new T.BoxGeometry(0.56, 0.019, 0.019), brass, 0.28, 0);
      ball(moon, 0.56, 0, 0.082, ivory);
      planet.moon = moon;
    } else if (i === 2) {
      for (const [r, width] of [[0.44, 0.035], [0.505, 0.009]]) {
        ring(body, 0, r, width).rotation.x += 0.32;
      }
    }
    Object.assign(planet, { arm, body });
  }
  return { planets, cage, cog, sun, brass, dial };
}

// 播放時共用模型與貼圖，改用較省資源的 Phong 著色。還原場景後圖層只需釋放一組原始資源。
function previewMaterials(env, scene, { brass, dial }) {
  const materials = new Map();
  const parts = [];
  scene.traverse(obj => {
    if (!obj.isMesh) return;
    const mat = obj.material;
    if (!materials.has(mat)) {
      materials.set(mat, new T.MeshPhongMaterial({
        color: mat === brass ? 0xc28f46 : mat.color,
        specular: mat === brass ? 0xffdb86 : mat === dial ? 0x050505 : 0x505050,
        shininess: mat === brass ? 40 : 24,
        map: mat.map,
        emissive: mat.emissive,
        emissiveIntensity: mat.emissiveIntensity,
      }));
    }
    parts.push({ obj, mat, quick: materials.get(mat) });
  });
  env.onDispose(() => {
    for (const mat of materials.values()) mat.dispose();
  });
  return parts;
}

export function setup(env) {
  const random = createPRNG(7619);
  const layer = createThreeLayer(env, { near: 0.1, far: 50, exposure: 0.93 });
  layer.scene.environment = lightBox();
  layer.scene.environmentIntensity = 0.58;
  const lights = addStudioLights(layer.scene, {
    key: { color: 0xffefd2, position: [-3.5, 7.5, 4.5], intensity: 2.85 },
    fill: { color: 0x75d7ff, position: [4, 1, 4], intensity: 0.82 },
    rim: { color: 0xffbd69, position: [1, 0.5, -5], intensity: 3.1 },
    ambient: 0.18,
  });
  const glow = new T.PointLight(0xffae44, 2.9, 3.1);
  glow.position.set(0, 1.26, 0);
  layer.scene.add(glow);
  lights.key.shadow.mapSize.setScalar(512);
  Object.assign(lights.key.shadow.camera, { left: -2.7, right: 2.7, top: 2.7, bottom: -2.7, near: 1, far: 13 });
  lights.key.shadow.camera.updateProjectionMatrix();
  lights.key.shadow.normalBias = 0.016;
  const track = createCameraTrack([
    { time: 0, position: [-2.7, 2.2, 6.1], target: [0, 0.96, 0], fov: 25, roll: -0.095 },
    { time: 2.5, position: [0.75, 3.55, 7.86], target: [0, 0.45, 0], fov: 30, roll: 0 },
    { time: 5, position: [4.8, 6.64, 6.8], target: [0, 0.11, 0], fov: 29.5, roll: 0.07 },
  ]);
  const instrument = buildInstrument(layer.scene, random);
  const parts = previewMaterials(env, layer.scene, instrument);
  const stars = Array.from({ length: 300 }, () => ({
    x: random() * 1.3, y: random() * 1.2, depth: random(), phase: random() * TAU,
  }));
  return { layer, lights, instrument, parts, track, stars, theme: getTheme(env.meta.theme) };
}

export function render(ctx, t, env, { layer, lights, instrument, parts, track, stars, theme }) {
  const { width, height } = env;
  const preview = env.target.quality === 'preview';
  layer.renderer.shadowMap.enabled = !preview;
  lights.key.castShadow = !preview;
  drawThemeBackground(ctx, width, height, theme, t, { intensity: 0.38 });
  for (let i = 0; i < stars.length; i += preview ? 3 : 1) {
    const star = stars[i];
    const x = (star.x - 0.3 + 0.04 * star.depth * t) * width;
    const y = (star.y - 0.02 * star.depth * t) * height;
    ctx.globalAlpha = 0.46 + 0.35 * Math.sin(star.phase + t);
    if (star.depth > 0.88) {
      const glint = ctx.createRadialGradient(x, y, 0, x, y, 21);
      glint.addColorStop(0, '#ffda9280');
      glint.addColorStop(0.35, '#ffa94022');
      glint.addColorStop(1, '#ff9b4f00');
      ctx.fillStyle = glint;
      ctx.fillRect(x - 21, y - 21, 42, 42);
    }
    ctx.fillStyle = star.depth > 0.8 ? '#ffcc79' : '#95d8fb';
    ctx.beginPath();
    ctx.arc(x, y, 0.4 + star.depth * 2.2, 0, TAU);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  const { planets, cage, cog, sun } = instrument;
  // 棘輪每一拍進三齒，用絕對時間定位，倒帶時也能對準滴答聲。
  const ticks = Math.max(0, (t - firstTick) / beat);
  const travel = 1 - Math.pow(1 - Math.min(1, (ticks % 1) * 3), 3);
  cog.rotation.y = -(Math.floor(ticks) + travel) * TAU * 3 / 64;
  sun.rotation.y = 0.4 * t;
  cage.rotation.y = 0.37 * t - 0.8;
  for (const { arm, body, speed, phase, moon } of planets) {
    arm.rotation.y = phase + speed * t;
    body.rotation.y = t * 0.56;
    if (moon) moon.rotation.y = t * 3.5;
  }
  track.apply(layer.camera, t);
  layer.camera.updateMatrixWorld();
  const p = sun.position.clone().project(layer.camera);
  const x = (1 + p.x) * width / 2, y = (1 - p.y) * height / 2;
  const halo = ctx.createRadialGradient(x, y, 0, x, y, height * 0.62);
  halo.addColorStop(0, '#ffb856aa');
  halo.addColorStop(0.28, '#ffa94135');
  halo.addColorStop(0.6, '#ff845810');
  halo.addColorStop(1, '#ff845800');
  ctx.fillStyle = halo;
  ctx.fillRect(0, 0, width, height);
  if (preview) for (const { obj, quick } of parts) obj.material = quick;
  try {
    layer.draw(ctx);
  } finally {
    if (preview) for (const { obj, mat } of parts) obj.material = mat;
  }
}
