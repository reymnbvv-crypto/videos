/** WebCodecs 使用影片時間產生 MP4，編碼速度與螢幕更新頻率皆不影響片長。 */
import { ArrayBufferTarget, Muxer } from './vendor/mp4-muxer-5.2.2.mjs';

export async function selectMp4Config({ width, height, fps, bitrate, includeAudio }) {
  if (!window.VideoEncoder?.isConfigSupported || typeof VideoFrame === 'undefined') return null;
  let audio = null;
  if (includeAudio) {
    if (!window.AudioEncoder?.isConfigSupported || typeof AudioData === 'undefined') return null;
    for (const codec of ['mp4a.40.2', 'opus']) {
      const config = { codec, sampleRate: 48000, numberOfChannels: 2, bitrate: 128000 };
      if ((await AudioEncoder.isConfigSupported(config)).supported) {
        audio = config;
        break;
      }
    }
    if (!audio) return null;
  }
  for (const codec of ['avc1.42002a', 'avc1.420033', 'vp09.00.41.08']) {
    const video = { codec, width, height, framerate: fps, bitrate, latencyMode: 'quality' };
    if (codec.startsWith('avc')) video.avc = { format: 'avc' };
    if ((await VideoEncoder.isConfigSupported(video)).supported) return { video, audio };
  }
  return null;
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

export async function encodeMp4({ canvas, renderAt, config, duration, fps, audioBuffer, signal, onProgress, onStatus }) {
  const { video, audio } = config;
  const durationUs = Math.round(duration * 1e6);
  const frameCount = Math.ceil(duration * fps);
  const target = new ArrayBufferTarget();
  const muxer = new Muxer({
    target,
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
  const checkEncoder = () => {
    if (signal?.aborted) throw new DOMException('已取消匯出', 'AbortError');
    if (error) throw error;
  };
  const videoEncoder = new VideoEncoder({
    error: onError,
    output(chunk, metadata) {
      try {
        const index = Math.round(chunk.timestamp * fps / 1e6);
        if (index !== encodedFrames) throw new DOMException('影片編碼器遺失影格。', 'EncodingError');
        const end = Math.min(durationUs, Math.round((index + 1) * 1e6 / fps));
        const bytes = new Uint8Array(chunk.byteLength);
        chunk.copyTo(bytes);
        muxer.addVideoChunkRaw(bytes, chunk.type, chunk.timestamp, end - chunk.timestamp, metadata);
        encodedFrames++;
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
        error: onError,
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
    let audioOffset = 0;
    for (let i = 0; i < frameCount; i++) {
      if (document.hidden) await waitForVisiblePage(signal, onStatus);
      checkEncoder();
      const timestamp = Math.round(i * 1e6 / fps);
      const end = Math.min(durationUs, Math.round((i + 1) * 1e6 / fps));
      renderAt(i / fps);
      const frame = new VideoFrame(canvas, { timestamp, duration: end - timestamp });
      try {
        videoEncoder.encode(frame, { keyFrame: i % Math.max(1, Math.round(fps * 2)) === 0 });
      } finally { frame.close(); }

      if ((i + 1) % 8 !== 0 && i + 1 !== frameCount) continue;
      if (audio) {
        const limit = Math.min(audioBuffer.length, Math.round(end * audio.sampleRate / 1e6));
        while (audioOffset < limit) {
          const count = Math.min(4096, limit - audioOffset);
          const samples = new Float32Array(count * audio.numberOfChannels);
          for (let ch = 0; ch < audio.numberOfChannels; ch++) {
            audioBuffer.copyFromChannel(samples.subarray(ch * count, (ch + 1) * count), ch, audioOffset);
          }
          const data = new AudioData({
            format: 'f32-planar', sampleRate: audio.sampleRate, numberOfChannels: audio.numberOfChannels,
            numberOfFrames: count, timestamp: Math.round(audioOffset * 1e6 / audio.sampleRate), data: samples,
          });
          try { audioEncoder.encode(data); } finally { data.close(); }
          audioOffset += count;
        }
      }
      await videoEncoder.flush();
      onProgress(end / durationUs, end / 1e6, duration);
    }
    if (audio) await audioEncoder.flush();
    checkEncoder();
    if (encodedFrames !== frameCount || (audio && (!encodedAudioEnd || Math.abs(durationUs - encodedAudioEnd) > 25000))) {
      throw new DOMException('編碼器未輸出完整影音。', 'EncodingError');
    }
    muxer.finalize();
    return new Blob([target.buffer], { type: 'video/mp4' });
  } catch (cause) {
    checkEncoder();
    throw cause;
  } finally {
    signal?.removeEventListener('abort', closeEncoders);
    closeEncoders();
  }
}
