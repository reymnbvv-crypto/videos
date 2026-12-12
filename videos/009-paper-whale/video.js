import { smoothstep as rise, lerp } from '../../engine/core.js';
import { THREE, createThreeLayer, createCameraTrack, addStudioLights } from '../../engine/three.js';
import { getTheme, drawThemeBackground } from '../../engine/themes.js';
import { createWhale } from './whale.js';
import { createCity } from './city.js';
import { createTide } from './tide.js';

export const chapters = [
  { id: 'pause', title: '懸海之下', start: 0, end: 3.5 },
  { id: 'touch', title: '試水', start: 3.5, end: 6.5 },
  { id: 'cross', title: '越過水線', start: 6.5, end: 10 },
  { id: 'invert', title: '倒懸的山城', start: 10, end: 15 },
];

// 主要聲響已和專屬配樂一起製作。以下短音疊在紙張與水珠的動作上。
export const audioCues = [
  { at: .55, sfx: 'tick', pitch: .57, gain: .06 },
  { at: 1.00, sfx: 'tick', pitch: .76, gain: .07 },
  { at: 1.65, sfx: 'tick', pitch: .85, gain: .06 },
  { at: 3.5, sfx: 'whoosh', pitch: .63, gain: .07 },
  { at: 4.8, sfx: 'pop', pitch: 1.36, gain: .1 },
  { at: 6.5, sfx: 'rise', pitch: .71, gain: .1 },
  { at: 7.55, sfx: 'impact', pitch: .54, gain: .1 },
  { at: 10, sfx: 'whoosh', pitch: .52, gain: .07 },
  { at: 12.55, sfx: 'chime', pitch: .82, gain: .06 },
];

const { sin, cos, PI } = Math;
const pulse = (a, b, c, d, t) => rise(a, b, t) - rise(c, d, t);

// 倒懸海與屋脊使用未翻轉的鏡頭座標。先升到尾梢，短暫後撤，再讓鏡頭穿越。
function choreography(t) {
  const tap = pulse(4.04, 5.02, 5.24, 6.32, t);
  const recoil = pulse(.5, 1.15, 1.84, 3.39, t);
  const dive = rise(6.36, 8.8, t);
  const roll = -PI * rise(7.8, 12.62, t);
  const sea = -408 + 71 * rise(.56, 1.83, t) + 21 * sin(t * .59) + 23 * tap + 757 * dive -
    306 * rise(10.33, 13.47, t) + 18 * rise(13.88, 15.2, t) + 47 * pulse(11.62, 13, 13.45, 15.2, t);
  const town = 332 + 23 * t + 157 * dive - 580 * rise(10.24, 13.89, t);
  const x = 817 - 141 * pulse(2.97, 4.12, 4.9, 6.37, t) +
    90 * pulse(9.12, 10.52, 10.86, 12.23, t) + 158 * rise(0, 1.8, t) + 94 * rise(2, 4.35, t) -
    365 * rise(5.36, 8.41, t) + 373 * rise(10.07, 13.92, t) + 76 * rise(13.35, 15.88, t);
  const y = 458 - 24 * pulse(4.57, 4.8, 4.94, 5.12, t) + 66 * recoil + 75 * pulse(2.62, 3.68, 4.11, 5.06, t) + 62 * tap +
    139 * pulse(5.44, 6.38, 6.4, 7.52, t) + 69 * pulse(6.57, 7.32, 8.7, 9.48, t) +
    166 * rise(8.72, 12.25, t) + 22 * sin(t * 2.45);
  return { sea, town, roll, x, y, tap, recoil, dive };
}

export function setup(env) {
  const layer = createThreeLayer(env, { near: .1, far: 60, exposure: 1.08 });
  const whale = createWhale(env);
  layer.scene.add(whale.root);
  const rig = addStudioLights(layer.scene, {
    key: { position: [4, 7, 4], color: 0xffebc2, intensity: 2.16 },
    fill: { position: [-5, -3, 4], color: 0xc8f5ff, intensity: 1.52 },
    rim: { position: [1, 5, -3], color: 0xffd789, intensity: 3.54 },
    ambient: .52,
  });
  const track = createCameraTrack([
    { time: 0, position: [1.6, 3.6, 9.7], fov: 36 },
    { time: 2.2, position: [.28, 2.2, 9.25], fov: 34 },
    { time: 4.8, position: [-1.5, 2.85, 8.42], fov: 33 },
    { time: 6.42, position: [-2, 2.4, 10.92], fov: 37 },
    { time: 7.8, position: [-1, 1.2, 10.38], fov: 37 },
    { time: 10.12, position: [.3, 2.7, 8.88], fov: 35 },
    { time: 12.62, position: [1.65, 2.28, 10.4], fov: 38 },
    { time: 15, position: [2.3, 2.8, 12.3], fov: 38 },
  ]);
  const hero = document.createElement('canvas');
  env.onDispose(() => { hero.width = hero.height = 0; });
  return { layer, whale, rig, track, hero, sky: getTheme('cinema-dark'),
    city: createCity(env), tide: createTide(env) };
}

function swim(t, shot, { whale, layer, rig, track }) {
  const { camera } = layer;
  const { root } = whale;
  const { x, y, roll, tap, recoil, dive } = shot;
  track.apply(camera, t);
  // 鏡頭翻轉，鯨魚沿反方向回正，視線在翻轉期間保持接近畫心。
  camera.rotateZ(roll);
  const units = 2 * camera.position.length() * Math.tan(camera.fov * PI / 360) / 1080;
  root.position.set((x - 960) * units, (540 - y) * units, 0).applyQuaternion(camera.quaternion);
  const yaw = -.15 - 2.75 * rise(1.73, 4.18, t) + 2.91 * rise(8.65, 11.39, t);
  const pitch = .116 * pulse(4.50, 4.98, 5.1, 5.55, t) + .10 * cos(t * 2.1) - .12 * recoil + .138 * tap -
    .81 * pulse(6.24, 7.71, 8.36, 10.18, t) + .13 * rise(11.5, 14, t);
  const bank = .13 * sin(2.51 * t) - .3 * recoil + .16 * tap -
    .32 * pulse(7.71, 9.3, 9.42, 11.96, t) + .21 * rise(10.85, 12.2, t);
  root.rotation.set(bank, yaw, pitch, 'ZYX');
  root.quaternion.premultiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), roll));
  whale.pose(t, {
    stroke: .38 + .46 * pulse(5.68, 6.86, 8.58, 10.9, t) + .16 * sin(2.89 * t),
    curl: recoil * .96 + .37 * pulse(5.23, 5.75, 5.83, 6.5, t),
    wet: .24 * rise(4.8, 5.65, t) + .76 * rise(6.98, 10.32, t),
    fold: rise(10.87, 14.69, t),
  });
  rig.key.color.setRGB(1 - dive * .48, .86 + dive * .09, .61 + dive * .39);
  rig.key.intensity = lerp(2.28, 3.14, dive) + .21 * sin(t * 3.87);
  rig.rim.color.setRGB(1 - dive * .56, .78 + dive * .22, .44 + dive * .51);
  rig.fill.intensity = 1.4 + dive * .69;
  rig.group.rotation.z = roll;
  layer.renderer.toneMappingExposure = 1.04 + dive * .09;
}

export function render(ctx, t, env, state) {
  const { layer, hero, sky, city, tide } = state;
  const shot = choreography(t);
  drawThemeBackground(ctx, env.width, env.height, sky, t, { intensity: .3 });
  const mask = tide.drawBackground(ctx, t, shot, city);
  swim(t, shot, state);
  const { width, height } = env.target;
  if (hero.width !== width || hero.height !== height) {
    hero.width = width;
    hero.height = height;
  }
  const hc = hero.getContext('2d');
  hc.setTransform(width / env.width, 0, 0, height / env.height, 0, 0);
  hc.clearRect(0, 0, env.width, env.height);
  layer.draw(hc);
  tide.illuminate(hc, t);
  tide.composite(ctx, t, shot, mask, hero);
}
