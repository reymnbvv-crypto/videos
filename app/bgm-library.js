/**
 * CodeReel Studio 純淨 BGM 配樂曲庫試聽頁面（#/bgm）
 * 提供全站原創／入庫固定旋律 BGM 與內建程式氛圍預設的獨立純淨試聽、
 * 搜尋與情緒篩選、進度條拖曳、循環控制與一鍵複製 meta.json 引用片段。
 */

import { AudioEngine, BGM_PRESETS, loadBgmCatalog } from '../engine/audio.js?v=20261212-7';
import { clamp, formatDuration } from '../engine/core.js';

function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function formatSec(sec) {
  const s = Math.max(0, Number(sec) || 0);
  const m = Math.floor(s / 60);
  const r = Math.floor(s % 60);
  return `${m}:${String(r).padStart(2, '0')}`;
}

export class BgmLibraryController {
  constructor(container, app) {
    this.container = container;
    this.app = app;
    this.tracks = [];
    this.filters = {
      query: '',
      type: 'all', // 'all' | 'composed' | 'imported' | 'preset'
      mood: 'all',
    };

    // 獨立純淨試聽引擎（曲庫音檔走 Audio，內建氛圍預設走輕量 AudioEngine）
    this.audioEl = null;
    this.presetEngine = null;
    this.activeItem = null; // { kind: 'track'|'preset', id, title, subtitle, duration, metaSnippet }
    this.isPlaying = false;
    this.loop = true;
    this.volume = 0.72;
    this.progressRaf = null;
    this.presetStartPerf = 0;
  }

  async mount() {
    this.destroy();
    const catalog = await loadBgmCatalog({ force: false });
    this.tracks = Array.isArray(catalog.tracks) ? catalog.tracks : [];
    this.app.bgmTracks = this.tracks;
    this.renderShell();
    this.renderLists();
    this._syncPlayerBar();
    this._exposeQaHook();
  }

  destroy() {
    this.stopPlayback();
    if (this.audioEl) {
      try {
        this.audioEl.pause();
        this.audioEl.removeAttribute('src');
        this.audioEl.load();
      } catch {}
      this.audioEl = null;
    }
    if (this.presetEngine) {
      this.presetEngine.destroy();
      this.presetEngine = null;
    }
    if (this.progressRaf) {
      cancelAnimationFrame(this.progressRaf);
      this.progressRaf = null;
    }
    this.activeItem = null;
    this.isPlaying = false;
    delete window.__CODEREEL_BGM__;
  }

  _exposeQaHook() {
    window.__CODEREEL_BGM__ = {
      getState: () => ({
        trackCount: this.tracks.length,
        presetCount: Object.keys(BGM_PRESETS).filter((k) => k !== 'none').length,
        activeId: this.activeItem?.id ?? null,
        isPlaying: this.isPlaying,
      }),
    };
  }

  getPresetItems() {
    return Object.entries(BGM_PRESETS)
      .filter(([key]) => key !== 'none')
      .map(([key, info]) => ({
        kind: 'preset',
        id: key,
        title: info.label,
        subtitle: `程式即時合成和弦氛圍 · 每 ${info.stepSeconds}s 切換和弦`,
        mood: '程式氛圍',
        bpm: null,
        key: `${info.chords.length} 組循環和弦`,
        duration: info.stepSeconds * info.chords.length,
        tags: [info.wave, info.pulsePattern ? '含戰鼓脈動' : '柔和襯底'],
        recommendedFor: '零音檔依賴、輕量背景氛圍鋪底',
        metaSnippet: JSON.stringify({ bgm: { preset: key, volume: 0.26 } }, null, 2),
      }));
  }

  getFilteredTracks() {
    const q = this.filters.query.trim().toLowerCase();
    return this.tracks.filter((t) => {
      if (this.filters.type === 'preset') return false;
      if (this.filters.type === 'composed' && t.source !== 'composed') return false;
      if (this.filters.type === 'imported' && t.source !== 'imported') return false;
      if (this.filters.mood !== 'all' && (t.mood || '原創配樂') !== this.filters.mood) return false;
      if (q) {
        const hay = [
          t.id, t.title, t.subtitle, t.description, t.mood, t.key, t.recommendedFor,
          ...(t.tags || []), ...(t.instruments || []),
        ].join(' ').toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }

  getFilteredPresets() {
    if (this.filters.type === 'composed' || this.filters.type === 'imported') return [];
    if (this.filters.mood !== 'all' && this.filters.mood !== '程式氛圍') return [];
    const q = this.filters.query.trim().toLowerCase();
    return this.getPresetItems().filter((p) => {
      if (!q) return true;
      const hay = [p.id, p.title, p.subtitle, p.mood, ...p.tags].join(' ').toLowerCase();
      return hay.includes(q);
    });
  }

  renderShell() {
    const moods = Array.from(new Set(this.tracks.map((t) => t.mood || '原創配樂'))).sort();

    this.container.innerHTML = `
      <div class="gallery-hero bgm-hero">
        <div>
          <h1>BGM 配樂曲庫</h1>
          <p class="gallery-hero-desc">純淨試聽全站原創固定旋律 BGM 與內建程式氛圍預設。所有曲庫配樂皆經無縫循環與中頻避讓人聲母帶處理，可於任意影片 <code>meta.json</code> 引用或於劇院播放器中即時試配。</p>
        </div>
      </div>

      <!-- 純淨獨立試聽播放列 -->
      <div class="bgm-audition-deck" id="bgm-audition-deck" aria-label="純淨 BGM 試聽播放器">
        <div class="bgm-deck-main">
          <button type="button" class="btn btn-primary bgm-deck-play" id="bgm-deck-play-btn" disabled>▶ 試聽</button>
          <div class="bgm-deck-info">
            <div class="bgm-deck-title-row">
              <strong id="bgm-deck-title">尚未選擇曲目</strong>
              <span class="bgm-deck-badge hidden" id="bgm-deck-badge"></span>
            </div>
            <div class="bgm-deck-sub" id="bgm-deck-sub">點擊下方任一張曲目卡片的「試聽」即可純淨播放</div>
          </div>
          <div class="bgm-deck-controls">
            <button type="button" class="btn btn-sm ${this.loop ? 'btn-star is-active' : ''}" id="bgm-deck-loop-btn" title="循環試聽">循環</button>
            <label class="bgm-vol-wrap" title="試聽音量">
              <span>音量</span>
              <input type="range" id="bgm-deck-vol" min="0" max="1" step="0.05" value="${this.volume}">
            </label>
            <button type="button" class="btn btn-sm" id="bgm-deck-stop-btn" disabled>停止</button>
          </div>
        </div>
        <div class="bgm-deck-progress-row">
          <span class="bgm-time" id="bgm-deck-cur">0:00</span>
          <input type="range" class="bgm-seek-slider" id="bgm-deck-seek" min="0" max="100" step="0.1" value="0" disabled aria-label="試聽進度">
          <span class="bgm-time" id="bgm-deck-dur">0:00</span>
        </div>
      </div>

      <!-- 搜尋與篩選列 -->
      <div class="gallery-toolbar" role="region" aria-label="BGM 曲庫篩選">
        <div class="toolbar-row">
          <div class="search-box">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true">
              <circle cx="11" cy="11" r="7"></circle>
              <path d="M20 20l-3.5-3.5"></path>
            </svg>
            <input type="search" id="bgm-search-input" class="search-input" placeholder="搜尋曲名、情緒、樂器或適用題材…" value="${escapeHtml(this.filters.query)}">
          </div>

          <div class="pill-group" role="group" aria-label="音源類型篩選">
            <button type="button" class="pill-btn ${this.filters.type === 'all' ? 'is-active' : ''}" data-bgm-type="all">全部音源</button>
            <button type="button" class="pill-btn ${this.filters.type === 'composed' ? 'is-active' : ''}" data-bgm-type="composed">原創固定旋律 (${this.tracks.filter((t) => t.source === 'composed').length})</button>
            <button type="button" class="pill-btn ${this.filters.type === 'preset' ? 'is-active' : ''}" data-bgm-type="preset">內建程式氛圍 (${Object.keys(BGM_PRESETS).length - 1})</button>
          </div>

          <select id="bgm-mood-select" class="filter-select" aria-label="依情緒分類篩選">
            <option value="all" ${this.filters.mood === 'all' ? 'selected' : ''}>全部情緒風格</option>
            ${moods.map((m) => `<option value="${escapeHtml(m)}" ${this.filters.mood === m ? 'selected' : ''}>${escapeHtml(m)}</option>`).join('')}
            <option value="程式氛圍" ${this.filters.mood === '程式氛圍' ? 'selected' : ''}>程式氛圍</option>
          </select>

          <div class="toolbar-meta">
            <span id="bgm-result-count"></span>
          </div>
        </div>
      </div>

      <div id="bgm-list-host"></div>
    `;

    // 綁定篩選事件
    this.container.querySelector('#bgm-search-input').addEventListener('input', (e) => {
      this.filters.query = e.target.value;
      this.renderLists();
    });

    this.container.querySelectorAll('[data-bgm-type]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.filters.type = btn.dataset.bgmType;
        this.container.querySelectorAll('[data-bgm-type]').forEach((b) => b.classList.toggle('is-active', b === btn));
        this.renderLists();
      });
    });

    this.container.querySelector('#bgm-mood-select').addEventListener('change', (e) => {
      this.filters.mood = e.target.value;
      this.renderLists();
    });

    // 綁定頂部純淨播放列事件
    this.container.querySelector('#bgm-deck-play-btn').addEventListener('click', () => {
      if (!this.activeItem) return;
      if (this.isPlaying) this.pausePlayback();
      else this.resumePlayback();
    });

    this.container.querySelector('#bgm-deck-stop-btn').addEventListener('click', () => {
      this.stopPlayback();
      this._syncPlayerBar();
      this._syncCardPlayButtons();
    });

    this.container.querySelector('#bgm-deck-loop-btn').addEventListener('click', (e) => {
      this.loop = !this.loop;
      e.currentTarget.classList.toggle('btn-star', this.loop);
      e.currentTarget.classList.toggle('is-active', this.loop);
      if (this.audioEl) this.audioEl.loop = this.loop;
    });

    this.container.querySelector('#bgm-deck-vol').addEventListener('input', (e) => {
      this.volume = clamp(Number(e.target.value), 0, 1);
      if (this.audioEl) this.audioEl.volume = this.volume;
      if (this.presetEngine) this.presetEngine.setVolume('master', this.volume);
    });

    this.container.querySelector('#bgm-deck-seek').addEventListener('input', (e) => {
      if (this.activeItem?.kind === 'track' && this.audioEl && Number.isFinite(this.audioEl.duration)) {
        const target = (Number(e.target.value) / 100) * this.audioEl.duration;
        this.audioEl.currentTime = clamp(target, 0, this.audioEl.duration);
        const curEl = this.container.querySelector('#bgm-deck-cur');
        if (curEl) curEl.textContent = formatSec(target);
      }
    });
  }

  renderLists() {
    const host = this.container.querySelector('#bgm-list-host');
    const tracks = this.getFilteredTracks();
    const presets = this.getFilteredPresets();
    const totalShown = tracks.length + presets.length;
    const countEl = this.container.querySelector('#bgm-result-count');
    if (countEl) {
      countEl.textContent = `顯示 ${totalShown} 首可用配樂`;
    }

    if (!totalShown) {
      host.innerHTML = `
        <div class="empty-state">
          <h2>找不到符合條件的 BGM</h2>
          <p>試著清除搜尋關鍵字或切換回「全部音源」。</p>
        </div>
      `;
      return;
    }

    const parts = [];

    if (tracks.length) {
      parts.push(`
        <section class="bgm-section">
          <div class="bgm-section-head">
            <h2>固定旋律共用曲庫</h2>
            <span>可於影片 <code>meta.json</code> 透過 <code>audio.bgm.track</code> 直接引用</span>
          </div>
          <div class="bgm-grid">
            ${tracks.map((t) => this._trackCardHtml(t)).join('')}
          </div>
        </section>
      `);
    }

    if (presets.length) {
      parts.push(`
        <section class="bgm-section">
          <div class="bgm-section-head">
            <h2>內建程式合成氛圍預設</h2>
            <span>零外檔即時和弦鋪底，透過 <code>audio.bgm.preset</code> 引用</span>
          </div>
          <div class="bgm-grid">
            ${presets.map((p) => this._presetCardHtml(p)).join('')}
          </div>
        </section>
      `);
    }

    host.innerHTML = parts.join('');

    // 綁定試聽與複製設定按鈕
    host.querySelectorAll('[data-play-track]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const id = btn.dataset.playTrack;
        const track = this.tracks.find((t) => t.id === id);
        if (track) this.togglePlayTrack(track);
      });
    });

    host.querySelectorAll('[data-play-preset]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const id = btn.dataset.playPreset;
        const preset = this.getPresetItems().find((p) => p.id === id);
        if (preset) this.togglePlayPreset(preset);
      });
    });

    host.querySelectorAll('[data-copy-bgm]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const raw = btn.dataset.copyBgm;
        this.app.copyText(raw, '已複製 meta.json BGM 引用設定');
      });
    });

    this._syncCardPlayButtons();
  }

  _trackCardHtml(t) {
    const isActive = this.activeItem?.kind === 'track' && this.activeItem?.id === t.id;
    const isPlayingThis = isActive && this.isPlaying;
    const snippet = JSON.stringify({ bgm: { track: t.id, volume: t.defaultVolume ?? 0.28 } }, null, 2);
    const metaBadges = [
      t.mood ? `<span class="bgm-pill is-accent">${escapeHtml(t.mood)}</span>` : '',
      t.bpm ? `<span class="bgm-pill">${t.bpm} BPM</span>` : '',
      t.key ? `<span class="bgm-pill">${escapeHtml(t.key)}</span>` : '',
      t.duration ? `<span class="bgm-pill">${formatDuration(t.duration)}</span>` : '',
      t.loopSeamless ? '<span class="bgm-pill is-good">無縫循環</span>' : '',
    ].filter(Boolean).join('');

    return `
      <article class="bgm-card ${isActive ? 'is-active' : ''}" data-bgm-card="track:${escapeHtml(t.id)}">
        <div class="bgm-card-top">
          <div>
            <h3 class="bgm-card-title">${escapeHtml(t.title)}</h3>
            <div class="bgm-card-id"><code>${escapeHtml(t.id)}</code></div>
          </div>
          <button type="button" class="btn btn-sm ${isPlayingThis ? 'btn-primary' : ''}" data-play-track="${escapeHtml(t.id)}">
            ${isPlayingThis ? '⏸ 暫停' : '▶ 試聽'}
          </button>
        </div>

        <div class="bgm-pill-row">${metaBadges}</div>
        <p class="bgm-card-desc">${escapeHtml(t.description || t.subtitle || '')}</p>

        ${t.instruments?.length ? `
          <div class="bgm-card-meta-line">
            <span class="bgm-meta-k">配器編制</span>
            <span class="bgm-meta-v">${escapeHtml(t.instruments.join(' · '))}</span>
          </div>
        ` : ''}

        ${t.recommendedFor ? `
          <div class="bgm-card-meta-line">
            <span class="bgm-meta-k">推薦題材</span>
            <span class="bgm-meta-v">${escapeHtml(t.recommendedFor)}</span>
          </div>
        ` : ''}

        <div class="bgm-card-footer">
          <div class="tag-list">
            ${(t.tags || []).slice(0, 4).map((tag) => `<span class="tag-chip">#${escapeHtml(tag)}</span>`).join('')}
          </div>
          <button type="button" class="btn btn-sm btn-ghost" data-copy-bgm="${escapeHtml(snippet)}">複製設定</button>
        </div>
      </article>
    `;
  }

  _presetCardHtml(p) {
    const isActive = this.activeItem?.kind === 'preset' && this.activeItem?.id === p.id;
    const isPlayingThis = isActive && this.isPlaying;
    return `
      <article class="bgm-card bgm-card-compact ${isActive ? 'is-active' : ''}" data-bgm-card="preset:${escapeHtml(p.id)}">
        <div class="bgm-card-top">
          <div>
            <h3 class="bgm-card-title">${escapeHtml(p.title)}</h3>
            <div class="bgm-card-id"><code>preset: "${escapeHtml(p.id)}"</code></div>
          </div>
          <button type="button" class="btn btn-sm ${isPlayingThis ? 'btn-primary' : ''}" data-play-preset="${escapeHtml(p.id)}">
            ${isPlayingThis ? '⏸ 暫停' : '▶ 試聽'}
          </button>
        </div>
        <div class="bgm-pill-row">
          <span class="bgm-pill">程式氛圍</span>
          <span class="bgm-pill">${escapeHtml(p.key)}</span>
        </div>
        <p class="bgm-card-desc">${escapeHtml(p.subtitle)}</p>
        <div class="bgm-card-footer">
          <div class="tag-list">
            ${p.tags.map((tag) => `<span class="tag-chip">#${escapeHtml(tag)}</span>`).join('')}
          </div>
          <button type="button" class="btn btn-sm btn-ghost" data-copy-bgm="${escapeHtml(p.metaSnippet)}">複製設定</button>
        </div>
      </article>
    `;
  }

  async togglePlayTrack(track) {
    if (this.activeItem?.kind === 'track' && this.activeItem?.id === track.id) {
      if (this.isPlaying) this.pausePlayback();
      else this.resumePlayback();
      return;
    }

    this.stopPlayback();
    this.activeItem = {
      kind: 'track',
      id: track.id,
      title: track.title,
      subtitle: `${track.mood || '原創配樂'}${track.bpm ? ` · ${track.bpm} BPM` : ''}${track.key ? ` · ${track.key}` : ''}`,
      badge: '固定旋律曲庫',
      duration: Number(track.duration) || 0,
    };

    if (!this.audioEl) {
      this.audioEl = new Audio();
      this.audioEl.preload = 'auto';
      this.audioEl.addEventListener('ended', () => {
        if (!this.loop) {
          this.isPlaying = false;
          this._syncPlayerBar();
          this._syncCardPlayButtons();
        }
      });
    }

    const rel = track.src ? `library/bgm/${track.src.replace(/^\//, '')}` : `library/bgm/tracks/${track.id}.mp3`;
    this.audioEl.src = `./${rel}`;
    this.audioEl.loop = this.loop;
    this.audioEl.volume = this.volume;
    this.audioEl.currentTime = 0;

    try {
      await this.audioEl.play();
      this.isPlaying = true;
    } catch {
      this.isPlaying = false;
    }

    this._syncPlayerBar();
    this._syncCardPlayButtons();
    this._startProgressLoop();
  }

  async togglePlayPreset(presetItem) {
    if (this.activeItem?.kind === 'preset' && this.activeItem?.id === presetItem.id) {
      if (this.isPlaying) this.pausePlayback();
      else this.resumePlayback();
      return;
    }

    this.stopPlayback();
    this.activeItem = {
      kind: 'preset',
      id: presetItem.id,
      title: presetItem.title,
      subtitle: presetItem.subtitle,
      badge: '內建程式氛圍',
      duration: presetItem.duration || 16,
    };

    if (!this.presetEngine) {
      this.presetEngine = new AudioEngine({ outputToSpeakers: true });
    }
    this.presetEngine.setVolume('master', this.volume);
    this.presetEngine.setVolume('bgm', 1.0);
    await this.presetEngine.configure({ bgm: { preset: presetItem.id, volume: 0.72 } }, '');
    await this.presetEngine.start(0, 1);
    this.presetStartPerf = performance.now();
    this.isPlaying = true;

    this._syncPlayerBar();
    this._syncCardPlayButtons();
    this._startProgressLoop();
  }

  pausePlayback() {
    this.isPlaying = false;
    if (this.activeItem?.kind === 'track' && this.audioEl) {
      this.audioEl.pause();
    } else if (this.activeItem?.kind === 'preset' && this.presetEngine) {
      this.presetEngine.stop();
    }
    this._syncPlayerBar();
    this._syncCardPlayButtons();
  }

  async resumePlayback() {
    if (!this.activeItem) return;
    if (this.activeItem.kind === 'track' && this.audioEl) {
      try {
        await this.audioEl.play();
        this.isPlaying = true;
      } catch {
        this.isPlaying = false;
      }
    } else if (this.activeItem.kind === 'preset' && this.presetEngine) {
      await this.presetEngine.start(0, 1);
      this.presetStartPerf = performance.now();
      this.isPlaying = true;
    }
    this._syncPlayerBar();
    this._syncCardPlayButtons();
    this._startProgressLoop();
  }

  stopPlayback() {
    this.isPlaying = false;
    if (this.progressRaf) {
      cancelAnimationFrame(this.progressRaf);
      this.progressRaf = null;
    }
    if (this.audioEl) {
      try {
        this.audioEl.pause();
        this.audioEl.currentTime = 0;
      } catch {}
    }
    if (this.presetEngine) {
      this.presetEngine.stop();
    }
  }

  _startProgressLoop() {
    if (this.progressRaf) cancelAnimationFrame(this.progressRaf);
    const tick = () => {
      if (!this.isPlaying || !this.activeItem) {
        this.progressRaf = null;
        return;
      }
      const curEl = this.container.querySelector('#bgm-deck-cur');
      const durEl = this.container.querySelector('#bgm-deck-dur');
      const seekEl = this.container.querySelector('#bgm-deck-seek');

      if (this.activeItem.kind === 'track' && this.audioEl) {
        const dur = Number.isFinite(this.audioEl.duration) && this.audioEl.duration > 0
          ? this.audioEl.duration
          : (this.activeItem.duration || 1);
        const cur = this.audioEl.currentTime || 0;
        if (curEl) curEl.textContent = formatSec(cur);
        if (durEl) durEl.textContent = formatSec(dur);
        if (seekEl) seekEl.value = String(clamp((cur / dur) * 100, 0, 100));
      } else if (this.activeItem.kind === 'preset') {
        const cycle = Math.max(4, this.activeItem.duration || 16);
        const elapsed = ((performance.now() - this.presetStartPerf) / 1000) % cycle;
        if (curEl) curEl.textContent = formatSec(elapsed);
        if (durEl) durEl.textContent = `${formatSec(cycle)} 循環`;
        if (seekEl) seekEl.value = String(clamp((elapsed / cycle) * 100, 0, 100));
      }
      this.progressRaf = requestAnimationFrame(tick);
    };
    this.progressRaf = requestAnimationFrame(tick);
  }

  _syncPlayerBar() {
    const playBtn = this.container.querySelector('#bgm-deck-play-btn');
    const stopBtn = this.container.querySelector('#bgm-deck-stop-btn');
    const titleEl = this.container.querySelector('#bgm-deck-title');
    const badgeEl = this.container.querySelector('#bgm-deck-badge');
    const subEl = this.container.querySelector('#bgm-deck-sub');
    const seekEl = this.container.querySelector('#bgm-deck-seek');
    const curEl = this.container.querySelector('#bgm-deck-cur');
    const durEl = this.container.querySelector('#bgm-deck-dur');
    if (!playBtn) return;

    if (!this.activeItem) {
      playBtn.disabled = true;
      playBtn.textContent = '▶ 試聽';
      stopBtn.disabled = true;
      titleEl.textContent = '尚未選擇曲目';
      badgeEl.classList.add('hidden');
      subEl.textContent = '點擊下方任一張曲目卡片的「試聽」即可純淨播放';
      seekEl.disabled = true;
      seekEl.value = '0';
      curEl.textContent = '0:00';
      durEl.textContent = '0:00';
      return;
    }

    playBtn.disabled = false;
    playBtn.textContent = this.isPlaying ? '⏸ 暫停' : '▶ 繼續';
    stopBtn.disabled = false;
    titleEl.textContent = this.activeItem.title;
    badgeEl.textContent = this.activeItem.badge;
    badgeEl.classList.remove('hidden');
    subEl.textContent = this.activeItem.subtitle;
    seekEl.disabled = this.activeItem.kind !== 'track';
    if (!this.isPlaying && this.activeItem.kind === 'track' && this.audioEl) {
      const dur = Number.isFinite(this.audioEl.duration) ? this.audioEl.duration : this.activeItem.duration;
      durEl.textContent = formatSec(dur);
    }
  }

  _syncCardPlayButtons() {
    this.container.querySelectorAll('[data-bgm-card]').forEach((card) => {
      const key = card.dataset.bgmCard;
      const isCur = this.activeItem && key === `${this.activeItem.kind}:${this.activeItem.id}`;
      card.classList.toggle('is-active', Boolean(isCur));
      const btn = card.querySelector('[data-play-track], [data-play-preset]');
      if (btn) {
        const playing = Boolean(isCur && this.isPlaying);
        btn.textContent = playing ? '⏸ 暫停' : '▶ 試聽';
        btn.classList.toggle('btn-primary', playing);
      }
    });
  }
}
