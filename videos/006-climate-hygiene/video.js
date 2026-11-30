/**
 * 006-climate-hygiene — 氣候、環境與人類的清潔習慣（16:9 · 274.0s · editorial-warm · yunxi + atelier-breeze）
 * 全片 7 幕完整畫面、實景卡與實證動態圖表（charts-gfx.js + scenes-part1.js + scenes-part2.js）：
 *  - 第 1 幕 01-hook (0.00–39.16s)：2014 Euromonitor 同口徑主圖＋三地實景卡＋四大驅動因子
 *  - 第 2 幕 02-skin-physics (39.16–71.26s)：CDC 高濕蒸發受阻 vs. AAD 乾燥脫屑與過度搓洗剖面
 *  - 第 3 幕 03-global-data (71.26–145.89s)：定位圖＋美英 YouGov＋巴西缺水危機＋花王雙欄與 CSV 總表
 *  - 第 4 幕 04-indoor-care (145.89–194.51s)：冷氣進出除濕（ASHRAE）＋台灣冬季濕冷＋Harvard Health／AAD 三步驟照護
 *  - 第 5 幕 05-toilet-context (194.51–223.88s)：極寒戶外水源設施限制＋蘇格蘭惠特霍恩早中世紀苔蘚片考古檔案
 *  - 第 6 幕 06-perianal-care (223.88–248.17s)：肛周兩種局部刺激臨床機制（消化酶殘留 vs. 反覆用力擦拭／刺激產品）
 *  - 第 7 幕 07-takeaway (248.17–274.00s)：日常三原則收束（彈性沐浴保濕、溫水輕柔拍乾、CDC 肥皂流水洗手）
 */

import {
  applyCamera,
  clamp,
  createPRNG,
  createTimeline,
  lerp,
} from '../../engine/core.js';
import { drawThemeBackground, getTheme, withAlpha } from '../../engine/themes.js';
import {
  drawAmbientParticles,
  getSafeArea,
} from '../../engine/components.js';
import {
  renderScene01Hook,
  renderScene02SkinPhysics,
  renderScene03GlobalData,
} from './scenes-part1.js';
import {
  renderScene04IndoorCare,
  renderScene05ToiletContext,
  renderScene06PerianalCare,
  renderScene07Takeaway,
} from './scenes-part2.js';

/** 依 scripts/tts.py 真實 yunxi (+5%) 人聲時間碼鎖定之 7 幕章節切點 */
export const chapters = [
  { id: '01-hook', title: '三地淋浴頻率真實對比', start: 0.0, end: 39.16 },
  { id: '02-skin-physics', title: '溫濕度與皮膚感受機制', start: 39.16, end: 71.26 },
  { id: '03-global-data', title: '跨國調查、用水條件與冬夏切換', start: 71.26, end: 145.89 },
  { id: '04-indoor-care', title: '冷氣進出、台灣季節與皮膚照護', start: 145.89, end: 194.51 },
  { id: '05-toilet-context', title: '環境設施限制與考古檔案', start: 194.51, end: 223.88 },
  { id: '06-perianal-care', title: '臨床皮膚機制：殘留與反覆摩擦', start: 223.88, end: 248.17 },
  { id: '07-takeaway', title: '日常三原則：沐浴、如廁與洗手', start: 248.17, end: 274.0 },
];

/** 全片 7 幕精準對拍音效點（對齊每幕轉場、數據揭曉、圖卡切換與原則收束） */
export const audioCues = [
  // 第 1 幕：三地實景進場、同口徑數據揭曉、轉入四大驅動因子
  { at: 0.12, sfx: 'rise', gain: 0.30 },
  { at: 7.55, sfx: 'slide', gain: 0.24, pitch: 0.98 },
  { at: 11.2, sfx: 'pop', gain: 0.26, pitch: 0.96 },
  { at: 15.9, sfx: 'pop', gain: 0.26, pitch: 1.05 },
  { at: 18.2, sfx: 'pop', gain: 0.26, pitch: 1.14 },
  { at: 20.95, sfx: 'whoosh', gain: 0.30, pitch: 1.04 },
  { at: 26.2, sfx: 'pop', gain: 0.24, pitch: 0.96 },
  { at: 27.6, sfx: 'pop', gain: 0.24, pitch: 1.04 },
  { at: 31.3, sfx: 'pop', gain: 0.24, pitch: 1.12 },
  { at: 33.4, sfx: 'chime', gain: 0.26, pitch: 1.08 },

  // 第 2 幕：排汗散熱 → 高濕受阻 → 空氣乾燥 → 過度刺激提醒
  { at: 39.16, sfx: 'whoosh', gain: 0.34 },
  { at: 43.2, sfx: 'pop', gain: 0.24, pitch: 0.98 },
  { at: 48.25, sfx: 'notify', gain: 0.26, pitch: 0.92 },
  { at: 56.3, sfx: 'slide', gain: 0.28, pitch: 1.06 },
  { at: 62.9, sfx: 'notify', gain: 0.26, pitch: 0.96 },
  { at: 64.1, sfx: 'tick', gain: 0.20, pitch: 1.04 },
  { at: 64.9, sfx: 'tick', gain: 0.20, pitch: 1.12 },

  // 第 3 幕：美國 YouGov → 英國 YouGov → 巴西缺水危機 → 日本花王與 CSV 總覽
  { at: 71.26, sfx: 'whoosh', gain: 0.34 },
  { at: 78.15, sfx: 'chime', gain: 0.26, pitch: 1.0 },
  { at: 86.7, sfx: 'pop', gain: 0.26, pitch: 1.1 },
  { at: 91.95, sfx: 'slide', gain: 0.28, pitch: 1.02 },
  { at: 100.25, sfx: 'tick', gain: 0.24, pitch: 1.06 },
  { at: 103.6, sfx: 'pop', gain: 0.24, pitch: 1.14 },
  { at: 109.4, sfx: 'slide', gain: 0.28, pitch: 0.96 },
  { at: 115.0, sfx: 'notify', gain: 0.26, pitch: 0.94 },
  { at: 123.5, sfx: 'tick', gain: 0.24, pitch: 0.98 },
  { at: 129.3, sfx: 'slide', gain: 0.28, pitch: 1.08 },
  { at: 131.2, sfx: 'pop', gain: 0.26, pitch: 1.02 },
  { at: 138.8, sfx: 'chime', gain: 0.28, pitch: 1.14 },

  // 第 4 幕：冷氣進出 → 台灣冬季迎風面 → 哈佛頻率原則 → AAD 三步驟照護
  { at: 145.89, sfx: 'whoosh', gain: 0.34 },
  { at: 153.5, sfx: 'slide', gain: 0.26, pitch: 1.04 },
  { at: 161.9, sfx: 'pop', gain: 0.26, pitch: 0.98 },
  { at: 169.35, sfx: 'whoosh', gain: 0.30, pitch: 1.04 },
  { at: 177.15, sfx: 'tick', gain: 0.22, pitch: 1.06 },
  { at: 180.5, sfx: 'chime', gain: 0.26, pitch: 1.02 },
  { at: 186.25, sfx: 'pop', gain: 0.24, pitch: 1.08 },
  { at: 190.25, sfx: 'pop', gain: 0.26, pitch: 1.14 },

  // 第 5 幕：極寒戶外水源設施限制 → 蘇格蘭惠特霍恩早中世紀苔蘚片考古檔案
  { at: 194.51, sfx: 'whoosh', gain: 0.34 },
  { at: 201.45, sfx: 'tick', gain: 0.22, pitch: 0.96 },
  { at: 204.45, sfx: 'tick', gain: 0.22, pitch: 1.02 },
  { at: 209.65, sfx: 'slide', gain: 0.28, pitch: 1.04 },
  { at: 216.2, sfx: 'chime', gain: 0.26, pitch: 1.08 },

  // 第 6 幕：肛周兩種局部刺激對照 → 臨床平衡照護重點
  { at: 223.88, sfx: 'whoosh', gain: 0.34 },
  { at: 231.4, sfx: 'notify', gain: 0.26, pitch: 0.95 },
  { at: 239.9, sfx: 'notify', gain: 0.26, pitch: 1.04 },
  { at: 243.65, sfx: 'pop', gain: 0.24, pitch: 1.1 },

  // 第 7 幕：三大日常清潔原則收束與片尾亮點
  { at: 248.17, sfx: 'whoosh', gain: 0.34 },
  { at: 248.55, sfx: 'pop', gain: 0.24, pitch: 0.98 },
  { at: 257.2, sfx: 'pop', gain: 0.24, pitch: 1.06 },
  { at: 265.2, sfx: 'chime', gain: 0.28, pitch: 1.12 },
  { at: 272.6, sfx: 'sparkle', gain: 0.32, pitch: 1.04 },
];

export function setup(env) {
  const rng = createPRNG(20261130);
  return {
    theme: getTheme(env.meta.theme || 'editorial-warm'),
    timeline: createTimeline(chapters),
    csvData: env.assets?.getData('climateBathing') || { headers: [], rows: [], records: [] },
    particles: Array.from({ length: 30 }, () => ({
      x: rng(),
      y: rng(),
      r: 1.3 + rng() * 2.0,
      vx: (rng() - 0.5) * 0.007,
      vy: -0.0025 - rng() * 0.005,
      freq: 0.45 + rng() * 0.9,
      phase: rng() * Math.PI * 2,
      alpha: 0.14 + rng() * 0.20,
      accent: rng() > 0.72,
    })),
  };
}

export function render(ctx, t, env, state) {
  const { width, height, duration } = env;
  const { theme, timeline, particles } = state;
  const safe = getSafeArea(width, height);
  state.safe = safe;
  const scene = timeline.getState(t, t < 1.0 ? 0 : 0.36, 0.36);

  drawThemeBackground(ctx, width, height, theme, t);
  drawAmbientParticles(ctx, width, height, particles, t, { theme, alpha: 0.18 });

  // 頂部進度細條
  ctx.fillStyle = withAlpha(theme.text, 0.08);
  ctx.fillRect(0, 0, width, 5);
  ctx.fillStyle = theme.accent;
  ctx.fillRect(0, 0, width * clamp(t / Math.max(0.1, duration)), 5);

  ctx.save();
  applyCamera(ctx, width, height, {
    zoom: lerp(1.0, 1.007, scene.progress),
    y: lerp(2, -2, scene.progress),
  });
  ctx.globalAlpha = scene.envelope;

  if (scene.id === '01-hook') {
    renderScene01Hook(ctx, t, scene, env, state);
  } else if (scene.id === '02-skin-physics') {
    renderScene02SkinPhysics(ctx, t, scene, env, state);
  } else if (scene.id === '03-global-data') {
    renderScene03GlobalData(ctx, t, scene, env, state);
  } else if (scene.id === '04-indoor-care') {
    renderScene04IndoorCare(ctx, t, scene, env, state);
  } else if (scene.id === '05-toilet-context') {
    renderScene05ToiletContext(ctx, t, scene, env, state);
  } else if (scene.id === '06-perianal-care') {
    renderScene06PerianalCare(ctx, t, scene, env, state);
  } else {
    renderScene07Takeaway(ctx, t, scene, env, state);
  }

  ctx.restore();
}
