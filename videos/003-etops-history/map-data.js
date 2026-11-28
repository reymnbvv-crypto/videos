/**
 * 003-etops-history — 決定性航空航圖資料與球面大圓繪製模組
 * 包含簡化世界大陸輪廓、關鍵跨洋備降機場、球面大圓插值（SLERP）、
 * 等距覆蓋圈計算，以及「超出覆蓋範圍」斜紋扣空合成渲染器。
 * （所有計算皆為純決定性數學，支援任意時間點跳轉與逐格預覽）
 */

import { clamp } from '../../engine/core.js';
import { withAlpha } from '../../engine/themes.js';
import { FONT_FAMILIES, roundRectPath } from '../../engine/components.js';

const DEG = Math.PI / 180;
const RAD = 180 / Math.PI;
const EARTH_RADIUS_KM = 6371;
// 標準單發靜風巡航估算速率：420 kt ≈ 777.84 km/h（約 12.964 km/min）
const OEI_KM_PER_MIN = 420 * 1.852 / 60;

/** 簡化世界主要陸地輪廓 [lon, lat]（經緯度） */
export const CONTINENTS = [
  {
    name: 'NorthAmerica',
    points: [
      [-166, 60], [-164, 66], [-156, 71], [-141, 70], [-128, 70], [-110, 68],
      [-94, 68], [-82, 63], [-78, 53], [-66, 60], [-56, 52], [-53, 47],
      [-60, 45], [-66, 44], [-70, 42], [-75, 39], [-76, 35], [-81, 31],
      [-80, 25], [-83, 29], [-90, 29], [-97, 26], [-97, 19], [-88, 21],
      [-83, 15], [-79, 9], [-85, 10], [-93, 15], [-105, 20], [-110, 24],
      [-115, 31], [-122, 37], [-124, 42], [-124, 48], [-131, 55], [-140, 60],
      [-151, 60], [-160, 56],
    ],
  },
  {
    name: 'Baffin',
    points: [
      [-85, 72], [-72, 71], [-62, 66], [-66, 62], [-76, 64], [-82, 68],
    ],
  },
  {
    name: 'Greenland',
    points: [
      [-52, 60], [-44, 60], [-36, 66], [-22, 70], [-18, 76], [-24, 81],
      [-45, 83], [-60, 81], [-70, 77], [-60, 73], [-54, 68], [-52, 64],
    ],
  },
  {
    name: 'Iceland',
    points: [
      [-24, 64], [-22, 66], [-15, 66], [-13.5, 64.5], [-18, 63.4], [-22.5, 63.8],
    ],
  },
  {
    name: 'UK',
    points: [
      [-5.5, 50.1], [-3, 50.7], [1.5, 51.3], [1.7, 52.8], [-1.5, 55.5],
      [-3, 58.5], [-5.5, 58.2], [-5, 55], [-4.5, 51.8],
    ],
  },
  {
    name: 'Ireland',
    points: [
      [-10, 51.8], [-9.5, 54.3], [-6.2, 55.2], [-6, 52.2],
    ],
  },
  {
    name: 'SouthAmerica',
    points: [
      [-79, 9], [-72, 11], [-62, 10], [-50, 1], [-35, -6], [-38, -14],
      [-41, -22], [-48, -26], [-54, -35], [-63, -40], [-66, -48], [-68, -55],
      [-74, -52], [-73, -40], [-71, -30], [-71, -18], [-81, -5], [-79, 2],
    ],
  },
  {
    name: 'Europe',
    points: [
      [-9, 37], [-9, 43], [-2, 43.5], [-4.5, 48], [2, 51], [8.5, 54],
      [10, 57.5], [14, 54], [20, 55], [24, 60], [21, 65], [29, 70],
      [40, 67], [58, 69], [60, 52], [46, 46], [39, 45], [30, 46],
      [27, 41], [23, 37], [19, 40], [14, 45], [16, 40], [12, 41],
      [9, 44], [3, 43], [-5, 36],
    ],
  },
  {
    name: 'Scandinavia',
    points: [
      [5, 60], [6, 62.5], [11, 65], [16, 69], [28, 71], [31, 69],
      [25, 65], [20, 63], [18, 59], [13, 55.5], [10.5, 59], [7, 58],
    ],
  },
  {
    name: 'Africa',
    points: [
      [-17, 15], [-13, 28], [-6, 36], [10, 37], [25, 32], [33, 31],
      [39, 21], [43, 12], [51, 12], [45, 2], [40, -10], [35, -24],
      [28, -33], [18, -34], [14, -22], [12, -12], [9, 3], [2, 6],
      [-8, 5], [-15, 11],
    ],
  },
  {
    name: 'Madagascar',
    points: [
      [44, -25], [47, -25], [50, -15], [49, -12], [44, -18],
    ],
  },
  {
    name: 'Asia',
    points: [
      [35, 36], [42, 41], [48, 46], [60, 52], [60, 69], [74, 72],
      [104, 77], [136, 72], [170, 69], [179, 65], [163, 59], [156, 51],
      [141, 53], [136, 44], [129, 35], [124, 39], [120, 35], [122, 30],
      [115, 22], [108, 21], [109, 12], [104, 1], [100, 7], [98, 16],
      [90, 22], [80, 8], [72, 20], [66, 25], [57, 25], [51, 29],
      [59, 22], [50, 14], [43, 13], [35, 29], [35, 36],
    ],
  },
  {
    name: 'Japan',
    points: [
      [130, 31], [135, 34], [140.5, 35.5], [142, 40], [145, 44],
      [141, 45], [139, 39], [136, 36], [131, 34],
    ],
  },
  {
    name: 'Taiwan',
    points: [[120.2, 22], [121.9, 25.2], [121.6, 22.8]],
  },
  {
    name: 'Philippines',
    points: [[120, 18], [122.5, 16], [126, 8], [122, 7], [120, 14]],
  },
  {
    name: 'Indonesia',
    points: [
      [95.5, 5.5], [105, -5.5], [115, -8.5], [120, -8.5], [116, -6], [106, -6], [99, 2],
    ],
  },
  {
    name: 'Borneo',
    points: [[109, 1], [116, 6.5], [119, 4], [116, -3.5], [111, -3]],
  },
  {
    name: 'NewGuinea',
    points: [[132, -2], [141, -2.5], [150, -10], [146, -9.5], [138, -7], [133, -4]],
  },
  {
    name: 'Australia',
    points: [
      [114, -22], [122, -17], [131, -12], [137, -15], [142, -11], [146, -18],
      [153, -27], [150, -37], [140, -38], [131, -32], [115, -34], [113, -26],
    ],
  },
  {
    name: 'NewZealandNorth',
    points: [[173, -35], [178, -37.5], [176, -41], [174, -39]],
  },
  {
    name: 'NewZealandSouth',
    points: [[173, -41], [171, -44], [167, -46.5], [168, -44], [171, -41.5]],
  },
  {
    name: 'Antarctica',
    points: [
      [-180, -76], [-150, -75], [-120, -73], [-90, -72], [-62, -64], [-55, -67],
      [-35, -76], [-10, -71], [20, -70], [55, -67], [85, -67], [115, -66],
      [145, -67], [170, -72], [180, -75], [180, -85], [-180, -85],
    ],
  },
];

/** 關鍵跨洋樞紐與 ETOPS 備降機場清單 */
export const AIRPORTS = {
  // 北大西洋與北美東岸
  BOS: { code: 'BOS', name: '波士頓', lat: 42.36, lon: -71.01, labelDir: 'left' },
  JFK: { code: 'JFK', name: '紐約', lat: 40.64, lon: -73.78, labelDir: 'bottom-left' },
  YQX: { code: 'YQX', name: '甘德', lat: 48.94, lon: -54.57, labelDir: 'bottom-right' },
  YYR: { code: 'YYR', name: '鵝灣', lat: 53.32, lon: -60.43, labelDir: 'left' },
  SFJ: { code: 'SFJ', name: '格陵蘭', lat: 67.01, lon: -50.71, labelDir: 'top' },
  KEF: { code: 'KEF', name: '冰島', lat: 63.99, lon: -22.61, labelDir: 'right' },
  SNN: { code: 'SNN', name: '香農', lat: 52.70, lon: -8.92, labelDir: 'left' },
  TER: { code: 'TER', name: '亞速群島', lat: 38.76, lon: -27.09, labelDir: 'bottom' },
  BDA: { code: 'BDA', name: '百慕達', lat: 32.36, lon: -64.68, labelDir: 'right' },
  LHR: { code: 'LHR', name: '倫敦', lat: 51.47, lon: -0.45, labelDir: 'top' },
  CDG: { code: 'CDG', name: '巴黎', lat: 49.01, lon: 2.55, labelDir: 'right' },
  LIS: { code: 'LIS', name: '里斯本', lat: 38.78, lon: -9.14, labelDir: 'bottom' },
  FRA: { code: 'FRA', name: '法蘭克福', lat: 50.03, lon: 8.57, labelDir: 'right' },
  MIA: { code: 'MIA', name: '邁阿密', lat: 25.79, lon: -80.29, labelDir: 'left' },
  ORD: { code: 'ORD', name: '芝加哥', lat: 41.97, lon: -87.91, labelDir: 'left' },
  // 太平洋與亞洲
  LAX: { code: 'LAX', name: '洛杉磯', lat: 33.94, lon: -118.41, labelDir: 'right' },
  SFO: { code: 'SFO', name: '舊金山', lat: 37.62, lon: -122.38, labelDir: 'top-left' },
  ANC: { code: 'ANC', name: '安克拉治', lat: 61.17, lon: -150.00, labelDir: 'right' },
  HNL: { code: 'HNL', name: '檀香山', lat: 21.32, lon: -157.92, labelDir: 'right' },
  MDY: { code: 'MDY', name: '中途島', lat: 28.20, lon: -177.38, labelDir: 'top' },
  AWK: { code: 'AWK', name: '威克島', lat: 19.28, lon: 166.64, labelDir: 'right' },
  GUM: { code: 'GUM', name: '關島', lat: 13.48, lon: 144.80, labelDir: 'bottom' },
  HND: { code: 'HND', name: '東京', lat: 35.55, lon: 139.78, labelDir: 'right' },
  TPE: { code: 'TPE', name: '台北', lat: 25.08, lon: 121.23, labelDir: 'left' },
  SIN: { code: 'SIN', name: '新加坡', lat: 1.36, lon: 103.99, labelDir: 'left' },
  SYD: { code: 'SYD', name: '雪梨', lat: -33.95, lon: 151.18, labelDir: 'left' },
  AKL: { code: 'AKL', name: '奧克蘭', lat: -37.01, lon: 174.79, labelDir: 'bottom-right' },
  PER: { code: 'PER', name: '伯斯', lat: -31.94, lon: 115.97, labelDir: 'left' },
  NAN: { code: 'NAN', name: '斐濟', lat: -17.76, lon: 177.44, labelDir: 'left' },
  PPT: { code: 'PPT', name: '大溪地', lat: -17.56, lon: -149.61, labelDir: 'right' },
  IPC: { code: 'IPC', name: '復活節島', lat: -27.16, lon: -109.42, labelDir: 'bottom' },
  SCL: { code: 'SCL', name: '聖地牙哥', lat: -33.39, lon: -70.79, labelDir: 'left' },
  // 歐亞非南美與極區
  DXB: { code: 'DXB', name: '杜拜', lat: 25.25, lon: 55.36, labelDir: 'right' },
  DEL: { code: 'DEL', name: '德里', lat: 28.56, lon: 77.10, labelDir: 'right' },
  JNB: { code: 'JNB', name: '約翰尼斯堡', lat: -26.14, lon: 28.25, labelDir: 'right' },
  MRU: { code: 'MRU', name: '模里西斯', lat: -20.43, lon: 57.68, labelDir: 'right' },
  GRU: { code: 'GRU', name: '聖保羅', lat: -23.43, lon: -46.47, labelDir: 'right' },
  EZE: { code: 'EZE', name: '布宜諾斯艾利斯', lat: -34.82, lon: -58.54, labelDir: 'right' },
  SID: { code: 'SID', name: '維德角', lat: 16.74, lon: -22.95, labelDir: 'left' },
  DSS: { code: 'DSS', name: '達卡', lat: 14.67, lon: -17.07, labelDir: 'right' },
  SVO: { code: 'SVO', name: '莫斯科', lat: 55.97, lon: 37.41, labelDir: 'top' },
  NOZ: { code: 'NOZ', name: '西伯利亞', lat: 53.81, lon: 86.88, labelDir: 'top' },
  YZF: { code: 'YZF', name: '耶洛奈夫', lat: 62.46, lon: -114.44, labelDir: 'left' },
  LYR: { code: 'LYR', name: '斯瓦爾巴', lat: 78.25, lon: 15.47, labelDir: 'bottom-right' },
  PKC: { code: 'PKC', name: '堪察加', lat: 53.17, lon: 158.45, labelDir: 'right' },
};

/** 常用備降機場群組 */
export const AIRPORT_GROUPS = {
  northAtlantic: ['BOS', 'JFK', 'YQX', 'YYR', 'SFJ', 'KEF', 'SNN', 'TER', 'BDA', 'LHR', 'CDG', 'LIS'],
  pacific: ['LAX', 'SFO', 'ANC', 'HNL', 'MDY', 'AWK', 'GUM', 'HND', 'TPE', 'SYD', 'AKL', 'NAN', 'PPT', 'PKC'],
  global: [
    'BOS', 'JFK', 'ORD', 'MIA', 'LAX', 'SFO', 'ANC', 'YQX', 'SFJ', 'KEF',
    'LHR', 'CDG', 'LIS', 'FRA', 'TER', 'BDA', 'SID', 'DSS', 'DXB', 'DEL',
    'SVO', 'NOZ', 'YZF', 'LYR', 'PKC', 'HND', 'TPE', 'SIN', 'GUM', 'HNL',
    'MDY', 'AWK', 'NAN', 'PPT', 'SYD', 'AKL', 'PER', 'MRU', 'JNB', 'GRU',
    'EZE', 'SCL', 'IPC',
  ],
};

/** 預設三種航圖視窗設定 */
export const MAP_PRESETS = {
  northAtlantic: { centerLon: -34, lonSpan: 112, minLat: 24, maxLat: 74 },
  pacific: { centerLon: 182, lonSpan: 175, minLat: -48, maxLat: 68 },
  global: { centerLon: 12, lonSpan: 360, minLat: -72, maxLat: 80 },
};

/** 將經度差標準化至 [-180, 180] */
function wrapDeltaLon(dlon) {
  let d = ((dlon + 180) % 360 + 360) % 360 - 180;
  return d;
}

/**
 * 建立地圖投影物件（等距經緯微調，支援任意中心經度，避免太平洋跨換日線撕裂）
 */
export function createMapProjection(presetOrBounds, rect) {
  const b = typeof presetOrBounds === 'string'
    ? (MAP_PRESETS[presetOrBounds] || MAP_PRESETS.global)
    : presetOrBounds;
  const { centerLon, lonSpan, minLat, maxLat } = b;
  const latSpan = maxLat - minLat;

  return {
    rect,
    bounds: b,
    project(lon, lat) {
      const dLon = wrapDeltaLon(lon - centerLon);
      const nx = (dLon + lonSpan / 2) / lonSpan;
      const ny = (maxLat - lat) / latSpan;
      return {
        x: rect.x + nx * rect.w,
        y: rect.y + ny * rect.h,
        dLon,
      };
    },
    isJump(lonA, lonB) {
      const a = wrapDeltaLon(lonA - centerLon);
      const bLon = wrapDeltaLon(lonB - centerLon);
      return Math.abs(bLon - a) > 150;
    },
  };
}

/**
 * 球面大圓航線插值（SLERP）：回傳 [{ lon, lat }, ...]
 */
export function greatCirclePoints(lat1, lon1, lat2, lon2, steps = 56) {
  const phi1 = lat1 * DEG;
  const lam1 = lon1 * DEG;
  const phi2 = lat2 * DEG;
  const lam2 = lon2 * DEG;

  const x1 = Math.cos(phi1) * Math.cos(lam1);
  const y1 = Math.cos(phi1) * Math.sin(lam1);
  const z1 = Math.sin(phi1);

  const x2 = Math.cos(phi2) * Math.cos(lam2);
  const y2 = Math.cos(phi2) * Math.sin(lam2);
  const z2 = Math.sin(phi2);

  const dot = clamp(x1 * x2 + y1 * y2 + z1 * z2, -1, 1);
  const omega = Math.acos(dot);
  const sinO = Math.sin(omega);

  const pts = [];
  for (let i = 0; i <= steps; i++) {
    const f = i / steps;
    let x, y, z;
    if (sinO < 1e-6) {
      x = x1;
      y = y1;
      z = z1;
    } else {
      const a = Math.sin((1 - f) * omega) / sinO;
      const b = Math.sin(f * omega) / sinO;
      x = a * x1 + b * x2;
      y = a * y1 + b * y2;
      z = a * z1 + b * z2;
    }
    const lat = Math.atan2(z, Math.hypot(x, y)) * RAD;
    const lon = Math.atan2(y, x) * RAD;
    pts.push({ lon, lat });
  }
  return pts;
}

/**
 * 計算以單發靜風巡航速率換算之真實球面等距圓經緯度點列
 */
export function rangeCirclePoints(centerLat, centerLon, minutes, steps = 64) {
  const distKm = Math.max(0, minutes) * OEI_KM_PER_MIN;
  const angularDist = Math.min(distKm / EARTH_RADIUS_KM, Math.PI * 0.92);
  const phi1 = centerLat * DEG;
  const lam1 = centerLon * DEG;
  const sinP1 = Math.sin(phi1);
  const cosP1 = Math.cos(phi1);
  const sinD = Math.sin(angularDist);
  const cosD = Math.cos(angularDist);

  const pts = [];
  for (let i = 0; i <= steps; i++) {
    const brng = (i / steps) * Math.PI * 2;
    const phi2 = Math.asin(clamp(sinP1 * cosD + cosP1 * sinD * Math.cos(brng), -1, 1));
    const lam2 = lam1 + Math.atan2(
      Math.sin(brng) * sinD * cosP1,
      cosD - sinP1 * Math.sin(phi2)
    );
    let lon = lam2 * RAD;
    lon = ((lon + 180) % 360 + 360) % 360 - 180;
    pts.push({ lon, lat: phi2 * RAD });
  }
  return pts;
}

/** 建立航圖專用的離屏合成暫存畫布（由 setup() 預先建立以確保 render() 零配置且決定性） */
export function createMapScratchCanvas(w = 1920, h = 1080) {
  if (typeof document === 'undefined') return null;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return c;
}

/** 依投影繪製多邊形（支援跨換日線分段與自動平移副本） */
function tracePolygonOnProjection(ctx, points, proj, lonShift = 0) {
  let started = false;
  let prevLon = null;
  for (let i = 0; i < points.length; i++) {
    const rawLon = points[i][0];
    const lat = points[i][1];
    const p = proj.project(rawLon, lat);
    const x = p.x + (lonShift / proj.bounds.lonSpan) * proj.rect.w;
    if (!started || (prevLon !== null && proj.isJump(prevLon, rawLon))) {
      ctx.moveTo(x, p.y);
      started = true;
    } else {
      ctx.lineTo(x, p.y);
    }
    prevLon = rawLon;
  }
  ctx.closePath();
}

/** 繪製航圖底盤（深海漸層、經緯網格、大陸塊與精緻邊框） */
export function drawAviationMapBase(ctx, proj, theme, {
  gridStepLon = 20,
  gridStepLat = 15,
  cornerRadius = 18,
  badgeText = '航圖示意 · 靜風單發估算',
  alpha = 1,
} = {}) {
  const { x, y, w, h } = proj.rect;
  ctx.save();
  ctx.globalAlpha *= clamp(alpha);

  // 圓角裁切視窗
  roundRectPath(ctx, x, y, w, h, cornerRadius);
  const seaGrad = ctx.createLinearGradient(x, y, x, y + h);
  seaGrad.addColorStop(0, '#091526');
  seaGrad.addColorStop(0.5, '#0C1D34');
  seaGrad.addColorStop(1, '#081322');
  ctx.fillStyle = seaGrad;
  ctx.fill();

  ctx.save();
  roundRectPath(ctx, x, y, w, h, cornerRadius);
  ctx.clip();

  // 經緯航圖網格
  ctx.strokeStyle = withAlpha(theme.accent, 0.11);
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let lon = -180; lon <= 180; lon += gridStepLon) {
    const pTop = proj.project(lon, proj.bounds.maxLat);
    const pBot = proj.project(lon, proj.bounds.minLat);
    ctx.moveTo(pTop.x, pTop.y);
    ctx.lineTo(pBot.x, pBot.y);
  }
  for (let lat = -60; lat <= 75; lat += gridStepLat) {
    if (lat < proj.bounds.minLat || lat > proj.bounds.maxLat) continue;
    const pL = proj.project(proj.bounds.centerLon - proj.bounds.lonSpan / 2, lat);
    const py = pL.y;
    ctx.moveTo(x, py);
    ctx.lineTo(x + w, py);
  }
  ctx.stroke();

  // 赤道微微加亮
  if (proj.bounds.minLat <= 0 && proj.bounds.maxLat >= 0) {
    const eqY = proj.project(proj.bounds.centerLon, 0).y;
    ctx.strokeStyle = withAlpha(theme.accent, 0.22);
    ctx.setLineDash([8, 8]);
    ctx.beginPath();
    ctx.moveTo(x, eqY);
    ctx.lineTo(x + w, eqY);
    ctx.stroke();
    ctx.setLineDash([]);
  }

  // 大陸塊填充與發光海岸線
  ctx.fillStyle = '#182D49';
  ctx.strokeStyle = withAlpha(theme.accent, 0.36);
  ctx.lineWidth = 1.4;
  for (const cont of CONTINENTS) {
    ctx.beginPath();
    tracePolygonOnProjection(ctx, cont.points, proj, 0);
    ctx.fill();
    ctx.stroke();
  }

  ctx.restore();

  // 外框光邊
  roundRectPath(ctx, x, y, w, h, cornerRadius);
  ctx.strokeStyle = withAlpha(theme.accent, 0.35);
  ctx.lineWidth = 1.8;
  ctx.stroke();

  // 右下角「示意」小角標（遵守事實查核透明標示規範）
  if (badgeText) {
    ctx.font = `600 18px ${FONT_FAMILIES.mono}`;
    const tw = ctx.measureText(badgeText).width + 24;
    const bx = x + w - tw - 14;
    const by = y + h - 38;
    roundRectPath(ctx, bx, by, tw, 28, 6);
    ctx.fillStyle = 'rgba(8, 17, 30, 0.82)';
    ctx.fill();
    ctx.strokeStyle = withAlpha(theme.accent, 0.3);
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.fillStyle = withAlpha(theme.textMuted, 0.92);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(badgeText, bx + tw / 2, by + 14.5);
  }

  ctx.restore();
}

/**
 * 決定性繪製 ETOPS 覆蓋圈與「超出覆蓋範圍」斜紋警示區
 * 使用預建離屏畫布先鋪斜紋、再以 destination-out 挖空球面等距圈，精準呈現未覆蓋孤島！
 */
export function drawEtopsCoverageLayer(ctx, proj, airportCodes, minutes, {
  scratchCanvas = null,
  theme,
  showUncovered = true,
  uncoveredColor = '#EF4444',
  ringColor = '#38BDF8',
  ringFillAlpha = 0.08,
  ringStrokeAlpha = 0.42,
  uncoveredAlpha = 0.34,
  cornerRadius = 18,
} = {}) {
  const { x, y, w, h } = proj.rect;
  const circles = airportCodes
    .map((code) => AIRPORTS[code])
    .filter(Boolean)
    .map((ap) => ({ ap, pts: rangeCirclePoints(ap.lat, ap.lon, minutes, 60) }));

  // 輔助：把單一球面圓依跨換日線正確分片畫到目標 ctx
  const traceCircle = (targetCtx, pts, offsetX = 0, offsetY = 0) => {
    const pxPerDegLon = w / proj.bounds.lonSpan;
    // 解開經度跳躍（避免跨換日線多邊形拉錯）
    const unwrapped = [];
    let accShift = 0;
    for (let i = 0; i < pts.length; i++) {
      let dLon = wrapDeltaLon(pts[i].lon - proj.bounds.centerLon);
      if (i > 0) {
        const prev = unwrapped[i - 1].uLon;
        while (dLon + accShift - prev > 180) accShift -= 360;
        while (dLon + accShift - prev < -180) accShift += 360;
      }
      unwrapped.push({ uLon: dLon + accShift, lat: pts[i].lat });
    }

    // 繪製原副本與左右 ±360 副本（確保靠近地圖邊緣的大覆蓋圈無縫包覆）
    const shifts = proj.bounds.lonSpan >= 350 ? [-360, 0, 360] : [0];
    for (const sh of shifts) {
      targetCtx.beginPath();
      for (let i = 0; i < unwrapped.length; i++) {
        const px = x + ((unwrapped[i].uLon + sh + proj.bounds.lonSpan / 2) * pxPerDegLon) - offsetX;
        const py = y + ((proj.bounds.maxLat - unwrapped[i].lat) / (proj.bounds.maxLat - proj.bounds.minLat)) * h - offsetY;
        if (i === 0) targetCtx.moveTo(px, py);
        else targetCtx.lineTo(px, py);
      }
      targetCtx.closePath();
      targetCtx.fill();
    }
  };

  ctx.save();
  roundRectPath(ctx, x, y, w, h, cornerRadius);
  ctx.clip();

  // 1. 若啟用「超出覆蓋範圍」底紋：用 scratch canvas 精準挖出未覆蓋區域
  if (showUncovered && scratchCanvas && minutes > 0) {
    const sw = Math.ceil(w);
    const sh = Math.ceil(h);
    if (scratchCanvas.width < sw || scratchCanvas.height < sh) {
      scratchCanvas.width = Math.max(scratchCanvas.width, sw);
      scratchCanvas.height = Math.max(scratchCanvas.height, sh);
    }
    const sctx = scratchCanvas.getContext('2d');
    sctx.save();
    sctx.clearRect(0, 0, sw, sh);

    // 鋪滿半透明警示底色與斜紋
    sctx.fillStyle = withAlpha(uncoveredColor, uncoveredAlpha * 0.55);
    sctx.fillRect(0, 0, sw, sh);
    sctx.strokeStyle = withAlpha(uncoveredColor, uncoveredAlpha * 1.15);
    sctx.lineWidth = 2;
    sctx.beginPath();
    for (let d = -sh; d < sw + sh; d += 18) {
      sctx.moveTo(d, 0);
      sctx.lineTo(d - sh, sh);
    }
    sctx.stroke();

    // 挖空所有合格機場的大圓覆蓋圈
    sctx.globalCompositeOperation = 'destination-out';
    sctx.fillStyle = '#000000';
    for (const { pts } of circles) {
      traceCircle(sctx, pts, x, y);
    }

    // 也挖空陸地（讓警示斜紋乾淨地只浮現在洋面上，不蓋髒陸地！）
    sctx.fillStyle = '#000000';
    for (const cont of CONTINENTS) {
      if (cont.name === 'Antarctica') continue;
      sctx.save();
      sctx.translate(-x, -y);
      sctx.beginPath();
      tracePolygonOnProjection(sctx, cont.points, proj, 0);
      sctx.fill();
      sctx.restore();
    }
    sctx.restore();

    ctx.drawImage(scratchCanvas, 0, 0, sw, sh, x, y, w, h);
  }

  // 2. 繪製柔和的青藍色覆蓋圓輪廓
  if (minutes > 0) {
    const pxPerDegLon = w / proj.bounds.lonSpan;
    ctx.fillStyle = withAlpha(ringColor, ringFillAlpha);
    ctx.strokeStyle = withAlpha(ringColor, ringStrokeAlpha);
    ctx.lineWidth = 1.4;
    ctx.setLineDash([6, 5]);
    for (const { pts } of circles) {
      const unwrapped = [];
      let accShift = 0;
      for (let i = 0; i < pts.length; i++) {
        let dLon = wrapDeltaLon(pts[i].lon - proj.bounds.centerLon);
        if (i > 0) {
          const prev = unwrapped[i - 1].uLon;
          while (dLon + accShift - prev > 180) accShift -= 360;
          while (dLon + accShift - prev < -180) accShift += 360;
        }
        unwrapped.push({ uLon: dLon + accShift, lat: pts[i].lat });
      }
      const shifts = proj.bounds.lonSpan >= 350 ? [-360, 0, 360] : [0];
      for (const sh of shifts) {
        ctx.beginPath();
        for (let i = 0; i < unwrapped.length; i++) {
          const px = x + ((unwrapped[i].uLon + sh + proj.bounds.lonSpan / 2) * pxPerDegLon);
          const py = y + ((proj.bounds.maxLat - unwrapped[i].lat) / (proj.bounds.maxLat - proj.bounds.minLat)) * h;
          if (i === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      }
    }
    ctx.setLineDash([]);
  }

  ctx.restore();
}

/** 繪製機場座標光點與代號標籤 */
export function drawAirportMarkers(ctx, proj, airportCodes, {
  color = '#38BDF8',
  showNames = true,
  highlightCodes = [],
  highlightColor = '#F5B942',
  cornerRadius = 18,
} = {}) {
  const { x, y, w, h } = proj.rect;
  const hiSet = new Set(highlightCodes);

  ctx.save();
  roundRectPath(ctx, x, y, w, h, cornerRadius);
  ctx.clip();

  for (const code of airportCodes) {
    const ap = AIRPORTS[code];
    if (!ap) continue;
    const p = proj.project(ap.lon, ap.lat);
    if (p.x < x + 6 || p.x > x + w - 6 || p.y < y + 6 || p.y > y + h - 6) continue;

    const isHi = hiSet.has(code);
    const c = isHi ? highlightColor : color;

    ctx.fillStyle = withAlpha(c, 0.28);
    ctx.beginPath();
    ctx.arc(p.x, p.y, isHi ? 10 : 6.5, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = c;
    ctx.beginPath();
    ctx.arc(p.x, p.y, isHi ? 4.5 : 3.2, 0, Math.PI * 2);
    ctx.fill();

    if (showNames || isHi) {
      const label = isHi ? `${ap.name} (${ap.code})` : ap.name;
      ctx.font = `${isHi ? 700 : 600} ${isHi ? 20 : 17}px ${FONT_FAMILIES.sans}`;
      const tw = ctx.measureText(label).width;
      const dir = ap.labelDir || 'right';

      let lx = p.x + 11;
      let ly = p.y - 1;
      let align = 'left';
      if (dir === 'left') {
        lx = p.x - 11;
        align = 'right';
      } else if (dir === 'top') {
        lx = p.x;
        ly = p.y - 16;
        align = 'center';
      } else if (dir === 'bottom') {
        lx = p.x;
        ly = p.y + 18;
        align = 'center';
      } else if (dir === 'top-left') {
        lx = p.x - 10;
        ly = p.y - 12;
        align = 'right';
      } else if (dir === 'bottom-left') {
        lx = p.x - 10;
        ly = p.y + 14;
        align = 'right';
      } else if (dir === 'bottom-right') {
        lx = p.x + 10;
        ly = p.y + 14;
        align = 'left';
      }

      // 防止靠近視窗左右邊界時標籤被裁切
      if (align === 'left' && lx + tw > x + w - 12) {
        lx = p.x - 11;
        align = 'right';
      } else if (align === 'right' && lx - tw < x + 12) {
        lx = p.x + 11;
        align = 'left';
      }

      ctx.textAlign = align;
      ctx.textBaseline = 'middle';
      ctx.fillStyle = 'rgba(6, 14, 26, 0.85)';
      ctx.fillText(label, lx + 1.5, ly + 1.5);
      ctx.fillStyle = isHi ? '#FFF7E0' : 'rgba(226, 240, 255, 0.9)';
      ctx.fillText(label, lx, ly);
    }
  }

  ctx.restore();
}

/**
 * 繪製兩座機場（或多重航點）之間的球面大圓航線與動態航機光標
 */
export function drawGreatCircleRoute(ctx, proj, waypointCodes, {
  progress = 1,
  color = '#38BDF8',
  lineWidth = 3.2,
  dashed = false,
  glow = true,
  showPlane = true,
  cornerRadius = 18,
} = {}) {
  if (waypointCodes.length < 2 || progress <= 0.001) return;
  const { x, y, w, h } = proj.rect;

  // 串接各航段的大圓點列
  const allPts = [];
  for (let i = 0; i < waypointCodes.length - 1; i++) {
    const a = AIRPORTS[waypointCodes[i]];
    const b = AIRPORTS[waypointCodes[i + 1]];
    if (!a || !b) continue;
    const seg = greatCirclePoints(a.lat, a.lon, b.lat, b.lon, 40);
    if (i > 0) seg.shift();
    allPts.push(...seg);
  }
  if (allPts.length < 2) return;

  const maxIdx = clamp(progress, 0, 1) * (allPts.length - 1);
  const whole = Math.floor(maxIdx);
  const frac = maxIdx - whole;

  const screenPts = [];
  for (let i = 0; i <= whole; i++) {
    const pt = allPts[i];
    const p = proj.project(pt.lon, pt.lat);
    const jump = i > 0 && proj.isJump(allPts[i - 1].lon, pt.lon);
    screenPts.push({ x: p.x, y: p.y, jump });
  }
  if (whole < allPts.length - 1 && frac > 0.001) {
    const a = allPts[whole];
    const b = allPts[whole + 1];
    if (!proj.isJump(a.lon, b.lon)) {
      const pa = proj.project(a.lon, a.lat);
      const pb = proj.project(b.lon, b.lat);
      screenPts.push({
        x: pa.x + (pb.x - pa.x) * frac,
        y: pa.y + (pb.y - pa.y) * frac,
        jump: false,
      });
    }
  }

  ctx.save();
  roundRectPath(ctx, x, y, w, h, cornerRadius);
  ctx.clip();

  const strokePath = () => {
    ctx.beginPath();
    for (let i = 0; i < screenPts.length; i++) {
      if (i === 0 || screenPts[i].jump) ctx.moveTo(screenPts[i].x, screenPts[i].y);
      else ctx.lineTo(screenPts[i].x, screenPts[i].y);
    }
    ctx.stroke();
  };

  if (dashed) ctx.setLineDash([10, 7]);

  if (glow) {
    ctx.strokeStyle = withAlpha(color, 0.25);
    ctx.lineWidth = lineWidth * 3;
    ctx.lineCap = 'round';
    strokePath();
  }

  ctx.strokeStyle = color;
  ctx.lineWidth = lineWidth;
  ctx.lineCap = 'round';
  strokePath();
  ctx.setLineDash([]);

  // 航機光標沿切線指向前進方向
  if (showPlane && screenPts.length >= 2) {
    const tip = screenPts[screenPts.length - 1];
    const prev = screenPts[Math.max(0, screenPts.length - 3)];
    const angle = Math.atan2(tip.y - prev.y, tip.x - prev.x);

    ctx.save();
    ctx.translate(tip.x, tip.y);
    ctx.rotate(angle);
    ctx.fillStyle = '#FFFFFF';
    ctx.shadowColor = color;
    ctx.shadowBlur = 12;
    ctx.beginPath();
    ctx.moveTo(12, 0);
    ctx.lineTo(-7, -7);
    ctx.lineTo(-3, 0);
    ctx.lineTo(-7, 7);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  ctx.restore();
}
