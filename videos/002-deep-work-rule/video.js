import {
  applyCamera,
  clamp,
  createPRNG,
  createTimeline,
  ease,
  invLerp,
  lerp,
  stagger,
} from '../../engine/core.js';
import { drawThemeBackground, getTheme, withAlpha } from '../../engine/themes.js';
import {
  FONT_FAMILIES,
  drawAmbientParticles,
  drawMetricCounter,
  drawProgressRing,
  drawSurfaceCard,
  drawTag,
  drawTitleBlock,
  drawWrappedText,
  getSafeArea,
  roundRectPath,
} from '../../engine/components.js';

export const chapters = [
  { id: 'hook', title: '分心的 23 分鐘代價', start: 0, end: 4.0 },
  { id: 'curve', title: '大腦專注力曲線', start: 4.0, end: 9.2 },
  { id: 'cycle', title: '25 + 5 心流節律', start: 9.2, end: 14.2 },
  { id: 'cta', title: '按下計時器啟動心流', start: 14.2, end: 18.0 },
];

export const audioCues = [
  { at: 0.1, sfx: 'rise', gain: 0.4 },
  { at: 0.85, sfx: 'impact', gain: 0.48 },
  { at: 2.3, sfx: 'tick', gain: 0.3, pitch: 1.1 },
  { at: 4.0, sfx: 'whoosh', gain: 0.5 },
  { at: 5.1, sfx: 'slide', gain: 0.36 },
  { at: 6.7, sfx: 'chime', gain: 0.38, pitch: 1.05 },
  { at: 9.2, sfx: 'whoosh', gain: 0.5 },
  { at: 10.2, sfx: 'pop', gain: 0.36, pitch: 0.96 },
  { at: 10.7, sfx: 'pop', gain: 0.36, pitch: 1.08 },
  { at: 11.2, sfx: 'pop', gain: 0.36, pitch: 1.2 },
  { at: 14.2, sfx: 'whoosh', gain: 0.46 },
  { at: 14.8, sfx: 'impact', gain: 0.45 },
  { at: 16.0, sfx: 'sparkle', gain: 0.38 },
];

export function setup(env) {
  const rng = createPRNG(2505);
  return {
    theme: getTheme(env.meta.theme || 'editorial-warm'),
    timeline: createTimeline(chapters),
    particles: Array.from({ length: 34 }, () => ({
      x: rng(),
      y: rng(),
      r: 2 + rng() * 3.5,
      vx: (rng() - 0.5) * 0.008,
      vy: -0.004 - rng() * 0.008,
      freq: 0.5 + rng() * 1.0,
      phase: rng() * Math.PI * 2,
      alpha: 0.18 + rng() * 0.25,
      accent: rng() > 0.65,
    })),
  };
}

export function render(ctx, t, env, state) {
  const { width, height, duration } = env;
  const { theme, timeline, particles } = state;
  const safe = getSafeArea(width, height);
  const scene = timeline.getState(t, 0.38, 0.35);

  drawThemeBackground(ctx, width, height, theme, t);
  drawAmbientParticles(ctx, width, height, particles, t, { theme, alpha: 0.35 });

  // 頂部進度飾條
  ctx.fillStyle = withAlpha(theme.accent, 0.85);
  ctx.fillRect(0, 0, width * clamp(t / duration), 8);

  ctx.save();
  applyCamera(ctx, width, height, {
    zoom: lerp(1.0, 1.022, scene.progress),
    y: lerp(8, -8, scene.progress),
  });
  ctx.globalAlpha = scene.envelope;

  if (scene.id === 'hook') {
    renderHookScene(ctx, t, scene, safe, theme);
  } else if (scene.id === 'curve') {
    renderCurveScene(ctx, t, scene, safe, theme);
  } else if (scene.id === 'cycle') {
    renderCycleScene(ctx, t, scene, safe, theme);
  } else {
    renderCtaScene(ctx, t, scene, safe, theme);
  }

  ctx.restore();
}

/* ==================== Scene 1: 分心代價 23 分鐘 ==================== */

function renderHookScene(ctx, _t, scene, safe, theme) {
  drawTitleBlock(ctx, {
    kicker: 'FOCUS SCIENCE · 01',
    title: '只偷看 30 秒手機\n大腦要付出**多大代價**？',
    subtitle: '加州大學爾灣分校（UC Irvine）注意力研究顯示',
    x: safe.x,
    y: safe.y + 30,
    maxWidth: safe.width,
    theme,
    localTime: scene.localTime,
    titleSize: 72,
    subtitleSize: 30,
  });

  // 核心數字衝擊卡片
  const cardY = safe.y + 430;
  const cardH = 520;
  const cardP = stagger(scene.localTime, 2, 0.16, 0.65, ease.outExpo);

  ctx.save();
  ctx.translate(0, (1 - cardP) * 36);
  drawSurfaceCard(ctx, safe.x, cardY, safe.width, cardH, {
    theme,
    radius: 32,
    elevated: false,
    alpha: cardP,
    accentBar: theme.accent,
  });

  if (cardP > 0.05) {
    ctx.save();
    ctx.globalAlpha *= cardP;
    drawMetricCounter(ctx, safe.centerX, cardY + 86, {
      value: 23,
      suffix: ' 分鐘',
      label: '每次中斷後，重回深度專注的平均復原時間',
      progress: clamp((scene.localTime - 0.55) / 1.15),
      theme,
      fontSize: 132,
      align: 'center',
      color: theme.accent,
    });

    // 下方注意力碎片時間條
    const stripX = safe.x + 56;
    const stripW = safe.width - 112;
    const stripY = cardY + 372;
    const fillP = ease.outExpo(clamp((scene.localTime - 1.1) / 1.1));

    ctx.font = `600 24px ${FONT_FAMILIES.sans}`;
    ctx.fillStyle = theme.textMuted;
    ctx.textAlign = 'left';
    ctx.fillText('注意力殘留（Attention Residue）消耗', stripX, stripY - 18);

    roundRectPath(ctx, stripX, stripY + 12, stripW, 28, 14);
    ctx.fillStyle = withAlpha(theme.text, 0.08);
    ctx.fill();

    roundRectPath(ctx, stripX, stripY + 12, Math.max(24, stripW * 0.78 * fillP), 28, 14);
    ctx.fillStyle = theme.accent;
    ctx.fill();

    ctx.font = `700 26px ${FONT_FAMILIES.mono}`;
    ctx.fillStyle = theme.accent;
    ctx.textAlign = 'right';
    ctx.fillText(`${Math.round(78 * fillP)}%`, stripX + stripW, stripY - 18);
    ctx.restore();
  }
  ctx.restore();
}

/* ==================== Scene 2: 大腦專注力曲線 ==================== */

function renderCurveScene(ctx, _t, scene, safe, theme) {
  drawTag(ctx, '02 · COGNITIVE WARM-UP', safe.x, safe.y + 10, {
    theme,
    fontSize: 22,
    alpha: ease.outCubic(clamp(scene.localTime / 0.4)),
  });

  drawWrappedText(ctx, '前 10 分鐘只是**暖機**\n真正心流發生在後段', safe.x, safe.y + 76, safe.width, {
    fontSize: 64,
    fontWeight: 800,
    fontFamily: FONT_FAMILIES.display,
    lineHeight: 1.24,
    color: theme.text,
    highlightColor: theme.accent,
    alpha: ease.outCubic(clamp((scene.localTime - 0.1) / 0.5)),
  });

  const cardY = safe.y + 310;
  const cardH = 820;
  const cardP = ease.outExpo(clamp((scene.localTime - 0.15) / 0.65));
  drawSurfaceCard(ctx, safe.x, cardY, safe.width, cardH, { theme, radius: 30, alpha: cardP });

  if (cardP <= 0.04) return;
  ctx.save();
  ctx.globalAlpha *= cardP;

  const padL = 78;
  const padR = 54;
  const padT = 105;
  const padB = 135;
  const gx = safe.x + padL;
  const gy = cardY + padT;
  const gw = safe.width - padL - padR;
  const gh = cardH - padT - padB;

  // 心流黃金區間底色（10m ~ 25m 對應 x: 28.6% ~ 71.4%）
  const zoneStart = gx + gw * (10 / 35);
  const zoneEnd = gx + gw * (25 / 35);
  const zoneP = ease.outCubic(clamp((scene.localTime - 1.3) / 0.8));
  if (zoneP > 0.01) {
    ctx.fillStyle = withAlpha(theme.accent, 0.11 * zoneP);
    ctx.fillRect(zoneStart, gy, zoneEnd - zoneStart, gh);

    ctx.font = `700 24px ${FONT_FAMILIES.sans}`;
    ctx.fillStyle = withAlpha(theme.accent, zoneP);
    ctx.textAlign = 'center';
    ctx.fillText('心流黃金區（10–25m）', (zoneStart + zoneEnd) / 2, gy - 26);
  }

  // 水平參考線
  for (let i = 0; i <= 3; i++) {
    const ly = gy + (gh / 3) * i;
    ctx.beginPath();
    ctx.moveTo(gx, ly);
    ctx.lineTo(gx + gw, ly);
    ctx.strokeStyle = withAlpha(theme.text, i === 3 ? 0.22 : 0.08);
    ctx.lineWidth = i === 3 ? 2 : 1.5;
    ctx.stroke();
  }

  // 專注曲線數學函式 u in [0, 1] -> [0..35m]
  const focusDepth = (u) => {
    const mins = u * 35;
    if (mins < 10) return 0.14 + 0.56 * ease.inOutCubic(mins / 10);
    if (mins <= 25) return 0.70 + 0.24 * Math.sin(((mins - 10) / 15) * Math.PI * 0.82);
    return 0.83 - 0.36 * ease.outQuad((mins - 25) / 10);
  };

  const drawProgress = ease.inOutCubic(clamp((scene.localTime - 0.45) / 3.4));
  const samples = 140;
  const maxSample = Math.max(1, Math.floor(samples * drawProgress));

  // 曲線下方柔色面積
  ctx.beginPath();
  ctx.moveTo(gx, gy + gh);
  for (let i = 0; i <= maxSample; i++) {
    const u = i / samples;
    ctx.lineTo(gx + u * gw, gy + gh * (1 - focusDepth(u)));
  }
  const endU = maxSample / samples;
  ctx.lineTo(gx + endU * gw, gy + gh);
  ctx.closePath();

  const areaGrad = ctx.createLinearGradient(0, gy, 0, gy + gh);
  areaGrad.addColorStop(0, withAlpha(theme.accent, 0.26));
  areaGrad.addColorStop(1, withAlpha(theme.accent, 0.02));
  ctx.fillStyle = areaGrad;
  ctx.fill();

  // 主曲線筆畫
  ctx.beginPath();
  for (let i = 0; i <= maxSample; i++) {
    const u = i / samples;
    const px = gx + u * gw;
    const py = gy + gh * (1 - focusDepth(u));
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.strokeStyle = theme.accent;
  ctx.lineWidth = 6;
  ctx.lineCap = 'round';
  ctx.stroke();

  // 追蹤圓點與即時分鐘標籤
  const dotX = gx + endU * gw;
  const dotY = gy + gh * (1 - focusDepth(endU));
  ctx.beginPath();
  ctx.arc(dotX, dotY, 13, 0, Math.PI * 2);
  ctx.fillStyle = theme.accent;
  ctx.fill();
  ctx.lineWidth = 4;
  ctx.strokeStyle = theme.surface;
  ctx.stroke();

  const curMin = Math.round(endU * 35);
  const phaseLabel = curMin < 10 ? '暖機啟動中' : curMin <= 25 ? '深度心流輸出' : '建議休息 5m';
  ctx.font = `700 26px ${FONT_FAMILIES.mono}`;
  ctx.fillStyle = theme.text;
  ctx.textAlign = 'left';
  ctx.fillText(`${curMin}m · ${phaseLabel}`, gx, cardY + cardH - 36);

  // X 軸刻度
  const ticks = [0, 10, 25, 35];
  ctx.font = `600 22px ${FONT_FAMILIES.mono}`;
  ctx.fillStyle = theme.textMuted;
  ctx.textAlign = 'center';
  for (const m of ticks) {
    const tx = gx + gw * (m / 35);
    ctx.fillText(`${m}m`, tx, gy + gh + 34);
  }

  ctx.restore();
}

/* ==================== Scene 3: 25 + 5 番茄鐘節律 ==================== */

function renderCycleScene(ctx, _t, scene, safe, theme) {
  drawTag(ctx, '03 · THE 25+5 PROTOCOL', safe.x, safe.y + 8, {
    theme,
    fontSize: 22,
    alpha: ease.outCubic(clamp(scene.localTime / 0.4)),
  });

  drawWrappedText(ctx, '看得到終點的**短衝刺**\n讓大腦不再抗拒開始', safe.x, safe.y + 72, safe.width, {
    fontSize: 60,
    fontWeight: 800,
    fontFamily: FONT_FAMILIES.display,
    lineHeight: 1.24,
    color: theme.text,
    highlightColor: theme.accent,
    alpha: ease.outCubic(clamp((scene.localTime - 0.1) / 0.45)),
  });

  // 中央大型番茄鐘進度環
  const ringY = safe.y + 455;
  const ringEnter = ease.outBack(clamp((scene.localTime - 0.15) / 0.65));
  const timerProgress = ease.outCubic(clamp((scene.localTime - 0.3) / 3.4));
  const remainMins = Math.max(0, Math.ceil(25 * (1 - timerProgress * 0.4)));

  ctx.save();
  ctx.translate(safe.centerX, ringY);
  ctx.scale(lerp(0.85, 1, ringEnter), lerp(0.85, 1, ringEnter));
  drawProgressRing(ctx, 0, 0, 178, 0.2 + timerProgress * 0.65, {
    theme,
    lineWidth: 22,
    color: theme.accent,
    label: `${String(remainMins).padStart(2, '0')}:00`,
    sublabel: 'FOCUS + 5m REST',
  });
  ctx.restore();

  // 下方 3 張節律守則卡片
  const rules = [
    { num: '01', title: '關閉所有跳出通知', desc: '保護前 10 分鐘不被打斷，順利滑進心流區' },
    { num: '02', title: '單一明確任務目標', desc: '一次只推進一件事，大幅降低切換損耗' },
    { num: '03', title: '響鈴立刻離席 5 分鐘', desc: '真正讓大腦重置，下一輪專注品質加倍' },
  ];

  const startY = safe.y + 710;
  const cardH = 148;
  const gap = 22;

  rules.forEach((rule, idx) => {
    const p = stagger(scene.localTime, idx + 2, 0.22, 0.55, ease.outExpo);
    const cy = startY + idx * (cardH + gap);
    ctx.save();
    ctx.translate((1 - p) * 42, 0);
    drawSurfaceCard(ctx, safe.x, cy, safe.width, cardH, {
      theme,
      radius: 22,
      alpha: p,
      accentBar: idx === 0 ? theme.accent : idx === 1 ? theme.accentSecondary : theme.success,
    });
    if (p > 0.05) {
      ctx.save();
      ctx.globalAlpha *= p;
      ctx.font = `800 40px ${FONT_FAMILIES.mono}`;
      ctx.fillStyle = idx === 0 ? theme.accent : idx === 1 ? theme.accentSecondary : theme.success;
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.fillText(rule.num, safe.x + 38, cy + cardH / 2);

      ctx.font = `700 32px ${FONT_FAMILIES.sans}`;
      ctx.fillStyle = theme.text;
      ctx.fillText(rule.title, safe.x + 124, cy + 52);

      ctx.font = `400 25px ${FONT_FAMILIES.sans}`;
      ctx.fillStyle = theme.textMuted;
      ctx.fillText(rule.desc, safe.x + 124, cy + 100);
      ctx.restore();
    }
    ctx.restore();
  });
}

/* ==================== Scene 4: 結尾行動呼籲 ==================== */

function renderCtaScene(ctx, t, scene, safe, theme) {
  const cardY = safe.y + 190;
  const cardH = 820;
  const cardP = ease.outExpo(clamp(scene.localTime / 0.65));

  ctx.save();
  ctx.translate(0, (1 - cardP) * 32);
  drawSurfaceCard(ctx, safe.x, cardY, safe.width, cardH, {
    theme,
    radius: 36,
    elevated: false,
    alpha: cardP,
    accentBar: theme.accent,
  });

  if (cardP > 0.05) {
    ctx.save();
    ctx.globalAlpha *= cardP;

    drawTag(ctx, 'START YOUR NEXT SPRINT', safe.centerX, cardY + 76, {
      theme,
      fontSize: 22,
      align: 'center',
    });

    // 呼吸感 25:00 核心徽章
    const pulse = 1 + 0.03 * Math.sin(t * 4.5);
    ctx.save();
    ctx.translate(safe.centerX, cardY + 285);
    ctx.scale(pulse, pulse);
    roundRectPath(ctx, -210, -86, 420, 172, 28);
    ctx.fillStyle = withAlpha(theme.accent, 0.11);
    ctx.fill();
    ctx.strokeStyle = theme.accent;
    ctx.lineWidth = 3;
    ctx.stroke();

    ctx.font = `800 112px ${FONT_FAMILIES.mono}`;
    ctx.fillStyle = theme.accent;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('25:00', 0, 4);
    ctx.restore();

    drawWrappedText(ctx, '別靠意志力硬撐\n讓**節律**帶你進入心流', safe.centerX, cardY + 455, safe.width - 110, {
      fontSize: 62,
      fontWeight: 800,
      fontFamily: FONT_FAMILIES.display,
      lineHeight: 1.3,
      color: theme.text,
      highlightColor: theme.accent,
      align: 'center',
      alpha: ease.outCubic(clamp((scene.localTime - 0.3) / 0.55)),
    });

    ctx.font = `500 26px ${FONT_FAMILIES.mono}`;
    ctx.fillStyle = theme.textMuted;
    ctx.textAlign = 'center';
    ctx.fillText('CODEREEL STUDIO · DEEP WORK RULE', safe.centerX, cardY + 725);
    ctx.restore();
  }
  ctx.restore();
}
