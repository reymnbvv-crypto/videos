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

    this.activeVoiceSource = null;
    this.activeBgmSource = null;
    this.bgmPadTimer = null;
    this.bgmPadNodes = [];
    this.bgmChordIndex = 0;
    this.isPlaying = false;
    this.playbackRate = 1;
    this.isDucked = false;
  }

  ensureContext() {
    if (this.ctx) return this.ctx;
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return null;
    this.ctx = new AudioCtx();

    this.masterGain = this.ctx.createGain();
    this.sfxGain = this.ctx.createGain();
    this.bgmGain = this.ctx.createGain();
    this.voiceGain = this.ctx.createGain();

    this.sfxGain.connect(this.masterGain);
    this.bgmGain.connect(this.masterGain);
    this.voiceGain.connect(this.masterGain);

    if (this.outputToSpeakers) {
      this.masterGain.connect(this.ctx.destination);
    }

    this._applyGains();
    this.noiseBuffer = this._createNoiseBuffer(1.5);
    return this.ctx;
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
      this.masterGain.connect(this.exportDest);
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

  _applyGains() {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    const duckFactor = this.isDucked ? 0.42 : 1.0;
    this.masterGain.gain.setTargetAtTime(this.muted ? 0 : this.volumes.master, now, 0.02);
    this.sfxGain.gain.setTargetAtTime(this.volumes.sfx, now, 0.02);
    this.bgmGain.gain.setTargetAtTime(this.volumes.bgm * this.bgmBaseVolume * duckFactor, now, 0.08);
    this.voiceGain.gain.setTargetAtTime(this.volumes.voice, now, 0.02);
  }

  setVolume(track, value) {
    if (!(track in this.volumes)) return;
    this.volumes[track] = clamp(Number(value), 0, 1);
    this._applyGains();
  }

  setMuted(muted) {
    this.muted = Boolean(muted);
    this._applyGains();
  }

  setDucking(active) {
    const next = Boolean(active);
    if (this.isDucked === next) return;
    this.isDucked = next;
    this._applyGains();
  }

  /** 載入影片音訊設定（BGM 預設或外部音檔、旁白音檔） */
  async configure(audioConfig = {}, baseUrl = '') {
    this.stop();
    this.voiceBuffer = null;
    this.externalBgmBuffer = null;
    this.bgmPreset = audioConfig?.bgm?.preset || 'none';
    this.bgmBaseVolume = audioConfig?.bgm?.volume ?? 0.3;

    const loadAudio = async (relativePath) => {
      if (!relativePath) return null;
      const url = relativePath.startsWith('http') || relativePath.startsWith('/')
        ? relativePath
        : `${baseUrl.replace(/\/$/, '')}/${relativePath.replace(/^\//, '')}`;
      try {
        const res = await fetch(url);
        if (!res.ok) return null;
        const arr = await res.arrayBuffer();
        const ctx = this.ensureContext();
        return ctx ? await ctx.decodeAudioData(arr) : null;
      } catch {
        return null;
      }
    };

    if (audioConfig?.voiceover) {
      this.voiceBuffer = await loadAudio(audioConfig.voiceover);
    }
    if (audioConfig?.bgm?.src) {
      this.externalBgmBuffer = await loadAudio(audioConfig.bgm.src);
    }
    this._applyGains();
  }

  /** 開始同步播放（BGM + 旁白） */
  async start(fromSeconds = 0, playbackRate = 1) {
    await this.resume();
    this.stop();
    this.isPlaying = true;
    this.playbackRate = playbackRate;

    if (!this.ctx) return;

    // 1. 旁白音軌
    if (this.voiceBuffer && fromSeconds < this.voiceBuffer.duration) {
      const src = this.ctx.createBufferSource();
      src.buffer = this.voiceBuffer;
      src.playbackRate.value = playbackRate;
      src.connect(this.voiceGain);
      src.start(0, Math.max(0, fromSeconds));
      this.activeVoiceSource = src;
      this.setDucking(true);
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
    if (this.externalBgmBuffer) {
      const src = this.ctx.createBufferSource();
      src.buffer = this.externalBgmBuffer;
      src.loop = true;
      src.playbackRate.value = playbackRate;
      src.connect(this.bgmGain);
      const offset = fromSeconds % this.externalBgmBuffer.duration;
      src.start(0, Math.max(0, offset));
      this.activeBgmSource = src;
    } else if (this.bgmPreset && this.bgmPreset !== 'none' && BGM_PRESETS[this.bgmPreset]) {
      this._startProceduralBgm(fromSeconds);
    }
  }

  setPlaybackRate(rate) {
    this.playbackRate = rate;
    if (this.activeVoiceSource) this.activeVoiceSource.playbackRate.value = rate;
    if (this.activeBgmSource) this.activeBgmSource.playbackRate.value = rate;
  }

  stop() {
    this.isPlaying = false;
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
    this._stopProceduralBgm();
    this.setDucking(false);
  }

  _startProceduralBgm(fromSeconds = 0) {
    const preset = BGM_PRESETS[this.bgmPreset];
    if (!preset || !preset.chords.length || !this.ctx) return;

    this.bgmChordIndex = Math.floor(fromSeconds / preset.stepSeconds) % preset.chords.length;

    const triggerChord = () => {
      if (!this.isPlaying || !this.ctx) return;
      const chord = preset.chords[this.bgmChordIndex % preset.chords.length];
      this.bgmChordIndex++;

      const now = this.ctx.currentTime;
      const dur = preset.stepSeconds + 0.6;
      const filter = this.ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(preset.cutoff * 0.7, now);
      filter.frequency.linearRampToValueAtTime(preset.cutoff, now + dur * 0.45);
      filter.frequency.linearRampToValueAtTime(preset.cutoff * 0.65, now + dur);

      const chordGain = this.ctx.createGain();
      chordGain.gain.setValueAtTime(0.0001, now);
      chordGain.gain.linearRampToValueAtTime(0.22 / chord.length, now + 0.8);
      chordGain.gain.setValueAtTime(0.20 / chord.length, now + dur - 1.1);
      chordGain.gain.exponentialRampToValueAtTime(0.0001, now + dur);

      filter.connect(chordGain);
      chordGain.connect(this.bgmGain);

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

      this.bgmPadNodes.push({ oscs, gain: chordGain, filter });
      // 定期清理已結束的節點引用
      if (this.bgmPadNodes.length > 4) this.bgmPadNodes.shift();
    };

    triggerChord();
    this.bgmPadTimer = window.setInterval(triggerChord, preset.stepSeconds * 1000);
  }

  _stopProceduralBgm() {
    if (this.bgmPadTimer) {
      clearInterval(this.bgmPadTimer);
      this.bgmPadTimer = null;
    }
    if (!this.ctx) {
      this.bgmPadNodes = [];
      return;
    }
    const now = this.ctx.currentTime;
    for (const bundle of this.bgmPadNodes) {
      try {
        bundle.gain.gain.cancelScheduledValues(now);
        bundle.gain.gain.setTargetAtTime(0.0001, now, 0.03);
        bundle.oscs.forEach((o) => {
          try { o.stop(now + 0.12); } catch {}
        });
      } catch {}
    }
    this.bgmPadNodes = [];
  }

  /**
   * 依據時間推進區間 (prevTime, currentTime] 自動觸發影片宣告的音效點
   */
  triggerCuesInRange(cues, prevTime, currentTime) {
    if (!this.isPlaying || !cues || !cues.length || currentTime <= prevTime) return;
    for (const cue of cues) {
      const at = Number(cue.at);
      if (at > prevTime && at <= currentTime) {
        this.playSfx(cue.sfx, { gain: cue.gain ?? 0.45, pitch: cue.pitch ?? 1.0 });
      }
    }
  }

  /** 播放單一程式合成音效 */
  playSfx(type = 'pop', { gain = 0.45, pitch = 1.0 } = {}) {
    const ctx = this.ensureContext();
    if (!ctx || ctx.state !== 'running') return;
    const now = ctx.currentTime;
    const vol = clamp(gain, 0.02, 1.2);
    const p = clamp(pitch, 0.4, 2.5);

    switch (type) {
      case 'whoosh':
        this._sfxNoiseSweep(now, 0.36, 280 * p, 1900 * p, 260 * p, vol * 0.7);
        break;
      case 'slide':
        this._sfxNoiseSweep(now, 0.24, 500 * p, 1250 * p, 350 * p, vol * 0.5);
        break;
      case 'rise':
        this._sfxToneSweep(now, 0.52, 'sine', 220 * p, 520 * p, vol * 0.42);
        this._sfxNoiseSweep(now, 0.48, 300 * p, 1600 * p, 1800 * p, vol * 0.3);
        break;
      case 'pop':
        this._sfxToneSweep(now, 0.11, 'sine', 340 * p, 640 * p, vol * 0.55);
        break;
      case 'tick':
        this._sfxToneSweep(now, 0.045, 'triangle', 1400 * p, 720 * p, vol * 0.4);
        break;
      case 'type':
        this._sfxToneSweep(now, 0.03, 'triangle', 980 * p, 420 * p, vol * 0.25);
        break;
      case 'impact':
        this._sfxToneSweep(now, 0.34, 'sine', 110 * p, 38 * p, vol * 0.8);
        this._sfxNoiseSweep(now, 0.14, 900 * p, 260 * p, 120 * p, vol * 0.35);
        break;
      case 'chime':
        this._sfxBell(now, [523.25 * p, 659.25 * p, 1046.5 * p], 0.85, vol * 0.35);
        break;
      case 'notify':
        this._sfxToneSweep(now, 0.14, 'sine', 523.25 * p, 523.25 * p, vol * 0.32);
        this._sfxToneSweep(now + 0.09, 0.22, 'sine', 783.99 * p, 783.99 * p, vol * 0.34);
        break;
      case 'sparkle':
        [587.33, 739.99, 880, 1174.66].forEach((f, idx) => {
          this._sfxToneSweep(now + idx * 0.055, 0.32, 'sine', f * p, f * p, vol * 0.24);
        });
        break;
      default:
        this._sfxToneSweep(now, 0.1, 'sine', 420 * p, 620 * p, vol * 0.4);
    }
  }

  _sfxToneSweep(start, duration, wave, fStart, fEnd, peak) {
    const ctx = this.ctx;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = wave;
    osc.frequency.setValueAtTime(Math.max(20, fStart), start);
    osc.frequency.exponentialRampToValueAtTime(Math.max(20, fEnd), start + duration);

    g.gain.setValueAtTime(0.0001, start);
    g.gain.linearRampToValueAtTime(peak, start + Math.min(0.015, duration * 0.2));
    g.gain.exponentialRampToValueAtTime(0.0001, start + duration);

    osc.connect(g);
    g.connect(this.sfxGain);
    osc.start(start);
    osc.stop(start + duration + 0.03);
  }

  _sfxNoiseSweep(start, duration, fStart, fPeak, fEnd, peak) {
    const ctx = this.ctx;
    if (!this.noiseBuffer) return;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;

    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.Q.value = 1.6;
    filter.frequency.setValueAtTime(Math.max(60, fStart), start);
    filter.frequency.exponentialRampToValueAtTime(Math.max(60, fPeak), start + duration * 0.45);
    filter.frequency.exponentialRampToValueAtTime(Math.max(60, fEnd), start + duration);

    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, start);
    g.gain.linearRampToValueAtTime(peak, start + duration * 0.35);
    g.gain.exponentialRampToValueAtTime(0.0001, start + duration);

    src.connect(filter);
    filter.connect(g);
    g.connect(this.sfxGain);
    src.start(start);
    src.stop(start + duration + 0.04);
  }

  _sfxBell(start, freqs, duration, peak) {
    const ctx = this.ctx;
    freqs.forEach((f, idx) => {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(f, start);
      const partialGain = peak / (idx + 1);
      g.gain.setValueAtTime(0.0001, start);
      g.gain.linearRampToValueAtTime(partialGain, start + 0.012);
      g.gain.exponentialRampToValueAtTime(0.0001, start + duration / (1 + idx * 0.35));
      osc.connect(g);
      g.connect(this.sfxGain);
      osc.start(start);
      osc.stop(start + duration + 0.05);
    });
  }

  destroy() {
    this.stop();
    if (this.ctx && this.ctx.state !== 'closed') {
      this.ctx.close().catch(() => {});
    }
    this.ctx = null;
  }
}
