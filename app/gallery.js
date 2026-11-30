/**
 * CodeReel Studio 片庫總覽與管理介面
 * 負責多維篩選（搜尋 / 收藏與精選 / 狀態 / 比例 / 分類 / 排序）、
 * 真實 Canvas 縮圖封面渲染、滑鼠懸停動態預覽，以及 AI 創作提示詞範本視窗。
 */

import { fetchWithRetry, importVideoModule, preloadVideoAssets } from '../engine/assets.js?v=20261130-1';
import { ASPECT_PRESETS, formatDuration, resolveVideoDimensions } from '../engine/core.js';
import { THEME_LIST } from '../engine/themes.js';

const STATUS_LABELS = {
  published: '已完成',
  draft: '草稿',
  archived: '封存',
};

function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export class GalleryController {
  constructor(container, app) {
    this.container = container;
    this.app = app;
    this.filters = {
      query: '',
      collection: 'all', // 'all' | 'favorites' | 'featured'
      status: 'all',     // 'all' | 'published' | 'draft' | 'archived'
      aspect: 'all',     // 'all' | '16:9' | '9:16' | ...
      category: 'all',
      sort: 'newest',    // 'newest' | 'duration' | 'title'
    };
    this.moduleCache = new Map();
    this.observer = null;
    this.hoverRaf = null;
  }

  mount() {
    this.renderShell();
    this.renderGrid();
  }

  destroy() {
    this._stopHoverPreview();
    if (this.observer) {
      this.observer.disconnect();
      this.observer = null;
    }
  }

  getFilteredVideos() {
    const q = this.filters.query.trim().toLowerCase();
    const list = this.app.videos.filter((v) => {
      const effectiveStatus = this.app.getEffectiveStatus(v);
      if (this.filters.collection === 'favorites' && !this.app.isFavorite(v.id)) return false;
      if (this.filters.collection === 'featured' && !v.featured) return false;
      if (this.filters.status !== 'all' && effectiveStatus !== this.filters.status) return false;
      if (this.filters.aspect !== 'all' && (v.aspectRatio || '16:9') !== this.filters.aspect) return false;
      if (this.filters.category !== 'all' && (v.category || '未分類') !== this.filters.category) return false;

      if (q) {
        const haystack = [
          v.title,
          v.subtitle,
          v.description,
          v.category,
          ...(v.tags || []),
          v.generation?.prompt || '',
          v.generation?.model || '',
        ].join(' ').toLowerCase();
        if (!haystack.includes(q)) return false;
      }
      return true;
    });

    list.sort((a, b) => {
      if (this.filters.sort === 'duration') return (b.duration || 0) - (a.duration || 0);
      if (this.filters.sort === 'title') return (a.title || '').localeCompare(b.title || '', 'zh-Hant');
      return String(b.createdAt || '').localeCompare(String(a.createdAt || '')) || b.id.localeCompare(a.id);
    });
    return list;
  }

  hasActiveFilters() {
    const f = this.filters;
    return Boolean(f.query || f.collection !== 'all' || f.status !== 'all' || f.aspect !== 'all' || f.category !== 'all');
  }

  resetFilters() {
    this.filters = {
      query: '',
      collection: 'all',
      status: 'all',
      aspect: 'all',
      category: 'all',
      sort: this.filters.sort,
    };
    this.renderShell();
    this.renderGrid();
  }

  renderShell() {
    const categories = Array.from(new Set(this.app.videos.map((v) => v.category || '未分類'))).sort();
    const favCount = this.app.videos.filter((v) => this.app.isFavorite(v.id)).length;
    const featCount = this.app.videos.filter((v) => v.featured).length;

    this.container.innerHTML = `
      <div class="gallery-hero">
        <div>
          <h1>程式碼影片片庫</h1>
          <p class="gallery-hero-desc">所有作品皆由純程式碼決定性渲染生成，支援任意時間軸拖曳、逐格檢查、程式合成音效、字幕同步與瀏覽器匯出。</p>
        </div>
      </div>

      <div class="gallery-toolbar" role="region" aria-label="片庫篩選與排序">
        <div class="toolbar-row">
          <div class="search-box">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true">
              <circle cx="11" cy="11" r="7"></circle>
              <path d="M20 20l-3.5-3.5"></path>
            </svg>
            <input type="search" id="search-input" class="search-input" placeholder="搜尋標題、標籤、分類或生成 Prompt…" value="${escapeHtml(this.filters.query)}">
          </div>

          <div class="pill-group" role="group" aria-label="集合篩選">
            <button type="button" class="pill-btn ${this.filters.collection === 'all' ? 'is-active' : ''}" data-collection="all" id="filter-col-all">全部</button>
            <button type="button" class="pill-btn is-gold ${this.filters.collection === 'favorites' ? 'is-active' : ''}" data-collection="favorites" id="filter-col-favorites">★ 收藏 (${favCount})</button>
            <button type="button" class="pill-btn is-gold ${this.filters.collection === 'featured' ? 'is-active' : ''}" data-collection="featured" id="filter-col-featured">✦ 精選 (${featCount})</button>
          </div>

          <div class="pill-group" role="group" aria-label="狀態篩選">
            <button type="button" class="pill-btn ${this.filters.status === 'all' ? 'is-active' : ''}" data-status="all" id="filter-status-all">全部狀態</button>
            <button type="button" class="pill-btn ${this.filters.status === 'published' ? 'is-active' : ''}" data-status="published" id="filter-status-published">已完成</button>
            <button type="button" class="pill-btn ${this.filters.status === 'draft' ? 'is-active' : ''}" data-status="draft" id="filter-status-draft">草稿</button>
            <button type="button" class="pill-btn ${this.filters.status === 'archived' ? 'is-active' : ''}" data-status="archived" id="filter-status-archived">封存</button>
          </div>
        </div>

        <div class="toolbar-row">
          <select id="aspect-filter" class="filter-select" aria-label="篩選畫面比例">
            <option value="all" ${this.filters.aspect === 'all' ? 'selected' : ''}>全部比例</option>
            ${Object.entries(ASPECT_PRESETS).map(([k, info]) =>
              `<option value="${k}" ${this.filters.aspect === k ? 'selected' : ''}>${info.label}</option>`
            ).join('')}
          </select>

          <select id="category-filter" class="filter-select" aria-label="篩選分類">
            <option value="all" ${this.filters.category === 'all' ? 'selected' : ''}>全部分類</option>
            ${categories.map((cat) =>
              `<option value="${escapeHtml(cat)}" ${this.filters.category === cat ? 'selected' : ''}>${escapeHtml(cat)}</option>`
            ).join('')}
          </select>

          <select id="sort-select" class="filter-select" aria-label="排序方式">
            <option value="newest" ${this.filters.sort === 'newest' ? 'selected' : ''}>排序：最新建立</option>
            <option value="duration" ${this.filters.sort === 'duration' ? 'selected' : ''}>排序：時長較長</option>
            <option value="title" ${this.filters.sort === 'title' ? 'selected' : ''}>排序：標題順序</option>
          </select>

          <div class="toolbar-meta">
            <span id="gallery-result-count"></span>
            <button type="button" class="btn btn-sm btn-ghost ${this.hasActiveFilters() ? '' : 'hidden'}" id="reset-filters-btn">重設篩選</button>
          </div>
        </div>
      </div>

      <div id="video-grid-host"></div>
    `;

    // 綁定篩選互動事件
    this.container.querySelector('#search-input').addEventListener('input', (e) => {
      this.filters.query = e.target.value;
      this.renderGrid();
      this._syncToolbarMeta();
    });

    this.container.querySelectorAll('[data-collection]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.filters.collection = btn.dataset.collection;
        this.container.querySelectorAll('[data-collection]').forEach((b) => b.classList.toggle('is-active', b === btn));
        this.renderGrid();
        this._syncToolbarMeta();
      });
    });

    this.container.querySelectorAll('[data-status]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.filters.status = btn.dataset.status;
        this.container.querySelectorAll('[data-status]').forEach((b) => b.classList.toggle('is-active', b === btn));
        this.renderGrid();
        this._syncToolbarMeta();
      });
    });

    this.container.querySelector('#aspect-filter').addEventListener('change', (e) => {
      this.filters.aspect = e.target.value;
      this.renderGrid();
      this._syncToolbarMeta();
    });

    this.container.querySelector('#category-filter').addEventListener('change', (e) => {
      this.filters.category = e.target.value;
      this.renderGrid();
      this._syncToolbarMeta();
    });

    this.container.querySelector('#sort-select').addEventListener('change', (e) => {
      this.filters.sort = e.target.value;
      this.renderGrid();
    });

    this.container.querySelector('#reset-filters-btn').addEventListener('click', () => this.resetFilters());
  }

  _syncToolbarMeta() {
    const resetBtn = this.container.querySelector('#reset-filters-btn');
    if (resetBtn) resetBtn.classList.toggle('hidden', !this.hasActiveFilters());

    const favCount = this.app.videos.filter((v) => this.app.isFavorite(v.id)).length;
    const favBtn = this.container.querySelector('#filter-col-favorites');
    if (favBtn) favBtn.textContent = `★ 收藏 (${favCount})`;
  }

  renderGrid() {
    this._stopHoverPreview();
    if (this.observer) {
      this.observer.disconnect();
      this.observer = null;
    }

    const host = this.container.querySelector('#video-grid-host');
    const filtered = this.getFilteredVideos();
    const countEl = this.container.querySelector('#gallery-result-count');
    if (countEl) {
      countEl.textContent = `顯示 ${filtered.length} / ${this.app.videos.length} 部`;
    }

    if (!filtered.length) {
      host.innerHTML = `
        <div class="empty-state">
          <h2>${this.app.videos.length ? '沒有符合篩選條件的影片' : '片庫目前還沒有影片'}</h2>
          <p>${this.app.videos.length
            ? '試著調整搜尋關鍵字、狀態或畫面比例篩選，或點下方按鈕恢復全部顯示。'
            : '在 Antigravity Remote 對話中直接下達一句主題，Agent 就會幫你自動製作並上架第一支影片！'
          }</p>
          ${this.hasActiveFilters()
            ? '<button type="button" class="btn btn-primary" id="empty-reset-btn">顯示全部影片</button>'
            : ''
          }
        </div>
      `;
      const btn = host.querySelector('#empty-reset-btn');
      if (btn) btn.addEventListener('click', () => this.resetFilters());
      return;
    }

    host.innerHTML = `<div class="video-grid">${filtered.map((v) => this._cardTemplate(v)).join('')}</div>`;

    this.observer = new IntersectionObserver((entries) => {
      for (const entry of entries) {
        if (entry.isIntersecting) {
          const card = entry.target;
          this.observer.unobserve(card);
          this._renderThumbnail(card, card.dataset.videoId);
        }
      }
    }, { rootMargin: '120px' });

    host.querySelectorAll('.video-card').forEach((card) => {
      const id = card.dataset.videoId;
      this.observer.observe(card);

      card.addEventListener('click', (e) => {
        if (e.target.closest('.card-star-btn')) return;
        this.app.navigateToVideo(id);
      });

      card.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          this.app.navigateToVideo(id);
        }
      });

      const starBtn = card.querySelector('.card-star-btn');
      starBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        const active = this.app.toggleFavorite(id);
        starBtn.classList.toggle('is-active', active);
        starBtn.setAttribute('aria-pressed', String(active));
        this._syncToolbarMeta();
        if (this.filters.collection === 'favorites' && !active) {
          this.renderGrid();
        }
      });

      // 懸停微動畫預覽
      card.addEventListener('mouseenter', () => this._startHoverPreview(card, id));
      card.addEventListener('mouseleave', () => this._stopHoverPreview(card, id));
    });
  }

  _cardTemplate(v) {
    const status = this.app.getEffectiveStatus(v);
    const fav = this.app.isFavorite(v.id);
    const ratio = v.aspectRatio || '16:9';
    const tags = (v.tags || []).slice(0, 3);

    return `
      <article class="video-card" data-video-id="${escapeHtml(v.id)}" tabindex="0" role="button" aria-label="開啟影片：${escapeHtml(v.title)}">
        <div class="card-thumb">
          <canvas class="thumb-canvas" aria-hidden="true"></canvas>
          <div class="card-thumb-top">
            <div class="card-thumb-badges">
              <span class="thumb-chip">${escapeHtml(ratio)}</span>
              ${v.featured ? '<span class="thumb-chip thumb-chip-featured">✦ 精選</span>' : ''}
              ${v.hasVoiceover ? '<span class="thumb-chip thumb-chip-voice" title="含人聲旁白">🎙 旁白</span>' : ''}
            </div>
            <button type="button" class="card-star-btn ${fav ? 'is-active' : ''}" aria-label="${fav ? '取消收藏' : '加入收藏'}" aria-pressed="${fav}" title="${fav ? '取消收藏' : '加入收藏'}">
              <svg width="15" height="15" viewBox="0 0 24 24" fill="${fav ? 'currentColor' : 'none'}" stroke="currentColor" stroke-width="2" stroke-linejoin="round">
                <polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"></polygon>
              </svg>
            </button>
          </div>
          <div class="card-thumb-bottom">
            <span class="thumb-chip">${escapeHtml(v.category || '影片')}</span>
            <span class="thumb-chip">${formatDuration(v.duration)}</span>
          </div>
        </div>
        <div class="card-body">
          <div class="card-head-row">
            <h2 class="card-title">${escapeHtml(v.title)}</h2>
            <span class="status-badge status-${escapeHtml(status)}">${STATUS_LABELS[status] || status}</span>
          </div>
          <p class="card-desc">${escapeHtml(v.description || v.subtitle || '')}</p>
          <div class="card-footer">
            <div class="tag-list">
              ${tags.map((tag) => `<span class="tag-chip">#${escapeHtml(tag)}</span>`).join('')}
            </div>
            <span class="card-date">${escapeHtml(v.createdAt || '')}</span>
          </div>
        </div>
      </article>
    `;
  }

  async _loadVideoModule(videoMeta) {
    if (this.moduleCache.has(videoMeta.id)) return this.moduleCache.get(videoMeta.id);

    const loadPromise = (async () => {
      const basePath = `./videos/${videoMeta.id}`;
      const cacheKey = this.app.getVideoCacheKey ? this.app.getVideoCacheKey(videoMeta) : '';
      const [fullMeta, mod, subs] = await Promise.all([
        fetchWithRetry(`${basePath}/meta.json`).then((r) => (r.ok ? r.json() : videoMeta)).catch(() => videoMeta),
        importVideoModule(videoMeta.id, { cacheKey }),
        fetchWithRetry(`${basePath}/subtitles.json`).then((r) => (r.ok ? r.json() : [])).catch(() => []),
      ]);
      const mergedMeta = { ...videoMeta, ...fullMeta };
      const dim = resolveVideoDimensions(mergedMeta);
      const assets = await preloadVideoAssets(mergedMeta, mod, basePath);
      const env = {
        width: dim.width,
        height: dim.height,
        fps: mergedMeta.fps || 60,
        duration: mergedMeta.duration || 10,
        meta: mergedMeta,
        baseUrl: basePath,
        assets,
        subtitles: Array.isArray(subs) ? subs : [],
      };
      const state = typeof mod.setup === 'function' ? await mod.setup(env) : {};
      return { mod, env, state };
    })();

    this.moduleCache.set(videoMeta.id, loadPromise);
    try {
      return await loadPromise;
    } catch (err) {
      this.moduleCache.delete(videoMeta.id);
      throw err;
    }
  }

  async _renderThumbnail(card, videoId, atTime = null) {
    const meta = this.app.videos.find((v) => v.id === videoId);
    if (!meta) return;
    const canvas = card.querySelector('.thumb-canvas');
    if (!canvas) return;

    try {
      const { mod, env, state } = await this._loadVideoModule(meta);
      const maxW = 560;
      const scale = Math.min(maxW / env.width, 315 / env.height);
      const cw = Math.max(120, Math.round(env.width * scale));
      const ch = Math.max(120, Math.round(env.height * scale));
      if (canvas.width !== cw || canvas.height !== ch) {
        canvas.width = cw;
        canvas.height = ch;
      }
      const ctx = canvas.getContext('2d');
      ctx.save();
      ctx.setTransform(cw / env.width, 0, 0, ch / env.height, 0, 0);
      ctx.clearRect(0, 0, env.width, env.height);
      const t = atTime !== null ? atTime : (meta.posterTime ?? Math.min(2, env.duration * 0.25));
      mod.render(ctx, t, env, state);
      ctx.restore();
    } catch (err) {
      console.error(`縮圖渲染失敗 (${videoId}):`, err);
      const cw = 560;
      const ch = 315;
      canvas.width = cw;
      canvas.height = ch;
      const ctx = canvas.getContext('2d');
      ctx.fillStyle = '#1b1917';
      ctx.fillRect(0, 0, cw, ch);
      ctx.fillStyle = '#d6cfc4';
      ctx.font = '600 18px "Noto Sans TC", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('預覽載入失敗，點擊開啟可重新嘗試', cw / 2, ch / 2);
    }
  }

  _startHoverPreview(card, videoId) {
    this._stopHoverPreview();
    const meta = this.app.videos.find((v) => v.id === videoId);
    if (!meta) return;
    const baseT = meta.posterTime ?? 1;
    const span = Math.min(4.5, Math.max(2, (meta.duration || 10) - baseT));
    const startPerf = performance.now();

    const step = (now) => {
      const elapsed = (now - startPerf) / 1000;
      const previewT = baseT + (elapsed % span);
      this._renderThumbnail(card, videoId, previewT);
      this.hoverRaf = requestAnimationFrame(step);
    };
    this.hoverRaf = requestAnimationFrame(step);
  }

  _stopHoverPreview(card = null, videoId = null) {
    if (this.hoverRaf) {
      cancelAnimationFrame(this.hoverRaf);
      this.hoverRaf = null;
    }
    if (card && videoId) {
      this._renderThumbnail(card, videoId);
    }
  }
}

/** 渲染「AI 創作提示詞範本」彈窗內容 */
export function renderPromptModalContent(container, copyText) {
  const templates = [
    {
      title: '1. 快速建立橫式影片（預設 16:9・無旁白＋音效＋字幕）',
      prompt: '請依照 docs/DIRECTOR.md 規範，幫我做一支 25 秒介紹「【填入主題】」的影片。請設計 4 個清楚分鏡、使用視覺隱喻與數據動畫、搭配適時音效與繁中字幕，並跑完視覺自檢後上架至片庫。',
    },
    {
      title: '2. 建立 9:16 直式短影音（Reels / Shorts 節奏）',
      prompt: '請依照 docs/DIRECTOR.md 規範，製作一支 9:16 直式、18 秒的短影音，主題是「【填入主題】」。前 3 秒要有強力反直覺鉤子、大字動態卡點、明快節奏音效與短影音字幕。',
    },
    {
      title: '3. 加上 AI 人聲旁白（先對齊聲線與口播稿，再精準對拍）',
      prompt: '請依照 docs/DIRECTOR.md 與 docs/VOICEOVER.md 規範，製作一支介紹「【填入主題】」的配音影片。請先與我對齊聲線角色（如原聲 yunxi 或 yunjian）、語速與口播稿對照表，確認後再透過 scripts/tts.py 生成人聲旁白並對齊分鏡與字幕。',
    },
    {
      title: '4. 結合外部照片／數據表（upload/）與原創曲庫 BGM',
      prompt: '我已將照片與規格表放進根目錄 upload/，請依照 docs/DIRECTOR.md 與 docs/BGM.md 規範，先清點並用 scripts/prepare_assets.py 整理至影片素材目錄（取用後清空 upload/），運用預製圖文與數據表格版型製作介紹「【填入主題】」的影片，並從 library/bgm/ 曲庫挑選（或譜寫新曲）搭配合適的固定旋律 BGM。',
    },
  ];

  container.innerHTML = `
    ${templates.map((item, idx) => `
      <div class="template-card">
        <div class="template-card-head">
          <span class="template-card-title">${escapeHtml(item.title)}</span>
          <button type="button" class="btn btn-sm" data-copy-idx="${idx}">複製提示詞</button>
        </div>
        <pre>${escapeHtml(item.prompt)}</pre>
      </div>
    `).join('')}

    <div class="template-card">
      <div class="template-card-head">
        <span class="template-card-title">內建 6 套美學主題速查</span>
      </div>
      <div class="tag-list">
        ${THEME_LIST.map((t) => `<span class="tag-chip"><code>${t.id}</code> · ${t.name}</span>`).join('')}
      </div>
    </div>
  `;

  container.querySelectorAll('[data-copy-idx]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const idx = Number(btn.dataset.copyIdx);
      copyText(templates[idx].prompt, '已複製提示詞範本');
    });
  });
}
