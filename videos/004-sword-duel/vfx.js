/**
 * 004-sword-duel — 決定性動漫級戰鬥特效引擎（VFX）
 * 涵蓋：多層弧形刀光絲帶（火舌／分形閃電）、雙雄蓄力光柱與雷域、高空 Z 字流光對撞、
 * 事件驅動衝擊波／拋物線火星／碎石／塵浪、全畫面空間斬裂、速度線與黑白高反差衝擊幀（Impact Frames）。
 */

import { clamp, ease, invLerp, lerp } from '../../engine/core.js';
import { computeFighterSkeleton, drawFighter, FIGHTER_PALETTES } from './fighter-rig.js';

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
  const samples = 18;
  const windowSec = 0.078;
  const maxTipStep = 26;
  const outer = [];
  const inner = [];

  for (let i = 0; i < samples; i++) {
    const frac = i / (samples - 1); // 0 = 最新(劍尖), 1 = 尾端
    const st = Math.max(0, simT - frac * windowSec);
    const p = getPoseAt(st);
    const skel = computeFighterSkeleton(p);
    // 越接近尾端越向劍尖收窄，形成凌厲彎月弧形且不遮擋握柄手部
    const innerMix = lerp(0.30, 0.92, Math.pow(frac, 0.65));
    let tipX = skel.swordTip.x;
    let tipY = skel.swordTip.y;
    if (i > 0) {
      const prev = outer[i - 1];
      const dx = tipX - prev.x;
      const dy = tipY - prev.y;
      const d = Math.hypot(dx, dy);
      if (d > maxTipStep) {
        const ratio = maxTipStep / d;
        tipX = prev.x + dx * ratio;
        tipY = prev.y + dy * ratio;
      }
    }
    const guardVecX = skel.swordGuard.x - skel.swordTip.x;
    const guardVecY = skel.swordGuard.y - skel.swordTip.y;
    outer.push({ x: tipX, y: tipY });
    inner.push({
      x: tipX + guardVecX * (1 - innerMix),
      y: tipY + guardVecY * (1 - innerMix),
    });
  }

  // 檢查總揮動距離，靜止時不繪製雜訊
  let travel = 0;
  for (let i = 1; i < outer.length; i++) {
    travel += Math.hypot(outer[i].x - outer[i - 1].x, outer[i].y - outer[i - 1].y);
  }
  if (travel < 22) return;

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
 * 3. 高空分叉曲線高速流光軌跡（支援二次貝茲弧線 cx/cy，紅火餘燼 vs 蒼藍分形雷弧各自獨立、絕不疊白！）
 */
export function drawAerialClashBeams(ctx, beams, realT) {
  const quadPt = (b, u) => {
    const cx = b.cx ?? (b.x0 + b.x1) * 0.5;
    const cy = b.cy ?? (b.y0 + b.y1) * 0.5;
    const inv = 1 - u;
    return {
      x: inv * inv * b.x0 + 2 * inv * u * cx + u * u * b.x1,
      y: inv * inv * b.y0 + 2 * inv * u * cy + u * u * b.y1,
    };
  };

  for (const b of beams) {
    const dt = realT - b.t0;
    const dur = Math.max(0.05, b.t1 - b.t0);
    const fadeDur = b.fade ?? 0.45;
    if (dt < 0 || dt > dur + fadeDur) continue;

    const headEase = b.easeFn || ease.inCubic;
    const headU = headEase(clamp(dt / dur, 0, 1));
    const tailU = ease.inQuad(clamp((dt - dur * 0.22) / (dur * 0.78 + fadeDur), 0, 1));
    if (headU - tailU < 0.015) continue;
    const alpha = dt <= dur ? 1 : clamp(1 - (dt - dur) / fadeDur, 0, 1);

    const steps = 12;
    const pts = [];
    for (let i = 0; i <= steps; i++) {
      pts.push(quadPt(b, lerp(tailU, headU, i / steps)));
    }
    const pStart = pts[0];
    const pEnd = pts[pts.length - 1];
    const isFlame = b.kind === 'flame';
    const baseW = b.width ?? 14;

    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    if (isFlame) {
      // 先以深熾紅底層描繪（source-over），再疊亮橙金火心，避免與藍線交會時全白化
      const darkGrad = ctx.createLinearGradient(pStart.x, pStart.y, pEnd.x, pEnd.y);
      darkGrad.addColorStop(0, 'rgba(180, 26, 12, 0)');
      darkGrad.addColorStop(0.5, `rgba(235, 56, 22, ${alpha * 0.85})`);
      darkGrad.addColorStop(1, `rgba(255, 118, 38, ${alpha * 0.95})`);
      ctx.strokeStyle = darkGrad;
      ctx.lineWidth = baseW * 1.9;
      ctx.beginPath();
      ctx.moveTo(pts[0].x, pts[0].y);
      for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x, pts[i].y);
      ctx.stroke();

      ctx.globalCompositeOperation = 'lighter';
      const hotGrad = ctx.createLinearGradient(pStart.x, pStart.y, pEnd.x, pEnd.y);
      hotGrad.addColorStop(0, 'rgba(255, 96, 32, 0)');
      hotGrad.addColorStop(0.65, `rgba(255, 168, 56, ${alpha * 0.72})`);
      hotGrad.addColorStop(1, `rgba(255, 244, 198, ${alpha * 0.92})`);
      ctx.strokeStyle = hotGrad;
      ctx.lineWidth = baseW * 0.58;
      ctx.beginPath();
      ctx.moveTo(pts[0].x, pts[0].y);
      for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x, pts[i].y);
      ctx.stroke();

      // 沿弧線飛散的火舌餘燼點
      const bucket = Math.floor(realT * 28);
      for (let i = 2; i < pts.length; i += 2) {
        const frac = i / pts.length;
        const jx = (hash01(bucket * 11 + i * 7.3 + b.t0) - 0.5) * 34;
        const jy = (hash01(bucket * 17 + i * 5.1 + b.t0) - 0.5) * 34;
        ctx.fillStyle = `rgba(255, 164, 58, ${alpha * frac * 0.85})`;
        ctx.beginPath();
        ctx.arc(pts[i].x + jx, pts[i].y + jy, 2.2 + frac * 3.6, 0, Math.PI * 2);
        ctx.fill();
      }
    } else {
      // 蒼藍雷光：深電藍底軌＋兩段接力分形折線閃電＋分叉電弧
      const darkGrad = ctx.createLinearGradient(pStart.x, pStart.y, pEnd.x, pEnd.y);
      darkGrad.addColorStop(0, 'rgba(14, 96, 210, 0)');
      darkGrad.addColorStop(0.55, `rgba(28, 162, 248, ${alpha * 0.75})`);
      darkGrad.addColorStop(1, `rgba(128, 226, 255, ${alpha * 0.92})`);
      ctx.strokeStyle = darkGrad;
      ctx.lineWidth = baseW * 1.35;
      ctx.beginPath();
      ctx.moveTo(pts[0].x, pts[0].y);
      for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x, pts[i].y);
      ctx.stroke();

      const midPt = pts[Math.floor(pts.length * 0.5)];
      const seed = Math.floor(realT * 30) + b.t0 * 19;
      drawFractalLightning(ctx, pStart.x, pStart.y, midPt.x, midPt.y, {
        seed,
        jitter: 26,
        steps: 6,
        width: Math.max(2.2, baseW * 0.19),
        colorOuter: '#22B8FF',
        colorCore: '#E8FCFF',
        alpha: alpha * 0.82,
        branches: 1,
      });
      drawFractalLightning(ctx, midPt.x, midPt.y, pEnd.x, pEnd.y, {
        seed: seed + 13.7,
        jitter: 30,
        steps: 7,
        width: Math.max(2.6, baseW * 0.22),
        colorOuter: '#38BDF8',
        colorCore: '#FFFFFF',
        alpha: alpha * 0.95,
        branches: 2,
      });
    }
    ctx.restore();
  }
}

/** 輔助：繪製動漫感 4 向＋對角星芒十字閃光 */
function drawStarFlare(ctx, x, y, radius, alpha, angle = 0, tintA = '#FF6A33', tintB = '#5CE1FF') {
  if (alpha <= 0.01 || radius <= 2) return;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.globalCompositeOperation = 'lighter';
  ctx.globalAlpha = clamp(alpha, 0, 1);

  const g = ctx.createRadialGradient(0, 0, 1, 0, 0, radius * 0.36);
  g.addColorStop(0, '#FFFFFF');
  g.addColorStop(0.42, tintA);
  g.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(0, 0, radius * 0.36, 0, Math.PI * 2);
  ctx.fill();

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

  drawSpike(radius * 1.18, radius * 0.048, 0, tintB);
  drawSpike(radius * 0.88, radius * 0.042, Math.PI / 2, tintA);
  drawSpike(radius * 0.50, radius * 0.030, Math.PI / 4, '#FFFFFF');
  drawSpike(radius * 0.50, radius * 0.030, -Math.PI / 4, '#FFFFFF');
  drawSpike(radius * 0.88, radius * 0.024, 0, '#FFFFFF');
  drawSpike(radius * 0.62, radius * 0.022, Math.PI / 2, '#FFFFFF');

  ctx.restore();
}

/**
 * 4. 繪製決定性衝擊事件爆發（區分常規俐落交鋒 clash-light、高空對撞 aerial-burst、地面重擊與破框大招）
 */
export function drawImpactEvents(ctx, events, realT, pool, { breakFrameOnly = false } = {}) {
  for (let idx = 0; idx < events.length; idx++) {
    const ev = events[idx];
    const isBreak = Boolean(ev.breakFrame);
    if (isBreak !== breakFrameOnly) continue;

    const dt = realT - ev.t;
    const dur = ev.duration ?? 0.55;
    if (dt < 0 || dt > dur) continue;
    const u = clamp(dt / dur, 0, 1);
    const power = ev.intensity ?? 1.0;

    if (ev.type === 'clash-light' || ev.type === 'clash' || ev.type === 'aerial-burst') {
      const isLight = ev.type === 'clash-light';
      const isAerial = ev.type === 'aerial-burst';
      const dom = ev.dominant || 'even';
      const tintA = dom === 'thunder' ? '#38BDF8' : '#FF6A33';
      const tintB = dom === 'flame' ? '#FFB03A' : '#5CE1FF';

      const ringR = lerp(8, (isLight ? 105 : isAerial ? 245 : 168) * power, ease.outExpo(u));
      const ringAlpha = Math.pow(1 - u, 1.45);

      ctx.save();
      ctx.globalCompositeOperation = 'lighter';

      // 透視壓扁衝擊波（常規連擊大幅收斂，不搶橋裂重擊層級且不遮擋握劍手！）
      ctx.save();
      ctx.translate(ev.x, ev.y);
      ctx.rotate(ev.angle ?? -0.25);
      ctx.strokeStyle = dom === 'flame'
        ? `rgba(255, 165, 86, ${ringAlpha * (isLight ? 0.72 : 0.92)})`
        : dom === 'thunder'
          ? `rgba(110, 224, 255, ${ringAlpha * (isLight ? 0.72 : 0.92)})`
          : `rgba(255, 245, 225, ${ringAlpha * (isLight ? 0.68 : 0.92)})`;
      ctx.lineWidth = lerp((isLight ? 4.2 : 7.5) * power, 0.9, u);
      ctx.beginPath();
      ctx.ellipse(0, 0, ringR, ringR * (isAerial ? 0.54 : 0.34), 0, 0, Math.PI * 2);
      ctx.stroke();

      if (!isLight && u > 0.04) {
        const ring2R = lerp(8, (isAerial ? 330 : 220) * power, ease.outExpo(clamp(u * 0.88, 0, 1)));
        ctx.strokeStyle = dom === 'flame'
          ? `rgba(255, 92, 42, ${ringAlpha * 0.65})`
          : `rgba(68, 206, 255, ${ringAlpha * 0.65})`;
        ctx.lineWidth = lerp(4.5 * power, 0.8, u);
        ctx.beginPath();
        ctx.ellipse(0, 0, ring2R, ring2R * (isAerial ? 0.82 : 0.7), 0, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.restore();

      // 十字高光星芒（常規連擊保持精巧銳利，絕不蓋掉交鋒刃鋒與手部！）
      const flareWindow = isLight ? 0.28 : 0.38;
      if (u < flareWindow) {
        const fu = u / flareWindow;
        const baseFlare = isLight ? 92 : isAerial ? 185 : 145;
        const flareR = lerp(baseFlare, 24, ease.outCubic(fu)) * power;
        drawStarFlare(ctx, ev.x, ev.y, flareR, (1 - fu) * (isLight ? 0.85 : 1.0), (ev.angle ?? 0) + 0.18, tintA, tintB);
      }

      // 方向性拋物線高速火星（可依 ev.sparkDir 偏向特定噴濺角度）
      const sparkCount = Math.min(pool.sparks.length, Math.round((isLight ? 24 : isAerial ? 42 : 32) * power));
      for (let s = 0; s < sparkCount; s++) {
        const sp = pool.sparks[(s + idx * 17) % pool.sparks.length];
        const sLife = dur * sp.lifeScale;
        if (dt > sLife) continue;
        const su = dt / sLife;
        const speed = sp.speed * (isLight ? 0.65 : 0.82) * (0.72 + 0.38 * power);
        const ang = ev.sparkDir !== undefined
          ? ev.sparkDir + (sp.angleOffset * 0.42)
          : sp.angleOffset;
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
        const pTail = posAt(Math.max(0, dt - 0.024));
        const sa = Math.pow(1 - su, 1.3);

        const redChance = dom === 'flame' ? 0.72 : dom === 'thunder' ? 0.22 : 0.44;
        const blueLimit = dom === 'flame' ? 0.88 : dom === 'thunder' ? 0.86 : 0.84;
        ctx.strokeStyle = sp.colorRoll < redChance
          ? `rgba(255, 134, 52, ${sa})`
          : sp.colorRoll < blueLimit
            ? `rgba(82, 214, 255, ${sa})`
            : `rgba(255, 252, 240, ${sa})`;
        ctx.lineWidth = sp.width * (isLight ? 0.85 : 1.0) * (1 - su * 0.55);
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(pTail.x, pTail.y);
        ctx.lineTo(pHead.x, pHead.y);
        ctx.stroke();
      }

      // 蒼雷主導或高空爆震時迸出俐落電弧
      if (u < 0.28 && (isAerial || dom === 'thunder')) {
        const reach = (isLight ? 78 : 135) * power;
        drawFractalLightning(
          ctx,
          ev.x - reach,
          ev.y - reach * 0.45,
          ev.x + reach,
          ev.y + reach * 0.45,
          {
            seed: Math.floor(realT * 30) + idx * 29,
            jitter: (isLight ? 18 : 34) * power,
            steps: 7,
            width: isLight ? 1.9 : 2.5,
            alpha: (1 - u / 0.28) * (isLight ? 0.75 : 0.9),
            branches: isLight ? 1 : 2,
          }
        );
      }

      ctx.restore();
    } else if (ev.type === 'heavy-ground') {
      // 地面重擊：橫向氣浪＋沖天衝擊拱頂＋旋轉飛起碎石
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';

      const waveW = lerp(30, 860 * power, ease.outExpo(u));
      const waveH = lerp(18, 98 * power, ease.outExpo(u));
      const alpha = Math.pow(1 - u, 1.2);
      ctx.strokeStyle = `rgba(255, 224, 175, ${alpha * 0.9})`;
      ctx.lineWidth = lerp(14, 1.5, u);
      ctx.beginPath();
      ctx.ellipse(ev.x, ev.y, waveW, waveH, 0, Math.PI, Math.PI * 2);
      ctx.stroke();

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
      // Act 5 落地煞停貼地暗塵浪＋翻滾碎礫＋足跟火星（深色實體煙塵輪廓＋微弱冷暖頂緣光，絕非白亮霧團！）
      const dir = ev.dir ?? 1; // 滑行前進方向（-1 向左, +1 向右）
      const accent = ev.kind === 'flame' ? 'rgba(255, 132, 68,' : 'rgba(92, 206, 255,';
      ctx.save();
      for (let i = 0; i < 14; i++) {
        const delay = i * 0.042;
        const localT = dt - delay;
        if (localT < 0) continue;
        const pu = clamp(localT / Math.max(0.15, dur - delay), 0, 1);
        const spread = ease.outQuart(pu);
        const px = ev.x + dir * (i * 19 + spread * 145);
        const py = ev.y - 4 - spread * (16 + (i % 4) * 11);
        const rx = lerp(18, 68, ease.outCubic(pu));
        const ry = lerp(9, 28, ease.outCubic(pu));
        const a = Math.sin(pu * Math.PI) * 0.72;

        // 貼地暗藍灰煙團本體（半橢圓緊貼橋面）
        ctx.save();
        ctx.translate(px, py);
        ctx.scale(1, ry / Math.max(1, rx));
        const dg = ctx.createRadialGradient(0, -rx * 0.15, rx * 0.08, 0, 0, rx);
        dg.addColorStop(0, `rgba(26, 36, 54, ${a})`);
        dg.addColorStop(0.65, `rgba(14, 20, 32, ${a * 0.72})`);
        dg.addColorStop(1, 'rgba(10, 15, 24, 0)');
        ctx.fillStyle = dg;
        ctx.beginPath();
        ctx.arc(0, 0, rx, Math.PI, Math.PI * 2);
        ctx.lineTo(rx, rx * 0.25);
        ctx.lineTo(-rx, rx * 0.25);
        ctx.closePath();
        ctx.fill();

        // 頂緣細微月光／元素反光輪廓
        ctx.strokeStyle = `${accent} ${a * 0.35})`;
        ctx.lineWidth = 2.0;
        ctx.beginPath();
        ctx.arc(0, 0, rx * 0.84, Math.PI * 1.15, Math.PI * 1.85);
        ctx.stroke();
        ctx.restore();
      }

      // 落地停穩後微彈小石礫與火星落定
      for (let k = 0; k < 10; k++) {
        const kd = dt - k * 0.035;
        if (kd < 0 || kd > 1.15) continue;
        const pvx = dir * (80 + hash01(k * 13.7 + idx) * 210);
        const pvy = -120 - hash01(k * 7.1 + idx) * 200;
        const rx = ev.x + pvx * kd;
        const ry = ev.y - 3 + pvy * kd + 0.5 * 780 * kd * kd;
        if (ry > ev.y + 4) continue;
        const pa = clamp(1 - kd / 1.15, 0, 1);
        ctx.fillStyle = k < 6 ? `rgba(18, 26, 40, ${pa})` : `${accent} ${pa * 0.9})`;
        ctx.fillRect(rx - 3, ry - 3, 5.5, 4.5);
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
    if (realT < frame.start || realT >= frame.end) continue;
    const u = invLerp(frame.start, frame.end, realT);
    const cx = frame.screenX ?? width * 0.5;
    const cy = frame.screenY ?? height * 0.5;
    const ang = frame.angle ?? -0.22;

    if (u < 0.50) {
      // Phase 1（前半 60fps 幀）：極致純白閃光＋純黑放射墨線＋鋸齒裂雷＋純黑雙雄剪影
      ctx.save();
      ctx.fillStyle = '#F7F9FC';
      ctx.fillRect(0, 0, width, height);

      drawSpeedLines(ctx, width, height, cx, cy, realT, pool, 1.35, {
        color: '#06070B',
        blend: 'source-over',
      });

      ctx.strokeStyle = '#040508';
      ctx.lineWidth = 18;
      ctx.beginPath();
      ctx.ellipse(cx, cy, 340 + u * 440, 175 + u * 195, ang, 0, Math.PI * 2);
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

      if (renderWorldSilhouettes) renderWorldSilhouettes('bw-white');

      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(ang);
      ctx.fillStyle = '#040508';
      ctx.fillRect(-width, -5, width * 2, 10);
      ctx.restore();
      ctx.restore();
      return true;
    }

    // Phase 2（後半 60fps 幀）：瞬間反轉極致漆黑＋純白雙雄剪影＋高飽和紅藍撕裂光斬
    ctx.save();
    ctx.fillStyle = '#020307';
    ctx.fillRect(0, 0, width, height);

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
  return false;
}

/**
 * 7. 動漫斜切雙人分割特寫（Act 1 2.B：1.60–3.76s）
 * 上左格特寫赤焰（眼神閃光、手按劍柄、壓低重心），下右格特寫蒼雷（冷藍電眸、護手微電弧、蓄力沉身）；
 * 於 3.48s 拔刀瞬間一刀劈開斜向分割線並往兩側滑出，零停頓銜接全橋高速突進！
 */
export function drawSplitScreenStandoff(ctx, width, height, realT, simT, getFlamePoseAtSim, getThunderPoseAtSim) {
  const tInStart = 1.58;
  const tInEnd = 1.92;
  const tSlice = 3.48;
  const tOutEnd = 3.76;
  if (realT < tInStart || realT > tOutEnd) return;

  const enterU = ease.outExpo(invLerp(tInStart, tInEnd, realT));
  const sliceU = ease.outExpo(invLerp(tSlice, tOutEnd, realT));
  const tensionU = invLerp(tInEnd, tSlice, realT);

  // 斜向分割線端點（從左偏下往右偏上斜切）
  const ly = height * 0.62;
  const ry = height * 0.36;
  const diagDx = width;
  const diagDy = ry - ly;
  const diagLen = Math.hypot(diagDx, diagDy);
  // 垂直於分割線的單位法向量（指向左上 vs 右下）
  const nx = -diagDy / diagLen;
  const ny = diagDx / diagLen;

  const slideInDist = (1 - enterU) * 680;
  const slideOutDist = sliceU * 880;
  const panelAlpha = clamp(enterU * (1 - Math.max(0, sliceU - 0.55) / 0.45), 0, 1);

  const flameSkel = computeFighterSkeleton(getFlamePoseAtSim(simT));
  const thunderSkel = computeFighterSkeleton(getThunderPoseAtSim(simT));

  // 微張力鏡頭拉近（從 2.35x → 2.75x，清晰看見眼神、圍巾／髮帶與按在劍柄上的雙手！）
  const zoom = lerp(2.35, 2.78, ease.inOutQuad(tensionU));
  const tremor = tensionU > 0.45 && sliceU === 0 ? Math.sin(realT * 72) * 3.5 * ((tensionU - 0.45) / 0.55) : 0;

  // ---- 上左面板：赤焰劍客特寫 ----
  const fShiftX = -nx * (slideInDist + slideOutDist);
  const fShiftY = -ny * (slideInDist + slideOutDist);
  ctx.save();
  ctx.globalAlpha = panelAlpha;
  ctx.translate(fShiftX, fShiftY);
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(width, 0);
  ctx.lineTo(width, ry);
  ctx.lineTo(0, ly);
  ctx.closePath();
  ctx.clip();

  // 深緋夜幕背景＋斜向緊張光紋
  const fBg = ctx.createLinearGradient(0, 0, width * 0.85, ly);
  fBg.addColorStop(0, '#0B060A');
  fBg.addColorStop(0.55, '#1F0C10');
  fBg.addColorStop(1, '#3B1412');
  ctx.fillStyle = fBg;
  ctx.fillRect(0, 0, width, height);

  const fGlow = ctx.createRadialGradient(width * 0.34, height * 0.28, 12, width * 0.34, height * 0.28, 420);
  fGlow.addColorStop(0, `rgba(255, 92, 38, ${0.34 + tensionU * 0.24})`);
  fGlow.addColorStop(1, 'rgba(255, 62, 24, 0)');
  ctx.fillStyle = fGlow;
  ctx.fillRect(0, 0, width, height);

  // 斜向漫畫張力細線
  ctx.save();
  ctx.strokeStyle = `rgba(255, 132, 66, ${0.12 + tensionU * 0.14})`;
  ctx.lineWidth = 2;
  for (let i = 0; i < 14; i++) {
    const yy = i * 56 - ((realT * 140) % 56);
    ctx.beginPath();
    ctx.moveTo(0, yy + 90);
    ctx.lineTo(width, yy - 60);
    ctx.stroke();
  }
  ctx.restore();

  // 推近渲染赤焰本體（精準鎖焦頭眼與按柄腰際）
  ctx.save();
  const fFocusX = lerp(flameSkel.shoulder.x, flameSkel.scabbardRoot.x, 0.25) + 12;
  const fFocusY = lerp(flameSkel.head.y, flameSkel.pelvis.y, 0.42);
  ctx.translate(width * 0.35 + tremor, height * 0.30 - tremor * 0.5);
  ctx.scale(zoom, zoom);
  ctx.translate(-fFocusX, -fFocusY);
  drawFighter(ctx, 'flame', simT, getFlamePoseAtSim);
  ctx.restore();
  ctx.restore();

  // ---- 下右面板：蒼雷劍客特寫 ----
  const tShiftX = nx * (slideInDist + slideOutDist);
  const tShiftY = ny * (slideInDist + slideOutDist);
  ctx.save();
  ctx.globalAlpha = panelAlpha;
  ctx.translate(tShiftX, tShiftY);
  ctx.beginPath();
  ctx.moveTo(0, ly);
  ctx.lineTo(width, ry);
  ctx.lineTo(width, height);
  ctx.lineTo(0, height);
  ctx.closePath();
  ctx.clip();

  const tBg = ctx.createLinearGradient(width, height, width * 0.15, ry);
  tBg.addColorStop(0, '#040914');
  tBg.addColorStop(0.55, '#091A30');
  tBg.addColorStop(1, '#102D4C');
  ctx.fillStyle = tBg;
  ctx.fillRect(0, 0, width, height);

  const tGlow = ctx.createRadialGradient(width * 0.66, height * 0.72, 12, width * 0.66, height * 0.72, 420);
  tGlow.addColorStop(0, `rgba(56, 196, 255, ${0.34 + tensionU * 0.24})`);
  tGlow.addColorStop(1, 'rgba(32, 130, 235, 0)');
  ctx.fillStyle = tGlow;
  ctx.fillRect(0, 0, width, height);

  ctx.save();
  ctx.strokeStyle = `rgba(92, 214, 255, ${0.12 + tensionU * 0.14})`;
  ctx.lineWidth = 2;
  for (let i = 0; i < 14; i++) {
    const yy = height * 0.32 + i * 56 + ((realT * 140) % 56);
    ctx.beginPath();
    ctx.moveTo(0, yy + 90);
    ctx.lineTo(width, yy - 60);
    ctx.stroke();
  }
  ctx.restore();

  // 推近渲染蒼雷本體（並於護手處躍動細微高壓蓄力電弧！）
  ctx.save();
  const tFocusX = lerp(thunderSkel.shoulder.x, thunderSkel.scabbardRoot.x, 0.25) - 12;
  const tFocusY = lerp(thunderSkel.head.y, thunderSkel.pelvis.y, 0.42);
  ctx.translate(width * 0.65 - tremor, height * 0.70 + tremor * 0.5);
  ctx.scale(zoom, zoom);
  ctx.translate(-tFocusX, -tFocusY);
  drawFighter(ctx, 'thunder', simT, getThunderPoseAtSim);

  if (tensionU > 0.35) {
    const boltA = invLerp(0.35, 0.85, tensionU) * 0.85;
    drawFractalLightning(
      ctx,
      thunderSkel.scabbardRoot.x - 16,
      thunderSkel.scabbardRoot.y - 10,
      thunderSkel.head.x - 14,
      thunderSkel.head.y + 8,
      {
        seed: Math.floor(realT * 24) + 51,
        jitter: 12,
        steps: 6,
        width: 1.4,
        alpha: boltA,
        branches: 1,
      }
    );
  }
  ctx.restore();
  ctx.restore();

  // ---- 中央斜向發光分割線（3.48s 拔刀瞬間化作一閃斬痕劈開雙格！）----
  ctx.save();
  if (realT < tSlice) {
    const barAlpha = enterU * (0.85 + 0.15 * Math.sin(realT * 24));
    ctx.strokeStyle = '#030408';
    ctx.lineWidth = 14;
    ctx.beginPath();
    ctx.moveTo(0, ly);
    ctx.lineTo(width, ry);
    ctx.stroke();

    ctx.globalCompositeOperation = 'lighter';
    const seamGrad = ctx.createLinearGradient(0, ly, width, ry);
    seamGrad.addColorStop(0, `rgba(255, 88, 36, ${barAlpha})`);
    seamGrad.addColorStop(0.5, `rgba(255, 255, 255, ${barAlpha})`);
    seamGrad.addColorStop(1, `rgba(56, 204, 255, ${barAlpha})`);
    ctx.strokeStyle = seamGrad;
    ctx.lineWidth = 4 + tensionU * 4;
    ctx.beginPath();
    ctx.moveTo(0, ly);
    ctx.lineTo(width, ry);
    ctx.stroke();
  } else {
    // 3.48–3.76s：一刀劈開分割線的高能白熾斬光！
    const slashAlpha = clamp(1 - sliceU * 1.15, 0, 1);
    if (slashAlpha > 0.02) {
      ctx.globalCompositeOperation = 'lighter';
      ctx.strokeStyle = `rgba(255, 118, 52, ${slashAlpha * 0.85})`;
      ctx.lineWidth = lerp(42, 4, sliceU);
      ctx.beginPath();
      ctx.moveTo(0, ly - 10);
      ctx.lineTo(width, ry - 10);
      ctx.stroke();

      ctx.strokeStyle = `rgba(68, 212, 255, ${slashAlpha * 0.85})`;
      ctx.lineWidth = lerp(42, 4, sliceU);
      ctx.beginPath();
      ctx.moveTo(0, ly + 10);
      ctx.lineTo(width, ry + 10);
      ctx.stroke();

      ctx.strokeStyle = `rgba(255, 255, 255, ${slashAlpha})`;
      ctx.lineWidth = lerp(18, 2, sliceU);
      ctx.beginPath();
      ctx.moveTo(0, ly);
      ctx.lineTo(width, ry);
      ctx.stroke();
    }
  }
  ctx.restore();
}
