/** 劇院、試算和正式編碼共用同一組像素、時間及位元率。時間區間含起點、不含終點。 */
export const AUDIO_KBPS = [128, 192, 256, 320];
export const MAX_RENDER_EDGE = 8192;

export function exportSize(meta, scale) {
  const even = n => Math.round(n * scale / 2) * 2;
  return { width: even(meta.width ?? 1920), height: even(meta.height ?? 1080) };
}

export function sampleGridsFor(videoModule) {
  return [1, ...[2, 3, 4].filter(grid => videoModule.sampleGrids?.includes(grid))];
}

export function needsFrameEncoding({
  meta, sampleGrid = 1, scale = 1, start = 0, end = meta.duration, fps = meta.fps ?? 60,
  bitrate, resume = false, includeAudio = true, audioBitrate = 128000, compatibility = false,
}) {
  return compatibility || sampleGrid > 1 || resume || scale > 1 || start > 0 || end !== meta.duration ||
    fps !== (meta.fps ?? 60) || bitrate != null || (includeAudio && audioBitrate !== 128000);
}

export function planExport({
  meta, videoModule, scale = 1, fps = meta.fps ?? 60, quality = 'standard',
  sampleGrid = 1, start = 0, end = meta.duration, bitrate, audioBitrate = 128000,
  includeAudio = true, resume = false, compatibility = false,
}) {
  const { width, height } = exportSize(meta, scale);
  if (![scale, width, height].every(n => Number.isFinite(n) && n > 0))
    throw new RangeError('請選擇有效的輸出解析度。');
  if (!['standard', 'high'].includes(quality)) throw new RangeError('請選擇編碼模式。');
  if (![24, 30, 60, meta.fps].includes(fps) || !Number.isFinite(fps) || fps <= 0)
    throw new RangeError('請選擇原片影格率或 24、30、60 fps。');
  if (!sampleGridsFor(videoModule).includes(sampleGrid))
    throw new RangeError('這部影片未提供所選的超採樣倍率。');
  if (Math.max(width, height) * sampleGrid > MAX_RENDER_EDGE)
    throw new RangeError('主場景單邊超過 8192 像素，請降低輸出尺寸或超採樣倍率。');
  const duration = end - start;
  if (![start, end, meta.duration].every(Number.isFinite) || start < 0 || end > meta.duration || duration <= 0)
    throw new RangeError('起點須早於終點，兩者都要在原片範圍內。');
  // 十進小數相減的尾差不應增加一格。容器的最後一格至少要有一個時間單位。
  const frameCount = Math.ceil(duration * fps - 1e-8);
  if (!frameCount || Math.round(duration * 1e6) <= Math.round((frameCount - 1) * 1e6 / fps)
      || (includeAudio && Math.round(duration * 48000) < 1))
    throw new RangeError('選段太短，請調整起點或終點。');
  const strict = quality === 'high' || needsFrameEncoding({
    meta, sampleGrid, scale, start, end, fps, bitrate, resume, includeAudio, audioBitrate, compatibility,
  });
  const mbps = scale > 1.5 ? 80 : scale > 1 ? 35 : scale >= 1 ? 20 : 10;
  const bits = bitrate ?? (strict ? mbps * 1e6 : scale >= 1 ? 8000000 : 4500000);
  if (!Number.isSafeInteger(bits) || bits < 1e6 || bits > 120e6)
    throw new RangeError('影片位元率請填 1 到 120 Mbps。');
  if (includeAudio && !AUDIO_KBPS.includes(audioBitrate / 1000))
    throw new RangeError('不支援這個音訊位元率。');
  // 3D 畫布的紋理會在下一格重繪。一般逐格匯出固定先取得私有像素，仍讓瀏覽器挑選編碼器。
  return { width, height, fps, start, end, duration, frameCount, sampleGrid, bitrate: bits, audioBitrate,
    includeAudio, strict, sceneWidth: width * sampleGrid, sceneHeight: height * sampleGrid,
    readback: meta.renderer === 'three' || compatibility,
    ...(compatibility && { compatibility: true }) };
}

// 只重用完全相同的影像。混音每次都重新排程，不把聲音素材寫進瀏覽器快取。
export async function checkpointKey(options, plan, config) {
  const { videoModule, meta, subtitles = [], burnSubtitles = true, subtitleStyle = 'auto' } = options;
  if (!globalThis.crypto?.subtle) throw new Error('請使用 HTTPS 或本機 localhost 以啟用續算。');
  // 只換掉曾直接送出 3D 畫布的簽章，保留原本 2D 和相容模式的有效進度。
  const { readback, ...settings } = plan;
  const signature = JSON.stringify({
    version: readback && !plan.compatibility ? 2 : 1, meta, base: options.videoBaseUrl, source: options.sourceVersion,
    setup: String(videoModule.setup), draw: String(videoModule.render),
    captions: burnSubtitles ? [subtitles, subtitleStyle] : null,
    plan: settings, codec: config.video,
  });
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(signature));
  return (meta.id || 'codereel-video') + ':' +
    Array.from(new Uint8Array(digest), n => n.toString(16).padStart(2, '0')).join('');
}
