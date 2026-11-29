import {
  applyCamera,
  clamp,
  createPRNG,
  createTimeline,
  ease,
  lerp,
  stagger,
} from '../../engine/core.js';
import { drawThemeBackground, getTheme, withAlpha } from '../../engine/themes.js';
import {
  FONT_FAMILIES,
  drawAmbientParticles,
  drawFlowNodes,
  drawMetricCounter,
  drawProgressRing,
  drawSurfaceCard,
  drawTag,
  drawTitleBlock,
  drawWrappedText,
  getSafeArea,
} from '../../engine/components.js';

export const chapters = [
  { id: 'yunyang', title: '01 · 雲揚 yunyang（原對照組）', start: 0, end: 24.23 },
  { id: 'yunxi', title: '02 · 雲希 yunxi（原聲 +0Hz）', start: 24.23, end: 50.29 },
  { id: 'yunxi-deep', title: '03 · 雲希 yunxi（微沉穩 -3Hz）', start: 50.29, end: 76.32 },
  { id: 'yunjian', title: '04 · 雲健 yunjian（原聲 +0Hz）', start: 76.32, end: 103.5 },
];

// 四輪同句連播對拍：每輪依序重播原始三段分鏡（boot -> pipeline -> ready）
const SCENE_SEGMENTS = [
  // Round 1: yunyang (+0Hz)
  { id: 'boot', start: 0, end: 5.81 },
  { id: 'pipeline', start: 5.81, end: 14.64 },
  { id: 'ready', start: 14.64, end: 24.23 },
  // Round 2: yunxi (+0Hz)
  { id: 'boot', start: 24.23, end: 30.65 },
  { id: 'pipeline', start: 30.65, end: 40.01 },
  { id: 'ready', start: 40.01, end: 50.29 },
  // Round 3: yunxi (-3Hz)
  { id: 'boot', start: 50.29, end: 56.71 },
  { id: 'pipeline', start: 56.71, end: 66.07 },
  { id: 'ready', start: 66.07, end: 76.32 },
  // Round 4: yunjian (+0Hz)
  { id: 'boot', start: 76.32, end: 82.77 },
  { id: 'pipeline', start: 82.77, end: 92.56 },
  { id: 'ready', start: 92.56, end: 103.5 },
];

const ROUND_STARTS = [
  { boot: 0.0, pipeline: 5.81, ready: 14.64, end: 23.6 },
  { boot: 24.23, pipeline: 30.65, ready: 40.01, end: 49.66 },
  { boot: 50.29, pipeline: 56.71, ready: 66.07, end: 75.7 },
  { boot: 76.32, pipeline: 82.77, ready: 92.56, end: 102.24 },
];

export const audioCues = ROUND_STARTS.flatMap((r) => [
  { at: +(r.boot + 0.08).toFixed(2), sfx: 'rise', gain: 0.34 },
  { at: +(r.boot + 1.5).toFixed(2), sfx: 'chime', gain: 0.28, pitch: 1.0 },
  { at: r.pipeline, sfx: 'whoosh', gain: 0.4 },
  { at: +(r.pipeline + 0.72).toFixed(2), sfx: 'pop', gain: 0.28, pitch: 0.95 },
  { at: +(r.pipeline + 1.57).toFixed(2), sfx: 'pop', gain: 0.28, pitch: 1.08 },
  { at: +(r.pipeline + 2.42).toFixed(2), sfx: 'pop', gain: 0.28, pitch: 1.2 },
  { at: +(r.pipeline + 3.97).toFixed(2), sfx: 'slide', gain: 0.26 },
  { at: r.ready, sfx: 'whoosh', gain: 0.4 },
  { at: +(r.ready + 0.79).toFixed(2), sfx: 'impact', gain: 0.32 },
  { at: +(r.ready + 3.39).toFixed(2), sfx: 'pop', gain: 0.26, pitch: 1.05 },
  { at: r.end, sfx: 'sparkle', gain: 0.34 },
]);

export function setup(env) {
  const rng = createPRNG(2026);
  return {
    theme: getTheme(env.meta.theme || 'cinema-dark'),
    timeline: createTimeline(SCENE_SEGMENTS),
    particles: Array.from({ length: 48 }, () => ({
      x: rng(),
      y: rng(),
      r: 1.4 + rng() * 2.4,
      vx: (rng() - 0.5) * 0.012,
      vy: -0.004 - rng() * 0.01,
      freq: 0.7 + rng() * 1.1,
      phase: rng() * Math.PI * 2,
      alpha: 0.35 + rng() * 0.45,
      accent: rng() > 0.76,
    })),
  };
}

export function render(ctx, t, env, state) {
  const { width, height, duration } = env;
  const { theme, timeline, particles } = state;
  const safe = getSafeArea(width, height);
  const scene = timeline.getState(t, 0.45, 0.4);

  drawThemeBackground(ctx, width, height, theme, t);
  drawAmbientParticles(ctx, width, height, particles, t, { theme, alpha: 0.4 });

  // 細微時間進度飾線（頂部邊緣）
  ctx.fillStyle = withAlpha(theme.accent, 0.75);
  ctx.fillRect(0, 0, width * clamp(t / duration), 4);

  ctx.save();
  applyCamera(ctx, width, height, {
    zoom: lerp(1.0, 1.028, scene.progress),
    y: lerp(8, -8, scene.progress),
  });
  ctx.globalAlpha = scene.envelope;

  if (scene.id === 'boot') {
    renderBootScene(ctx, t, scene, safe, theme);
  } else if (scene.id === 'pipeline') {
    renderPipelineScene(ctx, t, scene, safe, theme);
  } else {
    renderReadyScene(ctx, t, scene, safe, theme);
  }

  ctx.restore();
}

function renderBootScene(ctx, t, scene, safe, theme) {
  const leftW = safe.width * 0.56;
  drawTitleBlock(ctx, {
    kicker: 'CALIBRATION REEL · 000',
    title: '用程式碼打造\n**影院級**動態影片',
    subtitle: '決定性時間軸引擎 · 任意拖曳、逐格步進、三軌混音與一鍵匯出',
    x: safe.x,
    y: safe.y + 110,
    maxWidth: leftW,
    theme,
    localTime: scene.localTime,
    titleSize: 82,
    subtitleSize: 32,
  });

  // 右側即時校準儀表圓環
  const cardX = safe.x + safe.width * 0.62;
  const cardY = safe.y + 96;
  const cardW = safe.width * 0.38;
  const cardH = 560;
  const cardP = stagger(scene.localTime, 2, 0.16, 0.75, ease.outExpo);

  ctx.save();
  ctx.translate(0, (1 - cardP) * 32);
  drawSurfaceCard(ctx, cardX, cardY, cardW, cardH, {
    theme,
    radius: 28,
    elevated: true,
    alpha: cardP,
    accentBar: theme.accent,
  });

  const cx = cardX + cardW / 2;
  const cy = cardY + 235;
  const ringProgress = ease.outExpo(clamp((scene.localTime - 0.35) / 2.8));
  drawProgressRing(ctx, cx, cy, 132, ringProgress, {
    theme,
    lineWidth: 18,
    color: theme.accent,
    label: '60 FPS',
    sublabel: 'FRAME-ACCURATE',
  });

  // 底部音波視覺條（決定性正弦波）
  const bars = 24;
  const barAreaW = cardW - 96;
  const barStep = barAreaW / bars;
  const baseY = cardY + 465;
  for (let i = 0; i < bars; i++) {
    const wave = 0.28 + 0.72 * Math.abs(Math.sin(t * 3.8 + i * 0.45));
    const bh = wave * 54 * cardP;
    const bx = cardX + 48 + i * barStep;
    ctx.fillStyle = i % 3 === 0 ? theme.accent : withAlpha(theme.accentSecondary, 0.72);
    ctx.fillRect(bx, baseY - bh / 2, Math.max(4, barStep * 0.55), bh);
  }
  ctx.restore();
}

function renderPipelineScene(ctx, _t, scene, safe, theme) {
  drawTag(ctx, 'SCENE 02 · WORKFLOW', safe.x, safe.y + 20, {
    theme,
    fontSize: 22,
    alpha: ease.outCubic(clamp(scene.localTime / 0.55)),
  });

  drawWrappedText(ctx, '從一句簡短想法到**可播放、可匯出**的程式碼影片', safe.x, safe.y + 84, safe.width * 0.85, {
    fontSize: 56,
    fontWeight: 700,
    fontFamily: FONT_FAMILIES.display,
    color: theme.text,
    highlightColor: theme.accent,
    alpha: ease.outCubic(clamp((scene.localTime - 0.15) / 0.65)),
  });

  const midY = safe.y + 390;
  const cols = [0.13, 0.38, 0.63, 0.87];
  const nodes = [
    { x: safe.x + safe.width * cols[0], y: midY, label: '簡短提示詞', sublabel: '1-Line Prompt', accent: theme.accentSecondary },
    { x: safe.x + safe.width * cols[1], y: midY, label: 'AI 導演分鏡', sublabel: 'DIRECTOR.md', accent: theme.accent },
    { x: safe.x + safe.width * cols[2], y: midY, label: '決定性畫布', sublabel: 'render(ctx, t)', accent: theme.accent },
    { x: safe.x + safe.width * cols[3], y: midY, label: '劇院與匯出', sublabel: 'GitHub Pages', accent: theme.success },
  ];
  const edges = [
    { from: 0, to: 1 },
    { from: 1, to: 2 },
    { from: 2, to: 3, color: theme.success },
  ];

  drawFlowNodes(ctx, nodes, edges, clamp((scene.localTime - 0.35) / 3.2), {
    theme,
    nodeWidth: 310,
    nodeHeight: 132,
  });

  // 下方動態時間軸檢驗條（對齊人聲「隨時拖曳進度條或逐格檢查」段落進場）
  const barY = safe.y + 580;
  const barP = ease.outCubic(clamp((scene.localTime - 3.4) / 0.9));
  drawSurfaceCard(ctx, safe.x, barY, safe.width, 130, { theme, radius: 20, alpha: barP });
  if (barP > 0.05) {
    ctx.save();
    ctx.globalAlpha *= barP;
    ctx.font = `600 26px ${FONT_FAMILIES.sans}`;
    ctx.fillStyle = theme.text;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText('決定性渲染驗證：任意時間點 t 皆能精準還原每一像素', safe.x + 36, barY + 46);

    const trackX = safe.x + 36;
    const trackW = safe.width - 72;
    const trackY = barY + 86;
    ctx.fillStyle = withAlpha(theme.text, 0.1);
    ctx.fillRect(trackX, trackY, trackW, 12);

    const sweep = 0.5 + 0.45 * Math.sin(scene.localTime * 1.15);
    ctx.fillStyle = theme.accent;
    ctx.fillRect(trackX, trackY, trackW * sweep, 12);

    ctx.beginPath();
    ctx.arc(trackX + trackW * sweep, trackY + 6, 12, 0, Math.PI * 2);
    ctx.fillStyle = theme.text;
    ctx.fill();
    ctx.restore();
  }
}

function renderReadyScene(ctx, _t, scene, safe, theme) {
  drawTitleBlock(ctx, {
    kicker: 'SYSTEM READY',
    title: '系統校準完成，**準備好創作了**',
    subtitle: '支援 16:9 / 9:16 / 1:1 多比例 · 亮暗雙主題 · 三軌人聲混音與一鍵匯出',
    x: safe.centerX,
    y: safe.y + 52,
    maxWidth: safe.width * 0.85,
    theme,
    localTime: scene.localTime,
    align: 'center',
    titleSize: 70,
    subtitleSize: 30,
  });

  const cards = [
    { value: 60, suffix: ' fps', label: '逐格時間軸精度', color: theme.accent },
    { value: 6, suffix: ' 套', label: '內建精選美學主題', color: theme.accentSecondary },
    { value: 10, suffix: ' 種', label: '程式合成現代音效', color: theme.success },
  ];

  const gap = 36;
  const cardW = (safe.width - gap * 2) / 3;
  const cardY = safe.y + 390;
  const cardH = 270;

  cards.forEach((item, idx) => {
    const p = stagger(scene.localTime, idx + 1, 0.35, 0.75, ease.outExpo);
    const cx = safe.x + idx * (cardW + gap);
    ctx.save();
    ctx.translate(0, (1 - p) * 28);
    drawSurfaceCard(ctx, cx, cardY, cardW, cardH, {
      theme,
      radius: 24,
      elevated: true,
      alpha: p,
      accentBar: item.color,
    });
    drawMetricCounter(ctx, cx + 44, cardY + 66, {
      value: item.value,
      suffix: item.suffix,
      label: item.label,
      progress: clamp((scene.localTime - 0.65 - idx * 0.32) / 1.6),
      theme,
      fontSize: 78,
      color: item.color,
    });
    ctx.restore();
  });
}
