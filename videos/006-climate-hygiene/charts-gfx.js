/**
 * 006-climate-hygiene — 暖白雜誌編輯風（editorial-warm）共用圖表與科學插畫元件庫
 * 100% 決定性純函式繪製，專為 1920×1080 畫布與高對比科普數據視覺化設計。
 */

import { clamp, ease, lerp } from '../../engine/core.js';
import { withAlpha } from '../../engine/themes.js';
import {
  FONT_FAMILIES,
  drawSurfaceCard,
  drawWrappedText,
  roundRectPath,
} from '../../engine/components.js';

/** 本片專屬冷暖調和色板（與 editorial-warm 紙白底色高對比協調） */
export const PALETTE = {
  warm: '#C94628',       // 赤陶橘（高溫高濕／巴西／夏季）
  warmSoft: '#F3D5CC',
  amber: '#B37E18',      // 暖金琥珀（美國／警示／重點標註）
  cool: '#2B6CB0',       // 大西洋冷藍（英國／乾燥／冬季）
  coolSoft: '#D7E5F5',
  teal: '#0F766E',       // 青碧（溫和照護／洗手／平衡）
  ink: '#1C1917',        // 暖炭墨主文字
  muted: '#5F574E',      // 暖灰副文字
  paper: '#FAF7F0',      // 卡片紙白
  paperDeep: '#EFE9DC',  // 次級底紋
  grid: 'rgba(28, 25, 23, 0.09)',
  border: 'rgba(28, 25, 23, 0.13)',
};

/** 繪製編輯專刊頂部刊頭與分隔線 */
export function drawEditorialHeader(ctx, safe, {
  kicker = '',
  title = '',
  rightTag = '',
  accent = PALETTE.warm,
  theme,
  enter = 1,
}) {
  const e = ease.outCubic(clamp(enter));
  const y0 = safe.y;

  ctx.save();
  ctx.globalAlpha *= e;

  // 左上角專欄 Kicker
  ctx.font = `700 19px ${FONT_FAMILIES.mono}`;
  ctx.fillStyle = accent;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(kicker, safe.x, y0 + 14);

  // 右上角來源或章節徽章
  if (rightTag) {
    ctx.font = `600 18px ${FONT_FAMILIES.mono}`;
    const tw = ctx.measureText(rightTag).width + 28;
    const rx = safe.x + safe.width - tw;
    roundRectPath(ctx, rx, y0 - 2, tw, 32, 16);
    ctx.fillStyle = withAlpha(accent, 0.11);
    ctx.fill();
    ctx.strokeStyle = withAlpha(accent, 0.30);
    ctx.lineWidth = 1.2;
    ctx.stroke();
    ctx.fillStyle = accent;
    ctx.textAlign = 'center';
    ctx.fillText(rightTag, rx + tw / 2, y0 + 14);
  }

  // 細雜誌欄線
  ctx.strokeStyle = withAlpha(theme.text, 0.14);
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(safe.x, y0 + 38);
  ctx.lineTo(safe.x + safe.width, y0 + 38);
  ctx.stroke();

  let bottomY = y0 + 48;
  if (title) {
    const h = drawWrappedText(ctx, title, safe.x, y0 + 50, safe.width, {
      fontSize: 44,
      fontWeight: 800,
      lineHeight: 1.2,
      color: theme.text,
      highlightColor: accent,
    });
    bottomY = y0 + 50 + h + 16;
  }

  ctx.restore();
  return bottomY;
}

/** 繪製迷你圓角標籤徽章 */
export function drawPillBadge(ctx, text, x, y, {
  color = PALETTE.warm,
  bgAlpha = 0.12,
  borderAlpha = 0.32,
  fontSize = 18,
  padX = 14,
  height = 32,
  align = 'left',
} = {}) {
  ctx.save();
  ctx.font = `700 ${fontSize}px ${FONT_FAMILIES.sans}`;
  const tw = ctx.measureText(text).width;
  const w = tw + padX * 2;
  const drawX = align === 'right' ? x - w : align === 'center' ? x - w / 2 : x;

  roundRectPath(ctx, drawX, y, w, height, height / 2);
  ctx.fillStyle = withAlpha(color, bgAlpha);
  ctx.fill();
  if (borderAlpha > 0) {
    ctx.strokeStyle = withAlpha(color, borderAlpha);
    ctx.lineWidth = 1.2;
    ctx.stroke();
  }

  ctx.fillStyle = color;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, drawX + w / 2, y + height / 2 + 0.5);
  ctx.restore();
  return { x: drawX, y, w, h: height };
}

/**
 * 繪製同口徑水平柱狀圖（第 1 幕 2014 Euromonitor 主圖專用）
 * 明確標示刻度軸、數值前綴（如「約」）、單位與來源附註。
 */
export function drawUnifiedHorizontalBars(ctx, x, y, w, h, {
  title,
  sourceBadge,
  footnote,
  maxValue = 14,
  ticks = [0, 4, 8, 12],
  unit = '次／週',
  items = [],
  theme,
}) {
  drawSurfaceCard(ctx, x, y, w, h, { theme, radius: 22, alpha: 0.98 });

  const padX = 32;
  const padY = 22;
  ctx.save();

  // 標題列
  ctx.font = `800 26px ${FONT_FAMILIES.sans}`;
  ctx.fillStyle = theme.text;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.fillText(title, x + padX, y + padY);

  if (sourceBadge) {
    drawPillBadge(ctx, sourceBadge, x + w - padX, y + padY - 2, {
      color: PALETTE.muted,
      bgAlpha: 0.08,
      borderAlpha: 0.2,
      fontSize: 17,
      height: 30,
      align: 'right',
    });
  }

  // 繪圖區域
  const labelW = 135;
  const valueW = 150;
  const chartX = x + padX + labelW;
  const chartW = w - padX * 2 - labelW - valueW;
  const chartTop = y + 70;
  const chartBottom = y + h - 68;
  const chartH = chartBottom - chartTop;

  // 垂直格線與刻度值
  ctx.font = `600 17px ${FONT_FAMILIES.mono}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'top';
  for (const tk of ticks) {
    const gx = chartX + (tk / maxValue) * chartW;
    ctx.strokeStyle = tk === 0 ? withAlpha(theme.text, 0.24) : PALETTE.grid;
    ctx.lineWidth = tk === 0 ? 1.5 : 1;
    ctx.beginPath();
    ctx.moveTo(gx, chartTop - 6);
    ctx.lineTo(gx, chartBottom);
    ctx.stroke();
    ctx.fillStyle = PALETTE.muted;
    ctx.fillText(`${tk}`, gx, chartBottom + 5);
  }
  ctx.textAlign = 'right';
  ctx.fillStyle = PALETTE.muted;
  ctx.fillText(`單位：${unit}`, chartX + chartW, chartBottom + 5);

  // 各橫條
  const count = items.length;
  const slotH = chartH / Math.max(1, count);
  const barH = Math.min(38, Math.round(slotH * 0.56));

  items.forEach((item, idx) => {
    const cy = chartTop + slotH * (idx + 0.5);
    const barY = cy - barH / 2;
    const p = ease.outExpo(clamp(item.progress ?? 1));
    const isFocused = item.focused !== false;
    const rowAlpha = isFocused ? 1 : 0.42;

    ctx.save();
    ctx.globalAlpha *= rowAlpha;

    // 國家名稱
    ctx.font = `700 24px ${FONT_FAMILIES.sans}`;
    ctx.fillStyle = theme.text;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(item.label, x + padX, cy);

    // 軌道底色
    roundRectPath(ctx, chartX, barY, chartW, barH, barH / 2);
    ctx.fillStyle = withAlpha(theme.text, 0.06);
    ctx.fill();

    // 動態實心條
    const bw = Math.max(barH * 0.6, (item.value / maxValue) * chartW * p);
    if (p > 0.01) {
      roundRectPath(ctx, chartX, barY, bw, barH, barH / 2);
      const grad = ctx.createLinearGradient(chartX, barY, chartX + bw, barY);
      grad.addColorStop(0, withAlpha(item.color, 0.82));
      grad.addColorStop(1, item.color);
      ctx.fillStyle = grad;
      ctx.fill();
    }

    // 數值文字（未揭曉前以柔和「—」佔位，展開後依進度跳動至目標值並保留「約」字樣）
    const numStr = p > 0.01
      ? `${item.prefix || ''}${Math.round(item.value * p)} ${item.suffix || '次'}`
      : '—';
    ctx.font = `800 25px ${FONT_FAMILIES.mono}`;
    ctx.fillStyle = p > 0.01 ? item.color : withAlpha(PALETTE.muted, 0.55);
    ctx.textAlign = 'left';
    ctx.fillText(numStr, chartX + chartW + 20, cy);

    ctx.restore();
  });

  // 底部附註
  if (footnote) {
    ctx.font = `500 18px ${FONT_FAMILIES.sans}`;
    ctx.fillStyle = PALETTE.muted;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'bottom';
    ctx.fillText(footnote, x + padX, y + h - 14);
  }

  ctx.restore();
}

/**
 * 繪製第 2 幕左側：高溫高濕與汗水蒸發受阻剖面示意（CDC 熱環境與蒸發散熱）
 * @param {number} humidityLevel - 0（炎熱正常蒸發散熱）→ 1（高濕阻礙蒸發、汗珠滯留黏膩）
 */
export function drawSkinEvaporationDiagram(ctx, x, y, w, h, {
  t = 0,
  humidityLevel = 0,
  enter = 1,
}) {
  const e = ease.outCubic(clamp(enter));
  const hum = clamp(humidityLevel);

  ctx.save();
  roundRectPath(ctx, x, y, w, h, 18);
  ctx.clip();
  ctx.globalAlpha *= e;

  // 天空／空氣層背景（隨濕度升高轉為溫悶暖霧）
  const airH = h * 0.55;
  const airGrad = ctx.createLinearGradient(x, y, x, y + airH);
  airGrad.addColorStop(0, hum > 0.3 ? '#F4E4DA' : '#F8EFE3');
  airGrad.addColorStop(1, hum > 0.3 ? '#EBC8B8' : '#F4DFC8');
  ctx.fillStyle = airGrad;
  ctx.fillRect(x, y, w, airH);

  // 表皮與真皮皮膚剖面（溫潤插畫感）
  const skinY = y + airH;
  // 表皮層
  ctx.fillStyle = '#E8B899';
  ctx.fillRect(x, skinY, w, h * 0.14);
  // 真皮層
  const dermisGrad = ctx.createLinearGradient(x, skinY + h * 0.14, x, y + h);
  dermisGrad.addColorStop(0, '#DF9D7F');
  dermisGrad.addColorStop(1, '#CC7D60');
  ctx.fillStyle = dermisGrad;
  ctx.fillRect(x, skinY + h * 0.14, w, h - airH - h * 0.14);

  // 表皮頂部細描邊
  ctx.strokeStyle = '#B87B5A';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(x, skinY);
  ctx.lineTo(x + w, skinY);
  ctx.stroke();

  // 繪製 3 條汗腺導管與毛孔
  const poreXs = [x + w * 0.24, x + w * 0.50, x + w * 0.76];
  for (let i = 0; i < poreXs.length; i++) {
    const px = poreXs[i];
    // 汗腺盤繞底部
    ctx.strokeStyle = withAlpha('#2B6CB0', 0.62);
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    ctx.arc(px + 6, y + h * 0.84, 13, 0, Math.PI * 1.85);
    ctx.stroke();

    // 導管向上
    ctx.beginPath();
    ctx.moveTo(px + 2, y + h * 0.78);
    ctx.bezierCurveTo(px - 8, y + h * 0.70, px + 8, y + h * 0.63, px, skinY + 1);
    ctx.stroke();

    // 表皮毛孔小滴（高濕時水珠聚積變大且滯留）
    const dropR = lerp(5.5, 10.5, hum) + Math.sin(t * 2.8 + i * 1.7) * 0.9;
    ctx.fillStyle = withAlpha('#3B82C4', lerp(0.75, 0.92, hum));
    ctx.beginPath();
    ctx.arc(px, skinY - dropR * 0.55, dropR, Math.PI, 0, false);
    ctx.quadraticCurveTo(px + dropR, skinY + 2, px, skinY + 2);
    ctx.quadraticCurveTo(px - dropR, skinY + 2, px - dropR, skinY - dropR * 0.55);
    ctx.fill();

    // 高濕滯留汗膜反光
    if (hum > 0.25) {
      ctx.fillStyle = withAlpha('#FFFFFF', 0.55 * hum);
      ctx.beginPath();
      ctx.arc(px - dropR * 0.3, skinY - dropR * 0.75, dropR * 0.26, 0, Math.PI * 2);
      ctx.fill();
    }

    // 蒸發箭頭（低濕時筆直上升；高濕時被濕氣層壓扁折返）
    const arrowCount = 2;
    for (let k = 0; k < arrowCount; k++) {
      const ax = px + (k === 0 ? -16 : 16);
      const cycle = ((t * lerp(0.95, 0.35, hum)) + i * 0.31 + k * 0.5) % 1;
      const maxRise = lerp(airH * 0.66, airH * 0.22, hum);
      const ay0 = skinY - 14 - cycle * maxRise * 0.35;
      const ay1 = ay0 - maxRise * 0.55;
      const aAlpha = Math.sin(cycle * Math.PI) * lerp(0.9, 0.45, hum);

      ctx.strokeStyle = withAlpha(hum > 0.5 ? PALETTE.warm : '#2B6CB0', aAlpha);
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.moveTo(ax, ay0);
      const sway = Math.sin(t * 3 + i + k) * lerp(4, 10, hum);
      ctx.quadraticCurveTo(ax + sway, (ay0 + ay1) / 2, ax + (hum > 0.5 ? sway * 1.4 : 0), ay1);
      ctx.stroke();

      // 箭頭端點
      ctx.beginPath();
      const tipX = ax + (hum > 0.5 ? sway * 1.4 : 0);
      ctx.moveTo(tipX - 5, ay1 + 7);
      ctx.lineTo(tipX, ay1);
      ctx.lineTo(tipX + 5, ay1 + 7);
      ctx.stroke();
    }
  }

  // 高濕度濕氣霧層（隨 humidityLevel 浮現）
  if (hum > 0.05) {
    ctx.save();
    ctx.globalAlpha *= hum;
    const cloudY = y + airH * 0.32;
    for (let c = 0; c < 6; c++) {
      const cx = x + w * (0.1 + c * 0.16) + Math.sin(t * 0.8 + c) * 8;
      const cy = cloudY + (c % 2 === 0 ? -8 : 10);
      const r = 36 + (c % 3) * 10;
      const g = ctx.createRadialGradient(cx, cy, 4, cx, cy, r);
      g.addColorStop(0, 'rgba(201, 70, 40, 0.22)');
      g.addColorStop(1, 'rgba(201, 70, 40, 0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.fill();
    }
    // 阻礙線與濕氣標籤
    ctx.setLineDash([8, 6]);
    ctx.strokeStyle = withAlpha(PALETTE.warm, 0.55);
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(x + 24, y + airH * 0.46);
    ctx.lineTo(x + w - 24, y + airH * 0.46);
    ctx.stroke();
    ctx.setLineDash([]);

    drawPillBadge(ctx, '高濕空氣阻礙蒸發・散熱下降', x + w / 2, y + 18, {
      color: PALETTE.warm,
      bgAlpha: 0.16,
      borderAlpha: 0.42,
      fontSize: 19,
      height: 34,
      align: 'center',
    });
    ctx.restore();
  } else {
    drawPillBadge(ctx, '炎熱時靠排汗蒸發帶走熱量', x + w / 2, y + 18, {
      color: PALETTE.cool,
      bgAlpha: 0.14,
      borderAlpha: 0.32,
      fontSize: 19,
      height: 34,
      align: 'center',
    });
  }

  // 剖面層標註
  ctx.font = `700 17px ${FONT_FAMILIES.sans}`;
  ctx.fillStyle = withAlpha('#5A3420', 0.88);
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText('表皮表面', x + 16, skinY + h * 0.07);
  ctx.fillStyle = withAlpha('#FFFFFF', 0.88);
  ctx.fillText('真皮與汗腺', x + 16, y + h * 0.88);

  // 邊框
  roundRectPath(ctx, x + 0.5, y + 0.5, w - 1, h - 1, 18);
  ctx.strokeStyle = PALETTE.border;
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.restore();
}

/**
 * 繪製第 2 幕右側：空氣乾燥、角質脫屑與過度刺激示意（AAD / Harvard Health）
 * @param {number} dryLevel - 0→1 乾燥與脫屑浮現
 * @param {number} stressLevel - 0→1 過熱水／久洗／搓洗加重刺激
 */
export function drawSkinDrynessDiagram(ctx, x, y, w, h, {
  t = 0,
  dryLevel = 0,
  stressLevel = 0,
  enter = 1,
}) {
  const e = ease.outCubic(clamp(enter));
  const dry = clamp(dryLevel);
  const str = clamp(stressLevel);

  ctx.save();
  roundRectPath(ctx, x, y, w, h, 18);
  ctx.clip();
  ctx.globalAlpha *= e;

  const airH = h * 0.55;
  const airGrad = ctx.createLinearGradient(x, y, x, y + airH);
  airGrad.addColorStop(0, '#EAF1F8');
  airGrad.addColorStop(1, '#F3F6FA');
  ctx.fillStyle = airGrad;
  ctx.fillRect(x, y, w, airH);

  // 乾燥空氣散失水分虛線箭頭
  for (let i = 0; i < 4; i++) {
    const ax = x + w * (0.18 + i * 0.21);
    const cyc = ((t * 0.65) + i * 0.24) % 1;
    const ay0 = y + airH - 12 - cyc * 24;
    const ay1 = ay0 - 44;
    ctx.strokeStyle = withAlpha(PALETTE.cool, 0.45 * dry * Math.sin(cyc * Math.PI));
    ctx.lineWidth = 2.2;
    ctx.setLineDash([4, 4]);
    ctx.beginPath();
    ctx.moveTo(ax, ay0);
    ctx.lineTo(ax, ay1);
    ctx.stroke();
    ctx.setLineDash([]);
  }

  // 表皮層與真皮層
  const skinY = y + airH;
  ctx.fillStyle = '#E6C2A8';
  ctx.fillRect(x, skinY, w, h * 0.16);
  const dermisGrad = ctx.createLinearGradient(x, skinY + h * 0.16, x, y + h);
  dermisGrad.addColorStop(0, str > 0.2 ? '#DA8C78' : '#D9A188');
  dermisGrad.addColorStop(1, '#C57F68');
  ctx.fillStyle = dermisGrad;
  ctx.fillRect(x, skinY + h * 0.16, w, h - airH - h * 0.16);

  // 表皮線與乾燥微裂／脫屑片（僅呈現乾燥與脫屑現象）
  ctx.strokeStyle = str > 0.3 ? PALETTE.warm : '#A87458';
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.moveTo(x, skinY);
  const segs = 9;
  for (let i = 1; i <= segs; i++) {
    const sx = x + (w / segs) * i;
    const dip = dry * (i % 2 === 0 ? 5 : -2);
    ctx.lineTo(sx, skinY + dip);
  }
  ctx.stroke();

  // 翻起的細小脫屑片
  if (dry > 0.1) {
    const flakes = [0.20, 0.36, 0.54, 0.72, 0.84];
    flakes.forEach((fx, idx) => {
      const px = x + w * fx;
      const lift = (6 + (idx % 2) * 5) * dry + Math.sin(t * 2 + idx) * 1.4;
      ctx.save();
      ctx.translate(px, skinY - 2);
      ctx.rotate((-0.28 - (idx % 3) * 0.08) * dry);
      roundRectPath(ctx, -12, -lift, 24, 5, 2.5);
      ctx.fillStyle = withAlpha('#F5E6D3', 0.92 * dry);
      ctx.fill();
      ctx.strokeStyle = withAlpha('#B08365', 0.65 * dry);
      ctx.lineWidth = 1.2;
      ctx.stroke();
      ctx.restore();
    });
  }

  // 加重刺激的紅色泛紅光暈（僅隨 stressLevel 浮現）
  if (str > 0.05) {
    const glow = ctx.createLinearGradient(x, skinY - 12, x, skinY + 52);
    glow.addColorStop(0, withAlpha(PALETTE.warm, 0.34 * str));
    glow.addColorStop(1, withAlpha(PALETTE.warm, 0));
    ctx.fillStyle = glow;
    ctx.fillRect(x, skinY - 12, w, 64);

    // 3 個刺激因子徽章（水太熱、洗太久、用力搓洗）
    const tags = ['水溫太熱', '洗得太久', '用力搓洗'];
    const tagY = y + airH * 0.44;
    tags.forEach((txt, idx) => {
      const p = ease.outBack(clamp((str - idx * 0.18) / 0.5));
      if (p <= 0.02) return;
      const cx = x + w * (0.20 + idx * 0.30);
      ctx.save();
      ctx.translate(cx, tagY);
      ctx.scale(p, p);
      drawPillBadge(ctx, txt, 0, -16, {
        color: PALETTE.warm,
        bgAlpha: 0.16,
        borderAlpha: 0.45,
        fontSize: 18,
        height: 32,
        align: 'center',
      });
      ctx.restore();
    });
  }

  drawPillBadge(
    ctx,
    str > 0.35 ? '過熱與搓洗會加重乾燥刺激' : '空氣乾燥時容易乾癢與脫屑',
    x + w / 2,
    y + 18,
    {
      color: str > 0.35 ? PALETTE.warm : PALETTE.cool,
      bgAlpha: 0.14,
      borderAlpha: 0.36,
      fontSize: 19,
      height: 34,
      align: 'center',
    }
  );

  ctx.font = `700 17px ${FONT_FAMILIES.sans}`;
  ctx.fillStyle = withAlpha('#5A3420', 0.88);
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText('表皮（易乾裂脫屑）', x + 16, skinY + h * 0.08);
  ctx.fillStyle = withAlpha('#FFFFFF', 0.88);
  ctx.fillText(str > 0.35 ? '局部敏感與泛紅風險上升' : '底層皮膚組織', x + 16, y + h * 0.88);

  roundRectPath(ctx, x + 0.5, y + 0.5, w - 1, h - 1, 18);
  ctx.strokeStyle = PALETTE.border;
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.restore();
}

/** 簡化大陸輪廓經緯度（僅作資料涵蓋地區定位，不作氣候帶色階分類） */
const SIMPLE_CONTINENTS = [
  // 北美洲
  [[-166, 65], [-140, 70], [-95, 68], [-62, 52], [-72, 42], [-80, 26], [-97, 25], [-105, 19], [-116, 32], [-125, 48], [-150, 60]],
  // 南美洲
  [[-80, 10], [-60, 8], [-35, -6], [-40, -23], [-56, -38], [-68, -54], [-74, -44], [-71, -18], [-81, -4]],
  // 歐洲（含西歐／北歐輪廓）
  [[-9, 37], [3, 43], [-4, 49], [10, 55], [12, 68], [32, 70], [42, 60], [38, 46], [26, 40], [16, 42], [12, 45], [5, 43]],
  // 英國大不列顛島
  [[-5, 50], [-2, 51], [1, 52], [-2, 58], [-6, 57], [-5, 52]],
  // 非洲
  [[-16, 15], [-6, 35], [11, 36], [33, 31], [43, 12], [50, 11], [40, -10], [32, -28], [18, -34], [12, -16], [9, 4], [-8, 5]],
  // 亞洲大陸
  [[38, 46], [42, 60], [65, 70], [125, 72], [170, 66], [142, 52], [130, 42], [121, 32], [114, 22], [104, 10], [98, 16], [88, 22], [77, 8], [67, 24], [52, 26], [36, 36]],
  // 日本列島
  [[130, 32], [136, 34], [141, 37], [145, 44], [141, 44], [139, 38], [132, 34]],
  // 澳洲
  [[114, -22], [132, -12], [143, -12], [153, -28], [147, -38], [135, -35], [115, -34]],
];

const SURVEY_PINS = {
  us: { lon: -97, lat: 38, label: '美國', sub: 'YouGov 2014', color: PALETTE.amber },
  uk: { lon: -2, lat: 54, label: '英國', sub: 'YouGov 2025', color: PALETTE.cool },
  brazil: { lon: -48, lat: -15, label: '巴西', sub: 'Kantar 2016報導', color: PALETTE.warm },
  japan: { lon: 138, lat: 36, label: '日本', sub: '花王 2020', color: PALETTE.teal },
};

/**
 * 繪製「資料涵蓋地區定位地圖」（僅定位實測調查地區，不繪製氣候帶分區色階）
 */
export function drawSurveyLocatorMap(ctx, x, y, w, h, {
  activeKey = 'us',
  t = 0,
  theme,
  title = '調查涵蓋地區定位',
  subtitle = '僅標註本幕引述之公開調查地點',
}) {
  drawSurfaceCard(ctx, x, y, w, h, { theme, radius: 20, alpha: 0.98 });

  const pad = 20;
  const mapX = x + pad;
  const mapY = y + 66;
  const mapW = w - pad * 2;
  const mapH = h - 84;

  ctx.save();
  ctx.font = `800 22px ${FONT_FAMILIES.sans}`;
  ctx.fillStyle = theme.text;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.fillText(title, x + pad, y + 16);

  ctx.font = `500 17px ${FONT_FAMILIES.sans}`;
  ctx.fillStyle = PALETTE.muted;
  ctx.fillText(subtitle, x + pad, y + 43);

  // 地圖內框
  roundRectPath(ctx, mapX, mapY, mapW, mapH, 14);
  ctx.fillStyle = '#EFE9DC';
  ctx.fill();
  ctx.save();
  ctx.clip();

  // 經緯度極淡格線
  const project = (lon, lat) => {
    const nx = (lon + 175) / 355;
    const ny = (82 - lat) / 145;
    return [mapX + nx * mapW, mapY + ny * mapH];
  };

  ctx.strokeStyle = 'rgba(28, 25, 23, 0.06)';
  ctx.lineWidth = 1;
  for (const lat of [-30, 0, 30, 60]) {
    const [, py] = project(0, lat);
    ctx.beginPath();
    ctx.moveTo(mapX, py);
    ctx.lineTo(mapX + mapW, py);
    ctx.stroke();
  }
  for (const lon of [-120, -60, 0, 60, 120]) {
    const [px] = project(lon, 0);
    ctx.beginPath();
    ctx.moveTo(px, mapY);
    ctx.lineTo(px, mapY + mapH);
    ctx.stroke();
  }

  // 陸地輪廓
  ctx.fillStyle = '#DCD3C0';
  ctx.strokeStyle = '#C4B89E';
  ctx.lineWidth = 1.2;
  for (const poly of SIMPLE_CONTINENTS) {
    ctx.beginPath();
    poly.forEach(([lon, lat], i) => {
      const [px, py] = project(lon, lat);
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    });
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }

  // 四個實測調查定位點
  for (const [key, pin] of Object.entries(SURVEY_PINS)) {
    const [px, py] = project(pin.lon, pin.lat);
    const isActive = key === activeKey;

    if (isActive) {
      const pulse = 1 + ((t * 1.25) % 1) * 1.9;
      ctx.strokeStyle = withAlpha(pin.color, 0.55 * (1 - ((t * 1.25) % 1)));
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.arc(px, py, 8 * pulse, 0, Math.PI * 2);
      ctx.stroke();
    }

    ctx.fillStyle = isActive ? pin.color : withAlpha(PALETTE.muted, 0.55);
    ctx.beginPath();
    ctx.arc(px, py, isActive ? 7.5 : 4.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#FFFFFF';
    ctx.lineWidth = isActive ? 2.4 : 1.5;
    ctx.stroke();

    // 聚焦點標籤
    if (isActive) {
      const alignRight = pin.lon > 100;
      const lx = alignRight ? px - 14 : px + 14;
      const ly = py - 14;
      drawPillBadge(ctx, `${pin.label} · ${pin.sub}`, lx, ly, {
        color: pin.color,
        bgAlpha: 0.92,
        borderAlpha: 0,
        fontSize: 16,
        padX: 11,
        height: 28,
        align: alignRight ? 'right' : 'left',
      });
      // 反白字以確保高對比
      ctx.save();
      ctx.font = `700 16px ${FONT_FAMILIES.sans}`;
      const tw = ctx.measureText(`${pin.label} · ${pin.sub}`).width + 22;
      const boxX = alignRight ? lx - tw : lx;
      roundRectPath(ctx, boxX, ly, tw, 28, 14);
      ctx.fillStyle = pin.color;
      ctx.fill();
      ctx.fillStyle = '#FFFFFF';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(`${pin.label} · ${pin.sub}`, boxX + tw / 2, ly + 14.5);
      ctx.restore();
    }
  }

  ctx.restore();
  roundRectPath(ctx, mapX, mapY, mapW, mapH, 14);
  ctx.strokeStyle = PALETTE.border;
  ctx.lineWidth = 1.2;
  ctx.stroke();
  ctx.restore();
}
