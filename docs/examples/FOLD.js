// 五秒範例《摺一張河》。複製到 videos/<影片 ID>/video.js 時，可沿用這兩行相對路徑。
import { createPRNG, smoothstep } from '../../engine/core.js';
import { THREE, createThreeLayer, addStudioLights, createCameraTrack } from '../../engine/three.js';

export const chapters = [
  { start: 0, end: 3.25, title: '沿河摺起', action: '從左到右，讓八面紙依次摺起。' },
  { start: 3.25, end: 5, title: '放平', action: '攤平紙面，河流回到原位。' },
];
export const audioCues = [
  { at: .63, sfx: 'tick', gain: .1, pitch: .7 },
  { at: 1.34, sfx: 'tick', gain: .1, pitch: 1 },
  { at: 2.05, sfx: 'tick', gain: .1, pitch: 1.3 },
  { at: 3.5, sfx: 'whoosh', gain: .09, pitch: .78 },
];

const count = 8, width = 4;
function paper() {
  const map = document.createElement('canvas');
  map.width = 1024;
  map.height = 512;
  const c = map.getContext('2d');
  const random = createPRNG(27);
  c.fillStyle = '#f5e6c1';
  c.fillRect(0, 0, 1024, 512);
  c.fillStyle = '#84482815';
  for (let i = 0; i < 23000; i++) c.fillRect(random() * 1024, random() * 512, 3, 1);
  c.strokeStyle = '#9d5e3b';
  c.lineWidth = 3;
  c.strokeRect(30, 30, 964, 452);
  c.strokeStyle = '#a474593d';
  c.lineWidth = 2;
  for (let i = 0; i < 16; i++) {
    c.beginPath();
    c.ellipse(772, -14, 98 + i * 41, 27 + i * 23, -.31, 0, 2 * Math.PI);
    c.stroke();
  }
  c.strokeStyle = '#146581';
  c.lineWidth = 16;
  c.stroke(new Path2D('M0 372 C156 361 196 185 338 222 S563 404 689 261 S823 121 1024 174'));
  c.fillStyle = '#c63924';
  c.beginPath();
  c.arc(819, 372, 46, 0, 2 * Math.PI);
  c.fill();
  const texture = new THREE.CanvasTexture(map);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

export function setup(env) {
  const layer = createThreeLayer(env, { near: .1, far: 35 });
  const geometry = new THREE.PlaneGeometry(width, 2, count, 1).toNonIndexed();
  const material = new THREE.MeshStandardMaterial({ map: paper(), side: THREE.DoubleSide, roughness: .85 });
  const sheet = new THREE.Mesh(geometry, material);
  layer.scene.add(sheet);
  addStudioLights(layer.scene, {
    key: { position: [-6,4,2], intensity: 2.45 },
    fill: { position: [5,5,2], intensity: .97 },
    rim: { position: [-3,3,-5], intensity: 1.07 }, ambient: .94,
  });
  const track = createCameraTrack([
    { time: 0, position: [0,4.7,3.5], fov: 33 },
    { time: 2.9, position: [.61,3.21,3.99], fov: 34 },
    { time: 5, position: [0,4.7,3.5], fov: 33 },
  ]);
  const edges = Array.from({length: count+1}, () => new THREE.Vector2());
  return { layer, sheet, track, edges };
}

export function render(ctx, t, env, { layer, sheet, track, edges }) {
  const sky = ctx.createLinearGradient(0, 0, 0, env.height);
  sky.addColorStop(0, '#28585d');
  sky.addColorStop(1, '#08162b');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, env.width, env.height);
  // 起點固定。每一面以左鄰的終點為起點，寬度保持 width / count。
  edges[0].set(0, 0);
  for (let i = 0; i < count; i++) {
    const u = t - .14 * i;
    const k = smoothstep(.38, 1.9, u) * (1 - smoothstep(3.25, 4.86, t));
    const theta = (i % 2 ? -1 : 1) * .92 * k;
    edges[i+1].set(Math.cos(theta), Math.sin(theta)).multiplyScalar(width / count).add(edges[i]);
  }
  // uv 不變，河流隨紙面一起轉。相鄰三角形有獨立法線，摺邊才會清楚。
  const geo = sheet.geometry;
  const { position, uv } = geo.attributes;
  for (let i = 0; i < position.count; i++) {
    const p = edges[Math.round(uv.getX(i) * count)];
    position.setXYZ(i, p.x - edges[count].x / 2, p.y - edges[1].y / 2, 1 - 2 * uv.getY(i));
  }
  position.needsUpdate = true;
  geo.computeVertexNormals();
  geo.computeBoundingSphere();
  track.apply(layer.camera, t);
  layer.draw(ctx);
}
