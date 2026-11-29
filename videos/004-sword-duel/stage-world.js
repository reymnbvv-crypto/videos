/**
 * 004-sword-duel — 暗夜巨月・古風長橋地標・近中遠三層雲海視差場景引擎（v2 精修版）
 * 強化特色：
 * 1. 古橋橫向擴充清晰參照地標（左端斷門石燈、左中殘柱、中央橋拱欄干、右中殘柱、右端高燈籠與等距石護柱），
 *    讓全橋高速橫越與鏡頭平搖的速度感清晰可讀。
 * 2. 拆分為「遠層雲海 / 中層穿雲雲帶 / 前景高速近雲」三層獨立視差，支援高潮震波近雲先推開、遠雲延遲回捲。
 * 3. 落地煞停刮痕依 1.A 換邊結局調整為左蒼藍（蒼雷）、右熾紅（赤焰）。
 */

import { clamp, ease, invLerp, lerp } from '../../engine/core.js';

export const WORLD_CX = 960;
export const GROUND_Y = 845;
export const LETTERBOX_BAR_H = 74;

/** 預生成場景決定性靜態元素 */
export function createStageData(rng) {
  const stars = Array.from({ length: 145 }, () => ({
    x: rng(),
    y: rng() * 0.78,
    r: 0.7 + rng() * 1.9,
    alpha: 0.25 + rng() * 0.72,
    phase: rng() * Math.PI * 2,
    freq: 0.8 + rng() * 2.4,
    tint: rng() > 0.72 ? '#B8DCFF' : '#F4F7FF',
  }));

  const farPeaks = [];
  for (let i = 0; i <= 28; i++) {
    const u = i / 28;
    const h = 115 + Math.sin(u * Math.PI * 4.3 + 0.8) * 65 + Math.cos(u * Math.PI * 9.1) * 32 + rng() * 38;
    farPeaks.push({ x: -1100 + u * 4120, h });
  }
  const midPeaks = [];
  for (let i = 0; i <= 24; i++) {
    const u = i / 24;
    const h = 80 + Math.sin(u * Math.PI * 3.7 + 2.1) * 58 + Math.cos(u * Math.PI * 7.4) * 28 + rng() * 44;
    midPeaks.push({ x: -1100 + u * 4120, h });
  }

  // 三層獨立視差雲帶：far（高空遠雲海）、mid（地面與高空分界翻湧雲層）、near（前景高速掠過雲絲）
  const farClouds = Array.from({ length: 24 }, (_, i) => ({
    x: -1000 + (i / 23) * 3920 + (rng() - 0.5) * 160,
    y: -860 + (rng() - 0.5) * 440,
    rx: 250 + rng() * 320,
    ry: 34 + rng() * 48,
    speed: 12 + rng() * 16,
    alpha: 0.14 + rng() * 0.16,
  }));

  const midCloudDeck = Array.from({ length: 46 }, (_, i) => ({
    x: -1100 + (i / 45) * 4120 + (rng() - 0.5) * 150,
    y: -150 + (rng() - 0.5) * 360,
    rx: 200 + rng() * 280,
    ry: 58 + rng() * 82,
    speed: 22 + rng() * 26,
    alpha: 0.26 + rng() * 0.34,
  }));

  const nearClouds = Array.from({ length: 26 }, (_, i) => ({
    x: -1200 + (i / 25) * 4320 + (rng() - 0.5) * 180,
    y: -1120 + (i % 5) * 290 + (rng() - 0.5) * 140,
    rx: 210 + rng() * 260,
    ry: 36 + rng() * 48,
    speed: 48 + rng() * 44,
    alpha: 0.18 + rng() * 0.20,
  }));

  const moonCraters = Array.from({ length: 14 }, () => ({
    dx: (rng() - 0.5) * 1.35,
    dy: (rng() - 0.5) * 1.35,
    r: 0.14 + rng() * 0.28,
    alpha: 0.05 + rng() * 0.09,
  }));

  // 古石橋明確橫向空間地標（涵蓋左端 300、左中 640、右中 1280、右端 1620 及外側延伸）
  const pillars = [
    { x: -120, w: 72, h: 320, brokenSlope: 0.30, hasLantern: false },
    { x: 295,  w: 68, h: 390, brokenSlope: -0.22, hasLantern: true,  marker: 'left-gate' },
    { x: 635,  w: 54, h: 205, brokenSlope: 0.46, hasLantern: false },
    { x: 1285, w: 56, h: 230, brokenSlope: -0.44, hasLantern: false },
    { x: 1625, w: 68, h: 395, brokenSlope: 0.20, hasLantern: true,  marker: 'right-gate' },
    { x: 2040, w: 74, h: 300, brokenSlope: -0.32, hasLantern: false },
  ];

  // 橋面等距矮石護柱（高速橫越時提供極清晰的位移參照！）
  const balustrades = [];
  for (let bx = -540; bx <= 2460; bx += 160) {
    balustrades.push({
      x: bx,
      h: 44 + (Math.abs(bx - WORLD_CX) % 320 === 0 ? 14 : 0),
      broken: rng() < 0.22,
    });
  }

  const stoneSlabs = Array.from({ length: 58 }, (_, i) => ({
    x: -1400 + i * 82,
    w: 76 + (rng() - 0.5) * 10,
    shade: rng(),
  }));

  const embers = Array.from({ length: 72 }, () => ({
    x: rng(),
    y: rng(),
    r: 1.2 + rng() * 2.7,
    vx: 0.035 + rng() * 0.085,
    vy: -0.015 - rng() * 0.04,
    phase: rng() * Math.PI * 2,
    freq: 1.4 + rng() * 2.8,
    kind: rng() < 0.48 ? 'flame' : rng() < 0.80 ? 'thunder' : 'ash',
    alpha: 0.3 + rng() * 0.58,
  }));

  return {
    stars, farPeaks, midPeaks, farClouds, midCloudDeck, nearClouds,
    moonCraters, pillars, balustrades, stoneSlabs, embers,
  };
}

/** 繪製單一柔和橢圓雲團 */
function drawCloudOval(ctx, width, height, cx, cy, rx, ry, alpha, tint) {
  if (alpha <= 0.008) return;
  if (cy - ry > height + 200 || cy + ry < -200 || cx + rx < -220 || cx - rx > width + 220) return;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(1, ry / Math.max(1, rx));
  const grad = ctx.createRadialGradient(0, 0, rx * 0.12, 0, 0, rx);
  grad.addColorStop(0, `rgba(${tint}, ${alpha})`);
  grad.addColorStop(0.55, `rgba(${tint}, ${alpha * 0.45})`);
  grad.addColorStop(1, `rgba(${tint}, 0)`);
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(0, 0, rx, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

/**
 * 1. 繪製夜空、星野、巨大滿月與動態能量天光
 */
export function drawSkyAndMoon(ctx, width, height, stage, t, cam, envFx = {}) {
  const altitude = clamp(-cam.y / 1280, 0, 1.2);
  const redGlow = clamp(envFx.redGlow ?? 0, 0, 1.5);
  const blueGlow = clamp(envFx.blueGlow ?? 0, 0, 1.5);
  const cloudPartFar = clamp(envFx.cloudPartFar ?? 0, 0, 1);

  const sky = ctx.createLinearGradient(0, 0, 0, height);
  sky.addColorStop(0, altitude > 0.5 ? '#02050D' : '#050914');
  sky.addColorStop(0.52, altitude > 0.5 ? '#081326' : '#0C172B');
  sky.addColorStop(1, altitude > 0.5 ? '#102240' : '#18253C');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, width, height);

  if (redGlow > 0.01) {
    const rg = ctx.createRadialGradient(width * 0.24, height * 0.52, 0, width * 0.24, height * 0.52, width * 0.56);
    rg.addColorStop(0, `rgba(255, 76, 36, ${0.20 * redGlow})`);
    rg.addColorStop(0.5, `rgba(215, 42, 24, ${0.08 * redGlow})`);
    rg.addColorStop(1, 'rgba(215, 42, 24, 0)');
    ctx.fillStyle = rg;
    ctx.fillRect(0, 0, width, height);
  }
  if (blueGlow > 0.01) {
    const bg = ctx.createRadialGradient(width * 0.76, height * 0.52, 0, width * 0.76, height * 0.52, width * 0.56);
    bg.addColorStop(0, `rgba(56, 189, 248, ${0.22 * blueGlow})`);
    bg.addColorStop(0.5, `rgba(22, 118, 224, ${0.08 * blueGlow})`);
    bg.addColorStop(1, 'rgba(22, 118, 224, 0)');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, width, height);
  }

  const starVis = lerp(0.55, 1.0, clamp(altitude, 0, 1));
  ctx.save();
  for (const s of stage.stars) {
    const sx = ((s.x * width - cam.x * 0.045) % width + width) % width;
    const sy = ((s.y * height - cam.y * 0.03) % (height * 0.85) + height * 0.85) % (height * 0.85);
    const twinkle = 0.62 + 0.38 * Math.sin(t * s.freq + s.phase);
    ctx.globalAlpha = s.alpha * twinkle * starVis;
    ctx.fillStyle = s.tint;
    ctx.beginPath();
    ctx.arc(sx, sy, s.r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();

  // 巨大滿月（水平微視差，高空段更顯宏偉）
  const moonX = width * 0.5 - cam.x * 0.08;
  const moonY = lerp(height * 0.36, height * 0.46, clamp(altitude, 0, 1)) - cam.y * 0.018;
  const moonR = lerp(210, 278, clamp(altitude, 0, 1)) * (0.94 + 0.06 * clamp(cam.zoom, 0.75, 1.4));

  const outerHalo = ctx.createRadialGradient(moonX, moonY, moonR * 0.85, moonX, moonY, moonR * 3.1);
  outerHalo.addColorStop(0, 'rgba(196, 224, 255, 0.30)');
  outerHalo.addColorStop(0.32, 'rgba(128, 178, 238, 0.14)');
  outerHalo.addColorStop(0.68, 'rgba(62, 104, 168, 0.05)');
  outerHalo.addColorStop(1, 'rgba(20, 40, 75, 0)');
  ctx.fillStyle = outerHalo;
  ctx.beginPath();
  ctx.arc(moonX, moonY, moonR * 3.1, 0, Math.PI * 2);
  ctx.fill();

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

  const wispShift = (t * 22) % (moonR * 4);
  for (let i = 0; i < 3; i++) {
    const wy = moonY + (-0.38 + i * 0.36) * moonR;
    const wx = moonX - moonR * 1.8 + ((wispShift + i * moonR * 1.35) % (moonR * 4));
    const wg = ctx.createRadialGradient(wx, wy, 10, wx, wy, moonR * 0.85);
    wg.addColorStop(0, `rgba(18, 30, 54, ${(0.22 - i * 0.03) * (1 - cloudPartFar * 0.78)})`);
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
 * 2. 繪製遠山、高空遠層雲海與中層厚雲帶（高空與地面雲層具明顯視差速度差）
 */
export function drawParallaxMountainsAndClouds(ctx, width, height, stage, t, cam, envFx = {}) {
  const cloudPartFar = clamp(envFx.cloudPartFar ?? 0, 0, 1);
  const cloudPartMid = clamp(envFx.cloudPartMid ?? cloudPartFar, 0, 1);
  const redGlow = clamp(envFx.redGlow ?? 0, 0, 1.5);
  const blueGlow = clamp(envFx.blueGlow ?? 0, 0, 1.5);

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

  drawMountainBand(stage.farPeaks, 0.18, 0.40, GROUND_Y + 45, '#0A1324');
  drawMountainBand(stage.midPeaks, 0.34, 0.60, GROUND_Y + 65, '#070D19');

  // 遠層高空雲海（慢速視差，震波後較晚推開並回捲）
  for (const w of stage.farClouds) {
    const drift = ((w.x + t * w.speed + 1400) % 4100) - 1100;
    const sx = drift - cam.x * 0.38;
    const sy = w.y - cam.y * 0.44 + 540;
    const dx = sx - width * 0.5;
    const dy = sy - height * 0.48;
    const pushDirX = dx < 0 ? -1 : 1;
    const pushDirY = dy < 0 ? -1 : 1;
    const tint = pushDirX < 0 && redGlow > 0.35
      ? '195, 118, 128'
      : pushDirX > 0 && blueGlow > 0.35
        ? '120, 192, 245'
        : '142, 174, 218';
    drawCloudOval(
      ctx, width, height,
      sx + pushDirX * cloudPartFar * 420,
      sy + pushDirY * cloudPartFar * 140,
      w.rx * (1 + cloudPartFar * 0.25),
      w.ry,
      w.alpha * (1 - cloudPartFar * 0.35),
      tint
    );
  }

  // 中層濃密翻湧雲海（位於地面與高空交界，穿雲瞬間強烈感知高度突破）
  for (const c of stage.midCloudDeck) {
    const drift = ((c.x + t * c.speed + 1500) % 4200) - 1200;
    const sx = drift - cam.x * 0.68;
    const sy = c.y - cam.y * 0.76 + 540;
    const pushDir = sx < width * 0.5 ? -1 : 1;
    const tint = sy < height * 0.6 ? '118, 152, 202' : '58, 86, 132';
    drawCloudOval(
      ctx, width, height,
      sx + pushDir * cloudPartMid * 580,
      sy + cloudPartMid * 160,
      c.rx * (1 + cloudPartMid * 0.2),
      c.ry,
      c.alpha * (1 - cloudPartMid * 0.3),
      tint
    );
  }
}

/**
 * 2B. 繪製前景高速近雲（置於角色與世界層之前，放大升空急墜、高空追逐速度差與高潮立即推散雲帶！）
 */
export function drawNearForegroundClouds(ctx, width, height, stage, t, cam, envFx = {}) {
  const altitude = clamp(-cam.y / 900, 0, 1.3);
  if (altitude < 0.08) return;
  const cloudPartNear = clamp(envFx.cloudPartNear ?? 0, 0, 1);
  const vis = clamp(invLerp(0.08, 0.38, altitude), 0, 1);

  ctx.save();
  for (const c of stage.nearClouds) {
    const drift = ((c.x + t * c.speed + 1600) % 4400) - 1300;
    const sx = drift - cam.x * 1.12;
    const sy = c.y - cam.y * 1.18 + 540;
    const dx = sx - width * 0.5;
    const dy = sy - height * 0.5;
    const pushX = (dx < 0 ? -1 : 1) * cloudPartNear * 820;
    const pushY = (dy < 0 ? -1 : 1) * cloudPartNear * 340;
    const tint = dx < 0 ? '186, 154, 174' : '142, 198, 240';
    drawCloudOval(
      ctx, width, height,
      sx + pushX,
      sy + pushY,
      c.rx * (1 + cloudPartNear * 0.35),
      c.ry * (1 - cloudPartNear * 0.25),
      c.alpha * vis * (1 - cloudPartNear * 0.45),
      tint
    );
  }
  ctx.restore();
}

/**
 * 3. 繪製世界座標內的古風長橋、石柱地標、等距石護柱、動態地面反光與戰損裂痕
 */
export function drawGroundWorld(ctx, stage, t, envFx = {}) {
  const crackProgress = clamp(envFx.groundCrack ?? 0, 0, 1);
  const crackGlow = clamp(envFx.crackGlow ?? 0, 0, 1);
  const redFighterX = envFx.redX ?? WORLD_CX - 280;
  const blueFighterX = envFx.blueX ?? WORLD_CX + 280;
  const redGroundProx = clamp(envFx.redGroundProx ?? 1, 0, 1);
  const blueGroundProx = clamp(envFx.blueGroundProx ?? 1, 0, 1);
  const skidMarks = clamp(envFx.skidMarks ?? 0, 0, 1);

  // 背景殘破石柱與古風石燈籠地標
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

    // 柱頂橫楣（左右入口地標更具辨識度）
    if (p.marker) {
      ctx.fillRect(p.x - p.w * 0.72, topY + 42, p.w * 1.44, 14);
    }

    ctx.strokeStyle = 'rgba(150, 188, 232, 0.18)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(p.x - p.w * 0.46, topY + Math.max(0, p.brokenSlope * 38));
    ctx.lineTo(p.x - p.w * 0.55, GROUND_Y);
    ctx.stroke();

    if (p.hasLantern) {
      const lx = p.x;
      const ly = topY + 72;
      const flicker = 0.78 + 0.22 * Math.sin(t * 7.2 + p.x);
      const lg = ctx.createRadialGradient(lx, ly, 2, lx, ly, 68);
      lg.addColorStop(0, `rgba(255, 190, 110, ${0.46 * flicker})`);
      lg.addColorStop(0.45, `rgba(235, 112, 48, ${0.16 * flicker})`);
      lg.addColorStop(1, 'rgba(235, 112, 48, 0)');
      ctx.fillStyle = lg;
      ctx.beginPath();
      ctx.arc(lx, ly, 68, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = `rgba(255, 230, 178, ${0.88 * flicker})`;
      ctx.fillRect(lx - 4.5, ly - 7, 9, 14);
    }
  }

  // 等距矮石護柱與殘缺橫欄（橫跨石橋時提供明確高速參照物！）
  ctx.fillStyle = '#090E1A';
  for (const b of stage.balustrades) {
    const h = b.broken ? b.h * 0.48 : b.h;
    ctx.fillRect(b.x - 8, GROUND_Y - h, 16, h + 4);
    if (!b.broken) {
      ctx.fillRect(b.x - 11, GROUND_Y - h - 5, 22, 6);
    }
    ctx.fillStyle = 'rgba(165, 200, 240, 0.15)';
    ctx.fillRect(b.x - 8, GROUND_Y - h, 2, h);
    ctx.fillStyle = '#090E1A';
  }
  ctx.restore();

  // 橋墩深淵拱門剪影
  ctx.save();
  ctx.fillStyle = '#04060B';
  ctx.fillRect(-1600, GROUND_Y, 5120, 480);

  for (let i = -3; i <= 6; i++) {
    const ax = i * 480 + 240;
    const archGrad = ctx.createLinearGradient(ax, GROUND_Y + 42, ax, GROUND_Y + 300);
    archGrad.addColorStop(0, '#0C1527');
    archGrad.addColorStop(1, '#040710');
    ctx.fillStyle = archGrad;
    ctx.beginPath();
    ctx.arc(ax, GROUND_Y + 235, 168, Math.PI, 0, false);
    ctx.lineTo(ax + 168, GROUND_Y + 430);
    ctx.lineTo(ax - 168, GROUND_Y + 430);
    ctx.closePath();
    ctx.fill();
  }

  // 石橋上緣石板細節與月光高光邊線
  const deckGrad = ctx.createLinearGradient(0, GROUND_Y - 4, 0, GROUND_Y + 46);
  deckGrad.addColorStop(0, '#1D2B44');
  deckGrad.addColorStop(0.24, '#0E1524');
  deckGrad.addColorStop(1, '#05070D');
  ctx.fillStyle = deckGrad;
  ctx.fillRect(-1600, GROUND_Y - 2, 5120, 48);

  ctx.strokeStyle = 'rgba(6, 9, 16, 0.72)';
  ctx.lineWidth = 2;
  for (const slab of stage.stoneSlabs) {
    ctx.beginPath();
    ctx.moveTo(slab.x, GROUND_Y);
    ctx.lineTo(slab.x - 10, GROUND_Y + 34);
    ctx.stroke();
  }

  const moonRef = ctx.createLinearGradient(WORLD_CX - 760, GROUND_Y, WORLD_CX + 760, GROUND_Y);
  moonRef.addColorStop(0, 'rgba(180, 214, 255, 0)');
  moonRef.addColorStop(0.5, 'rgba(204, 228, 255, 0.34)');
  moonRef.addColorStop(1, 'rgba(180, 214, 255, 0)');
  ctx.fillStyle = moonRef;
  ctx.fillRect(WORLD_CX - 760, GROUND_Y - 2, 1520, 4);

  // 雙雄腳下動態能量地面倒影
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

  // 持久戰損：Act 2 橋面中央龜裂坑痕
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

  // Act 5 換邊煞停對稱刮痕（1.A：左側蒼雷蒼藍刮痕、右側赤焰熾紅刮痕）
  if (skidMarks > 0.01) {
    ctx.save();
    ctx.strokeStyle = `rgba(110, 218, 255, ${0.32 * skidMarks})`;
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    ctx.moveTo(WORLD_CX - 150, GROUND_Y + 2);
    ctx.lineTo(WORLD_CX - 150 - 270 * skidMarks, GROUND_Y + 2);
    ctx.stroke();

    ctx.strokeStyle = `rgba(255, 140, 88, ${0.32 * skidMarks})`;
    ctx.beginPath();
    ctx.moveTo(WORLD_CX + 150, GROUND_Y + 2);
    ctx.lineTo(WORLD_CX + 150 + 270 * skidMarks, GROUND_Y + 2);
    ctx.stroke();
    ctx.restore();
  }

  ctx.restore();
}

/** 4. 繪製前景漂浮火星、雷光微塵 */
export function drawAtmosphereParticles(ctx, width, height, stage, t, cam, windBoost = 1) {
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (const e of stage.embers) {
    const px = ((e.x + t * e.vx * windBoost - cam.x * 0.00042) % 1 + 1) % 1;
    const py = ((e.y + t * e.vy - cam.y * 0.00032 + Math.sin(t * e.freq + e.phase) * 0.02) % 1 + 1) % 1;
    const x = px * width;
    const y = py * height;
    const pulse = 0.55 + 0.45 * Math.sin(t * e.freq * 1.6 + e.phase);
    const alpha = e.alpha * pulse * 0.62;

    if (e.kind === 'flame') {
      ctx.fillStyle = `rgba(255, 108, 48, ${alpha})`;
    } else if (e.kind === 'thunder') {
      ctx.fillStyle = `rgba(88, 206, 255, ${alpha})`;
    } else {
      ctx.fillStyle = `rgba(210, 224, 245, ${alpha * 0.42})`;
    }

    ctx.beginPath();
    if (windBoost > 1.8) {
      ctx.ellipse(x, y, e.r * (1.2 + windBoost * 0.6), e.r * 0.55, -0.14, 0, Math.PI * 2);
    } else {
      ctx.arc(x, y, e.r, 0, Math.PI * 2);
    }
    ctx.fill();
  }
  ctx.restore();
}

/** 5. 繪製電影感窄黑邊（破框大招層於此函式之後繪製） */
export function drawCinemaLetterbox(ctx, width, height, barScale = 1) {
  const h = Math.round(LETTERBOX_BAR_H * clamp(barScale, 0, 1.35));
  if (h <= 0) return;

  ctx.save();
  ctx.fillStyle = '#030407';
  ctx.fillRect(0, 0, width, h);
  ctx.fillRect(0, height - h, width, h);

  ctx.fillStyle = 'rgba(180, 210, 245, 0.08)';
  ctx.fillRect(0, h, width, 1);
  ctx.fillRect(0, height - h - 1, width, 1);
  ctx.restore();
}

/** 柔和暗角集中視線 */
export function drawCinematicVignette(ctx, width, height, strength = 0.46) {
  const cx = width / 2;
  const cy = height / 2;
  const r = Math.hypot(cx, cy);
  const vig = ctx.createRadialGradient(cx, cy, r * 0.42, cx, cy, r);
  vig.addColorStop(0, 'rgba(0, 0, 0, 0)');
  vig.addColorStop(1, `rgba(2, 4, 10, ${clamp(strength, 0, 0.85)})`);
  ctx.fillStyle = vig;
  ctx.fillRect(0, 0, width, height);
}

export function getLetterboxScale(t, duration) {
  const fadeIn = ease.outCubic(invLerp(0, 0.65, t));
  const fadeOut = ease.outCubic(invLerp(duration, duration - 0.55, t));
  return Math.min(fadeIn, fadeOut) * 1.0;
}
