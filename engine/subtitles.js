/**
 * CodeReel Studio 字幕渲染與匯出引擎
 * 支援電影底條（cinema）與短影音字卡（bold-card）雙樣式，並自動適配多種畫面比例。
 */

import { clamp, ease, invLerp } from './core.js';
import { FONT_FAMILIES, measureWrappedLines, roundRectPath } from './components.js';

/** 查詢時間 t 當下顯示的字幕物件 */
export function getActiveSubtitle(subtitles = [], t = 0) {
  if (!subtitles || !subtitles.length) return null;
  for (let i = 0; i < subtitles.length; i++) {
    const sub = subtitles[i];
    if (t >= sub.start && t <= sub.end) {
      const dur = Math.max(0.05, sub.end - sub.start);
      const local = t - sub.start;
      const inAlpha = ease.outCubic(invLerp(0, Math.min(0.18, dur * 0.25), local));
      const outAlpha = ease.outCubic(invLerp(dur, Math.max(dur - 0.18, dur * 0.75), local));
      return { ...sub, index: i, alpha: Math.min(inAlpha, outAlpha) };
    }
  }
  return null;
}

/**
 * 於 Canvas 上疊加繪製字幕
 */
export function drawSubtitleOverlay(ctx, width, height, sub, {
  theme,
  style = 'auto', // 'auto' | 'cinema' | 'bold-card'
} = {}) {
  if (!sub || !sub.text || sub.alpha <= 0.01) return;

  const isPortrait = height > width;
  const resolvedStyle = style === 'auto' ? (isPortrait ? 'bold-card' : 'cinema') : style;
  const fontSize = resolvedStyle === 'bold-card'
    ? Math.round(Math.min(width, height) * 0.044)
    : Math.round(Math.min(width, height) * 0.033);
  const maxWidth = width * (isPortrait ? 0.84 : 0.76);
  const lineHeight = fontSize * 1.38;

  ctx.save();
  ctx.globalAlpha *= clamp(sub.alpha);
  ctx.font = `${resolvedStyle === 'bold-card' ? 700 : 500} ${fontSize}px ${FONT_FAMILIES.sans}`;

  const lines = measureWrappedLines(ctx, sub.text, maxWidth);
  const lineWidths = lines.map((segs) => ctx.measureText(segs.map((s) => s.text).join('')).width);
  const blockW = Math.min(maxWidth, Math.max(...lineWidths, 120));
  const blockH = lines.length * lineHeight;

  const padX = resolvedStyle === 'bold-card' ? fontSize * 0.75 : fontSize * 0.85;
  const padY = resolvedStyle === 'bold-card' ? fontSize * 0.42 : fontSize * 0.36;
  const boxW = blockW + padX * 2;
  const boxH = blockH + padY * 2 - (lineHeight - fontSize) * 0.4;

  const bottomMargin = height * (isPortrait ? 0.11 : 0.055);
  const boxX = (width - boxW) / 2;
  const boxY = height - bottomMargin - boxH;

  // 背景膠囊條
  roundRectPath(ctx, boxX, boxY, boxW, boxH, resolvedStyle === 'bold-card' ? 18 : 12);
  ctx.fillStyle = theme?.subtitleBg || 'rgba(14, 13, 12, 0.82)';
  ctx.fill();

  if (resolvedStyle === 'bold-card' && theme?.accent) {
    ctx.strokeStyle = theme.accent;
    ctx.lineWidth = 2;
    ctx.stroke();
  }

  // 文字繪製（支援 **重點詞** 上色）
  ctx.textBaseline = 'top';
  ctx.textAlign = 'left';
  lines.forEach((segs, idx) => {
    const lw = lineWidths[idx];
    let drawX = width / 2 - lw / 2;
    const drawY = boxY + padY + idx * lineHeight;
    for (const seg of segs) {
      ctx.fillStyle = seg.highlight
        ? (theme?.accentSecondary || '#F5B942')
        : (theme?.subtitleText || '#FAF7F0');
      ctx.fillText(seg.text, drawX, drawY);
      drawX += ctx.measureText(seg.text).width;
    }
  });

  ctx.restore();
}

function toSrtTimestamp(seconds) {
  const safe = Math.max(0, Number(seconds) || 0);
  const hrs = Math.floor(safe / 3600);
  const mins = Math.floor((safe % 3600) / 60);
  const secs = Math.floor(safe % 60);
  const ms = Math.round((safe % 1) * 1000);
  return `${String(hrs).padStart(2, '0')}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')},${String(ms).padStart(3, '0')}`;
}

/** 匯出為標準 .srt 字幕檔案內容（會自動移除 **高亮** 標記符號） */
export function exportToSRT(subtitles = []) {
  return subtitles
    .map((sub, idx) => {
      const cleanText = String(sub.text || '').replace(/\*\*/g, '');
      return `${idx + 1}\n${toSrtTimestamp(sub.start)} --> ${toSrtTimestamp(sub.end)}\n${cleanText}\n`;
    })
    .join('\n');
}
