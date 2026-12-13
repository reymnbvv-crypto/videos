/**
 * CodeReel Studio 應用程式主入口
 * 負責狀態持久化（主題 / 收藏 / 狀態覆寫）、載入片庫 manifest、Hash 路由與全域彈窗控制。
 */

import { computeVideoCacheKey, fetchWithRetry } from '../engine/assets.js?v=20261212-3';
import { loadBgmCatalog } from '../engine/audio.js?v=20261212-7';
import { BgmLibraryController } from './bgm-library.js?v=20261212-7';
import { GalleryController, renderPromptModalContent } from './gallery.js?v=20261212-7';
import { PlayerController } from './player.js?v=20261213-7';

const STORAGE_KEYS = {
  theme: 'codereel:theme',
  favorites: 'codereel:favorites',
  statusOverrides: 'codereel:statusOverrides',
};

class CodeReelApp {
  constructor() {
    this.videos = [];
    this.manifestUpdatedAt = '';
    this.bgmTracks = [];
    this.favorites = new Set(this._readJsonStorage(STORAGE_KEYS.favorites, []));
    this.statusOverrides = this._readJsonStorage(STORAGE_KEYS.statusOverrides, {});
    this.theme = localStorage.getItem(STORAGE_KEYS.theme) || 'dark';

    this.galleryEl = document.querySelector('#gallery-view');
    this.bgmEl = document.querySelector('#bgm-view');
    this.guideEl = document.querySelector('#guide-view');
    this.playerEl = document.querySelector('#player-view');
    this.gallery = new GalleryController(this.galleryEl, this);
    this.bgmLibrary = new BgmLibraryController(this.bgmEl, this);
    this.player = new PlayerController(this.playerEl, this);
  }

  _readJsonStorage(key, fallback) {
    try {
      const raw = localStorage.getItem(key);
      return raw ? JSON.parse(raw) : fallback;
    } catch {
      return fallback;
    }
  }

  async init() {
    this.applyTheme(this.theme);
    this.bindGlobalControls();
    await Promise.all([
      this.loadManifest(),
      loadBgmCatalog().then((cat) => {
        this.bgmTracks = cat.tracks || [];
      }),
    ]);
    window.addEventListener('hashchange', () => this.handleRoute());
    this.handleRoute();
  }

  applyTheme(mode) {
    this.theme = mode === 'light' ? 'light' : 'dark';
    document.documentElement.setAttribute('data-theme', this.theme);
    localStorage.setItem(STORAGE_KEYS.theme, this.theme);
  }

  toggleTheme() {
    this.applyTheme(this.theme === 'dark' ? 'light' : 'dark');
    this.showToast(this.theme === 'dark' ? '已切換為暗色放映室主題' : '已切換為亮色編輯桌主題');
  }

  bindGlobalControls() {
    document.querySelector('#theme-toggle-btn').addEventListener('click', () => this.toggleTheme());

    const promptModal = document.querySelector('#prompt-modal');
    const promptBody = document.querySelector('#prompt-modal-body');
    const openPromptBtn = document.querySelector('#open-prompt-modal-btn');
    const closePromptBtn = document.querySelector('#close-prompt-modal-btn');

    openPromptBtn.addEventListener('click', () => {
      renderPromptModalContent(promptBody, (txt, msg) => this.copyText(txt, msg));
      promptModal.classList.remove('hidden');
    });
    closePromptBtn.addEventListener('click', () => promptModal.classList.add('hidden'));
    promptModal.addEventListener('click', (e) => {
      if (e.target === promptModal) promptModal.classList.add('hidden');
    });

    window.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') {
        promptModal.classList.add('hidden');
      }
    });
  }

  async loadManifest() {
    const statEl = document.querySelector('#header-video-count');
    try {
      const res = await fetchWithRetry('./videos/manifest.json', { cache: 'no-store' });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = await res.json();
      this.manifestUpdatedAt = data.updatedAt || '';
      this.videos = Array.isArray(data.videos) ? data.videos : [];
      statEl.textContent = `${this.videos.length} 部作品`;
    } catch (err) {
      console.error('載入 manifest.json 失敗:', err);
      this.videos = [];
      statEl.textContent = '片庫載入失敗';
      this.showToast('無法載入 videos/manifest.json，請確認透過 HTTP 伺服器開啟。');
    }
  }

  getVideoCacheKey(videoMeta) {
    return computeVideoCacheKey(videoMeta, this.manifestUpdatedAt);
  }

  isFavorite(id) {
    return this.favorites.has(id);
  }

  toggleFavorite(id) {
    if (this.favorites.has(id)) {
      this.favorites.delete(id);
      this.showToast('已移出收藏清單');
    } else {
      this.favorites.add(id);
      this.showToast('已加入我的收藏 ★');
    }
    localStorage.setItem(STORAGE_KEYS.favorites, JSON.stringify([...this.favorites]));
    return this.favorites.has(id);
  }

  getEffectiveStatus(video) {
    return this.statusOverrides[video.id] || video.status || 'published';
  }

  setLocalStatus(id, status) {
    this.statusOverrides[id] = status;
    localStorage.setItem(STORAGE_KEYS.statusOverrides, JSON.stringify(this.statusOverrides));
  }

  navigateHome() {
    window.location.hash = '#/';
  }

  navigateToBgm() {
    window.location.hash = '#/bgm';
  }

  navigateToVideo(id) {
    window.location.hash = `#/video/${encodeURIComponent(id)}`;
  }

  _syncHeaderNav(route) {
    const galLink = document.querySelector('#nav-gallery-link');
    const bgmLink = document.querySelector('#nav-bgm-link');
    if (galLink) galLink.classList.toggle('is-active', route === 'gallery' || route === 'video');
    if (bgmLink) bgmLink.classList.toggle('is-active', route === 'bgm');
    document.querySelector('#nav-guide-link').classList.toggle('is-active', route === 'guide');
    for (const a of document.querySelectorAll('.header-nav-link')) {
      if (a.classList.contains('is-active')) a.setAttribute('aria-current', 'page');
      else a.removeAttribute('aria-current');
    }
  }

  async handleRoute() {
    const hash = window.location.hash || '#/';
    const [route, query] = hash.split('?');
    const params = new URLSearchParams(query);
    const guide = route.match(/^#\/guide(?:\/([a-z-]+))?\/?$/);
    this.guideAbort?.abort();
    this.guideEl.replaceChildren();
    this.guideEl.classList.toggle('hidden', !guide);
    const lab = route === '#/lab/orbit';
    const videoMatch = hash.match(/^#\/video\/([^/?#]+)/);
    const isBgm = /^#\/bgm(?:\/|\?|#|$)/.test(hash);

    try {
      if (guide) {
        this.player.destroy();
        this.gallery.destroy();
        this.bgmLibrary.destroy();
        this.playerEl.classList.add('hidden');
        this.galleryEl.classList.add('hidden');
        this.bgmEl.classList.add('hidden');
        this._syncHeaderNav('guide');
        this.guideAbort = new AbortController();
        const { signal } = this.guideAbort;
        this.guideEl.textContent = '正在載入製作指南…';
        try {
          const { mountGuide } = await import('./guide.js?v=20261212-8');
          if (!signal.aborted) await mountGuide(this, this.guideEl, guide[1], signal);
          if (!signal.aborted) window.scrollTo({ top: 0, behavior: 'instant' });
        } catch (error) {
          if (signal.aborted) return;
          console.error('無法載入製作指南', error);
          this.guideEl.innerHTML = '<div class="empty-state"><h2>指南暫時無法載入</h2><button class="btn">再試一次</button> <a class="btn" href="#/">返回片庫</a></div>';
          this.guideEl.querySelector('button').onclick = () => this.handleRoute();
        }
      } else if (lab || videoMatch) {
        const videoId = lab ? 'orbit' : decodeURIComponent(videoMatch[1]);
        this.gallery.destroy();
        this.bgmLibrary.destroy();
        this.galleryEl.classList.add('hidden');
        this.bgmEl.classList.add('hidden');
        this.playerEl.classList.remove('hidden');
        this._syncHeaderNav('video');
        await this.player.mount(videoId, { lab, params });
        window.scrollTo({ top: 0, behavior: 'instant' });
      } else if (isBgm) {
        this.player.destroy();
        this.gallery.destroy();
        this.playerEl.classList.add('hidden');
        this.galleryEl.classList.add('hidden');
        this.bgmEl.classList.remove('hidden');
        this._syncHeaderNav('bgm');
        await this.bgmLibrary.mount();
        window.scrollTo({ top: 0, behavior: 'instant' });
      } else {
        this.player.destroy();
        this.bgmLibrary.destroy();
        this.playerEl.classList.add('hidden');
        this.bgmEl.classList.add('hidden');
        this.galleryEl.classList.remove('hidden');
        this._syncHeaderNav('gallery');
        this.gallery.mount();
      }
    } catch (err) {
      console.error('路由切換失敗:', err);
      this.showToast('頁面載入發生異常，請重新整理再試。');
    }
  }

  async copyText(text, toastMsg = '已複製到剪貼簿') {
    try {
      await navigator.clipboard.writeText(text);
      this.showToast(toastMsg);
    } catch {
      const ta = document.createElement('textarea');
      ta.value = text;
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      ta.remove();
      this.showToast(toastMsg);
    }
  }

  showToast(message) {
    const container = document.querySelector('#toast-container');
    if (!container) return;
    const item = document.createElement('div');
    item.className = 'toast-item';
    item.textContent = message;
    container.appendChild(item);
    setTimeout(() => {
      item.style.opacity = '0';
      item.style.transition = 'opacity 200ms ease';
      setTimeout(() => item.remove(), 220);
    }, 2400);
  }
}

const app = new CodeReelApp();
window.__CODEREEL_APP__ = app;
app.init();
