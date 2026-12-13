/** 劇院的匯出前試算。僅借用已解碼的素材，畫布與場景均由每輪試算獨立持有。 */
import { preloadVideoAssets } from './assets.js';
import { MAX_RENDER_EDGE, sampleGridsFor } from './export-settings.js?v=20261213-6';
import { createRenderSession } from './render-session.js';

/** 可借用預覽的 context 查詢上限。瀏覽器可能隱藏顯示卡名稱，不能由此推斷硬體編碼。 */
export function readGpuLimits(gl) {
  const unavailable = { renderer: '無法使用 WebGL 2', maxDimension: 0, webgl2: false, software: false };
  const own = !gl;
  try {
    gl ??= document.createElement('canvas').getContext('webgl2', { antialias: false });
    if (!gl?.texStorage2D || gl.isContextLost()) return unavailable;
    const debug = gl.getExtension('WEBGL_debug_renderer_info');
    const renderer = gl.getParameter(debug?.UNMASKED_RENDERER_WEBGL ?? gl.RENDERER) || '未提供繪圖裝置名稱';
    const maxDimension = Math.min(gl.getParameter(gl.MAX_TEXTURE_SIZE), gl.getParameter(gl.MAX_RENDERBUFFER_SIZE),
      ...gl.getParameter(gl.MAX_VIEWPORT_DIMS));
    if (!(maxDimension > 0)) return unavailable;
    const software = /swiftshader|llvmpipe|softpipe|software rasterizer|basic render driver|lavapipe/i.test(renderer);
    return { renderer, maxDimension, software, webgl2: true };
  } catch {
    return unavailable;
  } finally {
    if (own && gl) gl.getExtension('WEBGL_lose_context')?.loseContext();
  }
}

// 將選段平均分成最多四區，取區內的封面或最靠近區中心的鏡次中點。
// 落在實際輸出的影格上，短片也不會抽到片尾以外的畫面。
function sampleTimes({ start, fps, frameCount }, chapters, posterTime) {
  const index = t => Math.round((t - start) * fps);
  const poster = index(posterTime);
  const centers = chapters.map(c => index((c.start + c.end) / 2));
  const count = Math.min(4, frameCount);
  return Array.from({ length: count }, (_, i) => {
    const lo = Math.floor(i * frameCount / count);
    const hi = Math.floor((i + 1) * frameCount / count);
    const mid = (lo + hi - 1) / 2;
    const inside = k => lo <= k && k < hi;
    const nearby = centers.filter(inside).sort((a, b) => Math.abs(a - mid) - Math.abs(b - mid));
    const n = inside(poster) ? poster : nearby[0] ?? Math.round(mid);
    return start + n / fps;
  });
}

// 大場景每格可能耗時數秒。兩格之間讓出主執行緒給進度、分頁切換與取消操作。
async function yieldToPage(signal, onStatus) {
  signal?.throwIfAborted();
  await new Promise(resolve => setTimeout(resolve, 0));
  signal?.throwIfAborted();
  if (!document.hidden) return;
  onStatus('試算已暫停，回到此分頁後會接續。');
  await new Promise(resolve => {
    const check = () => {
      if (document.hidden && !signal?.aborted) return;
      signal?.removeEventListener('abort', check);
      document.removeEventListener('visibilitychange', check);
      resolve();
    };
    signal?.addEventListener('abort', check);
    document.addEventListener('visibilitychange', check);
    check();
  });
  signal?.throwIfAborted();
}

async function measureGrid({ videoModule, env, plan, times, grid, style, signal, onStatus }) {
  const { width, height, start, frameCount } = plan;
  const label = grid === 1 ? '原生取樣' : `${grid} × ${grid} 超採樣`;
  onStatus(`${label} · 準備場景和第一格…`);
  await yieldToPage(signal, onStatus);
  const begin = performance.now();
  const canvas = document.createElement('canvas');
  let session;
  try {
    canvas.width = width;
    canvas.height = height;
    // 相容模式和正式輸出一樣讀回整格，其他模式只同步一個像素。
    const ctx = canvas.getContext('2d', { willReadFrequently: !!plan.compatibility });
    if (!ctx) throw new Error('無法建立輸出畫布，請降低解析度。');
    session = await createRenderSession(videoModule, { ...env, sampleGrid: grid === 1 ? undefined : grid }, {
      purpose: 'export', quality: 'high', width, height, signal,
    });
    const gl = session.state?.layer?.renderer?.getContext?.();
    function paint(t) {
      session.paint(ctx, t, style);
      // 強制完成合成。僅量測提交繪圖指令的時間會嚴重低估實際成本。
      if (plan.compatibility) ctx.getImageData(0, 0, width, height);
      else ctx.getImageData(width >> 1, height >> 1, 1, 1);
      if (ctx.isContextLost?.() || (gl && (gl.isContextLost() || gl.getError() !== gl.NO_ERROR))) {
        throw new Error('繪圖資源不足或畫布已中斷，請降低倍率或解析度。');
      }
    }
    paint(start);
    const setupSeconds = (performance.now() - begin) / 1000;
    let ms = 0;
    for (const [i, t] of times.entries()) {
      onStatus(`${label} · 試算 ${i + 1} / ${times.length} · ${t.toFixed(2)} 秒`);
      await yieldToPage(signal, onStatus);
      const before = performance.now();
      paint(t);
      ms += performance.now() - before;
    }
    if (!ms) throw new Error('瀏覽器計時精度不足，無法估算。');
    const fps = 1000 * times.length / ms;
    // 場景載入、著色器編譯和暖機的第一格只計一次。混音與編碼耗時另計。
    return { fps, seconds: setupSeconds + (frameCount - 1) / fps, setupSeconds, frames: times.length };
  } finally {
    session?.dispose();
    canvas.width = canvas.height = 0;
  }
}

/** 各倍率逐一試算，回傳實測算圖速度與選段時間估計。編碼器只做規格查詢。 */
export async function benchmarkExport({
  meta, videoModule, preloadedAssets, videoBaseUrl = '', subtitles = [], burnSubtitles = true, subtitleStyle = 'auto',
  plan, grids = [plan.sampleGrid ?? 1], gl, signal, onResult = () => {}, onStatus = () => {},
}) {
  signal?.throwIfAborted();
  const { width, height, fps, frameCount, start } = plan;
  if (![width, height, frameCount].every(n => Number.isInteger(n) && n > 0) ||
      !Number.isFinite(fps) || fps <= 0 || !Number.isFinite(start) || start < 0) {
    throw new Error('試算尺寸、時間或影格率無效。');
  }
  const gpu = meta.renderer === 'three' ? readGpuLimits(gl) : null;
  const allowed = sampleGridsFor(videoModule);
  const times = sampleTimes(plan, videoModule.chapters ?? [], meta.posterTime);
  const style = burnSubtitles ? subtitleStyle : 'off';
  const { selectMp4Config } = await import('./export-mp4.js?v=20261213-6');
  const config = await selectMp4Config(plan);
  signal?.throwIfAborted();
  if (plan.strict && !config) throw new Error('此裝置無法逐格編碼所選規格。請調低解析度、影格率或位元率。');
  const assets = preloadedAssets ?? await preloadVideoAssets(meta, videoModule, videoBaseUrl);
  signal?.throwIfAborted();
  if (assets.errors?.length) throw new Error(assets.errors.join('\n'));
  const env = { meta, width: meta.width ?? 1920, height: meta.height ?? 1080, fps, duration: meta.duration,
    assets, baseUrl: videoBaseUrl, subtitles };
  const rows = [];
  for (const grid of new Set(grids)) {
    signal?.throwIfAborted();
    const row = { grid, videoCodec: config?.video.codec ?? null, audioCodec: config?.audio?.codec ?? null };
    try {
      if (!allowed.includes(grid)) throw new Error('影片不支援此倍率。');
      if (gpu && !gpu.webgl2) throw new Error(gpu.renderer);
      if (Math.max(width, height) * grid > Math.min(MAX_RENDER_EDGE, gpu?.maxDimension ?? Infinity)) {
        throw new Error('超過可用的算圖尺寸，請降低倍率或解析度。');
      }
      Object.assign(row, await measureGrid({ videoModule, env, plan, times, grid, style, signal, onStatus }));
    } catch (error) {
      if (error.name === 'AbortError') throw error;
      row.error = error.message || String(error);
    }
    signal?.throwIfAborted();
    rows.push(row);
    onResult(row);
  }
  return rows;
}
