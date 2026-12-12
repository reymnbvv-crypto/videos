/** 一次縮圖、劇院預覽或匯出各自擁有狀態，僅共用已解碼的素材。 */
import { drawSubtitleOverlay, getActiveSubtitle } from './subtitles.js';
import { getTheme } from './themes.js';

function cleanup(release) {
  try { release(); } catch (error) { console.error('釋放影片資源失敗', error); }
}

export async function createRenderSession(videoModule, baseEnv, {
  purpose = 'preview', quality = 'preview', width = baseEnv.width, height = baseEnv.height, signal,
} = {}) {
  const lifetime = new AbortController();
  const target = { purpose, quality, width, height };
  const releases = [];
  const env = {
    ...baseEnv, target, signal: lifetime.signal,
    onDispose(release) {
      if (typeof release !== 'function') throw new TypeError('請提供資源釋放函式');
      if (lifetime.signal.aborted) cleanup(release);
      else releases.push(release);
    },
  };
  let state;
  function dispose() {
    if (lifetime.signal.aborted) return;
    signal?.removeEventListener('abort', dispose);
    lifetime.abort();
    while (releases.length) cleanup(releases.pop());
    state = null;
  }

  if (signal?.aborted) throw new DOMException('已取消載入影片', 'AbortError');
  signal?.addEventListener('abort', dispose, { once: true });
  try {
    // 舊模組可能沒有監聽 signal。取消後先讓呼叫端退出，晚到的結果仍須回收。
    const setup = Promise.resolve(videoModule.setup?.(env) ?? {}).then(value => {
      if (videoModule.dispose) env.onDispose(() => videoModule.dispose(value, env));
      return value;
    });
    const cancelled = new Promise((_, reject) => {
      const abort = () => reject(lifetime.signal.reason);
      if (lifetime.signal.aborted) abort();
      else lifetime.signal.addEventListener('abort', abort, { once: true });
    });
    state = await Promise.race([setup, cancelled]);
    lifetime.signal.throwIfAborted();
  } catch (error) {
    dispose();
    throw error;
  }

  const theme = getTheme(env.meta?.theme);
  function draw(ctx, t) {
    lifetime.signal.throwIfAborted();
    target.width = ctx.canvas.width;
    target.height = ctx.canvas.height;
    const result = videoModule.render(ctx, t, env, state);
    if (result?.then) throw new TypeError('render 必須同步完成，請在 setup 預載素材。');
  }

  function paint(ctx, t, subtitleMode = 'off') {
    ctx.save();
    try {
      ctx.setTransform(ctx.canvas.width / env.width, 0, 0, ctx.canvas.height / env.height, 0, 0);
      ctx.clearRect(0, 0, env.width, env.height);
      draw(ctx, t);
      if (subtitleMode !== 'off' && env.subtitles?.length) {
        const sub = getActiveSubtitle(env.subtitles, t);
        if (sub) drawSubtitleOverlay(ctx, env.width, env.height, sub, { theme, style: subtitleMode });
      }
    } finally {
      ctx.restore();
    }
  }
  return { env, get state() { return state; }, draw, paint, dispose };
}
