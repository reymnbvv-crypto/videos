/**
 * 003-etops-history — 雙發動機延程飛行（ETOPS）歷史（8 幕・273.5s・人聲旁白定軌版）
 * 階段 3A：第 1～4 幕（0.00s–126.17s）完整電影級視覺動畫與細節音效已實作完成。
 * 階段 3B 將接續實作第 5～8 幕（126.17s–273.50s）精緻動畫並轉為 published。
 */

import {
  applyCamera,
  clamp,
  createPRNG,
  createTimeline,
  ease,
  invLerp,
  lerp,
} from '../../engine/core.js';
import { drawThemeBackground, getTheme, withAlpha } from '../../engine/themes.js';
import {
  FONT_FAMILIES,
  drawAmbientParticles,
  drawSurfaceCard,
  drawTag,
  drawTitleBlock,
  drawWrappedText,
  getSafeArea,
} from '../../engine/components.js';
import {
  AIRPORT_GROUPS,
  createMapProjection,
  createMapScratchCanvas,
  drawAirportMarkers,
  drawAviationMapBase,
  drawEtopsCoverageLayer,
  drawGreatCircleRoute,
} from './map-data.js';
import {
  renderScene01Hook,
  renderScene02Rule60,
  renderScene03Trijet,
  renderScene04Breakthrough,
} from './scenes-part1.js';

/** 依 scripts/tts.py 真實人聲時間碼鎖定之 8 幕章節切點 */
export const chapters = [
  { id: '01-hook', title: '消失的兩具引擎', start: 0.0, end: 26.33 },
  { id: '02-rule60', title: '1953 年的 60 分鐘規則', start: 26.33, end: 52.6 },
  { id: '03-trijet', title: '三巨頭的代表機型', start: 52.6, end: 93.97 },
  { id: '04-breakthrough', title: '渦扇革命與 1985 里程碑', start: 93.97, end: 126.17 },
  { id: '05-redundancy', title: '系統備援與維修哲學', start: 126.17, end: 161.44 },
  { id: '06-reshuffle', title: '三巨頭命運分岔', start: 161.44, end: 202.45 },
  { id: '07-extreme', title: '最高 370 分鐘新極限', start: 202.45, end: 236.45 },
  { id: '08-legacy', title: '四發謝幕與全球航網', start: 236.45, end: 273.5 },
];

/** 36 句精準口播時間碼（供各幕子動畫毫秒級對拍） */
export const LINE_TIMES = [
  [0.3, 7.28], [7.63, 12.15], [12.5, 20.18], [20.58, 25.98],
  [26.68, 31.69], [32.04, 37.68], [38.03, 44.78], [45.13, 52.25],
  [52.95, 59.7], [60.05, 67.87], [68.22, 77.1], [77.45, 84.72], [85.07, 93.62],
  [94.32, 102.07], [102.42, 109.16], [109.51, 117.46], [117.81, 125.82],
  [126.52, 132.5], [132.85, 138.61], [138.96, 146.3], [146.65, 153.54], [153.89, 161.09],
  [161.79, 169.59], [169.94, 178.25], [178.6, 186.13], [186.53, 193.71], [194.06, 202.1],
  [202.8, 211.25], [211.6, 219.54], [219.89, 228.07], [228.42, 236.08],
  [236.83, 244.44], [244.79, 252.8], [253.2, 261.17], [261.62, 265.46], [265.91, 272.54],
];

/** 精準對拍音效點（第 1～4 幕已細化對齊每個視覺轉折；第 5～8 幕於階段 3B 接續加密） */
export const audioCues = [
  // 第 1 幕：四發→雙發形變、ETOPS 翻牌、戲稱展開、三巨頭時間帶
  { at: 0.12, sfx: 'rise', gain: 0.36 },
  { at: 3.95, sfx: 'slide', gain: 0.28, pitch: 0.95 },
  { at: 7.52, sfx: 'tick', gain: 0.24, pitch: 0.92 },
  { at: 7.72, sfx: 'tick', gain: 0.24, pitch: 1.02 },
  { at: 7.92, sfx: 'chime', gain: 0.3, pitch: 1.08 },
  { at: 12.45, sfx: 'slide', gain: 0.26, pitch: 1.05 },
  { at: 13.85, sfx: 'pop', gain: 0.22, pitch: 0.94 },
  { at: 14.78, sfx: 'pop', gain: 0.22, pitch: 1.06 },
  { at: 15.7, sfx: 'pop', gain: 0.22, pitch: 1.18 },
  { at: 20.42, sfx: 'impact', gain: 0.34, pitch: 0.95 },
  { at: 21.15, sfx: 'pop', gain: 0.24, pitch: 1.05 },

  // 第 2 幕：1953 活塞引擎、空中失效印章、大西洋 60m 航圖與繞行
  { at: 26.33, sfx: 'whoosh', gain: 0.36 },
  { at: 32.15, sfx: 'notify', gain: 0.3, pitch: 0.85 },
  { at: 37.9, sfx: 'slide', gain: 0.3, pitch: 1.02 },
  { at: 40.5, sfx: 'tick', gain: 0.24, pitch: 1.12 },
  { at: 45.05, sfx: 'notify', gain: 0.28, pitch: 0.92 },
  { at: 46.9, sfx: 'tick', gain: 0.24, pitch: 1.04 },

  // 第 3 幕：三巨頭藍圖、波音聚焦、麥道 DC-10 二號引擎高亮、空巴 A300 雙規對照
  { at: 52.6, sfx: 'whoosh', gain: 0.36 },
  { at: 53.2, sfx: 'pop', gain: 0.24, pitch: 0.92 },
  { at: 53.55, sfx: 'pop', gain: 0.24, pitch: 1.04 },
  { at: 53.9, sfx: 'pop', gain: 0.24, pitch: 1.16 },
  { at: 59.98, sfx: 'slide', gain: 0.26, pitch: 1.0 },
  { at: 68.18, sfx: 'pop', gain: 0.3, pitch: 1.08 },
  { at: 77.38, sfx: 'chime', gain: 0.32, pitch: 1.12 },
  { at: 85.0, sfx: 'pop', gain: 0.3, pitch: 1.15 },

  // 第 4 幕：渦扇剖面＋IFSD、1985.02.01 TWA 先行、1985.06 120m 擴張、1986 A310
  { at: 93.97, sfx: 'whoosh', gain: 0.36 },
  { at: 96.8, sfx: 'rise', gain: 0.28, pitch: 1.05 },
  { at: 102.28, sfx: 'chime', gain: 0.32, pitch: 1.06 },
  { at: 109.45, sfx: 'impact', gain: 0.34, pitch: 1.0 },
  { at: 112.0, sfx: 'rise', gain: 0.28, pitch: 1.08 },
  { at: 117.75, sfx: 'chime', gain: 0.32, pitch: 1.16 },

  // 第 5～8 幕基礎轉場打點（階段 3B 深化）
  { at: 126.17, sfx: 'whoosh', gain: 0.36 },
  { at: 138.9, sfx: 'pop', gain: 0.28, pitch: 1.05 },
  { at: 153.8, sfx: 'notify', gain: 0.3, pitch: 1.02 },
  { at: 161.44, sfx: 'whoosh', gain: 0.36 },
  { at: 178.5, sfx: 'impact', gain: 0.34, pitch: 0.9 },
  { at: 194.0, sfx: 'chime', gain: 0.34, pitch: 1.12 },
  { at: 202.45, sfx: 'whoosh', gain: 0.36 },
  { at: 211.5, sfx: 'rise', gain: 0.34 },
  { at: 219.8, sfx: 'chime', gain: 0.34, pitch: 1.18 },
  { at: 236.45, sfx: 'whoosh', gain: 0.36 },
  { at: 244.7, sfx: 'slide', gain: 0.32 },
  { at: 265.8, sfx: 'sparkle', gain: 0.34, pitch: 1.04 },
];

export function setup(env) {
  const rng = createPRNG(19850201);
  return {
    theme: getTheme(env.meta.theme || 'science-blue'),
    timeline: createTimeline(chapters),
    mapScratch: createMapScratchCanvas(1680, 900),
    particles: Array.from({ length: 54 }, () => ({
      x: rng(),
      y: rng(),
      r: 1.1 + rng() * 2.0,
      vx: (rng() - 0.5) * 0.008,
      vy: -0.003 - rng() * 0.007,
      freq: 0.4 + rng() * 1.1,
      phase: rng() * Math.PI * 2,
      alpha: 0.22 + rng() * 0.36,
      accent: rng() > 0.72,
    })),
  };
}

export function render(ctx, t, env, state) {
  const { width, height, duration } = env;
  const { theme, timeline, particles, mapScratch } = state;
  const safe = getSafeArea(width, height);
  const scene = timeline.getState(t, 0.42, 0.42);

  drawThemeBackground(ctx, width, height, theme, t);
  drawAviationHudGrid(ctx, width, height, theme, t);
  drawAmbientParticles(ctx, width, height, particles, t, { theme, alpha: 0.3 });

  // 頂部進度光條
  ctx.fillStyle = withAlpha(theme.accent, 0.85);
  ctx.fillRect(0, 0, width * clamp(t / duration), 4);

  // 頂部航電章節狀態列（安全區上方）
  drawTopHudBar(ctx, safe, scene, theme);

  ctx.save();
  applyCamera(ctx, width, height, {
    zoom: lerp(1.0, 1.015, scene.progress),
    y: lerp(3, -3, scene.progress),
  });
  ctx.globalAlpha = scene.envelope;

  if (scene.id === '01-hook') {
    renderScene01Hook(ctx, t, scene, safe, theme);
  } else if (scene.id === '02-rule60') {
    renderScene02Rule60(ctx, t, scene, safe, theme, mapScratch);
  } else if (scene.id === '03-trijet') {
    renderScene03Trijet(ctx, t, scene, safe, theme);
  } else if (scene.id === '04-breakthrough') {
    renderScene04Breakthrough(ctx, t, scene, safe, theme, mapScratch);
  } else if (scene.id === '06-reshuffle') {
    renderPacificPreview(ctx, t, scene, safe, theme, mapScratch);
  } else if (scene.id === '07-extreme') {
    renderExtremePreview(ctx, t, scene, safe, theme, mapScratch);
  } else {
    renderStage2SkeletonCard(ctx, t, scene, safe, theme);
  }

  ctx.restore();
}

/* ==================== 航電背景與頂部狀態列 ==================== */

function drawAviationHudGrid(ctx, width, height, theme, t) {
  ctx.save();
  ctx.strokeStyle = withAlpha(theme.accent, 0.042);
  ctx.lineWidth = 1;
  const step = 96;
  ctx.beginPath();
  for (let x = step; x < width; x += step) {
    ctx.moveTo(x, 0);
    ctx.lineTo(x, height);
  }
  for (let y = step; y < height; y += step) {
    ctx.moveTo(0, y);
    ctx.lineTo(width, y);
  }
  ctx.stroke();

  const cx = width * 0.5;
  const cy = height * 0.52;
  ctx.strokeStyle = withAlpha(theme.accent, 0.055);
  for (const r of [280, 460, 640]) {
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.stroke();
  }
  const sweep = (t * 0.14) % (Math.PI * 2);
  ctx.strokeStyle = withAlpha(theme.accent, 0.1);
  ctx.beginPath();
  ctx.moveTo(cx, cy);
  ctx.lineTo(cx + Math.cos(sweep) * 640, cy + Math.sin(sweep) * 640);
  ctx.stroke();
  ctx.restore();
}

function drawTopHudBar(ctx, safe, scene, theme) {
  ctx.save();
  const y = safe.y - 44;
  ctx.font = `600 18px ${FONT_FAMILIES.mono}`;
  ctx.fillStyle = withAlpha(theme.accent, 0.85);
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  const chNum = String(scene.index + 1).padStart(2, '0');
  ctx.fillText(`ETOPS HISTORY · CH ${chNum} / 08`, safe.x, y);

  ctx.textAlign = 'right';
  ctx.fillStyle = withAlpha(theme.textMuted, 0.85);
  ctx.fillText(scene.title || '', safe.x + safe.width, y);
  ctx.restore();
}

/* ==================== 第 5～8 幕暫存預覽（將於階段 3B 全面展開） ==================== */

function renderPacificPreview(ctx, t, scene, safe, theme, mapScratch) {
  const mapRect = {
    x: safe.x,
    y: safe.y + 150,
    w: safe.width,
    h: safe.height - 170,
  };
  const proj = createMapProjection('pacific', mapRect);
  const expand = ease.outCubic(clamp(invLerp(162.0, 169.5, t)));
  const minutes = lerp(120, 180, expand);

  drawTitleBlock(ctx, {
    kicker: '1988–1997 · ETOPS-180 & TRI-GIANT RESHUFFLE',
    title: '1988 年 **ETOPS-180** 與三巨頭命運分岔',
    x: safe.x,
    y: safe.y + 12,
    maxWidth: safe.width,
    theme,
    localTime: scene.localTime,
    titleSize: 56,
  });

  drawAviationMapBase(ctx, proj, theme, { badgeText: `太平洋走廊示意 · ${Math.round(minutes)} 分鐘覆蓋` });
  drawEtopsCoverageLayer(ctx, proj, AIRPORT_GROUPS.pacific, minutes, {
    scratchCanvas: mapScratch,
    theme,
    showUncovered: true,
    ringColor: '#38BDF8',
    uncoveredAlpha: 0.3,
  });
  const routeProg = ease.outCubic(clamp(invLerp(164.0, 172.0, t)));
  drawGreatCircleRoute(ctx, proj, ['HND', 'SFO'], { progress: routeProg, color: '#38BDF8', lineWidth: 3.4 });
  drawGreatCircleRoute(ctx, proj, ['LAX', 'HNL', 'SYD'], { progress: routeProg, color: theme.accentSecondary, lineWidth: 3.0 });
  drawAirportMarkers(ctx, proj, AIRPORT_GROUPS.pacific, {
    highlightCodes: ['HND', 'SFO', 'LAX', 'HNL', 'SYD', 'ANC'],
  });
}

function renderExtremePreview(ctx, t, scene, safe, theme, mapScratch) {
  let minutes = 180;
  let badgeLabel = '2007 · FAA Extended Operations (極區與多發納管)';
  if (t >= 211.6) {
    const p330 = ease.inOutCubic(clamp(invLerp(211.6, 219.4, t)));
    minutes = lerp(180, 330, p330);
    badgeLabel = '2011 B777 / 2014 B787 · FAA 330 分鐘';
  }
  if (t >= 219.9) {
    const p370 = ease.inOutCubic(clamp(invLerp(219.9, 227.5, t)));
    minutes = lerp(330, 370, p370);
    badgeLabel = '2014 A350-900 · EASA 最高 370 分鐘（6h10m）';
  }

  drawTitleBlock(ctx, {
    kicker: '2007–2014 · BEYOND 180 TO 370 MINUTES',
    title: `全球遠洋直飛新極限 · **${Math.round(minutes)} 分鐘**`,
    x: safe.x,
    y: safe.y + 8,
    maxWidth: safe.width,
    theme,
    localTime: scene.localTime,
    titleSize: 54,
  });

  const mapRect = {
    x: safe.x,
    y: safe.y + 132,
    w: safe.width,
    h: safe.height - 148,
  };
  const proj = createMapProjection('global', mapRect);
  drawAviationMapBase(ctx, proj, theme, {
    gridStepLon: 30,
    gridStepLat: 20,
    badgeText: `${badgeLabel} · 全球覆蓋示意`,
  });
  drawEtopsCoverageLayer(ctx, proj, AIRPORT_GROUPS.global, minutes, {
    scratchCanvas: mapScratch,
    theme,
    showUncovered: true,
    ringColor: minutes >= 350 ? '#34D399' : '#38BDF8',
    ringFillAlpha: 0.04,
    ringStrokeAlpha: 0.24,
    uncoveredAlpha: 0.34,
  });

  const polarProg = ease.outCubic(clamp(invLerp(205.0, 211.0, t)));
  const southProg = ease.outCubic(clamp(invLerp(225.0, 234.5, t)));
  drawGreatCircleRoute(ctx, proj, ['JFK', 'LYR', 'HND'], { progress: polarProg, color: '#38BDF8', lineWidth: 3.0 });
  drawGreatCircleRoute(ctx, proj, ['AKL', 'EZE'], { progress: southProg, color: theme.accentSecondary, lineWidth: 3.6 });
  drawGreatCircleRoute(ctx, proj, ['SYD', 'SCL'], { progress: southProg, color: '#34D399', lineWidth: 3.2 });
  drawAirportMarkers(ctx, proj, ['JFK', 'HND', 'SYD', 'AKL', 'SCL', 'EZE', 'JNB', 'DXB', 'LHR'], {
    showNames: true,
    highlightCodes: ['AKL', 'EZE', 'SYD', 'SCL'],
  });
}

function renderStage2SkeletonCard(ctx, t, scene, safe, theme) {
  const details = {
    '05-redundancy': {
      kicker: 'CHAPTER 05 · SYSTEM REDUNDANCY',
      title: '不只是引擎耐用\n**單發改降的系統備援哲學**',
      body: '階段 3B 預定視覺：雙發客機大型 X 光透視圖、單發失效高度下降剖面（示意）、APU 備用電源匯流排、獨立電力／液壓與貨艙抑火時限條、以及雙重維修分工／監督驗證圖卡。',
    },
    '08-legacy': {
      kicker: 'CHAPTER 08 · LEGACY & NETWORK',
      title: '四發謝幕與\n**點對點直飛**共存時代',
      body: '階段 3B 預定視覺：最後交付雙卡（2021 A380 → 阿聯酋航空／2023 747-8F → Atlas Air）、轉機樞紐與點對點直飛共存航網，以及高空雙發客機巡航金句收尾。',
    },
  };
  const info = details[scene.id] || details['05-redundancy'];

  drawTitleBlock(ctx, {
    kicker: info.kicker,
    title: info.title,
    x: safe.x,
    y: safe.y + 70,
    maxWidth: safe.width * 0.85,
    theme,
    localTime: scene.localTime,
    titleSize: 68,
  });

  drawSurfaceCard(ctx, safe.x, safe.y + 390, safe.width * 0.82, 220, {
    theme,
    radius: 18,
    accentBar: true,
    accentColor: theme.accent,
  });

  drawTag(ctx, 'STAGE 3B UPCOMING SCENE', safe.x + 32, safe.y + 422, {
    theme,
    color: theme.accentSecondary,
    fontSize: 18,
  });

  drawWrappedText(ctx, info.body, safe.x + 32, safe.y + 474, safe.width * 0.82 - 64, {
    fontSize: 27,
    color: theme.text,
    lineHeight: 1.55,
  });
}
