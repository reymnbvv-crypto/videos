/**
 * CodeReel Studio 高質感視覺元件庫
 * 針對中英文混排、多比例安全邊距與專業動態圖形（Motion Graphics）設計。
 */

import { clamp, ease, lerp, stagger } from './core.js';
import { withAlpha } from './themes.js';

export const FONT_FAMILIES = {
  sans: '"Noto Sans TC", "Plus Jakarta Sans", "PingFang TC", "Microsoft JhengHei", system-ui, sans-serif',
  display: '"Plus Jakarta Sans", "Noto Sans TC", "PingFang TC", system-ui, sans-serif',
  mono: '"JetBrains Mono", "SFMono-Regular", Consolas, monospace',
};

/** 依畫布尺寸計算安全邊距（避免文字貼邊或遭字幕遮擋） */
export function getSafeArea(width, height) {
  const isPortrait = height > width;
  const padX = Math.round(width * (isPortrait ? 0.08 : 0.075));
  const padTop = Math.round(height * (isPortrait ? 0.085 : 0.09));
  const padBottom = Math.round(height * (isPortrait ? 0.14 : 0.145));
  return {
    x: padX,
    y: padTop,
    width: width - padX * 2,
    height: height - padTop - padBottom,
    centerX: width / 2,
    centerY: padTop + (height - padTop - padBottom) / 2,
    isPortrait,
  };
}

/** 繪製圓角矩形路徑 */
export function roundRectPath(ctx, x, y, w, h, r = 16) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

/**
 * 解析含 **高亮詞** 的文字為片段陣列
 */
function parseHighlightSegments(text) {
  const parts = String(text || '').split(/(\*\*[^*]+\*\*)/g);
  return parts
    .filter(Boolean)
    .map((part) => {
      if (part.startsWith('**') && part.endsWith('**')) {
        return { text: part.slice(2, -2), highlight: true };
      }
      return { text: part, highlight: false };
    });
}

/**
 * 中英文混排智慧換行（保留 **高亮** 語意與手動 \n 換行）
 */
export function measureWrappedLines(ctx, text, maxWidth) {
  const paragraphs = String(text || '').split('\n');
  const lines = [];

  for (const para of paragraphs) {
    if (!para.trim()) {
      lines.push([{ text: '', highlight: false }]);
      continue;
    }
    const segments = parseHighlightSegments(para);
    // 拆成可換行 token（英文單字保留完整，CJK 逐字可斷）
    const tokens = [];
    for (const seg of segments) {
      const pieces = seg.text.match(/[A-Za-z0-9_./+-]+|\s+|[^\sA-Za-z0-9_./+-]/g) || [];
      for (const piece of pieces) {
        tokens.push({ text: piece, highlight: seg.highlight });
      }
    }

    let currentLine = [];
    let currentWidth = 0;

    for (const tok of tokens) {
      const w = ctx.measureText(tok.text).width;
      if (currentLine.length > 0 && currentWidth + w > maxWidth && tok.text.trim() !== '') {
        lines.push(currentLine);
        currentLine = [];
        currentWidth = 0;
        if (tok.text.trim() === '') continue;
      }
      const prev = currentLine[currentLine.length - 1];
      if (prev && prev.highlight === tok.highlight) {
        prev.text += tok.text;
      } else {
        currentLine.push({ ...tok });
      }
      currentWidth += w;
    }
    if (currentLine.length > 0) lines.push(currentLine);
  }
  return lines;
}

/**
 * 繪製自動換行且支援 **重點高亮** 的精緻文字，並回傳總繪製高度
 */
export function drawWrappedText(ctx, text, x, y, maxWidth, {
  fontSize = 42,
  fontWeight = 500,
  fontFamily = FONT_FAMILIES.sans,
  lineHeight = 1.45,
  color = '#FFFFFF',
  highlightColor = '#E05A3A',
  align = 'left',
  alpha = 1,
} = {}) {
  if (alpha <= 0.001) return 0;
  ctx.save();
  ctx.globalAlpha *= clamp(alpha);
  ctx.font = `${fontWeight} ${fontSize}px ${fontFamily}`;
  ctx.textBaseline = 'top';
  ctx.textAlign = 'left';

  const lines = measureWrappedLines(ctx, text, maxWidth);
  const stepY = fontSize * lineHeight;

  lines.forEach((lineSegs, idx) => {
    const fullText = lineSegs.map((s) => s.text).join('');
    const lineW = ctx.measureText(fullText).width;
    let drawX = x;
    if (align === 'center') drawX = x - lineW / 2;
    else if (align === 'right') drawX = x - lineW;
    const drawY = y + idx * stepY;

    for (const seg of lineSegs) {
      ctx.fillStyle = seg.highlight ? highlightColor : color;
      ctx.fillText(seg.text, drawX, drawY);
      drawX += ctx.measureText(seg.text).width;
    }
  });

  ctx.restore();
  return lines.length * stepY;
}

/** 繪製眉標 / 分類小標籤 */
export function drawTag(ctx, text, x, y, {
  theme,
  fontSize = 24,
  align = 'left',
  alpha = 1,
  accentColor = null,
} = {}) {
  if (alpha <= 0.001) return;
  const accent = accentColor || theme.accent;
  ctx.save();
  ctx.globalAlpha *= clamp(alpha);
  ctx.font = `600 ${fontSize}px ${FONT_FAMILIES.mono}`;
  const textW = ctx.measureText(text).width;
  const padX = fontSize * 0.72;
  const padY = fontSize * 0.38;
  const boxW = textW + padX * 2;
  const boxH = fontSize + padY * 2;

  let bx = x;
  if (align === 'center') bx = x - boxW / 2;
  else if (align === 'right') bx = x - boxW;

  roundRectPath(ctx, bx, y, boxW, boxH, boxH / 2);
  ctx.fillStyle = withAlpha(accent, theme.mode === 'dark' ? 0.16 : 0.12);
  ctx.fill();
  ctx.strokeStyle = withAlpha(accent, 0.42);
  ctx.lineWidth = 1.5;
  ctx.stroke();

  ctx.fillStyle = accent;
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'center';
  ctx.fillText(text, bx + boxW / 2, y + boxH / 2 + 1);
  ctx.restore();
}

/**
 * 繪製標準開場／章節標題區塊（眉標 + 主標題 + 副標題交錯進場）
 */
export function drawTitleBlock(ctx, {
  kicker = '',
  title = '',
  subtitle = '',
  x,
  y,
  maxWidth,
  theme,
  localTime = 1,
  align = 'left',
  titleSize = 76,
  subtitleSize = 34,
}) {
  let cursorY = y;

  if (kicker) {
    const p = stagger(localTime, 0, 0.1, 0.45, ease.outCubic);
    ctx.save();
    ctx.translate(0, (1 - p) * 18);
    drawTag(ctx, kicker, x, cursorY, { theme, fontSize: Math.round(titleSize * 0.3), align, alpha: p });
    ctx.restore();
    cursorY += Math.round(titleSize * 0.3) * 1.95 + 18;
  }

  if (title) {
    const p = stagger(localTime, 1, 0.12, 0.55, ease.outExpo);
    ctx.save();
    ctx.translate(0, (1 - p) * 26);
    const h = drawWrappedText(ctx, title, x, cursorY, maxWidth, {
      fontSize: titleSize,
      fontWeight: 700,
      fontFamily: FONT_FAMILIES.display,
      lineHeight: 1.2,
      color: theme.text,
      highlightColor: theme.accent,
      align,
      alpha: p,
    });
    ctx.restore();
    cursorY += h + 16;
  }

  if (subtitle) {
    const p = stagger(localTime, 2, 0.14, 0.55, ease.outCubic);
    ctx.save();
    ctx.translate(0, (1 - p) * 20);
    const h = drawWrappedText(ctx, subtitle, x, cursorY, maxWidth, {
      fontSize: subtitleSize,
      fontWeight: 400,
      lineHeight: 1.5,
      color: theme.textMuted,
      highlightColor: theme.accentSecondary,
      align,
      alpha: p,
    });
    ctx.restore();
    cursorY += h;
  }

  return cursorY - y;
}

/** 繪製短影音風格的動態彈出字卡 */
export function drawKineticCaption(ctx, text, x, y, maxWidth, progress, {
  theme,
  fontSize = 68,
  align = 'center',
} = {}) {
  const p = ease.outBack(clamp(progress));
  const alpha = ease.outCubic(clamp(progress * 1.4));
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(lerp(0.88, 1, p), lerp(0.88, 1, p));
  drawWrappedText(ctx, text, 0, 0, maxWidth, {
    fontSize,
    fontWeight: 800,
    fontFamily: FONT_FAMILIES.display,
    lineHeight: 1.24,
    color: theme.text,
    highlightColor: theme.accent,
    align,
    alpha,
  });
  ctx.restore();
}

/** 繪製具質感層次與細膩陰影的表面卡片 */
export function drawSurfaceCard(ctx, x, y, w, h, {
  theme,
  radius = 24,
  elevated = false,
  alpha = 1,
  accentBar = null,
  shadow = true,
} = {}) {
  if (alpha <= 0.001) return;
  ctx.save();
  ctx.globalAlpha *= clamp(alpha);

  if (shadow) {
    ctx.shadowColor = theme.mode === 'dark' ? 'rgba(0, 0, 0, 0.42)' : 'rgba(28, 25, 23, 0.08)';
    ctx.shadowBlur = theme.mode === 'dark' ? 36 : 28;
    ctx.shadowOffsetY = 14;
  }

  roundRectPath(ctx, x, y, w, h, radius);
  ctx.fillStyle = elevated ? theme.surfaceElevated : theme.surface;
  ctx.fill();

  ctx.shadowColor = 'transparent';
  ctx.strokeStyle = theme.border;
  ctx.lineWidth = 1.5;
  ctx.stroke();

  if (accentBar) {
    ctx.save();
    roundRectPath(ctx, x, y, w, h, radius);
    ctx.clip();
    ctx.fillStyle = accentBar;
    ctx.fillRect(x, y, 6, h);
    ctx.restore();
  }

  ctx.restore();
}

/** 繪製動態數字滾動指標 */
export function drawMetricCounter(ctx, x, y, {
  value = 100,
  prefix = '',
  suffix = '',
  decimals = 0,
  label = '',
  progress = 1,
  theme,
  fontSize = 86,
  align = 'left',
  color = null,
}) {
  const p = ease.outExpo(clamp(progress));
  const current = value * p;
  const formatted = `${prefix}${current.toFixed(decimals)}${suffix}`;

  ctx.save();
  ctx.globalAlpha *= ease.outCubic(clamp(progress * 1.5));
  ctx.font = `700 ${fontSize}px ${FONT_FAMILIES.mono}`;
  ctx.fillStyle = color || theme.accent;
  ctx.textBaseline = 'top';
  ctx.textAlign = align;
  ctx.fillText(formatted, x, y);

  if (label) {
    ctx.font = `500 ${Math.round(fontSize * 0.34)}px ${FONT_FAMILIES.sans}`;
    ctx.fillStyle = theme.textMuted;
    ctx.fillText(label, x, y + fontSize * 1.15);
  }
  ctx.restore();
}

/** 繪製圓形進度環 */
export function drawProgressRing(ctx, cx, cy, radius, progress, {
  theme,
  lineWidth = 16,
  color = null,
  trackColor = null,
  label = '',
  sublabel = '',
} = {}) {
  const p = clamp(progress);
  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, radius, 0, Math.PI * 2);
  ctx.strokeStyle = trackColor || withAlpha(theme.text, 0.1);
  ctx.lineWidth = lineWidth;
  ctx.stroke();

  if (p > 0.001) {
    const startAngle = -Math.PI / 2;
    const endAngle = startAngle + Math.PI * 2 * p;
    ctx.beginPath();
    ctx.arc(cx, cy, radius, startAngle, endAngle);
    ctx.strokeStyle = color || theme.accent;
    ctx.lineWidth = lineWidth;
    ctx.lineCap = 'round';
    ctx.stroke();
  }

  if (label) {
    ctx.fillStyle = theme.text;
    ctx.font = `700 ${Math.round(radius * 0.44)}px ${FONT_FAMILIES.mono}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, cx, sublabel ? cy - radius * 0.12 : cy);
  }
  if (sublabel) {
    ctx.fillStyle = theme.textMuted;
    ctx.font = `600 ${Math.round(radius * 0.145)}px ${FONT_FAMILIES.mono}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(sublabel, cx, cy + radius * 0.28);
  }
  ctx.restore();
}

/** 繪製水平／垂直動態長條圖 */
export function drawBarChart(ctx, x, y, w, h, items, progress, { theme, maxVal = null } = {}) {
  if (!items || !items.length) return;
  const peak = maxVal || Math.max(...items.map((it) => it.value), 1);
  const gap = 22;
  const rowH = Math.min(72, (h - gap * (items.length - 1)) / items.length);

  items.forEach((item, idx) => {
    const p = stagger(progress * 1.4, idx, 0.14, 0.65, ease.outExpo);
    const ry = y + idx * (rowH + gap);
    const barW = Math.max(8, (w - 220) * (item.value / peak) * p);

    ctx.save();
    ctx.globalAlpha *= ease.outCubic(clamp(p * 1.4));

    ctx.font = `600 28px ${FONT_FAMILIES.sans}`;
    ctx.fillStyle = theme.text;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(item.label, x, ry + rowH / 2);

    const trackX = x + 210;
    const trackW = w - 210;
    roundRectPath(ctx, trackX, ry + rowH * 0.22, trackW, rowH * 0.56, 12);
    ctx.fillStyle = withAlpha(theme.text, 0.08);
    ctx.fill();

    roundRectPath(ctx, trackX, ry + rowH * 0.22, barW, rowH * 0.56, 12);
    ctx.fillStyle = item.color || (idx === 0 ? theme.accent : theme.accentSecondary);
    ctx.fill();

    ctx.font = `700 26px ${FONT_FAMILIES.mono}`;
    ctx.fillStyle = theme.text;
    ctx.textAlign = 'left';
    ctx.fillText(item.displayValue ?? `${Math.round(item.value * p)}`, trackX + barW + 14, ry + rowH / 2);
    ctx.restore();
  });
}

/** 繪製流程節點與動態箭頭連線 */
export function drawFlowNodes(ctx, nodes, edges, progress, { theme, nodeWidth = 240, nodeHeight = 96 } = {}) {
  ctx.save();
  // 先畫連線
  edges.forEach((edge, idx) => {
    const from = nodes[edge.from];
    const to = nodes[edge.to];
    if (!from || !to) return;
    const p = stagger(progress * 1.5, idx + 1, 0.15, 0.5, ease.outCubic);
    if (p <= 0.01) return;
    const ex = lerp(from.x, to.x, p);
    const ey = lerp(from.y, to.y, p);
    ctx.beginPath();
    ctx.moveTo(from.x, from.y);
    ctx.lineTo(ex, ey);
    ctx.strokeStyle = withAlpha(edge.color || theme.accent, 0.72);
    ctx.lineWidth = 4;
    ctx.setLineDash([10, 8]);
    ctx.stroke();
    ctx.setLineDash([]);
  });

  // 再畫節點卡片
  nodes.forEach((node, idx) => {
    const p = stagger(progress * 1.5, idx, 0.14, 0.55, ease.outBack);
    if (p <= 0.01) return;
    const w = node.w || nodeWidth;
    const h = node.h || nodeHeight;
    ctx.save();
    ctx.translate(node.x, node.y);
    ctx.scale(lerp(0.86, 1, p), lerp(0.86, 1, p));
    drawSurfaceCard(ctx, -w / 2, -h / 2, w, h, {
      theme,
      radius: 18,
      elevated: true,
      alpha: clamp(p * 1.4),
      accentBar: node.accent || theme.accent,
    });
    ctx.fillStyle = theme.text;
    ctx.font = `700 28px ${FONT_FAMILIES.sans}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(node.label, 0, node.sublabel ? -12 : 0);
    if (node.sublabel) {
      ctx.fillStyle = theme.textMuted;
      ctx.font = `400 21px ${FONT_FAMILIES.mono}`;
      ctx.fillText(node.sublabel, 0, 20);
    }
    ctx.restore();
  });
  ctx.restore();
}

/** 繪製程式碼展示區塊（含逐行高亮） */
export function drawCodeBlock(ctx, x, y, w, h, lines, {
  theme,
  title = 'scene.js',
  highlightLines = [],
  revealCount = lines.length,
  fontSize = 24,
  alpha = 1,
} = {}) {
  if (alpha <= 0.001) return;
  ctx.save();
  ctx.globalAlpha *= clamp(alpha);
  drawSurfaceCard(ctx, x, y, w, h, { theme, radius: 20, elevated: true });

  // 頂部標題列
  ctx.fillStyle = withAlpha(theme.text, 0.04);
  roundRectPath(ctx, x, y, w, 48, 20);
  ctx.fill();

  const dots = ['#E05A3A', '#D9A441', '#4CAF7A'];
  dots.forEach((c, i) => {
    ctx.beginPath();
    ctx.arc(x + 26 + i * 20, y + 24, 5.5, 0, Math.PI * 2);
    ctx.fillStyle = withAlpha(c, 0.85);
    ctx.fill();
  });

  ctx.font = `500 19px ${FONT_FAMILIES.mono}`;
  ctx.fillStyle = theme.textMuted;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(title, x + w / 2, y + 24);

  // 程式碼內容
  const lineStep = fontSize * 1.55;
  const startY = y + 72;
  const shown = Math.min(lines.length, Math.ceil(revealCount));

  ctx.font = `400 ${fontSize}px ${FONT_FAMILIES.mono}`;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';

  for (let i = 0; i < shown; i++) {
    const ly = startY + i * lineStep;
    if (ly > y + h - 24) break;
    const isHl = highlightLines.includes(i + 1);
    if (isHl) {
      ctx.fillStyle = withAlpha(theme.accent, 0.16);
      ctx.fillRect(x + 12, ly - lineStep * 0.45, w - 24, lineStep * 0.9);
    }
    ctx.fillStyle = withAlpha(theme.textMuted, 0.5);
    ctx.fillText(String(i + 1).padStart(2, ' '), x + 24, ly);

    ctx.fillStyle = isHl ? theme.accent : theme.text;
    ctx.fillText(lines[i], x + 70, ly);
  }
  ctx.restore();
}

/** 繪製決定性氛圍浮動粒子（需在 setup 中透過 createPRNG 預先生成陣列） */
export function drawAmbientParticles(ctx, width, height, particles, t, { theme, alpha = 0.35 } = {}) {
  if (!particles || !particles.length) return;
  ctx.save();
  for (const pt of particles) {
    const px = ((pt.x + t * pt.vx) % 1 + 1) % 1 * width;
    const py = ((pt.y + t * pt.vy) % 1 + 1) % 1 * height;
    const twinkle = 0.55 + 0.45 * Math.sin(t * pt.freq + pt.phase);
    ctx.beginPath();
    ctx.arc(px, py, pt.r, 0, Math.PI * 2);
    ctx.fillStyle = withAlpha(pt.accent ? theme.accent : theme.text, alpha * twinkle * pt.alpha);
    ctx.fill();
  }
  ctx.restore();
}

/** 平滑轉場遮罩（進度 0..1：0→0.5 覆蓋、0.5→1 揭開） */
export function drawTransitionWipe(ctx, width, height, progress, { theme, direction = 'left' } = {}) {
  const p = clamp(progress);
  if (p <= 0.001 || p >= 0.999) return;
  ctx.save();
  ctx.fillStyle = theme.bgStart;
  if (p < 0.5) {
    const u = ease.inOutCubic(p * 2);
    const w = width * u;
    ctx.fillRect(direction === 'left' ? 0 : width - w, 0, w, height);
  } else {
    const u = ease.inOutCubic((p - 0.5) * 2);
    const w = width * (1 - u);
    ctx.fillRect(direction === 'left' ? width - w : 0, 0, w, height);
  }
  ctx.restore();
}

/* ==================== 圖片素材畫框、標註引線與數據表格 ==================== */

/** 從傳入值正規化圖片與中繼資訊（支援 HTMLImageElement / Canvas 或 env.assets.images 物件） */
function unwrapImageAsset(imageInput) {
  if (!imageInput) return { img: null, width: 0, height: 0, caption: '', credit: '', focalX: 0.5, focalY: 0.5 };
  if (imageInput.img !== undefined) {
    const el = imageInput.img;
    return {
      img: el,
      width: imageInput.width || el?.naturalWidth || el?.width || 0,
      height: imageInput.height || el?.naturalHeight || el?.height || 0,
      caption: imageInput.caption || '',
      credit: imageInput.credit || '',
      focalX: imageInput.focalX ?? 0.5,
      focalY: imageInput.focalY ?? 0.5,
    };
  }
  return {
    img: imageInput,
    width: imageInput.naturalWidth || imageInput.width || 0,
    height: imageInput.naturalHeight || imageInput.height || 0,
    caption: '',
    credit: '',
    focalX: 0.5,
    focalY: 0.5,
  };
}

/** 判斷字串是否偏數值／年份／規格（供數據表格自動套用等寬字體與右對齊） */
function isNumericLikeCell(val) {
  const s = String(val ?? '').trim();
  if (!s) return false;
  return /^[+-]?[\d,]+(\.\d+)?(\s*(%|°|kt|km|m|mm|cm|t|kg|MW|kW|hp|nm|min|s|fps|年|噸|節|公尺|公里|門|架|座|次|倍|萬|億))?$/i.test(s);
}

/** 單行超寬文字智慧截斷加省略號 */
function fitSingleLineText(ctx, text, maxWidth) {
  const str = String(text ?? '');
  if (ctx.measureText(str).width <= maxWidth) return str;
  const ell = '…';
  let lo = 0;
  let hi = str.length;
  while (lo < hi) {
    const mid = (lo + hi + 1) >> 1;
    if (ctx.measureText(str.slice(0, mid) + ell).width <= maxWidth) lo = mid;
    else hi = mid - 1;
  }
  return str.slice(0, Math.max(0, lo)) + ell;
}

/**
 * 繪製高質感圖片／照片畫框（100% 決定性渲染）
 * 支援 cover/contain 裁切、focalX/focalY 對焦點、Ken Burns 緩推、揭幕動畫、
 * 多種畫框風格（card / cinema / archival / clean）、底部護底、圖說與來源署名。
 * @returns {{ x: number, y: number, w: number, h: number, innerX: number, innerY: number, innerW: number, innerH: number }}
 */
export function drawImageFrame(ctx, imageInput, x, y, w, h, {
  theme,
  fit = 'cover',
  focalX = null,
  focalY = null,
  radius = 20,
  frameStyle = 'card', // 'card' | 'cinema' | 'archival' | 'clean'
  progress = 1,
  reveal = 'fade',     // 'fade' | 'wipe-up' | 'wipe-left' | 'zoom' | 'none'
  revealProgress = 1,
  kenBurns = null,     // { zoomFrom: 1, zoomTo: 1.06, panX: 0, panY: 0 } 或 true
  caption = null,
  credit = null,
  creditAlign = 'left',
  badge = '',
  scrim = null,        // null = 有 caption/credit 時自動開啟底部護底
  tint = null,         // 例如 { color: '#0A192F', alpha: 0.14 }
  borderColor = null,
  shadow = true,
  alpha = 1,
  placeholderLabel = 'IMAGE',
} = {}) {
  const asset = unwrapImageAsset(imageInput);
  const rev = clamp(revealProgress);
  const fadeAlpha = reveal === 'none' ? 1 : ease.outCubic(clamp(rev * 1.25));
  const totalAlpha = clamp(alpha) * fadeAlpha;
  const pad = frameStyle === 'archival' ? 14 : 0;
  const innerX = x + pad;
  const innerY = y + pad;
  const innerW = Math.max(2, w - pad * 2);
  const innerH = Math.max(2, h - pad * 2);
  const rectInfo = { x, y, w, h, innerX, innerY, innerW, innerH };
  if (totalAlpha <= 0.001) return rectInfo;

  const fx = clamp(focalX ?? asset.focalX ?? 0.5, 0, 1);
  const fy = clamp(focalY ?? asset.focalY ?? 0.5, 0, 1);
  const finalCaption = caption !== null ? caption : asset.caption;
  const finalCredit = credit !== null ? credit : asset.credit;
  const effRadius = frameStyle === 'cinema' ? Math.min(radius, 12) : frameStyle === 'clean' ? Math.min(radius, 14) : radius;

  // Ken Burns 決定性縮放與微平移
  const kbCfg = kenBurns === true
    ? { zoomFrom: 1.0, zoomTo: 1.06, panX: 0, panY: 0 }
    : (kenBurns || null);
  const kbProg = clamp(progress);
  const kbZoom = kbCfg ? lerp(kbCfg.zoomFrom ?? 1.0, kbCfg.zoomTo ?? 1.06, kbProg) : 1.0;
  const kbPanX = kbCfg ? lerp(0, kbCfg.panX ?? 0, kbProg) : 0;
  const kbPanY = kbCfg ? lerp(0, kbCfg.panY ?? 0, kbProg) : 0;

  ctx.save();
  ctx.globalAlpha *= totalAlpha;

  if (reveal === 'zoom' && rev < 0.999) {
    const s = lerp(0.92, 1, ease.outExpo(rev));
    ctx.translate(x + w / 2, y + h / 2);
    ctx.scale(s, s);
    ctx.translate(-(x + w / 2), -(y + h / 2));
  }

  // 外框陰影與背板
  if (shadow && frameStyle !== 'clean') {
    ctx.save();
    ctx.shadowColor = theme.mode === 'dark' ? 'rgba(0, 0, 0, 0.48)' : 'rgba(28, 25, 23, 0.14)';
    ctx.shadowBlur = theme.mode === 'dark' ? 38 : 26;
    ctx.shadowOffsetY = 14;
    roundRectPath(ctx, x, y, w, h, effRadius);
    ctx.fillStyle = frameStyle === 'archival'
      ? (theme.mode === 'dark' ? '#1E1D1A' : '#FAF7F0')
      : theme.surfaceElevated;
    ctx.fill();
    ctx.restore();
  }

  // 檔案照風格內襯紙邊
  if (frameStyle === 'archival') {
    roundRectPath(ctx, x, y, w, h, effRadius);
    ctx.fillStyle = theme.mode === 'dark' ? '#201F1C' : '#FCF9F2';
    ctx.fill();
  }

  // 圖片區裁切遮罩（含揭幕動畫）
  ctx.save();
  roundRectPath(ctx, innerX, innerY, innerW, innerH, Math.max(4, effRadius - (pad ? 6 : 0)));
  ctx.clip();

  if (reveal === 'wipe-up' && rev < 0.999) {
    const hClip = innerH * ease.outExpo(rev);
    ctx.beginPath();
    ctx.rect(innerX, innerY + innerH - hClip, innerW, hClip);
    ctx.clip();
  } else if (reveal === 'wipe-left' && rev < 0.999) {
    const wClip = innerW * ease.outExpo(rev);
    ctx.beginPath();
    ctx.rect(innerX, innerY, wClip, innerH);
    ctx.clip();
  }

  // 底色（contain 或載入失敗佔位時顯現）
  ctx.fillStyle = theme.mode === 'dark' ? '#121316' : '#E9E4DA';
  ctx.fillRect(innerX, innerY, innerW, innerH);

  if (asset.img && asset.width > 0 && asset.height > 0) {
    const imgRatio = asset.width / asset.height;
    const boxRatio = innerW / innerH;
    let drawW = innerW;
    let drawH = innerH;

    if (fit === 'contain') {
      if (imgRatio > boxRatio) {
        drawW = innerW * kbZoom;
        drawH = drawW / imgRatio;
      } else {
        drawH = innerH * kbZoom;
        drawW = drawH * imgRatio;
      }
    } else {
      // cover：填滿畫框且絕不變形
      if (imgRatio > boxRatio) {
        drawH = innerH * kbZoom;
        drawW = drawH * imgRatio;
      } else {
        drawW = innerW * kbZoom;
        drawH = drawW / imgRatio;
      }
    }

    const overflowX = drawW - innerW;
    const overflowY = drawH - innerH;
    const drawX = innerX - overflowX * fx + kbPanX;
    const drawY = innerY - overflowY * fy + kbPanY;

    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(asset.img, drawX, drawY, drawW, drawH);
  } else {
    // 優雅佔位框（圖片遺失或尚未載入時避免破畫面）
    ctx.strokeStyle = withAlpha(theme.accent, 0.35);
    ctx.lineWidth = 2;
    ctx.setLineDash([10, 8]);
    ctx.strokeRect(innerX + 16, innerY + 16, innerW - 32, innerH - 32);
    ctx.setLineDash([]);
    ctx.fillStyle = theme.textMuted;
    ctx.font = `600 24px ${FONT_FAMILIES.mono}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(placeholderLabel, innerX + innerW / 2, innerY + innerH / 2);
  }

  // 輕微色調融合層（讓真實照片更融入主題氛圍）
  if (tint && tint.alpha > 0) {
    ctx.fillStyle = withAlpha(tint.color || theme.bgStart, tint.alpha);
    ctx.fillRect(innerX, innerY, innerW, innerH);
  }

  // 底部護底漸層（有圖說／署名或顯式啟用 scrim）
  const useScrim = scrim !== null ? Boolean(scrim) : Boolean(finalCaption || finalCredit);
  if (useScrim) {
    const scrimH = Math.min(innerH * 0.48, Math.max(96, innerH * 0.32));
    const grad = ctx.createLinearGradient(0, innerY + innerH - scrimH, 0, innerY + innerH);
    grad.addColorStop(0, 'rgba(8, 10, 14, 0)');
    grad.addColorStop(0.55, 'rgba(8, 10, 14, 0.56)');
    grad.addColorStop(1, 'rgba(8, 10, 14, 0.88)');
    ctx.fillStyle = grad;
    ctx.fillRect(innerX, innerY + innerH - scrimH, innerW, scrimH);
  }

  // 左上角分類小標（選配）
  if (badge) {
    ctx.save();
    ctx.font = `600 18px ${FONT_FAMILIES.mono}`;
    const bw = ctx.measureText(badge).width + 24;
    const bh = 32;
    roundRectPath(ctx, innerX + 16, innerY + 16, bw, bh, 8);
    ctx.fillStyle = 'rgba(10, 12, 16, 0.72)';
    ctx.fill();
    ctx.strokeStyle = withAlpha(theme.accent, 0.65);
    ctx.lineWidth = 1.2;
    ctx.stroke();
    ctx.fillStyle = '#F8FAFC';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(badge, innerX + 16 + bw / 2, innerY + 16 + bh / 2 + 1);
    ctx.restore();
  }

  // 底部圖說與來源署名
  if (finalCaption || finalCredit) {
    const padText = Math.max(16, Math.round(Math.min(innerW, innerH) * 0.036));
    const capSize = Math.round(clamp(innerW * 0.028, 19, 25));
    const credSize = Math.round(clamp(innerW * 0.019, 14, 18));
    const credRight = creditAlign === 'right';
    let bottomY = innerY + innerH - padText;

    if (finalCredit) {
      ctx.font = `500 ${credSize}px ${FONT_FAMILIES.mono}`;
      ctx.fillStyle = 'rgba(226, 232, 240, 0.78)';
      ctx.textAlign = credRight ? 'right' : 'left';
      ctx.textBaseline = 'bottom';
      const cxText = credRight ? innerX + innerW - padText : innerX + padText;
      ctx.fillText(fitSingleLineText(ctx, finalCredit, innerW - padText * 2), cxText, bottomY);
      if (!credRight) bottomY -= credSize + 6;
    }

    if (finalCaption) {
      ctx.font = `600 ${capSize}px ${FONT_FAMILIES.sans}`;
      ctx.fillStyle = '#F8FAFC';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'bottom';
      ctx.fillText(fitSingleLineText(ctx, finalCaption, innerW - padText * 2), innerX + padText, bottomY);
    }
  }

  ctx.restore(); // 結束裁切

  // 畫框外描邊與精緻角飾
  if (frameStyle !== 'clean') {
    roundRectPath(ctx, x, y, w, h, effRadius);
    ctx.strokeStyle = borderColor || (frameStyle === 'cinema' ? withAlpha(theme.accent, 0.35) : theme.border);
    ctx.lineWidth = frameStyle === 'cinema' ? 2 : 1.5;
    ctx.stroke();
  }

  if (frameStyle === 'archival') {
    // 檔案照內邊細線
    roundRectPath(ctx, innerX, innerY, innerW, innerH, Math.max(4, effRadius - 6));
    ctx.strokeStyle = withAlpha(theme.text, 0.14);
    ctx.lineWidth = 1;
    ctx.stroke();
  }

  ctx.restore();
  return rectInfo;
}

/**
 * 繪製紀錄片風格「照片標註引線與標籤」（以畫框相對座標 nx, ny ∈ [0, 1] 定位）
 */
export function drawCalloutPin(ctx, frameRect, nx, ny, label, {
  theme,
  sublabel = '',
  dx = null,
  dy = -56,
  progress = 1,
  color = null,
  fontSize = 22,
} = {}) {
  const p = clamp(progress);
  if (p <= 0.01 || !frameRect) return;
  const accent = color || theme.accent;
  const rx = frameRect.innerX ?? frameRect.x;
  const ry = frameRect.innerY ?? frameRect.y;
  const rw = frameRect.innerW ?? frameRect.w;
  const rh = frameRect.innerH ?? frameRect.h;

  const px = rx + clamp(nx, 0.04, 0.96) * rw;
  const py = ry + clamp(ny, 0.04, 0.96) * rh;
  const autoDx = dx !== null ? dx : (nx > 0.55 ? -92 : 92);
  const elbowX = px + autoDx * 0.55;
  const elbowY = py + dy;
  const endX = px + autoDx;
  const endY = elbowY;

  const lineProg = ease.outCubic(clamp(p * 1.4));
  const cardProg = ease.outBack(clamp((p - 0.25) / 0.75));

  ctx.save();
  // 靶點光暈與實心圓
  ctx.beginPath();
  ctx.arc(px, py, lerp(4, 15, lineProg), 0, Math.PI * 2);
  ctx.fillStyle = withAlpha(accent, 0.26 * lineProg);
  ctx.fill();

  ctx.beginPath();
  ctx.arc(px, py, 6, 0, Math.PI * 2);
  ctx.fillStyle = accent;
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = '#FFFFFF';
  ctx.stroke();

  // 兩段折線指示線
  ctx.beginPath();
  ctx.moveTo(px, py);
  if (lineProg < 0.55) {
    const u = lineProg / 0.55;
    ctx.lineTo(lerp(px, elbowX, u), lerp(py, elbowY, u));
  } else {
    const u = (lineProg - 0.55) / 0.45;
    ctx.lineTo(elbowX, elbowY);
    ctx.lineTo(lerp(elbowX, endX, u), lerp(elbowY, endY, u));
  }
  ctx.strokeStyle = withAlpha('#FFFFFF', 0.92);
  ctx.lineWidth = 2.4;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.stroke();

  // 文字標註膠囊卡片
  if (cardProg > 0.01) {
    ctx.font = `700 ${fontSize}px ${FONT_FAMILIES.sans}`;
    const titleW = ctx.measureText(label).width;
    const subSize = Math.round(fontSize * 0.76);
    let subW = 0;
    if (sublabel) {
      ctx.font = `500 ${subSize}px ${FONT_FAMILIES.mono}`;
      subW = ctx.measureText(sublabel).width;
    }
    const padX = 16;
    const padY = 10;
    const boxW = Math.max(titleW, subW) + padX * 2;
    const boxH = sublabel ? (fontSize + subSize + padY * 2 + 6) : (fontSize + padY * 2);
    const goRight = autoDx >= 0;
    const bx = goRight ? endX : endX - boxW;
    const by = endY - boxH / 2;

    ctx.save();
    ctx.globalAlpha *= clamp(cardProg * 1.2);
    roundRectPath(ctx, bx, by, boxW, boxH, 10);
    ctx.fillStyle = 'rgba(12, 14, 18, 0.88)';
    ctx.fill();
    ctx.strokeStyle = withAlpha(accent, 0.78);
    ctx.lineWidth = 1.6;
    ctx.stroke();

    // 左側強調色條
    ctx.fillStyle = accent;
    roundRectPath(ctx, bx, by, 4, boxH, 2);
    ctx.fill();

    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.font = `700 ${fontSize}px ${FONT_FAMILIES.sans}`;
    ctx.fillStyle = '#F8FAFC';
    ctx.fillText(label, bx + padX, by + padY);
    if (sublabel) {
      ctx.font = `500 ${subSize}px ${FONT_FAMILIES.mono}`;
      ctx.fillStyle = withAlpha('#E2E8F0', 0.82);
      ctx.fillText(sublabel, bx + padX, by + padY + fontSize + 5);
    }
    ctx.restore();
  }
  ctx.restore();
}

/**
 * 繪製專業動態數據表格（支援規格對比表、歷史年表與 CSV/JSON 外部數據直接輸入）
 */
export function drawDataTable(ctx, x, y, w, h, {
  headers = [],
  rows = [],
  data = null,         // 可直接傳入 env.assets.getData(key) 取得的 { headers, rows }
  theme,
  title = '',
  footnote = '',
  colWeights = null,   // 例如 [1.4, 1, 1]
  aligns = null,       // 例如 ['left', 'right', 'right']，未指定則自動偵測數字欄位靠右
  highlightRow = null, // 單一數字索引（0-based）或索引陣列
  highlightCell = null,// { row: 1, col: 2 }
  progress = 1,
  fontSize = 24,
  radius = 20,
  alpha = 1,
} = {}) {
  const srcHeaders = headers.length ? headers : (data?.headers || []);
  const srcRows = rows.length ? rows : (data?.rows || []);
  const colCount = srcHeaders.length || (srcRows[0]?.length || 0);
  if (!colCount || alpha <= 0.001) return;

  const p = clamp(progress);
  const hlSet = new Set(Array.isArray(highlightRow) ? highlightRow : (highlightRow !== null && highlightRow !== undefined ? [highlightRow] : []));

  ctx.save();
  ctx.globalAlpha *= clamp(alpha) * ease.outCubic(clamp(p * 1.4));

  // 外框卡片
  drawSurfaceCard(ctx, x, y, w, h, { theme, radius, elevated: true });

  const padX = Math.max(18, Math.round(w * 0.032));
  const topTitleH = title ? Math.round(fontSize * 2.15) : 0;
  const footH = footnote ? Math.round(fontSize * 1.4) : 0;

  if (title) {
    ctx.save();
    roundRectPath(ctx, x, y, w, topTitleH, radius);
    ctx.clip();
    ctx.fillStyle = withAlpha(theme.accent, theme.mode === 'dark' ? 0.12 : 0.08);
    ctx.fillRect(x, y, w, topTitleH);
    ctx.restore();

    ctx.font = `700 ${Math.round(fontSize * 0.96)}px ${FONT_FAMILIES.display}`;
    ctx.fillStyle = theme.text;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(fitSingleLineText(ctx, title, w - padX * 2), x + padX, y + topTitleH / 2 + 1);
  }

  const innerW = w - padX * 2;
  const weights = Array.isArray(colWeights) && colWeights.length === colCount
    ? colWeights
    : Array.from({ length: colCount }, (_, i) => (i === 0 ? 1.35 : 1));
  const weightSum = weights.reduce((a, b) => a + b, 0);
  const colXs = [];
  const colWs = [];
  let accX = x + padX;
  for (let c = 0; c < colCount; c++) {
    const cw = (innerW * weights[c]) / weightSum;
    colXs.push(accX);
    colWs.push(cw);
    accX += cw;
  }

  // 自動偵測每欄對齊方式（數值欄靠右＋等寬字體）
  const colMeta = Array.from({ length: colCount }, (_, c) => {
    const sampleNumeric = srcRows.length > 0 && srcRows.every((r) => isNumericLikeCell(r[c]));
    const align = aligns?.[c] || (c > 0 && sampleNumeric ? 'right' : 'left');
    return { align, numeric: sampleNumeric };
  });

  const bodyTop = y + topTitleH + (title ? 8 : 14);
  const bodyBottom = y + h - footH - 12;
  const availH = Math.max(80, bodyBottom - bodyTop);
  const headerH = srcHeaders.length ? Math.min(54, Math.max(38, fontSize * 1.9)) : 0;
  const rowCount = Math.max(1, srcRows.length);
  const rowH = Math.min(76, Math.max(34, (availH - headerH) / rowCount));
  const effFont = Math.min(fontSize, Math.max(18, Math.round(rowH * 0.44)));
  const cellPad = 12;

  // 繪製表頭
  if (srcHeaders.length) {
    ctx.fillStyle = withAlpha(theme.text, theme.mode === 'dark' ? 0.06 : 0.045);
    roundRectPath(ctx, x + 10, bodyTop, w - 20, headerH, 10);
    ctx.fill();

    ctx.font = `700 ${Math.round(effFont * 0.88)}px ${FONT_FAMILIES.sans}`;
    ctx.fillStyle = theme.accent;
    ctx.textBaseline = 'middle';
    for (let c = 0; c < colCount; c++) {
      const align = colMeta[c].align;
      ctx.textAlign = align;
      const tx = align === 'right'
        ? colXs[c] + colWs[c] - cellPad
        : align === 'center'
          ? colXs[c] + colWs[c] / 2
          : colXs[c] + cellPad;
      ctx.fillText(fitSingleLineText(ctx, srcHeaders[c], colWs[c] - cellPad * 2), tx, bodyTop + headerH / 2 + 1);
    }
  }

  // 繪製數據列（逐列交錯進場＋動態高亮）
  const rowsStartY = bodyTop + headerH + 4;
  srcRows.forEach((row, rIdx) => {
    const ry = rowsStartY + rIdx * rowH;
    if (ry + rowH * 0.6 > bodyBottom + 2) return;
    const rp = stagger(p * 1.45, rIdx, 0.1, 0.55, ease.outCubic);
    if (rp <= 0.01) return;

    const isHlRow = hlSet.has(rIdx);
    ctx.save();
    ctx.globalAlpha *= rp;
    ctx.translate(0, (1 - rp) * 10);

    if (isHlRow) {
      roundRectPath(ctx, x + 10, ry + 2, w - 20, rowH - 4, 10);
      ctx.fillStyle = withAlpha(theme.accent, theme.mode === 'dark' ? 0.2 : 0.14);
      ctx.fill();
      ctx.strokeStyle = withAlpha(theme.accent, 0.55);
      ctx.lineWidth = 1.5;
      ctx.stroke();

      ctx.fillStyle = theme.accent;
      roundRectPath(ctx, x + 10, ry + 6, 5, rowH - 12, 3);
      ctx.fill();
    } else if (rIdx % 2 === 1) {
      roundRectPath(ctx, x + 10, ry + 2, w - 20, rowH - 4, 8);
      ctx.fillStyle = withAlpha(theme.text, theme.mode === 'dark' ? 0.03 : 0.028);
      ctx.fill();
    }

    // 列底細分隔線
    if (rIdx < srcRows.length - 1 && !isHlRow) {
      ctx.fillStyle = withAlpha(theme.text, 0.06);
      ctx.fillRect(x + padX, ry + rowH - 1, innerW, 1);
    }

    for (let c = 0; c < colCount; c++) {
      const val = row[c] ?? '';
      const isHlCell = highlightCell && highlightCell.row === rIdx && highlightCell.col === c;
      const align = colMeta[c].align;
      const isNum = colMeta[c].numeric || isNumericLikeCell(val);

      if (isHlCell) {
        roundRectPath(ctx, colXs[c] + 2, ry + 5, colWs[c] - 4, rowH - 10, 8);
        ctx.fillStyle = withAlpha(theme.accentSecondary || theme.accent, 0.25);
        ctx.fill();
      }

      ctx.font = `${isHlRow || isHlCell || c === 0 ? 700 : 500} ${effFont}px ${isNum ? FONT_FAMILIES.mono : FONT_FAMILIES.sans}`;
      ctx.fillStyle = isHlCell
        ? (theme.accentSecondary || theme.accent)
        : isHlRow
          ? theme.text
          : (c === 0 ? theme.text : theme.textMuted);
      ctx.textAlign = align;
      ctx.textBaseline = 'middle';

      const tx = align === 'right'
        ? colXs[c] + colWs[c] - cellPad
        : align === 'center'
          ? colXs[c] + colWs[c] / 2
          : colXs[c] + cellPad;
      ctx.fillText(fitSingleLineText(ctx, val, colWs[c] - cellPad * 2), tx, ry + rowH / 2 + 1);
    }

    ctx.restore();
  });

  // 底部數據來源註記
  if (footnote) {
    ctx.font = `500 ${Math.max(15, Math.round(effFont * 0.68))}px ${FONT_FAMILIES.mono}`;
    ctx.fillStyle = theme.textMuted;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'bottom';
    ctx.fillText(fitSingleLineText(ctx, footnote, innerW), x + padX, y + h - 12);
  }

  ctx.restore();
}

/* ==================== 6 套預製圖文／數據構圖版型（自動適配 16:9 與 9:16） ==================== */

/**
 * 版型 1：左文右圖／右文左圖（split-media）
 * 適合介紹單一主角（例如一艘船＋核心文字要點或指標＋右側大照片與標註點）
 */
export function drawSplitMediaLayout(ctx, safe, {
  theme,
  kicker = '',
  title = '',
  subtitle = '',
  bullets = [],        // ['重點 1（支援**高亮**）', ...]
  image = null,
  imageOptions = {},
  callouts = [],       // [{ nx, ny, label, sublabel, dx, dy, delay }]
  mediaSide = 'right', // 'right' | 'left'（直式自動改為上文下圖）
  splitRatio = 0.46,
  localTime = 1,
  progress = 0.5,
} = {}) {
  const gap = safe.isPortrait ? 34 : 48;
  let textRect, mediaRect;

  if (safe.isPortrait) {
    const textH = Math.round(safe.height * 0.44);
    textRect = { x: safe.x, y: safe.y, w: safe.width, h: textH };
    mediaRect = { x: safe.x, y: safe.y + textH + gap, w: safe.width, h: safe.height - textH - gap };
  } else {
    const textW = Math.round((safe.width - gap) * splitRatio);
    const mediaW = safe.width - gap - textW;
    if (mediaSide === 'left') {
      mediaRect = { x: safe.x, y: safe.y + 18, w: mediaW, h: safe.height - 36 };
      textRect = { x: safe.x + mediaW + gap, y: safe.y + 32, w: textW, h: safe.height - 64 };
    } else {
      textRect = { x: safe.x, y: safe.y + 32, w: textW, h: safe.height - 64 };
      mediaRect = { x: safe.x + textW + gap, y: safe.y + 18, w: mediaW, h: safe.height - 36 };
    }
  }

  const titleUsedH = drawTitleBlock(ctx, {
    kicker,
    title,
    subtitle,
    x: textRect.x,
    y: textRect.y,
    maxWidth: textRect.w,
    theme,
    localTime,
    titleSize: safe.isPortrait ? 60 : 66,
    subtitleSize: safe.isPortrait ? 28 : 30,
  });

  // 重點清單卡片
  if (bullets.length) {
    let by = textRect.y + titleUsedH + 26;
    const itemFont = safe.isPortrait ? 26 : 27;
    bullets.forEach((item, idx) => {
      if (by > textRect.y + textRect.h - 28) return;
      const bp = stagger(localTime - 0.25, idx, 0.14, 0.5, ease.outCubic);
      if (bp <= 0.01) return;
      ctx.save();
      ctx.globalAlpha *= bp;
      ctx.translate((1 - bp) * -18, 0);

      // 左側高亮圓點
      ctx.beginPath();
      ctx.arc(textRect.x + 9, by + itemFont * 0.65, 5.5, 0, Math.PI * 2);
      ctx.fillStyle = theme.accent;
      ctx.fill();

      const hLine = drawWrappedText(ctx, item, textRect.x + 28, by, textRect.w - 28, {
        fontSize: itemFont,
        fontWeight: 500,
        lineHeight: 1.42,
        color: theme.text,
        highlightColor: theme.accent,
        alpha: 1,
      });
      ctx.restore();
      by += hLine + 14;
    });
  }

  const frameRect = drawImageFrame(ctx, image, mediaRect.x, mediaRect.y, mediaRect.w, mediaRect.h, {
    theme,
    progress,
    reveal: 'zoom',
    revealProgress: clamp((localTime - 0.08) / 0.7),
    kenBurns: { zoomFrom: 1.0, zoomTo: 1.06 },
    ...imageOptions,
  });

  callouts.forEach((pin, idx) => {
    const pinProg = clamp((localTime - (pin.delay ?? 0.65 + idx * 0.3)) / 0.6);
    drawCalloutPin(ctx, frameRect, pin.nx, pin.ny, pin.label, {
      theme,
      sublabel: pin.sublabel || '',
      dx: pin.dx ?? null,
      dy: pin.dy ?? -56,
      progress: pinProg,
      color: pin.color || null,
    });
  });

  return { textRect, frameRect };
}

/**
 * 版型 2：雙圖對比卡（compare-media）
 * 適合 A vs B 對照（兩艘船、前後世代、概念圖與實景照）
 */
export function drawCompareMediaLayout(ctx, safe, {
  theme,
  kicker = '',
  title = '',
  items = [],          // 2 項：[{ tag, title, stat, desc, image, imageOptions, accent }]
  focusIndex = -1,     // -1 全亮；0 或 1 聚焦強調該側
  localTime = 1,
  progress = 0.5,
} = {}) {
  let cursorY = safe.y;
  if (kicker || title) {
    const hHead = drawTitleBlock(ctx, {
      kicker,
      title,
      x: safe.centerX,
      y: cursorY,
      maxWidth: safe.width * 0.88,
      theme,
      localTime,
      align: 'center',
      titleSize: safe.isPortrait ? 54 : 58,
    });
    cursorY += hHead + 22;
  }

  const availH = safe.y + safe.height - cursorY;
  const gap = safe.isPortrait ? 24 : 36;
  const pair = items.slice(0, 2);

  pair.forEach((item, idx) => {
    const cardP = stagger(localTime - 0.12, idx, 0.18, 0.6, ease.outExpo);
    if (cardP <= 0.01) return;
    const isFocused = focusIndex === idx;
    const isDimmed = focusIndex >= 0 && focusIndex !== idx;
    const accent = item.accent || (idx === 0 ? theme.accent : theme.accentSecondary);

    let cx, cy, cw, ch;
    if (safe.isPortrait) {
      cw = safe.width;
      ch = Math.floor((availH - gap) / 2);
      cx = safe.x;
      cy = cursorY + idx * (ch + gap);
    } else {
      cw = Math.floor((safe.width - gap) / 2);
      ch = availH;
      cx = safe.x + idx * (cw + gap);
      cy = cursorY;
    }

    ctx.save();
    ctx.globalAlpha *= cardP * (isDimmed ? 0.56 : 1);
    ctx.translate(0, (1 - cardP) * 24);
    if (isFocused) {
      ctx.translate(cx + cw / 2, cy + ch / 2);
      ctx.scale(1.016, 1.016);
      ctx.translate(-(cx + cw / 2), -(cy + ch / 2));
    }

    drawSurfaceCard(ctx, cx, cy, cw, ch, {
      theme,
      radius: 22,
      elevated: isFocused,
      accentBar: accent,
    });

    const pad = 22;
    const photoH = Math.round(ch * (safe.isPortrait ? 0.56 : 0.60));
    drawImageFrame(ctx, item.image, cx + pad, cy + pad, cw - pad * 2, photoH, {
      theme,
      radius: 14,
      shadow: false,
      progress,
      reveal: 'fade',
      revealProgress: cardP,
      kenBurns: { zoomFrom: 1.0, zoomTo: 1.05 },
      badge: item.tag || '',
      ...(item.imageOptions || {}),
    });

    const infoY = cy + pad + photoH + 18;
    const textW = cw - pad * 2;
    if (item.stat) {
      ctx.font = `700 ${safe.isPortrait ? 26 : 28}px ${FONT_FAMILIES.mono}`;
      ctx.fillStyle = accent;
      ctx.textAlign = 'right';
      ctx.textBaseline = 'top';
      ctx.fillText(item.stat, cx + cw - pad, infoY);
    }

    ctx.font = `700 ${safe.isPortrait ? 30 : 32}px ${FONT_FAMILIES.display}`;
    ctx.fillStyle = theme.text;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    const titleMaxW = item.stat ? textW * 0.62 : textW;
    ctx.fillText(fitSingleLineText(ctx, item.title || '', titleMaxW), cx + pad, infoY);

    if (item.desc) {
      drawWrappedText(ctx, item.desc, cx + pad, infoY + 44, textW, {
        fontSize: safe.isPortrait ? 22 : 24,
        fontWeight: 400,
        lineHeight: 1.42,
        color: theme.textMuted,
        highlightColor: accent,
      });
    }

    ctx.restore();
  });
}

/**
 * 版型 3：多圖展覽格（gallery-grid）
 * 支援 2～4 張圖片對齊排列，並可透過 focusIndex 隨時間軸聚焦強調其中 1 張
 */
export function drawGalleryGridLayout(ctx, safe, {
  theme,
  kicker = '',
  title = '',
  items = [],          // 2..4 項：[{ image, caption, credit, badge, imageOptions }]
  focusIndex = -1,
  localTime = 1,
  progress = 0.5,
} = {}) {
  let cursorY = safe.y;
  if (kicker || title) {
    const hHead = drawTitleBlock(ctx, {
      kicker,
      title,
      x: safe.x,
      y: cursorY,
      maxWidth: safe.width,
      theme,
      localTime,
      titleSize: safe.isPortrait ? 52 : 56,
    });
    cursorY += hHead + 22;
  }

  const list = items.slice(0, 4);
  const count = list.length;
  if (!count) return;

  const availH = safe.y + safe.height - cursorY - 20;
  const gap = 24;
  let cols, rows;
  if (safe.isPortrait) {
    cols = count <= 2 ? 1 : 2;
    rows = Math.ceil(count / cols);
  } else {
    cols = count === 4 ? 2 : count;
    rows = Math.ceil(count / cols);
  }

  const cellW = Math.floor((safe.width - gap * (cols - 1)) / cols);
  const cellH = Math.floor((availH - gap * (rows - 1)) / rows);

  list.forEach((item, idx) => {
    const r = Math.floor(idx / cols);
    const c = idx % cols;
    const gx = safe.x + c * (cellW + gap);
    const gy = cursorY + r * (cellH + gap);
    const gp = stagger(localTime - 0.1, idx, 0.14, 0.55, ease.outExpo);
    if (gp <= 0.01) return;

    const isFocused = focusIndex === idx;
    const isDimmed = focusIndex >= 0 && focusIndex !== idx;

    ctx.save();
    ctx.globalAlpha *= gp * (isDimmed ? 0.48 : 1);
    ctx.translate(0, (1 - gp) * 20);
    if (isFocused) {
      ctx.translate(gx + cellW / 2, gy + cellH / 2);
      ctx.scale(1.025, 1.025);
      ctx.translate(-(gx + cellW / 2), -(gy + cellH / 2));
    }

    drawImageFrame(ctx, item.image, gx, gy, cellW, cellH, {
      theme,
      radius: 18,
      progress,
      reveal: 'fade',
      revealProgress: gp,
      kenBurns: isFocused ? { zoomFrom: 1.0, zoomTo: 1.07 } : { zoomFrom: 1.0, zoomTo: 1.03 },
      caption: item.caption ?? null,
      credit: item.credit ?? null,
      badge: item.badge || '',
      borderColor: isFocused ? theme.accent : null,
      ...(item.imageOptions || {}),
    });

    ctx.restore();
  });
}

/**
 * 版型 4：圖片＋動態數據表格雙拼（media-and-table）
 * 適合一邊展示船艦／機型／產品實照，一邊以動態表格逐列高亮展示規格數據
 */
export function drawMediaTableLayout(ctx, safe, {
  theme,
  kicker = '',
  title = '',
  image = null,
  imageOptions = {},
  table = {},          // 傳給 drawDataTable 的設定（headers/rows/data/highlightRow/title/footnote）
  mediaRatio = 0.44,
  localTime = 1,
  progress = 0.5,
} = {}) {
  let cursorY = safe.y;
  if (kicker || title) {
    const hHead = drawTitleBlock(ctx, {
      kicker,
      title,
      x: safe.x,
      y: cursorY,
      maxWidth: safe.width,
      theme,
      localTime,
      titleSize: safe.isPortrait ? 52 : 56,
    });
    cursorY += hHead + 22;
  }

  const availH = safe.y + safe.height - cursorY - 12;
  const gap = safe.isPortrait ? 24 : 36;
  let mediaRect, tableRect;

  if (safe.isPortrait) {
    const mediaH = Math.round((availH - gap) * 0.42);
    mediaRect = { x: safe.x, y: cursorY, w: safe.width, h: mediaH };
    tableRect = { x: safe.x, y: cursorY + mediaH + gap, w: safe.width, h: availH - mediaH - gap };
  } else {
    const mediaW = Math.round((safe.width - gap) * mediaRatio);
    mediaRect = { x: safe.x, y: cursorY, w: mediaW, h: availH };
    tableRect = { x: safe.x + mediaW + gap, y: cursorY, w: safe.width - mediaW - gap, h: availH };
  }

  const frameRect = drawImageFrame(ctx, image, mediaRect.x, mediaRect.y, mediaRect.w, mediaRect.h, {
    theme,
    progress,
    reveal: 'wipe-up',
    revealProgress: clamp((localTime - 0.05) / 0.65),
    kenBurns: { zoomFrom: 1.0, zoomTo: 1.05 },
    ...imageOptions,
  });

  drawDataTable(ctx, tableRect.x, tableRect.y, tableRect.w, tableRect.h, {
    theme,
    progress: clamp((localTime - 0.15) / 0.8),
    fontSize: safe.isPortrait ? 22 : 24,
    ...table,
  });

  return { frameRect, tableRect };
}

/**
 * 版型 5：全幅沉浸照片＋標註與角落標題（hero-photo）
 * 適合紀錄片震撼開場、關鍵歷史大圖與多點標註拆解
 */
export function drawHeroPhotoLayout(ctx, safe, {
  theme,
  image = null,
  imageOptions = {},
  kicker = '',
  title = '',
  subtitle = '',
  callouts = [],
  titleAlign = 'bottom-left', // 'bottom-left' | 'top-left'
  localTime = 1,
  progress = 0.5,
} = {}) {
  const frameRect = drawImageFrame(ctx, image, safe.x, safe.y, safe.width, safe.height, {
    theme,
    radius: 24,
    frameStyle: 'cinema',
    progress,
    reveal: 'fade',
    revealProgress: clamp(localTime / 0.6),
    kenBurns: { zoomFrom: 1.0, zoomTo: 1.07, panX: -12 },
    scrim: true,
    creditAlign: titleAlign === 'bottom-left' ? 'right' : 'left',
    ...imageOptions,
  });

  // 疊加角落深色護底讓文字在高對比照片上依然清晰易讀
  ctx.save();
  roundRectPath(ctx, frameRect.innerX, frameRect.innerY, frameRect.innerW, frameRect.innerH, 22);
  ctx.clip();
  const isTop = titleAlign === 'top-left';
  const grad = isTop
    ? ctx.createLinearGradient(0, frameRect.innerY, 0, frameRect.innerY + frameRect.innerH * 0.52)
    : ctx.createLinearGradient(0, frameRect.innerY + frameRect.innerH * 0.44, 0, frameRect.innerY + frameRect.innerH);
  if (isTop) {
    grad.addColorStop(0, 'rgba(8, 10, 14, 0.84)');
    grad.addColorStop(1, 'rgba(8, 10, 14, 0)');
  } else {
    grad.addColorStop(0, 'rgba(8, 10, 14, 0)');
    grad.addColorStop(0.52, 'rgba(8, 10, 14, 0.58)');
    grad.addColorStop(1, 'rgba(8, 10, 14, 0.92)');
  }
  ctx.fillStyle = grad;
  ctx.fillRect(frameRect.innerX, frameRect.innerY, frameRect.innerW, frameRect.innerH);
  ctx.restore();

  // 使用亮文字覆寫確保在照片深色漸層上清晰可讀
  const overlayTheme = { ...theme, text: '#F8FAFC', textMuted: 'rgba(226, 232, 240, 0.86)' };
  const pad = safe.isPortrait ? 32 : 46;
  const maxW = safe.isPortrait ? frameRect.innerW - pad * 2 : frameRect.innerW * 0.64;
  const textY = isTop
    ? frameRect.innerY + pad
    : frameRect.innerY + frameRect.innerH - (subtitle ? 246 : 180);

  if (kicker || title || subtitle) {
    drawTitleBlock(ctx, {
      kicker,
      title,
      subtitle,
      x: frameRect.innerX + pad,
      y: textY,
      maxWidth: maxW,
      theme: overlayTheme,
      localTime,
      titleSize: safe.isPortrait ? 52 : 62,
      subtitleSize: safe.isPortrait ? 24 : 28,
    });
  }

  callouts.forEach((pin, idx) => {
    const pinProg = clamp((localTime - (pin.delay ?? 0.55 + idx * 0.28)) / 0.55);
    drawCalloutPin(ctx, frameRect, pin.nx, pin.ny, pin.label, {
      theme,
      sublabel: pin.sublabel || '',
      dx: pin.dx ?? null,
      dy: pin.dy ?? -54,
      progress: pinProg,
      color: pin.color || null,
    });
  });

  return { frameRect };
}

/**
 * 版型 6：純數據看板（data-board）
 * 頂部標題 ＋ 選配 KPI 摘要指標卡列 ＋ 主區域大型動態數據表格
 */
export function drawDataBoardLayout(ctx, safe, {
  theme,
  kicker = '',
  title = '',
  kpis = [],           // [{ label, value, suffix, prefix, decimals, accent }]
  table = {},
  localTime = 1,
} = {}) {
  let cursorY = safe.y;
  if (kicker || title) {
    const hHead = drawTitleBlock(ctx, {
      kicker,
      title,
      x: safe.x,
      y: cursorY,
      maxWidth: safe.width,
      theme,
      localTime,
      titleSize: safe.isPortrait ? 52 : 56,
    });
    cursorY += hHead + 20;
  }

  if (kpis.length) {
    const list = kpis.slice(0, 4);
    const gap = 20;
    const cols = safe.isPortrait && list.length > 2 ? 2 : list.length;
    const rows = Math.ceil(list.length / cols);
    const cardW = Math.floor((safe.width - gap * (cols - 1)) / cols);
    const cardH = safe.isPortrait ? 116 : 126;

    list.forEach((kpi, idx) => {
      const r = Math.floor(idx / cols);
      const c = idx % cols;
      const kx = safe.x + c * (cardW + gap);
      const ky = cursorY + r * (cardH + gap);
      const kp = stagger(localTime - 0.08, idx, 0.1, 0.55, ease.outExpo);
      if (kp <= 0.01) return;

      ctx.save();
      ctx.globalAlpha *= kp;
      ctx.translate(0, (1 - kp) * 16);
      drawSurfaceCard(ctx, kx, ky, cardW, cardH, {
        theme,
        radius: 16,
        accentBar: kpi.accent || theme.accent,
      });

      const isNumeric = typeof kpi.value === 'number';
      if (isNumeric) {
        drawMetricCounter(ctx, kx + 22, ky + 18, {
          value: kpi.value,
          prefix: kpi.prefix || '',
          suffix: kpi.suffix || '',
          decimals: kpi.decimals ?? 0,
          label: kpi.label || '',
          progress: kp,
          theme,
          fontSize: safe.isPortrait ? 44 : 48,
          color: kpi.accent || theme.accent,
        });
      } else {
        ctx.font = `700 ${safe.isPortrait ? 38 : 42}px ${FONT_FAMILIES.mono}`;
        ctx.fillStyle = kpi.accent || theme.accent;
        ctx.textAlign = 'left';
        ctx.textBaseline = 'top';
        ctx.fillText(fitSingleLineText(ctx, String(kpi.value ?? ''), cardW - 40), kx + 22, ky + 20);
        if (kpi.label) {
          ctx.font = `500 20px ${FONT_FAMILIES.sans}`;
          ctx.fillStyle = theme.textMuted;
          ctx.fillText(fitSingleLineText(ctx, kpi.label, cardW - 40), kx + 22, ky + 78);
        }
      }
      ctx.restore();
    });

    cursorY += rows * cardH + (rows - 1) * gap + 22;
  }

  const tableH = Math.max(180, safe.y + safe.height - cursorY);
  drawDataTable(ctx, safe.x, cursorY, safe.width, tableH, {
    theme,
    progress: clamp((localTime - 0.2) / 0.8),
    fontSize: safe.isPortrait ? 22 : 25,
    ...table,
  });
}

