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

/** 載入並解碼單張圖片（同源優先，失敗不拋出致命例外但記錄錯誤以供回退與驗證） */
export async function loadImageAsset(spec, baseUrl = '') {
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

  return new Promise((resolve) => {
    const img = new Image();
    img.decoding = 'async';
    if (/^https?:/i.test(url)) {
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
    img.src = url;
  });
}

/** 載入外部結構化數據檔（自動辨識 .csv / .json） */
export async function loadDataAsset(spec, baseUrl = '') {
  const entry = typeof spec === 'string' ? { src: spec } : (spec || {});
  const url = resolveAssetUrl(entry.src, baseUrl);
  if (!url) return { src: '', url: '', ok: false, data: null, error: '未設定數據檔路徑' };

  try {
    const res = await fetch(url);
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
