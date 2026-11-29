/**
 * 004-sword-duel — 決定性動漫級戰鬥特效引擎（VFX）
 * 涵蓋：多層弧形刀光絲帶（火舌／分形閃電）、雙雄蓄力光柱與雷域、高空 Z 字流光對撞、
 * 事件驅動衝擊波／拋物線火星／碎石／塵浪、全畫面空間斬裂、速度線與黑白高反差衝擊幀（Impact Frames）。
 */

import { clamp, ease, invLerp, lerp } from '../../engine/core.js';
import { computeFighterSkeleton, FIGHTER_PALETTES } from './fighter-rig.js';

/** 決定性快速雜湊（回傳 0..1，取代 Math.random 確保 100% 可重現） */
export function hash01(n) {
  const x = Math.sin(n * 127.1 + 311.7) * 43758.5453123;
  return x - Math.floor(x);
}

/** 建立決定性事件粒子種子庫 */
export function createVfxPool(rng) {
  const sparks = Array.from({ length: 120 }, () => ({
    angleOffset: (rng() - 0.5) * Math.PI * 2,
    speed: 260 + rng() * 1120,
    gravity: 520 + rng() * 480,
    drag: 1.6 + rng() * 2.4,
    len: 14 + rng() * 46,
    width: 1.6 + rng() * 3.0,
    colorRoll: rng(),
    lifeScale: 0.55 + rng() * 0.55,
  }));

  const debris = Array.from({ length: 36 }, () => ({
    vx: (rng() - 0.5) * 980,
    vy: -360 - rng() * 760,
    rotSpeed: (rng() - 0.5) * 14,
    size: 7 + rng() * 20,
    sides: 4 + Math.floor(rng() * 3),
    seed: rng() * 100,
  }));

  const speedRays = Array.from({ length: 68 }, (_, i) => ({
    angle: (i / 68) * Math.PI * 2 + (rng() - 0.5) * 0.06,
    innerFrac: 0.24 + rng() * 0.34,
    thick: 2.2 + rng() * 7.5,
    phase: rng() * 100,
  }));

  return { sparks, debris, speedRays };
}

/** 決定性分形折線閃電（支援多層電光與自然分叉） */
export function drawFractalLightning(ctx, x1, y1, x2, y2, {
  seed = 1,
  jitter = 32,
  steps = 12,
  width = 3.2,
  colorOuter = '#38BDF8',
  colorCore = '#F0FDFF',
  alpha = 1,
  branches = 2,
} = {}) {
  if (alpha <= 0.02) return;
  const dx = x2 - x1;
  const dy = y2 - y1;
  const dist = Math.hypot(dx, dy);
  if (dist < 4) return;
  const nx = -dy / dist;
  const ny = dx / dist;

  const pts = [{ x: x1, y: y1 }];
  for (let i = 1; i < steps; i++) {
    const u = i / steps;
    const env = Math.sin(u * Math.PI);
    const offset = (hash01(seed * 71.3 + i * 19.7) - 0.5) * 2 * jitter * env;
    pts.push({
      x: lerp(x1, x2, u) + nx * offset,
      y: lerp(y1, y2, u) + ny * offset,
    });
  }
  pts.push({ x: x2, y: y2 });

  const strokePath = (list, strokeStyle, lineW, a) => {
    ctx.save();
    ctx.globalAlpha *= a;
    ctx.strokeStyle = strokeStyle;
    ctx.lineWidth = lineW;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(list[0].x, list[0].y);
    for (let i = 1; i < list.length; i++) ctx.lineTo(list[i].x, list[i].y);
    ctx.stroke();
    ctx.restore();
  };

  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  strokePath(pts, colorOuter, width * 3.4, alpha * 0.34);
  strokePath(pts, colorOuter, width * 1.45, alpha * 0.85);
  strokePath(pts, colorCore, width * 0.65, alpha);

  // 分叉細電弧
  for (let b = 0; b < branches; b++) {
    const idx = Math.floor(lerp(2, pts.length - 3, hash01(seed * 31 + b * 17.3)));
    const start = pts[idx];
    const bAngle = Math.atan2(dy, dx) + (hash01(seed * 53 + b * 9.1) > 0.5 ? 1 : -1) * (0.45 + hash01(seed + b * 4.3) * 0.65);
    const bLen = dist * (0.22 + hash01(seed * 11 + b * 7.7) * 0.24);
    const bPts = [start];
    for (let k = 1; k <= 4; k++) {
      const f = k / 4;
      const bOff = (hash01(seed * 97 + b * 41 + k * 13) - 0.5) * jitter * 0.7;
      bPts.push({
        x: start.x + Math.cos(bAngle) * bLen * f - Math.sin(bAngle) * bOff,
        y: start.y + Math.sin(bAngle) * bLen * f + Math.cos(bAngle) * bOff,
      });
    }
    strokePath(bPts, colorOuter, width * 1.1, alpha * 0.55);
    strokePath(bPts, colorCore, width * 0.45, alpha * 0.72);
  }
  ctx.restore();
}

/**
 * 1. 繪製多層弧形刀光絲帶（Blade Trail Ribbon）
 * 紅方附帶灼熱火舌與飛散火星；藍方附帶尖銳分形電弧！
 */
export function drawBladeTrail(ctx, kind, simT, getPoseAt) {
  const curPose = getPoseAt(simT);
  const strength = clamp(curPose.trailStrength ?? 0, 0, 1.4);
  if (strength <= 0.04 || (curPose.sheathed ?? 0) > 0.7) return;

  const palette = FIGHTER_PALETTES[kind];
  const samples = 20;
  const windowSec = 0.135;
  const outer = [];
  const inner = [];

  for (let i = 0; i < samples; i++) {
    const frac = i / (samples - 1); // 0 = 最新(劍尖), 1 = 尾端
    const st = Math.max(0, simT - frac * windowSec);
    const p = getPoseAt(st);
    const skel = computeFighterSkeleton(p);
    // 越接近尾端越向劍尖收窄，形成凌厲彎月弧形
    const innerMix = lerp(0.16, 0.86, Math.pow(frac, 0.72));
    outer.push(skel.swordTip);
    inner.push({
      x: lerp(skel.swordGuard.x, skel.swordTip.x, innerMix),
      y: lerp(skel.swordGuard.y, skel.swordTip.y, innerMix),
    });
  }

  // 檢查總揮動距離，靜止時不繪製雜訊
  let travel = 0;
  for (let i = 1; i < outer.length; i++) {
    travel += Math.hypot(outer[i].x - outer[i - 1].x, outer[i].y - outer[i - 1].y);
  }
  if (travel < 24) return;

  const drawRibbonPoly = (outerList, innerList, fillStyle, alpha) => {
    ctx.save();
    ctx.globalAlpha = clamp(alpha, 0, 1);
    ctx.beginPath();
    ctx.moveTo(outerList[0].x, outerList[0].y);
    for (let i = 1; i < outerList.length; i++) ctx.lineTo(outerList[i].x, outerList[i].y);
    for (let i = innerList.length - 1; i >= 0; i--) ctx.lineTo(innerList[i].x, innerList[i].y);
    ctx.closePath();
    ctx.fillStyle = fillStyle;
    ctx.fill();
    ctx.restore();
  };

  ctx.save();
  ctx.globalCompositeOperation = 'lighter';

  // 外層寬泛元素光暈
  const gradOuter = ctx.createLinearGradient(
    outer[0].x, outer[0].y,
    outer[outer.length - 1].x, outer[outer.length - 1].y
  );
  if (kind === 'flame') {
    gradOuter.addColorStop(0, 'rgba(255, 118, 42, 0.78)');
    gradOuter.addColorStop(0.45, 'rgba(232, 48, 22, 0.42)');
    gradOuter.addColorStop(1, 'rgba(180, 22, 12, 0)');
  } else {
    gradOuter.addColorStop(0, 'rgba(92, 218, 255, 0.82)');
    gradOuter.addColorStop(0.45, 'rgba(28, 138, 245, 0.44)');
    gradOuter.addColorStop(1, 'rgba(16, 72, 200, 0)');
  }
  drawRibbonPoly(outer, inner, gradOuter, 0.92 * strength);

  // 中層熾熱亮面
  const midInner = outer.map((pt, i) => ({
    x: lerp(pt.x, inner[i].x, 0.56),
    y: lerp(pt.y, inner[i].y, 0.56),
  }));
  const gradMid = ctx.createLinearGradient(
    outer[0].x, outer[0].y,
    outer[Math.floor(samples * 0.78)].x, outer[Math.floor(samples * 0.78)].y
  );
  if (kind === 'flame') {
    gradMid.addColorStop(0, 'rgba(255, 244, 198, 0.96)');
    gradMid.addColorStop(0.5, 'rgba(255, 152, 52, 0.65)');
    gradMid.addColorStop(1, 'rgba(255, 62, 24, 0)');
  } else {
    gradMid.addColorStop(0, 'rgba(235, 253, 255, 0.96)');
    gradMid.addColorStop(0.5, 'rgba(96, 216, 255, 0.68)');
    gradMid.addColorStop(1, 'rgba(32, 136, 255, 0)');
  }
  drawRibbonPoly(outer, midInner, gradMid, 0.95 * strength);

  // 刃鋒最外沿銳利白熾弧線
  ctx.strokeStyle = palette.bladeHot;
  ctx.lineWidth = 4.2 * clamp(strength, 0.5, 1.2);
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(outer[0].x, outer[0].y);
  for (let i = 1; i < Math.floor(samples * 0.68); i++) {
    ctx.lineTo(outer[i].x, outer[i].y);
  }
  ctx.stroke();

  // 元素專屬刀光細節：火舌火星 vs 躍動分形閃電
  const tickBucket = Math.floor(simT * 30);
  if (kind === 'flame') {
    for (let i = 1; i < samples - 3; i += 2) {
      const frac = i / samples;
      const pt = outer[i];
      const next = outer[i + 1];
      const vx = pt.x - next.x;
      const vy = pt.y - next.y;
      const vLen = Math.hypot(vx, vy) || 1;
      const flare = (1 - frac) * (14 + hash01(tickBucket * 13 + i * 7.1) * 28) * strength;
      const fx = pt.x + (-vy / vLen) * (hash01(tickBucket + i * 3.7) - 0.5) * flare - (vx / vLen) * flare * 0.4;
      const fy = pt.y + (vx / vLen) * (hash01(tickBucket + i * 5.9) - 0.5) * flare - flare * 0.55;
      ctx.fillStyle = `rgba(255, 178, 72, ${(1 - frac) * 0.85 * strength})`;
      ctx.beginPath();
      ctx.arc(fx, fy, (2.2 + (1 - frac) * 4.2), 0, Math.PI * 2);
      ctx.fill();
    }
  } else {
    drawFractalLightning(ctx, outer[0].x, outer[0].y, outer[Math.floor(samples * 0.55)].x, outer[Math.floor(samples * 0.55)].y, {
      seed: tickBucket * 1.7 + 3,
      jitter: 24 * strength,
      steps: 8,
      width: 2.6,
      colorOuter: '#38BDF8',
      colorCore: '#F0FDFF',
      alpha: 0.9 * strength,
      branches: 2,
    });
    drawFractalLightning(ctx, outer[3].x, outer[3].y, outer[samples - 4].x, outer[samples - 4].y, {
      seed: tickBucket * 2.3 + 11,
      jitter: 18 * strength,
      steps: 7,
      width: 1.9,
      colorOuter: '#60A5FA',
      colorCore: '#E0F7FF',
      alpha: 0.62 * strength,
      branches: 1,
    });
  }

  ctx.restore();
}

/**
 * 2. 繪製高張力蓄力氣場（Act 4 熾焰光柱 vs 蒼雷領域）
 */
export function drawChargeAura(ctx, kind, skel, t, intensity = 0) {
  const power = clamp(intensity, 0, 1.5);
  if (power <= 0.03) return;
  const cx = skel.shoulder.x;
  const cy = skel.shoulder.y;
  const bucket = Math.floor(t * 28);

  ctx.save();
  ctx.globalCompositeOperation = 'lighter';

  if (kind === 'flame') {
    // 沖天熾焰能量柱（柔和水平羽化光柱＋多層搖曳火焰舌，無生硬矩形邊緣）
    const pillarW = (110 + power * 115) * (0.94 + 0.06 * Math.sin(t * 34));
    const pillarH = 560 * power;
    const hGrad = ctx.createRadialGradient(cx, cy - pillarH * 0.25, 16, cx, cy - pillarH * 0.25, pillarW * 1.35);
    hGrad.addColorStop(0, `rgba(255, 168, 62, ${0.46 * power})`);
    hGrad.addColorStop(0.45, `rgba(255, 76, 26, ${0.28 * power})`);
    hGrad.addColorStop(1, 'rgba(200, 28, 12, 0)');
    ctx.save();
    ctx.translate(cx, cy - pillarH * 0.22);
    ctx.scale(0.68, 2.35);
    ctx.fillStyle = hGrad;
    ctx.beginPath();
    ctx.arc(0, 0, pillarW * 1.15, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // 7 道決定性翻騰尖銳火舌（淚滴圓底無平切邊，動漫感熾焰燃燒輪廓）
    for (let f = 0; f < 7; f++) {
      const fNorm = (f / 6) - 0.5; // -0.5 .. +0.5
      const baseX = cx + fNorm * pillarW * 0.68;
      const baseY = cy + 36 - Math.abs(fNorm) * 44;
      const sway = Math.sin(t * (12 + f * 2.1) + f * 1.7) * (28 + f * 4);
      const tongueH = pillarH * (0.46 + (1 - Math.abs(fNorm) * 1.35) * 0.54) * (0.86 + 0.14 * Math.sin(t * 19 + f * 3.1));
      const halfBase = (20 + (1 - Math.abs(fNorm)) * 26) * power;
      const fGrad = ctx.createLinearGradient(baseX, baseY + halfBase * 0.7, baseX + sway, baseY - tongueH);
      fGrad.addColorStop(0, 'rgba(255, 110, 32, 0)');
      fGrad.addColorStop(0.18, `rgba(255, 224, 152, ${0.48 * power})`);
      fGrad.addColorStop(0.45, `rgba(255, 96, 32, ${0.42 * power})`);
      fGrad.addColorStop(1, 'rgba(210, 26, 12, 0)');
      ctx.fillStyle = fGrad;
      ctx.beginPath();
      ctx.moveTo(baseX, baseY + halfBase * 0.65);
      ctx.quadraticCurveTo(baseX - halfBase * 1.15, baseY - halfBase * 0.25, baseX + sway, baseY - tongueH);
      ctx.quadraticCurveTo(baseX + halfBase * 1.15, baseY - halfBase * 0.25, baseX, baseY + halfBase * 0.65);
      ctx.closePath();
      ctx.fill();
    }

    // 內核火球＋跳動高光
    const coreG = ctx.createRadialGradient(cx, cy, 8, cx, cy, 175 * power);
    coreG.addColorStop(0, `rgba(255, 246, 210, ${0.72 * power})`);
    coreG.addColorStop(0.35, `rgba(255, 96, 36, ${0.48 * power})`);
    coreG.addColorStop(1, 'rgba(255, 42, 16, 0)');
    ctx.fillStyle = coreG;
    ctx.beginPath();
    ctx.arc(cx, cy, 175 * power, 0, Math.PI * 2);
    ctx.fill();

    // 螺旋上升火焰氣環
    for (let i = 0; i < 4; i++) {
      const cycle = ((t * 2.2 + i * 0.25) % 1);
      const ry = cy + 75 - cycle * 380 * power;
      const rx = (52 + Math.sin(cycle * Math.PI) * 78) * power;
      ctx.strokeStyle = `rgba(255, 185, 84, ${(1 - cycle) * 0.65 * power})`;
      ctx.lineWidth = 3.2;
      ctx.beginPath();
      ctx.ellipse(cx, ry, rx, rx * 0.24, 0, 0, Math.PI * 2);
      ctx.stroke();
    }

    // 匯聚至劍身的熾熱火星流
    for (let i = 0; i < 18; i++) {
      const cyc = ((t * 1.9 + i * 0.137) % 1);
      const ang = i * 2.39996 + t * 2.4;
      const dist = lerp(240, 14, ease.inQuad(cyc)) * power;
      const px = cx + Math.cos(ang) * dist;
      const py = cy + Math.sin(ang) * dist * 0.72;
      ctx.fillStyle = `rgba(255, 212, 128, ${Math.sin(cyc * Math.PI) * 0.9 * power})`;
      ctx.beginPath();
      ctx.arc(px, py, 2.5 + (1 - cyc) * 3.2, 0, Math.PI * 2);
      ctx.fill();
    }
  } else {
    // 蒼藍高壓雷電領域與放射閃電網
    const domeR = (145 + power * 95) * (0.95 + 0.05 * Math.sin(t * 42));
    const domeG = ctx.createRadialGradient(cx, cy, 10, cx, cy, domeR * 1.45);
    domeG.addColorStop(0, `rgba(232, 253, 255, ${0.65 * power})`);
    domeG.addColorStop(0.32, `rgba(56, 196, 255, ${0.42 * power})`);
    domeG.addColorStop(0.7, `rgba(20, 104, 224, ${0.18 * power})`);
    domeG.addColorStop(1, 'rgba(16, 72, 180, 0)');
    ctx.fillStyle = domeG;
    ctx.beginPath();
    ctx.arc(cx, cy, domeR * 1.45, 0, Math.PI * 2);
    ctx.fill();

    // 6 道朝四周與天際竄出的狂暴分形閃電
    for (let i = 0; i < 7; i++) {
      const ang = (i / 7) * Math.PI * 2 + hash01(bucket * 17 + i * 5.3) * 0.55;
      const reach = (165 + hash01(bucket * 11 + i * 9.7) * 210) * power;
      drawFractalLightning(
        ctx,
        cx,
        cy,
        cx + Math.cos(ang) * reach,
        cy + Math.sin(ang) * reach,
        {
          seed: bucket * 3.1 + i * 19,
          jitter: 36 * power,
          steps: 9,
          width: 2.8,
          colorOuter: '#38BDF8',
          colorCore: '#F0FDFF',
          alpha: 0.88 * power,
          branches: 2,
        }
      );
    }

    // 脈衝電環
    for (let i = 0; i < 3; i++) {
      const cyc = ((t * 2.6 + i * 0.33) % 1);
      const r = lerp(24, domeR * 1.25, ease.outExpo(cyc));
      ctx.strokeStyle = `rgba(128, 228, 255, ${(1 - cyc) * 0.72 * power})`;
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.stroke();
    }
  }

  ctx.restore();
}

/**
 * 3. 高空 Z 字高速瞬閃流光軌跡（Act 3 雲海巨月連閃對撞）
 */
export function drawAerialClashBeams(ctx, beams, realT) {
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';

  for (const b of beams) {
    const dt = realT - b.t0;
    const dur = Math.max(0.05, b.t1 - b.t0);
    const fadeDur = b.fade ?? 0.52;
    if (dt < 0 || dt > dur + fadeDur) continue;

    const headEase = b.easeFn || ease.outQuart;
    const headU = headEase(clamp(dt / dur, 0, 1));
    const tailU = ease.inQuad(clamp((dt - dur * 0.25) / (dur * 0.75 + fadeDur), 0, 1));
    const alpha = dt <= dur ? 1 : clamp(1 - (dt - dur) / fadeDur, 0, 1);

    const sx = lerp(b.x0, b.x1, tailU);
    const sy = lerp(b.y0, b.y1, tailU);
    const ex = lerp(b.x0, b.x1, headU);
    const ey = lerp(b.y0, b.y1, headU);

    const isFlame = b.kind === 'flame';
    const outerColor = isFlame ? '#FF4D24' : '#38BDF8';
    const coreColor = isFlame ? '#FFF2C6' : '#ECFEFF';
    const baseW = b.width ?? 16;

    // 外光柱
    const grad = ctx.createLinearGradient(sx, sy, ex, ey);
    grad.addColorStop(0, 'rgba(0,0,0,0)');
    grad.addColorStop(0.55, outerColor);
    grad.addColorStop(1, coreColor);

    ctx.globalAlpha = alpha * 0.78;
    ctx.strokeStyle = grad;
    ctx.lineWidth = baseW * 2.2;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(sx, sy);
    ctx.lineTo(ex, ey);
    ctx.stroke();

    // 銳利白熾中軸
    ctx.globalAlpha = alpha;
    ctx.strokeStyle = coreColor;
    ctx.lineWidth = baseW * 0.42;
    ctx.beginPath();
    ctx.moveTo(sx, sy);
    ctx.lineTo(ex, ey);
    ctx.stroke();

    // 若為蒼雷流光，伴隨高壓閃電絲
    if (!isFlame && alpha > 0.2) {
      drawFractalLightning(ctx, sx, sy, ex, ey, {
        seed: Math.floor(realT * 30) + b.t0 * 17,
        jitter: 26,
        steps: 8,
        width: 2.4,
        alpha: alpha * 0.85,
        branches: 1,
      });
    }
  }
  ctx.restore();
}

/** 輔助：繪製動漫感 4 向＋對角星芒十字閃光 */
function drawStarFlare(ctx, x, y, radius, alpha, angle = 0, tintA = '#FF6A33', tintB = '#5CE1FF') {
  if (alpha <= 0.01 || radius <= 2) return;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.globalCompositeOperation = 'lighter';
  ctx.globalAlpha = clamp(alpha, 0, 1);

  // 核心泛光球
  const g = ctx.createRadialGradient(0, 0, 1, 0, 0, radius * 0.42);
  g.addColorStop(0, '#FFFFFF');
  g.addColorStop(0.45, tintA);
  g.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(0, 0, radius * 0.42, 0, Math.PI * 2);
  ctx.fill();

  // 水平主光針（Anamorphic Flare）
  const drawSpike = (len, thick, rot, fill) => {
    ctx.save();
    ctx.rotate(rot);
    ctx.fillStyle = fill;
    ctx.beginPath();
    ctx.moveTo(-len, 0);
    ctx.quadraticCurveTo(0, -thick, len, 0);
    ctx.quadraticCurveTo(0, thick, -len, 0);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  };

  drawSpike(radius * 1.25, radius * 0.055, 0, tintB);
  drawSpike(radius * 0.92, radius * 0.048, Math.PI / 2, tintA);
  drawSpike(radius * 0.56, radius * 0.035, Math.PI / 4, '#FFFFFF');
  drawSpike(radius * 0.56, radius * 0.035, -Math.PI / 4, '#FFFFFF');
  drawSpike(radius * 0.96, radius * 0.028, 0, '#FFFFFF');
  drawSpike(radius * 0.68, radius * 0.025, Math.PI / 2, '#FFFFFF');

  ctx.restore();
}

/**
 * 4. 繪製決定性衝擊事件爆發（火花、壓扁衝擊波、碎石、塵浪、空間斬裂）
 * @param {boolean} breakFrameOnly - false 為世界空間常規層；true 為黑邊上方之「破框大招層」
 */
export function drawImpactEvents(ctx, events, realT, pool, { breakFrameOnly = false } = {}) {
  for (let idx = 0; idx < events.length; idx++) {
    const ev = events[idx];
    const isBreak = Boolean(ev.breakFrame);
    if (isBreak !== breakFrameOnly) continue;

    const dt = realT - ev.t;
    const dur = ev.duration ?? 0.65;
    if (dt < 0 || dt > dur) continue;
    const u = clamp(dt / dur, 0, 1);
    const power = ev.intensity ?? 1.0;

    if (ev.type === 'clash' || ev.type === 'aerial-burst') {
      const isAerial = ev.type === 'aerial-burst';
      const ringR = lerp(12, (isAerial ? 290 : 185) * power, ease.outExpo(u));
      const ringAlpha = Math.pow(1 - u, 1.35);

      ctx.save();
      ctx.globalCompositeOperation = 'lighter';

      // 透視壓扁衝擊波雙環
      ctx.save();
      ctx.translate(ev.x, ev.y);
      ctx.rotate(ev.angle ?? -0.25);
      ctx.strokeStyle = `rgba(255, 245, 225, ${ringAlpha * 0.95})`;
      ctx.lineWidth = lerp(8 * power, 1.2, u);
      ctx.beginPath();
      ctx.ellipse(0, 0, ringR, ringR * (isAerial ? 0.56 : 0.36), 0, 0, Math.PI * 2);
      ctx.stroke();

      if (u > 0.04) {
        const ring2R = lerp(8, (isAerial ? 380 : 250) * power, ease.outExpo(clamp(u * 0.88, 0, 1)));
        ctx.strokeStyle = idx % 2 === 0
          ? `rgba(255, 102, 46, ${ringAlpha * 0.68})`
          : `rgba(74, 212, 255, ${ringAlpha * 0.68})`;
        ctx.lineWidth = lerp(5 * power, 0.8, u);
        ctx.beginPath();
        ctx.ellipse(0, 0, ring2R, ring2R * (isAerial ? 0.85 : 0.72), 0, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.restore();

      // 十字高光星芒
      if (u < 0.42) {
        const fu = u / 0.42;
        const flareR = lerp(195, 45, ease.outCubic(fu)) * power * (isAerial ? 1.35 : 1.0);
        drawStarFlare(ctx, ev.x, ev.y, flareR, 1 - fu, (ev.angle ?? 0) + 0.18);
      }

      // 決定性拋物線高速長火星拖尾（紅金＋電藍交錯）
      const sparkCount = Math.min(pool.sparks.length, Math.round((isAerial ? 46 : 32) * power));
      for (let s = 0; s < sparkCount; s++) {
        const sp = pool.sparks[(s + idx * 17) % pool.sparks.length];
        const sLife = dur * sp.lifeScale;
        if (dt > sLife) continue;
        const su = dt / sLife;
        const speed = sp.speed * (0.72 + 0.45 * power);
        const ang = sp.angleOffset;
        const vx = Math.cos(ang) * speed;
        const vy = Math.sin(ang) * speed;

        const posAt = (tau) => {
          const damp = (1 - Math.exp(-sp.drag * tau)) / sp.drag;
          return {
            x: ev.x + vx * damp,
            y: ev.y + vy * damp + 0.5 * sp.gravity * tau * tau,
          };
        };

        const pHead = posAt(dt);
        const pTail = posAt(Math.max(0, dt - 0.026));
        const sa = Math.pow(1 - su, 1.25);

        ctx.strokeStyle = sp.colorRoll < 0.42
          ? `rgba(255, 138, 56, ${sa})`
          : sp.colorRoll < 0.82
            ? `rgba(88, 218, 255, ${sa})`
            : `rgba(255, 252, 240, ${sa})`;
        ctx.lineWidth = sp.width * (1 - su * 0.55);
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(pTail.x, pTail.y);
        ctx.lineTo(pHead.x, pHead.y);
        ctx.stroke();
      }

      // 偶發瞬間電弧火花
      if (u < 0.32 && isAerial) {
        drawFractalLightning(
          ctx,
          ev.x - 130 * power,
          ev.y - 60 * power,
          ev.x + 130 * power,
          ev.y + 60 * power,
          {
            seed: Math.floor(realT * 30) + idx * 29,
            jitter: 34 * power,
            steps: 8,
            width: 2.5,
            alpha: (1 - u / 0.32) * 0.9,
            branches: 2,
          }
        );
      }

      ctx.restore();
    } else if (ev.type === 'heavy-ground') {
      // 地面重擊：橫向氣浪＋沖天衝擊柱＋旋轉飛起碎石
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';

      // 橫向貼地巨大氣浪盤
      const waveW = lerp(30, 820 * power, ease.outExpo(u));
      const waveH = lerp(18, 95 * power, ease.outExpo(u));
      const alpha = Math.pow(1 - u, 1.2);
      ctx.strokeStyle = `rgba(255, 224, 175, ${alpha * 0.9})`;
      ctx.lineWidth = lerp(14, 1.5, u);
      ctx.beginPath();
      ctx.ellipse(ev.x, ev.y, waveW, waveH, 0, Math.PI, Math.PI * 2);
      ctx.stroke();

      // 內圈熾紅/蒼藍衝擊拱頂
      const domeR = lerp(24, 340 * power, ease.outExpo(u));
      const domeG = ctx.createRadialGradient(ev.x, ev.y, 10, ev.x, ev.y, domeR);
      domeG.addColorStop(0, `rgba(255, 248, 225, ${alpha * 0.72})`);
      domeG.addColorStop(0.45, `rgba(255, 96, 42, ${alpha * 0.38})`);
      domeG.addColorStop(0.75, `rgba(56, 196, 255, ${alpha * 0.25})`);
      domeG.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = domeG;
      ctx.beginPath();
      ctx.arc(ev.x, ev.y, domeR, Math.PI, Math.PI * 2);
      ctx.fill();

      // 飛濺火星
      for (let s = 0; s < 48; s++) {
        const sp = pool.sparks[(s + 40) % pool.sparks.length];
        const ang = -Math.PI * (0.08 + hash01(s * 7.3 + idx) * 0.84);
        const spd = sp.speed * 0.92;
        const pH = {
          x: ev.x + Math.cos(ang) * spd * dt,
          y: ev.y + Math.sin(ang) * spd * dt + 0.5 * 980 * dt * dt,
        };
        const tPrev = Math.max(0, dt - 0.025);
        const pT = {
          x: ev.x + Math.cos(ang) * spd * tPrev,
          y: ev.y + Math.sin(ang) * spd * tPrev + 0.5 * 980 * tPrev * tPrev,
        };
        if (pH.y > ev.y + 18) continue;
        ctx.strokeStyle = s % 2 === 0 ? `rgba(255, 132, 54, ${alpha})` : `rgba(88, 214, 255, ${alpha})`;
        ctx.lineWidth = 2.6 * (1 - u * 0.5);
        ctx.beginPath();
        ctx.moveTo(pT.x, pT.y);
        ctx.lineTo(pH.x, pH.y);
        ctx.stroke();
      }
      ctx.restore();

      // 實心翻飛碎石塊（非 lighter，保留剪影實體重量感！）
      ctx.save();
      const rockCount = Math.min(pool.debris.length, Math.round(24 * power));
      for (let d = 0; d < rockCount; d++) {
        const rk = pool.debris[d];
        const rx = ev.x + rk.vx * dt;
        const ry = ev.y - 6 + rk.vy * dt + 0.5 * 1120 * dt * dt;
        if (ry > ev.y + 22) continue;
        const rAlpha = clamp(1 - Math.max(0, u - 0.65) / 0.35, 0, 1);
        ctx.save();
        ctx.globalAlpha = rAlpha;
        ctx.translate(rx, ry);
        ctx.rotate(rk.rotSpeed * dt + rk.seed);
        ctx.fillStyle = '#0A101C';
        ctx.strokeStyle = d % 2 === 0 ? 'rgba(255, 128, 66, 0.55)' : 'rgba(110, 214, 255, 0.55)';
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        for (let k = 0; k < rk.sides; k++) {
          const a = (k / rk.sides) * Math.PI * 2;
          const rad = rk.size * (0.65 + hash01(rk.seed + k * 4.1) * 0.5);
          if (k === 0) ctx.moveTo(Math.cos(a) * rad, Math.sin(a) * rad);
          else ctx.lineTo(Math.cos(a) * rad, Math.sin(a) * rad);
        }
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      }
      ctx.restore();
    } else if (ev.type === 'slide-dust') {
      // Act 5 落地滑行橫掃塵浪
      const dir = ev.dir ?? 1;
      ctx.save();
      for (let i = 0; i < 11; i++) {
        const delay = i * 0.04;
        const localT = dt - delay;
        if (localT < 0) continue;
        const pu = clamp(localT / (dur - delay), 0, 1);
        const px = ev.x + dir * (i * 22 + localT * 115);
        const py = ev.y - 6 - ease.outQuad(pu) * (32 + (i % 3) * 18);
        const rad = lerp(18, 66, ease.outCubic(pu));
        const a = Math.sin(pu * Math.PI) * 0.34;
        const dg = ctx.createRadialGradient(px, py, 2, px, py, rad);
        dg.addColorStop(0, `rgba(148, 174, 212, ${a})`);
        dg.addColorStop(1, 'rgba(60, 80, 110, 0)');
        ctx.fillStyle = dg;
        ctx.beginPath();
        ctx.arc(px, py, rad, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    } else if (ev.type === 'climax-nova') {
      // 終極必殺破框爆震（Break the Frame！直接突破電影黑邊！）
      const alpha = Math.pow(1 - u, 1.15);
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';

      // 三層巨型破框衝擊波環
      const rings = [
        { maxR: 1380, color: 'rgba(255, 92, 42, ', w: 22, delay: 0.0 },
        { maxR: 1220, color: 'rgba(62, 206, 255, ', w: 18, delay: 0.03 },
        { maxR: 980,  color: 'rgba(255, 252, 240, ', w: 14, delay: 0.06 },
      ];
      for (const rg of rings) {
        const ru = clamp((u - rg.delay) / (1 - rg.delay), 0, 1);
        if (ru <= 0) continue;
        const rad = lerp(28, rg.maxR * power, ease.outExpo(ru));
        ctx.strokeStyle = `${rg.color}${Math.pow(1 - ru, 1.3) * 0.92})`;
        ctx.lineWidth = lerp(rg.w, 1.4, ru);
        ctx.beginPath();
        ctx.ellipse(ev.x, ev.y, rad, rad * 0.68, ev.angle ?? -0.22, 0, Math.PI * 2);
        ctx.stroke();
      }

      // 全畫面斜向空間撕裂斬痕（紅藍色散雙邊＋白熾裂心）
      const slashAng = ev.angle ?? -0.24;
      const slashLen = lerp(260, 2600, ease.outExpo(clamp(u * 2.4, 0, 1)));
      const slashWidth = lerp(88, 2, ease.outCubic(u)) * power;
      const slashAlpha = clamp(1 - Math.max(0, u - 0.15) / 0.85, 0, 1);

      ctx.save();
      ctx.translate(ev.x, ev.y);
      ctx.rotate(slashAng);

      // 熾焰上緣色散裂光
      ctx.fillStyle = `rgba(255, 76, 32, ${slashAlpha * 0.78})`;
      ctx.beginPath();
      ctx.moveTo(-slashLen * 0.5, -6);
      ctx.quadraticCurveTo(0, -slashWidth * 1.15, slashLen * 0.5, -6);
      ctx.lineTo(slashLen * 0.5, 4);
      ctx.quadraticCurveTo(0, -slashWidth * 0.15, -slashLen * 0.5, 4);
      ctx.closePath();
      ctx.fill();

      // 蒼雷下緣色散裂光
      ctx.fillStyle = `rgba(56, 204, 255, ${slashAlpha * 0.82})`;
      ctx.beginPath();
      ctx.moveTo(-slashLen * 0.5, 6);
      ctx.quadraticCurveTo(0, slashWidth * 1.15, slashLen * 0.5, 6);
      ctx.lineTo(slashLen * 0.5, -4);
      ctx.quadraticCurveTo(0, slashWidth * 0.15, -slashLen * 0.5, -4);
      ctx.closePath();
      ctx.fill();

      // 銳利白熾空間斬裂核心
      ctx.fillStyle = `rgba(255, 255, 255, ${slashAlpha})`;
      ctx.beginPath();
      ctx.moveTo(-slashLen * 0.5, 0);
      ctx.quadraticCurveTo(0, -slashWidth * 0.38, slashLen * 0.5, 0);
      ctx.quadraticCurveTo(0, slashWidth * 0.38, -slashLen * 0.5, 0);
      ctx.closePath();
      ctx.fill();
      ctx.restore();

      // 巨型中心星芒閃光
      if (u < 0.55) {
        drawStarFlare(ctx, ev.x, ev.y, lerp(520, 110, ease.outCubic(u / 0.55)) * power, 1 - u / 0.55, slashAng);
      }

      // 84 道破框四散高速長火星
      for (let s = 0; s < 84; s++) {
        const sp = pool.sparks[s % pool.sparks.length];
        const spd = sp.speed * 1.45;
        const ang = sp.angleOffset;
        const pos = (tau) => {
          const damp = (1 - Math.exp(-1.75 * tau)) / 1.75;
          return {
            x: ev.x + Math.cos(ang) * spd * damp,
            y: ev.y + Math.sin(ang) * spd * damp + 0.5 * 220 * tau * tau,
          };
        };
        const pH = pos(dt);
        const pT = pos(Math.max(0, dt - 0.035));
        ctx.strokeStyle = s % 3 === 0
          ? `rgba(255, 116, 48, ${alpha})`
          : s % 3 === 1
            ? `rgba(74, 214, 255, ${alpha})`
            : `rgba(255, 255, 255, ${alpha})`;
        ctx.lineWidth = (2.2 + (s % 3) * 1.1) * (1 - u * 0.55);
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(pT.x, pT.y);
        ctx.lineTo(pH.x, pH.y);
        ctx.stroke();
      }

      // 兩道破框狂暴閃電沿裂痕竄動
      if (u < 0.45) {
        const la = 1 - u / 0.45;
        const ca = Math.cos(slashAng);
        const sa = Math.sin(slashAng);
        drawFractalLightning(
          ctx,
          ev.x - ca * 760,
          ev.y - sa * 760,
          ev.x + ca * 760,
          ev.y + sa * 760,
          {
            seed: Math.floor(realT * 30) + 77,
            jitter: 62,
            steps: 14,
            width: 3.6,
            alpha: la * 0.92,
            branches: 3,
          }
        );
      }

      ctx.restore();
    }
  }
}

/**
 * 5. 繪製動漫感放射狀速度線（高速突進、騰空俯衝、衝擊瞬間）
 */
export function drawSpeedLines(ctx, width, height, cx, cy, t, pool, intensity = 0, {
  color = 'rgba(220, 238, 255, 1)',
  blend = 'lighter',
} = {}) {
  const power = clamp(intensity, 0, 1.4);
  if (power <= 0.02) return;
  const maxR = Math.hypot(width, height) * 0.85;
  const bucket = Math.floor(t * 24);

  ctx.save();
  ctx.globalCompositeOperation = blend;
  for (let i = 0; i < pool.speedRays.length; i++) {
    const ray = pool.speedRays[i];
    const jitter = (hash01(bucket * 13.7 + i * 3.1) - 0.5) * 0.04;
    const ang = ray.angle + jitter;
    const innerR = maxR * lerp(0.58, ray.innerFrac, clamp(power, 0, 1));
    const x0 = cx + Math.cos(ang) * innerR;
    const y0 = cy + Math.sin(ang) * innerR;
    const x1 = cx + Math.cos(ang) * maxR;
    const y1 = cy + Math.sin(ang) * maxR;

    const nx = -Math.sin(ang);
    const ny = Math.cos(ang);
    const halfW = ray.thick * (0.5 + 0.65 * power);

    ctx.globalAlpha = clamp((0.18 + hash01(bucket + i * 9.3) * 0.45) * power, 0, 0.85);
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(x0, y0);
    ctx.lineTo(x1 + nx * halfW, y1 + ny * halfW);
    ctx.lineTo(x1 - nx * halfW, y1 - ny * halfW);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
}

/**
 * 6. 繪製經典日系動作片「黑白高反差衝擊幀（Impact Frames）」（破框滿版覆蓋）
 * @returns {boolean} 是否正處於完全取代原畫面的衝擊幀階段
 */
export function drawImpactFrameOverlay(ctx, width, height, impactFrames, realT, pool, renderWorldSilhouettes) {
  for (const frame of impactFrames) {
    if (realT < frame.start || realT > frame.end) continue;
    const u = invLerp(frame.start, frame.end, realT);
    const cx = frame.screenX ?? width * 0.5;
    const cy = frame.screenY ?? height * 0.5;
    const ang = frame.angle ?? -0.22;

    if (u < 0.44) {
      // Phase 1：極致純白閃光＋純黑銳利放射墨線＋純黑剪影雙雄
      ctx.save();
      ctx.fillStyle = '#F7F9FC';
      ctx.fillRect(0, 0, width, height);

      // 銳利黑墨放射衝擊束
      drawSpeedLines(ctx, width, height, cx, cy, realT, pool, 1.35, {
        color: '#06070B',
        blend: 'source-over',
      });

      // 黑色負空間衝擊環＋手繪感銳利鋸齒衝擊裂雷
      ctx.strokeStyle = '#040508';
      ctx.lineWidth = 18;
      ctx.beginPath();
      ctx.ellipse(cx, cy, 340 + u * 480, 175 + u * 210, ang, 0, Math.PI * 2);
      ctx.stroke();

      for (let k = 0; k < 8; k++) {
        const ba = ang + (k / 8) * Math.PI * 2 + 0.18;
        const rIn = 110 + (k % 2) * 45;
        const rOut = 540 + (k % 3) * 180;
        ctx.strokeStyle = '#040508';
        ctx.lineWidth = 6 + (k % 3) * 3;
        ctx.beginPath();
        ctx.moveTo(cx + Math.cos(ba) * rIn, cy + Math.sin(ba) * rIn);
        ctx.lineTo(cx + Math.cos(ba + 0.08) * lerp(rIn, rOut, 0.45), cy + Math.sin(ba + 0.08) * lerp(rIn, rOut, 0.45));
        ctx.lineTo(cx + Math.cos(ba - 0.06) * lerp(rIn, rOut, 0.72), cy + Math.sin(ba - 0.06) * lerp(rIn, rOut, 0.72));
        ctx.lineTo(cx + Math.cos(ba) * rOut, cy + Math.sin(ba) * rOut);
        ctx.stroke();
      }

      // 重繪純黑剪影劍客（置於衝擊墨線之上）
      if (renderWorldSilhouettes) renderWorldSilhouettes('bw-white');

      // 中心負空間銳利十字裂光
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(ang);
      ctx.fillStyle = '#040508';
      ctx.fillRect(-width, -5, width * 2, 10);
      ctx.restore();
      ctx.restore();
      return true;
    }

    if (u < 0.84) {
      // Phase 2：瞬間反轉極致漆黑＋純白雙雄剪影＋高飽和紅藍撕裂光斬
      ctx.save();
      ctx.fillStyle = '#020307';
      ctx.fillRect(0, 0, width, height);

      // 紅藍對抗背景撕裂光帶
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(ang);
      ctx.fillStyle = '#FF381C';
      ctx.beginPath();
      ctx.moveTo(-width, -14);
      ctx.lineTo(width, -92);
      ctx.lineTo(width, -4);
      ctx.lineTo(-width, -2);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = '#18B8FF';
      ctx.beginPath();
      ctx.moveTo(-width, 14);
      ctx.lineTo(width, 92);
      ctx.lineTo(width, 4);
      ctx.lineTo(-width, 2);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(-width, -4, width * 2, 8);
      ctx.restore();

      drawSpeedLines(ctx, width, height, cx, cy, realT + 0.1, pool, 1.25, {
        color: '#FFFFFF',
        blend: 'lighter',
      });

      if (renderWorldSilhouettes) renderWorldSilhouettes('bw-black');
      ctx.restore();
      return true;
    }

    // Phase 3：高能閃白極速淡回彩色世界
    const fadeOut = 1 - invLerp(0.84, 1.0, u);
    ctx.save();
    ctx.fillStyle = `rgba(255, 250, 240, ${fadeOut * 0.72})`;
    ctx.fillRect(0, 0, width, height);
    ctx.restore();
    return false;
  }
  return false;
}
