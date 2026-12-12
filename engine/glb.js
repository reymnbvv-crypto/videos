// 僅供需要模型的影片在 setup(env) 內使用。GLB、貼圖與動畫共用同一載入和釋放週期。
import { THREE, disposeObject3D } from './three.js';
import { GLTFLoader } from './vendor/three/GLTFLoader.js';

function requireEmbeddedAssets({ json }) {
  // 解析器讀取貼圖前先檢查所有宣告，包括未被預設場景引用的檔案。
  for (const { uri } of [...(json.images ?? []), ...(json.buffers ?? [])]) {
    if (uri !== undefined && !/^data:/i.test(uri)) {
      throw new Error('GLB 需內嵌所有貼圖與緩衝資料，請重新打包模型。');
    }
  }
  return { name: 'CodeReelEmbeddedAssets' };
}

/**
 * 載入影片目錄下的自包含 glTF 2.0 二進位模型。將 scene 加入圖層後，
 * 可在每格以 sample(t, clipIndex) 播放指定的循環動畫。靜態模型不需呼叫。
 */
export async function loadGLB(env, src) {
  const { signal } = env;
  signal?.throwIfAborted();
  const base = new URL((env.baseUrl || '.').replace(/\/$/, '') + '/', document.baseURI);
  const url = new URL(src, base);
  if (url.origin !== location.origin || !/^https?:$/.test(url.protocol)) {
    throw new Error('GLB 模型必須與影片同源。');
  }
  const response = await fetch(url, { signal, mode: 'same-origin', redirect: 'error' });
  if (!response.ok) throw new Error(`無法讀取 GLB 模型（HTTP ${response.status}）。`);
  const bytes = await response.arrayBuffer();
  const header = new DataView(bytes);
  if (bytes.byteLength < 20 || header.getUint32(0, true) !== 0x46546c67 ||
      header.getUint32(4, true) !== 2 || header.getUint32(8, true) !== bytes.byteLength) {
    throw new Error('請提供完整的 GLB 2.0 二進位模型。');
  }

  let textureError = false;
  const manager = new THREE.LoadingManager();
  // GLTFLoader 預設會在貼圖解碼失敗時改用無貼圖材質，匯出前要明確回報。
  manager.onError = uri => {
    textureError = true;
    if (uri.startsWith('blob:')) URL.revokeObjectURL(uri);
  };
  const loader = new GLTFLoader(manager).register(requireEmbeddedAssets);
  const { scene, scenes, animations: clips, parser } = await loader.parseAsync(bytes, '');
  // 僅保留本次解碼的圖片，不讓釋放回呼長期保留解析器及整份二進位資料。
  const images = new Set();
  for (const obj of parser.associations.keys()) {
    if (obj.isTexture && obj.image?.close) images.add(obj.image);
  }
  const mixer = scene && clips.length ? new THREE.AnimationMixer(scene) : null;
  let current = null;
  let disposed = false;

  function dispose() {
    if (disposed) return;
    disposed = true;
    signal?.removeEventListener('abort', dispose);
    mixer?.stopAllAction();
    mixer?.uncacheRoot(scene);
    for (const root of scenes) disposeObject3D(root);
    for (const img of images) img.close();
    images.clear();
  }

  // parseAsync 無法在解碼途中中斷，切片後才完成的模型也必須釋放。
  if (signal?.aborted || !scene || textureError) {
    dispose();
    signal?.throwIfAborted();
    throw new Error(textureError ? 'GLB 內嵌貼圖解碼失敗。' : 'GLB 缺少預設場景。');
  }
  signal?.addEventListener('abort', dispose, { once: true });
  env.onDispose?.(dispose);

  function sample(t, clipIndex = 0) {
    if (disposed) throw new Error('此 GLB 模型已釋放。');
    if (!mixer) return scene;
    const clip = clips[clipIndex];
    if (!Number.isFinite(t) || !Number.isInteger(clipIndex) || !clip) {
      throw new RangeError('GLB 動畫時間或片段索引無效。');
    }
    if (current?.getClip() !== clip) {
      current?.stop();
      current = mixer.clipAction(clip).reset().play();
    }
    const time = clip.duration > 0 ? t % clip.duration : 0;
    mixer.setTime(time < 0 ? time + clip.duration : time);
    return scene;
  }

  return { scene, clips, sample, dispose };
}
