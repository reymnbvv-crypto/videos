/** 摺紙鯨。軀幹以相接的橫剖面構成，所有紙紋、地圖與印記均在初始化時繪製。 */
import { THREE } from '../../engine/three.js';
import { createPRNG, lerp, smoothstep as rise } from '../../engine/core.js';

const { sin, cos, PI } = Math;
const TAU = 2 * PI;
export const RIVER_LINE = 'M-10 520 Q98 405 217 441 C360 466 335 352 474 358 S689 509 792 409 S822 292 1012 306 S1085 121 1238 122 Q1371 112 1478 -20';

export function stamp(c) {
  c.save();
  c.translate(1137, 337);
  c.rotate(-.15);
  c.fillStyle = '#b93924';
  c.fillRect(-46, -60, 92, 120);
  c.strokeStyle = '#ffe5b8';
  c.lineWidth = 4;
  c.strokeRect(-38, -52, 76, 104);
  c.strokeStyle = '#fff0bd';
  c.lineWidth = 9;
  c.stroke(new Path2D('M-21 -31 Q-17 11 -27 31 M0 -27 L0 25 M22 -33 L22 32'));
  c.restore();
}

function paperTexture(body) {
  const canvas = document.createElement('canvas');
  const w = canvas.width = body ? 2048 : 1024;
  const h = canvas.height = 1024;
  const c = canvas.getContext('2d');
  const random = createPRNG(body ? 9312 : 6718);
  const base = c.createLinearGradient(0, 0, 0, h);
  base.addColorStop(0, '#e6d6ac');
  base.addColorStop(0.38, '#fff2cf');
  base.addColorStop(0.68, '#f4e1b6');
  base.addColorStop(1, '#ffeec8');
  c.fillStyle = base;
  c.fillRect(0, 0, w, h);
  c.lineCap = 'round';
  c.lineJoin = 'round';
  function stroke(path, color, width) {
    c.strokeStyle = color;
    c.lineWidth = width;
    c.stroke(new Path2D(path));
  }

  // 層疊地形等高線、經緯格線和小型定位記號。
  c.save();
  c.beginPath();
  c.rect(0, 0, body ? 1770 : w, body ? 620 : h);
  c.clip();
  c.translate(w * 0.44, h * 0.22);
  c.rotate(-0.18);
  c.beginPath();
  for (let i = -11; i <= 11; i++) {
    c.moveTo(i * 117, -600);
    c.lineTo(i * 117, 1400);
    c.moveTo(-1300, i * 117);
    c.lineTo(1300, i * 117);
  }
  c.lineWidth = 1.5;
  c.strokeStyle = 'rgba(78, 106, 90, .19)';
  c.stroke();
  for (let n = 0; n < 10; n++) {
    const x = random() * w - w / 2, y = random() * 680 - 200;
    for (let j = 0; j < 5; j++) {
      c.beginPath();
      for (let i = 0; i <= 96; i++) {
        const a = i * TAU / 96;
        const r = (54 + 15 * j) * (1 + .23 * sin(a * 3 + n) + .13 * cos(a * 5 + 1) + .044 * sin(a * 13));
        c.lineTo(x + 1.4 * cos(a) * r, y + .76 * sin(a) * r);
      }
      c.lineWidth = j === 4 ? 2.2 : 1.4;
      c.strokeStyle = 'rgba(123,98,53,.23)';
      c.stroke();
    }
  }
  c.restore();

  // 接在紙面斜摺線兩側的一亮一暗，貼近時可見折起的邊緣。
  const folds = body
    ? 'M116 0 L582 408 L245 814 M582 408 L948 -13 M948 0 L1197 512 L718 1025 M1197 512 L1501 207 L1774 5 M1501 207 L1761 515 L1934 412'
    : 'M23 998 L517 503 L968 16 M531 53 L517 503 L716 715 M175 528 L517 503';
  c.save();
  stroke(folds, 'rgba(133,94,41,.20)', 4);
  c.translate(3, 2);
  stroke(folds, 'rgba(255,255,244,.60)', 5);
  c.restore();

  const river = body
    ? RIVER_LINE
    : 'M-10 842 C135 910 151 614 307 616 S525 691 577 482 S719 524 813 340 S932 192 1038 185';
  stroke(river, '#b49759', 32);
  stroke(river, '#fff1c9', 28);
  stroke(river, '#20627a', 18);
  stroke(river, '#4f9fa2', 8);
  if (body) {
    for (const path of [
      'M123 439 Q174 377 187 207 T295 -12',
      'M531 365 C628 317 576 179 730 181 S858 178 911 -12',
      'M915 303 C944 417 1088 359 1116 460 S1192 521 1261 568',
    ]) {
      stroke(path, '#337a89', 7);
      stroke(path, '#7ab6ad', 3);
    }
    c.setLineDash([10, 12]);
    stroke('M154 673 Q711 315 916 470 T1432 697', '#b66839', 4);
    c.setLineDash([]);
    for (const [x, y] of [[531, 365], [915, 303], [1238, 122]]) {
      c.fillStyle = '#ffecc9';
      c.strokeStyle = '#ac7036';
      c.beginPath();
      c.arc(x, y, 11, 0, TAU);
      c.fill();
      c.stroke();
    }
    stamp(c);
    // 胸腹的平行頁褶以淺邊及深邊模擬壓痕。嘴角隨臉部表面延伸到吻端。
    for (let i = 0; i < 7; i++) {
      const x = 1460 + 78 * i;
      const y = 616 + 28 * sin(i * .55);
      const d = `M${x} ${y} Q${x - 34} ${799 + i * 14} ${x - 506 + 60 * i} 1030`;
      stroke(d, '#fff7d8', 17);
      stroke(d, '#ae895e', 5.5);
    }
    const smile = 'M1670 591 Q1730 674 1847 640 Q1980 599 2050 590';
    stroke(smile, '#fff2cc', 33);
    stroke(smile, '#594933', 13);
    stroke('M1660 612 Q1664 589 1685 584', '#594933', 10);
    c.save();
    c.translate(108, 0);
    const blush = c.createRadialGradient(1328, 572, 0, 1328, 572, 91);
    blush.addColorStop(0, 'rgba(247,106,65,.54)');
    blush.addColorStop(1, 'rgba(248,135,67,0)');
    c.fillStyle = blush;
    c.fillRect(1230, 470, 206, 210);
    for (const [x, y] of [[1292, 561], [1325, 587], [1354, 553]]) {
      c.fillStyle = '#bc6f45';
      c.beginPath();
      c.arc(x, y, 5, 0, TAU);
      c.fill();
    }
    c.restore();
  }
  // 棉纖維的長度、方向和暈色各自固定，鏡頭貼近時仍看得見紙面顆粒。
  for (let i = 0; i < (body ? 40000 : 18000); i++) {
    const x = random() * w, y = random() * h;
    c.strokeStyle = random() < .6 ? 'rgba(108,76,29,.13)' : 'rgba(255,255,247,.42)';
    c.lineWidth = .5 + random() * 1.3;
    c.beginPath();
    c.moveTo(x, y);
    c.lineTo(x + random() * 12 - 6, y + random() * 7 - 3);
    c.stroke();
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  return texture;
}

function paperBody(body) {
  const material = new THREE.MeshStandardMaterial({
    map: paperTexture(body), side: THREE.DoubleSide, flatShading: true, roughness: .92,
    metalness: 0, vertexColors: true, emissive: 0x483824, emissiveIntensity: .52,
  });
  // 頂點色三通道分別承載紙面明暗、吸水門檻、入水進度。藍墨優先導水，
  // 將顆粒與經緯紋理加入濕痕邊界，讓暈色在紙面上細碎地往前爬。
  const water = material.userData.water = { value: new THREE.Vector2() };
  const atlas = material.userData.atlas = { value: null };
  const spread = material.userData.spread = { value: new THREE.Vector2(0, -.2) };
  material.onBeforeCompile = shader => {
    shader.uniforms.uAtlas = atlas;
    shader.uniforms.uSpread = spread;
    shader.uniforms.uPaper = water;
    shader.vertexShader = 'attribute float hit; attribute vec2 page; varying vec2 vPage; varying float vHit;\n' +
      shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vHit = hit; vPage = page;');
    shader.fragmentShader = 'varying float vHit; varying vec2 vPage; uniform vec2 uPaper; uniform vec2 uSpread; uniform sampler2D uAtlas;\n' + shader.fragmentShader;
    shader.fragmentShader = shader.fragmentShader.replace('#include <color_fragment>', `
      float ink = smoothstep(0.02, 0.19, diffuseColor.g - diffuseColor.r);
      float grain = clamp(diffuseColor.r - 0.89, -0.15, 0.10);
      float edge = vColor.g + 0.19 * grain - 0.096 * ink
        + 0.013 * sin(vMapUv.x * 123.0 + 8.0 * sin(vMapUv.y * 43.0));
      float wet = smoothstep(0.0, 0.18, vColor.b - edge + 0.09) * smoothstep(0.0, 0.078, vColor.b);
      // 序幕同一滴水落在尾扇第三片三角形，以重心座標取得的 UV 為中心。
      vec2 delta = vMapUv - vec2(0.31103, 0.21545);
      float stain = 1.3 * length(delta * vec2(1., .78))
        + 0.006 * sin(45. * atan(delta.y, delta.x) + vMapUv.x * 67.)
        + grain * 0.17 - ink * 0.036;
      float drop = vHit * smoothstep(.0, .032, uPaper.x - stain) * smoothstep(.0, .055, uPaper.x);
      wet = max(wet, drop);
      diffuseColor.rgb *= vColor.r * mix(vec3(1.0), vec3(0.31, 0.79, 1.34), wet);
      diffuseColor.rgb += ink * wet * vec3(0.0, 0.23, 0.31);
      diffuseColor.rgb *= mix(1., .57 + .12 * wet, drop);
      diffuseColor.rgb += uPaper.y * ink * vec3(1.42, .98, .38);
      if (uSpread.x > .0) {
        vec3 page = texture2D(uAtlas, vPage).rgb;
        float channel = smoothstep(.055, .29, page.b - page.r);
        float fiber = clamp(page.g - .44, -.2, .32);
        float dx = uSpread.y - vPage.x + .006 * sin(vPage.y * 201.) + fiber * .022;
        float wetPage = smoothstep(-.013, .03, dx);
        float front = 1. - smoothstep(.002, .065, abs(dx));
        page *= mix(vec3(1.), vec3(.84, .96, 1.12), wetPage);
        page += channel * (wetPage * vec3(.04, .87, 1.36) + front * vec3(1.92, 2.61, 2.34));
        diffuseColor.rgb = mix(diffuseColor.rgb, page * mix(vColor.r, 1., .43), uSpread.x);
      }
    `);
  };
  return material;
}

// 每片三角形分開保留紙面法線。相鄰三角形共用骨架上的折角，拍尾時接縫仍然密合。
function facets(parent, material, points, faces, hit = false) {
  const geometry = new THREE.BufferGeometry();
  const corners = faces.flatMap(([a, b, c]) => [points[a], points[b], points[c]]);
  const pos = new THREE.Float32BufferAttribute(new Float32Array(corners.length * 3), 3);
  const color = new THREE.Float32BufferAttribute(new Float32Array(corners.length * 3), 3);
  geometry.setAttribute('position', pos);
  geometry.setAttribute('color', color);
  geometry.setAttribute('hit', new THREE.Float32BufferAttribute(new Float32Array(corners.length).fill(+hit), 1));
  geometry.setAttribute('page', new THREE.Float32BufferAttribute(corners.flatMap(p => [p.u, p.page ?? 0]), 2));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(corners.flatMap(p => [p.u, 1 - p.v]), 2));
  const mesh = new THREE.Mesh(geometry, material);
  mesh.frustumCulled = false;
  parent.add(mesh);
  return wet => {
    for (let i = 0; i < corners.length; i++) {
      const p = corners[i];
      const shade = faces[Math.floor(i / 3)][3] ?? 1;
      pos.setXYZ(i, p.x, p.y, p.z);
      color.setXYZ(i, shade, p.start, wet);
    }
    color.needsUpdate = true;
    pos.needsUpdate = true;
    geometry.computeVertexNormals();
  };
}

function glassEye(parent, sign) {
  const eye = new THREE.Group();
  eye.position.set(1.67, -.025, sign * .896);
  eye.rotation.y = sign > 0 ? .23 : PI - .23;
  parent.add(eye);
  function lens(radius, depth, tint, z, x = 0, y = 0, glow = false) {
    const material = glow ? new THREE.MeshBasicMaterial({color: tint, toneMapped: false})
      : new THREE.MeshStandardMaterial({ color: tint, roughness: .23, metalness: .06 });
    const lens = new THREE.Mesh(new THREE.SphereGeometry(1, 48, 28), material);
    lens.scale.set(radius, radius, depth);
    lens.position.set(x * sign, y, z);
    eye.add(lens);
  }
  lens(.19, .091, 0x6e4826, 0);
  lens(.18, .096, 0xe4b050, .011);
  lens(.162, .098, 0x113345, .026);
  lens(.139, .087, 0x031522, .052, .009, .016);
  lens(.045, .024, 0xfffee4, .128, .049, .064, true);
  lens(.016, .009, 0xc3f5fa, .129, -.042, -.042, true);
  return eye;
}

// 剖面依序為前後位置、脊高、腹底與左右半寬。
const sections = [
  [-2.24, .53, .27, .138], [-1.94, .49, .079, .206], [-1.55, .48, -.184, .302],
  [-1.05, .58, -.447, .428], [-.48, .739, -.691, .629], [.12, .913, -.857, .795],
  [.74, 1.017, -.95, .904], [1.38, 1.032, -.976, .937], [1.92, .92, -.858, .866],
  [2.37, .716, -.650, .716], [2.66, .468, -.359, .476], [2.813, .175, -.201, .264], [2.86, -.094, -.094, 0],
];

export function createWhale(env) {
  const root = new THREE.Group();
  const skin = paperBody(true), fins = paperBody(false);
  const sheets = [];
  const ribs = [];
  const eyes = [];
  const wings = [];
  const flukes = new THREE.Group();
  flukes.name = 'flukes';
  root.add(flukes);
  const point = (x, y, z, u, v, start) => ({ x, y, z, u, v, start });
  const flaps = [];
  function fin(anchor, shape, start) {
    const points = shape.map(([x, y, z, u, v]) => point(x, y, z, u, v, start + .085 * x + .04 * sin(z * 9)));
    const faces = [];
    for (let i = 1; i < points.length; i++) {
      faces.push([0, i, i === points.length - 1 ? 1 : i + 1, [.92, 1, .79, 1.06, .86, .72][i % 6]]);
    }
    sheets.push(facets(anchor, fins, points, faces, anchor === flaps[1]));
  }
  for (const side of [1, -1]) {
    eyes.push(glassEye(root, side));
    const points = [], faces = [];
    const steps = 10;
    sections.forEach(([x, top, bottom, width], i) => {
      const rib = [], u = (x + 2.24) / 5.1;
      for (let j = 0; j <= steps; j++) {
        const v = j / steps;
        const dy = cos(v * PI) * (top - bottom) * .5;
        const z = j === steps ? 0 : side * width * sin(v * PI);
        // 吻端所有經線匯在同一點，兩側微笑在此共用紋理座標。
        const p = point(x, dy + (top + bottom) * .5, z, u, width ? v : 590 / 1024,
          width ? .115 + .788 * u + .041 * sin(i * 4 + j * 3) : .903);
        // 脊背共用著墨面中央的摺線。紙攤平後兩個腹緣分別落在紙張的長邊。
        p.page = .5 - .5 * side * v;
        rib.push({ p, dy, z, v });
        points.push(p);
        if (!i || !j) continue;
        const d = points.length - 1, c = d - 1, b = d - steps - 1, a = b - 1;
        const tint = j > 6 ? .97 : (i + j) % 2 === 0 ? .95 : 1;
        if ((i + j) % 2) faces.push([a, b, c, tint], [b, d, c, tint * .93]);
        else faces.push([a, b, d, tint], [a, d, c, tint * .93]);
      }
      ribs.push({ i, rib, side });
    });
    for (let i = 1; i < steps; i++) faces.push([0, i, i + 1, .8]);
    sheets.push(facets(root, skin, points, faces));
    const wing = new THREE.Group();
    wing.name = side > 0 ? 'port' : 'starboard';
    wing.position.set(.666, -.214, side * .776);
    wing.scale.z = side;
    root.add(wing);
    wings.push(wing);
    fin(wing, [
      [-.52, .04, .674, .49, .48], [.188, .047, -.076, .95, .024],
      [.053, -.078, .658, .87, .39], [-.46, -.173, 1.12, .60, .72],
      [-1.59, -.235, 1.618, .018, .965], [-.966, -.037, .854, .214, .53],
      [-.594, -.10, .287, .424, .177], [-.4, -.081, -.069, .534, .063],
    ], .572);
    const flap = new THREE.Group();
    flap.scale.z = side;
    flukes.add(flap);
    flaps.push(flap);
    fin(flap, [
      [-.39, .175, .64, .522, .526], [.16, .012, 0, .969, .04],
      [-.028, .087, .576, .85, .393], [-.322, .072, 1.001, .687, .65],
      [-1.036, .34, 1.456, .043, .953], [-.841, .106, .912, .097, .573],
      [-.887, .018, .389, .173, .271], [-.661, -.028, 0, .344, .03],
    ], .099);
  }

  // 先推平背脊，再逐段轉動紙條。每一段使用前一個摺點的終點，讓左右仍共用背脊。
  function unfold(amount) {
    for (const { rib, side, i } of ribs) {
      const tip = rib[0].p, u = tip.u;
      const lag = .14 * Math.abs(u - .54) + .062 * (1 - u);
      const spine = rise(.13 + lag, .71 + lag, amount);
      let y = lerp(tip.y, 0, spine) + sin(PI * spine) * (.34 * cos(8 * u) + .17 * (i % 2));
      let z = 0, prevY = tip.y, prevZ = 0;
      for (const { p, v } of rib) {
        const delay = lag + .15 * v + (side < 0 ? .047 : 0);
        const k = rise(.095 + delay, .65 + delay, amount);
        const dy = p.y - prevY, dz = side * p.z - prevZ;
        prevY = p.y;
        prevZ = p.z * side;
        // 胸腔由上到下依序打開。長度在原本的弧長和展開後的地圖比例之間過渡。
        if (v) {
          const len = lerp(Math.hypot(dy, dz), .24, k);
          const arc = lerp(Math.atan2(Math.min(-1e-7, dy), dz), 0, k)
            + sin(PI * k) * (.6 + .62 * sin(21 * v + u * 9));
          y += len * sin(arc);
          z += len * cos(arc);
        }
        p.y = y;
        p.z = side * z;
        p.x = lerp(p.x, (u - .5) * 7.68, spine);
      }
      if (!i && side > 0) {
        const k = rise(.28, .59, amount);
        flukes.position.lerp(new THREE.Vector3(tip.x, tip.y, 0), rise(.13, .33, amount));
        flukes.rotation.z -= 2.87 * k;
      }
    }
    for (let i = 0; i < 2; i++) {
      const side = i ? -1 : 1;
      const open = rise(0, .133, amount);
      const shut = rise(.178, .54, amount);
      const arm = wings[i], hinge = ribs[i * sections.length + 6].rib[6].p;
      arm.position.lerp(new THREE.Vector3(hinge.x, hinge.y - .019, hinge.z), rise(0, .17, amount));
      arm.rotation.x += side * (shut * 3.37 - open * .71);
      arm.rotation.y += side * open * .49;
      const flat = 1 - rise(.33, .54, amount);
      arm.scale.set(1, flat, side * (.58 + .42 * flat));
      arm.visible = flat > .01;
      const tail = 1 - rise(.465, .623, amount);
      flaps[i].rotation.x += side * .63 * (1 - tail);
      flaps[i].scale.set(.86 + .14 * tail, tail, side * tail);
      flaps[i].visible = tail > .01;
    }
  }

  function pose(t, { stroke = .5, curl = 0, wet = 0, fold = 0, blink = 0, flap = 0, drop = 0, ink = 0,
    spread = 0, atlas = null, river = -.2 } = {}) {
    skin.userData.atlas.value = atlas;
    skin.userData.spread.value.set(atlas ? rise(.19, .65, spread) : 0, river);
    skin.userData.water.value.set(0, ink);
    fins.userData.water.value.set(drop, ink);
    const phase = t * 3.47;
    const strength = (.31 + .69 * stroke) * (1 - .78 * curl);
    const wave = sin(phase);
    const bend = strength * (.249 * wave + .138 * sin(phase - .9)) - curl * 1.38 + flap;
    for (const { i, rib } of ribs) {
      const [x, top, bottom] = sections[i];
      const tail = Math.max(0, -x / 2.24);
      const arc = bend * tail;
      const a = -arc * 1.45;
      const cx = x * cos(arc * .68);
      const cy = (top + bottom) * .5 + tail * 1.52 * sin(arc) - .055 * tail * fold;
      for (const { p, dy, z } of rib) {
        p.x = cx - sin(a) * dy;
        p.y = cy + cos(a) * dy;
        p.z = z * (1 + fold * tail * .49);
      }
      if (i === 0) {
        flukes.position.set(cx, cy, 0);
        flukes.rotation.set(.29 + .086 * sin(phase * .5) - .14 * curl + .28 * fold,
          .02 * cos(phase) - .40 * curl, a - .24 * strength * cos(phase) + .83 * curl);
      }
    }
    for (let i = 0; i < 2; i++) {
      const side = i ? -1 : 1;
      const eye = 1 - rise(.09, .259, spread);
      eyes[i].scale.set(eye, eye * (1 - .92 * blink * blink) * (1 - .135 * curl), eye);
      eyes[i].visible = eye > .002;
      wings[i].position.set(.666, -.214, side * .776);
      wings[i].scale.set(1, 1, side);
      wings[i].visible = flaps[i].visible = true;
      flaps[i].scale.set(1, 1, side);
      const reach = .39 + .30 * strength * sin(phase - 1.24 + .41 * i) + .18 * curl + (-.14 + i * .4) * fold;
      wings[i].rotation.set(side * reach, -side * (.147 + .27 * curl + .10 * fold), .154 * wave);
      flaps[i].rotation.x = side * (.14 * strength * sin(phase - .49) + .116 * curl - .064 * fold);
    }
    if (spread > 0) unfold(spread);
    for (const update of sheets) update(wet);
  }
  pose(0);
  return { root, pose, eyes, wings, flukes, flaps };
}
