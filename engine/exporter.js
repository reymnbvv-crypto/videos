/**
 * CodeReel Studio 瀏覽器端一鍵錄製匯出引擎
 * 使用影片時間繪製畫面與字幕，並與離線混合的三軌音訊一起匯出。
 */

import { preloadVideoAssets } from './assets.js';
import { AudioEngine } from './audio.js?v=20261212-7';
import { checkpointKey, planExport } from './export-settings.js?v=20261213-8';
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

function mixSettings({ includeAudio = true, bgmOverrideConfig, volumes }) {
  return includeAudio ? JSON.stringify([bgmOverrideConfig, volumes]) : null;
}

/** 先詢問同一套編碼器，讓劇院可在正式建立場景之前顯示續算進度。 */
export async function exportCheckpoint(options) {
  const plan = planExport(options);
  const { selectMp4Config } = await import('./export-mp4.js?v=20261213-8');
  const config = await selectMp4Config(plan);
  if (!config) throw new Error('此裝置無法逐格編碼所選規格。請調低解析度、影格率或位元率。');
  const key = await checkpointKey(options, plan, config);
  const { getExportCheckpoint } = await import('./export-cache.js?v=20261213-3');
  const saved = await getExportCheckpoint(key);
  return { key, saved, mixChanged: !!saved && saved.mix !== mixSettings(options) };
}

/**
 * 依照原片絕對秒數繪製 [start, end)，容器與音訊另從零開始。
 * scale 僅決定輸出尺寸，sampleGrid 交給支援的場景在後製前合成。
 * fps、bitrate、audioBitrate 單位分別為格／秒、位元／秒、位元／秒。
 * 預設仍提供即時錄製備援。高畫質、超採樣或續算限定逐格編碼。
 * @param {object} options
 * @param {object} options.meta 影片中繼資料
 * @param {object} options.videoModule 已匯入的 video.js
 * @param {object[]} [options.subtitles] 原片字幕
 * @param {string} [options.videoBaseUrl] 影片目錄
 * @param {object} [options.preloadedAssets] 可沿用劇院預載的素材
 * @param {number} [options.scale=1] 成片長寬倍率
 * @param {1|2|3|4} [options.sampleGrid=1] 主場景每軸的取樣數，1 表示沿用原片
 * @param {'standard'|'high'} [options.quality='standard'] 編碼模式
 * @param {number} [options.fps] 預設原片影格率
 * @param {number} [options.start=0] 起點秒數
 * @param {number} [options.end] 終點秒數，預設為原片長度
 * @param {number} [options.bitrate] 影片目標位元率
 * @param {number} [options.audioBitrate=128000] 音訊目標位元率
 * @param {boolean} [options.burnSubtitles=true] 燒錄字幕
 * @param {string} [options.subtitleStyle] 字幕樣式
 * @param {boolean} [options.includeAudio=true] 包含混音
 * @param {object} [options.volumes] 各軌音量
 * @param {object} [options.bgmOverrideConfig] 試配的 BGM
 * @param {boolean} [options.resume=false] 啟用本機影像分段快取
 * @param {boolean} [options.compatibility=false] 逐格讀回像素並優先使用軟體編碼
 * @param {*} [options.sourceVersion] 識別相依素材和程式版本的可序列化資料
 * @param {function} [options.onProgress] 接收進度比例、已完成秒數、選段秒數和階段名稱
 * @param {function} [options.onStatus] 接收狀態說明
 * @param {AbortSignal} [options.signal] 取消訊號
 */
export async function exportVideoToFile(options) {
  const {
    meta, videoModule, subtitles = [], videoBaseUrl = '', preloadedAssets, bgmOverrideConfig,
    burnSubtitles = true, subtitleStyle = 'auto', resume = false, signal,
    volumes = { master: 0.9, sfx: 0.85, bgm: 0.35, voice: 1.0 },
    onProgress = () => {}, onStatus = () => {},
  } = options;
  const plan = planExport(options);
  const { width, height, fps, start, end, duration, frameCount, bitrate, sampleGrid, strict, includeAudio } = plan;
  let format = getSupportedExportFormat();
  if (!format) throw new Error('此瀏覽器無法匯出影片。');
  checkCancellation(signal);
  onStatus('正在確認編碼規格…');
  let config, encodeMp4, key;
  if (format.frameBased) {
    const encoder = await import('./export-mp4.js?v=20261213-8');
    config = await encoder.selectMp4Config(plan);
    encodeMp4 = encoder.encodeMp4;
    if (!config) format = getRecordingFormat();
  }
  if (strict && !config)
    throw new Error('此裝置無法逐格編碼所選規格。請調低解析度、影格率或位元率，或改用離線算圖。');
  if (!format) throw new Error('此瀏覽器無法編碼所選的影片與音軌。');
  if (resume) key = await checkpointKey(options, plan, config);
  checkCancellation(signal);
  onStatus('正在準備影片素材…');
  const assets = preloadedAssets || await preloadVideoAssets(meta, videoModule, videoBaseUrl);
  checkCancellation(signal);
  if (assets.errors?.length) throw new Error(assets.errors.join('\n'));
  const env = {
    width: meta.width ?? 1920, height: meta.height ?? 1080,
    fps, duration: meta.duration, meta, baseUrl: videoBaseUrl, assets, subtitles,
    sampleGrid: sampleGrid > 1 ? sampleGrid : undefined,
  };
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d', plan.readback ? { willReadFrequently: !!plan.compatibility } : undefined);
  if (!ctx) throw new Error('無法建立匯出畫布，請降低解析度。');
  let session;
  try {
    session = await createRenderSession(videoModule, env, {
      purpose: 'export', quality: 'high', width, height, signal,
    });
    const gl = session.state?.layer?.renderer?.getContext?.();
    const renderAt = t => {
      session.paint(ctx, start + t, burnSubtitles ? subtitleStyle : 'off');
      // 離屏緩衝分配失敗不一定會遺失 context。錯誤畫格不得送往編碼器或暫存。
      if (gl && (gl.isContextLost() || gl.getError() !== gl.NO_ERROR))
        throw new Error('繪圖資源不足或 WebGL 繪圖失敗，請降低解析度或超採樣倍率。');
      if (ctx.isContextLost?.()) throw new Error('匯出畫布已中斷，請降低解析度或超採樣倍率。');
    };
    checkCancellation(signal);
    const audioStartSample = Math.round(start * 48000);
    let audioBuffer = null;
    if (includeAudio) {
      onStatus('正在混合音軌…');
      const audioConfig = { ...meta.audio };
      if (bgmOverrideConfig) audioConfig.bgm = bgmOverrideConfig;
      // 先從片頭混到選段結束，保留剪輯點之前已經響起的配樂、殘響與旁白降音。
      const samples = audioStartSample + Math.round(duration * 48000);
      audioBuffer = await AudioEngine.renderExportMix({
        duration: samples / 48000, audioConfig, baseUrl: videoBaseUrl, subtitles,
        cues: videoModule.audioCues || [], volumes, signal,
      });
      if (audioBuffer.length < samples) throw new Error('混音長度不足以涵蓋選取的時間。');
    }
    checkCancellation(signal);
    const job = {
      canvas, renderAt, duration, fps, frameCount, bitrate, audioBuffer, audioStartSample,
      format, signal, onProgress, onStatus, resume: key ? { key, mix: mixSettings(options) } : undefined,
    };
    let blob;
    if (config) {
      try {
        onStatus(`逐格編碼中 · ${config.video.codec} · ${bitrate / 1e6} Mbps`);
        blob = await encodeMp4({ ...job, config });
        format = { ...format, codec: config.video.codec, audioCodec: config.audio?.codec, bitrate };
      } catch (error) {
        checkCancellation(signal);
        if (strict || !['EncodingError', 'NotSupportedError', 'QuotaExceededError', 'OperationError'].includes(error.name)) throw error;
        format = getRecordingFormat();
        if (!format) throw error;
        onStatus('裝置的逐格編碼器無法使用，正重新開始即時錄製…');
      }
    }
    if (!blob) {
      blob = await recordCanvas({ ...job, format, onProgress: (p, t, d) => onProgress(p, t, d, '錄製中') });
      onStatus('正在核對錄製檔的片長…');
      await verifyRecording(blob, duration, fps, signal);
    }
    checkCancellation(signal);
    const ext = blob.type.includes('mp4') ? 'mp4' : 'webm';
    const suffix = start || end !== meta.duration ? `-${start}-${end}s` : '';
    const filename = `${meta.id || 'codereel-video'}${suffix}${plan.compatibility ? '-compat' : ''}.${ext}`;
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    try { a.click(); }
    finally {
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 4000);
    }
    // 網頁無法確認使用者是否成功存檔。勾選續算時保留影像，直到使用者清除。
    return { filename, size: blob.size, format: { ...format, ext, mimeType: blob.type } };
  } finally {
    session?.dispose();
    canvas.width = canvas.height = 0;
  }
}

/** 即時錄製只累計可見分頁的時間，每段音訊都從同一個影片位置起播。 */
async function recordCanvas({ canvas, renderAt, duration, fps, bitrate, audioBuffer, audioStartSample, format, signal, onProgress, onStatus }) {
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
          source.start(0, audioStartSample / 48000 + elapsed, duration - elapsed);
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
