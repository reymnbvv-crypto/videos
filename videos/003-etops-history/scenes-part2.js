/**
 * 003-etops-history — 後半部（第 5～8 幕）電影級動態分鏡實作
 * 每一處視覺轉折皆精準卡點於真實人聲時間碼（LINE_TIMES[17..35]），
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
} from './aviation-gfx.js';

/** 繪製小巧狀態徽章膠囊 */
function drawPill(ctx, text, x, y, {
  bg = 'rgba(56, 189, 248, 0.16)',
  border = 'rgba(56, 189, 248, 0.5)',
  color = '#E0F2FE',
  fontSize = 19,
  padX = 14,
  height = 34,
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

/** 繪製卡片內細緻工程藍圖格線 */
function drawBlueprintGrid(ctx, x, y, w, h, color, step = 44) {
  ctx.save();
  roundRectPath(ctx, x, y, w, h, 18);
  ctx.clip();
  ctx.strokeStyle = withAlpha(color, 0.075);
  ctx.lineWidth = 1;
  for (let gx = x + step; gx < x + w; gx += step) {
    ctx.beginPath();
    ctx.moveTo(gx, y);
    ctx.lineTo(gx, y + h);
    ctx.stroke();
  }
  for (let gy = y + step; gy < y + h; gy += step) {
    ctx.beginPath();
    ctx.moveTo(x, gy);
    ctx.lineTo(x + w, gy);
    ctx.stroke();
  }
  ctx.restore();
}

/* ============================================================================
 * 第 5 幕 `05-redundancy`（126.17s – 161.44s）：系統備援與維修哲學
 *  #18 (126.52–132.50) 不只是引擎耐用，而是一整套單發改降的系統備援哲學
 *  #19 (132.85–138.61) 引擎失效時下降至單發可維持高度，改降合適機場
 *  #20 (138.96–146.30) 機尾 APU 提供備用電力，仰賴空中啟動機型須驗證低溫可靠性
 *  #21 (146.65–153.54) 獨立電力與液壓備援，貨艙抑火系統時限影響備降規劃
 *  #22 (153.89–161.09) 維修須避免同趟對兩側關鍵系統重複作業，必要時分工或專人監督驗證
 * ========================================================================== */

export function renderScene05Redundancy(ctx, t, scene, safe, theme) {
  const maintSwitch = ease.inOutCubic(invLerp(153.5, 154.35, t));

  // 頂部標題（全幕穩定支撐視線，依前半 X 光透視 / 後半維修防呆平滑微調）
  drawTitleBlock(ctx, {
    kicker: maintSwitch < 0.5
      ? 'ETOPS PHILOSOPHY · SYSTEM REDUNDANCY'
      : '14 CFR § 121.374 · DUAL MAINTENANCE PREVENTION',
    title: maintSwitch < 0.5
      ? '不只是引擎耐用：**單發改降的系統備援**'
      : '維修防呆哲學：**避免雙重維修作業**',
    x: safe.x,
    y: safe.y + 4,
    maxWidth: safe.width,
    theme,
    localTime: scene.localTime,
    titleSize: 52,
  });

  const bodyY = safe.y + 124;
  const bodyH = safe.height - 144; // 底緣 903 < 923，完全避開雙行字幕

  /* ---------- Part 5A (126.17 – 153.9s): 大型 X 光系統透視 ＋ 右側子系統工程面板 ---------- */
  if (maintSwitch < 0.99) {
    ctx.save();
    ctx.globalAlpha *= 1 - maintSwitch;

    const leftW = safe.width * 0.575;
    const rightX = safe.x + leftW + 30;
    const rightW = safe.width - leftW - 30;

    // 判斷目前子拍：0=總覽(#18), 1=單發飄降(#19), 2=APU備電(#20), 3=電力液壓+貨艙抑火(#21)
    let beat = 0;
    if (t >= 132.8 && t < 138.9) beat = 1;
    else if (t >= 138.9 && t < 146.6) beat = 2;
    else if (t >= 146.6) beat = 3;

    // 左側 X 光透視藍圖主框
    drawSurfaceCard(ctx, safe.x, bodyY, leftW, bodyH, {
      theme,
      radius: 18,
      accentBar: true,
      accentColor: beat === 1 ? '#F87171' : beat === 2 ? '#F5B942' : beat === 3 ? '#34D399' : theme.accent,
    });
    drawBlueprintGrid(ctx, safe.x, bodyY, leftW, bodyH, theme.accent, 42);

    ctx.font = `700 18px ${FONT_FAMILIES.mono}`;
    ctx.fillStyle = withAlpha(theme.textMuted, 0.9);
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.fillText('TWINJET X-RAY ARCHITECTURE · 關鍵備援系統透視（示意）', safe.x + 26, bodyY + 22);

    // 客機主體置中偏微右（微縮比例讓翼尖與上下工程標註完全零碰撞）
    const planeCx = safe.x + leftW * 0.52;
    const planeCy = bodyY + bodyH * 0.50;
    const pScale = 1.86;
    const isLeftFailed = beat >= 1;

    drawAirlinerTopView(ctx, planeCx, planeCy, pScale, {
      engines: 2,
      innerScale: 1.15,
      failedEngine: isLeftFailed ? 'left' : null,
      fill: '#0E243E',
      stroke: withAlpha(theme.accent, 0.85),
      accent: theme.accentSecondary,
      jetGlow: 0.9,
      t,
    });

    // Beat 0：X 光縱向掃描光束（呈現透視檢查質感）
    if (beat === 0) {
      const scanU = ((t - 126.2) * 0.34) % 1;
      const sx = lerp(safe.x + 120, safe.x + leftW - 120, scanU);
      const sg = ctx.createLinearGradient(sx - 36, 0, sx + 36, 0);
      sg.addColorStop(0, 'rgba(56, 189, 248, 0)');
      sg.addColorStop(0.5, 'rgba(56, 189, 248, 0.28)');
      sg.addColorStop(1, 'rgba(56, 189, 248, 0)');
      ctx.fillStyle = sg;
      ctx.fillRect(sx - 36, bodyY + 62, 72, bodyH - 124);
      ctx.strokeStyle = 'rgba(125, 211, 252, 0.72)';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(sx, bodyY + 62);
      ctx.lineTo(sx, bodyY + bodyH - 62);
      ctx.stroke();
    }

    // 1. 左右發動機狀態標註（Beat 1 明確展示左發失效、右發持續運轉）
    if (beat >= 1) {
      const eng1X = planeCx + 14 * pScale;
      const eng1Y = planeCy - 52 * pScale;
      const eng2Y = planeCy + 52 * pScale;
      const pulse = 0.7 + 0.3 * Math.sin(t * 7);

      // 左發紅圈警示
      ctx.strokeStyle = withAlpha('#EF4444', pulse);
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.arc(eng1X, eng1Y, 34, 0, Math.PI * 2);
      ctx.stroke();

      // 左發標註拉線
      ctx.strokeStyle = '#F87171';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.moveTo(eng1X + 26, eng1Y - 22);
      ctx.lineTo(eng1X + 68, bodyY + 92);
      ctx.lineTo(safe.x + leftW - 26, bodyY + 92);
      ctx.stroke();
      ctx.font = `700 19px ${FONT_FAMILIES.sans}`;
      ctx.fillStyle = '#FECACA';
      ctx.textAlign = 'right';
      ctx.textBaseline = 'bottom';
      ctx.fillText('✕ ENG 1 失效（模擬單發故障）', safe.x + leftW - 26, bodyY + 87);

      // 右發持續運轉青光圈
      ctx.strokeStyle = withAlpha('#38BDF8', 0.85);
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.arc(eng1X, eng2Y, 34, 0, Math.PI * 2);
      ctx.stroke();
      ctx.strokeStyle = '#38BDF8';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.moveTo(eng1X + 26, eng2Y + 22);
      ctx.lineTo(eng1X + 68, bodyY + bodyH - 68);
      ctx.lineTo(safe.x + leftW - 26, bodyY + bodyH - 68);
      ctx.stroke();
      ctx.fillStyle = '#BAE6FD';
      ctx.textBaseline = 'top';
      ctx.fillText('✓ ENG 2 維持正常運轉推力', safe.x + leftW - 26, bodyY + bodyH - 62);
    }

    // 2. 機尾 APU 與備用電源匯流排（Beat 2 起亮起，串聯至駕駛艙關鍵航電）
    if (beat >= 2) {
      const apuEnter = ease.outCubic(invLerp(139.0, 140.4, t));
      const apuX = planeCx - 130 * pScale;
      const apuY = planeCy;
      const cockpitX = planeCx + 114 * pScale;

      ctx.save();
      ctx.globalAlpha *= apuEnter;

      // 備用電源匯流排（沿機身上軸貫穿至關鍵系統）
      const busY = planeCy - 11;
      ctx.strokeStyle = '#F5B942';
      ctx.lineWidth = 3.2;
      ctx.beginPath();
      ctx.moveTo(apuX + 10, busY);
      ctx.lineTo(cockpitX, busY);
      ctx.stroke();

      // 流動電流脈衝光點
      for (let k = 0; k < 5; k++) {
        const u = (t * 0.72 + k * 0.2) % 1;
        const px = lerp(apuX + 12, cockpitX, u);
        ctx.fillStyle = '#FEF3C7';
        ctx.beginPath();
        ctx.arc(px, busY, 4.5, 0, Math.PI * 2);
        ctx.fill();
      }

      // 關鍵航電與飛控節點亮燈
      for (const nx of [cockpitX, planeCx + 42 * pScale, planeCx - 28 * pScale]) {
        ctx.fillStyle = 'rgba(245, 185, 66, 0.25)';
        ctx.beginPath();
        ctx.arc(nx, busY, 13, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#FDE68A';
        ctx.beginPath();
        ctx.arc(nx, busY, 5, 0, Math.PI * 2);
        ctx.fill();
      }

      // 機尾 APU 發光本體
      const haloR = 24 + 5 * Math.sin(t * 5.2);
      ctx.fillStyle = 'rgba(245, 185, 66, 0.24)';
      ctx.beginPath();
      ctx.arc(apuX, apuY, haloR, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#F5B942';
      ctx.lineWidth = 2.4;
      ctx.stroke();
      ctx.fillStyle = '#FEF3C7';
      ctx.beginPath();
      ctx.arc(apuX, apuY, 9, 0, Math.PI * 2);
      ctx.fill();

      // APU 標註拉線（指向左上空曠處）
      ctx.strokeStyle = '#F5B942';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.moveTo(apuX - 8, apuY - 22);
      ctx.lineTo(apuX - 28, bodyY + 112);
      ctx.lineTo(safe.x + 26, bodyY + 112);
      ctx.stroke();
      ctx.font = `700 19px ${FONT_FAMILIES.sans}`;
      ctx.fillStyle = '#FEF3C7';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'bottom';
      ctx.fillText('⚡ 機尾 APU 輔助動力 → 備用電源匯流排', safe.x + 26, bodyY + 106);
      ctx.restore();
    }

    // 3. 獨立液壓迴路（與電力分軌！）＋ 機腹貨艙抑火區（Beat 3）
    if (beat >= 3) {
      const sysEnter = ease.outCubic(invLerp(146.7, 148.0, t));
      ctx.save();
      ctx.globalAlpha *= sysEnter;

      // 獨立液壓管路（翡翠綠，走機身下軸並分支入雙主翼與水平尾翼飛控舵面）
      const hydY = planeCy + 12;
      ctx.strokeStyle = '#34D399';
      ctx.lineWidth = 3.0;
      ctx.beginPath();
      ctx.moveTo(planeCx + 76 * pScale, hydY);
      ctx.lineTo(planeCx - 110 * pScale, hydY);
      // 右主翼舵面液壓支線
      ctx.moveTo(planeCx - 2 * pScale, hydY);
      ctx.lineTo(planeCx - 30 * pScale, planeCy + 110 * pScale);
      // 左主翼舵面液壓支線
      ctx.moveTo(planeCx - 2 * pScale, hydY);
      ctx.lineTo(planeCx - 30 * pScale, planeCy - 110 * pScale);
      // 尾翼舵面支線
      ctx.moveTo(planeCx - 108 * pScale, hydY);
      ctx.lineTo(planeCx - 126 * pScale, planeCy + 42 * pScale);
      ctx.stroke();

      // 機腹貨艙抑火保護艙段（居中高亮矩形艙區）
      const cargoX = planeCx - 54 * pScale;
      const cargoW = 108 * pScale;
      const cargoH = 38;
      roundRectPath(ctx, cargoX, planeCy - cargoH / 2, cargoW, cargoH, 8);
      ctx.fillStyle = 'rgba(56, 189, 248, 0.24)';
      ctx.fill();
      ctx.strokeStyle = '#7DD3FC';
      ctx.lineWidth = 2;
      ctx.setLineDash([6, 4]);
      ctx.stroke();
      ctx.setLineDash([]);

      // 貨艙抑火標註（拉至左下空曠區）
      ctx.strokeStyle = '#34D399';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.moveTo(planeCx - 66 * pScale, planeCy + 20);
      ctx.lineTo(planeCx - 104 * pScale, bodyY + bodyH - 86);
      ctx.lineTo(safe.x + 26, bodyY + bodyH - 86);
      ctx.stroke();
      ctx.font = `700 19px ${FONT_FAMILIES.sans}`;
      ctx.fillStyle = '#A7F3D0';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'top';
      ctx.fillText('● 獨立液壓管路（與電力分軌）  ■ 機腹貨艙抑火區', safe.x + 26, bodyY + bodyH - 80);

      ctx.restore();
    }

    // 右側動態工程詳解卡（依 Beat 0 / 1 / 2 / 3 無縫切換焦點）
    drawSurfaceCard(ctx, rightX, bodyY, rightW, bodyH, {
      theme,
      radius: 18,
      accentBar: true,
      accentColor: beat === 1 ? '#F87171' : beat === 2 ? '#F5B942' : beat === 3 ? '#34D399' : theme.accent,
    });

    if (beat === 0) {
      drawTag(ctx, 'SYSTEM OVERVIEW · 四大備援防線', rightX + 26, bodyY + 26, {
        theme,
        color: theme.accent,
        fontSize: 18,
      });
      const pillars = [
        { n: '01', t: '單發飄降與改降規劃', d: '模擬單發失效高度下降與備降油量裕度', c: '#F87171' },
        { n: '02', t: '機尾 APU 備用電源', d: '關鍵時刻補上獨立發電並驗證低溫啟動', c: '#F5B942' },
        { n: '03', t: '獨立電力／液壓與貨艙抑火', d: '多套互不干擾迴路，抑火時限納入場地規劃', c: '#34D399' },
        { n: '04', t: '維修防呆：避免雙重維修', d: '阻斷相同人為失誤同時影響雙側關鍵系統', c: '#38BDF8' },
      ];
      for (let i = 0; i < pillars.length; i++) {
        const pEnter = ease.outExpo(stagger(t - 127.0, i, 0.35, 0.6));
        const py = bodyY + 86 + i * 142;
        ctx.save();
        ctx.globalAlpha *= pEnter;
        roundRectPath(ctx, rightX + 24, py, rightW - 48, 122, 14);
        ctx.fillStyle = 'rgba(12, 26, 46, 0.72)';
        ctx.fill();
        ctx.strokeStyle = withAlpha(pillars[i].c, 0.4);
        ctx.lineWidth = 1.4;
        ctx.stroke();

        ctx.font = `800 26px ${FONT_FAMILIES.mono}`;
        ctx.fillStyle = pillars[i].c;
        ctx.textAlign = 'left';
        ctx.textBaseline = 'top';
        ctx.fillText(pillars[i].n, rightX + 42, py + 22);

        ctx.font = `700 24px ${FONT_FAMILIES.sans}`;
        ctx.fillStyle = theme.text;
        ctx.fillText(pillars[i].t, rightX + 94, py + 20);

        drawWrappedText(ctx, pillars[i].d, rightX + 94, py + 58, rightW - 134, {
          fontSize: 19,
          color: theme.textMuted,
          lineHeight: 1.4,
        });
        ctx.restore();
      }
    } else if (beat === 1) {
      // 單發飄降高度剖面（依查核規範明確標示「示意」、保留右發正常運轉＋改降箭頭）
      const pProg = ease.outCubic(invLerp(133.0, 137.8, t));
      drawTag(ctx, 'DRIFT-DOWN PROFILE · 高度剖面（示意）', rightX + 26, bodyY + 26, {
        theme,
        color: '#F87171',
        fontSize: 18,
      });

      const gx = rightX + 32;
      const gy = bodyY + 94;
      const gw = rightW - 64;
      const gh = 300;
      roundRectPath(ctx, gx, gy, gw, gh, 14);
      ctx.fillStyle = '#091526';
      ctx.fill();
      ctx.strokeStyle = withAlpha(theme.accent, 0.25);
      ctx.lineWidth = 1.4;
      ctx.stroke();

      // 高度格線：原巡航高度 vs 單發可維持高度
      const altHighY = gy + 72;
      const altLowY = gy + 196;
      const groundY = gy + gh - 26;

      ctx.strokeStyle = withAlpha(theme.textMuted, 0.25);
      ctx.setLineDash([6, 6]);
      ctx.beginPath();
      ctx.moveTo(gx + 16, altHighY);
      ctx.lineTo(gx + gw - 16, altHighY);
      ctx.moveTo(gx + 16, altLowY);
      ctx.lineTo(gx + gw - 16, altLowY);
      ctx.stroke();
      ctx.setLineDash([]);

      ctx.font = `600 17px ${FONT_FAMILIES.sans}`;
      ctx.fillStyle = withAlpha(theme.textMuted, 0.9);
      ctx.textAlign = 'left';
      ctx.textBaseline = 'bottom';
      ctx.fillText('原雙發巡航高度（示意）', gx + 20, altHighY - 6);
      ctx.fillStyle = '#7DD3FC';
      ctx.fillText('單發可維持巡航高度（示意）', gx + 20, altLowY - 6);

      // 飄降曲線：巡航 → 失效點 → 平緩飄降 → 單發巡航改降機場
      const pts = [];
      const steps = 48;
      const maxS = Math.max(1, Math.floor(steps * pProg));
      for (let i = 0; i <= maxS; i++) {
        const u = i / steps;
        const px = lerp(gx + 24, gx + gw - 36, u);
        let py = altHighY;
        if (u > 0.24 && u <= 0.56) {
          py = lerp(altHighY, altLowY, ease.inOutCubic((u - 0.24) / 0.32));
        } else if (u > 0.56 && u <= 0.84) {
          py = altLowY;
        } else if (u > 0.84) {
          py = lerp(altLowY, groundY - 6, ease.inOutCubic((u - 0.84) / 0.16));
        }
        pts.push({ x: px, y: py });
      }

      ctx.strokeStyle = '#F5B942';
      ctx.lineWidth = 3.6;
      ctx.lineCap = 'round';
      ctx.beginPath();
      for (let i = 0; i < pts.length; i++) {
        if (i === 0) ctx.moveTo(pts[i].x, pts[i].y);
        else ctx.lineTo(pts[i].x, pts[i].y);
      }
      ctx.stroke();

      // 失效觸發點標記
      if (pProg > 0.24) {
        const fx = lerp(gx + 24, gx + gw - 36, 0.24);
        ctx.fillStyle = '#EF4444';
        ctx.beginPath();
        ctx.arc(fx, altHighY, 7, 0, Math.PI * 2);
        ctx.fill();
        ctx.font = `700 17px ${FONT_FAMILIES.sans}`;
        ctx.fillStyle = '#FCA5A5';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'top';
        ctx.fillText('ENG 1 失效', fx, altHighY + 12);
      }

      // 備降機場跑道端點（文字置於下降線左側，完全避免文字與軌跡交錯）
      ctx.strokeStyle = '#34D399';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(gx + gw - 74, groundY);
      ctx.lineTo(gx + gw - 22, groundY);
      ctx.stroke();
      ctx.font = `700 17px ${FONT_FAMILIES.sans}`;
      ctx.fillStyle = '#A7F3D0';
      ctx.textAlign = 'right';
      ctx.textBaseline = 'bottom';
      ctx.fillText('✈ 合格備降機場 →', gx + gw - 92, groundY - 2);

      // 下方重點說明
      drawWrappedText(
        ctx,
        '• **右發持續運轉**：保留正常推力維持受控飛行\n• **平緩飄降（Drift-down）**：降至較低高空氣壓密度層，確保單發可穩定平飛\n• **改降裕度**：油量與航程須足敷飛往合格備降機場',
        rightX + 28,
        gy + gh + 28,
        rightW - 56,
        { fontSize: 22, color: theme.text, highlightColor: theme.accentSecondary, lineHeight: 1.56 }
      );
    } else if (beat === 2) {
      // APU 備用電源匯流排與低溫啟動驗證卡
      const aProg = ease.outCubic(invLerp(139.2, 142.0, t));
      drawTag(ctx, 'BACKUP POWER · 機尾 APU 輔助動力單元', rightX + 26, bodyY + 26, {
        theme,
        color: '#F5B942',
        fontSize: 18,
      });

      // 簡明供電拓撲示意圖
      const boxY = bodyY + 90;
      const boxW = rightW - 52;
      const boxH = 266;
      roundRectPath(ctx, rightX + 26, boxY, boxW, boxH, 14);
      ctx.fillStyle = '#091526';
      ctx.fill();
      ctx.strokeStyle = 'rgba(245, 185, 66, 0.35)';
      ctx.lineWidth = 1.4;
      ctx.stroke();

      // APU 節點 → 匯流排 → 3 個關鍵負載
      const srcX = rightX + 52;
      const srcY = boxY + 94;
      roundRectPath(ctx, srcX, srcY, 136, 78, 12);
      ctx.fillStyle = 'rgba(245, 185, 66, 0.22)';
      ctx.fill();
      ctx.strokeStyle = '#F5B942';
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.font = `800 24px ${FONT_FAMILIES.mono}`;
      ctx.fillStyle = '#FEF3C7';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('APU', srcX + 68, srcY + 28);
      ctx.font = `600 16px ${FONT_FAMILIES.sans}`;
      ctx.fillStyle = '#FDE68A';
      ctx.fillText('獨立發電機', srcX + 68, srcY + 56);

      const loads = ['關鍵飛控與航電', '通訊與導航儀表', '備用氣源與系統'];
      const loadX = rightX + boxW - 216;
      for (let i = 0; i < 3; i++) {
        const ly = boxY + 26 + i * 78;
        ctx.strokeStyle = withAlpha('#F5B942', 0.85 * aProg);
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.moveTo(srcX + 136, srcY + 39);
        ctx.lineTo(srcX + 190, srcY + 39);
        ctx.lineTo(srcX + 190, ly + 28);
        ctx.lineTo(loadX, ly + 28);
        ctx.stroke();

        roundRectPath(ctx, loadX, ly, 214, 56, 10);
        ctx.fillStyle = withAlpha('#38BDF8', 0.16 * aProg);
        ctx.fill();
        ctx.strokeStyle = withAlpha('#38BDF8', 0.65 * aProg);
        ctx.lineWidth = 1.6;
        ctx.stroke();
        ctx.font = `600 19px ${FONT_FAMILIES.sans}`;
        ctx.fillStyle = '#E0F2FE';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(loads[i], loadX + 107, ly + 28);
      }

      // 高空低溫啟動可靠度驗證徽章（精確對齊查核規範）
      drawPill(ctx, '❄ 高空低溫冷浸啟動可靠度驗證', rightX + 26, boxY + boxH + 26, {
        bg: 'rgba(56, 189, 248, 0.16)',
        border: '#38BDF8',
        color: '#E0F2FE',
        fontSize: 19,
        height: 38,
      });

      drawWrappedText(
        ctx,
        '• **備用電力來源**：單發失效時迅速補上獨立發電\n• **低溫啟動驗證**：針對仰賴空中啟動 APU 的機型，須實測極寒高空環境下的高可靠度點火能力',
        rightX + 28,
        boxY + boxH + 84,
        rightW - 56,
        { fontSize: 22, color: theme.text, highlightColor: '#F5B942', lineHeight: 1.54 }
      );
    } else {
      // Beat 3: 獨立電力與液壓備援（分軌呈現）＋ 貨艙抑火時限（示意）
      const fireProg = ease.outCubic(invLerp(149.2, 152.8, t));
      drawTag(ctx, 'ISOLATION & FIRE SUPPRESSION · 獨立備援與抑火', rightX + 26, bodyY + 26, {
        theme,
        color: '#34D399',
        fontSize: 18,
      });

      // 上區：電力與液壓「各自獨立」雙通道卡片
      const chY = bodyY + 84;
      const chW = (rightW - 68) / 2;
      const chH = 196;

      // 電力獨立備援卡
      roundRectPath(ctx, rightX + 26, chY, chW, chH, 14);
      ctx.fillStyle = 'rgba(245, 185, 66, 0.1)';
      ctx.fill();
      ctx.strokeStyle = 'rgba(245, 185, 66, 0.55)';
      ctx.lineWidth = 1.6;
      ctx.stroke();
      ctx.font = `700 22px ${FONT_FAMILIES.sans}`;
      ctx.fillStyle = '#FEF3C7';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'top';
      ctx.fillText('⚡ 獨立電力系統', rightX + 44, chY + 20);
      drawWrappedText(
        ctx,
        '多組獨立發電機與匯流排（含備用電源），單側故障仍確保關鍵航電供電',
        rightX + 44,
        chY + 62,
        chW - 36,
        { fontSize: 19, color: theme.textMuted, lineHeight: 1.46 }
      );

      // 液壓獨立備援卡
      const hx = rightX + 26 + chW + 16;
      roundRectPath(ctx, hx, chY, chW, chH, 14);
      ctx.fillStyle = 'rgba(52, 211, 153, 0.1)';
      ctx.fill();
      ctx.strokeStyle = 'rgba(52, 211, 153, 0.55)';
      ctx.lineWidth = 1.6;
      ctx.stroke();
      ctx.font = `700 22px ${FONT_FAMILIES.sans}`;
      ctx.fillStyle = '#A7F3D0';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'top';
      ctx.fillText('⚙ 獨立液壓系統', hx + 18, chY + 20);
      drawWrappedText(
        ctx,
        '與電力系統完全分軌，彼此隔離的多套液壓迴路守護飛控舵面操作',
        hx + 18,
        chY + 62,
        chW - 36,
        { fontSize: 19, color: theme.textMuted, lineHeight: 1.46 }
      );

      // 下區：貨艙抑火時限（示意）計時條卡
      const fy = chY + chH + 26;
      const fh = bodyH - (fy - bodyY) - 24;
      roundRectPath(ctx, rightX + 26, fy, rightW - 52, fh, 14);
      ctx.fillStyle = '#091526';
      ctx.fill();
      ctx.strokeStyle = 'rgba(56, 189, 248, 0.45)';
      ctx.lineWidth = 1.6;
      ctx.stroke();

      ctx.font = `700 24px ${FONT_FAMILIES.sans}`;
      ctx.fillStyle = '#E0F2FE';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'top';
      ctx.fillText('貨艙抑火系統 · 抑火時限（示意）', rightX + 46, fy + 22);

      // 時限進度條：改降需求時間 vs 抑火有效保護時限（留有安全餘裕）
      const bx = rightX + 46;
      const bw = rightW - 92;
      const bar1Y = fy + 94;
      ctx.font = `600 18px ${FONT_FAMILIES.sans}`;
      ctx.fillStyle = '#7DD3FC';
      ctx.textBaseline = 'bottom';
      ctx.fillText('貨艙滅火劑有效抑制時限（含安全餘裕 · 示意）', bx, bar1Y - 6);

      roundRectPath(ctx, bx, bar1Y, bw, 28, 8);
      ctx.fillStyle = 'rgba(148, 163, 184, 0.16)';
      ctx.fill();
      roundRectPath(ctx, bx, bar1Y, bw * 0.92 * fireProg, 28, 8);
      ctx.fillStyle = 'rgba(56, 189, 248, 0.72)';
      ctx.fill();

      const bar2Y = fy + 168;
      ctx.fillStyle = '#FDE68A';
      ctx.fillText('最遠航點單發改降所需時間（須低於抑火時限）', bx, bar2Y - 6);
      roundRectPath(ctx, bx, bar2Y, bw, 28, 8);
      ctx.fillStyle = 'rgba(148, 163, 184, 0.16)';
      ctx.fill();
      roundRectPath(ctx, bx, bar2Y, bw * 0.74 * fireProg, 28, 8);
      ctx.fillStyle = 'rgba(245, 185, 66, 0.78)';
      ctx.fill();

      drawWrappedText(
        ctx,
        '貨艙滅火系統能撐多久，往往是決定延程上限的關鍵瓶頸之一。',
        bx,
        fy + 220,
        bw,
        { fontSize: 19, color: theme.textMuted, lineHeight: 1.44 }
      );
    }

    ctx.restore();
  }

  /* ---------- Part 5B (153.5 – 161.44s): 維修防呆對照（避免雙重維修 14 CFR § 121.374） ---------- */
  if (maintSwitch > 0.01) {
    ctx.save();
    ctx.globalAlpha *= maintSwitch;

    const cardGap = 36;
    const halfW = (safe.width - cardGap) / 2;
    const cardH = bodyH - 72;

    // 左卡：同趟重複作業風險（紅警示）
    drawSurfaceCard(ctx, safe.x, bodyY, halfW, cardH, {
      theme,
      radius: 20,
      accentBar: true,
      accentColor: '#EF4444',
    });
    drawPill(ctx, '✕ 應避免的高風險做法', safe.x + 28, bodyY + 26, {
      bg: 'rgba(239, 68, 68, 0.18)',
      border: '#EF4444',
      color: '#FECACA',
      fontSize: 19,
      height: 36,
    });
    ctx.font = `800 32px ${FONT_FAMILIES.sans}`;
    ctx.fillStyle = theme.text;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.fillText('同趟對兩側關鍵系統重複作業', safe.x + 28, bodyY + 80);

    // 單一人員同時連往左右兩發之風險示意圖
    const lCx = safe.x + halfW * 0.5;
    const lMidY = bodyY + 236;
    roundRectPath(ctx, lCx - 92, lMidY - 76, 184, 58, 12);
    ctx.fillStyle = 'rgba(239, 68, 68, 0.18)';
    ctx.fill();
    ctx.strokeStyle = '#F87171';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.font = `700 21px ${FONT_FAMILIES.sans}`;
    ctx.fillStyle = '#FEE2E2';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('同組維修作業', lCx, lMidY - 47);

    // 紅色虛線同時指向左側與右側關鍵系統
    ctx.strokeStyle = '#EF4444';
    ctx.lineWidth = 2.6;
    ctx.setLineDash([7, 5]);
    ctx.beginPath();
    ctx.moveTo(lCx - 42, lMidY - 18);
    ctx.lineTo(lCx - 168, lMidY + 58);
    ctx.moveTo(lCx + 42, lMidY - 18);
    ctx.lineTo(lCx + 168, lMidY + 58);
    ctx.stroke();
    ctx.setLineDash([]);

    for (const [dx, lbl] of [[-168, '左發關鍵系統'], [168, '右發關鍵系統']]) {
      roundRectPath(ctx, lCx + dx - 110, lMidY + 58, 220, 68, 12);
      ctx.fillStyle = 'rgba(127, 29, 29, 0.45)';
      ctx.fill();
      ctx.strokeStyle = '#F87171';
      ctx.lineWidth = 1.8;
      ctx.stroke();
      ctx.font = `700 21px ${FONT_FAMILIES.sans}`;
      ctx.fillStyle = '#FECACA';
      ctx.fillText(lbl, lCx + dx, lMidY + 82);
      ctx.font = `600 17px ${FONT_FAMILIES.sans}`;
      ctx.fillStyle = '#FCA5A5';
      ctx.fillText('⚠ 同類疏失同步波及', lCx + dx, lMidY + 108);
    }

    drawWrappedText(
      ctx,
      '若同一批次對兩具引擎執行相同保養（如同時拆換油封或濾芯），一旦出現單一重複失誤，可能導致雙側系統在空中同時失效。',
      safe.x + 28,
      bodyY + 414,
      halfW - 56,
      { fontSize: 22, color: theme.textMuted, lineHeight: 1.52 }
    );

    // 右卡：ETOPS 雙重維修防呆規範（翡翠綠）
    const rx = safe.x + halfW + cardGap;
    drawSurfaceCard(ctx, rx, bodyY, halfW, cardH, {
      theme,
      radius: 20,
      accentBar: true,
      accentColor: '#34D399',
    });
    drawPill(ctx, '✓ ETOPS 標準維修哲學', rx + 28, bodyY + 26, {
      bg: 'rgba(52, 211, 153, 0.18)',
      border: '#34D399',
      color: '#A7F3D0',
      fontSize: 19,
      height: 36,
    });
    ctx.font = `800 32px ${FONT_FAMILIES.sans}`;
    ctx.fillStyle = theme.text;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.fillText('避免雙重維修 · 分工與雙重驗證', rx + 28, bodyY + 80);

    // 獨立雙組分工示意圖（A 組→左發 / B 組→右發，中間以防呆隔離線隔開）
    const rCx = rx + halfW * 0.5;
    const rMidY = bodyY + 236;
    ctx.strokeStyle = withAlpha('#34D399', 0.45);
    ctx.lineWidth = 2;
    ctx.setLineDash([6, 6]);
    ctx.beginPath();
    ctx.moveTo(rCx, rMidY - 82);
    ctx.lineTo(rCx, rMidY + 132);
    ctx.stroke();
    ctx.setLineDash([]);

    for (const [dx, tech, sys, c] of [
      [-172, '獨立人員 A 組', '左發關鍵系統 ✓', '#38BDF8'],
      [172, '獨立人員 B 組', '右發關鍵系統 ✓', '#34D399'],
    ]) {
      roundRectPath(ctx, rCx + dx - 110, rMidY - 76, 220, 56, 12);
      ctx.fillStyle = withAlpha(c, 0.18);
      ctx.fill();
      ctx.strokeStyle = c;
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.font = `700 20px ${FONT_FAMILIES.sans}`;
      ctx.fillStyle = '#F0F6FC';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(tech, rCx + dx, rMidY - 48);

      ctx.strokeStyle = c;
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(rCx + dx, rMidY - 20);
      ctx.lineTo(rCx + dx, rMidY + 58);
      ctx.stroke();

      roundRectPath(ctx, rCx + dx - 110, rMidY + 58, 220, 68, 12);
      ctx.fillStyle = 'rgba(12, 32, 48, 0.72)';
      ctx.fill();
      ctx.strokeStyle = c;
      ctx.lineWidth = 1.8;
      ctx.stroke();
      ctx.font = `700 20px ${FONT_FAMILIES.sans}`;
      ctx.fillStyle = '#E0F2FE';
      ctx.fillText(sys, rCx + dx, rMidY + 82);
      ctx.font = `600 17px ${FONT_FAMILIES.sans}`;
      ctx.fillStyle = '#A7F3D0';
      ctx.fillText('獨立簽放與測試驗證', rCx + dx, rMidY + 108);
    }

    drawWrappedText(
      ctx,
      '• **優先原則**：錯開排程，避免同趟對兩側系統重複作業\n• **必要時防護**：須採**獨立分工**，或由**第二位合格人員監督並完成驗證測試**',
      rx + 28,
      bodyY + 414,
      halfW - 56,
      { fontSize: 22, color: theme.text, highlightColor: '#34D399', lineHeight: 1.52 }
    );

    // 底部條文小註（仍在安全區內，留足字幕空隙）
    drawPill(
      ctx,
      '核心原則（14 CFR § 121.374）：避免雙重維修 · 必要時須分工或由第二人監督與驗證',
      safe.centerX,
      bodyY + cardH + 22,
      {
        align: 'center',
        bg: 'rgba(15, 33, 56, 0.85)',
        border: 'rgba(56, 189, 248, 0.45)',
        color: '#BAE6FD',
        fontSize: 19,
        height: 38,
      }
    );

    ctx.restore();
  }
}

/* ============================================================================
 * 第 6 幕 `06-reshuffle`（161.44s – 202.45s）：三巨頭命運分岔
 *  #23 (161.79–169.59) 1988 年 FAA 發布 180 分鐘 ETOPS 指引，開啟跨太平洋走廊
 *  #24 (169.94–178.25) 麥道三發 MD-11 初期航程未達標、油耗偏高、長程雙發夾擊
 *  #25 (178.60–186.13) 1997 年與波音合併，三發時代走向尾聲
 *  #26 (186.53–193.71) 空中巴士雙線開發雙發 A330 與四發 A340
 *  #27 (194.06–202.10) 1995 年普惠版波音 777-200 歷經上千次試飛，服役前取得 ETOPS-180
 * ========================================================================== */

export function renderScene06Reshuffle(ctx, t, scene, safe, theme, mapScratch) {
  const splitSwitch = ease.inOutCubic(invLerp(169.65, 170.5, t));

  /* ---------- Part 6A (161.44 – 170.3s): 1988 FAA ETOPS-180 跨太平洋航圖 ---------- */
  if (splitSwitch < 0.99) {
    ctx.save();
    ctx.globalAlpha *= 1 - splitSwitch;

    const expand = ease.outCubic(clamp(invLerp(162.0, 168.4, t)));
    const minutes = lerp(120, 180, expand);

    drawTitleBlock(ctx, {
      kicker: '1988 · FAA 180-MINUTE ETOPS GUIDANCE',
      title: '1988 年 **ETOPS-180**：開啟更多跨太平洋走廊',
      x: safe.x,
      y: safe.y + 4,
      maxWidth: safe.width,
      theme,
      localTime: scene.localTime,
      titleSize: 52,
    });

    const mapRect = {
      x: safe.x,
      y: safe.y + 124,
      w: safe.width,
      h: safe.height - 144,
    };
    const proj = createMapProjection('pacific', mapRect);

    drawAviationMapBase(ctx, proj, theme, {
      badgeText: `太平洋航圖示意 · ${Math.round(minutes)} 分鐘備降覆蓋（保留局部遠洋受限區）`,
    });
    drawEtopsCoverageLayer(ctx, proj, AIRPORT_GROUPS.pacific, minutes, {
      scratchCanvas: mapScratch,
      theme,
      showUncovered: true,
      ringColor: '#38BDF8',
      ringFillAlpha: 0.055,
      ringStrokeAlpha: 0.34,
      uncoveredAlpha: 0.32,
    });

    // 多條新開啟跨太平洋長程走廊（SLERP 球面大圓）
    const r1 = ease.outCubic(clamp(invLerp(163.2, 168.5, t)));
    const r2 = ease.outCubic(clamp(invLerp(164.0, 169.1, t)));
    const r3 = ease.outCubic(clamp(invLerp(164.8, 169.4, t)));
    drawGreatCircleRoute(ctx, proj, ['HND', 'SFO'], { progress: r1, color: '#38BDF8', lineWidth: 3.8 });
    drawGreatCircleRoute(ctx, proj, ['TPE', 'LAX'], { progress: r2, color: '#34D399', lineWidth: 3.2 });
    drawGreatCircleRoute(ctx, proj, ['LAX', 'HNL', 'SYD'], { progress: r3, color: theme.accentSecondary, lineWidth: 3.4 });

    drawAirportMarkers(ctx, proj, AIRPORT_GROUPS.pacific, {
      highlightCodes: ['HND', 'TPE', 'SFO', 'LAX', 'HNL', 'SYD', 'ANC'],
    });

    // 左上讀表 HUD（不放無來源百分比！）
    drawPill(ctx, `1988 · FAA GUIDANCE · ${Math.round(minutes)} MIN`, mapRect.x + 18, mapRect.y + 18, {
      bg: 'rgba(8, 18, 32, 0.88)',
      border: '#38BDF8',
      color: '#E0F2FE',
      fontSize: 20,
      height: 40,
    });

    ctx.restore();
  }

  /* ---------- Part 6B (169.7 – 202.45s): 1990s 三巨頭命運分岔三軌面板 ---------- */
  if (splitSwitch > 0.01) {
    ctx.save();
    ctx.globalAlpha *= splitSwitch;

    drawTitleBlock(ctx, {
      kicker: '1990s · THREE GIANTS AT THE CROSSROADS',
      title: '三巨頭**命運分岔**：MD-11 失利與 777 達標',
      x: safe.x,
      y: safe.y + 4,
      maxWidth: safe.width,
      theme,
      localTime: Math.max(0, t - 169.8),
      titleSize: 52,
    });

    // 判斷目前聚焦軌道：2=麥道(#24-#25), 1=空巴(#26), 0=波音(#27)
    let focusRow = 2;
    if (t >= 186.4 && t < 194.0) focusRow = 1;
    else if (t >= 194.0) focusRow = 0;

    const topY = safe.y + 122;
    const rowGap = 20;
    const rowH = 214; // 3 * 214 + 2 * 20 = 682 -> 底緣 901 < 923，完美安全！

    const mergeProg = ease.inOutCubic(invLerp(178.8, 182.8, t));
    const boeingProg = ease.outCubic(invLerp(194.1, 199.5, t));

    /* --- 軌道 1（上）：波音 BOEING · 777-200（普惠引擎）服役前取得 ETOPS-180 --- */
    {
      const y = topY;
      const isHi = focusRow === 0;
      const alpha = isHi ? 1.0 : 0.44;
      ctx.save();
      ctx.globalAlpha *= alpha;

      drawSurfaceCard(ctx, safe.x, y, safe.width, rowH, {
        theme,
        radius: 18,
        accentBar: true,
        accentColor: isHi ? '#F5B942' : '#38BDF8',
      });
      if (isHi) {
        roundRectPath(ctx, safe.x, y, safe.width, rowH, 18);
        ctx.strokeStyle = 'rgba(245, 185, 66, 0.78)';
        ctx.lineWidth = 2.6;
        ctx.stroke();
      }

      // 左欄品牌＋俯視雙發 777 剪影
      drawTag(ctx, 'BOEING · 波音', safe.x + 26, y + 22, { theme, color: '#38BDF8', fontSize: 17 });
      ctx.font = `800 38px ${FONT_FAMILIES.display}`;
      ctx.fillStyle = theme.text;
      ctx.textAlign = 'left';
      ctx.textBaseline = 'top';
      ctx.fillText('777-200', safe.x + 26, y + 60);
      ctx.font = `600 18px ${FONT_FAMILIES.sans}`;
      ctx.fillStyle = '#7DD3FC';
      ctx.fillText('普惠 PW4000 引擎首發構型', safe.x + 26, y + 110);
      drawAirlinerTopView(ctx, safe.x + 365, y + 110, 0.62, {
        engines: 2,
        innerScale: 1.25,
        stroke: isHi ? '#F5B942' : '#38BDF8',
        accent: '#F5B942',
        t,
      });

      // 中右欄：1995 服役前取得 ETOPS-180 燙金里程碑 ＋ 1,001 次試飛動態讀數
      const midX = safe.x + 520;
      drawPill(ctx, '★ 1995 · 777-200（普惠引擎）· 服役前取得 ETOPS-180', midX, y + 24, {
        bg: isHi ? 'rgba(245, 185, 66, 0.22)' : 'rgba(56, 189, 248, 0.14)',
        border: isHi ? '#F5B942' : 'rgba(56, 189, 248, 0.45)',
        color: isHi ? '#FEF3C7' : '#E0F2FE',
        fontSize: 20,
        height: 38,
      });

      drawWrappedText(
        ctx,
        '從設計階段即導入延程高可靠度標準，無須累積長年運行資歷，\n**一投入商業營運就獲准執行 180 分鐘跨洋任務**。',
        midX,
        y + 80,
        740,
        { fontSize: 22, color: theme.text, highlightColor: '#FDE68A', lineHeight: 1.5 }
      );

      // 右側 1,001 次專項試飛計數盒
      const statX = safe.x + safe.width - 280;
      roundRectPath(ctx, statX, y + 26, 252, rowH - 52, 14);
      ctx.fillStyle = isHi ? 'rgba(245, 185, 66, 0.14)' : 'rgba(12, 26, 46, 0.72)';
      ctx.fill();
      ctx.strokeStyle = isHi ? 'rgba(245, 185, 66, 0.65)' : 'rgba(56, 189, 248, 0.32)';
      ctx.lineWidth = 1.8;
      ctx.stroke();

      const cycles = isHi ? Math.round(lerp(120, 1001, boeingProg)) : 1001;
      ctx.font = `800 54px ${FONT_FAMILIES.mono}`;
      ctx.fillStyle = isHi ? '#FDE68A' : '#7DD3FC';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(cycles.toLocaleString('en-US'), statX + 126, y + 88);
      ctx.font = `700 19px ${FONT_FAMILIES.sans}`;
      ctx.fillStyle = theme.textMuted;
      ctx.fillText('次 ETOPS 專項試飛', statX + 126, y + 144);

      ctx.restore();
    }

    /* --- 軌道 2（中）：空中巴士 AIRBUS · 雙線並行（雙發 A330 ＋ 四發 A340） --- */
    {
      const y = topY + rowH + rowGap;
      const isHi = focusRow === 1;
      const alpha = isHi ? 1.0 : (focusRow === 0 ? 0.54 : 0.42);
      ctx.save();
      ctx.globalAlpha *= alpha;

      drawSurfaceCard(ctx, safe.x, y, safe.width, rowH, {
        theme,
        radius: 18,
        accentBar: true,
        accentColor: '#34D399',
      });
      if (isHi) {
        roundRectPath(ctx, safe.x, y, safe.width, rowH, 18);
        ctx.strokeStyle = 'rgba(52, 211, 153, 0.78)';
        ctx.lineWidth = 2.6;
        ctx.stroke();
      }

      drawTag(ctx, 'AIRBUS · 空中巴士', safe.x + 26, y + 22, { theme, color: '#34D399', fontSize: 17 });
      ctx.font = `800 34px ${FONT_FAMILIES.sans}`;
      ctx.fillStyle = theme.text;
      ctx.textAlign = 'left';
      ctx.textBaseline = 'top';
      ctx.fillText('雙線並行策略', safe.x + 26, y + 62);
      drawWrappedText(
        ctx,
        '共用機體與航電基礎，\n同時涵蓋中長程與超長程市場',
        safe.x + 26,
        y + 114,
        320,
        { fontSize: 19, color: theme.textMuted, lineHeight: 1.46 }
      );

      // 雙卡片並排：A330（雙發）＋ A340（四發）
      const subStart = safe.x + 390;
      const subGap = 24;
      const subW = (safe.width - 418 - subGap) / 2;
      const dualModels = [
        {
          code: 'A330',
          badge: '雙發寬體 · 2 ENGINES',
          desc: '高燃油效率中長程主力，隨 ETOPS 推進逐步擴大跨洋版圖',
          engines: 2,
          c: '#34D399',
        },
        {
          code: 'A340',
          badge: '四發超長程 · 4 ENGINES',
          desc: '專攻超遠程與極地航線，滿足早期不受雙發備降限制的需求',
          engines: 4,
          c: '#38BDF8',
        },
      ];

      for (let j = 0; j < 2; j++) {
        const dm = dualModels[j];
        const sx = subStart + j * (subW + subGap);
        roundRectPath(ctx, sx, y + 20, subW, rowH - 40, 14);
        ctx.fillStyle = 'rgba(10, 24, 42, 0.76)';
        ctx.fill();
        ctx.strokeStyle = withAlpha(dm.c, 0.52);
        ctx.lineWidth = 1.6;
        ctx.stroke();

        ctx.font = `800 34px ${FONT_FAMILIES.display}`;
        ctx.fillStyle = theme.text;
        ctx.textAlign = 'left';
        ctx.textBaseline = 'top';
        ctx.fillText(dm.code, sx + 20, y + 34);

        drawPill(ctx, dm.badge, sx + subW - 16, y + 34, {
          align: 'right',
          bg: withAlpha(dm.c, 0.16),
          border: withAlpha(dm.c, 0.55),
          color: '#E0F2FE',
          fontSize: 15,
          height: 28,
          padX: 10,
        });

        drawAirlinerTopView(ctx, sx + 82, y + 128, 0.38, {
          engines: dm.engines,
          stroke: dm.c,
          accent: theme.accentSecondary,
          jetGlow: 0.6,
          t,
        });

        drawWrappedText(ctx, dm.desc, sx + 166, y + 92, subW - 186, {
          fontSize: 19,
          color: theme.textMuted,
          lineHeight: 1.44,
        });
      }

      ctx.restore();
    }

    /* --- 軌道 3（下）：麥道 McDONNELL DOUGLAS · MD-11 逆風與 1997 公司合併 --- */
    {
      const y = topY + (rowH + rowGap) * 2;
      const isHi = focusRow === 2;
      const alpha = isHi ? 1.0 : 0.5;
      const isMerged = mergeProg > 0.25;
      const accentC = isMerged ? '#94A3B8' : '#F5B942';

      ctx.save();
      ctx.globalAlpha *= alpha;

      drawSurfaceCard(ctx, safe.x, y, safe.width, rowH, {
        theme,
        radius: 18,
        accentBar: true,
        accentColor: accentC,
      });
      if (isHi) {
        roundRectPath(ctx, safe.x, y, safe.width, rowH, 18);
        ctx.strokeStyle = withAlpha(accentC, 0.72);
        ctx.lineWidth = 2.4;
        ctx.stroke();
      }

      drawTag(ctx, 'McDONNELL DOUGLAS · 麥道', safe.x + 26, y + 22, { theme, color: accentC, fontSize: 17 });
      ctx.font = `800 38px ${FONT_FAMILIES.display}`;
      ctx.fillStyle = isMerged ? '#CBD5E1' : theme.text;
      ctx.textAlign = 'left';
      ctx.textBaseline = 'top';
      ctx.fillText('MD-11', safe.x + 26, y + 60);
      ctx.font = `600 18px ${FONT_FAMILIES.sans}`;
      ctx.fillStyle = withAlpha(theme.textMuted, 0.9);
      ctx.fillText('延續 DC-10 三發架構', safe.x + 26, y + 110);

      drawAirlinerTopView(ctx, safe.x + 365, y + 110, 0.6, {
        engines: 3,
        highlightTail: !isMerged,
        stroke: accentC,
        accent: isMerged ? '#94A3B8' : '#F5B942',
        jetGlow: lerp(0.8, 0.15, mergeProg),
        t,
      });

      // 三項挑戰膠囊（符合事實查核：航程未達標 ＋ 油耗偏高 ＋ 雙發夾擊）
      const midX = safe.x + 520;
      const issues = ['✕ 初期航程未達預期', '✕ 油耗表現偏高', '✕ 長程雙發夾擊'];
      let ix = midX;
      for (let k = 0; k < issues.length; k++) {
        const w = drawPill(ctx, issues[k], ix, y + 26, {
          bg: isMerged ? 'rgba(148, 163, 184, 0.12)' : 'rgba(239, 68, 68, 0.18)',
          border: isMerged ? 'rgba(148, 163, 184, 0.4)' : 'rgba(248, 113, 113, 0.6)',
          color: isMerged ? '#CBD5E1' : '#FECACA',
          fontSize: 18,
          height: 34,
          padX: 13,
        });
        ix += w + 12;
      }

      drawWrappedText(
        ctx,
        '民航客機訂單流失、難以抗衡新一代長程雙發客機，\n三發寬體客機時代逐漸走向尾聲。',
        midX,
        y + 78,
        680,
        { fontSize: 21, color: isMerged ? '#94A3B8' : theme.textMuted, lineHeight: 1.48 }
      );

      // 1997 公司合併印章（於 Line #25 登場）＋ 2001 漢莎貨運交付附註
      if (mergeProg > 0.02) {
        const stampX = safe.x + safe.width - 280;
        ctx.save();
        ctx.globalAlpha *= mergeProg;
        roundRectPath(ctx, stampX, y + 26, 252, 116, 14);
        ctx.fillStyle = 'rgba(148, 163, 184, 0.16)';
        ctx.fill();
        ctx.strokeStyle = '#CBD5E1';
        ctx.lineWidth = 2.2;
        ctx.stroke();

        ctx.font = `800 34px ${FONT_FAMILIES.mono}`;
        ctx.fillStyle = '#F1F5F9';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('1997', stampX + 126, y + 64);
        ctx.font = `700 20px ${FONT_FAMILIES.sans}`;
        ctx.fillStyle = '#CBD5E1';
        ctx.fillText('公司合併 · 併入波音', stampX + 126, y + 106);

        ctx.font = `500 16px ${FONT_FAMILIES.sans}`;
        ctx.fillStyle = withAlpha(theme.textMuted, 0.85);
        ctx.textAlign = 'right';
        ctx.textBaseline = 'bottom';
        ctx.fillText('註：2001 最後一架 MD-11 交付漢莎貨運', safe.x + safe.width - 26, y + rowH - 16);
        ctx.restore();
      }

      ctx.restore();
    }

    // 1997 麥道支線向上併入波音之柔和歷史連接弧線（置於最右側邊緣外框內）
    if (mergeProg > 0.2) {
      ctx.save();
      ctx.globalAlpha *= clamp((mergeProg - 0.2) / 0.8) * 0.72;
      const bx = safe.x + safe.width - 14;
      const fromY = topY + (rowH + rowGap) * 2 + 84;
      const toY = topY + rowH - 22;
      ctx.strokeStyle = '#CBD5E1';
      ctx.lineWidth = 2.2;
      ctx.setLineDash([6, 5]);
      ctx.beginPath();
      ctx.moveTo(bx, fromY);
      ctx.lineTo(bx + 16, fromY);
      ctx.lineTo(bx + 16, toY);
      ctx.lineTo(bx - 4, toY);
      ctx.stroke();
      ctx.setLineDash([]);
      // 箭頭指向波音軌道
      ctx.fillStyle = '#CBD5E1';
      ctx.beginPath();
      ctx.moveTo(bx - 10, toY);
      ctx.lineTo(bx, toY - 6);
      ctx.lineTo(bx, toY + 6);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }

    ctx.restore();
  }
}

/* ============================================================================
 * 第 7 幕 `07-extreme`（202.45s – 236.45s）：最高 370 分鐘新極限
 *  #28 (202.80–211.25) 2007 年美國將延程規則擴大到三發、四發，納管指定極區飛行
 *  #29 (211.60–219.54) 2011 年部分波音 777 達 330 分鐘，2014 年波音 787 跟進
 *  #30 (219.89–228.07) 同年歐洲核准空巴 A350-900 最高 370 分鐘（六小時十分鐘）
 *  #31 (228.42–236.08) 實際航線取決備降機場與天氣，但帶來前所未有遠洋直飛選擇
 * ========================================================================== */

export function renderScene07Extreme(ctx, t, scene, safe, theme, mapScratch) {
  // 動態計算目前備降上限（180 → 330 → 370 分鐘）
  let minutes = 180;
  let activeNode = 0; // 0=2007 FAA, 1=2011 FAA 777, 2=2014 FAA 787, 3=2014 EASA A350
  if (t >= 211.6 && t < 219.89) {
    const p330 = ease.inOutCubic(clamp(invLerp(211.6, 218.2, t)));
    minutes = lerp(180, 330, p330);
    activeNode = t >= 215.9 ? 2 : 1;
  } else if (t >= 219.89) {
    const p370 = ease.inOutCubic(clamp(invLerp(219.9, 226.8, t)));
    minutes = lerp(330, 370, p370);
    activeNode = 3;
  }

  // 頂部左主標＋右四段法規里程碑時間條（明確區分 FAA vs EASA）
  drawTitleBlock(ctx, {
    kicker: '2007–2014 · EXTENDED OPERATIONS',
    title: `遠洋直飛極限：**${Math.round(minutes)} 分鐘**`,
    x: safe.x,
    y: safe.y + 2,
    maxWidth: 620,
    theme,
    localTime: scene.localTime,
    titleSize: 48,
  });

  const nodes = [
    { year: '2007 · FAA', label: '擴大三/四發與極區', c: '#38BDF8', start: 202.8 },
    { year: '2011 · FAA', label: 'B777 · 330 分鐘', c: '#38BDF8', start: 211.6 },
    { year: '2014 · FAA', label: 'B787 · 330 分鐘', c: '#7DD3FC', start: 215.9 },
    { year: '2014 · EASA', label: 'A350-900 · 370 分鐘', c: '#34D399', start: 219.9 },
  ];

  const stripX = safe.x + 626;
  const stripW = safe.width - 626;
  const nGap = 14;
  const nW = (stripW - nGap * 3) / 4;
  const nY = safe.y + 18;
  const nH = 82;

  for (let i = 0; i < nodes.length; i++) {
    const nd = nodes[i];
    const unlocked = t >= nd.start - 0.15;
    const isCur = activeNode === i;
    const nx = stripX + i * (nW + nGap);

    ctx.save();
    ctx.globalAlpha *= unlocked ? (isCur ? 1 : 0.72) : 0.25;
    roundRectPath(ctx, nx, nY, nW, nH, 12);
    ctx.fillStyle = isCur ? withAlpha(nd.c, 0.22) : 'rgba(13, 28, 48, 0.78)';
    ctx.fill();
    ctx.strokeStyle = isCur ? nd.c : withAlpha(nd.c, 0.35);
    ctx.lineWidth = isCur ? 2.2 : 1.2;
    ctx.stroke();

    ctx.font = `800 17px ${FONT_FAMILIES.mono}`;
    ctx.fillStyle = nd.c;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.fillText(nd.year, nx + 14, nY + 14);

    ctx.font = `700 19px ${FONT_FAMILIES.sans}`;
    ctx.fillStyle = '#F0F6FC';
    ctx.fillText(nd.label, nx + 14, nY + 44);
    ctx.restore();
  }

  // 主舞台：寬銀幕全球航圖（保留南極周邊深紅未覆蓋區，絕不宣稱 99.7% 或零盲區！）
  const mapRect = {
    x: safe.x,
    y: safe.y + 120,
    w: safe.width,
    h: safe.height - 140,
  };
  const proj = createMapProjection('global', mapRect);

  drawAviationMapBase(ctx, proj, theme, {
    gridStepLon: 30,
    gridStepLat: 20,
    badgeText: activeNode === 3
      ? '全球航圖示意 · 370 分鐘（6 小時 10 分鐘）上限'
      : `全球航圖示意 · ${Math.round(minutes)} 分鐘備降覆蓋`,
  });

  drawEtopsCoverageLayer(ctx, proj, AIRPORT_GROUPS.global, minutes, {
    scratchCanvas: mapScratch,
    theme,
    showUncovered: true,
    ringColor: activeNode === 3 ? '#34D399' : '#38BDF8',
    ringFillAlpha: 0.04,
    ringStrokeAlpha: 0.24,
    uncoveredAlpha: 0.34,
  });

  // 1. 極區航路（Line #28 亮起）
  const polarProg = ease.outCubic(clamp(invLerp(205.2, 210.8, t)));
  if (polarProg > 0.01) {
    drawGreatCircleRoute(ctx, proj, ['JFK', 'LYR', 'HND'], {
      progress: polarProg,
      color: '#7DD3FC',
      lineWidth: 3.4,
      showPlane: t < 214.0 && polarProg > 0.05,
    });
    drawGreatCircleRoute(ctx, proj, ['ORD', 'YZF', 'HND'], {
      progress: polarProg,
      color: 'rgba(125, 211, 252, 0.72)',
      lineWidth: 2.6,
      dashed: true,
      showPlane: false,
    });
  }

  // 2. 330m 跨印度洋／超長程示範航線（Line #29）
  const p330Route = ease.outCubic(clamp(invLerp(213.0, 219.2, t)));
  if (p330Route > 0.01) {
    drawGreatCircleRoute(ctx, proj, ['PER', 'LHR'], {
      progress: p330Route,
      color: '#38BDF8',
      lineWidth: 3.2,
      showPlane: t < 221.0 && p330Route > 0.05,
    });
    drawGreatCircleRoute(ctx, proj, ['SFO', 'SIN'], {
      progress: p330Route,
      color: 'rgba(56, 189, 248, 0.85)',
      lineWidth: 2.8,
      showPlane: false,
    });
  }

  // 3. 370m 與南半球超遠洋直飛示意（Line #30–#31）
  const southProg = ease.outCubic(clamp(invLerp(224.0, 234.6, t)));
  if (southProg > 0.01) {
    drawGreatCircleRoute(ctx, proj, ['AKL', 'EZE'], {
      progress: southProg,
      color: theme.accentSecondary,
      lineWidth: 3.8,
      showPlane: southProg > 0.05,
    });
    drawGreatCircleRoute(ctx, proj, ['SYD', 'SCL'], {
      progress: southProg,
      color: '#34D399',
      lineWidth: 3.4,
      showPlane: southProg > 0.08,
    });
    drawGreatCircleRoute(ctx, proj, ['JNB', 'PER'], {
      progress: southProg,
      color: '#34D399',
      lineWidth: 3.0,
      showPlane: false,
    });
  }

  drawAirportMarkers(ctx, proj, ['JFK', 'LHR', 'DXB', 'HND', 'PER', 'SYD', 'AKL', 'SCL', 'EZE', 'JNB', 'LYR'], {
    showNames: true,
    highlightCodes: activeNode === 0
      ? ['JFK', 'LYR', 'HND']
      : activeNode < 3
        ? ['PER', 'LHR', 'JFK', 'HND']
        : ['AKL', 'EZE', 'SYD', 'SCL', 'PER', 'JNB'],
  });

  // 左上角動態浮標（隨階段精確標註法規主體與換算時間）
  if (t < 211.6) {
    drawPill(ctx, '2007 · 美國 FAA · Extended Operations（含指定極區）', mapRect.x + 18, mapRect.y + 18, {
      bg: 'rgba(8, 18, 32, 0.88)',
      border: '#7DD3FC',
      color: '#E0F2FE',
      fontSize: 19,
      height: 38,
    });
    drawPill(ctx, '註：2012 年國際民航組織（ICAO）亦建立 EDTO 標準', mapRect.x + 18, mapRect.y + mapRect.h - 52, {
      bg: 'rgba(8, 18, 32, 0.85)',
      border: 'rgba(148, 163, 184, 0.45)',
      color: '#CBD5E1',
      fontSize: 17,
      height: 34,
    });
  } else if (t < 219.9) {
    drawPill(
      ctx,
      t >= 215.9 ? 'FAA · 2011 B777 & 2014 B787 → 330 分鐘（5 小時 30 分）' : 'FAA · 2011 波音 777 率先核准 330 分鐘',
      mapRect.x + 18,
      mapRect.y + 18,
      {
        bg: 'rgba(8, 18, 32, 0.88)',
        border: '#38BDF8',
        color: '#E0F2FE',
        fontSize: 19,
        height: 38,
      }
    );
  } else {
    drawPill(
      ctx,
      'EASA · 2014 空巴 A350-900 → 最高 370 分鐘（6 小時 10 分鐘）',
      mapRect.x + 18,
      mapRect.y + 18,
      {
        bg: 'rgba(6, 30, 26, 0.9)',
        border: '#34D399',
        color: '#A7F3D0',
        fontSize: 19,
        height: 38,
      }
    );
  }

  // 第 31 句左下操作現實附註（嚴格遵守事實查核：實際航線依備降機場、天氣與系統時限規劃）
  if (t >= 228.4) {
    const noteAlpha = ease.outCubic(invLerp(228.4, 229.6, t));
    ctx.save();
    ctx.globalAlpha *= noteAlpha;
    drawPill(
      ctx,
      '※ 實際航線仍須依備降機場開放狀態、天氣條件與系統時限規劃',
      mapRect.x + 18,
      mapRect.y + mapRect.h - 54,
      {
        bg: 'rgba(14, 24, 38, 0.9)',
        border: 'rgba(245, 185, 66, 0.65)',
        color: '#FEF3C7',
        fontSize: 18,
        height: 36,
      }
    );
    ctx.restore();
  }
}

/* ============================================================================
 * 第 8 幕 `08-legacy`（236.45s – 273.50s）：四發謝幕與全球航網
 *  #32 (236.83–244.44) 憑藉省油與航線彈性，長程雙發客機逐步接手三發、四發航線
 *  #33 (244.79–252.80) 最後一架空巴 A380 於 2021 交付，最後一架波音 747 於 2023 交付謝幕
 *  #34 (253.20–261.17) 讓更多城市點對點直飛，同時與大型轉機樞紐共同支撐全球航網
 *  #35 (261.62–265.46) ETOPS 不只是航圖上不斷擴張的分鐘數
 *  #36 (265.91–272.54) 更是人類以極致工程可靠度，把恐懼化為自由、拉近世界的最好證明
 * ========================================================================== */

export function renderScene08Legacy(ctx, t, scene, safe, theme) {
  // 4 個自然流暢的收尾樂章
  const pA = clamp(invLerp(236.45, 237.1, t)) * (1 - ease.inOutCubic(invLerp(244.3, 245.0, t)));
  const pB = ease.outCubic(invLerp(244.5, 245.2, t)) * (1 - ease.inOutCubic(invLerp(252.7, 253.4, t)));
  const pC = ease.outCubic(invLerp(252.9, 253.6, t)) * (1 - ease.inOutCubic(invLerp(261.0, 261.8, t)));
  const pD = ease.outCubic(invLerp(261.3, 262.3, t));

  /* ---------- Phase 8A (236.45 – 244.8s): 跨洋長程機隊世代接棒（無無來源百分比） ---------- */
  if (pA > 0.01) {
    ctx.save();
    ctx.globalAlpha *= pA;

    drawTitleBlock(ctx, {
      kicker: 'TRANSOCEANIC EVOLUTION · FLEET HANDOFF',
      title: '省油與航線彈性：**長程雙發客機**接棒主力',
      x: safe.x,
      y: safe.y + 6,
      maxWidth: safe.width,
      theme,
      localTime: scene.localTime,
      titleSize: 52,
    });

    // 上半部：1970s → 2020s 跨洋寬體機隊演變定性趨勢帶
    const chartY = safe.y + 132;
    const chartH = 382;
    drawSurfaceCard(ctx, safe.x, chartY, safe.width, chartH, {
      theme,
      radius: 20,
      accentBar: true,
      accentColor: theme.accent,
    });

    ctx.font = `700 22px ${FONT_FAMILIES.sans}`;
    ctx.fillStyle = theme.text;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.fillText('跨洋寬體主力機型演變趨勢（定性示意）', safe.x + 28, chartY + 22);

    drawPill(ctx, '● 琥珀區：三發／四發跨洋機隊', safe.x + safe.width - 332, chartY + 20, {
      align: 'right',
      bg: 'rgba(245, 185, 66, 0.14)',
      border: 'rgba(245, 185, 66, 0.5)',
      color: '#FEF3C7',
      fontSize: 17,
      height: 32,
    });
    drawPill(ctx, '● 青綠區：長程雙發跨洋機隊', safe.x + safe.width - 28, chartY + 20, {
      align: 'right',
      bg: 'rgba(52, 211, 153, 0.16)',
      border: 'rgba(52, 211, 153, 0.55)',
      color: '#A7F3D0',
      fontSize: 17,
      height: 32,
    });

    const gx = safe.x + 48;
    const gy = chartY + 78;
    const gw = safe.width - 96;
    const gh = 228;
    const drawProg = ease.outCubic(invLerp(237.0, 241.8, t));

    // 繪製堆疊平滑河流圖（上：三/四發逐漸讓位；下：長程雙發穩步成長接棒）
    const steps = 64;
    const maxS = Math.max(1, Math.floor(steps * drawProg));
    const twinCurve = [];
    for (let i = 0; i <= maxS; i++) {
      const u = i / steps;
      const px = gx + gw * u;
      // S 曲線：1970s 極低 → 1990s 躍升 → 2020s 成為主力（不放具體百分比數字）
      const share = 0.08 + 0.78 * (1 / (1 + Math.exp(-7.5 * (u - 0.52))));
      twinCurve.push({ x: px, y: gy + gh * (1 - share) });
    }

    // 上方區域（三/四發）
    ctx.beginPath();
    ctx.moveTo(gx, gy);
    ctx.lineTo(twinCurve[twinCurve.length - 1].x, gy);
    for (let i = twinCurve.length - 1; i >= 0; i--) {
      ctx.lineTo(twinCurve[i].x, twinCurve[i].y);
    }
    ctx.closePath();
    const topGrad = ctx.createLinearGradient(0, gy, 0, gy + gh);
    topGrad.addColorStop(0, 'rgba(245, 185, 66, 0.32)');
    topGrad.addColorStop(1, 'rgba(245, 185, 66, 0.08)');
    ctx.fillStyle = topGrad;
    ctx.fill();

    // 下方區域（長程雙發）
    ctx.beginPath();
    ctx.moveTo(gx, gy + gh);
    for (const pt of twinCurve) ctx.lineTo(pt.x, pt.y);
    ctx.lineTo(twinCurve[twinCurve.length - 1].x, gy + gh);
    ctx.closePath();
    const botGrad = ctx.createLinearGradient(0, gy, 0, gy + gh);
    botGrad.addColorStop(0, 'rgba(52, 211, 153, 0.42)');
    botGrad.addColorStop(1, 'rgba(56, 189, 248, 0.14)');
    ctx.fillStyle = botGrad;
    ctx.fill();

    // 分界光線
    ctx.strokeStyle = '#6EE7B7';
    ctx.lineWidth = 3.4;
    ctx.beginPath();
    for (let i = 0; i < twinCurve.length; i++) {
      if (i === 0) ctx.moveTo(twinCurve[i].x, twinCurve[i].y);
      else ctx.lineTo(twinCurve[i].x, twinCurve[i].y);
    }
    ctx.stroke();

    // 區域內機型文字標註
    if (drawProg > 0.35) {
      ctx.font = `700 21px ${FONT_FAMILIES.sans}`;
      ctx.fillStyle = '#FEF3C7';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'top';
      ctx.fillText('707 · 747 · DC-10 · MD-11 · A340 · A380', gx + 20, gy + 18);
    }
    if (drawProg > 0.65) {
      ctx.font = `700 22px ${FONT_FAMILIES.sans}`;
      ctx.fillStyle = '#A7F3D0';
      ctx.textAlign = 'right';
      ctx.textBaseline = 'bottom';
      ctx.fillText('767 · A310 · A330 · 777 · 787 · A350', gx + gw - 20, gy + gh - 18);
    }

    // 年代 X 軸刻度
    const decades = ['1970s', '1985 ETOPS-120', '1995 ETOPS-180', '2014 330/370m', '2020s'];
    ctx.font = `600 18px ${FONT_FAMILIES.mono}`;
    ctx.fillStyle = theme.textMuted;
    ctx.textBaseline = 'top';
    for (let i = 0; i < decades.length; i++) {
      const dx = gx + (gw * i) / (decades.length - 1);
      ctx.textAlign = i === 0 ? 'left' : i === decades.length - 1 ? 'right' : 'center';
      ctx.fillText(decades[i], dx, gy + gh + 16);
    }

    // 下半部兩張雙發核心優勢卡片（純定性、無編造數字）
    const bY = chartY + chartH + 24;
    const bH = safe.y + safe.height - bY - 18;
    const bGap = 30;
    const bW = (safe.width - bGap) / 2;
    const advs = [
      {
        title: '更低油耗與維護負擔',
        desc: '少維護兩具大型引擎，結合現代高旁通比渦扇與輕量化機體，顯著降低長程單座營運成本。',
        c: '#34D399',
      },
      {
        title: '更高運力配置與航線彈性',
        desc: '不必硬湊四發巨無霸的滿載客量，航空公司可依市場需求靈活調度班次與新開直飛航點。',
        c: '#38BDF8',
      },
    ];
    for (let i = 0; i < 2; i++) {
      const ax = safe.x + i * (bW + bGap);
      drawSurfaceCard(ctx, ax, bY, bW, bH, {
        theme,
        radius: 18,
        accentBar: true,
        accentColor: advs[i].c,
      });
      ctx.font = `800 26px ${FONT_FAMILIES.sans}`;
      ctx.fillStyle = theme.text;
      ctx.textAlign = 'left';
      ctx.textBaseline = 'top';
      ctx.fillText(advs[i].title, ax + 28, bY + 24);
      drawWrappedText(ctx, advs[i].desc, ax + 28, bY + 66, bW - 56, {
        fontSize: 21,
        color: theme.textMuted,
        lineHeight: 1.5,
      });
    }

    ctx.restore();
  }

  /* ---------- Phase 8B (244.5 – 253.2s): 統一「最後交付」雙卡致敬（A380 & 747-8F） ---------- */
  if (pB > 0.01) {
    ctx.save();
    ctx.globalAlpha *= pB;

    drawTitleBlock(ctx, {
      kicker: 'END OF AN ERA · FINAL DELIVERIES',
      title: '兩代四發傳奇的**最後交付**',
      x: safe.x,
      y: safe.y + 8,
      maxWidth: safe.width,
      theme,
      localTime: Math.max(0, t - 244.7),
      titleSize: 54,
    });

    const cardY = safe.y + 144;
    const cardH = safe.height - 168;
    const gap = 38;
    const cardW = (safe.width - gap) / 2;

    const tributes = [
      {
        start: 244.8,
        year: '2021',
        brand: 'AIRBUS · 空中巴士',
        model: 'A380',
        subtitle: '最後一架空中巴士 A380 交付',
        recipient: '交付對象：阿聯酋航空（Emirates）',
        variant: 'a380',
        color: '#34D399',
        note: '史上最大雙層四發客機，見證樞紐航空黃金歲月',
      },
      {
        start: 248.4,
        year: '2023',
        brand: 'BOEING · 波音',
        model: '747-8F',
        subtitle: '最後一架波音 747 交付謝幕',
        recipient: '交付對象：Atlas Air（阿特拉斯航空）',
        variant: '747',
        color: '#F5B942',
        note: '服役逾半世紀的「空中女王」，為四發客貨傳奇畫下句點',
      },
    ];

    for (let i = 0; i < 2; i++) {
      const tb = tributes[i];
      const enter = ease.outExpo(invLerp(tb.start - 0.1, tb.start + 0.9, t));
      const glide = clamp(invLerp(tb.start, 253.0, t));
      const cx = safe.x + i * (cardW + gap);

      ctx.save();
      ctx.globalAlpha *= Math.max(0.08, enter);
      ctx.translate(0, (1 - enter) * 24);

      drawSurfaceCard(ctx, cx, cardY, cardW, cardH, {
        theme,
        radius: 22,
        accentBar: true,
        accentColor: tb.color,
      });

      // 兩張卡統一使用「最後交付」標準頂部徽章
      drawPill(ctx, '最後交付 · FINAL DELIVERY', cx + 28, cardY + 26, {
        bg: withAlpha(tb.color, 0.18),
        border: withAlpha(tb.color, 0.6),
        color: '#F0F6FC',
        fontSize: 18,
        height: 34,
      });

      ctx.font = `700 18px ${FONT_FAMILIES.mono}`;
      ctx.fillStyle = withAlpha(theme.textMuted, 0.9);
      ctx.textAlign = 'right';
      ctx.textBaseline = 'middle';
      ctx.fillText(tb.brand, cx + cardW - 28, cardY + 43);

      // 巨型年份與機型
      ctx.font = `800 84px ${FONT_FAMILIES.mono}`;
      ctx.fillStyle = tb.color;
      ctx.textAlign = 'left';
      ctx.textBaseline = 'top';
      ctx.fillText(tb.year, cx + 28, cardY + 78);

      ctx.font = `800 44px ${FONT_FAMILIES.display}`;
      ctx.fillStyle = theme.text;
      ctx.textAlign = 'right';
      ctx.fillText(tb.model, cx + cardW - 28, cardY + 104);

      // 致敬藍圖舞台盒：輪廓緩緩向右飛遠、留下溫柔光帶尾跡
      const boxX = cx + 26;
      const boxY = cardY + 190;
      const boxW = cardW - 52;
      const boxH = 248;
      roundRectPath(ctx, boxX, boxY, boxW, boxH, 16);
      ctx.fillStyle = '#091526';
      ctx.fill();
      ctx.strokeStyle = withAlpha(tb.color, 0.3);
      ctx.lineWidth = 1.4;
      ctx.stroke();

      ctx.save();
      roundRectPath(ctx, boxX, boxY, boxW, boxH, 16);
      ctx.clip();

      // 柔和航機尾跡光帶
      const px = boxX + boxW * lerp(0.46, 0.58, glide);
      const py = boxY + boxH * 0.56;
      const trailG = ctx.createLinearGradient(boxX + 20, py, px - 120, py);
      trailG.addColorStop(0, withAlpha(tb.color, 0));
      trailG.addColorStop(1, withAlpha(tb.color, 0.38));
      ctx.strokeStyle = trailG;
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(boxX + 20, py + 12);
      ctx.lineTo(px - 110, py + 12);
      ctx.stroke();

      drawAirlinerSideProfile(ctx, px, py, 1.88, {
        variant: tb.variant,
        stroke: tb.color,
        accent: '#F5B942',
        alpha: lerp(1.0, 0.72, glide),
        t,
      });
      ctx.restore();

      // 下方交付紀錄細節
      ctx.font = `800 28px ${FONT_FAMILIES.sans}`;
      ctx.fillStyle = theme.text;
      ctx.textAlign = 'left';
      ctx.textBaseline = 'top';
      ctx.fillText(tb.subtitle, cx + 28, boxY + boxH + 24);

      ctx.font = `700 23px ${FONT_FAMILIES.sans}`;
      ctx.fillStyle = tb.color;
      ctx.fillText(tb.recipient, cx + 28, boxY + boxH + 66);

      ctx.font = `500 20px ${FONT_FAMILIES.sans}`;
      ctx.fillStyle = theme.textMuted;
      ctx.fillText(tb.note, cx + 28, boxY + boxH + 106);

      ctx.restore();
    }

    ctx.restore();
  }

  /* ---------- Phase 8C (253.0 – 261.5s): 轉機樞紐與點對點直飛共存全球航網 ---------- */
  if (pC > 0.01) {
    ctx.save();
    ctx.globalAlpha *= pC;

    drawTitleBlock(ctx, {
      kicker: 'GLOBAL AVIATION NETWORK · COEXISTENCE',
      title: '**大型轉機樞紐** × **點對點直飛**共同支撐全球航網',
      x: safe.x,
      y: safe.y + 4,
      maxWidth: safe.width,
      theme,
      localTime: Math.max(0, t - 253.1),
      titleSize: 50,
    });

    const mapRect = {
      x: safe.x,
      y: safe.y + 122,
      w: safe.width,
      h: safe.height - 142,
    };
    const proj = createMapProjection('global', mapRect);

    drawAviationMapBase(ctx, proj, theme, {
      gridStepLon: 30,
      gridStepLat: 20,
      badgeText: '全球雙軌航網示意 · 轉機樞紐與點對點直飛並存',
    });

    // 第一層（253.2s 起先亮起並全程維持可見）：大型轉機樞紐骨幹網（金色粗線）
    const hubProg = ease.outCubic(clamp(invLerp(253.2, 255.8, t)));
    const hubRoutes = [
      ['JFK', 'LHR'],
      ['LHR', 'DXB'],
      ['DXB', 'SIN'],
      ['SIN', 'SYD'],
      ['LAX', 'HND'],
      ['HND', 'FRA'],
      ['JFK', 'FRA'],
      ['DXB', 'JNB'],
    ];
    for (const r of hubRoutes) {
      drawGreatCircleRoute(ctx, proj, r, {
        progress: hubProg,
        color: '#F5B942',
        lineWidth: 3.4,
        showPlane: false,
      });
    }

    // 第二層（255.4s 起疊加亮起）：長程雙發開闢之多元點對點直飛網（青綠色流光）
    const p2pProg = ease.outCubic(clamp(invLerp(255.4, 260.4, t)));
    const p2pRoutes = [
      ['BOS', 'CDG'],
      ['SFO', 'TPE'],
      ['PER', 'LHR'],
      ['AKL', 'EZE'],
      ['SYD', 'SCL'],
      ['ORD', 'DEL'],
      ['MIA', 'LIS'],
      ['SFO', 'AKL'],
      ['TPE', 'LAX'],
      ['JNB', 'PER'],
      ['BOS', 'LIS'],
      ['LAX', 'CDG'],
    ];
    if (p2pProg > 0.01) {
      for (let i = 0; i < p2pRoutes.length; i++) {
        const segP = clamp(invLerp(i * 0.04, 0.55 + i * 0.04, p2pProg));
        if (segP <= 0.01) continue;
        drawGreatCircleRoute(ctx, proj, p2pRoutes[i], {
          progress: segP,
          color: i % 2 === 0 ? '#34D399' : '#38BDF8',
          lineWidth: 2.5,
          showPlane: segP > 0.1 && segP < 0.96,
        });
      }
    }

    // 樞紐節點外光圈（全球視角精簡相鄰 BOS/CDG 文字，確保紐約與倫敦標籤零重疊）
    const hubs = ['JFK', 'LHR', 'FRA', 'DXB', 'SIN', 'HND', 'LAX', 'SYD'];
    drawAirportMarkers(ctx, proj, ['JFK', 'LHR', 'DXB', 'SIN', 'TPE', 'HND', 'SFO', 'PER', 'SYD', 'AKL', 'SCL', 'EZE', 'JNB'], {
      showNames: true,
      highlightCodes: hubs,
      color: '#34D399',
      highlightColor: '#F5B942',
    });

    // 左下雙圖例膠囊（明確呈現兩者並存）
    const w1 = drawPill(ctx, '━ 金色骨幹：大型轉機樞紐網', mapRect.x + 18, mapRect.y + mapRect.h - 54, {
      bg: 'rgba(10, 20, 34, 0.9)',
      border: '#F5B942',
      color: '#FEF3C7',
      fontSize: 18,
      height: 36,
    });
    if (p2pProg > 0.05) {
      drawPill(ctx, '━ 青綠航線：長程雙發點對點直飛', mapRect.x + 30 + w1, mapRect.y + mapRect.h - 54, {
        bg: 'rgba(10, 24, 34, 0.9)',
        border: '#34D399',
        color: '#A7F3D0',
        fontSize: 18,
        height: 36,
      });
    }

    ctx.restore();
  }

  /* ---------- Phase 8D (261.3 – 273.50s): 高空巡航與金句定格收尾 ---------- */
  if (pD > 0.01) {
    ctx.save();
    ctx.globalAlpha *= pD;

    const cruiseProg = clamp(invLerp(261.3, 273.2, t));
    const q1Alpha = ease.outCubic(invLerp(261.7, 263.4, t));
    const q2Alpha = ease.outCubic(invLerp(266.0, 268.2, t));
    const epiAlpha = ease.outCubic(invLerp(268.8, 271.2, t));

    // 中央柔和星光輝暈
    const glow = ctx.createRadialGradient(
      safe.centerX,
      safe.y + safe.height * 0.48,
      20,
      safe.centerX,
      safe.y + safe.height * 0.48,
      540
    );
    glow.addColorStop(0, 'rgba(56, 189, 248, 0.14)');
    glow.addColorStop(0.5, 'rgba(52, 211, 153, 0.06)');
    glow.addColorStop(1, 'rgba(8, 17, 30, 0)');
    ctx.fillStyle = glow;
    ctx.fillRect(safe.x, safe.y, safe.width, safe.height);

    // 上方高空優雅巡航之雙發客機與雙條淡光凝結尾跡
    const px = lerp(safe.x + 140, safe.x + safe.width - 170, ease.inOutQuad(cruiseProg));
    const py = lerp(safe.y + 195, safe.y + 115, cruiseProg);

    for (const dy of [-18, 18]) {
      const tg = ctx.createLinearGradient(safe.x + 40, py + 24 + dy, px - 52, py + dy);
      tg.addColorStop(0, 'rgba(125, 211, 252, 0)');
      tg.addColorStop(0.6, 'rgba(125, 211, 252, 0.24)');
      tg.addColorStop(1, 'rgba(224, 242, 254, 0.65)');
      ctx.strokeStyle = tg;
      ctx.lineWidth = 3.2;
      ctx.beginPath();
      ctx.moveTo(safe.x + 40, py + 34 + dy);
      ctx.quadraticCurveTo((safe.x + px) * 0.5, py + 12 + dy, px - 36, py + dy);
      ctx.stroke();
    }

    drawAirlinerTopView(ctx, px, py, 0.84, {
      engines: 2,
      innerScale: 1.2,
      angle: -0.06,
      stroke: '#7DD3FC',
      accent: '#34D399',
      jetGlow: 1.0,
      t,
    });

    // 金句第一句（Line #35）
    if (q1Alpha > 0.01) {
      ctx.save();
      ctx.globalAlpha *= q1Alpha;
      ctx.font = `700 34px ${FONT_FAMILIES.sans}`;
      ctx.fillStyle = withAlpha(theme.textMuted, 0.95);
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('ETOPS 不只是航圖上不斷擴張的分鐘數', safe.centerX, safe.y + 340 + (1 - q1Alpha) * 14);
      ctx.restore();
    }

    // 金句高潮定格（Line #36）
    if (q2Alpha > 0.01) {
      ctx.save();
      ctx.globalAlpha *= q2Alpha;
      const dy = (1 - q2Alpha) * 18;

      ctx.font = `800 66px ${FONT_FAMILIES.sans}`;
      ctx.fillStyle = '#F0F6FC';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('以極致工程可靠度', safe.centerX, safe.y + 448 + dy);

      const textGrad = ctx.createLinearGradient(safe.centerX - 380, 0, safe.centerX + 380, 0);
      textGrad.addColorStop(0, '#38BDF8');
      textGrad.addColorStop(0.5, '#F5B942');
      textGrad.addColorStop(1, '#34D399');
      ctx.fillStyle = textGrad;
      ctx.font = `800 56px ${FONT_FAMILIES.sans}`;
      ctx.fillText('把恐懼化為自由 · 拉近世界的距離', safe.centerX, safe.y + 538 + dy);
      ctx.restore();
    }

    // 底部極簡歷史里程跨度收束線（遠離字幕安全線）
    if (epiAlpha > 0.01) {
      ctx.save();
      ctx.globalAlpha *= epiAlpha * 0.82;
      const ly = safe.y + 662;
      ctx.strokeStyle = withAlpha(theme.accent, 0.35);
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(safe.centerX - 360, ly);
      ctx.lineTo(safe.centerX + 360, ly);
      ctx.stroke();

      ctx.font = `700 20px ${FONT_FAMILIES.mono}`;
      ctx.fillStyle = '#7DD3FC';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('1953 · 60 MIN   ───────   2014+ · 370 MIN   ·   ETOPS HISTORY', safe.centerX, ly + 36);
      ctx.restore();
    }

    ctx.restore();
  }
}
