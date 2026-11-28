/**
 * CodeReel Studio 精選美學主題庫
 * 提供 6 套經色彩學與對比度調校的視覺系統，讓短提示詞也能產出一致且精緻的畫面質感。
 */

/** 將 HEX 色碼轉換為帶透明度的 rgba() */
export function withAlpha(hex, alpha = 1) {
  if (!hex || typeof hex !== 'string') return `rgba(255,255,255,${alpha})`;
  if (hex.startsWith('rgba') || hex.startsWith('rgb')) return hex;
  const clean = hex.replace('#', '');
  const full = clean.length === 3
    ? clean.split('').map((c) => c + c).join('')
    : clean.padEnd(6, '0').slice(0, 6);
  const num = parseInt(full, 16);
  const r = (num >> 16) & 255;
  const g = (num >> 8) & 255;
  const b = num & 255;
  return `rgba(${r}, ${g}, ${b}, ${Math.max(0, Math.min(1, alpha))})`;
}

export const THEMES = {
  'cinema-dark': {
    id: 'cinema-dark',
    name: '放映室暖黑',
    mode: 'dark',
    bgStart: '#121110',
    bgEnd: '#1C1917',
    glowA: '#E05A3A',
    glowB: '#D9A441',
    surface: '#1F1D1B',
    surfaceElevated: '#292623',
    border: 'rgba(244, 241, 234, 0.12)',
    text: '#F5F2EB',
    textMuted: '#A8A298',
    accent: '#E05A3A',
    accentSecondary: '#D9A441',
    accentSoft: 'rgba(224, 90, 58, 0.16)',
    success: '#4CAF7A',
    subtitleBg: 'rgba(14, 13, 12, 0.78)',
    subtitleText: '#FAF7F0',
  },
  'science-blue': {
    id: 'science-blue',
    name: '深靛科普藍',
    mode: 'dark',
    bgStart: '#0B1320',
    bgEnd: '#122033',
    glowA: '#38BDF8',
    glowB: '#F59E0B',
    surface: '#132238',
    surfaceElevated: '#1A2D4A',
    border: 'rgba(186, 224, 255, 0.14)',
    text: '#F0F6FC',
    textMuted: '#94ACC7',
    accent: '#38BDF8',
    accentSecondary: '#F5B942',
    accentSoft: 'rgba(56, 189, 248, 0.16)',
    success: '#34D399',
    subtitleBg: 'rgba(8, 15, 27, 0.80)',
    subtitleText: '#F0F6FC',
  },
  'editorial-warm': {
    id: 'editorial-warm',
    name: '暖白雜誌編輯風',
    mode: 'light',
    bgStart: '#F7F4EC',
    bgEnd: '#ECE6D8',
    glowA: '#D45735',
    glowB: '#C89B3C',
    surface: '#FFFFFF',
    surfaceElevated: '#FAF8F3',
    border: 'rgba(28, 25, 23, 0.11)',
    text: '#1C1917',
    textMuted: '#665E55',
    accent: '#C94628',
    accentSecondary: '#B37E18',
    accentSoft: 'rgba(201, 70, 40, 0.12)',
    success: '#2E7D5B',
    subtitleBg: 'rgba(28, 25, 23, 0.84)',
    subtitleText: '#FAF7F0',
  },
  'kurzgesagt-pop': {
    id: 'kurzgesagt-pop',
    name: '明快扁平科普',
    mode: 'dark',
    bgStart: '#0F1C36',
    bgEnd: '#192A4D',
    glowA: '#FF6B6B',
    glowB: '#2EC4B6',
    surface: '#1A2E52',
    surfaceElevated: '#223B66',
    border: 'rgba(255, 255, 255, 0.14)',
    text: '#FFFFFF',
    textMuted: '#B2C4E0',
    accent: '#FF6B6B',
    accentSecondary: '#2EC4B6',
    accentSoft: 'rgba(255, 107, 107, 0.18)',
    success: '#4ADE80',
    subtitleBg: 'rgba(11, 20, 40, 0.82)',
    subtitleText: '#FFFFFF',
  },
  'monochrome-ink': {
    id: 'monochrome-ink',
    name: '建築墨印極簡',
    mode: 'light',
    bgStart: '#F2F2F0',
    bgEnd: '#E5E5E1',
    glowA: '#111111',
    glowB: '#555555',
    surface: '#FFFFFF',
    surfaceElevated: '#F9F9F8',
    border: 'rgba(17, 17, 17, 0.13)',
    text: '#111111',
    textMuted: '#5C5C58',
    accent: '#111111',
    accentSecondary: '#D1452C',
    accentSoft: 'rgba(17, 17, 17, 0.08)',
    success: '#2B6E4F',
    subtitleBg: 'rgba(17, 17, 17, 0.86)',
    subtitleText: '#F8F8F6',
  },
  'terminal-amber': {
    id: 'terminal-amber',
    name: '琥珀終端工程',
    mode: 'dark',
    bgStart: '#101210',
    bgEnd: '#161A16',
    glowA: '#E69F35',
    glowB: '#4FB477',
    surface: '#181C18',
    surfaceElevated: '#202620',
    border: 'rgba(230, 159, 53, 0.18)',
    text: '#EFECE4',
    textMuted: '#99A195',
    accent: '#E69F35',
    accentSecondary: '#58C483',
    accentSoft: 'rgba(230, 159, 53, 0.16)',
    success: '#58C483',
    subtitleBg: 'rgba(12, 15, 12, 0.84)',
    subtitleText: '#F5EFE0',
  },
};

export const THEME_LIST = Object.values(THEMES);

export function getTheme(id = 'cinema-dark') {
  return THEMES[id] || THEMES['cinema-dark'];
}

/**
 * 繪製帶微妙光影與深度的質感背景（避免單調死板的純色底）
 */
export function drawThemeBackground(ctx, width, height, theme, t = 0, { intensity = 1, vignette = true } = {}) {
  const grad = ctx.createLinearGradient(0, 0, width * 0.35, height);
  grad.addColorStop(0, theme.bgStart);
  grad.addColorStop(1, theme.bgEnd);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, width, height);

  // 緩慢呼吸的環境柔光
  const baseAlpha = (theme.mode === 'dark' ? 0.14 : 0.09) * intensity;
  const gx1 = width * (0.22 + Math.sin(t * 0.25) * 0.06);
  const gy1 = height * (0.24 + Math.cos(t * 0.2) * 0.05);
  const r1 = Math.max(width, height) * 0.58;
  const radial1 = ctx.createRadialGradient(gx1, gy1, 0, gx1, gy1, r1);
  radial1.addColorStop(0, withAlpha(theme.glowA, baseAlpha));
  radial1.addColorStop(1, withAlpha(theme.glowA, 0));
  ctx.fillStyle = radial1;
  ctx.fillRect(0, 0, width, height);

  const gx2 = width * (0.8 + Math.cos(t * 0.18) * 0.05);
  const gy2 = height * (0.76 + Math.sin(t * 0.22) * 0.05);
  const r2 = Math.max(width, height) * 0.52;
  const radial2 = ctx.createRadialGradient(gx2, gy2, 0, gx2, gy2, r2);
  radial2.addColorStop(0, withAlpha(theme.glowB, baseAlpha * 0.8));
  radial2.addColorStop(1, withAlpha(theme.glowB, 0));
  ctx.fillStyle = radial2;
  ctx.fillRect(0, 0, width, height);

  // 柔和暗角集中視線
  if (vignette) {
    const cx = width / 2;
    const cy = height / 2;
    const outer = Math.hypot(cx, cy);
    const vig = ctx.createRadialGradient(cx, cy, outer * 0.45, cx, cy, outer);
    vig.addColorStop(0, 'rgba(0,0,0,0)');
    vig.addColorStop(1, theme.mode === 'dark' ? 'rgba(0,0,0,0.42)' : 'rgba(28,25,23,0.08)');
    ctx.fillStyle = vig;
    ctx.fillRect(0, 0, width, height);
  }
}
