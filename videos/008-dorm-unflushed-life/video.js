/**
 * CodeReel Studio — 008-dorm-unflushed-life
 * 《宿舍拉屎哥的一生》（16:9 · 170.5s · 60fps · yunxi 敘事動態語速 + corridor-capers 原創配樂）
 * 全片 8 幕 17 鏡高一致度 AI 連環插畫＋電影級 Canvas 運鏡與動態疊層：
 *  - 開場 JS 超大粗體字「宿舍拉屎哥」由超出畫框爆大比例縮小砸落進場（對拍第 1 句）
 *  - 第 4 幕 `s08` 亮黃門板空白粉紅紙上由 Canvas 同矩陣精準渲染中英雙語行政公告
 *  - 第 6 幕 `s11` 深夜抓包凝結推鏡與 `s13` 過往目擊微冷回憶濾鏡
 *  - 第 7 幕 `s14` 動態監視器掃描線、`CAM-04 REC` 即時時間碼與紅框目標鎖定
 *  - 第 8 幕 `s16` 同步三連敲門物理畫面微震與 `s17` 悲喜劇無奈落淚定格
 *  - 右下角全程常駐半透明 Canvas 浮水印「虛構劇情，請勿當真」
 */

import {
  clamp,
  createPRNG,
  createTimeline,
  ease,
  invLerp,
  lerp,
} from '../../engine/core.js';
import { getTheme, withAlpha } from '../../engine/themes.js';
import {
  FONT_FAMILIES,
  roundRectPath,
} from '../../engine/components.js';

/** 依 scripts/tts.py 複檢鎖定之真實時間碼（170.50s） */
export const chapters = [
  { id: '01-opening',          title: '體驗人生・四樓男宿清晨',       start: 0.00,   end: 13.39 },
  { id: '02-cross-floor',      title: '學期初怪癖・跨樓層作案',       start: 13.39,  end: 29.99 },
  { id: '03-first-stall',      title: '偏黃公廁・死盯進去第一間',     start: 29.99,  end: 43.07 },
  { id: '04-red-notice',       title: '三樓崩潰・宿管大紅紙警告',     start: 43.07,  end: 80.34 },
  { id: '05-comeback',         title: '風頭一過・捲土重來變本加厲',   start: 80.34,  end: 93.04 },
  { id: '06-midnight-witness', title: '深夜抓包・刷牙同學四目相交',   start: 93.04,  end: 129.16 },
  { id: '07-cctv-manhunt',     title: '徹底引爆・監視器鎖定四樓房號', start: 129.16, end: 146.53 },
  { id: '08-knock-tears',      title: '門外敲門・室友震驚與無奈落淚', start: 146.53, end: 170.50 },
];

/** 17 鏡連環插畫精密時間表與 Ken Burns 運鏡設計 */
const SHOTS = [
  {
    id: 's01-dorm-morning',
    start: 0.00, end: 13.39,
    zoomFrom: 1.00, zoomTo: 1.08, panXFrom: 0, panXTo: 26, panYFrom: 0, panYTo: 16,
    fade: 0.0,
  },
  {
    id: 's02-sneak-stairs',
    start: 13.39, end: 24.80,
    zoomFrom: 1.02, zoomTo: 1.09, panXFrom: -14, panXTo: 16, panYFrom: -12, panYTo: 18,
    fade: 0.45,
  },
  {
    id: 's03-leave-smug',
    start: 24.80, end: 29.99,
    zoomFrom: 1.02, zoomTo: 1.08, panXFrom: 18, panXTo: -22, panYFrom: 0, panYTo: 4,
    fade: 0.40,
  },
  {
    id: 's04-restroom-overview',
    start: 29.99, end: 37.20,
    zoomFrom: 1.00, zoomTo: 1.07, panXFrom: -12, panXTo: 8, panYFrom: 0, panYTo: 4,
    fade: 0.45,
  },
  {
    id: 's05-first-stall-throne',
    start: 37.20, end: 43.07,
    zoomFrom: 1.01, zoomTo: 1.11, panXFrom: 0, panXTo: -36, panYFrom: 0, panYTo: 12,
    fade: 0.38,
  },
  {
    id: 's06-hallway-odor',
    start: 43.07, end: 54.20,
    zoomFrom: 1.02, zoomTo: 1.09, panXFrom: 18, panXTo: -20, panYFrom: 4, panYTo: -4,
    fade: 0.45,
  },
  {
    id: 's07-blindbox-complaint',
    start: 54.20, end: 61.00,
    zoomFrom: 1.01, zoomTo: 1.08, panXFrom: -14, panXTo: 16, panYFrom: 0, panYTo: 6,
    fade: 0.36,
  },
  {
    id: 's08-red-notice-door',
    start: 61.00, end: 73.30,
    zoomFrom: 1.00, zoomTo: 1.13, panXFrom: 0, panXTo: -4, panYFrom: 0, panYTo: 18,
    fade: 0.38,
  },
  {
    id: 's09-shock-retreat',
    start: 73.30, end: 80.34,
    zoomFrom: 1.06, zoomTo: 1.01, panXFrom: 0, panXTo: 0, panYFrom: 6, panYTo: 0,
    fade: 0.25,
  },
  {
    id: 's10-comeback-smirk',
    start: 80.34, end: 93.04,
    zoomFrom: 1.00, zoomTo: 1.10, panXFrom: 10, panXTo: -32, panYFrom: 0, panYTo: 12,
    fade: 0.48,
  },
  {
    id: 's11-midnight-witness',
    start: 93.04, end: 111.90,
    zoomFrom: 1.00, zoomTo: 1.12, panXFrom: 14, panXTo: -48, panYFrom: 0, panYTo: 16,
    fade: 0.45,
  },
  {
    id: 's12-flee-stairs',
    start: 111.90, end: 117.75,
    zoomFrom: 1.02, zoomTo: 1.10, panXFrom: 16, panXTo: -18, panYFrom: 14, panYTo: -18,
    fade: 0.28,
  },
  {
    id: 's13-past-witness',
    start: 117.75, end: 129.16,
    zoomFrom: 1.03, zoomTo: 1.08, panXFrom: -14, panXTo: 18, panYFrom: 0, panYTo: 4,
    fade: 0.48,
  },
  {
    id: 's14-cctv-monitor',
    start: 129.16, end: 139.95,
    zoomFrom: 1.00, zoomTo: 1.11, panXFrom: 12, panXTo: -42, panYFrom: 0, panYTo: 8,
    fade: 0.32,
  },
  {
    id: 's15-footsteps-crowd',
    start: 139.95, end: 146.53,
    zoomFrom: 1.00, zoomTo: 1.13, panXFrom: 0, panXTo: 0, panYFrom: -6, panYTo: 14,
    fade: 0.30,
  },
  {
    id: 's16-knock-roommates',
    start: 146.53, end: 160.65,
    zoomFrom: 1.00, zoomTo: 1.09, panXFrom: -10, panXTo: 24, panYFrom: 0, panYTo: 4,
    fade: 0.25,
  },
  {
    id: 's17-helpless-tears',
    start: 160.65, end: 170.50,
    zoomFrom: 1.00, zoomTo: 1.09, panXFrom: 0, panXTo: 0, panYFrom: 0, panYTo: 14,
    fade: 0.50,
  },
];

/** 與畫面微震嚴格鎖拍的三連敲門時間點（對應 engine/audio.js door-knock） */
const KNOCK_EVENTS = [
  { at: 146.65, intensity: 1.0 },
  { at: 151.90, intensity: 0.92 },
  { at: 157.80, intensity: 0.78 },
  { at: 162.40, intensity: 0.42 },
];

/** 全片 8 幕精準對拍音效點（SFX 增益克制不蓋雲希旁白） */
export const audioCues = [
  // 第 1 幕：開頭超大字「宿舍拉屎哥」縮小砸落點題
  { at: 0.20,   sfx: 'rise',           gain: 0.28, pitch: 0.96 },
  { at: 0.96,   sfx: 'impact',         gain: 0.46, pitch: 0.92 },
  { at: 6.90,   sfx: 'slide',          gain: 0.22, pitch: 1.06 },

  // 第 2 幕：學期初怪癖・踩拖鞋溜下三樓
  { at: 13.39,  sfx: 'whoosh',         gain: 0.30, pitch: 1.02 },
  { at: 19.35,  sfx: 'footstep-sneak', gain: 0.36, pitch: 1.08 },
  { at: 24.80,  sfx: 'slide',          gain: 0.26, pitch: 1.05 },
  { at: 28.40,  sfx: 'pop',            gain: 0.28, pitch: 1.15 },

  // 第 3 幕：偏黃三樓公廁・死盯進去第一間
  { at: 29.99,  sfx: 'whoosh',         gain: 0.30, pitch: 0.98 },
  { at: 37.25,  sfx: 'chime',          gain: 0.32, pitch: 1.05 },

  // 第 4 幕：三樓聞臭崩潰 → 找宿管大哥投訴 → 門上大紅紙 → 石化卻步
  { at: 43.07,  sfx: 'whoosh',         gain: 0.30, pitch: 0.95 },
  { at: 49.40,  sfx: 'pop',            gain: 0.24, pitch: 0.85 },
  { at: 54.20,  sfx: 'slide',          gain: 0.28, pitch: 0.96 },
  { at: 58.60,  sfx: 'impact',         gain: 0.34, pitch: 1.05 },
  { at: 61.00,  sfx: 'impact',         gain: 0.42, pitch: 0.88 },
  { at: 66.85,  sfx: 'notify',         gain: 0.26, pitch: 0.96 },
  { at: 73.35,  sfx: 'tension-sting',  gain: 0.48, pitch: 1.02 },

  // 第 5 幕：風頭一過捲土重來
  { at: 80.34,  sfx: 'whoosh',         gain: 0.28, pitch: 1.04 },
  { at: 89.20,  sfx: 'pop',            gain: 0.30, pitch: 1.12 },

  // 第 6 幕：深夜推門撞見刷牙同學 → 死寂對視 → 倉皇逃跑 → 過往目擊回憶
  { at: 93.04,  sfx: 'whoosh',         gain: 0.30, pitch: 0.92 },
  { at: 99.60,  sfx: 'tension-sting',  gain: 0.46, pitch: 1.06 },
  { at: 106.05, sfx: 'tension-sting',  gain: 0.52, pitch: 0.90 },
  { at: 111.95, sfx: 'footstep-sneak', gain: 0.42, pitch: 1.24 },
  { at: 115.20, sfx: 'footstep-sneak', gain: 0.38, pitch: 1.28 },
  { at: 117.75, sfx: 'slide',          gain: 0.28, pitch: 0.88 },

  // 第 7 幕：徹底引爆 → 調閱監視器鎖定四樓房間 → 怒潮腳步逼近
  { at: 129.16, sfx: 'impact',         gain: 0.44, pitch: 0.94 },
  { at: 130.60, sfx: 'cctv-beep',      gain: 0.36, pitch: 1.00 },
  { at: 134.80, sfx: 'cctv-beep',      gain: 0.44, pitch: 1.14 },
  { at: 137.40, sfx: 'cctv-beep',      gain: 0.34, pitch: 1.22 },
  { at: 139.95, sfx: 'whoosh',         gain: 0.34, pitch: 0.88 },
  { at: 141.60, sfx: 'footstep-sneak', gain: 0.46, pitch: 0.82 },
  { at: 143.90, sfx: 'footstep-sneak', gain: 0.50, pitch: 0.86 },

  // 第 8 幕：門外急促三連敲門 → 室友齊刷刷震驚 → 呆坐原地無奈流淚
  { at: 146.65, sfx: 'door-knock',     gain: 0.62, pitch: 1.00 },
  { at: 148.55, sfx: 'tension-sting',  gain: 0.44, pitch: 0.96 },
  { at: 151.90, sfx: 'door-knock',     gain: 0.56, pitch: 1.04 },
  { at: 157.80, sfx: 'door-knock',     gain: 0.46, pitch: 0.96 },
  { at: 162.40, sfx: 'door-knock',     gain: 0.36, pitch: 0.92 },
];

export function setup(env) {
  const rng = createPRNG(8008);
  return {
    theme: getTheme(env.meta.theme || 'cinema-dark'),
    timeline: createTimeline(chapters),
    dustMotes: Array.from({ length: 34 }, () => ({
      x: rng(),
      y: rng() * 0.78,
      r: 1.4 + rng() * 2.8,
      vx: (rng() - 0.5) * 0.012,
      vy: -0.004 - rng() * 0.008,
      phase: rng() * Math.PI * 2,
      alpha: 0.18 + rng() * 0.36,
    })),
    tearGlints: Array.from({ length: 18 }, () => ({
      x: 0.36 + rng() * 0.28,
      y: 0.30 + rng() * 0.38,
      r: 1.6 + rng() * 2.4,
      speed: 0.06 + rng() * 0.09,
      phase: rng() * Math.PI * 2,
    })),
  };
}

/** 計算敲門與砸落瞬間的決定性畫面微震位移 */
function computeScreenShake(t) {
  let sx = 0;
  let sy = 0;

  // 開頭「宿舍拉屎哥」大字砸落定格微震（0.94s ~ 1.30s）
  if (t >= 0.94 && t <= 1.32) {
    const u = invLerp(0.94, 1.32, t);
    const decay = Math.pow(1 - u, 2.2);
    sx += Math.sin(u * 38) * 11 * decay;
    sy += Math.cos(u * 44) * 9 * decay;
  }

  // 第 4 幕撞見紅紙背脊發涼微顫（73.35s ~ 74.15s & 76.2s ~ 77.2s）
  if (t >= 73.35 && t <= 74.15) {
    const u = invLerp(73.35, 74.15, t);
    const decay = Math.pow(1 - u, 2.0);
    sx += Math.sin(u * 46) * 7 * decay;
    sy += Math.cos(u * 52) * 5 * decay;
  }

  // 第 8 幕每次 door-knock 三連敲（對應 0.00s / 0.21s / 0.40s）同步物理震動
  const subOffsets = [
    { off: 0.00, amp: 0.78 },
    { off: 0.21, amp: 0.95 },
    { off: 0.40, amp: 1.15 },
  ];
  for (const ev of KNOCK_EVENTS) {
    for (const sub of subOffsets) {
      const kStart = ev.at + sub.off;
      const dt = t - kStart;
      if (dt >= 0 && dt <= 0.19) {
        const u = dt / 0.19;
        const decay = Math.pow(1 - u, 2.4) * ev.intensity * sub.amp;
        sx += Math.sin(dt * 125) * 13 * decay;
        sy += Math.cos(dt * 140) * 10 * decay;
      }
    }
  }

  return { sx, sy };
}

/**
 * 將單一 16:9 場景圖滿版覆蓋繪製，並同步呼叫 onImageSpaceDraw(ctx, drawRect)
 * 確保紅紙文字或監視器追蹤框與底圖 100% 鎖定在同一組 Ken Burns 變換矩陣內！
 */
function drawFullBleedShot(ctx, imgAsset, shot, t, width, height, alpha = 1, onImageSpaceDraw = null) {
  if (!imgAsset || !imgAsset.img || alpha <= 0.002) return;
  const img = imgAsset.img;
  const iw = imgAsset.width || img.naturalWidth || img.width || 1600;
  const ih = imgAsset.height || img.naturalHeight || img.height || 900;

  const shotDur = Math.max(0.1, shot.end - shot.start);
  const p = clamp((t - shot.start) / shotDur, 0, 1);
  const easedP = ease.inOutQuad(p);

  const zoom = lerp(shot.zoomFrom ?? 1.0, shot.zoomTo ?? 1.06, easedP);
  const panX = lerp(shot.panXFrom ?? 0, shot.panXTo ?? 0, easedP);
  const panY = lerp(shot.panYFrom ?? 0, shot.panYTo ?? 0, easedP);

  // 計算 cover 滿版基礎尺寸
  const coverScale = Math.max(width / iw, height / ih);
  const drawW = iw * coverScale;
  const drawH = ih * coverScale;
  const baseX = (width - drawW) / 2;
  const baseY = (height - drawH) / 2;

  ctx.save();
  ctx.globalAlpha *= clamp(alpha);
  ctx.translate(width / 2 + panX, height / 2 + panY);
  ctx.scale(zoom, zoom);
  ctx.translate(-width / 2, -height / 2);

  ctx.drawImage(img, baseX, baseY, drawW, drawH);

  if (typeof onImageSpaceDraw === 'function') {
    onImageSpaceDraw(ctx, { x: baseX, y: baseY, w: drawW, h: drawH, progress: p });
  }

  ctx.restore();
}

/** 第 1 幕開頭點題：超大「宿舍拉屎哥」五字由超出畫框比例快速縮小砸落進場（同步第 1 句 0.35s–6.47s） */
function drawOpeningSlamTitle(ctx, width, height, t) {
  if (t < 0.28 || t > 7.05) return;

  // 進場：0.32s → 0.98s 從爆大 4.2x（超出畫框無法完全顯示）砸縮至 1.0x
  const inP = clamp(invLerp(0.32, 0.98, t));
  const scaleIn = lerp(4.25, 1.0, ease.outExpo(inP));
  // 落地後微幅呼吸穩定（0.98s → 1.24s 輕微回彈定格）
  const settleP = clamp(invLerp(0.98, 1.24, t));
  const settleBump = Math.sin(settleP * Math.PI) * 0.045 * (1 - settleP);

  // 退場：6.25s → 6.95s 優雅淡出微上浮，完整露出一大清早男宿畫面
  const outP = clamp(invLerp(6.25, 6.95, t));
  const outEase = ease.inCubic(outP);

  const alphaIn = ease.outCubic(clamp(invLerp(0.32, 0.56, t)));
  const totalAlpha = alphaIn * (1 - outEase);
  if (totalAlpha <= 0.005) return;

  const finalScale = (scaleIn + settleBump) * lerp(1.0, 0.92, outEase);
  const centerX = width * 0.50;
  const centerY = height * 0.44 - outEase * 24;

  ctx.save();

  // 柔暗光暈襯底（確保明朗清晨背景上五個大字依然極致搶眼）
  const glowAlpha = totalAlpha * 0.52;
  const rad = ctx.createRadialGradient(centerX, centerY, 40, centerX, centerY, width * 0.46);
  rad.addColorStop(0, `rgba(12, 10, 14, ${glowAlpha.toFixed(3)})`);
  rad.addColorStop(0.55, `rgba(12, 10, 14, ${(glowAlpha * 0.45).toFixed(3)})`);
  rad.addColorStop(1, 'rgba(12, 10, 14, 0)');
  ctx.fillStyle = rad;
  ctx.fillRect(0, 0, width, height);

  // 落地衝擊瞬間微光環（0.95s → 1.55s）
  if (t >= 0.95 && t <= 1.55) {
    const ringU = invLerp(0.95, 1.55, t);
    const ringAlpha = (1 - ease.outCubic(ringU)) * 0.42;
    ctx.save();
    ctx.strokeStyle = `rgba(255, 224, 130, ${ringAlpha.toFixed(3)})`;
    ctx.lineWidth = lerp(8, 1.5, ringU);
    ctx.beginPath();
    ctx.ellipse(centerX, centerY, lerp(280, 620, ease.outExpo(ringU)), lerp(72, 170, ease.outExpo(ringU)), 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  // 主體超大五字：「宿舍拉屎哥」
  ctx.globalAlpha = totalAlpha;
  ctx.translate(centerX, centerY);
  ctx.scale(finalScale, finalScale);

  const titleText = '宿舍拉屎哥';
  const fontSize = 186;
  ctx.font = `900 ${fontSize}px ${FONT_FAMILIES.display}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  // 深厚立體投影
  ctx.save();
  ctx.shadowColor = 'rgba(0, 0, 0, 0.78)';
  ctx.shadowBlur = 32;
  ctx.shadowOffsetY = 14;
  ctx.lineJoin = 'round';
  ctx.lineWidth = 22;
  ctx.strokeStyle = '#1C1410';
  ctx.strokeText(titleText, 0, 0);
  ctx.restore();

  // 漫畫白框外緣
  ctx.lineJoin = 'round';
  ctx.lineWidth = 10;
  ctx.strokeStyle = '#FFFDF7';
  ctx.strokeText(titleText, 0, 0);

  // 暖金漸層主字面（呼應三樓亮黃公廁色系！）
  const grad = ctx.createLinearGradient(0, -fontSize * 0.55, 0, fontSize * 0.55);
  grad.addColorStop(0, '#FFF6CC');
  grad.addColorStop(0.45, '#FFD95A');
  grad.addColorStop(1, '#F29F24');
  ctx.fillStyle = grad;
  ctx.fillText(titleText, 0, 0);

  // 下方極簡小標（落地後 1.05s 輕巧浮現，點出體驗人生）
  if (t >= 1.05) {
    const subP = ease.outCubic(clamp(invLerp(1.05, 1.50, t)));
    ctx.save();
    ctx.globalAlpha = totalAlpha * subP;
    const subY = fontSize * 0.76;
    const subLabel = '沉浸式體驗人生 · 宿舍公廁懸案實錄';
    ctx.font = `700 30px ${FONT_FAMILIES.sans}`;
    const tw = ctx.measureText(subLabel).width;
    const bw = tw + 56;
    const bh = 48;
    roundRectPath(ctx, -bw / 2, subY - bh / 2, bw, bh, 24);
    ctx.fillStyle = 'rgba(20, 16, 14, 0.78)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(255, 217, 90, 0.65)';
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.fillStyle = '#FFF5D6';
    ctx.fillText(subLabel, 0, subY + 1);
    ctx.restore();
  }

  ctx.restore();
}

/** 第 2 幕左上角輕量漫畫樓層小標（4F → 3F） */
function drawFloorStealthBadge(ctx, width, height, t) {
  if (t < 18.8 || t > 24.9) return;
  const inP = ease.outExpo(clamp(invLerp(18.8, 19.35, t)));
  const outP = ease.inCubic(clamp(invLerp(24.35, 24.85, t)));
  const a = inP * (1 - outP);
  if (a <= 0.01) return;

  ctx.save();
  ctx.globalAlpha = a;
  const bx = 64 - (1 - inP) * 28;
  const by = 58;
  const bw = 256;
  const bh = 58;
  roundRectPath(ctx, bx, by, bw, bh, 14);
  ctx.fillStyle = 'rgba(20, 22, 28, 0.76)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(255, 214, 96, 0.65)';
  ctx.lineWidth = 2;
  ctx.stroke();

  ctx.font = `800 28px ${FONT_FAMILIES.mono}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#FFD95A';
  ctx.fillText('4F  →  3F', bx + bw / 2, by + bh / 2 + 1);
  ctx.restore();
}

/** 第 4 幕 s08 空白粉紅紙上精準對位渲染中英雙語行政公告（零亂碼、隨底圖同步推鏡） */
function drawRedNoticeTextOnDoor(ctx, rect, t) {
  // 實測 s08-red-notice-door.webp 空白粉紅紙正規化範圍：x=0.3862..0.6250, y=0.1633..0.7189
  const px = rect.x + rect.w * 0.395;
  const py = rect.y + rect.h * 0.180;
  const pw = rect.w * 0.222;
  const ph = rect.h * 0.525;

  ctx.save();
  // 輕微傾斜 -0.35° 更像手貼真紙張
  ctx.translate(px + pw / 2, py + ph / 2);
  ctx.rotate(-0.005);
  ctx.translate(-(px + pw / 2), -(py + ph / 2));

  // 第 12 句（66.84s ~ 73.08s）時微微淡粉高亮掃過公告重點區
  const readPulse = clamp(invLerp(66.70, 67.60, t)) * (1 - clamp(invLerp(72.60, 73.25, t)));

  // 五列繁體中文明體／襯線公告主文（與實拍排版一致）
  const zhLines = [
    '此廁所常見使用後',
    '未沖水將排泄物清',
    '除，請同學務必發',
    '揮公德心，勿影響',
    '後續使用者權益。',
  ];

  const padX = pw * 0.075;
  const innerW = pw - padX * 2;
  const zhFontSize = Math.round(innerW / 8.05);
  const zhLineStep = zhFontSize * 1.18;
  const zhStartY = py + ph * 0.045;

  if (readPulse > 0.01) {
    ctx.fillStyle = `rgba(255, 240, 120, ${(0.18 * readPulse).toFixed(3)})`;
    roundRectPath(ctx, px + padX * 0.65, zhStartY - 4, innerW + padX * 0.7, zhLineStep * 5 + 4, 6);
    ctx.fill();
  }

  ctx.font = `600 ${zhFontSize}px "Noto Serif TC", "PMingLiU", "Songti TC", "Noto Sans TC", serif`;
  ctx.fillStyle = 'rgba(26, 20, 24, 0.88)';
  ctx.textBaseline = 'top';
  ctx.textAlign = 'left';

  zhLines.forEach((line, i) => {
    const y = zhStartY + i * zhLineStep;
    // 均勻字距貼齊 A4 紙寬（8 字滿行，末行自然靠左）
    const chars = Array.from(line);
    if (chars.length === 8) {
      const charW = ctx.measureText('測').width;
      const step = (innerW - charW) / 7;
      chars.forEach((ch, ci) => {
        ctx.fillText(ch, px + padX + ci * step, y);
      });
    } else {
      const charW = ctx.measureText('測').width;
      const step = (innerW - charW) / 7;
      chars.forEach((ch, ci) => {
        ctx.fillText(ch, px + padX + ci * step, y);
      });
    }
  });

  // 五列英文翻譯（與實拍排版一致）
  const enLines = [
    'It is frequently observed that this',
    'restroom is left unflushed after use.',
    'Please be considerate of others and',
    'ensure you flush thoroughly so as not',
    'to inconvenience the next user.',
  ];
  const enFontSize = Math.round(innerW * 0.056);
  const enLineStep = enFontSize * 1.42;
  const enStartY = zhStartY + zhLineStep * 5 + ph * 0.032;

  ctx.font = `500 ${enFontSize}px Georgia, "Times New Roman", serif`;
  ctx.fillStyle = 'rgba(34, 28, 34, 0.80)';
  enLines.forEach((line, i) => {
    ctx.fillText(line, px + padX, enStartY + i * enLineStep, innerW);
  });

  // 右下角匿名虛構署名（去識別化保護真實宿舍隱私）
  const sigStartY = py + ph * 0.855;
  ctx.textAlign = 'right';
  ctx.font = `600 ${Math.round(innerW * 0.058)}px "Noto Serif TC", "PMingLiU", "Noto Sans TC", serif`;
  ctx.fillStyle = 'rgba(30, 24, 28, 0.84)';
  ctx.fillText('宿舍服務人員 敬啟', px + pw - padX, sigStartY);

  ctx.font = `500 ${Math.round(innerW * 0.044)}px Georgia, "Times New Roman", serif`;
  ctx.fillStyle = 'rgba(40, 32, 38, 0.74)';
  ctx.fillText('Sincerely, Dormitory Staff', px + pw - padX, sigStartY + Math.round(innerW * 0.078));

  ctx.restore();
}

/** 第 6 幕回憶插敘（s13）微冷記憶濾鏡與左上角小標籤 */
function drawFlashbackOverlay(ctx, width, height, t) {
  if (t < 117.75 || t > 129.16) return;
  const env = clamp(invLerp(117.75, 118.4, t)) * (1 - clamp(invLerp(128.5, 129.16, t)));
  if (env <= 0.01) return;

  ctx.save();
  // 輕微復古冷青記憶色罩
  ctx.fillStyle = `rgba(38, 56, 86, ${(0.16 * env).toFixed(3)})`;
  ctx.fillRect(0, 0, width, height);

  // 柔和老電影暗角框
  const vig = ctx.createRadialGradient(width / 2, height / 2, width * 0.28, width / 2, height / 2, width * 0.62);
  vig.addColorStop(0, 'rgba(0,0,0,0)');
  vig.addColorStop(1, `rgba(12, 16, 28, ${(0.48 * env).toFixed(3)})`);
  ctx.fillStyle = vig;
  ctx.fillRect(0, 0, width, height);

  // 左上角精緻回憶小標
  ctx.globalAlpha = env * 0.92;
  const bx = 56;
  const by = 50;
  const bw = 278;
  const bh = 44;
  roundRectPath(ctx, bx, by, bw, bh, 22);
  ctx.fillStyle = 'rgba(18, 26, 42, 0.72)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(176, 206, 255, 0.55)';
  ctx.lineWidth = 1.5;
  ctx.stroke();

  ctx.font = `600 22px ${FONT_FAMILIES.sans}`;
  ctx.fillStyle = '#D8E8FF';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('過往回憶 · 曾遭目擊未深究', bx + bw / 2, by + bh / 2 + 1);
  ctx.restore();
}

/** 第 7 幕 s14 監視器紅框鎖定（在影像座標空間中繪製，精準咬住主角與四樓房門！） */
function drawCctvTargetBoxInImageSpace(ctx, rect, t) {
  // 132.2s 掃描逼近 → 134.8s 精準鎖定四樓房門與主角！
  const appear = clamp(invLerp(131.6, 132.4, t));
  if (appear <= 0.01) return;

  const lockP = ease.outExpo(clamp(invLerp(132.4, 134.85, t)));
  const locked = t >= 134.8;

  // s14 實測主角與推開的四樓房門位置：主角約 x:0.51..0.70, 房門約 x:0.65..0.79
  const startBox = { x: 0.30, y: 0.16, w: 0.42, h: 0.62 };
  const targetBox = { x: 0.515, y: 0.20, w: 0.265, h: 0.68 };

  const nx = lerp(startBox.x, targetBox.x, lockP);
  const ny = lerp(startBox.y, targetBox.y, lockP);
  const nw = lerp(startBox.w, targetBox.w, lockP);
  const nh = lerp(startBox.h, targetBox.h, lockP);

  const bx = rect.x + rect.w * nx;
  const by = rect.y + rect.h * ny;
  const bw = rect.w * nw;
  const bh = rect.h * nh;

  const pulse = locked ? 0.72 + 0.28 * Math.sin((t - 134.8) * 10) : 0.75;
  const strokeCol = locked ? `rgba(255, 62, 62, ${(appear * pulse).toFixed(3)})` : `rgba(92, 240, 168, ${(appear * 0.85).toFixed(3)})`;

  ctx.save();
  // 虛線外框
  ctx.strokeStyle = strokeCol;
  ctx.lineWidth = locked ? 3.5 : 2.5;
  ctx.setLineDash(locked ? [] : [12, 8]);
  ctx.strokeRect(bx, by, bw, bh);
  ctx.setLineDash([]);

  // 四角加粗瞄準角框
  const cLen = 28;
  ctx.lineWidth = 6;
  ctx.beginPath();
  // 左上
  ctx.moveTo(bx, by + cLen); ctx.lineTo(bx, by); ctx.lineTo(bx + cLen, by);
  // 右上
  ctx.moveTo(bx + bw - cLen, by); ctx.lineTo(bx + bw, by); ctx.lineTo(bx + bw, by + cLen);
  // 左下
  ctx.moveTo(bx, by + bh - cLen); ctx.lineTo(bx, by + bh); ctx.lineTo(bx + cLen, by + bh);
  // 右下
  ctx.moveTo(bx + bw - cLen, by + bh); ctx.lineTo(bx + bw, by + bh); ctx.lineTo(bx + bw, by + bh - cLen);
  ctx.stroke();

  // 鎖定狀態標籤
  const label = locked ? 'TARGET LOCKED · 4F 房間確認' : 'SCANNING CORRIDOR...';
  ctx.font = `700 22px ${FONT_FAMILIES.mono}`;
  const tw = ctx.measureText(label).width;
  const lw = tw + 26;
  const lh = 34;
  ctx.fillStyle = locked ? 'rgba(210, 24, 32, 0.88)' : 'rgba(14, 52, 36, 0.82)';
  ctx.fillRect(bx, by - lh - 6, lw, lh);
  ctx.fillStyle = '#FFFFFF';
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'left';
  ctx.fillText(label, bx + 13, by - lh / 2 - 5);
  ctx.restore();
}

/** 第 7 幕 s14 頂層監視器 CRT 掃描線、四角準星與跳動時間碼 HUD */
function drawCctvScreenHud(ctx, width, height, t) {
  if (t < 129.16 || t > 139.95) return;
  const env = clamp(invLerp(129.16, 129.50, t)) * (1 - clamp(invLerp(139.55, 139.95, t)));
  if (env <= 0.01) return;

  ctx.save();
  ctx.globalAlpha = env;

  // 微弱冷青監控螢幕色調
  ctx.fillStyle = 'rgba(18, 46, 36, 0.14)';
  ctx.fillRect(0, 0, width, height);

  // CRT 水平掃描線（決定性繪製，超輕量不刺眼）
  ctx.fillStyle = 'rgba(0, 0, 0, 0.13)';
  for (let y = 0; y < height; y += 6) {
    ctx.fillRect(0, y, width, 2);
  }

  // 決定性緩慢掃描亮帶
  const barY = ((t * 115) % (height + 160)) - 80;
  const barGrad = ctx.createLinearGradient(0, barY - 40, 0, barY + 40);
  barGrad.addColorStop(0, 'rgba(150, 255, 200, 0)');
  barGrad.addColorStop(0.5, 'rgba(150, 255, 200, 0.08)');
  barGrad.addColorStop(1, 'rgba(150, 255, 200, 0)');
  ctx.fillStyle = barGrad;
  ctx.fillRect(0, barY - 40, width, 80);

  // 畫面四角監控框線
  const pad = 42;
  const len = 46;
  ctx.strokeStyle = 'rgba(220, 255, 232, 0.72)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(pad, pad + len); ctx.lineTo(pad, pad); ctx.lineTo(pad + len, pad);
  ctx.moveTo(width - pad - len, pad); ctx.lineTo(width - pad, pad); ctx.lineTo(width - pad, pad + len);
  ctx.moveTo(pad, height - pad - len); ctx.lineTo(pad, height - pad); ctx.lineTo(pad + len, height - pad);
  ctx.moveTo(width - pad - len, height - pad); ctx.lineTo(width - pad, height - pad); ctx.lineTo(width - pad, height - pad - len);
  ctx.stroke();

  // 左上角 REC 紅點與機位編號
  const recBlink = Math.sin(t * 6.5) > -0.25;
  ctx.fillStyle = 'rgba(10, 14, 12, 0.65)';
  roundRectPath(ctx, pad + 18, pad + 16, 360, 46, 8);
  ctx.fill();

  if (recBlink) {
    ctx.fillStyle = '#FF3838';
    ctx.beginPath();
    ctx.arc(pad + 44, pad + 39, 9, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.font = `700 24px ${FONT_FAMILIES.mono}`;
  ctx.fillStyle = '#E8FFF0';
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'left';
  ctx.fillText('REC   CAM-04 · 4F CORRIDOR', pad + 64, pad + 40);

  // 右上角即時跳動深夜時間碼（23:42:08 起跳）
  const elapsed = Math.max(0, t - 129.16);
  const totalSec = 8 + Math.floor(elapsed);
  const secStr = String(totalSec % 60).padStart(2, '0');
  const frameStr = String(Math.floor((elapsed % 1) * 30)).padStart(2, '0');
  const clockText = `PLAYBACK  23:42:${secStr}:${frameStr}`;
  ctx.font = `700 24px ${FONT_FAMILIES.mono}`;
  const cw = ctx.measureText(clockText).width + 32;
  ctx.fillStyle = 'rgba(10, 14, 12, 0.65)';
  roundRectPath(ctx, width - pad - 18 - cw, pad + 16, cw, 46, 8);
  ctx.fill();
  ctx.fillStyle = '#B8F8D0';
  ctx.textAlign = 'right';
  ctx.fillText(clockText, width - pad - 34, pad + 40);

  ctx.restore();
}

/** 第 8 幕敲門震動光波提示（強化門外咚咚咚的空間壓迫感） */
function drawKnockImpactVisuals(ctx, width, height, t) {
  const subOffsets = [0.00, 0.21, 0.40];
  for (const ev of KNOCK_EVENTS) {
    for (const off of subOffsets) {
      const dt = t - (ev.at + off);
      if (dt >= 0 && dt <= 0.34) {
        const u = dt / 0.34;
        const a = (1 - ease.outCubic(u)) * 0.45 * ev.intensity;
        ctx.save();
        // 邊緣瞬間壓迫紅暗閃爍
        const edgeGrad = ctx.createRadialGradient(width / 2, height / 2, width * 0.32, width / 2, height / 2, width * 0.62);
        edgeGrad.addColorStop(0, 'rgba(0, 0, 0, 0)');
        edgeGrad.addColorStop(1, `rgba(180, 28, 28, ${(a * 0.55).toFixed(3)})`);
        ctx.fillStyle = edgeGrad;
        ctx.fillRect(0, 0, width, height);

        // 畫面頂部邊緣微震擴散弧（象徵門外重擊聲波）
        ctx.strokeStyle = `rgba(255, 240, 220, ${a.toFixed(3)})`;
        ctx.lineWidth = lerp(6, 1.5, u);
        ctx.beginPath();
        ctx.arc(width * 0.50, height * 1.04, lerp(120, 420, ease.outExpo(u)), Math.PI * 1.15, Math.PI * 1.85);
        ctx.stroke();
        ctx.restore();
      }
    }
  }
}

/** 第 8 幕結尾無奈流淚氛圍與優雅收束「完」字印記 */
function drawFinaleAtmosphere(ctx, width, height, t, tearGlints) {
  if (t < 160.65) return;
  const p = clamp(invLerp(160.65, 170.50, t));

  ctx.save();
  // 深藍寂靜暗角緩緩收攏
  const vig = ctx.createRadialGradient(width * 0.50, height * 0.42, width * 0.18, width * 0.50, height * 0.46, width * 0.58);
  vig.addColorStop(0, 'rgba(8, 12, 22, 0)');
  vig.addColorStop(1, `rgba(6, 9, 18, ${lerp(0.35, 0.72, ease.inOutQuad(p)).toFixed(3)})`);
  ctx.fillStyle = vig;
  ctx.fillRect(0, 0, width, height);

  // 極輕微晶瑩淚光漂浮微粒
  for (const g of tearGlints) {
    const gy = ((g.y + (t - 160.65) * g.speed) % 0.55) + 0.22;
    const ga = (0.16 + 0.18 * Math.sin(t * 3.2 + g.phase)) * clamp(invLerp(160.8, 162.5, t));
    ctx.fillStyle = `rgba(186, 226, 255, ${ga.toFixed(3)})`;
    ctx.beginPath();
    ctx.arc(g.x * width, gy * height, g.r, 0, Math.PI * 2);
    ctx.fill();
  }

  // 最後 2 秒（168.3s → 170.5s）於右上或中下方安全區浮現極簡「— 完 —」
  if (t >= 168.30) {
    const endP = ease.outCubic(clamp(invLerp(168.30, 169.35, t)));
    ctx.globalAlpha = endP * 0.88;
    ctx.font = `600 34px "Noto Serif TC", ${FONT_FAMILIES.sans}`;
    ctx.fillStyle = '#F2F4F8';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.shadowColor = 'rgba(0, 0, 0, 0.75)';
    ctx.shadowBlur = 14;
    ctx.fillText('— 完 —', width * 0.50, height * 0.86);
  }
  ctx.restore();
}

/** 底部柔和護底漸層（確保所有明亮黃色公廁或晨光宿舍畫面上的字幕都清晰易讀） */
function drawSubtitleReadabilityScrim(ctx, width, height) {
  const grad = ctx.createLinearGradient(0, height * 0.76, 0, height);
  grad.addColorStop(0, 'rgba(8, 10, 14, 0)');
  grad.addColorStop(1, 'rgba(8, 10, 14, 0.42)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, height * 0.76, width, height * 0.24);
}

/** 全程常駐於右下角之半透明 Canvas 水印（絕不寫進 AI 圖片、絕不擋字幕） */
function drawPermanentWatermark(ctx, width, height) {
  ctx.save();
  ctx.font = `500 22px ${FONT_FAMILIES.sans}`;
  ctx.textAlign = 'right';
  ctx.textBaseline = 'bottom';
  ctx.shadowColor = 'rgba(0, 0, 0, 0.65)';
  ctx.shadowBlur = 6;
  ctx.shadowOffsetX = 0;
  ctx.shadowOffsetY = 1;
  ctx.fillStyle = 'rgba(255, 255, 255, 0.54)';
  ctx.fillText('虛構劇情，請勿當真', width - 28, height - 20);
  ctx.restore();
}

/** 全片主繪製函式（100% 決定性渲染，支援任意時間點拖曳與逐格匯出） */
export function render(ctx, t, env, state) {
  const { width, height, assets } = env;
  const images = assets?.images || {};

  // 深色電影底板（防轉場隙縫閃白）
  ctx.fillStyle = '#0D0E12';
  ctx.fillRect(0, 0, width, height);

  // 計算決定性畫面微震（開場大字砸落 / 紅紙背脊發涼 / 結局三連敲門）
  const { sx, sy } = computeScreenShake(t);

  ctx.save();
  if (Math.abs(sx) > 0.05 || Math.abs(sy) > 0.05) {
    // 微震時略微放大 1.02 避免邊緣露黑邊
    ctx.translate(width / 2 + sx, height / 2 + sy);
    ctx.scale(1.022, 1.022);
    ctx.translate(-width / 2, -height / 2);
  }

  // 找出目前主鏡與交叉淡入淡出中的前一鏡
  let activeIdx = SHOTS.length - 1;
  for (let i = 0; i < SHOTS.length; i++) {
    if (t < SHOTS[i].end) {
      activeIdx = i;
      break;
    }
  }

  const activeShot = SHOTS[activeIdx];
  const prevShot = activeIdx > 0 ? SHOTS[activeIdx - 1] : null;
  const fadeDur = activeShot.fade || 0;
  const localT = t - activeShot.start;
  const inCrossfade = prevShot && fadeDur > 0 && localT >= 0 && localT < fadeDur;

  const attachImageSpaceOverlay = (shotId) => {
    if (shotId === 's08-red-notice-door') {
      return (c, rect) => drawRedNoticeTextOnDoor(c, rect, t);
    }
    if (shotId === 's14-cctv-monitor') {
      return (c, rect) => drawCctvTargetBoxInImageSpace(c, rect, t);
    }
    return null;
  };

  if (inCrossfade) {
    const mix = ease.inOutQuad(clamp(localT / fadeDur));
    drawFullBleedShot(ctx, images[prevShot.id], prevShot, t, width, height, 1, attachImageSpaceOverlay(prevShot.id));
    drawFullBleedShot(ctx, images[activeShot.id], activeShot, t, width, height, mix, attachImageSpaceOverlay(activeShot.id));
  } else {
    drawFullBleedShot(ctx, images[activeShot.id], activeShot, t, width, height, 1, attachImageSpaceOverlay(activeShot.id));
  }

  // 特殊章節環境光與氛圍特效
  // 1. 第 1 幕清晨暖光浮塵（0s–13.39s）
  if (t < 13.5) {
    const envA = 1 - clamp(invLerp(12.8, 13.5, t));
    ctx.save();
    for (const m of state.dustMotes) {
      const mx = ((m.x + t * m.vx) % 1 + 1) % 1;
      const my = ((m.y + t * m.vy) % 0.78 + 0.78) % 0.78;
      const tw = 0.55 + 0.45 * Math.sin(t * 1.8 + m.phase);
      ctx.fillStyle = `rgba(255, 244, 200, ${(m.alpha * tw * envA).toFixed(3)})`;
      ctx.beginPath();
      ctx.arc(mx * width, my * height, m.r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  // 2. 第 4 幕 s09 撞見紅紙瞬間冷藍背脊發涼閃光（73.30s–75.0s）
  if (t >= 73.30 && t <= 75.20) {
    const u = invLerp(73.30, 75.20, t);
    const chillA = Math.sin(clamp(u * 1.8) * Math.PI) * 0.24 * (1 - u);
    if (chillA > 0.005) {
      ctx.fillStyle = `rgba(90, 150, 240, ${chillA.toFixed(3)})`;
      ctx.fillRect(0, 0, width, height);
    }
  }

  // 3. 第 6 幕 s11 深夜抓包四目相交暗角收緊（105.5s–111.9s）
  if (t >= 105.50 && t <= 111.90) {
    const u = ease.outCubic(clamp(invLerp(105.50, 107.20, t)));
    const vig = ctx.createRadialGradient(width * 0.56, height * 0.42, width * 0.22, width * 0.52, height * 0.45, width * 0.58);
    vig.addColorStop(0, 'rgba(0,0,0,0)');
    vig.addColorStop(1, `rgba(4, 8, 18, ${(0.52 * u).toFixed(3)})`);
    ctx.fillStyle = vig;
    ctx.fillRect(0, 0, width, height);
  }

  // 4. 第 6 幕 s13 過往目擊回憶濾鏡
  drawFlashbackOverlay(ctx, width, height, t);

  // 5. 第 7 幕 s14 監視器 CRT 掃描線與時間碼 HUD
  drawCctvScreenHud(ctx, width, height, t);

  // 6. 第 8 幕敲門壓迫光波與結尾無奈流淚氛圍
  drawKnockImpactVisuals(ctx, width, height, t);
  drawFinaleAtmosphere(ctx, width, height, t, state.tearGlints);

  ctx.restore();

  // 底部輕量護底漸層（確保字幕與浮水印清晰可讀）
  drawSubtitleReadabilityScrim(ctx, width, height);

  // 第 2 幕輕量 4F → 3F 樓層標記
  drawFloorStealthBadge(ctx, width, height, t);

  // 第 1 幕開頭超大「宿舍拉屎哥」JS 縮小進場大字（同步第 1 句旁白）
  drawOpeningSlamTitle(ctx, width, height, t);

  // 全程右下角常駐半透明 Canvas 浮水印（始終存在）
  drawPermanentWatermark(ctx, width, height);
}
