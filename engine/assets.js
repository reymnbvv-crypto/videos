/**
 * CodeReel Studio 影片資產統一預載模組（圖片 / SVG / CSV / JSON 數據）
 * 在播放器、片庫縮圖與瀏覽器匯出進入第一幀渲染前先完成非同步預載與解碼，
 * 確保第 0 幀不漏圖、Scrubbing 100% 決定性、且同源載入零 CORS 匯出問題。
 */

/** 解析相對路徑為可 fetch / Image 載入的位址（支援 GitHub Pages 子路徑） */
export function resolveAssetUrl(relativePath, baseUrl = '') {
  if (!relativePath) return '';
  const path = String(relativePath).trim();
  if (/^(https?:|data:|blob:|\/)/i.test(path)) return path;
  if (path.startsWith('./') || path.startsWith('../')) return path;
  const cleanBase = String(baseUrl || '').replace(/\/$/, '');
  const cleanPath = path.replace(/^\//, '');
  return cleanBase ? `${cleanBase}/${cleanPath}` : `./${cleanPath}`;
}

/** 輕量 RFC-4180 CSV 解析器（支援引號欄位、逗號與換行），回傳 { headers, rows, records } */
export function parseCSV(text) {
  const src = String(text || '').replace(/^\uFEFF/, '');
  const table = [];
  let row = [];
  let cell = '';
  let inQuotes = false;

  for (let i = 0; i < src.length; i++) {
    const ch = src[i];
    if (inQuotes) {
      if (ch === '"') {
        if (src[i + 1] === '"') {
          cell += '"';
          i++;
        } else {
          inQuotes = false;
        }
      } else {
        cell += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === ',') {
      row.push(cell.trim());
      cell = '';
    } else if (ch === '\r' || ch === '\n') {
      if (ch === '\r' && src[i + 1] === '\n') i++;
      row.push(cell.trim());
      if (row.some((v) => v !== '')) table.push(row);
      row = [];
      cell = '';
    } else {
      cell += ch;
    }
  }
  row.push(cell.trim());
  if (row.some((v) => v !== '')) table.push(row);

  if (!table.length) {
    return { headers: [], rows: [], records: [] };
  }
  const [headers, ...rows] = table;
  const records = rows.map((r) => {
    const obj = {};
    headers.forEach((h, idx) => {
      obj[h] = r[idx] ?? '';
    });
    return obj;
  });
  return { headers, rows, records };
}

/** 計算單支影片的決定性版本短雜湊（供動態 import 防 10 分鐘 GitHub Pages 舊快取） */
export function computeVideoCacheKey(meta = {}, manifestUpdatedAt = '') {
  const seed = [
    manifestUpdatedAt || '',
    ...(meta?.moduleVersion ? [meta.moduleVersion] : []),
    meta?.id || '',
    meta?.status || '',
    meta?.duration ?? '',
    meta?.posterTime ?? '',
    meta?.description || '',
    meta?.generation?.notes || '',
    meta?.audio?.bgm?.track || meta?.audio?.bgm?.preset || '',
  ].join('|');
  let h = 2166136261;
  for (let i = 0; i < seed.length; i++) {
    h ^= seed.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0).toString(36);
}

/** 具備瞬斷自動重試（502/503/504/429 或網路錯誤）的 fetch 封裝，預設繞過過期瀏覽器快取 */
export async function fetchWithRetry(url, options = {}, { retries = 2, retryDelayMs = 450 } = {}) {
  const opts = { cache: 'no-store', ...options };
  let lastError = null;
  let lastResponse = null;

  for (let attempt = 0; attempt <= retries; attempt++) {
    try {
      const targetUrl = attempt === 0
        ? url
        : `${url}${url.includes('?') ? '&' : '?'}retry=${Date.now()}-${attempt}`;
      const res = await fetch(targetUrl, opts);
      if (res.ok || ![429, 502, 503, 504].includes(res.status) || attempt === retries) {
        return res;
      }
      lastResponse = res;
    } catch (err) {
      lastError = err;
      if (attempt === retries) throw err;
    }
    await new Promise((r) => setTimeout(r, retryDelayMs * (attempt + 1)));
  }

  if (lastResponse) return lastResponse;
  throw lastError || new Error(`Fetch 失敗：${url}`);
}

/**
 * 動態載入影片模組（支援版本快取鍵與失敗自動重試）
 * 透過在重試時附加唯一查詢參數，避免 GitHub Pages 部署期間或 Fastly 瞬斷 503 導致 ES Module Map 永久卡在失敗狀態。
 */
export async function importVideoModule(videoId, { cacheKey = '', retries = 2, retryDelayMs = 550 } = {}) {
  const baseUrl = new URL(`../videos/${encodeURIComponent(videoId)}/video.js`, import.meta.url);
  let lastError = null;

  for (let attempt = 0; attempt <= retries; attempt++) {
    const url = new URL(baseUrl.href);
    if (cacheKey) url.searchParams.set('v', String(cacheKey));
    if (attempt > 0) url.searchParams.set('retry', `${Date.now()}-${attempt}`);
    try {
      return await import(url.href);
    } catch (err) {
      lastError = err;
      if (attempt === retries) break;
      await new Promise((r) => setTimeout(r, retryDelayMs * (attempt + 1)));
    }
  }
  throw lastError || new Error(`無法載入影片模組：${videoId}`);
}

/** 載入並解碼單張圖片（同源優先，瞬斷自動重試，失敗不拋出致命例外但記錄錯誤以供回退與驗證） */
export async function loadImageAsset(spec, baseUrl = '', { retries = 2, retryDelayMs = 400 } = {}) {
  const entry = typeof spec === 'string' ? { src: spec } : (spec || {});
  const url = resolveAssetUrl(entry.src, baseUrl);
  const meta = {
    src: entry.src || '',
    url,
    caption: entry.caption || '',
    credit: entry.credit || '',
    focalX: entry.focalX ?? 0.5,
    focalY: entry.focalY ?? 0.5,
  };
  if (!url) {
    return { ...meta, img: null, width: 0, height: 0, ok: false, error: '未設定圖片路徑' };
  }

  const canRetry = !/^(data:|blob:)/i.test(url);
  const maxAttempts = canRetry ? retries : 0;

  const tryLoad = (attempt) => new Promise((resolve) => {
    const img = new Image();
    img.decoding = 'async';
    const targetUrl = attempt === 0
      ? url
      : `${url}${url.includes('?') ? '&' : '?'}retry=${Date.now()}-${attempt}`;
    if (/^https?:/i.test(targetUrl)) {
      img.crossOrigin = 'anonymous';
    }
    const finishOk = async () => {
      try {
        if (typeof img.decode === 'function') await img.decode();
      } catch {
        // 部分 SVG 或已解碼影像在 decode() 時可能忽略，onload 已足夠繪製
      }
      resolve({
        ...meta,
        img,
        width: img.naturalWidth || img.width || 0,
        height: img.naturalHeight || img.height || 0,
        ok: true,
        error: null,
      });
    };
    img.onload = finishOk;
    img.onerror = () => {
      resolve({
        ...meta,
        img: null,
        width: 0,
        height: 0,
        ok: false,
        error: `圖片載入失敗：${url}`,
      });
    };
    img.src = targetUrl;
  });

  let result = await tryLoad(0);
  for (let attempt = 1; !result.ok && attempt <= maxAttempts; attempt++) {
    await new Promise((r) => setTimeout(r, retryDelayMs * attempt));
    result = await tryLoad(attempt);
  }
  return result;
}

/** 載入外部結構化數據檔（自動辨識 .csv / .json，支援瞬斷重試與防舊快取） */
export async function loadDataAsset(spec, baseUrl = '') {
  const entry = typeof spec === 'string' ? { src: spec } : (spec || {});
  const url = resolveAssetUrl(entry.src, baseUrl);
  if (!url) return { src: '', url: '', ok: false, data: null, error: '未設定數據檔路徑' };

  try {
    const res = await fetchWithRetry(url, { cache: 'no-store' });
    if (!res.ok) {
      return { src: entry.src, url, ok: false, data: null, error: `HTTP ${res.status}: ${url}` };
    }
    const isCsv = entry.format === 'csv' || /\.csv(\?.*)?$/i.test(url);
    const data = isCsv ? parseCSV(await res.text()) : await res.json();
    return { src: entry.src, url, format: isCsv ? 'csv' : 'json', ok: true, data, error: null };
  } catch (err) {
    return { src: entry.src, url, ok: false, data: null, error: String(err?.message || err) };
  }
}

/**
 * 合併 meta.json 與 videoModule.assets 宣告，平行預載影片所需的全部圖片與數據素材
 * @param {object} meta - 影片 meta.json
 * @param {object} videoModule - 匯入的 video.js 模組
 * @param {string} baseUrl - 影片資料夾路徑（例如 ./videos/005-media-bgm-showcase）
 */
export async function preloadVideoAssets(meta = {}, videoModule = null, baseUrl = '') {
  const metaAssets = meta?.assets || {};
  const modAssets = videoModule?.assets || {};

  const imageSpecs = { ...(metaAssets.images || {}), ...(modAssets.images || {}) };
  const dataSpecs = { ...(metaAssets.data || {}), ...(modAssets.data || {}) };

  const imageEntries = Object.entries(imageSpecs);
  const dataEntries = Object.entries(dataSpecs);

  const [loadedImages, loadedData] = await Promise.all([
    Promise.all(imageEntries.map(async ([key, spec]) => [key, await loadImageAsset(spec, baseUrl)])),
    Promise.all(dataEntries.map(async ([key, spec]) => [key, await loadDataAsset(spec, baseUrl)])),
  ]);

  const images = Object.fromEntries(loadedImages);
  const data = Object.fromEntries(loadedData);
  const errors = [];

  for (const [key, item] of loadedImages) {
    if (!item.ok) errors.push(`images.${key}: ${item.error}`);
  }
  for (const [key, item] of loadedData) {
    if (!item.ok) errors.push(`data.${key}: ${item.error}`);
  }

  return {
    baseUrl,
    images,
    data,
    errors,
    imageCount: imageEntries.length,
    dataCount: dataEntries.length,
    getImage(key) {
      return images[key] || null;
    },
    getData(key) {
      return data[key]?.data ?? null;
    },
  };
}
