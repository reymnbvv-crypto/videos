/**
 * 006-climate-hygiene — 後半部完整分鏡（第 4～7 幕：145.89s–274.00s）
 *  - 第 4 幕 04-indoor-care (145.89–194.51s)：冷氣進出對比（ASHRAE）＋台灣北部／東北部冬季濕冷＋Harvard Health／AAD 溫和照護三步驟
 *  - 第 5 幕 05-toilet-context (194.51–223.88s)：極寒戶外水源設施限制實景（cold-camp）＋蘇格蘭惠特霍恩苔蘚片考古檔案（Future Museum，保留「可能」）
 *  - 第 6 幕 06-perianal-care (223.88–248.17s)：肛周兩種局部刺激臨床剖面對照（殘留消化酶 vs. 反覆用力擦拭／刺激產品）
 *  - 第 7 幕 07-takeaway (248.17–274.00s)：日常三原則收束（彈性沐浴與保濕、溫水輕柔拍乾、CDC 肥皂流水洗手）與引用總結
 */

import { clamp, ease, lerp, stagger } from '../../engine/core.js';
import { withAlpha } from '../../engine/themes.js';
import {
  FONT_FAMILIES,
  drawImageFrame,
  drawProgressRing,
  drawSurfaceCard,
  drawWrappedText,
  roundRectPath,
} from '../../engine/components.js';
import {
  PALETTE,
  drawEditorialHeader,
  drawPillBadge,
} from './charts-gfx.js';

/* ============================================================================
 * 迷你共用插畫元件（第 4～7 幕專用，100% 決定性純函式）
 * ========================================================================== */

/** 繪製台灣簡化輪廓與冬季東北季風迎風面示意（北部／東北部偏濕冷） */
function drawTaiwanWinterMiniMap(ctx, x, y, w, h, t) {
  ctx.save();
  roundRectPath(ctx, x, y, w, h, 14);
  ctx.fillStyle = PALETTE.paperDeep;
  ctx.fill();
  ctx.strokeStyle = PALETTE.border;
  ctx.lineWidth = 1.2;
  ctx.stroke();

  // 簡化台灣島嶼輪廓（靠左居中）
  const cx = x + w * 0.44;
  const cy = y + h * 0.54;
  const sc = Math.min(w, h) * 0.0062;

  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(sc, sc);
  ctx.beginPath();
  ctx.moveTo(8, -68);
  ctx.bezierCurveTo(28, -56, 36, -24, 24, 18);
  ctx.bezierCurveTo(16, 46, 6, 66, -2, 72);
  ctx.bezierCurveTo(-12, 62, -26, 36, -32, 6);
  ctx.bezierCurveTo(-36, -24, -20, -52, 8, -68);
  ctx.closePath();
  ctx.fillStyle = '#DED6C6';
  ctx.fill();
  ctx.strokeStyle = withAlpha(PALETTE.ink, 0.34);
  ctx.lineWidth = 1.8 / sc;
  ctx.stroke();

  // 北部與東北部迎風面冷藍高光區
  ctx.save();
  ctx.clip();
  const northGrad = ctx.createRadialGradient(14, -44, 6, 10, -34, 52);
  northGrad.addColorStop(0, withAlpha(PALETTE.cool, 0.78));
  northGrad.addColorStop(1, withAlpha(PALETTE.cool, 0.02));
  ctx.fillStyle = northGrad;
  ctx.fillRect(-45, -75, 95, 72);
  ctx.restore();
  ctx.restore();

  // 東北季風三道流動箭頭（由右上吹向北／東北部）
  for (let i = 0; i < 3; i++) {
    const phase = ((t * 0.72) + i * 0.33) % 1;
    const ax0 = x + w * (0.76 + i * 0.06) - phase * 18;
    const ay0 = y + h * (0.18 + i * 0.14) + phase * 12;
    const ax1 = ax0 - 24;
    const ay1 = ay0 + 16;
    const aAlpha = Math.sin(phase * Math.PI) * 0.85;

    ctx.strokeStyle = withAlpha(PALETTE.cool, aAlpha);
    ctx.lineWidth = 2.4;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(ax0, ay0);
    ctx.lineTo(ax1, ay1);
    ctx.stroke();

    // 箭頭尖端
    ctx.beginPath();
    ctx.moveTo(ax1 + 7, ay1 - 1);
    ctx.lineTo(ax1, ay1);
    ctx.lineTo(ax1 + 3, ay1 - 7);
    ctx.stroke();
  }

  // 右下簡短標籤
  ctx.font = `700 14px ${FONT_FAMILIES.sans}`;
  ctx.fillStyle = PALETTE.cool;
  ctx.textAlign = 'right';
  ctx.textBaseline = 'bottom';
  ctx.fillText('東北迎風面', x + w - 12, y + h - 10);

  ctx.restore();
}

/** 繪製冷氣除濕微循環小圖示（冷排凝結水滴） */
function drawAcDehumidifyIcon(ctx, cx, cy, r, t, color) {
  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.fillStyle = withAlpha(color, 0.12);
  ctx.fill();
  ctx.strokeStyle = withAlpha(color, 0.35);
  ctx.lineWidth = 1.6;
  ctx.stroke();

  // 簡約冷氣出風口外框
  ctx.strokeStyle = color;
  ctx.lineWidth = 2.2;
  roundRectPath(ctx, cx - r * 0.52, cy - r * 0.38, r * 1.04, r * 0.42, 4);
  ctx.stroke();

  // 三顆微距凝結水滴向下飄落
  for (let i = -1; i <= 1; i++) {
    const cyc = ((t * 0.9) + (i + 1) * 0.33) % 1;
    const dx = cx + i * r * 0.28;
    const dy = cy + r * 0.14 + cyc * r * 0.36;
    ctx.fillStyle = withAlpha(color, 0.85 * Math.sin(cyc * Math.PI));
    ctx.beginPath();
    ctx.arc(dx, dy, 2.8, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

/** 繪製 AAD 三步驟圓形向量圖示 */
function drawAadStepIcon(ctx, cx, cy, r, type, t, color) {
  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.fillStyle = withAlpha(color, 0.12);
  ctx.fill();
  ctx.strokeStyle = withAlpha(color, 0.34);
  ctx.lineWidth = 1.6;
  ctx.stroke();

  ctx.strokeStyle = color;
  ctx.fillStyle = color;
  ctx.lineWidth = 2.6;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  if (type === 'timer') {
    // 5-10 分鐘計時器
    ctx.beginPath();
    ctx.arc(cx, cy + 3, r * 0.48, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(cx - 7, cy - r * 0.56);
    ctx.lineTo(cx + 7, cy - r * 0.56);
    ctx.moveTo(cx, cy - r * 0.56);
    ctx.lineTo(cx, cy - r * 0.45);
    ctx.stroke();
    // 5-10 分鐘扇形區
    ctx.beginPath();
    ctx.moveTo(cx, cy + 3);
    ctx.arc(cx, cy + 3, r * 0.36, -Math.PI / 2, -Math.PI / 2 + Math.PI / 3);
    ctx.closePath();
    ctx.fillStyle = withAlpha(color, 0.34);
    ctx.fill();
    // 指針微動
    const ang = -Math.PI / 2 + Math.PI / 6 + Math.sin(t * 2) * 0.12;
    ctx.beginPath();
    ctx.moveTo(cx, cy + 3);
    ctx.lineTo(cx + Math.cos(ang) * r * 0.32, cy + 3 + Math.sin(ang) * r * 0.32);
    ctx.stroke();
  } else if (type === 'gentle') {
    // 溫和泡沫三圓氣泡
    const bubbles = [
      { dx: -9, dy: 5, br: 10 },
      { dx: 9, dy: -6, br: 12 },
      { dx: 7, dy: 12, br: 6.5 },
    ];
    bubbles.forEach((b, i) => {
      const bob = Math.sin(t * 2.2 + i * 1.4) * 1.6;
      ctx.beginPath();
      ctx.arc(cx + b.dx, cy + b.dy + bob, b.br, 0, Math.PI * 2);
      ctx.fillStyle = withAlpha(color, 0.14);
      ctx.fill();
      ctx.stroke();
    });
  } else {
    // 微濕鎖水保濕水滴＋柔和光環
    ctx.beginPath();
    ctx.moveTo(cx, cy - r * 0.50);
    ctx.bezierCurveTo(cx + r * 0.42, cy - r * 0.04, cx + r * 0.36, cy + r * 0.46, cx, cy + r * 0.46);
    ctx.bezierCurveTo(cx - r * 0.36, cy + r * 0.46, cx - r * 0.42, cy - r * 0.04, cx, cy - r * 0.50);
    ctx.closePath();
    ctx.fillStyle = withAlpha(color, 0.22);
    ctx.fill();
    ctx.stroke();
    // 內側亮弧
    ctx.beginPath();
    ctx.arc(cx - 4, cy + 7, r * 0.18, Math.PI * 0.75, Math.PI * 1.35);
    ctx.stroke();
  }
  ctx.restore();
}

/** 繪製蘇格蘭惠特霍恩出土苔蘚片博物館標本插畫（植物線稿＋標本比例尺） */
function drawWhithornMossPlate(ctx, x, y, w, h, t, reveal) {
  const p = ease.outCubic(clamp(reveal));
  ctx.save();

  // 典雅博物館標本卡內框
  roundRectPath(ctx, x, y, w, h, 16);
  ctx.fillStyle = '#EFE9DA';
  ctx.fill();
  ctx.strokeStyle = withAlpha(PALETTE.ink, 0.16);
  ctx.lineWidth = 1.4;
  ctx.stroke();

  // 內側細框與格線底紋
  ctx.save();
  roundRectPath(ctx, x + 8, y + 8, w - 16, h - 16, 11);
  ctx.clip();
  ctx.strokeStyle = withAlpha(PALETTE.ink, 0.055);
  ctx.lineWidth = 1;
  for (let gx = x + 32; gx < x + w; gx += 32) {
    ctx.beginPath();
    ctx.moveTo(gx, y);
    ctx.lineTo(gx, y + h);
    ctx.stroke();
  }
  for (let gy = y + 32; gy < y + h; gy += 32) {
    ctx.beginPath();
    ctx.moveTo(x, gy);
    ctx.lineTo(x + w, gy);
    ctx.stroke();
  }

  // 中央苔蘚片有機輪廓（乾燥苔綠層疊葉片＋柔細纖維脈絡）
  const cx = x + w * 0.48;
  const cy = y + h * 0.46;
  const sc = lerp(0.86, 0.96, p);

  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(sc, sc);
  ctx.globalAlpha *= p;

  // 柔和標本投影
  ctx.beginPath();
  ctx.ellipse(6, 12, 108, 58, -0.08, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(28, 25, 23, 0.08)';
  ctx.fill();

  // 乾燥苔蘚主體（多層自然有機多邊形）
  const layers = [
    { rx: 102, ry: 54, rot: -0.10, fill: '#6F7D59', alpha: 0.92 },
    { rx: 86, ry: 44, rot: 0.06, fill: '#5B6E47', alpha: 0.88 },
    { rx: 66, ry: 31, rot: -0.04, fill: '#7E8F64', alpha: 0.80 },
  ];
  layers.forEach((ly, idx) => {
    ctx.save();
    ctx.rotate(ly.rot);
    ctx.beginPath();
    const pts = 22;
    for (let i = 0; i <= pts; i++) {
      const a = (i / pts) * Math.PI * 2;
      const wobble = 1 + 0.09 * Math.sin(a * 5 + idx * 1.7) + 0.06 * Math.cos(a * 3 - idx);
      const px = Math.cos(a) * ly.rx * wobble;
      const py = Math.sin(a) * ly.ry * wobble;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fillStyle = withAlpha(ly.fill, ly.alpha);
    ctx.fill();
    ctx.strokeStyle = 'rgba(46, 56, 36, 0.45)';
    ctx.lineWidth = 1.2;
    ctx.stroke();
    ctx.restore();
  });

  // 苔蘚羽狀細莖紋理（決定性分布）
  ctx.strokeStyle = 'rgba(235, 240, 222, 0.45)';
  ctx.lineWidth = 1.4;
  ctx.lineCap = 'round';
  for (let i = 0; i < 14; i++) {
    const a = (i / 14) * Math.PI * 2 + 0.2;
    const r0 = 14 + (i % 3) * 10;
    const r1 = 42 + (i % 4) * 13;
    const x0 = Math.cos(a) * r0;
    const y0 = Math.sin(a) * r0 * 0.56;
    const x1 = Math.cos(a) * r1;
    const y1 = Math.sin(a) * r1 * 0.56;
    ctx.beginPath();
    ctx.moveTo(x0, y0);
    ctx.lineTo(x1, y1);
    ctx.stroke();
  }

  // 柔和檢視放大環（緩慢脈動）
  const ringPulse = 1 + 0.02 * Math.sin(t * 2.2);
  ctx.strokeStyle = withAlpha(PALETTE.teal, 0.55);
  ctx.lineWidth = 2;
  ctx.setLineDash([7, 5]);
  ctx.beginPath();
  ctx.arc(0, 0, 108 * ringPulse, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.restore();

  // 右上標本編號與左下公分比例尺
  ctx.font = `700 15px ${FONT_FAMILIES.mono}`;
  ctx.fillStyle = PALETTE.muted;
  ctx.textAlign = 'right';
  ctx.textBaseline = 'top';
  ctx.fillText('WHITHORN · EARLY MEDIEVAL MOSS PAD', x + w - 20, y + 18);

  const scaleX = x + 22;
  const scaleY = y + h - 26;
  ctx.strokeStyle = withAlpha(PALETTE.ink, 0.45);
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(scaleX, scaleY);
  ctx.lineTo(scaleX + 84, scaleY);
  for (let k = 0; k <= 4; k++) {
    const tx = scaleX + k * 21;
    ctx.moveTo(tx, scaleY - (k % 2 === 0 ? 7 : 4));
    ctx.lineTo(tx, scaleY);
  }
  ctx.stroke();
  ctx.font = `600 14px ${FONT_FAMILIES.mono}`;
  ctx.fillStyle = PALETTE.muted;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'bottom';
  ctx.fillText('考古標本示意圖（非實物照）', scaleX + 94, scaleY + 4);

  ctx.restore();
  ctx.restore();
}

/** 繪製第 6 幕臨床肛周表皮剖面示意圖（左側：殘留消化酶刺激 / 右側：反覆用力擦拭與刺激產品） */
function drawPerianalIrritationDiagram(ctx, x, y, w, h, { mode = 'enzyme', t = 0, progress = 1 }) {
  const p = ease.outCubic(clamp(progress));
  const accent = mode === 'enzyme' ? PALETTE.amber : PALETTE.warm;

  ctx.save();
  roundRectPath(ctx, x, y, w, h, 16);
  ctx.fillStyle = PALETTE.paperDeep;
  ctx.fill();

  ctx.save();
  roundRectPath(ctx, x, y, w, h, 16);
  ctx.clip();

  // 敏感表皮與真皮層波浪（下半部）
  const surfY = y + h * 0.56;
  const dermY = y + h * 0.78;

  // 表皮底色
  ctx.beginPath();
  ctx.moveTo(x, surfY);
  for (let sx = x; sx <= x + w; sx += 16) {
    const wave = Math.sin((sx - x) * 0.025) * 3.5;
    ctx.lineTo(sx, surfY + wave);
  }
  ctx.lineTo(x + w, y + h);
  ctx.lineTo(x, y + h);
  ctx.closePath();
  ctx.fillStyle = '#E8C5B0';
  ctx.fill();

  // 深層真皮
  ctx.beginPath();
  ctx.moveTo(x, dermY);
  for (let sx = x; sx <= x + w; sx += 18) {
    ctx.lineTo(sx, dermY + Math.cos((sx - x) * 0.02) * 2.5);
  }
  ctx.lineTo(x + w, y + h);
  ctx.lineTo(x, y + h);
  ctx.closePath();
  ctx.fillStyle = '#D7A38B';
  ctx.fill();

  // 局部泛紅刺激光暈（隨進度柔和浮現）
  const redPulse = 0.26 + 0.10 * Math.sin(t * 2.8);
  const redGrad = ctx.createRadialGradient(
    x + w * 0.5,
    surfY + 12,
    8,
    x + w * 0.5,
    surfY + 16,
    w * 0.34
  );
  redGrad.addColorStop(0, withAlpha(accent, redPulse * p));
  redGrad.addColorStop(1, withAlpha(accent, 0));
  ctx.fillStyle = redGrad;
  ctx.fillRect(x, surfY - 20, w, h * 0.45);

  // 表皮上緣線
  ctx.beginPath();
  ctx.moveTo(x, surfY);
  for (let sx = x; sx <= x + w; sx += 16) {
    ctx.lineTo(sx, surfY + Math.sin((sx - x) * 0.025) * 3.5);
  }
  ctx.strokeStyle = withAlpha(accent, 0.72);
  ctx.lineWidth = 2.4;
  ctx.stroke();

  if (mode === 'enzyme') {
    // 殘留消化酶微粒接觸表皮（緩慢上下脈動與向下箭頭）
    const spots = [0.26, 0.42, 0.58, 0.74];
    spots.forEach((nx, i) => {
      const px = x + w * nx;
      const hover = Math.sin(t * 2.6 + i * 1.3) * 4;
      const py = surfY - 26 + hover;
      const r = 10 + (i % 2) * 3;

      ctx.save();
      ctx.globalAlpha *= p;
      // 微粒本體（缺口扇形呈現消化酶示意）
      ctx.beginPath();
      ctx.moveTo(px, py);
      ctx.arc(px, py, r, 0.35, Math.PI * 2 - 0.35);
      ctx.closePath();
      ctx.fillStyle = PALETTE.amber;
      ctx.fill();

      // 向下接觸刺激線
      ctx.strokeStyle = withAlpha(PALETTE.amber, 0.65);
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(px, py + r + 3);
      ctx.lineTo(px, surfY - 3);
      ctx.stroke();
      ctx.restore();
    });

    drawPillBadge(ctx, '殘留消化酶接觸敏感表皮', x + w / 2, y + 18, {
      color: PALETTE.amber,
      bgAlpha: 0.14,
      borderAlpha: 0.36,
      fontSize: 17,
      height: 30,
      align: 'center',
    });
  } else {
    // 往復水平用力擦拭雙箭頭 ＋ 刺激性化學水滴
    const slide = Math.sin(t * 4.2) * 26 * p;
    const ay = surfY - 34;

    ctx.save();
    ctx.globalAlpha *= p;
    // 雙向摩擦箭頭
    ctx.strokeStyle = PALETTE.warm;
    ctx.lineWidth = 3.2;
    ctx.lineCap = 'round';
    const xL = x + w * 0.24 + slide;
    const xR = x + w * 0.76 + slide;
    ctx.beginPath();
    ctx.moveTo(xL, ay);
    ctx.lineTo(xR, ay);
    // 左箭頭
    ctx.moveTo(xL + 11, ay - 8);
    ctx.lineTo(xL, ay);
    ctx.lineTo(xL + 11, ay + 8);
    // 右箭頭
    ctx.moveTo(xR - 11, ay - 8);
    ctx.lineTo(xR, ay);
    ctx.lineTo(xR - 11, ay + 8);
    ctx.stroke();

    // 表皮微擦傷閃線
    for (let k = -2; k <= 2; k++) {
      const fx = x + w * 0.5 + k * 42;
      ctx.strokeStyle = withAlpha(PALETTE.warm, 0.68);
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(fx - 7, surfY - 6);
      ctx.lineTo(fx + 7, surfY + 6);
      ctx.stroke();
    }
    ctx.restore();

    drawPillBadge(ctx, '反覆用力摩擦 ／ 刺激性成分', x + w / 2, y + 18, {
      color: PALETTE.warm,
      bgAlpha: 0.14,
      borderAlpha: 0.36,
      fontSize: 17,
      height: 30,
      align: 'center',
    });
  }

  // 表皮／敏感皮膚底部註記
  ctx.font = `600 16px ${FONT_FAMILIES.sans}`;
  ctx.fillStyle = withAlpha(PALETTE.ink, 0.62);
  ctx.textAlign = 'left';
  ctx.textBaseline = 'bottom';
  ctx.fillText('肛周表皮屏障', x + 16, y + h - 10);

  ctx.textAlign = 'right';
  ctx.fillStyle = accent;
  ctx.fillText(mode === 'enzyme' ? '可能引起局部發癢' : '可能損傷表皮與紅癢', x + w - 16, y + h - 10);

  ctx.restore();
  ctx.restore();
}

/** 繪製第 7 幕三大日常原則專屬圓形徽章圖示 */
function drawPrincipleEmblem(ctx, cx, cy, r, kind, t, color) {
  ctx.save();
  // 外圈光暈與柔和底圓
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.fillStyle = withAlpha(color, 0.11);
  ctx.fill();
  ctx.strokeStyle = withAlpha(color, 0.32);
  ctx.lineWidth = 2;
  ctx.stroke();

  ctx.strokeStyle = color;
  ctx.fillStyle = color;
  ctx.lineWidth = 3;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  if (kind === 'bath') {
    // 溫水蓮蓬頭水珠＋右側保護保濕弧
    ctx.beginPath();
    ctx.arc(cx - 8, cy - 16, 15, Math.PI * 0.9, Math.PI * 1.95);
    ctx.closePath();
    ctx.fillStyle = withAlpha(color, 0.24);
    ctx.fill();
    ctx.stroke();
    for (let i = 0; i < 3; i++) {
      const cyc = ((t * 1.1) + i * 0.33) % 1;
      const sx = cx - 18 + i * 11;
      const sy = cy + 2 + cyc * 16;
      ctx.strokeStyle = withAlpha(color, 0.9 * Math.sin(cyc * Math.PI));
      ctx.beginPath();
      ctx.moveTo(sx, sy);
      ctx.lineTo(sx + 3, sy + 7);
      ctx.stroke();
    }
    // 右側保濕微滴
    ctx.strokeStyle = color;
    ctx.beginPath();
    ctx.moveTo(cx + 22, cy - 6);
    ctx.bezierCurveTo(cx + 33, cy + 7, cx + 31, cy + 22, cx + 22, cy + 22);
    ctx.bezierCurveTo(cx + 13, cy + 22, cx + 11, cy + 7, cx + 22, cy - 6);
    ctx.closePath();
    ctx.fillStyle = withAlpha(color, 0.20);
    ctx.fill();
    ctx.stroke();
  } else if (kind === 'gentle-clean') {
    // 柔和溫水波紋＋輕拍乾柔羽
    for (let row = 0; row < 2; row++) {
      const wy = cy + 6 + row * 13;
      ctx.beginPath();
      for (let i = 0; i <= 16; i++) {
        const wx = cx - 26 + (52 / 16) * i;
        const dy = Math.sin(t * 2.8 + i * 0.65 + row) * 2.6;
        if (i === 0) ctx.moveTo(wx, wy + dy);
        else ctx.lineTo(wx, wy + dy);
      }
      ctx.stroke();
    }
    // 上方兩顆柔和溫水滴
    [-12, 12].forEach((dx, idx) => {
      const bob = Math.sin(t * 2.2 + idx * 1.4) * 2.5;
      ctx.beginPath();
      ctx.arc(cx + dx, cy - 12 + bob, 6.5, 0, Math.PI * 2);
      ctx.fillStyle = withAlpha(color, 0.22);
      ctx.fill();
      ctx.stroke();
    });
  } else {
    // 流動水柱＋肥皂氣泡（CDC 肥皂流水洗手）
    // 水龍頭簡約管嘴
    ctx.beginPath();
    ctx.moveTo(cx - 26, cy - 18);
    ctx.lineTo(cx + 4, cy - 18);
    ctx.quadraticCurveTo(cx + 14, cy - 18, cx + 14, cy - 8);
    ctx.stroke();
    // 流動水線
    const flowShift = (t * 26) % 12;
    ctx.strokeStyle = withAlpha(color, 0.75);
    ctx.setLineDash([6, 6]);
    ctx.lineDashOffset = -flowShift;
    ctx.beginPath();
    ctx.moveTo(cx + 14, cy - 3);
    ctx.lineTo(cx + 14, cy + 24);
    ctx.stroke();
    ctx.setLineDash([]);
    // 肥皂泡沫氣泡
    [
      { dx: -12, dy: 8, br: 10 },
      { dx: -2, dy: 18, br: 7 },
      { dx: -20, dy: 20, br: 5.5 },
    ].forEach((b, i) => {
      const bob = Math.sin(t * 2.4 + i) * 1.6;
      ctx.strokeStyle = color;
      ctx.beginPath();
      ctx.arc(cx + b.dx, cy + b.dy + bob, b.br, 0, Math.PI * 2);
      ctx.fillStyle = withAlpha(color, 0.18);
      ctx.fill();
      ctx.stroke();
    });
  }
  ctx.restore();
}

/* ============================================================================
 * 第 4 幕：04-indoor-care (145.89s – 194.51s) — 冷氣進出、台灣冬季與 AAD 照護
 * ========================================================================== */
export function renderScene04IndoorCare(ctx, t, scene, env, state) {
  const { safe, theme } = state;
  const imgs = env.assets?.images || {};

  // 平滑雙段交叉：Phase 4A (145.89..169.35s) 冷氣進出＋台灣冬季濕冷 → Phase 4B (169.35..194.51s) Harvard Health + AAD 照護
  const splitT = 169.15;
  const phaseB = ease.inOutCubic(clamp((t - splitT) / 0.65));
  const phaseA = 1 - phaseB;

  if (phaseA > 0.005) {
    ctx.save();
    ctx.globalAlpha *= phaseA;

    const topY = drawEditorialHeader(ctx, safe, {
      kicker: 'ACT 04 / 07 · MICRO-CLIMATE & SEASONS',
      title: '不必出國，**身邊的環境**就一直在變',
      rightTag: 'ASHRAE · 中央氣象署',
      accent: PALETTE.cool,
      theme,
      enter: clamp(scene.localTime / 0.45),
    });

    const bottomH = 168;
    const midGap = 22;
    const cardsH = safe.y + safe.height - topY - bottomH - midGap;
    const colGap = 36;
    const cardW = Math.floor((safe.width - colGap) / 2);

    const isAcBeat = t >= 153.4 && t < 161.9;
    const leftEnt = ease.outCubic(clamp((t - 146.3) / 0.55));
    const rightEnt = ease.outCubic(clamp((t - 147.0) / 0.55));

    // 左卡：盛夏戶外街道（summer-outdoor.webp）
    ctx.save();
    ctx.globalAlpha *= leftEnt * (isAcBeat ? 0.78 : 1.0);
    const lY = topY + lerp(18, 0, leftEnt);
    drawSurfaceCard(ctx, safe.x, lY, cardW, cardsH, {
      theme,
      radius: 22,
      borderColor: t < 153.4 ? withAlpha(PALETTE.warm, 0.52) : null,
    });
    const photoH = Math.round(cardsH * 0.62);
    drawImageFrame(ctx, imgs['summer-outdoor'], safe.x + 14, lY + 14, cardW - 28, photoH, {
      theme,
      frameStyle: 'clean',
      radius: 14,
      caption: '',
      credit: '',
      shadow: false,
      progress: clamp((t - 146) / 24),
      kenBurns: { zoomFrom: 1.0, zoomTo: 1.045, panX: 0, panY: 0 },
      badge: '戶外高溫活動環境',
    });
    const lInfoY = lY + 14 + photoH + 18;
    drawPillBadge(ctx, '高溫流汗・體表偏濕熱', safe.x + 22, lInfoY, {
      color: PALETTE.warm,
      fontSize: 17,
      height: 30,
    });
    drawWrappedText(
      ctx,
      '盛夏通勤與戶外活動時排汗量高，體表容易悶熱黏膩，沐浴需求相對上升。',
      safe.x + 22,
      lInfoY + 42,
      cardW - 44,
      { fontSize: 22, fontWeight: 500, lineHeight: 1.44, color: PALETTE.muted }
    );
    ctx.restore();

    // 右卡：現代冷氣辦公室內（cool-indoor.webp + ASHRAE 除濕說明）
    const rX = safe.x + cardW + colGap;
    ctx.save();
    ctx.globalAlpha *= rightEnt;
    const rY = topY + lerp(18, 0, rightEnt);
    drawSurfaceCard(ctx, rX, rY, cardW, cardsH, {
      theme,
      radius: 22,
      borderColor: isAcBeat ? withAlpha(PALETTE.cool, 0.72) : null,
    });
    drawImageFrame(ctx, imgs['cool-indoor'], rX + 14, rY + 14, cardW - 28, photoH, {
      theme,
      frameStyle: 'clean',
      radius: 14,
      caption: '',
      credit: '',
      shadow: false,
      progress: clamp((t - 146) / 24),
      kenBurns: { zoomFrom: 1.0, zoomTo: 1.045, panX: 0, panY: 0 },
      badge: '冷氣空調室內 · ASHRAE',
    });
    const rInfoY = rY + 14 + photoH + 18;
    drawPillBadge(ctx, '降溫通常同步去除部分水分', rX + 22, rInfoY, {
      color: PALETTE.cool,
      bgAlpha: isAcBeat ? 0.18 : 0.12,
      borderAlpha: isAcBeat ? 0.52 : 0.30,
      fontSize: 17,
      height: 30,
    });
    drawAcDehumidifyIcon(ctx, rX + cardW - 46, rInfoY + 56, 28, t, PALETTE.cool);
    drawWrappedText(
      ctx,
      '美國冷凍空調學會說明：**冷氣降溫時通常會去除部分水分**，進出室內外體感可能不同。',
      rX + 22,
      rInfoY + 42,
      cardW - 102,
      {
        fontSize: 22,
        fontWeight: 500,
        lineHeight: 1.44,
        color: PALETTE.muted,
        highlightColor: PALETTE.cool,
      }
    );
    ctx.restore();

    // 中央進出切換圓章
    const midX = safe.x + cardW + colGap / 2;
    const midY = topY + photoH * 0.54;
    ctx.save();
    ctx.beginPath();
    ctx.arc(midX, midY, 26, 0, Math.PI * 2);
    ctx.fillStyle = PALETTE.paper;
    ctx.fill();
    ctx.strokeStyle = withAlpha(PALETTE.ink, 0.20);
    ctx.lineWidth = 1.8;
    ctx.stroke();
    ctx.font = `800 22px ${FONT_FAMILIES.sans}`;
    ctx.fillStyle = PALETTE.cool;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('⇄', midX, midY);
    ctx.restore();

    // 下半部橫條：台灣北部與東北部冬季迎風面濕冷補充（對拍第 24 句 161.91s）
    const twY = topY + cardsH + midGap;
    const twEnt = ease.outCubic(clamp((t - 161.6) / 0.6));
    const isTwActive = t >= 161.9;
    ctx.save();
    ctx.globalAlpha *= lerp(0.28, 1.0, twEnt);
    drawSurfaceCard(ctx, safe.x, twY + lerp(14, 0, twEnt), safe.width, bottomH, {
      theme,
      radius: 20,
      borderColor: isTwActive ? withAlpha(PALETTE.cool, 0.65) : null,
    });

    const mapW = 248;
    drawTaiwanWinterMiniMap(ctx, safe.x + 16, twY + 14 + lerp(14, 0, twEnt), mapW, bottomH - 28, t);

    const txtX = safe.x + mapW + 40;
    const txtW = safe.width - mapW - 64;
    const baseTxtY = twY + 20 + lerp(14, 0, twEnt);
    drawPillBadge(ctx, '區域季節補充 · 中央氣象署', txtX, baseTxtY, {
      color: PALETTE.cool,
      fontSize: 17,
      height: 30,
    });
    drawWrappedText(
      ctx,
      '台灣冬季：**北部與東北部迎風面**仍常偏**濕冷**',
      txtX,
      baseTxtY + 40,
      txtW,
      {
        fontSize: 28,
        fontWeight: 800,
        color: theme.text,
        highlightColor: PALETTE.cool,
      }
    );
    drawWrappedText(
      ctx,
      '換季不等於各地都乾冷；面對不同的室內外溫濕條件，不能只靠單一標準決定怎麼洗。',
      txtX,
      baseTxtY + 86,
      txtW,
      { fontSize: 21, fontWeight: 500, color: PALETTE.muted }
    );
    ctx.restore();
    ctx.restore();
  }

  // Phase 4B：Harvard Health 彈性頻率 ＋ AAD 乾燥肌三步驟照護（對拍第 25–27 句）
  if (phaseB > 0.005) {
    ctx.save();
    ctx.globalAlpha *= phaseB;

    const topY = drawEditorialHeader(ctx, safe, {
      kicker: 'ACT 04 / 07 · DERMATOLOGY GUIDANCE',
      title: '沒有統一標準：**依狀況調整與溫和照護**',
      rightTag: 'Harvard Health · AAD',
      accent: PALETTE.teal,
      theme,
      enter: clamp((t - splitT) / 0.45),
    });

    // 頂部橫幅：哈佛醫學院健康出版（對拍第 25 句 169.56s & 第 26 句前半 177.18s）
    const bannerH = 148;
    const bEnt = ease.outCubic(clamp((t - 169.5) / 0.5));
    drawSurfaceCard(ctx, safe.x, topY, safe.width, bannerH, {
      theme,
      radius: 20,
      borderColor: t < 180.2 ? withAlpha(PALETTE.teal, 0.56) : null,
    });

    ctx.save();
    ctx.globalAlpha *= bEnt;
    drawPillBadge(ctx, '哈佛醫學院健康出版 · Harvard Health Publishing', safe.x + 26, topY + 20, {
      color: PALETTE.teal,
      fontSize: 17,
      height: 30,
    });
    drawWrappedText(
      ctx,
      '洗澡**沒有統一理想頻率**',
      safe.x + 26,
      topY + 62,
      620,
      { fontSize: 34, fontWeight: 800, color: theme.text, highlightColor: PALETTE.teal }
    );

    // 右側兩張動態條件小卡
    const condGap = 18;
    const condW = 466;
    const condH = 104;
    const condY = topY + 22;
    const condX1 = safe.x + safe.width - condW * 2 - condGap - 24;
    const condX2 = condX1 + condW + condGap;

    const conds = [
      {
        x: condX1,
        label: '日常一般狀態',
        text: '對許多人而言，**每週幾次**可能就已足夠。',
        color: PALETTE.teal,
        ent: ease.outCubic(clamp((t - 171.8) / 0.55)),
        active: t >= 171.8 && t < 177.2,
      },
      {
        x: condX2,
        label: '流汗或弄髒時',
        text: '應**依實際情況增加**清潔頻率，保持清爽。',
        color: PALETTE.warm,
        ent: ease.outCubic(clamp((t - 177.1) / 0.55)),
        active: t >= 177.1 && t < 181.2,
      },
    ];
    conds.forEach((c) => {
      ctx.save();
      ctx.globalAlpha *= lerp(0.32, 1.0, c.ent);
      roundRectPath(ctx, c.x, condY, condW, condH, 14);
      ctx.fillStyle = withAlpha(c.color, c.active ? 0.13 : 0.06);
      ctx.fill();
      ctx.strokeStyle = withAlpha(c.color, c.active ? 0.58 : 0.24);
      ctx.lineWidth = c.active ? 2 : 1.2;
      ctx.stroke();

      ctx.font = `700 17px ${FONT_FAMILIES.mono}`;
      ctx.fillStyle = c.color;
      ctx.textAlign = 'left';
      ctx.textBaseline = 'top';
      ctx.fillText(c.label, c.x + 18, condY + 14);

      drawWrappedText(ctx, c.text, c.x + 18, condY + 42, condW - 36, {
        fontSize: 21,
        fontWeight: 600,
        color: theme.text,
        highlightColor: c.color,
      });
      ctx.restore();
    });
    ctx.restore();

    // 下半部：左側溫水實景＋5–10 分鐘計時環；右側 AAD 乾燥肌三步驟
    const bodyY = topY + bannerH + 22;
    const bodyH = safe.y + safe.height - bodyY;
    const leftW = 548;
    const gap = 28;
    const rightX = safe.x + leftW + gap;
    const rightW = safe.width - leftW - gap;

    // 左側視覺卡：warm-shower.webp + 溫水計時環
    drawSurfaceCard(ctx, safe.x, bodyY, leftW, bodyH, { theme, radius: 22 });
    const imgH = Math.round(bodyH * 0.58);
    drawImageFrame(ctx, imgs['warm-shower'], safe.x + 16, bodyY + 16, leftW - 32, imgH, {
      theme,
      frameStyle: 'clean',
      radius: 14,
      caption: '',
      credit: '',
      shadow: false,
      progress: clamp((t - 169.3) / 25),
      kenBurns: { zoomFrom: 1.0, zoomTo: 1.05, panX: 0, panY: 0 },
      badge: 'AAD 乾燥皮膚照護指引',
    });

    // 計時圓環 ＋ 溫水短洗數據卡
    const ringAreaY = bodyY + 16 + imgH + 16;
    const ringAreaH = bodyY + bodyH - ringAreaY - 16;
    const ringProg = ease.outExpo(clamp((t - 181.0) / 1.4));
    const ringR = Math.min(54, Math.floor(ringAreaH * 0.42));
    drawProgressRing(ctx, safe.x + 86, ringAreaY + ringAreaH / 2, ringR, 0.55 * ringProg, {
      theme,
      color: PALETTE.cool,
      lineWidth: 10,
      label: '5–10',
      sublabel: '分鐘',
    });

    const ringTxtX = safe.x + 160;
    const ringTxtW = leftW - 180;
    drawPillBadge(ctx, '美國皮膚科醫學會建議', ringTxtX, ringAreaY + 12, {
      color: PALETTE.cool,
      fontSize: 16,
      height: 28,
    });
    drawWrappedText(
      ctx,
      '改以**溫水短時間**淋浴或泡澡，避免水溫過熱帶走過多表皮油脂。',
      ringTxtX,
      ringAreaY + 48,
      ringTxtW,
      {
        fontSize: 20,
        fontWeight: 600,
        lineHeight: 1.42,
        color: theme.text,
        highlightColor: PALETTE.cool,
      }
    );

    // 右側：AAD 三組水平步驟卡
    const stepGap = 18;
    const stepH = Math.floor((bodyH - stepGap * 2) / 3);
    const steps = [
      {
        num: 'STEP 01',
        title: '溫水洗 **5 到 10 分鐘**',
        desc: '皮膚容易乾燥時，縮短沖洗或泡澡時間並使用溫水，減少表皮水分與油脂流失。',
        icon: 'timer',
        color: PALETTE.cool,
        startAt: 180.4,
        active: t >= 180.4 && t < 186.3,
      },
      {
        num: 'STEP 02',
        title: '需要時於**腋下、胯下或髒污處**用溫和清潔劑',
        desc: '不必每次全身用力搓洗，將溫和清潔劑集中使用在易出汗或髒污部位即可。',
        icon: 'gentle',
        color: PALETTE.teal,
        startAt: 186.2,
        active: t >= 186.2 && t < 190.4,
      },
      {
        num: 'STEP 03',
        title: '洗完趁皮膚還**微濕時立即保濕**',
        desc: '以毛巾輕拍水分而非用力摩擦，趁角質層仍微濕時塗抹保濕乳液鎖住水分。',
        icon: 'moisturize',
        color: PALETTE.warm,
        startAt: 190.2,
        active: t >= 190.2,
      },
    ];

    steps.forEach((s, idx) => {
      const sy = bodyY + idx * (stepH + stepGap);
      const ent = ease.outCubic(clamp((t - s.startAt) / 0.55));
      const allLit = t >= 192.6;
      const alpha = ent <= 0.01 ? 0.24 : lerp(0.24, 1.0, ent);

      ctx.save();
      ctx.globalAlpha *= alpha;
      drawSurfaceCard(ctx, rightX, sy + lerp(12, 0, ent), rightW, stepH, {
        theme,
        radius: 20,
        borderColor: s.active || allLit ? withAlpha(s.color, s.active ? 0.72 : 0.36) : null,
      });

      const baseY = sy + lerp(12, 0, ent);
      drawAadStepIcon(ctx, rightX + 62, baseY + stepH / 2, 34, s.icon, t, s.color);

      ctx.font = `700 16px ${FONT_FAMILIES.mono}`;
      ctx.fillStyle = s.color;
      ctx.textAlign = 'left';
      ctx.textBaseline = 'top';
      ctx.fillText(s.num, rightX + 116, baseY + 18);

      drawWrappedText(ctx, s.title, rightX + 116, baseY + 42, rightW - 142, {
        fontSize: 25,
        fontWeight: 800,
        color: theme.text,
        highlightColor: s.color,
      });
      drawWrappedText(ctx, s.desc, rightX + 116, baseY + 82, rightW - 142, {
        fontSize: 20,
        fontWeight: 500,
        lineHeight: 1.4,
        color: PALETTE.muted,
      });
      ctx.restore();
    });

    ctx.restore();
  }
}

/* ============================================================================
 * 第 5 幕：05-toilet-context (194.51s – 223.88s) — 環境設施限制與考古檔案
 * ========================================================================== */
export function renderScene05ToiletContext(ctx, t, scene, env, state) {
  const { safe, theme } = state;
  const imgs = env.assets?.images || {};

  const topY = drawEditorialHeader(ctx, safe, {
    kicker: 'ACT 05 / 07 · ENVIRONMENT & ARCHAEOLOGY',
    title: '環境條件如何限制**可用的清潔工具**？',
    rightTag: '環境實景 · Future Museum 館藏',
    accent: PALETTE.cool,
    theme,
    enter: clamp(scene.localTime / 0.45),
  });

  const bodyH = safe.y + safe.height - topY;
  const gap = 32;
  const leftW = Math.round(safe.width * 0.48);
  const rightX = safe.x + leftW + gap;
  const rightW = safe.width - leftW - gap;

  const isEnvBeat = t < 209.6;
  const isArchiveBeat = t >= 209.6;

  // 左欄：極寒戶外營地實景（815×376 寬圖採 ~2.14 比例近原尺寸呈現，鎖定帳篷焦點）＋設施限制卡
  const leftEnt = ease.outCubic(clamp((t - 194.8) / 0.55));
  ctx.save();
  ctx.globalAlpha *= leftEnt * (isArchiveBeat ? 0.86 : 1.0);
  drawSurfaceCard(ctx, safe.x, topY, leftW, bodyH, {
    theme,
    radius: 22,
    borderColor: isEnvBeat ? withAlpha(PALETTE.cool, 0.58) : null,
  });

  const photoW = leftW - 28;
  const photoH = Math.round(photoW / 2.12); // ~376px 高，幾乎 1:1 吻合 cold-camp.webp 原生寬高比
  drawImageFrame(ctx, imgs['cold-camp'], safe.x + 14, topY + 14, photoW, photoH, {
    theme,
    frameStyle: 'clean',
    radius: 14,
    caption: '極寒雪地戶外營地：低溫環境對液態水與設備的直接限制',
    credit: '',
    shadow: false,
    progress: scene.progress,
    kenBurns: { zoomFrom: 1.0, zoomTo: 1.045, panX: 0, panY: 0 },
    badge: '環境與設備實景情境',
  });

  const infoY = topY + 14 + photoH + 20;
  drawPillBadge(ctx, '場景層級限制（不推論族群習慣）', safe.x + 22, infoY, {
    color: PALETTE.cool,
    fontSize: 17,
    height: 30,
  });

  const cGap = 14;
  const cY0 = infoY + 44;
  const cH = Math.floor((topY + bodyH - cY0 - 18 - cGap) / 2);
  const constraints = [
    {
      badge: '01 · 液態水源受限',
      text: '極寒戶外或缺乏穩定供水的環境，難以隨時取得液態流動清水。',
      color: PALETTE.cool,
      ent: ease.outCubic(clamp((t - 201.4) / 0.55)),
    },
    {
      badge: '02 · 清潔設備與工具受限',
      text: '衛浴與清潔設備不足時，當下能選用的清潔方式會直接受到條件牽制。',
      color: PALETTE.warm,
      ent: ease.outCubic(clamp((t - 204.4) / 0.55)),
    },
  ];
  constraints.forEach((c, idx) => {
    const cy = cY0 + idx * (cH + cGap);
    ctx.save();
    ctx.globalAlpha *= lerp(0.35, 1.0, c.ent);
    roundRectPath(ctx, safe.x + 20, cy, leftW - 40, cH, 14);
    ctx.fillStyle = PALETTE.paperDeep;
    ctx.fill();
    ctx.strokeStyle = withAlpha(c.color, 0.34);
    ctx.lineWidth = 1.4;
    ctx.stroke();

    ctx.font = `700 18px ${FONT_FAMILIES.mono}`;
    ctx.fillStyle = c.color;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.fillText(c.badge, safe.x + 36, cy + 14);

    drawWrappedText(ctx, c.text, safe.x + 36, cy + 44, leftW - 72, {
      fontSize: 20,
      fontWeight: 600,
      lineHeight: 1.38,
      color: theme.text,
    });
    ctx.restore();
  });
  ctx.restore();

  // 右欄：蘇格蘭惠特霍恩早中世紀苔蘚片考古館藏檔案卡（對拍第 30–31 句 209.76s–223.55s）
  const rightEnt = ease.outCubic(clamp((t - 209.6) / 0.65));
  const mossRev = clamp((t - 216.1) / 0.9);
  ctx.save();
  ctx.globalAlpha *= lerp(0.24, 1.0, rightEnt);
  drawSurfaceCard(ctx, rightX, topY, rightW, bodyH, {
    theme,
    radius: 22,
    borderColor: isArchiveBeat ? withAlpha(PALETTE.teal, 0.68) : null,
  });

  const rPad = 24;
  drawPillBadge(ctx, '考古館藏檔案 · Future Museum（蘇格蘭）', rightX + rPad, topY + rPad, {
    color: PALETTE.teal,
    fontSize: 17,
    height: 32,
  });

  drawWrappedText(ctx, '蘇格蘭**惠特霍恩**早中世紀**苔蘚片**', rightX + rPad, topY + 72, rightW - rPad * 2, {
    fontSize: 32,
    fontWeight: 800,
    color: theme.text,
    highlightColor: PALETTE.teal,
  });

  // 苔蘚標本插畫區
  const plateY = topY + 124;
  const plateH = 292;
  drawWhithornMossPlate(ctx, rightX + rPad, plateY, rightW - rPad * 2, plateH, t, Math.max(0.35, mossRev));

  // 2×2 館藏檢索資訊格
  const metaY = plateY + plateH + 18;
  const metaGap = 14;
  const metaW = Math.floor((rightW - rPad * 2 - metaGap) / 2);
  const metaH = 82;
  const metaItems = [
    { k: '出土地點', v: '蘇格蘭・惠特霍恩（Whithorn）', accent: PALETTE.ink },
    { k: '考古年代', v: '早中世紀（Early Medieval）', accent: PALETTE.ink },
    { k: '館藏單位', v: 'Future Museum 蘇格蘭館藏', accent: PALETTE.teal },
    { k: '館藏審慎說明', v: '「可能」曾用於如廁後清潔', accent: PALETTE.warm },
  ];
  metaItems.forEach((m, idx) => {
    const col = idx % 2;
    const row = Math.floor(idx / 2);
    const mx = rightX + rPad + col * (metaW + metaGap);
    const my = metaY + row * (metaH + metaGap);
    const isCautious = idx === 3 && t >= 218.5;

    roundRectPath(ctx, mx, my, metaW, metaH, 12);
    ctx.fillStyle = isCautious ? withAlpha(PALETTE.warm, 0.10) : PALETTE.paperDeep;
    ctx.fill();
    if (isCautious) {
      ctx.strokeStyle = withAlpha(PALETTE.warm, 0.50);
      ctx.lineWidth = 1.6;
      ctx.stroke();
    }

    ctx.font = `700 15px ${FONT_FAMILIES.mono}`;
    ctx.fillStyle = PALETTE.muted;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.fillText(m.k, mx + 14, my + 12);

    ctx.font = `700 20px ${FONT_FAMILIES.sans}`;
    ctx.fillStyle = m.accent;
    ctx.fillText(m.v, mx + 14, my + 40);
  });

  // 底部簡短史料註記
  drawWrappedText(
    ctx,
    '現代衛生紙普及前，人類即曾就地取材清潔；館藏對用途審慎標註為「可能」。',
    rightX + rPad,
    metaY + metaH * 2 + metaGap + 18,
    rightW - rPad * 2,
    { fontSize: 18, fontWeight: 500, lineHeight: 1.38, color: PALETTE.muted }
  );

  ctx.restore();
}

/* ============================================================================
 * 第 6 幕：06-perianal-care (223.88s – 248.17s) — 臨床雙重局部刺激機制
 * ========================================================================== */
export function renderScene06PerianalCare(ctx, t, scene, env, state) {
  const { safe, theme } = state;

  const topY = drawEditorialHeader(ctx, safe, {
    kicker: 'ACT 06 / 07 · CLINICAL SKIN MECHANISM',
    title: '皮膚科看重的**兩種局部刺激**',
    rightTag: 'PCDS · Cleveland Clinic · ASCRS',
    accent: PALETTE.warm,
    theme,
    enter: clamp(scene.localTime / 0.45),
  });

  const footerH = 104;
  const footGap = 20;
  const cardsH = safe.y + safe.height - topY - footerH - footGap;
  const midGap = 76;
  const colW = Math.floor((safe.width - midGap) / 2);
  const rightX = safe.x + colW + midGap;

  const leftActive = t >= 231.3 && t < 239.9;
  const rightActive = t >= 239.9 && t < 246.0;
  const bothLit = t >= 246.0;

  const leftEnt = ease.outCubic(clamp((t - 224.6) / 0.55));
  const leftDiagP = clamp((t - 231.3) / 1.1);
  const rightEnt = ease.outCubic(clamp((t - 225.2) / 0.55));
  const rightDiagP = clamp((t - 239.8) / 1.1);

  // 左臨床卡：排泄物殘留中的消化酶刺激（PCDS & Cleveland Clinic）
  ctx.save();
  ctx.globalAlpha *= leftEnt * (rightActive ? 0.72 : 1.0);
  drawSurfaceCard(ctx, safe.x, topY, colW, cardsH, {
    theme,
    radius: 22,
    borderColor: leftActive || bothLit ? withAlpha(PALETTE.amber, leftActive ? 0.74 : 0.44) : null,
  });
  const pad = 26;
  drawPillBadge(ctx, '局部刺激 01 · 殘留物化學刺激', safe.x + pad, topY + pad, {
    color: PALETTE.amber,
    bgAlpha: leftActive ? 0.18 : 0.12,
    fontSize: 18,
    height: 32,
  });
  drawWrappedText(ctx, '排泄物殘留中的**消化酶**', safe.x + pad, topY + 74, colW - pad * 2, {
    fontSize: 32,
    fontWeight: 800,
    color: theme.text,
    highlightColor: PALETTE.amber,
  });

  const diagH = 264;
  drawPerianalIrritationDiagram(ctx, safe.x + pad, topY + 130, colW - pad * 2, diagH, {
    mode: 'enzyme',
    t,
    progress: Math.max(0.28, leftDiagP),
  });

  drawWrappedText(
    ctx,
    '**英國基層皮膚科醫學會（PCDS）**與**克里夫蘭診所**指出，肛門周圍若留有排泄物殘留，其中的消化酶可能刺激表皮、引起發癢。',
    safe.x + pad,
    topY + 130 + diagH + 22,
    colW - pad * 2,
    {
      fontSize: 22,
      fontWeight: 500,
      lineHeight: 1.48,
      color: PALETTE.muted,
      highlightColor: PALETTE.amber,
    }
  );
  ctx.restore();

  // 右臨床卡：反覆用力擦拭或使用刺激性產品
  ctx.save();
  ctx.globalAlpha *= rightEnt * (leftActive ? 0.72 : 1.0);
  drawSurfaceCard(ctx, rightX, topY, colW, cardsH, {
    theme,
    radius: 22,
    borderColor: rightActive || bothLit ? withAlpha(PALETTE.warm, rightActive ? 0.74 : 0.44) : null,
  });
  drawPillBadge(ctx, '局部刺激 02 · 機械與產品刺激', rightX + pad, topY + pad, {
    color: PALETTE.warm,
    bgAlpha: rightActive ? 0.18 : 0.12,
    fontSize: 18,
    height: 32,
  });
  drawWrappedText(ctx, '**反覆用力擦拭**與刺激性產品', rightX + pad, topY + 74, colW - pad * 2, {
    fontSize: 32,
    fontWeight: 800,
    color: theme.text,
    highlightColor: PALETTE.warm,
  });

  drawPerianalIrritationDiagram(ctx, rightX + pad, topY + 130, colW - pad * 2, diagH, {
    mode: 'friction',
    t,
    progress: Math.max(0.28, rightDiagP),
  });

  drawWrappedText(
    ctx,
    '另一方面，**反覆用力擦拭**或使用含香精、刺激性成分的清潔用品，同樣可能傷害表皮屏障，引發紅癢不適。',
    rightX + pad,
    topY + 130 + diagH + 22,
    colW - pad * 2,
    {
      fontSize: 22,
      fontWeight: 500,
      lineHeight: 1.48,
      color: PALETTE.muted,
      highlightColor: PALETTE.warm,
    }
  );
  ctx.restore();

  // 中央平衡圓章（兩端皆會刺激表皮）
  const midX = safe.x + colW + midGap / 2;
  const midY = topY + cardsH * 0.48;
  ctx.save();
  ctx.beginPath();
  ctx.arc(midX, midY, 32, 0, Math.PI * 2);
  ctx.fillStyle = PALETTE.paper;
  ctx.fill();
  ctx.strokeStyle = withAlpha(PALETTE.teal, 0.52);
  ctx.lineWidth = 2.2;
  ctx.stroke();

  ctx.font = `800 17px ${FONT_FAMILIES.sans}`;
  ctx.fillStyle = PALETTE.teal;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('雙重', midX, midY - 9);
  ctx.fillText('刺激', midX, midY + 11);
  ctx.restore();

  // 底部臨床總結條（引出第 7 幕溫水輕柔清潔）
  const footY = topY + cardsH + footGap;
  const footEnt = ease.outCubic(clamp((t - 243.6) / 0.6));
  ctx.save();
  ctx.globalAlpha *= lerp(0.32, 1.0, footEnt);
  drawSurfaceCard(ctx, safe.x, footY, safe.width, footerH, {
    theme,
    radius: 18,
    borderColor: withAlpha(PALETTE.teal, 0.50),
  });
  drawPillBadge(ctx, '臨床照護重點', safe.x + 24, footY + 35, {
    color: PALETTE.teal,
    fontSize: 18,
    height: 34,
  });
  drawWrappedText(
    ctx,
    '與其臆測氣候或季節高發期，臨床更強調**兼顧潔淨與溫和**：避免殘留刺激，也不以過度摩擦傷害敏感表皮。',
    safe.x + 194,
    footY + 34,
    safe.width - 220,
    {
      fontSize: 23,
      fontWeight: 700,
      color: theme.text,
      highlightColor: PALETTE.teal,
    }
  );
  ctx.restore();
}

/* ============================================================================
 * 第 7 幕：07-takeaway (248.17s – 274.00s) — 日常三原則收束與完整來源總結
 * ========================================================================== */
export function renderScene07Takeaway(ctx, t, scene, env, state) {
  const { safe, theme } = state;
  const imgs = env.assets?.images || {};

  const topY = drawEditorialHeader(ctx, safe, {
    kicker: 'ACT 07 / 07 · DAILY HYGIENE PRINCIPLES',
    title: '回到日常：**三個溫和又踏實的清潔原則**',
    rightTag: 'AAD · ASCRS · CDC',
    accent: PALETTE.teal,
    theme,
    enter: clamp(scene.localTime / 0.45),
  });

  const closeH = 166;
  const closeGap = 24;
  const cardsH = safe.y + safe.height - topY - closeH - closeGap;
  const cardGap = 28;
  const cardW = Math.floor((safe.width - cardGap * 2) / 3);

  const allFinale = t >= 270.0;
  const principles = [
    {
      num: 'PRINCIPLE 01',
      title: '彈性沐浴與保濕',
      kind: 'bath',
      color: PALETTE.warm,
      startAt: 248.4,
      active: t >= 248.4 && t < 257.2,
      bullets: [
        '依**流汗、髒污與皮膚狀況**調整頻率',
        '乾燥時改以**溫水短洗**（5–10 分鐘）',
        '洗完趁皮膚仍**微濕時立即保濕**',
      ],
      source: 'Harvard Health · AAD',
    },
    {
      num: 'PRINCIPLE 02',
      title: '如廁後溫和清潔',
      kind: 'gentle-clean',
      color: PALETTE.cool,
      startAt: 257.1,
      active: t >= 257.1 && t < 265.2,
      bullets: [
        '有條件時，改以**溫水輕柔清潔**',
        '清潔後輕柔**拍乾水分**而非用力搓擦',
        '兼顧潔淨並減少局部表皮摩擦刺激',
      ],
      source: 'PCDS · Cleveland Clinic · ASCRS',
    },
    {
      num: 'PRINCIPLE 03',
      title: '肥皂與流動清水洗手',
      kind: 'handwash',
      color: PALETTE.teal,
      startAt: 265.1,
      active: t >= 265.1 && t < 270.0,
      bullets: [
        '依**美國疾管署（CDC）**日常衛生指引',
        '使用**肥皂搭配流動的水**確實洗手',
        '守住每一天最關鍵且安心的清潔習慣',
      ],
      source: '美國疾管署 CDC',
    },
  ];

  principles.forEach((pItem, idx) => {
    const cx = safe.x + idx * (cardW + cardGap);
    const ent = ease.outCubic(clamp((t - pItem.startAt) / 0.58));
    const isLit = pItem.active || allFinale;
    const baseAlpha = ent <= 0.01 ? 0.22 : lerp(0.22, 1.0, ent);
    const focusAlpha = !allFinale && t >= 248.4 && !pItem.active && ent > 0.5 ? 0.78 : 1.0;

    ctx.save();
    ctx.globalAlpha *= baseAlpha * focusAlpha;
    const cy = topY + lerp(20, 0, ent);
    drawSurfaceCard(ctx, cx, cy, cardW, cardsH, {
      theme,
      radius: 22,
      borderColor: isLit ? withAlpha(pItem.color, pItem.active ? 0.74 : 0.42) : null,
    });

    // 頂部序號與徽章圖示
    ctx.font = `700 17px ${FONT_FAMILIES.mono}`;
    ctx.fillStyle = pItem.color;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.fillText(pItem.num, cx + 26, cy + 22);

    drawPrincipleEmblem(ctx, cx + cardW / 2, cy + 104, 48, pItem.kind, t, pItem.color);

    ctx.font = `800 30px ${FONT_FAMILIES.sans}`;
    ctx.fillStyle = theme.text;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    ctx.fillText(pItem.title, cx + cardW / 2, cy + 168);

    // 細分隔線
    ctx.strokeStyle = withAlpha(theme.text, 0.10);
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(cx + 28, cy + 216);
    ctx.lineTo(cx + cardW - 28, cy + 216);
    ctx.stroke();

    // 三行清爽重點清單
    let by = cy + 236;
    pItem.bullets.forEach((bText, bIdx) => {
      const bEnt = stagger(t - pItem.startAt, bIdx, 0.25, 0.45, ease.outCubic);
      ctx.save();
      ctx.globalAlpha *= Math.max(0.25, bEnt);
      ctx.fillStyle = pItem.color;
      ctx.beginPath();
      ctx.arc(cx + 34, by + 13, 4.5, 0, Math.PI * 2);
      ctx.fill();
      const bh = drawWrappedText(ctx, bText, cx + 50, by, cardW - 76, {
        fontSize: 21,
        fontWeight: 600,
        lineHeight: 1.4,
        color: theme.text,
        highlightColor: pItem.color,
      });
      by += bh + 14;
      ctx.restore();
    });

    // 卡片底部來源註記
    drawPillBadge(ctx, pItem.source, cx + 26, cy + cardsH - 48, {
      color: PALETTE.muted,
      bgAlpha: 0.08,
      borderAlpha: 0.2,
      fontSize: 16,
      height: 28,
    });

    ctx.restore();
  });

  // 底部優雅定格收束卡（溫和水珠意象 ＋ 總結短句與參考機構總覽）
  const closeY = topY + cardsH + closeGap;
  const closeEnt = ease.outCubic(clamp((t - 268.2) / 0.75));
  ctx.save();
  ctx.globalAlpha *= lerp(0.32, 1.0, closeEnt);
  drawSurfaceCard(ctx, safe.x, closeY, safe.width, closeH, {
    theme,
    radius: 20,
    borderColor: allFinale ? withAlpha(PALETTE.teal, 0.48) : null,
  });

  const thumbW = 240;
  drawImageFrame(ctx, imgs['warm-shower'], safe.x + 14, closeY + 14, thumbW, closeH - 28, {
    theme,
    frameStyle: 'clean',
    radius: 14,
    caption: '',
    credit: '',
    shadow: false,
    progress: scene.progress,
    kenBurns: { zoomFrom: 1.0, zoomTo: 1.04, panX: 0, panY: 0 },
  });

  const cTxtX = safe.x + thumbW + 38;
  const cTxtW = safe.width - thumbW - 62;
  drawWrappedText(
    ctx,
    '清潔習慣沒有唯一標準答案——**理解環境、傾聽皮膚**，讓每一天的清潔都更從容安心。',
    cTxtX,
    closeY + 26,
    cTxtW,
    {
      fontSize: 28,
      fontWeight: 800,
      lineHeight: 1.35,
      color: theme.text,
      highlightColor: PALETTE.teal,
    }
  );

  drawWrappedText(
    ctx,
    '主要參考來源：Euromonitor · YouGov · Kantar · 花王 · ASHRAE · 中央氣象署 · Harvard Health · AAD · Future Museum · PCDS · Cleveland Clinic · ASCRS · CDC',
    cTxtX,
    closeY + 84,
    cTxtW,
    { fontSize: 16.5, fontWeight: 500, lineHeight: 1.45, color: PALETTE.muted }
  );

  ctx.restore();
}
