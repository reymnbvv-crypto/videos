/**
 * 003-etops-history — 前半部（第 1～4 幕）電影級動態分鏡實作
 * 每一處視覺轉折皆精準卡點於真實人聲時間碼（LINE_TIMES[0..16]），
 * 並嚴格遵守安全邊距（底部留白予字幕）與航空史獨立查證規範。
 */

import { clamp, ease, invLerp, lerp, stagger } from '../../engine/core.js';
import { withAlpha } from '../../engine/themes.js';
import {
  FONT_FAMILIES,
  drawSurfaceCard,
  drawTag,
  drawTitleBlock,
  drawWrappedText,
  roundRectPath,
} from '../../engine/components.js';
import {
  AIRPORT_GROUPS,
  createMapProjection,
  drawAirportMarkers,
  drawAviationMapBase,
  drawEtopsCoverageLayer,
  drawGreatCircleRoute,
} from './map-data.js';
import {
  drawAirlinerSideProfile,
  drawAirlinerTopView,
  drawHighBypassTurbofan,
  drawIfsdTrendChart,
  drawPistonEngine,
} from './aviation-gfx.js';

/** 繪製小巧狀態徽章膠囊 */
function drawPill(ctx, text, x, y, {
  bg = 'rgba(56, 189, 248, 0.16)',
  border = 'rgba(56, 189, 248, 0.5)',
  color = '#E0F2FE',
  fontSize = 20,
  padX = 16,
  height = 36,
  align = 'left',
} = {}) {
  ctx.save();
  ctx.font = `700 ${fontSize}px ${FONT_FAMILIES.sans}`;
  const tw = ctx.measureText(text).width;
  const w = tw + padX * 2;
  const px = align === 'center' ? x - w / 2 : align === 'right' ? x - w : x;
  roundRectPath(ctx, px, y, w, height, height / 2);
  ctx.fillStyle = bg;
  ctx.fill();
  ctx.strokeStyle = border;
  ctx.lineWidth = 1.4;
  ctx.stroke();
  ctx.fillStyle = color;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, px + w / 2, y + height / 2 + 0.5);
  ctx.restore();
  return w;
}

/* ============================================================================
 * 第 1 幕 `01-hook`（0.00s – 26.33s）：消失的兩具引擎
 *  #1 (0.30–7.28)  四發巨無霸 → 雙發客機接棒
 *  #2 (7.63–12.15) ETOPS 延程飛行安全標準翻牌揭示
 *  #3 (12.50–20.18) Engines Turn Or Passengers Swim（航空圈戲稱）
 *  #4 (20.58–25.98) 改寫波音、空巴與麥道三巨頭命運
 * ========================================================================== */

export function renderScene01Hook(ctx, t, scene, safe, theme) {
  // 三個主視覺段落平滑交叉淡入淡出：
  // Phase A (0.0 – 7.5s): 四發 → 雙發形變開場
  // Phase B (7.4 – 20.5s): ETOPS 機械翻牌 → Engines Turn Or Passengers Swim
  // Phase C (20.3 – 26.33s): 1953–2023 時間軸與三巨頭廠徽登場
  const phaseA = clamp(invLerp(0.0, 0.6, t)) * (1 - ease.inOutCubic(invLerp(7.1, 7.8, t)));
  const phaseB = ease.outCubic(invLerp(7.35, 8.1, t)) * (1 - ease.inOutCubic(invLerp(20.0, 20.7, t)));
  const phaseC = ease.outCubic(invLerp(20.25, 21.0, t));

  /* ---------- Phase A: 四發 → 雙發形變 ---------- */
  if (phaseA > 0.01) {
    ctx.save();
    ctx.globalAlpha *= phaseA;

    const morph = ease.inOutCubic(invLerp(3.9, 6.4, t));
    drawTitleBlock(ctx, {
      kicker: 'AVIATION HISTORY · ETOPS',
      title: '消失的\n**兩具引擎**',
      subtitle: '昔日橫越大洋常見的四發巨無霸，如今在許多跨洋航線上已由雙發客機接棒。',
      x: safe.x,
      y: safe.y + 92,
      maxWidth: safe.width * 0.44,
      theme,
      localTime: scene.localTime,
      titleSize: 82,
      subtitleSize: 30,
    });

    // 左下機隊演變儀表卡
    const cardY = safe.y + 520;
    const cardW = safe.width * 0.42;
    drawSurfaceCard(ctx, safe.x, cardY, cardW, 175, {
      theme,
      radius: 18,
      accentBar: true,
      accentColor: morph > 0.5 ? theme.accent : theme.accentSecondary,
    });

    ctx.font = `700 20px ${FONT_FAMILIES.mono}`;
    ctx.fillStyle = withAlpha(theme.textMuted, 0.9);
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.fillText('TRANSOCEANIC FLEET SHIFT · 機隊演變示意', safe.x + 28, cardY + 24);

    // 引擎數量指示燈 4 → 2（四格對稱填滿卡片寬度）
    const activeCount = morph < 0.5 ? 4 : 2;
    const engGap = 16;
    const engW = (cardW - 56 - engGap * 3) / 4;
    for (let i = 0; i < 4; i++) {
      const isOuter = i === 0 || i === 3;
      const lit = isOuter ? 1 - morph : 1;
      const bx = safe.x + 28 + i * (engW + engGap);
      const by = cardY + 72;
      roundRectPath(ctx, bx, by, engW, 72, 12);
      ctx.fillStyle = withAlpha(lit > 0.5 ? theme.accent : '#64748B', 0.14 + 0.14 * lit);
      ctx.fill();
      ctx.strokeStyle = withAlpha(lit > 0.5 ? theme.accent : '#64748B', 0.35 + 0.5 * lit);
      ctx.lineWidth = 1.6;
      ctx.stroke();

      ctx.font = `700 22px ${FONT_FAMILIES.mono}`;
      ctx.fillStyle = withAlpha(theme.text, 0.35 + 0.65 * lit);
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(`ENG ${i + 1}`, bx + engW / 2, by + 26);
      ctx.font = `600 17px ${FONT_FAMILIES.sans}`;
      ctx.fillStyle = lit > 0.5 ? '#7DD3FC' : withAlpha(theme.textMuted, 0.5);
      ctx.fillText(lit > 0.5 ? '運轉中' : '已精簡', bx + engW / 2, by + 52);
    }

    // 右側航電掃描圓盤 ＋ 四發→雙發精緻俯視客機
    const cx = safe.x + safe.width * 0.74;
    const cy = safe.y + safe.height * 0.47;
    const enterPlane = ease.outExpo(invLerp(0.15, 1.35, t));

    // 外環刻度圈
    ctx.save();
    ctx.translate(cx, cy);
    ctx.strokeStyle = withAlpha(theme.accent, 0.24);
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, 0, 290, 0, Math.PI * 2);
    ctx.stroke();

    ctx.strokeStyle = withAlpha(theme.accent, 0.16);
    ctx.setLineDash([6, 8]);
    ctx.beginPath();
    ctx.arc(0, 0, 232, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);

    // 刻度短線
    for (let deg = 0; deg < 360; deg += 15) {
      const a = (deg * Math.PI) / 180;
      const rIn = deg % 45 === 0 ? 276 : 283;
      ctx.strokeStyle = withAlpha(theme.accent, deg % 45 === 0 ? 0.5 : 0.22);
      ctx.beginPath();
      ctx.moveTo(Math.cos(a) * rIn, Math.sin(a) * rIn);
      ctx.lineTo(Math.cos(a) * 292, Math.sin(a) * 292);
      ctx.stroke();
    }
    ctx.restore();

    drawAirlinerTopView(ctx, cx + (1 - enterPlane) * 60, cy, 1.72, {
      engines: 4,
      outerEngineAlpha: 1 - morph,
      innerScale: lerp(0.95, 1.24, morph),
      angle: -Math.PI / 6 + Math.sin(t * 0.55) * 0.03,
      stroke: theme.accent,
      accent: theme.accentSecondary,
      t,
      alpha: enterPlane,
    });

    // 右下動態狀態小牌
    drawPill(
      ctx,
      activeCount === 4 ? '4 ENGINES · 昔日越洋巨無霸' : '2 ENGINES · 現代長程雙發客機',
      cx,
      cy + 318,
      {
        bg: morph > 0.5 ? 'rgba(56, 189, 248, 0.18)' : 'rgba(245, 185, 66, 0.16)',
        border: morph > 0.5 ? 'rgba(56, 189, 248, 0.55)' : 'rgba(245, 185, 66, 0.55)',
        color: morph > 0.5 ? '#E0F2FE' : '#FEF3C7',
        align: 'center',
        fontSize: 22,
        height: 42,
      }
    );

    ctx.restore();
  }

  /* ---------- Phase B: ETOPS 機械翻牌 → Engines Turn Or Passengers Swim ---------- */
  if (phaseB > 0.01) {
    ctx.save();
    ctx.globalAlpha *= phaseB;

    const jokeShift = ease.inOutCubic(invLerp(12.3, 13.3, t));
    const letters = ['E', 'T', 'O', 'P', 'S'];
    const words = ['Engines', 'Turn', 'Or', 'Passengers', 'Swim'];
    const zhWords = ['引擎', '繼續轉', '否則', '乘客', '下水游泳'];
    const tileW = 210;
    const tileH = 224;
    const gap = 36;
    const totalW = letters.length * tileW + (letters.length - 1) * gap;
    const startX = safe.centerX - totalW / 2;
    const baseY = lerp(safe.y + 180, safe.y + 74, jokeShift);

    // 頂部標籤
    drawPill(
      ctx,
      jokeShift > 0.4 ? '航空圈戲稱 · BACKRONYM' : 'EXTENDED OPERATIONS · 延程飛行安全標準',
      safe.centerX,
      safe.y + 14,
      {
        align: 'center',
        bg: jokeShift > 0.4 ? 'rgba(245, 185, 66, 0.18)' : 'rgba(56, 189, 248, 0.18)',
        border: jokeShift > 0.4 ? 'rgba(245, 185, 66, 0.6)' : 'rgba(56, 189, 248, 0.55)',
        color: jokeShift > 0.4 ? '#FEF3C7' : '#E0F2FE',
        fontSize: 21,
        height: 40,
      }
    );

    // 5 格航空機械翻牌（Split-flap）
    for (let i = 0; i < 5; i++) {
      const flip = ease.outBack(stagger(t - 7.55, i, 0.13, 0.42));
      const tx = startX + i * (tileW + gap);
      const ty = baseY;

      ctx.save();
      ctx.translate(tx + tileW / 2, ty + tileH / 2);
      ctx.scale(1, Math.max(0.05, flip));
      ctx.translate(-tileW / 2, -tileH / 2);

      // 翻牌底座
      roundRectPath(ctx, 0, 0, tileW, tileH, 20);
      const cardGrad = ctx.createLinearGradient(0, 0, 0, tileH);
      cardGrad.addColorStop(0, '#1B3454');
      cardGrad.addColorStop(0.49, '#132742');
      cardGrad.addColorStop(0.51, '#0E1F36');
      cardGrad.addColorStop(1, '#162D4C');
      ctx.fillStyle = cardGrad;
      ctx.fill();

      const wordLit = ease.outCubic(invLerp(13.8 + i * 0.46, 14.3 + i * 0.46, t));
      ctx.strokeStyle = withAlpha(wordLit > 0.3 ? theme.accentSecondary : theme.accent, 0.45 + 0.45 * wordLit);
      ctx.lineWidth = 2.4;
      ctx.stroke();

      // 翻牌中軸機械縫線與左右鉸鏈
      ctx.fillStyle = 'rgba(5, 12, 22, 0.78)';
      ctx.fillRect(4, tileH / 2 - 2.5, tileW - 8, 5);
      ctx.fillStyle = withAlpha(theme.textMuted, 0.55);
      ctx.fillRect(10, tileH / 2 - 12, 6, 24);
      ctx.fillRect(tileW - 16, tileH / 2 - 12, 6, 24);

      // 巨型英文字母
      ctx.font = `800 132px ${FONT_FAMILIES.display}`;
      ctx.fillStyle = wordLit > 0.3 ? theme.accentSecondary : '#F0F6FC';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(letters[i], tileW / 2, tileH / 2 + 4);

      ctx.restore();

      // Joke 展開引線與單字卡
      if (jokeShift > 0.05) {
        const wProg = ease.outCubic(invLerp(13.8 + i * 0.46, 14.35 + i * 0.46, t));
        if (wProg > 0.01) {
          const cx = tx + tileW / 2;
          const lineTop = ty + tileH + 10;
          const lineBot = lineTop + 50 * wProg;

          ctx.strokeStyle = withAlpha(theme.accentSecondary, 0.65 * wProg);
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.moveTo(cx, lineTop);
          ctx.lineTo(cx, lineBot);
          ctx.stroke();

          ctx.save();
          ctx.globalAlpha *= wProg;
          drawSurfaceCard(ctx, tx - 6, ty + tileH + 66, tileW + 12, 132, {
            theme,
            radius: 16,
            accentBar: true,
            accentColor: theme.accentSecondary,
          });
          ctx.font = `800 30px ${FONT_FAMILIES.display}`;
          ctx.fillStyle = '#FFF7E0';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(words[i], cx, ty + tileH + 115);

          ctx.font = `600 24px ${FONT_FAMILIES.sans}`;
          ctx.fillStyle = theme.accent;
          ctx.fillText(zhWords[i], cx, ty + tileH + 163);
          ctx.restore();
        }
      }
    }

    // Phase B 初期（還沒展開戲稱時）：下方顯示正式中文釋義
    if (jokeShift < 0.85) {
      ctx.save();
      ctx.globalAlpha *= 1 - jokeShift;
      ctx.font = `700 44px ${FONT_FAMILIES.sans}`;
      ctx.fillStyle = theme.text;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('雙發動機延程飛行安全標準', safe.centerX, baseY + tileH + 92);
      ctx.font = `500 26px ${FONT_FAMILIES.mono}`;
      ctx.fillStyle = theme.textMuted;
      ctx.fillText('Extended-range Twin-engine Operations  →  Extended Operations', safe.centerX, baseY + tileH + 146);
      ctx.restore();
    }

    // Phase B 展開戲稱後：底部動態海面波紋（上提留足雙行字幕安全空間）
    if (jokeShift > 0.2) {
      const waveAlpha = ease.outCubic(invLerp(16.0, 17.5, t)) * 0.78;
      if (waveAlpha > 0.01) {
        ctx.save();
        ctx.globalAlpha *= waveAlpha;
        const wy = safe.y + safe.height - 146;
        for (let wIdx = 0; wIdx < 2; wIdx++) {
          ctx.strokeStyle = withAlpha(wIdx === 0 ? '#38BDF8' : '#7DD3FC', 0.45 - wIdx * 0.15);
          ctx.lineWidth = 2.4;
          ctx.beginPath();
          for (let wx = safe.x + 80; wx <= safe.x + safe.width - 80; wx += 14) {
            const dy = Math.sin(wx * 0.018 + t * 3.2 + wIdx * 1.9) * (8 - wIdx * 2.5);
            if (wx === safe.x + 80) ctx.moveTo(wx, wy + wIdx * 16 + dy);
            else ctx.lineTo(wx, wy + wIdx * 16 + dy);
          }
          ctx.stroke();
        }
        ctx.font = `600 23px ${FONT_FAMILIES.sans}`;
        ctx.fillStyle = withAlpha(theme.textMuted, 0.92);
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('幽默背後，藏著長途越洋飛行的終極考驗：萬一在洋面失去一具引擎，飛機該怎麼安全抵達？', safe.centerX, wy + 52);
        ctx.restore();
      }
    }

    ctx.restore();
  }

  /* ---------- Phase C: 1953–2023 三巨頭命運時間光帶 ---------- */
  if (phaseC > 0.01) {
    ctx.save();
    ctx.globalAlpha *= phaseC;

    drawTitleBlock(ctx, {
      kicker: '1953 — 2023 · SEVEN DECADES OF RIVALRY',
      title: '改寫**三巨頭**命運的七十年規則',
      x: safe.x,
      y: safe.y + 38,
      maxWidth: safe.width,
      theme,
      localTime: Math.max(0, t - 20.3),
      titleSize: 64,
    });

    const giants = [
      {
        brand: 'BOEING',
        zh: '波音',
        tag: '四發稱霸 → 767 破冰\n777 / 787 長程雙發霸主',
        engines: 4,
        color: '#38BDF8',
      },
      {
        brand: 'AIRBUS',
        zh: '空中巴士',
        tag: 'A300 雙發先驅 → A310 / A330\nA350-900 推進至 370 分鐘',
        engines: 2,
        color: '#34D399',
      },
      {
        brand: 'McDONNELL DOUGLAS',
        zh: '麥道',
        tag: 'DC-10 三發傳奇 → MD-11 逆風\n1997 年併入波音走向謝幕',
        engines: 3,
        color: '#F5B942',
      },
    ];

    const colGap = 34;
    const cardW = (safe.width - colGap * 2) / 3;
    const cardY = safe.y + 206;
    const cardH = 392;

    for (let i = 0; i < 3; i++) {
      const g = giants[i];
      const enter = ease.outExpo(stagger(t - 20.6, i, 0.28, 0.7));
      const cx = safe.x + i * (cardW + colGap);
      ctx.save();
      ctx.globalAlpha *= enter;
      ctx.translate(0, (1 - enter) * 28);

      drawSurfaceCard(ctx, cx, cardY, cardW, cardH, {
        theme,
        radius: 20,
        accentBar: true,
        accentColor: g.color,
      });

      drawTag(ctx, g.brand, cx + 26, cardY + 24, { theme, color: g.color, fontSize: 18 });

      ctx.font = `800 42px ${FONT_FAMILIES.sans}`;
      ctx.fillStyle = theme.text;
      ctx.textAlign = 'left';
      ctx.textBaseline = 'top';
      ctx.fillText(g.zh, cx + 26, cardY + 68);

      // 精緻代表俯視剪影（縮放與居中微調，確保機翼與上下文字零重疊）
      drawAirlinerTopView(ctx, cx + cardW * 0.56, cardY + 196, 0.64, {
        engines: g.engines,
        highlightTail: g.engines === 3,
        stroke: g.color,
        accent: theme.accentSecondary,
        t,
      });

      drawWrappedText(ctx, g.tag, cx + 26, cardY + 306, cardW - 52, {
        fontSize: 22,
        color: theme.textMuted,
        lineHeight: 1.44,
      });

      ctx.restore();
    }

    // 底部 1953 → 2023 橫向歷史時間光條
    const barY = safe.y + 668;
    const barProg = ease.outCubic(invLerp(21.4, 24.8, t));
    ctx.strokeStyle = withAlpha(theme.accent, 0.25);
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(safe.x, barY);
    ctx.lineTo(safe.x + safe.width, barY);
    ctx.stroke();

    const grad = ctx.createLinearGradient(safe.x, barY, safe.x + safe.width, barY);
    grad.addColorStop(0, '#EF4444');
    grad.addColorStop(0.45, '#F5B942');
    grad.addColorStop(1, '#34D399');
    ctx.strokeStyle = grad;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(safe.x, barY);
    ctx.lineTo(safe.x + safe.width * barProg, barY);
    ctx.stroke();

    const ticks = [
      { p: 0.0, y: '1953', l: '60 分鐘規則' },
      { p: 0.25, y: '1971', l: 'DC-10 三發時代' },
      { p: 0.5, y: '1985', l: 'ETOPS 120m' },
      { p: 0.75, y: '1995', l: '777 180m' },
      { p: 1.0, y: '2014+', l: '最高 370m' },
    ];
    for (const tk of ticks) {
      const tx = safe.x + safe.width * tk.p;
      const lit = barProg >= tk.p - 0.02;
      ctx.fillStyle = lit ? '#F0F6FC' : withAlpha(theme.textMuted, 0.4);
      ctx.beginPath();
      ctx.arc(tx, barY, 6, 0, Math.PI * 2);
      ctx.fill();
      ctx.font = `700 20px ${FONT_FAMILIES.mono}`;
      ctx.textAlign = tk.p === 0 ? 'left' : tk.p === 1 ? 'right' : 'center';
      ctx.fillStyle = lit ? theme.accent : withAlpha(theme.textMuted, 0.5);
      ctx.fillText(tk.y, tx, barY - 22);
      ctx.font = `600 18px ${FONT_FAMILIES.sans}`;
      ctx.fillStyle = lit ? theme.textMuted : withAlpha(theme.textMuted, 0.35);
      ctx.fillText(tk.l, tx, barY + 26);
    }

    ctx.restore();
  }
}

/* ============================================================================
 * 第 2 幕 `02-rule60`（26.33s – 52.60s）：1953 年的 60 分鐘規則
 *  #5 (26.68–31.69) 1953 年活塞引擎故障率偏高
 *  #6 (32.04–37.68) 美國訂下適用雙發與三發飛機的 60 分鐘規則
 *  #7 (38.03–44.78) 單發巡航速度靜風換算，距合格機場 60 分鐘內
 *  #8 (45.13–52.25) 大洋中央浮現超出覆蓋海域，部分雙發航線大幅繞行
 * ========================================================================== */

export function renderScene02Rule60(ctx, t, scene, safe, theme, mapScratch) {
  const leftW = safe.width * 0.34;
  const mapSwitch = ease.inOutCubic(invLerp(37.7, 38.6, t));

  // 左側主標與日期徽章（全幕穩定支撐視線）
  drawPill(ctx, '美國，1953 · 活塞引擎時代', safe.x, safe.y + 18, {
    bg: 'rgba(245, 185, 66, 0.16)',
    border: 'rgba(245, 185, 66, 0.55)',
    color: '#FEF3C7',
    fontSize: 20,
    height: 38,
  });

  drawTitleBlock(ctx, {
    kicker: '',
    title: '60 分鐘\n**備降規則**',
    subtitle: mapSwitch < 0.5
      ? '活塞時代引擎構造複雜、故障率偏高，美國對雙發與三發飛機立下嚴格距離上限。'
      : '以單發巡航速度於靜風下換算，航線每一點皆須位在合格機場 60 分鐘航程內。',
    x: safe.x,
    y: safe.y + 70,
    maxWidth: leftW,
    theme,
    localTime: scene.localTime,
    titleSize: 66,
    subtitleSize: 27,
  });

  // 左下動態重點卡（隨時間切換：活塞法規印章 → 航圖圖例卡）
  const cardY = safe.y + 420;
  const cardH = 310;
  drawSurfaceCard(ctx, safe.x, cardY, leftW, cardH, {
    theme,
    radius: 18,
    accentBar: true,
    accentColor: '#EF4444',
  });

  if (mapSwitch < 0.5) {
    const ruleStamp = ease.outBack(invLerp(32.2, 33.4, t));
    drawTag(ctx, 'U.S. REGULATION · 1953', safe.x + 26, cardY + 26, {
      theme,
      color: '#F87171',
      fontSize: 18,
    });
    drawWrappedText(
      ctx,
      '• **適用對象**：雙發與三發客機\n  （1964 年才豁免三發渦輪飛機）\n• **規劃上限**：距合格備降機場 ≤ 60 分鐘\n• **換算基準**：核准單發巡航速 · 靜風',
      safe.x + 26,
      cardY + 74,
      leftW - 52,
      { fontSize: 23, color: theme.text, highlightColor: theme.accentSecondary, lineHeight: 1.58 }
    );

    // 1953 紅色印章覆蓋浮現
    if (ruleStamp > 0.01) {
      ctx.save();
      ctx.globalAlpha *= clamp(ruleStamp) * (1 - mapSwitch * 2);
      ctx.translate(safe.x + leftW - 115, cardY + 248);
      ctx.rotate(-0.12);
      ctx.scale(lerp(1.4, 1.0, ruleStamp), lerp(1.4, 1.0, ruleStamp));
      roundRectPath(ctx, -96, -28, 192, 56, 10);
      ctx.fillStyle = 'rgba(239, 68, 68, 0.16)';
      ctx.fill();
      ctx.strokeStyle = '#EF4444';
      ctx.lineWidth = 2.6;
      ctx.stroke();
      ctx.font = `800 22px ${FONT_FAMILIES.mono}`;
      ctx.fillStyle = '#FCA5A5';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('60 MIN LIMIT', 0, 1);
      ctx.restore();
    }
  } else {
    ctx.save();
    ctx.globalAlpha *= clamp((mapSwitch - 0.5) * 2);
    drawTag(ctx, 'MAP LEGEND · 航圖圖例（示意）', safe.x + 26, cardY + 26, {
      theme,
      color: theme.accent,
      fontSize: 18,
    });

    const items = [
      { c: '#38BDF8', label: '青藍虛線圓：60 分鐘大圓覆蓋圈' },
      { c: '#EF4444', label: '紅斜紋：超出美國雙發 60 分鐘覆蓋範圍' },
      { c: '#94A3B8', label: '灰虛線：直飛大圓示意線（超出範圍）' },
      { c: '#F5B942', label: '琥珀虛線：沿格陵蘭／冰島繞行示意' },
    ];
    for (let i = 0; i < items.length; i++) {
      const iy = cardY + 86 + i * 52;
      ctx.fillStyle = items[i].c;
      roundRectPath(ctx, safe.x + 28, iy - 6, 16, 16, 4);
      ctx.fill();
      drawWrappedText(ctx, items[i].label, safe.x + 56, iy - 13, leftW - 82, {
        fontSize: 21,
        color: theme.text,
        lineHeight: 1.32,
      });
    }
    ctx.restore();
  }

  // 右側主舞台容器
  const stageRect = {
    x: safe.x + leftW + 44,
    y: safe.y + 12,
    w: safe.width - leftW - 44,
    h: safe.height - 32,
  };

  /* ---------- 右側前半（26.33 – 38.2s）：星型活塞引擎剖面與失效警示 ---------- */
  if (mapSwitch < 0.99) {
    ctx.save();
    ctx.globalAlpha *= 1 - mapSwitch;

    drawSurfaceCard(ctx, stageRect.x, stageRect.y, stageRect.w, stageRect.h, {
      theme,
      radius: 18,
      accentBar: false,
    });

    // 藍圖細格線
    ctx.save();
    roundRectPath(ctx, stageRect.x, stageRect.y, stageRect.w, stageRect.h, 18);
    ctx.clip();
    ctx.strokeStyle = withAlpha(theme.accent, 0.08);
    ctx.lineWidth = 1;
    for (let gx = stageRect.x + 48; gx < stageRect.x + stageRect.w; gx += 48) {
      ctx.beginPath();
      ctx.moveTo(gx, stageRect.y);
      ctx.lineTo(gx, stageRect.y + stageRect.h);
      ctx.stroke();
    }
    for (let gy = stageRect.y + 48; gy < stageRect.y + stageRect.h; gy += 48) {
      ctx.beginPath();
      ctx.moveTo(stageRect.x, gy);
      ctx.lineTo(stageRect.x + stageRect.w, gy);
      ctx.stroke();
    }
    ctx.restore();

    const failProg = clamp(invLerp(32.1, 35.4, t));
    const ecx = stageRect.x + stageRect.w * 0.5;
    const ecy = stageRect.y + stageRect.h * 0.47;

    drawPistonEngine(ctx, ecx, ecy, 195, t, { failProgress: failProg, theme });

    // 上方工程標題
    ctx.font = `700 22px ${FONT_FAMILIES.mono}`;
    ctx.fillStyle = withAlpha(theme.textMuted, 0.9);
    ctx.textAlign = 'left';
    ctx.fillText('RADIAL PISTON ENGINE · 1950s PROPULSION', stageRect.x + 30, stageRect.y + 38);

    // 空中失效紅色警示條
    if (failProg > 0.15) {
      const warnAlpha = ease.outCubic(invLerp(0.15, 0.45, failProg));
      const blink = 0.72 + 0.28 * Math.sin(t * 10);
      ctx.save();
      ctx.globalAlpha *= warnAlpha * blink;
      drawPill(ctx, '⚠ IN-FLIGHT ENGINE FAILURE · 空中引擎失效風險', ecx, stageRect.y + stageRect.h - 94, {
        align: 'center',
        bg: 'rgba(239, 68, 68, 0.22)',
        border: '#EF4444',
        color: '#FECACA',
        fontSize: 22,
        height: 44,
      });
      ctx.restore();
    } else {
      ctx.font = `600 22px ${FONT_FAMILIES.sans}`;
      ctx.fillStyle = withAlpha(theme.textMuted, 0.85);
      ctx.textAlign = 'center';
      ctx.fillText('多缸往復結構複雜、震動劇烈，長途越洋可靠度有限', ecx, stageRect.y + stageRect.h - 62);
    }

    ctx.restore();
  }

  /* ---------- 右側後半（37.7 – 52.60s）：北大西洋 60 分鐘球面航圖 ---------- */
  if (mapSwitch > 0.01) {
    ctx.save();
    ctx.globalAlpha *= mapSwitch;

    const proj = createMapProjection('northAtlantic', stageRect);
    const ringGrow = ease.outCubic(clamp(invLerp(38.1, 44.3, t)));
    const uncoveredAlpha = 0.36 * ease.outCubic(clamp(invLerp(44.8, 46.5, t)));
    const directProg = ease.outCubic(clamp(invLerp(45.5, 48.0, t)));
    const detourProg = ease.outCubic(clamp(invLerp(46.8, 52.0, t)));

    drawAviationMapBase(ctx, proj, theme, { badgeText: '北大西洋航圖示意 · 60 分鐘單發靜風' });
    drawEtopsCoverageLayer(ctx, proj, AIRPORT_GROUPS.northAtlantic, 60 * ringGrow, {
      scratchCanvas: mapScratch,
      theme,
      showUncovered: uncoveredAlpha > 0.01,
      uncoveredAlpha,
    });

    // 直飛大圓參考線（穿過未覆蓋海域）
    if (directProg > 0.01) {
      drawGreatCircleRoute(ctx, proj, ['BOS', 'CDG'], {
        progress: directProg,
        color: 'rgba(226, 232, 240, 0.5)',
        lineWidth: 2.2,
        dashed: true,
        glow: false,
        showPlane: false,
      });
    }

    // 沿格陵蘭／冰島北繞示意航線
    if (detourProg > 0.01) {
      drawGreatCircleRoute(ctx, proj, ['BOS', 'YQX', 'SFJ', 'KEF', 'SNN', 'CDG'], {
        progress: detourProg,
        color: theme.accentSecondary,
        lineWidth: 3.6,
        dashed: true,
        showPlane: detourProg > 0.04,
      });
    }

    drawAirportMarkers(ctx, proj, AIRPORT_GROUPS.northAtlantic, {
      highlightCodes: ['BOS', 'YQX', 'SFJ', 'KEF', 'CDG'],
    });

    // 海域中央清楚浮現「超出 60 分鐘覆蓋範圍」標籤（避開甘德 YQX 與直飛參考線）
    if (uncoveredAlpha > 0.15) {
      const midP = proj.project(-31.5, 43.2);
      ctx.save();
      ctx.globalAlpha *= clamp((uncoveredAlpha - 0.15) / 0.2);
      drawPill(ctx, '超出雙發 60 分鐘覆蓋範圍', midP.x, midP.y - 18, {
        align: 'center',
        bg: 'rgba(127, 29, 29, 0.88)',
        border: '#F87171',
        color: '#FEE2E2',
        fontSize: 19,
        height: 36,
      });
      ctx.restore();
    }

    ctx.restore();
  }
}

/* ============================================================================
 * 第 3 幕 `03-trijet`（52.60s – 93.97s）：三巨頭的代表機型
 *  #9  (52.95–59.70) 波音、麥道與空中巴士各自推出不同引擎配置代表機型
 *  #10 (60.05–67.87) 波音四發 707 與 747，稱霸超長程卻不是每條都裝得滿
 *  #11 (68.22–77.10) 1964 豁免三發，麥道 1971 DC-10、1972 洲際版
 *  #12 (77.45–84.72) 機尾醒目二號引擎避開 60 分鐘限制，成為跨洋主力
 *  #13 (85.07–93.62) 空巴雙發寬體 A300，1970s 依 ICAO 90 分鐘飛越部分北大西洋
 * ========================================================================== */

export function renderScene03Trijet(ctx, t, scene, safe, theme) {
  drawTitleBlock(ctx, {
    kicker: '1960s–1970s · THREE GIANTS, THREE ARCHITECTURES',
    title: '三巨頭的代表機型：**四發 × 三發 × 雙發**',
    x: safe.x,
    y: safe.y + 4,
    maxWidth: safe.width,
    theme,
    localTime: scene.localTime,
    titleSize: 52,
  });

  // 決定每一欄的聚焦權重（引導觀眾視線精準跟隨口播）
  let focusIdx = -1; // -1 = 全體均亮
  if (t >= 60.0 && t < 68.1) focusIdx = 0; // 波音
  else if (t >= 68.1 && t < 84.9) focusIdx = 1; // 麥道 DC-10
  else if (t >= 84.9 && t < 91.6) focusIdx = 2; // 空巴 A300

  const gap = 30;
  const colW = (safe.width - gap * 2) / 3;
  const topY = safe.y + 122;
  const colH = safe.height - 142; // 底緣 903 < 923，為雙行字幕保留寬裕呼吸區

  const cols = [
    {
      brand: 'BOEING · 波音',
      model: '707 / 747',
      engineBadge: '4 具引擎 · 四發',
      variant: '747',
      engines: 4,
      color: '#38BDF8',
    },
    {
      brand: 'McDONNELL DOUGLAS · 麥道',
      model: 'DC-10-30',
      engineBadge: '3 具引擎 · 三發',
      variant: 'dc10',
      engines: 3,
      color: '#F5B942',
    },
    {
      brand: 'AIRBUS · 空中巴士',
      model: 'A300',
      engineBadge: '2 具引擎 · 雙發',
      variant: 'a300',
      engines: 2,
      color: '#34D399',
    },
  ];

  for (let i = 0; i < 3; i++) {
    const c = cols[i];
    const enter = ease.outExpo(stagger(scene.localTime - 0.25, i, 0.22, 0.7));
    const isFocused = focusIdx === -1 || focusIdx === i;
    const dimAlpha = isFocused ? 1.0 : 0.42;
    const liftY = focusIdx === i ? -8 : 0;

    const x = safe.x + i * (colW + gap);
    const y = topY + liftY + (1 - enter) * 28;

    ctx.save();
    ctx.globalAlpha *= enter * dimAlpha;

    drawSurfaceCard(ctx, x, y, colW, colH, {
      theme,
      radius: 20,
      accentBar: true,
      accentColor: c.color,
    });

    // 聚焦光暈外框
    if (focusIdx === i) {
      roundRectPath(ctx, x, y, colW, colH, 20);
      ctx.strokeStyle = withAlpha(c.color, 0.78);
      ctx.lineWidth = 2.6;
      ctx.stroke();
    }

    // 頂部廠牌與引擎數膠囊（精簡右側膠囊寬度，避免與 McDonnell Douglas 長廠名碰撞）
    drawTag(ctx, c.brand, x + 22, y + 24, { theme, color: c.color, fontSize: 16 });
    drawPill(ctx, c.engineBadge, x + colW - 22, y + 21, {
      align: 'right',
      bg: withAlpha(c.color, 0.14),
      border: withAlpha(c.color, 0.48),
      color: '#F0F6FC',
      fontSize: 16,
      height: 30,
      padX: 11,
    });

    // 機型大字
    ctx.font = `800 44px ${FONT_FAMILIES.display}`;
    ctx.fillStyle = theme.text;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.fillText(c.model, x + 24, y + 66);

    // 工程藍圖展示盒（內含側面輪廓 ＋ 小俯視引擎配置圖）
    const boxX = x + 22;
    const boxY = y + 126;
    const boxW = colW - 44;
    const boxH = 278;
    roundRectPath(ctx, boxX, boxY, boxW, boxH, 14);
    ctx.fillStyle = '#0B182A';
    ctx.fill();
    ctx.strokeStyle = withAlpha(c.color, 0.28);
    ctx.lineWidth = 1.4;
    ctx.stroke();

    // 盒內微細工程格線
    ctx.save();
    roundRectPath(ctx, boxX, boxY, boxW, boxH, 14);
    ctx.clip();
    ctx.strokeStyle = withAlpha(c.color, 0.08);
    ctx.lineWidth = 1;
    for (let gx = boxX + 36; gx < boxX + boxW; gx += 36) {
      ctx.beginPath();
      ctx.moveTo(gx, boxY);
      ctx.lineTo(gx, boxY + boxH);
      ctx.stroke();
    }
    for (let gy = boxY + 36; gy < boxY + boxH; gy += 36) {
      ctx.beginPath();
      ctx.moveTo(boxX, gy);
      ctx.lineTo(boxX + boxW, gy);
      ctx.stroke();
    }

    const dc10TailHi = i === 1 && t >= 77.2;

    // 側面經典機型輪廓（上部）
    drawAirlinerSideProfile(ctx, boxX + boxW * 0.5, boxY + 102, 1.32, {
      variant: c.variant,
      stroke: c.color,
      accent: theme.accentSecondary,
      highlightTail: dc10TailHi,
      t,
    });

    // 下半部精巧俯視引擎分佈圖
    drawAirlinerTopView(ctx, boxX + boxW * 0.5, boxY + 212, 0.48, {
      engines: c.engines,
      highlightTail: dc10TailHi,
      stroke: c.color,
      accent: theme.accentSecondary,
      jetGlow: 0.65,
      t,
    });

    // DC-10 第 12 句高亮指向機尾「二號引擎」標註
    if (dc10TailHi) {
      const hiProg = ease.outCubic(invLerp(77.4, 78.5, t));
      ctx.save();
      ctx.globalAlpha *= hiProg;
      const tx = boxX + boxW * 0.5 - 108 * 1.32;
      const ty = boxY + 102 - 28 * 1.32;
      ctx.strokeStyle = theme.accentSecondary;
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.moveTo(tx + 22, ty - 16);
      ctx.lineTo(tx + 82, boxY + 34);
      ctx.lineTo(boxX + boxW - 18, boxY + 34);
      ctx.stroke();

      ctx.font = `700 20px ${FONT_FAMILIES.sans}`;
      ctx.fillStyle = '#FEF3C7';
      ctx.textAlign = 'right';
      ctx.textBaseline = 'bottom';
      ctx.fillText('★ 機尾二號引擎（No. 2）', boxX + boxW - 18, boxY + 29);
      ctx.restore();
    }

    ctx.restore();

    // 下半部各廠專屬歷史重點與動態條（嚴格遵守事實查核要點）
    const infoY = boxY + boxH + 22;

    if (i === 0) {
      // 波音：707/747 四發代表 ＋ 運力門檻條
      drawWrappedText(
        ctx,
        '• **波音 707／747**：跨洋超長程代表機型\n• 4 具引擎不受美國雙發 60 分鐘規則約束',
        x + 24,
        infoY,
        colW - 48,
        { fontSize: 21, color: theme.text, highlightColor: c.color, lineHeight: 1.48 }
      );

      // 載客運力門檻示意條（於 64.0s 隨口播「不是每條航線都裝得滿」亮起）
      const capProg = ease.outCubic(invLerp(63.6, 65.8, t));
      const barX = x + 24;
      const barY = infoY + 144;
      const barW = colW - 48;
      ctx.font = `600 19px ${FONT_FAMILIES.sans}`;
      ctx.fillStyle = theme.textMuted;
      ctx.textAlign = 'left';
      ctx.textBaseline = 'bottom';
      ctx.fillText('高載客量門檻 vs 中運量跨洋需求（示意）', barX, barY - 4);

      roundRectPath(ctx, barX, barY + 6, barW, 24, 8);
      ctx.fillStyle = 'rgba(148, 163, 184, 0.16)';
      ctx.fill();
      roundRectPath(ctx, barX, barY + 6, barW * 0.56 * capProg, 24, 8);
      ctx.fillStyle = withAlpha(c.color, 0.78);
      ctx.fill();
      if (capProg > 0.3) {
        roundRectPath(ctx, barX + barW * 0.58, barY + 6, barW * 0.42 * capProg, 24, 8);
        ctx.fillStyle = 'rgba(239, 68, 68, 0.32)';
        ctx.fill();
        ctx.font = `600 17px ${FONT_FAMILIES.sans}`;
        ctx.fillStyle = '#FCA5A5';
        ctx.textAlign = 'right';
        ctx.textBaseline = 'top';
        ctx.fillText('中運量易出現空座壓力', barX + barW - 4, barY + 38);
      }
    } else if (i === 1) {
      // 麥道 DC-10：1964 豁免 → 1971/1972 推出 → 二號引擎跨洋主力（移除不嚴謹通用油耗勾號）
      const exemptProg = ease.outCubic(invLerp(68.2, 69.5, t));
      if (exemptProg > 0.05) {
        drawPill(ctx, '1964 · 美國豁免三發渦輪飛機', x + 24, infoY - 4, {
          bg: 'rgba(245, 185, 66, 0.18)',
          border: 'rgba(245, 185, 66, 0.6)',
          color: '#FEF3C7',
          fontSize: 18,
          height: 32,
        });
      }
      drawWrappedText(
        ctx,
        '• **1971** 投入服務，**1972** 推洲際版（-30/-40）\n• ✓ 免受美國 60 分鐘規則限制\n• 成為 747 以下中運量跨洋主力',
        x + 24,
        infoY + 40,
        colW - 48,
        { fontSize: 21, color: theme.text, highlightColor: c.color, lineHeight: 1.46 }
      );
      ctx.font = `500 17px ${FONT_FAMILIES.sans}`;
      ctx.fillStyle = withAlpha(theme.textMuted, 0.8);
      ctx.textAlign = 'left';
      ctx.fillText('註：同期三發寬體競爭者亦包含洛克希德 L-1011', x + 24, y + colH - 22);
    } else {
      // 空巴 A300：雙圖例對照 ICAO 90m vs 美國 FAA 60m（絕無「僅限區域」鎖頭！）
      drawWrappedText(
        ctx,
        '• 全球首款雙發寬體客機 **A300**\n• 1970 年代已展開早期跨洋商業運行',
        x + 24,
        infoY,
        colW - 48,
        { fontSize: 21, color: theme.text, highlightColor: c.color, lineHeight: 1.48 }
      );

      const ruleProg = ease.outCubic(invLerp(87.0, 89.2, t));
      const by1 = infoY + 102;
      // 雙圖例卡：ICAO 90 分鐘 vs 美國 60 分鐘
      ctx.save();
      ctx.globalAlpha *= 0.35 + 0.65 * ruleProg;
      roundRectPath(ctx, x + 24, by1, colW - 48, 44, 10);
      ctx.fillStyle = 'rgba(52, 211, 153, 0.16)';
      ctx.fill();
      ctx.strokeStyle = 'rgba(52, 211, 153, 0.55)';
      ctx.lineWidth = 1.4;
      ctx.stroke();
      ctx.font = `700 19px ${FONT_FAMILIES.sans}`;
      ctx.fillStyle = '#A7F3D0';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.fillText('✓ ICAO 90 分鐘：早期部分北大西洋案例', x + 38, by1 + 22);

      const by2 = by1 + 54;
      roundRectPath(ctx, x + 24, by2, colW - 48, 44, 10);
      ctx.fillStyle = 'rgba(245, 185, 66, 0.14)';
      ctx.fill();
      ctx.strokeStyle = 'rgba(245, 185, 66, 0.5)';
      ctx.stroke();
      ctx.fillStyle = '#FDE68A';
      ctx.fillText('▲ 美國 FAA 60 分鐘：仍限制多數跨洋直飛', x + 38, by2 + 22);
      ctx.restore();
    }

    ctx.restore();
  }
}

/* ============================================================================
 * 第 4 幕 `04-breakthrough`（93.97s – 126.17s）：渦扇革命與 1985 里程碑
 *  #14 (94.32–102.07) 高旁通比渦扇省油、空中關車率一路下降
 *  #15 (102.42–109.16) 1985.02.01 TWA 波音 767 波士頓直飛巴黎先行航班
 *  #16 (109.51–117.46) 1985.06 FAA 發布指引，開放申請最高 120 分鐘
 *  #17 (117.81–125.82) 1986 空巴 A310 取得 120 分鐘 ETOPS 型別核准
 * ========================================================================== */

export function renderScene04Breakthrough(ctx, t, scene, safe, theme, mapScratch) {
  // 前半段 (93.97 – 102.3s)：高旁通比渦扇剖面 × IFSD 下降趨勢圖
  // 後半段 (102.1 – 126.17s)：1985–1986 三大里程碑 × 北大西洋 60→120 分鐘覆蓋擴張
  const mapPhase = ease.inOutCubic(invLerp(101.9, 102.8, t));

  /* ---------- Part 4A: 高旁通比渦扇 ＋ 空中關車率下降 ---------- */
  if (mapPhase < 0.99) {
    ctx.save();
    ctx.globalAlpha *= 1 - mapPhase;

    drawTitleBlock(ctx, {
      kicker: '1970s–1980s · HIGH-BYPASS TURBOFAN REVOLUTION',
      title: '**高旁通比渦扇**：更省油、更可靠的引擎革命',
      x: safe.x,
      y: safe.y + 8,
      maxWidth: safe.width,
      theme,
      localTime: scene.localTime,
      titleSize: 52,
    });

    const panelY = safe.y + 132;
    const panelH = safe.height - 150;
    const leftW = safe.width * 0.49;
    const rightW = safe.width - leftW - 34;

    // 左卡：高旁通比渦扇動態剖面
    drawSurfaceCard(ctx, safe.x, panelY, leftW, panelH, {
      theme,
      radius: 18,
      accentBar: true,
      accentColor: theme.accent,
    });
    ctx.font = `700 26px ${FONT_FAMILIES.sans}`;
    ctx.fillStyle = theme.text;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.fillText('高旁通比渦扇引擎氣流示意', safe.x + 26, panelY + 22);

    drawHighBypassTurbofan(ctx, safe.x + 22, panelY + 84, leftW - 44, panelH - 210, t, {
      enter: ease.outCubic(invLerp(94.1, 95.3, t)),
      theme,
    });

    drawWrappedText(
      ctx,
      '• 巨型前端風扇推動大量**外涵道冷氣流**，顯著降低長途油耗\n• 結構與材料全面升級，帶動單具引擎可靠度大幅躍升',
      safe.x + 28,
      panelY + panelH - 110,
      leftW - 56,
      { fontSize: 22, color: theme.textMuted, highlightColor: '#7DD3FC', lineHeight: 1.5 }
    );

    // 右卡：空中關車率（IFSD）下降趨勢圖
    const rx = safe.x + leftW + 34;
    drawSurfaceCard(ctx, rx, panelY, rightW, panelH, {
      theme,
      radius: 18,
      accentBar: true,
      accentColor: '#34D399',
    });

    const chartProg = ease.outCubic(invLerp(96.8, 101.2, t));
    drawIfsdTrendChart(ctx, rx + 8, panelY + 8, rightW - 16, panelH - 120, chartProg, theme);

    drawWrappedText(
      ctx,
      '隨著空中關車率持續探低，雙發客機跨洋飛行的工程條件終於成熟。',
      rx + 28,
      panelY + panelH - 92,
      rightW - 56,
      { fontSize: 22, color: theme.text, lineHeight: 1.48 }
    );

    ctx.restore();
  }

  /* ---------- Part 4B: 1985.02.01 先行首航 → 1985.06 120m 指引 → 1986 A310 ---------- */
  if (mapPhase > 0.01) {
    ctx.save();
    ctx.globalAlpha *= mapPhase;

    const leftW = safe.width * 0.37;
    const expand120 = ease.inOutCubic(invLerp(109.6, 116.8, t));
    const minutes = lerp(60, 120, expand120);

    drawTitleBlock(ctx, {
      kicker: '1985–1986 · TRANSATLANTIC MILESTONES',
      title: expand120 < 0.2 ? '1985 年跨洋\n**先行破冰**' : '備降上限邁向\n**120 分鐘**',
      x: safe.x,
      y: safe.y + 8,
      maxWidth: leftW,
      theme,
      localTime: Math.max(0, t - 102.2),
      titleSize: 58,
    });

    // 左側三張按精確時序點亮的里程碑卡片（嚴格遵守事實查核：先 2/1 TWA、再 6 月 FAA、再 1986 A310）
    const milestones = [
      {
        start: 102.4,
        date: '1985 年 2 月 1 日',
        title: 'TWA 環球航空 · 波音 767-200',
        desc: '波士頓 (BOS) → 巴黎 (CDG) 先行航班',
        color: '#F5B942',
      },
      {
        start: 109.5,
        date: '1985 年 6 月 · FAA AC 120-42',
        title: '最高 120 分鐘備降指引',
        desc: '符合條件航空公司可申請擴張覆蓋上限',
        color: '#38BDF8',
      },
      {
        start: 117.8,
        date: '1986 年 · 空中巴士 A310',
        title: '120 分鐘 ETOPS 型別核准',
        desc: '型別設計與可靠度核准，雙發越洋全面起飛',
        color: '#34D399',
      },
    ];

    const cardStartY = safe.y + 236;
    const cardH = 148;
    const cardGap = 18;

    for (let i = 0; i < milestones.length; i++) {
      const m = milestones[i];
      const enter = ease.outExpo(invLerp(m.start - 0.1, m.start + 0.75, t));
      if (enter <= 0.01) continue;
      const isCurrent = (i === 0 && t < 109.5) || (i === 1 && t >= 109.5 && t < 117.8) || (i === 2 && t >= 117.8);
      const cy = cardStartY + i * (cardH + cardGap);

      ctx.save();
      ctx.globalAlpha *= (isCurrent ? 1 : 0.72) * enter;
      ctx.translate((1 - enter) * -22, 0);

      drawSurfaceCard(ctx, safe.x, cy, leftW, cardH, {
        theme,
        radius: 16,
        accentBar: true,
        accentColor: m.color,
      });
      if (isCurrent && enter > 0.4) {
        roundRectPath(ctx, safe.x, cy, leftW, cardH, 16);
        ctx.strokeStyle = withAlpha(m.color, 0.72);
        ctx.lineWidth = 2.2;
        ctx.stroke();
      }

      ctx.font = `700 18px ${FONT_FAMILIES.mono}`;
      ctx.fillStyle = m.color;
      ctx.textAlign = 'left';
      ctx.textBaseline = 'top';
      ctx.fillText(m.date, safe.x + 26, cy + 20);

      ctx.font = `800 26px ${FONT_FAMILIES.sans}`;
      ctx.fillStyle = theme.text;
      ctx.fillText(m.title, safe.x + 26, cy + 52);

      ctx.font = `500 20px ${FONT_FAMILIES.sans}`;
      ctx.fillStyle = theme.textMuted;
      ctx.fillText(m.desc, safe.x + 26, cy + 96);

      ctx.restore();
    }

    // 右側北大西洋航圖：60 → 120 分鐘球面覆蓋擴張（寫實保留南方局部未覆蓋區域！）
    const mapRect = {
      x: safe.x + leftW + 38,
      y: safe.y + 12,
      w: safe.width - leftW - 38,
      h: safe.height - 32,
    };
    const proj = createMapProjection('northAtlantic', mapRect);
    const twaProg = ease.outCubic(invLerp(102.8, 108.8, t));
    const a310Prog = ease.outCubic(invLerp(118.4, 124.8, t));

    drawAviationMapBase(ctx, proj, theme, {
      badgeText: expand120 < 0.05
        ? '北大西洋示意 · 1985.02.01 先行航線'
        : `北大西洋示意 · ${Math.round(minutes)} 分鐘覆蓋（保留局部未覆蓋區）`,
    });

    drawEtopsCoverageLayer(ctx, proj, AIRPORT_GROUPS.northAtlantic, minutes, {
      scratchCanvas: mapScratch,
      theme,
      showUncovered: true,
      ringColor: expand120 > 0.5 ? '#34D399' : '#38BDF8',
      uncoveredAlpha: 0.34,
    });

    // TWA 767 波士頓 → 巴黎大圓示意航跡
    drawGreatCircleRoute(ctx, proj, ['BOS', 'CDG'], {
      progress: twaProg,
      color: theme.accentSecondary,
      lineWidth: 4.2,
      showPlane: twaProg > 0.03,
    });

    // 1986 空巴 A310 第二條大西洋雙發示意航跡
    if (a310Prog > 0.01) {
      drawGreatCircleRoute(ctx, proj, ['JFK', 'LHR'], {
        progress: a310Prog,
        color: '#34D399',
        lineWidth: 3.4,
        showPlane: a310Prog > 0.03,
      });
    }

    drawAirportMarkers(ctx, proj, AIRPORT_GROUPS.northAtlantic, {
      highlightCodes: a310Prog > 0.1 ? ['BOS', 'CDG', 'JFK', 'LHR', 'KEF', 'TER'] : ['BOS', 'CDG', 'KEF', 'TER'],
    });

    // 航圖左上浮動分鐘數 HUD 讀表
    const hudText = expand120 < 0.05 ? 'TWA 767 · BOS → CDG' : `ETOPS UPPER LIMIT · ${Math.round(minutes)} MIN`;
    drawPill(ctx, hudText, mapRect.x + 18, mapRect.y + 18, {
      bg: 'rgba(8, 18, 32, 0.88)',
      border: expand120 > 0.5 ? '#34D399' : '#F5B942',
      color: expand120 > 0.5 ? '#A7F3D0' : '#FEF3C7',
      fontSize: 20,
      height: 40,
    });

    ctx.restore();
  }
}
