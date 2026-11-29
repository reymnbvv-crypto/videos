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

    this.bgmPreset = 'none';
    this.bgmBaseVolume = 0.28;
    this.voiceBuffer = null;
    this.externalBgmBuffer = null;
    this.voiceMedia = null;
    this.bgmMedia = null;

    this.activeVoiceSource = null;
    this.activeBgmSource = null;
    this.activeSfxNodes = new Set();
    this.bgmPadTimer = null;
    this.bgmPadNodes = [];
    this.bgmChordIndex = 0;
    this.bgmStepMediaRemaining = 0;
    this.bgmLastSchedulePerf = 0;
    this.isPlaying = false;
    this.playbackRate = 1;
    this.isDucked = false;
    this.voiceSegments = [];
  }

  ensureContext() {
    if (this.ctx) return this.ctx;
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return null;
    this.ctx = new AudioCtx();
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
    const duckFactor = this.isDucked ? 0.36 : 1.0;
    const bgmTau = bgmTimeConstant ?? (this.isDucked ? 0.09 : 0.24);
    this.masterGain.gain.setTargetAtTime(this.muted ? 0 : this.volumes.master, now, 0.02);
    this.sfxGain.gain.setTargetAtTime(this.volumes.sfx, now, 0.02);
    this.bgmGain.gain.setTargetAtTime(this.volumes.bgm * this.bgmBaseVolume * duckFactor, now, bgmTau);
    this.voiceGain.gain.setTargetAtTime(this.volumes.voice, now, 0.02);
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
    this.voiceSegments = segments
      .map((seg) => ({ start: Number(seg.start), end: Number(seg.end) }))
      .filter((seg) => Number.isFinite(seg.start) && Number.isFinite(seg.end) && seg.end > seg.start);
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
    const lead = 0.14;
    const hold = 0.18;
    const speaking = this.voiceSegments.some(
      (seg) => currentTime >= seg.start - lead && currentTime <= seg.end + hold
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

  /** 載入影片音訊設定（BGM 預設或外部音檔、旁白音檔） */
  async configure(audioConfig = {}, baseUrl = '') {
    this.stop();
    this._releaseMedia(this.voiceMedia);
    this._releaseMedia(this.bgmMedia);
    this.voiceMedia = null;
    this.bgmMedia = null;
    this.voiceBuffer = null;
    this.externalBgmBuffer = null;
    this.bgmPreset = audioConfig?.bgm?.preset || 'none';
    this.bgmBaseVolume = audioConfig?.bgm?.volume ?? 0.3;

    const resolveUrl = (relativePath) => {
      if (!relativePath) return null;
      return relativePath.startsWith('http') || relativePath.startsWith('/')
        ? relativePath
        : `${baseUrl.replace(/\/$/, '')}/${relativePath.replace(/^\//, '')}`;
    };

    const loadAudio = async (relativePath, { loop = false } = {}) => {
      const url = resolveUrl(relativePath);
      if (!url) return { buffer: null, media: null };
      try {
        const res = await fetch(url);
        if (!res.ok) return { buffer: null, media: null };

        // 即時播放器優先使用 <audio> + preservesPitch，達成外部人聲／音樂變速不變調
        if (this.outputToSpeakers && typeof Audio !== 'undefined') {
          const blob = await res.blob();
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
            return { buffer: null, media: { el, blobUrl, source: null, duration, onEnded: null } };
          }
          // 若 <audio> 元資料無法解析則回退為 AudioBuffer 解碼
          URL.revokeObjectURL(blobUrl);
          const arr = await blob.arrayBuffer();
          const ctx = this.ensureContext();
          return { buffer: ctx ? await ctx.decodeAudioData(arr) : null, media: null };
        }

        const arr = await res.arrayBuffer();
        const ctx = this.ensureContext();
        return { buffer: ctx ? await ctx.decodeAudioData(arr) : null, media: null };
      } catch {
        return { buffer: null, media: null };
      }
    };

    if (audioConfig?.voiceover) {
      const loaded = await loadAudio(audioConfig.voiceover, { loop: false });
      this.voiceBuffer = loaded.buffer;
      this.voiceMedia = loaded.media;
    }
    if (audioConfig?.bgm?.src) {
      const loaded = await loadAudio(audioConfig.bgm.src, { loop: true });
      this.externalBgmBuffer = loaded.buffer;
      this.bgmMedia = loaded.media;
    }
    this._applyGains();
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

  /** 開始同步播放（BGM + 旁白） */
  async start(fromSeconds = 0, playbackRate = 1) {
    const rate = clamp(Number(playbackRate) || 1, 0.25, 4);
    this.stop();
    const token = (this._startToken = (this._startToken || 0) + 1);
    this.isPlaying = true;
    this.playbackRate = rate;

    await this.resume();
    if (!this.isPlaying || token !== this._startToken || !this.ctx) return;

    // 1. 旁白音軌（播放器優先走 preservesPitch 媒體元素，匯出走 AudioBuffer）
    if (this.voiceMedia && fromSeconds < this.voiceMedia.duration) {
      this._ensureMediaConnected(this.voiceMedia, this.voiceGain);
      const { el } = this.voiceMedia;
      this._configurePitchPreservation(el);
      el.playbackRate = rate;
      try {
        el.currentTime = Math.max(0, fromSeconds);
      } catch {}
      if (this.voiceMedia.onEnded) {
        el.removeEventListener('ended', this.voiceMedia.onEnded);
      }
      this.voiceMedia.onEnded = () => {
        this.setDucking(false);
      };
      el.addEventListener('ended', this.voiceMedia.onEnded, { once: true });
      this.updateDucking(fromSeconds);
      el.play().catch(() => {});
    } else if (this.voiceBuffer && fromSeconds < this.voiceBuffer.duration) {
      const src = this.ctx.createBufferSource();
      src.buffer = this.voiceBuffer;
      src.playbackRate.value = rate;
      src.connect(this.voiceGain);
      src.start(0, Math.max(0, fromSeconds));
      this.activeVoiceSource = src;
      this.updateDucking(fromSeconds);
      src.onended = () => {
        if (this.activeVoiceSource === src) {
          this.activeVoiceSource = null;
          this.setDucking(false);
        }
      };
    } else {
      this.setDucking(false);
    }

    // 2. 背景音樂軌（外部音檔優先，否則程式合成氛圍和弦）
    if (this.bgmMedia && this.bgmMedia.duration > 0) {
      this._ensureMediaConnected(this.bgmMedia, this.bgmGain);
      const { el, duration } = this.bgmMedia;
      this._configurePitchPreservation(el);
      el.playbackRate = rate;
      const offset = ((fromSeconds % duration) + duration) % duration;
      try {
        el.currentTime = Math.max(0, offset);
      } catch {}
      el.play().catch(() => {});
    } else if (this.externalBgmBuffer) {
      const src = this.ctx.createBufferSource();
      src.buffer = this.externalBgmBuffer;
      src.loop = true;
      src.playbackRate.value = rate;
      src.connect(this.bgmGain);
      const offset = fromSeconds % this.externalBgmBuffer.duration;
      src.start(0, Math.max(0, offset));
      this.activeBgmSource = src;
    } else if (this.bgmPreset && this.bgmPreset !== 'none' && BGM_PRESETS[this.bgmPreset]) {
      this._startProceduralBgm(fromSeconds);
    }
  }

  setPlaybackRate(rate) {
    const nextRate = clamp(Number(rate) || 1, 0.25, 4);
    const prevRate = this.playbackRate || 1;
    if (nextRate === prevRate) return;

    // 計算程式 BGM 在舊倍速下剩餘的影片時間，再即時依新倍速重新排程
    const hasProceduralBgm = (
      this.isPlaying &&
      !this.bgmMedia &&
      !this.externalBgmBuffer &&
      this.bgmPreset &&
      this.bgmPreset !== 'none' &&
      Boolean(BGM_PRESETS[this.bgmPreset])
    );

    let remainingMedia = 0;
    if (hasProceduralBgm) {
      const elapsedReal = Math.max(0, (performance.now() - this.bgmLastSchedulePerf) / 1000);
      remainingMedia = this.bgmStepMediaRemaining - elapsedReal * prevRate;
    }

    this.playbackRate = nextRate;

    if (this.voiceMedia) {
      this._configurePitchPreservation(this.voiceMedia.el);
      this.voiceMedia.el.playbackRate = nextRate;
    }
    if (this.bgmMedia) {
      this._configurePitchPreservation(this.bgmMedia.el);
      this.bgmMedia.el.playbackRate = nextRate;
    }
    if (this.activeVoiceSource) this.activeVoiceSource.playbackRate.value = nextRate;
    if (this.activeBgmSource) this.activeBgmSource.playbackRate.value = nextRate;

    if (hasProceduralBgm) {
      const preset = BGM_PRESETS[this.bgmPreset];
      if (this.bgmPadTimer) {
        clearTimeout(this.bgmPadTimer);
        this.bgmPadTimer = null;
      }
      this._fadeOutProceduralBgmNodes(0.045);
      if (remainingMedia <= 0.08) {
        this._scheduleProceduralChord((this.bgmChordIndex + 1) % preset.chords.length, preset.stepSeconds, false);
      } else {
        this._scheduleProceduralChord(this.bgmChordIndex, remainingMedia, true);
      }
    }
  }

  stop() {
    this.isPlaying = false;
    this._startToken = (this._startToken || 0) + 1;
    if (this.voiceMedia) {
      try { this.voiceMedia.el.pause(); } catch {}
    }
    if (this.bgmMedia) {
      try { this.bgmMedia.el.pause(); } catch {}
    }
    if (this.activeVoiceSource) {
      try { this.activeVoiceSource.stop(); } catch {}
      this.activeVoiceSource.disconnect();
      this.activeVoiceSource = null;
    }
    if (this.activeBgmSource) {
      try { this.activeBgmSource.stop(); } catch {}
      this.activeBgmSource.disconnect();
      this.activeBgmSource = null;
    }
    this._stopActiveSfx();
    this._stopProceduralBgm();
    this.setDucking(false);
  }

  _startProceduralBgm(fromSeconds = 0) {
    const preset = BGM_PRESETS[this.bgmPreset];
    if (!preset || !preset.chords.length || !this.ctx) return;

    const safeFrom = Math.max(0, Number(fromSeconds) || 0);
    const stepMedia = preset.stepSeconds;
    const stepIdx = Math.floor(safeFrom / stepMedia);
    const phase = safeFrom - stepIdx * stepMedia;
    const chordIndex = stepIdx % preset.chords.length;
    const firstRemainMedia = Math.max(0.08, stepMedia - phase);

    this._scheduleProceduralChord(chordIndex, firstRemainMedia, false);
  }

  _scheduleProceduralChord(chordIndex, remainMediaSec, fastAttack = false) {
    const preset = BGM_PRESETS[this.bgmPreset];
    if (!this.isPlaying || !this.ctx || !preset || !preset.chords.length) return;

    const rate = clamp(this.playbackRate || 1, 0.25, 4);
    const chordCount = preset.chords.length;
    const normalizedIdx = ((chordIndex % chordCount) + chordCount) % chordCount;
    const chord = preset.chords[normalizedIdx];

    const now = this.ctx.currentTime;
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

    this.bgmChordIndex = normalizedIdx;
    this.bgmStepMediaRemaining = remainMediaSec;
    this.bgmLastSchedulePerf = performance.now();

    if (this.bgmPadTimer) clearTimeout(this.bgmPadTimer);
    this.bgmPadTimer = window.setTimeout(() => {
      this.bgmPadTimer = null;
      if (!this.isPlaying) return;
      this._scheduleProceduralChord((normalizedIdx + 1) % chordCount, preset.stepSeconds, false);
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
    this.stop();
    this._releaseMedia(this.voiceMedia);
    this._releaseMedia(this.bgmMedia);
    this.voiceMedia = null;
    this.bgmMedia = null;
    if (this.ctx && this.ctx.state !== 'closed') {
      this.ctx.close().catch(() => {});
    }
    this.ctx = null;
  }
}
