// 僅由 benchmark.py 在測試分頁載入，不會改變片庫或播放器的正式行為。
import { exportVideoToFile } from '../engine/exporter.js';
import { AudioEngine } from '../engine/audio.js';

const delay = ms => new Promise(resolve => setTimeout(resolve, ms));
const round = n => Number(n.toFixed(2));

function p95(samples) {
  const ordered = [...samples].sort((a, b) => a - b);
  return round(ordered[Math.ceil(ordered.length * 0.95) - 1]);
}

// 量測實際播放。畫面提交耗時不含瀏覽器延後執行的繪圖，另計相鄰繪製間隔。
export async function playback({ positions, warmupMs, sampleMs }) {
  const player = window.__CODEREEL_APP__.player;
  const canvas = document.querySelector('#player-canvas');
  const { fps, duration, assets } = player.env;
  if (assets.errors.length) throw new Error(assets.errors.join(', '));
  const intervals = [], submissions = [], windows = [];
  const original = player.renderFrame;
  for (const ratio of positions) {
    const start = ratio * duration;
    player.seek(start);
    const frames = [];
    try {
      await player.play();
      await delay(warmupMs);
      player.renderFrame = function (t) {
        const at = performance.now();
        original.call(this, t);
        frames.push({ at, t, ms: performance.now() - at });
      };
      await delay(sampleMs);
    } finally {
      player.renderFrame = original;
      player.pause();
    }
    const last = frames.at(-1);
    if (frames.length < 2 || last.t <= frames[0].t || document.hidden) {
      throw new Error(`播放取樣不足或時間軸停滯（${start} 秒）`);
    }
    for (let i = 1; i < frames.length; i++) {
      intervals.push(frames[i].at - frames[i - 1].at);
    }
    submissions.push(...frames.map(frame => frame.ms));
    const elapsed = last.at - frames[0].at;
    windows.push({
      startSec: round(start), frames: frames.length, elapsedMs: round(elapsed),
      mediaMs: round((last.t - frames[0].t) * 1000),
      drawsPerSec: round((frames.length - 1) * 1000 / elapsed),
    });
  }

  // 在播放測量結束後才讀回像素，避免瀏覽器因頻繁回讀而改變播放時的渲染路徑。
  const ctx = canvas.getContext('2d');
  const pixels = t => {
    player.seek(t);
    return ctx.getImageData(0, 0, canvas.width, canvas.height).data;
  };
  const first = pixels(duration * positions[0]);
  const other = pixels(duration * positions[1]);
  const replay = pixels(duration * positions[0]);
  if (first.every((v, i) => v === other[i])) throw new Error('兩個時間點畫面完全相同');
  if (!first.every((v, i) => v === replay[i])) throw new Error('跳轉回同一時間後畫面不一致');
  return {
    width: canvas.width, height: canvas.height, windows,
    drawsPerSec: round(1000 * intervals.length / intervals.reduce((a, b) => a + b, 0)),
    intervalP95Ms: p95(intervals), submitP95Ms: p95(submissions),
    intervals: intervals.length, over25Ms: intervals.filter(t => t > 25).length,
    seekPixelsMatch: true,
    imageRGBABytes: Object.values(assets.images).reduce((n, img) => n + img.width * img.height * 4, 0),
    fps, duration,
  };
}

// 與播放器使用同一組素材及音量，獨立量測全片離線混音。
export async function mix() {
  const p = window.__CODEREEL_APP__.player;
  const start = performance.now();
  const buffer = await AudioEngine.renderExportMix({
    duration: p.env.duration, audioConfig: p.meta.audio || {}, baseUrl: p.env.baseUrl,
    subtitles: p.subtitles, cues: p.audioCues, volumes: p.audio.volumes,
  });
  const elapsedMs = round(performance.now() - start);
  if (buffer.length !== Math.ceil(p.env.duration * 48000) || buffer.numberOfChannels !== 2) {
    throw new Error('離線混音長度或聲道數不符');
  }
  let peak = 0;
  for (let channel = 0; channel < buffer.numberOfChannels; channel++) {
    const data = buffer.getChannelData(channel);
    for (const value of data) peak = Math.max(peak, Math.abs(value));
  }
  if (!Number.isFinite(peak)) throw new Error('混音取樣值無效');
  return { elapsedMs, peak: Number(peak.toFixed(5)), pcmBytes: buffer.length * buffer.numberOfChannels * 4 };
}

export async function exportOpening({ scale, seconds, timeout }) {
  const p = window.__CODEREEL_APP__.player;
  // 匯出器只編碼指定區間。分鏡內的進度條與運鏡仍需以原片總長計算。
  const meta = { ...p.meta, duration: Math.min(seconds, p.env.duration) };
  const videoModule = {
    ...p.videoModule,
    setup(env) {
      env.duration = p.env.duration;
      env.meta = p.meta;
      return p.videoModule.setup?.(env) ?? {};
    },
  };
  const checkpoints = [];
  const signal = AbortSignal.timeout(timeout);
  const start = performance.now();
  const result = await exportVideoToFile({
    meta, videoModule, videoBaseUrl: p.env.baseUrl, preloadedAssets: p.env.assets, signal,
    subtitles: p.subtitles, volumes: { ...p.audio.volumes }, includeAudio: true, burnSubtitles: true, scale,
    onProgress(_, t) {
      if (t < (checkpoints.length + 1) * 30) return;
      const elapsedMs = round(performance.now() - start);
      checkpoints.push({ atSec: t, elapsedMs });
      console.info(`[benchmark] ${t} 秒，累計 ${elapsedMs} ms`);
    },
  });
  return {
    elapsedMs: round(performance.now() - start), frameBased: !!result.format.frameBased,
    bytes: result.size, scale, duration: meta.duration, checkpoints,
  };
}
