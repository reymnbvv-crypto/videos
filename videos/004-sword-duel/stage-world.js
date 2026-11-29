/**
 * 004-sword-duel — 暗夜巨月・斷柱石橋・雲海多層視差場景引擎
 * 採用統一世界座標系（Y 軸向下，地面橋面位於 GROUND_Y = 845，高空雲海與巨月位於 Y = -400 ~ -950），
 * 實現從地面高速交鋒到沖天穿雲、月下激戰的無縫垂直視差運鏡。
 */

import { clamp, ease, invLerp, lerp } from '../../engine/core.js';

export const WORLD_CX = 960;
export const GROUND_Y = 845;
export const LETTERBOX_BAR_H = 74;

/** 預生成場景決定性靜態元素（星空、遠山輪廓、雲團、斷柱石橋與環境微粒） */
export function createStageData(rng) {
  const stars = Array.from({ length: 135 }, () => ({
    x: rng(),
    y: rng() * 0.78,
    r: 0.7 + rng() * 1.9,
    alpha: 0.25 + rng() * 0.72,
    phase: rng() * Math.PI * 2,
    freq: 0.8 + rng() * 2.4,
    tint: rng() > 0.72 ? '#B8DCFF' : '#F4F7FF',
  }));

  // 遠景山脈（兩層鋸齒峰嶺）
  const farPeaks = [];
  for (let i = 0; i <= 26; i++) {
    const u = i / 26;
    const h = 110 + Math.sin(u * Math.PI * 4.3 + 0.8) * 65 + Math.cos(u * Math.PI * 9.1) * 32 + rng() * 38;
    farPeaks.push({ x: -700 + u * 3320, h });
  }
  const midPeaks = [];
  for (let i = 0; i <= 22; i++) {
    const u = i / 22;
    const h = 75 + Math.sin(u * Math.PI * 3.7 + 2.1) * 58 + Math.cos(u * Math.PI * 7.4) * 28 + rng() * 44;
    midPeaks.push({ x: -700 + u * 3320, h });
  }

  // 多層翻湧雲海（含地面高空交界雲層與高空月前薄雲）
  const cloudBank = Array.from({ length: 42 }, (_, i) => ({
    x: -900 + (i / 41) * 3720 + (rng() - 0.5) * 140,
    y: -140 + (rng() - 0.5) * 340,
    rx: 190 + rng() * 260,
    ry: 55 + rng() * 75,
    speed: 14 + rng() * 24,
    layer: i % 3, // 0: far, 1: mid, 2: front
    alpha: 0.22 + rng() * 0.34,
  }));

  const highWisps = Array.from({ length: 18 }, (_, i) => ({
    x: -700 + (i / 17) * 3300 + (rng() - 0.5) * 160,
    y: -780 + (rng() - 0.5) * 520,
    rx: 210 + rng() * 290,
    ry: 24 + rng() * 42,
    speed: 18 + rng() * 32,
    alpha: 0.08 + rng() * 0.16,
  }));

  // 月面紋理暗斑（決定性靜態圓斑）
  const moonCraters = Array.from({ length: 14 }, () => ({
    dx: (rng() - 0.5) * 1.35,
    dy: (rng() - 0.5) * 1.35,
    r: 0.14 + rng() * 0.28,
    alpha: 0.05 + rng() * 0.09,
  }));

  // 古石橋背景殘破石柱與斷垣
  const pillars = [
    { x: -340, w: 68, h: 310, brokenSlope: 0.35, hasLantern: false },
    { x: 145,  w: 62, h: 360, brokenSlope: -0.25, hasLantern: true },
    { x: 485,  w: 56, h: 210, brokenSlope: 0.48, hasLantern: false },
    { x: 1445, w: 58, h: 245, brokenSlope: -0.42, hasLantern: false },
    { x: 1790, w: 64, h: 375, brokenSlope: 0.22, hasLantern: true },
    { x: 2260, w: 72, h: 290, brokenSlope: -0.30, hasLantern: false },
  ];

  // 橋面石板接縫
  const stoneSlabs = Array.from({ length: 44 }, (_, i) => ({
    x: -900 + i * 86,
    w: 78 + (rng() - 0.5) * 12,
    shade: rng(),
  }));

  // 環境飄浮餘燼與微塵（全決定性循環）
  const embers = Array.from({ length: 68 }, () => ({
    x: rng(),
    y: rng(),
    r: 1.2 + rng() * 2.8,
    vx: 0.035 + rng() * 0.085,
    vy: -0.015 - rng() * 0.04,
    phase: rng() * Math.PI * 2,
    freq: 1.4 + rng() * 2.8,
    kind: rng() < 0.48 ? 'flame' : rng() < 0.80 ? 'thunder' : 'ash',
    alpha: 0.3 + rng() * 0.6,
  }));

  return { stars, farPeaks, midPeaks, cloudBank, highWisps, moonCraters, pillars, stoneSlabs, embers };
}

/**
 * 1. 繪製夜空、星野、巨大滿月與動態能量天光（螢幕空間＋柔和視差）
 */
export function drawSkyAndMoon(ctx, width, height, stage, t, cam, envFx = {}) {
  const altitude = clamp(-cam.y / 1280, 0, 1.2);
  const redGlow = clamp(envFx.redGlow ?? 0, 0, 1.5);
  const blueGlow = clamp(envFx.blueGlow ?? 0, 0, 1.5);
  const moonScaleBoost = envFx.moonBoost ?? 1;
  const cloudPart = clamp(envFx.cloudPart ?? 0, 0, 1);

  // 深靛夜空漸層（高空更深邃澄澈）
  const sky = ctx.createLinearGradient(0, 0, 0, height);
  sky.addColorStop(0, altitude > 0.5 ? '#03060E' : '#050914');
  sky.addColorStop(0.52, altitude > 0.5 ? '#091428' : '#0C172B');
  sky.addColorStop(1, altitude > 0.5 ? '#10203A' : '#18253C');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, width, height);

  // 雙雄能量染亮夜空（熾焰左暖光 / 蒼雷右冷光）
  if (redGlow > 0.01) {
    const rg = ctx.createRadialGradient(width * 0.24, height * 0.52, 0, width * 0.24, height * 0.52, width * 0.58);
    rg.addColorStop(0, `rgba(255, 76, 36, ${0.22 * redGlow})`);
    rg.addColorStop(0.5, `rgba(215, 42, 24, ${0.09 * redGlow})`);
    rg.addColorStop(1, 'rgba(215, 42, 24, 0)');
    ctx.fillStyle = rg;
    ctx.fillRect(0, 0, width, height);
  }
  if (blueGlow > 0.01) {
    const bg = ctx.createRadialGradient(width * 0.76, height * 0.52, 0, width * 0.76, height * 0.52, width * 0.58);
    bg.addColorStop(0, `rgba(56, 189, 248, ${0.24 * blueGlow})`);
    bg.addColorStop(0.5, `rgba(22, 118, 224, ${0.09 * blueGlow})`);
    bg.addColorStop(1, 'rgba(22, 118, 224, 0)');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, width, height);
  }

  // 星野（隨高度更明亮、輕微視差）
  const starVis = lerp(0.58, 1.0, clamp(altitude, 0, 1));
  ctx.save();
  for (const s of stage.stars) {
    const sx = ((s.x * width - cam.x * 0.04) % width + width) % width;
    const sy = ((s.y * height - cam.y * 0.03) % (height * 0.85) + height * 0.85) % (height * 0.85);
    const twinkle = 0.62 + 0.38 * Math.sin(t * s.freq + s.phase);
    ctx.globalAlpha = s.alpha * twinkle * starVis;
    ctx.fillStyle = s.tint;
    ctx.beginPath();
    ctx.arc(sx, sy, s.r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();

  // 巨大滿月（隨鏡頭上升微微變大並移至黃金焦點位置）
  const moonX = width * 0.5 - cam.x * 0.075;
  const moonY = lerp(height * 0.37, height * 0.46, clamp(altitude, 0, 1)) - cam.y * 0.02;
  const moonR = lerp(212, 272, clamp(altitude, 0, 1)) * moonScaleBoost * (0.94 + 0.06 * clamp(cam.zoom, 0.75, 1.4));

  // 月輪多層大氣光暈
  const outerHalo = ctx.createRadialGradient(moonX, moonY, moonR * 0.85, moonX, moonY, moonR * 3.1);
  outerHalo.addColorStop(0, 'rgba(196, 224, 255, 0.30)');
  outerHalo.addColorStop(0.32, 'rgba(128, 178, 238, 0.14)');
  outerHalo.addColorStop(0.68, 'rgba(62, 104, 168, 0.05)');
  outerHalo.addColorStop(1, 'rgba(20, 40, 75, 0)');
  ctx.fillStyle = outerHalo;
  ctx.beginPath();
  ctx.arc(moonX, moonY, moonR * 3.1, 0, Math.PI * 2);
  ctx.fill();

  // 月盤本體＋月海紋理
  ctx.save();
  ctx.beginPath();
  ctx.arc(moonX, moonY, moonR, 0, Math.PI * 2);
  ctx.clip();

  const discGrad = ctx.createRadialGradient(
    moonX - moonR * 0.18,
    moonY - moonR * 0.22,
    moonR * 0.1,
    moonX,
    moonY,
    moonR * 1.05
  );
  discGrad.addColorStop(0, '#FAFCFF');
  discGrad.addColorStop(0.68, '#DFEBF8');
  discGrad.addColorStop(1, '#AEBFD8');
  ctx.fillStyle = discGrad;
  ctx.fillRect(moonX - moonR, moonY - moonR, moonR * 2, moonR * 2);

  for (const c of stage.moonCraters) {
    const cx = moonX + c.dx * moonR * 0.72;
    const cy = moonY + c.dy * moonR * 0.72;
    const cr = c.r * moonR;
    const cg = ctx.createRadialGradient(cx, cy, cr * 0.15, cx, cy, cr);
    cg.addColorStop(0, `rgba(116, 138, 172, ${c.alpha * 1.25})`);
    cg.addColorStop(1, 'rgba(116, 138, 172, 0)');
    ctx.fillStyle = cg;
    ctx.beginPath();
    ctx.arc(cx, cy, cr, 0, Math.PI * 2);
    ctx.fill();
  }

  // 月面飄過薄雲絲（極具古風武俠感）
  const wispShift = (t * 22) % (moonR * 4);
  for (let i = 0; i < 3; i++) {
    const wy = moonY + (-0.38 + i * 0.36) * moonR;
    const wx = moonX - moonR * 1.8 + ((wispShift + i * moonR * 1.35) % (moonR * 4));
    const wg = ctx.createRadialGradient(wx, wy, 10, wx, wy, moonR * 0.85);
    wg.addColorStop(0, `rgba(18, 30, 54, ${(0.22 - i * 0.03) * (1 - cloudPart * 0.75)})`);
    wg.addColorStop(1, 'rgba(18, 30, 54, 0)');
    ctx.fillStyle = wg;
    ctx.save();
    ctx.translate(wx, wy);
    ctx.scale(2.6, 0.34);
    ctx.beginPath();
    ctx.arc(0, 0, moonR * 0.45, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
  ctx.restore();

  // 月輪微亮邊緣光
  ctx.save();
  ctx.strokeStyle = 'rgba(235, 246, 255, 0.55)';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.arc(moonX, moonY, moonR, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();

  return { moonX, moonY, moonR };
}

/**
 * 2. 繪製中遠景山脈與高空翻湧雲海（帶視差與必殺震散雲海效果）
 */
export function drawParallaxMountainsAndClouds(ctx, width, height, stage, t, cam, envFx = {}) {
  const cloudPart = clamp(envFx.cloudPart ?? 0, 0, 1);
  const redGlow = clamp(envFx.redGlow ?? 0, 0, 1.5);
  const blueGlow = clamp(envFx.blueGlow ?? 0, 0, 1.5);

  // 遠山（兩層剪影，隨高度下墜退出畫面）
  const drawMountainBand = (peaks, px, py, baseY, fillStyle) => {
    const offX = -cam.x * px;
    const offY = -cam.y * py;
    if (baseY + offY > height + 260) return;
    ctx.save();
    ctx.fillStyle = fillStyle;
    ctx.beginPath();
    ctx.moveTo(peaks[0].x + offX, height + 320);
    for (const p of peaks) {
      ctx.lineTo(p.x + offX, baseY - p.h + offY);
    }
    ctx.lineTo(peaks[peaks.length - 1].x + offX, height + 320);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  };

  drawMountainBand(stage.farPeaks, 0.16, 0.38, GROUND_Y + 45, '#0A1324');
  drawMountainBand(stage.midPeaks, 0.30, 0.56, GROUND_Y + 65, '#070D19');

  // 高空雲海薄霧（穿雲前與雲上對決）
  const drawCloudOval = (cx, cy, rx, ry, alpha, tint) => {
    if (cy - ry > height + 180 || cy + ry < -180 || cx + rx < -180 || cx - rx > width + 180) return;
    ctx.save();
    ctx.translate(cx, cy);
    ctx.scale(1, ry / Math.max(1, rx));
    const grad = ctx.createRadialGradient(0, 0, rx * 0.1, 0, 0, rx);
    grad.addColorStop(0, `rgba(${tint}, ${alpha})`);
    grad.addColorStop(0.55, `rgba(${tint}, ${alpha * 0.45})`);
    grad.addColorStop(1, `rgba(${tint}, 0)`);
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(0, 0, rx, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  };

  // 高空薄雲絲（海拔 -780 附近）
  for (const w of stage.highWisps) {
    const drift = ((w.x + t * w.speed + 1100) % 3400) - 900;
    const sx = drift - cam.x * 0.42;
    const sy = w.y - cam.y * 0.62 + 540;
    // 終極必殺震散雲海：往畫面左右推開
    const pushDir = sx < width * 0.5 ? -1 : 1;
    const partOffset = pushDir * cloudPart * 440;
    const tint = pushDir < 0 && redGlow > 0.25
      ? '195, 118, 128'
      : pushDir > 0 && blueGlow > 0.25
        ? '120, 192, 245'
        : '148, 178, 218';
    drawCloudOval(sx + partOffset, sy, w.rx * (1 + cloudPart * 0.25), w.ry, w.alpha * (1 - cloudPart * 0.45), tint);
  }

  // 中空翻湧雲帶（世界 Y ≈ -140，騰空穿雲視覺亮點）
  for (const c of stage.cloudBank) {
    const pFactor = c.layer === 0 ? 0.45 : c.layer === 1 ? 0.66 : 0.82;
    const drift = ((c.x + t * c.speed + 1200) % 3800) - 1000;
    const sx = drift - cam.x * pFactor;
    const sy = c.y - cam.y * pFactor + 540;
    const pushDir = sx < width * 0.5 ? -1 : 1;
    const partOffset = pushDir * cloudPart * 520;
    const tint = c.layer === 2 ? '112, 146, 194' : c.layer === 1 ? '68, 96, 142' : '38, 56, 92';
    drawCloudOval(sx + partOffset, sy, c.rx, c.ry, c.alpha * (1 - cloudPart * 0.4), tint);
  }
}

/**
 * 3. 繪製世界座標內的古風斷柱石橋、地面反光與持久戰損裂痕（在 applyCamera 變換內呼叫）
 */
export function drawGroundWorld(ctx, stage, t, envFx = {}) {
  const crackProgress = clamp(envFx.groundCrack ?? 0, 0, 1);
  const crackGlow = clamp(envFx.crackGlow ?? 0, 0, 1);
  const redFighterX = envFx.redX ?? WORLD_CX - 280;
  const blueFighterX = envFx.blueX ?? WORLD_CX + 280;
  const redGroundProx = clamp(envFx.redGroundProx ?? 1, 0, 1);
  const blueGroundProx = clamp(envFx.blueGroundProx ?? 1, 0, 1);
  const skidMarks = clamp(envFx.skidMarks ?? 0, 0, 1);

  // 背景殘破石柱與古風石燈籠剪影
  ctx.save();
  for (const p of stage.pillars) {
    const topY = GROUND_Y - p.h;
    ctx.fillStyle = '#070B14';
    ctx.beginPath();
    ctx.moveTo(p.x - p.w * 0.56, GROUND_Y + 12);
    ctx.lineTo(p.x - p.w * 0.46, topY + Math.max(0, p.brokenSlope * 38));
    ctx.lineTo(p.x - p.w * 0.08, topY + 14);
    ctx.lineTo(p.x + p.w * 0.24, topY + Math.max(0, -p.brokenSlope * 34));
    ctx.lineTo(p.x + p.w * 0.48, topY + 26);
    ctx.lineTo(p.x + p.w * 0.56, GROUND_Y + 12);
    ctx.closePath();
    ctx.fill();

    // 石柱月光冷色邊緣輪廓線
    ctx.strokeStyle = 'rgba(150, 188, 232, 0.16)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(p.x - p.w * 0.46, topY + Math.max(0, p.brokenSlope * 38));
    ctx.lineTo(p.x - p.w * 0.55, GROUND_Y);
    ctx.stroke();

    // 古石燈微弱鬼火暖光（增添空間尺度感）
    if (p.hasLantern) {
      const lx = p.x;
      const ly = topY + 58;
      const flicker = 0.78 + 0.22 * Math.sin(t * 7.2 + p.x);
      const lg = ctx.createRadialGradient(lx, ly, 2, lx, ly, 58);
      lg.addColorStop(0, `rgba(255, 190, 110, ${0.42 * flicker})`);
      lg.addColorStop(0.45, `rgba(235, 112, 48, ${0.14 * flicker})`);
      lg.addColorStop(1, 'rgba(235, 112, 48, 0)');
      ctx.fillStyle = lg;
      ctx.beginPath();
      ctx.arc(lx, ly, 58, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = `rgba(255, 228, 175, ${0.85 * flicker})`;
      ctx.fillRect(lx - 4, ly - 6, 8, 12);
    }
  }
  ctx.restore();

  // 橋墩深淵拱門剪影
  ctx.save();
  ctx.fillStyle = '#04060B';
  ctx.fillRect(-1400, GROUND_Y, 4720, 460);

  // 橋下石拱深淵透光
  for (let i = -2; i <= 5; i++) {
    const ax = i * 540 + 180;
    const archGrad = ctx.createLinearGradient(ax, GROUND_Y + 42, ax, GROUND_Y + 300);
    archGrad.addColorStop(0, '#0C1527');
    archGrad.addColorStop(1, '#040710');
    ctx.fillStyle = archGrad;
    ctx.beginPath();
    ctx.arc(ax, GROUND_Y + 235, 185, Math.PI, 0, false);
    ctx.lineTo(ax + 185, GROUND_Y + 420);
    ctx.lineTo(ax - 185, GROUND_Y + 420);
    ctx.closePath();
    ctx.fill();
  }

  // 石橋上緣石板細節與月光高光邊線
  const deckGrad = ctx.createLinearGradient(0, GROUND_Y - 4, 0, GROUND_Y + 46);
  deckGrad.addColorStop(0, '#1B2840');
  deckGrad.addColorStop(0.22, '#0E1524');
  deckGrad.addColorStop(1, '#05070D');
  ctx.fillStyle = deckGrad;
  ctx.fillRect(-1400, GROUND_Y - 2, 4720, 48);

  // 石板接縫刻線
  ctx.strokeStyle = 'rgba(6, 9, 16, 0.72)';
  ctx.lineWidth = 2;
  for (const slab of stage.stoneSlabs) {
    ctx.beginPath();
    ctx.moveTo(slab.x, GROUND_Y);
    ctx.lineTo(slab.x - 10, GROUND_Y + 34);
    ctx.stroke();
  }

  // 月光灑在橋面上的冰冷反光帶
  const moonRef = ctx.createLinearGradient(WORLD_CX - 620, GROUND_Y, WORLD_CX + 620, GROUND_Y);
  moonRef.addColorStop(0, 'rgba(180, 214, 255, 0)');
  moonRef.addColorStop(0.5, 'rgba(204, 228, 255, 0.34)');
  moonRef.addColorStop(1, 'rgba(180, 214, 255, 0)');
  ctx.fillStyle = moonRef;
  ctx.fillRect(WORLD_CX - 620, GROUND_Y - 2, 1240, 4);

  // 雙雄腳下動態能量地面倒影（讓剪影角色與地面視覺緊密咬合！）
  if (redGroundProx > 0.02) {
    const rg = ctx.createRadialGradient(redFighterX, GROUND_Y + 4, 6, redFighterX, GROUND_Y + 4, 220);
    rg.addColorStop(0, `rgba(255, 92, 42, ${0.42 * redGroundProx})`);
    rg.addColorStop(0.5, `rgba(255, 58, 28, ${0.14 * redGroundProx})`);
    rg.addColorStop(1, 'rgba(255, 58, 28, 0)');
    ctx.fillStyle = rg;
    ctx.fillRect(redFighterX - 220, GROUND_Y - 4, 440, 40);
  }
  if (blueGroundProx > 0.02) {
    const bg = ctx.createRadialGradient(blueFighterX, GROUND_Y + 4, 6, blueFighterX, GROUND_Y + 4, 220);
    bg.addColorStop(0, `rgba(56, 189, 248, ${0.44 * blueGroundProx})`);
    bg.addColorStop(0.5, `rgba(30, 144, 255, ${0.15 * blueGroundProx})`);
    bg.addColorStop(1, 'rgba(30, 144, 255, 0)');
    ctx.fillStyle = bg;
    ctx.fillRect(blueFighterX - 220, GROUND_Y - 4, 440, 40);
  }

  // 持久戰損：Act 2 重擊後橋面中央的龜裂坑痕（冷卻中的熾紅/蒼藍裂隙）
  if (crackProgress > 0.01) {
    const cx = WORLD_CX;
    const cy = GROUND_Y + 2;
    const cracks = [
      [[-18, 0], [-65, 16], [-132, 12], [-195, 28]],
      [[14, 0], [72, 18], [148, 11], [218, 30]],
      [[-8, 2], [-34, 26], [-82, 42]],
      [[10, 2], [44, 28], [94, 46]],
      [[0, 0], [-16, 18], [6, 38]],
    ];
    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    for (let i = 0; i < cracks.length; i++) {
      const pts = cracks[i];
      ctx.beginPath();
      ctx.moveTo(cx + pts[0][0], cy + pts[0][1]);
      for (let j = 1; j < pts.length; j++) {
        ctx.lineTo(cx + pts[j][0] * crackProgress, cy + pts[j][1] * crackProgress);
      }
      ctx.strokeStyle = '#020306';
      ctx.lineWidth = 5;
      ctx.stroke();

      if (crackGlow > 0.02) {
        ctx.strokeStyle = i % 2 === 0
          ? `rgba(255, 112, 52, ${0.78 * crackGlow})`
          : `rgba(92, 214, 255, ${0.78 * crackGlow})`;
        ctx.lineWidth = 2.2;
        ctx.stroke();
      }
    }
    ctx.restore();
  }

  // Act 5 落地煞停對稱刮痕
  if (skidMarks > 0.01) {
    ctx.save();
    ctx.strokeStyle = `rgba(255, 140, 88, ${0.28 * skidMarks})`;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(WORLD_CX - 120, GROUND_Y + 2);
    ctx.lineTo(WORLD_CX - 120 - 340 * skidMarks, GROUND_Y + 2);
    ctx.stroke();

    ctx.strokeStyle = `rgba(110, 218, 255, ${0.28 * skidMarks})`;
    ctx.beginPath();
    ctx.moveTo(WORLD_CX + 120, GROUND_Y + 2);
    ctx.lineTo(WORLD_CX + 120 + 340 * skidMarks, GROUND_Y + 2);
    ctx.stroke();
    ctx.restore();
  }

  ctx.restore();
}

/**
 * 4. 繪製前景漂浮火星、雷光微塵與隨風吹散的暗影氣流
 */
export function drawAtmosphereParticles(ctx, width, height, stage, t, cam, windBoost = 1) {
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (const e of stage.embers) {
    const px = ((e.x + t * e.vx * windBoost - cam.x * 0.00035) % 1 + 1) % 1;
    const py = ((e.y + t * e.vy - cam.y * 0.00025 + Math.sin(t * e.freq + e.phase) * 0.02) % 1 + 1) % 1;
    const x = px * width;
    const y = py * height;
    const pulse = 0.55 + 0.45 * Math.sin(t * e.freq * 1.6 + e.phase);
    const alpha = e.alpha * pulse * 0.65;

    if (e.kind === 'flame') {
      ctx.fillStyle = `rgba(255, 108, 48, ${alpha})`;
    } else if (e.kind === 'thunder') {
      ctx.fillStyle = `rgba(88, 206, 255, ${alpha})`;
    } else {
      ctx.fillStyle = `rgba(210, 224, 245, ${alpha * 0.45})`;
    }

    ctx.beginPath();
    if (windBoost > 1.8) {
      // 高速氣流時火星拉長成細線
      ctx.ellipse(x, y, e.r * (1.2 + windBoost * 0.6), e.r * 0.55, -0.14, 0, Math.PI * 2);
    } else {
      ctx.arc(x, y, e.r, 0, Math.PI * 2);
    }
    ctx.fill();
  }
  ctx.restore();
}

/**
 * 5. 繪製電影感窄黑邊（置於「常規畫面」與「破框大招特效」之間，達成 Break the Frame 視覺震撼）
 */
export function drawCinemaLetterbox(ctx, width, height, barScale = 1) {
  const h = Math.round(LETTERBOX_BAR_H * clamp(barScale, 0, 1.35));
  if (h <= 0) return;

  ctx.save();
  ctx.fillStyle = '#030407';
  ctx.fillRect(0, 0, width, h);
  ctx.fillRect(0, height - h, width, h);

  // 極細微冷銀電影框線
  ctx.fillStyle = 'rgba(180, 210, 245, 0.08)';
  ctx.fillRect(0, h, width, 1);
  ctx.fillRect(0, height - h - 1, width, 1);
  ctx.restore();
}

/**
 * 柔和暗角集中視線
 */
export function drawCinematicVignette(ctx, width, height, strength = 0.48) {
  const cx = width / 2;
  const cy = height / 2;
  const r = Math.hypot(cx, cy);
  const vig = ctx.createRadialGradient(cx, cy, r * 0.42, cx, cy, r);
  vig.addColorStop(0, 'rgba(0, 0, 0, 0)');
  vig.addColorStop(1, `rgba(2, 4, 10, ${clamp(strength, 0, 0.85)})`);
  ctx.fillStyle = vig;
  ctx.fillRect(0, 0, width, height);
}

/** 輔助：計算電影黑邊柔順進場 */
export function getLetterboxScale(t, duration) {
  const fadeIn = ease.outCubic(invLerp(0, 0.7, t));
  const fadeOut = ease.outCubic(invLerp(duration, duration - 0.6, t));
  return Math.min(fadeIn, fadeOut) * 1.0;
}
