/**
 * 004-sword-duel — 5 幕高速劍決編舞、決定性時間扭曲（頓幀／慢動作）、動態運鏡與對拍音效表
 * 採用「真實時間編排 → 預先映射至模擬時間軸」架構，讓 Hit-Stop 頓幀與 Bullet-Time 慢動作
 * 100% 決定性且與碰撞火花、黑白衝擊幀、音效點零飄移精準對拍。
 */

import { clamp, ease, invLerp, lerp } from '../../engine/core.js';
import { GROUND_Y, WORLD_CX } from './stage-world.js';

export const DURATION = 34.0;

/** 5 幕章節導覽（供播放器時間軸標記與章節清單使用） */
export const chapters = [
  { id: '01-standoff',     title: '靜夜對峙與拔刀', start: 0.0,  end: 4.2  },
  { id: '02-ground-clash', title: '地面極速連打',   start: 4.2,  end: 11.5 },
  { id: '03-aerial-duel',  title: '騰空雲海激戰',   start: 11.5, end: 21.5 },
  { id: '04-climax-burst', title: '天際必殺互貫',   start: 21.5, end: 28.5 },
  { id: '05-aftermath',    title: '勢均力敵收刀',   start: 28.5, end: 34.0 },
];

/* ==================== 1. 決定性時間扭曲（Hit-Stop 頓幀 & Bullet-Time 慢動作） ==================== */

const TIME_WARP_WINDOWS = [
  { start: 4.35,  end: 4.42,  rate: 0.05 }, // Clash #1 微頓幀
  { start: 6.75,  end: 6.81,  rate: 0.06 }, // Clash #4 空中旋斬頓幀
  { start: 10.18, end: 10.28, rate: 0.04 }, // Act 2 破地重劈重頓幀
  { start: 13.62, end: 13.69, rate: 0.06 }, // 穿雲首碰頓幀
  { start: 16.72, end: 16.79, rate: 0.06 }, // 連閃收束重擊頓幀
  { start: 17.55, end: 19.45, rate: 0.24 }, // 巨月前滯空 Bullet-Time 慢動作角力
  { start: 25.45, end: 25.60, rate: 0.04 }, // Act 4 終極俯衝互貫大頓幀
];

/** 建置單調分段積分表，實現 O(1) 決定性 realT → simT 映射 */
function buildTimeWarpTable() {
  const pts = [0];
  for (const w of TIME_WARP_WINDOWS) {
    pts.push(w.start, w.end);
  }
  pts.push(DURATION + 2);
  const uniq = [...new Set(pts)].sort((a, b) => a - b);

  const segments = [];
  let accSim = 0;
  for (let i = 0; i < uniq.length - 1; i++) {
    const a = uniq[i];
    const b = uniq[i + 1];
    const mid = (a + b) * 0.5;
    let rate = 1.0;
    for (const w of TIME_WARP_WINDOWS) {
      if (mid >= w.start && mid <= w.end) {
        rate = w.rate;
        break;
      }
    }
    segments.push({ a, b, rate, simStart: accSim, simEnd: accSim + (b - a) * rate });
    accSim += (b - a) * rate;
  }
  return segments;
}

const WARP_SEGMENTS = buildTimeWarpTable();

/** 將真實秒數映射為含頓幀與慢動作的模擬時間（純函式、嚴格單調遞增） */
export function mapRealToSimTime(realT) {
  const t = Math.max(0, realT);
  for (const seg of WARP_SEGMENTS) {
    if (t <= seg.b) {
      return seg.simStart + (t - seg.a) * seg.rate;
    }
  }
  const last = WARP_SEGMENTS[WARP_SEGMENTS.length - 1];
  return last.simEnd + (t - last.b);
}

/* ==================== 2. 姿勢關鍵影格插值工具 ==================== */

const DEFAULT_POSE = {
  x: WORLD_CX,
  y: GROUND_Y,
  facing: 1,
  scale: 1.0,
  bodyRot: 0,
  crouch: 0.15,
  torsoLean: 0.16,
  headTilt: 0.08,
  pelvisShiftX: 4,
  stanceWidth: 64,
  frontFootX: 0,
  backFootX: 0,
  frontFootLift: 0,
  backFootLift: 0,
  handX: 38,
  handY: 12,
  offHandX: -28,
  offHandY: 20,
  twoHanded: 1,
  swordAngle: -0.45,
  swordLength: 178,
  sheathed: 0,
  bladeEnergy: 0.7,
  eyeGlow: 0.9,
  auraBurst: 0,
  trailStrength: 0,
  afterimage: 0,
};

const NUMERIC_KEYS = [
  'x', 'y', 'scale', 'bodyRot', 'crouch', 'torsoLean', 'headTilt', 'pelvisShiftX',
  'stanceWidth', 'frontFootX', 'backFootX', 'frontFootLift', 'backFootLift',
  'handX', 'handY', 'offHandX', 'offHandY', 'twoHanded', 'swordAngle', 'swordLength',
  'sheathed', 'bladeEnergy', 'eyeGlow', 'auraBurst', 'trailStrength', 'afterimage',
];

function compileTrack(keyframes) {
  const compiled = [];
  let running = { ...DEFAULT_POSE };
  for (const kf of keyframes) {
    running = { ...running, ...kf };
    compiled.push({
      ...running,
      t: kf.t,
      simT: mapRealToSimTime(kf.t),
      easeFn: kf.ease || ease.inOutCubic,
      facing: running.facing,
    });
  }
  return compiled.sort((a, b) => a.simT - b.simT);
}

function sampleTrackAtSim(track, simT) {
  if (simT <= track[0].simT) return track[0];
  const last = track[track.length - 1];
  if (simT >= last.simT) return last;

  for (let i = 0; i < track.length - 1; i++) {
    const a = track[i];
    const b = track[i + 1];
    if (simT >= a.simT && simT <= b.simT) {
      const span = Math.max(1e-5, b.simT - a.simT);
      const rawU = clamp((simT - a.simT) / span, 0, 1);
      const u = b.easeFn ? b.easeFn(rawU) : rawU;
      const out = { facing: rawU < 0.5 ? a.facing : b.facing };
      for (const k of NUMERIC_KEYS) {
        out[k] = lerp(a[k], b[k], u);
      }
      return out;
    }
  }
  return last;
}

/* ==================== 3. 雙雄 5 幕完整關鍵動作軌跡 ==================== */

// 赤焰劍客（左方起手，facing: +1，長圍巾＋火舌刀光）
const FLAME_TRACK = compileTrack([
  // Act 1：靜夜對峙與蓄力拔刀
  { t: 0.0,  x: 600, y: GROUND_Y, facing: 1, crouch: 0.08, torsoLean: 0.08, stanceWidth: 56, handX: 10, handY: 36, twoHanded: 0, offHandX: -12, offHandY: 34, swordAngle: 2.55, sheathed: 1, bladeEnergy: 0.15, eyeGlow: 0.45, auraBurst: 0, trailStrength: 0, afterimage: 0, ease: ease.linear },
  { t: 1.75, x: 600, y: GROUND_Y, crouch: 0.12, torsoLean: 0.12, eyeGlow: 0.75, ease: ease.inOutQuad },
  { t: 2.55, x: 612, y: GROUND_Y, crouch: 0.82, torsoLean: 0.52, stanceWidth: 88, handX: 4, handY: 42, offHandX: -18, offHandY: 38, eyeGlow: 1.85, auraBurst: 0.55, sheathed: 1, ease: ease.outCubic },
  { t: 3.45, x: 615, y: GROUND_Y, crouch: 0.88, torsoLean: 0.62, eyeGlow: 2.0, auraBurst: 0.85, sheathed: 1, ease: ease.linear },
  // 瞬息拔刀橫斬
  { t: 3.72, x: 645, y: GROUND_Y, crouch: 0.74, torsoLean: 0.58, handX: 52, handY: 8, twoHanded: 1, swordAngle: -0.95, sheathed: 0, bladeEnergy: 1.35, trailStrength: 1.0, afterimage: 0.65, ease: ease.outExpo },
  // 極速突進 → Clash #1（4.35s）
  { t: 4.10, x: 740, y: GROUND_Y, crouch: 0.78, torsoLean: 0.68, stanceWidth: 96, handX: 34, handY: -12, swordAngle: -1.85, trailStrength: 0.9, afterimage: 1.0, ease: ease.inQuad },
  { t: 4.35, x: 836, y: GROUND_Y, crouch: 0.56, torsoLean: 0.44, stanceWidth: 90, handX: 48, handY: 12, swordAngle: -0.94, bladeEnergy: 1.5, trailStrength: 1.2, afterimage: 0.95, ease: ease.outExpo },

  // Act 2：交錯換位＋連續 6 連拼刀
  { t: 4.60, x: 882, y: GROUND_Y, crouch: 0.62, torsoLean: 0.55, handX: 52, handY: 22, swordAngle: 0.42, trailStrength: 0.85, afterimage: 0.7, ease: ease.outQuad },
  // 瞬移交叉衝刺至右側並反身回砍！
  { t: 5.18, x: 1255, y: GROUND_Y, facing: 1, crouch: 0.72, torsoLean: 0.70, stanceWidth: 98, handX: -12, handY: 20, swordAngle: 2.65, trailStrength: 0.75, afterimage: 1.0, ease: ease.outExpo },
  { t: 5.38, x: 1215, y: GROUND_Y, facing: -1, crouch: 0.74, torsoLean: 0.55, handX: 30, handY: 28, swordAngle: 1.45, trailStrength: 0.7, afterimage: 0.8, ease: ease.outQuad },
  // Clash #2（5.65s，右側反身低斬對碰）
  { t: 5.65, x: 1084, y: GROUND_Y, facing: -1, crouch: 0.68, torsoLean: 0.48, handX: 46, handY: 20, swordAngle: -0.82, bladeEnergy: 1.4, trailStrength: 1.2, afterimage: 0.9, ease: ease.outExpo },
  // Clash #3（6.20s，高揚上撩反擊）
  { t: 5.95, x: 1045, y: GROUND_Y, facing: -1, crouch: 0.52, torsoLean: 0.34, handX: 24, handY: 36, swordAngle: 1.35, trailStrength: 0.85, afterimage: 0.65, ease: ease.inOutQuad },
  { t: 6.20, x: 1030, y: GROUND_Y, facing: -1, crouch: 0.32, torsoLean: 0.25, handX: 50, handY: -8, swordAngle: -1.04, bladeEnergy: 1.45, trailStrength: 1.25, afterimage: 0.85, ease: ease.outExpo },
  // Clash #4（6.75s，小騰空旋斬對撞，同時換回左側）
  { t: 6.50, x: 905, y: GROUND_Y - 125, facing: 1, bodyRot: 0.32, crouch: 0.45, frontFootLift: 36, backFootLift: 24, handX: 32, handY: -22, swordAngle: -1.95, trailStrength: 1.0, afterimage: 0.9, ease: ease.outCubic },
  { t: 6.75, x: 890, y: GROUND_Y - 105, facing: 1, bodyRot: 0.22, crouch: 0.48, frontFootLift: 28, backFootLift: 32, handX: 48, handY: 8, swordAngle: -0.92, bladeEnergy: 1.55, trailStrength: 1.3, afterimage: 0.9, ease: ease.outExpo },
  // 落地連擊 Clash #5（7.35s）& Clash #6（7.85s）
  { t: 7.08, x: 850, y: GROUND_Y, facing: 1, bodyRot: 0, crouch: 0.65, frontFootLift: 0, backFootLift: 0, handX: 20, handY: -18, swordAngle: -2.15, trailStrength: 0.75, afterimage: 0.6, ease: ease.outQuad },
  { t: 7.35, x: 838, y: GROUND_Y, crouch: 0.48, torsoLean: 0.44, handX: 48, handY: 14, swordAngle: -0.88, bladeEnergy: 1.45, trailStrength: 1.25, afterimage: 0.85, ease: ease.outExpo },
  { t: 7.60, x: 830, y: GROUND_Y, crouch: 0.60, torsoLean: 0.38, handX: 28, handY: 32, swordAngle: 1.25, trailStrength: 0.9, afterimage: 0.7, ease: ease.inOutQuad },
  { t: 7.85, x: 826, y: GROUND_Y, crouch: 0.46, torsoLean: 0.46, handX: 50, handY: 4, swordAngle: -0.98, bladeEnergy: 1.5, trailStrength: 1.25, afterimage: 0.85, ease: ease.outExpo },
  // 後躍蓄勢 → 破地重劈（10.18s）
  { t: 8.45, x: 565, y: GROUND_Y - 95, bodyRot: -0.22, crouch: 0.55, frontFootLift: 22, backFootLift: 38, handX: 26, handY: -16, swordAngle: -2.0, trailStrength: 0.4, afterimage: 0.75, ease: ease.outCubic },
  { t: 9.05, x: 550, y: GROUND_Y, bodyRot: 0, crouch: 0.86, torsoLean: 0.58, frontFootLift: 0, backFootLift: 0, stanceWidth: 94, handX: 16, handY: -24, swordAngle: -2.35, auraBurst: 1.15, eyeGlow: 1.9, trailStrength: 0.3, afterimage: 0.25, ease: ease.outCubic },
  { t: 9.85, x: 740, y: GROUND_Y - 110, bodyRot: 0.28, crouch: 0.45, frontFootLift: 28, backFootLift: 40, handX: 28, handY: -36, swordAngle: -2.05, auraBurst: 1.25, bladeEnergy: 1.75, trailStrength: 1.15, afterimage: 1.0, ease: ease.inCubic },
  { t: 10.18, x: 842, y: GROUND_Y, bodyRot: 0, crouch: 0.76, torsoLean: 0.62, frontFootLift: 0, backFootLift: 0, handX: 48, handY: 22, swordAngle: 0.42, auraBurst: 1.3, bladeEnergy: 1.9, trailStrength: 1.35, afterimage: 0.9, ease: ease.outExpo },
  // 震地氣浪彈飛後退
  { t: 11.15, x: 575, y: GROUND_Y, crouch: 0.74, torsoLean: 0.36, handX: 38, handY: 16, swordAngle: -0.75, auraBurst: 0.55, trailStrength: 0.2, afterimage: 0.45, ease: ease.outCubic },

  // Act 3：踏碎飛石沖天穿雲（11.5–13.62s）
  { t: 11.65, x: 590, y: GROUND_Y, crouch: 0.92, torsoLean: 0.48, handX: 26, handY: 24, swordAngle: 2.35, auraBurst: 0.95, eyeGlow: 1.85, trailStrength: 0.25, afterimage: 0.2, ease: ease.inOutQuad },
  { t: 12.45, x: 705, y: 120, bodyRot: 0.28, crouch: 0.42, frontFootLift: 42, backFootLift: 18, handX: 38, handY: -16, swordAngle: -1.65, trailStrength: 0.95, afterimage: 1.0, ease: ease.outCubic },
  { t: 13.30, x: 780, y: -620, bodyRot: 0.34, crouch: 0.38, frontFootLift: 48, backFootLift: 24, handX: 34, handY: -24, swordAngle: -1.95, trailStrength: 1.05, afterimage: 1.0, ease: ease.inOutCubic },
  // 穿雲首碰（13.62s）
  { t: 13.62, x: 838, y: -710, bodyRot: 0.18, crouch: 0.42, handX: 48, handY: 8, swordAngle: -0.96, bladeEnergy: 1.65, trailStrength: 1.3, afterimage: 0.9, ease: ease.outExpo },

  // 高空 Z 字高速連閃（14.10–17.25s，精準落在每個對撞頂點！）
  { t: 14.15, x: 460, y: -860, facing: 1, bodyRot: 0.45, crouch: 0.55, handX: 36, handY: -12, swordAngle: -1.8, trailStrength: 1.0, afterimage: 1.0, ease: ease.outQuad },
  { t: 14.55, x: 530, y: -885, facing: 1, bodyRot: 0.30, handX: 48, handY: 8, swordAngle: -0.95, trailStrength: 1.3, afterimage: 1.0, ease: ease.outExpo },
  { t: 15.10, x: 1215, y: -635, facing: 1, bodyRot: 0.42, handX: 48, handY: 12, swordAngle: -0.85, trailStrength: 1.35, afterimage: 1.0, ease: ease.outExpo },
  { t: 15.62, x: 845, y: -515, facing: -1, bodyRot: 0.38, handX: 48, handY: 4, swordAngle: -0.95, trailStrength: 1.35, afterimage: 1.0, ease: ease.outExpo },
  { t: 16.12, x: 1110, y: -925, facing: 1, bodyRot: 0.36, handX: 48, handY: 8, swordAngle: -0.92, trailStrength: 1.35, afterimage: 1.0, ease: ease.outExpo },
  { t: 16.72, x: 838, y: -755, facing: 1, bodyRot: 0.24, handX: 48, handY: 8, swordAngle: -0.98, bladeEnergy: 1.7, trailStrength: 1.35, afterimage: 0.95, ease: ease.outExpo },

  // 巨月正前方 Bullet-Time 慢動作角力特寫（17.50–19.45s — 雙劍高舉成銳利英雄 X 交鋒！）
  { t: 17.55, x: 826, y: -725, facing: 1, bodyRot: 0.14, crouch: 0.38, frontFootLift: 28, backFootLift: 40, torsoLean: 0.42, handX: 48, handY: 10, swordAngle: -1.06, auraBurst: 1.1, bladeEnergy: 1.85, eyeGlow: 2.1, trailStrength: 0.45, afterimage: 0.2, ease: ease.outCubic },
  { t: 19.45, x: 838, y: -732, facing: 1, bodyRot: 0.18, crouch: 0.44, frontFootLift: 32, backFootLift: 44, torsoLean: 0.48, handX: 50, handY: 12, swordAngle: -0.98, auraBurst: 1.35, bladeEnergy: 2.0, eyeGlow: 2.2, trailStrength: 0.35, afterimage: 0.15, ease: ease.linear },
  // 猛然互震彈開至高空左側頂點
  { t: 20.45, x: 520, y: -840, facing: 1, bodyRot: -0.35, crouch: 0.42, frontFootLift: 36, backFootLift: 20, handX: 30, handY: -12, swordAngle: -1.85, auraBurst: 0.85, trailStrength: 0.85, afterimage: 0.95, ease: ease.outExpo },

  // Act 4：天際雙極蓄力 → 俯衝互貫必殺（21.5–28.5s）
  { t: 21.60, x: 470, y: -885, facing: 1, bodyRot: 0.08, crouch: 0.30, torsoLean: 0.24, frontFootLift: 26, backFootLift: 44, handX: 22, handY: -34, swordAngle: -2.18, auraBurst: 1.3, bladeEnergy: 1.9, eyeGlow: 2.1, trailStrength: 0.25, afterimage: 0.1, ease: ease.outCubic },
  { t: 24.05, x: 455, y: -895, facing: 1, bodyRot: 0.14, crouch: 0.42, torsoLean: 0.34, handX: 16, handY: -38, swordAngle: -2.42, auraBurst: 1.6, bladeEnergy: 2.2, eyeGlow: 2.2, trailStrength: 0.35, afterimage: 0.15, ease: ease.inOutQuad },
  // 化作熾焰流光高速俯衝交會（25.45s 終極對撞！）
  { t: 24.85, x: 695, y: -795, facing: 1, bodyRot: 0.62, crouch: 0.50, torsoLean: 0.58, handX: 44, handY: -16, swordAngle: -1.42, auraBurst: 1.5, bladeEnergy: 2.2, trailStrength: 1.4, afterimage: 1.0, ease: ease.inCubic },
  { t: 25.45, x: 830, y: -675, facing: 1, bodyRot: 0.30, crouch: 0.44, torsoLean: 0.46, handX: 50, handY: 10, swordAngle: -0.94, auraBurst: 1.6, bladeEnergy: 2.2, trailStrength: 1.4, afterimage: 1.0, ease: ease.outExpo },
  // 貫穿餘波後優雅翻身墜返地面
  { t: 26.35, x: 1185, y: -560, facing: 1, bodyRot: 0.85, crouch: 0.52, handX: 40, handY: 22, swordAngle: 0.85, auraBurst: 0.8, trailStrength: 1.15, afterimage: 0.9, ease: ease.outCubic },
  { t: 27.55, x: 840, y: 120, facing: 1, bodyRot: -0.25, crouch: 0.58, frontFootLift: 24, backFootLift: 38, handX: 30, handY: 16, swordAngle: -0.95, auraBurst: 0.45, trailStrength: 0.55, afterimage: 0.75, ease: ease.inOutCubic },

  // Act 5：勢均力敵・落地滑行煞停與同步收刀（28.5–34.0s）
  { t: 28.65, x: 785, y: GROUND_Y, facing: 1, bodyRot: 0, crouch: 0.86, torsoLean: 0.46, frontFootLift: 0, backFootLift: 0, stanceWidth: 96, handX: 38, handY: 22, swordAngle: 2.55, auraBurst: 0.35, bladeEnergy: 1.0, trailStrength: 0.35, afterimage: 0.55, ease: ease.outCubic },
  { t: 29.55, x: 565, y: GROUND_Y, facing: 1, crouch: 0.78, torsoLean: 0.38, stanceWidth: 86, handX: 34, handY: 24, swordAngle: 2.62, auraBurst: 0.15, bladeEnergy: 0.65, eyeGlow: 1.25, trailStrength: 0, afterimage: 0, ease: ease.outQuart },
  { t: 31.05, x: 565, y: GROUND_Y, crouch: 0.72, torsoLean: 0.32, stanceWidth: 82, handX: 34, handY: 24, swordAngle: 2.62, bladeEnergy: 0.42, eyeGlow: 1.05, ease: ease.inOutQuad },
  // 振刀揮去餘燼並同步收鞘
  { t: 31.42, x: 568, y: GROUND_Y, crouch: 0.16, torsoLean: 0.12, stanceWidth: 60, handX: 46, handY: 4, twoHanded: 0, offHandX: -12, offHandY: 32, swordAngle: -0.35, bladeEnergy: 0.75, trailStrength: 0.65, ease: ease.outExpo },
  { t: 31.88, x: 570, y: GROUND_Y, crouch: 0.08, torsoLean: 0.08, stanceWidth: 56, handX: 8, handY: 38, offHandX: -14, offHandY: 34, swordAngle: 2.55, sheathed: 1, bladeEnergy: 0.12, eyeGlow: 0.85, trailStrength: 0, ease: ease.inOutCubic },
  { t: 34.0,  x: 570, y: GROUND_Y, crouch: 0.06, torsoLean: 0.06, stanceWidth: 56, handX: 8, handY: 38, sheathed: 1, bladeEnergy: 0.08, eyeGlow: 0.65, ease: ease.linear },
]);

// 蒼雷劍客（右方起手，facing: -1，羽織下擺＋束髮飄帶＋分形電弧刀光）
const THUNDER_TRACK = compileTrack([
  // Act 1：靜夜對峙與蓄力拔刀
  { t: 0.0,  x: 1320, y: GROUND_Y, facing: -1, crouch: 0.08, torsoLean: 0.08, stanceWidth: 56, handX: 10, handY: 36, twoHanded: 0, offHandX: -12, offHandY: 34, swordAngle: 2.55, sheathed: 1, bladeEnergy: 0.15, eyeGlow: 0.45, auraBurst: 0, trailStrength: 0, afterimage: 0, ease: ease.linear },
  { t: 1.75, x: 1320, y: GROUND_Y, crouch: 0.12, torsoLean: 0.12, eyeGlow: 0.75, ease: ease.inOutQuad },
  { t: 2.55, x: 1308, y: GROUND_Y, crouch: 0.82, torsoLean: 0.52, stanceWidth: 88, handX: 4, handY: 42, offHandX: -18, offHandY: 38, eyeGlow: 1.85, auraBurst: 0.55, sheathed: 1, ease: ease.outCubic },
  { t: 3.45, x: 1305, y: GROUND_Y, crouch: 0.88, torsoLean: 0.62, eyeGlow: 2.0, auraBurst: 0.85, sheathed: 1, ease: ease.linear },
  // 瞬息拔刀橫斬
  { t: 3.74, x: 1275, y: GROUND_Y, crouch: 0.74, torsoLean: 0.58, handX: 52, handY: 8, twoHanded: 1, swordAngle: -0.92, sheathed: 0, bladeEnergy: 1.35, trailStrength: 1.0, afterimage: 0.65, ease: ease.outExpo },
  // 極速突進 → Clash #1（4.35s）
  { t: 4.10, x: 1180, y: GROUND_Y, crouch: 0.78, torsoLean: 0.68, stanceWidth: 96, handX: 34, handY: -12, swordAngle: -1.85, trailStrength: 0.9, afterimage: 1.0, ease: ease.inQuad },
  { t: 4.35, x: 1084, y: GROUND_Y, crouch: 0.56, torsoLean: 0.44, stanceWidth: 90, handX: 48, handY: 12, swordAngle: -0.94, bladeEnergy: 1.5, trailStrength: 1.2, afterimage: 0.95, ease: ease.outExpo },

  // Act 2：交錯換位＋連續 6 連拼刀
  { t: 4.60, x: 1038, y: GROUND_Y, crouch: 0.62, torsoLean: 0.55, handX: 52, handY: 22, swordAngle: 0.42, trailStrength: 0.85, afterimage: 0.7, ease: ease.outQuad },
  // 瞬移交叉衝刺至左側並反身回砍！
  { t: 5.18, x: 665, y: GROUND_Y, facing: -1, crouch: 0.72, torsoLean: 0.70, stanceWidth: 98, handX: -12, handY: 20, swordAngle: 2.65, trailStrength: 0.75, afterimage: 1.0, ease: ease.outExpo },
  { t: 5.38, x: 705, y: GROUND_Y, facing: 1, crouch: 0.74, torsoLean: 0.55, handX: 30, handY: 28, swordAngle: 1.45, trailStrength: 0.7, afterimage: 0.8, ease: ease.outQuad },
  // Clash #2（5.65s，左側反身低斬對碰）
  { t: 5.65, x: 836, y: GROUND_Y, facing: 1, crouch: 0.68, torsoLean: 0.48, handX: 46, handY: 20, swordAngle: -0.82, bladeEnergy: 1.4, trailStrength: 1.2, afterimage: 0.9, ease: ease.outExpo },
  // Clash #3（6.20s，高架格擋）
  { t: 5.95, x: 815, y: GROUND_Y, facing: 1, crouch: 0.52, torsoLean: 0.34, handX: 28, handY: -22, swordAngle: -2.05, trailStrength: 0.85, afterimage: 0.65, ease: ease.inOutQuad },
  { t: 6.20, x: 790, y: GROUND_Y, facing: 1, crouch: 0.34, torsoLean: 0.25, handX: 50, handY: -8, swordAngle: -1.04, bladeEnergy: 1.45, trailStrength: 1.25, afterimage: 0.85, ease: ease.outExpo },
  // Clash #4（6.75s，小騰空旋斬對撞，同時換回右側）
  { t: 6.50, x: 1125, y: GROUND_Y - 125, facing: -1, bodyRot: 0.32, crouch: 0.45, frontFootLift: 36, backFootLift: 24, handX: 32, handY: -22, swordAngle: -1.95, trailStrength: 1.0, afterimage: 0.9, ease: ease.outCubic },
  { t: 6.75, x: 1140, y: GROUND_Y - 105, facing: -1, bodyRot: 0.22, crouch: 0.48, frontFootLift: 28, backFootLift: 32, handX: 48, handY: 8, swordAngle: -0.92, bladeEnergy: 1.55, trailStrength: 1.3, afterimage: 0.9, ease: ease.outExpo },
  // 落地連擊 Clash #5（7.35s）& Clash #6（7.85s）
  { t: 7.08, x: 1070, y: GROUND_Y, facing: -1, bodyRot: 0, crouch: 0.65, frontFootLift: 0, backFootLift: 0, handX: 20, handY: -18, swordAngle: -2.15, trailStrength: 0.75, afterimage: 0.6, ease: ease.outQuad },
  { t: 7.35, x: 1082, y: GROUND_Y, crouch: 0.48, torsoLean: 0.44, handX: 48, handY: 14, swordAngle: -0.88, bladeEnergy: 1.45, trailStrength: 1.25, afterimage: 0.85, ease: ease.outExpo },
  { t: 7.60, x: 1062, y: GROUND_Y, crouch: 0.60, torsoLean: 0.38, handX: 28, handY: 32, swordAngle: 1.25, trailStrength: 0.9, afterimage: 0.7, ease: ease.inOutQuad },
  { t: 7.85, x: 1064, y: GROUND_Y, crouch: 0.46, torsoLean: 0.46, handX: 50, handY: 4, swordAngle: -0.98, bladeEnergy: 1.5, trailStrength: 1.25, afterimage: 0.85, ease: ease.outExpo },
  // 後躍蓄勢 → 破地重劈（10.18s）
  { t: 8.45, x: 1355, y: GROUND_Y - 95, bodyRot: -0.22, crouch: 0.55, frontFootLift: 22, backFootLift: 38, handX: 26, handY: -16, swordAngle: -2.0, trailStrength: 0.4, afterimage: 0.75, ease: ease.outCubic },
  { t: 9.05, x: 1370, y: GROUND_Y, bodyRot: 0, crouch: 0.86, torsoLean: 0.58, frontFootLift: 0, backFootLift: 0, stanceWidth: 94, handX: 16, handY: -24, swordAngle: -2.35, auraBurst: 1.15, eyeGlow: 1.9, trailStrength: 0.3, afterimage: 0.25, ease: ease.outCubic },
  { t: 9.85, x: 1180, y: GROUND_Y - 110, bodyRot: 0.28, crouch: 0.45, frontFootLift: 28, backFootLift: 40, handX: 28, handY: -36, swordAngle: -2.05, auraBurst: 1.25, bladeEnergy: 1.75, trailStrength: 1.15, afterimage: 1.0, ease: ease.inCubic },
  { t: 10.18, x: 1078, y: GROUND_Y, bodyRot: 0, crouch: 0.76, torsoLean: 0.62, frontFootLift: 0, backFootLift: 0, handX: 48, handY: 22, swordAngle: 0.42, auraBurst: 1.3, bladeEnergy: 1.9, trailStrength: 1.35, afterimage: 0.9, ease: ease.outExpo },
  // 震地氣浪彈飛後退
  { t: 11.15, x: 1345, y: GROUND_Y, crouch: 0.74, torsoLean: 0.36, handX: 38, handY: 16, swordAngle: -0.75, auraBurst: 0.55, trailStrength: 0.2, afterimage: 0.45, ease: ease.outCubic },

  // Act 3：踏碎飛石沖天穿雲（11.5–13.62s）
  { t: 11.65, x: 1330, y: GROUND_Y, crouch: 0.92, torsoLean: 0.48, handX: 26, handY: 24, swordAngle: 2.35, auraBurst: 0.95, eyeGlow: 1.85, trailStrength: 0.25, afterimage: 0.2, ease: ease.inOutQuad },
  { t: 12.45, x: 1215, y: 120, bodyRot: 0.28, crouch: 0.42, frontFootLift: 42, backFootLift: 18, handX: 38, handY: -16, swordAngle: -1.65, trailStrength: 0.95, afterimage: 1.0, ease: ease.outCubic },
  { t: 13.30, x: 1140, y: -620, bodyRot: 0.34, crouch: 0.38, frontFootLift: 48, backFootLift: 24, handX: 34, handY: -24, swordAngle: -1.95, trailStrength: 1.05, afterimage: 1.0, ease: ease.inOutCubic },
  // 穿雲首碰（13.62s）
  { t: 13.62, x: 1082, y: -710, bodyRot: 0.18, crouch: 0.42, handX: 48, handY: 8, swordAngle: -0.96, bladeEnergy: 1.65, trailStrength: 1.3, afterimage: 0.9, ease: ease.outExpo },

  // 高空 Z 字高速連閃（14.10–17.25s）
  { t: 14.15, x: 1460, y: -860, facing: -1, bodyRot: 0.45, crouch: 0.55, handX: 36, handY: -12, swordAngle: -1.8, trailStrength: 1.0, afterimage: 1.0, ease: ease.outQuad },
  { t: 14.55, x: 750, y: -885, facing: -1, bodyRot: 0.30, handX: 48, handY: 8, swordAngle: -0.95, trailStrength: 1.3, afterimage: 1.0, ease: ease.outExpo },
  { t: 15.10, x: 1445, y: -635, facing: -1, bodyRot: 0.42, handX: 48, handY: 12, swordAngle: -0.85, trailStrength: 1.35, afterimage: 1.0, ease: ease.outExpo },
  { t: 15.62, x: 615, y: -515, facing: 1, bodyRot: 0.38, handX: 48, handY: 4, swordAngle: -0.95, trailStrength: 1.35, afterimage: 1.0, ease: ease.outExpo },
  { t: 16.12, x: 1350, y: -925, facing: -1, bodyRot: 0.36, handX: 48, handY: 8, swordAngle: -0.92, trailStrength: 1.35, afterimage: 1.0, ease: ease.outExpo },
  { t: 16.72, x: 1082, y: -755, facing: -1, bodyRot: 0.24, handX: 48, handY: 8, swordAngle: -0.98, bladeEnergy: 1.7, trailStrength: 1.35, afterimage: 0.95, ease: ease.outExpo },

  // 巨月正前方 Bullet-Time 慢動作角力特寫（17.50–19.45s — 雙劍高舉成銳利英雄 X 交鋒！）
  { t: 17.55, x: 1094, y: -725, facing: -1, bodyRot: 0.14, crouch: 0.38, frontFootLift: 28, backFootLift: 40, torsoLean: 0.42, handX: 48, handY: 10, swordAngle: -1.06, auraBurst: 1.1, bladeEnergy: 1.85, eyeGlow: 2.1, trailStrength: 0.45, afterimage: 0.2, ease: ease.outCubic },
  { t: 19.45, x: 1082, y: -732, facing: -1, bodyRot: 0.18, crouch: 0.44, frontFootLift: 32, backFootLift: 44, torsoLean: 0.48, handX: 50, handY: 12, swordAngle: -0.98, auraBurst: 1.35, bladeEnergy: 2.0, eyeGlow: 2.2, trailStrength: 0.35, afterimage: 0.15, ease: ease.linear },
  // 猛然互震彈開至高空右側頂點
  { t: 20.45, x: 1400, y: -840, facing: -1, bodyRot: -0.35, crouch: 0.42, frontFootLift: 36, backFootLift: 20, handX: 30, handY: -12, swordAngle: -1.85, auraBurst: 0.85, trailStrength: 0.85, afterimage: 0.95, ease: ease.outExpo },

  // Act 4：天際雙極蓄力 → 俯衝互貫必殺（21.5–28.5s）
  { t: 21.60, x: 1450, y: -885, facing: -1, bodyRot: 0.08, crouch: 0.30, torsoLean: 0.24, frontFootLift: 26, backFootLift: 44, handX: 22, handY: -34, swordAngle: -2.18, auraBurst: 1.3, bladeEnergy: 1.9, eyeGlow: 2.1, trailStrength: 0.25, afterimage: 0.1, ease: ease.outCubic },
  { t: 24.05, x: 1465, y: -895, facing: -1, bodyRot: 0.14, crouch: 0.42, torsoLean: 0.34, handX: 16, handY: -38, swordAngle: -2.42, auraBurst: 1.6, bladeEnergy: 2.2, eyeGlow: 2.2, trailStrength: 0.35, afterimage: 0.15, ease: ease.inOutQuad },
  // 化作蒼雷流光高速俯衝交會（25.45s 終極對撞！）
  { t: 24.85, x: 1225, y: -795, facing: -1, bodyRot: 0.62, crouch: 0.50, torsoLean: 0.58, handX: 44, handY: -16, swordAngle: -1.42, auraBurst: 1.5, bladeEnergy: 2.2, trailStrength: 1.4, afterimage: 1.0, ease: ease.inCubic },
  { t: 25.45, x: 1090, y: -675, facing: -1, bodyRot: 0.30, crouch: 0.44, torsoLean: 0.46, handX: 50, handY: 10, swordAngle: -0.94, auraBurst: 1.6, bladeEnergy: 2.2, trailStrength: 1.4, afterimage: 1.0, ease: ease.outExpo },
  // 貫穿餘波後優雅翻身墜返地面
  { t: 26.35, x: 735, y: -560, facing: -1, bodyRot: 0.85, crouch: 0.52, handX: 40, handY: 22, swordAngle: 0.85, auraBurst: 0.8, trailStrength: 1.15, afterimage: 0.9, ease: ease.outCubic },
  { t: 27.55, x: 1080, y: 120, facing: -1, bodyRot: -0.25, crouch: 0.58, frontFootLift: 24, backFootLift: 38, handX: 30, handY: 16, swordAngle: -0.95, auraBurst: 0.45, trailStrength: 0.55, afterimage: 0.75, ease: ease.inOutCubic },

  // Act 5：勢均力敵・落地滑行煞停與同步收刀（28.5–34.0s）
  { t: 28.65, x: 1135, y: GROUND_Y, facing: -1, bodyRot: 0, crouch: 0.86, torsoLean: 0.46, frontFootLift: 0, backFootLift: 0, stanceWidth: 96, handX: 38, handY: 22, swordAngle: 2.55, auraBurst: 0.35, bladeEnergy: 1.0, trailStrength: 0.35, afterimage: 0.55, ease: ease.outCubic },
  { t: 29.55, x: 1355, y: GROUND_Y, facing: -1, crouch: 0.78, torsoLean: 0.38, stanceWidth: 86, handX: 34, handY: 24, swordAngle: 2.62, auraBurst: 0.15, bladeEnergy: 0.65, eyeGlow: 1.25, trailStrength: 0, afterimage: 0, ease: ease.outQuart },
  { t: 31.05, x: 1355, y: GROUND_Y, crouch: 0.72, torsoLean: 0.32, stanceWidth: 82, handX: 34, handY: 24, swordAngle: 2.62, bladeEnergy: 0.42, eyeGlow: 1.05, ease: ease.inOutQuad },
  // 振刀揮去餘燼並同步收鞘
  { t: 31.42, x: 1352, y: GROUND_Y, crouch: 0.16, torsoLean: 0.12, stanceWidth: 60, handX: 46, handY: 4, twoHanded: 0, offHandX: -12, offHandY: 32, swordAngle: -0.35, bladeEnergy: 0.75, trailStrength: 0.65, ease: ease.outExpo },
  { t: 31.88, x: 1350, y: GROUND_Y, crouch: 0.08, torsoLean: 0.08, stanceWidth: 56, handX: 8, handY: 38, offHandX: -14, offHandY: 34, swordAngle: 2.55, sheathed: 1, bladeEnergy: 0.12, eyeGlow: 0.85, trailStrength: 0, ease: ease.inOutCubic },
  { t: 34.0,  x: 1350, y: GROUND_Y, crouch: 0.06, torsoLean: 0.06, stanceWidth: 56, handX: 8, handY: 38, sheathed: 1, bladeEnergy: 0.08, eyeGlow: 0.65, ease: ease.linear },
]);

export function getFlamePoseAtSim(simT) {
  return sampleTrackAtSim(FLAME_TRACK, simT);
}

export function getThunderPoseAtSim(simT) {
  return sampleTrackAtSim(THUNDER_TRACK, simT);
}

/* ==================== 4. 電影運鏡與決定性阻尼震動 ==================== */

const CAMERA_KEYS = [
  { t: 0.0,  x: 0,    y: -35,   zoom: 0.94, rot: 0,      ease: ease.linear },
  { t: 1.85, x: 0,    y: -25,   zoom: 1.02, rot: 0,      ease: ease.inOutCubic },
  { t: 2.70, x: 0,    y: 45,    zoom: 1.20, rot: 0.012,  ease: ease.outCubic },
  { t: 3.55, x: 0,    y: 55,    zoom: 1.24, rot: -0.012, ease: ease.inOutQuad },
  { t: 4.35, x: 0,    y: 80,    zoom: 1.28, rot: -0.042, ease: ease.outExpo },
  { t: 5.20, x: 15,   y: 55,    zoom: 1.06, rot: 0.028,  ease: ease.outCubic },
  { t: 5.65, x: 0,    y: 95,    zoom: 1.26, rot: 0.045,  ease: ease.outExpo },
  { t: 6.20, x: -35,  y: 60,    zoom: 1.24, rot: -0.036, ease: ease.outExpo },
  { t: 6.75, x: 45,   y: 5,     zoom: 1.22, rot: 0.042,  ease: ease.outExpo },
  { t: 7.35, x: 0,    y: 78,    zoom: 1.28, rot: -0.032, ease: ease.outExpo },
  { t: 7.85, x: -10,  y: 82,    zoom: 1.32, rot: 0.038,  ease: ease.outExpo },
  { t: 9.05, x: 0,    y: 45,    zoom: 0.96, rot: 0,      ease: ease.outCubic },
  { t: 10.18, x: 0,   y: 110,   zoom: 1.24, rot: -0.035, ease: ease.outExpo },
  { t: 11.45, x: 0,   y: 35,    zoom: 0.98, rot: 0,      ease: ease.outCubic },
  // 騰空急升穿雲！
  { t: 12.45, x: 0,   y: -430,  zoom: 0.92, rot: 0.025,  ease: ease.inOutCubic },
  { t: 13.62, x: 0,   y: -1295, zoom: 1.08, rot: -0.038, ease: ease.outExpo },
  // 高空 Z 字連閃廣角
  { t: 14.30, x: 0,   y: -1330, zoom: 0.84, rot: 0.015,  ease: ease.outCubic },
  { t: 16.20, x: 12,  y: -1335, zoom: 0.86, rot: -0.018, ease: ease.inOutQuad },
  { t: 16.72, x: 0,   y: -1315, zoom: 1.06, rot: 0.032,  ease: ease.outExpo },
  // 巨月前 Bullet-Time 慢動作拉近特寫！
  { t: 17.65, x: 0,   y: -1310, zoom: 1.48, rot: -0.052, ease: ease.outCubic },
  { t: 19.45, x: 0,   y: -1315, zoom: 1.58, rot: 0.045,  ease: ease.linear },
  // 互震彈開 → 雙極蓄力廣角
  { t: 20.65, x: 0,   y: -1360, zoom: 0.84, rot: 0,      ease: ease.outExpo },
  { t: 22.00, x: 0,   y: -1385, zoom: 0.82, rot: 0,      ease: ease.outCubic },
  { t: 24.05, x: 0,   y: -1375, zoom: 0.95, rot: -0.016, ease: ease.inOutQuad },
  // 終極俯衝互貫 → 廣角震退
  { t: 25.45, x: 0,   y: -1265, zoom: 1.18, rot: -0.055, ease: ease.outExpo },
  { t: 26.25, x: 0,   y: -1210, zoom: 0.84, rot: 0.025,  ease: ease.outCubic },
  { t: 27.60, x: 0,   y: -420,  zoom: 0.92, rot: 0,      ease: ease.inOutCubic },
  // 落地煞停與月下收刀定格
  { t: 28.80, x: 0,   y: 45,    zoom: 1.04, rot: 0,      ease: ease.outCubic },
  { t: 31.20, x: 0,   y: 30,    zoom: 1.06, rot: 0,      ease: ease.inOutQuad },
  { t: 32.00, x: 0,   y: 12,    zoom: 1.00, rot: 0,      ease: ease.outCubic },
  { t: 34.0,  x: 0,   y: -38,   zoom: 0.93, rot: 0,      ease: ease.inOutQuad },
];

const SHAKE_PULSES = [
  { t: 3.72,  amp: 8,  dur: 0.22 },
  { t: 4.35,  amp: 24, dur: 0.34 },
  { t: 5.65,  amp: 18, dur: 0.26 },
  { t: 6.20,  amp: 16, dur: 0.24 },
  { t: 6.75,  amp: 22, dur: 0.30 },
  { t: 7.35,  amp: 18, dur: 0.24 },
  { t: 7.85,  amp: 20, dur: 0.26 },
  { t: 10.18, amp: 44, dur: 0.62 },
  { t: 11.75, amp: 18, dur: 0.28 },
  { t: 13.62, amp: 26, dur: 0.34 },
  { t: 14.55, amp: 16, dur: 0.22 },
  { t: 15.10, amp: 16, dur: 0.22 },
  { t: 15.62, amp: 18, dur: 0.24 },
  { t: 16.12, amp: 18, dur: 0.24 },
  { t: 16.72, amp: 28, dur: 0.36 },
  { t: 19.55, amp: 24, dur: 0.32 },
  { t: 25.45, amp: 58, dur: 0.92 },
  { t: 28.65, amp: 20, dur: 0.36 },
];

export function getCameraAt(realT) {
  let cam = CAMERA_KEYS[CAMERA_KEYS.length - 1];
  if (realT <= CAMERA_KEYS[0].t) {
    cam = CAMERA_KEYS[0];
  } else {
    for (let i = 0; i < CAMERA_KEYS.length - 1; i++) {
      const a = CAMERA_KEYS[i];
      const b = CAMERA_KEYS[i + 1];
      if (realT >= a.t && realT <= b.t) {
        const u = b.ease(invLerp(a.t, b.t, realT));
        cam = {
          x: lerp(a.x, b.x, u),
          y: lerp(a.y, b.y, u),
          zoom: lerp(a.zoom, b.zoom, u),
          rot: lerp(a.rot, b.rot, u),
        };
        break;
      }
    }
  }

  // 疊加決定性阻尼攝影機震動（正弦組合，零隨機不閃爍）
  let sx = 0;
  let sy = 0;
  let sr = 0;
  for (const p of SHAKE_PULSES) {
    const dt = realT - p.t;
    if (dt < 0 || dt > p.dur) continue;
    const decay = Math.pow(1 - dt / p.dur, 2.2);
    sx += Math.sin(dt * 86 + p.t * 17) * p.amp * decay;
    sy += Math.cos(dt * 98 + p.t * 23) * p.amp * 0.78 * decay;
    sr += Math.sin(dt * 64 + p.t * 11) * (p.amp * 0.00055) * decay;
  }

  // Act 4 蓄力微震張力
  if (realT > 22.2 && realT < 24.4) {
    const u = Math.sin(invLerp(22.2, 24.4, realT) * Math.PI);
    sx += Math.sin(realT * 75) * 4.5 * u;
    sy += Math.cos(realT * 88) * 3.5 * u;
  }

  return {
    x: cam.x + sx,
    y: cam.y + sy,
    zoom: cam.zoom,
    rotate: cam.rot + sr,
  };
}

/* ==================== 5. 碰撞爆發事件、高空 Z 字流光與黑白衝擊幀 ==================== */

export const IMPACT_EVENTS = [
  // Act 2：地面 6 連拼刀與震地重劈（精準鎖定雙刃實際交會座標）
  { t: 4.35,  x: 960,  y: 659, type: 'clash',        intensity: 1.25, duration: 0.62, angle: -0.25 },
  { t: 5.65,  x: 960,  y: 680, type: 'clash',        intensity: 1.08, duration: 0.54, angle: 0.28  },
  { t: 6.20,  x: 910,  y: 622, type: 'clash',        intensity: 1.12, duration: 0.56, angle: -0.45 },
  { t: 6.75,  x: 1015, y: 575, type: 'clash',        intensity: 1.22, duration: 0.60, angle: 0.20  },
  { t: 7.35,  x: 960,  y: 662, type: 'clash',        intensity: 1.10, duration: 0.52, angle: -0.18 },
  { t: 7.85,  x: 945,  y: 646, type: 'clash',        intensity: 1.18, duration: 0.56, angle: 0.34  },
  { t: 10.18, x: 960,  y: GROUND_Y, type: 'heavy-ground', intensity: 1.35, duration: 1.25, angle: 0 },
  { t: 10.18, x: 960,  y: 795, type: 'clash',        intensity: 1.45, duration: 0.72, angle: -0.12 },

  // Act 3：穿雲首碰＋高空 5 連 Z 字對撞＋Bullet-Time 解鎖衝擊
  { t: 11.75, x: 595,  y: GROUND_Y, type: 'heavy-ground', intensity: 0.65, duration: 0.75, angle: 0 },
  { t: 11.75, x: 1325, y: GROUND_Y, type: 'heavy-ground', intensity: 0.65, duration: 0.75, angle: 0 },
  { t: 13.62, x: 960,  y: -879, type: 'aerial-burst', intensity: 1.25, duration: 0.72, angle: -0.22 },
  { t: 14.55, x: 640,  y: -1025, type: 'aerial-burst', intensity: 1.05, duration: 0.62, angle: 0.30  },
  { t: 15.10, x: 1330, y: -748, type: 'aerial-burst', intensity: 1.10, duration: 0.62, angle: -0.34 },
  { t: 15.62, x: 730,  y: -650, type: 'aerial-burst', intensity: 1.12, duration: 0.62, angle: 0.25  },
  { t: 16.12, x: 1230, y: -1052, type: 'aerial-burst', intensity: 1.16, duration: 0.64, angle: -0.28 },
  { t: 16.72, x: 960,  y: -908, type: 'aerial-burst', intensity: 1.42, duration: 0.85, angle: 0.16  },
  // Bullet-Time 期間間歇迸射微小火花
  { t: 17.85, x: 960,  y: -904, type: 'clash',        intensity: 0.78, duration: 0.95, angle: -0.35 },
  { t: 18.65, x: 960,  y: -902, type: 'clash',        intensity: 0.85, duration: 0.95, angle: 0.35  },
  { t: 19.52, x: 960,  y: -900, type: 'aerial-burst', intensity: 1.35, duration: 0.76, angle: 0     },

  // Act 4：終極必殺——破框空間斬裂＋巨型三層衝擊波（螢幕座標直接突破電影黑邊！）
  { t: 25.48, x: 960,  y: 540,  type: 'climax-nova',  intensity: 1.32, duration: 1.65, angle: -0.24, breakFrame: true },

  // Act 5：落地對稱滑行揚塵
  { t: 28.65, x: 770,  y: GROUND_Y, type: 'slide-dust', dir: -1, intensity: 1.0, duration: 1.15 },
  { t: 28.65, x: 1150, y: GROUND_Y, type: 'slide-dust', dir: 1,  intensity: 1.0, duration: 1.15 },
];

/** 高空高速 Z 字對撞與俯衝必殺流光線段（世界座標） */
export const AERIAL_BEAMS = [
  // 穿雲直上雙流光（與沖天軌跡同步，尾焰緊貼雙雄腳下）
  { t0: 11.78, t1: 13.60, x0: 590,  y0: 820,  x1: 838,  y1: -735, kind: 'flame',   width: 15, fade: 0.48, easeFn: ease.inOutCubic },
  { t0: 11.78, t1: 13.60, x0: 1330, y0: 820,  x1: 1082, y1: -735, kind: 'thunder', width: 15, fade: 0.48, easeFn: ease.inOutCubic },
  // Z 字連閃 5 回合
  { t0: 14.12, t1: 14.55, x0: 420,  y0: -930, x1: 640,  y1: -975, kind: 'flame',   width: 16, fade: 0.52 },
  { t0: 14.12, t1: 14.55, x0: 1490, y0: -920, x1: 640,  y1: -975, kind: 'thunder', width: 16, fade: 0.52 },
  { t0: 14.60, t1: 15.10, x0: 640,  y0: -975, x1: 1330, y1: -720, kind: 'flame',   width: 17, fade: 0.52 },
  { t0: 14.60, t1: 15.10, x0: 640,  y0: -975, x1: 1330, y1: -720, kind: 'thunder', width: 13, fade: 0.46 },
  { t0: 15.14, t1: 15.62, x0: 1330, y0: -720, x1: 730,  y1: -605, kind: 'flame',   width: 15, fade: 0.52 },
  { t0: 15.14, t1: 15.62, x0: 1330, y0: -720, x1: 730,  y1: -605, kind: 'thunder', width: 17, fade: 0.52 },
  { t0: 15.66, t1: 16.12, x0: 730,  y0: -605, x1: 1230, y1: -1010, kind: 'flame',  width: 17, fade: 0.52 },
  { t0: 15.66, t1: 16.12, x0: 730,  y0: -605, x1: 1230, y1: -1010, kind: 'thunder', width: 15, fade: 0.48 },
  { t0: 16.16, t1: 16.72, x0: 1230, y0: -1010, x1: 960, y1: -845, kind: 'flame',   width: 19, fade: 0.58 },
  { t0: 16.16, t1: 16.72, x0: 1230, y0: -1010, x1: 960, y1: -845, kind: 'thunder', width: 19, fade: 0.58 },
  // Act 4 終極雙流星俯衝互貫！
  { t0: 24.15, t1: 25.45, x0: 455,  y0: -965, x1: 960,  y1: -765, kind: 'flame',   width: 28, fade: 0.65 },
  { t0: 24.15, t1: 25.45, x0: 1465, y0: -965, x1: 960,  y1: -765, kind: 'thunder', width: 28, fade: 0.65 },
];

/** 高反差黑白衝擊幀區間（破框滿版演出） */
export const IMPACT_FRAMES = [
  { start: 10.18, end: 10.265, screenX: 960, screenY: 690, angle: -0.14 }, // Act 2 破地重劈 3 幀衝擊幀
  { start: 25.45, end: 25.585, screenX: 960, screenY: 540, angle: -0.24 }, // Act 4 終極俯衝 4 幀衝擊幀
];

/* ==================== 6. 全片 42 組精準對拍戰鬥音效表 ==================== */

export const audioCues = [
  // Act 1：靜夜對峙與瞬息拔刀
  { at: 0.20,  sfx: 'rise',      gain: 0.34, pitch: 0.72 },
  { at: 2.52,  sfx: 'charge',    gain: 0.32, pitch: 0.85 },
  { at: 3.48,  sfx: 'unsheathe', gain: 0.68, pitch: 0.96 },
  { at: 3.58,  sfx: 'unsheathe', gain: 0.68, pitch: 1.12 },
  { at: 3.92,  sfx: 'dash',      gain: 0.62, pitch: 1.02 },
  { at: 4.18,  sfx: 'slash',     gain: 0.58, pitch: 1.05 },

  // Act 2：地面 6 連高速拼刀＋震地重擊
  { at: 4.35,  sfx: 'clash',     gain: 0.88, pitch: 0.98 },
  { at: 4.36,  sfx: 'impact',    gain: 0.52, pitch: 1.05 },
  { at: 4.88,  sfx: 'dash',      gain: 0.58, pitch: 1.18 },
  { at: 5.45,  sfx: 'slash',     gain: 0.55, pitch: 1.14 },
  { at: 5.65,  sfx: 'clash',     gain: 0.82, pitch: 1.10 },
  { at: 6.04,  sfx: 'slash',     gain: 0.52, pitch: 1.20 },
  { at: 6.20,  sfx: 'clash',     gain: 0.84, pitch: 1.24 },
  { at: 6.56,  sfx: 'dash',      gain: 0.50, pitch: 1.26 },
  { at: 6.75,  sfx: 'clash',     gain: 0.88, pitch: 0.92 },
  { at: 7.22,  sfx: 'slash',     gain: 0.54, pitch: 1.16 },
  { at: 7.35,  sfx: 'clash',     gain: 0.84, pitch: 1.32 },
  { at: 7.72,  sfx: 'slash',     gain: 0.54, pitch: 1.28 },
  { at: 7.85,  sfx: 'clash',     gain: 0.88, pitch: 1.44 },
  { at: 8.38,  sfx: 'whoosh',    gain: 0.52, pitch: 1.12 },
  { at: 9.10,  sfx: 'charge',    gain: 0.56, pitch: 0.92 },
  { at: 9.95,  sfx: 'slash',     gain: 0.72, pitch: 0.86 },
  { at: 10.18, sfx: 'shockwave', gain: 0.98, pitch: 0.92 },
  { at: 10.20, sfx: 'clash',     gain: 0.92, pitch: 0.84 },

  // Act 3：騰空穿雲＋5 連 Z 字閃爆＋Bullet-Time 角力
  { at: 11.72, sfx: 'dash',      gain: 0.78, pitch: 0.94 },
  { at: 11.82, sfx: 'dash',      gain: 0.72, pitch: 1.14 },
  { at: 12.60, sfx: 'whoosh',    gain: 0.56, pitch: 1.22 },
  { at: 13.62, sfx: 'clash',     gain: 0.90, pitch: 1.06 },
  { at: 13.64, sfx: 'impact',    gain: 0.58, pitch: 0.96 },
  { at: 14.22, sfx: 'dash',      gain: 0.55, pitch: 1.30 },
  { at: 14.55, sfx: 'clash',     gain: 0.80, pitch: 1.18 },
  { at: 15.10, sfx: 'clash',     gain: 0.82, pitch: 1.28 },
  { at: 15.62, sfx: 'clash',     gain: 0.84, pitch: 1.38 },
  { at: 16.12, sfx: 'clash',     gain: 0.86, pitch: 1.48 },
  { at: 16.72, sfx: 'clash',     gain: 0.94, pitch: 1.00 },
  { at: 16.74, sfx: 'shockwave', gain: 0.64, pitch: 1.12 },
  { at: 17.52, sfx: 'impact',    gain: 0.52, pitch: 0.62 }, // Bullet-Time 低頻切入
  { at: 18.62, sfx: 'clash',     gain: 0.56, pitch: 0.78 }, // 慢動作劍刃摩擦迸花
  { at: 19.52, sfx: 'shockwave', gain: 0.76, pitch: 1.08 },
  { at: 19.65, sfx: 'dash',      gain: 0.64, pitch: 1.15 },

  // Act 4：天際雙極蓄力＋俯衝互貫終極爆震
  { at: 21.70, sfx: 'charge',    gain: 0.62, pitch: 0.88 },
  { at: 22.85, sfx: 'charge',    gain: 0.78, pitch: 1.08 },
  { at: 24.18, sfx: 'dash',      gain: 0.86, pitch: 0.92 },
  { at: 24.30, sfx: 'dash',      gain: 0.82, pitch: 1.18 },
  { at: 25.20, sfx: 'slash',     gain: 0.80, pitch: 0.95 },
  { at: 25.45, sfx: 'shockwave', gain: 1.15, pitch: 0.82 },
  { at: 25.47, sfx: 'clash',     gain: 1.00, pitch: 0.94 },

  // Act 5：落地滑行煞停與同步收鞘
  { at: 27.60, sfx: 'whoosh',    gain: 0.48, pitch: 0.82 },
  { at: 28.65, sfx: 'impact',    gain: 0.68, pitch: 0.80 },
  { at: 28.72, sfx: 'slide',     gain: 0.64, pitch: 0.75 },
  { at: 31.32, sfx: 'slash',     gain: 0.36, pitch: 1.32 },
  { at: 31.86, sfx: 'unsheathe', gain: 0.62, pitch: 1.24 },
  { at: 32.02, sfx: 'chime',     gain: 0.28, pitch: 0.88 },
];

/* ==================== 7. 環境情緒強度曲線（控制天光、速度線、蓄力與雲海震散） ==================== */

export function getSceneMoodAt(realT) {
  // 雙雄蓄力光柱強度（Act 4 高潮蓄力 + Act 2 破地重劈微蓄力）
  let chargeAura = 0;
  if (realT >= 8.9 && realT <= 10.2) {
    chargeAura = Math.sin(invLerp(8.9, 10.2, realT) * Math.PI) * 0.45;
  } else if (realT >= 21.5 && realT <= 25.45) {
    const ramp = ease.outCubic(invLerp(21.5, 23.6, realT));
    const fade = 1 - ease.inQuad(invLerp(24.9, 25.5, realT));
    chargeAura = ramp * fade * 1.35;
  }

  // 放射速度線強度（突進、沖天、Z字連閃、終極俯衝）
  let speedLine = 0;
  const pulses = [
    [3.80, 4.45, 0.75],
    [11.75, 13.65, 0.85],
    [14.15, 16.85, 0.72],
    [24.15, 25.60, 1.15],
  ];
  for (const [s, e, peak] of pulses) {
    if (realT >= s && realT <= e) {
      speedLine = Math.max(speedLine, Math.sin(invLerp(s, e, realT) * Math.PI) * peak);
    }
  }

  // 地面戰損裂痕（10.18s 後永久保留，輝光逐漸冷卻）
  const groundCrack = ease.outExpo(invLerp(10.16, 10.52, realT));
  const crackGlow = realT < 10.18 ? 0 : clamp(1 - invLerp(10.4, 24.0, realT) * 0.78, 0.18, 1);

  // Act 5 落地煞停刮痕
  const skidMarks = ease.outQuart(invLerp(28.65, 29.55, realT));

  // Act 4 終極震散雲海
  const cloudPart = realT < 25.45
    ? 0
    : ease.outExpo(invLerp(25.45, 26.25, realT)) * (1 - invLerp(27.2, 29.0, realT) * 0.7);

  // 雙色天光渲染
  const redGlow = clamp(0.28 + chargeAura * 0.75 + speedLine * 0.25, 0.2, 1.35);
  const blueGlow = clamp(0.28 + chargeAura * 0.75 + speedLine * 0.25, 0.2, 1.35);

  // Bullet-Time 慢動作時雙刃交會處持續閃耀火電火花
  const bulletTimeLock = realT >= 17.55 && realT <= 19.50
    ? Math.sin(invLerp(17.55, 19.50, realT) * Math.PI)
    : 0;

  return {
    chargeAura,
    speedLine,
    groundCrack,
    crackGlow,
    skidMarks,
    cloudPart,
    redGlow,
    blueGlow,
    bulletTimeLock,
    windBoost: 1 + speedLine * 2.2 + chargeAura * 0.8,
  };
}
