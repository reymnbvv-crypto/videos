/**
 * CodeReel Studio 瀏覽器端一鍵錄製匯出引擎
 * 使用影片時間繪製畫面與字幕，並與離線混合的三軌音訊一起匯出。
 */

import { preloadVideoAssets } from './assets.js';
import { AudioEngine } from './audio.js?v=20261130-2';
import { createRenderSession } from './render-session.js';

/** 偵測瀏覽器最佳支援的錄製封裝格式（優先 MP4，備援 WebM） */
export function getSupportedExportFormat() {
  if (typeof VideoEncoder !== 'undefined' && typeof VideoFrame !== 'undefined') {
    return { mimeType: 'video/mp4', ext: 'mp4', label: 'MP4', frameBased: true };
  }
  return getRecordingFormat();
}

function getRecordingFormat() {
  if (typeof MediaRecorder === 'undefined' || !HTMLCanvasElement.prototype.captureStream) return null;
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

function checkCancellation(signal) {
  if (signal?.aborted) throw new DOMException('已取消匯出', 'AbortError');
}

/** 部分錄製器會把分頁暫停的時間寫進容器。下載前用成品本身核對片長。 */
async function verifyRecording(blob, duration, fps, signal) {
  checkCancellation(signal);
  const video = document.createElement('video');
  const url = URL.createObjectURL(blob);
  let onAbort, timeout;
  try {
    await new Promise((resolve, reject) => {
      const checkEnd = () => {
        const end = Number.isFinite(video.duration) ? video.duration : video.currentTime;
        if (!video.videoWidth || !Number.isFinite(end) || Math.abs(end - duration) > Math.max(0.35, 3 / fps)) {
          reject(new Error('錄製檔的片長與原片不符，請留在此分頁重新匯出。'));
        } else resolve();
      };
      video.onloadedmetadata = () => {
        if (Number.isFinite(video.duration)) checkEnd();
        else video.currentTime = 1e10; // WebM 串流可能需要先定位至結尾才能讀到片長。
      };
      video.onseeked = checkEnd;
      video.onerror = () => reject(new Error('瀏覽器無法讀取錄製完成的影片。'));
      onAbort = () => reject(new DOMException('已取消匯出', 'AbortError'));
      signal?.addEventListener('abort', onAbort);
      timeout = setTimeout(() => reject(new Error('無法確認錄製檔的片長，請重新匯出。')), 15000);
      video.preload = 'metadata';
      video.src = url;
    });
  } finally {
    clearTimeout(timeout);
    signal?.removeEventListener('abort', onAbort);
    video.onloadedmetadata = video.onseeked = video.onerror = null;
    video.removeAttribute('src');
    video.load();
    URL.revokeObjectURL(url);
  }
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
 * @param {'standard'|'high'} options.quality - high 使用較高位元率，且必須逐格完成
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
  quality = 'standard',
  burnSubtitles = true,
  subtitleStyle = 'auto',
  includeAudio = true,
  volumes = { master: 0.9, sfx: 0.85, bgm: 0.35, voice: 1.0 },
  onProgress = () => {},
  onStatus = () => {},
  signal = null,
}) {
  const strict = quality === 'high';
  let format = getSupportedExportFormat();
  if (!format) {
    throw new Error('此瀏覽器無法匯出影片。');
  }

  const fps = Number(meta.fps) || 60;
  const duration = Number(meta.duration) || 10;
  const logicalW = meta.width || 1920;
  const logicalH = meta.height || 1080;
  const outW = Math.round((logicalW * scale) / 2) * 2;
  const outH = Math.round((logicalH * scale) / 2) * 2;
  if (![outW, outH, fps, duration].every((v) => Number.isFinite(v) && v > 0)) {
    throw new Error('影片的尺寸、影格率或片長無效。');
  }

  const canvas = document.createElement('canvas');
  canvas.width = outW;
  canvas.height = outH;
  const ctx = canvas.getContext('2d');

  checkCancellation(signal);
  onStatus('正在準備影片素材…');
  const bitrate = strict ? (scale >= 1 ? 20_000_000 : 10_000_000) : (scale >= 1 ? 8_000_000 : 4_500_000);
  let config, encodeMp4;
  if (format.frameBased) {
    const encoder = await import('./export-mp4.js');
    config = await encoder.selectMp4Config({ width: outW, height: outH, fps, bitrate, includeAudio });
    encodeMp4 = encoder.encodeMp4;
    if (!config) format = getRecordingFormat();
  }
  if (strict && !config) {
    throw new Error('此裝置無法逐格編碼所選規格。請使用離線算圖工具，或改選一般模式。');
  }
  if (!format) throw new Error('此瀏覽器無法編碼所選的影片與音軌。');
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
  const session = await createRenderSession(videoModule, env, {
    purpose: 'export', quality: 'high', width: outW, height: outH, signal,
  });
  try {
    const renderAt = t => session.paint(ctx, t, burnSubtitles ? subtitleStyle : 'off');
    const cues = videoModule.audioCues || [];
    checkCancellation(signal);
    let audioBuffer = null;
    if (includeAudio) {
      onStatus('正在混合旁白、配樂與音效…');
      const audioConfig = { ...meta.audio };
      if (bgmOverrideConfig) audioConfig.bgm = bgmOverrideConfig;
      audioBuffer = await AudioEngine.renderExportMix({
        duration, audioConfig, baseUrl: videoBaseUrl, subtitles, cues, volumes, signal,
      });
    }
    checkCancellation(signal);
    const options = {
      canvas, renderAt, duration, fps, bitrate, audioBuffer, format, signal, onProgress, onStatus,
    };
    let blob;
    if (config) {
      try {
        onStatus(`逐格編碼中 · ${config.video.codec} · ${bitrate / 1e6} Mbps`);
        blob = await encodeMp4({ ...options, config });
        format = { ...format, codec: config.video.codec, audioCodec: config.audio?.codec, bitrate };
      } catch (error) {
        checkCancellation(signal);
        // 裝置可能在通過能力偵測後收回硬體編碼器，重新以即時錄製完成整支影片。
        if (strict || !['EncodingError', 'NotSupportedError', 'QuotaExceededError', 'OperationError'].includes(error.name)) throw error;
        format = getRecordingFormat();
        if (!format) throw error;
        onStatus('裝置的逐格編碼器無法使用，正重新開始即時錄製…');
      }
    }
    if (!blob) {
      blob = await recordCanvas({ ...options, format, onProgress: (p, t, d) => onProgress(p, t, d, '錄製中') });
      onStatus('正在核對錄製檔的片長…');
      await verifyRecording(blob, duration, fps, signal);
    }
    checkCancellation(signal);
    const isMp4 = blob.type.includes('mp4');
    const ext = isMp4 ? 'mp4' : 'webm';
    const filename = `${meta.id || 'codereel-video'}.${ext}`;
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 4000);
    return { filename, size: blob.size, format: { ...format, ext, mimeType: blob.type } };
  } finally {
    session.dispose();
    canvas.width = canvas.height = 0;
  }
}

/** 即時錄製只累計可見分頁的時間，每段音訊都從同一個影片位置起播。 */
async function recordCanvas({ canvas, renderAt, duration, fps, bitrate, audioBuffer, format, signal, onProgress, onStatus }) {
  const stream = canvas.captureStream(fps);
  const [videoTrack] = stream.getVideoTracks();
  let audioContext, destination, source, recorder;
  let raf, endTimer, onVisibility, onAbort, onPageHide;
  let disposed = false;
  const stopSegment = () => {
    cancelAnimationFrame(raf);
    clearTimeout(endTimer);
    if (source) {
      source.stop();
      source.disconnect();
      source = null;
    }
  };

  try {
    if (!videoTrack) throw new Error('無法擷取影片畫面。');
    if (audioBuffer) {
      const LiveContext = window.AudioContext || window.webkitAudioContext;
      audioContext = new LiveContext();
      destination = audioContext.createMediaStreamDestination();
      stream.addTrack(destination.stream.getAudioTracks()[0]);
    }
    recorder = new MediaRecorder(stream, {
      videoBitsPerSecond: bitrate, ...(format.mimeType && { mimeType: format.mimeType }),
    });
    return await new Promise((resolve, reject) => {
      const chunks = [];
      let elapsed = 0;
      let segmentStart = null;
      let lastDraw = 0;
      let revision = 0;
      let complete = false;
      const position = () => Math.min(duration, elapsed + (performance.now() - segmentStart) / 1000);

      function draw() {
        if (segmentStart === null || complete) return;
        try {
          if (document.hidden) return onVisibility();
          const now = performance.now();
          if (now - lastDraw > 2000) throw new Error('畫面擷取中斷，請選擇較低解析度後重新匯出。');
          lastDraw = now;
          const t = position();
          renderAt(t);
          videoTrack.requestFrame?.();
          onProgress(t / duration, t, duration);
          if (t >= duration) {
            complete = true;
            stopSegment();
            recorder.stop();
          } else {
            raf = requestAnimationFrame(draw);
          }
        } catch (error) { reject(error); }
      }

      async function startSegment(version) {
        if (audioContext && audioContext.state !== 'running') await audioContext.resume();
        if (disposed || version !== revision || signal?.aborted || document.hidden || complete) return;
        if (audioContext && audioContext.state !== 'running') throw new Error('瀏覽器未能啟動匯出音軌。');
        renderAt(elapsed);
        if (recorder.state === 'paused') recorder.resume();
        else recorder.start();
        segmentStart = lastDraw = performance.now();
        if (audioBuffer && elapsed < duration) {
          source = audioContext.createBufferSource();
          source.buffer = audioBuffer;
          source.connect(destination);
          source.start(0, elapsed);
        }
        videoTrack.requestFrame?.();
        raf = requestAnimationFrame(draw);
        // 分頁仍可見但沒有下一次重繪時，也會結束或回報擷取中斷。
        endTimer = setTimeout(() => {
          cancelAnimationFrame(raf);
          draw();
        }, Math.ceil((duration - elapsed) * 1000));
      }

      onVisibility = () => {
        if (complete) return;
        const version = ++revision;
        try {
          if (document.hidden) {
            if (segmentStart !== null) {
              elapsed = position();
              segmentStart = null;
              recorder.pause();
              stopSegment();
            }
            onStatus('匯出已暫停，回到此分頁後會接續錄製。');
          } else if (segmentStart === null) {
            startSegment(version).catch(reject);
          }
        } catch { reject(new Error('此瀏覽器無法暫停錄製，請留在此分頁重新匯出。')); }
      };
      onAbort = () => reject(new DOMException('已取消匯出', 'AbortError'));
      onPageHide = () => reject(new Error('頁面已關閉，錄製中斷。'));
      recorder.ondataavailable = ({ data }) => { if (data.size) chunks.push(data); };
      recorder.onerror = (event) => reject(event.error || new Error('影片錄製失敗。'));
      recorder.onstop = () => {
        if (!complete || !chunks.length) return reject(new Error('影片未錄製完整，請重新匯出。'));
        resolve(new Blob(chunks, { type: recorder.mimeType || chunks[0].type }));
      };
      signal?.addEventListener('abort', onAbort);
      document.addEventListener('visibilitychange', onVisibility);
      window.addEventListener('pagehide', onPageHide);
      if (signal?.aborted) onAbort();
      else onVisibility();
    });
  } finally {
    disposed = true;
    signal?.removeEventListener('abort', onAbort);
    document.removeEventListener('visibilitychange', onVisibility);
    window.removeEventListener('pagehide', onPageHide);
    stopSegment();
    if (recorder) {
      recorder.ondataavailable = recorder.onerror = recorder.onstop = null;
      if (recorder.state !== 'inactive') recorder.stop();
    }
    stream.getTracks().forEach((track) => track.stop());
    if (audioContext && audioContext.state !== 'closed') await audioContext.close();
  }
}
