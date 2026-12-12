// 修傘舖、街巷和地圖的小型木作、線材共用一組實例。依材質合併，保留每件的姿態和顏色。
import { THREE } from '../../engine/three.js';

export function texture(img, repeat = false) {
  const tex = new THREE.CanvasTexture(img);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  if (repeat) tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

export function craft(parent) {
  const buckets = new Map();
  const up = new THREE.Vector3(0, 1, 0);
  const block = new THREE.Object3D();
  function push(shape, color, unlit) {
    const key = shape + (unlit ? 'lit' : '');
    if (!buckets.has(key)) buckets.set(key, { shape, unlit, parts: [] });
    block.updateMatrix();
    buckets.get(key).parts.push([block.matrix.clone(), new THREE.Color(color)]);
  }
  function box(color, x, y, z, w, h, d, rx = 0, ry = 0, rz = 0, unlit = false) {
    block.position.set(x, y, z);
    block.rotation.set(rx, ry, rz, 'YXZ');
    block.scale.set(w, h, d);
    push('box', color, unlit);
  }
  function rod(color, a, b, radius, unlit = false) {
    const end = new THREE.Vector3(...b);
    block.position.fromArray(a).lerp(end, .5);
    const dir = end.sub(block.position);
    block.scale.set(radius, dir.length() * 2, radius);
    block.quaternion.setFromUnitVectors(up, dir.normalize());
    push('rod', color, unlit);
  }
  function bead(color, x, y, z, w, h = w, d = w, unlit = false) {
    block.position.set(x, y, z);
    block.scale.set(w, h, d);
    block.rotation.set(0, 0, 0);
    push('bead', color, unlit);
  }
  function build() {
    for (const { shape, unlit, parts } of buckets.values()) {
      const geo = shape === 'rod' ? new THREE.CylinderGeometry(1, 1, 1, 8)
        : shape === 'box' ? new THREE.BoxGeometry() : new THREE.SphereGeometry(1, 14, 9);
      const mat = unlit ? new THREE.MeshBasicMaterial({ toneMapped: false })
        : new THREE.MeshStandardMaterial({ roughness: .87 });
      const set = new THREE.InstancedMesh(geo, mat, parts.length);
      parts.forEach(([m, color], i) => {
        set.setMatrixAt(i, m);
        set.setColorAt(i, color);
      });
      parent.add(set);
    }
    buckets.clear();
    return parent;
  }
  return { box, rod, bead, build };
}
