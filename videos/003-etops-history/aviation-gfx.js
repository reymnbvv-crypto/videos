/**
 * 003-etops-history — 航空工程矢量圖形繪製庫（純決定性 Canvas 2D）
 * 提供：
 *  1. 民航機俯視工程藍圖（2 / 3 / 4 具引擎、四發→雙發形變、二號尾發高亮、失效狀態）
 *  2. 經典機型側面輪廓（波音 747 雙層駝峰、麥道 DC-10 尾翼貫穿式二號引擎、空巴 A300 雙發寬體）
 *  3. 1953 星型活塞引擎與螺旋槳動態剖面（含失效抖動警示）
 *  4. 高旁通比渦扇引擎動態氣流剖面（外涵道冷流 vs 核心熱流）
 *  5. 空中關車率（IFSD）示意趨勢圖（每千引擎飛行小時）
 */

import { clamp, ease, lerp } from '../../engine/core.js';
import { withAlpha } from '../../engine/themes.js';
import { FONT_FAMILIES, roundRectPath } from '../../engine/components.js';

/**
 * 繪製民航機精緻俯視藍圖／剪影（機頭朝右，可用 angle 旋轉）
 * 支援 4 發平滑淡出外側引擎形變為 2 發，或顯示 3 發（尾翼二號引擎）
 */
export function drawAirlinerTopView(ctx, cx, cy, scale = 1, {
  engines = 2,
  outerEngineAlpha = 1, // 當 engines === 4 時，控制外側兩具引擎（1 & 4）透明度以做 4→2 形變
  innerScale = 1,       // 內側雙發放大倍率（表現現代高旁通比巨型雙發）
  highlightTail = false,
  failedEngine = null,  // 'left' | 'right' | null
  angle = 0,
  fill = '#183252',
  stroke = '#38BDF8',
  accent = '#F5B942',
  jetGlow = 1,
  t = 0,
  alpha = 1,
} = {}) {
  ctx.save();
  ctx.globalAlpha *= clamp(alpha);
  ctx.translate(cx, cy);
  ctx.rotate(angle);
  ctx.scale(scale, scale);

  // 輔助繪製單具翼下發動機短艙與噴流
  const drawPod = (ex, ey, podScale, podAlpha, isFailed = false, isAccent = false) => {
    if (podAlpha <= 0.01) return;
    ctx.save();
    ctx.globalAlpha *= clamp(podAlpha);
    const pw = 34 * podScale;
    const ph = 13 * podScale;

    // 引擎噴流尾焰（流向左後方）
    if (!isFailed && jetGlow > 0.01) {
      const pulse = 0.85 + 0.15 * Math.sin(t * 7 + ey * 0.1);
      const jetLen = (58 + 14 * podScale) * jetGlow * pulse;
      const jg = ctx.createLinearGradient(ex - pw * 0.5, ey, ex - pw * 0.5 - jetLen, ey);
      const jc = isAccent ? accent : stroke;
      jg.addColorStop(0, withAlpha(jc, 0.55));
      jg.addColorStop(1, withAlpha(jc, 0));
      ctx.fillStyle = jg;
      ctx.beginPath();
      ctx.moveTo(ex - pw * 0.45, ey - ph * 0.36);
      ctx.lineTo(ex - pw * 0.45 - jetLen, ey - ph * 0.1);
      ctx.lineTo(ex - pw * 0.45 - jetLen, ey + ph * 0.1);
      ctx.lineTo(ex - pw * 0.45, ey + ph * 0.36);
      ctx.closePath();
      ctx.fill();
    }

    // 掛架 pylon
    ctx.strokeStyle = withAlpha(stroke, 0.5);
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(ex, ey);
    ctx.lineTo(ex - 10, ey);
    ctx.stroke();

    // 發動機短艙
    roundRectPath(ctx, ex - pw / 2, ey - ph / 2, pw, ph, ph * 0.45);
    ctx.fillStyle = isFailed ? 'rgba(239, 68, 68, 0.35)' : (isAccent ? withAlpha(accent, 0.3) : '#0D223A');
    ctx.fill();
    ctx.strokeStyle = isFailed ? '#EF4444' : (isAccent ? accent : stroke);
    ctx.lineWidth = isFailed || isAccent ? 2.2 : 1.6;
    ctx.stroke();

    // 進氣口亮環
    ctx.fillStyle = isFailed ? '#EF4444' : (isAccent ? '#FFF3D0' : '#BAE6FD');
    ctx.fillRect(ex + pw / 2 - 3, ey - ph * 0.36, 3, ph * 0.72);
    ctx.restore();
  };

  // 1. 主翼（後掠雙翼）
  ctx.beginPath();
  ctx.moveTo(28, -14);
  ctx.lineTo(-26, -132);
  ctx.lineTo(-46, -132);
  ctx.lineTo(-14, -14);
  ctx.lineTo(-14, 14);
  ctx.lineTo(-46, 132);
  ctx.lineTo(-26, 132);
  ctx.lineTo(28, 14);
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.fill();
  ctx.strokeStyle = stroke;
  ctx.lineWidth = 2;
  ctx.stroke();

  // 主翼內部結構肋線（藍圖工程質感）
  ctx.strokeStyle = withAlpha(stroke, 0.25);
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(10, -14);
  ctx.lineTo(-34, -124);
  ctx.moveTo(10, 14);
  ctx.lineTo(-34, 124);
  ctx.stroke();

  // 2. 水平尾翼
  ctx.beginPath();
  ctx.moveTo(-98, -8);
  ctx.lineTo(-124, -52);
  ctx.lineTo(-136, -52);
  ctx.lineTo(-122, -6);
  ctx.lineTo(-122, 6);
  ctx.lineTo(-136, 52);
  ctx.lineTo(-124, 52);
  ctx.lineTo(-98, 8);
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.fill();
  ctx.strokeStyle = stroke;
  ctx.lineWidth = 1.8;
  ctx.stroke();

  // 3. 翼下發動機（內側必有；4發時加外側）
  drawPod(14, -52, innerScale, 1, failedEngine === 'left', false);
  drawPod(14, 52, innerScale, 1, failedEngine === 'right', false);

  if (engines === 4 && outerEngineAlpha > 0.01) {
    drawPod(-6, -96, 0.92, outerEngineAlpha, false, outerEngineAlpha < 0.95);
    drawPod(-6, 96, 0.92, outerEngineAlpha, false, outerEngineAlpha < 0.95);
  }

  // 4. 機身（細長流線圓弧鼻錐＋收斂尾錐）
  ctx.beginPath();
  ctx.moveTo(148, 0);
  ctx.bezierCurveTo(148, -12, 124, -16, 92, -16);
  ctx.lineTo(-76, -16);
  ctx.bezierCurveTo(-108, -16, -132, -8, -142, 0);
  ctx.bezierCurveTo(-132, 8, -108, 16, -76, 16);
  ctx.lineTo(92, 16);
  ctx.bezierCurveTo(124, 16, 148, 12, 148, 0);
  ctx.closePath();
  const bodyGrad = ctx.createLinearGradient(0, -16, 0, 16);
  bodyGrad.addColorStop(0, '#22456E');
  bodyGrad.addColorStop(0.5, '#173152');
  bodyGrad.addColorStop(1, '#10243E');
  ctx.fillStyle = bodyGrad;
  ctx.fill();
  ctx.strokeStyle = stroke;
  ctx.lineWidth = 2.2;
  ctx.stroke();

  // 駕駛艙風擋細節
  ctx.fillStyle = withAlpha('#BAE6FD', 0.85);
  ctx.beginPath();
  ctx.moveTo(132, -5.5);
  ctx.quadraticCurveTo(139, 0, 132, 5.5);
  ctx.lineTo(127, 4);
  ctx.quadraticCurveTo(132, 0, 127, -4);
  ctx.closePath();
  ctx.fill();

  // 機身中軸藍圖虛線
  ctx.strokeStyle = withAlpha(stroke, 0.25);
  ctx.lineWidth = 1;
  ctx.setLineDash([6, 5]);
  ctx.beginPath();
  ctx.moveTo(120, 0);
  ctx.lineTo(-134, 0);
  ctx.stroke();
  ctx.setLineDash([]);

  // 5. 若為三發機（DC-10 / MD-11）：機尾垂直尾翼基座二號發動機！
  if (engines === 3) {
    drawPod(-108, 0, 1.05, 1, false, highlightTail);
    if (highlightTail) {
      const pulse = 1 + 0.12 * Math.sin(t * 5);
      ctx.strokeStyle = withAlpha(accent, 0.85);
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(-108, 0, 24 * pulse, 0, Math.PI * 2);
      ctx.stroke();
    }
  } else {
    // 垂直尾翼背線
    ctx.strokeStyle = withAlpha('#BAE6FD', 0.8);
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.moveTo(-94, 0);
    ctx.lineTo(-136, 0);
    ctx.stroke();
  }

  ctx.restore();
}

/**
 * 繪製三巨頭經典機型側面工程輪廓（機頭朝右）
 * variant: '747' | 'dc10' | 'a300'
 */
export function drawAirlinerSideProfile(ctx, cx, cy, scale = 1, {
  variant = 'a300',
  stroke = '#38BDF8',
  accent = '#F5B942',
  highlightTail = false,
  t = 0,
  alpha = 1,
} = {}) {
  ctx.save();
  ctx.globalAlpha *= clamp(alpha);
  ctx.translate(cx, cy);
  ctx.scale(scale, scale);

  // 1. 垂直尾翼
  ctx.beginPath();
  ctx.moveTo(-95, -6);
  ctx.lineTo(-124, -64);
  ctx.lineTo(-138, -64);
  ctx.lineTo(-128, -4);
  ctx.closePath();
  ctx.fillStyle = '#152C48';
  ctx.fill();
  ctx.strokeStyle = stroke;
  ctx.lineWidth = 2;
  ctx.stroke();

  // 2. 機身（依 747 雙層駝峰、A380 全長雙層、一般寬體區分）
  ctx.beginPath();
  if (variant === '747') {
    // 波音 747 標誌性上層客艙駝峰
    ctx.moveTo(140, 6);
    ctx.quadraticCurveTo(138, -6, 120, -10);
    ctx.quadraticCurveTo(106, -24, 82, -26);
    ctx.lineTo(36, -26);
    ctx.quadraticCurveTo(18, -24, 4, -14);
    ctx.lineTo(-96, -14);
    ctx.lineTo(-136, -4);
    ctx.lineTo(-136, 6);
    ctx.lineTo(-94, 14);
    ctx.lineTo(108, 14);
    ctx.quadraticCurveTo(136, 14, 140, 6);
  } else if (variant === 'a380') {
    // 空巴 A380 標誌性全長雙層寬厚機身
    ctx.moveTo(140, 5);
    ctx.quadraticCurveTo(138, -12, 114, -22);
    ctx.quadraticCurveTo(96, -28, 72, -28);
    ctx.lineTo(-82, -26);
    ctx.quadraticCurveTo(-108, -22, -134, -8);
    ctx.lineTo(-134, 6);
    ctx.lineTo(-94, 16);
    ctx.lineTo(108, 16);
    ctx.quadraticCurveTo(136, 16, 140, 5);
  } else {
    ctx.moveTo(134, 6);
    ctx.quadraticCurveTo(132, -10, 104, -15);
    ctx.lineTo(-94, -15);
    ctx.lineTo(-132, -4);
    ctx.lineTo(-132, 6);
    ctx.lineTo(-92, 14);
    ctx.lineTo(104, 14);
    ctx.quadraticCurveTo(130, 14, 134, 6);
  }
  ctx.closePath();
  ctx.fillStyle = '#1A3658';
  ctx.fill();
  ctx.strokeStyle = stroke;
  ctx.lineWidth = 2.2;
  ctx.stroke();

  // 舷窗微細亮點列
  ctx.fillStyle = withAlpha('#BAE6FD', 0.5);
  for (let wx = -78; wx <= 92; wx += 11) {
    ctx.fillRect(wx, -5, 5, 3);
  }
  if (variant === '747') {
    for (let wx = 34; wx <= 96; wx += 10) {
      ctx.fillRect(wx, -19, 4.5, 3);
    }
  } else if (variant === 'a380') {
    for (let wx = -74; wx <= 90; wx += 11) {
      ctx.fillRect(wx, -18, 5, 3);
    }
  }

  // 3. 翼根示意與翼下發動機吊艙
  const drawSidePod = (px, py, isAccent = false) => {
    roundRectPath(ctx, px - 18, py - 8, 36, 16, 6);
    ctx.fillStyle = isAccent ? withAlpha(accent, 0.3) : '#0D223A';
    ctx.fill();
    ctx.strokeStyle = isAccent ? accent : stroke;
    ctx.lineWidth = isAccent ? 2.4 : 1.8;
    ctx.stroke();
    ctx.fillStyle = isAccent ? '#FFF3D0' : '#BAE6FD';
    ctx.fillRect(px + 15, py - 5, 3, 10);
  };

  // 主翼側面切線
  ctx.beginPath();
  ctx.moveTo(28, 6);
  ctx.lineTo(-26, 14);
  ctx.lineTo(-34, 8);
  ctx.lineTo(18, 2);
  ctx.closePath();
  ctx.fillStyle = '#244A75';
  ctx.fill();

  if (variant === '747' || variant === 'a380') {
    drawSidePod(20, 24, false);
    drawSidePod(-6, 22, false);
  } else {
    drawSidePod(12, 23, false);
  }

  // 4. DC-10 招牌：貫穿垂直尾翼基座的直通式「二號引擎」！
  if (variant === 'dc10') {
    drawSidePod(-108, -28, highlightTail);
    if (highlightTail) {
      const pulse = 1 + 0.1 * Math.sin(t * 5.2);
      ctx.strokeStyle = accent;
      ctx.lineWidth = 2.2;
      ctx.setLineDash([5, 4]);
      ctx.beginPath();
      ctx.arc(-108, -28, 28 * pulse, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
    }
  }

  ctx.restore();
}

/**
 * 繪製 1953 年星型活塞引擎與三葉螺旋槳動態剖面（支援故障閃紅停轉動畫）
 */
export function drawPistonEngine(ctx, cx, cy, radius, t, {
  failProgress = 0, // 0 = 正常高速旋轉, 0..1 = 減速震動並閃紅警示
  theme,
  alpha = 1,
} = {}) {
  ctx.save();
  ctx.globalAlpha *= clamp(alpha);
  const shakeX = failProgress > 0.1 && failProgress < 0.85 ? Math.sin(t * 48) * 3.5 * (1 - failProgress) : 0;
  const shakeY = failProgress > 0.1 && failProgress < 0.85 ? Math.cos(t * 55) * 3.5 * (1 - failProgress) : 0;
  ctx.translate(cx + shakeX, cy + shakeY);

  const mainColor = failProgress > 0.35 ? '#EF4444' : theme.accent;

  // 外圈防護罩
  ctx.strokeStyle = withAlpha(mainColor, 0.35);
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(0, 0, radius, 0, Math.PI * 2);
  ctx.stroke();

  // 9 缸星型氣缸頭
  const cylCount = 9;
  for (let i = 0; i < cylCount; i++) {
    const a = (i / cylCount) * Math.PI * 2 - Math.PI / 2;
    ctx.save();
    ctx.rotate(a);
    roundRectPath(ctx, -13, -radius * 0.88, 26, radius * 0.44, 5);
    ctx.fillStyle = '#142944';
    ctx.fill();
    ctx.strokeStyle = withAlpha(mainColor, 0.72);
    ctx.lineWidth = 1.8;
    ctx.stroke();
    // 散熱鰭片
    ctx.strokeStyle = withAlpha(mainColor, 0.42);
    ctx.lineWidth = 1.4;
    for (let f = 0; f < 4; f++) {
      const fy = -radius * 0.8 + f * 9;
      ctx.beginPath();
      ctx.moveTo(-16, fy);
      ctx.lineTo(16, fy);
      ctx.stroke();
    }
    ctx.restore();
  }

  // 中央曲軸箱
  ctx.beginPath();
  ctx.arc(0, 0, radius * 0.42, 0, Math.PI * 2);
  ctx.fillStyle = '#0D1F36';
  ctx.fill();
  ctx.strokeStyle = mainColor;
  ctx.lineWidth = 2.4;
  ctx.stroke();

  // 螺旋槳決定性旋轉角（隨 failProgress 平滑減速停轉）
  const spinAngle = t * 11 * (1 - ease.outCubic(failProgress) * 0.92);
  const blurAlpha = clamp(1 - failProgress * 1.4) * 0.24;

  // 高速動態模糊盤
  if (blurAlpha > 0.02) {
    ctx.fillStyle = withAlpha(theme.accent, blurAlpha);
    ctx.beginPath();
    ctx.arc(0, 0, radius * 1.18, 0, Math.PI * 2);
    ctx.fill();
  }

  // 三葉螺旋槳
  ctx.save();
  ctx.rotate(spinAngle);
  for (let b = 0; b < 3; b++) {
    ctx.save();
    ctx.rotate((b * Math.PI * 2) / 3);
    ctx.beginPath();
    ctx.moveTo(0, -10);
    ctx.quadraticCurveTo(16, -radius * 0.55, 8, -radius * 1.16);
    ctx.quadraticCurveTo(0, -radius * 1.22, -8, -radius * 1.16);
    ctx.quadraticCurveTo(-14, -radius * 0.55, 0, -10);
    ctx.closePath();
    ctx.fillStyle = withAlpha('#E2F0FF', 0.85);
    ctx.fill();
    // 槳尖黃條警示
    ctx.fillStyle = theme.accentSecondary;
    ctx.fillRect(-7, -radius * 1.14, 14, 9);
    ctx.restore();
  }
  ctx.restore();

  // 整流罩中心帽
  ctx.beginPath();
  ctx.arc(0, 0, 18, 0, Math.PI * 2);
  ctx.fillStyle = mainColor;
  ctx.fill();

  // 失效脈衝警報環
  if (failProgress > 0.3) {
    const p = (t * 2.2) % 1;
    ctx.strokeStyle = withAlpha('#EF4444', (1 - p) * 0.85);
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(0, 0, radius * (0.9 + p * 0.45), 0, Math.PI * 2);
    ctx.stroke();
  }

  ctx.restore();
}

/**
 * 繪製高旁通比渦扇引擎（High-Bypass Turbofan）剖面與動態氣流粒子
 */
export function drawHighBypassTurbofan(ctx, x, y, w, h, t, {
  enter = 1,
  theme,
} = {}) {
  ctx.save();
  ctx.globalAlpha *= clamp(enter);
  const cy = y + h * 0.5;
  const eh = h * 0.78; // 上下留出標註專用帶，避免字樣壓到機匣外框

  // 外涵道機匣（上下對稱流線外殼）
  ctx.beginPath();
  ctx.moveTo(x + w * 0.08, cy - eh * 0.44);
  ctx.quadraticCurveTo(x + w * 0.45, cy - eh * 0.52, x + w * 0.86, cy - eh * 0.34);
  ctx.lineTo(x + w * 0.86, cy - eh * 0.24);
  ctx.quadraticCurveTo(x + w * 0.45, cy - eh * 0.38, x + w * 0.1, cy - eh * 0.34);
  ctx.closePath();
  ctx.fillStyle = '#1E3C60';
  ctx.fill();
  ctx.strokeStyle = theme.accent;
  ctx.lineWidth = 2;
  ctx.stroke();

  ctx.beginPath();
  ctx.moveTo(x + w * 0.08, cy + eh * 0.44);
  ctx.quadraticCurveTo(x + w * 0.45, cy + eh * 0.52, x + w * 0.86, cy + eh * 0.34);
  ctx.lineTo(x + w * 0.86, cy + eh * 0.24);
  ctx.quadraticCurveTo(x + w * 0.45, cy + eh * 0.38, x + w * 0.1, cy + eh * 0.34);
  ctx.closePath();
  ctx.fillStyle = '#1E3C60';
  ctx.fill();
  ctx.stroke();

  // 核心機內涵道（壓縮段 → 燃燒室 → 渦輪段）
  ctx.beginPath();
  ctx.moveTo(x + w * 0.28, cy - eh * 0.17);
  ctx.lineTo(x + w * 0.84, cy - eh * 0.13);
  ctx.lineTo(x + w * 0.94, cy);
  ctx.lineTo(x + w * 0.84, cy + eh * 0.13);
  ctx.lineTo(x + w * 0.28, cy + eh * 0.17);
  ctx.closePath();
  const coreGrad = ctx.createLinearGradient(x + w * 0.28, cy, x + w * 0.92, cy);
  coreGrad.addColorStop(0, '#1B3A5E');
  coreGrad.addColorStop(0.45, '#59341B');
  coreGrad.addColorStop(0.68, '#B45309');
  coreGrad.addColorStop(1, '#334155');
  ctx.fillStyle = coreGrad;
  ctx.fill();
  ctx.strokeStyle = withAlpha(theme.accentSecondary, 0.75);
  ctx.lineWidth = 1.8;
  ctx.stroke();

  // 前端巨型風扇葉片（動態上下掃描表現高速旋轉）
  const fanX = x + w * 0.2;
  ctx.fillStyle = '#94C5F8';
  for (let i = -5; i <= 5; i++) {
    const offset = ((i + (t * 6) % 1) / 5.5) * (eh * 0.34);
    if (Math.abs(offset) > eh * 0.33) continue;
    roundRectPath(ctx, fanX - 7, cy + offset - 4.5, 14, 9, 4);
    ctx.fill();
  }
  // 中心進氣鼻錐
  ctx.beginPath();
  ctx.moveTo(x + w * 0.08, cy);
  ctx.quadraticCurveTo(x + w * 0.14, cy - eh * 0.1, x + w * 0.24, cy - eh * 0.1);
  ctx.lineTo(x + w * 0.24, cy + eh * 0.1);
  ctx.quadraticCurveTo(x + w * 0.14, cy + eh * 0.1, x + w * 0.08, cy);
  ctx.closePath();
  ctx.fillStyle = '#E2F0FF';
  ctx.fill();

  // 外涵道青藍冷氣流（高旁通比主角：大量柔和流線穿越外涵道）
  for (const sign of [-1, 1]) {
    for (let lane = 0; lane < 3; lane++) {
      const ly = cy + sign * eh * (0.21 + lane * 0.052);
      ctx.strokeStyle = withAlpha('#38BDF8', 0.26);
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(x + w * 0.02, ly * 0.96 + cy * 0.04);
      ctx.quadraticCurveTo(x + w * 0.45, ly, x + w * 0.98, ly * 0.94 + cy * 0.06);
      ctx.stroke();

      // 移動流線亮點
      for (let k = 0; k < 3; k++) {
        const u = (t * 0.85 + lane * 0.22 + k * 0.333) % 1;
        const px = lerp(x + w * 0.03, x + w * 0.96, u);
        const py = lerp(ly, ly * 0.95 + cy * 0.05, u);
        ctx.fillStyle = withAlpha('#7DD3FC', Math.sin(u * Math.PI) * 0.92);
        roundRectPath(ctx, px - 14, py - 2.2, 28, 4.4, 2);
        ctx.fill();
      }
    }
  }

  // 核心熱流粒子（暖琥珀色）
  for (let k = 0; k < 4; k++) {
    const u = (t * 1.15 + k * 0.25) % 1;
    const px = lerp(x + w * 0.48, x + w * 0.98, u);
    const py = cy + Math.sin(u * Math.PI * 4 + k) * 5;
    ctx.fillStyle = withAlpha('#F5B942', Math.sin(u * Math.PI) * 0.9);
    roundRectPath(ctx, px - 10, py - 2.5, 20, 5, 2);
    ctx.fill();
  }

  // 標註標籤（嚴格置於外殼上下預留空間，不與機匣重疊）
  ctx.font = `600 20px ${FONT_FAMILIES.sans}`;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.fillStyle = '#7DD3FC';
  ctx.fillText('▲ 外涵道冷氣流（高旁通比 · 高推進效率、低油耗）', x + w * 0.08, y + 6);
  ctx.textBaseline = 'bottom';
  ctx.fillStyle = theme.accentSecondary;
  ctx.fillText('● 核心機燃燒段（壓縮 → 燃燒 → 渦輪）', x + w * 0.34, y + h - 6);

  ctx.restore();
}

/**
 * 繪製空中關車率（IFSD）下降趨勢圖（依查核規範標單位「每千引擎飛行小時」與「示意趨勢」）
 */
export function drawIfsdTrendChart(ctx, x, y, w, h, progress, theme) {
  ctx.save();
  const padL = 76;
  const padR = 72;
  const padT = 68;
  const padB = 64;
  const gx = x + padL;
  const gy = y + padT;
  const gw = w - padL - padR;
  const gh = h - padT - padB;

  // 標題與單位（符合查核要點）
  ctx.font = `700 26px ${FONT_FAMILIES.sans}`;
  ctx.fillStyle = theme.text;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.fillText('空中關車率（IFSD）下降趨勢', x + 24, y + 18);

  ctx.font = `600 18px ${FONT_FAMILIES.mono}`;
  ctx.fillStyle = withAlpha(theme.textMuted, 0.9);
  ctx.textAlign = 'right';
  ctx.fillText('單位：每千引擎飛行小時 · 示意趨勢', x + w - 24, y + 24);

  // 水平格線
  ctx.strokeStyle = withAlpha(theme.accent, 0.14);
  ctx.lineWidth = 1;
  for (let i = 0; i <= 4; i++) {
    const yy = gy + (gh * i) / 4;
    ctx.beginPath();
    ctx.moveTo(gx, yy);
    ctx.lineTo(gx + gw, yy);
    ctx.stroke();
  }

  // 坐標軸
  ctx.strokeStyle = withAlpha(theme.textMuted, 0.48);
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(gx, gy);
  ctx.lineTo(gx, gy + gh);
  ctx.lineTo(gx + gw, gy + gh);
  ctx.stroke();

  // X 軸年代刻度
  const eras = ['1950s\n活塞時代', '1960s\n早期噴射', '1970s\n第一代渦扇', '1980s\n高旁通比渦扇'];
  ctx.font = `600 18px ${FONT_FAMILIES.sans}`;
  ctx.fillStyle = withAlpha(theme.textMuted, 0.9);
  ctx.textAlign = 'center';
  for (let i = 0; i < eras.length; i++) {
    const ex = gx + (gw * i) / (eras.length - 1);
    const lines = eras[i].split('\n');
    ctx.fillText(lines[0], ex, gy + gh + 12);
    ctx.fillStyle = withAlpha(theme.textMuted, 0.72);
    ctx.fillText(lines[1], ex, gy + gh + 34);
    ctx.fillStyle = withAlpha(theme.textMuted, 0.9);
  }

  // Y 軸高低標記（定性示意，無虛假數據）
  ctx.textAlign = 'right';
  ctx.font = `600 18px ${FONT_FAMILIES.sans}`;
  ctx.fillStyle = '#F87171';
  ctx.fillText('高', gx - 14, gy + 4);
  ctx.fillStyle = '#34D399';
  ctx.fillText('極低', gx - 14, gy + gh - 18);

  // ETOPS 低關車率門檻參考線
  const threshY = gy + gh * 0.84;
  ctx.strokeStyle = withAlpha('#34D399', 0.65);
  ctx.lineWidth = 1.6;
  ctx.setLineDash([8, 6]);
  ctx.beginPath();
  ctx.moveTo(gx, threshY);
  ctx.lineTo(gx + gw, threshY);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.textAlign = 'right';
  ctx.font = `600 18px ${FONT_FAMILIES.sans}`;
  ctx.fillStyle = '#34D399';
  ctx.fillText('ETOPS 認證門檻區間', gx + gw - 8, threshY - 24);

  // 平滑指數下降曲線
  const steps = 60;
  const maxStep = Math.floor(clamp(progress, 0, 1) * steps);
  if (maxStep >= 1) {
    const pts = [];
    for (let i = 0; i <= maxStep; i++) {
      const u = i / steps;
      const px = gx + gw * u;
      // 懸崖式指數下降：從 0.12 到 0.89
      const normY = 0.9 - 0.78 * Math.exp(-3.4 * u);
      const py = gy + gh * normY;
      pts.push({ x: px, y: py });
    }

    // 曲線下方柔光漸層面積
    const areaGrad = ctx.createLinearGradient(0, gy, 0, gy + gh);
    areaGrad.addColorStop(0, withAlpha('#F59E0B', 0.25));
    areaGrad.addColorStop(1, withAlpha('#38BDF8', 0.02));
    ctx.beginPath();
    ctx.moveTo(pts[0].x, gy + gh);
    for (const p of pts) ctx.lineTo(p.x, p.y);
    ctx.lineTo(pts[pts.length - 1].x, gy + gh);
    ctx.closePath();
    ctx.fillStyle = areaGrad;
    ctx.fill();

    // 主發光折線
    const lineGrad = ctx.createLinearGradient(gx, 0, gx + gw, 0);
    lineGrad.addColorStop(0, '#F87171');
    lineGrad.addColorStop(0.5, '#F5B942');
    lineGrad.addColorStop(1, '#34D399');
    ctx.strokeStyle = lineGrad;
    ctx.lineWidth = 4.2;
    ctx.lineCap = 'round';
    ctx.beginPath();
    for (let i = 0; i < pts.length; i++) {
      if (i === 0) ctx.moveTo(pts[i].x, pts[i].y);
      else ctx.lineTo(pts[i].x, pts[i].y);
    }
    ctx.stroke();

    // 尾端發光點
    const tip = pts[pts.length - 1];
    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath();
    ctx.arc(tip.x, tip.y, 6, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.restore();
}
