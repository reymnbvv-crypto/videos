// 琉金。背、尾、腹鰭和兩片胸鰭各有自己的曲面，擺動相位由脊椎一路傳到鰭條末端。
import { THREE } from '../../engine/three.js';
import { texture } from './craft.js?v=55483027284a';
import { canvas, wash, palette, pen, path, oval, group, createPRNG, rise, TAU } from './art.js?v=55483027284a';

const { sin, cos, PI, pow } = Math;
function scales(variant) {
  const img = canvas(1024, 1024), c = img.getContext('2d'), rand = createPRNG(7038 + variant);
  const apricot = variant === 0;
  c.fillStyle = wash(c, 0, 1024, '#fff3b8', '#ffa828', '#b92610', '#ff9b1e', '#fff6c7');
  c.fillRect(0, 0, 1024, 1024);
  for (const side of [-1, 1]) group(c, 0, 512, 0, 1, side, () => {
    c.fillStyle = wash(c, 0, 512, apricot ? '#bf2211' : '#dd4812', '#f84e10', '#ff8417', '#ffd55d', '#fff7d3');
    c.fillRect(0, 0, 1024, 512);
    // 每尾魚有自己的斑塊，主角眼後的一抹白可以在俯拍時辨認。
    path(c, apricot
      ? 'M657 -3Q611 48 685 112T726 273Q694 392 772 514H514Q464 356 562 303T556 117T463 -3Z'
      : 'M225 -3Q333 199 287 252T264 510H43Q106 343 130 275T87 113L0 -3Z', '#fff3c8');
    path(c, 'M109 236 Q272 243 380 201 T657 222 Q471 324 132 267', '#ffcb4f91');
    for (let x = 684, j = 0; x > -46; x -= 41, j++) {
      for (let y = -20 + (j % 2) * 22; y < 522; y += 44) {
        if (x > 508 + .49 * y && y < 172) continue;
        if (x > 571 + .34 * (y - 181) && y >= 170) continue;
        const height = 1.1 + .17 * sin(x * .043);
        group(c, x + rand() * 3, y, -.033 + rand() * .066, 1, height, () => {
          path(c, 'M0 -25Q-49 -24 -55 0Q-51 24 0 24Z', rand() < .3 ? '#fff7b431' : '#b723100f');
          path(c, 'M-2 -25Q-56 -22 -55 0Q-53 24 0 24', null, '#ba38176b', 3.3);
          path(c, 'M-3 -23Q-37 -22 -52 -7', null, rand() < .51 ? '#fff7bec5' : '#ffee853b', 4.3);
          if (rand() < .26) oval(c, '#fff1b6c7', -39, -9, rand() * 11, 3.3, -.56);
        });
      }
    }
    for (let i = 0; i < 82; i++) {
      const x = 492 + rand() * 136, y = rand() * 408 - 21;
      oval(c, '#fff1cb70', x, y, 2 + rand() * 11);
    }
    // 鰓蓋的濃淡色沿頭部轉折。
    path(c, 'M577 92C585 215 504 356 757 396Q704 429 601 362Q495 290 577 92', '#9f281d86');
    path(c, 'M594 116C577 172 543 339 704 380', null, '#fffce181', 10);
    path(c, 'M987 -4 Q959 181 924 203 T841 345 Q843 114 807 103 L736 -4Z', '#ff622571');
    for (const [x, y] of [[736, 268], [761, 291], [729, 303]]) oval(c, '#b64018a3', x, y, 6, 4.9);
    for (let j = 0; j < 3800; j++) {
      const x = rand() * 1024, y = rand() * 512;
      pen(c, j % 3 ? '#d83b1421' : '#fff3c552', 1.35, x, y, x + 4 + rand() * 6, y - rand() * 5);
    }
  });
  return texture(img);
}

function veil() {
  const img = canvas(768, 384), c = img.getContext('2d');
  c.fillStyle = palette(c.createLinearGradient(0, 0, 768, 0), '#e64913', '#fc741bd9', '#ffb430b0', '#fff5c42f');
  c.fillRect(0, 0, 768, 384);
  for (let j = 0; j <= 29; j++) {
    const y = j * 384 / 29;
    pen(c, j % 2 ? '#fff2ab88' : '#ffdb7388', 4.5, 0, y, 766, y);
    pen(c, '#fff9dcba', 1.3, 0, y + 1, 766, y + 1);
    pen(c, '#cf441f66', 2.23, 0, y - 4, 766, y - 4);
    for (let i = 0; i < 5; i++) {
      const x = 276 + i * 103 + cos(i + j) * 19;
      pen(c, '#ffeaa381', 1.4, x, y, x + 72, y + 6);
    }
  }
  for (const y of [4, 380]) pen(c, '#fff3baad', 8, 0, y, 768, y);
  return texture(img);
}

function surface(root, mat, nu, nv) {
  const geo = new THREE.BufferGeometry(), index = [], uv = [];
  const pos = new THREE.Float32BufferAttribute(new Float32Array((nu + 1) * (nv + 1) * 3), 3);
  for (let i = 0; i <= nu; i++) {
    for (let j = 0; j <= nv; j++) {
      uv.push(i / nu, 1 - j / nv);
      if (!i || !j) continue;
      const d = i * (nv + 1) + j, b = d - nv - 1;
      index.push(b - 1, d - 1, d, b - 1, d, b);
    }
  }
  pos.setUsage(THREE.DynamicDrawUsage);
  geo.setAttribute('position', pos);
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geo.setIndex(index);
  const mesh = new THREE.Mesh(geo, mat);
  mesh.frustumCulled = false;
  root.add(mesh);
  return paint => {
    let k = 0;
    for (let i = 0; i <= nu; i++) for (let j = 0; j <= nv; j++) pos.setXYZ(k++, ...paint(i / nu, j / nv));
    pos.needsUpdate = true;
    geo.computeVertexNormals();
  };
}

function goldfish(stage, variant) {
  const root = new THREE.Group();
  root.name = variant ? '朱砂' : '銀斑';
  stage.scene.add(root);
  const skin = new THREE.MeshStandardMaterial({ map: stage.once('fish' + variant, () => scales(variant)), roughness: .42,
    metalness: .04, emissive: 0x8d3408, emissiveIntensity: .42 });
  const fin = new THREE.MeshStandardMaterial({ map: stage.once('veil', veil), transparent: true, opacity: .93,
    side: THREE.DoubleSide, depthWrite: false, roughness: .54, emissive: 0x8e340b, emissiveIntensity: .69 });
  fin.forceSinglePass = true;
  const body = surface(root, skin, 36, 32), dorsal = surface(root, fin, 18, 12);
  const fins = [1, -1].map(side => ({
    side, fluke: surface(root, fin, 25, 32), arm: surface(root, fin, 14, 12), leg: surface(root, fin, 12, 8)
  }));
  const ball = new THREE.SphereGeometry(1, 28, 19);
  function pearl(parent, x, y, z, w, h, d, tint, glint = false) {
    const mat = glint ? new THREE.MeshBasicMaterial({ color: tint, toneMapped: false })
      : new THREE.MeshStandardMaterial({ color: tint, roughness: .28 });
    const m = new THREE.Mesh(ball, mat);
    m.position.set(x, y, z);
    m.scale.set(w, h, d);
    parent.add(m);
    return m;
  }
  const eyes = [1, -1].map(s => {
    const mount = new THREE.Group();
    root.add(mount);
    mount.position.set(.784, .102, s * .387);
    mount.rotation.y = s > 0 ? .66 : PI - .66;
    pearl(mount, 0, 0, -.021, .207, .207, .12, 0xb54014);
    pearl(mount, 0, 0, .013, .192, .192, .136, 0xffbb30);
    pearl(mount, 0, 0, .052, .169, .168, .126, 0xffee9d);
    const pupil = new THREE.Group();
    mount.add(pupil);
    pearl(pupil, 0, 0, .087, .146, .146, .108, 0x152232);
    pearl(pupil, .01, .009, .109, .12, .121, .099, 0x120f23);
    pearl(pupil, s * .047, .069, .189, .04, .04, .019, 0xfffee6, true);
    pearl(pupil, s * -.048, -.043, .197, .016, .016, .01, 0xa8effc, true);
    return pupil;
  });
  const lips = new THREE.Group();
  root.add(lips);
  lips.position.set(1.18, .026, 0);
  lips.rotation.y = PI / 2;
  const lip = new THREE.Mesh(new THREE.TorusGeometry(.127, .048, 11, 36),
    new THREE.MeshStandardMaterial({ color: 0xff8a32, roughness: .46 }));
  lips.add(lip);
  const inside = pearl(lips, 0, 0, -.017, .128, .136, .043, 0x3a141e);
  pearl(lips, 0, -.059, .016, .066, .025, .019, 0xff7540);
  function swim(t, { power = .7, gape = 0, sweep = 0, look = 0 } = {}) {
    const p = t * 4.33 + sweep;
    const flutter = sin(t * 7.1);
    // 前端穩定，後端加大振幅並延遲相位。游動時讓尾鰭有一點逆向捲邊。
    const spine = u => {
      const strength = power * (1 - u) ** 2;
      return [.076 * strength * sin(p - 2.7 * u), .53 * strength * sin(p + 3.14 * u)];
    };
    body((u, v) => {
      const [dy, dz] = spine(u), a = TAU * v;
      const r = .106 * (1 - u) + pow(sin(PI * u), .627) * (.285 + .661 * u);
      return [2.48 * u - 1.29 + .049 * gape * u ** 8,
        -.055 + u * .069 + dy - cos(a) * r * (1 + .104 * sin(PI * u)),
        dz + sin(a) * r * (.774 + .025 * sin(t * 6.1 + u * 6))];
    });
    for (let i = 0; i < eyes.length; i++) eyes[i].position.set((i ? -.027 : .027) * look, .022 * look, 0);
    lips.scale.set(1 - .27 * gape, .34 + .74 * gape, 1);
    lips.position.x = 1.197 + .072 * gape;
    inside.position.z = -.021 + .016 * gape;
    dorsal((u, v) => {
      const f = .21 + v * .52, [dy, dz] = spine(f);
      return [-1.29 + 2.48 * f - u * (.44 - .14 * cos(3.7 * v)),
        dy + .19 + .324 * v + .227 * sin(PI * v) + (.11 + .474 * v * v) * u,
        dz + u * (.067 * sin(p + v * 4.1) + .016 * sin(v * 61.4))];
    });
    for (const { side, fluke, arm, leg } of fins) {
      const [y0, z0] = spine(0);
      fluke((u, v) => {
        const fan = 2 * v - 1;
        const length = u * (.87 + .71 * Math.abs(fan) ** 1.2 + .323 * sin(2 * PI * v) ** 2 +
          .146 * sin(v * 13) + .037 * cos(v * 67));
        const ripple = sin(p - 3.21 * u + .89 * fan + .3 * side);
        const arc = side * (.21 + .12 * cos(4.84 * t)) + power * .41 * ripple;
        return [-1.23 - length * cos(arc), y0 - .041 + fan * (.102 + .96 * u) + .19 * u * ripple,
          z0 + length * sin(arc) + .032 * u * cos(v * 42) + side * (.031 + u * .118 * fan)];
      });
      arm((u, v) => {
        const length = (.81 + .19 * sin(PI * v)) * u;
        return [.32 - length * (.58 + .18 * flutter) + .061 * v,
          -.179 - u * (.44 + .29 * cos(p + side * .616)) + (v - .5) * (.11 + .51 * u),
          side * (.445 + length * (.46 + .25 * sin(p + 1.22 * u + side)))];
      });
      leg((u, v) => [-.11 - u * (.66 + .17 * cos(3 * v)), -.476 - u * (.19 + .29 * v),
        side * (.164 + u * (.21 + .12 * sin(p + side)))]);
    }
    return root;
  }
  return { root, lips, eyes, swim };
}

export function fish(stage, id = 0) {
  const rig = stage.once('koi' + id, () => goldfish(stage, id % 2));
  rig.root.visible = stage.show('model');
  rig.root.position.set(0, 0, 0);
  rig.root.rotation.set(0, 0, 0, 'XYZ');
  rig.root.scale.setScalar(1);
  return rig;
}
