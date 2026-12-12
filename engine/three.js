// 僅由使用 3D 的影片匯入。各圖層獨立持有 WebGL 資源，最後合成至既有的 2D 畫布。
import * as THREE from './vendor/three/three.module.min.js';

export { THREE };

/**
 * 分鏡時間以秒計算，position 與 target 為世界座標 [x, y, z]，fov 為度，roll 為弧度。
 * 每格由絕對時間求值，連續翻轉可用 0 → 2π 等不折返的角度。
 */
export function createCameraTrack(keyframes) {
  if (!keyframes.length) throw new Error('攝影機至少需要一個關鍵影格。');
  const frames = [...keyframes].sort((a, b) => a.time - b.time);
  const times = frames.map(({ time }) => time);
  const points = frames.map(({ time, position, target = [0, 0, 0], fov = 45, roll = 0 }, i) => {
    if (!Number.isFinite(time) || time === times[i - 1]) throw new Error('攝影機關鍵影格的時間無效或重複。');
    if (position?.length !== 3 || target?.length !== 3) throw new Error('攝影機的位置和目標都需要三個座標。');
    const point = [...position, ...target, fov, roll];
    if (!point.every(Number.isFinite) || fov <= 0 || fov >= 180) throw new Error('攝影機座標或角度無效。');
    return point;
  });

  // 分段三次 Hermite 插值。用相鄰速度的調和平均維持連續速度，端點和換向處減速至零，
  // 避免非等距的關鍵影格讓鏡頭衝過預定位置，或讓視角超出有效範圍。
  const slopes = points.map((point, i) => point.map((value, axis) => {
    if (i === 0 || i === points.length - 1) return 0;
    const before = (value - points[i - 1][axis]) / (times[i] - times[i - 1]);
    const after = (points[i + 1][axis] - value) / (times[i + 1] - times[i]);
    return before * after > 0 ? 2 * before * after / (before + after) : 0;
  }));
  const pose = new Float64Array(8);
  return {
    apply(camera, t) {
      if (!Number.isFinite(t)) throw new RangeError('攝影機時間無效。');
      let a = 0;
      while (a + 1 < times.length && t >= times[a + 1]) a++;
      const b = Math.min(a + 1, times.length - 1);
      const duration = times[b] - times[a];
      const u = duration ? Math.max(0, (t - times[a]) / duration) : 0;
      const eased = u * u * (3 - 2 * u);
      for (let k = 0; k < pose.length; k++) {
        const tangent = (1 - u) * slopes[a][k] - u * slopes[b][k];
        pose[k] = THREE.MathUtils.lerp(points[a][k], points[b][k], eased) + duration * u * (1 - u) * tangent;
      }
      camera.position.fromArray(pose);
      camera.lookAt(pose[3], pose[4], pose[5]);
      camera.rotateZ(pose[7]);
      if (camera.fov !== pose[6]) {
        camera.fov = pose[6];
        camera.updateProjectionMatrix();
      }
    },
  };
}

/** 三盞方向燈共用照射目標。各燈可指定 color、intensity、position，ambient 控制天空與地面補光。 */
export function addStudioLights(scene, options = {}) {
  const group = new THREE.Group();
  const target = new THREE.Object3D();
  target.position.fromArray(options.target ?? [0, 0, 0]);
  group.add(target);
  const directional = (spec, color, intensity, position) => {
    const light = new THREE.DirectionalLight(spec?.color ?? color, spec?.intensity ?? intensity);
    light.position.fromArray(spec?.position ?? position);
    light.target = target;
    group.add(light);
    return light;
  };
  const key = directional(options.key, 0xffe6c9, 2.6, [4, 6, 4]);
  const fill = directional(options.fill, 0xadcaff, 1.0, [-4, 2, 3]);
  const rim = directional(options.rim, 0xfff2db, 3.2, [-2, 4, -5]);
  const ambient = new THREE.HemisphereLight(0xeaf3ff, 0x564538, options.ambient ?? 0.35);
  group.add(ambient);
  scene.add(group);
  return { group, key, fill, rim, ambient };
}

/** 接受 MeshPhysicalMaterial 參數，含金屬度、粗糙度、清漆及各類材質貼圖。 */
export function createPBRMaterial(parameters = {}) {
  return new THREE.MeshPhysicalMaterial({ roughness: 0.48, metalness: 0, ...parameters });
}

// 模型和圖層可能各有清理回呼，依資源去重，避免先後釋放同一份貼圖或幾何。
const released = new WeakSet();

/** 移除物件樹並釋放其專屬 GPU 資源。跨圖層請只共用原始資料，ImageBitmap 由載入者管理。 */
export function disposeObject3D(root) {
  const resources = new Set();
  function texture(value) {
    if (value?.isTexture) resources.add(value);
    else if (Array.isArray(value)) value.forEach(texture);
  }
  function material(value) {
    if (!value || resources.has(value)) return;
    if (Array.isArray(value)) return value.forEach(material);
    resources.add(value);
    Object.values(value).forEach(texture);
    for (const uniform of Object.values(value.uniforms ?? {})) texture(uniform.value);
  }
  texture(root.background);
  texture(root.environment);
  material(root.overrideMaterial);
  root.traverse((object) => {
    if (typeof object.dispose === 'function') resources.add(object); // 含實例緩衝、燈光陰影
    if (object.geometry) resources.add(object.geometry);
    if (object.skeleton) resources.add(object.skeleton);
    material(object.material);
    material(object.customDepthMaterial);
    material(object.customDistanceMaterial);
  });
  root.removeFromParent();
  root.clear();
  for (const resource of resources) {
    if (released.has(resource)) continue;
    released.add(resource);
    resource.dispose();
  }
}

/**
 * 建於 setup(env)，動畫更新後呼叫 layer.draw(ctx)。scale 在套用預覽上限後再縮小。
 * 攝影機使用邏輯長寬比，避免縮圖、劇院與匯出因整數像素誤差改變取景。
 */
export function createThreeLayer(env, options = {}) {
  const { fov = 45, near = 0.1, far = 1000, exposure = 1, scale = 1, antialias = true } = options;
  if (!(scale > 0 && scale <= 1)) throw new RangeError('3D 圖層的 scale 須大於 0 且不超過 1。');
  const { signal } = env;
  signal?.throwIfAborted();
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(fov, env.width / env.height, near, far);
  camera.position.z = 5;
  const canvas = document.createElement('canvas');
  const attributes = { alpha: true, premultipliedAlpha: true, antialias };
  const gl = canvas.getContext('webgl2', attributes);
  if (!gl) throw new Error('本片需要 WebGL 2。請啟用瀏覽器硬體加速，或改用支援 WebGL 2 的裝置。');

  let renderer, shaderError;
  let disposed = false;
  function dispose() {
    if (disposed) return;
    disposed = true;
    signal?.removeEventListener('abort', dispose);
    try {
      disposeObject3D(scene);
    } finally {
      renderer?.dispose();
      if (!gl.isContextLost()) gl.getExtension('WEBGL_lose_context')?.loseContext();
      canvas.width = canvas.height = 0;
    }
  }

  try {
    renderer = new THREE.WebGLRenderer({ canvas, context: gl, ...attributes });
    // 著色器可能在第一次畫到某個零件時才編譯。讓該格直接失敗，保護逐格快取和成品。
    renderer.debug.onShaderError = (driver, program, vertex, fragment) => {
      const detail = [driver.getProgramInfoLog(program), driver.getShaderInfoLog(vertex),
        driver.getShaderInfoLog(fragment)].filter(Boolean).join('\n');
      shaderError = new Error('WebGL 著色器無法編譯或連結。\n' + detail);
      throw shaderError;
    };
    renderer.setClearColor(0x000000, 0);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = exposure;
    signal?.addEventListener('abort', dispose, { once: true });
    env.onDispose?.(dispose);
  } catch (error) {
    dispose();
    throw error;
  }

  function checkContext() {
    signal?.throwIfAborted();
    if (disposed) throw new Error('此 3D 圖層已釋放。');
    if (shaderError) throw shaderError;
    if (gl.isContextLost()) throw new Error('WebGL 2 繪圖環境已中斷，請重新載入影片。');
  }

  // 選用的後製函式取得本次實際像素尺寸，必須同步畫回預設 framebuffer。
  function draw(ctx, compose) {
    checkContext();
    const { width, height, purpose, quality, previewLimit } = env.target ?? ctx.canvas;
    const preview = Number.isFinite(previewLimit) && previewLimit > 0 ? Math.min(1280, previewLimit) : 1280;
    const limit = purpose === 'thumbnail' ? 560 : quality === 'high' ? Infinity : preview;
    const ratio = scale * Math.min(1, limit / Math.max(width, height));
    const w = Math.max(1, Math.round(width * ratio));
    const h = Math.max(1, Math.round(height * ratio));
    if (canvas.width !== w || canvas.height !== h) {
      renderer.setSize(w, h, false);
      if (gl.drawingBufferWidth !== w || gl.drawingBufferHeight !== h) {
        throw new Error(`WebGL 2 無法配置 ${w} × ${h} 畫面，請降低解析度。`);
      }
    }
    if (env.target) {
      env.target.layerWidth = w;
      env.target.layerHeight = h;
    }
    if (compose) {
      const pending = compose(renderer, scene, camera, w, h);
      if (pending?.then || renderer.getRenderTarget()) {
        renderer.setRenderTarget(null);
        throw new Error('3D 後製必須同步完成，並畫回主畫面。');
      }
    } else renderer.render(scene, camera);
    checkContext();
    // 在同一個事件內合成，無需 preserveDrawingBuffer 或逐格回讀像素。
    ctx.drawImage(canvas, 0, 0, env.width, env.height);
  }

  return { scene, camera, renderer, draw, dispose };
}
