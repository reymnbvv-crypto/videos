/**
 * 《格律與光｜Grid & Light》五幕高質感 2D 分鏡繪製模組
 * 全片 15.00 秒（120 BPM · 30 拍 · 900 格），嚴格遵守純函數決定性渲染：
 * 任意時間 t 皆可精準倒拖、逐格檢視與零誤差重現。
 */

import { clamp, ease, invLerp, lerp, spring } from '../../engine/core.js';
import { FONT_FAMILIES, roundRectPath } from '../../engine/components.js';
import {
  PALETTE,
  bezierPoint,
  cubicBezierAt,
  drawDarkBackdrop,
  drawEditorialChrome,
  drawGlassCard,
  drawLightBackdrop,
  drawMaskedText,
  drawPaperCard,
  drawRegistrationMark,
  drawVectorCursor,
} from './materials.js?v=d97c1865f16a';

const FONT_MONO = FONT_FAMILIES.mono;
const FONT_DISPLAY = FONT_FAMILIES.display;
const FONT_SANS = FONT_FAMILIES.sans;

/** 計算 12 欄瑞士網格座標 */
function getSwissGrid(w = 1920, padX = 96, gutter = 24, cols = 12) {
  const innerW = w - padX * 2;
  const colW = (innerW - gutter * (cols - 1)) / cols;
  const xOf = (colIndex) => padX + colIndex * (colW + gutter);
  const wOf = (span) => colW * span + gutter * (span - 1);
  return { padX, gutter, cols, colW, innerW, xOf, wOf };
}

/** 繪製頂層細微 12 欄輔助網格 */
function drawSwissGuides(ctx, w, h, progress, { alpha = 1, yTop = 82, yBot = 924, dark = false, showLabels = false } = {}) {
  if (progress <= 0.005 || alpha <= 0.005) return;
  const g = getSwissGrid(w);
  const lineCol = dark ? 'rgba(255,251,242,0.06)' : 'rgba(18,18,16,0.08)';
  const labelCol = dark ? 'rgba(255,251,242,0.34)' : 'rgba(18,18,16,0.38)';

  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.strokeStyle = lineCol;
  ctx.lineWidth = 1;

  for (let i = 0; i < g.cols; i++) {
    const p = clamp((progress - i * 0.025) / 0.68, 0, 1);
    const e = ease.outExpo(p);
    if (e <= 0.001) continue;
    const x0 = g.xOf(i);
    const yEnd = lerp(yTop, yBot, e);
    ctx.beginPath();
    ctx.moveTo(x0, yTop);
    ctx.lineTo(x0, yEnd);
    ctx.stroke();

    if (showLabels) {
      ctx.save();
      ctx.globalAlpha = alpha * ease.outCubic(clamp((p - 0.2) / 0.6, 0, 1));
      ctx.font = `500 18px ${FONT_MONO}`;
      ctx.fillStyle = labelCol;
      ctx.textAlign = 'left';
      ctx.textBaseline = 'top';
      ctx.fillText(String(i + 1).padStart(2, '0'), x0 + 6, yTop + 16);
      ctx.restore();
    }
  }

  // 右端收邊線
  const pe = ease.outExpo(clamp((progress - 0.28) / 0.65, 0, 1));
  if (pe > 0.001) {
    ctx.beginPath();
    ctx.moveTo(w - g.padX, yTop);
    ctx.lineTo(w - g.padX, lerp(yTop, yBot, pe));
    ctx.stroke();
  }
  ctx.restore();
}

/* ==================== ACT 01 (0.00 – 3.00s)：格線初啟 ==================== */

export function renderAct1Grid(ctx, w, h, t, assets) {
  drawLightBackdrop(ctx, w, h, assets.lightGrain, t);

  // 退場收合進度（2.45s -> 3.00s match-cut 滑入 Act 2 便當格）
  const exitU = ease.inOutQuart(invLerp(2.42, 3.0, t));
  const gridProg = ease.outExpo(invLerp(0.0, 0.95, t));

  drawSwissGuides(ctx, w, h, gridProg, {
    alpha: lerp(1.0, 0.35, exitU),
    yTop: 82,
    yBot: 916,
    showLabels: true,
  });

  // 頂部精簡眉標
  drawEditorialChrome(ctx, w, h, {
    dark: false,
    actIndex: '01',
    actName: 'GRID',
    t,
    alpha: ease.outCubic(invLerp(0.05, 0.55, t)),
  });

  // 中心朱砂精密十字準線（0.00s -> 0.50s 展開，隨標題登場退至柔和輔助線）
  const crossP = ease.outExpo(invLerp(0.0, 0.52, t));
  const ruleY = 548;
  const lineHalf = lerp(0, (w - 192) / 2, crossP);
  const crossFade = 1 - exitU;

  ctx.save();
  ctx.globalAlpha = crossFade;
  ctx.strokeStyle = PALETTE.light.accent;
  ctx.lineWidth = lerp(2.6, 1.5, ease.outCubic(invLerp(0.4, 1.1, t)));
  ctx.beginPath();
  ctx.moveTo(w / 2 - lineHalf, ruleY);
  ctx.lineTo(w / 2 + lineHalf, ruleY);
  ctx.stroke();

  // 中央印刷對位準星
  const regAlpha = (1 - ease.inOutCubic(invLerp(0.45, 0.85, t))) * crossFade;
  drawRegistrationMark(ctx, w / 2, ruleY, lerp(18, 42, crossP), PALETTE.light.accent, regAlpha);
  // 左右端點十字標記
  const cornerA = ease.outCubic(invLerp(0.32, 0.72, t)) * crossFade;
  drawRegistrationMark(ctx, 96, ruleY, 9, PALETTE.light.inkMuted, cornerA * 0.65);
  drawRegistrationMark(ctx, w - 96, ruleY, 9, PALETTE.light.inkMuted, cornerA * 0.65);
  ctx.restore();

  // 巨型主標：「格律」+「FORMA」（Beat 1 = 0.50s 精準遮罩升起 + 極短印刷套色錯位）
  const pLeft = spring(Math.max(0, t - 0.34), { stiffness: 195, damping: 21 });
  const pRight = spring(Math.max(0, t - 0.42), { stiffness: 185, damping: 20 });
  const exitShift = exitU * 140;
  const chromL = Math.max(0, 1 - invLerp(0.46, 0.92, t)) * (t > 0.36 ? 9 : 0);
  const chromR = Math.max(0, 1 - invLerp(0.54, 0.98, t)) * (t > 0.44 ? -8 : 0);

  drawMaskedText(ctx, '格律', 96, 492 - exitShift * 0.45, clamp(pLeft * (1 - exitU), 0, 1), {
    font: `800 228px ${FONT_SANS}`,
    color: PALETTE.light.ink,
    align: 'left',
    letterSpacing: '-6px',
    ascHeight: 240,
    descHeight: 36,
    chromaticOffset: chromL,
  });

  drawMaskedText(ctx, 'FORMA', w - 96, 488 - exitShift * 0.45, clamp(pRight * (1 - exitU), 0, 1), {
    font: `800 184px ${FONT_DISPLAY}`,
    color: PALETTE.light.ink,
    align: 'right',
    letterSpacing: '-9px',
    ascHeight: 200,
    descHeight: 32,
    chromaticOffset: chromR,
  });

  // 下半部對位標題：「與光」+ 作品規格銘牌（Beat 3 = 1.50s）
  const pSub = spring(Math.max(0, t - 0.92), { stiffness: 175, damping: 20 });
  drawMaskedText(ctx, '與光', 96, 678 + exitShift * 0.35, clamp(pSub * (1 - exitU), 0, 1), {
    font: `700 96px ${FONT_SANS}`,
    color: PALETTE.light.accent,
    align: 'left',
    letterSpacing: '6px',
    ascHeight: 112,
    descHeight: 24,
    offsetDir: -1,
  });

  const pMeta = ease.outExpo(invLerp(1.15, 1.85, t)) * (1 - exitU);
  if (pMeta > 0.01) {
    ctx.save();
    ctx.globalAlpha = pMeta;
    ctx.textAlign = 'right';
    ctx.textBaseline = 'alphabetic';

    ctx.font = `700 34px ${FONT_SANS}`;
    ctx.fillStyle = PALETTE.light.ink;
    ctx.fillText('純 2D 動態版面 × 光學介面美學', w - 96, 646 + (1 - pMeta) * 26);

    ctx.font = `500 21px ${FONT_MONO}`;
    ctx.fillStyle = PALETTE.light.inkMuted;
    ctx.fillText('1920 × 1080  ·  60 FPS  ·  900 FRAMES  ·  120 BPM', w - 96, 692 + (1 - pMeta) * 26);

    // 底部輕盈引言徽標（嚴格留白高於字幕區 y <= 880）
    ctx.textAlign = 'left';
    ctx.font = `600 20px ${FONT_MONO}`;
    ctx.fillStyle = PALETTE.light.inkMuted;
    ctx.fillText('EDITION 011  —  CODEREEL STUDIO', 96, 868);
    ctx.textAlign = 'right';
    ctx.fillStyle = PALETTE.light.ink;
    ctx.fillText('CANVAS 2D SHOWREEL', w - 96, 868);
    ctx.restore();
  }

  // 錨定於第 03 欄基準線上的極微旋轉羅盤指示
  const dialA = ease.outCubic(invLerp(0.85, 1.35, t)) * (1 - exitU);
  if (dialA > 0.01) {
    const cx = 414;
    const cy = 648;
    ctx.save();
    ctx.globalAlpha = dialA;
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(t * 0.55);
    ctx.strokeStyle = PALETTE.light.hairlineStrong;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(0, 0, 26, 0, Math.PI * 1.5);
    ctx.stroke();
    ctx.fillStyle = PALETTE.light.accent;
    ctx.beginPath();
    ctx.arc(26, 0, 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    ctx.font = `600 18px ${FONT_MONO}`;
    ctx.fillStyle = PALETTE.light.inkMuted;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText('FIG. 01', cx + 42, cy + 1);
    ctx.restore();
  }
}

/* ==================== ACT 02 (3.00 – 6.50s)：彈性版式 ==================== */

export function renderAct2Bento(ctx, w, h, t, assets) {
  const lt = clamp(t - 3.0, 0, 3.5);
  drawLightBackdrop(ctx, w, h, assets.lightGrain, t);
  drawSwissGuides(ctx, w, h, 1, { alpha: 0.25, yTop: 82, yBot: 916 });

  drawEditorialChrome(ctx, w, h, {
    dark: false,
    actIndex: '02',
    actName: 'LAYOUT',
    t,
    alpha: 1,
  });

  // 退場時卡片組做優雅縮放收攏（5.75s -> 6.50s match-cut 至貝茲舞台）
  const exitU = ease.inOutQuart(invLerp(5.82, 6.5, t));

  // 五張精密便當格卡片：以 12 欄對齊（padX=96, gutter=24）
  const g = getSwissGrid(w);
  const topY = 128;
  const topH = 418;
  const botY = 570;
  const botH = 318;

  // 5.40s 時執行一次流暢的「比例重排」（展示動態網格自適應！）
  const morph = ease.inOutCubic(invLerp(5.32, 5.95, t));
  const c1Span = lerp(5, 4, morph);
  const c2Span = lerp(4, 5, morph);
  const b1Span = lerp(7, 6, morph);

  const innerW = g.innerW;
  const cw1 = (innerW - g.gutter * 2) * (c1Span / 12);
  const cw2 = (innerW - g.gutter * 2) * (c2Span / 12);
  const cw3 = innerW - g.gutter * 2 - cw1 - cw2;

  const bw1 = (innerW - g.gutter) * (b1Span / 12);
  const bw2 = innerW - g.gutter - bw1;

  // 卡片幾何與進場彈簧
  const cards = [
    { key: 'type', x: g.padX, y: topY, w: cw1, h: topH, delay: 0.0 },
    { key: 'palette', x: g.padX + cw1 + g.gutter, y: topY, w: cw2, h: topH, delay: 0.07 },
    { key: 'spring', x: g.padX + cw1 + cw2 + g.gutter * 2, y: topY, w: cw3, h: topH, delay: 0.14 },
    { key: 'controls', x: g.padX, y: botY, w: bw1, h: botH, delay: 0.19 },
    { key: 'telemetry', x: g.padX + bw1 + g.gutter, y: botY, w: bw2, h: botH, delay: 0.25 },
  ];

  // 點擊互動狀態（完全由絕對時間 t 推算）
  const swatchClicked = t >= 4.0;
  const swatchSpring = spring(Math.max(0, t - 4.0), { stiffness: 260, damping: 16 });
  const tabIndex = t >= 4.55 ? 1 : 0; // 4.55s 從「網格」彈跳切換至「曲線」
  const tabPos = spring(Math.max(0, t - 4.55), { stiffness: 280, damping: 22 });
  const toggleSpring = spring(Math.max(0, t - 5.05), { stiffness: 260, damping: 19 });

  for (const c of cards) {
    const enter = spring(Math.max(0, lt - c.delay), { stiffness: 190, damping: 21 });
    if (enter <= 0.002) continue;

    // 退場時除了 spring 卡稍保留向外展開之外，其餘俐落收縮淡出
    const outScale = c.key === 'spring' ? lerp(1, 0.94, exitU) : lerp(1, 0.92, exitU);
    const outAlpha = 1 - exitU;
    const scale = lerp(0.92, 1, enter) * outScale;
    const yOff = (1 - enter) * 44;

    ctx.save();
    ctx.globalAlpha = clamp(enter * 1.4, 0, 1) * outAlpha;
    ctx.translate(c.x + c.w / 2, c.y + c.h / 2 + yOff);
    ctx.scale(scale, scale);
    ctx.translate(-c.w / 2, -c.h / 2);

    drawPaperCard(ctx, 0, 0, c.w, c.h, { radius: 24 });

    if (c.key === 'type') {
      drawTileTypography(ctx, c.w, c.h, lt);
    } else if (c.key === 'palette') {
      drawTilePalette(ctx, c.w, c.h, lt, swatchClicked ? swatchSpring : 0);
    } else if (c.key === 'spring') {
      drawTileSpringGauge(ctx, c.w, c.h, lt);
    } else if (c.key === 'controls') {
      drawTileControls(ctx, c.w, c.h, tabIndex, tabPos, toggleSpring);
    } else if (c.key === 'telemetry') {
      drawTileTelemetry(ctx, c.w, c.h, t, lt, tabPos);
    }
    ctx.restore();
  }

  // 模擬矢量游標：沿著貝茲軌跡自然滑過色票 (4.00s) → 分頁膠囊 (4.55s) → 撥桿開關 (5.05s)
  if (lt > 0.35 && exitU < 0.7) {
    const cPal = cards[1];
    const cCtl = cards[3];
    const pHome = { x: 1580, y: 840 };
    const pSwatch = { x: cPal.x + cPal.w * 0.62, y: cPal.y + cPal.h * 0.56 };
    const pTab = { x: cCtl.x + cCtl.w * 0.305, y: cCtl.y + 206 };
    const pToggle = { x: cCtl.x + cCtl.w * 0.77, y: cCtl.y + 196 };
    const pOut = { x: 1620, y: 260 };

    let cur = pHome;
    let ripple = 0;
    let clickScale = 1;

    if (t < 4.0) {
      const u = ease.inOutCubic(invLerp(3.35, 3.96, t));
      cur = bezierPoint(u, pHome, { x: 1460, y: 660 }, { x: 1220, y: 520 }, pSwatch);
    } else if (t < 4.55) {
      const u = ease.inOutCubic(invLerp(4.14, 4.52, t));
      cur = bezierPoint(u, pSwatch, { x: 960, y: 510 }, { x: 520, y: 620 }, pTab);
    } else if (t < 5.05) {
      const u = ease.inOutCubic(invLerp(4.70, 5.02, t));
      cur = bezierPoint(u, pTab, { x: 560, y: 690 }, { x: 760, y: 690 }, pToggle);
    } else {
      const u = ease.inOutCubic(invLerp(5.26, 5.85, t));
      cur = bezierPoint(u, pToggle, { x: 1120, y: 560 }, { x: 1420, y: 420 }, pOut);
    }

    // 三次點擊瞬間的微縮與漣漪
    for (const clickT of [4.0, 4.55, 5.05]) {
      if (t >= clickT && t < clickT + 0.45) {
        ripple = invLerp(clickT, clickT + 0.45, t);
      }
      if (t >= clickT - 0.04 && t < clickT + 0.14) {
        clickScale = lerp(1, 0.84, Math.sin(invLerp(clickT - 0.04, clickT + 0.14, t) * Math.PI));
      }
    }

    const curAlpha = ease.outCubic(invLerp(3.35, 3.55, t)) * (1 - ease.inCubic(invLerp(5.65, 5.98, t)));
    ctx.save();
    ctx.globalAlpha = curAlpha;
    drawVectorCursor(ctx, cur.x, cur.y, { scale: 1.15 * clickScale, ripple });
    ctx.restore();
  }
}

function drawCardHeader(ctx, index, label, w) {
  ctx.font = `600 18px ${FONT_MONO}`;
  ctx.textBaseline = 'top';
  ctx.textAlign = 'left';
  ctx.fillStyle = PALETTE.light.accent;
  ctx.fillText(index, 34, 28);
  ctx.fillStyle = PALETTE.light.inkMuted;
  ctx.fillText(`  ·  ${label}`, 58, 28);

  ctx.strokeStyle = PALETTE.light.hairline;
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(34, 62);
  ctx.lineTo(w - 34, 62);
  ctx.stroke();
}

function drawTileTypography(ctx, w, h, lt) {
  drawCardHeader(ctx, 'A', 'TYPOGRAPHY · 排版節奏', w);

  // 動態字距呼吸
  const breath = Math.sin(lt * 1.95 - 0.6);
  const trackPx = lerp(-6, 12, (breath + 1) / 2);

  ctx.save();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = `800 132px ${FONT_DISPLAY}`;
  ctx.fillStyle = PALETTE.light.ink;
  if ('letterSpacing' in ctx) ctx.letterSpacing = `${trackPx.toFixed(1)}px`;
  ctx.fillText('Aa', w * 0.5, 212);

  // 卡尺基準線（動態跟隨字距變化）
  const spread = 128 + trackPx * 3.8;
  ctx.strokeStyle = PALETTE.light.accent;
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(w * 0.5 - spread, 122);
  ctx.lineTo(w * 0.5 - spread, 282);
  ctx.moveTo(w * 0.5 + spread, 122);
  ctx.lineTo(w * 0.5 + spread, 282);
  ctx.stroke();

  ctx.setLineDash([4, 5]);
  ctx.strokeStyle = PALETTE.light.hairlineStrong;
  ctx.beginPath();
  ctx.moveTo(34, 260);
  ctx.lineTo(w - 34, 260);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.restore();

  // 底部參數讀取
  const trackEm = (trackPx / 132).toFixed(3);
  ctx.font = `600 20px ${FONT_MONO}`;
  ctx.textBaseline = 'alphabetic';
  ctx.textAlign = 'left';
  ctx.fillStyle = PALETTE.light.inkMuted;
  ctx.fillText('TRACKING', 34, h - 66);
  ctx.fillStyle = PALETTE.light.ink;
  ctx.font = `700 32px ${FONT_MONO}`;
  ctx.fillText(`${trackPx >= 0 ? '+' : ''}${trackEm}em`, 34, h - 28);

  ctx.textAlign = 'right';
  ctx.font = `600 20px ${FONT_MONO}`;
  ctx.fillStyle = PALETTE.light.inkMuted;
  ctx.fillText('OPTICAL SCALE', w - 34, h - 66);
  ctx.fillStyle = PALETTE.light.accent;
  ctx.font = `700 32px ${FONT_MONO}`;
  ctx.fillText('1.618 φ', w - 34, h - 28);
}

function drawTilePalette(ctx, w, h, lt, clickSpring) {
  drawCardHeader(ctx, 'B', 'PALETTE · 克制配色', w);

  const swatches = [
    { name: '棉紙', hex: '#F4EFE5', border: true, darkText: true },
    { name: '濃墨', hex: '#121210', border: false, darkText: false },
    { name: '朱砂', hex: '#D64226', border: false, darkText: false, active: true },
    { name: '赭金', hex: '#C48A28', border: false, darkText: false },
  ];

  const cardW = 104;
  const cardH = 198;
  const gap = (w - 68 - cardW * 4) / 3;
  const baseY = 106;

  swatches.forEach((sw, i) => {
    const enter = spring(Math.max(0, lt - 0.14 - i * 0.06), { stiffness: 220, damping: 19 });
    const lift = sw.active ? clickSpring * 24 : 0;
    const x = 34 + i * (cardW + gap);
    const y = baseY + (1 - enter) * 32 - lift;

    ctx.save();
    ctx.globalAlpha = clamp(enter * 1.4, 0, 1);
    if (sw.active && clickSpring > 0.05) {
      ctx.shadowColor = 'rgba(214, 66, 38, 0.36)';
      ctx.shadowBlur = 24;
      ctx.shadowOffsetY = 14;
    } else {
      ctx.shadowColor = 'rgba(20, 16, 12, 0.10)';
      ctx.shadowBlur = 12;
      ctx.shadowOffsetY = 6;
    }

    roundRectPath(ctx, x, y, cardW, cardH, 16);
    ctx.fillStyle = sw.hex;
    ctx.fill();
    ctx.shadowColor = 'transparent';
    ctx.strokeStyle = sw.border ? PALETTE.light.hairlineStrong : 'rgba(0,0,0,0.06)';
    ctx.lineWidth = sw.active && clickSpring > 0.1 ? 2.5 : 1.2;
    ctx.stroke();

    // 色票底部中文名
    ctx.font = `700 20px ${FONT_SANS}`;
    ctx.fillStyle = sw.darkText ? PALETTE.light.ink : '#FAF7F0';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'alphabetic';
    ctx.fillText(sw.name, x + cardW / 2, y + cardH - 18);

    // 選中朱砂圓點
    if (sw.active && clickSpring > 0.15) {
      ctx.fillStyle = '#FAF7F0';
      ctx.beginPath();
      ctx.arc(x + cardW / 2, y + 26, 6 * clamp(clickSpring, 0, 1.2), 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  });

  // 底部選取狀態列
  ctx.font = `600 20px ${FONT_MONO}`;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = PALETTE.light.inkMuted;
  ctx.fillText(clickSpring > 0.1 ? 'SELECTED SIGNAL' : '4-COLOR SYSTEM', 34, h - 32);

  ctx.textAlign = 'right';
  ctx.fillStyle = clickSpring > 0.1 ? PALETTE.light.accent : PALETTE.light.ink;
  ctx.font = `700 24px ${FONT_MONO}`;
  ctx.fillText(clickSpring > 0.1 ? '#D64226 ✓' : '#121210', w - 34, h - 30);
}

function drawTileSpringGauge(ctx, w, h, lt) {
  drawCardHeader(ctx, 'C', 'PHYSICS · 物理回彈', w);

  const cx = w / 2;
  const cy = 224;
  const r = Math.min(112, w * 0.25);

  const val = spring(Math.max(0, lt - 0.18), { stiffness: 180, damping: 12.5 });
  const pct = Math.round(clamp(val * 100, 0, 128));

  // 外圈刻度環
  for (let i = 0; i < 48; i++) {
    const a = -Math.PI * 0.78 + (i / 47) * (Math.PI * 1.56);
    const major = i % 6 === 0;
    const rIn = r + (major ? 10 : 15);
    const rOut = r + 24;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(a) * rIn, cy + Math.sin(a) * rIn);
    ctx.lineTo(cx + Math.cos(a) * rOut, cy + Math.sin(a) * rOut);
    ctx.strokeStyle = major ? PALETTE.light.inkSoft : PALETTE.light.hairlineStrong;
    ctx.lineWidth = major ? 2 : 1;
    ctx.stroke();
  }

  // 底軌與彈簧朱紅弧線
  const aStart = -Math.PI * 0.78;
  const sweepMax = Math.PI * 1.56;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.arc(cx, cy, r - 6, aStart, aStart + sweepMax);
  ctx.strokeStyle = PALETTE.light.hairline;
  ctx.lineWidth = 14;
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(cx, cy, r - 6, aStart, aStart + sweepMax * clamp(val, 0, 1.12));
  ctx.strokeStyle = PALETTE.light.accent;
  ctx.lineWidth = 14;
  ctx.stroke();

  // 中央等寬數字
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = `700 62px ${FONT_MONO}`;
  ctx.fillStyle = PALETTE.light.ink;
  ctx.fillText(`${pct}%`, cx, cy + 4);

  ctx.font = `600 20px ${FONT_MONO}`;
  ctx.fillStyle = PALETTE.light.inkMuted;
  ctx.fillText('STIFF 180 · DAMP 12.5', cx, h - 34);
}

function drawTileControls(ctx, w, h, tabIndex, tabPos, toggleSpring) {
  drawCardHeader(ctx, 'D', 'MICRO-INTERACTION · 微互動手感', w);

  // 左側：Shared-Element 滑動分頁膠囊
  const segX = 36;
  const segY = 128;
  const segW = Math.min(486, w * 0.50);
  const segH = 92;
  const labels = ['網格', '曲線', '光學'];
  const tabW = (segW - 16) / 3;

  roundRectPath(ctx, segX, segY, segW, segH, 46);
  ctx.fillStyle = PALETTE.light.surfaceSubtle;
  ctx.fill();
  ctx.strokeStyle = PALETTE.light.hairline;
  ctx.lineWidth = 1.2;
  ctx.stroke();

  // 彈性移動中的深墨膠囊
  const pillX = segX + 8 + lerp(0, tabW, tabPos);
  ctx.save();
  ctx.shadowColor = 'rgba(18,18,16,0.18)';
  ctx.shadowBlur = 16;
  ctx.shadowOffsetY = 6;
  roundRectPath(ctx, pillX, segY + 8, tabW, segH - 16, 38);
  ctx.fillStyle = PALETTE.light.ink;
  ctx.fill();
  ctx.restore();

  labels.forEach((lbl, i) => {
    const lx = segX + 8 + tabW * (i + 0.5);
    const activeAmt = i === 0 ? clamp(1 - tabPos, 0, 1) : i === 1 ? clamp(tabPos, 0, 1) : 0;
    ctx.font = `700 26px ${FONT_SANS}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = activeAmt > 0.5 ? '#FAF7F0' : PALETTE.light.inkSoft;
    ctx.fillText(lbl, lx, segY + segH / 2 + 1);
  });

  // 右側：Dieter Rams 式觸感撥桿開關
  const swW = 164;
  const swH = 92;
  const swX = w - 36 - swW;
  const swY = 128;

  roundRectPath(ctx, swX, swY, swW, swH, 46);
  ctx.fillStyle = toggleSpring > 0.35 ? PALETTE.light.accent : PALETTE.light.bgAlt;
  ctx.fill();
  ctx.strokeStyle = toggleSpring > 0.35 ? 'transparent' : PALETTE.light.hairlineStrong;
  ctx.lineWidth = 1.5;
  ctx.stroke();

  const knobR = 36;
  const knobX = lerp(swX + 46, swX + swW - 46, toggleSpring);
  ctx.save();
  ctx.shadowColor = 'rgba(18,18,16,0.22)';
  ctx.shadowBlur = 14;
  ctx.shadowOffsetY = 5;
  ctx.beginPath();
  ctx.arc(knobX, swY + swH / 2, knobR, 0, Math.PI * 2);
  ctx.fillStyle = '#FFFFFF';
  ctx.fill();
  ctx.restore();

  // 中央指示圓點
  ctx.fillStyle = toggleSpring > 0.35 ? PALETTE.light.accent : PALETTE.light.inkMuted;
  ctx.beginPath();
  ctx.arc(knobX, swY + swH / 2, 7, 0, Math.PI * 2);
  ctx.fill();

  // 底部敘述說明
  ctx.font = `500 20px ${FONT_MONO}`;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = PALETTE.light.inkMuted;
  ctx.fillText(tabIndex === 1 ? 'ACTIVE: CUBIC-BEZIER' : 'ACTIVE: 12-COL GRID', segX + 4, h - 34);

  ctx.textAlign = 'right';
  ctx.fillStyle = toggleSpring > 0.35 ? PALETTE.light.accent : PALETTE.light.inkMuted;
  ctx.fillText(toggleSpring > 0.35 ? 'OPTICS · ON' : 'OPTICS · STANDBY', w - 36, h - 34);
}

function drawTileTelemetry(ctx, w, h, t, lt, tabPos) {
  drawCardHeader(ctx, 'E', 'TELEMETRY · 即時繪圖數據', w);

  // 三欄等寬大字數值
  const frameNum = String(Math.round(t * 60)).padStart(4, '0');
  const easeVal = (0.86 + 0.14 * clamp(tabPos, 0, 1)).toFixed(2);
  const cols = [
    { k: 'FRAME', v: frameNum, accent: false },
    { k: 'FPS', v: '60.0', accent: true },
    { k: 'EASE', v: easeVal, accent: false },
  ];

  cols.forEach((col, i) => {
    const cx = 36 + i * ((w - 72) / 3);
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.font = `600 18px ${FONT_MONO}`;
    ctx.fillStyle = PALETTE.light.inkMuted;
    ctx.fillText(col.k, cx, 92);

    ctx.font = `700 44px ${FONT_MONO}`;
    ctx.fillStyle = col.accent ? PALETTE.light.accent : PALETTE.light.ink;
    ctx.fillText(col.v, cx, 120);
  });

  // 簡約動態速度曲線 Sparkline
  const sx = 36;
  const sy = 200;
  const sw = w - 72;
  const sh = 78;

  ctx.strokeStyle = PALETTE.light.hairline;
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(sx, sy + sh);
  ctx.lineTo(sx + sw, sy + sh);
  ctx.stroke();

  const pts = [];
  const samples = 56;
  for (let i = 0; i <= samples; i++) {
    const u = i / samples;
    const wave =
      Math.sin(u * Math.PI * 2.4 + lt * 2.1) * 0.28 +
      Math.sin(u * Math.PI * 5.2 - lt * 1.4) * 0.12 +
      0.5;
    pts.push({
      x: sx + u * sw,
      y: sy + sh - clamp(wave, 0.08, 0.94) * sh,
    });
  }

  // 柔和面積漸層填色
  const areaGrad = ctx.createLinearGradient(0, sy, 0, sy + sh);
  areaGrad.addColorStop(0, 'rgba(214, 66, 38, 0.14)');
  areaGrad.addColorStop(1, 'rgba(214, 66, 38, 0.0)');
  ctx.beginPath();
  ctx.moveTo(pts[0].x, sy + sh);
  pts.forEach((pt) => ctx.lineTo(pt.x, pt.y));
  ctx.lineTo(pts[pts.length - 1].x, sy + sh);
  ctx.closePath();
  ctx.fillStyle = areaGrad;
  ctx.fill();

  ctx.beginPath();
  pts.forEach((pt, i) => (i === 0 ? ctx.moveTo(pt.x, pt.y) : ctx.lineTo(pt.x, pt.y)));
  ctx.strokeStyle = PALETTE.light.ink;
  ctx.lineWidth = 2.6;
  ctx.stroke();

  // 末端朱紅即時掃描點
  const uHead = clamp((lt % 1.8) / 1.8, 0, 1);
  const wHead =
    Math.sin(uHead * Math.PI * 2.4 + lt * 2.1) * 0.28 +
    Math.sin(uHead * Math.PI * 5.2 - lt * 1.4) * 0.12 +
    0.5;
  ctx.fillStyle = PALETTE.light.accent;
  ctx.beginPath();
  ctx.arc(sx + uHead * sw, sy + sh - clamp(wHead, 0.08, 0.94) * sh, 6, 0, Math.PI * 2);
  ctx.fill();
}

/* ==================== ACT 03 (6.50 – 9.50s)：貝茲運動 ==================== */

const BEZIER_PRESETS = [
  { name: '俐落落定', tag: 'SNAP', p: [0.16, 1.0, 0.30, 1.0], start: 6.5 },
  { name: '彈性過衝', tag: 'SPRING', p: [0.34, 1.42, 0.64, 1.0], start: 7.5 },
  { name: '絲綢敘事', tag: 'SILK', p: [0.65, 0.0, 0.35, 1.0], start: 8.5 },
];

export function renderAct3Bezier(ctx, w, h, t, assets) {
  const lt = clamp(t - 6.5, 0, 3.0);
  drawLightBackdrop(ctx, w, h, assets.lightGrain, t);
  drawSwissGuides(ctx, w, h, 1, { alpha: 0.22, yTop: 82, yBot: 916 });

  drawEditorialChrome(ctx, w, h, {
    dark: false,
    actIndex: '03',
    actName: 'MOTION',
    t,
    alpha: 1,
  });

  // 平滑內插三組貝茲人格參數
  let idx = 0;
  let mParams = BEZIER_PRESETS[0].p;
  let cycleU = clamp(lt / 1.0, 0, 1);

  if (lt < 1.0) {
    idx = 0;
    mParams = BEZIER_PRESETS[0].p;
    cycleU = lt;
  } else if (lt < 2.0) {
    idx = 1;
    const blend = ease.outExpo(invLerp(1.0, 1.38, lt));
    mParams = BEZIER_PRESETS[0].p.map((v, i) => lerp(v, BEZIER_PRESETS[1].p[i], blend));
    cycleU = lt - 1.0;
  } else {
    idx = 2;
    const blend = ease.outExpo(invLerp(2.0, 2.38, lt));
    mParams = BEZIER_PRESETS[1].p.map((v, i) => lerp(v, BEZIER_PRESETS[2].p[i], blend));
    cycleU = lt - 2.0;
  }

  const [x1, y1, x2, y2] = mParams;
  const preset = BEZIER_PRESETS[idx];
  const enter = ease.outExpo(invLerp(0.0, 0.55, lt));

  // 左側大型製圖座標盤（數學置中 436×436 區 + 完整容納 y<=1.42 之過衝安全帶）
  const stageX = 112;
  const stageY = 128;
  const stageW = 724;
  const stageH = 744;

  ctx.save();
  ctx.globalAlpha = enter;
  drawPaperCard(ctx, stageX, stageY, stageW, stageH, { radius: 28 });

  const gsize = 428;
  const gx = stageX + (stageW - gsize) / 2;
  const gy = stageY + 244;
  const overH = 188; // 完整收納 P1 (1.42) 與標籤，文字獨立置於框上方

  // 過衝安全區陰影帶 (y > 1.0)
  ctx.fillStyle = 'rgba(214, 66, 38, 0.045)';
  ctx.fillRect(gx, gy - overH, gsize, overH);
  ctx.strokeStyle = 'rgba(214, 66, 38, 0.16)';
  ctx.lineWidth = 1;
  ctx.setLineDash([4, 6]);
  ctx.strokeRect(gx, gy - overH, gsize, overH);
  ctx.setLineDash([]);

  ctx.font = `600 18px ${FONT_MONO}`;
  ctx.fillStyle = PALETTE.light.accent;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'bottom';
  ctx.fillText('OVERSHOOT ZONE  (y > 1.0)', gx, gy - overH - 10);

  // 細緻 4×4 座標格線
  ctx.strokeStyle = PALETTE.light.hairline;
  ctx.lineWidth = 1;
  for (let i = 0; i <= 4; i++) {
    const u = i / 4;
    const lx = gx + u * gsize;
    const ly = gy + u * gsize;
    ctx.beginPath();
    ctx.moveTo(lx, gy);
    ctx.lineTo(lx, gy + gsize);
    ctx.moveTo(gx, ly);
    ctx.lineTo(gx + gsize, ly);
    ctx.stroke();
  }

  // 主軸外框與對角參考虛線
  ctx.strokeStyle = PALETTE.light.hairlineStrong;
  ctx.lineWidth = 1.6;
  ctx.strokeRect(gx, gy, gsize, gsize);

  ctx.setLineDash([6, 8]);
  ctx.beginPath();
  ctx.moveTo(gx, gy + gsize);
  ctx.lineTo(gx + gsize, gy);
  ctx.stroke();
  ctx.setLineDash([]);

  // 軸刻度文字
  ctx.font = `500 18px ${FONT_MONO}`;
  ctx.fillStyle = PALETTE.light.inkMuted;
  ctx.textAlign = 'right';
  ctx.textBaseline = 'middle';
  ctx.fillText('1.4', gx - 16, gy - 0.4 * gsize);
  ctx.fillText('1.0', gx - 16, gy);
  ctx.fillText('0.5', gx - 16, gy + gsize * 0.5);
  ctx.fillText('0.0', gx - 16, gy + gsize);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'top';
  ctx.fillText('TIME  0.0 → 1.0', gx + gsize / 2, gy + gsize + 20);

  const P0 = { x: gx, y: gy + gsize };
  const P1 = { x: gx + x1 * gsize, y: gy + (1 - y1) * gsize };
  const P2 = { x: gx + x2 * gsize, y: gy + (1 - y2) * gsize };
  const P3 = { x: gx + gsize, y: gy };

  // 切線手柄（Tangent Lines）
  ctx.strokeStyle = 'rgba(214, 66, 38, 0.58)';
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.moveTo(P0.x, P0.y);
  ctx.lineTo(P1.x, P1.y);
  ctx.moveTo(P3.x, P3.y);
  ctx.lineTo(P2.x, P2.y);
  ctx.stroke();

  // 主貝茲曲線（濃墨高對比 6.5px）
  ctx.strokeStyle = PALETTE.light.ink;
  ctx.lineWidth = 6.5;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(P0.x, P0.y);
  ctx.bezierCurveTo(P1.x, P1.y, P2.x, P2.y, P3.x, P3.y);
  ctx.stroke();

  // 控制點 P1 / P2 圓環手柄（帶紙色底膠囊防止壓線）
  [
    { pt: P1, lbl: 'P1', side: 1 },
    { pt: P2, lbl: 'P2', side: 1 },
  ].forEach(({ pt, lbl, side }) => {
    ctx.beginPath();
    ctx.arc(pt.x, pt.y, 12.5, 0, Math.PI * 2);
    ctx.fillStyle = PALETTE.light.surface;
    ctx.fill();
    ctx.strokeStyle = PALETTE.light.accent;
    ctx.lineWidth = 4;
    ctx.stroke();

    const lx = pt.x + side * 20;
    ctx.font = `700 18px ${FONT_MONO}`;
    const lw = ctx.measureText(lbl).width;
    ctx.fillStyle = 'rgba(252, 249, 242, 0.92)';
    roundRectPath(ctx, lx - 5, pt.y - 12, lw + 10, 24, 6);
    ctx.fill();

    ctx.fillStyle = PALETTE.light.accent;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(lbl, lx, pt.y + 0.5);
  });

  // 即時沿曲線奔跑的光點與垂直／水平投影線
  const uDot = clamp(cycleU / 0.88, 0, 1);
  const yDot = cubicBezierAt(uDot, x1, y1, x2, y2);
  const dotX = gx + uDot * gsize;
  const dotY = gy + (1 - yDot) * gsize;

  ctx.setLineDash([4, 5]);
  ctx.strokeStyle = 'rgba(214, 66, 38, 0.35)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(dotX, gy + gsize);
  ctx.lineTo(dotX, dotY);
  ctx.moveTo(gx, dotY);
  ctx.lineTo(dotX, dotY);
  ctx.stroke();
  ctx.setLineDash([]);

  ctx.beginPath();
  ctx.arc(dotX, dotY, 18, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(214, 66, 38, 0.18)';
  ctx.fill();
  ctx.beginPath();
  ctx.arc(dotX, dotY, 9.5, 0, Math.PI * 2);
  ctx.fillStyle = PALETTE.light.accent;
  ctx.fill();
  ctx.restore();

  // 右欄：編輯排版宣言 + 方程式 + 殘影競速軌
  const rx = 908;
  const rw = w - 96 - rx;

  ctx.save();
  ctx.globalAlpha = enter;
  ctx.font = `600 20px ${FONT_MONO}`;
  ctx.fillStyle = PALETTE.light.accent;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.fillText(`03  ·  MOTION CURVE  ·  ${preset.tag}`, rx, 168);

  drawMaskedText(ctx, '每一格', rx, 316, ease.outExpo(invLerp(0.05, 0.65, lt)), {
    font: `800 112px ${FONT_SANS}`,
    color: PALETTE.light.ink,
    align: 'left',
    ascHeight: 128,
    descHeight: 20,
  });
  drawMaskedText(ctx, '皆有數學', rx, 444, ease.outExpo(invLerp(0.18, 0.78, lt)), {
    font: `800 112px ${FONT_SANS}`,
    color: PALETTE.light.ink,
    align: 'left',
    ascHeight: 128,
    descHeight: 20,
  });

  // 方程式膠囊（動態量測字寬，排版精準零誤差）
  const eqY = 496;
  roundRectPath(ctx, rx, eqY, rw, 84, 18);
  ctx.fillStyle = PALETTE.light.ink;
  ctx.fill();

  ctx.font = `600 26px ${FONT_MONO}`;
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'left';
  const fnLabel = 'cubic-bezier';
  ctx.fillStyle = '#E8A849';
  ctx.fillText(fnLabel, rx + 30, eqY + 42);
  const fnW = ctx.measureText(fnLabel).width;
  ctx.fillStyle = '#F5F1E8';
  ctx.fillText(
    `(${x1.toFixed(2)}, ${y1.toFixed(2)}, ${x2.toFixed(2)}, ${y2.toFixed(2)})`,
    rx + 30 + fnW + 4,
    eqY + 42
  );

  // 三枚人格切換標籤
  BEZIER_PRESETS.forEach((bp, i) => {
    const px = rx + i * 196;
    const py = 612;
    const active = i === idx;
    roundRectPath(ctx, px, py, 178, 48, 24);
    ctx.fillStyle = active ? PALETTE.light.accentSoft : 'transparent';
    ctx.fill();
    ctx.strokeStyle = active ? PALETTE.light.accent : PALETTE.light.hairlineStrong;
    ctx.lineWidth = active ? 1.8 : 1;
    ctx.stroke();

    ctx.font = `700 20px ${FONT_SANS}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = active ? PALETTE.light.accent : PALETTE.light.inkMuted;
    ctx.fillText(bp.name, px + 89, py + 25);
  });

  // 12 格頻閃洋蔥皮競速軌（保留右側過衝安全延伸帶，真實呈現彈跳回落！）
  const trackY = 742;
  const trackX0 = rx + 28;
  const trackX1 = rx + rw - 118;
  const trackXMax = rx + rw - 28;
  ctx.strokeStyle = PALETTE.light.hairlineStrong;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(trackX0, trackY);
  ctx.lineTo(trackX1, trackY);
  ctx.stroke();

  // 過衝延伸虛線區 (> 1.0)
  ctx.setLineDash([4, 6]);
  ctx.strokeStyle = 'rgba(214, 66, 38, 0.42)';
  ctx.beginPath();
  ctx.moveTo(trackX1, trackY);
  ctx.lineTo(trackXMax, trackY);
  ctx.stroke();
  ctx.setLineDash([]);

  // 印記起點 0.0 / 目標 1.0 刻度
  [
    { x: trackX0, lbl: '0.0' },
    { x: trackX1, lbl: '1.0' },
  ].forEach(({ x: tx, lbl }) => {
    ctx.strokeStyle = PALETTE.light.hairlineStrong;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(tx, trackY - 24);
    ctx.lineTo(tx, trackY + 24);
    ctx.stroke();
    ctx.font = `600 16px ${FONT_MONO}`;
    ctx.fillStyle = PALETTE.light.inkMuted;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'bottom';
    ctx.fillText(lbl, tx, trackY - 28);
  });

  // 12 顆頻閃殘影（等時間間距採樣，間距越密＝越慢！）
  for (let s = 0; s <= 12; s++) {
    const su = s / 12;
    if (su > uDot) break;
    const sy = cubicBezierAt(su, x1, y1, x2, y2);
    const sx = lerp(trackX0, trackX1, sy);
    const fade = 0.14 + 0.55 * (su / Math.max(0.01, uDot));
    ctx.beginPath();
    ctx.arc(sx, trackY, lerp(14, 24, su), 0, Math.PI * 2);
    ctx.strokeStyle = `rgba(18,18,16,${(fade * 0.65).toFixed(3)})`;
    ctx.lineWidth = 2;
    ctx.stroke();
  }

  // 主衝刺光球
  const headX = lerp(trackX0, trackX1, yDot);
  ctx.beginPath();
  ctx.arc(headX, trackY, 26, 0, Math.PI * 2);
  ctx.fillStyle = PALETTE.light.accent;
  ctx.fill();
  ctx.beginPath();
  ctx.arc(headX, trackY, 8, 0, Math.PI * 2);
  ctx.fillStyle = '#FAF7F0';
  ctx.fill();

  ctx.font = `600 18px ${FONT_MONO}`;
  ctx.fillStyle = PALETTE.light.inkMuted;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.fillText('STROBOSCOPIC VELOCITY TRAIL  (Δt = 73ms)', rx, 800);
  ctx.restore();

  // 9.10 -> 9.50s 預告斜向光刃自右緣蓄勢滑入
  if (t > 9.1) {
    const pEdge = ease.inCubic(invLerp(9.1, 9.5, t));
    const seamX = lerp(w + 260, w - 12, pEdge);
    drawOpticalSeamBlade(ctx, seamX, h, 0.20, 0.65 + pEdge * 0.35);
  }
}

/* ==================== ACT 04 (9.50 – 12.50s)：光暗對映 ==================== */

/** 繪製統一構圖之光學儀表介面（同一套座標分別以棉紙亮色／磨砂玻璃暗色算圖！） */
function drawSharedOpticalShowcase(ctx, w, h, t, { dark = false, grain = null } = {}) {
  if (dark) drawDarkBackdrop(ctx, w, h, grain, t);
  else drawLightBackdrop(ctx, w, h, grain, t);

  drawSwissGuides(ctx, w, h, 1, { alpha: dark ? 0.24 : 0.20, yTop: 82, yBot: 916, dark });
  drawEditorialChrome(ctx, w, h, { dark, actIndex: '04', actName: 'OPTICS', t, alpha: 1 });

  const p = dark ? PALETTE.dark : PALETTE.light;
  const lt = clamp(t - 9.5, 0, 3.0);
  const drawCard = (x, y, cw, ch, phase) => {
    if (dark) drawGlassCard(ctx, x, y, cw, ch, { radius: 26, sheenPhase: phase, t });
    else drawPaperCard(ctx, x, y, cw, ch, { radius: 26 });
  };

  // --- 1. 左主舞台：光學光圈與 120 BPM 諧波 ---
  const heroX = 104, heroY = 132, heroW = 876, heroH = 742;
  drawCard(heroX, heroY, heroW, heroH, 0.2);

  // 標頭
  ctx.font = `600 20px ${FONT_MONO}`;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.fillStyle = p.accent;
  ctx.fillText(dark ? 'DARK OPTICS  ·  磨砂光學' : 'LIGHT PAPER  ·  棉紙印刷', heroX + 42, heroY + 36);

  ctx.textAlign = 'right';
  ctx.fillStyle = p.inkMuted;
  ctx.fillText('MODE SPLIT 04', heroX + heroW - 42, heroY + 36);

  // 巨大的光學同心圓光圈（故意置於接縫附近讓亮暗一刀切過！）
  const ringCx = heroX + heroW * 0.56;
  const ringCy = heroY + 340;
  ctx.save();
  ctx.translate(ringCx, ringCy);

  // 外圈刻度
  for (let i = 0; i < 60; i++) {
    const a = (i / 60) * Math.PI * 2 + t * 0.14;
    const major = i % 5 === 0;
    const r0 = major ? 174 : 182;
    const r1 = 194;
    ctx.beginPath();
    ctx.moveTo(Math.cos(a) * r0, Math.sin(a) * r0);
    ctx.lineTo(Math.cos(a) * r1, Math.sin(a) * r1);
    ctx.strokeStyle = major ? p.ink : p.hairlineStrong;
    ctx.lineWidth = major ? 2 : 1;
    ctx.stroke();
  }

  // 多層同心光圈與弧線
  const radii = [152, 122, 92, 62];
  radii.forEach((rr, idx) => {
    ctx.beginPath();
    ctx.rotate((idx % 2 === 0 ? 1 : -1) * (t * 0.22 + idx * 0.4));
    ctx.arc(0, 0, rr, 0, Math.PI * (1.2 + idx * 0.18));
    ctx.strokeStyle = idx === 0 ? p.accent : idx === 1 ? p.gold : p.hairlineStrong;
    ctx.lineWidth = idx === 0 ? 5.5 : idx === 1 ? 3.2 : 1.6;
    ctx.lineCap = 'round';
    ctx.stroke();
  });

  // 中心核點
  if (dark) {
    const glow = ctx.createRadialGradient(0, 0, 2, 0, 0, 56);
    glow.addColorStop(0, 'rgba(240, 90, 60, 0.72)');
    glow.addColorStop(1, 'rgba(240, 90, 60, 0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(0, 0, 56, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = p.accent;
  ctx.beginPath();
  ctx.arc(0, 0, 12, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // 左側疊加大標題
  ctx.font = `800 96px ${FONT_SANS}`;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = p.ink;
  ctx.fillText('光與', heroX + 42, heroY + 266);
  ctx.fillStyle = p.accent;
  ctx.fillText('影。', heroX + 42, heroY + 372);

  // 底部 24 根 120 BPM 諧波均衡條
  const barCount = 24;
  const barBaseY = heroY + heroH - 54;
  const barAreaW = heroW - 84;
  const barGap = 10;
  const barW = (barAreaW - barGap * (barCount - 1)) / barCount;
  const beatPulse = Math.exp(-((t % 0.5) * 6.5));

  for (let i = 0; i < barCount; i++) {
    const u = i / (barCount - 1);
    const envelope = Math.sin(u * Math.PI);
    const bh = 20 + (46 + 44 * beatPulse) * envelope * (0.48 + 0.52 * Math.abs(Math.sin(t * 3.1 + i * 0.55)));
    const bx = heroX + 42 + i * (barW + barGap);
    roundRectPath(ctx, bx, barBaseY - bh, barW, bh, 5);
    ctx.fillStyle = i % 5 === 2 ? p.accent : dark ? 'rgba(245,241,232,0.42)' : 'rgba(18,18,16,0.22)';
    ctx.fill();
  }

  ctx.font = `600 18px ${FONT_MONO}`;
  ctx.fillStyle = p.inkMuted;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'bottom';
  ctx.fillText('120 BPM HARMONIC PULSE  ·  SYNCED', heroX + 42, barBaseY - 122);

  // --- 2. 右上：光學曝光錶 & 色溫光譜條 ---
  const trX = 1008, trY = 132, trW = 808, trH = 356;
  drawCard(trX, trY, trW, trH, 1.8);

  ctx.font = `600 19px ${FONT_MONO}`;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.fillStyle = p.inkMuted;
  ctx.fillText('OPTICAL EXPOSURE & SPECTRUM', trX + 38, trY + 32);

  // 左半曝光刻度指針
  const dCx = trX + 190;
  const dCy = trY + 216;
  const dR = 114;
  ctx.strokeStyle = p.hairlineStrong;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(dCx, dCy, dR, Math.PI * 0.9, Math.PI * 2.1);
  ctx.stroke();

  const evVal = lerp(-0.4, 1.4, ease.inOutCubic(invLerp(0.0, 1.8, lt)));
  const needleA = lerp(Math.PI * 1.15, Math.PI * 1.78, (evVal + 1.0) / 3.0);
  ctx.strokeStyle = p.accent;
  ctx.lineWidth = 4;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(dCx, dCy);
  ctx.lineTo(dCx + Math.cos(needleA) * (dR - 14), dCy + Math.sin(needleA) * (dR - 14));
  ctx.stroke();

  ctx.fillStyle = p.ink;
  ctx.beginPath();
  ctx.arc(dCx, dCy, 9, 0, Math.PI * 2);
  ctx.fill();

  ctx.font = `700 40px ${FONT_MONO}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'top';
  ctx.fillStyle = p.ink;
  ctx.fillText(`${evVal >= 0 ? '+' : ''}${evVal.toFixed(1)} EV`, dCx, dCy + 34);

  // 右半色溫光譜條
  const spX = trX + 356;
  const spW = trW - 356 - 42;
  ctx.textAlign = 'left';
  ctx.font = `700 32px ${FONT_SANS}`;
  ctx.fillStyle = p.ink;
  ctx.fillText(dark ? '暗場光學色溫' : '日間紙面色溫', spX, trY + 118);

  const grad = ctx.createLinearGradient(spX, 0, spX + spW, 0);
  grad.addColorStop(0, '#D64226');
  grad.addColorStop(0.5, '#E9AD4B');
  grad.addColorStop(1, '#E8EEF5');
  roundRectPath(ctx, spX, trY + 190, spW, 34, 17);
  ctx.fillStyle = grad;
  ctx.fill();

  // 滑動指標
  const knobU = dark ? lerp(0.8, 0.28, ease.outExpo(invLerp(0.0, 1.4, lt))) : 0.78;
  const kx = spX + knobU * spW;
  ctx.beginPath();
  ctx.arc(kx, trY + 207, 22, 0, Math.PI * 2);
  ctx.fillStyle = dark ? '#0D0D10' : '#FFFFFF';
  ctx.fill();
  ctx.strokeStyle = p.ink;
  ctx.lineWidth = 4;
  ctx.stroke();

  ctx.font = `600 18px ${FONT_MONO}`;
  ctx.fillStyle = p.inkMuted;
  ctx.fillText('2800K AMBER', spX, trY + 252);
  ctx.textAlign = 'right';
  ctx.fillText('5600K DAYLIGHT', spX + spW, trY + 252);

  // --- 3. 右下：三項工藝指標長條 ---
  const brX = 1008, brY = 516, brW = 808, brH = 358;
  drawCard(brX, brY, brW, brH, 3.1);

  ctx.font = `600 19px ${FONT_MONO}`;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.fillStyle = p.inkMuted;
  ctx.fillText('CRAFT BENCHMARK', brX + 38, brY + 32);

  const metrics = [
    { label: '字距與階層排版  TYPOGRAPHY', pct: 0.98, color: p.ink },
    { label: '材質光影層次  OPTICAL DEPTH', pct: 0.94, color: p.gold },
    { label: '決定性曲線時間軸  MOTION CURVE', pct: 1.0, color: p.accent },
  ];

  metrics.forEach((m, i) => {
    const ry = brY + 86 + i * 78;
    const grow = ease.outExpo(invLerp(0.08 * i, 0.7 + 0.08 * i, lt));
    const fillPct = m.pct * lerp(0.84, 1.0, grow);

    ctx.font = `600 20px ${FONT_SANS}`;
    ctx.fillStyle = p.ink;
    ctx.textAlign = 'left';
    ctx.fillText(m.label, brX + 38, ry);

    ctx.font = `700 22px ${FONT_MONO}`;
    ctx.textAlign = 'right';
    ctx.fillStyle = i === 2 ? p.accent : p.inkSoft;
    ctx.fillText(`${Math.round(fillPct * 100)}%`, brX + brW - 38, ry);

    roundRectPath(ctx, brX + 38, ry + 38, brW - 76, 14, 7);
    ctx.fillStyle = p.hairline;
    ctx.fill();

    roundRectPath(ctx, brX + 38, ry + 38, (brW - 76) * fillPct, 14, 7);
    ctx.fillStyle = m.color;
    ctx.fill();
  });
}

/** 繪製發光斜向光刃接縫 */
function drawOpticalSeamBlade(ctx, seamX, h, tiltRatio = 0.16, intensity = 1) {
  const dx = h * tiltRatio * 0.5;
  ctx.save();
  ctx.globalAlpha = intensity;

  // 寬柔光帶
  const halo = ctx.createLinearGradient(seamX - 60, 0, seamX + 60, 0);
  halo.addColorStop(0, 'rgba(240, 90, 60, 0)');
  halo.addColorStop(0.5, 'rgba(240, 120, 72, 0.42)');
  halo.addColorStop(1, 'rgba(233, 173, 75, 0)');
  ctx.fillStyle = halo;
  ctx.beginPath();
  ctx.moveTo(seamX + dx - 60, 0);
  ctx.lineTo(seamX + dx + 60, 0);
  ctx.lineTo(seamX - dx + 60, h);
  ctx.lineTo(seamX - dx - 60, h);
  ctx.closePath();
  ctx.fill();

  // 銳利白金光芯
  ctx.strokeStyle = '#FFF5E6';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(seamX + dx, 0);
  ctx.lineTo(seamX - dx, h);
  ctx.stroke();

  ctx.restore();
}

export function renderAct4Split(ctx, w, h, t, assets) {
  const lt = clamp(t - 9.5, 0, 3.0);
  const tilt = 0.20; // 斜切張力：剛好切穿主卡右緣並完整避開右卡文字

  // 接縫位置劇本：迅速掃入 45.6% 黃金斜切（10.2–11.45s 駐留供鑑賞與封面擷取！）→ 掃完全屏
  let seamX;
  if (lt < 0.72) {
    seamX = lerp(w + 260, w * 0.456, ease.outExpo(lt / 0.72));
  } else if (lt < 1.95) {
    const breath = Math.sin((lt - 0.72) * 2.1) * 10;
    seamX = w * 0.456 + breath;
  } else {
    seamX = lerp(w * 0.456, -260, ease.inOutQuart(invLerp(1.95, 2.86, lt)));
  }

  // Pass 1：完整棉紙亮色世界
  drawSharedOpticalShowcase(ctx, w, h, t, { dark: false, grain: assets.lightGrain });

  // Pass 2：右側斜切裁切區域渲染暗色磨砂光學世界
  const dx = h * tilt * 0.5;
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(seamX + dx, 0);
  ctx.lineTo(w + 400, 0);
  ctx.lineTo(w + 400, h);
  ctx.lineTo(seamX - dx, h);
  ctx.closePath();
  ctx.clip();

  drawSharedOpticalShowcase(ctx, w, h, t, { dark: true, grain: assets.darkGrain });
  ctx.restore();

  // 光刃接縫本體
  const bladeVis = seamX > -220 && seamX < w + 220;
  if (bladeVis) {
    drawOpticalSeamBlade(ctx, seamX, h, tilt, 1.0);

    // 貼齊接縫兩側的精緻微型標籤（「LIGHT」vs「DARK」）
    const tagAlpha = clamp(1 - Math.abs(seamX - w * 0.46) / 520, 0, 1);
    if (tagAlpha > 0.05) {
      ctx.save();
      ctx.globalAlpha = tagAlpha;
      const midY = 106;
      const tagX = seamX + dx * (1 - (2 * midY) / h);
      ctx.font = `700 18px ${FONT_MONO}`;
      ctx.textBaseline = 'middle';

      // 左亮側標籤
      ctx.textAlign = 'right';
      ctx.fillStyle = PALETTE.light.ink;
      ctx.fillText('← LIGHT PAPER', tagX - 24, midY);

      // 右暗側標籤
      ctx.textAlign = 'left';
      ctx.fillStyle = PALETTE.dark.ink;
      ctx.fillText('DARK OPTICS →', tagX + 24, midY);
      ctx.restore();
    }
  }
}

/* ==================== ACT 05 (12.50 – 15.00s)：留白落款 ==================== */

export function renderAct5Finale(ctx, w, h, t, assets) {
  const lt = clamp(t - 12.5, 0, 2.5);
  drawDarkBackdrop(ctx, w, h, assets.darkGrain, t);
  drawSwissGuides(ctx, w, h, 1, { alpha: 0.14, yTop: 82, yBot: 916, dark: true });

  drawEditorialChrome(ctx, w, h, {
    dark: true,
    actIndex: '05',
    actName: 'FINALE',
    t,
    alpha: clamp(1 - invLerp(1.85, 2.48, lt) * 0.35, 0, 1),
  });

  const cx = w / 2;
  const markCy = 362;
  const monoIn = spring(Math.max(0, lt - 0.02), { stiffness: 155, damping: 18 });

  // 背後極柔暖光光暈
  const halo = ctx.createRadialGradient(cx, markCy + 40, 10, cx, markCy + 40, 420);
  halo.addColorStop(0, 'rgba(240, 90, 60, 0.18)');
  halo.addColorStop(0.55, 'rgba(233, 173, 75, 0.06)');
  halo.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = halo;
  ctx.fillRect(0, 0, w, h);

  // 雕塑感幾何品牌徽記：四組精密瑞士弧線交疊 + 單顆朱砂核心點
  ctx.save();
  ctx.translate(cx, markCy);
  const rotSettle = lerp(-Math.PI * 0.35, 0, ease.outExpo(invLerp(0.0, 1.15, lt)));
  ctx.rotate(rotSettle);
  ctx.scale(lerp(0.65, 1.0, monoIn), lerp(0.65, 1.0, monoIn));

  const r = 82;
  const offsets = [
    { x: -16, y: -16, a0: Math.PI * 0.08, a1: Math.PI * 1.15, col: 'rgba(245,241,232,0.92)' },
    { x: 16, y: -16, a0: Math.PI * 0.58, a1: Math.PI * 1.65, col: 'rgba(245,241,232,0.52)' },
    { x: 16, y: 16, a0: Math.PI * 1.08, a1: Math.PI * 2.15, col: 'rgba(233,173,75,0.85)' },
    { x: -16, y: 16, a0: Math.PI * 1.58, a1: Math.PI * 2.65, col: 'rgba(240,90,60,0.92)' },
  ];
  ctx.lineCap = 'round';
  offsets.forEach((o) => {
    ctx.beginPath();
    ctx.arc(o.x, o.y, r * 0.68, o.a0, o.a1);
    ctx.strokeStyle = o.col;
    ctx.lineWidth = 3.2;
    ctx.stroke();
  });

  // 中央建築十字準線
  ctx.strokeStyle = 'rgba(245,241,232,0.22)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(-124, 0);
  ctx.lineTo(124, 0);
  ctx.moveTo(0, -124);
  ctx.lineTo(0, 124);
  ctx.stroke();

  // 朱砂呼吸焦點
  const pulse = 1 + 0.14 * Math.sin(t * 3.8);
  ctx.fillStyle = PALETTE.dark.accent;
  ctx.beginPath();
  ctx.arc(0, 0, 9.5 * pulse, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // 主標落款：「格律與光」
  drawMaskedText(ctx, '格律與光', cx, 594, ease.outExpo(invLerp(0.22, 0.92, lt)), {
    font: `700 94px ${FONT_SANS}`,
    color: PALETTE.dark.ink,
    align: 'center',
    letterSpacing: '10px',
    ascHeight: 112,
    descHeight: 24,
  });

  // 英文寬字距副標
  const subA = ease.outCubic(invLerp(0.42, 1.05, lt));
  if (subA > 0.01) {
    ctx.save();
    ctx.globalAlpha = subA;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'alphabetic';
    ctx.font = `600 28px ${FONT_DISPLAY}`;
    ctx.fillStyle = PALETTE.dark.inkSoft;
    if ('letterSpacing' in ctx) ctx.letterSpacing = '14px';
    ctx.fillText('GRID & LIGHT', cx + 7, 648 + (1 - subA) * 14);
    ctx.restore();
  }

  // 動態展開之朱砂細線 + 一道靜謐反光掠過
  const ruleW = 240 * ease.outExpo(invLerp(0.55, 1.15, lt));
  if (ruleW > 2) {
    ctx.strokeStyle = PALETTE.dark.accent;
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(cx - ruleW / 2, 686);
    ctx.lineTo(cx + ruleW / 2, 686);
    ctx.stroke();

    // 1.35s – 2.25s 單點微光掠過
    if (lt > 1.35 && lt < 2.25) {
      const su = ease.inOutCubic(invLerp(1.35, 2.25, lt));
      const sx = lerp(cx - ruleW / 2, cx + ruleW / 2, su);
      ctx.fillStyle = '#FFF5E6';
      ctx.beginPath();
      ctx.arc(sx, 686, 4.2, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // 底部潔淨規格落款（嚴格位於字幕區上方）
  const footA = ease.outCubic(invLerp(0.68, 1.25, lt));
  if (footA > 0.01) {
    ctx.save();
    ctx.globalAlpha = footA;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    ctx.font = `500 20px ${FONT_MONO}`;
    ctx.fillStyle = PALETTE.dark.inkMuted;
    ctx.fillText('1920 × 1080  ·  60 FPS  ·  PURE CANVAS 2D  ·  ZERO EXTERNAL ASSETS', cx, 720);

    ctx.font = `500 18px ${FONT_MONO}`;
    ctx.fillStyle = 'rgba(245,241,232,0.38)';
    ctx.fillText('CODEREEL STUDIO  /  EDITION 011', cx, 760);
    ctx.restore();
  }
}
