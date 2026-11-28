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
