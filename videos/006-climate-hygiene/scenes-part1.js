/**
 * 006-climate-hygiene — 前半部完整分鏡（第 1～3 幕：0.00s–145.89s）
 *  - 第 1 幕 01-hook (0.00–39.16s)：2014 Euromonitor 同口徑三地淋浴主圖 ＋ 四大驅動因子
 *  - 第 2 幕 02-skin-physics (39.16–71.26s)：高溫高濕蒸發受阻 vs. 空氣乾燥與過度搓洗雙側剖面
 *  - 第 3 幕 03-global-data (71.26–145.89s)：實測地區定位圖 ＋ 美英 YouGov ＋ 巴西缺水危機 ＋ 花王冬夏雙欄與 CSV 總表
 */

import { clamp, ease, lerp, stagger } from '../../engine/core.js';
import { withAlpha } from '../../engine/themes.js';
import {
  FONT_FAMILIES,
  drawDataTable,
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
  drawSkinDrynessDiagram,
  drawSkinEvaporationDiagram,
  drawSurveyLocatorMap,
  drawUnifiedHorizontalBars,
} from './charts-gfx.js';

/** 繪製第 1 幕後半部之「淋浴 vs. 泡澡」極簡線條插畫 */
function drawShowerVsBathVignette(ctx, x, y, w, h, t) {
  ctx.save();
  roundRectPath(ctx, x, y, w, h, 16);
  ctx.fillStyle = PALETTE.paperDeep;
  ctx.fill();

  const midX = x + w / 2;
  ctx.strokeStyle = PALETTE.border;
  ctx.lineWidth = 1.4;
  ctx.setLineDash([5, 5]);
  ctx.beginPath();
  ctx.moveTo(midX, y + 22);
  ctx.lineTo(midX, y + h - 22);
  ctx.stroke();
  ctx.setLineDash([]);

  // 左側：蓮蓬頭與動態水珠（回家沖澡）
  const lx = x + w * 0.25;
  const ly = y + h * 0.42;
  ctx.strokeStyle = PALETTE.warm;
  ctx.lineWidth = 3.2;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(lx - 42, ly - 52);
  ctx.lineTo(lx - 42, ly - 24);
  ctx.quadraticCurveTo(lx - 42, ly - 44, lx - 12, ly - 38);
  ctx.stroke();

  ctx.fillStyle = PALETTE.warm;
  ctx.beginPath();
  ctx.arc(lx - 4, ly - 34, 15, Math.PI * 0.85, Math.PI * 1.95);
  ctx.closePath();
  ctx.fill();

  for (let i = 0; i < 4; i++) {
    const prog = ((t * 1.45) + i * 0.27) % 1;
    const dx = lx - 14 + i * 11 + prog * 14;
    const dy = ly - 14 + prog * 68;
    const a = Math.sin(prog * Math.PI);
    ctx.strokeStyle = withAlpha(PALETTE.warm, 0.8 * a);
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(dx, dy);
    ctx.lineTo(dx + 3, dy + 11);
    ctx.stroke();
  }

  ctx.font = `700 21px ${FONT_FAMILIES.sans}`;
  ctx.fillStyle = PALETTE.warm;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'bottom';
  ctx.fillText('一回家想沖澡', lx, y + h - 18);

  // 右側：暖水浴缸與上升蒸氣（冬天泡澡）
  const rx = x + w * 0.75;
  const ry = y + h * 0.50;
  ctx.strokeStyle = PALETTE.cool;
  ctx.lineWidth = 3.2;
  roundRectPath(ctx, rx - 56, ry - 4, 112, 42, 16);
  ctx.fillStyle = withAlpha(PALETTE.cool, 0.14);
  ctx.fill();
  ctx.stroke();

  // 水面波紋
  ctx.beginPath();
  for (let i = 0; i <= 16; i++) {
    const wx = rx - 46 + (92 / 16) * i;
    const wy = ry + 6 + Math.sin(t * 3 + i * 0.7) * 2.2;
    if (i === 0) ctx.moveTo(wx, wy);
    else ctx.lineTo(wx, wy);
  }
  ctx.strokeStyle = withAlpha(PALETTE.cool, 0.65);
  ctx.lineWidth = 2;
  ctx.stroke();

  // 三道緩升蒸氣線
  for (let s = 0; s < 3; s++) {
    const sx = rx - 26 + s * 26;
    const cyc = ((t * 0.55) + s * 0.33) % 1;
    const sy0 = ry - 14 - cyc * 14;
    const sy1 = sy0 - 30;
    ctx.strokeStyle = withAlpha(PALETTE.cool, 0.65 * Math.sin(cyc * Math.PI));
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(sx, sy0);
    ctx.quadraticCurveTo(sx + Math.sin(t * 2.4 + s) * 7, (sy0 + sy1) / 2, sx, sy1);
    ctx.stroke();
  }

  ctx.font = `700 21px ${FONT_FAMILIES.sans}`;
  ctx.fillStyle = PALETTE.cool;
  ctx.fillText('冬天更想泡澡', rx, y + h - 18);

  ctx.restore();
}

/* ============================================================================
 * 第 1 幕：01-hook (0.00s – 39.16s) — 同口徑三地淋浴頻率對比 ＋ 四大驅動因子
 * ========================================================================== */
export function renderScene01Hook(ctx, t, scene, env, state) {
  const { safe, theme } = state;
  const imgs = env.assets?.images || {};

  // 兩段平滑交叉轉場：Phase 1A (0..21.05s) 三地數據主圖 → Phase 1B (21.05..39.16s) 四大驅動因子
  const splitT = 20.85;
  const phaseB = ease.inOutCubic(clamp((t - splitT) / 0.65));
  const phaseA = 1 - phaseB;

  if (phaseA > 0.005) {
    ctx.save();
    ctx.globalAlpha *= phaseA;

    const topY = drawEditorialHeader(ctx, safe, {
      kicker: 'ACT 01 / 07 · GLOBAL SHOWER HABITS',
      title: '世界各地，**每週洗幾次澡**？',
      rightTag: '2014 Euromonitor · 同口徑調查',
      accent: PALETTE.warm,
      theme,
      enter: clamp(0.88 + scene.localTime / 0.4),
    });

    // 上半部：三張等寬實景統計卡（每張寬 525px ≤ 原圖寬度，極致銳利）
    const cardGap = 28;
    const cardW = Math.floor((safe.width - cardGap * 2) / 3);
    const cardH = 304;
    const imgH = 224;

    const countries = [
      {
        key: 'brazil-sunny',
        name: '巴西 Brazil',
        stat: '約 12 次／週',
        color: PALETTE.warm,
        revealAt: 0.45,
        statAt: 11.2,
        active: t >= 7.7 && t < 15.4,
      },
      {
        key: 'summer-outdoor',
        name: '美國 United States',
        stat: '約 7 次／週',
        color: PALETTE.amber,
        revealAt: 0.68,
        statAt: 16.0,
        active: t >= 15.4 && t < 18.0,
      },
      {
        key: 'cool-rainy-uk',
        name: '英國 United Kingdom',
        stat: '約 5 次／週',
        color: PALETTE.cool,
        revealAt: 0.90,
        statAt: 18.2,
        active: t >= 18.0 && t < 21.0,
      },
    ];

    countries.forEach((c, idx) => {
      const cx = safe.x + idx * (cardW + cardGap);
      const rev = ease.outCubic(clamp((t - c.revealAt) / 0.55));
      const ent = lerp(0.86, 1.0, rev);
      const cy = topY + lerp(10, 0, rev);
      const isAnyFocused = t >= 7.7 && t < 19.3;
      const cardDim = isAnyFocused && !c.active ? 0.84 : 1.0;

      ctx.save();
      ctx.globalAlpha *= ent * cardDim;
      drawSurfaceCard(ctx, cx, cy, cardW, cardH, {
        theme,
        radius: 20,
        borderColor: c.active || t >= 19.3 ? withAlpha(c.color, c.active ? 0.72 : 0.42) : null,
      });

      drawImageFrame(ctx, imgs[c.key], cx + 10, cy + 10, cardW - 20, imgH, {
        theme,
        frameStyle: 'clean',
        radius: 14,
        caption: '',
        credit: '',
        progress: clamp(t / 21),
        kenBurns: { zoomFrom: 1.0, zoomTo: 1.045, panX: 0, panY: 0 },
        shadow: false,
      });

      // 卡片底部資訊列
      const rowY = cy + imgH + 42;
      ctx.font = `800 25px ${FONT_FAMILIES.sans}`;
      ctx.fillStyle = theme.text;
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.fillText(c.name, cx + 20, rowY);

      const statPop = ease.outBack(clamp((t - c.statAt) / 0.48));
      if (statPop > 0.02) {
        ctx.save();
        ctx.translate(cx + cardW - 20, rowY);
        ctx.scale(statPop, statPop);
        drawPillBadge(ctx, c.stat, 0, -17, {
          color: c.color,
          bgAlpha: c.active || t >= 19.3 ? 0.18 : 0.12,
          borderAlpha: c.active || t >= 19.3 ? 0.50 : 0.3,
          fontSize: 20,
          padX: 14,
          height: 34,
          align: 'right',
        });
        ctx.restore();
      } else {
        ctx.font = `600 18px ${FONT_FAMILIES.mono}`;
        ctx.fillStyle = PALETTE.muted;
        ctx.textAlign = 'right';
        ctx.fillText('2014 調查地區', cx + cardW - 20, rowY);
      }

      ctx.restore();
    });

    // 下半部：同口徑 2014 Euromonitor 水平柱狀主圖
    const barY = topY + cardH + 24;
    const barH = safe.y + safe.height - barY;
    const chartEnt = ease.outCubic(clamp((t - 7.4) / 0.55));
    ctx.save();
    ctx.globalAlpha *= lerp(0.88, 1, chartEnt);
    drawUnifiedHorizontalBars(ctx, safe.x, barY, safe.width, barH, {
      title: '每週平均淋浴次數',
      sourceBadge: '2014 Euromonitor · 圖表經《The Atlantic》轉載（《國家報》作巴西補充）',
      footnote: '註：依原轉載圖表數字標註「約」，呈現受訪者跨國淋浴習慣，不做乾淨程度排名。',
      maxValue: 14,
      ticks: [0, 4, 8, 12],
      unit: '次／週',
      theme,
      items: [
        {
          label: '巴西',
          value: 12,
          prefix: '約 ',
          suffix: '次',
          color: PALETTE.warm,
          progress: clamp((t - 9.2) / 1.15),
          focused: t < 15.4 || t >= 19.3,
        },
        {
          label: '美國',
          value: 7,
          prefix: '約 ',
          suffix: '次',
          color: PALETTE.amber,
          progress: clamp((t - 15.6) / 0.95),
          focused: t < 7.7 || (t >= 15.4 && t < 18.0) || t >= 19.3,
        },
        {
          label: '英國',
          value: 5,
          prefix: '約 ',
          suffix: '次',
          color: PALETTE.cool,
          progress: clamp((t - 18.0) / 0.95),
          focused: t < 7.7 || t >= 18.0,
        },
      ],
    });
    ctx.restore();
    ctx.restore();
  }

  // Phase 1B：核心提問 ＋ 四大影響因素（對拍第 4–6 句）
  if (phaseB > 0.005) {
    ctx.save();
    ctx.globalAlpha *= phaseB;

    const topY = drawEditorialHeader(ctx, safe, {
      kicker: 'ACT 01 / 07 · WHY HABITS DIFFER',
      title: '是什麼在影響我們的**清潔選擇**？',
      rightTag: '環境感受 × 生活條件',
      accent: PALETTE.warm,
      theme,
      enter: phaseB,
    });

    const bodyH = safe.y + safe.height - topY;
    const gap = 34;
    const leftW = 636;
    const rightX = safe.x + leftW + gap;
    const rightW = safe.width - leftW - gap;

    // 左側核心提問卡
    drawSurfaceCard(ctx, safe.x, topY, leftW, bodyH, { theme, radius: 22 });
    const qPad = 32;
    drawPillBadge(ctx, '核心提問', safe.x + qPad, topY + qPad, {
      color: PALETTE.warm,
      fontSize: 18,
      height: 32,
    });
    drawWrappedText(
      ctx,
      '為什麼有人一回家就想**沖澡**，有人到了冬天更想**泡澡**？',
      safe.x + qPad,
      topY + qPad + 52,
      leftW - qPad * 2,
      {
        fontSize: 38,
        fontWeight: 800,
        lineHeight: 1.35,
        color: theme.text,
        highlightColor: PALETTE.warm,
      }
    );

    drawShowerVsBathVignette(
      ctx,
      safe.x + qPad,
      topY + 260,
      leftW - qPad * 2,
      bodyH - 296,
      t
    );

    // 右側 2×2 四大驅動因子格
    const gGap = 24;
    const cellW = Math.floor((rightW - gGap) / 2);
    const cellH = Math.floor((bodyH - gGap) / 2);

    const factors = [
      {
        num: '01',
        title: '氣溫與濕度',
        desc: '改變汗水蒸發與散熱速率，左右體表悶熱或乾燥程度。',
        color: PALETTE.warm,
        revealAt: 26.1,
        active: t >= 26.2 && t < 31.1,
      },
      {
        num: '02',
        title: '皮膚體表感受',
        desc: '濕黏感或乾癢緊繃，直接影響人們對清洗與保濕的需求。',
        color: PALETTE.cool,
        revealAt: 27.6,
        active: t >= 27.6 && t < 31.1,
      },
      {
        num: '03',
        title: '生活習慣與活動量',
        desc: '通勤流汗、工作髒污與文化作息，決定日常清洗節奏。',
        color: PALETTE.amber,
        revealAt: 31.3,
        active: t >= 31.3 && t < 35.5,
      },
      {
        num: '04',
        title: '用水與設施條件',
        desc: '水資源供應、暖氣與衛浴設備，讓清潔方式因地而異。',
        color: PALETTE.teal,
        revealAt: 33.4,
        active: t >= 33.4,
      },
    ];

    factors.forEach((f, idx) => {
      const col = idx % 2;
      const row = Math.floor(idx / 2);
      const fx = rightX + col * (cellW + gGap);
      const fy = topY + row * (cellH + gGap);
      const p = ease.outCubic(clamp((t - f.revealAt) / 0.5));
      const slideY = lerp(24, 0, p);

      ctx.save();
      ctx.globalAlpha *= p;
      drawSurfaceCard(ctx, fx, fy + slideY, cellW, cellH, {
        theme,
        radius: 20,
        borderColor: f.active ? withAlpha(f.color, 0.72) : null,
      });

      // 頂部色條
      roundRectPath(ctx, fx + 26, fy + slideY + 24, 52, 6, 3);
      ctx.fillStyle = f.color;
      ctx.fill();

      ctx.font = `800 20px ${FONT_FAMILIES.mono}`;
      ctx.fillStyle = withAlpha(f.color, 0.85);
      ctx.textAlign = 'right';
      ctx.textBaseline = 'top';
      ctx.fillText(f.num, fx + cellW - 26, fy + slideY + 20);

      drawWrappedText(ctx, f.title, fx + 26, fy + slideY + 52, cellW - 52, {
        fontSize: 30,
        fontWeight: 800,
        lineHeight: 1.25,
        color: theme.text,
      });

      drawWrappedText(ctx, f.desc, fx + 26, fy + slideY + 106, cellW - 52, {
        fontSize: 22,
        fontWeight: 500,
        lineHeight: 1.48,
        color: PALETTE.muted,
      });
      ctx.restore();
    });

    ctx.restore();
  }
}

/* ============================================================================
 * 第 2 幕：02-skin-physics (39.16s – 71.26s) — 高溫高濕 vs. 空氣乾燥雙側剖面
 * ========================================================================== */
export function renderScene02SkinPhysics(ctx, t, scene, env, state) {
  const { safe, theme } = state;
  const imgs = env.assets?.images || {};

  const topY = drawEditorialHeader(ctx, safe, {
    kicker: 'ACT 02 / 07 · SKIN & ENVIRONMENT',
    title: '溫濕度如何改變**皮膚的感受**？',
    rightTag: 'CDC · AAD · Harvard Health',
    accent: t >= 56.2 ? PALETTE.cool : PALETTE.warm,
    theme,
    enter: clamp(scene.localTime / 0.5),
  });

  const gap = 36;
  const colW = Math.floor((safe.width - gap) / 2);
  const colH = safe.y + safe.height - topY;
  const leftX = safe.x;
  const rightX = safe.x + colW + gap;

  // 左右聚焦權重（前半段 39.2–56.2s 聚焦高溫高濕；後半段 56.2–71.3s 聚焦乾燥側）
  const leftFocus = t < 56.2 ? 1.0 : lerp(1.0, 0.74, clamp((t - 56.2) / 0.6));
  const rightFocus = t < 56.0
    ? lerp(0.0, 0.45, clamp((t - 40.2) / 0.7))
    : lerp(0.45, 1.0, clamp((t - 56.0) / 0.55));

  const humidityLevel = ease.inOutCubic(clamp((t - 48.2) / 1.4));
  const dryLevel = ease.outCubic(clamp((t - 56.4) / 1.2));
  const stressLevel = ease.outCubic(clamp((t - 62.9) / 1.6));

  // ---------- 左側面板：高溫高濕（CDC 熱環境蒸發散熱） ----------
  ctx.save();
  ctx.globalAlpha *= leftFocus * ease.outCubic(clamp(scene.localTime / 0.55));
  drawSurfaceCard(ctx, leftX, topY, colW, colH, {
    theme,
    radius: 22,
    borderColor: t >= 43.0 && t < 56.4 ? withAlpha(PALETTE.warm, 0.68) : null,
  });

  const p = 26;
  drawPillBadge(ctx, '炎熱 × 高濕環境', leftX + p, topY + p, {
    color: PALETTE.warm,
    fontSize: 19,
    height: 34,
  });
  ctx.font = `600 17px ${FONT_FAMILIES.mono}`;
  ctx.fillStyle = PALETTE.muted;
  ctx.textAlign = 'right';
  ctx.textBaseline = 'middle';
  ctx.fillText('來源：美國疾管署 CDC', leftX + colW - p, topY + p + 17);

  const diagY = topY + 76;
  const diagH = 332;
  drawSkinEvaporationDiagram(ctx, leftX + p, diagY, colW - p * 2, diagH, {
    t,
    humidityLevel,
    enter: clamp((t - 40.0) / 0.6),
  });

  // 左側重點條列 ＋ 右下微霧水珠小框
  const notesY = diagY + diagH + 24;
  const miniImgW = 212;
  const miniImgH = 148;
  const textMaxW = colW - p * 2 - miniImgW - 22;

  const b1 = ease.outCubic(clamp((t - 43.2) / 0.5));
  ctx.save();
  ctx.globalAlpha *= b1;
  drawWrappedText(ctx, '**排汗與蒸發散熱**\n炎熱時身體靠汗水蒸發帶走熱量。', leftX + p, notesY, textMaxW, {
    fontSize: 22,
    fontWeight: 600,
    lineHeight: 1.42,
    color: theme.text,
    highlightColor: PALETTE.cool,
  });
  ctx.restore();

  const b2 = ease.outCubic(clamp((t - 48.3) / 0.5));
  ctx.save();
  ctx.globalAlpha *= b2;
  drawWrappedText(ctx, '**高濕減緩蒸發**\n散熱效果下降，皮膚容易覺得黏。', leftX + p, notesY + 108, textMaxW, {
    fontSize: 22,
    fontWeight: 600,
    lineHeight: 1.42,
    color: theme.text,
    highlightColor: PALETTE.warm,
  });
  ctx.restore();

  // 右下水氣氛圍微框（不放大，銳利精緻）
  drawImageFrame(ctx, imgs['warm-shower'], leftX + colW - p - miniImgW, notesY + 18, miniImgW, miniImgH, {
    theme,
    frameStyle: 'clean',
    radius: 14,
    caption: '',
    credit: '',
    shadow: false,
    alpha: b2,
  });

  ctx.restore();

  // ---------- 右側面板：空氣乾燥（AAD / Harvard Health） ----------
  ctx.save();
  ctx.globalAlpha *= rightFocus;
  drawSurfaceCard(ctx, rightX, topY, colW, colH, {
    theme,
    radius: 22,
    borderColor: t >= 56.2 ? withAlpha(PALETTE.cool, 0.7) : null,
  });

  drawPillBadge(ctx, '空氣乾燥環境', rightX + p, topY + p, {
    color: PALETTE.cool,
    fontSize: 19,
    height: 34,
  });
  ctx.font = `600 17px ${FONT_FAMILIES.mono}`;
  ctx.fillStyle = PALETTE.muted;
  ctx.textAlign = 'right';
  ctx.textBaseline = 'middle';
  ctx.fillText('來源：美國皮膚科醫學會 AAD', rightX + colW - p, topY + p + 17);

  drawSkinDrynessDiagram(ctx, rightX + p, diagY, colW - p * 2, diagH, {
    t,
    dryLevel,
    stressLevel,
    enter: clamp((t - 40.5) / 0.7),
  });

  const r1 = ease.outCubic(clamp((t - 56.4) / 0.5));
  ctx.save();
  ctx.globalAlpha *= r1;
  drawWrappedText(ctx, '**容易乾燥、發癢或脫屑**\n環境偏乾時，角質表層更容易缺水不適。', rightX + p, notesY, colW - p * 2, {
    fontSize: 22,
    fontWeight: 600,
    lineHeight: 1.42,
    color: theme.text,
    highlightColor: PALETTE.cool,
  });
  ctx.restore();

  const r2 = ease.outCubic(clamp((t - 62.9) / 0.5));
  ctx.save();
  ctx.globalAlpha *= r2;
  drawWrappedText(
    ctx,
    '**不當洗法會加重刺激**\n水溫太熱、洗太久或用力搓洗，都可能讓皮膚更乾癢。',
    rightX + p,
    notesY + 108,
    colW - p * 2,
    {
      fontSize: 22,
      fontWeight: 600,
      lineHeight: 1.42,
      color: theme.text,
      highlightColor: PALETTE.warm,
    }
  );
  ctx.restore();

  ctx.restore();
}

/* ============================================================================
 * 第 3 幕：03-global-data (71.26s – 145.89s) — 四段獨立實測圖卡 ＋ CSV 總覽
 * ========================================================================== */
function drawAct3StepRail(ctx, x, y, w, activeStep) {
  const steps = [
    { label: '01 美國 YouGov', color: PALETTE.amber },
    { label: '02 英國 YouGov', color: PALETTE.cool },
    { label: '03 巴西用水條件', color: PALETTE.warm },
    { label: '04 日本冬夏洗法', color: PALETTE.teal },
  ];
  const gap = 14;
  const sw = Math.floor((w - gap * 3) / 4);
  steps.forEach((s, i) => {
    const sx = x + i * (sw + gap);
    const isAct = i === activeStep;
    const isPast = i < activeStep;
    roundRectPath(ctx, sx, y, sw, 36, 18);
    ctx.fillStyle = isAct
      ? s.color
      : isPast
        ? withAlpha(s.color, 0.14)
        : withAlpha(PALETTE.ink, 0.05);
    ctx.fill();
    ctx.font = `700 18px ${FONT_FAMILIES.sans}`;
    ctx.fillStyle = isAct ? '#FFFFFF' : isPast ? s.color : PALETTE.muted;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(s.label, sx + sw / 2, y + 18.5);
  });
}

/** Beat 3A：美國 YouGov 2014（n = 1,169）獨立圖卡 */
function drawBeat3A_US(ctx, t, x, y, w, h, { imgs, theme }) {
  const gap = 32;
  const leftW = Math.round(w * 0.44);
  const rightX = x + leftW + gap;
  const rightW = w - leftW - gap;

  const mapH = Math.round(h * 0.56);
  drawSurveyLocatorMap(ctx, x, y, leftW, mapH, {
    activeKey: 'us',
    t,
    theme,
    title: '調查地區定位｜美國',
    subtitle: '僅標註本幕引述之公開調查涵蓋地區',
  });

  drawImageFrame(ctx, imgs['summer-outdoor'], x, y + mapH + 20, leftW, h - mapH - 20, {
    theme,
    frameStyle: 'card',
    progress: clamp((t - 71.3) / 20.5),
    kenBurns: { zoomFrom: 1.0, zoomTo: 1.04, panX: 0, panY: 0 },
    badge: '美國調查地區示意',
    caption: '美國受訪成人生活街景示意',
    credit: '',
  });

  // 右側獨立數據卡（單位：% 受訪比例）
  drawSurfaceCard(ctx, rightX, y, rightW, h, { theme, radius: 22 });
  const pad = 32;

  drawPillBadge(ctx, '獨立指標：每天至少淋浴或泡澡一次（%）', rightX + pad, y + pad, {
    color: PALETTE.amber,
    fontSize: 18,
    height: 34,
  });

  drawWrappedText(ctx, '美國成人日常清潔調查', rightX + pad, y + 82, rightW - pad * 2, {
    fontSize: 38,
    fontWeight: 800,
    color: theme.text,
  });

  ctx.font = `600 19px ${FONT_FAMILIES.mono}`;
  ctx.fillStyle = PALETTE.muted;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.fillText('來源：YouGov America 2014 年原始發布 · 全國樣本 n = 1,169 名成人', rightX + pad, y + 136);

  // 兩顆大型百分比環（全國 66% vs. 南部調查地區 71%）
  const p66 = ease.outExpo(clamp((t - 78.2) / 1.4));
  const p71 = ease.outExpo(clamp((t - 86.7) / 1.3));
  const ringY = y + 320;
  const r1X = rightX + rightW * 0.28;
  const r2X = rightX + rightW * 0.72;

  drawProgressRing(ctx, r1X, ringY, 96, 0.66 * p66, {
    theme,
    color: PALETTE.amber,
    lineWidth: 18,
    label: `${Math.round(66 * p66)}%`,
    sublabel: '全美成人',
  });

  ctx.save();
  ctx.globalAlpha *= clamp((t - 86.55) / 0.45);
  drawProgressRing(ctx, r2X, ringY, 96, 0.71 * p71, {
    theme,
    color: PALETTE.warm,
    lineWidth: 18,
    label: `${Math.round(71 * p71)}%`,
    sublabel: '南部調查地區',
  });
  ctx.restore();

  // 下方對比說明框（依旁白節拍分句揭曉，不提前劇透 71%）
  const boxY = y + 462;
  const boxH = h - 492;
  roundRectPath(ctx, rightX + pad, boxY, rightW - pad * 2, boxH, 16);
  ctx.fillStyle = PALETTE.paperDeep;
  ctx.fill();

  const summaryText = t >= 86.65
    ? '在 2014 年 YouGov 調查的 **1,169 名**美國成人中，**66%** 表示每天至少淋浴或泡澡一次；其中南部調查地區受訪者為 **71%**。'
    : '在 2014 年 YouGov 調查的 **1,169 名**美國成人中，**66%** 表示每天至少淋浴或泡澡一次。';
  drawWrappedText(
    ctx,
    summaryText,
    rightX + pad + 22,
    boxY + 22,
    rightW - pad * 2 - 44,
    {
      fontSize: 23,
      fontWeight: 600,
      lineHeight: 1.5,
      color: theme.text,
      highlightColor: PALETTE.amber,
    }
  );
}

/** Beat 3B：英國 YouGov 2025/04（n = 2,185）＋ 2024 大不列顛獨立對照 */
function drawBeat3B_UK(ctx, t, x, y, w, h, { imgs, theme }) {
  const gap = 32;
  const leftW = Math.round(w * 0.44);
  const rightX = x + leftW + gap;
  const rightW = w - leftW - gap;

  const mapH = Math.round(h * 0.56);
  drawSurveyLocatorMap(ctx, x, y, leftW, mapH, {
    activeKey: 'uk',
    t,
    theme,
    title: '調查地區定位｜英國',
    subtitle: '溫帶海洋性氣候・冷涼多雨',
  });

  drawImageFrame(ctx, imgs['cool-rainy-uk'], x, y + mapH + 20, leftW, h - mapH - 20, {
    theme,
    frameStyle: 'card',
    progress: clamp((t - 92.0) / 17.5),
    kenBurns: { zoomFrom: 1.0, zoomTo: 1.04, panX: 0, panY: 0 },
    badge: '英國倫敦・溫帶海洋性氣候',
    caption: '冷涼多雨街景（非乾冷地區示例）',
    credit: '',
  });

  // 右側：英國 2025 獨立數據主卡 ＋ 2024 大不列顛獨立副框
  drawSurfaceCard(ctx, rightX, y, rightW, h, { theme, radius: 22 });
  const pad = 32;

  drawPillBadge(ctx, '獨立指標：淋浴或泡澡頻率分布（%）', rightX + pad, y + pad, {
    color: PALETTE.cool,
    fontSize: 18,
    height: 34,
  });

  drawWrappedText(ctx, '英國成人清潔頻率分布', rightX + pad, y + 82, rightW - pad * 2, {
    fontSize: 38,
    fontWeight: 800,
    color: theme.text,
  });

  ctx.font = `600 19px ${FONT_FAMILIES.mono}`;
  ctx.fillStyle = PALETTE.muted;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.fillText('來源：YouGov UK · 2025 年 4 月 7–8 日 · 英國成人 n = 2,185', rightX + pad, y + 136);

  // 100% 堆疊比例條（55% 每天至少一次 | 38% 每週 2–6 次 | 7% 其他）
  const barX = rightX + pad;
  const barY = y + 190;
  const barW = rightW - pad * 2;
  const barH = 54;
  const p55 = ease.outExpo(clamp((t - 92.5) / 1.1));
  const p38 = ease.outExpo(clamp((t - 100.3) / 1.1));

  roundRectPath(ctx, barX, barY, barW, barH, 14);
  ctx.fillStyle = withAlpha(PALETTE.ink, 0.08);
  ctx.fill();

  ctx.save();
  roundRectPath(ctx, barX, barY, barW, barH, 14);
  ctx.clip();

  const w55 = barW * 0.55 * p55;
  ctx.fillStyle = PALETTE.cool;
  ctx.fillRect(barX, barY, w55, barH);

  const w38 = barW * 0.38 * p38;
  ctx.fillStyle = PALETTE.amber;
  ctx.fillRect(barX + w55, barY, w38, barH);

  const w7 = barW * 0.07 * p38;
  ctx.fillStyle = '#B8B0A4';
  ctx.fillRect(barX + w55 + w38, barY, w7, barH);
  ctx.restore();

  ctx.font = `800 22px ${FONT_FAMILIES.mono}`;
  ctx.fillStyle = '#FFFFFF';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  if (w55 > 90) ctx.fillText('55%', barX + w55 / 2, barY + barH / 2);
  if (w38 > 80) ctx.fillText('38%', barX + w55 + w38 / 2, barY + barH / 2);

  // 兩欄細目卡
  const dY = barY + barH + 24;
  const dGap = 20;
  const dW = Math.floor((barW - dGap) / 2);
  const dH = 148;

  const cards = [
    {
      title: '每天至少洗一次',
      val: '55%',
      detail: '一天一次 46% ＋ 一天超過一次 9%',
      color: PALETTE.cool,
      active: t < 100.2,
    },
    {
      title: '每週淋浴或泡澡 2–6 次',
      val: '38%',
      detail: '每週 4–6 次 18% ＋ 每週 2–3 次 20%',
      color: PALETTE.amber,
      active: t >= 100.2,
    },
  ];
  cards.forEach((c, idx) => {
    const cx = barX + idx * (dW + dGap);
    roundRectPath(ctx, cx, dY, dW, dH, 16);
    ctx.fillStyle = withAlpha(c.color, c.active ? 0.12 : 0.06);
    ctx.fill();
    ctx.strokeStyle = withAlpha(c.color, c.active ? 0.55 : 0.22);
    ctx.lineWidth = c.active ? 2 : 1.2;
    ctx.stroke();

    ctx.font = `800 38px ${FONT_FAMILIES.mono}`;
    ctx.fillStyle = c.color;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.fillText(c.val, cx + 20, dY + 18);

    ctx.font = `700 21px ${FONT_FAMILIES.sans}`;
    ctx.fillStyle = theme.text;
    ctx.fillText(c.title, cx + 20, dY + 68);

    ctx.font = `500 18px ${FONT_FAMILIES.sans}`;
    ctx.fillStyle = PALETTE.muted;
    ctx.fillText(c.detail, cx + 20, dY + 104);
  });

  // 下方獨立副卡：2024 年 4 月 YouGov 大不列顛調查（明確區分不同調查）
  const subY = dY + dH + 24;
  const subH = y + h - subY - 26;
  const subAlpha = ease.outCubic(clamp((t - 103.5) / 0.6));
  ctx.save();
  ctx.globalAlpha *= subAlpha;
  roundRectPath(ctx, barX, subY, barW, subH, 16);
  ctx.fillStyle = PALETTE.paperDeep;
  ctx.fill();
  ctx.strokeStyle = withAlpha(PALETTE.cool, 0.35);
  ctx.lineWidth = 1.4;
  ctx.stroke();

  ctx.font = `700 18px ${FONT_FAMILIES.mono}`;
  ctx.fillStyle = PALETTE.cool;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.fillText('另一項獨立調查｜2024 年 4 月 YouGov 大不列顛成人（n = 3,762）', barX + 22, subY + 18);

  drawWrappedText(
    ctx,
    '在「每兩天洗一次」的獨立選項中，共有 **24%** 受訪者勾選該頻率。',
    barX + 22,
    subY + 52,
    barW - 44,
    {
      fontSize: 23,
      fontWeight: 700,
      color: theme.text,
      highlightColor: PALETTE.cool,
    }
  );
  ctx.restore();
}

/** Beat 3C：巴西缺水危機（2016 報導轉引 Kantar）獨立對照 */
function drawBeat3C_BrazilWater(ctx, t, x, y, w, h, { imgs, theme }) {
  const gap = 32;
  const leftW = Math.round(w * 0.42);
  const rightX = x + leftW + gap;
  const rightW = w - leftW - gap;

  const mapH = Math.round(h * 0.56);
  drawSurveyLocatorMap(ctx, x, y, leftW, mapH, {
    activeKey: 'brazil',
    t,
    theme,
    title: '調查地區定位｜巴西',
    subtitle: '2014–2015 乾旱缺水期間之用水條件實例',
  });

  drawImageFrame(ctx, imgs['brazil-sunny'], x, y + mapH + 20, leftW, h - mapH - 20, {
    theme,
    frameStyle: 'card',
    progress: clamp((t - 109.5) / 20),
    kenBurns: { zoomFrom: 1.0, zoomTo: 1.045, panX: 0, panY: 0 },
    badge: '巴西・用水條件改變習慣',
    caption: '巴西里約濱海景觀（境內涵蓋多種氣候區）',
    credit: '',
  });

  // 右側：全國 vs. 大聖保羅缺水危機前後獨立對照圖卡
  drawSurfaceCard(ctx, rightX, y, rightW, h, { theme, radius: 22 });
  const pad = 32;

  drawPillBadge(ctx, '獨立指標：每週平均洗澡次數（次／週）', rightX + pad, y + pad, {
    color: PALETTE.warm,
    fontSize: 18,
    height: 34,
  });

  drawWrappedText(ctx, '用水條件如何直接改變頻率？', rightX + pad, y + 82, rightW - pad * 2, {
    fontSize: 38,
    fontWeight: 800,
    color: theme.text,
  });

  ctx.font = `600 18px ${FONT_FAMILIES.mono}`;
  ctx.fillStyle = PALETTE.muted;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.fillText('來源：2016 年《VEJA São Paulo》／UGT 報導轉引 Kantar（樣本數未公布）', rightX + pad, y + 136);

  const areaX = rightX + pad;
  const areaW = rightW - pad * 2;
  const maxVal = 18;

  const groups = [
    {
      title: '巴西全國平均（2014 缺水危機前後）',
      beforeLabel: '危機前',
      beforeVal: 15.7,
      afterLabel: '危機期間',
      afterVal: 13.8,
      delta: '-1.9 次／週',
      color: PALETTE.warm,
      startAt: 115.0,
      boxY: y + 184,
    },
    {
      title: '大聖保羅地區（都會區獨立統計）',
      beforeLabel: '2014 年初',
      beforeVal: 13.8,
      afterLabel: '危機期間',
      afterVal: 12.5,
      delta: '-1.3 次／週',
      color: PALETTE.amber,
      startAt: 123.5,
      boxY: y + 366,
    },
  ];

  groups.forEach((g) => {
    const p = ease.outExpo(clamp((t - g.startAt) / 1.3));
    const gH = 160;
    roundRectPath(ctx, areaX, g.boxY, areaW, gH, 16);
    ctx.fillStyle = PALETTE.paperDeep;
    ctx.fill();

    ctx.font = `800 22px ${FONT_FAMILIES.sans}`;
    ctx.fillStyle = theme.text;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.fillText(g.title, areaX + 20, g.boxY + 16);

    if (p > 0.35) {
      drawPillBadge(ctx, g.delta, areaX + areaW - 20, g.boxY + 12, {
        color: g.color,
        fontSize: 18,
        height: 30,
        align: 'right',
      });
    }

    const bTrackX = areaX + 126;
    const bTrackW = areaW - 266;
    const rows = [
      { lbl: g.beforeLabel, val: g.beforeVal, alpha: 0.48, prog: clamp(p * 1.2) },
      { lbl: g.afterLabel, val: g.afterVal, alpha: 1.0, prog: clamp((p - 0.15) * 1.25) },
    ];
    rows.forEach((r, ri) => {
      const ry = g.boxY + 62 + ri * 46;
      ctx.font = `600 19px ${FONT_FAMILIES.sans}`;
      ctx.fillStyle = PALETTE.muted;
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.fillText(r.lbl, areaX + 20, ry + 14);

      roundRectPath(ctx, bTrackX, ry, bTrackW, 28, 14);
      ctx.fillStyle = withAlpha(PALETTE.ink, 0.08);
      ctx.fill();

      const rw = Math.max(20, (r.val / maxVal) * bTrackW * clamp(r.prog));
      if (r.prog > 0.01) {
        roundRectPath(ctx, bTrackX, ry, rw, 28, 14);
        ctx.fillStyle = withAlpha(g.color, r.alpha);
        ctx.fill();
      }

      ctx.font = `800 22px ${FONT_FAMILIES.mono}`;
      ctx.fillStyle = r.alpha > 0.8 ? g.color : PALETTE.muted;
      ctx.fillText(`${(r.val * clamp(r.prog)).toFixed(1)} 次`, bTrackX + bTrackW + 18, ry + 14);
    });
  });

  // 底部補註（同報導縮短淋浴時間）
  const footY = y + 544;
  ctx.font = `600 20px ${FONT_FAMILIES.sans}`;
  ctx.fillStyle = theme.text;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  drawWrappedText(
    ctx,
    '同份報導並指出，約 **70%** 受訪民眾縮短單次淋浴時間（5 分鐘內比例由 27% 升至 38%）。',
    areaX,
    footY,
    areaW,
    {
      fontSize: 20,
      fontWeight: 600,
      lineHeight: 1.4,
      color: PALETTE.muted,
      highlightColor: PALETTE.warm,
    }
  );
}

/** Beat 3D：日本花王 2020「每天泡浴缸比例」兩欄原圖重製 ＋ 外部 CSV 實證數據總覽 */
function drawBeat3D_JapanCSV(ctx, t, x, y, w, h, { csvData, theme }) {
  const gap = 32;
  const leftW = Math.round(w * 0.45);
  const rightX = x + leftW + gap;
  const rightW = w - leftW - gap;

  // 左側：花王 2020 兩欄直柱圖（冬季 64% vs. 夏季 36%）
  drawSurfaceCard(ctx, x, y, leftW, h, { theme, radius: 22 });
  const pad = 28;

  drawPillBadge(ctx, '獨立指標：每天泡浴缸的比例（%）', x + pad, y + pad, {
    color: PALETTE.teal,
    fontSize: 18,
    height: 34,
  });

  drawWrappedText(ctx, '日本冬夏泡澡轉換對比', x + pad, y + 78, leftW - pad * 2, {
    fontSize: 34,
    fontWeight: 800,
    color: theme.text,
  });

  ctx.font = `500 18px ${FONT_FAMILIES.sans}`;
  ctx.fillStyle = PALETTE.muted;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.fillText('花王 2020 年發布｜調查對象：12–69 歲日本女性', x + pad, y + 126);

  // 兩根垂直主柱
  const plotX = x + pad + 42;
  const plotW = leftW - pad * 2 - 52;
  const plotTop = y + 174;
  const plotBot = y + h - 156;
  const plotH = plotBot - plotTop;
  const maxPct = 80;

  // 水平輔助格線
  ctx.font = `600 16px ${FONT_FAMILIES.mono}`;
  ctx.textAlign = 'right';
  ctx.textBaseline = 'middle';
  for (const tk of [0, 20, 40, 60, 80]) {
    const gy = plotBot - (tk / maxPct) * plotH;
    ctx.strokeStyle = tk === 0 ? withAlpha(PALETTE.ink, 0.28) : PALETTE.grid;
    ctx.lineWidth = tk === 0 ? 1.6 : 1;
    ctx.beginPath();
    ctx.moveTo(plotX, gy);
    ctx.lineTo(plotX + plotW, gy);
    ctx.stroke();
    ctx.fillStyle = PALETTE.muted;
    ctx.fillText(`${tk}%`, plotX - 10, gy);
  }

  const pWin = ease.outExpo(clamp((t - 131.2) / 1.3));
  const pSum = ease.outExpo(clamp((t - 138.8) / 1.3));
  const cols = [
    {
      label: '冬季',
      sub: '2020/01 · n=641',
      val: 64,
      p: pWin,
      color: PALETTE.cool,
      cx: plotX + plotW * 0.28,
    },
    {
      label: '夏季',
      sub: '2019/07 · n=642',
      val: 36,
      p: pSum,
      color: PALETTE.warm,
      cx: plotX + plotW * 0.72,
    },
  ];
  const colBarW = 128;

  cols.forEach((c) => {
    const bh = (c.val / maxPct) * plotH * c.p;
    const bx = c.cx - colBarW / 2;
    const by = plotBot - bh;

    if (bh > 2) {
      roundRectPath(ctx, bx, by, colBarW, bh, 14);
      const grad = ctx.createLinearGradient(bx, by, bx, plotBot);
      grad.addColorStop(0, c.color);
      grad.addColorStop(1, withAlpha(c.color, 0.76));
      ctx.fillStyle = grad;
      ctx.fill();
    }

    ctx.font = `800 36px ${FONT_FAMILIES.mono}`;
    ctx.fillStyle = c.color;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'bottom';
    ctx.fillText(`${Math.round(c.val * c.p)}%`, c.cx, by - 10);

    ctx.font = `800 24px ${FONT_FAMILIES.sans}`;
    ctx.fillStyle = theme.text;
    ctx.textBaseline = 'top';
    ctx.fillText(c.label, c.cx, plotBot + 12);

    ctx.font = `600 17px ${FONT_FAMILIES.mono}`;
    ctx.fillStyle = PALETTE.muted;
    ctx.fillText(c.sub, c.cx, plotBot + 42);
  });

  // 底部樣本提醒
  drawWrappedText(
    ctx,
    '夏天有較多人不泡浴缸、改為只淋浴。此數據專指女性泡浴缸頻率。',
    x + pad,
    y + h - 66,
    leftW - pad * 2,
    { fontSize: 19, fontWeight: 500, lineHeight: 1.38, color: PALETTE.muted }
  );

  // 右側：直讀外部 climate-bathing.csv 呈現本幕實證數據表（調整精簡標記防截斷）
  const records = csvData?.records || [];
  const compactRegion = (r) => r.replace('（全國・缺水危機期間）', '（缺水期）');
  const compactYearSample = (rec) => {
    const yr = String(rec.year || '').slice(0, 4);
    const n = rec.sample_size && rec.sample_size !== '未公布' ? ` · n=${rec.sample_size}` : '';
    return `${yr}${n}`;
  };
  const tableRows = records.slice(0, 13).map((rec) => [
    compactRegion(rec.region || ''),
    rec.metric || '',
    `${rec.value || ''}${rec.unit === '%' ? '%' : ` ${rec.unit || ''}`}`.trim(),
    compactYearSample(rec),
  ]);

  const selectedIdx = [0, 1, 2, 3, 5, 9, 11, 12];
  const displayRows = selectedIdx
    .filter((i) => tableRows[i])
    .map((i) => tableRows[i]);

  const hlRows = t >= 138.8 ? [6, 7] : [6];
  drawDataTable(ctx, rightX, y, rightW, h, {
    theme,
    title: '本片實證資料總覽（直讀 climate-bathing.csv）',
    headers: ['調查地區', '指標定義', '數值', '年份／樣本'],
    rows: displayRows,
    colWeights: [1.3, 1.75, 0.9, 1.25],
    aligns: ['left', 'left', 'right', 'right'],
    highlightRow: hlRows,
    footnote: '各筆調查單位與對象獨立標註，完整 13 筆含來源網址見 assets/climate-bathing.csv',
    fontSize: 19,
    progress: clamp((t - 129.6) / 1.2),
  });
}

export function renderScene03GlobalData(ctx, t, scene, env, state) {
  const { safe, theme, csvData } = state;
  const imgs = env.assets?.images || {};

  // 4 個獨立子節拍切點（完全貼合 subtitles.json 句級時間碼）
  // 3A: 71.26..91.95 (美國 YouGov)
  // 3B: 91.95..109.40 (英國 YouGov 2025 + 2024)
  // 3C: 109.40..129.30 (巴西 Kantar 缺水危機)
  // 3D: 129.30..145.89 (日本花王 + CSV 總表)
  let activeBeat = 0;
  let beatStart = 71.26;
  let beatEnd = 91.95;
  if (t >= 129.30) {
    activeBeat = 3;
    beatStart = 129.30;
    beatEnd = 145.89;
  } else if (t >= 109.40) {
    activeBeat = 2;
    beatStart = 109.40;
    beatEnd = 129.30;
  } else if (t >= 91.95) {
    activeBeat = 1;
    beatStart = 91.95;
    beatEnd = 109.40;
  }

  const beatAccent = [PALETTE.amber, PALETTE.cool, PALETTE.warm, PALETTE.teal][activeBeat];
  const topY = drawEditorialHeader(ctx, safe, {
    kicker: 'ACT 03 / 07 · SURVEYS, WATER & SEASONS',
    title: '',
    rightTag: '獨立口徑實測數據 · 不混軸比較',
    accent: beatAccent,
    theme,
    enter: clamp(scene.localTime / 0.45),
  });

  // 4 段節拍進度軌道
  drawAct3StepRail(ctx, safe.x, topY + 2, safe.width, activeBeat);

  const contentY = topY + 54;
  const contentH = safe.y + safe.height - contentY;

  // 各節拍柔和進出場包絡
  const beatIn = ease.outCubic(clamp((t - beatStart) / 0.42));
  const beatOut = activeBeat < 3 ? ease.outCubic(clamp((beatEnd - t) / 0.32)) : 1;
  const beatAlpha = Math.min(beatIn, beatOut);

  ctx.save();
  ctx.globalAlpha *= beatAlpha;

  if (activeBeat === 0) {
    drawBeat3A_US(ctx, t, safe.x, contentY, safe.width, contentH, { imgs, theme });
  } else if (activeBeat === 1) {
    drawBeat3B_UK(ctx, t, safe.x, contentY, safe.width, contentH, { imgs, theme });
  } else if (activeBeat === 2) {
    drawBeat3C_BrazilWater(ctx, t, safe.x, contentY, safe.width, contentH, { imgs, theme });
  } else {
    drawBeat3D_JapanCSV(ctx, t, safe.x, contentY, safe.width, contentH, { csvData, theme });
  }

  ctx.restore();
}
