/**
 * CodeReel Studio 核心數學、時間軸與決定性渲染工具庫
 * 所有函式皆為純決定性計算，確保進度條拖曳（Scrubbing）、倍速與逐格預覽 100% 精準一致。
 */

/** 支援的畫面比例與對應邏輯畫布解析度（未指定時預設 16:9） */
export const ASPECT_PRESETS = {
  '16:9': { label: '16:9 橫式標準', width: 1920, height: 1080, orientation: 'landscape' },
  '9:16': { label: '9:16 直式短影音', width: 1080, height: 1920, orientation: 'portrait' },
  '1:1':  { label: '1:1 方形社群',   width: 1080, height: 1080, orientation: 'square' },
  '4:3':  { label: '4:3 經典簡報',   width: 1440, height: 1080, orientation: 'landscape' },
  '21:9': { label: '21:9 電影寬銀幕', width: 2520, height: 1080, orientation: 'landscape' },
};

/** 依影片 meta 推導畫布邏輯寬高與比例資訊 */
export function resolveVideoDimensions(meta = {}) {
  const ratioKey = meta.aspectRatio && ASPECT_PRESETS[meta.aspectRatio] ? meta.aspectRatio : '16:9';
  const preset = ASPECT_PRESETS[ratioKey];
  const width = Number(meta.width) || preset.width;
  const height = Number(meta.height) || preset.height;
  const orientation = width > height ? 'landscape' : width < height ? 'portrait' : 'square';
  return { aspectRatio: ratioKey, width, height, orientation };
}

/* ==================== 基礎數學工具 ==================== */

export function clamp(value, min = 0, max = 1) {
  return Math.min(max, Math.max(min, value));
}

export function lerp(a, b, t) {
  return a + (b - a) * t;
}

export function invLerp(a, b, value) {
  if (a === b) return 0;
  return clamp((value - a) / (b - a), 0, 1);
}

/** 將輸入區間 [inMin, inMax] 映射到 [outMin, outMax]，可選擇套用緩動函式 */
export function remap(value, inMin, inMax, outMin = 0, outMax = 1, easingFn = null) {
  const u = invLerp(inMin, inMax, value);
  const eased = easingFn ? easingFn(u) : u;
  return lerp(outMin, outMax, eased);
}

export function smoothstep(edge0, edge1, x) {
  const t = invLerp(edge0, edge1, x);
  return t * t * (3 - 2 * t);
}

export function degToRad(deg) {
  return (deg * Math.PI) / 180;
}

/* ==================== 專業緩動與彈簧曲線 ==================== */

export const ease = {
  linear: (t) => clamp(t),
  inQuad: (t) => {
    const x = clamp(t);
    return x * x;
  },
  outQuad: (t) => {
    const x = clamp(t);
    return 1 - (1 - x) * (1 - x);
  },
  inOutQuad: (t) => {
    const x = clamp(t);
    return x < 0.5 ? 2 * x * x : 1 - Math.pow(-2 * x + 2, 2) / 2;
  },
  inCubic: (t) => {
    const x = clamp(t);
    return x * x * x;
  },
  outCubic: (t) => {
    const x = clamp(t);
    return 1 - Math.pow(1 - x, 3);
  },
  inOutCubic: (t) => {
    const x = clamp(t);
    return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
  },
  inQuart: (t) => {
    const x = clamp(t);
    return x * x * x * x;
  },
  outQuart: (t) => {
    const x = clamp(t);
    return 1 - Math.pow(1 - x, 4);
  },
  inOutQuart: (t) => {
    const x = clamp(t);
    return x < 0.5 ? 8 * x * x * x * x : 1 - Math.pow(-2 * x + 2, 4) / 2;
  },
  inExpo: (t) => {
    const x = clamp(t);
    return x === 0 ? 0 : Math.pow(2, 10 * x - 10);
  },
  outExpo: (t) => {
    const x = clamp(t);
    return x === 1 ? 1 : 1 - Math.pow(2, -10 * x);
  },
  inOutExpo: (t) => {
    const x = clamp(t);
    if (x === 0) return 0;
    if (x === 1) return 1;
    return x < 0.5
      ? Math.pow(2, 20 * x - 10) / 2
      : (2 - Math.pow(2, -20 * x + 10)) / 2;
  },
  outBack: (t, overshoot = 1.70158) => {
    const x = clamp(t);
    const c3 = overshoot + 1;
    return 1 + c3 * Math.pow(x - 1, 3) + overshoot * Math.pow(x - 1, 2);
  },
  inOutBack: (t) => {
    const x = clamp(t);
    const c1 = 1.70158;
    const c2 = c1 * 1.525;
    return x < 0.5
      ? (Math.pow(2 * x, 2) * ((c2 + 1) * 2 * x - c2)) / 2
      : (Math.pow(2 * x - 2, 2) * ((c2 + 1) * (x * 2 - 2) + c2) + 2) / 2;
  },
  outElastic: (t) => {
    const x = clamp(t);
    if (x === 0 || x === 1) return x;
    const c4 = (2 * Math.PI) / 3;
    return Math.pow(2, -10 * x) * Math.sin((x * 10 - 0.75) * c4) + 1;
  },
};

/**
 * 解析式阻尼彈簧函式（完全決定性，輸入秒數 t >= 0 回傳趨近於 1 的平滑曲線）
 */
export function spring(t, { stiffness = 170, damping = 18, mass = 1 } = {}) {
  if (t <= 0) return 0;
  const w0 = Math.sqrt(stiffness / mass);
  const zeta = damping / (2 * Math.sqrt(stiffness * mass));
  if (zeta < 1) {
    const wd = w0 * Math.sqrt(1 - zeta * zeta);
    const env = Math.exp(-zeta * w0 * t);
    return 1 - env * (Math.cos(wd * t) + (zeta * w0 / wd) * Math.sin(wd * t));
  }
  const env = Math.exp(-w0 * t);
  return 1 - env * (1 + w0 * t);
}

/**
 * 交錯進場計算：針對第 index 個元素回傳經過緩動的 0..1 進度
 */
export function stagger(localTime, index, step = 0.12, duration = 0.55, easingFn = ease.outCubic) {
  const start = index * step;
  const u = invLerp(start, start + duration, localTime);
  return easingFn ? easingFn(u) : u;
}

/* ==================== 決定性偽亂數（PRNG） ==================== */

/** Mulberry32 決定性亂數產生器，取代 Math.random() 避免畫面閃爍 */
export function createPRNG(seed = 1337) {
  let a = seed >>> 0;
  return function next() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function randomRange(rng, min, max) {
  return min + rng() * (max - min);
}

/* ==================== 分鏡時間軸排程器 ==================== */

/**
 * 建立宣告式分鏡時間軸管理器
 * @param {Array<{id: string, title: string, start: number, end: number}>} chapters
 */
export function createTimeline(chapters = []) {
  const sorted = [...chapters].sort((a, b) => a.start - b.start);

  function getChapterAt(t) {
    if (!sorted.length) return null;
    for (let i = 0; i < sorted.length; i++) {
      const ch = sorted[i];
      const isLast = i === sorted.length - 1;
      if (t >= ch.start && (t < ch.end || (isLast && t <= ch.end + 0.001))) {
        return { ...ch, index: i };
      }
    }
    if (t < sorted[0].start) return { ...sorted[0], index: 0 };
    const last = sorted[sorted.length - 1];
    return { ...last, index: sorted.length - 1 };
  }

  /**
   * 取得時間 t 下的場景狀態，包含局部秒數 localTime、歸一化進度 progress、進出場包絡 envelope
   */
  function getState(t, fadeIn = 0.45, fadeOut = 0.45) {
    const chapter = getChapterAt(t);
    if (!chapter) {
      return { id: null, title: '', index: -1, localTime: t, duration: 1, progress: 0, envelope: 1 };
    }
    const duration = Math.max(0.001, chapter.end - chapter.start);
    const localTime = clamp(t - chapter.start, 0, duration);
    const progress = clamp(localTime / duration, 0, 1);
    const inGain = fadeIn > 0 ? ease.outCubic(invLerp(0, fadeIn, localTime)) : 1;
    const outGain = fadeOut > 0 ? ease.outCubic(invLerp(duration, duration - fadeOut, localTime)) : 1;
    return {
      ...chapter,
      localTime,
      duration,
      progress,
      inGain,
      outGain,
      envelope: Math.min(inGain, outGain),
    };
  }

  function getChapterProgress(chapterId, t) {
    const ch = sorted.find((c) => c.id === chapterId);
    if (!ch) return { active: false, localTime: 0, progress: 0, duration: 0 };
    const duration = Math.max(0.001, ch.end - ch.start);
    const active = t >= ch.start && t <= ch.end;
    const localTime = clamp(t - ch.start, 0, duration);
    return { active, localTime, progress: clamp(localTime / duration, 0, 1), duration };
  }

  return { chapters: sorted, getChapterAt, getState, getChapterProgress };
}

/* ==================== 虛擬攝影機運鏡 ==================== */

/**
 * 套用 2D 攝影機變換（建議搭配 ctx.save() / ctx.restore() 使用）
 */
export function applyCamera(ctx, width, height, { x = 0, y = 0, zoom = 1, rotate = 0 } = {}) {
  ctx.translate(width / 2, height / 2);
  if (rotate !== 0) ctx.rotate(rotate);
  if (zoom !== 1) ctx.scale(zoom, zoom);
  ctx.translate(-width / 2 - x, -height / 2 - y);
}

/* ==================== 時間碼格式化 ==================== */

export function formatTimecode(seconds, fps = 60) {
  const safe = Math.max(0, Number(seconds) || 0);
  // 先換成整數百分秒。先取小數部分會把 4.80 這類精確的音效點顯示成 4.79。
  const total = Math.floor(safe * 100 + 1e-9);
  const mins = Math.floor(total / 6000);
  const secs = Math.floor(total / 100) % 60;
  const centis = total % 100;
  const frame = Math.round(safe * fps);
  const mm = String(mins).padStart(2, '0');
  const ss = String(secs).padStart(2, '0');
  const cc = String(centis).padStart(2, '0');
  return { text: `${mm}:${ss}.${cc}`, frame };
}

export function formatDuration(seconds) {
  const safe = Math.max(0, Math.round(Number(seconds) || 0));
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${mins}:${String(secs).padStart(2, '0')}`;
}
