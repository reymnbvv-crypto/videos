/**
 * 004-sword-duel — 雙雄剪影骨架系統（2-Bone 解析式 IK、漸細武者輪廓、物理感飄帶與殘影）
 * 所有計算皆為 100% 純決定性幾何運算，支援一般色彩模式與黑白高反差衝擊幀（Impact Frame）模式。
 */

import { clamp, lerp } from '../../engine/core.js';

export const FIGHTER_PALETTES = {
  flame: {
    id: 'flame',
    body: '#09070B',
    bodyMid: '#151018',
    rim: '#FF5A2A',
    rimHot: '#FFD27A',
    core: '#FFF6D8',
    sash: '#C9341C',
    clothFill: '#1B0A0D',
    clothEdge: '#FF6A33',
    bladeSpine: '#1C1820',
    bladeEdge: '#FF6228',
    bladeHot: '#FFF2C6',
    afterimage: 'rgba(255, 76, 36, 1)',
    eye: '#FF6B35',
  },
  thunder: {
    id: 'thunder',
    body: '#060A13',
    bodyMid: '#101829',
    rim: '#38BDF8',
    rimHot: '#BAE6FD',
    core: '#F0FDFF',
    sash: '#0F6DAE',
    clothFill: '#081424',
    clothEdge: '#4FD1FF',
    bladeSpine: '#141D2C',
    bladeEdge: '#38C8FF',
    bladeHot: '#E8FCFF',
    afterimage: 'rgba(56, 196, 255, 1)',
    eye: '#5CE1FF',
  },
};

/** 2-Bone 解析式逆向運動學（安全夾限防 NaN） */
function solveTwoBoneIK(ax, ay, bx, by, len1, len2, bendSign) {
  const dx = bx - ax;
  const dy = by - ay;
  const maxReach = (len1 + len2) * 0.992;
  const minReach = Math.abs(len1 - len2) + 2;
  const dist = clamp(Math.hypot(dx, dy), minReach, maxReach);
  const baseAngle = Math.atan2(dy, dx);
  const cosA = clamp((len1 * len1 + dist * dist - len2 * len2) / (2 * len1 * dist), -1, 1);
  const alpha = Math.acos(cosA);
  const jointAngle = baseAngle + bendSign * alpha;
  return {
    x: ax + Math.cos(jointAngle) * len1,
    y: ay + Math.sin(jointAngle) * len1,
  };
}

/** 繞指定軸心旋轉點座標 */
function rotateAround(pt, cx, cy, angle) {
  if (Math.abs(angle) < 1e-5) return pt;
  const c = Math.cos(angle);
  const s = Math.sin(angle);
  const dx = pt.x - cx;
  const dy = pt.y - cy;
  return {
    x: cx + dx * c - dy * s,
    y: cy + dx * s + dy * c,
  };
}

/**
 * 依姿勢物件計算完整世界座標骨架與長劍起訖點
 * 供繪製角色、刀光軌跡、碰撞火花對齊與飄帶歷史取樣共用
 */
export function computeFighterSkeleton(pose) {
  const scale = pose.scale ?? 1.0;
  const f = pose.facing >= 0 ? 1 : -1;
  const x = pose.x ?? 960;
  const y = pose.y ?? 845;
  const crouch = clamp(pose.crouch ?? 0, 0, 1);
  const lean = pose.torsoLean ?? 0.22;
  const bodyRot = (pose.bodyRot ?? 0) * f;

  // 核心骨盆與軀幹長度
  const pelvisDrop = lerp(94, 58, crouch) * scale;
  const pelvis = {
    x: x + f * (pose.pelvisShiftX ?? lerp(0, 10, crouch)) * scale,
    y: y - pelvisDrop,
  };

  const torsoLen = 56 * scale;
  const shoulder = {
    x: pelvis.x + f * Math.sin(lean) * torsoLen,
    y: pelvis.y - Math.cos(lean) * torsoLen,
  };

  const neckLen = 15 * scale;
  const headTilt = pose.headTilt ?? lean * 0.45;
  const head = {
    x: shoulder.x + f * Math.sin(headTilt) * neckLen,
    y: shoulder.y - Math.cos(headTilt) * neckLen - 6 * scale,
  };

  // 雙腳落點與 2-Bone IK 膝關節（膝蓋朝 facing 方向前彎：bendSign = -f）
  const spread = (pose.stanceWidth ?? 62) * scale;
  const frontFoot = {
    x: x + f * (spread * 0.56 + (pose.frontFootX ?? 0) * scale),
    y: y - (pose.frontFootLift ?? 0) * scale,
  };
  const backFoot = {
    x: x - f * (spread * 0.48 - (pose.backFootX ?? 0) * scale),
    y: y - (pose.backFootLift ?? 0) * scale,
  };

  const thighLen = 51 * scale;
  const shinLen = 49 * scale;
  const frontHip = { x: pelvis.x + f * 5 * scale, y: pelvis.y + 3 * scale };
  const backHip = { x: pelvis.x - f * 6 * scale, y: pelvis.y + 4 * scale };

  const frontKnee = solveTwoBoneIK(frontHip.x, frontHip.y, frontFoot.x, frontFoot.y, thighLen, shinLen, -f);
  const backKnee = solveTwoBoneIK(backHip.x, backHip.y, backFoot.x, backFoot.y, thighLen, shinLen, -f);

  // 劍鞘（佩於腰際向後微斜，scabbardRoot 為鞘口）
  const scabbardAngle = f > 0 ? 2.66 : Math.PI - 2.66;
  const scabbardRoot = { x: pelvis.x - f * 8 * scale, y: pelvis.y + 5 * scale };
  const scabbardTip = {
    x: scabbardRoot.x + Math.cos(scabbardAngle) * 148 * scale,
    y: scabbardRoot.y + Math.sin(scabbardAngle) * 148 * scale,
  };
  const mouthDir = { x: -Math.cos(scabbardAngle), y: -Math.sin(scabbardAngle) };

  // 劍柄、劍刃與雙手 2-Bone IK（手肘向下／向後彎：bendSign = +f）
  const leadShoulder = { x: shoulder.x + f * 5 * scale, y: shoulder.y + 4 * scale };
  const offShoulder = { x: shoulder.x - f * 7 * scale, y: shoulder.y + 5 * scale };

  const handLocalX = (pose.handX ?? 42) * scale;
  const handLocalY = (pose.handY ?? 10) * scale;
  const combatLeadHand = {
    x: leadShoulder.x + f * handLocalX,
    y: leadShoulder.y + handLocalY,
  };

  const swordAngle = pose.swordAngle ?? -0.45;
  const bladeDir = { x: f * Math.cos(swordAngle), y: Math.sin(swordAngle) };
  const swordLen = (pose.swordLength ?? 176) * scale;
  const hiltLen = 30 * scale;

  const combatGuard = {
    x: combatLeadHand.x + bladeDir.x * 10 * scale,
    y: combatLeadHand.y + bladeDir.y * 10 * scale,
  };
  const combatPommel = {
    x: combatLeadHand.x - bladeDir.x * (hiltLen - 10 * scale),
    y: combatLeadHand.y - bladeDir.y * (hiltLen - 10 * scale),
  };
  const combatTip = {
    x: combatGuard.x + bladeDir.x * swordLen,
    y: combatGuard.y + bladeDir.y * swordLen,
  };

  // 真實多格漸進入鞘／拔刀機構（sheathed: 0=完全出鞘, 0.22=刀尖穩對鞘口, 0.22..1.0=露刃嚴格單調由 114px 滑縮至 0）
  const sheathed = clamp(pose.sheathed ?? 0, 0, 1);
  const alignU = clamp(sheathed / 0.22, 0, 1);
  const insertU = clamp((sheathed - 0.22) / 0.78, 0, 1);
  const exposedLen = lerp(114 * scale, 0, insertU);

  const sheathGuard = {
    x: scabbardRoot.x + mouthDir.x * exposedLen,
    y: scabbardRoot.y + mouthDir.y * exposedLen,
  };
  const sheathHand = {
    x: sheathGuard.x + mouthDir.x * 12 * scale,
    y: sheathGuard.y + mouthDir.y * 12 * scale,
  };

  const leadHand = {
    x: lerp(combatLeadHand.x, sheathHand.x, alignU),
    y: lerp(combatLeadHand.y, sheathHand.y, alignU),
  };
  const swordGuard = {
    x: lerp(combatGuard.x, sheathGuard.x, alignU),
    y: lerp(combatGuard.y, sheathGuard.y, alignU),
  };

  const combatBladeAngle = Math.atan2(bladeDir.y, bladeDir.x);
  let dAng = scabbardAngle - combatBladeAngle;
  while (dAng > Math.PI) dAng -= Math.PI * 2;
  while (dAng < -Math.PI) dAng += Math.PI * 2;
  const curBladeAngle = combatBladeAngle + dAng * alignU;
  const curBladeDir = { x: Math.cos(curBladeAngle), y: Math.sin(curBladeAngle) };
  const curBladeLen = alignU < 1 ? lerp(swordLen, exposedLen, alignU) : exposedLen;

  const swordPommel = {
    x: swordGuard.x - curBladeDir.x * hiltLen,
    y: swordGuard.y - curBladeDir.y * hiltLen,
  };
  const swordTip = {
    x: swordGuard.x + curBladeDir.x * curBladeLen,
    y: swordGuard.y + curBladeDir.y * curBladeLen,
  };
  const swordMid = {
    x: lerp(swordGuard.x, swordTip.x, 0.48),
    y: lerp(swordGuard.y, swordTip.y, 0.48),
  };

  // 副手：戰鬥時雙手持握或張開平衡；收刀／按柄時自然扶住鞘口（經典居合納刀姿）
  const twoHand = clamp(pose.twoHanded ?? 1, 0, 1);
  const freeOffHand = {
    x: offShoulder.x + f * (pose.offHandX ?? -30) * scale,
    y: offShoulder.y + (pose.offHandY ?? 22) * scale,
  };
  const gripOffHand = {
    x: lerp(leadHand.x, swordPommel.x, 0.65),
    y: lerp(leadHand.y, swordPommel.y, 0.65),
  };
  const combatOffHand = {
    x: lerp(freeOffHand.x, gripOffHand.x, twoHand),
    y: lerp(freeOffHand.y, gripOffHand.y, twoHand),
  };
  const offHand = {
    x: lerp(combatOffHand.x, scabbardRoot.x, alignU),
    y: lerp(combatOffHand.y, scabbardRoot.y, alignU),
  };

  const upperArm = 40 * scale;
  const foreArm = 39 * scale;
  const leadElbow = solveTwoBoneIK(leadShoulder.x, leadShoulder.y, leadHand.x, leadHand.y, upperArm, foreArm, f);
  const offElbow = solveTwoBoneIK(offShoulder.x, offShoulder.y, offHand.x, offHand.y, upperArm, foreArm, f);

  // 若有空中翻騰／俯衝角度 bodyRot，繞骨盆統一旋轉全身關節
  const rot = (pt) => rotateAround(pt, pelvis.x, pelvis.y, bodyRot);

  const rHead = rot(head);
  const rShoulder = rot(shoulder);
  const rGuard = rot(swordGuard);
  const rTip = rot(swordTip);
  const rMid = rot(swordMid);
  const rPommel = rot(swordPommel);

  return {
    scale,
    facing: f,
    bodyRot,
    pelvis,
    shoulder: rShoulder,
    head: rHead,
    frontHip: rot(frontHip),
    backHip: rot(backHip),
    frontKnee: rot(frontKnee),
    backKnee: rot(backKnee),
    frontFoot: rot(frontFoot),
    backFoot: rot(backFoot),
    leadShoulder: rot(leadShoulder),
    offShoulder: rot(offShoulder),
    leadElbow: rot(leadElbow),
    offElbow: rot(offElbow),
    leadHand: rot(leadHand),
    offHand: rot(offHand),
    swordGuard: rGuard,
    swordPommel: rPommel,
    swordTip: rTip,
    swordMid: rMid,
    scabbardRoot: rot(scabbardRoot),
    scabbardTip: rot(scabbardTip),
    bladeAngleWorld: Math.atan2(rTip.y - rGuard.y, rTip.x - rGuard.x),
    pose,
  };
}

/** 繪製平滑漸細有機膠囊肢體（圓頭朝外封口，無接縫缺口） */
function drawTaperedSegment(ctx, a, b, rStart, rEnd, fillStyle) {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const len = Math.hypot(dx, dy);
  if (len < 0.5) return;
  const nx = -dy / len;
  const ny = dx / len;
  const a1 = Math.atan2(ny, nx);
  const a2 = Math.atan2(-ny, -nx);

  ctx.beginPath();
  ctx.moveTo(a.x + nx * rStart, a.y + ny * rStart);
  ctx.lineTo(b.x + nx * rEnd, b.y + ny * rEnd);
  ctx.arc(b.x, b.y, rEnd, a1, a2, true);
  ctx.lineTo(a.x - nx * rStart, a.y - ny * rStart);
  ctx.arc(a.x, a.y, rStart, a2, a1, true);
  ctx.closePath();

  ctx.fillStyle = fillStyle;
  ctx.fill();
}

/** 繪製決定性歷史取樣的飄逸絲帶（具段長夾限，高速瞬移亦維持流暢空氣動力尾跡） */
function drawFlowingRibbon(ctx, anchorHistory, widthStart, widthEnd, fillStyle, edgeColor, t, windSeed = 0, maxSegLen = 22) {
  if (!anchorHistory || anchorHistory.length < 3) return;

  // 先對歷史座標套用段長夾限，防止 3000px/s 瞬移將圍巾拉成貫穿全畫面的細線
  const clamped = [{ x: anchorHistory[0].x, y: anchorHistory[0].y, facing: anchorHistory[0].facing }];
  for (let i = 1; i < anchorHistory.length; i++) {
    const prev = clamped[i - 1];
    const raw = anchorHistory[i];
    const dx = raw.x - prev.x;
    const dy = raw.y - prev.y;
    const dist = Math.hypot(dx, dy);
    if (dist > maxSegLen) {
      const k = maxSegLen / dist;
      clamped.push({ x: prev.x + dx * k, y: prev.y + dy * k, facing: raw.facing });
    } else if (dist < 4) {
      // 靜止時受夜風往身後吹拂展開
      clamped.push({ x: prev.x - raw.facing * (maxSegLen * 0.72), y: prev.y - 2, facing: raw.facing });
    } else {
      clamped.push({ x: raw.x, y: raw.y, facing: raw.facing });
    }
  }

  const pts = clamped.map((p, idx) => {
    if (idx === 0) return { x: p.x, y: p.y };
    const frac = idx / (clamped.length - 1);
    const flutter = Math.sin(t * 14.5 - idx * 0.92 + windSeed) * (4 + frac * 15);
    const driftY = Math.cos(t * 9.2 - idx * 0.7 + windSeed) * (2 + frac * 7);
    return {
      x: p.x - p.facing * frac * 16 + flutter * 0.3,
      y: p.y + flutter * 0.5 + driftY - frac * 5,
    };
  });

  const leftPts = [];
  const rightPts = [];
  for (let i = 0; i < pts.length; i++) {
    const frac = i / (pts.length - 1);
    const halfW = lerp(widthStart, widthEnd, frac) * 0.5;
    const prev = pts[Math.max(0, i - 1)];
    const next = pts[Math.min(pts.length - 1, i + 1)];
    const dx = next.x - prev.x;
    const dy = next.y - prev.y;
    const len = Math.hypot(dx, dy) || 1;
    const nx = -dy / len;
    const ny = dx / len;
    leftPts.push({ x: pts[i].x + nx * halfW, y: pts[i].y + ny * halfW });
    rightPts.push({ x: pts[i].x - nx * halfW, y: pts[i].y - ny * halfW });
  }

  ctx.save();
  ctx.beginPath();
  ctx.moveTo(leftPts[0].x, leftPts[0].y);
  for (let i = 1; i < leftPts.length; i++) ctx.lineTo(leftPts[i].x, leftPts[i].y);
  for (let i = rightPts.length - 1; i >= 0; i--) ctx.lineTo(rightPts[i].x, rightPts[i].y);
  ctx.closePath();
  ctx.fillStyle = fillStyle;
  ctx.fill();

  if (edgeColor) {
    ctx.strokeStyle = edgeColor;
    ctx.lineWidth = 2.0;
    ctx.beginPath();
    ctx.moveTo(leftPts[0].x, leftPts[0].y);
    for (let i = 1; i < leftPts.length; i++) ctx.lineTo(leftPts[i].x, leftPts[i].y);
    ctx.stroke();
  }
  ctx.restore();
}

/** 繪製修長武士長劍（含微弧刀身、護手、發光元素刃口、真實逐格入鞘與鞘口鎖定冷光） */
function drawKatana(ctx, skel, palette, impactMode = 'none') {
  const { pose, scale, swordGuard, swordPommel, swordTip, scabbardRoot, scabbardTip } = skel;
  const sheathed = clamp(pose.sheathed ?? 0, 0, 1);
  const bladeEnergy = clamp(pose.bladeEnergy ?? 0.65, 0, 2.2);
  const sheathGlint = clamp(pose.sheathGlint ?? 0, 0, 1.5);

  // 1. 腰際劍鞘（始終存在，附鞘口微光標記）
  ctx.save();
  ctx.lineCap = 'round';
  ctx.strokeStyle = impactMode === 'bw-white' ? '#000000' : impactMode === 'bw-black' ? '#FFFFFF' : '#14151D';
  ctx.lineWidth = 7.0 * scale;
  ctx.beginPath();
  ctx.moveTo(scabbardRoot.x, scabbardRoot.y);
  ctx.lineTo(scabbardTip.x, scabbardTip.y);
  ctx.stroke();

  if (impactMode === 'none') {
    ctx.strokeStyle = palette.rim;
    ctx.lineWidth = 1.8 * scale;
    ctx.beginPath();
    ctx.moveTo(scabbardRoot.x, scabbardRoot.y);
    ctx.lineTo(lerp(scabbardRoot.x, scabbardTip.x, 0.28), lerp(scabbardRoot.y, scabbardTip.y, 0.28));
    ctx.stroke();
  }
  ctx.restore();

  // 刀身與劍柄方向向量（收鞘中仍保留精確護手／劍柄軸線）
  const dx = swordTip.x - swordGuard.x;
  const dy = swordTip.y - swordGuard.y;
  const len = Math.hypot(dx, dy);

  const hdx = swordGuard.x - swordPommel.x;
  const hdy = swordGuard.y - swordPommel.y;
  const hLen = Math.hypot(hdx, hdy) || 1;
  const axisX = len > 2.5 ? dx / len : hdx / hLen;
  const axisY = len > 2.5 ? dy / len : hdy / hLen;
  const nx = -axisY;
  const ny = axisX;

  ctx.save();

  // 2. 只要露刃長度 > 2.5px 即繪製漸縮刀身（從 100% 逐步滑入鞘口，絕不瞬間消失！）
  if (len > 2.5) {
    const curveAmt = 9 * scale * skel.facing * (1 - clamp(sheathed * 1.4, 0, 1)) * clamp(len / (120 * scale), 0.15, 1);
    const ctrl = {
      x: lerp(swordGuard.x, swordTip.x, 0.56) + nx * curveAmt,
      y: lerp(swordGuard.y, swordTip.y, 0.56) + ny * curveAmt,
    };

    if (impactMode === 'none' && bladeEnergy > 0.05) {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.lineCap = 'round';
      ctx.strokeStyle = palette.bladeEdge;
      ctx.globalAlpha = clamp(0.28 * bladeEnergy, 0, 0.72);
      ctx.lineWidth = (10 + 4.5 * bladeEnergy) * scale;
      ctx.beginPath();
      ctx.moveTo(swordGuard.x, swordGuard.y);
      ctx.quadraticCurveTo(ctrl.x, ctrl.y, swordTip.x, swordTip.y);
      ctx.stroke();
      ctx.restore();
    }

    const baseHalf = 3.6 * scale;
    const tipHalf = sheathed > 0.2 ? 2.4 * scale : 0.4 * scale;
    ctx.beginPath();
    ctx.moveTo(swordGuard.x + nx * baseHalf, swordGuard.y + ny * baseHalf);
    ctx.quadraticCurveTo(ctrl.x + nx * (baseHalf * 0.76), ctrl.y + ny * (baseHalf * 0.76), swordTip.x + nx * tipHalf * 0.5, swordTip.y + ny * tipHalf * 0.5);
    ctx.lineTo(swordTip.x - nx * tipHalf * 0.3, swordTip.y - ny * tipHalf * 0.3);
    ctx.quadraticCurveTo(ctrl.x - nx * (baseHalf * 0.45), ctrl.y - ny * (baseHalf * 0.45), swordGuard.x - nx * (baseHalf * 0.5), swordGuard.y - ny * (baseHalf * 0.5));
    ctx.closePath();

    if (impactMode === 'bw-white') {
      ctx.fillStyle = '#000000';
    } else if (impactMode === 'bw-black') {
      ctx.fillStyle = '#FFFFFF';
    } else {
      const bladeGrad = ctx.createLinearGradient(swordGuard.x, swordGuard.y, swordTip.x, swordTip.y);
      bladeGrad.addColorStop(0, '#E8F0FC');
      bladeGrad.addColorStop(0.55, palette.bladeHot);
      bladeGrad.addColorStop(1, '#FFFFFF');
      ctx.fillStyle = bladeGrad;
    }
    ctx.fill();

    if (impactMode === 'none') {
      ctx.strokeStyle = palette.bladeEdge;
      ctx.lineWidth = 2.0 * scale;
      ctx.beginPath();
      ctx.moveTo(swordGuard.x + nx * baseHalf, swordGuard.y + ny * baseHalf);
      ctx.quadraticCurveTo(ctrl.x + nx * (baseHalf * 0.76), ctrl.y + ny * (baseHalf * 0.76), swordTip.x, swordTip.y);
      ctx.stroke();
    }
  }

  // 3. 劍柄（Tsuka）與護手（Tsuba）
  ctx.strokeStyle = impactMode === 'bw-white' ? '#000000' : impactMode === 'bw-black' ? '#FFFFFF' : '#1A1B24';
  ctx.lineWidth = 5.4 * scale;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(swordPommel.x, swordPommel.y);
  ctx.lineTo(swordGuard.x, swordGuard.y);
  ctx.stroke();

  ctx.strokeStyle = impactMode === 'bw-white' ? '#000000' : impactMode === 'bw-black' ? palette.rim : palette.rimHot;
  ctx.lineWidth = 3.4 * scale;
  ctx.beginPath();
  ctx.moveTo(swordGuard.x - nx * 10.5 * scale, swordGuard.y - ny * 10.5 * scale);
  ctx.lineTo(swordGuard.x + nx * 10.5 * scale, swordGuard.y + ny * 10.5 * scale);
  ctx.stroke();

  // 4. 鞘口鎖定／按柄預備之冷冽金屬星芒閃光（sheathGlint）
  if (impactMode === 'none' && sheathGlint > 0.03) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.translate(swordGuard.x, swordGuard.y);
    const r = (34 + 28 * sheathGlint) * scale;
    const g = ctx.createRadialGradient(0, 0, 1, 0, 0, r * 0.55);
    g.addColorStop(0, `rgba(255, 255, 255, ${clamp(sheathGlint, 0, 1)})`);
    g.addColorStop(0.45, palette.rim);
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.55, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = `rgba(255, 255, 255, ${clamp(sheathGlint, 0, 1)})`;
    for (const ang of [0, Math.PI / 2]) {
      ctx.save();
      ctx.rotate(ang + 0.18);
      ctx.beginPath();
      ctx.moveTo(-r, 0);
      ctx.quadraticCurveTo(0, -2.8 * scale, r, 0);
      ctx.quadraticCurveTo(0, 2.8 * scale, -r, 0);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }
    ctx.restore();
  }

  ctx.restore();
}

/**
 * 繪製高速殘影（取樣過去 4 個時間點渲染色偏半透明剪影）
 */
export function drawFighterAfterimages(ctx, kind, simT, getPoseAt) {
  const curPose = getPoseAt(simT);
  const strength = clamp(curPose.afterimage ?? 0, 0, 1);
  if (strength <= 0.04) return;

  const palette = FIGHTER_PALETTES[kind];
  const count = 4;
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';

  for (let i = count; i >= 1; i--) {
    const dt = i * 0.028;
    const p = getPoseAt(Math.max(0, simT - dt));
    const skel = computeFighterSkeleton(p);
    const alpha = strength * (0.34 * (1 - (i - 1) / count));
    if (alpha <= 0.015) continue;

    ctx.save();
    ctx.globalAlpha = alpha;
    const tint = palette.rim;
    drawTaperedSegment(ctx, skel.backHip, skel.backKnee, 10 * skel.scale, 13 * skel.scale, tint);
    drawTaperedSegment(ctx, skel.backKnee, skel.backFoot, 11 * skel.scale, 4.5 * skel.scale, tint);
    drawTaperedSegment(ctx, skel.frontHip, skel.frontKnee, 11 * skel.scale, 14 * skel.scale, tint);
    drawTaperedSegment(ctx, skel.frontKnee, skel.frontFoot, 11.5 * skel.scale, 4.5 * skel.scale, tint);
    drawTaperedSegment(ctx, skel.pelvis, skel.shoulder, 11 * skel.scale, 17 * skel.scale, tint);
    drawTaperedSegment(ctx, skel.leadShoulder, skel.leadElbow, 7 * skel.scale, 6 * skel.scale, tint);
    drawTaperedSegment(ctx, skel.leadElbow, skel.leadHand, 6 * skel.scale, 4.5 * skel.scale, tint);
    ctx.fillStyle = tint;
    ctx.beginPath();
    ctx.arc(skel.head.x, skel.head.y, 13.5 * skel.scale, 0, Math.PI * 2);
    ctx.fill();

    // 殘影劍光
    if ((p.sheathed ?? 0) < 0.8) {
      ctx.strokeStyle = palette.rimHot;
      ctx.lineWidth = 3.5 * skel.scale;
      ctx.beginPath();
      ctx.moveTo(skel.swordGuard.x, skel.swordGuard.y);
      ctx.lineTo(skel.swordTip.x, skel.swordTip.y);
      ctx.stroke();
    }
    ctx.restore();
  }
  ctx.restore();
}

/**
 * 繪製完整劍客（剪影本體、飄帶／羽織、發光眼神、邊緣背光與長劍）
 * @param {string} impactMode - 'none' | 'bw-white' | 'bw-black'
 */
export function drawFighter(ctx, kind, simT, getPoseAt, { impactMode = 'none' } = {}) {
  const palette = FIGHTER_PALETTES[kind];
  const pose = getPoseAt(simT);
  const skel = computeFighterSkeleton(pose);
  const { scale, facing: f } = skel;

  const isBWWhite = impactMode === 'bw-white';
  const isBWBlack = impactMode === 'bw-black';
  const bodyColor = isBWWhite ? '#000000' : isBWBlack ? '#FFFFFF' : palette.body;
  const backLimbColor = isBWWhite ? '#000000' : isBWBlack ? '#E8EEF5' : '#050609';
  const rimStroke = isBWWhite ? null : isBWBlack ? palette.rim : palette.rim;

  // 歷史取樣飄帶座標（決定性物理風吹拖曳）
  const sampleCount = 10;
  const neckHistory = [];
  const waistHistory = [];
  const headHistory = [];
  for (let i = 0; i < sampleCount; i++) {
    const pastT = Math.max(0, simT - i * 0.024);
    const p = getPoseAt(pastT);
    const s = computeFighterSkeleton(p);
    neckHistory.push({ x: s.shoulder.x - s.facing * 4 * s.scale, y: s.shoulder.y - 2 * s.scale, facing: s.facing });
    waistHistory.push({ x: s.pelvis.x - s.facing * 6 * s.scale, y: s.pelvis.y + 4 * s.scale, facing: s.facing });
    headHistory.push({ x: s.head.x - s.facing * 10 * s.scale, y: s.head.y - 3 * s.scale, facing: s.facing });
  }

  ctx.save();

  // 1. 角色背後能量氣場微光（僅正常模式）
  if (impactMode === 'none') {
    const aura = 0.25 + clamp(pose.auraBurst ?? 0, 0, 1.5) * 0.75;
    const ag = ctx.createRadialGradient(skel.shoulder.x, skel.shoulder.y, 12, skel.shoulder.x, skel.shoulder.y, (110 + aura * 75) * scale);
    ag.addColorStop(0, kind === 'flame' ? `rgba(255, 86, 36, ${0.22 * aura})` : `rgba(56, 196, 255, ${0.24 * aura})`);
    ag.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = ag;
    ctx.beginPath();
    ctx.arc(skel.shoulder.x, skel.shoulder.y, (110 + aura * 75) * scale, 0, Math.PI * 2);
    ctx.fill();
  }

  // 2. 背後飄帶：赤焰（雙尾長圍巾）vs 蒼雷（開襟羽織下擺＋長束髮飄帶）
  const clothFill = isBWWhite ? '#000000' : isBWBlack ? '#FFFFFF' : palette.clothFill;
  const clothEdge = isBWWhite ? null : palette.clothEdge;
  if (kind === 'flame') {
    drawFlowingRibbon(ctx, neckHistory, 18 * scale, 4.2 * scale, clothFill, clothEdge, simT, 0.4, 24 * scale);
    drawFlowingRibbon(ctx, neckHistory.slice(0, 7), 11 * scale, 2.5 * scale, bodyColor, clothEdge, simT, 2.3, 21 * scale);
  } else {
    drawFlowingRibbon(ctx, waistHistory, 33 * scale, 16 * scale, clothFill, clothEdge, simT, 1.1, 22 * scale);
    drawFlowingRibbon(ctx, headHistory, 10 * scale, 2.2 * scale, bodyColor, clothEdge, simT, 3.2, 20 * scale);
  }

  // 繪製一組完整無縫武者剪影骨架（供邊緣光外擴層與實體深黑剪影層共用）
  const renderBodySilhouette = (fillMain, fillBack, pad = 0, shiftX = 0, shiftY = 0) => {
    const sh = (pt) => ({ x: pt.x + shiftX, y: pt.y + shiftY });
    // 後肢體
    drawTaperedSegment(ctx, sh(skel.backHip), sh(skel.backKnee), (10.5 + pad) * scale, (14 + pad) * scale, fillBack);
    drawTaperedSegment(ctx, sh(skel.backKnee), sh(skel.backFoot), (11.5 + pad) * scale, (4.4 + pad * 0.7) * scale, fillBack);
    drawTaperedSegment(ctx, sh(skel.offShoulder), sh(skel.offElbow), (7.6 + pad) * scale, (6.5 + pad) * scale, fillBack);
    drawTaperedSegment(ctx, sh(skel.offElbow), sh(skel.offHand), (6.5 + pad) * scale, (4.4 + pad * 0.7) * scale, fillBack);

    // 寬肩細腰軀幹＋武道袴裙擺銜接
    drawTaperedSegment(ctx, sh(skel.pelvis), sh(skel.shoulder), (12.5 + pad) * scale, (17.5 + pad) * scale, fillMain);

    // 前腿（寬口劍道袴上寬下窄流暢輪廓）
    drawTaperedSegment(ctx, sh(skel.frontHip), sh(skel.frontKnee), (12 + pad) * scale, (15.5 + pad) * scale, fillMain);
    drawTaperedSegment(ctx, sh(skel.frontKnee), sh(skel.frontFoot), (12.5 + pad) * scale, (4.6 + pad * 0.7) * scale, fillMain);

    // 頭部與動漫銳利髮型剪影
    ctx.save();
    ctx.translate(skel.head.x + shiftX, skel.head.y + shiftY);
    ctx.rotate(skel.bodyRot);
    ctx.fillStyle = fillMain;
    ctx.beginPath();
    ctx.ellipse(0, 0, (14.2 + pad) * scale, (15.2 + pad) * scale, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.beginPath();
    if (kind === 'flame') {
      ctx.moveTo(-f * 5 * scale, (-14 - pad) * scale);
      ctx.lineTo(-f * (24 + pad) * scale, -19 * scale);
      ctx.lineTo(-f * 13 * scale, -8 * scale);
      ctx.lineTo(-f * (27 + pad) * scale, -4 * scale);
      ctx.lineTo(-f * 12 * scale, 2 * scale);
      ctx.lineTo(-f * (20 + pad) * scale, 10 * scale);
      ctx.lineTo(-f * 5 * scale, 9 * scale);
    } else {
      ctx.moveTo(-f * 4 * scale, (-14 - pad) * scale);
      ctx.lineTo(-f * (22 + pad) * scale, -13 * scale);
      ctx.lineTo(-f * 12 * scale, -5 * scale);
      ctx.lineTo(-f * (23 + pad) * scale, -1 * scale);
      ctx.lineTo(-f * 11 * scale, 6 * scale);
      ctx.lineTo(-f * 4 * scale, 10 * scale);
    }
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  };

  // 3. 雙層無縫剪影：先繪略偏移的高亮元素背光輪廓（Rim Light），再疊純黑武者本體，徹底消除關節割裂感！
  if (rimStroke) {
    renderBodySilhouette(rimStroke, rimStroke, 2.0, f * 2.1 * scale, -1.0 * scale);
  }
  renderBodySilhouette(bodyColor, backLimbColor, 0, 0, 0);

  // 劍道腰帶（Obi）強調色
  if (impactMode === 'none') {
    ctx.save();
    ctx.strokeStyle = palette.sash;
    ctx.lineWidth = 6.0 * scale;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(skel.pelvis.x - 11.5 * scale, skel.pelvis.y + 1 * scale);
    ctx.lineTo(skel.pelvis.x + 11.5 * scale, skel.pelvis.y + 1 * scale);
    ctx.stroke();
    ctx.restore();
  }

  // 4. 發光銳利眼眸＋高速眼神拖尾閃光
  const eyeGlow = clamp(pose.eyeGlow ?? 0.9, 0, 2.2);
  if (eyeGlow > 0.05) {
    ctx.save();
    ctx.translate(skel.head.x, skel.head.y);
    ctx.rotate(skel.bodyRot);
    const ex = f * 7.5 * scale;
    const ey = -1.5 * scale;
    if (impactMode === 'none') {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      const eg = ctx.createRadialGradient(ex, ey, 0.5, ex, ey, 16 * scale * eyeGlow);
      eg.addColorStop(0, palette.core);
      eg.addColorStop(0.35, palette.eye);
      eg.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = eg;
      ctx.beginPath();
      ctx.arc(ex, ey, 16 * scale * eyeGlow, 0, Math.PI * 2);
      ctx.fill();

      if (eyeGlow > 1.05) {
        const streakLen = (26 + (eyeGlow - 1) * 44) * scale;
        ctx.strokeStyle = palette.core;
        ctx.lineWidth = 2.2 * scale;
        ctx.beginPath();
        ctx.moveTo(ex - f * streakLen * 0.65, ey + 2 * scale);
        ctx.lineTo(ex + f * streakLen * 0.45, ey - 3 * scale);
        ctx.stroke();
      }
      ctx.restore();
    }

    ctx.fillStyle = isBWWhite ? '#FFFFFF' : isBWBlack ? palette.eye : palette.core;
    ctx.beginPath();
    ctx.moveTo(ex - f * 4 * scale, ey - 1.5 * scale);
    ctx.lineTo(ex + f * 3.2 * scale, ey - 0.2 * scale);
    ctx.lineTo(ex - f * 2.5 * scale, ey + 2.2 * scale);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  // 5. 長劍（與前臂自然結合）
  drawKatana(ctx, skel, palette, impactMode);

  // 6. 主持劍前臂（同樣採用無縫背光＋實體疊層，壓在劍柄上方確保自然握持）
  if (rimStroke) {
    drawTaperedSegment(
      ctx,
      { x: skel.leadShoulder.x + f * 1.8 * scale, y: skel.leadShoulder.y - 1 * scale },
      { x: skel.leadElbow.x + f * 1.8 * scale, y: skel.leadElbow.y - 1 * scale },
      10.2 * scale,
      9.0 * scale,
      rimStroke
    );
    drawTaperedSegment(
      ctx,
      { x: skel.leadElbow.x + f * 1.8 * scale, y: skel.leadElbow.y - 1 * scale },
      { x: skel.leadHand.x + f * 1.8 * scale, y: skel.leadHand.y - 1 * scale },
      9.0 * scale,
      5.8 * scale,
      rimStroke
    );
  }
  drawTaperedSegment(ctx, skel.leadShoulder, skel.leadElbow, 8.6 * scale, 7.4 * scale, bodyColor);
  drawTaperedSegment(ctx, skel.leadElbow, skel.leadHand, 7.6 * scale, 4.8 * scale, bodyColor);

  ctx.restore();
  return skel;
}
