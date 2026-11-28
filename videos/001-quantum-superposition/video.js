import {
  applyCamera,
  clamp,
  createPRNG,
  createTimeline,
  ease,
  invLerp,
  lerp,
  stagger,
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

export const chapters = [
  { id: 'hook', title: '旋轉硬幣的直覺隱喻', start: 0, end: 5.2 },
  { id: 'interference', title: '雙狹縫機率波干涉', start: 5.2, end: 13.0 },
  { id: 'qubit', title: '古典位元 vs. 量子位元', start: 13.0, end: 19.5 },
  { id: 'collapse', title: '觀測與波函數塌縮', start: 19.5, end: 24.0 },
];

export const audioCues = [
  { at: 0.12, sfx: 'rise', gain: 0.44 },
  { at: 1.2, sfx: 'chime', gain: 0.34, pitch: 1.05 },
  { at: 3.1, sfx: 'tick', gain: 0.28, pitch: 1.2 },
  { at: 5.2, sfx: 'whoosh', gain: 0.52 },
  { at: 6.4, sfx: 'slide', gain: 0.36 },
  { at: 8.8, sfx: 'chime', gain: 0.35, pitch: 0.92 },
  { at: 10.6, sfx: 'notify', gain: 0.32, pitch: 1.1 },
  { at: 13.0, sfx: 'whoosh', gain: 0.52 },
  { at: 13.8, sfx: 'pop', gain: 0.38, pitch: 0.95 },
  { at: 14.3, sfx: 'pop', gain: 0.38, pitch: 1.12 },
  { at: 16.5, sfx: 'chime', gain: 0.36, pitch: 1.18 },
  { at: 19.5, sfx: 'whoosh', gain: 0.48 },
  { at: 21.25, sfx: 'impact', gain: 0.52, pitch: 0.95 },
  { at: 21.45, sfx: 'sparkle', gain: 0.42, pitch: 1.05 },
];

export function setup(env) {
  const rng = createPRNG(1927);
  return {
    theme: getTheme(env.meta.theme || 'science-blue'),
    timeline: createTimeline(chapters),
    particles: Array.from({ length: 64 }, () => ({
      x: rng(),
      y: rng(),
      r: 1.2 + rng() * 2.4,
      vx: (rng() - 0.5) * 0.01,
      vy: -0.005 - rng() * 0.01,
      freq: 0.6 + rng() * 1.4,
      phase: rng() * Math.PI * 2,
      alpha: 0.28 + rng() * 0.48,
      accent: rng() > 0.68,
    })),
  };
}

export function render(ctx, t, env, state) {
  const { width, height, duration } = env;
  const { theme, timeline, particles } = state;
  const safe = getSafeArea(width, height);
  const scene = timeline.getState(t, 0.45, 0.45);

  drawThemeBackground(ctx, width, height, theme, t);
  drawAmbientParticles(ctx, width, height, particles, t, { theme, alpha: 0.42 });

  // 頂部進度微細光條
  ctx.fillStyle = withAlpha(theme.accent, 0.8);
  ctx.fillRect(0, 0, width * clamp(t / duration), 4);

  ctx.save();
  applyCamera(ctx, width, height, {
    zoom: lerp(1.0, 1.024, scene.progress),
    y: lerp(6, -6, scene.progress),
  });
  ctx.globalAlpha = scene.envelope;

  if (scene.id === 'hook') {
    renderHookScene(ctx, t, scene, safe, theme);
  } else if (scene.id === 'interference') {
    renderInterferenceScene(ctx, t, scene, safe, theme);
  } else if (scene.id === 'qubit') {
    renderQubitScene(ctx, t, scene, safe, theme);
  } else {
    renderCollapseScene(ctx, t, scene, safe, theme);
  }

  ctx.restore();
}

/* ==================== Scene 1: 旋轉硬幣隱喻 ==================== */

function renderHookScene(ctx, t, scene, safe, theme) {
  drawTitleBlock(ctx, {
    kicker: 'QUANTUM MECHANICS · 01',
    title: '在落地之前\n硬幣究竟是**哪一面**？',
    subtitle: '古典物理認為一切早已確定；但在量子尺度下，狀態在觀測前其實同時疊加。',
    x: safe.x,
    y: safe.y + 120,
    maxWidth: safe.width * 0.54,
    theme,
    localTime: scene.localTime,
    titleSize: 80,
    subtitleSize: 32,
  });

  // 右側：3D 旋轉量子硬幣與機率光環
  const cx = safe.x + safe.width * 0.77;
  const cy = safe.y + 390;
  const enter = ease.outExpo(clamp((scene.localTime - 0.15) / 0.9));

  ctx.save();
  ctx.translate(cx, cy + (1 - enter) * 40);
  ctx.globalAlpha *= enter;

  // 外圍軌道環
  for (let i = 0; i < 3; i++) {
    const r = 185 + i * 44;
    ctx.beginPath();
    ctx.ellipse(0, 0, r, r * (0.45 + i * 0.12), t * (0.28 + i * 0.12) * (i % 2 ? -1 : 1), 0, Math.PI * 2);
    ctx.strokeStyle = withAlpha(i === 1 ? theme.accentSecondary : theme.accent, 0.24 - i * 0.05);
    ctx.lineWidth = 2;
    ctx.stroke();
  }

  // 疊加光暈
  const aura = ctx.createRadialGradient(0, 0, 20, 0, 0, 210);
  aura.addColorStop(0, withAlpha(theme.accent, 0.25));
  aura.addColorStop(1, withAlpha(theme.accent, 0));
  ctx.fillStyle = aura;
  ctx.beginPath();
  ctx.arc(0, 0, 210, 0, Math.PI * 2);
  ctx.fill();

  // 旋轉硬幣本體
  const spinAngle = t * 4.2;
  const cosVal = Math.cos(spinAngle);
  const scaleX = Math.max(0.08, Math.abs(cosVal));
  const isZero = cosVal >= 0;
  const faceColor = isZero ? theme.accent : theme.accentSecondary;

  ctx.save();
  ctx.scale(scaleX, 1);
  ctx.beginPath();
  ctx.arc(0, 0, 128, 0, Math.PI * 2);
  ctx.fillStyle = withAlpha(faceColor, 0.18);
  ctx.fill();
  ctx.lineWidth = 5;
  ctx.strokeStyle = faceColor;
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(0, 0, 104, 0, Math.PI * 2);
  ctx.lineWidth = 1.5;
  ctx.strokeStyle = withAlpha(faceColor, 0.5);
  ctx.stroke();

  ctx.fillStyle = theme.text;
  ctx.font = `700 68px ${FONT_FAMILIES.mono}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(isZero ? '|0⟩' : '|1⟩', 0, 2);
  ctx.restore();

  // 下方動態狀態文字
  ctx.font = `600 24px ${FONT_FAMILIES.mono}`;
  ctx.fillStyle = theme.textMuted;
  ctx.textAlign = 'center';
  ctx.fillText('SUPERPOSITION · α|0⟩ + β|1⟩', 0, 218);

  ctx.restore();
}

/* ==================== Scene 2: 雙狹縫波前干涉 ==================== */

function renderInterferenceScene(ctx, t, scene, safe, theme) {
  drawTag(ctx, 'SCENE 02 · DOUBLE-SLIT EXPERIMENT', safe.x, safe.y, {
    theme,
    fontSize: 21,
    alpha: ease.outCubic(clamp(scene.localTime / 0.45)),
  });

  drawWrappedText(ctx, '微觀粒子以**機率波**前進，同時穿過雙狹縫產生干涉', safe.x, safe.y + 58, safe.width * 0.9, {
    fontSize: 50,
    fontWeight: 700,
    fontFamily: FONT_FAMILIES.display,
    color: theme.text,
    highlightColor: theme.accent,
    alpha: ease.outCubic(clamp((scene.localTime - 0.1) / 0.5)),
  });

  const boxX = safe.x;
  const boxY = safe.y + 148;
  const boxW = safe.width;
  const boxH = 610;
  const cardP = ease.outCubic(clamp((scene.localTime - 0.15) / 0.6));

  drawSurfaceCard(ctx, boxX, boxY, boxW, boxH, { theme, radius: 26, elevated: false, alpha: cardP });

  ctx.save();
  roundRectPath(ctx, boxX + 2, boxY + 2, boxW - 4, boxH - 4, 24);
  ctx.clip();
  ctx.globalAlpha *= cardP;

  const emitterX = boxX + 110;
  const barrierX = boxX + 490;
  const screenX = boxX + boxW - 290;
  const midY = boxY + boxH / 2;
  const slitGap = 156;
  const slit1Y = midY - slitGap / 2;
  const slit2Y = midY + slitGap / 2;

  // 1. 左側入射平面波
  const waveSpeed = 145;
  const wavelength = 56;
  const phaseShift = (scene.localTime * waveSpeed) % wavelength;
  for (let wx = emitterX + phaseShift; wx < barrierX - 10; wx += wavelength) {
    const fade = invLerp(emitterX, barrierX, wx);
    ctx.beginPath();
    ctx.moveTo(wx, boxY + 75);
    ctx.lineTo(wx, boxY + boxH - 75);
    ctx.strokeStyle = withAlpha(theme.accent, 0.16 + 0.24 * fade);
    ctx.lineWidth = 3;
    ctx.stroke();
  }

  // 發射源光點
  const emitGrad = ctx.createRadialGradient(emitterX, midY, 4, emitterX, midY, 54);
  emitGrad.addColorStop(0, theme.accent);
  emitGrad.addColorStop(1, withAlpha(theme.accent, 0));
  ctx.fillStyle = emitGrad;
  ctx.beginPath();
  ctx.arc(emitterX, midY, 54, 0, Math.PI * 2);
  ctx.fill();

  // 2. 雙狹縫後方的兩組圓形干涉波前（僅繪製於狹縫與偵測屏之間）
  ctx.save();
  ctx.beginPath();
  ctx.rect(barrierX, boxY, screenX - barrierX, boxH);
  ctx.clip();

  const maxR = Math.hypot(screenX - barrierX, boxH);
  const waveGrow = ease.outCubic(clamp((scene.localTime - 0.5) / 2.2));
  const activeMaxR = maxR * waveGrow;
  const numRings = Math.ceil(maxR / wavelength) + 1;

  for (let i = 0; i < numRings; i++) {
    const r = ((i * wavelength + scene.localTime * waveSpeed) % maxR);
    if (r > activeMaxR) continue;
    const alpha = (1 - r / maxR) * 0.42;

    // 狹縫 1（科普青）
    ctx.beginPath();
    ctx.arc(barrierX, slit1Y, r, -Math.PI / 2, Math.PI / 2);
    ctx.strokeStyle = withAlpha(theme.accent, alpha);
    ctx.lineWidth = 2.6;
    ctx.stroke();

    // 狹縫 2（暖金）
    ctx.beginPath();
    ctx.arc(barrierX, slit2Y, r, -Math.PI / 2, Math.PI / 2);
    ctx.strokeStyle = withAlpha(theme.accentSecondary, alpha * 0.9);
    ctx.lineWidth = 2.6;
    ctx.stroke();
  }
  ctx.restore();

  // 3. 雙狹縫阻隔牆
  ctx.fillStyle = theme.surfaceElevated;
  ctx.strokeStyle = withAlpha(theme.text, 0.25);
  ctx.lineWidth = 2;
  const slitHalf = 18;
  const wallW = 14;
  const wallSegs = [
    [boxY + 24, slit1Y - slitHalf],
    [slit1Y + slitHalf, slit2Y - slitHalf],
    [slit2Y + slitHalf, boxY + boxH - 24],
  ];
  for (const [y1, y2] of wallSegs) {
    ctx.fillRect(barrierX - wallW / 2, y1, wallW, y2 - y1);
    ctx.strokeRect(barrierX - wallW / 2, y1, wallW, y2 - y1);
  }

  // 4. 右側偵測屏與即時累積干涉強度曲線 cos²(k·y)
  const fringeReveal = ease.outCubic(clamp((scene.localTime - 1.9) / 2.4));
  ctx.fillStyle = withAlpha(theme.text, 0.08);
  ctx.fillRect(screenX, boxY + 34, 18, boxH - 68);

  if (fringeReveal > 0.01) {
    // 偵測屏明暗條紋
    const steps = 120;
    const topY = boxY + 46;
    const spanH = boxH - 92;
    for (let i = 0; i < steps; i++) {
      const u = i / steps;
      const py = topY + u * spanH;
      const dy = (py - midY) / (spanH * 0.5);
      const envelope = Math.exp(-dy * dy * 2.1);
      const intensity = Math.pow(Math.cos(dy * Math.PI * 3.5), 2) * envelope * fringeReveal;
      ctx.fillStyle = withAlpha(theme.accent, intensity * 0.92);
      ctx.fillRect(screenX, py, 18, spanH / steps + 1);
    }

    // 強度分佈圖曲線
    const graphX = screenX + 36;
    const graphMaxW = 185;
    ctx.beginPath();
    ctx.moveTo(graphX, topY);
    for (let i = 0; i <= 140; i++) {
      const py = topY + (i / 140) * spanH;
      const dy = (py - midY) / (spanH * 0.5);
      const envelope = Math.exp(-dy * dy * 2.1);
      const intensity = Math.pow(Math.cos(dy * Math.PI * 3.5), 2) * envelope * fringeReveal;
      ctx.lineTo(graphX + intensity * graphMaxW, py);
    }
    ctx.lineTo(graphX, topY + spanH);
    ctx.closePath();
    ctx.fillStyle = withAlpha(theme.accent, 0.22);
    ctx.fill();
    ctx.strokeStyle = theme.accent;
    ctx.lineWidth = 3;
    ctx.stroke();
  }

  // 區域標註文字（保持乾淨留白）
  ctx.font = `600 22px ${FONT_FAMILIES.sans}`;
  ctx.fillStyle = theme.textMuted;
  ctx.textAlign = 'center';
  ctx.fillText('粒子發射源', emitterX + 20, boxY + boxH - 36);
  ctx.fillText('雙狹縫', barrierX, boxY + boxH - 36);
  ctx.fillStyle = theme.accent;
  ctx.fillText('明暗干涉條紋', screenX + 90, boxY + boxH - 36);

  ctx.restore();
}

/* ==================== Scene 3: 古典位元 vs 量子位元 ==================== */

function renderQubitScene(ctx, t, scene, safe, theme) {
  drawTag(ctx, 'SCENE 03 · CLASSICAL VS. QUANTUM', safe.x, safe.y, {
    theme,
    fontSize: 21,
    alpha: ease.outCubic(clamp(scene.localTime / 0.45)),
  });

  drawWrappedText(ctx, '古典位元只能擇一，**量子位元**同時攜帶機率疊加', safe.x, safe.y + 58, safe.width * 0.9, {
    fontSize: 50,
    fontWeight: 700,
    fontFamily: FONT_FAMILIES.display,
    color: theme.text,
    highlightColor: theme.accent,
    alpha: ease.outCubic(clamp((scene.localTime - 0.1) / 0.5)),
  });

  const gap = 38;
  const cardW = (safe.width - gap) / 2;
  const cardY = safe.y + 150;
  const cardH = 605;

  // 左卡：古典位元
  const leftP = stagger(scene.localTime, 0, 0.15, 0.65, ease.outExpo);
  ctx.save();
  ctx.translate(0, (1 - leftP) * 28);
  drawSurfaceCard(ctx, safe.x, cardY, cardW, cardH, {
    theme,
    radius: 26,
    elevated: true,
    alpha: leftP,
    accentBar: theme.textMuted,
  });

  if (leftP > 0.05) {
    ctx.save();
    ctx.globalAlpha *= leftP;
    const lx = safe.x + 48;
    ctx.font = `700 34px ${FONT_FAMILIES.sans}`;
    ctx.fillStyle = theme.text;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.fillText('古典位元（Bit）', lx, cardY + 42);

    ctx.font = `400 24px ${FONT_FAMILIES.sans}`;
    ctx.fillStyle = theme.textMuted;
    ctx.fillText('任一瞬間只能處於 0 或 1 的單一開關狀態', lx, cardY + 90);

    // 離散二元切換開關
    const bitState = Math.floor(scene.localTime / 1.15) % 2;
    const swW = 300;
    const swH = 128;
    const swX = safe.x + (cardW - swW) / 2;
    const swY = cardY + 215;

    roundRectPath(ctx, swX, swY, swW, swH, 64);
    ctx.fillStyle = withAlpha(theme.text, 0.07);
    ctx.fill();
    ctx.strokeStyle = theme.border;
    ctx.lineWidth = 2;
    ctx.stroke();

    const knobX = bitState === 0 ? swX + 68 : swX + swW - 68;
    ctx.beginPath();
    ctx.arc(knobX, swY + swH / 2, 48, 0, Math.PI * 2);
    ctx.fillStyle = bitState === 0 ? theme.textMuted : theme.accentSecondary;
    ctx.fill();

    ctx.font = `700 44px ${FONT_FAMILIES.mono}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = bitState === 0 ? theme.bgStart : theme.textMuted;
    ctx.fillText('0', swX + 68, swY + swH / 2 + 2);
    ctx.fillStyle = bitState === 1 ? theme.bgStart : theme.textMuted;
    ctx.fillText('1', swX + swW - 68, swY + swH / 2 + 2);

    // 底部確定性數值條
    const stripY = cardY + 425;
    ctx.font = `600 24px ${FONT_FAMILIES.mono}`;
    ctx.fillStyle = theme.textMuted;
    ctx.textAlign = 'center';
    ctx.fillText(bitState === 0 ? 'CURRENT STATE → 0 (100%)' : 'CURRENT STATE → 1 (100%)', safe.x + cardW / 2, stripY);

    ctx.font = `400 22px ${FONT_FAMILIES.sans}`;
    ctx.fillStyle = withAlpha(theme.textMuted, 0.8);
    ctx.fillText('確定、離散、一次只表達一個值', safe.x + cardW / 2, stripY + 56);
    ctx.restore();
  }
  ctx.restore();

  // 右卡：量子位元（布洛赫球）
  const rightX = safe.x + cardW + gap;
  const rightP = stagger(scene.localTime, 1, 0.2, 0.65, ease.outExpo);
  ctx.save();
  ctx.translate(0, (1 - rightP) * 28);
  drawSurfaceCard(ctx, rightX, cardY, cardW, cardH, {
    theme,
    radius: 26,
    elevated: true,
    alpha: rightP,
    accentBar: theme.accent,
  });

  if (rightP > 0.05) {
    ctx.save();
    ctx.globalAlpha *= rightP;
    const rx = rightX + 48;
    ctx.font = `700 34px ${FONT_FAMILIES.sans}`;
    ctx.fillStyle = theme.text;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.fillText('量子位元（Qubit）', rx, cardY + 42);

    ctx.font = `400 24px ${FONT_FAMILIES.sans}`;
    ctx.fillStyle = theme.textMuted;
    ctx.fillText('狀態向量在布洛赫球面旋轉，連續疊加 |0⟩ 與 |1⟩', rx, cardY + 90);

    // 布洛赫球中心
    const bx = rightX + cardW * 0.34;
    const by = cardY + 345;
    const br = 150;

    // 球體外輪廓與經緯線
    ctx.beginPath();
    ctx.arc(bx, by, br, 0, Math.PI * 2);
    ctx.fillStyle = withAlpha(theme.accent, 0.08);
    ctx.fill();
    ctx.strokeStyle = withAlpha(theme.accent, 0.55);
    ctx.lineWidth = 2.5;
    ctx.stroke();

    // 赤道橢圓
    ctx.beginPath();
    ctx.ellipse(bx, by, br, br * 0.32, 0, 0, Math.PI * 2);
    ctx.strokeStyle = withAlpha(theme.text, 0.22);
    ctx.lineWidth = 1.8;
    ctx.setLineDash([6, 6]);
    ctx.stroke();
    ctx.setLineDash([]);

    // 垂直軸線
    ctx.beginPath();
    ctx.moveTo(bx, by - br - 16);
    ctx.lineTo(bx, by + br + 16);
    ctx.strokeStyle = withAlpha(theme.text, 0.2);
    ctx.lineWidth = 1.5;
    ctx.stroke();

    // 南北極標籤
    ctx.font = `700 24px ${FONT_FAMILIES.mono}`;
    ctx.textAlign = 'center';
    ctx.fillStyle = theme.accent;
    ctx.fillText('|0⟩', bx, by - br - 36);
    ctx.fillStyle = theme.accentSecondary;
    ctx.fillText('|1⟩', bx, by + br + 38);

    // 動態狀態向量 |ψ⟩
    const theta = 0.65 + 0.55 * Math.sin(t * 1.15) + 0.35;
    const phi = t * 1.35;
    const vx = Math.sin(theta) * Math.cos(phi) * br;
    const vy = -Math.cos(theta) * br + Math.sin(theta) * Math.sin(phi) * br * 0.24;

    ctx.beginPath();
    ctx.moveTo(bx, by);
    ctx.lineTo(bx + vx, by + vy);
    ctx.strokeStyle = theme.accentSecondary;
    ctx.lineWidth = 5;
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(bx + vx, by + vy, 11, 0, Math.PI * 2);
    ctx.fillStyle = theme.accentSecondary;
    ctx.fill();

    // 右側即時機率條 |α|² 與 |β|²
    const p0 = Math.pow(Math.cos(theta / 2), 2);
    const p1 = 1 - p0;
    const statX = rightX + cardW * 0.6;
    const statW = cardW * 0.33;

    ctx.textAlign = 'left';
    ctx.font = `700 24px ${FONT_FAMILIES.mono}`;
    ctx.fillStyle = theme.text;
    ctx.fillText('|ψ⟩ = α|0⟩ + β|1⟩', statX, cardY + 215);

    const drawProb = (label, prob, yPos, color) => {
      ctx.font = `600 22px ${FONT_FAMILIES.mono}`;
      ctx.fillStyle = color;
      ctx.fillText(`${label}  ${Math.round(prob * 100)}%`, statX, yPos);
      roundRectPath(ctx, statX, yPos + 34, statW, 20, 10);
      ctx.fillStyle = withAlpha(theme.text, 0.1);
      ctx.fill();
      roundRectPath(ctx, statX, yPos + 34, Math.max(12, statW * prob), 20, 10);
      ctx.fillStyle = color;
      ctx.fill();
    };

    drawProb('P(|0⟩)', p0, cardY + 295, theme.accent);
    drawProb('P(|1⟩)', p1, cardY + 395, theme.accentSecondary);
    ctx.restore();
  }
  ctx.restore();
}

/* ==================== Scene 4: 觀測與波函數塌縮 ==================== */

function renderCollapseScene(ctx, t, scene, safe, theme) {
  const collapseT = 1.75; // 對應總時間 21.25s（同步 impact + sparkle 音效）
  const collapseP = ease.outExpo(invLerp(collapseT, collapseT + 0.55, scene.localTime));

  drawTitleBlock(ctx, {
    kicker: 'SCENE 04 · MEASUREMENT',
    title: collapseP > 0.35 ? '一經觀測，疊加瞬間**塌縮為唯一結果**' : '未觀測前，粒子分佈於**整片機率雲**',
    subtitle: '疊加不是「不知道它在哪」，而是自然界在測量前真實存在的量子態。',
    x: safe.centerX,
    y: safe.y + 34,
    maxWidth: safe.width * 0.88,
    theme,
    localTime: scene.localTime,
    align: 'center',
    titleSize: 62,
    subtitleSize: 28,
  });

  // 波函數塌縮視覺舞台
  const waveY = safe.y + 520;
  const waveLeft = safe.x + 80;
  const waveRight = safe.x + safe.width - 80;
  const waveW = waveRight - waveLeft;
  const peakX = lerp(safe.centerX, safe.centerX + 210, collapseP);
  const sigma = lerp(280, 18, collapseP);
  const amp = lerp(135, 225, collapseP);

  // 基準線
  ctx.beginPath();
  ctx.moveTo(waveLeft, waveY);
  ctx.lineTo(waveRight, waveY);
  ctx.strokeStyle = withAlpha(theme.text, 0.2);
  ctx.lineWidth = 2;
  ctx.stroke();

  // 機率波包絡填充
  ctx.beginPath();
  ctx.moveTo(waveLeft, waveY);
  for (let i = 0; i <= 220; i++) {
    const px = waveLeft + (i / 220) * waveW;
    const dx = px - peakX;
    const gauss = Math.exp(-(dx * dx) / (2 * sigma * sigma));
    const carrier = lerp(0.55 + 0.45 * Math.cos(dx * 0.045 - t * 6.5), 1, collapseP);
    const py = waveY - gauss * amp * Math.max(0.08, carrier);
    ctx.lineTo(px, py);
  }
  ctx.lineTo(waveRight, waveY);
  ctx.closePath();

  const fillGrad = ctx.createLinearGradient(0, waveY - amp, 0, waveY);
  fillGrad.addColorStop(0, withAlpha(collapseP > 0.4 ? theme.accentSecondary : theme.accent, 0.55));
  fillGrad.addColorStop(1, withAlpha(theme.accent, 0.04));
  ctx.fillStyle = fillGrad;
  ctx.fill();

  ctx.strokeStyle = collapseP > 0.4 ? theme.accentSecondary : theme.accent;
  ctx.lineWidth = 4;
  ctx.stroke();

  // 塌縮瞬間的粒子定點與擴散光環
  if (collapseP > 0.05) {
    const ripple = ease.outCubic(invLerp(collapseT, collapseT + 1.4, scene.localTime));
    ctx.beginPath();
    ctx.arc(peakX, waveY - amp, 14 + ripple * 96, 0, Math.PI * 2);
    ctx.strokeStyle = withAlpha(theme.accentSecondary, (1 - ripple) * 0.85);
    ctx.lineWidth = 3;
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(peakX, waveY - amp, 14 * collapseP, 0, Math.PI * 2);
    ctx.fillStyle = theme.accentSecondary;
    ctx.fill();

    ctx.font = `700 28px ${FONT_FAMILIES.mono}`;
    ctx.fillStyle = theme.accentSecondary;
    ctx.textAlign = 'center';
    ctx.fillText('MEASURED: |1⟩', peakX, waveY + 46);
  } else {
    ctx.font = `600 24px ${FONT_FAMILIES.mono}`;
    ctx.fillStyle = theme.textMuted;
    ctx.textAlign = 'center';
    ctx.fillText('PROBABILITY AMPLITUDE  |ψ(x)|²', safe.centerX, waveY + 46);
  }
}
