/**
 * CodeReel Studio 三軌 Web Audio 混音引擎
 * 支援：
 * 1. 程式合成音效庫（SFX）：10 種現代設計感音效，零外部檔案依賴
 * 2. 程式合成氛圍背景音（BGM Presets）＋ 外部音檔支援
 * 3. 人聲旁白軌（Voiceover MP3/WAV）：支援精準 seek、倍速與自動降音（Ducking）
 * 4. 匯出混音串流（MediaStreamAudioDestinationNode）
 */

import { clamp } from './core.js';

export const SFX_PRESETS = [
  'whoosh', 'pop', 'chime', 'tick', 'type',
  'rise', 'impact', 'sparkle', 'slide', 'notify',
  'unsheathe', 'slash', 'clash', 'dash', 'charge', 'shockwave',
  'start-beep', 'lights-out', 'flyby', 'alert-drop',
  'door-knock', 'cctv-beep', 'tension-sting', 'footstep-sneak',
];

export const BGM_PRESETS = {
  none: { label: '無背景音', chords: [] },
  'ambient-tech': {
    label: '科技深空氛圍',
    chords: [
      [130.81, 196.00, 246.94, 293.66], // Cmaj9
      [110.00, 164.81, 220.00, 261.63], // Am7
      [87.31,  130.81, 174.61, 220.00], // Fmaj7
      [98.00,  146.83, 196.00, 246.94], // G6
    ],
    stepSeconds: 4.0,
    wave: 'triangle',
    cutoff: 520,
  },
  'editorial-warm': {
    label: '暖調編輯室',
    chords: [
      [146.83, 220.00, 261.63, 329.63], // Dm9
      [196.00, 246.94, 293.66, 349.23], // G7
      [130.81, 196.00, 246.94, 329.63], // Cmaj7
      [110.00, 164.81, 196.00, 261.63], // Am7
    ],
    stepSeconds: 3.5,
    wave: 'sine',
    cutoff: 680,
  },
  'science-pulse': {
    label: '科普脈動',
    chords: [
      [116.54, 174.61, 233.08, 293.66], // Bbmaj7
      [130.81, 196.00, 261.63, 329.63], // C
      [146.83, 220.00, 261.63, 349.23], // Dm7
      [110.00, 164.81, 220.00, 261.63], // Am7
    ],
    stepSeconds: 3.2,
    wave: 'triangle',
    cutoff: 600,
  },
  'upbeat-light': {
    label: '輕快短影音',
    chords: [
      [196.00, 246.94, 293.66, 392.00], // G
      [146.83, 220.00, 293.66, 369.99], // D
      [164.81, 246.94, 329.63, 392.00], // Em7
      [130.81, 196.00, 261.63, 329.63], // C
    ],
    stepSeconds: 2.2,
    wave: 'sine',
    cutoff: 880,
  },
  'duel-pulse': {
    label: '決戰鼓動張力',
    chords: [
      [73.42, 110.00, 146.83, 174.61, 220.00], // Dm deep tension
      [58.27, 116.54, 146.83, 174.61, 220.00], // Bbmaj7
      [65.41, 98.00,  146.83, 196.00, 233.08], // Gm9
      [55.00, 110.00, 138.59, 164.81, 220.00], // A7 tension
    ],
    stepSeconds: 2.0,
    wave: 'sawtooth',
    cutoff: 390,
    pulsePattern: [
      { at: 0.0, accent: 1.0, freq: 98 },
      { at: 0.5, accent: 0.55, freq: 112 },
      { at: 1.0, accent: 0.82, freq: 92 },
      { at: 1.375, accent: 0.52, freq: 118 },
      { at: 1.75, accent: 0.68, freq: 105 },
    ],
  },
};

/* ==================== 共用 BGM 曲庫載入與名稱解析 ==================== */

let _bgmCatalogCache = null;
let _bgmCatalogPromise = null;

/** 載入並快取全站共用 BGM 曲庫索引（./library/bgm/manifest.json） */
export async function loadBgmCatalog({ force = false } = {}) {
  if (!force && _bgmCatalogCache) return _bgmCatalogCache;
  if (!force && _bgmCatalogPromise) return _bgmCatalogPromise;

  _bgmCatalogPromise = (async () => {
    try {
      const res = await fetch('./library/bgm/manifest.json', { cache: 'no-store' });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = await res.json();
      const tracks = Array.isArray(data.tracks) ? data.tracks : [];
      _bgmCatalogCache = {
        studio: data.studio || 'CodeReel Studio',
        version: data.version || 1,
        updatedAt: data.updatedAt || '',
        tracks,
      };
    } catch {
      _bgmCatalogCache = { studio: 'CodeReel Studio', version: 1, updatedAt: '', tracks: [] };
    } finally {
      _bgmCatalogPromise = null;
    }
    return _bgmCatalogCache;
  })();

  return _bgmCatalogPromise;
}

/** 同步取得已快取的 BGM 曲庫（尚未載入時回傳空清單） */
export function getBgmCatalogSync() {
  return _bgmCatalogCache || { studio: 'CodeReel Studio', version: 1, updatedAt: '', tracks: [] };
}

/** 正規化 BGM 設定物件（完整保存 track / src / preset / volume） */
export function normalizeBgmConfig(bgmCfg = null) {
  const cfg = bgmCfg && typeof bgmCfg === 'object' ? bgmCfg : {};
  const track = cfg.track ? String(cfg.track).trim() : null;
  const src = cfg.src ? String(cfg.src).trim() : null;
  const preset = cfg.preset ? String(cfg.preset).trim() : 'none';
  const volume = Number.isFinite(Number(cfg.volume)) ? Number(cfg.volume) : 0.28;
  return { track, src, preset, volume };
}

/** 依 BGM 設定取得人類可讀的繁中標籤（支援曲庫曲名、內建氛圍預設與自訂音檔） */
export function resolveBgmLabel(bgmCfg, catalog = null) {
  const norm = normalizeBgmConfig(bgmCfg);
  const cat = catalog || getBgmCatalogSync();
  if (norm.track) {
    const found = (cat.tracks || []).find((t) => t.id === norm.track);
    return found ? `曲庫・${found.title} (${found.bpm ? `${found.bpm} BPM` : found.id})` : `曲庫・${norm.track}`;
  }
  if (norm.src) {
    const base = norm.src.split('/').pop() || norm.src;
    return `自訂音檔・${base}`;
  }
  if (norm.preset && norm.preset !== 'none' && BGM_PRESETS[norm.preset]) {
    return `內建氛圍・${BGM_PRESETS[norm.preset].label}`;
  }
  return '無背景音';
}

export class AudioEngine {
  constructor({ outputToSpeakers = true } = {}) {
    this.outputToSpeakers = outputToSpeakers;
    this.ctx = null;
    this.masterGain = null;
    this.sfxGain = null;
    this.bgmGain = null;
    this.voiceGain = null;
    this.exportDest = null;
    this.noiseBuffer = null;

    this.volumes = { master: 0.9, sfx: 0.85, bgm: 0.35, voice: 1.0 };
    this.muted = false;

    this.baseUrl = '';
    this.originalBgmConfig = normalizeBgmConfig(null);
    this.activeBgmConfig = normalizeBgmConfig(null);
    this.bgmOverride = null;

    this.bgmPreset = 'none';
    this.bgmBaseVolume = 0.28;
    this.voiceBuffer = null;
    this.externalBgmBuffer = null;
    this.bgmRawArrayBuffer = null;
    this.voiceMedia = null;
    this.bgmMedia = null;

    this.activeVoiceSource = null;
    this.activeBgmSource = null;
    this._bgmPlayToken = 0;
    this._stemRequest = 0;
    this.previewStem = null;
    this._savedMix = null;
    this._bgmDecode = null;
    this.activeSfxNodes = new Set();
    this.bgmPadTimer = null;
    this.bgmPadNodes = [];
    this._startToken = 0;
    this.clockPosition = 0;
    this.clockAnchor = null;
    this.voiceClock = false;
    this.isPlaying = false;
    this.playbackRate = 1;
    this.isDucked = false;
    this.voiceSegments = [];
  }

  ensureContext() {
    if (this.ctx) return this.ctx;
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return null;
    // 劇院與即時試聽讓裝置多留一點音訊緩衝。大量 3D 工作可能擠掉短週期的回呼。
    // 這只影響現場播放，沒有改動播放速率、離線混音或錄製用的時鐘。
    this.ctx = this.outputToSpeakers && window.AudioContext
      ? new AudioCtx({ latencyHint: 0.018 })
      : new AudioCtx();
    this._setupBusGraph(this.ctx);
    return this.ctx;
  }

  /** 建立三軌匯流排與總輸出防削波母帶保護鏈（同步套用於即時播放、匯出串流與離線量測） */
  _setupBusGraph(ctx) {
    this.ctx = ctx;
    this.masterGain = ctx.createGain();
    this.sfxGain = ctx.createGain();
    this.bgmGain = ctx.createGain();
    this.voiceGain = ctx.createGain();

    // 總輸出母帶保護鏈：壓縮限制器 + 柔膝上限（0.65 以下 100% 線性透明，極端峰值柔限於 0.79 ≈ -2.0 dBFS）
    this.masterLimiter = ctx.createDynamicsCompressor();
    this.masterLimiter.threshold.value = -5.5;
    this.masterLimiter.knee.value = 5.0;
    this.masterLimiter.ratio.value = 20.0;
    this.masterLimiter.attack.value = 0.001;
    this.masterLimiter.release.value = 0.075;

    this.masterCeiling = ctx.createWaveShaper();
    this.masterCeiling.curve = this._createSoftCeilingCurve(0.64, 0.79);
    this.masterCeiling.oversample = '4x';

    this.masterOut = this.masterCeiling;

    this.sfxGain.connect(this.masterGain);
    this.bgmGain.connect(this.masterGain);
    this.voiceGain.connect(this.masterGain);
    this.masterGain.connect(this.masterLimiter);
    this.masterLimiter.connect(this.masterCeiling);

    if (this.outputToSpeakers) {
      this.masterOut.connect(ctx.destination);
    }

    this._applyGains();
    this.noiseBuffer = this._createNoiseBuffer(2.5);
  }

  /** 建立 0..linearKnee 完全線性、超過後平滑漸近至 ceiling 的母帶防削波曲線 */
  _createSoftCeilingCurve(linearKnee = 0.64, ceiling = 0.79, samples = 4096) {
    const curve = new Float32Array(samples);
    const headroom = Math.max(0.02, ceiling - linearKnee);
    for (let i = 0; i < samples; i++) {
      const x = (i * 2) / (samples - 1) - 1;
      const ax = Math.abs(x);
      if (ax <= linearKnee) {
        curve[i] = x;
      } else {
        const y = linearKnee + headroom * Math.tanh((ax - linearKnee) / headroom);
        curve[i] = x < 0 ? -y : y;
      }
    }
    return curve;
  }

  async resume() {
    const ctx = this.ensureContext();
    if (ctx && ctx.state === 'suspended') {
      try {
        await ctx.resume();
      } catch {
        // 瀏覽器尚未取得互動授權時靜默忽略
      }
    }
  }

  /** 建立匯出用 MediaStream 音訊擷取節點 */
  getExportStream() {
    const ctx = this.ensureContext();
    if (!ctx) return null;
    if (!this.exportDest) {
      this.exportDest = ctx.createMediaStreamDestination();
      (this.masterOut || this.masterGain).connect(this.exportDest);
    }
    return this.exportDest.stream;
  }

  _createNoiseBuffer(seconds = 1.5) {
    const ctx = this.ctx;
    const length = Math.floor(ctx.sampleRate * seconds);
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    // 粉紅雜訊近似濾波，聽感較柔和不刺耳
    let b0 = 0, b1 = 0, b2 = 0;
    for (let i = 0; i < length; i++) {
      const white = Math.random() * 2 - 1;
      b0 = 0.99765 * b0 + white * 0.099046;
      b1 = 0.96300 * b1 + white * 0.2965164;
      b2 = 0.57000 * b2 + white * 1.0526913;
      data[i] = (b0 + b1 + b2 + white * 0.1848) * 0.16;
    }
    return buffer;
  }

  _applyGains({ bgmTimeConstant = null } = {}) {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    this.masterGain.gain.setTargetAtTime(this.muted ? 0 : this.volumes.master, now, 0.02);
    const effects = !this.previewStem || this.previewStem === 'foley';
    this.sfxGain.gain.setTargetAtTime(effects ? this.volumes.sfx : 0, now, 0.02);
    this._scheduleBgmGain(this.isDucked, now, bgmTimeConstant);
    this.voiceGain.gain.setTargetAtTime(this.previewStem ? 0 : this.volumes.voice, now, 0.02);
  }

  _scheduleBgmGain(ducked, time, timeConstant = null) {
    const gain = this.volumes.bgm * this.bgmBaseVolume * (ducked ? 0.36 : 1);
    this.bgmGain.gain.setTargetAtTime(gain, time, timeConstant ?? (ducked ? 0.09 : 0.24));
  }

  setVolume(track, value) {
    if (!(track in this.volumes)) return;
    this.volumes[track] = clamp(Number(value), 0, 1);
    this._applyGains({ bgmTimeConstant: 0.03 });
  }

  setMuted(muted) {
    this.muted = Boolean(muted);
    this._applyGains({ bgmTimeConstant: 0.02 });
  }

  hasVoiceover() {
    return Boolean(this.voiceMedia || this.voiceBuffer);
  }

  /** 設定人聲有聲區間（通常對應 subtitles.json），供動態降音（Dynamic Ducking）使用 */
  setVoiceSegments(segments = []) {
    if (!Array.isArray(segments)) {
      this.voiceSegments = [];
      return;
    }
    const sorted = segments
      .map((seg) => ({ start: Number(seg.start), end: Number(seg.end) }))
      .filter((seg) => Number.isFinite(seg.start) && Number.isFinite(seg.end) && seg.end > seg.start)
      .sort((a, b) => a.start - b.start);
    // 合併含提前降音與延後回升的區間，避免相鄰兩句之間瞬間放大配樂。
    this.voiceSegments = [];
    for (const seg of sorted) {
      const start = Math.max(0, seg.start - 0.14);
      const end = seg.end + 0.18;
      const previous = this.voiceSegments[this.voiceSegments.length - 1];
      if (previous && start <= previous.end) previous.end = Math.max(previous.end, end);
      else this.voiceSegments.push({ start, end });
    }
  }

  /** 依目前播放時間動態調整 BGM 降音（人聲開口前 0.14s 柔和壓低、句尾 0.18s 後平順回升） */
  updateDucking(currentTime) {
    if (!this.isPlaying || !this.hasVoiceover()) {
      this.setDucking(false);
      return;
    }
    if (!this.voiceSegments.length) {
      const voiceDur = this.voiceMedia?.duration ?? this.voiceBuffer?.duration ?? 0;
      this.setDucking(currentTime < voiceDur);
      return;
    }
    const speaking = this.voiceSegments.some(
      (seg) => currentTime >= seg.start && currentTime <= seg.end
    );
    this.setDucking(speaking);
  }

  setDucking(active) {
    const next = Boolean(active);
    if (this.isDucked === next) return;
    this.isDucked = next;
    this._applyGains();
  }

  _releaseMedia(media) {
    if (!media) return;
    try {
      media.el.pause();
      if (media.onEnded) media.el.removeEventListener('ended', media.onEnded);
      media.el.removeAttribute('src');
      media.el.load();
    } catch {}
    if (media.source) {
      try { media.source.disconnect(); } catch {}
    }
    if (media.blobUrl) {
      try { URL.revokeObjectURL(media.blobUrl); } catch {}
    }
  }

  _configurePitchPreservation(el) {
    if ('preservesPitch' in el) el.preservesPitch = true;
    if ('mozPreservesPitch' in el) el.mozPreservesPitch = true;
    if ('webkitPreservesPitch' in el) el.webkitPreservesPitch = true;
  }

  _resolveRelativeUrl(relativePath, baseUrl = this.baseUrl) {
    if (!relativePath) return null;
    const p = String(relativePath).trim();
    if (/^(https?:|blob:|data:|\/)/i.test(p)) return p;
    if (p.startsWith('./') || p.startsWith('../')) return p;
    const cleanBase = String(baseUrl || '').replace(/\/$/, '');
    const cleanPath = p.replace(/^\//, '');
    return cleanBase ? `${cleanBase}/${cleanPath}` : `./${cleanPath}`;
  }

  async _resolveBgmAudioUrl(bgmCfg) {
    if (bgmCfg?.track) {
      const cat = await loadBgmCatalog();
      const entry = (cat.tracks || []).find((t) => t.id === bgmCfg.track);
      const rel = entry?.src ? `library/bgm/${entry.src.replace(/^\//, '')}` : `library/bgm/tracks/${bgmCfg.track}.mp3`;
      return `./${rel}`;
    }
    if (bgmCfg?.src) {
      return this._resolveRelativeUrl(bgmCfg.src, this.baseUrl);
    }
    return null;
  }

  async _loadAudioFromUrl(url, { loop = false, keepRawBuffer = false, signal } = {}) {
    if (!url) return { buffer: null, rawArrayBuffer: null, media: null };
    try {
      const res = await fetch(url, { signal });
      if (!res.ok) return { buffer: null, rawArrayBuffer: null, media: null };

      // 即時播放器同時準備 <audio>（倍速不變調）與可選 rawArrayBuffer（供 1x 正常播放延遲解碼做真無縫循環）
      if (this.outputToSpeakers && typeof Audio !== 'undefined') {
        const blob = await res.blob();
        const rawArrayBuffer = keepRawBuffer ? await blob.arrayBuffer() : null;
        const blobUrl = URL.createObjectURL(blob);
        const el = new Audio();
        el.preload = 'auto';
        el.loop = loop;
        this._configurePitchPreservation(el);
        el.src = blobUrl;

        const duration = await new Promise((resolve) => {
          let done = false;
          const finish = (dur) => {
            if (done) return;
            done = true;
            resolve(Number.isFinite(dur) ? dur : 0);
          };
          el.addEventListener('loadedmetadata', () => finish(el.duration), { once: true });
          el.addEventListener('error', () => finish(0), { once: true });
          window.setTimeout(() => finish(el.duration), 2500);
        });

        if (duration > 0) {
          return {
            buffer: null,
            rawArrayBuffer,
            media: { el, blobUrl, source: null, duration, onEnded: null },
          };
        }
        URL.revokeObjectURL(blobUrl);
        const arr = rawArrayBuffer || await blob.arrayBuffer();
        const ctx = this.ensureContext();
        return {
          buffer: ctx ? await ctx.decodeAudioData(arr.slice(0)) : null,
          rawArrayBuffer: null,
          media: null,
        };
      }

      const arr = await res.arrayBuffer();
      const ctx = this.ensureContext();
      return {
        buffer: ctx ? await ctx.decodeAudioData(arr.slice(0)) : null,
        rawArrayBuffer: null,
        media: null,
      };
    } catch {
      return { buffer: null, rawArrayBuffer: null, media: null };
    }
  }

  _ensureBgmBufferDecoded() {
    if (this.externalBgmBuffer) return this.externalBgmBuffer;
    const raw = this.bgmRawArrayBuffer;
    if (!raw || !this.ctx) return null;
    this._bgmDecode ??= this.ctx.decodeAudioData(raw.slice(0)).then((buffer) => {
      if (this.bgmRawArrayBuffer === raw) this.externalBgmBuffer = buffer;
      return buffer;
    }).catch(() => null);
    return this._bgmDecode;
  }

  _stopBgmOnly() {
    this._bgmPlayToken++;
    if (this.bgmMedia) {
      try { this.bgmMedia.el.pause(); } catch {}
    }
    if (this.activeBgmSource) {
      try { this.activeBgmSource.stop(); } catch {}
      this.activeBgmSource.disconnect();
      this.activeBgmSource = null;
    }
    this._stopProceduralBgm();
  }

  // 幕後只載入選中的聲部。試配曲目和音量仍指向原來的混音，離線匯出不受試聽影響。
  _leaveStem() {
    this._stemRequest++;
    if (!this._savedMix) return false;
    this._stopBgmOnly();
    this._releaseMedia(this.bgmMedia);
    Object.assign(this, this._savedMix);
    this._savedMix = null;
    this.previewStem = null;
    this._applyGains({ bgmTimeConstant: .025 });
    return true;
  }

  async auditionStem(name, src, signal) {
    if (!name) {
      if (this._leaveStem()) await this._startBgmOnly();
      return true;
    }
    if (!src || !this.outputToSpeakers) return false;
    const request = ++this._stemRequest;
    const loaded = await this._loadAudioFromUrl(this._resolveRelativeUrl(src), {
      loop: true, keepRawBuffer: true, signal,
    });
    if (request !== this._stemRequest || signal?.aborted || !this.activeBgmConfig) {
      this._releaseMedia(loaded.media);
      return false;
    }
    if (!loaded.media && !loaded.buffer) throw new Error('這份分軌暫時無法載入，已保留先前的聲音。');
    this._stopBgmOnly();
    if (this._savedMix) this._releaseMedia(this.bgmMedia);
    else {
      const { bgmMedia, bgmRawArrayBuffer, externalBgmBuffer, _bgmDecode, bgmBaseVolume, bgmPreset } = this;
      this._savedMix = { bgmMedia, bgmRawArrayBuffer, externalBgmBuffer, _bgmDecode, bgmBaseVolume, bgmPreset };
    }
    this.previewStem = name;
    this.bgmMedia = loaded.media;
    this.externalBgmBuffer = loaded.buffer;
    this.bgmRawArrayBuffer = loaded.rawArrayBuffer;
    this._bgmDecode = null;
    this.bgmPreset = 'none';
    this.bgmBaseVolume = this.originalBgmConfig.volume;
    this._applyGains({ bgmTimeConstant: .025 });
    await this._startBgmOnly();
    return request === this._stemRequest;
  }

  async _applyBgmConfig(bgmCfg, signal) {
    this._leaveStem();
    this._stopBgmOnly();
    this._releaseMedia(this.bgmMedia);
    this.bgmMedia = null;
    this.externalBgmBuffer = null;
    this.bgmRawArrayBuffer = null;
    this._bgmDecode = null;

    const norm = normalizeBgmConfig(bgmCfg);
    this.activeBgmConfig = norm;
    this.bgmPreset = norm.preset || 'none';
    this.bgmBaseVolume = norm.volume ?? 0.28;

    const bgmUrl = await this._resolveBgmAudioUrl(norm);
    if (this.activeBgmConfig !== norm) return false;
    if (bgmUrl) {
      const loaded = await this._loadAudioFromUrl(bgmUrl, { loop: true, keepRawBuffer: true, signal });
      if (this.activeBgmConfig !== norm) {
        this._releaseMedia(loaded.media);
        return false;
      }
      // 較晚選的分軌可能先完成。將此時才到的試配曲保留到使用者返回混音。
      const mix = this._savedMix || this;
      mix.externalBgmBuffer = loaded.buffer;
      mix.bgmRawArrayBuffer = loaded.rawArrayBuffer;
      mix.bgmMedia = loaded.media;
    }
    this._applyGains();
    return true;
  }

  async _startBgmOnly() {
    if (this.clockAnchor === null || !this.ctx) return;
    this._stopBgmOnly();
    const token = this._bgmPlayToken;
    const isNormalSpeed = this.playbackRate === 1;
    const hasFileBgm = Boolean(this.bgmMedia || this.externalBgmBuffer || this.bgmRawArrayBuffer);

    if (hasFileBgm) {
      // 1x 正常播放優先走 AudioBufferSourceNode 實現零接縫循環；非 1x 走 <audio preservesPitch> 保調不變聲
      const decodedBuf = isNormalSpeed ? await this._ensureBgmBufferDecoded() : this.externalBgmBuffer;
      if (token !== this._bgmPlayToken) return;
      const fromSeconds = this.getPlaybackTime();

      if (decodedBuf && (isNormalSpeed || !this.bgmMedia)) {
        const src = this.ctx.createBufferSource();
        src.buffer = decodedBuf;
        src.loop = true;
        src.playbackRate.value = this.playbackRate;
        src.connect(this.bgmGain);
        const dur = Math.max(0.01, decodedBuf.duration);
        const offset = ((fromSeconds % dur) + dur) % dur;
        src.start(0, offset);
        this.activeBgmSource = src;
      } else if (this.bgmMedia && this.bgmMedia.duration > 0) {
        this._ensureMediaConnected(this.bgmMedia, this.bgmGain);
        const { el, duration } = this.bgmMedia;
        this._configurePitchPreservation(el);
        el.playbackRate = this.playbackRate;
        const offset = ((fromSeconds % duration) + duration) % duration;
        try {
          el.currentTime = Math.max(0, offset);
        } catch {}
        el.play().catch(() => {});
      }
      return;
    }

    if (this.bgmPreset && this.bgmPreset !== 'none' && BGM_PRESETS[this.bgmPreset]) {
      this._startProceduralBgm(this.getPlaybackTime());
    }
  }

  /** 載入影片音訊設定（曲庫 BGM / 預設氛圍 / 外部音檔、旁白音檔），同時備份原片 BGM 設定供日後一鍵還原 */
  async configure(audioConfig = {}, baseUrl = '', signal) {
    this._leaveStem();
    this.stop();
    this._releaseMedia(this.voiceMedia);
    this._releaseMedia(this.bgmMedia);
    this.voiceMedia = null;
    this.bgmMedia = null;
    this.voiceBuffer = null;
    this.externalBgmBuffer = null;
    this.bgmRawArrayBuffer = null;

    this.baseUrl = baseUrl || '';
    this.originalBgmConfig = normalizeBgmConfig(audioConfig?.bgm);
    this.bgmOverride = null;

    if (audioConfig?.voiceover) {
      const voUrl = this._resolveRelativeUrl(audioConfig.voiceover, this.baseUrl);
      const loaded = await this._loadAudioFromUrl(voUrl, { signal });
      this.voiceBuffer = loaded.buffer;
      this.voiceMedia = loaded.media;
    }

    await this._applyBgmConfig(this.originalBgmConfig, signal);
  }

  /** 以影片秒數排程完整混音，分頁暫停或裝置算得較慢時，各軌仍共用同一條時間軸。 */
  static async renderExportMix({ duration, audioConfig, baseUrl, subtitles, cues, volumes, signal }) {
    const sampleRate = 48000;
    const OfflineContext = window.OfflineAudioContext || window.webkitOfflineAudioContext;
    if (!OfflineContext) throw new Error('此瀏覽器無法混合匯出音軌，可取消勾選音訊後再匯出。');
    const ctx = new OfflineContext(2, Math.ceil(duration * sampleRate), sampleRate);
    const mixer = new AudioEngine({ outputToSpeakers: false });
    mixer._setupBusGraph(ctx);
    mixer.masterOut.connect(ctx.destination);
    for (const [track, volume] of Object.entries(volumes)) mixer.setVolume(track, volume);
    mixer.setVoiceSegments(subtitles);
    await mixer.configure(audioConfig, baseUrl, signal);
    if (signal?.aborted) throw new DOMException('已取消匯出', 'AbortError');
    if (audioConfig.voiceover && !mixer.voiceBuffer) throw new Error('無法讀取旁白音檔，請重新匯出。');
    if ((audioConfig.bgm?.src || audioConfig.bgm?.track) && !mixer.externalBgmBuffer) {
      throw new Error('無法讀取配樂音檔，請重新匯出。');
    }
    mixer.masterGain.gain.setValueAtTime(mixer.volumes.master, 0);
    mixer.voiceGain.gain.setValueAtTime(mixer.volumes.voice, 0);
    mixer.sfxGain.gain.setValueAtTime(mixer.volumes.sfx, 0);
    mixer.bgmGain.gain.setValueAtTime(mixer.volumes.bgm * mixer.bgmBaseVolume, 0);
    for (const [buffer, gain, loop] of [
      [mixer.voiceBuffer, mixer.voiceGain, false],
      [mixer.externalBgmBuffer, mixer.bgmGain, true],
    ]) {
      if (!buffer) continue;
      const source = ctx.createBufferSource();
      source.buffer = buffer;
      source.loop = loop;
      source.connect(gain);
      source.start(0);
    }
    const preset = BGM_PRESETS[mixer.bgmPreset];
    if (!mixer.externalBgmBuffer && preset?.chords.length) {
      for (let i = 0; i * preset.stepSeconds < duration; i++) {
        mixer._scheduleProceduralChord(i, preset.stepSeconds, false, i * preset.stepSeconds);
      }
    }
    if (mixer.voiceBuffer) {
      const segments = mixer.voiceSegments.length ? mixer.voiceSegments : [{ start: 0, end: mixer.voiceBuffer.duration }];
      for (const { start, end } of segments) {
        mixer._scheduleBgmGain(true, start);
        mixer._scheduleBgmGain(false, end);
      }
    }
    for (const cue of cues) {
      const atTime = Number(cue.at);
      if (atTime >= 0 && atTime < duration) {
        mixer.playSfx(cue.sfx, { gain: cue.gain ?? 0.45, pitch: cue.pitch ?? 1, atTime });
      }
    }
    return ctx.startRendering();
  }

  /** 播放器即時試配 BGM（不更動原影片原始設定，隨時可透過 restoreOriginalBgm 完整還原） */
  async setBgmOverride(overrideCfg, { preservePlaying = true } = {}) {
    const nextCfg = normalizeBgmConfig({
      volume: this.originalBgmConfig.volume ?? 0.28,
      ...(overrideCfg || {}),
    });
    this.bgmOverride = nextCfg;
    const applied = await this._applyBgmConfig(nextCfg);
    if (applied && preservePlaying && !this.previewStem) await this._startBgmOnly();
    return applied && this.bgmOverride === nextCfg;
  }

  /** 一鍵完整還原原影片生成時的 BGM 設定（曲目、類型與原始基準音量 100% 復原） */
  async restoreOriginalBgm({ preservePlaying = true } = {}) {
    this.bgmOverride = null;
    const applied = await this._applyBgmConfig(this.originalBgmConfig);
    if (applied && preservePlaying && !this.previewStem) await this._startBgmOnly();
    return applied && !this.bgmOverride;
  }

  isBgmOverridden() {
    return this.bgmOverride !== null;
  }

  getOriginalBgmConfig() {
    return { ...this.originalBgmConfig };
  }

  getActiveBgmConfig() {
    return { ...this.activeBgmConfig };
  }

  _ensureMediaConnected(media, targetGain) {
    if (!media || !this.ctx) return false;
    if (!media.source) {
      try {
        media.source = this.ctx.createMediaElementSource(media.el);
        media.source.connect(targetGain);
      } catch {
        return false;
      }
    }
    return true;
  }

  _clockNow() {
    return this.ctx?.currentTime ?? performance.now() / 1000;
  }

  /** 旁白播放時讀取實際媒體位置。無旁白與片尾靜音段沿用音訊時鐘。 */
  getPlaybackTime() {
    if (this.clockAnchor === null) return this.clockPosition;
    const now = this._clockNow();
    if (this.voiceClock) {
      const el = this.voiceMedia.el;
      if (!el.ended) {
        this.clockPosition = el.currentTime;
        this.clockAnchor = now;
        return this.clockPosition;
      }
      // 主執行緒忙碌時 ended 也可能延遲送達，保留旁白結束後已經走過的時間。
      this.clockPosition = Math.max(el.currentTime, this.clockPosition + (now - this.clockAnchor) * this.playbackRate);
      this.clockAnchor = now;
      this.voiceClock = false;
    }
    return this.clockPosition + (now - this.clockAnchor) * this.playbackRate;
  }

  /** 開始同步播放（BGM + 旁白） */
  async start(fromSeconds = 0, playbackRate = 1) {
    this.stop();
    const token = this._startToken;
    this.isPlaying = true;
    this.clockPosition = Math.max(0, Number(fromSeconds) || 0);
    this.playbackRate = clamp(Number(playbackRate) || 1, 0.25, 4);

    await this.resume();
    if (token !== this._startToken) return;

    if (this.ctx && this.voiceMedia && this.clockPosition < this.voiceMedia.duration) {
      this._ensureMediaConnected(this.voiceMedia, this.voiceGain);
      const { el } = this.voiceMedia;
      this._configurePitchPreservation(el);
      el.playbackRate = this.playbackRate;
      this.voiceMedia.onEnded = () => {
        if (token !== this._startToken || !el.ended) return;
        this.getPlaybackTime();
        this.setDucking(false);
      };
      el.addEventListener('ended', this.voiceMedia.onEnded);
      try {
        el.currentTime = this.clockPosition;
        await el.play();
        if (token !== this._startToken) return;
        this.voiceClock = true;
        this.clockPosition = el.currentTime;
      } catch {
        if (token !== this._startToken) return;
      }
    } else if (this.ctx && this.voiceBuffer && this.clockPosition < this.voiceBuffer.duration) {
      const src = this.ctx.createBufferSource();
      src.buffer = this.voiceBuffer;
      src.playbackRate.value = this.playbackRate;
      src.connect(this.voiceGain);
      src.start(0, this.clockPosition);
      this.activeVoiceSource = src;
      src.onended = () => {
        if (this.activeVoiceSource === src) {
          this.activeVoiceSource = null;
          this.setDucking(false);
        }
      };
    }

    this.clockAnchor = this._clockNow();
    this.updateDucking(this.clockPosition);
    await this._startBgmOnly();
  }

  setPlaybackRate(rate) {
    const nextRate = clamp(Number(rate) || 1, 0.25, 4);
    const prevRate = this.playbackRate;
    if (nextRate === prevRate) return;

    this.clockPosition = this.getPlaybackTime();
    if (this.clockAnchor !== null) this.clockAnchor = this._clockNow();
    this.playbackRate = nextRate;
    if (this.voiceMedia) this.voiceMedia.el.playbackRate = nextRate;
    if (this.activeVoiceSource) this.activeVoiceSource.playbackRate.value = nextRate;
    if (this.clockAnchor === null) return;

    if (this.bgmMedia && (prevRate === 1 || nextRate === 1)) {
      // 切換無縫循環與保調音軌，同時讓先前仍在解碼的起播請求失效。
      this._startBgmOnly();
    } else if (this.bgmMedia) {
      this.bgmMedia.el.playbackRate = nextRate;
    } else if (this.activeBgmSource) {
      this.activeBgmSource.playbackRate.value = nextRate;
    } else if (this.bgmPadTimer !== null) {
      this._stopBgmOnly();
      this._startProceduralBgm(this.clockPosition, true);
    }
  }

  stop() {
    this.clockPosition = this.getPlaybackTime();
    this.clockAnchor = null;
    this.voiceClock = false;
    this.isPlaying = false;
    this._startToken++;
    if (this.voiceMedia) {
      const { el, onEnded } = this.voiceMedia;
      if (onEnded) el.removeEventListener('ended', onEnded);
      this.voiceMedia.onEnded = null;
      try { el.pause(); } catch {}
    }
    if (this.activeVoiceSource) {
      try { this.activeVoiceSource.stop(); } catch {}
      this.activeVoiceSource.disconnect();
      this.activeVoiceSource = null;
    }
    this._stopBgmOnly();
    this._stopActiveSfx();
    this.setDucking(false);
  }

  _startProceduralBgm(fromSeconds = 0, fastAttack = false) {
    const preset = BGM_PRESETS[this.bgmPreset];
    if (!preset || !preset.chords.length || !this.ctx) return;

    const safeFrom = Math.max(0, Number(fromSeconds) || 0);
    const stepMedia = preset.stepSeconds;
    const stepIdx = Math.floor(safeFrom / stepMedia);
    const phase = safeFrom - stepIdx * stepMedia;
    const chordIndex = stepIdx % preset.chords.length;
    const firstRemainMedia = Math.max(0.08, stepMedia - phase);

    this._scheduleProceduralChord(chordIndex, firstRemainMedia, fastAttack);
  }

  _scheduleProceduralChord(chordIndex, remainMediaSec, fastAttack = false, atTime = null) {
    const preset = BGM_PRESETS[this.bgmPreset];
    if ((!this.isPlaying && atTime === null) || !this.ctx || !preset?.chords.length) return;

    const rate = clamp(this.playbackRate || 1, 0.25, 4);
    const chordCount = preset.chords.length;
    const normalizedIdx = ((chordIndex % chordCount) + chordCount) % chordCount;
    const chord = preset.chords[normalizedIdx];

    const now = atTime ?? this.ctx.currentTime;
    const realStep = Math.max(0.05, remainMediaSec / rate);
    const overlap = Math.min(0.6 / rate, realStep * 0.45);
    const dur = realStep + overlap;
    const fadeIn = fastAttack
      ? Math.min(0.12, dur * 0.2)
      : Math.min(0.8 / rate, dur * 0.28);
    const releaseDur = Math.min(1.1 / rate, dur * 0.36);
    const holdEnd = Math.max(fadeIn + 0.015, dur - releaseDur);

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(preset.cutoff * 0.7, now);
    filter.frequency.linearRampToValueAtTime(preset.cutoff, now + dur * 0.45);
    filter.frequency.linearRampToValueAtTime(preset.cutoff * 0.65, now + dur);

    const chordGain = this.ctx.createGain();
    chordGain.gain.setValueAtTime(0.0001, now);
    chordGain.gain.linearRampToValueAtTime(0.22 / chord.length, now + fadeIn);
    chordGain.gain.setValueAtTime(0.20 / chord.length, now + holdEnd);
    chordGain.gain.exponentialRampToValueAtTime(0.0001, now + dur);

    filter.connect(chordGain);
    chordGain.connect(this.bgmGain);

    // 方案 A：依倍速縮放和弦長度與節拍，但維持原始和弦頻率（變速不變調）
    const oscs = chord.map((freq, idx) => {
      const osc = this.ctx.createOscillator();
      osc.type = preset.wave;
      osc.frequency.setValueAtTime(freq, now);
      osc.detune.setValueAtTime((idx - 1.5) * 3.5, now);
      osc.connect(filter);
      osc.start(now);
      osc.stop(now + dur + 0.05);
      return osc;
    });

    this.bgmPadNodes = this.bgmPadNodes.filter((b) => b.endTime > now);
    this.bgmPadNodes.push({ oscs, gain: chordGain, filter, endTime: now + dur + 0.05 });

    // 若預設包含 pulsePattern（例如 duel-pulse），依倍速排程緊湊低音戰鼓脈動
    if (Array.isArray(preset.pulsePattern) && preset.pulsePattern.length) {
      const phaseInStep = Math.max(0, preset.stepSeconds - remainMediaSec);
      const beatDur = Math.max(0.06, Math.min(0.24, 0.20 / rate));
      for (const beat of preset.pulsePattern) {
        if (beat.at < phaseInStep - 0.015 || beat.at >= preset.stepSeconds - 0.02) continue;
        const tBeat = now + Math.max(0, (beat.at - phaseInStep) / rate);
        const drumOsc = this.ctx.createOscillator();
        const drumGain = this.ctx.createGain();
        drumOsc.type = 'sine';
        drumOsc.frequency.setValueAtTime(beat.freq * 1.45, tBeat);
        drumOsc.frequency.exponentialRampToValueAtTime(Math.max(32, beat.freq * 0.42), tBeat + beatDur);

        const peak = 0.28 * clamp(beat.accent ?? 0.7, 0.2, 1.2);
        drumGain.gain.setValueAtTime(0.0001, tBeat);
        drumGain.gain.linearRampToValueAtTime(peak, tBeat + 0.008);
        drumGain.gain.exponentialRampToValueAtTime(0.0001, tBeat + beatDur);

        drumOsc.connect(drumGain);
        drumGain.connect(this.bgmGain);
        drumOsc.start(tBeat);
        drumOsc.stop(tBeat + beatDur + 0.03);
        this.bgmPadNodes.push({
          oscs: [drumOsc],
          gain: drumGain,
          filter: null,
          endTime: tBeat + beatDur + 0.03,
        });
      }
    }
    if (this.bgmPadNodes.length > 28) {
      this.bgmPadNodes.splice(0, this.bgmPadNodes.length - 28);
    }

    if (atTime !== null) return;
    const nextChordTime = this.getPlaybackTime() + remainMediaSec;

    if (this.bgmPadTimer) clearTimeout(this.bgmPadTimer);
    this.bgmPadTimer = window.setTimeout(() => {
      this.bgmPadTimer = null;
      if (!this.isPlaying) return;
      const position = this.getPlaybackTime();
      if (Math.abs(position - nextChordTime) > 0.08) this._startProceduralBgm(position);
      else this._scheduleProceduralChord((normalizedIdx + 1) % chordCount, preset.stepSeconds, false);
    }, Math.max(20, Math.round(realStep * 1000)));
  }

  _fadeOutProceduralBgmNodes(tau = 0.03) {
    if (!this.ctx) {
      this.bgmPadNodes = [];
      return;
    }
    const now = this.ctx.currentTime;
    const stopOffset = Math.max(0.1, tau * 4);
    for (const bundle of this.bgmPadNodes) {
      try {
        bundle.gain.gain.cancelScheduledValues(now);
        bundle.gain.gain.setTargetAtTime(0.0001, now, tau);
        bundle.oscs.forEach((o) => {
          try { o.stop(now + stopOffset); } catch {}
        });
      } catch {}
    }
    this.bgmPadNodes = [];
  }

  _stopProceduralBgm() {
    if (this.bgmPadTimer) {
      clearTimeout(this.bgmPadTimer);
      this.bgmPadTimer = null;
    }
    this._fadeOutProceduralBgmNodes(0.03);
  }

  _registerSfxNode(sourceNode, gainNode) {
    const entry = { sourceNode, gainNode };
    this.activeSfxNodes.add(entry);
    sourceNode.onended = () => {
      this.activeSfxNodes.delete(entry);
    };
  }

  _stopActiveSfx() {
    if (!this.ctx || !this.activeSfxNodes.size) {
      this.activeSfxNodes.clear();
      return;
    }
    const now = this.ctx.currentTime;
    for (const entry of this.activeSfxNodes) {
      try {
        entry.gainNode.gain.cancelScheduledValues(now);
        entry.gainNode.gain.setTargetAtTime(0.0001, now, 0.015);
        entry.sourceNode.stop(now + 0.06);
      } catch {}
    }
    this.activeSfxNodes.clear();
  }

  /**
   * 依據時間推進區間 (prevTime, currentTime] 自動觸發影片宣告的音效點
   */
  triggerCuesInRange(cues, prevTime, currentTime) {
    if (!this.isPlaying || !cues || !cues.length || currentTime <= prevTime) return;
    for (const cue of cues) {
      const at = Number(cue.at);
      if (at > prevTime && at <= currentTime) {
        this.playSfx(cue.sfx, {
          gain: cue.gain ?? 0.45,
          pitch: cue.pitch ?? 1.0,
          rate: this.playbackRate,
        });
      }
    }
  }

  /** 播放單一程式合成音效（方案 A：依倍速縮放時長與內部間距，維持原音高） */
  playSfx(type = 'pop', { gain = 0.45, pitch = 1.0, rate = this.playbackRate, atTime = null } = {}) {
    const ctx = this.ensureContext();
    if (!ctx) return;
    if (atTime === null && ctx.state !== 'running') return;
    const now = atTime !== null ? atTime : ctx.currentTime;
    const vol = clamp(gain, 0.02, 1.2);
    const p = clamp(pitch, 0.4, 2.5);
    const speed = clamp(Number(rate) || 1, 0.25, 4);
    const dur = (sec) => Math.max(0.015, sec / speed);
    const delay = (sec) => sec / speed;

    switch (type) {
      case 'whoosh':
        this._sfxNoiseSweep(now, dur(0.36), 280 * p, 1900 * p, 260 * p, vol * 0.7);
        break;
      case 'slide':
        this._sfxNoiseSweep(now, dur(0.24), 500 * p, 1250 * p, 350 * p, vol * 0.5);
        break;
      case 'rise':
        this._sfxToneSweep(now, dur(0.52), 'sine', 220 * p, 520 * p, vol * 0.42);
        this._sfxNoiseSweep(now, dur(0.48), 300 * p, 1600 * p, 1800 * p, vol * 0.3);
        break;
      case 'pop':
        this._sfxToneSweep(now, dur(0.11), 'sine', 340 * p, 640 * p, vol * 0.55);
        break;
      case 'tick':
        this._sfxToneSweep(now, dur(0.045), 'triangle', 1400 * p, 720 * p, vol * 0.4);
        break;
      case 'type':
        this._sfxToneSweep(now, dur(0.03), 'triangle', 980 * p, 420 * p, vol * 0.25);
        break;
      case 'impact':
        this._sfxToneSweep(now, dur(0.34), 'sine', 110 * p, 38 * p, vol * 0.68, 0.005);
        this._sfxNoiseSweep(now, dur(0.14), 900 * p, 260 * p, 120 * p, vol * 0.32, 1.6, 0.006);
        break;
      case 'chime':
        this._sfxBell(now, [523.25 * p, 659.25 * p, 1046.5 * p], dur(0.85), vol * 0.35);
        break;
      case 'notify':
        this._sfxToneSweep(now, dur(0.14), 'sine', 523.25 * p, 523.25 * p, vol * 0.32);
        this._sfxToneSweep(now + delay(0.09), dur(0.22), 'sine', 783.99 * p, 783.99 * p, vol * 0.34);
        break;
      case 'sparkle':
        [587.33, 739.99, 880, 1174.66].forEach((f, idx) => {
          this._sfxToneSweep(now + delay(idx * 0.055), dur(0.32), 'sine', f * p, f * p, vol * 0.24);
        });
        break;
      /* ---- 戰鬥劍決專屬合成音效（極速瞬態對拍＋平衡增益層次） ---- */
      case 'unsheathe':
        this._sfxNoiseSweep(now, dur(0.28), 1600 * p, 4800 * p, 2400 * p, vol * 0.42, 4.0, 0.008);
        this._sfxToneSweep(now, dur(0.24), 'sine', 1760 * p, 2540 * p, vol * 0.16, 0.005);
        this._sfxToneSweep(now + delay(0.015), dur(0.22), 'triangle', 2980 * p, 3720 * p, vol * 0.11, 0.004);
        break;
      case 'slash':
        this._sfxNoiseSweep(now, dur(0.17), 560 * p, 3400 * p, 420 * p, vol * 0.64, 2.2, 0.012);
        this._sfxToneSweep(now, dur(0.11), 'triangle', 1240 * p, 260 * p, vol * 0.24, 0.005);
        break;
      case 'clash':
        this._sfxNoiseSweep(now, dur(0.065), 2400 * p, 5600 * p, 1600 * p, vol * 0.46, 2.0, 0.003);
        this._sfxToneSweep(now, dur(0.068), 'sine', 210 * p, 74 * p, vol * 0.38, 0.003);
        this._sfxBell(
          now,
          [1340 * p, 2035 * p, 2810 * p, 3960 * p, 5140 * p],
          dur(0.40),
          vol * 0.34,
          0.0025
        );
        break;
      case 'dash':
        this._sfxToneSweep(now, dur(0.13), 'sine', 175 * p, 48 * p, vol * 0.46, 0.004);
        this._sfxNoiseSweep(now, dur(0.22), 340 * p, 2800 * p, 760 * p, vol * 0.56, 1.8, 0.016);
        break;
      case 'charge':
        this._sfxToneSweep(now, dur(0.82), 'triangle', 88 * p, 248 * p, vol * 0.28);
        this._sfxToneSweep(now, dur(0.82), 'sawtooth', 132 * p, 374 * p, vol * 0.11);
        this._sfxNoiseSweep(now, dur(0.78), 280 * p, 2100 * p, 3100 * p, vol * 0.30, 2.4);
        break;
      case 'shockwave':
        this._sfxToneSweep(now, dur(0.64), 'sine', 106 * p, 26 * p, vol * 0.62, 0.004);
        this._sfxToneSweep(now, dur(0.22), 'triangle', 250 * p, 48 * p, vol * 0.30, 0.003);
        this._sfxNoiseSweep(now, dur(0.58), 2200 * p, 620 * p, 95 * p, vol * 0.48, 1.1, 0.005);
        this._sfxBell(now + delay(0.008), [1480 * p, 2320 * p, 3410 * p], dur(0.45), vol * 0.16, 0.003);
        break;
      /* ---- F1 賽車與決戰轉播專屬合成音效 ---- */
      case 'start-beep':
        // F1 起跑五盞紅燈倒數提示音（清脆廣播級雙諧波脈衝）
        this._sfxToneSweep(now, dur(0.11), 'sine', 880 * p, 880 * p, vol * 0.34, 0.004);
        this._sfxToneSweep(now, dur(0.09), 'triangle', 1760 * p, 1760 * p, vol * 0.12, 0.004);
        break;
      case 'lights-out':
        // 熄燈起跑瞬間：高頻訊號釋放＋低頻引擎暴衝＋氣流撕裂
        this._sfxToneSweep(now, dur(0.18), 'sine', 1320 * p, 1320 * p, vol * 0.24, 0.003);
        this._sfxToneSweep(now, dur(0.58), 'sawtooth', 95 * p, 275 * p, vol * 0.22, 0.012);
        this._sfxToneSweep(now, dur(0.55), 'triangle', 142 * p, 412 * p, vol * 0.24, 0.012);
        this._sfxToneSweep(now, dur(0.32), 'sine', 120 * p, 42 * p, vol * 0.56, 0.005);
        this._sfxNoiseSweep(now, dur(0.62), 380 * p, 2400 * p, 720 * p, vol * 0.52, 1.4, 0.015);
        break;
      case 'flyby':
        // F1 賽車高速掠過都卜勒聲效（尖銳引擎由高墜低＋空力風切）
        this._sfxToneSweep(now, dur(0.46), 'sawtooth', 540 * p, 185 * p, vol * 0.16, 0.055);
        this._sfxToneSweep(now, dur(0.44), 'triangle', 810 * p, 275 * p, vol * 0.14, 0.05);
        this._sfxNoiseSweep(now, dur(0.48), 520 * p, 3400 * p, 320 * p, vol * 0.56, 1.9, 0.09);
        break;
      case 'alert-drop':
        // FIA 紅旗／DSQ／退賽警示雙鳴＋電影級低頻重墜
        this._sfxToneSweep(now, dur(0.12), 'square', 660 * p, 640 * p, vol * 0.14, 0.004);
        this._sfxToneSweep(now + delay(0.13), dur(0.16), 'square', 520 * p, 490 * p, vol * 0.16, 0.004);
        this._sfxToneSweep(now + delay(0.05), dur(0.56), 'sine', 112 * p, 30 * p, vol * 0.64, 0.006);
        this._sfxNoiseSweep(now + delay(0.05), dur(0.34), 1600 * p, 420 * p, 95 * p, vol * 0.36, 1.3, 0.008);
        break;
      /* ---- 敘事劇院專屬情境音效（宿舍敲門、監視器追查、戲劇石化、走廊腳步） ---- */
      case 'door-knock': {
        // 沉重中空宿舍木門三連敲（咚、咚、咚！力度與急迫感遞增）
        const knocks = [
          { off: 0.0, amp: 0.78, pf: 0.96 },
          { off: 0.21, amp: 0.92, pf: 1.02 },
          { off: 0.40, amp: 1.05, pf: 1.06 },
        ];
        for (const k of knocks) {
          const t0 = now + delay(k.off);
          const fp = p * k.pf;
          this._sfxToneSweep(t0, dur(0.105), 'sine', 165 * fp, 68 * fp, vol * 0.72 * k.amp, 0.003);
          this._sfxToneSweep(t0, dur(0.065), 'triangle', 320 * fp, 125 * fp, vol * 0.36 * k.amp, 0.002);
          this._sfxNoiseSweep(t0, dur(0.055), 520 * fp, 1180 * fp, 340 * fp, vol * 0.44 * k.amp, 2.6, 0.002);
        }
        break;
      }
      case 'cctv-beep':
        // 監控室監視器回放／鎖定目標冷感雙短鳴＋微弱掃描雜訊
        this._sfxToneSweep(now, dur(0.065), 'sine', 1680 * p, 1680 * p, vol * 0.28, 0.003);
        this._sfxToneSweep(now + delay(0.095), dur(0.095), 'sine', 2240 * p, 2240 * p, vol * 0.32, 0.003);
        this._sfxNoiseSweep(now, dur(0.18), 1800 * p, 2600 * p, 1400 * p, vol * 0.12, 3.8, 0.01);
        break;
      case 'tension-sting':
        // 撞見紅紙／四目相交空氣凝固：低頻心臟重墜＋微不和諧懸疑暗音
        this._sfxToneSweep(now, dur(0.52), 'sine', 118 * p, 46 * p, vol * 0.62, 0.006);
        this._sfxToneSweep(now + delay(0.01), dur(0.46), 'triangle', 233.08 * p, 220 * p, vol * 0.22, 0.015);
        this._sfxToneSweep(now + delay(0.01), dur(0.46), 'sine', 246.94 * p, 233.08 * p, vol * 0.18, 0.015);
        this._sfxNoiseSweep(now, dur(0.24), 1200 * p, 520 * p, 160 * p, vol * 0.24, 1.8, 0.006);
        break;
      case 'footstep-sneak': {
        // 走廊躡手躡腳拖鞋／急促逼近腳步（4 連輕頓挫＋鞋底微擦聲）
        const steps = [0.0, 0.20, 0.41, 0.60];
        steps.forEach((off, idx) => {
          const t0 = now + delay(off);
          const ramp = 0.72 + idx * 0.12;
          const fp = p * (idx % 2 === 0 ? 0.96 : 1.05);
          this._sfxToneSweep(t0, dur(0.06), 'sine', 132 * fp, 58 * fp, vol * 0.44 * ramp, 0.004);
          this._sfxNoiseSweep(t0, dur(0.07), 680 * fp, 1450 * fp, 420 * fp, vol * 0.26 * ramp, 2.2, 0.005);
        });
        break;
      }
      default:
        this._sfxToneSweep(now, dur(0.1), 'sine', 420 * p, 620 * p, vol * 0.4);
    }
  }

  _sfxToneSweep(start, duration, wave, fStart, fEnd, peak, attackOverride = null) {
    const ctx = this.ctx;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    const attack = attackOverride !== null ? Math.min(attackOverride, duration * 0.4) : Math.min(0.015, duration * 0.2);
    osc.type = wave;
    osc.frequency.setValueAtTime(Math.max(20, fStart), start);
    osc.frequency.exponentialRampToValueAtTime(Math.max(20, fEnd), start + duration);

    g.gain.setValueAtTime(0.0001, start);
    g.gain.linearRampToValueAtTime(peak, start + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, start + duration);

    osc.connect(g);
    g.connect(this.sfxGain);
    this._registerSfxNode(osc, g);
    osc.start(start);
    osc.stop(start + duration + 0.03);
  }

  _sfxNoiseSweep(start, duration, fStart, fPeak, fEnd, peak, q = 1.6, attackOverride = null) {
    const ctx = this.ctx;
    if (!this.noiseBuffer) return;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    src.loop = true;

    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.Q.value = q;
    filter.frequency.setValueAtTime(Math.max(60, fStart), start);
    filter.frequency.exponentialRampToValueAtTime(Math.max(60, fPeak), start + duration * 0.45);
    filter.frequency.exponentialRampToValueAtTime(Math.max(60, fEnd), start + duration);

    const attack = attackOverride !== null ? Math.min(attackOverride, duration * 0.4) : duration * 0.35;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, start);
    g.gain.linearRampToValueAtTime(peak, start + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, start + duration);

    src.connect(filter);
    filter.connect(g);
    g.connect(this.sfxGain);
    this._registerSfxNode(src, g);
    src.start(start);
    src.stop(start + duration + 0.04);
  }

  _sfxBell(start, freqs, duration, peak, attackOverride = null) {
    const ctx = this.ctx;
    const attack = attackOverride ?? Math.min(0.012, duration * 0.15);
    freqs.forEach((f, idx) => {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(f, start);
      const partialGain = peak / (idx + 1);
      const decayEnd = Math.max(attack + 0.01, duration / (1 + idx * 0.35));
      g.gain.setValueAtTime(0.0001, start);
      g.gain.linearRampToValueAtTime(partialGain, start + attack);
      g.gain.exponentialRampToValueAtTime(0.0001, start + decayEnd);
      osc.connect(g);
      g.connect(this.sfxGain);
      this._registerSfxNode(osc, g);
      osc.start(start);
      osc.stop(start + duration + 0.05);
    });
  }

  destroy() {
    this._leaveStem();
    this.stop();
    this.activeBgmConfig = null;
    this._releaseMedia(this.voiceMedia);
    this._releaseMedia(this.bgmMedia);
    this.voiceMedia = null;
    this.bgmMedia = null;
    this.externalBgmBuffer = this.bgmRawArrayBuffer = this._bgmDecode = null;
    if (this.ctx && this.ctx.state !== 'closed') {
      this.ctx.close().catch(() => {});
    }
    this.ctx = null;
  }
}
