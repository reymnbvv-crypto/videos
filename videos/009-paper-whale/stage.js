// 全片共用一個 WebGL context。各場景擁有自己的群組，切鏡時從絕對時間還原可見性和燈光。
import { THREE, createThreeLayer, addStudioLights } from '../../engine/three.js';
import { getTheme, drawThemeBackground } from '../../engine/themes.js';
import { createWhale } from './whale.js?v=55483027284a';
import { createCity } from './city.js?v=55483027284a';
import { canvas, makeGrain } from './art.js?v=55483027284a';

const { PI, tan } = Math;
export function createStage(env) {
  const layer = createThreeLayer(env, { near: .06, far: 480, exposure: 1.08 });
  const { renderer, camera, scene } = layer;
  const whale = createWhale(env);
  whale.root.name = '紙鯨';
  scene.add(whale.root);
  const rig = addStudioLights(scene);
  const sky = getTheme('cinema-dark');
  const cache = new Map();
  function once(key, factory) {
    if (!cache.has(key)) cache.set(key, factory());
    return cache.get(key);
  }
  env.onDispose(() => cache.clear());
  // 幕後頁只改本次預覽。圖層是否開啟和材質覆蓋都在每格重新讀取。
  const preview = env.target.purpose === 'preview';
  const show = key => !preview || env.study?.hidden?.[key] !== true;
  function lights({ key = 0xffe3b9, fill = 0xc8f5ff, rim = 0xffdb8f,
    power = [2.16, 1.52, 3.54, .52], from = [4, 7, 4], edge = [1, 5, -3],
    aim = [0, 0, 0], exposure = 1.06, roll = 0 } = {}) {
    rig.key.color.set(key);
    rig.fill.color.set(fill);
    rig.rim.color.set(rim);
    rig.key.target.position.fromArray(aim);
    rig.key.position.fromArray(from).add(rig.key.target.position);
    rig.fill.position.set(-5, -3, 4).add(rig.key.target.position);
    rig.rim.position.fromArray(edge).add(rig.key.target.position);
    [rig.key.intensity, rig.fill.intensity, rig.rim.intensity, rig.ambient.intensity] = power;
    rig.group.rotation.set(0, 0, roll);
    renderer.toneMappingExposure = exposure;
  }
  function frame(c, t) {
    drawThemeBackground(c, 1920, 1080, sky, t, { intensity: .23 });
    stage.focus.set(0, 0, 0);
    stage.roll = 0;
    stage.hasFrame = false;
    scene.background = null;
    scene.fog = null;
    for (const child of scene.children) child.visible = child === rig.group && show('lights');
    whale.root.position.set(0, 0, 0);
    whale.root.rotation.set(0, 0, 0, 'XYZ');
    whale.root.scale.setScalar(1);
    camera.up.set(0, 1, 0);
    lights();
  }
  function point(eye, target = [0, 0, 0], fov = 37, roll = 0) {
    stage.focus.fromArray(target);
    stage.roll = roll;
    camera.position.fromArray(eye);
    camera.lookAt(...target);
    camera.rotateZ(roll);
    camera.fov = fov;
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld(true);
  }
  function units(z) { return 2 * z * tan(camera.fov * PI / 360) / 1080; }
  // 由片幅上的錨點反推物件中心，姿態仍在三維世界求值。
  function place(object, x, y, z = camera.position.length()) {
    object.position.set((x - 960) * units(z), (540 - y) * units(z), -z)
      .applyQuaternion(camera.quaternion).add(camera.position);
  }
  function project(object, x = 0, y = 0, z = 0) {
    const p = new THREE.Vector3(x, y, z);
    object.localToWorld(p);
    p.project(camera);
    return [(1 + p.x) * 960, (1 - p.y) * 540, p.z];
  }
  // 讓任一關節上的錨點跟著指定的畫面位置移動，保留原本的景深和透視。
  function anchor(object, bone, local, x, y) {
    const v = bone.localToWorld(new THREE.Vector3(...local)).applyMatrix4(camera.matrixWorldInverse);
    const px = units(-v.z);
    const d = new THREE.Vector3((x - 960) * px - v.x, (540 - y) * px - v.y, 0);
    object.position.add(d.applyQuaternion(camera.quaternion));
  }
  function hero(time, props) {
    whale.root.visible = show('model');
    whale.pose(time, props);
    return whale.root;
  }
  // 遮罩、倒影和後製都採目前實體畫幅。重繪時沿用暫存畫布，縮圖不佔原生大小。
  function buffer(id, ratio = 1) {
    const img = once('buffer:' + id, () => {
      const b = canvas();
      env.onDispose(() => { b.width = b.height = 0; });
      return b;
    });
    const { width, height } = env.target;
    const limit = stage.detail ? Infinity : (env.target.previewLimit || 1280);
    const k = ratio * Math.min(1, limit / Math.max(width, height));
    const w = Math.max(1, Math.round(width * k)), h = Math.max(1, Math.round(height * k));
    if (img.width !== w || img.height !== h) { img.width = w; img.height = h; }
    const c = img.getContext('2d');
    c.setTransform(w / 1920, 0, 0, h / 1080, 0, 0);
    c.clearRect(0, 0, 1920, 1080);
    return c;
  }
  const wire = new THREE.MeshBasicMaterial({ color: 0xffdda1, wireframe: true, toneMapped: false });
  const clay = new THREE.MeshStandardMaterial({ color: 0xc6ccd5, roughness: .81, side: THREE.DoubleSide });
  env.onDispose(() => { wire.dispose(); clay.dispose(); });
  function draw(c) {
    stage.hasFrame = true;
    const mode = preview && env.study?.mode;
    const grayscale = !show('texture') || mode === 'clay';
    scene.overrideMaterial = mode === 'wire' ? wire : grayscale ? clay : null;
    try { layer.draw(c); }
    finally { scene.overrideMaterial = null; }
  }
  const stage = { env, layer, scene, camera, renderer, rig, whale, sky, once, show, lights, frame, hero,
    focus: new THREE.Vector3(), roll: 0, hasFrame: false,
    place, point, project, anchor, units, draw, buffer, grain: makeGrain(),
    get detail() { return env.target.quality === 'high'; },
    get city() { return once('city', () => createCity(env)); },
  };
  return stage;
}
