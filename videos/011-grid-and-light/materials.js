/**
 * 《格律與光｜Grid & Light》程序化材質與排版輔助工具
 * 全部紋理於 setup() 以決定性 PRNG 預先烘培至離屏畫布，確保 render() 零隨機、60fps 絲滑且拖曳完全一致。
 */

import { clamp, createPRNG, lerp } from '../../engine/core.js';
import { FONT_FAMILIES, roundRectPath } from '../../engine/components.js';

export const PALETTE = {
  light: {
    bg: '#F4EFE5',
    bgAlt: '#ECE5D8',
    surface: '#FCF9F2',
    surfaceSubtle: '#F0EAE0',
    ink: '#121210',
    inkSoft: '#4A463F',
    inkMuted: '#787268',
    hairline: 'rgba(18, 18, 16, 0.13)',
    hairlineStrong: 'rgba(18, 18, 16, 0.26)',
    accent: '#D64226',
    accentSoft: 'rgba(214, 66, 38, 0.12)',
    gold: '#C48A28',
    shadow: 'rgba(26, 22, 16, 0.11)',
    shadowSoft: 'rgba(26, 22, 16, 0.05)',
  },
  dark: {
    bg: '#0C0C0E',
    bgAlt: '#131317',
    surface: 'rgba(25, 25, 30, 0.72)',
    surfaceSolid: '#17171B',
    ink: '#F5F1E8',
    inkSoft: '#C9C3B8',
    inkMuted: '#88837B',
    hairline: 'rgba(255, 251, 242, 0.11)',
    hairlineStrong: 'rgba(255, 251, 242, 0.24)',
    accent: '#F05A3C',
    accentSoft: 'rgba(240, 90, 60, 0.18)',
    gold: '#E9AD4B',
    shadow: 'rgba(0, 0, 0, 0.55)',
    specularTop: 'rgba(255, 252, 245, 0.22)',
  },
};

/** 產生可無縫平鋪的決定性紙張／底片顆粒紋理（離屏 Canvas） */
export function buildGrainPattern(ctx, { size = 256, seed = 4041, dark = false } = {}) {
  const tile = document.createElement('canvas');
  tile.width = size;
  tile.height = size;
  const g = tile.getContext('2d');
  const img = g.createImageData(size, size);
  const d = img.data;
  const rng = createPRNG(seed);

  for (let i = 0; i < size * size; i++) {
    const o = i * 4;
    const n = (rng() + rng() - 1) * 0.5;
    if (dark) {
      const v = n > 0 ? 255 : 0;
      d[o] = v;
      d[o + 1] = v;
      d[o + 2] = v;
      d[o + 3] = Math.round(Math.abs(n) * 20);
    } else {
      // 棉紙纖維質感：極細暖墨噪點與微亮反光
      const fiber = Math.sin((i % size) * 0.21 + rng() * 1.4) > 0.985 ? 8 : 0;
      const warm = n > 0;
      d[o] = warm ? 255 : 42;
      d[o + 1] = warm ? 248 : 36;
      d[o + 2] = warm ? 235 : 28;
      d[o + 3] = Math.round(Math.abs(n) * 22 + fiber);
    }
  }
  g.putImageData(img, 0, 0);
  return ctx.createPattern(tile, 'repeat');
}

/** 繪製高質感亮面棉紙背景（帶微妙定向光影與平鋪紙紋） */
export function drawLightBackdrop(ctx, w, h, grain, t = 0) {
  const bg = ctx.createLinearGradient(0, 0, w * 0.85, h);
  bg.addColorStop(0, '#F7F3EA');
  bg.addColorStop(0.55, PALETTE.light.bg);
  bg.addColorStop(1, '#E9E2D4');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);

  // 極柔和的斜向紙面漫射日光
  const lx = w * (0.28 + Math.sin(t * 0.35) * 0.04);
  const ly = h * 0.14;
  const sun = ctx.createRadialGradient(lx, ly, 0, lx, ly, w * 0.72);
  sun.addColorStop(0, 'rgba(255, 253, 248, 0.78)');
  sun.addColorStop(1, 'rgba(255, 253, 248, 0)');
  ctx.fillStyle = sun;
  ctx.fillRect(0, 0, w, h);

  // 微微溫熱的朱紅光暈邊緣氣息（極克制）
  const gx = w * 0.86;
  const gy = h * 0.82;
  const warm = ctx.createRadialGradient(gx, gy, 0, gx, gy, w * 0.52);
  warm.addColorStop(0, 'rgba(214, 66, 38, 0.045)');
  warm.addColorStop(1, 'rgba(214, 66, 38, 0)');
  ctx.fillStyle = warm;
  ctx.fillRect(0, 0, w, h);

  if (grain) {
    ctx.save();
    ctx.fillStyle = grain;
    ctx.fillRect(0, 0, w, h);
    ctx.restore();
  }
}

/** 繪製暗色光學陽極碳黑背景（含動態散景光斑與細微底片紋理） */
export function drawDarkBackdrop(ctx, w, h, grain, t = 0) {
  const bg = ctx.createLinearGradient(0, 0, w, h);
  bg.addColorStop(0, '#0F0F13');
  bg.addColorStop(0.55, PALETTE.dark.bg);
  bg.addColorStop(1, '#08080A');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);

  // 雙層光學柔光散景（溫琥珀 + 信號朱紅，絕不刺眼螢光紫）
  const ox1 = w * (0.68 + Math.cos(t * 0.42) * 0.05);
  const oy1 = h * (0.34 + Math.sin(t * 0.31) * 0.04);
  const g1 = ctx.createRadialGradient(ox1, oy1, 0, ox1, oy1, w * 0.46);
  g1.addColorStop(0, 'rgba(240, 90, 60, 0.24)');
  g1.addColorStop(0.45, 'rgba(214, 66, 38, 0.08)');
  g1.addColorStop(1, 'rgba(214, 66, 38, 0)');
  ctx.fillStyle = g1;
  ctx.fillRect(0, 0, w, h);

  const ox2 = w * (0.32 + Math.sin(t * 0.36) * 0.045);
  const oy2 = h * (0.72 + Math.cos(t * 0.28) * 0.035);
  const g2 = ctx.createRadialGradient(ox2, oy2, 0, ox2, oy2, w * 0.44);
  g2.addColorStop(0, 'rgba(233, 173, 75, 0.17)');
  g2.addColorStop(0.5, 'rgba(233, 173, 75, 0.05)');
  g2.addColorStop(1, 'rgba(233, 173, 75, 0)');
  ctx.fillStyle = g2;
  ctx.fillRect(0, 0, w, h);

  // 極克制暗角收束焦點
  const vig = ctx.createRadialGradient(w * 0.5, h * 0.48, w * 0.26, w * 0.5, h * 0.5, w * 0.72);
  vig.addColorStop(0, 'rgba(0,0,0,0)');
  vig.addColorStop(1, 'rgba(0,0,0,0.48)');
  ctx.fillStyle = vig;
  ctx.fillRect(0, 0, w, h);

  if (grain) {
    ctx.save();
    ctx.fillStyle = grain;
    ctx.fillRect(0, 0, w, h);
    ctx.restore();
  }
}

/** 繪製帶實體厚度的建築紙卡（亮色模式） */
export function drawPaperCard(ctx, x, y, w, h, { radius = 22, elevated = true, fill = PALETTE.light.surface, border = PALETTE.light.hairline } = {}) {
  ctx.save();
  if (elevated) {
    ctx.shadowColor = PALETTE.light.shadow;
    ctx.shadowBlur = 36;
    ctx.shadowOffsetX = 0;
    ctx.shadowOffsetY = 16;
  }
  roundRectPath(ctx, x, y, w, h, radius);
  ctx.fillStyle = fill;
  ctx.fill();
  ctx.shadowColor = 'transparent';

  ctx.lineWidth = 1.25;
  ctx.strokeStyle = border;
  ctx.stroke();

  // 頂部 1px 紙面高光倒角
  ctx.beginPath();
  ctx.moveTo(x + radius, y + 1);
  ctx.lineTo(x + w - radius, y + 1);
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.85)';
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.restore();
}

/** 繪製光學磨砂玻璃卡（暗色模式：內部柔光散射 + 邊框掃光 Rim Sheen） */
export function drawGlassCard(ctx, x, y, w, h, { radius = 22, sheenPhase = 0.0, t = 0, tint = 'rgba(28, 28, 34, 0.68)' } = {}) {
  ctx.save();
  ctx.shadowColor = 'rgba(0, 0, 0, 0.58)';
  ctx.shadowBlur = 44;
  ctx.shadowOffsetY = 20;
  roundRectPath(ctx, x, y, w, h, radius);
  ctx.fillStyle = tint;
  ctx.fill();
  ctx.shadowColor = 'transparent';

  // 裁切至卡片內部，繪製模擬毛玻璃背透光暈與極微表面反射
  ctx.save();
  roundRectPath(ctx, x, y, w, h, radius);
  ctx.clip();

  const bx1 = x + w * (0.28 + Math.sin(t * 0.6 + sheenPhase) * 0.14);
  const by1 = y + h * (0.22 + Math.cos(t * 0.5 + sheenPhase) * 0.10);
  const bg1 = ctx.createRadialGradient(bx1, by1, 0, bx1, by1, Math.max(w, h) * 0.72);
  bg1.addColorStop(0, 'rgba(240, 90, 60, 0.22)');
  bg1.addColorStop(1, 'rgba(240, 90, 60, 0)');
  ctx.fillStyle = bg1;
  ctx.fillRect(x, y, w, h);

  const bx2 = x + w * (0.76 + Math.cos(t * 0.45 + sheenPhase) * 0.12);
  const by2 = y + h * (0.78 + Math.sin(t * 0.55 + sheenPhase) * 0.12);
  const bg2 = ctx.createRadialGradient(bx2, by2, 0, bx2, by2, Math.max(w, h) * 0.64);
  bg2.addColorStop(0, 'rgba(233, 173, 75, 0.14)');
  bg2.addColorStop(1, 'rgba(233, 173, 75, 0)');
  ctx.fillStyle = bg2;
  ctx.fillRect(x, y, w, h);

  // 左上微光斜向釉面
  const gloss = ctx.createLinearGradient(x, y, x + w * 0.65, y + h * 0.65);
  gloss.addColorStop(0, 'rgba(255, 252, 245, 0.11)');
  gloss.addColorStop(0.42, 'rgba(255, 252, 245, 0.02)');
  gloss.addColorStop(1, 'rgba(255, 252, 245, 0)');
  ctx.fillStyle = gloss;
  ctx.fillRect(x, y, w, h);
  ctx.restore();

  // 頂部 1px 精密光學切邊高光
  ctx.beginPath();
  ctx.moveTo(x + radius, y + 1);
  ctx.lineTo(x + w - radius, y + 1);
  ctx.strokeStyle = 'rgba(255, 250, 242, 0.20)';
  ctx.lineWidth = 1;
  ctx.stroke();

  // 邊框動態高光（模擬 Conic 掃光）
  const sx = x + w * (0.5 + 0.65 * Math.cos(t * 0.95 + sheenPhase));
  const sy = y + h * (0.5 + 0.65 * Math.sin(t * 0.95 + sheenPhase));
  const rim = ctx.createRadialGradient(sx, sy, 0, sx, sy, Math.max(w, h) * 0.88);
  rim.addColorStop(0, 'rgba(255, 250, 240, 0.56)');
  rim.addColorStop(0.32, 'rgba(240, 140, 96, 0.28)');
  rim.addColorStop(1, 'rgba(255, 255, 255, 0.10)');
  roundRectPath(ctx, x, y, w, h, radius);
  ctx.strokeStyle = rim;
  ctx.lineWidth = 1.45;
  ctx.stroke();
  ctx.restore();
}

/** 遮罩裁切滑入排版（Mask Reveal）：文字從不可見基準線潔淨升起 */
export function drawMaskedText(ctx, text, x, baselineY, progress, {
  font,
  color = PALETTE.light.ink,
  align = 'left',
  letterSpacing = '0px',
  ascHeight = 160,
  descHeight = 44,
  offsetDir = 1,
  chromaticOffset = 0,
} = {}) {
  const p = clamp(progress, 0, 1);
  if (p <= 0.001) return 0;

  ctx.save();
  ctx.font = font;
  ctx.textAlign = align;
  ctx.textBaseline = 'alphabetic';
  if ('letterSpacing' in ctx) ctx.letterSpacing = letterSpacing;

  const w = ctx.measureText(text).width + 80;
  let clipX = x - 30;
  if (align === 'center') clipX = x - w / 2;
  else if (align === 'right') clipX = x - w + 30;

  const clipTop = baselineY - ascHeight;
  ctx.beginPath();
  ctx.rect(clipX, clipTop, w, ascHeight + descHeight);
  ctx.clip();

  const shiftY = (1 - p) * (ascHeight * 0.96) * offsetDir;

  // 極短暫的印刷套色錯位（朱紅 + 藍灰，落定時瞬間消失成 razor-sharp 純墨）
  if (Math.abs(chromaticOffset) > 0.25) {
    ctx.save();
    ctx.globalAlpha = Math.min(0.65, Math.abs(chromaticOffset) / 14);
    ctx.fillStyle = PALETTE.light.accent;
    ctx.fillText(text, x + chromaticOffset, baselineY + shiftY);
    ctx.fillStyle = '#2B6E8C';
    ctx.fillText(text, x - chromaticOffset, baselineY + shiftY);
    ctx.restore();
  }

  ctx.fillStyle = color;
  ctx.fillText(text, x, baselineY + shiftY);
  ctx.restore();
  return w - 80;
}

/** 繪製精密印刷十字準線標記（Registration Mark） */
export function drawRegistrationMark(ctx, cx, cy, r = 10, color = PALETTE.light.accent, alpha = 1) {
  if (alpha <= 0.01) return;
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.strokeStyle = color;
  ctx.lineWidth = 1.25;
  ctx.beginPath();
  ctx.moveTo(cx - r * 1.45, cy);
  ctx.lineTo(cx + r * 1.45, cy);
  ctx.moveTo(cx, cy - r * 1.45);
  ctx.lineTo(cx, cy + r * 1.45);
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(cx, cy, r * 0.58, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();
}

/** 繪製精簡眉標與角落座標資訊 */
export function drawEditorialChrome(ctx, w, h, { dark = false, actIndex = '01', actName = 'GRID', t = 0, alpha = 1 } = {}) {
  if (alpha <= 0.01) return;
  const p = dark ? PALETTE.dark : PALETTE.light;
  const padX = 96;
  const topY = 58;

  ctx.save();
  ctx.globalAlpha = alpha;

  // 左上：作品印記
  ctx.fillStyle = p.accent;
  ctx.beginPath();
  ctx.arc(padX + 5, topY - 4, 4.5, 0, Math.PI * 2);
  ctx.fill();

  ctx.font = `600 18px ${FONT_FAMILIES.mono}`;
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'left';
  ctx.fillStyle = p.ink;
  const brandEn = 'GRID & LIGHT';
  ctx.fillText(brandEn, padX + 20, topY - 3);
  const brandEnW = ctx.measureText(brandEn).width;
  ctx.fillStyle = p.inkMuted;
  ctx.fillText('  /  格律與光', padX + 20 + brandEnW, topY - 3);

  // 右上：幕次編號與 60fps 時間碼（動態量寬避免間距偏移）
  ctx.textAlign = 'right';
  const sec = String(Math.floor(t)).padStart(2, '0');
  const frame = String(Math.min(59, Math.floor((t - Math.floor(t)) * 60))).padStart(2, '0');
  const actTag = `${actIndex} ${actName}`;
  ctx.fillStyle = p.ink;
  ctx.fillText(actTag, w - padX, topY - 3);
  const actTagW = ctx.measureText(actTag).width;
  ctx.fillStyle = p.inkMuted;
  ctx.fillText(`00:${sec}:${frame}  ·  `, w - padX - actTagW, topY - 3);

  // 細微頂部水平基準線與進度游標
  const ruleY = topY + 24;
  ctx.strokeStyle = p.hairline;
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(padX, ruleY);
  ctx.lineTo(w - padX, ruleY);
  ctx.stroke();

  const prog = clamp(t / 15.0, 0, 1);
  ctx.strokeStyle = p.accent;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(padX, ruleY);
  ctx.lineTo(padX + (w - padX * 2) * prog, ruleY);
  ctx.stroke();

  ctx.restore();
}

/** 繪製擬真簡約矢量游標（含點擊漣漪） */
export function drawVectorCursor(ctx, x, y, { scale = 1, ripple = 0, dark = false } = {}) {
  const accent = dark ? PALETTE.dark.accent : PALETTE.light.accent;
  ctx.save();

  // 點擊瞬間的同心漣漪
  if (ripple > 0.001 && ripple < 0.999) {
    const r = lerp(8, 52, ripple);
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.strokeStyle = accent;
    ctx.globalAlpha = (1 - ripple) * 0.72;
    ctx.lineWidth = 2.4 * (1 - ripple * 0.5);
    ctx.stroke();
  }

  ctx.globalAlpha = 1;
  ctx.translate(x, y);
  ctx.scale(scale, scale);
  ctx.shadowColor = 'rgba(0,0,0,0.28)';
  ctx.shadowBlur = 14;
  ctx.shadowOffsetY = 6;

  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(0, 29);
  ctx.lineTo(7.8, 22.4);
  ctx.lineTo(13.2, 33.5);
  ctx.lineTo(17.8, 31.2);
  ctx.lineTo(12.3, 20.2);
  ctx.lineTo(22.2, 19.8);
  ctx.closePath();

  ctx.fillStyle = dark ? '#F5F1E8' : '#121210';
  ctx.fill();
  ctx.shadowColor = 'transparent';
  ctx.strokeStyle = dark ? '#111113' : '#FAF7F0';
  ctx.lineWidth = 2.2;
  ctx.lineJoin = 'round';
  ctx.stroke();
  ctx.restore();
}

/** 精準單變量 Cubic Bézier 求解器（Newton-Raphson） */
export function cubicBezierAt(t, x1, y1, x2, y2) {
  const u = clamp(t, 0, 1);
  if (u === 0 || u === 1) return u;
  const cx = 3 * x1;
  const bx = 3 * (x2 - x1) - cx;
  const ax = 1 - cx - bx;
  const cy = 3 * y1;
  const by = 3 * (y2 - y1) - cy;
  const ay = 1 - cy - by;

  let s = u;
  for (let i = 0; i < 6; i++) {
    const x = ((ax * s + bx) * s + cx) * s - u;
    const dx = (3 * ax * s + 2 * bx) * s + cx;
    if (Math.abs(x) < 1e-6 || Math.abs(dx) < 1e-6) break;
    s = clamp(s - x / dx, 0, 1);
  }
  return ((ay * s + by) * s + cy) * s;
}

/** 以單一貝茲參數曲線計算點座標 */
export function bezierPoint(s, p0, p1, p2, p3) {
  const inv = 1 - s;
  return {
    x: inv * inv * inv * p0.x + 3 * inv * inv * s * p1.x + 3 * inv * s * s * p2.x + s * s * s * p3.x,
    y: inv * inv * inv * p0.y + 3 * inv * inv * s * p1.y + 3 * inv * s * s * p2.y + s * s * s * p3.y,
  };
}
