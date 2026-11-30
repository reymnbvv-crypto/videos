/**
 * 006-climate-hygiene — 氣候、環境與人類的清潔習慣（16:9 · 274.0s · editorial-warm · yunxi + atelier-breeze）
 * 階段 2：第 1–3 幕完整畫面、實景卡與實證動態圖表（charts-gfx.js + scenes-part1.js）
 *  - 第 1 幕 01-hook (0.00–39.16s)：已完成（2014 Euromonitor 同口徑主圖＋三地實景卡＋四大驅動因子）
 *  - 第 2 幕 02-skin-physics (39.16–71.26s)：已完成（CDC 高濕蒸發受阻 vs. AAD 乾燥脫屑與過度搓洗剖面）
 *  - 第 3 幕 03-global-data (71.26–145.89s)：已完成（定位圖＋美英 YouGov＋巴西缺水危機＋花王雙欄與 CSV 總表）
 *  - 第 4–7 幕 (145.89–274.00s)：將於階段 3 以 scenes-part2.js 正式替換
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
import {
  renderScene01Hook,
  renderScene02SkinPhysics,
  renderScene03GlobalData,
} from './scenes-part1.js';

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

/** 精準對拍音效點（第 1–3 幕已依畫面動作細化；第 4–7 幕於階段 3 接續加密） */
export const audioCues = [
  // 第 1 幕：三地實景進場、同口徑數據揭曉、轉入四大驅動因子
  { at: 0.12, sfx: 'rise', gain: 0.30 },
  { at: 7.55, sfx: 'slide', gain: 0.24, pitch: 0.98 },
  { at: 11.2, sfx: 'pop', gain: 0.26, pitch: 0.96 },
  { at: 15.9, sfx: 'pop', gain: 0.26, pitch: 1.05 },
  { at: 18.2, sfx: 'pop', gain: 0.26, pitch: 1.14 },
  { at: 20.95, sfx: 'whoosh', gain: 0.30, pitch: 1.04 },
  { at: 26.2, sfx: 'pop', gain: 0.24, pitch: 0.96 },
  { at: 27.6, sfx: 'pop', gain: 0.24, pitch: 1.04 },
  { at: 31.3, sfx: 'pop', gain: 0.24, pitch: 1.12 },
  { at: 33.4, sfx: 'chime', gain: 0.26, pitch: 1.08 },

  // 第 2 幕：排汗散熱 → 高濕受阻 → 空氣乾燥 → 過度刺激提醒
  { at: 39.16, sfx: 'whoosh', gain: 0.34 },
  { at: 43.2, sfx: 'pop', gain: 0.24, pitch: 0.98 },
  { at: 48.25, sfx: 'notify', gain: 0.26, pitch: 0.92 },
  { at: 56.3, sfx: 'slide', gain: 0.28, pitch: 1.06 },
  { at: 62.9, sfx: 'notify', gain: 0.26, pitch: 0.96 },
  { at: 64.1, sfx: 'tick', gain: 0.20, pitch: 1.04 },
  { at: 64.9, sfx: 'tick', gain: 0.20, pitch: 1.12 },

  // 第 3 幕：美國 YouGov → 英國 YouGov → 巴西缺水危機 → 日本花王與 CSV 總覽
  { at: 71.26, sfx: 'whoosh', gain: 0.34 },
  { at: 78.15, sfx: 'chime', gain: 0.26, pitch: 1.0 },
  { at: 86.7, sfx: 'pop', gain: 0.26, pitch: 1.1 },
  { at: 91.95, sfx: 'slide', gain: 0.28, pitch: 1.02 },
  { at: 100.25, sfx: 'tick', gain: 0.24, pitch: 1.06 },
  { at: 103.6, sfx: 'pop', gain: 0.24, pitch: 1.14 },
  { at: 109.4, sfx: 'slide', gain: 0.28, pitch: 0.96 },
  { at: 115.0, sfx: 'notify', gain: 0.26, pitch: 0.94 },
  { at: 123.5, sfx: 'tick', gain: 0.24, pitch: 0.98 },
  { at: 129.3, sfx: 'slide', gain: 0.28, pitch: 1.08 },
  { at: 131.2, sfx: 'pop', gain: 0.26, pitch: 1.02 },
  { at: 138.8, sfx: 'chime', gain: 0.28, pitch: 1.14 },

  // 第 4–7 幕基礎轉場（階段 3 接續細化）
  { at: 145.89, sfx: 'whoosh', gain: 0.34 },
  { at: 194.51, sfx: 'whoosh', gain: 0.34 },
  { at: 223.88, sfx: 'whoosh', gain: 0.34 },
  { at: 248.17, sfx: 'whoosh', gain: 0.34 },
  { at: 272.6, sfx: 'sparkle', gain: 0.32, pitch: 1.04 },
];

/** 第 4–7 幕階段 3 施工前之乾淨預覽卡片資訊 */
const PENDING_PART2_META = {
  '04-indoor-care': {
    stageTag: 'ACT 04 / 07 · INDOOR & DERMATOLOGY',
    summary: '盛夏戶外與冷氣除濕室內雙圖進出對比（ASHRAE），補充台灣北部／東北部冬季濕冷，整理 Harvard Health 與 AAD 5–10 分鐘溫水保濕指引。',
    visuals: ['雙圖進出對比（summer-outdoor vs. cool-indoor）', 'AAD 溫水 5–10 分鐘・按需清潔・微濕保濕步驟圖'],
    images: ['summer-outdoor', 'cool-indoor'],
    accent: '#2B6CB0',
  },
  '05-toilet-context': {
    stageTag: 'ACT 05 / 07 · ACCESS & ARCHIVE',
    summary: '從極寒戶外缺乏液態水源與設備的實際限制，帶出蘇格蘭惠特霍恩早中世紀出土苔蘚片考古檔案（館藏保留「可能」）。',
    visuals: ['極寒營地實景畫框（cold-camp.webp 鎖焦帳篷）', '蘇格蘭惠特霍恩苔蘚片博物館檔案卡（Future Museum）'],
    images: ['cold-camp'],
    accent: '#2B6CB0',
  },
  '06-perianal-care': {
    stageTag: 'ACT 06 / 07 · LOCAL IRRITATION',
    summary: '以 PCDS、Cleveland Clinic 與 ASCRS 為據，呈現局部皮膚承受的兩種刺激來源：排泄物殘留消化酶 vs. 反覆用力擦拭／刺激產品。',
    visuals: ['局部刺激雙端平衡圖解（無量化風險、無冬季限定）', '溫和照護對照要點卡'],
    images: ['warm-shower'],
    accent: '#C94628',
  },
  '07-takeaway': {
    stageTag: 'ACT 07 / 07 · DAILY PRINCIPLES',
    summary: '以三組清爽日常原則收束全片：依狀態彈性沐浴、有條件時溫水輕柔清潔並輕拍乾、依美國疾管署指引以肥皂與流動清水洗手。',
    visuals: ['沐浴 × 如廁 × 洗手三步驟雜誌圖示卡片', '溫和水珠畫框優雅收束定格'],
    images: ['warm-shower'],
    accent: '#0F766E',
  },
};

function formatClock(sec) {
  const s = Math.max(0, Math.floor(sec));
  const m = Math.floor(s / 60);
  const rem = s % 60;
  return `${String(m).padStart(2, '0')}:${String(rem).padStart(2, '0')}`;
}

function renderPendingPart2Card(ctx, t, scene, env, state) {
  const { safe, theme } = state;
  const { duration } = env;
  const imgs = env.assets?.images || {};
  const subs = env.subtitles || [];
  const meta = PENDING_PART2_META[scene.id] || PENDING_PART2_META['04-indoor-care'];
  const activeAccent = meta.accent;

  const headerY = safe.y;
  ctx.save();
  ctx.font = `700 19px ${FONT_FAMILIES.mono}`;
  ctx.fillStyle = activeAccent;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(meta.stageTag, safe.x, headerY + 16);

  const pillText = `階段 3 待製作 · ${formatClock(t)} / ${formatClock(duration)}`;
  ctx.font = `600 18px ${FONT_FAMILIES.mono}`;
  const pillW = ctx.measureText(pillText).width + 30;
  const pillX = safe.x + safe.width - pillW;
  roundRectPath(ctx, pillX, headerY, pillW, 32, 16);
  ctx.fillStyle = withAlpha(activeAccent, 0.12);
  ctx.fill();
  ctx.strokeStyle = withAlpha(activeAccent, 0.34);
  ctx.lineWidth = 1.2;
  ctx.stroke();
  ctx.fillStyle = activeAccent;
  ctx.textAlign = 'center';
  ctx.fillText(pillText, pillX + pillW / 2, headerY + 16);

  ctx.strokeStyle = withAlpha(theme.text, 0.12);
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(safe.x, headerY + 44);
  ctx.lineTo(safe.x + safe.width, headerY + 44);
  ctx.stroke();
  ctx.restore();

  const bodyY = headerY + 66;
  const bodyH = safe.height - 72;
  const gap = 40;
  const leftW = Math.round(safe.width * 0.50);
  const rightX = safe.x + leftW + gap;
  const rightW = safe.width - leftW - gap;
  const enter = ease.outCubic(clamp(scene.localTime / 0.5));
  const slideY = lerp(16, 0, enter);

  drawSurfaceCard(ctx, safe.x, bodyY + slideY, leftW, bodyH, { theme, radius: 22 });

  const pad = 34;
  let curY = bodyY + slideY + pad;
  const titleH = drawWrappedText(ctx, scene.title || '', safe.x + pad, curY, leftW - pad * 2, {
    fontSize: 46,
    fontWeight: 800,
    lineHeight: 1.24,
    color: theme.text,
  });
  curY += titleH + 18;

  const sumH = drawWrappedText(ctx, meta.summary, safe.x + pad, curY, leftW - pad * 2, {
    fontSize: 25,
    fontWeight: 500,
    lineHeight: 1.5,
    color: theme.textMuted,
  });
  curY += sumH + 26;

  ctx.font = `700 18px ${FONT_FAMILIES.mono}`;
  ctx.fillStyle = activeAccent;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.fillText('STAGE 3 · 下一階段畫面實作重點', safe.x + pad, curY);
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

  const footerY = bodyY + slideY + bodyH - 110;
  const activeSubIdx = subs.findIndex((s) => t >= s.start && t <= s.end);
  const subLabel = activeSubIdx >= 0
    ? `口播進度：第 ${String(activeSubIdx + 1).padStart(2, '0')} / ${subs.length} 句`
    : `本幕區間：${formatClock(scene.start)} – ${formatClock(scene.end)}`;
  ctx.font = `600 20px ${FONT_FAMILIES.mono}`;
  ctx.fillStyle = theme.text;
  ctx.fillText(subLabel, safe.x + pad, footerY);

  const barW = leftW - pad * 2;
  roundRectPath(ctx, safe.x + pad, footerY + 34, barW, 10, 5);
  ctx.fillStyle = withAlpha(theme.text, 0.1);
  ctx.fill();
  roundRectPath(ctx, safe.x + pad, footerY + 34, Math.max(12, barW * clamp(scene.progress)), 10, 5);
  ctx.fillStyle = activeAccent;
  ctx.fill();

  const imgKeys = meta.images;
  if (imgKeys.length === 1) {
    const k = imgKeys[0];
    const frameH = Math.min(bodyH - 20, Math.round(rightW * 0.66));
    const frameY = bodyY + Math.round((bodyH - frameH) / 2);
    drawImageFrame(ctx, imgs[k], rightX, frameY, rightW, frameH, {
      theme,
      frameStyle: 'archival',
      progress: scene.progress,
      kenBurns: { zoomFrom: 1.0, zoomTo: 1.04, panX: 0, panY: 0 },
      badge: `PRELOADED · ${k}.webp`,
    });
  } else {
    const cardGap = 24;
    const cardH = Math.round((bodyH - cardGap) / 2);
    imgKeys.forEach((k, idx) => {
      drawImageFrame(ctx, imgs[k], rightX, bodyY + idx * (cardH + cardGap), rightW, cardH, {
        theme,
        frameStyle: 'card',
        progress: scene.progress,
        kenBurns: { zoomFrom: 1.0, zoomTo: 1.035, panX: 0, panY: 0 },
        badge: `0${idx + 1} · ${k}.webp`,
      });
    });
  }
}

export function setup(env) {
  const rng = createPRNG(20261130);
  return {
    theme: getTheme(env.meta.theme || 'editorial-warm'),
    timeline: createTimeline(chapters),
    csvData: env.assets?.getData('climateBathing') || { headers: [], rows: [], records: [] },
    particles: Array.from({ length: 30 }, () => ({
      x: rng(),
      y: rng(),
      r: 1.3 + rng() * 2.0,
      vx: (rng() - 0.5) * 0.007,
      vy: -0.0025 - rng() * 0.005,
      freq: 0.45 + rng() * 0.9,
      phase: rng() * Math.PI * 2,
      alpha: 0.14 + rng() * 0.20,
      accent: rng() > 0.72,
    })),
  };
}

export function render(ctx, t, env, state) {
  const { width, height, duration } = env;
  const { theme, timeline, particles } = state;
  const safe = getSafeArea(width, height);
  state.safe = safe;
  const scene = timeline.getState(t, 0.36, 0.36);

  drawThemeBackground(ctx, width, height, theme, t);
  drawAmbientParticles(ctx, width, height, particles, t, { theme, alpha: 0.18 });

  // 頂部進度細條
  ctx.fillStyle = withAlpha(theme.text, 0.08);
  ctx.fillRect(0, 0, width, 5);
  ctx.fillStyle = theme.accent;
  ctx.fillRect(0, 0, width * clamp(t / Math.max(0.1, duration)), 5);

  ctx.save();
  applyCamera(ctx, width, height, {
    zoom: lerp(1.0, 1.007, scene.progress),
    y: lerp(2, -2, scene.progress),
  });
  ctx.globalAlpha = scene.envelope;

  if (scene.id === '01-hook') {
    renderScene01Hook(ctx, t, scene, env, state);
  } else if (scene.id === '02-skin-physics') {
    renderScene02SkinPhysics(ctx, t, scene, env, state);
  } else if (scene.id === '03-global-data') {
    renderScene03GlobalData(ctx, t, scene, env, state);
  } else {
    renderPendingPart2Card(ctx, t, scene, env, state);
  }

  ctx.restore();
}
