// 01:36–01:57.5。t 是這個段落的局部秒數，海面在翻轉前的鏡頭座標內求值。
import { THREE, createCameraTrack } from '../../engine/three.js';
import { rise, pulse, lerp, finish } from './art.js?v=55483027284a';
import { createShoal } from './shoal.js?v=55483027284a';
import { createOptics } from './optics.js?v=55483027284a';
import { createTide, wave } from './tide.js?v=55483027284a';

const { sin, cos, PI, exp } = Math;
const tracks = [
  createCameraTrack([
    { time: 0, position: [5.2, 2.2, 17.6], fov: 48 },
    { time: 1.8, position: [2.6, 1.3, 13], fov: 42 },
    { time: 2.58, position: [.45, -.61, 9.1], fov: 38 },
    { time: 3.5, position: [-.25, 2.67, 7.9], fov: 36 },
  ]),
  createCameraTrack([
    { time: 3.5, position: [-.05, .88, 5.9], fov: 35 },
    { time: 4.85, position: [.05, 1.17, 4.52], fov: 29 },
    { time: 5.45, position: [.23, 1.25, 4.94], fov: 29 },
    { time: 6.5, position: [.5, 2.12, 9.35], fov: 39 },
  ]),
  createCameraTrack([
    { time: 6.5, position: [-3.3, -.5, 11.1], fov: 44 },
    { time: 7.04, position: [-2.6, .85, 7.14], fov: 39 },
    { time: 7.44, position: [-1.06, .57, 4.6], fov: 37 },
    { time: 7.72, position: [-.6, 1.5, 4.99], fov: 53 },
    { time: 8.48, position: [.56, 3.54, 11.95], fov: 54 },
    { time: 9.53, position: [2.9, 2.05, 11.58], fov: 41 },
    { time: 10.12, position: [1.52, 2.67, 8.08], fov: 37 },
    { time: 10.86, position: [-.32, 1.74, 7.52], fov: 32 },
    { time: 12.30, position: [-1.8, 2.21, 9.05], fov: 37 },
    { time: 14.61, position: [2.12, 2.36, 11.81], fov: 38 },
    { time: 15.1, position: [2.35, 2.45, 11.71], fov: 38 },
    { time: 16.57, position: [3.27, 2.61, 10.58], fov: 37 },
    { time: 18.23, position: [1.61, -3.09, 8.36], fov: 37.8 },
    { time: 19.78, position: [-.57, -3.82, 7.97], fov: 34.4 },
    { time: 21.5, position: [.54, -2.49, 6.83], fov: 36 },
  ]),
];

export function choreography(t) {
  const setup = t < 3.5 ? 0 : t < 6.5 ? 1 : 2;
  const tap = pulse(4.05, 4.99, 5.23, 6.22, t);
  const recoil = pulse(.5, 1.04, 1.56, 3.08, t);
  const dive = rise(7.08, 7.94, t);
  const roll = setup === 0 ? -.125 + .169 * rise(.18, 3.2, t) : setup === 1 ? 0 :
    -.17 * pulse(6.48, 7.47, 7.6, 8.69, t) - PI * rise(8.16, 12.3, t) - .083 * pulse(11, 12.3, 12.36, 14.8, t) + .14 * sin(t * 1.2) * rise(15, 17, t);
  // 遠景倒懸海壓低，在鏡頭穿越後收出大塊深藍。讓山城在翻到另一邊之後才逐層顯露。
  let sea = setup === 0 ? -218 + 67 * recoil - 142 * rise(2, 3.5, t) :
    setup === 1 ? -251 + 51 * tap - 89 * rise(5.74, 6.50, t) :
    -427 + 71 * rise(6.64, 7.19, t) + 599 * rise(7.12, 7.9, t) +
      1050 * rise(7.63, 8.64, t) - 1067 * rise(8.9, 12.99, t) + 15 * sin(t * 2.3);
  // 讓光軸在 7.55 秒恰好穿越海面。
  sea -= (-427 + 71 + 599 * rise(7.12, 7.9, 7.55) + 15 * sin(7.55 * 2.3) +
    wave(0, 7.55)) * pulse(7.13, 7.53, 7.57, 8.04, t);
  sea += 673 * rise(15.32, 18.58, t);
  const town = setup === 0 ? 355 + 88 * rise(.2, 3.5, t) : setup === 1 ? 629 - 178 * rise(5.8, 6.5, t) :
    375 + 97 * rise(6.68, 7.52, t) + 897 * dive - 1240 * rise(9.65, 13.28, t) + 839 * rise(15.29, 18.63, t);
  let x, y;
  if (setup === 0) {
    x = 660 + 575 * rise(-.6, 2.22, t) - 240 * rise(2.22, 3.68, t);
    y = 566 + 68 * recoil + 24 * sin(t * 2.7);
  } else if (setup === 1) {
    x = 1370 - 162 * rise(3.5, 5, t) + 393 * rise(5.6, 6.5, t);
    y = 242 * (1 - rise(3.45, 4.80, t)) + 67 * (1 - rise(4.54, 4.8, t)) -
      39 * pulse(4.8, 5.03, 5.31, 5.88, t) + 195 * rise(5.46, 6.35, t);
  } else {
    x = 1240 - 362 * rise(6.65, 8.32, t) + 193 * pulse(8.5, 9.58, 9.65, 11.25, t) +
      226 * rise(11.6, 14.85, t) - 331 * rise(15.18, 20.38, t);
    y = 578 + 99 * pulse(6.48, 6.78, 6.86, 7.32, t) + 143 * pulse(7.12, 7.43, 7.44, 8.04, t)
      - 185 * pulse(7.49, 8.27, 8.40, 9.91, t) + 35 * rise(11.31, 13.43, t) + 34 * sin(2.14 * t) - 93 * rise(15, 18.99, t);
  }
  return { setup, sea, town, roll, x, y, tap, recoil, dive };
}

// 把尾扇最靠近波峰的角投影到畫面，用該點的景深反算世界平移。
// 在第 288 格讓角上的紙纖維碰到水面，並跟著同一個水波變形。
function contact(stage, shot, t) {
  const { camera, whale } = stage;
  const local = new THREE.Vector3(-1.036, .34, 1.456);
  // 跟隨同一片尾扇。退開時若改追另一片，特寫會跳一個鰭寬。
  const tip = whale.flaps[1].localToWorld(local).applyMatrix4(camera.matrixWorldInverse);
  const px = stage.units(-tip.z);
  const cx = shot.x - 960;
  const delta = shot.y;
  const cy = shot.sea + wave(cx, t) + delta;
  const shift = new THREE.Vector3(px * cx - tip.x, -px * cy - tip.y, 0).applyQuaternion(camera.quaternion);
  whale.root.position.add(shift);
  shot.contact = [cx, cy];
}

export function swim(t, shot, stage) {
  const { camera, whale, rig } = stage;
  const { x, y, setup, roll, tap, recoil, dive } = shot;
  tracks[setup].apply(camera, t);
  stage.roll = roll;
  camera.rotateZ(roll);
  camera.updateMatrixWorld(true);
  const blink = Math.max(0, 1 - Math.min(...[.63, 2.83, 5.39, 7.56, 10.33, 12.4, 16.01, 19.45].map(a => Math.abs(t - a))) * 8.8);
  const root = stage.hero(t, {
    blink,
    stroke: .38 + .42 * pulse(5.76, 6.86, 8.58, 10.92, t) + .16 * sin(2.89 * t),
    curl: .94 * recoil + .14 * pulse(5.37, 5.89, 6.02, 6.79, t),
    flap: .42 * pulse(6.44, 6.94, 6.97, 7.32, t) - .36 * pulse(7, 7.37, 7.38, 7.82, t),
    wet: .24 * rise(4.8, 5.65, t) + .76 * rise(7.02, 9.35, t),
    fold: rise(10.87, 14.69, t),
    ink: 1.12 * rise(17.96, 20.9, t),
  });
  let yaw = -.044 - 2.88 * rise(1.91, 3.22, t);
  const pitch = .083 * cos(t * 2.1) - .13 * recoil + .17 * tap -
    .96 * pulse(6.3, 7.68, 8.18, 10.46, t) + .11 * rise(11.5, 14, t) - .32 * pulse(15.27, 17.15, 17.41, 19.4, t);
  const bank = .168 * sin(2.51 * t) - .38 * recoil + .17 * tap -
    .46 * pulse(7.41, 9.12, 9.37, 11.02, t) + .18 * rise(10.85, 12.2, t) + .34 * pulse(16.71, 18.36, 18.58, 21.46, t);
  if (setup === 1) yaw = -PI + .25 + .18 * tap;
  if (setup === 2) yaw = -3.21 + .46 * pulse(6.5, 7.19, 7.34, 7.96, t) - 3.06 * rise(9.3, 11.26, t) - .925 * pulse(15.12, 16.97, 17.22, 19.52, t);
  root.rotation.set(bank, yaw, pitch, 'ZYX');
  root.quaternion.premultiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), roll));
  if (setup === 1) contact(stage, shot, t);
  else stage.place(root, x, y);
  rig.key.color.setRGB(1 - dive * .62, .75 + dive * .17, .46 + dive * .54);
  rig.key.intensity = lerp(2.25, 2.95, dive) + .21 * sin(t * 3.87);
  rig.rim.color.setRGB(1 - dive * .75, .75 + dive * .25, .37 + dive * .56);
  rig.rim.intensity = 5.62 + 6.14 * exp(-(((t - 7.55) / .18) ** 2));
  rig.fill.intensity = 1.31 + dive * .58;
  rig.group.rotation.z = roll;
  stage.renderer.toneMappingExposure = 1.03 + dive * .12;
}

export function crossing(c, time, stage) {
  const t = time - 96;
  const shot = choreography(t);
  swim(t, shot, stage);
  seascape(c, t, stage, shot);
}

// 升鏡時由同一份角色影像續接水下環境。疊化只發生在燈光和海景上。
export function seascape(c, t, stage, shot, hero) {
  const tide = stage.once('tide', () => createTide(stage));
  shot.axis = [960 - 180 * pulse(7.1, 7.48, 7.78, 9.31, t), 460 - 116 * pulse(7.25, 8.32, 8.5, 9.63, t)];
  const plate = stage.buffer('sea');
  const mask = tide.drawBackground(plate, t, shot, stage.city);
  const school = stage.once('shoal', () => createShoal(stage));
  school.light(plate, t, shot);
  school.shoal(plate, t, shot, false);
  const hc = stage.buffer('whale');
  if (hero) hc.drawImage(hero, 0, 0, 1920, 1080);
  else stage.draw(hc);
  if (stage.show('water')) {
    if (stage.show('lights')) tide.illuminate(hc, t);
    tide.composite(plate, t, shot, mask, hc.canvas);
  } else plate.drawImage(hc.canvas, 0, 0, 1920, 1080);
  if (stage.show('post') && stage.show('water')) {
    const refract = stage.once('optics', () => createOptics(stage));
    refract(c, plate.canvas, t, shot, wave);
  } else c.drawImage(plate.canvas, 0, 0, 1920, 1080);
  school.shoal(c, t, shot, true);
  tide.passage(c, t, shot);
  finish(c, stage);
}

// 幕後頁重取原軌跡上的點，不重畫海面或改變播放中的攝影機。
export function seaPath(t) {
  const index = t < 3.5 ? 0 : t < 6.5 ? 1 : 2;
  const camera = new THREE.PerspectiveCamera();
  const start = [0, 3.5, 6.5][index], end = [3.5, 6.5, 21.5][index];
  return Array.from({ length: 101 }, (_, i) => {
    tracks[index].apply(camera, start + (end - start) * i / 100);
    return camera.position.clone();
  });
}
