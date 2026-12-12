/**
 * CodeReel Studio 專業劇院播放器與檢視側欄
 * 完整支援：決定性時間軸渲染、進度條拖曳（Scrubbing）與分鏡章節標記、
 * 逐格預覽（Frame Stepping）、多段倍速、三軌音量混音、互動字幕與 .srt 下載、
 * Prompt 與原始碼檢視，以及瀏覽器端一鍵錄製匯出。
 */

import { fetchWithRetry, importVideoModule, preloadVideoAssets } from '../engine/assets.js?v=20261212-3';
import { AudioEngine, BGM_PRESETS, loadBgmCatalog, resolveBgmLabel } from '../engine/audio.js?v=20261212-7';
import { clamp, formatTimecode, resolveVideoDimensions } from '../engine/core.js';
import { exportVideoToFile, getSupportedExportFormat } from '../engine/exporter.js?v=20261212-7';
import { createRenderSession } from '../engine/render-session.js';
import { FONT_FAMILIES } from '../engine/components.js';
import { exportToSRT, getActiveSubtitle } from '../engine/subtitles.js';
import { StudyPanel } from './study.js?v=20261213-3';
import { mountScreening, screeningPath } from './screening.js?v=20261213-2';
import { getTheme } from '../engine/themes.js';

const STATUS_LABELS = {
  published: '已完成',
  draft: '草稿',
  archived: '封存',
};

const PREVIEW_LIMITS = [480, 640, 960, 1280];
const SPEEDS = [0.25, 0.5, 1, 1.25, 1.5, 2];

// 圖文版型第一次碰到某字級時，瀏覽器可能要搜尋中文備援字型。
// 在同一畫布的空閒時間逐一量字，不預繪下一鏡，也不等待網路字型。
function prepareMediaText(canvas, env, signal) {
  if (!canvas || !window.requestIdleCallback || !env.assets.imageCount || env.meta.renderer === 'three') return;
  const { display, sans, mono } = FONT_FAMILIES;
  const portrait = env.height > env.width;
  const title = portrait ? 60 : 66;
  // 只提示引擎準備 drawSplitMediaLayout 和 drawImageFrame 常用的幾種字級。
  const fonts = [
    `700 ${title}px ${display}`, `400 ${portrait ? 28 : 30}px ${sans}`,
    `500 ${portrait ? 26 : 27}px ${sans}`, `600 ${Math.round(title * .3)}px ${mono}`,
    `600 24px ${sans}`, `500 17px ${mono}`
  ];
  const ctx = canvas.getContext('2d');
  const sample = (env.meta.title || '圖文').slice(0, 6) + ' Aa';
  let idle;
  function prepare() {
    if (signal.aborted || !canvas.isConnected) return;
    ctx.save();
    try {
      ctx.font = fonts.shift();
      ctx.measureText(sample);
    } finally {
      ctx.restore();
    }
    if (fonts.length) idle = requestIdleCallback(prepare);
  }
  idle = requestIdleCallback(prepare);
  signal.addEventListener('abort', () => cancelIdleCallback(idle), { once: true });
}

function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export class PlayerController {
  constructor(container, app) {
    this.container = container;
    this.app = app;

    this.videoId = null;
    this.meta = null;
    this.videoModule = null;
    this.subtitles = [];
    this.chapters = [];
    this.audioCues = [];
    this.env = null;
    this.renderState = null;
    this.renderSession = null;
    this.mountController = null;
    this.theme = null;
    this.bgmCatalog = { tracks: [] };

    this.sourceFiles = { videoJs: '', metaJson: '' };
    this.activeTab = 'subtitles'; // 'subtitles' | 'chapters' | 'study' | 'info' | 'source'
    this.activeSourceFile = 'videoJs';

    this.audio = null;
    this.currentTime = 0;
    this.isPlaying = false;
    this.playbackRate = 1;
    this.loop = true;
    this.subtitleMode = 'auto'; // 'off' | 'auto' | 'cinema' | 'bold-card'

    this.rafId = null;
    this.backgroundTimer = null;
    this.resizeObserver = null;
    this.isDragging = false;
    this.wasPlayingBeforeDrag = false;
    this.lastActiveSubIndex = -2;
    this.lastActiveChapterIndex = -2;
    this.exportAbortController = null;
    this._mountToken = 0;

    this.isFullscreen = false;
    this.hudHideTimer = null;
    this.isPointerOverControls = false;
    this.lastPointerPos = { x: -1, y: -1 };

    this._onPlaybackTick = this._tick.bind(this);
    this._onVisibilityChange = () => {
      this._cancelTick();
      if (this.isPlaying) this._tick();
    };
    this._onKeyDown = this._handleKeyDown.bind(this);
    this._onDocClick = this._handleDocClick.bind(this);
    this._onFullscreenChange = this._handleFullscreenChange.bind(this);
  }

  async mount(videoId, { forceFresh = false, lab = false, params = new URLSearchParams() } = {}) {
    this.destroy();
    const token = ++this._mountToken;
    this.mountController = new AbortController();
    const { signal } = this.mountController;
    this.videoId = videoId;
    this.params = params;
    this.lab = lab;
    this.previewMode = 'auto';
    this.resumeAfterPreview = false;
    this.previewLevel = PREVIEW_LIMITS.length - 1;
    this.lastDrawTime = null;
    this.fastFrames = 0;
    this.slowFrames = 0;
    const baseMeta = lab ? { id: 'orbit', title: '星軌儀' } : this.app.videos.find((v) => v.id === videoId);
    if (!baseMeta) {
      this.container.innerHTML = `
        <div class="empty-state">
          <h2>找不到指定的影片（${escapeHtml(videoId)}）</h2>
          <p>該影片可能尚未註冊於 manifest.json，或連結已失效。</p>
          <button type="button" class="btn btn-primary" id="not-found-back-btn">返回片庫</button>
        </div>
      `;
      this.container.querySelector('#not-found-back-btn')?.addEventListener('click', () => this.app.navigateHome());
      return;
    }

    this.meta = baseMeta;
    const start = Number(params.get('t'));
    this.currentTime = Number.isFinite(start) ? clamp(start, 0, Number(baseMeta.duration) || 0) : 0;
    // 直接播放途徑須在 importVideoModule 與音訊引擎之前分流。
    if (baseMeta.screening?.src && params.get('watch') === '1') {
      mountScreening(this.container, this.app, baseMeta, this.currentTime, signal);
      return;
    }

    // 載入模組與音軌期間立即顯示友善進度畫面，避免長時間或異常時出現空白頁
    this.container.innerHTML = `
      <div class="empty-state">
        <h2>正在載入影片：${escapeHtml(baseMeta.title)}</h2>
        <p>正在預載畫布分鏡、素材與音軌，請稍候…</p>
        ${baseMeta.screening?.src ? `<a class="btn" href="${screeningPath(videoId, this.currentTime)}">直接播放 MP4</a>` : ''}
      </div>
    `;

    try {
      const basePath = lab ? './scripts/fixtures/orbit' : `./videos/${videoId}`;
      const baseCacheKey = this.app.getVideoCacheKey ? this.app.getVideoCacheKey(baseMeta) : '';
      const cacheKey = forceFresh ? `${baseCacheKey}-${Date.now()}` : baseCacheKey;

      // 並行載入完整 meta、video.js（含版本快取鍵與瞬斷重試）、字幕、原始碼文字與全站 BGM 曲庫清單
      const [fullMeta, mod, subs, rawVideoJs, rawMetaJson, bgmCatalog] = await Promise.all([
        fetchWithRetry(`${basePath}/meta.json`).then((r) => (r.ok ? r.json() : baseMeta)).catch(() => baseMeta),
        lab ? import(`../scripts/fixtures/orbit/video.js?v=${cacheKey}`) : importVideoModule(videoId, { cacheKey }),
        fetchWithRetry(`${basePath}/subtitles.json`).then((r) => (r.ok ? r.json() : [])).catch(() => []),
        fetchWithRetry(`${basePath}/video.js?v=${cacheKey}`).then((r) => (r.ok ? r.text() : '')).catch(() => ''),
        fetchWithRetry(`${basePath}/meta.json`).then((r) => (r.ok ? r.text() : JSON.stringify(baseMeta, null, 2))).catch(() => ''),
        loadBgmCatalog(),
      ]);
      if (token !== this._mountToken) return;

      this.meta = { ...baseMeta, ...fullMeta };
      this.videoModule = mod;
      this.subtitles = Array.isArray(subs) ? subs : [];
      this.chapters = Array.isArray(mod.chapters) ? mod.chapters : [];
      this.audioCues = Array.isArray(mod.audioCues) ? mod.audioCues : [];
      this.sourceFiles = { videoJs: rawVideoJs, metaJson: rawMetaJson };
      this.bgmCatalog = bgmCatalog || { tracks: [] };

      const dim = resolveVideoDimensions(this.meta);
      this.meta.width = dim.width;
      this.meta.height = dim.height;
      this.meta.aspectRatio = dim.aspectRatio;

      const assets = await preloadVideoAssets(this.meta, mod, basePath);
      if (token !== this._mountToken) return;
      if (assets.errors.length) {
        console.error(`影片素材載入異常 (${videoId}):`, assets.errors);
      }

      const env = {
        width: dim.width,
        height: dim.height,
        fps: this.meta.fps || 60,
        duration: Number(this.meta.duration) || 10,
        meta: this.meta,
        baseUrl: basePath,
        assets,
        subtitles: this.subtitles,
      };
      this.theme = getTheme(this.meta.theme);
      if (this.meta.renderer === 'three' && params.get('quality') === 'high') this.previewMode = 'high';
      const quality = this.previewMode === 'high' ? 'high' : 'preview';
      const session = await createRenderSession(mod, env, { signal, quality });
      if (token !== this._mountToken) {
        session.dispose();
        return;
      }
      this.renderSession = session;
      if (lab) {
        this.previousTab = this.activeTab;
        this.activeTab = 'chapters';
      }
      this.env = session.env;
      this.renderState = session.state;
      this.currentTime = Number.isFinite(start) ? clamp(start, 0, this.env.duration) : 0;
      this.isPlaying = false;
      this.study = new StudyPanel(this, params);
      if (params.get('tab') === 'study') this.activeTab = 'study';

      const audio = new AudioEngine({ outputToSpeakers: true });
      this.audio = audio;
      audio.setVoiceSegments(this.subtitles);
      await audio.configure(this.meta.audio || {}, basePath, signal);
      if (token !== this._mountToken) {
        audio.destroy();
        return;
      }

      this.renderLayout();
      this.bindEvents();
      this._setupCanvasSizing();
      this._syncReadout();
      this._syncPlayStateUI();
      this._syncFullscreenUI();
      this._syncBgmOverrideUI();
      this.ready = true;
      this._exposeQaHook();
      prepareMediaText(this.container.querySelector('#player-canvas'), this.env, signal);
    } catch (err) {
      if (token !== this._mountToken) return;
      this._showRenderError(err, baseMeta.title);
    }
  }

  _showRenderError(err, title) {
    const { videoId, lab } = this;
    this.destroy();
    console.error(`影片載入失敗 (${videoId}):`, err);
    const detail = err?.message ? String(err.message) : String(err || '未知錯誤');
    this.container.innerHTML = `
      <div class="empty-state">
        <h2>影片載入失敗（${escapeHtml(title)}）</h2>
        <p>請檢查裝置支援與網路連線後重試。</p>
        <p style="font-family: var(--font-mono); font-size: 12px; opacity: 0.75; word-break: break-all;">${escapeHtml(detail)}</p>
        <div style="display: flex; gap: 10px; justify-content: center; flex-wrap: wrap; margin-top: 8px;">
          ${this.meta?.screening?.src ? `<a class="btn btn-primary" id="screening-fallback" href="${screeningPath(videoId, this.currentTime)}">流暢播放 MP4</a>` : ''}
          <button type="button" class="btn ${this.meta?.screening?.src ? '' : 'btn-primary'}" id="player-retry-btn">強制重新載入</button>
          <button type="button" class="btn" id="player-error-back-btn">返回片庫</button>
        </div>
      </div>
    `;
    this.container.querySelector('#player-retry-btn')?.addEventListener('click', () => {
      this.mount(videoId, { forceFresh: true, lab, params: this.params });
    });
    this.container.querySelector('#player-error-back-btn')?.addEventListener('click', () => this.app.navigateHome());
  }

  destroy() {
    this._mountToken++;
    this.ready = false;
    this.study?.leave(true);
    this.study = this.studySource = null;
    if (this.activeSourceFile === 'shot') this.activeSourceFile = 'videoJs';
    if (this.activeTab === 'study') this.activeTab = 'subtitles';
    if (this.previousTab) {
      this.activeTab = this.previousTab;
      this.previousTab = null;
    }
    this.mountController?.abort();
    this.mountController = null;
    this.renderSession = null;
    this.resizeCanvas = null;
    this.renderState = null;
    this.env = null;
    this.videoModule = null;
    this._cancelTick();
    document.removeEventListener('visibilitychange', this._onVisibilityChange);
    if (this.resizeObserver) {
      this.resizeObserver.disconnect();
      this.resizeObserver = null;
    }
    if (this.exportAbortController) {
      this.exportAbortController.abort();
      this.exportAbortController = null;
    }
    document.querySelector('#export-modal')?.classList.add('hidden');
    this._clearHudHideTimer();
    this.isFullscreen = false;
    this.isPointerOverControls = false;
    this.audio?.destroy();
    this.audio = null;
    this.isPlaying = false;
    window.removeEventListener('keydown', this._onKeyDown);
    document.removeEventListener('click', this._onDocClick);
    document.removeEventListener('fullscreenchange', this._onFullscreenChange);
    document.removeEventListener('webkitfullscreenchange', this._onFullscreenChange);
    delete window.__CODEREEL_PLAYER__;
  }

  _exposeQaHook() {
    window.__CODEREEL_PLAYER__ = {
      seek: (t) => this.seek(t),
      stepFrame: (delta) => this.stepFrame(delta),
      play: () => this.play(),
      pause: () => this.pause(),
      setSpeed: (s) => this.setSpeed(s),
      setTab: (tab) => this.switchTab(tab),
      applyBgmSelection: (val) => this._applyBgmSelectValue(val),
      restoreOriginalBgm: () => this._restoreOriginalBgm(),
      getState: () => ({
        videoId: this.videoId,
        target: { ...this.env.target },
        currentTime: this.currentTime,
        duration: this.env.duration,
        fps: this.env.fps,
        frame: Math.round(this.currentTime * this.env.fps),
        isPlaying: this.isPlaying,
        playbackRate: this.playbackRate,
        audioPlaybackRate: this.audio?.playbackRate ?? 1,
        isFullscreen: this.isFullscreen,
        chaptersCount: this.chapters.length,
        subtitlesCount: this.subtitles.length,
        audioCuesCount: this.audioCues.length,
        imageAssetsCount: this.env?.assets?.imageCount ?? 0,
        dataAssetsCount: this.env?.assets?.dataCount ?? 0,
        assetErrors: this.env?.assets?.errors ?? [],
        bgmOverridden: this.audio?.isBgmOverridden() ?? false,
        originalBgm: this.audio?.getOriginalBgmConfig() ?? null,
        activeBgm: this.audio?.getActiveBgmConfig() ?? null,
      }),
    };
  }

  renderLayout() {
    const status = this.app.getEffectiveStatus(this.meta);
    const fav = this.app.isFavorite(this.meta.id);
    const isPortrait = this.env.height > this.env.width;

    this.container.innerHTML = `
      <div class="player-topbar">
        <div class="player-topbar-left">
          <button type="button" class="btn" id="back-to-gallery-btn" aria-label="返回片庫" title="返回片庫">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M15 18l-6-6 6-6"></path></svg>
            <span>返回片庫</span>
          </button>
          <div class="player-title-group">
            <h1>${escapeHtml(this.meta.title)}</h1>
            <div class="player-title-meta">
              <span class="status-badge status-${escapeHtml(status)}" id="player-status-badge">${this.lab ? '校準' : STATUS_LABELS[status] || status}</span>
              <span>${escapeHtml(this.meta.aspectRatio)} · ${this.env.width}×${this.env.height} · ${this.env.fps}fps</span>
              <span>${escapeHtml(this.meta.category || '未分類')}</span>
              ${this.meta.hasVoiceover ? '<span>🎙 人聲旁白</span>' : ''}
              ${this.meta.renderer === 'three' ? '<span id="layer-size"></span>' : ''}
            </div>
          </div>
        </div>

        <div class="player-topbar-right">
          ${this.meta.screening?.src ? `<button type="button" class="btn screening-shortcut" id="screening-btn" title="從目前時間直接播放已算好的 MP4"><span aria-hidden="true">▶</span> 流暢播放</button>` : ''}
          ${this.meta.renderer === 'three' ? `
            <select class="filter-select" id="preview-mode" aria-label="3D 預覽品質" title="只調整 3D 預覽，不影響匯出">
              <option value="auto">自動預覽</option>
              <option value="lite">輕量預覽</option>
              <option value="high" ${this.previewMode === 'high' ? 'selected' : ''}>原生檢視</option>
            </select>
          ` : ''}
          <button type="button" class="btn btn-star ${this.lab ? 'hidden' : ''} ${fav ? 'is-active' : ''}" id="player-fav-btn" aria-pressed="${fav}">
            <span>${fav ? '★ 已收藏' : '☆ 收藏'}</span>
          </button>
          <button type="button" class="btn" id="player-share-btn">複製連結</button>
          <button type="button" class="btn btn-primary" id="open-export-btn">
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"></path><polyline points="7 10 12 15 17 10"></polyline><line x1="12" y1="15" x2="12" y2="3"></line></svg>
            <span>匯出影片</span>
          </button>
        </div>
      </div>

      <div class="player-workspace">
        <!-- 左側：放映舞台與精準控制列 -->
        <div class="stage-column">
          <div class="stage-viewport" id="stage-viewport">
            <div class="theater-frame ${isPortrait ? 'is-portrait' : ''}" id="theater-frame" style="--video-ratio:${this.env.width / this.env.height}">
              <canvas class="player-canvas" id="player-canvas" aria-label="影片播放畫布"></canvas>
              <div class="stage-play-overlay is-visible" id="stage-play-overlay">
                <div class="stage-play-circle">
                  <svg width="26" height="26" viewBox="0 0 24 24" fill="currentColor"><polygon points="7 4 20 12 7 20 7 4"></polygon></svg>
                </div>
              </div>
            </div>

            <div class="transport-deck" id="transport-deck">
              <div class="scrubber-wrap" id="scrubber-wrap" role="slider" aria-label="影片時間軸" aria-valuemin="0" aria-valuemax="${this.env.duration}" aria-valuenow="0" tabindex="0">
                <div class="scrubber-tooltip hidden" id="scrubber-tooltip"></div>
                <div class="scrubber-track" id="scrubber-track">
                  <div class="scrubber-fill" id="scrubber-fill"></div>
                  <div class="scrubber-chapters" id="scrubber-chapters">
                    ${this.chapters.slice(1).map((ch) => {
                      const leftPct = clamp(ch.start / this.env.duration, 0, 1) * 100;
                      return `<span class="scrubber-chapter-divider" style="left:${leftPct.toFixed(3)}%"></span>`;
                    }).join('')}
                  </div>
                  <div class="scrubber-thumb" id="scrubber-thumb"></div>
                </div>
                <div class="chapter-bar-label">
                  <span class="active-chapter-name" id="active-chapter-label">${escapeHtml(this.chapters[0]?.title || '主時間軸')}</span>
                  <span>${this.chapters.length ? `共 ${this.chapters.length} 個分鏡 · ` : ''}${this.audioCues.length} 個音效點</span>
                </div>
              </div>

              <div class="transport-controls">
                <div class="transport-left">
                  <button type="button" class="btn btn-primary btn-sm" id="play-pause-btn" title="播放 / 暫停 (Space)">
                    <span id="play-pause-label">▶ 播放</span>
                  </button>
                  <button type="button" class="btn btn-icon" id="prev-frame-btn" title="上一格 (←)">
                    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polygon points="19 20 9 12 19 4 19 20"></polygon><line x1="5" y1="19" x2="5" y2="5"></line></svg>
                  </button>
                  <button type="button" class="btn btn-icon" id="next-frame-btn" title="下一格 (→)">
                    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polygon points="5 4 15 12 5 20 5 4"></polygon><line x1="19" y1="5" x2="19" y2="19"></line></svg>
                  </button>
                  <div class="timecode-readout" id="timecode-readout">
                    <span id="timecode-text">00:00.00 / ${formatTimecode(this.env.duration, this.env.fps).text}</span>
                    <span class="timecode-frame" id="frame-text">F0 / ${Math.round(this.env.duration * this.env.fps)}</span>
                  </div>
                </div>

                <div class="transport-right">
                  <select id="speed-select" class="speed-select" title="播放倍速" aria-label="播放倍速">
                    ${SPEEDS.map((sp) => `<option value="${sp}" ${sp === this.playbackRate ? 'selected' : ''}>${sp}x</option>`).join('')}
                  </select>

                  <select id="subtitle-mode-select" class="sub-style-select" title="字幕顯示樣式 (C)" aria-label="字幕顯示樣式">
                    <option value="auto" selected>字幕：自動</option>
                    <option value="cinema">字幕：電影底條</option>
                    <option value="bold-card">字幕：短影音字卡</option>
                    <option value="off">字幕：關閉</option>
                  </select>

                  <button type="button" class="btn btn-sm ${this.loop ? 'btn-star is-active' : ''}" id="loop-toggle-btn" aria-pressed="${this.loop}" title="循環播放">循環</button>

                  <div class="mixer-anchor">
                    <button type="button" class="btn btn-sm" id="mixer-toggle-btn" aria-controls="mixer-popover" aria-expanded="false" title="三軌音量、BGM 即時試配與靜音 (M)">音量 / BGM</button>
                    <div class="mixer-popover hidden" id="mixer-popover" role="region" aria-labelledby="mixer-title">
                      <div class="mixer-panel-head">
                        <strong id="mixer-title">混音器</strong>
                        <button type="button" class="btn btn-sm" id="mixer-close-btn" aria-label="關閉混音器">關閉</button>
                      </div>
                      <div class="mixer-row">
                        <div class="mixer-row-head"><label for="vol-master">總音量</label><span id="vol-master-val">90%</span></div>
                        <input type="range" id="vol-master" min="0" max="1" step="0.05" value="0.9">
                      </div>
                      <div class="mixer-row">
                        <div class="mixer-row-head"><label for="vol-sfx">程式音效 (SFX)</label><span id="vol-sfx-val">85%</span></div>
                        <input type="range" id="vol-sfx" min="0" max="1" step="0.05" value="0.85">
                      </div>
                      <div class="mixer-row">
                        <div class="mixer-row-head"><label for="vol-bgm">背景音樂 (BGM)</label><span id="vol-bgm-val">35%</span></div>
                        <input type="range" id="vol-bgm" min="0" max="1" step="0.05" value="0.35">
                      </div>
                      <div class="mixer-row">
                        <div class="mixer-row-head"><label for="vol-voice">人聲旁白 ${this.audio.hasVoiceover() ? '' : (this.meta.hasVoiceover ? '(載入失敗)' : '(無音軌)')}</label><span id="vol-voice-val">100%</span></div>
                        <input type="range" id="vol-voice" min="0" max="1" step="0.05" value="1" ${this.audio.hasVoiceover() ? '' : 'disabled'}>
                      </div>

                      <div class="mixer-divider"></div>

                      <div class="mixer-bgm-box">
                        <div class="mixer-bgm-head">
                          <span>即時試配 BGM（不改原片）</span>
                          <span class="mixer-override-badge hidden" id="bgm-override-badge">試配中</span>
                        </div>
                        <select id="player-bgm-select" class="mixer-bgm-select" aria-label="即時切換試配背景音樂">
                          <option value="__original__" selected>原片設定（${escapeHtml(resolveBgmLabel(this.audio.getOriginalBgmConfig(), this.bgmCatalog))}）</option>
                          <option value="preset:none">暫時關閉背景音（無 BGM）</option>
                          ${(this.bgmCatalog?.tracks || []).length ? `
                            <optgroup label="固定旋律共用曲庫">
                              ${(this.bgmCatalog.tracks || []).map((tr) =>
                                `<option value="track:${escapeHtml(tr.id)}">${escapeHtml(tr.title)} · ${escapeHtml(tr.mood || '原創')}${tr.bpm ? ` (${tr.bpm} BPM)` : ''}</option>`
                              ).join('')}
                            </optgroup>
                          ` : ''}
                          <optgroup label="內建程式合成氛圍">
                            ${Object.entries(BGM_PRESETS)
                              .filter(([key]) => key !== 'none')
                              .map(([key, info]) => `<option value="preset:${escapeHtml(key)}">${escapeHtml(info.label)} (${escapeHtml(key)})</option>`)
                              .join('')}
                          </optgroup>
                        </select>
                        <div class="mixer-bgm-actions">
                          <button type="button" class="btn btn-sm" id="restore-original-bgm-btn" disabled title="還原回本影片生成時的原始 BGM 與音量">↩ 還原原片</button>
                          <button type="button" class="btn btn-sm" id="mute-toggle-btn">靜音 (M)</button>
                        </div>
                      </div>
                    </div>
                  </div>

                  <button type="button" class="btn btn-icon fullscreen-toggle-btn" id="fullscreen-btn" title="全螢幕 (F)" aria-label="切換全螢幕">
                    <svg class="icon-fs-enter" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="15 3 21 3 21 9"></polyline><polyline points="9 21 3 21 3 15"></polyline><line x1="21" y1="3" x2="14" y2="10"></line><line x1="3" y1="21" x2="10" y2="14"></line></svg>
                    <svg class="icon-fs-exit" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="4 14 10 14 10 20"></polyline><polyline points="20 10 14 10 14 4"></polyline><line x1="14" y1="10" x2="21" y2="3"></line><line x1="3" y1="21" x2="10" y2="14"></line></svg>
                    <span class="fullscreen-btn-label">退出全螢幕</span>
                  </button>
                </div>
              </div>
            </div>
          </div>

          <div class="shortcut-hint">
            <span><kbd>Space</kbd>播放/暫停</span>
            <span><kbd>←</kbd><kbd>→</kbd>逐格預覽</span>
            <span><kbd>Shift</kbd>+<kbd>←/→</kbd>跳轉 1 秒</span>
            <span><kbd>C</kbd>切換字幕</span>
            <span><kbd>F</kbd>全螢幕</span>
          </div>
        </div>

        <!-- 右側檢視與同步幕後 -->
        <aside class="inspector-panel" aria-label="影片檢視面板">
          <div class="inspector-tabs" role="tablist">
            <button type="button" class="inspector-tab is-active" data-tab="subtitles" role="tab" aria-selected="true" id="tab-subtitles">字幕</button>
            <button type="button" class="inspector-tab" data-tab="chapters" role="tab" aria-selected="false" id="tab-chapters">分鏡</button>
            <button type="button" class="inspector-tab" data-tab="study" role="tab" aria-selected="false" id="tab-study" aria-label="幕後製作">幕後</button>
            <button type="button" class="inspector-tab" data-tab="info" role="tab" aria-selected="false" id="tab-info">創作資訊</button>
            <button type="button" class="inspector-tab" data-tab="source" role="tab" aria-selected="false" id="tab-source">原始碼</button>
          </div>
          <div class="inspector-body" id="inspector-body"></div>
        </aside>
      </div>
    `;

    this.switchTab(this.activeTab);
  }

  bindEvents() {
    const q = (sel) => this.container.querySelector(sel);

    q('#back-to-gallery-btn').addEventListener('click', () => this.app.navigateHome());
    q('#screening-btn')?.addEventListener('click', () => {
      location.hash = screeningPath(this.videoId, this.currentTime);
    });
    q('#player-fav-btn').addEventListener('click', () => {
      const active = this.app.toggleFavorite(this.meta.id);
      const btn = q('#player-fav-btn');
      btn.classList.toggle('is-active', active);
      btn.setAttribute('aria-pressed', String(active));
      btn.innerHTML = `<span>${active ? '★ 已收藏' : '☆ 收藏'}</span>`;
    });

    q('#player-share-btn').addEventListener('click', () => {
      const base = location.href.split('#')[0] + location.hash.split('?')[0];
      this.app.copyText(this.activeTab === 'study' ? this.study.link() : (this.params?.has('tab') ? base : location.href),
        '已複製影片分享連結');
    });

    q('#preview-mode')?.addEventListener('change', e => this.changePreviewMode(e.target));

    q('#open-export-btn').addEventListener('click', () => this.openExportModal());

    // 畫布點擊播放/暫停
    const canvas = q('#player-canvas');
    this.study.bindCanvas(canvas);
    canvas.addEventListener('click', () => {
      if (!canvas.classList.contains('study-split')) this.togglePlay();
    });
    q('#play-pause-btn').addEventListener('click', () => this.togglePlay());
    q('#prev-frame-btn').addEventListener('click', () => this.stepFrame(-1));
    q('#next-frame-btn').addEventListener('click', () => this.stepFrame(1));

    const speedSel = q('#speed-select');
    const subSel = q('#subtitle-mode-select');
    speedSel.addEventListener('change', (e) => {
      this.setSpeed(Number(e.target.value));
      this._scheduleHudAutoHide();
    });
    subSel.addEventListener('change', (e) => {
      this.subtitleMode = e.target.value;
      this.renderFrame(this.currentTime);
      this._scheduleHudAutoHide();
    });
    [speedSel, subSel].forEach((sel) => {
      sel.addEventListener('focus', () => this._clearHudHideTimer());
      sel.addEventListener('blur', () => this._scheduleHudAutoHide());
    });

    q('#loop-toggle-btn').addEventListener('click', (e) => {
      this.loop = !this.loop;
      e.currentTarget.setAttribute('aria-pressed', String(this.loop));
      e.currentTarget.classList.toggle('btn-star', this.loop);
      e.currentTarget.classList.toggle('is-active', this.loop);
    });

    // 三軌音量與即時試配 BGM 浮層
    q('#mixer-toggle-btn').addEventListener('click', () => {
      this._setMixerOpen(q('#mixer-popover').classList.contains('hidden'));
    });
    q('#mixer-close-btn').addEventListener('click', () => this._setMixerOpen(false, true));

    const bindVol = (id, track, valId) => {
      const slider = q(id);
      const label = q(valId);
      slider.addEventListener('input', () => {
        const val = Number(slider.value);
        this.audio.setVolume(track, val);
        label.textContent = `${Math.round(val * 100)}%`;
      });
    };
    bindVol('#vol-master', 'master', '#vol-master-val');
    bindVol('#vol-sfx', 'sfx', '#vol-sfx-val');
    bindVol('#vol-bgm', 'bgm', '#vol-bgm-val');
    bindVol('#vol-voice', 'voice', '#vol-voice-val');

    const bgmSel = q('#player-bgm-select');
    bgmSel.addEventListener('change', async (e) => {
      await this._applyBgmSelectValue(e.target.value);
    });
    bgmSel.addEventListener('focus', () => this._clearHudHideTimer());
    bgmSel.addEventListener('blur', () => this._scheduleHudAutoHide());

    q('#restore-original-bgm-btn').addEventListener('click', async () => {
      await this._restoreOriginalBgm();
    });

    q('#mute-toggle-btn').addEventListener('click', () => this.toggleMute());
    q('#fullscreen-btn').addEventListener('click', () => this.toggleFullscreen());

    // 全螢幕滑鼠／觸控喚醒控制列與自動隱藏
    const viewport = q('#stage-viewport');
    const transportDeck = q('#transport-deck');
    viewport.addEventListener('pointermove', (e) => {
      if (!this.isFullscreen) return;
      if (e.clientX === this.lastPointerPos.x && e.clientY === this.lastPointerPos.y) return;
      this.lastPointerPos = { x: e.clientX, y: e.clientY };
      this._showFullscreenHud();
    });
    viewport.addEventListener('pointerdown', () => {
      if (this.isFullscreen) this._showFullscreenHud();
    });
    transportDeck.addEventListener('pointerenter', () => {
      this.isPointerOverControls = true;
      if (this.isFullscreen) {
        this._clearHudHideTimer();
        viewport.classList.add('is-hud-visible');
      }
    });
    transportDeck.addEventListener('pointerleave', () => {
      this.isPointerOverControls = false;
      if (this.isFullscreen) this._scheduleHudAutoHide();
    });

    // Scrubbing 進度條拖曳 + 章節懸停預覽
    const scrubber = q('#scrubber-wrap');
    const tooltip = q('#scrubber-tooltip');

    const timeFromClientX = (clientX) => {
      const rect = q('#scrubber-track').getBoundingClientRect();
      const ratio = clamp((clientX - rect.left) / Math.max(1, rect.width), 0, 1);
      return { ratio, time: ratio * this.env.duration };
    };

    const updateTooltip = (clientX) => {
      const { ratio, time } = timeFromClientX(clientX);
      const ch = this._getChapterAt(time);
      const tc = formatTimecode(time, this.env.fps).text;
      tooltip.innerHTML = `<span class="tt-time">${tc}</span>${ch ? escapeHtml(ch.title) : ''}`;
      tooltip.style.setProperty('--seek-position', `${clamp(ratio * 100, 6, 94)}%`);
      tooltip.classList.remove('hidden');
    };

    scrubber.addEventListener('pointerdown', (e) => {
      scrubber.setPointerCapture(e.pointerId);
      this.isDragging = true;
      scrubber.classList.add('is-dragging');
      this._clearHudHideTimer();
      this.wasPlayingBeforeDrag = this.isPlaying;
      if (this.isPlaying) this.pause();
      const { time } = timeFromClientX(e.clientX);
      this.seek(time);
      updateTooltip(e.clientX);
    });

    scrubber.addEventListener('pointermove', (e) => {
      updateTooltip(e.clientX);
      if (!this.isDragging) return;
      const { time } = timeFromClientX(e.clientX);
      this.seek(time);
    });

    const endDrag = (e) => {
      if (!this.isDragging) return;
      this.isDragging = false;
      scrubber.classList.remove('is-dragging');
      if (e.pointerType !== 'mouse') tooltip.classList.add('hidden');
      if (this.wasPlayingBeforeDrag) this.play();
      this._scheduleHudAutoHide();
    };
    scrubber.addEventListener('pointerup', endDrag);
    scrubber.addEventListener('pointercancel', endDrag);
    scrubber.addEventListener('pointerleave', () => {
      if (!this.isDragging) tooltip.classList.add('hidden');
    });

    // 右側分頁切換
    this.container.querySelectorAll('.inspector-tab').forEach((tabBtn) => {
      tabBtn.addEventListener('click', () => this.switchTab(tabBtn.dataset.tab));
    });

    document.addEventListener('visibilitychange', this._onVisibilityChange);
    window.addEventListener('keydown', this._onKeyDown);
    document.addEventListener('click', this._onDocClick);
    document.addEventListener('fullscreenchange', this._onFullscreenChange);
    document.addEventListener('webkitfullscreenchange', this._onFullscreenChange);
  }

  _handleDocClick(e) {
    const mixerPop = this.container.querySelector('#mixer-popover');
    if (mixerPop && !mixerPop.classList.contains('hidden') && !e.target.closest('.mixer-anchor')) {
      this._setMixerOpen(false);
    }
  }

  _setMixerOpen(open, restoreFocus = false) {
    const button = this.container.querySelector('#mixer-toggle-btn');
    this.container.querySelector('#mixer-popover').classList.toggle('hidden', !open);
    button.setAttribute('aria-expanded', String(open));
    if (open) {
      this._clearHudHideTimer();
      this.container.querySelector('#mixer-close-btn').focus({ preventScroll: true });
    } else {
      if (restoreFocus) button.focus({ preventScroll: true });
      this._scheduleHudAutoHide();
    }
  }

  _handleKeyDown(e) {
    if (e.key === 'Escape' && this.container.querySelector('#mixer-toggle-btn')?.getAttribute('aria-expanded') === 'true') {
      e.preventDefault();
      this._setMixerOpen(false, true);
      return;
    }
    if (['INPUT', 'TEXTAREA', 'SELECT'].includes(document.activeElement?.tagName)) return;
    if (!document.querySelector('#export-modal')?.classList.contains('hidden')) return;
    if (!document.querySelector('#prompt-modal')?.classList.contains('hidden')) return;

    if (e.code === 'Space' && document.activeElement?.tagName !== 'BUTTON') {
      e.preventDefault();
      this.togglePlay();
      if (this.isFullscreen) this._showFullscreenHud();
    } else if (e.code === 'ArrowLeft') {
      e.preventDefault();
      if (e.shiftKey) this.seek(this.currentTime - 1);
      else this.stepFrame(-1);
      if (this.isFullscreen) this._showFullscreenHud();
    } else if (e.code === 'ArrowRight') {
      e.preventDefault();
      if (e.shiftKey) this.seek(this.currentTime + 1);
      else this.stepFrame(1);
      if (this.isFullscreen) this._showFullscreenHud();
    } else if (e.key === 'f' || e.key === 'F') {
      e.preventDefault();
      this.toggleFullscreen();
    } else if (e.key === 'm' || e.key === 'M') {
      e.preventDefault();
      this.toggleMute();
      if (this.isFullscreen) this._showFullscreenHud();
    } else if (e.key === 'c' || e.key === 'C') {
      e.preventDefault();
      const sel = this.container.querySelector('#subtitle-mode-select');
      this.subtitleMode = this.subtitleMode === 'off' ? 'auto' : 'off';
      if (sel) sel.value = this.subtitleMode;
      this.renderFrame(this.currentTime);
      if (this.isFullscreen) this._showFullscreenHud();
    }
  }

  async changePreviewMode(select) {
    if (select.disabled || !this.renderSession) return;
    const mode = select.value;
    const quality = mode === 'high' ? 'high' : 'preview';
    const old = this.renderSession;
    const rebuild = this.meta.rebuildPreviewOnQualityChange && quality !== old.env.target.quality;
    if (!rebuild) return this._applyPreviewMode(mode, quality);

    // 有些模型在 setup 時已決定面數。沿用時間、素材和音軌，成功後才釋放舊場景。
    const { signal } = this.mountController;
    const choice = select.selectedOptions[0];
    const label = choice.textContent;
    select.disabled = true;
    choice.textContent = '載入模型中…';
    this.resumeAfterPreview = this.isPlaying;
    this.pause();
    let next;
    try {
      next = await createRenderSession(this.videoModule, old.env, { signal, quality });
    } catch (error) {
      if (signal.aborted) return;
      select.value = this.previewMode;
      this.app.showToast('模型載入失敗，已保留原畫質。' + error.message);
    } finally {
      choice.textContent = label;
      select.disabled = false;
    }
    if (signal.aborted || this.renderSession !== old) {
      next?.dispose();
      return;
    }
    if (next) {
      // 載入期間觀眾仍可換分頁或改變分層。
      next.env.study = old.env.study;
      this.renderSession = next;
      this.env = next.env;
      this.renderState = next.state;
      old.dispose();
      this._applyPreviewMode(mode, quality);
    }
    if (this.resumeAfterPreview && this.currentTime < this.env.duration) this.play();
  }

  _applyPreviewMode(mode, quality) {
    this.previewMode = mode;
    this.env.target.quality = quality;
    this.env.target.previewLimit = mode === 'lite' ? 480 : PREVIEW_LIMITS[this.previewLevel];
    this.lastDrawTime = null;
    this.slowFrames = this.fastFrames = 0;
    this.resizeCanvas();
  }

  _setupCanvasSizing() {
    const frame = this.container.querySelector('#theater-frame');
    const canvas = this.container.querySelector('#player-canvas');
    if (!frame || !canvas) return;

    const resize = () => {
      if (!this.renderSession || !canvas.isConnected) return;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const scale = Math.min(frame.clientWidth / this.env.width, frame.clientHeight / this.env.height);
      if (scale <= 0) return;
      const cssW = this.env.width * scale;
      const cssH = this.env.height * scale;
      canvas.style.width = `${cssW}px`;
      canvas.style.height = `${cssH}px`;

      // 上限鎖定邏輯解析度以維持 60fps 流暢度
      const native = this.previewMode === 'high';
      const bufW = native ? this.env.width : Math.min(this.env.width, Math.round(cssW * dpr));
      const bufH = native ? this.env.height : Math.min(this.env.height, Math.round(cssH * dpr));
      if (canvas.width !== bufW || canvas.height !== bufH) {
        canvas.width = bufW;
        canvas.height = bufH;
      }
      this.renderFrame(this.currentTime);
    };

    this.resizeCanvas = resize;
    this.resizeObserver = new ResizeObserver(resize);
    this.resizeObserver.observe(frame);
    resize();
  }

  renderFrame(t) {
    const canvas = this.container.querySelector('#player-canvas');
    if (!canvas || !this.renderSession) return;
    const session = this.renderSession;
    try {
      // 機位圖下方是座標和圖例，該模式的字幕移到幕後側欄。
      const cameraView = session.env.study?.mode === 'camera';
      session.paint(canvas.getContext('2d'), t, cameraView ? 'off' : this.subtitleMode);
      if (cameraView) this.study.showCaption(this.subtitleMode === 'off' ? null : getActiveSubtitle(this.subtitles, t));
    } catch (err) {
      // 當格結束再拆除劇院，避免中斷原本的時間軸或切換到另一部影片。
      if (!this.ready) throw err;
      queueMicrotask(() => {
        if (session === this.renderSession) this._showRenderError(err, this.meta.title);
      });
      return;
    }
    const { layerWidth, layerHeight } = this.env.target;
    if (layerWidth) {
      const size = this.container.querySelector('#layer-size');
      const label = `3D · ${layerWidth}×${layerHeight}`;
      if (size && size.textContent !== label) size.textContent = label;
    }
  }

  // 只調整播放中的 3D 內部尺寸。連續慢幀先降一級，穩定後才逐步恢復。
  _adaptPreview(now) {
    const elapsed = this.lastDrawTime === null ? 0 : now - this.lastDrawTime;
    this.lastDrawTime = now;
    this.slowFrames = elapsed > 1000 / 24 ? this.slowFrames + 1 : 0;
    this.fastFrames = elapsed > 0 && elapsed < 22 ? this.fastFrames + 1 : 0;
    if (this.slowFrames >= 4 || this.fastFrames >= 90) {
      const step = this.slowFrames ? -1 : 1;
      this.previewLevel = clamp(this.previewLevel + step, 0, PREVIEW_LIMITS.length - 1);
      this.env.target.previewLimit = PREVIEW_LIMITS[this.previewLevel];
      this.slowFrames = this.fastFrames = 0;
    }
  }

  _cancelTick() {
    if (this.rafId !== null) cancelAnimationFrame(this.rafId);
    if (this.backgroundTimer !== null) clearTimeout(this.backgroundTimer);
    this.rafId = null;
    this.backgroundTimer = null;
  }

  _scheduleTick() {
    if (document.hidden) {
      // 背景只更新音效、降音與片尾狀態。返回前景時立即依實際音軌位置重繪。
      this.backgroundTimer = window.setTimeout(this._onPlaybackTick, 100);
    } else {
      this.rafId = requestAnimationFrame(this._onPlaybackTick);
    }
  }

  _tick() {
    this.rafId = null;
    this.backgroundTimer = null;
    if (!this.isPlaying) return;
    const time = this.audio.getPlaybackTime();
    const duration = this.env.duration;
    const prev = this.currentTime;
    // 長時間掉幀或回到前景時，略過已過時的音效，避免多個分鏡音效同時響起。
    const cueWindow = 0.15 * this.playbackRate;
    if (time > prev) {
      const from = Math.max(prev === 0 ? -0.001 : prev, time - cueWindow);
      this.audio.triggerCuesInRange(this.audioCues, from, Math.min(time, duration));
    }
    if (time >= duration) {
      if (!this.loop) {
        this.pause();
        return;
      }
      this.currentTime = time % duration;
      this.audio.start(this.currentTime, this.playbackRate);
      if (this.currentTime > 0) {
        this.audio.triggerCuesInRange(this.audioCues, Math.max(-0.001, this.currentTime - cueWindow), this.currentTime);
      }
    } else {
      this.currentTime = time;
    }
    this.audio.updateDucking(this.currentTime);
    if (!document.hidden) {
      if (this.meta.renderer === 'three' && this.previewMode === 'auto') this._adaptPreview(performance.now());
      this.renderFrame(this.currentTime);
      this._syncReadout();
    }
    this._scheduleTick();
  }

  async play() {
    this.resumeAfterPreview = false;
    if (this.isPlaying) return;
    if (this.currentTime >= this.env.duration) this.currentTime = 0;
    this.isPlaying = true;
    this.lastDrawTime = null;
    const started = this.audio.start(this.currentTime, this.playbackRate);
    this._syncPlayStateUI();
    if (this.isFullscreen) this._scheduleHudAutoHide();
    this._scheduleTick();
    return started;
  }

  pause() {
    if (!this.isPlaying) return;
    this.currentTime = clamp(this.audio.getPlaybackTime(), 0, this.env.duration);
    this.isPlaying = false;
    this._cancelTick();
    this.audio.stop();
    this.renderFrame(this.currentTime);
    this._syncReadout();
    this._syncPlayStateUI();
    if (this.isFullscreen) this._showFullscreenHud();
  }

  togglePlay() {
    if (this.isPlaying) this.pause();
    else this.play();
  }

  seek(targetSeconds) {
    const t = clamp(Number(targetSeconds) || 0, 0, this.env.duration);
    this.currentTime = t;
    this.renderFrame(t);
    this._syncReadout();
    this._syncPlayStateUI();
    if (this.isPlaying) {
      this.audio.start(t, this.playbackRate);
      this.audio.updateDucking(t);
    }
  }

  stepFrame(delta) {
    if (this.isPlaying) this.pause();
    const fps = this.env.fps || 60;
    const currentFrame = Math.round(this.currentTime * fps);
    const maxFrame = Math.round(this.env.duration * fps);
    const nextFrame = clamp(currentFrame + delta, 0, maxFrame);
    this.seek(nextFrame / fps);
  }

  setSpeed(rate) {
    this.audio.setPlaybackRate(rate);
    this.playbackRate = this.audio.playbackRate;
    const sel = this.container.querySelector('#speed-select');
    if (sel) sel.value = String(this.playbackRate);
  }

  toggleMute() {
    this.audio.setMuted(!this.audio.muted);
    this._syncBgmOverrideUI();
    this.app.showToast(this.audio.muted ? '已靜音' : '已恢復音效');
  }

  async _applyBgmSelectValue(value) {
    if (!value || value === '__original__') {
      await this._restoreOriginalBgm();
      return;
    }

    let nextCfg = { track: null, src: null, preset: 'none', volume: 0.28 };
    if (value.startsWith('track:')) {
      const trackId = value.slice('track:'.length);
      const found = (this.bgmCatalog?.tracks || []).find((t) => t.id === trackId);
      nextCfg = {
        track: trackId,
        src: null,
        preset: 'none',
        volume: found?.defaultVolume ?? 0.28,
      };
    } else if (value.startsWith('preset:')) {
      const presetKey = value.slice('preset:'.length);
      nextCfg = {
        track: null,
        src: null,
        preset: presetKey,
        volume: presetKey === 'none' ? 0 : 0.28,
      };
    }

    const audio = this.audio;
    if (!await audio.setBgmOverride(nextCfg) || this.audio !== audio) return;
    this._syncBgmOverrideUI();
    if (this.activeTab === 'info') this.renderInspectorTab();
    this.app.showToast(`已即時試配：${resolveBgmLabel(nextCfg, this.bgmCatalog)}`);
  }

  async _restoreOriginalBgm() {
    const audio = this.audio;
    if (!await audio.restoreOriginalBgm() || this.audio !== audio) return;
    const sel = this.container.querySelector('#player-bgm-select');
    if (sel) sel.value = '__original__';
    this._syncBgmOverrideUI();
    if (this.activeTab === 'info') this.renderInspectorTab();
    this.app.showToast(`已還原原片設定：${resolveBgmLabel(this.audio.getOriginalBgmConfig(), this.bgmCatalog)}`);
  }

  _syncBgmOverrideUI() {
    this.study?.updateAudio();
    const overridden = this.audio?.isBgmOverridden() ?? false;
    const badge = this.container.querySelector('#bgm-override-badge');
    const restoreBtn = this.container.querySelector('#restore-original-bgm-btn');
    const mixerBtn = this.container.querySelector('#mixer-toggle-btn');

    if (badge) badge.classList.toggle('hidden', !overridden);
    if (restoreBtn) {
      restoreBtn.disabled = !overridden;
      restoreBtn.classList.toggle('btn-primary', overridden);
    }
    if (mixerBtn) {
      mixerBtn.classList.toggle('btn-override-active', overridden && !this.audio.muted);
      if (this.audio.muted) {
        mixerBtn.textContent = '已靜音';
      } else {
        mixerBtn.textContent = overridden ? '音量 · 試配BGM' : '音量 / BGM';
      }
    }
  }

  _getFullscreenElement() {
    return document.fullscreenElement || document.webkitFullscreenElement || null;
  }

  toggleFullscreen() {
    const viewport = this.container.querySelector('#stage-viewport');
    if (!viewport) return;
    if (this._getFullscreenElement()) {
      (document.exitFullscreen || document.webkitExitFullscreen)?.call(document)?.catch?.(() => {});
    } else {
      (viewport.requestFullscreen || viewport.webkitRequestFullscreen)?.call(viewport)?.catch?.(() => {});
    }
  }

  _handleFullscreenChange() {
    const viewport = this.container.querySelector('#stage-viewport');
    this.isFullscreen = Boolean(viewport && this._getFullscreenElement() === viewport);
    this.lastPointerPos = { x: -1, y: -1 };
    if (!this.isFullscreen) {
      this.isPointerOverControls = false;
      this._clearHudHideTimer();
    }
    this._syncFullscreenUI();
    if (this.isFullscreen) {
      this._showFullscreenHud();
    }
  }

  _syncFullscreenUI() {
    const viewport = this.container.querySelector('#stage-viewport');
    const btn = this.container.querySelector('#fullscreen-btn');
    if (viewport) {
      viewport.classList.toggle('is-fullscreen', this.isFullscreen);
      if (!this.isFullscreen) viewport.classList.remove('is-hud-visible');
    }
    if (btn) {
      btn.title = this.isFullscreen ? '退出全螢幕 (F / Esc)' : '全螢幕 (F)';
      btn.setAttribute('aria-label', this.isFullscreen ? '退出全螢幕' : '切換全螢幕');
      btn.setAttribute('aria-pressed', String(this.isFullscreen));
    }
  }

  _clearHudHideTimer() {
    if (this.hudHideTimer) {
      clearTimeout(this.hudHideTimer);
      this.hudHideTimer = null;
    }
  }

  _isHudLockedOpen() {
    if (!this.isPlaying || this.isDragging || this.isPointerOverControls) return true;
    const mixerPop = this.container.querySelector('#mixer-popover');
    if (mixerPop && !mixerPop.classList.contains('hidden')) return true;
    const deck = this.container.querySelector('#transport-deck');
    const active = document.activeElement;
    if (deck && active && deck.contains(active) && active.tagName === 'SELECT') return true;
    return false;
  }

  _showFullscreenHud() {
    if (!this.isFullscreen) return;
    const viewport = this.container.querySelector('#stage-viewport');
    if (viewport) viewport.classList.add('is-hud-visible');
    this._scheduleHudAutoHide();
  }

  _scheduleHudAutoHide() {
    this._clearHudHideTimer();
    if (!this.isFullscreen) return;
    const viewport = this.container.querySelector('#stage-viewport');
    if (!viewport) return;
    if (this._isHudLockedOpen()) {
      viewport.classList.add('is-hud-visible');
      return;
    }
    this.hudHideTimer = window.setTimeout(() => {
      this.hudHideTimer = null;
      if (this.isFullscreen && !this._isHudLockedOpen()) {
        viewport.classList.remove('is-hud-visible');
      }
    }, 2500);
  }

  _getChapterAt(t) {
    for (let i = 0; i < this.chapters.length; i++) {
      const ch = this.chapters[i];
      if (t >= ch.start && (t < ch.end || i === this.chapters.length - 1)) {
        return { ...ch, index: i };
      }
    }
    return this.chapters[0] ? { ...this.chapters[0], index: 0 } : null;
  }

  _syncPlayStateUI() {
    const label = this.container.querySelector('#play-pause-label');
    if (label) label.textContent = this.isPlaying ? '⏸ 暫停' : '▶ 播放';
    const overlay = this.container.querySelector('#stage-play-overlay');
    if (overlay) overlay.classList.toggle('is-visible', this.activeTab !== 'study' && !this.isPlaying && this.currentTime < 0.01);
  }

  _syncReadout() {
    const pct = clamp(this.currentTime / Math.max(0.001, this.env.duration), 0, 1) * 100;
    const fill = this.container.querySelector('#scrubber-fill');
    const thumb = this.container.querySelector('#scrubber-thumb');
    const wrap = this.container.querySelector('#scrubber-wrap');
    if (fill) fill.style.width = `${pct}%`;
    if (thumb) thumb.style.left = `${pct}%`;
    if (wrap) wrap.setAttribute('aria-valuenow', this.currentTime.toFixed(2));

    const cur = formatTimecode(this.currentTime, this.env.fps);
    const tot = formatTimecode(this.env.duration, this.env.fps);
    const timeEl = this.container.querySelector('#timecode-text');
    const frameEl = this.container.querySelector('#frame-text');
    if (timeEl) timeEl.textContent = `${cur.text} / ${tot.text}`;
    if (frameEl) frameEl.textContent = `F${cur.frame} / ${tot.frame}`;

    const ch = this._getChapterAt(this.currentTime);
    const chLabel = this.container.querySelector('#active-chapter-label');
    if (ch && chLabel) chLabel.textContent = `分鏡 ${ch.index + 1}：${ch.title}`;

    // 同步高亮右側字幕或分鏡清單
    if (this.activeTab === 'subtitles') {
      const activeSub = getActiveSubtitle(this.subtitles, this.currentTime);
      const nextIdx = activeSub ? activeSub.index : -1;
      if (nextIdx !== this.lastActiveSubIndex) {
        this.lastActiveSubIndex = nextIdx;
        const list = this.container.querySelector('#inspector-body');
        list.querySelector('[data-sub-index].is-active')?.classList.remove('is-active');
        const active = list.querySelector(`[data-sub-index="${nextIdx}"]`);
        active?.classList.add('is-active');
        if (active && this.isPlaying) {
          const panel = list.getBoundingClientRect();
          const row = active.getBoundingClientRect();
          if (row.top < panel.top) list.scrollTop += row.top - panel.top;
          else if (row.bottom > panel.bottom) list.scrollTop += row.bottom - panel.bottom;
        }
      }
    } else if (this.activeTab === 'study') {
      this.study.sync(ch);
    } else if (this.activeTab === 'chapters') {
      const nextChIdx = ch ? ch.index : -1;
      if (nextChIdx !== this.lastActiveChapterIndex) {
        this.lastActiveChapterIndex = nextChIdx;
        this.container.querySelectorAll('[data-ch-index]').forEach((el) => {
          el.classList.toggle('is-active', Number(el.dataset.chIndex) === nextChIdx);
        });
      }
    }
  }

  switchTab(tab) {
    if (tab !== 'study' && this.activeTab === 'study') this.study?.leave();
    this.activeTab = tab;
    this.lastActiveSubIndex = -2;
    this.lastActiveChapterIndex = -2;
    this.container.querySelectorAll('.inspector-tab').forEach((btn) => {
      const active = btn.dataset.tab === tab;
      btn.classList.toggle('is-active', active);
      btn.setAttribute('aria-selected', String(active));
    });
    this.renderInspectorTab();
    this._syncReadout();
    this._syncPlayStateUI();
  }

  renderInspectorTab() {
    const body = this.container.querySelector('#inspector-body');
    if (!body) return;
    if (this.activeTab === 'study') return this.study.render(body);

    if (this.activeTab === 'subtitles') {
      if (!this.subtitles.length) {
        body.innerHTML = '<p class="modal-subtitle">這支影片尚未設定時間軸字幕。</p>';
        return;
      }
      body.innerHTML = `
        <div class="inspector-toolbar">
          <span>共 ${this.subtitles.length} 句（點擊即跳轉）</span>
          <button type="button" class="btn btn-sm" id="download-srt-btn">下載 .srt</button>
        </div>
        ${this.subtitles.map((sub, idx) => `
          <button type="button" class="cue-item" data-sub-index="${idx}" data-seek="${sub.start}">
            <span class="cue-time">${formatTimecode(sub.start, this.env.fps).text}</span>
            <span class="cue-text">${escapeHtml(String(sub.text || '').replace(/\*\*/g, ''))}</span>
          </button>
        `).join('')}
      `;
      body.querySelector('#download-srt-btn').addEventListener('click', () => {
        const blob = new Blob([exportToSRT(this.subtitles)], { type: 'text/plain;charset=utf-8' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `${this.meta.id}.srt`;
        a.click();
        setTimeout(() => URL.revokeObjectURL(url), 2000);
        this.app.showToast('已下載 .srt 字幕檔');
      });
      body.querySelectorAll('[data-seek]').forEach((el) => {
        el.addEventListener('click', () => this.seek(Number(el.dataset.seek)));
      });
      return;
    }

    if (this.activeTab === 'chapters') {
      body.innerHTML = `
        <div class="inspector-toolbar">
          <span>分鏡段落（${this.chapters.length}）</span>
          <span>點擊跳轉</span>
        </div>
        ${this.chapters.map((ch, idx) => `
          <button type="button" class="cue-item" data-ch-index="${idx}" data-seek="${ch.start}">
            <span class="cue-time">${formatTimecode(ch.start, this.env.fps).text}</span>
            <span class="cue-text">
              ${idx + 1}. ${escapeHtml(ch.title)}
              <span class="cue-sub">長度 ${(ch.end - ch.start).toFixed(1)} 秒</span>
            </span>
          </button>
        `).join('')}

        <div class="inspector-toolbar" style="margin-top: 8px;">
          <span>音效事件點（${this.audioCues.length}）</span>
          <span>SFX</span>
        </div>
        ${this.audioCues.map((cue) => `
          <button type="button" class="cue-item" data-seek="${cue.at}">
            <span class="cue-time">${formatTimecode(cue.at, this.env.fps).text}</span>
            <span class="cue-text"><code>${escapeHtml(cue.sfx)}</code> <span class="cue-sub">gain ${cue.gain ?? 0.45} · pitch ${cue.pitch ?? 1.0}</span></span>
          </button>
        `).join('')}
      `;
      body.querySelectorAll('[data-seek]').forEach((el) => {
        el.addEventListener('click', () => this.seek(Number(el.dataset.seek)));
      });
      return;
    }

    if (this.activeTab === 'info') {
      const currentStatus = this.app.getEffectiveStatus(this.meta);
      const gen = this.meta.generation || {};
      body.innerHTML = `
        <div class="info-section ${this.lab ? 'hidden' : ''}">
          <span class="info-label">狀態標記（本機覆寫預覽）</span>
          <select id="player-status-select" class="filter-select">
            <option value="published" ${currentStatus === 'published' ? 'selected' : ''}>已完成 (published)</option>
            <option value="draft" ${currentStatus === 'draft' ? 'selected' : ''}>草稿 (draft)</option>
            <option value="archived" ${currentStatus === 'archived' ? 'selected' : ''}>封存 (archived)</option>
          </select>
        </div>

        <div class="info-section">
          <div class="inspector-toolbar" style="padding-bottom:0; border:none;">
            <span class="info-label">生成提示詞（Prompt）</span>
            <button type="button" class="btn btn-sm" id="copy-video-prompt-btn">複製</button>
          </div>
          <div class="prompt-box">${escapeHtml(gen.prompt || '（未填寫）')}</div>
        </div>

        <div class="info-section">
          <span class="info-label">創作筆記與模型</span>
          <div class="prompt-box"><strong>模型：</strong>${escapeHtml(gen.model || '未註明')}\n${escapeHtml(gen.notes || this.meta.description || '')}</div>
        </div>

        <div class="info-section">
          <span class="info-label">技術規格</span>
          <div class="spec-grid">
            <div class="spec-cell"><span class="spec-cell-k">比例 / 解析度</span><span class="spec-cell-v">${escapeHtml(this.meta.aspectRatio)} (${this.env.width}×${this.env.height})</span></div>
            <div class="spec-cell"><span class="spec-cell-k">幀率 / 時長</span><span class="spec-cell-v">${this.env.fps} fps · ${this.env.duration}s</span></div>
            <div class="spec-cell"><span class="spec-cell-k">美學主題</span><span class="spec-cell-v">${escapeHtml(this.theme.name)}</span></div>
            <div class="spec-cell"><span class="spec-cell-k">外部圖片 / 數據</span><span class="spec-cell-v">${this.env?.assets?.imageCount || 0} 圖 · ${this.env?.assets?.dataCount || 0} 數據</span></div>
            <div class="spec-cell spec-cell-wide">
              <span class="spec-cell-k">背景音樂（BGM）${this.audio?.isBgmOverridden() ? '· 目前試配覆寫中' : ''}</span>
              <span class="spec-cell-v">${escapeHtml(resolveBgmLabel(this.audio?.getActiveBgmConfig() || this.meta.audio?.bgm, this.bgmCatalog))}${this.audio?.isBgmOverridden() ? `（原片：${escapeHtml(resolveBgmLabel(this.audio.getOriginalBgmConfig(), this.bgmCatalog))}）` : ''}</span>
            </div>
            <div class="spec-cell spec-cell-wide">
              <span class="spec-cell-k">人聲旁白</span>
              <span class="spec-cell-v">${this.meta.hasVoiceover
                ? escapeHtml(
                    this.meta.audio?.voiceoverMeta?.voiceLabel
                      ? `${this.meta.audio.voiceoverMeta.voiceLabel}${this.meta.audio.voiceoverMeta.rate ? ` · 語速 ${this.meta.audio.voiceoverMeta.rate}` : ''}`
                      : (this.meta.audio?.voiceoverMeta?.voice || '已掛載人聲旁白')
                  )
                : '無（純視覺＋程式音效）'}</span>
            </div>
          </div>
        </div>

        <div class="info-section">
          <span class="info-label">標籤</span>
          <div class="tag-list">
            ${(this.meta.tags || []).map((t) => `<span class="tag-chip">#${escapeHtml(t)}</span>`).join('')}
          </div>
        </div>
      `;

      body.querySelector('#player-status-select').addEventListener('change', (e) => {
        const nextStatus = e.target.value;
        this.app.setLocalStatus(this.meta.id, nextStatus);
        const badge = this.container.querySelector('#player-status-badge');
        if (badge) {
          badge.className = `status-badge status-${nextStatus}`;
          badge.textContent = STATUS_LABELS[nextStatus] || nextStatus;
        }
        this.app.showToast(`已更新本機狀態標記為「${STATUS_LABELS[nextStatus]}」`);
      });

      body.querySelector('#copy-video-prompt-btn').addEventListener('click', () => {
        this.app.copyText(gen.prompt || '', '已複製此影片的生成 Prompt');
      });
      return;
    }

    if (this.activeTab === 'source') {
      const ref = this.activeSourceFile === 'shot' && this.studySource;
      const code = ref ? ref.code : this.sourceFiles[this.activeSourceFile] || '';
      const file = ref ? ref.file : this.activeSourceFile === 'videoJs' ? 'video.js' : 'meta.json';
      const lines = code.split('\n');
      const html = ref ? lines.map((line, i) => i === ref.line ?
        `<mark id="study-line">${escapeHtml(line)}</mark>` : escapeHtml(line)).join('\n') : escapeHtml(code);
      body.innerHTML = `
        <div class="inspector-toolbar">
          <div class="pill-group">
            <button type="button" class="pill-btn ${this.activeSourceFile === 'videoJs' ? 'is-active' : ''}" data-src="videoJs">video.js</button>
            <button type="button" class="pill-btn ${this.activeSourceFile === 'metaJson' ? 'is-active' : ''}" data-src="metaJson">meta.json</button>
          </div>
          <button type="button" class="btn btn-sm" id="copy-source-btn">複製原始碼</button>
        </div>
        ${this.studySource ? `<div class="study-source">
          <button class="btn btn-sm" data-src="shot">${escapeHtml(this.studySource.file)} · ${escapeHtml(this.studySource.symbol)}()</button>
          <button class="btn btn-sm" id="source-to-study">回幕後</button>
        </div>` : ''}
        <pre class="source-code-box">${html}</pre>
      `;
      body.querySelector('#source-to-study')?.addEventListener('click', () => this.switchTab('study'));
      const targetLine = body.querySelector('#study-line');
      if (targetLine) {
        const pre = targetLine.parentElement;
        body.scrollTop = 0;
        pre.scrollTop = targetLine.getBoundingClientRect().top - pre.getBoundingClientRect().top - 40;
      }
      body.querySelectorAll('[data-src]').forEach((btn) => {
        btn.addEventListener('click', () => {
          this.activeSourceFile = btn.dataset.src;
          this.renderInspectorTab();
        });
      });
      body.querySelector('#copy-source-btn').addEventListener('click', () => {
        this.app.copyText(code, `已複製 ${file}`);
      });
    }
  }

  openExportModal() {
    this.resumeAfterPreview = false;
    if (this.isPlaying) this.pause();
    const modal = document.querySelector('#export-modal');
    const body = document.querySelector('#export-modal-body');
    const hint = document.querySelector('#export-format-hint');
    const fmt = getSupportedExportFormat();
    const isOverridden = this.audio?.isBgmOverridden() ?? false;
    const activeBgmLabel = resolveBgmLabel(this.audio?.getActiveBgmConfig(), this.bgmCatalog);
    const origBgmLabel = resolveBgmLabel(this.audio?.getOriginalBgmConfig(), this.bgmCatalog);

    hint.textContent = fmt
      ? (fmt.frameBased ? '優先逐格輸出 MP4，裝置需要時會改用即時錄製。' : `輸出格式為 ${fmt.label}（.${fmt.ext}）。`)
        + '切換分頁會暫停匯出，回來後自動繼續。'
      : '此瀏覽器目前無法匯出影片。';

    body.innerHTML = `
      <div class="form-field">
        <label for="export-quality-select">編碼模式</label>
        <select id="export-quality-select" class="filter-select" aria-describedby="export-format-hint">
          <option value="standard">一般 · 自動選擇相容格式</option>
          <option value="high" ${fmt?.frameBased ? '' : 'disabled'}>高畫質 · 僅逐格 MP4</option>
        </select>
      </div>
      <div class="form-field">
        <label for="export-scale-select">輸出解析度</label>
        <select id="export-scale-select" class="filter-select">
          <option value="1">原生高畫質（${this.env.width} × ${this.env.height}）</option>
          <option value="0.667">快速輕量（約 720p）</option>
        </select>
      </div>

      <label class="checkbox-row">
        <input type="checkbox" id="export-subtitles-check" ${this.subtitles.length && this.subtitleMode !== 'off' ? 'checked' : ''}>
        <span>將字幕燒錄進匯出影片</span>
      </label>

      <label class="checkbox-row">
        <input type="checkbox" id="export-audio-check" checked>
        <span>包含三軌音訊混音（SFX 音效 ＋ BGM ＋ 旁白）</span>
      </label>

      ${isOverridden ? `
        <div class="export-bgm-note">
          目前正在即時試配：<strong>${escapeHtml(activeBgmLabel)}</strong>（原片設定為 ${escapeHtml(origBgmLabel)}）。若要匯出原片配樂，請勾選下方選項或先點混音器「還原原片」。
          <label class="checkbox-row" style="margin-top:6px;">
            <input type="checkbox" id="export-use-override-bgm-check" checked>
            <span>匯出時採用目前試配中的 BGM</span>
          </label>
        </div>
      ` : ''}

      <div class="hidden" id="export-progress-area">
        <div class="mixer-row-head" style="margin-bottom:6px;">
          <span id="export-status-text">正在錄製中…</span>
          <span id="export-pct-text">0%</span>
        </div>
        <div class="progress-bar-outer"><div class="progress-bar-inner" id="export-progress-bar"></div></div>
      </div>

      <div class="modal-actions">
        <button type="button" class="btn" id="export-cancel-btn">關閉</button>
        <button type="button" class="btn btn-primary" id="export-start-btn" ${fmt ? '' : 'disabled'}>開始匯出並下載</button>
      </div>
    `;

    const qualitySelect = body.querySelector('#export-quality-select');
    const scaleSelect = body.querySelector('#export-scale-select');
    const standardHint = hint.textContent;
    const updateHint = () => {
      const mbps = scaleSelect.value === '1' ? 20 : 10;
      hint.textContent = qualitySelect.value === 'high'
        ? `目標 ${mbps} Mbps，逐格輸出 MP4。若裝置無法完成編碼，將停止並提示。切換分頁會暫停。`
        : standardHint;
    };
    qualitySelect.addEventListener('change', updateHint);
    scaleSelect.addEventListener('change', updateHint);
    modal.classList.remove('hidden');

    const closeModal = () => {
      if (this.exportAbortController) {
        this.exportAbortController.abort();
        this.exportAbortController = null;
        this.app.showToast('已取消影片匯出');
      }
      modal.classList.add('hidden');
    };

    document.querySelector('#close-export-modal-btn').onclick = closeModal;
    body.querySelector('#export-cancel-btn').onclick = closeModal;

    body.querySelector('#export-start-btn').onclick = async () => {
      const scale = Number(scaleSelect.value);
      const burnSubtitles = body.querySelector('#export-subtitles-check').checked;
      const includeAudio = body.querySelector('#export-audio-check').checked;
      const useOverrideBgm = Boolean(isOverridden && body.querySelector('#export-use-override-bgm-check')?.checked);
      const startBtn = body.querySelector('#export-start-btn');
      const cancelBtn = body.querySelector('#export-cancel-btn');
      const progArea = body.querySelector('#export-progress-area');
      const progBar = body.querySelector('#export-progress-bar');
      const pctText = body.querySelector('#export-pct-text');
      const statusText = body.querySelector('#export-status-text');

      startBtn.disabled = true;
      body.querySelectorAll('input, select').forEach(el => { el.disabled = true; });
      cancelBtn.textContent = '取消匯出';
      progArea.classList.remove('hidden');
      pctText.textContent = '0%';
      progBar.style.width = '0%';
      const controller = new AbortController();
      this.exportAbortController = controller;

      try {
        const res = await exportVideoToFile({
          meta: this.meta,
          videoModule: this.videoModule,
          subtitles: this.subtitles,
          videoBaseUrl: this.env.baseUrl,
          preloadedAssets: this.env?.assets || null,
          bgmOverrideConfig: useOverrideBgm ? this.audio.getActiveBgmConfig() : null,
          scale, quality: qualitySelect.value,
          burnSubtitles,
          subtitleStyle: this.subtitleMode === 'off' ? 'auto' : this.subtitleMode,
          includeAudio,
          volumes: { ...this.audio.volumes },
          signal: controller.signal,
          onStatus: (message) => { statusText.textContent = message; },
          onProgress: (p, cur, dur, stage = '逐格編碼中') => {
            const pct = Math.round(p * 100);
            progBar.style.width = `${pct}%`;
            pctText.textContent = `${pct}%`;
            statusText.textContent = `${stage} · ${cur.toFixed(1)}s / ${dur.toFixed(1)}s`;
          },
        });
        if (this.exportAbortController !== controller) return;
        modal.classList.add('hidden');
        this.app.showToast(`匯出完成：${res.filename}`);
      } catch (err) {
        if (this.exportAbortController !== controller) return;
        statusText.textContent = `匯出失敗：${err.message || err}`;
        this.app.showToast(statusText.textContent);
        startBtn.disabled = false;
        body.querySelectorAll('input, select').forEach(el => { el.disabled = false; });
        cancelBtn.textContent = '關閉';
      } finally {
        if (this.exportAbortController === controller) this.exportAbortController = null;
      }
    };
  }
}
