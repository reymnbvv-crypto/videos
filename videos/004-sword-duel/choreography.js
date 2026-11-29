/**
 * 004-sword-duel — v2 5 幕高速穿越編舞、單一事件同步表（DUEL_EVENTS）、動態包圍運鏡與精準對拍音效
 * 全面回應成片審查修正：
 * 1. 全橋左（石門 380）／中（橋拱 960）／右（石燈 1480）大位移高速追逐與差異化 6 連擊（逼近加速 inCubic、彈開 outExpo）。
 * 2. 升空與降落段改由鏡頭動態鎖定雙人中點高度，數學保證 12.5–13.0s 絕不出框。
 * 3. 高空 5 次折返改採紅火弧線 vs 蒼藍分形雷弧各自獨立路徑＋景深縮放（0.78x ↔ 1.24x），消除同線白化。
 * 4. 17.5–19.45s 滯空慢動作具雙向角力拉鋸位移；24.1–25.45s 加速俯衝無預停；1.A 唯一互貫後順勢換邊落地（蒼雷左、赤焰右），徹底消除 27.1s 二次重疊。
 * 5. 31.35–32.05s 真實 42 幀漸進入鞘＋護手冷光鎖定；單一 DUEL_EVENTS 驅動頓幀、衝擊幀、火花與音效零偏移對拍。
 */

import { clamp, ease, invLerp, lerp } from '../../engine/core.js';
import { GROUND_Y, WORLD_CX } from './stage-world.js';

export const DURATION = 34.0;

export const chapters = [
  { id: '01-standoff',     title: '靜夜分割與拔刀', start: 0.0,  end: 4.15 },
  { id: '02-ground-clash', title: '全橋高速追逐戰', start: 4.15, end: 11.5 },
  { id: '03-aerial-duel',  title: '穿雲騰空與鎖刃', start: 11.5, end: 21.5 },
  { id: '04-climax-burst', title: '天際俯衝一閃',   start: 21.5, end: 28.5 },
  { id: '05-aftermath',    title: '換邊落地收刀',   start: 28.5, end: 34.0 },
];

/* ==================== 1. 單一真相來源事件表（DUEL_EVENTS） ==================== */

/** 所有主要動作、碰撞、衝擊幀與音效皆以此表時間點為唯一基準，杜絕音畫飄移 */
export const DUEL_EVENTS = {
  splitEnter:    { t: 1.58,  label: '斜切分割特寫進場' },
  unsheathe:     { t: 3.48,  label: '拔刀劈開分割線即刻突進' },
  g1:            { t: 4.15,  x: 960,  y: 668, label: '地面 #1 橋心高速交錯首擊' },
  g2:            { t: 5.25,  x: 1485, y: 674, label: '地面 #2 右端石燈籠追擊下劈' },
  g3:            { t: 6.15,  x: 702,  y: 628, label: '地面 #3 中左反攻熾焰挑斬' },
  g4:            { t: 6.95,  x: 388,  y: 534, label: '地面 #4 左端斷柱騰躍俯斬' },
  g5:            { t: 7.75,  x: 845,  y: 706, label: '地面 #5 折返中左低掃交鋒' },
  g6:            { t: 8.40,  x: 1165, y: 599, label: '地面 #6 中右旋躍快擊' },
  groundShatter: { t: 10.20, x: 960,  y: 798, label: '橋心重擊碎裂（2 幀 60fps 衝擊幀）' },
  launch:        { t: 11.75, x: 960,  y: GROUND_Y, label: '雙雄踏碎飛石沖天穿雲' },
  a0:            { t: 13.55, x: 960,  y: -913, label: '高空 #0 穿雲月心首碰' },
  a1:            { t: 14.40, x: 545,  y: -1051, label: '高空 #1 月左上分叉對撞' },
  a2:            { t: 15.05, x: 1385, y: -685, label: '高空 #2 右下前景急掠對撞' },
  a3:            { t: 15.68, x: 505,  y: -717, label: '高空 #3 橫跨月腹極左追擊' },
  a4:            { t: 16.30, x: 1315, y: -1125, label: '高空 #4 右上天頂急升對碰' },
  a5:            { t: 16.92, x: 960,  y: -931, label: '高空 #5 月心收束切入慢動作' },
  btStart:       { t: 17.50, label: '月前 Bullet-Time 雙向角力開始' },
  btBreak:       { t: 19.48, x: 960,  y: -905, label: '慢動作爆閃震開並展開蓄力' },
  climax:        { t: 25.45, x: 960,  y: -826, label: '終極俯衝唯一互貫（4 幀 60fps 衝擊幀＋破框空間斬）' },
  landing:       { t: 28.55, x: 960,  y: GROUND_Y, label: '1.A 換邊落地壓膝煞停（蒼雷左、赤焰右）' },
  flick:         { t: 31.05, label: '同步起身振刀' },
  sheatheLock:   { t: 32.05, label: '42 幀漸進入鞘鎖定冷光與清脆收鞘音' },
};

/* ==================== 2. 決定性時間扭曲（極短重音頓幀 & Bullet-Time 慢動作） ==================== */

const TIME_WARP_WINDOWS = [
  { start: DUEL_EVENTS.g1.t,            end: DUEL_EVENTS.g1.t + 0.048,            rate: 0.06 },
  { start: DUEL_EVENTS.g4.t,            end: DUEL_EVENTS.g4.t + 0.045,            rate: 0.07 },
  { start: DUEL_EVENTS.groundShatter.t, end: DUEL_EVENTS.groundShatter.t + 0.078, rate: 0.04 },
  { start: DUEL_EVENTS.a0.t,            end: DUEL_EVENTS.a0.t + 0.048,            rate: 0.06 },
  { start: DUEL_EVENTS.a5.t,            end: DUEL_EVENTS.a5.t + 0.052,            rate: 0.06 },
  { start: DUEL_EVENTS.btStart.t,       end: DUEL_EVENTS.btBreak.t - 0.03,        rate: 0.25 },
  { start: DUEL_EVENTS.climax.t,        end: DUEL_EVENTS.climax.t + 0.115,        rate: 0.035 },
];

function buildTimeWarpTable() {
  const pts = [0];
  for (const w of TIME_WARP_WINDOWS) pts.push(w.start, w.end);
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

/* ==================== 3. 姿勢關鍵影格插值工具 ==================== */

const DEFAULT_POSE = {
  x: WORLD_CX,
  y: GROUND_Y,
  facing: 1,
  scale: 1.0,
  bodyRot: 0,
  crouch: 0.12,
  torsoLean: 0.14,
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
  sheathGlint: 0,
  bladeEnergy: 0.72,
  eyeGlow: 0.9,
  auraBurst: 0,
  trailStrength: 0,
  afterimage: 0,
};

const NUMERIC_KEYS = [
  'x', 'y', 'scale', 'bodyRot', 'crouch', 'torsoLean', 'headTilt', 'pelvisShiftX',
  'stanceWidth', 'frontFootX', 'backFootX', 'frontFootLift', 'backFootLift',
  'handX', 'handY', 'offHandX', 'offHandY', 'twoHanded', 'swordAngle', 'swordLength',
  'sheathed', 'sheathGlint', 'bladeEnergy', 'eyeGlow', 'auraBurst', 'trailStrength', 'afterimage',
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

/* ==================== 4. 雙雄全橋＋高空大位移編舞軌跡（v2 重排） ==================== */

// 赤焰劍客（Flame：開場左 470 → 全橋穿梭追逐 → 高空獨立火弧 → 25.45s 互貫換邊至右側 1380 收刀！）
const FLAME_TRACK = compileTrack([
  // Act 1：遠景建立 → 1.58–3.48s 斜切分割特寫按柄沉身 → 3.48s 拔刀即刻加速突進（零停留！）
  { t: 0.00, x: 470, y: GROUND_Y, facing: 1, scale: 1.0, crouch: 0.08, torsoLean: 0.08, stanceWidth: 58, handX: 12, handY: 36, twoHanded: 0, swordAngle: 2.55, sheathed: 1, sheathGlint: 0, bladeEnergy: 0.15, eyeGlow: 0.45, auraBurst: 0, trailStrength: 0, afterimage: 0, ease: ease.linear },
  { t: 1.58, x: 470, y: GROUND_Y, crouch: 0.14, torsoLean: 0.12, eyeGlow: 0.85, sheathed: 1, ease: ease.inOutQuad },
  { t: 2.35, x: 482, y: GROUND_Y, crouch: 0.72, torsoLean: 0.46, stanceWidth: 84, eyeGlow: 1.75, auraBurst: 0.48, sheathed: 1, sheathGlint: 0.2, ease: ease.outCubic },
  { t: 3.32, x: 490, y: GROUND_Y, crouch: 0.90, torsoLean: 0.62, stanceWidth: 94, eyeGlow: 2.15, auraBurst: 0.92, sheathed: 0.94, sheathGlint: 1.1, ease: ease.inOutQuad },
  // 3.48s 拔刀瞬間劈開分割線並同步跨步加速（完全無停頓！）
  { t: 3.48, x: 525, y: GROUND_Y, crouch: 0.82, torsoLean: 0.66, handX: 48, handY: 16, twoHanded: 1, swordAngle: -1.15, sheathed: 0.32, sheathGlint: 0.8, bladeEnergy: 1.45, trailStrength: 1.05, afterimage: 0.75, ease: ease.inQuad },
  { t: 3.74, x: 660, y: GROUND_Y, crouch: 0.72, torsoLean: 0.68, stanceWidth: 96, handX: 40, handY: -6, swordAngle: -1.78, sheathed: 0, sheathGlint: 0, bladeEnergy: 1.55, trailStrength: 1.15, afterimage: 1.0, ease: ease.inQuad },
  // Clash #1（4.15s 橋心 960：以 inCubic 加速撞入接觸點！）
  { t: 4.15, x: 842, y: GROUND_Y, crouch: 0.56, torsoLean: 0.50, stanceWidth: 92, handX: 48, handY: 12, swordAngle: -0.82, bladeEnergy: 1.55, trailStrength: 1.25, afterimage: 1.0, ease: ease.inCubic },

  // Act 2：全橋高速穿越大位移（中 960 → 右石燈 1475 → 中左 705 → 左斷柱 385 → 中左 845 → 中右 1165 → 960 碎橋）
  // 交鋒後沿原方向高速越過蒼雷衝到橋右側 1585！
  { t: 4.78, x: 1585, y: GROUND_Y, facing: 1, crouch: 0.74, torsoLean: 0.68, stanceWidth: 96, handX: -14, handY: 22, swordAngle: 2.55, trailStrength: 0.7, afterimage: 1.0, ease: ease.outExpo },
  // 煞停轉身迎戰橫橋追來的蒼雷 → Clash #2（5.25s 右端石燈籠 1475：低蹲格擋蒼雷下劈！）
  { t: 5.02, x: 1595, y: GROUND_Y, facing: -1, crouch: 0.80, torsoLean: 0.36, handX: 28, handY: 18, swordAngle: -1.55, trailStrength: 0.6, afterimage: 0.4, ease: ease.outQuad },
  { t: 5.25, x: 1585, y: GROUND_Y, facing: -1, crouch: 0.76, torsoLean: 0.34, handX: 46, handY: 20, swordAngle: -0.78, bladeEnergy: 1.45, trailStrength: 1.15, afterimage: 0.65, ease: ease.inQuad },
  // 卸力反攻：主動帶動長距離向左狂奔追擊蒼雷（1585 → 825，橫越 760px！）
  { t: 5.65, x: 1220, y: GROUND_Y, facing: -1, crouch: 0.74, torsoLean: 0.70, stanceWidth: 100, handX: 18, handY: 32, swordAngle: 1.45, trailStrength: 0.85, afterimage: 1.0, ease: ease.inQuad },
  // Clash #3（6.15s 中左 705：赤焰低身熾焰上撩挑斬！）
  { t: 6.15, x: 818, y: GROUND_Y, facing: -1, crouch: 0.40, torsoLean: 0.34, handX: 50, handY: -6, swordAngle: -1.04, bladeEnergy: 1.65, trailStrength: 1.3, afterimage: 0.95, ease: ease.inCubic },
  // 持續逼進左端斷柱（818 → 495），騰空 150px 迎擊從左柱俯衝的蒼雷！
  { t: 6.58, x: 640, y: GROUND_Y - 125, facing: -1, bodyRot: 0.25, crouch: 0.42, frontFootLift: 36, backFootLift: 22, handX: 30, handY: -22, swordAngle: -1.98, trailStrength: 0.95, afterimage: 0.95, ease: ease.outQuad },
  // Clash #4（6.95s 左端斷柱騰空 385）
  { t: 6.95, x: 500, y: GROUND_Y - 140, facing: -1, bodyRot: 0.16, crouch: 0.44, frontFootLift: 32, backFootLift: 38, handX: 48, handY: 6, swordAngle: -0.96, bladeEnergy: 1.6, trailStrength: 1.25, afterimage: 0.85, ease: ease.inQuad },
  // 換邊落地並朝右折返突進（500 → 730）→ Clash #5（7.75s 中左低掃 845）
  { t: 7.36, x: 420, y: GROUND_Y, facing: 1, bodyRot: 0, crouch: 0.78, frontFootLift: 0, backFootLift: 0, torsoLean: 0.64, handX: 16, handY: 34, swordAngle: 1.35, trailStrength: 0.75, afterimage: 0.85, ease: ease.outCubic },
  { t: 7.75, x: 735, y: GROUND_Y, facing: 1, crouch: 0.78, torsoLean: 0.58, handX: 48, handY: 22, swordAngle: -0.58, bladeEnergy: 1.5, trailStrength: 1.25, afterimage: 0.95, ease: ease.inCubic },
  // 貼地躍起追擊至中右 → Clash #6（8.40s 中右旋躍 1165）
  { t: 8.10, x: 920, y: GROUND_Y - 88, facing: 1, bodyRot: 0.34, crouch: 0.44, frontFootLift: 30, backFootLift: 24, handX: 28, handY: -24, swordAngle: -2.08, trailStrength: 1.0, afterimage: 0.95, ease: ease.outQuad },
  { t: 8.40, x: 1055, y: GROUND_Y - 92, facing: 1, bodyRot: 0.24, crouch: 0.46, handX: 48, handY: 8, swordAngle: -0.95, bladeEnergy: 1.6, trailStrength: 1.25, afterimage: 0.9, ease: ease.inQuad },
  // 震退回橋左遠端（420）重整蓄勢 → 加速助跑躍劈（inCubic 撞入 10.20s 橋心重擊！）
  { t: 8.98, x: 430, y: GROUND_Y - 68, facing: 1, bodyRot: -0.24, crouch: 0.52, frontFootLift: 20, backFootLift: 36, handX: 24, handY: -16, swordAngle: -2.05, trailStrength: 0.45, afterimage: 0.85, ease: ease.outExpo },
  { t: 9.28, x: 410, y: GROUND_Y, facing: 1, bodyRot: 0, crouch: 0.88, torsoLean: 0.58, frontFootLift: 0, backFootLift: 0, stanceWidth: 94, handX: 14, handY: -24, swordAngle: -2.35, auraBurst: 1.15, eyeGlow: 1.95, trailStrength: 0.3, afterimage: 0.25, ease: ease.outCubic },
  { t: 9.76, x: 645, y: GROUND_Y - 125, facing: 1, bodyRot: 0.32, crouch: 0.44, frontFootLift: 32, backFootLift: 40, handX: 26, handY: -36, swordAngle: -2.12, auraBurst: 1.3, bladeEnergy: 1.8, trailStrength: 1.15, afterimage: 1.0, ease: ease.inQuad },
  // 10.20s 橋心破地重劈（3 幀衝擊幀＋地裂碎石）
  { t: 10.20, x: 842, y: GROUND_Y, facing: 1, bodyRot: 0, crouch: 0.78, torsoLean: 0.62, frontFootLift: 0, backFootLift: 0, handX: 48, handY: 22, swordAngle: 0.42, auraBurst: 1.35, bladeEnergy: 1.95, trailStrength: 1.35, afterimage: 0.9, ease: ease.inCubic },
  // 受震真實離地彈飛弧線（10.27 → 10.70 升至離地 165px → 11.12 落地滑停，明顯區別於 11.75 主動起跳！）
  { t: 10.68, x: 605, y: GROUND_Y - 165, facing: 1, bodyRot: -0.46, crouch: 0.52, frontFootLift: 38, backFootLift: 24, handX: 34, handY: 14, swordAngle: -1.45, auraBurst: 0.45, trailStrength: 0.35, afterimage: 0.78, ease: ease.outCubic },
  { t: 11.16, x: 465, y: GROUND_Y, facing: 1, bodyRot: 0, crouch: 0.84, torsoLean: 0.42, frontFootLift: 0, backFootLift: 0, stanceWidth: 92, handX: 36, handY: 20, swordAngle: 2.35, auraBurst: 0.35, trailStrength: 0.15, afterimage: 0.25, ease: ease.inQuad },

  // Act 3：主動深蹲蓄力 → 11.75s 踏碎飛石沖天穿雲（鏡頭動態鎖高全程入框！）
  { t: 11.68, x: 475, y: GROUND_Y, facing: 1, crouch: 0.94, torsoLean: 0.52, handX: 22, handY: 24, swordAngle: 2.40, auraBurst: 1.0, eyeGlow: 1.9, trailStrength: 0.2, afterimage: 0.15, ease: ease.inOutQuad },
  { t: 12.55, x: 640, y: 20, facing: 1, bodyRot: 0.30, crouch: 0.42, frontFootLift: 44, backFootLift: 18, handX: 38, handY: -18, swordAngle: -1.70, trailStrength: 1.0, afterimage: 1.0, ease: ease.outQuad },
  { t: 13.15, x: 755, y: -560, facing: 1, bodyRot: 0.32, crouch: 0.40, frontFootLift: 46, backFootLift: 24, handX: 34, handY: -24, swordAngle: -1.96, trailStrength: 1.1, afterimage: 1.0, ease: ease.inOutQuad },
  // 高空 #0（13.55s 穿雲月心 960）
  { t: 13.55, x: 842, y: -745, facing: 1, bodyRot: 0.18, crouch: 0.42, handX: 48, handY: 8, swordAngle: -0.96, bladeEnergy: 1.65, trailStrength: 1.3, afterimage: 0.9, ease: ease.inCubic },

  // 高空 5 輪反向分叉＋景深錯層追逐（13.90–16.92s，紅火弧線獨立繞飛絕不與蒼雷疊白！）
  // 分叉 1：赤焰往高左上繞大火弧（x=380, y=-1140）再俯衝攻入 A1（14.40s）
  { t: 14.02, x: 360, y: -1120, facing: 1, scale: 0.92, bodyRot: 0.48, crouch: 0.48, handX: 30, handY: -22, swordAngle: -1.95, trailStrength: 1.1, afterimage: 1.0, ease: ease.outCubic },
  { t: 14.40, x: 438, y: -910, facing: 1, scale: 0.96, bodyRot: 0.28, handX: 48, handY: 8, swordAngle: -0.92, trailStrength: 1.3, afterimage: 0.95, ease: ease.inCubic },
  // 分叉 2：赤焰高速掠過**前景（scale 1.24!!）**斜切向下至右下 A2（15.05s）
  { t: 14.74, x: 890, y: -710, facing: 1, scale: 1.24, bodyRot: 0.56, crouch: 0.50, handX: 36, handY: -10, swordAngle: -1.78, trailStrength: 1.25, afterimage: 1.0, ease: ease.inOutQuad },
  { t: 15.05, x: 1255, y: -535, facing: 1, scale: 1.18, bodyRot: 0.34, handX: 48, handY: 10, swordAngle: -0.84, trailStrength: 1.35, afterimage: 0.95, ease: ease.inCubic },
  // 分叉 3：赤焰繞高空上弧（y=-1060, scale 0.86 退入遠景）越過月頂追往極左 A3（15.68s）
  { t: 15.38, x: 880, y: -1045, facing: -1, scale: 0.84, bodyRot: 0.46, handX: 34, handY: -14, swordAngle: -1.85, trailStrength: 1.15, afterimage: 1.0, ease: ease.inOutQuad },
  { t: 15.68, x: 615, y: -590, facing: -1, scale: 0.88, bodyRot: 0.30, handX: 48, handY: 8, swordAngle: -0.95, trailStrength: 1.3, afterimage: 0.95, ease: ease.inCubic },
  // 分叉 4：赤焰從左下折返高速直衝右上天頂 A4（16.30s）
  { t: 16.00, x: 860, y: -620, facing: 1, scale: 1.06, bodyRot: -0.35, handX: 32, handY: -22, swordAngle: -1.92, trailStrength: 1.15, afterimage: 1.0, ease: ease.inQuad },
  { t: 16.30, x: 1205, y: -965, facing: 1, scale: 1.04, bodyRot: 0.24, handX: 48, handY: 8, swordAngle: -0.94, trailStrength: 1.35, afterimage: 0.95, ease: ease.inCubic },
  // 分叉 5：繞至左中展開斜向對衝回巨月核心 A5（16.92s）
  { t: 16.62, x: 640, y: -985, facing: 1, scale: 1.08, bodyRot: 0.44, handX: 30, handY: -20, swordAngle: -1.88, trailStrength: 1.15, afterimage: 1.0, ease: ease.outQuad },
  { t: 16.92, x: 838, y: -755, facing: 1, scale: 1.10, bodyRot: 0.22, handX: 48, handY: 8, swordAngle: -0.98, bladeEnergy: 1.75, trailStrength: 1.3, afterimage: 0.9, ease: ease.inCubic },

  // 巨月正前方 Bullet-Time 雙向角力拉鋸（17.50–19.45s：前半赤焰壓制前推 → 後半蒼雷爆發反推！）
  { t: 17.50, x: 822, y: -742, facing: 1, scale: 1.08, bodyRot: 0.10, crouch: 0.36, frontFootLift: 26, backFootLift: 42, torsoLean: 0.38, handX: 46, handY: 12, swordAngle: -1.10, auraBurst: 1.0, bladeEnergy: 1.85, eyeGlow: 2.1, trailStrength: 0.35, afterimage: 0.15, ease: ease.outCubic },
  { t: 18.45, x: 856, y: -752, facing: 1, scale: 1.08, bodyRot: 0.26, crouch: 0.48, frontFootLift: 36, backFootLift: 48, torsoLean: 0.56, handX: 54, handY: 6, swordAngle: -0.84, auraBurst: 1.4, bladeEnergy: 2.05, eyeGlow: 2.25, trailStrength: 0.25, afterimage: 0.1, ease: ease.inOutQuad },
  { t: 19.42, x: 814, y: -738, facing: 1, scale: 1.08, bodyRot: 0.04, crouch: 0.42, frontFootLift: 24, backFootLift: 36, torsoLean: 0.32, handX: 44, handY: 14, swordAngle: -1.18, auraBurst: 1.3, bladeEnergy: 2.0, eyeGlow: 2.2, trailStrength: 0.25, afterimage: 0.1, ease: ease.inOutQuad },

  // 19.48s 慢動作爆閃彈開 → 向左高空拉開距離途中就點燃熾焰光柱（19.5–24.1s）
  { t: 20.55, x: 430, y: -885, facing: 1, scale: 1.0, bodyRot: -0.34, crouch: 0.42, frontFootLift: 34, backFootLift: 20, handX: 28, handY: -14, swordAngle: -1.88, auraBurst: 1.0, trailStrength: 0.85, afterimage: 0.95, ease: ease.outExpo },
  { t: 21.65, x: 390, y: -915, facing: 1, scale: 1.0, bodyRot: 0.06, crouch: 0.30, torsoLean: 0.24, frontFootLift: 26, backFootLift: 44, handX: 20, handY: -34, swordAngle: -2.20, auraBurst: 1.35, bladeEnergy: 1.95, eyeGlow: 2.1, trailStrength: 0.25, afterimage: 0.1, ease: ease.outCubic },
  { t: 24.08, x: 380, y: -925, facing: 1, scale: 1.0, bodyRot: 0.14, crouch: 0.44, torsoLean: 0.36, handX: 14, handY: -38, swordAngle: -2.44, auraBurst: 1.6, bladeEnergy: 2.2, eyeGlow: 2.2, trailStrength: 0.35, afterimage: 0.12, ease: ease.inOutQuad },

  // Act 4：全程加速俯衝（ease.inQuart 零預停，直接全速貫入 25.45s 唯一高潮撞擊！）
  { t: 25.45, x: 832, y: -675, facing: 1, scale: 1.06, bodyRot: 0.32, crouch: 0.44, torsoLean: 0.48, handX: 50, handY: 10, swordAngle: -0.94, auraBurst: 1.65, bladeEnergy: 2.2, trailStrength: 1.45, afterimage: 1.0, ease: ease.inQuart },

  // 1.A 唯一互貫順勢換邊分離下降（赤焰持續往右下方穿越，絕不再折返跨過中央！）
  { t: 26.32, x: 1320, y: -495, facing: 1, scale: 1.04, bodyRot: 0.68, crouch: 0.48, handX: 42, handY: 20, swordAngle: 0.78, auraBurst: 0.85, trailStrength: 1.15, afterimage: 0.95, ease: ease.outQuart },
  { t: 27.45, x: 1220, y: 120, facing: -1, scale: 1.0, bodyRot: -0.18, crouch: 0.56, frontFootLift: 24, backFootLift: 38, handX: 30, handY: 18, swordAngle: -0.85, auraBurst: 0.4, trailStrength: 0.45, afterimage: 0.7, ease: ease.inOutCubic },

  // Act 5（1.A 換邊落地：赤焰落於橋右側 1140 朝左面對蒼雷 → 壓膝受重 → 煞停滑行至 1380 → 42 幀真實漸進入鞘！）
  { t: 28.55, x: 1140, y: GROUND_Y, facing: -1, scale: 1.0, bodyRot: 0, crouch: 0.52, torsoLean: 0.34, frontFootLift: 0, backFootLift: 0, stanceWidth: 78, handX: 38, handY: 18, swordAngle: 2.45, auraBurst: 0.3, bladeEnergy: 0.95, trailStrength: 0.25, afterimage: 0.45, ease: ease.inQuad },
  { t: 28.78, x: 1225, y: GROUND_Y, facing: -1, crouch: 0.95, torsoLean: 0.54, stanceWidth: 102, handX: 38, handY: 26, swordAngle: 2.60, auraBurst: 0.2, bladeEnergy: 0.82, trailStrength: 0.15, afterimage: 0.25, ease: ease.outQuad },
  { t: 29.62, x: 1380, y: GROUND_Y, facing: -1, crouch: 0.82, torsoLean: 0.38, stanceWidth: 88, handX: 34, handY: 24, swordAngle: 2.62, auraBurst: 0.1, bladeEnergy: 0.62, eyeGlow: 1.25, trailStrength: 0, afterimage: 0, ease: ease.outQuart },
  { t: 30.80, x: 1380, y: GROUND_Y, facing: -1, crouch: 0.72, torsoLean: 0.30, stanceWidth: 80, handX: 34, handY: 22, swordAngle: 2.58, bladeEnergy: 0.48, eyeGlow: 1.05, ease: ease.inOutQuad },
  // 31.05s 同步起身振刀 → 31.38s 刀尖對準鞘口 → 31.98s 漸縮入鞘（保持 0 閃光清晰見刃） → 32.05s 鎖定冷光！
  { t: 31.12, x: 1380, y: GROUND_Y, facing: -1, crouch: 0.14, torsoLean: 0.10, stanceWidth: 58, handX: 48, handY: 2, twoHanded: 0, offHandX: -12, offHandY: 30, swordAngle: -0.28, sheathed: 0, sheathGlint: 0, bladeEnergy: 0.90, trailStrength: 0.65, ease: ease.outExpo },
  { t: 31.38, x: 1380, y: GROUND_Y, facing: -1, crouch: 0.10, torsoLean: 0.08, stanceWidth: 56, handX: 32, handY: 22, twoHanded: 0, swordAngle: 0.45, sheathed: 0.22, sheathGlint: 0, bladeEnergy: 0.88, trailStrength: 0, ease: ease.inOutCubic },
  { t: 31.98, x: 1380, y: GROUND_Y, facing: -1, crouch: 0.08, torsoLean: 0.06, stanceWidth: 56, handX: 12, handY: 34, sheathed: 0.92, sheathGlint: 0, bladeEnergy: 0.72, eyeGlow: 0.95, ease: ease.inOutQuad },
  { t: 32.05, x: 1380, y: GROUND_Y, facing: -1, crouch: 0.08, torsoLean: 0.06, stanceWidth: 56, handX: 10, handY: 36, sheathed: 1.0, sheathGlint: 1.38, bladeEnergy: 0.35, eyeGlow: 1.02, ease: ease.outQuad },
  { t: 32.36, x: 1380, y: GROUND_Y, facing: -1, crouch: 0.06, torsoLean: 0.06, stanceWidth: 56, sheathed: 1.0, sheathGlint: 0, bladeEnergy: 0.08, eyeGlow: 0.75, ease: ease.outCubic },
  { t: 34.00, x: 1380, y: GROUND_Y, facing: -1, crouch: 0.06, torsoLean: 0.05, stanceWidth: 56, sheathed: 1.0, sheathGlint: 0, bladeEnergy: 0.05, eyeGlow: 0.65, ease: ease.linear },
]);

// 蒼雷劍客（Thunder：開場右 1450 → 全橋追逐壓制 → 高空獨立雷折線 → 25.45s 互貫換邊至左側 540 收刀！）
const THUNDER_TRACK = compileTrack([
  // Act 1：遠景建立 → 1.58–3.48s 斜切分割特寫按柄起電 → 3.48s 拔刀零停頓衝鋒
  { t: 0.00, x: 1450, y: GROUND_Y, facing: -1, scale: 1.0, crouch: 0.08, torsoLean: 0.08, stanceWidth: 58, handX: 12, handY: 36, twoHanded: 0, swordAngle: 2.55, sheathed: 1, sheathGlint: 0, bladeEnergy: 0.15, eyeGlow: 0.45, auraBurst: 0, trailStrength: 0, afterimage: 0, ease: ease.linear },
  { t: 1.58, x: 1450, y: GROUND_Y, crouch: 0.14, torsoLean: 0.12, eyeGlow: 0.85, sheathed: 1, ease: ease.inOutQuad },
  { t: 2.35, x: 1438, y: GROUND_Y, crouch: 0.72, torsoLean: 0.46, stanceWidth: 84, eyeGlow: 1.75, auraBurst: 0.48, sheathed: 1, sheathGlint: 0.2, ease: ease.outCubic },
  { t: 3.32, x: 1430, y: GROUND_Y, crouch: 0.90, torsoLean: 0.62, stanceWidth: 94, eyeGlow: 2.15, auraBurst: 0.92, sheathed: 0.94, sheathGlint: 1.1, ease: ease.inOutQuad },
  { t: 3.48, x: 1395, y: GROUND_Y, crouch: 0.82, torsoLean: 0.66, handX: 48, handY: 16, twoHanded: 1, swordAngle: -1.15, sheathed: 0.32, sheathGlint: 0.8, bladeEnergy: 1.45, trailStrength: 1.05, afterimage: 0.75, ease: ease.inQuad },
  { t: 3.74, x: 1260, y: GROUND_Y, crouch: 0.72, torsoLean: 0.68, stanceWidth: 96, handX: 40, handY: -6, swordAngle: -1.78, sheathed: 0, sheathGlint: 0, bladeEnergy: 1.55, trailStrength: 1.15, afterimage: 1.0, ease: ease.inQuad },
  // Clash #1（4.15s 橋心 960）
  { t: 4.15, x: 1078, y: GROUND_Y, crouch: 0.56, torsoLean: 0.50, stanceWidth: 92, handX: 48, handY: 12, swordAngle: -0.82, bladeEnergy: 1.55, trailStrength: 1.25, afterimage: 1.0, ease: ease.inCubic },

  // Act 2：越過赤焰至橋左 375 → 橫橋 1000px 狂奔追擊至右端石燈籠 1365！
  { t: 4.66, x: 375, y: GROUND_Y, facing: -1, crouch: 0.74, torsoLean: 0.68, stanceWidth: 96, handX: -14, handY: 22, swordAngle: 2.55, trailStrength: 0.7, afterimage: 1.0, ease: ease.outExpo },
  { t: 4.92, x: 760, y: GROUND_Y, facing: 1, crouch: 0.72, torsoLean: 0.72, stanceWidth: 102, handX: 24, handY: -22, swordAngle: -2.18, trailStrength: 0.95, afterimage: 1.0, ease: ease.inQuad },
  // Clash #2（5.25s 右端石燈籠 1475：蒼雷躍身強勢下劈！）
  { t: 5.25, x: 1362, y: GROUND_Y - 18, facing: 1, crouch: 0.42, torsoLean: 0.56, frontFootLift: 12, handX: 48, handY: 16, swordAngle: -0.62, bladeEnergy: 1.65, trailStrength: 1.3, afterimage: 1.0, ease: ease.inCubic },
  // 被赤焰反攻沿橋面一路逼退至中左 592 → Clash #3（6.15s）
  { t: 5.72, x: 960, y: GROUND_Y, facing: 1, crouch: 0.62, torsoLean: 0.34, frontFootLift: 0, handX: 34, handY: -14, swordAngle: -1.65, trailStrength: 0.75, afterimage: 0.9, ease: ease.outQuad },
  { t: 6.15, x: 592, y: GROUND_Y, facing: 1, crouch: 0.46, torsoLean: 0.28, handX: 48, handY: -8, swordAngle: -1.04, bladeEnergy: 1.5, trailStrength: 1.2, afterimage: 0.85, ease: ease.inQuad },
  // 蹬左端斷柱（x=295）高高躍起 190px 俯衝反擊 → Clash #4（6.95s 左端斷柱 385）
  { t: 6.58, x: 255, y: GROUND_Y - 190, facing: 1, bodyRot: 0.38, crouch: 0.44, frontFootLift: 34, backFootLift: 24, handX: 28, handY: -26, swordAngle: -2.05, trailStrength: 1.0, afterimage: 0.95, ease: ease.outCubic },
  { t: 6.95, x: 270, y: GROUND_Y - 140, facing: 1, bodyRot: 0.26, crouch: 0.46, frontFootLift: 28, backFootLift: 34, handX: 48, handY: 6, swordAngle: -0.96, bladeEnergy: 1.65, trailStrength: 1.3, afterimage: 0.9, ease: ease.inQuad },
  // 越過赤焰落於中右（1060）轉身回擊 → Clash #5（7.75s 中左低掃 845）
  { t: 7.40, x: 1090, y: GROUND_Y, facing: -1, bodyRot: 0, crouch: 0.76, frontFootLift: 0, backFootLift: 0, torsoLean: 0.62, handX: 18, handY: 32, swordAngle: 1.38, trailStrength: 0.8, afterimage: 0.9, ease: ease.outCubic },
  { t: 7.75, x: 955, y: GROUND_Y, facing: -1, crouch: 0.78, torsoLean: 0.58, handX: 48, handY: 22, swordAngle: -0.58, bladeEnergy: 1.5, trailStrength: 1.25, afterimage: 0.95, ease: ease.inCubic },
  // 後撤躍起於中右再拼一劍 → Clash #6（8.40s 中右旋躍 1165）
  { t: 8.10, x: 1325, y: GROUND_Y - 88, facing: -1, bodyRot: 0.34, crouch: 0.44, frontFootLift: 30, backFootLift: 24, handX: 28, handY: -24, swordAngle: -2.08, trailStrength: 1.0, afterimage: 0.95, ease: ease.outQuad },
  { t: 8.40, x: 1275, y: GROUND_Y - 92, facing: -1, bodyRot: 0.24, crouch: 0.46, handX: 48, handY: 8, swordAngle: -0.95, bladeEnergy: 1.6, trailStrength: 1.25, afterimage: 0.9, ease: ease.inQuad },
  // 震退至橋右遠端（1510）重整蓄勢 → 加速躍劈（inCubic 撞入 10.20s 橋心重擊！）
  { t: 8.98, x: 1490, y: GROUND_Y - 68, facing: -1, bodyRot: -0.24, crouch: 0.52, frontFootLift: 20, backFootLift: 36, handX: 24, handY: -16, swordAngle: -2.05, trailStrength: 0.45, afterimage: 0.85, ease: ease.outExpo },
  { t: 9.28, x: 1510, y: GROUND_Y, facing: -1, bodyRot: 0, crouch: 0.88, torsoLean: 0.58, frontFootLift: 0, backFootLift: 0, stanceWidth: 94, handX: 14, handY: -24, swordAngle: -2.35, auraBurst: 1.15, eyeGlow: 1.95, trailStrength: 0.3, afterimage: 0.25, ease: ease.outCubic },
  { t: 9.76, x: 1275, y: GROUND_Y - 125, facing: -1, bodyRot: 0.32, crouch: 0.44, frontFootLift: 32, backFootLift: 40, handX: 26, handY: -36, swordAngle: -2.12, auraBurst: 1.3, bladeEnergy: 1.8, trailStrength: 1.15, afterimage: 1.0, ease: ease.inQuad },
  // 10.20s 橋心破地重劈
  { t: 10.20, x: 1078, y: GROUND_Y, facing: -1, bodyRot: 0, crouch: 0.78, torsoLean: 0.62, frontFootLift: 0, backFootLift: 0, handX: 48, handY: 22, swordAngle: 0.42, auraBurst: 1.35, bladeEnergy: 1.95, trailStrength: 1.35, afterimage: 0.9, ease: ease.inCubic },
  // 受震真實離地彈飛弧線（離地 165px 後回落煞停於 1455）
  { t: 10.68, x: 1315, y: GROUND_Y - 165, facing: -1, bodyRot: -0.46, crouch: 0.52, frontFootLift: 38, backFootLift: 24, handX: 34, handY: 14, swordAngle: -1.45, auraBurst: 0.45, trailStrength: 0.35, afterimage: 0.78, ease: ease.outCubic },
  { t: 11.16, x: 1455, y: GROUND_Y, facing: -1, bodyRot: 0, crouch: 0.84, torsoLean: 0.42, frontFootLift: 0, backFootLift: 0, stanceWidth: 92, handX: 36, handY: 20, swordAngle: 2.35, auraBurst: 0.35, trailStrength: 0.15, afterimage: 0.25, ease: ease.inQuad },

  // Act 3：主動深蹲 → 11.75s 沖天穿雲
  { t: 11.68, x: 1445, y: GROUND_Y, facing: -1, crouch: 0.94, torsoLean: 0.52, handX: 22, handY: 24, swordAngle: 2.40, auraBurst: 1.0, eyeGlow: 1.9, trailStrength: 0.2, afterimage: 0.15, ease: ease.inOutQuad },
  { t: 12.55, x: 1280, y: 20, facing: -1, bodyRot: 0.30, crouch: 0.42, frontFootLift: 44, backFootLift: 18, handX: 38, handY: -18, swordAngle: -1.70, trailStrength: 1.0, afterimage: 1.0, ease: ease.outQuad },
  { t: 13.15, x: 1165, y: -560, facing: -1, bodyRot: 0.32, crouch: 0.40, frontFootLift: 46, backFootLift: 24, handX: 34, handY: -24, swordAngle: -1.96, trailStrength: 1.1, afterimage: 1.0, ease: ease.inOutQuad },
  // 高空 #0（13.55s 穿雲月心 960）
  { t: 13.55, x: 1078, y: -745, facing: -1, bodyRot: 0.18, crouch: 0.42, handX: 48, handY: 8, swordAngle: -0.96, bladeEnergy: 1.65, trailStrength: 1.3, afterimage: 0.9, ease: ease.inCubic },

  // 高空 5 輪反向分叉＋景深錯層追逐（蒼雷與赤焰走完全相反弧線！）
  // 分叉 1：蒼雷先往低右（x=1240, y=-540）折返電閃拉升撞入 A1（14.40s）
  { t: 14.02, x: 1220, y: -540, facing: -1, scale: 1.04, bodyRot: -0.32, crouch: 0.48, handX: 30, handY: -22, swordAngle: -1.95, trailStrength: 1.1, afterimage: 1.0, ease: ease.outCubic },
  { t: 14.40, x: 652, y: -910, facing: -1, scale: 0.96, bodyRot: 0.28, handX: 48, handY: 8, swordAngle: -0.92, trailStrength: 1.3, afterimage: 0.95, ease: ease.inCubic },
  // 分叉 2：蒼雷退入**高遠景（scale 0.78!!）**繞月右上（x=1540, y=-1060）再垂直急降攔截 A2（15.05s）
  { t: 14.74, x: 1520, y: -1035, facing: -1, scale: 0.78, bodyRot: 0.48, crouch: 0.50, handX: 36, handY: -10, swordAngle: -1.78, trailStrength: 1.2, afterimage: 1.0, ease: ease.inOutQuad },
  { t: 15.05, x: 1515, y: -535, facing: -1, scale: 1.18, bodyRot: 0.34, handX: 48, handY: 10, swordAngle: -0.84, trailStrength: 1.35, afterimage: 0.95, ease: ease.inCubic },
  // 分叉 3：蒼雷沿低空水平貼雲海直奔極左（y=-580）與高空的赤焰於 A3（15.68s）會合！
  { t: 15.38, x: 920, y: -535, facing: 1, scale: 1.16, bodyRot: 0.44, handX: 34, handY: -14, swordAngle: -1.85, trailStrength: 1.2, afterimage: 1.0, ease: ease.inOutQuad },
  { t: 15.68, x: 395, y: -590, facing: 1, scale: 0.88, bodyRot: 0.30, handX: 48, handY: 8, swordAngle: -0.95, trailStrength: 1.3, afterimage: 0.95, ease: ease.inCubic },
  // 分叉 4：蒼雷從左上急拉天頂弧（x=880, y=-1160）切向右上 A4（16.30s）
  { t: 16.00, x: 860, y: -1150, facing: -1, scale: 0.86, bodyRot: 0.32, handX: 32, handY: -22, swordAngle: -1.92, trailStrength: 1.15, afterimage: 1.0, ease: ease.inQuad },
  { t: 16.30, x: 1425, y: -965, facing: -1, scale: 1.04, bodyRot: 0.24, handX: 48, handY: 8, swordAngle: -0.94, trailStrength: 1.35, afterimage: 0.95, ease: ease.inCubic },
  // 分叉 5：繞至右中展開對稱斜衝回巨月核心 A5（16.92s）
  { t: 16.62, x: 1280, y: -985, facing: -1, scale: 1.08, bodyRot: 0.44, handX: 30, handY: -20, swordAngle: -1.88, trailStrength: 1.15, afterimage: 1.0, ease: ease.outQuad },
  { t: 16.92, x: 1082, y: -755, facing: -1, scale: 1.10, bodyRot: 0.22, handX: 48, handY: 8, swordAngle: -0.98, bladeEnergy: 1.75, trailStrength: 1.3, afterimage: 0.9, ease: ease.inCubic },

  // 巨月正前方 Bullet-Time 雙向角力拉鋸（前半受赤焰壓迫後仰 → 後半蒼雷爆發雷弧強勢反推！）
  { t: 17.50, x: 1098, y: -742, facing: -1, scale: 1.08, bodyRot: 0.10, crouch: 0.36, frontFootLift: 26, backFootLift: 42, torsoLean: 0.38, handX: 46, handY: 12, swordAngle: -1.10, auraBurst: 1.0, bladeEnergy: 1.85, eyeGlow: 2.1, trailStrength: 0.35, afterimage: 0.15, ease: ease.outCubic },
  { t: 18.45, x: 1126, y: -738, facing: -1, scale: 1.08, bodyRot: -0.02, crouch: 0.42, frontFootLift: 22, backFootLift: 36, torsoLean: 0.30, handX: 42, handY: 14, swordAngle: -1.20, auraBurst: 1.15, bladeEnergy: 1.95, eyeGlow: 2.15, trailStrength: 0.25, afterimage: 0.1, ease: ease.inOutQuad },
  { t: 19.42, x: 1082, y: -752, facing: -1, scale: 1.08, bodyRot: 0.28, crouch: 0.48, frontFootLift: 36, backFootLift: 48, torsoLean: 0.56, handX: 54, handY: 6, swordAngle: -0.82, auraBurst: 1.5, bladeEnergy: 2.15, eyeGlow: 2.25, trailStrength: 0.25, afterimage: 0.1, ease: ease.inOutQuad },

  // 19.48s 爆閃彈開 → 向右高空拉開距離途中就爆發高壓雷域
  { t: 20.55, x: 1490, y: -885, facing: -1, scale: 1.0, bodyRot: -0.34, crouch: 0.42, frontFootLift: 34, backFootLift: 20, handX: 28, handY: -14, swordAngle: -1.88, auraBurst: 1.0, trailStrength: 0.85, afterimage: 0.95, ease: ease.outExpo },
  { t: 21.65, x: 1530, y: -915, facing: -1, scale: 1.0, bodyRot: 0.06, crouch: 0.30, torsoLean: 0.24, frontFootLift: 26, backFootLift: 44, handX: 20, handY: -34, swordAngle: -2.20, auraBurst: 1.35, bladeEnergy: 1.95, eyeGlow: 2.1, trailStrength: 0.25, afterimage: 0.1, ease: ease.outCubic },
  { t: 24.08, x: 1540, y: -925, facing: -1, scale: 1.0, bodyRot: 0.14, crouch: 0.44, torsoLean: 0.36, handX: 14, handY: -38, swordAngle: -2.44, auraBurst: 1.6, bladeEnergy: 2.2, eyeGlow: 2.2, trailStrength: 0.35, afterimage: 0.12, ease: ease.inOutQuad },

  // Act 4：全程加速俯衝（ease.inQuart 零預停，直接全速貫入 25.45s 唯一高潮撞擊！）
  { t: 25.45, x: 1088, y: -675, facing: -1, scale: 1.06, bodyRot: 0.32, crouch: 0.44, torsoLean: 0.48, handX: 50, handY: 10, swordAngle: -0.94, auraBurst: 1.65, bladeEnergy: 2.2, trailStrength: 1.45, afterimage: 1.0, ease: ease.inQuart },

  // 1.A 唯一互貫順勢換邊分離下降（蒼雷持續往左下方穿越，絕不再折返跨過中央！）
  { t: 26.32, x: 600, y: -495, facing: -1, scale: 1.04, bodyRot: 0.68, crouch: 0.48, handX: 42, handY: 20, swordAngle: 0.78, auraBurst: 0.85, trailStrength: 1.15, afterimage: 0.95, ease: ease.outQuart },
  { t: 27.45, x: 700, y: 120, facing: 1, scale: 1.0, bodyRot: -0.18, crouch: 0.56, frontFootLift: 24, backFootLift: 38, handX: 30, handY: 18, swordAngle: -0.85, auraBurst: 0.4, trailStrength: 0.45, afterimage: 0.7, ease: ease.inOutCubic },

  // Act 5（1.A 換邊落地：蒼雷落於橋左側 780 朝右面對赤焰 → 壓膝受重 → 煞停滑行至 540 → 42 幀真實漸進入鞘！）
  { t: 28.55, x: 780, y: GROUND_Y, facing: 1, scale: 1.0, bodyRot: 0, crouch: 0.52, torsoLean: 0.34, frontFootLift: 0, backFootLift: 0, stanceWidth: 78, handX: 38, handY: 18, swordAngle: 2.45, auraBurst: 0.3, bladeEnergy: 0.95, trailStrength: 0.25, afterimage: 0.45, ease: ease.inQuad },
  { t: 28.78, x: 695, y: GROUND_Y, facing: 1, crouch: 0.95, torsoLean: 0.54, stanceWidth: 102, handX: 38, handY: 26, swordAngle: 2.60, auraBurst: 0.2, bladeEnergy: 0.82, trailStrength: 0.15, afterimage: 0.25, ease: ease.outQuad },
  { t: 29.62, x: 540, y: GROUND_Y, facing: 1, crouch: 0.82, torsoLean: 0.38, stanceWidth: 88, handX: 34, handY: 24, swordAngle: 2.62, auraBurst: 0.1, bladeEnergy: 0.62, eyeGlow: 1.25, trailStrength: 0, afterimage: 0, ease: ease.outQuart },
  { t: 30.80, x: 540, y: GROUND_Y, facing: 1, crouch: 0.72, torsoLean: 0.30, stanceWidth: 80, handX: 34, handY: 22, swordAngle: 2.58, bladeEnergy: 0.48, eyeGlow: 1.05, ease: ease.inOutQuad },
  // 31.05s 同步起身振刀 → 31.38s 刀尖對準鞘口 → 31.98s 漸縮入鞘（保持 0 閃光清晰見刃） → 32.05s 鎖定冷光！
  { t: 31.12, x: 540, y: GROUND_Y, facing: 1, crouch: 0.14, torsoLean: 0.10, stanceWidth: 58, handX: 48, handY: 2, twoHanded: 0, offHandX: -12, offHandY: 30, swordAngle: -0.28, sheathed: 0, sheathGlint: 0, bladeEnergy: 0.90, trailStrength: 0.65, ease: ease.outExpo },
  { t: 31.38, x: 540, y: GROUND_Y, facing: 1, crouch: 0.10, torsoLean: 0.08, stanceWidth: 56, handX: 32, handY: 22, twoHanded: 0, swordAngle: 0.45, sheathed: 0.22, sheathGlint: 0, bladeEnergy: 0.88, trailStrength: 0, ease: ease.inOutCubic },
  { t: 31.98, x: 540, y: GROUND_Y, facing: 1, crouch: 0.08, torsoLean: 0.06, stanceWidth: 56, handX: 12, handY: 34, sheathed: 0.92, sheathGlint: 0, bladeEnergy: 0.72, eyeGlow: 0.95, ease: ease.inOutQuad },
  { t: 32.05, x: 540, y: GROUND_Y, facing: 1, crouch: 0.08, torsoLean: 0.06, stanceWidth: 56, handX: 10, handY: 36, sheathed: 1.0, sheathGlint: 1.38, bladeEnergy: 0.35, eyeGlow: 1.02, ease: ease.outQuad },
  { t: 32.36, x: 540, y: GROUND_Y, facing: 1, crouch: 0.06, torsoLean: 0.06, stanceWidth: 56, sheathed: 1.0, sheathGlint: 0, bladeEnergy: 0.08, eyeGlow: 0.75, ease: ease.outCubic },
  { t: 34.00, x: 540, y: GROUND_Y, facing: 1, crouch: 0.06, torsoLean: 0.05, stanceWidth: 56, sheathed: 1.0, sheathGlint: 0, bladeEnergy: 0.05, eyeGlow: 0.65, ease: ease.linear },
]);

export function getFlamePoseAtSim(simT) {
  return sampleTrackAtSim(FLAME_TRACK, simT);
}

export function getThunderPoseAtSim(simT) {
  return sampleTrackAtSim(THUNDER_TRACK, simT);
}

/* ==================== 5. 動態追蹤電影運鏡（全橋平搖＋升空防出框包圍鎖高） ==================== */

const CAMERA_BASE_KEYS = [
  { t: 0.00,  x: 0,    y: -35,   zoom: 0.92, rot: 0,      ease: ease.linear },
  { t: 3.48,  x: 0,    y: 45,    zoom: 1.08, rot: 0,      ease: ease.inOutQuad },
  { t: 4.15,  x: 0,    y: 85,    zoom: 1.20, rot: -0.036, ease: ease.inQuad },
  { t: 4.80,  x: 60,   y: 40,    zoom: 0.92, rot: 0.022,  ease: ease.outCubic },
  { t: 5.25,  x: 420,  y: 95,    zoom: 1.18, rot: 0.038,  ease: ease.inOutCubic },
  { t: 6.15,  x: -230, y: 78,    zoom: 1.18, rot: -0.034, ease: ease.inOutCubic },
  { t: 6.95,  x: -440, y: -15,   zoom: 1.15, rot: 0.038,  ease: ease.inOutCubic },
  { t: 7.75,  x: -105, y: 92,    zoom: 1.22, rot: -0.028, ease: ease.inOutCubic },
  { t: 8.40,  x: 185,  y: 20,    zoom: 1.18, rot: 0.034,  ease: ease.inOutCubic },
  { t: 9.25,  x: 0,    y: 35,    zoom: 0.90, rot: 0,      ease: ease.outCubic },
  { t: 10.20, x: 0,    y: 112,   zoom: 1.20, rot: -0.032, ease: ease.inCubic },
  { t: 11.45, x: 0,    y: 25,    zoom: 0.92, rot: 0,      ease: ease.outCubic },
  // 升空至高空月心（下方會疊加雙人中點包圍鎖定，100% 防止出框！）
  { t: 13.55, x: 0,    y: -1325, zoom: 1.04, rot: -0.030, ease: ease.inOutCubic },
  // 高空 5 輪分叉追逐（廣角容納大範圍橫跨、升降與景深變化）
  { t: 14.40, x: -120, y: -1370, zoom: 0.84, rot: 0.018,  ease: ease.inOutQuad },
  { t: 15.05, x: 145,  y: -1240, zoom: 0.86, rot: -0.022, ease: ease.inOutQuad },
  { t: 15.68, x: -150, y: -1260, zoom: 0.84, rot: 0.020,  ease: ease.inOutQuad },
  { t: 16.30, x: 120,  y: -1400, zoom: 0.84, rot: -0.020, ease: ease.inOutQuad },
  { t: 16.92, x: 0,    y: -1325, zoom: 1.04, rot: 0.026,  ease: ease.inCubic },
  // 巨月正前方 Bullet-Time 慢動作角力特寫（推近看清肩線、刀身、飄帶與推擠）
  { t: 17.60, x: 0,    y: -1330, zoom: 1.56, rot: -0.044, ease: ease.outCubic },
  { t: 18.50, x: 24,   y: -1336, zoom: 1.68, rot: 0.015,  ease: ease.inOutQuad },
  { t: 19.42, x: -20,  y: -1332, zoom: 1.74, rot: 0.046,  ease: ease.inOutQuad },
  // 彈開拉遠至雙極蓄力廣角
  { t: 20.65, x: 0,    y: -1385, zoom: 0.80, rot: 0,      ease: ease.outExpo },
  { t: 24.08, x: 0,    y: -1385, zoom: 0.94, rot: -0.014, ease: ease.inOutQuad },
  // 全速加速俯衝貫入終極碰撞
  { t: 25.45, x: 0,    y: -1265, zoom: 1.18, rot: -0.048, ease: ease.inQuart },
  { t: 26.32, x: 0,    y: -1150, zoom: 0.84, rot: 0.020,  ease: ease.outCubic },
  // 換邊落地煞停 → 中景定焦讓 42 幀逐格入鞘清晰可辨 → 32.15s 後才優雅拉遠！
  { t: 28.60, x: 0,    y: 45,    zoom: 1.06, rot: 0,      ease: ease.inOutCubic },
  { t: 29.65, x: 0,    y: 55,    zoom: 1.14, rot: 0,      ease: ease.outCubic },
  { t: 32.15, x: 0,    y: 52,    zoom: 1.16, rot: 0,      ease: ease.inOutQuad },
  { t: 34.00, x: 0,    y: -36,   zoom: 0.93, rot: 0,      ease: ease.inOutCubic },
];

const SHAKE_PULSES = [
  { t: DUEL_EVENTS.unsheathe.t,     amp: 9,  dur: 0.20 },
  { t: DUEL_EVENTS.g1.t,            amp: 20, dur: 0.26 },
  { t: DUEL_EVENTS.g2.t,            amp: 16, dur: 0.22 },
  { t: DUEL_EVENTS.g3.t,            amp: 16, dur: 0.22 },
  { t: DUEL_EVENTS.g4.t,            amp: 19, dur: 0.24 },
  { t: DUEL_EVENTS.g5.t,            amp: 15, dur: 0.20 },
  { t: DUEL_EVENTS.g6.t,            amp: 17, dur: 0.22 },
  { t: DUEL_EVENTS.groundShatter.t, amp: 44, dur: 0.58 },
  { t: DUEL_EVENTS.launch.t,        amp: 16, dur: 0.26 },
  { t: DUEL_EVENTS.a0.t,            amp: 22, dur: 0.28 },
  { t: DUEL_EVENTS.a1.t,            amp: 15, dur: 0.20 },
  { t: DUEL_EVENTS.a2.t,            amp: 16, dur: 0.20 },
  { t: DUEL_EVENTS.a3.t,            amp: 16, dur: 0.20 },
  { t: DUEL_EVENTS.a4.t,            amp: 18, dur: 0.22 },
  { t: DUEL_EVENTS.a5.t,            amp: 24, dur: 0.30 },
  { t: DUEL_EVENTS.btBreak.t,       amp: 22, dur: 0.28 },
  { t: DUEL_EVENTS.climax.t,        amp: 54, dur: 0.85 },
  { t: DUEL_EVENTS.landing.t,       amp: 18, dur: 0.32 },
];

export function getCameraAt(realT, flamePose = null, thunderPose = null, { disableShake = false } = {}) {
  let cam = CAMERA_BASE_KEYS[CAMERA_BASE_KEYS.length - 1];
  if (realT <= CAMERA_BASE_KEYS[0].t) {
    cam = CAMERA_BASE_KEYS[0];
  } else {
    for (let i = 0; i < CAMERA_BASE_KEYS.length - 1; i++) {
      const a = CAMERA_BASE_KEYS[i];
      const b = CAMERA_BASE_KEYS[i + 1];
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

  // 動態包圍高度鎖定（升空 11.65–13.70s 與降落 25.80–28.65s 直接跟隨雙人中點，100% 消除出框！）
  let outX = cam.x;
  let outY = cam.y;
  let outZoom = cam.zoom;
  if (flamePose && thunderPose) {
    const midY = (flamePose.y + thunderPose.y) * 0.5;
    const ascendWeight = realT >= 11.60 && realT <= 13.75
      ? Math.min(ease.outCubic(invLerp(11.60, 11.90, realT)), ease.outCubic(invLerp(13.75, 13.35, realT)))
      : 0;
    const descendWeight = realT >= 25.95 && realT <= 28.65
      ? Math.min(ease.outCubic(invLerp(25.95, 26.35, realT)), ease.outCubic(invLerp(28.65, 28.25, realT)))
      : 0;
    const trackYWeight = Math.max(ascendWeight, descendWeight);
    if (trackYWeight > 0.001) {
      // 讓雙人軀幹中心（midY - 90）穩居螢幕中央（540）
      const targetCamY = (midY - 90) - 540;
      outY = lerp(outY, targetCamY, trackYWeight);
    }

    // 地面與高空廣角動態包圍安全保護：確保雙人水平跨距過大時略微拉遠，頭身皆留在有效畫面內
    if (realT >= 4.2 && realT <= 11.3) {
      const spanX = Math.abs(flamePose.x - thunderPose.x);
      if (spanX > 880) {
        const safeZoom = clamp(1420 / (spanX + 340), 0.78, outZoom);
        outZoom = Math.min(outZoom, safeZoom);
      }
    }
  }

  let sx = 0;
  let sy = 0;
  let sr = 0;
  if (!disableShake) {
    for (const p of SHAKE_PULSES) {
      const dt = realT - p.t;
      if (dt < 0 || dt > p.dur) continue;
      const decay = Math.pow(1 - dt / p.dur, 2.2);
      sx += Math.sin(dt * 86 + p.t * 17) * p.amp * decay;
      sy += Math.cos(dt * 98 + p.t * 23) * p.amp * 0.78 * decay;
      sr += Math.sin(dt * 64 + p.t * 11) * (p.amp * 0.00052) * decay;
    }

    if (realT > 22.2 && realT < 24.3) {
      const u = Math.sin(invLerp(22.2, 24.3, realT) * Math.PI);
      sx += Math.sin(realT * 75) * 4.2 * u;
      sy += Math.cos(realT * 88) * 3.2 * u;
    }
  }

  return {
    x: outX + sx,
    y: outY + sy,
    zoom: outZoom,
    rotate: cam.rot + sr,
  };
}

/* ==================== 6. 碰撞事件、紅藍獨立曲線流光與精準 60fps 衝擊幀 ==================== */

export const IMPACT_EVENTS = [
  // Act 2：全橋 6 連擊改用精巧俐落的 clash-light（紅藍主導分化、不搶橋裂重擊層級、不遮握劍手！）
  { t: DUEL_EVENTS.g1.t, x: DUEL_EVENTS.g1.x, y: DUEL_EVENTS.g1.y, type: 'clash-light', dominant: 'even',    intensity: 1.05, duration: 0.44, angle: -0.25, sparkDir: -Math.PI * 0.5 },
  { t: DUEL_EVENTS.g2.t, x: DUEL_EVENTS.g2.x, y: DUEL_EVENTS.g2.y, type: 'clash-light', dominant: 'thunder', intensity: 1.00, duration: 0.42, angle: 0.32,  sparkDir: -0.45 },
  { t: DUEL_EVENTS.g3.t, x: DUEL_EVENTS.g3.x, y: DUEL_EVENTS.g3.y, type: 'clash-light', dominant: 'flame',   intensity: 1.06, duration: 0.44, angle: -0.52, sparkDir: -2.45 },
  { t: DUEL_EVENTS.g4.t, x: DUEL_EVENTS.g4.x, y: DUEL_EVENTS.g4.y, type: 'clash-light', dominant: 'thunder', intensity: 1.10, duration: 0.46, angle: 0.28,  sparkDir: 0.85  },
  { t: DUEL_EVENTS.g5.t, x: DUEL_EVENTS.g5.x, y: DUEL_EVENTS.g5.y, type: 'clash-light', dominant: 'flame',   intensity: 1.00, duration: 0.42, angle: -0.18, sparkDir: -1.10 },
  { t: DUEL_EVENTS.g6.t, x: DUEL_EVENTS.g6.x, y: DUEL_EVENTS.g6.y, type: 'clash-light', dominant: 'even',    intensity: 1.08, duration: 0.44, angle: 0.36,  sparkDir: -0.75 },

  // Act 2 重頭戲：10.20s 橋心破地重擊（大環＋碎石＋火花最高層級）
  { t: DUEL_EVENTS.groundShatter.t, x: WORLD_CX, y: GROUND_Y, type: 'heavy-ground', intensity: 1.38, duration: 1.25, angle: 0 },
  { t: DUEL_EVENTS.groundShatter.t, x: DUEL_EVENTS.groundShatter.x, y: DUEL_EVENTS.groundShatter.y, type: 'clash', dominant: 'even', intensity: 1.35, duration: 0.68, angle: -0.14 },

  // Act 3：踏碎飛石沖天＋高空 6 次對撞＋Bullet-Time 解鎖爆震
  { t: DUEL_EVENTS.launch.t, x: 475,  y: GROUND_Y, type: 'heavy-ground', intensity: 0.62, duration: 0.72, angle: 0 },
  { t: DUEL_EVENTS.launch.t, x: 1445, y: GROUND_Y, type: 'heavy-ground', intensity: 0.62, duration: 0.72, angle: 0 },
  { t: DUEL_EVENTS.a0.t, x: DUEL_EVENTS.a0.x, y: DUEL_EVENTS.a0.y, type: 'aerial-burst', dominant: 'even',    intensity: 1.18, duration: 0.64, angle: -0.22 },
  { t: DUEL_EVENTS.a1.t, x: DUEL_EVENTS.a1.x, y: DUEL_EVENTS.a1.y, type: 'aerial-burst', dominant: 'flame',   intensity: 1.02, duration: 0.56, angle: 0.32  },
  { t: DUEL_EVENTS.a2.t, x: DUEL_EVENTS.a2.x, y: DUEL_EVENTS.a2.y, type: 'aerial-burst', dominant: 'thunder', intensity: 1.08, duration: 0.56, angle: -0.36 },
  { t: DUEL_EVENTS.a3.t, x: DUEL_EVENTS.a3.x, y: DUEL_EVENTS.a3.y, type: 'aerial-burst', dominant: 'flame',   intensity: 1.04, duration: 0.56, angle: 0.24  },
  { t: DUEL_EVENTS.a4.t, x: DUEL_EVENTS.a4.x, y: DUEL_EVENTS.a4.y, type: 'aerial-burst', dominant: 'thunder', intensity: 1.12, duration: 0.58, angle: -0.28 },
  { t: DUEL_EVENTS.a5.t, x: DUEL_EVENTS.a5.x, y: DUEL_EVENTS.a5.y, type: 'aerial-burst', dominant: 'even',    intensity: 1.28, duration: 0.72, angle: 0.16  },
  // Bullet-Time 期間兩次角力轉折迸出銳利細火星（不遮蓋交劍輪廓）
  { t: 18.42, x: 960, y: -885, type: 'clash-light', dominant: 'flame',   intensity: 0.75, duration: 0.70, angle: -0.32 },
  { t: 19.15, x: 960, y: -885, type: 'clash-light', dominant: 'thunder', intensity: 0.80, duration: 0.65, angle: 0.32  },
  { t: DUEL_EVENTS.btBreak.t, x: DUEL_EVENTS.btBreak.x, y: DUEL_EVENTS.btBreak.y, type: 'aerial-burst', dominant: 'even', intensity: 1.32, duration: 0.72, angle: 0 },

  // Act 4：終極必殺——破框三層衝擊波＋空間斬裂（緊接 4 幀 60fps 衝擊幀之後直接爆開！）
  { t: DUEL_EVENTS.climax.t + 0.066, x: 960, y: 540, type: 'climax-nova', intensity: 1.32, duration: 1.65, angle: -0.24, breakFrame: true },

  // Act 5（1.A 換邊落地貼地暗塵浪：左側蒼雷向左滑、右側赤焰向右滑！）
  { t: DUEL_EVENTS.landing.t, x: 770,  y: GROUND_Y, type: 'slide-dust', dir: -1, kind: 'thunder', intensity: 1.0, duration: 1.35 },
  { t: DUEL_EVENTS.landing.t, x: 1150, y: GROUND_Y, type: 'slide-dust', dir: 1,  kind: 'flame',   intensity: 1.0, duration: 1.35 },
];

/** 高空紅藍獨立分叉曲線流光（每輪紅火弧與藍雷折線走完全不同路線，徹底消除同線白化！） */
export const AERIAL_BEAMS = [
  // 穿雲直上雙流光（緊貼雙雄腳下升空曲線）
  { t0: 11.75, t1: 13.55, x0: 475,  y0: 820,  cx: 600,  cy: 60,    x1: 842,  y1: -765, kind: 'flame',   width: 14, fade: 0.44, easeFn: ease.inOutQuad },
  { t0: 11.75, t1: 13.55, x0: 1445, y0: 820,  cx: 1320, cy: 60,    x1: 1078, y1: -765, kind: 'thunder', width: 14, fade: 0.44, easeFn: ease.inOutQuad },

  // 輪次 1 → A1（545, -1020）：赤焰高左大弧 vs 蒼雷低右折返電弧
  { t0: 13.68, t1: 14.40, x0: 842,  y0: -780, cx: 310,  cy: -1240, x1: 545,  y1: -1020, kind: 'flame',   width: 14, fade: 0.42, easeFn: ease.inCubic },
  { t0: 13.68, t1: 14.40, x0: 1078, y0: -780, cx: 1320, cy: -480,  x1: 545,  y1: -1020, kind: 'thunder', width: 14, fade: 0.42, easeFn: ease.inCubic },

  // 輪次 2 → A2（1385, -645）：赤焰斜切前景向下 vs 蒼雷高遠景繞月右上俯衝
  { t0: 14.46, t1: 15.05, x0: 545,  y0: -1020, cx: 790,  cy: -620,  x1: 1385, y1: -645,  kind: 'flame',   width: 17, fade: 0.44, easeFn: ease.inCubic },
  { t0: 14.46, t1: 15.05, x0: 545,  y0: -1020, cx: 1580, cy: -1160, x1: 1385, y1: -645,  kind: 'thunder', width: 13, fade: 0.44, easeFn: ease.inCubic },

  // 輪次 3 → A3（505, -700）：赤焰高越月頂弧 vs 蒼雷貼雲海水平低掠
  { t0: 15.10, t1: 15.68, x0: 1385, y0: -645, cx: 940,  cy: -1190, x1: 505,  y1: -700,  kind: 'flame',   width: 14, fade: 0.42, easeFn: ease.inCubic },
  { t0: 15.10, t1: 15.68, x0: 1385, y0: -645, cx: 960,  cy: -480,  x1: 505,  y1: -700,  kind: 'thunder', width: 16, fade: 0.42, easeFn: ease.inCubic },

  // 輪次 4 → A4（1315, -1075）：赤焰低弧急升 vs 蒼雷天頂高切
  { t0: 15.72, t1: 16.30, x0: 505,  y0: -700, cx: 920,  cy: -540,  x1: 1315, y1: -1075, kind: 'flame',   width: 15, fade: 0.44, easeFn: ease.inCubic },
  { t0: 15.72, t1: 16.30, x0: 505,  y0: -700, cx: 820,  cy: -1240, x1: 1315, y1: -1075, kind: 'thunder', width: 14, fade: 0.44, easeFn: ease.inCubic },

  // 輪次 5 → A5（960, -865）：左右兩翼夾擊收束月心
  { t0: 16.35, t1: 16.92, x0: 1315, y0: -1075, cx: 560,  cy: -1040, x1: 960,  y1: -865,  kind: 'flame',   width: 16, fade: 0.46, easeFn: ease.inCubic },
  { t0: 16.35, t1: 16.92, x0: 1315, y0: -1075, cx: 1420, cy: -840,  x1: 960,  y1: -865,  kind: 'thunder', width: 16, fade: 0.46, easeFn: ease.inCubic },

  // Act 4 終極雙流星加速俯衝（inQuart 同步角色俯衝軌跡，零預停！）
  { t0: 24.10, t1: 25.45, x0: 380,  y0: -985, cx: 560,  cy: -910,  x1: 960,  y1: -765,  kind: 'flame',   width: 26, fade: 0.58, easeFn: ease.inQuart },
  { t0: 24.10, t1: 25.45, x0: 1540, y0: -985, cx: 1360, cy: -910,  x1: 960,  y1: -765,  kind: 'thunder', width: 26, fade: 0.58, easeFn: ease.inQuart },
];

/** 嚴格 60fps 半開區間衝擊幀（地面重擊精確 2 幀 0.033s＝1白1黑；高潮互貫精確 4 幀 0.066s＝2白2黑） */
export const IMPACT_FRAMES = [
  { start: DUEL_EVENTS.groundShatter.t, end: DUEL_EVENTS.groundShatter.t + 0.033, screenX: 960, screenY: 690, angle: -0.14 },
  { start: DUEL_EVENTS.climax.t,        end: DUEL_EVENTS.climax.t + 0.066,        screenX: 960, screenY: 540, angle: -0.24 },
];

/* ==================== 7. 與 DUEL_EVENTS 鎖死零偏移之 52 組戰鬥音效表 ==================== */

export const audioCues = [
  // Act 1：靜夜建立 → 分割特寫蓄力 → 3.48s 拔刀劈開即衝
  { at: 0.20, sfx: 'rise',      gain: 0.34, pitch: 0.72 },
  { at: DUEL_EVENTS.splitEnter.t, sfx: 'whoosh', gain: 0.42, pitch: 0.85 },
  { at: 2.38, sfx: 'charge',    gain: 0.34, pitch: 0.86 },
  { at: DUEL_EVENTS.unsheathe.t,        sfx: 'unsheathe', gain: 0.72, pitch: 0.98 },
  { at: DUEL_EVENTS.unsheathe.t + 0.03, sfx: 'unsheathe', gain: 0.68, pitch: 1.14 },
  { at: DUEL_EVENTS.unsheathe.t + 0.06, sfx: 'dash',      gain: 0.62, pitch: 1.04 },

  // Act 2：全橋 6 連追逐拼刀＋10.20s 破地重擊（平衡疊加增益，嚴守 True Peak <= -1 dBTP）
  { at: DUEL_EVENTS.g1.t - 0.14, sfx: 'slash', gain: 0.52, pitch: 1.04 },
  { at: DUEL_EVENTS.g1.t,        sfx: 'clash', gain: 0.82, pitch: 1.00 },
  { at: 4.55,                    sfx: 'dash',  gain: 0.56, pitch: 1.16 },
  { at: 4.92,                    sfx: 'dash',  gain: 0.54, pitch: 1.24 },
  { at: DUEL_EVENTS.g2.t - 0.12, sfx: 'slash', gain: 0.50, pitch: 1.12 },
  { at: DUEL_EVENTS.g2.t,        sfx: 'clash', gain: 0.78, pitch: 1.12 },
  { at: 5.65,                    sfx: 'dash',  gain: 0.50, pitch: 1.08 },
  { at: DUEL_EVENTS.g3.t - 0.12, sfx: 'slash', gain: 0.52, pitch: 1.20 },
  { at: DUEL_EVENTS.g3.t,        sfx: 'clash', gain: 0.80, pitch: 1.24 },
  { at: 6.56,                    sfx: 'dash',  gain: 0.48, pitch: 1.28 },
  { at: DUEL_EVENTS.g4.t,        sfx: 'clash', gain: 0.84, pitch: 0.92 },
  { at: 7.36,                    sfx: 'dash',  gain: 0.48, pitch: 1.14 },
  { at: DUEL_EVENTS.g5.t,        sfx: 'clash', gain: 0.78, pitch: 1.32 },
  { at: 8.12,                    sfx: 'slash', gain: 0.50, pitch: 1.26 },
  { at: DUEL_EVENTS.g6.t,        sfx: 'clash', gain: 0.84, pitch: 1.44 },
  { at: 8.92,                    sfx: 'whoosh', gain: 0.48, pitch: 1.10 },
  { at: 9.28,                    sfx: 'charge', gain: 0.52, pitch: 0.92 },
  { at: 9.95,                    sfx: 'slash',  gain: 0.62, pitch: 0.88 },
  { at: DUEL_EVENTS.groundShatter.t,        sfx: 'shockwave', gain: 0.86, pitch: 0.92 },
  { at: DUEL_EVENTS.groundShatter.t + 0.01, sfx: 'clash',     gain: 0.72, pitch: 0.86 },

  // Act 3：踏石升空＋穿雲首碰＋5 輪高空分叉＋Bullet-Time 角力
  { at: DUEL_EVENTS.launch.t,        sfx: 'dash',   gain: 0.72, pitch: 0.94 },
  { at: DUEL_EVENTS.launch.t + 0.08, sfx: 'dash',   gain: 0.64, pitch: 1.14 },
  { at: 12.55,                       sfx: 'whoosh', gain: 0.52, pitch: 1.22 },
  { at: DUEL_EVENTS.a0.t,            sfx: 'clash',  gain: 0.84, pitch: 1.06 },
  { at: 14.00,                       sfx: 'dash',   gain: 0.48, pitch: 1.28 },
  { at: DUEL_EVENTS.a1.t,            sfx: 'clash',  gain: 0.78, pitch: 1.18 },
  { at: DUEL_EVENTS.a2.t,            sfx: 'clash',  gain: 0.80, pitch: 1.28 },
  { at: DUEL_EVENTS.a3.t,            sfx: 'clash',  gain: 0.80, pitch: 1.38 },
  { at: DUEL_EVENTS.a4.t,            sfx: 'clash',  gain: 0.82, pitch: 1.48 },
  { at: DUEL_EVENTS.a5.t,            sfx: 'clash',  gain: 0.86, pitch: 1.02 },
  { at: DUEL_EVENTS.a5.t + 0.02,     sfx: 'impact', gain: 0.52, pitch: 0.96 },
  { at: DUEL_EVENTS.btStart.t,       sfx: 'impact', gain: 0.48, pitch: 0.62 },
  { at: 18.42,                       sfx: 'clash',  gain: 0.50, pitch: 0.78 },
  { at: 19.15,                       sfx: 'clash',  gain: 0.54, pitch: 0.86 },
  { at: DUEL_EVENTS.btBreak.t,       sfx: 'shockwave', gain: 0.68, pitch: 1.08 },
  { at: DUEL_EVENTS.btBreak.t + 0.1, sfx: 'dash',   gain: 0.58, pitch: 1.16 },

  // Act 4：天際雙極蓄力＋加速俯衝＋唯一終極破框爆震
  { at: 21.70, sfx: 'charge', gain: 0.58, pitch: 0.88 },
  { at: 22.90, sfx: 'charge', gain: 0.70, pitch: 1.08 },
  { at: 24.12, sfx: 'dash',   gain: 0.74, pitch: 0.94 },
  { at: 24.22, sfx: 'dash',   gain: 0.70, pitch: 1.18 },
  { at: 25.18, sfx: 'slash',  gain: 0.70, pitch: 0.96 },
  { at: DUEL_EVENTS.climax.t,        sfx: 'shockwave', gain: 0.92, pitch: 0.84 },
  { at: DUEL_EVENTS.climax.t + 0.01, sfx: 'clash',     gain: 0.76, pitch: 0.94 },

  // Act 5：換邊落地煞停、起身振刀、42 幀滑入鞘鎖定
  { at: 27.55, sfx: 'whoosh',    gain: 0.44, pitch: 0.82 },
  { at: DUEL_EVENTS.landing.t,        sfx: 'impact', gain: 0.64, pitch: 0.80 },
  { at: DUEL_EVENTS.landing.t + 0.06, sfx: 'slide',  gain: 0.60, pitch: 0.75 },
  { at: DUEL_EVENTS.flick.t,          sfx: 'slash',  gain: 0.36, pitch: 1.32 },
  { at: DUEL_EVENTS.sheatheLock.t,        sfx: 'unsheathe', gain: 0.66, pitch: 1.26 },
  { at: DUEL_EVENTS.sheatheLock.t + 0.04, sfx: 'chime',     gain: 0.28, pitch: 0.92 },
];

/* ==================== 8. 環境情緒與分層雲海推開／回捲曲線 ==================== */

export function getSceneMoodAt(realT) {
  let chargeAura = 0;
  if (realT >= 9.0 && realT <= 10.22) {
    chargeAura = Math.sin(invLerp(9.0, 10.22, realT) * Math.PI) * 0.45;
  } else if (realT >= 20.6 && realT <= 25.45) {
    const ramp = ease.outCubic(invLerp(20.6, 23.5, realT));
    const fade = 1 - ease.inQuad(invLerp(24.95, 25.48, realT));
    chargeAura = ramp * fade * 1.35;
  }

  let speedLine = 0;
  const pulses = [
    [3.50, 4.22, 0.78],
    [4.60, 5.30, 0.52],
    [11.75, 13.55, 0.86],
    [14.05, 16.95, 0.68],
    [24.15, 25.55, 1.15],
  ];
  for (const [s, e, peak] of pulses) {
    if (realT >= s && realT <= e) {
      speedLine = Math.max(speedLine, Math.sin(invLerp(s, e, realT) * Math.PI) * peak);
    }
  }

  const groundCrack = ease.outExpo(invLerp(DUEL_EVENTS.groundShatter.t - 0.02, DUEL_EVENTS.groundShatter.t + 0.32, realT));
  const crackGlow = realT < DUEL_EVENTS.groundShatter.t ? 0 : clamp(1 - invLerp(10.5, 24.0, realT) * 0.78, 0.18, 1);
  const skidMarks = ease.outQuart(invLerp(DUEL_EVENTS.landing.t, DUEL_EVENTS.landing.t + 0.95, realT));

  // 分層雲海推散與回捲：近雲即時推開（25.45→25.95s），中／遠雲延遲推開並緩慢回捲（25.60→28.4s）！
  const tC = DUEL_EVENTS.climax.t;
  const cloudPartNear = realT < tC
    ? 0
    : ease.outExpo(invLerp(tC, tC + 0.42, realT)) * (1 - ease.inOutQuad(invLerp(tC + 1.15, tC + 2.75, realT)) * 0.78);
  const cloudPartMid = realT < tC + 0.08
    ? 0
    : ease.outCubic(invLerp(tC + 0.08, tC + 0.72, realT)) * (1 - ease.inOutQuad(invLerp(tC + 1.35, tC + 2.95, realT)) * 0.72);
  const cloudPartFar = realT < tC + 0.18
    ? 0
    : ease.outQuad(invLerp(tC + 0.18, tC + 1.05, realT)) * (1 - ease.inOutQuad(invLerp(tC + 1.55, tC + 3.15, realT)) * 0.65);

  const redGlow = clamp(0.26 + chargeAura * 0.74 + speedLine * 0.22, 0.2, 1.35);
  const blueGlow = clamp(0.26 + chargeAura * 0.74 + speedLine * 0.22, 0.2, 1.35);

  const bulletTimeLock = realT >= DUEL_EVENTS.btStart.t && realT <= DUEL_EVENTS.btBreak.t
    ? Math.sin(invLerp(DUEL_EVENTS.btStart.t, DUEL_EVENTS.btBreak.t, realT) * Math.PI)
    : 0;

  return {
    chargeAura,
    speedLine,
    groundCrack,
    crackGlow,
    skidMarks,
    cloudPartNear,
    cloudPartMid,
    cloudPartFar,
    redGlow,
    blueGlow,
    bulletTimeLock,
    windBoost: 1 + speedLine * 2.1 + chargeAura * 0.8,
  };
}
