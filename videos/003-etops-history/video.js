/**
 * 003-etops-history — 雙發動機延程飛行（ETOPS）歷史（8 幕・277.5s・人聲旁白定軌版）
 * 階段 2：已完成 Voice-First 精準時間軸、球面大圓航圖模組串接與 8 幕可播放框架。
 * 階段 3A / 3B 將依精準口播時間碼（LINE_TIMES）逐幕深化電影級視覺動畫與細節音效。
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
  roundRectPath,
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

/** 依 scripts/tts.py 真實人聲時間碼鎖定之 8 幕章節切點 */
export const chapters = [
  { id: '01-hook', title: '消失的兩具引擎', start: 0.0, end: 26.45 },
  { id: '02-rule60', title: '1953 年的 60 分鐘規則', start: 26.45, end: 52.94 },
  { id: '03-trijet', title: '三巨頭的代表機型', start: 52.94, end: 95.53 },
  { id: '04-breakthrough', title: '渦扇革命與 1985 里程碑', start: 95.53, end: 128.26 },
  { id: '05-redundancy', title: '系統備援與維修哲學', start: 128.26, end: 163.1 },
  { id: '06-reshuffle', title: '三巨頭命運分岔', start: 163.1, end: 205.16 },
  { id: '07-extreme', title: '最高 370 分鐘新極限', start: 205.16, end: 240.25 },
  { id: '08-legacy', title: '四發謝幕與全球航網', start: 240.25, end: 277.5 },
];

/** 36 句精準口播時間碼（供各幕子動畫與階段 3A/3B 毫秒級對拍） */
export const LINE_TIMES = [
  [0.3, 7.28], [7.63, 12.19], [12.54, 20.3], [20.7, 26.1],
  [26.8, 31.81], [32.16, 37.73], [38.08, 44.99], [45.34, 52.59],
  [53.29, 60.03], [60.38, 68.9], [69.25, 78.18], [78.53, 86.02], [86.37, 95.18],
  [95.88, 103.73], [104.08, 111.08], [111.43, 119.16], [119.51, 127.91],
  [128.61, 134.52], [134.87, 140.55], [140.9, 148.18], [148.53, 155.22], [155.57, 162.75],
  [163.45, 171.15], [171.5, 180.29], [180.64, 188.03], [188.43, 195.68], [196.03, 204.81],
  [205.51, 213.89], [214.24, 222.85], [223.2, 231.7], [232.05, 239.87],
  [240.62, 248.01], [248.36, 256.72], [257.12, 265.01], [265.46, 269.3], [269.75, 276.33],
];

/** 對齊跨幕換氣留白與重點轉折的基礎音效點（階段 3A/3B 將進一步加密對齊細節動作） */
export const audioCues = [
  { at: 0.1, sfx: 'rise', gain: 0.36 },
  { at: 7.55, sfx: 'chime', gain: 0.3, pitch: 1.05 },
  { at: 20.55, sfx: 'impact', gain: 0.34, pitch: 0.96 },
  { at: 26.45, sfx: 'whoosh', gain: 0.38 },
  { at: 38.0, sfx: 'tick', gain: 0.28, pitch: 1.1 },
  { at: 45.25, sfx: 'notify', gain: 0.28, pitch: 0.92 },
  { at: 52.94, sfx: 'whoosh', gain: 0.38 },
  { at: 60.3, sfx: 'pop', gain: 0.3, pitch: 0.96 },
  { at: 69.2, sfx: 'pop', gain: 0.3, pitch: 1.08 },
  { at: 86.3, sfx: 'pop', gain: 0.3, pitch: 1.16 },
  { at: 95.53, sfx: 'whoosh', gain: 0.38 },
  { at: 104.0, sfx: 'chime', gain: 0.32, pitch: 1.06 },
  { at: 111.35, sfx: 'impact', gain: 0.34, pitch: 1.0 },
  { at: 128.26, sfx: 'whoosh', gain: 0.38 },
  { at: 140.8, sfx: 'pop', gain: 0.28, pitch: 1.05 },
  { at: 155.5, sfx: 'notify', gain: 0.3, pitch: 1.02 },
  { at: 163.1, sfx: 'whoosh', gain: 0.38 },
  { at: 180.55, sfx: 'impact', gain: 0.34, pitch: 0.9 },
  { at: 195.95, sfx: 'chime', gain: 0.34, pitch: 1.12 },
  { at: 205.16, sfx: 'whoosh', gain: 0.38 },
  { at: 214.15, sfx: 'rise', gain: 0.34 },
  { at: 223.1, sfx: 'chime', gain: 0.34, pitch: 1.18 },
  { at: 240.25, sfx: 'whoosh', gain: 0.38 },
  { at: 248.3, sfx: 'slide', gain: 0.32 },
  { at: 269.65, sfx: 'sparkle', gain: 0.34, pitch: 1.04 },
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
  const scene = timeline.getState(t, 0.45, 0.45);

  drawThemeBackground(ctx, width, height, theme, t);
  drawAviationHudGrid(ctx, width, height, theme, t);
  drawAmbientParticles(ctx, width, height, particles, t, { theme, alpha: 0.32 });

  // 頂部進度光條
  ctx.fillStyle = withAlpha(theme.accent, 0.85);
  ctx.fillRect(0, 0, width * clamp(t / duration), 4);

  // 頂部航電章節狀態列（安全區上方）
  drawTopHudBar(ctx, safe, scene, theme);

  ctx.save();
  applyCamera(ctx, width, height, {
    zoom: lerp(1.0, 1.018, scene.progress),
    y: lerp(4, -4, scene.progress),
  });
  ctx.globalAlpha = scene.envelope;

  if (scene.id === '02-rule60') {
    renderRule60Preview(ctx, t, scene, safe, theme, mapScratch);
  } else if (scene.id === '04-breakthrough') {
    renderBreakthroughPreview(ctx, t, scene, safe, theme, mapScratch);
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
  ctx.strokeStyle = withAlpha(theme.accent, 0.045);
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

  // 柔和雷達方位弧線
  const cx = width * 0.5;
  const cy = height * 0.52;
  ctx.strokeStyle = withAlpha(theme.accent, 0.06);
  for (const r of [280, 460, 640]) {
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.stroke();
  }
  const sweep = (t * 0.14) % (Math.PI * 2);
  ctx.strokeStyle = withAlpha(theme.accent, 0.12);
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

/* ==================== 航圖預覽章節（驗證 map-data.js 球面幾何與扣空） ==================== */

function renderRule60Preview(ctx, t, scene, safe, theme, mapScratch) {
  const leftW = safe.width * 0.34;
  drawTitleBlock(ctx, {
    kicker: '1953 · U.S. 60-MINUTE RULE',
    title: '60 分鐘\n**備降紅線**',
    subtitle: '以單發巡航速度於靜風下換算，航線每一點皆須位在合格機場 60 分鐘航程內。',
    x: safe.x,
    y: safe.y + 40,
    maxWidth: leftW,
    theme,
    localTime: scene.localTime,
    titleSize: 68,
    subtitleSize: 28,
  });

  // 圖例卡
  drawSurfaceCard(ctx, safe.x, safe.y + 430, leftW, 250, {
    theme,
    radius: 16,
    accentBar: true,
    accentColor: '#EF4444',
  });
  drawWrappedText(
    ctx,
    '圖例（示意）\n• 青藍虛線圓：60 分鐘覆蓋圈\n• 紅斜紋：超出美國雙發 60 分鐘覆蓋範圍\n• 琥珀虛線：沿途機場繞行示意',
    safe.x + 28,
    safe.y + 462,
    leftW - 56,
    { fontSize: 24, color: theme.text, highlightColor: theme.accentSecondary, lineHeight: 1.55 }
  );

  // 右側：北大西洋真實球面航圖
  const mapRect = {
    x: safe.x + leftW + 44,
    y: safe.y + 12,
    w: safe.width - leftW - 44,
    h: safe.height - 32,
  };
  const proj = createMapProjection('northAtlantic', mapRect);
  const ringGrow = ease.outCubic(clamp(invLerp(34.0, 44.0, t)));
  const detourProg = ease.outCubic(clamp(invLerp(45.5, 51.8, t)));

  drawAviationMapBase(ctx, proj, theme, { badgeText: '北大西洋航圖示意 · 60 分鐘單發靜風' });
  drawEtopsCoverageLayer(ctx, proj, AIRPORT_GROUPS.northAtlantic, 60 * ringGrow, {
    scratchCanvas: mapScratch,
    theme,
    showUncovered: ringGrow > 0.25,
    uncoveredAlpha: 0.36 * clamp((ringGrow - 0.25) / 0.75),
  });
  drawGreatCircleRoute(ctx, proj, ['BOS', 'CDG'], {
    progress: clamp(invLerp(41.0, 46.5, t)),
    color: withAlpha(theme.textMuted, 0.55),
    lineWidth: 2.2,
    dashed: true,
    glow: false,
    showPlane: false,
  });
  drawGreatCircleRoute(ctx, proj, ['BOS', 'YQX', 'SFJ', 'KEF', 'SNN', 'CDG'], {
    progress: detourProg,
    color: theme.accentSecondary,
    lineWidth: 3.4,
    dashed: true,
    showPlane: detourProg > 0.05,
  });
  drawAirportMarkers(ctx, proj, AIRPORT_GROUPS.northAtlantic, {
    highlightCodes: ['BOS', 'YQX', 'SFJ', 'KEF', 'CDG'],
  });
}

function renderBreakthroughPreview(ctx, t, scene, safe, theme, mapScratch) {
  const leftW = safe.width * 0.34;
  const expand = ease.inOutCubic(clamp(invLerp(111.4, 118.5, t)));
  const minutes = lerp(60, 120, expand);

  drawTitleBlock(ctx, {
    kicker: '1985–1986 · TRANSATLANTIC BREAKTHROUGH',
    title: '從 60 擴張到\n**120 分鐘**',
    subtitle: '1985.02.01 TWA 767 先行首航波士頓 → 巴黎；同年 6 月 FAA 發布 AC 120-42 最高 120 分鐘指引。',
    x: safe.x,
    y: safe.y + 40,
    maxWidth: leftW,
    theme,
    localTime: scene.localTime,
    titleSize: 64,
    subtitleSize: 27,
  });

  drawSurfaceCard(ctx, safe.x, safe.y + 450, leftW, 230, {
    theme,
    radius: 16,
    accentBar: true,
    accentColor: theme.accentSecondary,
  });
  drawWrappedText(
    ctx,
    `當前備降規劃上限：**${Math.round(minutes)} 分鐘**\n• 1985.02.01 TWA 767-200 先行首航\n• 1985.06 FAA AC 120-42 (120m)\n• 1986 空巴 A310 120m 型別核准`,
    safe.x + 28,
    safe.y + 482,
    leftW - 56,
    { fontSize: 23, color: theme.text, highlightColor: theme.accentSecondary, lineHeight: 1.55 }
  );

  const mapRect = {
    x: safe.x + leftW + 44,
    y: safe.y + 12,
    w: safe.width - leftW - 44,
    h: safe.height - 32,
  };
  const proj = createMapProjection('northAtlantic', mapRect);
  const twaProg = ease.outCubic(clamp(invLerp(104.2, 110.8, t)));

  drawAviationMapBase(ctx, proj, theme, { badgeText: `北大西洋示意 · ${Math.round(minutes)} 分鐘覆蓋` });
  drawEtopsCoverageLayer(ctx, proj, AIRPORT_GROUPS.northAtlantic, minutes, {
    scratchCanvas: mapScratch,
    theme,
    showUncovered: true,
    ringColor: expand > 0.5 ? '#34D399' : '#38BDF8',
    uncoveredAlpha: 0.34,
  });
  drawGreatCircleRoute(ctx, proj, ['BOS', 'CDG'], {
    progress: twaProg,
    color: theme.accentSecondary,
    lineWidth: 4.0,
    showPlane: twaProg > 0.04,
  });
  drawAirportMarkers(ctx, proj, AIRPORT_GROUPS.northAtlantic, {
    highlightCodes: ['BOS', 'CDG', 'KEF', 'TER'],
  });
}

function renderPacificPreview(ctx, t, scene, safe, theme, mapScratch) {
  const mapRect = {
    x: safe.x,
    y: safe.y + 150,
    w: safe.width,
    h: safe.height - 170,
  };
  const proj = createMapProjection('pacific', mapRect);
  const expand = ease.outCubic(clamp(invLerp(164.0, 171.0, t)));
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
  const routeProg = ease.outCubic(clamp(invLerp(166.0, 174.0, t)));
  drawGreatCircleRoute(ctx, proj, ['HND', 'SFO'], { progress: routeProg, color: '#38BDF8', lineWidth: 3.4 });
  drawGreatCircleRoute(ctx, proj, ['LAX', 'HNL', 'SYD'], { progress: routeProg, color: theme.accentSecondary, lineWidth: 3.0 });
  drawAirportMarkers(ctx, proj, AIRPORT_GROUPS.pacific, {
    highlightCodes: ['HND', 'SFO', 'LAX', 'HNL', 'SYD', 'ANC'],
  });
}

function renderExtremePreview(ctx, t, scene, safe, theme, mapScratch) {
  let minutes = 180;
  let badgeLabel = '2007 · FAA Extended Operations (極區與多發納管)';
  if (t >= 214.2) {
    const p330 = ease.inOutCubic(clamp(invLerp(214.2, 222.2, t)));
    minutes = lerp(180, 330, p330);
    badgeLabel = '2011 B777 / 2014 B787 · FAA 330 分鐘';
  }
  if (t >= 223.2) {
    const p370 = ease.inOutCubic(clamp(invLerp(223.2, 230.5, t)));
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

  const polarProg = ease.outCubic(clamp(invLerp(207.5, 213.5, t)));
  const southProg = ease.outCubic(clamp(invLerp(228.0, 237.5, t)));
  drawGreatCircleRoute(ctx, proj, ['JFK', 'LYR', 'HND'], { progress: polarProg, color: '#38BDF8', lineWidth: 3.0 });
  drawGreatCircleRoute(ctx, proj, ['AKL', 'EZE'], { progress: southProg, color: theme.accentSecondary, lineWidth: 3.6 });
  drawGreatCircleRoute(ctx, proj, ['SYD', 'SCL'], { progress: southProg, color: '#34D399', lineWidth: 3.2 });
  drawAirportMarkers(ctx, proj, ['JFK', 'HND', 'SYD', 'AKL', 'SCL', 'EZE', 'JNB', 'DXB', 'LHR'], {
    showNames: true,
    highlightCodes: ['AKL', 'EZE', 'SYD', 'SCL'],
  });
}

/* ==================== 其餘章節（階段 2 定軌骨架卡，將於階段 3A/3B 全面展開） ==================== */

function renderStage2SkeletonCard(ctx, t, scene, safe, theme) {
  const details = {
    '01-hook': {
      kicker: 'CHAPTER 01 · OPENING HOOK',
      title: '消失的兩具引擎\n**ETOPS** 的誕生與三巨頭洗牌',
      body: '階段 3A 預定視覺：四發→雙發客機形變動畫、ETOPS 翻牌儀表展開為「Engines Turn Or Passengers Swim（航空圈戲稱）」，以及波音／空巴／麥道歷史時間軸登場。',
    },
    '03-trijet': {
      kicker: 'CHAPTER 03 · THREE GIANTS',
      title: '波音 707/747 × 麥道 **DC-10** × 空巴 **A300**',
      body: '階段 3A 預定視覺：三欄工程藍圖並排對比——波音四發長程、1964 豁免後麥道 DC-10-30 機尾二號引擎高亮，以及空巴 A300 依 ICAO 90 分鐘早期跨洋與美國 60 分鐘規則對照。',
    },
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
  const info = details[scene.id] || details['01-hook'];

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

  drawTag(ctx, 'STAGE 2 VOICE-FIRST TIMELINE LOCKED', safe.x + 32, safe.y + 422, {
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
