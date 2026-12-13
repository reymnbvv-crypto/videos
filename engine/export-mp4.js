/** WebCodecs 使用影片時間產生 MP4，編碼速度與螢幕更新頻率皆不影響片長。 */
import { Muxer, StreamTarget } from './vendor/mp4-muxer-5.2.2.mjs';
import { withExportCheckpoint } from './export-cache.js?v=20261213-3';

// 依像素率及位元率選擇等級。某些平台即使設定超出等級仍會通過能力查詢。
function videoCodecs(width, height, fps, bitrate) {
  const blocks = Math.ceil(width / 16) * Math.ceil(height / 16);
  const avc = [
    ['avc1.42002a', 8704, 522240, 50],    // 4.2，1080p60
    ['avc1.420033', 36864, 983040, 240],  // 5.1，1440p60、2160p30
    ['avc1.420034', 36864, 2073600, 240], // 5.2，2160p60
  ];
  const vp9 = [
    ['vp09.00.41.08', 2228224, 160432128, 30],
    ['vp09.00.50.08', 8912896, 267386880, 60],
    ['vp09.00.51.08', 8912896, 534773760, 120],
    ['vp09.00.52.08', 8912896, 1069547520, 180],
  ];
  const fits = size => ([, max, rate, mbps]) => size <= max && size * fps <= rate && bitrate <= mbps * 1e6;
  return [...avc.filter(fits(blocks)), ...vp9.filter(fits(width * height))].map(row => row[0]);
}

export async function selectMp4Config({
  width, height, fps, bitrate, audioBitrate = 128000, includeAudio, compatibility = false, readback = compatibility,
}) {
  if (!window.VideoEncoder?.isConfigSupported || typeof VideoFrame === 'undefined') return null;
  let audio = null;
  if (includeAudio) {
    if (!window.AudioEncoder?.isConfigSupported || typeof AudioData === 'undefined') return null;
    for (const codec of ['mp4a.40.2', 'opus']) {
      const config = { codec, sampleRate: 48000, numberOfChannels: 2, bitrate: audioBitrate };
      if ((await AudioEncoder.isConfigSupported(config)).supported) {
        audio = config;
        break;
      }
    }
    if (!audio) return null;
  }
  for (const codec of videoCodecs(width, height, fps, bitrate)) {
    const video = { codec, width, height, framerate: fps, bitrate, latencyMode: 'quality' };
    if (compatibility) video.hardwareAcceleration = 'prefer-software';
    if (codec.startsWith('avc')) video.avc = { format: 'avc' };
    if ((await VideoEncoder.isConfigSupported(video)).supported) return { video, audio, compatibility, readback };
  }
  return null;
}

// 只讀取完成後製和字幕合成的成片尺寸，避免傳遞 GPU 畫布或共用紋理。
// getImageData 預設回傳 sRGB 的 RGBA。每格使用獨立緩衝區，可轉移時直接交給 VideoFrame。
function readFrame(ctx, timing) {
  const { width, height } = ctx.canvas;
  const { data } = ctx.getImageData(0, 0, width, height);
  if (ctx.isContextLost?.()) throw new Error('讀取畫面時畫布已中斷，請降低解析度或超採樣倍率。');
  return new VideoFrame(data, {
    ...timing, format: 'RGBA', codedWidth: width, codedHeight: height,
    colorSpace: { primaries: 'bt709', transfer: 'iec61966-2-1', matrix: 'rgb', fullRange: true },
    transfer: [data.buffer],
  });
}

function waitForVisiblePage(signal, onStatus) {
  onStatus('匯出已暫停，回到此分頁後會接續編碼。');
  return new Promise((resolve, reject) => {
    const check = () => {
      if (document.hidden && !signal?.aborted) return;
      document.removeEventListener('visibilitychange', check);
      signal?.removeEventListener('abort', check);
      if (signal?.aborted) reject(new DOMException('已取消匯出', 'AbortError'));
      else resolve();
    };
    document.addEventListener('visibilitychange', check);
    signal?.addEventListener('abort', check);
    check();
  });
}

// 高位元率長片可達數 GB。分塊交給 Blob，免去單一 ArrayBuffer 倍增與收尾時的整檔複製。
function blobTarget(parts) {
  const chunkSize = 4 * 1024 * 1024;
  return new StreamTarget({
    chunked: true, chunkSize,
    onData(data, position) {
      const i = Math.floor(position / chunkSize);
      const offset = position % chunkSize;
      const old = parts[i];
      if (i > parts.length || offset > (old?.size ?? 0)) throw new Error('MP4 封裝位置不連續。');
      // finalize 會回頭修正 mdat 長度，保留同一塊內其餘的原始位元組。
      parts[i] = old ? new Blob([old.slice(0, offset), data, old.slice(offset + data.byteLength)]) : new Blob([data]);
    },
  });
}

export async function encodeMp4(options) {
  const { duration, fps, frameCount = Math.ceil(duration * fps), resume } = options;
  const run = checkpoint => encode({ ...options, frameCount, checkpoint });
  return resume ? withExportCheckpoint(resume.key, frameCount, run, resume.mix) : run();
}

async function encode({ canvas, renderAt, config, duration, fps, frameCount, audioBuffer, audioStartSample = 0,
                        signal, onProgress = () => {}, onStatus = () => {}, checkpoint }) {
  const { video, audio, compatibility } = config;
  const readback = config.readback ? canvas.getContext('2d') : null;
  if (config.readback && !readback) throw new Error('無法讀取匯出畫布。');
  // 讀回一批像素以 64 MiB 為預算。1080p 維持八格，4K 每批兩格。
  const maxBatch = readback ? Math.max(1, Math.floor(64 * 1024 ** 2 / (video.width * video.height * 4))) : 8;
  const batchSize = Math.min(compatibility ? 2 : 8, maxBatch);
  const durationUs = Math.round(duration * 1e6);
  const segmentSize = Math.max(1, Math.round(fps * 2));
  const cachedFrames = checkpoint?.frames ?? 0;
  if (cachedFrames !== frameCount && cachedFrames % segmentSize) {
    throw new Error('續算資料的分段位置不符，請清除這份暫存後再試。');
  }
  if (audio && (!Number.isSafeInteger(audioStartSample) || audioStartSample < 0
      || audioBuffer?.sampleRate !== audio.sampleRate || audioBuffer.numberOfChannels !== audio.numberOfChannels
      || audioStartSample + Math.round(duration * audio.sampleRate) > audioBuffer.length + 1)) {
    throw new Error('混音來源的取樣率、聲道或長度與所選範圍不符。');
  }
  const parts = [];
  const muxer = new Muxer({
    target: blobTarget(parts),
    video: { codec: video.avc ? 'avc' : 'vp9', width: video.width, height: video.height },
    ...(audio && { audio: {
      codec: audio.codec === 'opus' ? 'opus' : 'aac',
      sampleRate: audio.sampleRate, numberOfChannels: audio.numberOfChannels,
    } }),
    fastStart: false,
  });
  let error, audioEncoder, audioMetadata;
  let encodedFrames = 0;
  let encodedAudioEnd = 0;
  const onError = (cause) => { error ??= cause; };
  // 能力查詢成功後，硬體仍可能被收回。保留錯誤名稱，供一般模式決定是否切換備援。
  const onCodecError = cause => onError(new DOMException(
    '編碼器無法完成輸出，請降低位元率或解析度後重試。' + cause.message, cause.name));
  const checkEncoder = () => {
    if (signal?.aborted) throw new DOMException('已取消匯出', 'AbortError');
    if (error) throw error;
  };
  let packets = [], decoderId;
  function addVideo({ type, timestamp, data, decoderConfig }) {
    const expected = Math.round(encodedFrames * 1e6 / fps);
    if (timestamp !== expected || !(data instanceof Uint8Array) || !data.byteLength
        || (encodedFrames % segmentSize === 0 && type !== 'key')) {
      throw new DOMException('影片缺少影格或關鍵畫面，請檢查續算資料或改用其他編碼設定。', 'EncodingError');
    }
    // MP4 共用同一組解碼參數。裝置更換硬體編碼器時，不混用兩份不同的 AVC 標頭。
    if (checkpoint && (encodedFrames === 0 || encodedFrames === cachedFrames)
        && !(video.avc ? decoderConfig?.description?.byteLength : decoderConfig?.colorSpace)) {
      throw new Error('續算接點缺少解碼參數，請清除這份暫存後再試。');
    }
    if (checkpoint && decoderConfig) {
      const { codec, codedWidth, codedHeight, colorSpace, description } = decoderConfig;
      const id = JSON.stringify([codec, codedWidth, codedHeight, colorSpace, [...new Uint8Array(description)]]);
      if (decoderId && id !== decoderId) throw new Error('編碼器的解碼參數已改變。請關閉續算或清除舊資料後重試。');
      decoderId = id;
    }
    const end = Math.min(durationUs, Math.round((encodedFrames + 1) * 1e6 / fps));
    muxer.addVideoChunkRaw(data, type, timestamp, end - timestamp, decoderConfig ? { decoderConfig } : undefined);
    encodedFrames++;
  }
  const videoEncoder = new VideoEncoder({
    error: onCodecError,
    output(chunk, metadata) {
      try {
        const data = new Uint8Array(chunk.byteLength);
        chunk.copyTo(data);
        const packet = { data, type: chunk.type, timestamp: chunk.timestamp, decoderConfig: metadata?.decoderConfig };
        addVideo(packet);
        if (checkpoint) packets.push(packet);
      } catch (cause) { onError(cause); }
    },
  });
  const closeEncoders = () => {
    if (videoEncoder.state !== 'closed') videoEncoder.close();
    if (audioEncoder && audioEncoder.state !== 'closed') audioEncoder.close();
  };
  signal?.addEventListener('abort', closeEncoders);
  try {
    checkEncoder();
    videoEncoder.configure(video);
    if (audio) {
      audioEncoder = new AudioEncoder({
        error: onCodecError,
        output(chunk, metadata) {
          try {
            // 編碼器可能附加負時間的起始樣本或尾端補樣，容器只保留影片範圍。
            if (metadata?.decoderConfig) audioMetadata = metadata;
            const start = Math.max(0, chunk.timestamp);
            const packetSamples = audio.codec === 'opus' ? 960 : 1024;
            const packetDuration = chunk.duration ?? Math.round(packetSamples * 1e6 / audio.sampleRate);
            const end = Math.min(durationUs, chunk.timestamp + packetDuration);
            if (end <= start) return;
            const bytes = new Uint8Array(chunk.byteLength);
            chunk.copyTo(bytes);
            muxer.addAudioChunkRaw(bytes, chunk.type, start, end - start, audioMetadata);
            audioMetadata = undefined;
            encodedAudioEnd = end;
          } catch (cause) { onError(cause); }
        },
      });
      audioEncoder.configure(audio);
    }

    // 小批次送入編碼器，讓取消、切換分頁與資源釋放都能在長片匯出中運作。
    let audioOffset = 0, cached, lastYield = performance.now(), lastReport = lastYield;
    for (let i = 0; i < frameCount; i++) {
      if (performance.now() - lastYield >= 100) {
        await new Promise(resolve => setTimeout(resolve, 0));
        lastYield = performance.now();
      }
      if (document.hidden) await waitForVisiblePage(signal, onStatus);
      checkEncoder();
      const timestamp = Math.round(i * 1e6 / fps);
      const end = Math.min(durationUs, Math.round((i + 1) * 1e6 / fps));
      const fromCache = i < cachedFrames;
      const keyFrame = i % segmentSize === 0;
      if (fromCache) {
        if (keyFrame) {
          cached = await checkpoint.read(i);
          checkEncoder();
          if (cached?.length !== Math.min(segmentSize, cachedFrames - i)) {
            throw new Error('續算資料有缺漏。請清除這份暫存後再試。');
          }
        }
        addVideo(cached[i % segmentSize]);
      } else {
        renderAt(i / fps);
        const timing = { timestamp, duration: end - timestamp };
        const frame = readback ? readFrame(readback, timing) : new VideoFrame(canvas, timing);
        try {
          videoEncoder.encode(frame, { keyFrame });
        } finally { frame.close(); }
      }

      const lastInSegment = (i + 1) % segmentSize === 0 || i + 1 === frameCount;
      if ((i + 1) % batchSize !== 0 && !lastInSegment && performance.now() - lastReport < 750) continue;
      if (audio) {
        const limit = Math.min(audioBuffer.length - audioStartSample, Math.round(end * audio.sampleRate / 1e6));
        while (audioOffset < limit) {
          const count = Math.min(4096, limit - audioOffset);
          const samples = new Float32Array(count * audio.numberOfChannels);
          for (let ch = 0; ch < audio.numberOfChannels; ch++) {
            audioBuffer.copyFromChannel(samples.subarray(ch * count, (ch + 1) * count), ch, audioStartSample + audioOffset);
          }
          const data = new AudioData({
            format: 'f32-planar', sampleRate: audio.sampleRate, numberOfChannels: audio.numberOfChannels,
            numberOfFrames: count, timestamp: Math.round(audioOffset * 1e6 / audio.sampleRate), data: samples,
          });
          try { audioEncoder.encode(data); } finally { data.close(); }
          audioOffset += count;
        }
      }
      if (!fromCache) await videoEncoder.flush();
      checkEncoder();
      if (encodedFrames !== i + 1) throw new DOMException('影片編碼器未輸出完整影格。', 'EncodingError');
      if (checkpoint && !fromCache && lastInSegment) {
        await checkpoint.append(packets);
        packets = [];
        checkEncoder();
      }
      onProgress(end / durationUs, end / 1e6, duration, fromCache ? '讀取續算資料' : '逐格編碼中');
      lastReport = performance.now();
    }
    checkEncoder();
    if (audio) await audioEncoder.flush();
    checkEncoder();
    if (encodedFrames !== frameCount || (audio && (!encodedAudioEnd || Math.abs(durationUs - encodedAudioEnd) > 25000))) {
      throw new DOMException('編碼器未輸出完整影音。', 'EncodingError');
    }
    muxer.finalize();
    return new Blob(parts, { type: 'video/mp4' });
  } catch (cause) {
    checkEncoder();
    throw cause;
  } finally {
    signal?.removeEventListener('abort', closeEncoders);
    closeEncoders();
  }
}
