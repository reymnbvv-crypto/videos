/**
 * CodeReel Studio 瀏覽器端一鍵錄製匯出引擎
 * 透過離屏 Canvas + 獨立 AudioEngine 混音串流 + MediaRecorder，同步錄製畫面、字幕與三軌音訊。
 */

import { preloadVideoAssets } from './assets.js';
import { AudioEngine } from './audio.js';
import { drawSubtitleOverlay, getActiveSubtitle } from './subtitles.js';
import { getTheme } from './themes.js';

/** 偵測瀏覽器最佳支援的錄製封裝格式（優先 MP4，備援 WebM） */
export function getSupportedExportFormat() {
  if (typeof MediaRecorder === 'undefined') return null;
  const candidates = [
    { mimeType: 'video/mp4;codecs=avc1.42E01E,mp4a.40.2', ext: 'mp4', label: 'MP4 (H.264)' },
    { mimeType: 'video/mp4', ext: 'mp4', label: 'MP4' },
    { mimeType: 'video/webm;codecs=vp9,opus', ext: 'webm', label: 'WebM (VP9 + Opus)' },
    { mimeType: 'video/webm;codecs=vp8,opus', ext: 'webm', label: 'WebM (VP8 + Opus)' },
    { mimeType: 'video/webm', ext: 'webm', label: 'WebM' },
  ];
  for (const c of candidates) {
    if (MediaRecorder.isTypeSupported(c.mimeType)) return c;
  }
  return { mimeType: '', ext: 'webm', label: 'WebM' };
}

/**
 * 執行影片錄製並下載檔案
 * @param {object} options
 * @param {object} options.meta - 影片中繼資料
 * @param {object} options.videoModule - 已匯入的 video.js 模組
 * @param {Array}  options.subtitles - 字幕陣列
 * @param {string} options.videoBaseUrl - 影片資料夾基底路徑
 * @param {object} options.preloadedAssets - 選配：播放器已預載完成之資產物件
 * @param {number} options.scale - 解析度倍率（1 = 原生，0.667 = 快速 720p）
 * @param {boolean} options.burnSubtitles - 是否燒錄字幕進畫面
 * @param {string} options.subtitleStyle - 字幕樣式
 * @param {boolean} options.includeAudio - 是否包含三軌混音
 * @param {object} options.volumes - 各軌音量設定
 * @param {function} options.onProgress - (progress 0..1, currentTime, duration) 回呼
 * @param {AbortSignal} options.signal - 取消訊號
 */
export async function exportVideoToFile({
  meta,
  videoModule,
  subtitles = [],
  videoBaseUrl = '',
  preloadedAssets = null,
  bgmOverrideConfig = null,
  scale = 1,
  burnSubtitles = true,
  subtitleStyle = 'auto',
  includeAudio = true,
  volumes = { master: 0.9, sfx: 0.85, bgm: 0.35, voice: 1.0 },
  onProgress = () => {},
  signal = null,
}) {
  const format = getSupportedExportFormat();
  if (!format) {
    throw new Error('此瀏覽器不支援 MediaRecorder 影片錄製匯出。');
  }

  const fps = meta.fps || 60;
  const duration = Number(meta.duration) || 10;
  const logicalW = meta.width || 1920;
  const logicalH = meta.height || 1080;
  const outW = Math.round((logicalW * scale) / 2) * 2;
  const outH = Math.round((logicalH * scale) / 2) * 2;

  const canvas = document.createElement('canvas');
  canvas.width = outW;
  canvas.height = outH;
  const ctx = canvas.getContext('2d');

  const assets = preloadedAssets || await preloadVideoAssets(meta, videoModule, videoBaseUrl);
  const env = {
    width: logicalW,
    height: logicalH,
    fps,
    duration,
    meta,
    baseUrl: videoBaseUrl,
    assets,
    subtitles,
  };
  const state = typeof videoModule.setup === 'function' ? await videoModule.setup(env) : {};
  const theme = getTheme(meta.theme);
  const cues = videoModule.audioCues || [];

  // 獨立離線音訊混音器（不干擾主播放器且不外放噪音）
  let exportAudio = null;
  const tracks = [];
  const videoStream = canvas.captureStream(fps);
  videoStream.getVideoTracks().forEach((tr) => tracks.push(tr));

  if (includeAudio) {
    exportAudio = new AudioEngine({ outputToSpeakers: false });
    Object.entries(volumes).forEach(([k, v]) => exportAudio.setVolume(k, v));
    exportAudio.setVoiceSegments(subtitles);
    const effectiveAudioCfg = bgmOverrideConfig
      ? { ...(meta.audio || {}), bgm: bgmOverrideConfig }
      : (meta.audio || {});
    await exportAudio.configure(effectiveAudioCfg, videoBaseUrl);
    const audioStream = exportAudio.getExportStream();
    if (audioStream) {
      audioStream.getAudioTracks().forEach((tr) => tracks.push(tr));
    }
  }

  const combinedStream = new MediaStream(tracks);
  const recorderOpts = { videoBitsPerSecond: scale >= 1 ? 8_000_000 : 4_500_000 };
  if (format.mimeType) recorderOpts.mimeType = format.mimeType;

  const recorder = new MediaRecorder(combinedStream, recorderOpts);
  const chunks = [];
  recorder.ondataavailable = (ev) => {
    if (ev.data && ev.data.size > 0) chunks.push(ev.data);
  };

  const renderAt = (t) => {
    ctx.save();
    ctx.setTransform(outW / logicalW, 0, 0, outH / logicalH, 0, 0);
    ctx.clearRect(0, 0, logicalW, logicalH);
    videoModule.render(ctx, t, env, state);
    if (burnSubtitles && subtitles.length) {
      const activeSub = getActiveSubtitle(subtitles, t);
      if (activeSub) {
        drawSubtitleOverlay(ctx, logicalW, logicalH, activeSub, { theme, style: subtitleStyle });
      }
    }
    ctx.restore();
  };

  return new Promise(async (resolve, reject) => {
    let rafId = null;
    let aborted = false;

    const cleanup = () => {
      if (rafId) cancelAnimationFrame(rafId);
      if (exportAudio) exportAudio.destroy();
      tracks.forEach((tr) => tr.stop());
    };

    if (signal) {
      signal.addEventListener('abort', () => {
        aborted = true;
        if (recorder.state !== 'inactive') recorder.stop();
        cleanup();
        reject(new DOMException('使用者取消匯出', 'AbortError'));
      }, { once: true });
    }

    recorder.onerror = (err) => {
      cleanup();
      reject(err.error || new Error('影片錄製過程發生錯誤'));
    };

    recorder.onstop = () => {
      if (aborted) return;
      cleanup();
      const blob = new Blob(chunks, { type: format.mimeType || 'video/webm' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${meta.id || 'codereel-video'}.${format.ext}`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 4000);
      resolve({ filename: a.download, size: blob.size, format });
    };

    // 先畫第 0 幀再啟動錄製與音訊
    renderAt(0);
    recorder.start(250);
    if (exportAudio) {
      await exportAudio.start(0, 1);
      exportAudio.updateDucking(0);
    }

    const startPerf = performance.now();
    let prevT = -0.001;

    const tick = (nowPerf) => {
      if (aborted) return;
      const elapsed = Math.min(duration, (nowPerf - startPerf) / 1000);
      renderAt(elapsed);
      if (exportAudio) {
        exportAudio.updateDucking(elapsed);
        exportAudio.triggerCuesInRange(cues, prevT, elapsed);
      }
      prevT = elapsed;
      onProgress(elapsed / duration, elapsed, duration);

      if (elapsed >= duration) {
        setTimeout(() => {
          if (recorder.state !== 'inactive') recorder.stop();
        }, 120);
        return;
      }
      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
  });
}
