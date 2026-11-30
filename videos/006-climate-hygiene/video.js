/**
 * 006-climate-hygiene — 氣候、環境與人類的清潔習慣（16:9 · 274.0s · editorial-warm · yunxi + atelier-breeze）
 * 階段 1：Voice-First 配音定軌與可試聽分鏡預覽骨架
 *  - 已鎖定 7 幕真實人聲切點（0.00s–274.00s）與 37 句逐字一致字幕
 *  - 即時預載並檢視 6 張歸檔 WebP 圖片與外部 climate-bathing.csv 數據筆數
 *  - 階段 2 將替換第 1–3 幕為完整動態圖表與實景分鏡（scenes-part1.js + charts-gfx.js）
 *  - 階段 3 將替換第 4–7 幕為完整分鏡與照護圖解（scenes-part2.js）
 */

import {
  applyCamera,
  clamp,
  createPRNG,
  createTimeline,
  ease,
  lerp,
} from '../../engine/core.js';
import { drawThemeBackground, getTheme, withAlpha } from '../../engine/themes.js';
import {
  FONT_FAMILIES,
  drawAmbientParticles,
  drawImageFrame,
  drawSurfaceCard,
  drawWrappedText,
  getSafeArea,
  roundRectPath,
} from '../../engine/components.js';

/** 依 scripts/tts.py 真實 yunxi (+5%) 人聲時間碼鎖定之 7 幕章節切點 */
export const chapters = [
  { id: '01-hook', title: '三地淋浴頻率真實對比', start: 0.0, end: 39.16 },
  { id: '02-skin-physics', title: '溫濕度與皮膚感受機制', start: 39.16, end: 71.26 },
  { id: '03-global-data', title: '跨國調查、用水條件與冬夏切換', start: 71.26, end: 145.89 },
  { id: '04-indoor-care', title: '冷氣進出、台灣季節與皮膚照護', start: 145.89, end: 194.51 },
  { id: '05-toilet-context', title: '環境設施限制與考古檔案', start: 194.51, end: 223.88 },
  { id: '06-perianal-care', title: '臨床皮膚機制：殘留與反覆摩擦', start: 223.88, end: 248.17 },
  { id: '07-takeaway', title: '日常三原則：沐浴、如廁與洗手', start: 248.17, end: 274.0 },
];

/** 階段 1 基礎轉場對拍音效（階段 2–3 製作正式分鏡時將依畫面動作細化加密） */
export const audioCues = [
  { at: 0.12, sfx: 'rise', gain: 0.32 },
  { at: 39.16, sfx: 'whoosh', gain: 0.34 },
  { at: 71.26, sfx: 'whoosh', gain: 0.34 },
  { at: 145.89, sfx: 'whoosh', gain: 0.34 },
  { at: 194.51, sfx: 'whoosh', gain: 0.34 },
  { at: 223.88, sfx: 'whoosh', gain: 0.34 },
  { at: 248.17, sfx: 'whoosh', gain: 0.34 },
  { at: 272.6, sfx: 'sparkle', gain: 0.32, pitch: 1.04 },
];

const CHAPTER_PREVIEW_META = {
  '01-hook': {
    stageTag: 'ACT 01 / 07 · OPENING COMPARISON',
    summary: '以 2014 年 Euromonitor 同口徑每週平均淋浴次數（巴西約 12、美國約 7、英國約 5）開場，對照三地實景並拋出環境與習慣提問。',
    visuals: ['三地實景對照卡（里約・紐約夏日・倫敦雨夜）', '同口徑 2014 Euromonitor 柱狀主圖（《大西洋月刊》轉載）'],
    images: ['brazil-sunny', 'summer-outdoor', 'cool-rainy-uk'],
    accentMode: 'warm',
  },
  '02-skin-physics': {
    stageTag: 'ACT 02 / 07 · SKIN & HUMIDITY',
    summary: '左右對照高濕環境（汗水蒸發慢、散熱下降、黏膩，CDC）與空氣乾燥（易乾癢脫屑、過熱與搓洗加重刺激，AAD）。',
    visuals: ['雙側皮膚蒸發／乾燥物理剖面動畫（階段 2 實作）', '微霧水珠氛圍側框（warm-shower.webp）'],
    images: ['warm-shower'],
    accentMode: 'cool',
  },
  '03-global-data': {
    stageTag: 'ACT 03 / 07 · SURVEYS & WATER',
    summary: '獨立呈現美／英 YouGov 比例、巴西缺水危機前後 Kantar 變化（15.7→13.8、大聖保羅 12.5）與花王 2020 女性冬夏泡浴缸雙欄圖（64% vs. 36%）。',
    visuals: ['資料涵蓋地區極簡定位地圖＋4 組獨立單位實測圖卡', '外部 climate-bathing.csv 完整欄位數據表連動'],
    images: ['brazil-sunny', 'cool-rainy-uk'],
    accentMode: 'warm',
  },
  '04-indoor-care': {
    stageTag: 'ACT 04 / 07 · INDOOR & DERMATOLOGY',
    summary: '盛夏戶外與冷氣除濕室內雙圖進出對比（ASHRAE），補充台灣北部／東北部冬季濕冷，整理 Harvard Health 與 AAD 5–10 分鐘溫水保濕指引。',
    visuals: ['雙圖進出對比（summer-outdoor vs. cool-indoor）', 'AAD 溫水 5–10 分鐘・按需清潔・微濕保濕步驟圖'],
    images: ['summer-outdoor', 'cool-indoor'],
    accentMode: 'cool',
  },
  '05-toilet-context': {
    stageTag: 'ACT 05 / 07 · ACCESS & ARCHIVE',
    summary: '從極寒戶外缺乏液態水源與設備的實際限制，帶出蘇格蘭惠特霍恩早中世紀出土苔蘚片考古檔案（館藏保留「可能」）。',
    visuals: ['極寒營地實景畫框（cold-camp.webp 鎖焦帳篷）', '蘇格蘭惠特霍恩苔蘚片博物館檔案卡（Future Museum）'],
    images: ['cold-camp'],
    accentMode: 'cool',
  },
  '06-perianal-care': {
    stageTag: 'ACT 06 / 07 · LOCAL IRRITATION',
    summary: '以 PCDS、Cleveland Clinic 與 ASCRS 為據，呈現局部皮膚承受的兩種刺激來源：排泄物殘留消化酶 vs. 反覆用力擦拭／刺激產品。',
    visuals: ['局部刺激雙端平衡圖解（無量化風險、無冬季限定）', '溫和照護對照要點卡（階段 3 實作）'],
    images: ['warm-shower'],
    accentMode: 'warm',
  },
  '07-takeaway': {
    stageTag: 'ACT 07 / 07 · DAILY PRINCIPLES',
    summary: '以三組清爽日常原則收束全片：依狀態彈性沐浴、有條件時溫水輕柔清潔並輕拍乾、依美國疾管署指引以肥皂與流動清水洗手。',
    visuals: ['沐浴 × 如廁 × 洗手三步驟雜誌圖示卡片', '溫和水珠畫框優雅收束定格（階段 3 實作）'],
    images: ['warm-shower'],
    accentMode: 'warm',
  },
};

function formatClock(sec) {
  const s = Math.max(0, Math.floor(sec));
  const m = Math.floor(s / 60);
  const rem = s % 60;
  return `${String(m).padStart(2, '0')}:${String(rem).padStart(2, '0')}`;
}

export function setup(env) {
  const rng = createPRNG(20261130);
  return {
    theme: getTheme(env.meta.theme || 'editorial-warm'),
    timeline: createTimeline(chapters),
    csvData: env.assets?.getData('climateBathing') || { headers: [], rows: [], records: [] },
    particles: Array.from({ length: 34 }, () => ({
      x: rng(),
      y: rng(),
      r: 1.4 + rng() * 2.1,
      vx: (rng() - 0.5) * 0.008,
      vy: -0.003 - rng() * 0.006,
      freq: 0.45 + rng() * 0.9,
      phase: rng() * Math.PI * 2,
      alpha: 0.16 + rng() * 0.24,
      accent: rng() > 0.72,
    })),
  };
}

export function render(ctx, t, env, state) {
  const { width, height, duration } = env;
  const { theme, timeline, particles, csvData } = state;
  const safe = getSafeArea(width, height);
  const scene = timeline.getState(t, 0.35, 0.35);
  const imgs = env.assets?.images || {};
  const subs = env.subtitles || [];
  const meta = CHAPTER_PREVIEW_META[scene.id] || CHAPTER_PREVIEW_META['01-hook'];

  const coolAccent = '#2B6CB0';
  const activeAccent = meta.accentMode === 'cool' ? coolAccent : theme.accent;

  drawThemeBackground(ctx, width, height, theme, t);
  drawAmbientParticles(ctx, width, height, particles, t, { theme, alpha: 0.22 });

  // 頂部進度線與極簡雜誌欄線
  ctx.fillStyle = withAlpha(theme.text, 0.08);
  ctx.fillRect(0, 0, width, 5);
  ctx.fillStyle = activeAccent;
  ctx.fillRect(0, 0, width * clamp(t / Math.max(0.1, duration)), 5);

  ctx.save();
  applyCamera(ctx, width, height, {
    zoom: lerp(1.0, 1.008, scene.progress),
    y: lerp(2, -2, scene.progress),
  });
  ctx.globalAlpha = scene.envelope;

  // 頂部刊頭列
  const headerY = safe.y;
  ctx.save();
  ctx.font = `700 20px ${FONT_FAMILIES.mono}`;
  ctx.fillStyle = activeAccent;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(meta.stageTag, safe.x, headerY + 18);

  // 右側階段標籤與即時時間碼
  const pillText = `STAGE 1 試聽版 · ${formatClock(t)} / ${formatClock(duration)}`;
  ctx.font = `600 19px ${FONT_FAMILIES.mono}`;
  const pillW = ctx.measureText(pillText).width + 32;
  const pillX = safe.x + safe.width - pillW;
  roundRectPath(ctx, pillX, headerY + 2, pillW, 34, 17);
  ctx.fillStyle = withAlpha(activeAccent, 0.12);
  ctx.fill();
  ctx.strokeStyle = withAlpha(activeAccent, 0.35);
  ctx.lineWidth = 1.2;
  ctx.stroke();
  ctx.fillStyle = activeAccent;
  ctx.textAlign = 'center';
  ctx.fillText(pillText, pillX + pillW / 2, headerY + 19);

  // 細分隔線
  ctx.strokeStyle = withAlpha(theme.text, 0.12);
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(safe.x, headerY + 48);
  ctx.lineTo(safe.x + safe.width, headerY + 48);
  ctx.stroke();
  ctx.restore();

  // 主體雙欄：左欄（章節標題、分鏡規劃、時間軸與資產狀態），右欄（歸檔實景預覽畫框）
  const bodyY = headerY + 72;
  const bodyH = safe.height - 80;
  const gap = 42;
  const leftW = Math.round(safe.width * 0.50);
  const rightX = safe.x + leftW + gap;
  const rightW = safe.width - leftW - gap;

  const enter = ease.outCubic(clamp(scene.localTime / 0.55));
  const slideY = lerp(18, 0, enter);

  // 左欄主卡
  drawSurfaceCard(ctx, safe.x, bodyY + slideY, leftW, bodyH, {
    theme,
    radius: 22,
    alpha: 0.96,
  });

  const pad = 34;
  let curY = bodyY + slideY + pad;

  const titleH = drawWrappedText(ctx, scene.title || '', safe.x + pad, curY, leftW - pad * 2, {
    fontSize: 48,
    fontWeight: 800,
    lineHeight: 1.24,
    color: theme.text,
    highlightColor: activeAccent,
  });
  curY += titleH + 18;

  const sumH = drawWrappedText(ctx, meta.summary, safe.x + pad, curY, leftW - pad * 2, {
    fontSize: 25,
    fontWeight: 500,
    lineHeight: 1.5,
    color: theme.textMuted,
  });
  curY += sumH + 26;

  // 預計畫面元件條列
  ctx.font = `700 18px ${FONT_FAMILIES.mono}`;
  ctx.fillStyle = activeAccent;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.fillText('PLANNED VISUALS · 階段 2–3 實作項目', safe.x + pad, curY);
  curY += 30;

  for (const item of meta.visuals) {
    ctx.fillStyle = activeAccent;
    ctx.beginPath();
    ctx.arc(safe.x + pad + 7, curY + 14, 4.5, 0, Math.PI * 2);
    ctx.fill();
    const h = drawWrappedText(ctx, item, safe.x + pad + 24, curY, leftW - pad * 2 - 24, {
      fontSize: 23,
      fontWeight: 600,
      lineHeight: 1.4,
      color: theme.text,
    });
    curY += h + 12;
  }

  // 左欄底部：本幕進度條 ＋ 已就緒資產檢查燈號
  const footerY = bodyY + slideY + bodyH - 134;
  ctx.strokeStyle = withAlpha(theme.text, 0.1);
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(safe.x + pad, footerY);
  ctx.lineTo(safe.x + leftW - pad, footerY);
  ctx.stroke();

  const activeSubIdx = subs.findIndex((s) => t >= s.start && t <= s.end);
  const subLabel = activeSubIdx >= 0
    ? `口播進度：第 ${String(activeSubIdx + 1).padStart(2, '0')} / ${subs.length} 句`
    : `本幕區間：${formatClock(scene.start)} – ${formatClock(scene.end)}`;

  ctx.font = `600 20px ${FONT_FAMILIES.mono}`;
  ctx.fillStyle = theme.text;
  ctx.textBaseline = 'top';
  ctx.fillText(subLabel, safe.x + pad, footerY + 18);

  const barY = footerY + 52;
  const barW = leftW - pad * 2;
  roundRectPath(ctx, safe.x + pad, barY, barW, 10, 5);
  ctx.fillStyle = withAlpha(theme.text, 0.1);
  ctx.fill();
  roundRectPath(ctx, safe.x + pad, barY, Math.max(12, barW * clamp(scene.progress)), 10, 5);
  ctx.fillStyle = activeAccent;
  ctx.fill();

  const imgLoadedCount = Object.values(imgs).filter((v) => v?.ok).length;
  const csvRowCount = (csvData?.rows || []).length;
  ctx.font = `500 19px ${FONT_FAMILIES.mono}`;
  ctx.fillStyle = theme.textMuted;
  ctx.fillText(
    `✓ 音軌：yunxi (+5%) · BGM：atelier-breeze · 預載圖：${imgLoadedCount} 張 · CSV：${csvRowCount} 筆`,
    safe.x + pad,
    barY + 26
  );

  // 右欄：預載實景畫框檢視（單圖、雙圖或三圖自動排列，控制單圖寬度 ≤ 760px 保持銳利）
  const imgKeys = meta.images;
  if (imgKeys.length === 1) {
    const k = imgKeys[0];
    const frameH = Math.min(bodyH - 20, Math.round(rightW * 0.66));
    const frameY = bodyY + Math.round((bodyH - frameH) / 2);
    drawImageFrame(ctx, imgs[k], rightX, frameY, rightW, frameH, {
      theme,
      frameStyle: 'archival',
      progress: scene.progress,
      reveal: 'fade',
      revealProgress: clamp(scene.localTime / 0.6),
      kenBurns: { zoomFrom: 1.0, zoomTo: 1.04, panX: 0, panY: 0 },
      badge: `PRELOADED · ${k}.webp`,
    });
  } else if (imgKeys.length === 2) {
    const cardGap = 24;
    const cardH = Math.round((bodyH - cardGap) / 2);
    imgKeys.forEach((k, idx) => {
      drawImageFrame(ctx, imgs[k], rightX, bodyY + idx * (cardH + cardGap), rightW, cardH, {
        theme,
        frameStyle: 'card',
        progress: scene.progress,
        reveal: 'fade',
        revealProgress: clamp((scene.localTime - idx * 0.2) / 0.55),
        kenBurns: { zoomFrom: 1.0, zoomTo: 1.035, panX: 0, panY: 0 },
        badge: `0${idx + 1} · ${k}.webp`,
      });
    });
  } else {
    // 3 圖：上 1 寬卡 + 下 2 並排卡（第 1 幕三地預覽）
    const cardGap = 20;
    const topH = Math.round(bodyH * 0.52);
    const botH = bodyH - topH - cardGap;
    const halfW = Math.round((rightW - cardGap) / 2);
    drawImageFrame(ctx, imgs[imgKeys[0]], rightX, bodyY, rightW, topH, {
      theme,
      frameStyle: 'card',
      progress: scene.progress,
      reveal: 'fade',
      revealProgress: clamp(scene.localTime / 0.55),
      kenBurns: { zoomFrom: 1.0, zoomTo: 1.03, panX: 0, panY: 0 },
      badge: '巴西 · 約 12 次/週 (2014 Euromonitor)',
    });
    drawImageFrame(ctx, imgs[imgKeys[1]], rightX, bodyY + topH + cardGap, halfW, botH, {
      theme,
      frameStyle: 'card',
      progress: scene.progress,
      reveal: 'fade',
      revealProgress: clamp((scene.localTime - 0.18) / 0.55),
      badge: '美國 · 約 7 次/週',
    });
    drawImageFrame(ctx, imgs[imgKeys[2]], rightX + halfW + cardGap, bodyY + topH + cardGap, rightW - halfW - cardGap, botH, {
      theme,
      frameStyle: 'card',
      progress: scene.progress,
      reveal: 'fade',
      revealProgress: clamp((scene.localTime - 0.32) / 0.55),
      badge: '英國 · 約 5 次/週',
    });
  }

  ctx.restore();
}
