/**
 * 《格律與光｜Grid & Light》— CodeReel Studio Edition 011
 * 純 Canvas 2D、60fps、15.00 秒（900 格 / 120 BPM · 30 拍）決定性動態美學 Showreel。
 * 零外部圖片依賴：棉紙纖維紋理、光學磨砂玻璃、瑞士 12 欄網格、彈性便當格微互動、
 * 數學貝茲切線軌跡與斜切亮暗雙世界掃描，全部由程式碼即時算圖。
 */

import { clamp, ease, invLerp } from '../../engine/core.js';
import { buildGrainPattern } from './materials.js?v=d97c1865f16a';
import {
  renderAct1Grid,
  renderAct2Bento,
  renderAct3Bezier,
  renderAct4Split,
  renderAct5Finale,
} from './scenes.js?v=d97c1865f16a';

export const chapters = [
  { id: 'grid', title: '格線初啟', start: 0.0, end: 3.0 },
  { id: 'bento', title: '彈性版式', start: 3.0, end: 6.5 },
  { id: 'bezier', title: '貝茲運動', start: 6.5, end: 9.5 },
  { id: 'optics', title: '光暗對映', start: 9.5, end: 12.5 },
  { id: 'finale', title: '留白落款', start: 12.5, end: 15.0 },
];

/** 精準鎖定 120 BPM 節拍與微互動事件的程式合成音效打點 */
export const audioCues = [
  // Act 01：格線展開與套色標題落定
  { at: 0.05, sfx: 'rise', gain: 0.28 },
  { at: 0.44, sfx: 'impact', gain: 0.26, pitch: 1.05 },
  { at: 0.96, sfx: 'slide', gain: 0.22, pitch: 1.12 },
  { at: 2.50, sfx: 'whoosh', gain: 0.30, pitch: 1.08 },

  // Act 02：彈性便當格與三次模擬游標點擊
  { at: 3.00, sfx: 'pop', gain: 0.24, pitch: 0.92 },
  { at: 3.14, sfx: 'pop', gain: 0.22, pitch: 1.04 },
  { at: 3.28, sfx: 'pop', gain: 0.20, pitch: 1.16 },
  { at: 4.00, sfx: 'tick', gain: 0.32, pitch: 1.18 },   // 點擊朱砂色票
  { at: 4.55, sfx: 'slide', gain: 0.26, pitch: 1.25 },  // 分頁膠囊滑動
  { at: 5.05, sfx: 'pop', gain: 0.30, pitch: 1.32 },    // 撥桿開關切換
  { at: 5.88, sfx: 'whoosh', gain: 0.28, pitch: 0.96 },

  // Act 03：貝茲曲線三段人格切換
  { at: 6.50, sfx: 'chime', gain: 0.24, pitch: 0.98 },
  { at: 7.50, sfx: 'notify', gain: 0.24, pitch: 1.08 }, // 過衝彈簧峰值
  { at: 8.50, sfx: 'slide', gain: 0.22, pitch: 0.90 },  // 絲綢曲線
  { at: 9.15, sfx: 'rise', gain: 0.30, pitch: 1.22 },   // 光刃蓄勢

  // Act 04：斜向亮暗一刀掃描高潮
  { at: 9.50, sfx: 'whoosh', gain: 0.42, pitch: 0.88 },
  { at: 10.22, sfx: 'chime', gain: 0.30, pitch: 1.15 }, // 50/50 對映定格
  { at: 11.48, sfx: 'whoosh', gain: 0.30, pitch: 0.78 },

  // Act 05：幾何徽記與餘韻落款
  { at: 12.50, sfx: 'impact', gain: 0.24, pitch: 0.82 },
  { at: 12.88, sfx: 'sparkle', gain: 0.26, pitch: 1.05 },
];

export function setup(env) {
  // 在離屏畫布預先生成決定性無縫顆粒紋理（棉紙 / 陽極碳黑）
  const off = document.createElement('canvas');
  const offCtx = off.getContext('2d');
  return {
    lightGrain: buildGrainPattern(offCtx, { size: 256, seed: 2026011, dark: false }),
    darkGrain: buildGrainPattern(offCtx, { size: 256, seed: 2026999, dark: true }),
    width: env.width,
    height: env.height,
  };
}

export function render(ctx, rawT, env, state) {
  const t = clamp(rawT, 0, env.duration || 15.0);
  const { width: w, height: h } = env;

  if (t < 3.0) {
    renderAct1Grid(ctx, w, h, t, state);
  } else if (t < 6.5) {
    renderAct2Bento(ctx, w, h, t, state);
  } else if (t < 9.5) {
    renderAct3Bezier(ctx, w, h, t, state);
  } else if (t < 12.5) {
    renderAct4Split(ctx, w, h, t, state);
  } else {
    renderAct5Finale(ctx, w, h, t, state);
  }

  // 極克制的進場亮度揭幕（第 0 幀即有豐富構圖，僅於前 0.22s 微暖漸亮）
  if (t < 0.22) {
    const u = ease.outCubic(invLerp(0.0, 0.22, t));
    ctx.save();
    ctx.fillStyle = `rgba(244, 239, 229, ${(1 - u) * 0.45})`;
    ctx.fillRect(0, 0, w, h);
    ctx.restore();
  }

  // 結尾最後 0.35s 輕柔壓暗留餘韻（保留清晰可讀徽記，不死黑）
  if (t > 14.65) {
    const u = ease.inCubic(invLerp(14.65, 15.0, t));
    ctx.save();
    ctx.fillStyle = `rgba(8, 8, 10, ${u * 0.28})`;
    ctx.fillRect(0, 0, w, h);
    ctx.restore();
  }
}
