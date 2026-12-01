/**
 * CodeReel Studio — 007-f1-2025-title-race
 * F1 2025 史詩三強爭冠戰（9:16 無旁白直式・116.4s・60fps）
 * 主軸：以「積分榜第一為 0 上界」的動態相對分差走勢圖，鎖拍原創史詩曲《巔峰超載》雙循環（2 × 58.18s）。
 */

import {
  createTimeline,
  ease,
  lerp,
  clamp,
  invLerp,
  createPRNG,
  applyCamera,
} from '../../engine/core.js';
import { getTheme, withAlpha } from '../../engine/themes.js';
import {
  FONT_FAMILIES,
  getSafeArea,
  roundRectPath,
  drawAmbientParticles,
  drawWrappedText,
} from '../../engine/components.js';
import {
  DRIVERS,
  PALETTE,
  sampleStandings,
  drawCarbonNightBackdrop,
  drawStartingGantry,
  drawTopSeasonHud,
  drawLeaderCeilingChart,
  drawEventSpotlightCard,
  drawAbuDhabiBriefingBoard,
  drawAbuDhabiRaceAndCrown,
} from './f1-gfx.js';

export const chapters = [
  { id: '01-lights-out',         title: '五紅燈熄滅・三強揭幕',         start: 0.0,   end: 7.5 },
  { id: '02-early-duel',         title: '開季拉鋸・Piastri 登頂',       start: 7.5,   end: 17.0 },
  { id: '03-papaya-clash',       title: '加拿大木瓜內戰碰撞',           start: 17.0,  end: 30.0 },
  { id: '04-zandvoort-abyss',    title: '荷蘭分水嶺・-104 分絕壁',       start: 30.0,  end: 44.0 },
  { id: '05-red-bull-awakens',   title: '巴庫＆奧斯汀・王者反撲',       start: 44.0,  end: 58.5 },
  { id: '06-lead-change-brazil', title: '墨西哥反超・巴西維修區奇蹟',   start: 58.5,  end: 73.0 },
  { id: '07-vegas-qatar-shock',  title: '賭城雙車失格・卡達策略失算',   start: 73.0,  end: 87.5 },
  { id: '08-abu-dhabi-briefing', title: '阿布達比戰前形勢簡報',         start: 87.5,  end: 102.0 },
  { id: '09-abu-dhabi-finale',   title: '阿布達比終戰與 2 分加冕',       start: 102.0, end: 116.4 },
];

export const audioCues = [
  // Act 1: 五盞起跑紅燈逐一亮起 → 2.85s 熄燈爆發！
  { at: 0.45,  sfx: 'start-beep', gain: 0.48, pitch: 1.0 },
  { at: 0.90,  sfx: 'start-beep', gain: 0.48, pitch: 1.0 },
  { at: 1.35,  sfx: 'start-beep', gain: 0.50, pitch: 1.0 },
  { at: 1.80,  sfx: 'start-beep', gain: 0.52, pitch: 1.0 },
  { at: 2.25,  sfx: 'start-beep', gain: 0.54, pitch: 1.0 },
  { at: 2.85,  sfx: 'lights-out', gain: 0.65, pitch: 1.0 },
  { at: 3.35,  sfx: 'flyby',      gain: 0.42, pitch: 1.15 },

  // Act 2: 開季拉鋸 R1 → R8（R5 沙烏地榜首易主）
  { at: 7.5,   sfx: 'whoosh',     gain: 0.45 },
  { at: 9.8,   sfx: 'tick',       gain: 0.36, pitch: 1.05 },
  { at: 11.9,  sfx: 'chime',      gain: 0.44, pitch: 1.1 },
  { at: 14.8,  sfx: 'flyby',      gain: 0.38, pitch: 1.05 },

  // Act 3: 加拿大木瓜內戰碰撞（R10 撞擊重音）
  { at: 17.0,  sfx: 'whoosh',     gain: 0.44 },
  { at: 19.6,  sfx: 'alert-drop', gain: 0.60, pitch: 1.0 },
  { at: 24.5,  sfx: 'tick',       gain: 0.34, pitch: 0.92 },
  { at: 27.2,  sfx: 'pop',        gain: 0.36, pitch: 1.08 },

  // Act 4: 荷蘭分水嶺 -104 分絕壁
  { at: 30.0,  sfx: 'whoosh',     gain: 0.46 },
  { at: 32.0,  sfx: 'alert-drop', gain: 0.64, pitch: 0.88 },
  { at: 36.2,  sfx: 'impact',     gain: 0.52, pitch: 0.82 },
  { at: 41.5,  sfx: 'rise',       gain: 0.48, pitch: 0.95 },

  // Act 5: 蒙札 / 巴庫撞牆 / 奧斯汀衝刺全滅 — 猛獸反撲！
  { at: 44.0,  sfx: 'flyby',      gain: 0.52, pitch: 1.08 },
  { at: 47.0,  sfx: 'alert-drop', gain: 0.58, pitch: 1.05 },
  { at: 52.8,  sfx: 'impact',     gain: 0.52, pitch: 1.0 },
  { at: 55.6,  sfx: 'flyby',      gain: 0.48, pitch: 1.18 },

  // Act 6: 墨西哥 1 分反超 + 巴西維修區狂飆上 P3
  { at: 58.5,  sfx: 'whoosh',     gain: 0.46 },
  { at: 60.8,  sfx: 'chime',      gain: 0.46, pitch: 1.12 },
  { at: 65.0,  sfx: 'flyby',      gain: 0.54, pitch: 1.15 },
  { at: 68.2,  sfx: 'impact',     gain: 0.44, pitch: 1.08 },

  // Act 7: 拉斯維加斯 DOUBLE DSQ 核彈 + 卡達安全車失誤
  { at: 73.0,  sfx: 'whoosh',     gain: 0.48 },
  { at: 75.4,  sfx: 'alert-drop', gain: 0.70, pitch: 0.96 },
  { at: 76.5,  sfx: 'shockwave',  gain: 0.54, pitch: 0.92 },
  { at: 81.4,  sfx: 'slide',      gain: 0.46, pitch: 1.05 },
  { at: 83.2,  sfx: 'impact',     gain: 0.56, pitch: 1.0 },

  // Act 8: 阿布達比戰前形勢簡報
  { at: 87.5,  sfx: 'whoosh',     gain: 0.48 },
  { at: 89.1,  sfx: 'pop',        gain: 0.36, pitch: 0.96 },
  { at: 89.6,  sfx: 'pop',        gain: 0.36, pitch: 1.06 },
  { at: 90.1,  sfx: 'pop',        gain: 0.36, pitch: 1.16 },
  { at: 94.3,  sfx: 'alert-drop', gain: 0.58, pitch: 1.02 },
  { at: 99.6,  sfx: 'rise',       gain: 0.55, pitch: 1.06 },

  // Act 9: 阿布達比 58 圈生死戰與方格旗加冕！
  { at: 102.0, sfx: 'lights-out', gain: 0.56, pitch: 1.05 },
  { at: 104.1, sfx: 'flyby',      gain: 0.46, pitch: 1.12 },
  { at: 106.0, sfx: 'impact',     gain: 0.46, pitch: 1.04 },
  { at: 108.2, sfx: 'shockwave',  gain: 0.58, pitch: 1.02 },
  { at: 108.8, sfx: 'chime',      gain: 0.52, pitch: 1.08 },
  { at: 109.6, sfx: 'sparkle',    gain: 0.46, pitch: 1.0 },
  { at: 112.4, sfx: 'chime',      gain: 0.38, pitch: 1.2 },
];

/** 備援 24 站資料（若預載異常時保底不崩潰；正常執行直讀 env.assets.getData('standings')） */
const FALLBACK_ROWS = [
  { round: 1, code: 'AUS', gp: '澳洲', sprint: 0, leader: 'NOR', nor_pts: 25, nor_gap: 0, ver_pts: 18, ver_gap: -7, pia_pts: 2, pia_gap: -23, nor_res: 'P1', ver_res: 'P2', pia_res: 'P9', note: '澳洲雨戰揭幕' },
  { round: 24, code: 'ABU', gp: '阿布達比', sprint: 0, leader: 'NOR', nor_pts: 423, nor_gap: 0, ver_pts: 421, ver_gap: -2, pia_pts: 410, pia_gap: -13, nor_res: 'P3', ver_res: 'P1', pia_res: 'P2', note: '終局 2 分封王' },
];

export function setup(env) {
  const rng = createPRNG(202507);
  const rawStandings = env.assets?.getData?.('standings');
  const parsedRows = Array.isArray(rawStandings)
    ? rawStandings
    : Array.isArray(rawStandings?.records)
      ? rawStandings.records
      : [];
  const standings = parsedRows.length >= 24 ? parsedRows : FALLBACK_ROWS;

  // 決定性氛圍浮動粒子（餘燼／冠軍金塵）
  const particles = Array.from({ length: 48 }, () => ({
    x: rng(),
    y: rng(),
    r: 1.4 + rng() * 2.8,
    vx: (rng() - 0.5) * 0.014,
    vy: -0.008 - rng() * 0.018,
    freq: 0.7 + rng() * 1.4,
    phase: rng() * Math.PI * 2,
    alpha: 0.35 + rng() * 0.55,
    accent: rng() > 0.58,
  }));

  // 決定性垂直極速氣流線
  const streaks = Array.from({ length: 34 }, () => {
    const r = rng();
    return {
      x: rng(),
      y: rng(),
      len: 0.3 + rng() * 0.8,
      w: 1.2 + rng() * 2.4,
      speed: 0.45 + rng() * 0.95,
      alpha: 0.35 + rng() * 0.55,
      tint: r < 0.35 ? 'ver' : r < 0.65 ? 'nor' : r < 0.8 ? 'red' : 'white',
    };
  });

  return {
    theme: getTheme(env.meta?.theme || 'cinema-dark'),
    timeline: createTimeline(chapters),
    standings,
    particles,
    streaks,
  };
}

/** 決定性微震動計算（於重大碰撞、DSQ 印章砸落時觸發 0.35s 銳利衰減震動） */
function getImpactShake(t, triggers) {
  let sx = 0;
  let sy = 0;
  for (const trg of triggers) {
    const dt = t - trg.at;
    if (dt >= 0 && dt < trg.dur) {
      const decay = Math.pow(1 - dt / trg.dur, 2.2) * trg.amp;
      sx += Math.sin(dt * 92 + trg.seed) * decay;
      sy += Math.cos(dt * 118 + trg.seed * 1.7) * decay;
    }
  }
  return { sx, sy };
}

const SHAKE_TRIGGERS = [
  { at: 2.85,  dur: 0.36, amp: 9,  seed: 1.1 }, // Lights Out
  { at: 19.6,  dur: 0.42, amp: 13, seed: 2.3 }, // Canada Papaya Clash
  { at: 32.0,  dur: 0.38, amp: 10, seed: 3.7 }, // Zandvoort DNF
  { at: 47.0,  dur: 0.40, amp: 12, seed: 4.9 }, // Baku Wall Crash
  { at: 75.4,  dur: 0.48, amp: 15, seed: 6.2 }, // Las Vegas DOUBLE DSQ Slam
  { at: 108.2, dur: 0.35, amp: 8,  seed: 8.4 }, // Abu Dhabi Finish Burst
];

/** 根據目前場景與時間計算背景張力、速度線與領跑色 */
function computeMoodParams(scene) {
  const lt = scene.localTime;
  const p = scene.progress;
  switch (scene.id) {
    case '01-lights-out':
      return { leader: 'NOR', danger: lt < 2.85 ? clamp(lt / 2.6) * 0.45 : 0, speed: lt >= 2.85 ? 0.65 * (1 - clamp((lt - 2.85) / 4.5) * 0.5) : 0, gold: 0 };
    case '02-early-duel':
      return { leader: lt > 4.2 ? 'PIA' : 'NOR', danger: 0, speed: 0.25, gold: 0 };
    case '03-papaya-clash':
      return { leader: 'PIA', danger: lt >= 2.5 && lt <= 7.5 ? 0.55 * (1 - Math.abs(lt - 4.2) / 4.2) : 0, speed: 0.22, gold: 0 };
    case '04-zandvoort-abyss':
      return { leader: 'PIA', danger: 0.62 * ease.outCubic(clamp(lt / 2.2)), speed: lt > 10.5 ? clamp((lt - 10.5) / 3.5) * 0.65 : 0.12, gold: 0 };
    case '05-red-bull-awakens':
      return { leader: 'PIA', danger: lt >= 2.8 && lt <= 6.8 ? 0.42 : 0.12, speed: 0.72, gold: 0 };
    case '06-lead-change-brazil':
      return { leader: lt >= 2.0 ? 'NOR' : 'PIA', danger: 0, speed: lt >= 6.0 ? 0.88 : 0.42, gold: 0 };
    case '07-vegas-qatar-shock':
      return { leader: 'NOR', danger: lt >= 2.2 && lt <= 8.2 ? 0.82 : 0.42, speed: 0.68, gold: 0 };
    case '08-abu-dhabi-briefing':
      return { leader: 'NOR', danger: lt >= 6.8 ? 0.55 : 0.18, speed: lt >= 9.0 ? clamp((lt - 9.0) / 5.0) * 0.6 : 0.15, gold: 0.22 };
    case '09-abu-dhabi-finale':
      return { leader: 'NOR', danger: lt < 6.4 ? 0.28 : 0, speed: lt < 6.4 ? 0.95 : 0.25, gold: lt >= 6.4 ? ease.outCubic(clamp((lt - 6.4) / 1.4)) * 0.95 : 0.25 };
    default:
      return { leader: 'NOR', danger: 0, speed: 0.2, gold: p * 0.1 };
  }
}

export function render(ctx, t, env, state) {
  const { width, height } = env;
  const { theme, timeline, standings, particles, streaks } = state;
  const safe = getSafeArea(width, height);
  const scene = timeline.getState(t, 0.42, 0.38);
  const imgs = env.assets?.images || {};
  const mood = computeMoodParams(scene);
  const { sx, sy } = getImpactShake(t, SHAKE_TRIGGERS);

  // 1. 炭黑夜賽背景＋聚光燈＋速度線
  drawCarbonNightBackdrop(ctx, width, height, t, {
    theme,
    leaderCode: mood.leader,
    dangerLevel: mood.danger,
    speedBoost: mood.speed,
    goldGlow: mood.gold,
    streaks,
  });

  // 2. 氛圍粒子（阿布達比加冕時轉為璀璨金塵）
  const pTheme = mood.gold > 0.35
    ? { ...theme, accent: PALETTE.gold, text: '#FDE68A' }
    : theme;
  drawAmbientParticles(ctx, width, height, particles, t, {
    theme: pTheme,
    alpha: mood.gold > 0.35 ? 0.58 : 0.26,
  });

  // 3. 套用細微電影運鏡與碰撞震動
  ctx.save();
  const zoomPulse = scene.id === '09-abu-dhabi-finale' && scene.localTime >= 6.55
    ? lerp(1.015, 1.0, ease.outCubic(clamp((scene.localTime - 6.55) / 4.5)))
    : 1.0;
  applyCamera(ctx, width, height, { zoom: zoomPulse, panX: sx, panY: sy });
  ctx.globalAlpha = scene.envelope;

  const lt = scene.localTime;

  /* ==================== ACT 1: 五盞起跑紅燈熄滅 (0.0 – 7.5s) ==================== */
  if (scene.id === '01-lights-out') {
    drawStartingGantry(ctx, width, height, safe, lt, {
      theme,
      trioAsset: imgs['abu-dhabi-trio'],
    });
  }

  /* ==================== ACT 2: 開季拉鋸與 Piastri 登頂 (7.5 – 17.0s) ==================== */
  else if (scene.id === '02-early-duel') {
    // R01 (0s) → R05 沙烏地登頂 (4.4s) → R08 摩納哥 NOR -3 (8.8s)
    const rFloat = lt < 4.4
      ? lerp(1, 5, ease.inOutCubic(lt / 4.4))
      : lt < 6.0
        ? 5.0 // 短停展示 PIA 刺破上界 0 登頂！
        : lerp(5, 8, ease.inOutCubic(clamp((lt - 6.0) / 3.0)));
    const sample = sampleStandings(standings, rFloat);

    drawTopSeasonHud(ctx, safe, sample, {
      highlightCode: rFloat >= 4.8 ? 'PIA' : 'NOR',
    });

    // 開季前段無照片，讓上界分差圖擴展至 760px 高大舞台！
    drawLeaderCeilingChart(ctx, safe.x, 318, safe.width, 760, standings, {
      roundFloat: rFloat,
      minGapFloor: -38,
      minVisibleRound: 1,
      maxVisibleRound: 10,
      milestoneRounds: [
        { round: 1, label: 'AUS 雨戰', color: DRIVERS.NOR.color },
        { round: 3, label: 'JPN -1', color: DRIVERS.VER.color },
        { round: 5, label: 'SAU PIA 登頂', color: DRIVERS.PIA.color },
        { round: 8, label: 'MCO -3', color: DRIVERS.NOR.color },
      ],
    });

    // 下方高質感 Telemetry 賽段戰報卡（y = 1102..1508）
    const isPhase2 = lt >= 4.2;
    const isPhase3 = lt >= 7.0;
    const cardCfg = isPhase3
      ? {
          badge: 'R06–R08 · 緊咬不放',
          badgeColor: DRIVERS.NOR.color,
          accentColor: DRIVERS.NOR.color,
          headline: '摩納哥首勝：Norris 逼回上界 -3 分',
          body: 'Piastri 站穩榜首後，Norris 靠生涯首座摩納哥分站冠軍緊咬至僅差 **3 分**；衛冕冠軍 Verstappen 則在後方虎視眈眈（-25）。',
          statPills: [
            { text: 'PIA 161 (榜首)', color: DRIVERS.PIA.color },
            { text: 'NOR 158 (-3)', color: DRIVERS.NOR.color },
            { text: 'VER 136 (-25)', color: DRIVERS.VER.color },
          ],
          rev: clamp((lt - 7.0) / 0.55),
        }
      : isPhase2
        ? {
            badge: 'R05 沙烏地 · 榜首易主',
            badgeColor: DRIVERS.PIA.color,
            accentColor: DRIVERS.PIA.color,
            headline: 'Piastri 連勝登頂：開啟 15 站統治',
            body: '從澳洲滑出草皮落後 **-23 分**谷底反彈，巴林與沙烏地連奪二連勝，一舉刺破上界奪下積分榜首！',
            statPills: [
              { text: 'PIA 99 (新榜首)', color: DRIVERS.PIA.color },
              { text: 'NOR 89 (-10)', color: DRIVERS.NOR.color },
              { text: 'VER 87 (-12)', color: DRIVERS.VER.color },
            ],
            rev: clamp((lt - 4.2) / 0.55),
          }
        : {
            badge: 'R01–R03 · 澳洲雨戰揭幕',
            badgeColor: DRIVERS.NOR.color,
            accentColor: DRIVERS.NOR.color,
            headline: 'Norris 雨戰破冰，鈴鹿遭 Max 追至 1 分',
            body: 'Norris 墨爾本奪勝終結 Verstappen 連霸榜首紀錄；但 Max 旋即在鈴鹿豪取四連勝，差距瞬間壓縮到只剩 **-1 分**！',
            statPills: [
              { text: 'R01 NOR 勝 (+25)', color: DRIVERS.NOR.color },
              { text: 'R03 VER 追至 -1', color: DRIVERS.VER.color },
              { text: 'PIA 澳洲僅 P9', color: DRIVERS.PIA.color },
            ],
            rev: clamp(lt / 0.55),
          };

    drawEventSpotlightCard(ctx, safe.x, 1102, safe.width, 404, {
      theme,
      layout: 'telemetry-only',
      badge: cardCfg.badge,
      badgeColor: cardCfg.badgeColor,
      accentColor: cardCfg.accentColor,
      headline: cardCfg.headline,
      body: cardCfg.body,
      statPills: cardCfg.statPills,
      revealProgress: cardCfg.rev,
    });
  }

  /* ==================== ACT 3: 加拿大木瓜內戰碰撞 (17.0 – 30.0s) ==================== */
  else if (scene.id === '03-papaya-clash') {
    // R08→R10 (0..2.5s), 停頓展示加拿大碰撞 (2.5..8.0s), R10→R14 夏休前 (8.0..12.6s)
    const rFloat = lt < 2.5
      ? lerp(8, 10, ease.inOutCubic(lt / 2.5))
      : lt < 8.0
        ? 10.0
        : lerp(10, 14, ease.inOutCubic(clamp((lt - 8.0) / 4.4)));
    const floorVal = lt < 7.8
      ? lerp(-38, -58, ease.outCubic(clamp(lt / 3.0)))
      : lerp(-58, -104, ease.inOutCubic(clamp((lt - 7.8) / 4.4)));
    const sample = sampleStandings(standings, rFloat);

    drawTopSeasonHud(ctx, safe, sample, {
      highlightCode: lt < 8.2 ? 'NOR' : 'VER',
      dsqAlert: lt >= 2.5 && lt <= 7.5,
    });

    drawLeaderCeilingChart(ctx, safe.x, 318, safe.width, 512, standings, {
      roundFloat: rFloat,
      minGapFloor: floorVal,
      minVisibleRound: 1,
      maxVisibleRound: 15,
      milestoneRounds: [
        { round: 5,  label: 'SAU 登頂', color: DRIVERS.PIA.color },
        { round: 10, label: 'CAN 內戰撞車', color: PALETTE.f1Red },
        { round: 12, label: 'GBR 主場勝', color: DRIVERS.NOR.color },
        { round: 14, label: 'HUN -97', color: DRIVERS.VER.color },
      ],
    });

    // 加拿大內戰實景圖貫穿（前段聚焦碰撞瞬間，後段文字轉進奧地利/銀石/夏休前 VER -97）
    const isPostCanada = lt >= 8.4;
    drawEventSpotlightCard(ctx, safe.x, 852, safe.width, 658, {
      theme,
      imageAsset: imgs['canada-clash'],
      layout: 'hero-photo',
      badge: isPostCanada ? 'R11–R14 · 夏休前分化' : 'R10 加拿大 · LAP 67 隊友內戰',
      accentColor: isPostCanada ? DRIVERS.VER.color : PALETTE.f1Red,
      headline: isPostCanada
        ? '銀石止血追至 -8，紅牛卻墜近百分谷底'
        : '蒙特婁直道驚魂：Norris 追撞隊友退賽',
      body: isPostCanada
        ? 'Norris 迅速回神奪奧地利、英國主場與匈牙利三勝咬住 **-9 分**；Verstappen 奧地利首圈退賽，夏休前落後高達 **-97 分**！'
        : '第 67 圈爭搶第 4 名，Norris 在大直道誤判追尾 Piastri 撞牆退賽（0 分）——Piastri 順利帶回第 4，領先拉開至 **22 分**！',
      statPills: isPostCanada
        ? [
            { text: 'R12 NOR 銀石首勝', color: DRIVERS.NOR.color },
            { text: '賽後 Horner 離隊', color: PALETTE.amber },
            { text: 'VER 墜至 -97', color: PALETTE.danger },
          ]
        : [
            { text: 'NOR DNF (0 分)', color: PALETTE.f1Red },
            { text: 'PIA 領先 +22', color: DRIVERS.PIA.color },
            { text: 'VER 落後 -43', color: DRIVERS.VER.color },
          ],
      progress: clamp((lt - 1.4) / 11.0),
      revealProgress: clamp((lt - 0.5) / 0.8),
      kenBurns: { zoomFrom: 1.02, zoomTo: 1.09, panX: -12, panY: 0 },
      fxMode: lt >= 2.5 && lt <= 7.8 ? 'clash' : 'none',
    });
  }

  /* ==================== ACT 4: 荷蘭分水嶺・-104 分絕壁 (30.0 – 44.0s) ==================== */
  else if (scene.id === '04-zandvoort-abyss') {
    // R14 → R15 (0..2.0s)，接著深度定格荷蘭分水嶺！
    const rFloat = lerp(14, 15, ease.outExpo(clamp(lt / 2.0)));
    const floorVal = lerp(-104, -114, ease.outCubic(clamp(lt / 2.2)));
    const sample = sampleStandings(standings, rFloat);

    drawTopSeasonHud(ctx, safe, sample, {
      highlightCode: 'PIA',
      dsqAlert: lt >= 2.0 && lt <= 10.5,
    });

    drawLeaderCeilingChart(ctx, safe.x, 318, safe.width, 512, standings, {
      roundFloat: rFloat,
      minGapFloor: floorVal,
      minVisibleRound: 1,
      maxVisibleRound: 16,
      abyssHighlight: ease.outCubic(clamp((lt - 1.2) / 2.4)),
      milestoneRounds: [
        { round: 10, label: 'CAN', color: PALETTE.textMute },
        { round: 15, label: 'NLD -104 絕壁', color: PALETTE.f1Red },
      ],
    });

    // 荷蘭分水嶺專屬雙欄卡：左方銳利播報框（norris-dnf 242px 絕不糊化！）＋右方 -104 絕壁巨型儀表
    drawEventSpotlightCard(ctx, safe.x, 852, safe.width, 658, {
      theme,
      imageAsset: imgs['zandvoort-dnf'],
      layout: 'zandvoort-split',
      accentColor: PALETTE.danger,
      headline: lt > 10.2 ? '所有人都以為懸念結束——直到引擎再次轟鳴' : 'R15 荷蘭贊德沃特：賽季最大分水嶺',
      body: lt > 10.2
        ? 'Piastri 坐擁 **34 分**領先隊友、**104 分**領先衛冕冠軍的銅牆鐵壁；但最後 9 站，F1 歷史上最瘋狂的逆襲即將引爆！'
        : '第 65 圈 Norris 賽車突發底盤漏油冒煙含恨退賽（**-34 分**）；Piastri 摘下生涯首座大滿貫，Verstappen 雖獲 P2 卻墜入 **-104 分**深淵！',
      statPills: [
        { text: 'PIA 309 大滿貫', color: DRIVERS.PIA.color },
        { text: 'NOR 漏油退賽 -34', color: DRIVERS.NOR.color },
        { text: 'VER 落後 -104', color: PALETTE.danger },
      ],
      progress: clamp((lt - 1.2) / 11.5),
      revealProgress: clamp((lt - 0.3) / 0.8),
    });
  }

  /* ==================== ACT 5: 蒙札／巴庫／奧斯汀・王者反撲 (44.0 – 58.5s) ==================== */
  else if (scene.id === '05-red-bull-awakens') {
    // R15→R17 巴庫 (0..3.0s), 停頓聚焦巴庫撞牆 (3.0..8.2s), R17→R19 奧斯汀雙麥全滅 (8.2..13.0s)
    const rFloat = lt < 3.0
      ? lerp(15, 17, ease.inOutCubic(lt / 3.0))
      : lt < 8.2
        ? 17.0
        : lerp(17, 19, ease.inOutCubic(clamp((lt - 8.2) / 4.2)));
    const sample = sampleStandings(standings, rFloat);

    drawTopSeasonHud(ctx, safe, sample, {
      highlightCode: 'VER',
      dsqAlert: lt >= 3.0 && lt <= 7.8,
    });

    drawLeaderCeilingChart(ctx, safe.x, 318, safe.width, 512, standings, {
      roundFloat: rFloat,
      minGapFloor: -114,
      minVisibleRound: 1,
      maxVisibleRound: 20,
      abyssHighlight: lerp(0.75, 0.25, clamp(lt / 12.0)),
      milestoneRounds: [
        { round: 15, label: 'NLD -104', color: PALETTE.textMute },
        { round: 17, label: 'AZE PIA DNF', color: PALETTE.f1Red },
        { round: 19, label: 'USA 衝刺全滅', color: DRIVERS.VER.color },
      ],
    });

    const isAustin = lt >= 8.6;
    drawEventSpotlightCard(ctx, safe.x, 852, safe.width, 658, {
      theme,
      imageAsset: imgs['baku-crash'],
      layout: 'hero-photo',
      badge: isAustin ? 'R18 新加坡 → R19 美國奧斯汀' : 'R16 蒙札 → R17 亞塞拜然巴庫',
      accentColor: isAustin ? DRIVERS.VER.color : PALETTE.f1Red,
      headline: isAustin
        ? '奧斯汀衝刺賽雙麥全滅！紅牛 4 站狂追 64 分'
        : '巴庫惡夢週末：Piastri 排位與首圈雙雙撞牆',
      body: isAustin
        ? '新加坡麥拉倫提前 6 站衛冕車隊冠；旋即奧斯汀衝刺第 1 彎**雙麥拉倫齊遭淘汰**！Verstappen 衝刺＋正賽掃 33 分，從 -104 殺到 **-40**！'
        : 'Verstappen 蒙札大勝 19 秒點燃反攻；緊接著巴庫站 Piastri 排位撞牆、正賽搶跑反熄火後第 1 圈撞牆 **DNF**，連勝中的 Max 狂追 35 分！',
      statPills: isAustin
        ? [
            { text: 'VER 狂追至 -40', color: DRIVERS.VER.color },
            { text: 'NOR 逼近至 -14', color: DRIVERS.NOR.color },
            { text: 'McLaren 車隊衛冕', color: DRIVERS.PIA.color },
          ]
        : [
            { text: 'PIA 本季首退 0 分', color: PALETTE.f1Red },
            { text: 'VER 蒙札/巴庫連勝', color: DRIVERS.VER.color },
            { text: '差距 -104 → -69', color: PALETTE.gold },
          ],
      progress: clamp((lt - 1.0) / 12.0),
      revealProgress: clamp((lt - 0.3) / 0.75),
      kenBurns: { zoomFrom: 1.0, zoomTo: 1.08, panX: 0, panY: -8 },
      fxMode: isAustin ? 'none' : 'baku-wall',
    });
  }

  /* ==================== ACT 6: 墨西哥反超・巴西維修區奇蹟 (58.5 – 73.0s) ==================== */
  else if (scene.id === '06-lead-change-brazil') {
    // R19→R20 墨西哥反超 (0..2.5s), 停頓 (2.5..5.6s), R20→R21 巴西 (5.6..8.4s), 停頓聚焦巴西維修區奇蹟 (8.4..14.5s)
    const rFloat = lt < 2.5
      ? lerp(19, 20, ease.inOutCubic(lt / 2.5))
      : lt < 5.6
        ? 20.0
        : lerp(20, 21, ease.inOutCubic(clamp((lt - 5.6) / 2.8)));
    const sample = sampleStandings(standings, rFloat);

    drawTopSeasonHud(ctx, safe, sample, {
      highlightCode: lt < 6.0 ? 'NOR' : 'VER',
    });

    drawLeaderCeilingChart(ctx, safe.x, 318, safe.width, 512, standings, {
      roundFloat: rFloat,
      minGapFloor: -114,
      minVisibleRound: 1,
      maxVisibleRound: 22,
      milestoneRounds: [
        { round: 15, label: 'NLD -104', color: PALETTE.textMute },
        { round: 20, label: 'MEX NOR 反超!', color: DRIVERS.NOR.color },
        { round: 21, label: 'SAO 維修區 P3', color: DRIVERS.VER.color },
      ],
    });

    const isBrazil = lt >= 5.8;
    if (!isBrazil) {
      drawEventSpotlightCard(ctx, safe.x, 852, safe.width, 658, {
        theme,
        layout: 'telemetry-only',
        badge: 'R20 墨西哥大獎賽 · 榜首易主',
        badgeColor: DRIVERS.NOR.color,
        accentColor: DRIVERS.NOR.color,
        headline: '墨西哥狂勝 30 秒：Norris 以 1 分重奪王座',
        body: '桿位起跑領先對手整整 30 秒封王，**橘線一舉刺破上界 0**！終結 Piastri 長達 15 站的榜首統治，以 357 vs 356 驚險反超！',
        statPills: [
          { text: 'NOR 357 (新榜首)', color: DRIVERS.NOR.color },
          { text: 'PIA 356 (-1)', color: DRIVERS.PIA.color },
          { text: 'VER 321 (-36)', color: DRIVERS.VER.color },
        ],
        revealProgress: clamp(lt / 0.65),
      });

      // 墨西哥 1 分反超巨型對比儀表（y = 1178..1410）
      const mP = ease.outExpo(clamp((lt - 1.1) / 1.0));
      if (mP > 0.01) {
        const bx = safe.x + 26;
        const bw = safe.width - 52;
        const by = 1176;
        ctx.save();
        ctx.globalAlpha *= mP;
        roundRectPath(ctx, bx, by, bw, 224, 18);
        const mg = ctx.createLinearGradient(bx, by, bx + bw, by + 224);
        mg.addColorStop(0, 'rgba(46, 24, 8, 0.94)');
        mg.addColorStop(1, 'rgba(20, 22, 28, 0.94)');
        ctx.fillStyle = mg;
        ctx.fill();
        ctx.strokeStyle = withAlpha(DRIVERS.NOR.color, 0.72);
        ctx.lineWidth = 2.2;
        ctx.stroke();

        ctx.font = `800 20px ${FONT_FAMILIES.mono}`;
        ctx.fillStyle = PALETTE.gold;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'top';
        ctx.fillText('LEAD CHANGE · 終結連續 15 站榜首統治', safe.centerX, by + 20);

        ctx.font = `900 76px ${FONT_FAMILIES.mono}`;
        ctx.fillStyle = DRIVERS.NOR.color;
        ctx.textAlign = 'right';
        ctx.fillText('357', safe.centerX - 64, by + 64);

        ctx.font = `800 32px ${FONT_FAMILIES.mono}`;
        ctx.fillStyle = PALETTE.gold;
        ctx.textAlign = 'center';
        ctx.fillText('+1', safe.centerX, by + 88);

        ctx.font = `900 76px ${FONT_FAMILIES.mono}`;
        ctx.fillStyle = DRIVERS.PIA.color;
        ctx.textAlign = 'left';
        ctx.fillText('356', safe.centerX + 64, by + 64);

        ctx.font = `700 22px ${FONT_FAMILIES.sans}`;
        ctx.fillStyle = PALETTE.textMid;
        ctx.textAlign = 'center';
        ctx.fillText('NOR 領先 30 秒大勝重登王座　｜　VER 持續追擊 (-36)', safe.centerX, by + 170);
        ctx.restore();
      }
    } else {
      const bt = lt - 5.8;
      drawEventSpotlightCard(ctx, safe.x, 852, safe.width, 658, {
        theme,
        imageAsset: imgs['brazil-charge'],
        layout: 'hero-photo',
        badge: 'R21 聖保羅 · 維修區奇蹟',
        accentColor: DRIVERS.VER.color,
        headline: '巴西 Q1 爆冷出局？Verstappen 從維修區殺上 P3！',
        body: 'Norris 聖保羅衝刺＋正賽雙冠拉開 +24 分（Piastri 衝刺撞車）；排位失利的 Verstappen **自維修區起跑一路超車狂奪頒獎台**，硬生生留住火種！',
        statPills: [
          { text: 'NOR 390 (+24)', color: DRIVERS.NOR.color },
          { text: 'VER PIT → P3!', color: DRIVERS.VER.color },
          { text: 'PIA 落後 -24', color: DRIVERS.PIA.color },
        ],
        progress: clamp(bt / 8.5),
        revealProgress: clamp(bt / 0.65),
        kenBurns: { zoomFrom: 1.02, zoomTo: 1.10, panX: -14, panY: 0 },
        fxMode: 'speed-surge',
      });
    }
  }

  /* ==================== ACT 7: 賭城雙車失格・卡達策略失算 (73.0 – 87.5s) ==================== */
  else if (scene.id === '07-vegas-qatar-shock') {
    // 視窗放大至 R14 → R24（從荷蘭絕壁起算，讓 -104 → -24 → -12 的垂直火箭反撲充滿張力！）
    // R21→R22 (0..2.4s), 停頓砸落 DOUBLE DSQ (2.4..8.4s), R22→R23 卡達策略失誤 (8.4..14.5s)
    const rFloat = lt < 2.4
      ? lerp(21, 22, ease.inOutCubic(lt / 2.4))
      : lt < 8.4
        ? 22.0
        : lerp(22, 23, ease.inOutCubic(clamp((lt - 8.4) / 2.8)));
    // 卡達站時平滑收緊縱軸至 -64，放大 -24 → -12 的貼身絞殺感！
    const floorVal = lt < 8.4
      ? -114
      : lerp(-114, -64, ease.inOutCubic(clamp((lt - 8.4) / 3.2)));
    const sample = sampleStandings(standings, rFloat);

    const isQatar = lt >= 8.4;
    const dsqStampP = clamp((lt - 2.35) / 0.55);

    drawTopSeasonHud(ctx, safe, sample, {
      highlightCode: 'VER',
      dsqAlert: !isQatar && lt >= 2.2,
    });

    drawLeaderCeilingChart(ctx, safe.x, 318, safe.width, 512, standings, {
      roundFloat: rFloat,
      minGapFloor: floorVal,
      minVisibleRound: 14,
      maxVisibleRound: 24,
      vegasDsqEffect: !isQatar ? clamp((lt - 1.5) / 5.5) : 0,
      milestoneRounds: [
        { round: 15, label: 'NLD -104', color: PALETTE.textMute },
        { round: 20, label: 'MEX 易主', color: DRIVERS.NOR.color },
        { round: 22, label: 'LAS 雙 DSQ!', color: PALETTE.f1Red },
        { round: 23, label: 'QAT -12!', color: DRIVERS.VER.color },
      ],
    });

    if (!isQatar) {
      drawEventSpotlightCard(ctx, safe.x, 852, safe.width, 658, {
        theme,
        imageAsset: imgs['vegas-dsq'],
        layout: 'hero-photo',
        badge: 'R22 拉斯維加斯 · FIA 技術違規裁決',
        accentColor: PALETTE.f1Red,
        headline: '核彈級反轉：雙麥拉倫底板違規雙雙 DSQ！',
        body: 'Verstappen 奪冠；原居 P2、P4 的 Norris 與 Piastri 賽後遭檢出底板磨耗低於 **9mm** 雙雙取消資格，分數一夕蒸發，Max 瞬間追平 Piastri！',
        statPills: [
          { text: 'NOR / PIA 雙 0 分', color: PALETTE.f1Red },
          { text: 'VER 追平 PIA 366', color: DRIVERS.VER.color },
          { text: '雙雙落後 -24', color: PALETTE.gold },
        ],
        progress: clamp(lt / 8.4),
        revealProgress: clamp(lt / 0.65),
        kenBurns: { zoomFrom: 1.0, zoomTo: 1.09, panX: 10, panY: 0 },
        fxMode: 'vegas-dsq',
        stampText: 'DOUBLE DSQ',
        stampProgress: dsqStampP,
      });
    } else {
      // 卡達安全車策略失誤（清晰高對比戰報卡，呈現三線全面逼近上界！）
      const qt = lt - 8.4;
      drawEventSpotlightCard(ctx, safe.x, 852, safe.width, 658, {
        theme,
        layout: 'telemetry-only',
        badge: 'R23 卡達 · LAP 7 SAFETY CAR BLUNDER',
        badgeColor: PALETTE.amber,
        accentColor: DRIVERS.VER.color,
        headline: '卡達致命策略失算！Max 殺到只剩 -12 分',
        body: '第 7 圈安全車出動，全場進站執行強制兩停，唯有 **McLaren 選擇留在場上**！補停後痛失優勢，Verstappen 摘下生涯第 **70 勝**反超 Piastri 升至第 2，把三強全數拖進最終戰！',
        statPills: [
          { text: 'NOR 408 (榜首 0)', color: DRIVERS.NOR.color },
          { text: 'VER 396 (-12!)', color: DRIVERS.VER.color },
          { text: 'PIA 392 (-16)', color: DRIVERS.PIA.color },
        ],
        revealProgress: clamp(qt / 0.65),
      });

      // 卡達卡中段補上「-104 → -12 奇蹟軌跡視覺進度條」，讓這張無圖卡一樣震撼吸睛！
      const barP = ease.outExpo(clamp((qt - 0.5) / 1.4));
      if (barP > 0.01) {
        const bx = safe.x + 28;
        const bw = safe.width - 56;
        const by = 1196;
        ctx.save();
        ctx.globalAlpha *= barP;
        roundRectPath(ctx, bx, by, bw, 206, 16);
        ctx.fillStyle = 'rgba(12, 20, 36, 0.92)';
        ctx.fill();
        ctx.strokeStyle = withAlpha(DRIVERS.VER.color, 0.65);
        ctx.lineWidth = 2;
        ctx.stroke();

        ctx.font = `800 21px ${FONT_FAMILIES.mono}`;
        ctx.fillStyle = DRIVERS.VER.color;
        ctx.textAlign = 'left';
        ctx.textBaseline = 'top';
        ctx.fillText('VERSTAPPEN 8 站奇蹟追擊進度（NLD → QAT）', bx + 22, by + 20);

        const steps = [
          { gp: 'NLD', gap: '-104' },
          { gp: 'AZE', gap: '-69' },
          { gp: 'USA', gap: '-40' },
          { gp: 'LAS', gap: '-24' },
          { gp: 'QAT', gap: '-12' },
        ];
        const colW = (bw - 44) / steps.length;
        steps.forEach((st, idx) => {
          const sxPos = bx + 22 + idx * colW + colW / 2;
          const isLast = idx === steps.length - 1;
          ctx.font = `900 ${isLast ? 38 : 30}px ${FONT_FAMILIES.mono}`;
          ctx.fillStyle = isLast ? PALETTE.gold : idx === 0 ? PALETTE.danger : DRIVERS.VER.color;
          ctx.textAlign = 'center';
          ctx.fillText(st.gap, sxPos, by + 76);

          ctx.font = `700 19px ${FONT_FAMILIES.mono}`;
          ctx.fillStyle = PALETTE.textMute;
          ctx.fillText(st.gp, sxPos, by + 132);

          if (idx < steps.length - 1) {
            ctx.font = `800 24px ${FONT_FAMILIES.mono}`;
            ctx.fillStyle = 'rgba(255,255,255,0.32)';
            ctx.fillText('→', sxPos + colW / 2, by + 84);
          }
        });
        ctx.restore();
      }
    }
  }

  /* ==================== ACT 8: 阿布達比戰前形勢簡報 (87.5 – 102.0s) ==================== */
  else if (scene.id === '08-abu-dhabi-briefing') {
    drawAbuDhabiBriefingBoard(ctx, safe, lt, {
      theme,
      trioAsset: imgs['abu-dhabi-trio'],
    });
  }

  /* ==================== ACT 9: 阿布達比終戰與 2 分加冕 (102.0 – 116.4s) ==================== */
  else if (scene.id === '09-abu-dhabi-finale') {
    drawAbuDhabiRaceAndCrown(ctx, width, height, safe, lt, {
      theme,
      trioAsset: imgs['abu-dhabi-trio'],
    });
  }

  ctx.restore();
}
