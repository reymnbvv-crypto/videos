/**
 * F1 2025 史詩三強爭冠戰 — 轉播級 Telemetry、滿版動態追焦總分圖與電影特效繪製模組
 * 100% 決定性渲染（禁止在繪製流程使用 Math.random / Date.now）。
 */

import { clamp, ease, lerp, invLerp, stagger } from '../../engine/core.js';
import { drawThemeBackground, withAlpha } from '../../engine/themes.js';
import {
  FONT_FAMILIES,
  roundRectPath,
  drawSurfaceCard,
  drawWrappedText,
  drawImageFrame,
} from '../../engine/components.js';

export const DRIVERS = {
  NOR: {
    code: 'NOR',
    num: '4',
    name: 'Lando Norris',
    zhName: 'Norris',
    team: 'McLaren',
    color: '#FF8000',
    glow: '#FFA94D',
    dark: '#3D1E05',
  },
  PIA: {
    code: 'PIA',
    num: '81',
    name: 'Oscar Piastri',
    zhName: 'Piastri',
    team: 'McLaren',
    color: '#FFE066',
    glow: '#FFF3B0',
    dark: '#3B320B',
  },
  VER: {
    code: 'VER',
    num: '1',
    name: 'Max Verstappen',
    zhName: 'Verstappen',
    team: 'Red Bull',
    color: '#38BDF8',
    edge: '#EF4444',
    glow: '#60A5FA',
    dark: '#0C213D',
  },
};

export const PALETTE = {
  f1Red: '#E10600',
  danger: '#F43F5E',
  amber: '#F59E0B',
  gold: '#F5C451',
  panelBg: 'rgba(13, 15, 21, 0.78)',
  panelGlass: 'rgba(11, 13, 19, 0.80)',
  panelStrong: 'rgba(12, 14, 20, 0.88)',
  borderSubtle: 'rgba(255, 255, 255, 0.13)',
  textHi: '#F8FAFC',
  textMid: '#CBD5E1',
  textMute: '#8B95A5',
};

/** 補間查詢任意小數站次（1.0..24.0）之三強即時積分、分差與領跑者 */
export function sampleStandings(rows, roundFloat) {
  if (!rows || !rows.length) {
    return {
      round: 1,
      code: 'AUS',
      gp: '澳洲',
      leader: 'NOR',
      note: '',
      drivers: {
        NOR: { pts: 25, gap: 0, res: 'P1' },
        VER: { pts: 18, gap: -7, res: 'P2' },
        PIA: { pts: 2, gap: -23, res: 'P9' },
      },
    };
  }
  const rClamped = clamp(roundFloat, 1, rows.length);
  const idx0 = Math.min(rows.length - 1, Math.floor(rClamped) - 1);
  const idx1 = Math.min(rows.length - 1, idx0 + 1);
  const frac = rClamped - Math.floor(rClamped);
  const u = ease.inOutCubic(frac);
  const a = rows[idx0];
  const b = rows[idx1];
  const cur = frac >= 0.55 ? b : a;

  const norPts = lerp(Number(a.nor_pts), Number(b.nor_pts), u);
  const verPts = lerp(Number(a.ver_pts), Number(b.ver_pts), u);
  const piaPts = lerp(Number(a.pia_pts), Number(b.pia_pts), u);
  const maxPts = Math.max(norPts, verPts, piaPts);

  const norGap = norPts - maxPts;
  const verGap = verPts - maxPts;
  const piaGap = piaPts - maxPts;

  let leader = cur.leader || 'NOR';
  if (norPts >= piaPts && norPts >= verPts) leader = 'NOR';
  else if (piaPts >= norPts && piaPts >= verPts) leader = 'PIA';
  else leader = 'VER';

  return {
    round: Number(cur.round),
    code: cur.code,
    gp: cur.gp,
    sprint: Number(cur.sprint) === 1,
    leader,
    note: cur.note,
    drivers: {
      NOR: { pts: norPts, gap: norGap, res: cur.nor_res },
      VER: { pts: verPts, gap: verGap, res: cur.ver_res },
      PIA: { pts: piaPts, gap: piaGap, res: cur.pia_res },
    },
  };
}

/** 繪製炭黑夜賽碳纖維紋理、聚光燈掃描與極速氣流線背景 */
export function drawCarbonNightBackdrop(ctx, width, height, t, {
  theme,
  leaderCode = 'NOR',
  dangerLevel = 0,
  speedBoost = 0,
  goldGlow = 0,
  streaks = [],
} = {}) {
  drawThemeBackground(ctx, width, height, theme, t, { intensity: 0.72, vignette: true });

  ctx.save();
  // 1. 領跑車手代表色夜賽頂部聚光暈（榜首易主即自動換色）
  const leaderColor = dangerLevel > 0.45
    ? PALETTE.f1Red
    : goldGlow > 0.35
      ? PALETTE.gold
      : (DRIVERS[leaderCode]?.color || PALETTE.f1Red);
  const sweepX = width * (0.5 + Math.sin(t * 0.42) * 0.22);
  const topGlow = ctx.createRadialGradient(sweepX, height * 0.08, 10, sweepX, height * 0.14, width * 0.95);
  topGlow.addColorStop(0, withAlpha(leaderColor, 0.22 + dangerLevel * 0.12 + goldGlow * 0.12));
  topGlow.addColorStop(0.55, withAlpha(leaderColor, 0.05));
  topGlow.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = topGlow;
  ctx.fillRect(0, 0, width, height);

  // 2. 細膩賽道碳纖維斜向紋理（低透明度，增添金屬賽車質感）
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.022)';
  ctx.lineWidth = 1;
  const step = 44;
  ctx.beginPath();
  for (let x = -height * 0.3; x < width + height * 0.3; x += step) {
    ctx.moveTo(x, 0);
    ctx.lineTo(x + height * 0.28, height);
  }
  ctx.stroke();

  // 3. 高速速度線（追擊、巴西維修區狂飆與阿布達比衝刺時點亮）
  if (speedBoost > 0.01 && streaks.length) {
    for (const s of streaks) {
      const y = ((s.y + t * s.speed * (0.65 + speedBoost * 1.9)) % 1.25 - 0.12) * height;
      const x = s.x * width;
      const len = (90 + s.len * 210) * (0.45 + speedBoost * 0.9);
      const col = s.tint === 'ver'
        ? DRIVERS.VER.color
        : s.tint === 'nor'
          ? DRIVERS.NOR.color
          : s.tint === 'red'
            ? PALETTE.f1Red
            : '#FFFFFF';
      const grad = ctx.createLinearGradient(x, y - len, x, y);
      grad.addColorStop(0, withAlpha(col, 0));
      grad.addColorStop(1, withAlpha(col, s.alpha * speedBoost * 0.45));
      ctx.strokeStyle = grad;
      ctx.lineWidth = s.w;
      ctx.beginPath();
      ctx.moveTo(x, y - len);
      ctx.lineTo(x, y);
      ctx.stroke();
    }
  }

  // 4. 危機／DSQ 邊緣紅光脈衝
  if (dangerLevel > 0.02) {
    const pulse = 0.7 + 0.3 * Math.sin(t * 9.5);
    const edgeGrad = ctx.createRadialGradient(width / 2, height / 2, width * 0.28, width / 2, height / 2, height * 0.62);
    edgeGrad.addColorStop(0, 'rgba(225, 6, 0, 0)');
    edgeGrad.addColorStop(1, withAlpha(PALETTE.f1Red, 0.28 * dangerLevel * pulse));
    ctx.fillStyle = edgeGrad;
    ctx.fillRect(0, 0, width, height);
  }
  ctx.restore();
}

/** 繪製 Act 1 開場：F1 五盞起跑紅燈熄滅儀式＋三強光軌爆發 */
export function drawStartingGantry(ctx, width, height, safe, localT, { theme, trioAsset } = {}) {
  ctx.save();

  // 熄燈時間點：5 燈依序於 0.45 / 0.90 / 1.35 / 1.80 / 2.25 亮起，於 2.85 瞬間熄滅爆發！
  const lightTimes = [0.45, 0.90, 1.35, 1.80, 2.25];
  const lightsOutAt = 2.85;
  const isOut = localT >= lightsOutAt;
  const postOut = Math.max(0, localT - lightsOutAt);

  // 熄燈後背景淡入阿布達比三強並駕齊驅暗調剪影（作為開場史詩懸念！）
  if (isOut && trioAsset?.img) {
    const bgAlpha = ease.outCubic(clamp(postOut / 0.85)) * 0.34;
    ctx.save();
    drawImageFrame(ctx, trioAsset, 0, 0, width, height, {
      theme,
      frameStyle: 'clean',
      radius: 0,
      fit: 'cover',
      focalX: 0.5,
      focalY: 0.48,
      progress: clamp(postOut / 4.8),
      kenBurns: { zoomFrom: 1.12, zoomTo: 1.02, panX: 0, panY: 0 },
      shadow: false,
      alpha: bgAlpha,
      tint: { color: '#0B0D12', alpha: 0.45 },
    });
    // 上下暗角融接
    const vg = ctx.createLinearGradient(0, 0, 0, height);
    vg.addColorStop(0, 'rgba(12, 13, 16, 0.92)');
    vg.addColorStop(0.45, 'rgba(12, 13, 16, 0.35)');
    vg.addColorStop(0.75, 'rgba(12, 13, 16, 0.82)');
    vg.addColorStop(1, 'rgba(12, 13, 16, 0.98)');
    ctx.fillStyle = vg;
    ctx.fillRect(0, 0, width, height);
    ctx.restore();
  }

  // 熄燈瞬間白紅閃光衝擊
  if (isOut && postOut < 0.45) {
    const flash = Math.pow(1 - postOut / 0.45, 2.2);
    ctx.fillStyle = withAlpha('#FFFFFF', flash * 0.28);
    ctx.fillRect(0, 0, width, height);
  }

  // 上方 F1 75 週年賽季眉標
  const headAlpha = ease.outCubic(clamp(localT / 0.45));
  ctx.save();
  ctx.globalAlpha = headAlpha;
  const badgeW = 410;
  const badgeH = 44;
  roundRectPath(ctx, safe.centerX - badgeW / 2, safe.y + 18, badgeW, badgeH, 22);
  ctx.fillStyle = 'rgba(225, 6, 0, 0.18)';
  ctx.fill();
  ctx.strokeStyle = withAlpha(PALETTE.f1Red, 0.65);
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.font = `800 22px ${FONT_FAMILIES.mono}`;
  ctx.fillStyle = '#FF6B6B';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('F1 2025 · 75TH ANNIVERSARY', safe.centerX, safe.y + 40);
  ctx.restore();

  // 五盞起跑燈架（熄燈後緩慢上移收窄，讓位給大標題與三強數據）
  const gantryShift = isOut ? ease.outExpo(clamp(postOut / 0.75)) * -95 : 0;
  const gantryScale = isOut ? lerp(1, 0.84, ease.outExpo(clamp(postOut / 0.75))) : 1;
  const gantryY = safe.y + 275 + gantryShift;

  ctx.save();
  ctx.translate(safe.centerX, gantryY);
  ctx.scale(gantryScale, gantryScale);

  // 橫樑支架
  ctx.fillStyle = '#181A20';
  ctx.fillRect(-430, -54, 860, 22);
  ctx.fillStyle = 'rgba(255,255,255,0.08)';
  ctx.fillRect(-430, -54, 860, 2);

  const podW = 132;
  const podH = 216;
  const podGap = 32;
  const totalW = podW * 5 + podGap * 4;
  const startX = -totalW / 2;

  for (let i = 0; i < 5; i++) {
    const px = startX + i * (podW + podGap);
    const lit = !isOut && localT >= lightTimes[i];

    // 燈箱外殼
    roundRectPath(ctx, px, -36, podW, podH, 16);
    ctx.fillStyle = '#101217';
    ctx.fill();
    ctx.strokeStyle = lit ? withAlpha(PALETTE.f1Red, 0.85) : 'rgba(255,255,255,0.14)';
    ctx.lineWidth = lit ? 3 : 2;
    ctx.stroke();

    // 每個燈箱內 2 顆主紅燈（上暗下亮，真實 F1 雙排燈設計）
    const bulbs = [
      { y: 26, active: false },
      { y: 92, active: lit },
      { y: 146, active: lit },
    ];
    for (const b of bulbs) {
      const cx = px + podW / 2;
      const cy = b.y;
      if (b.active) {
        const glow = ctx.createRadialGradient(cx, cy, 4, cx, cy, 56);
        glow.addColorStop(0, 'rgba(255, 60, 40, 0.95)');
        glow.addColorStop(0.45, 'rgba(225, 6, 0, 0.45)');
        glow.addColorStop(1, 'rgba(225, 6, 0, 0)');
        ctx.fillStyle = glow;
        ctx.beginPath();
        ctx.arc(cx, cy, 56, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.beginPath();
      ctx.arc(cx, cy, 22, 0, Math.PI * 2);
      ctx.fillStyle = b.active ? '#FF2A1F' : '#1E2128';
      ctx.fill();
      ctx.strokeStyle = b.active ? '#FFD1CC' : 'rgba(255,255,255,0.08)';
      ctx.lineWidth = 2;
      ctx.stroke();
      if (b.active) {
        ctx.beginPath();
        ctx.arc(cx - 5, cy - 5, 6, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(255,255,255,0.72)';
        ctx.fill();
      }
    }
  }
  ctx.restore();

  // 熄燈前：狀態倒數文字
  if (!isOut) {
    const litCount = lightTimes.filter((lt) => localT >= lt).length;
    ctx.save();
    ctx.font = `700 28px ${FONT_FAMILIES.mono}`;
    ctx.fillStyle = litCount === 5 ? '#FF4D4F' : PALETTE.textMute;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const statusTxt = litCount === 0
      ? 'GRID FORMATION · STAND BY'
      : litCount < 5
        ? `LIGHTS ${litCount} / 5 · HOLD THE CLUTCH`
        : 'ALL FIVE LIGHTS · WAITING FOR LIGHTS OUT…';
    ctx.fillText(statusTxt, safe.centerX, safe.y + 520);

    // 底部三強預告膠囊
    const drivers = ['NOR', 'VER', 'PIA'];
    drivers.forEach((code, i) => {
      const p = stagger(localT, i, 0.35, 0.55, ease.outCubic);
      if (p <= 0.01) return;
      const d = DRIVERS[code];
      const cw = 278;
      const cx = safe.x + i * (cw + 37);
      const cy = safe.y + 620 + (1 - p) * 24;
      ctx.save();
      ctx.globalAlpha = p;
      drawSurfaceCard(ctx, cx, cy, cw, 118, {
        theme,
        radius: 18,
        elevated: true,
        accentBar: d.color,
      });
      ctx.font = `800 32px ${FONT_FAMILIES.display}`;
      ctx.fillStyle = d.color;
      ctx.textAlign = 'left';
      ctx.fillText(`#${d.num} ${d.code}`, cx + 22, cy + 44);
      ctx.font = `500 22px ${FONT_FAMILIES.sans}`;
      ctx.fillStyle = PALETTE.textMid;
      ctx.fillText(d.team, cx + 22, cy + 84);
      ctx.restore();
    });
    ctx.restore();
  } else {
    // 熄燈爆發！三道車隊代表色極速光軌橫掃＋史詩主標題落定
    const burstP = ease.outExpo(clamp(postOut / 0.72));
    const bands = [
      { y: safe.y + 425, color: DRIVERS.NOR.color, dir: 1 },
      { y: safe.y + 442, color: DRIVERS.VER.color, dir: -1 },
      { y: safe.y + 459, color: DRIVERS.PIA.color, dir: 1 },
    ];
    bands.forEach((b) => {
      const len = width * burstP;
      const sx = b.dir > 0 ? 0 : width - len;
      const g = ctx.createLinearGradient(sx, b.y, sx + len, b.y);
      g.addColorStop(0, withAlpha(b.color, 0));
      g.addColorStop(0.5, withAlpha(b.color, 0.85 * (1 - clamp((postOut - 1.2) / 2.2) * 0.55)));
      g.addColorStop(1, withAlpha(b.color, 0));
      ctx.fillStyle = g;
      ctx.fillRect(sx, b.y, len, 5);
    });

    // 主標題區塊
    const titleP = ease.outExpo(clamp((postOut - 0.08) / 0.65));
    ctx.save();
    ctx.globalAlpha = titleP;
    ctx.translate(0, (1 - titleP) * 34);

    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    ctx.font = `800 30px ${FONT_FAMILIES.mono}`;
    ctx.fillStyle = PALETTE.gold;
    ctx.fillText('LIGHTS OUT AND AWAY WE GO', safe.centerX, safe.y + 498);

    ctx.font = `900 82px ${FONT_FAMILIES.sans}`;
    ctx.fillStyle = PALETTE.textHi;
    ctx.fillText('F1 2025 史詩爭冠戰', safe.centerX, safe.y + 556);

    ctx.font = `600 34px ${FONT_FAMILIES.sans}`;
    ctx.fillStyle = PALETTE.textMid;
    ctx.fillText('24 站血戰 · 104 分絕地反撲 · 僅差 2 分封王', safe.centerX, safe.y + 670);

    // 三大懸念數據卡片
    const hooks = [
      { val: '15 站', label: 'Piastri 領跑統治', color: DRIVERS.PIA.color },
      { val: '-104', label: 'Verstappen 絕壁反撲', color: DRIVERS.VER.color },
      { val: '+2 分', label: '阿布達比三強決戰', color: DRIVERS.NOR.color },
    ];
    hooks.forEach((hk, i) => {
      const hp = stagger(postOut - 0.35, i, 0.18, 0.55, ease.outBack);
      if (hp <= 0.01) return;
      const cw = 282;
      const cx = safe.x + i * (cw + 31);
      const cy = safe.y + 778 + (1 - hp) * 28;
      ctx.save();
      ctx.globalAlpha = clamp(hp * 1.4);
      roundRectPath(ctx, cx, cy, cw, 180, 20);
      ctx.fillStyle = PALETTE.panelStrong;
      ctx.fill();
      ctx.strokeStyle = withAlpha(hk.color, 0.65);
      ctx.lineWidth = 2.5;
      ctx.stroke();

      ctx.font = `900 58px ${FONT_FAMILIES.mono}`;
      ctx.fillStyle = hk.color;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(hk.val, cx + cw / 2, cy + 72);

      ctx.font = `700 24px ${FONT_FAMILIES.sans}`;
      ctx.fillStyle = PALETTE.textHi;
      ctx.fillText(hk.label, cx + cw / 2, cy + 136);
      ctx.restore();
    });

    // 圖表視角預告標籤（自然引導觀眾理解「動態追焦領先者總分＋每 10 分刻線」規則）
    const guideP = ease.outCubic(clamp((postOut - 1.35) / 0.65));
    if (guideP > 0.01) {
      ctx.save();
      ctx.globalAlpha = guideP;
      const gw = 810;
      const gx = safe.centerX - gw / 2;
      const gy = safe.y + 1020;
      roundRectPath(ctx, gx, gy, gw, 82, 18);
      ctx.fillStyle = 'rgba(245, 196, 81, 0.12)';
      ctx.fill();
      ctx.strokeStyle = withAlpha(PALETTE.gold, 0.5);
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.font = `700 25px ${FONT_FAMILIES.sans}`;
      ctx.fillStyle = PALETTE.gold;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('▲ 鏡頭緊追領先者總分攀升 · 每 10 分刻線見證歷史逆轉', safe.centerX, gy + 41);
      ctx.restore();
    }
    ctx.restore();
  }

  ctx.restore();
}

/** 繪製頂部 F1 轉播級賽季進度與三強即時積分榜（半透明緊湊版，嚴格佔用 y=118..266） */
export function drawTopSeasonHud(ctx, safe, sample, {
  alpha = 1,
  customTag = null,
  highlightCode = null,
  dsqAlert = false,
} = {}) {
  if (alpha <= 0.01) return;
  const x = safe.x;
  const y = 118;
  const w = safe.width;

  ctx.save();
  ctx.globalAlpha *= clamp(alpha);

  // 頂部微暗漸層托底（讓全幅背景圖層在 HUD 下方依然層次分明）
  const topFade = ctx.createLinearGradient(0, 88, 0, 282);
  topFade.addColorStop(0, 'rgba(9, 11, 16, 0.92)');
  topFade.addColorStop(0.75, 'rgba(9, 11, 16, 0.68)');
  topFade.addColorStop(1, 'rgba(9, 11, 16, 0)');
  ctx.fillStyle = topFade;
  ctx.fillRect(0, 88, 1080, 194);

  // Row 1: F1 2025 Badge + Current GP + 24-Round Progress Pips
  roundRectPath(ctx, x, y, 130, 36, 8);
  ctx.fillStyle = PALETTE.f1Red;
  ctx.fill();
  ctx.font = `900 21px ${FONT_FAMILIES.mono}`;
  ctx.fillStyle = '#FFFFFF';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('F1 2025', x + 65, y + 18);

  const gpText = customTag || `R${String(sample.round).padStart(2, '0')} · ${sample.gp}大獎賽 ${sample.code}`;
  ctx.font = `800 25px ${FONT_FAMILIES.sans}`;
  ctx.fillStyle = dsqAlert ? '#FF6B6B' : PALETTE.textHi;
  ctx.textAlign = 'left';
  ctx.fillText(gpText, x + 146, y + 19);

  // 右側 24 站點陣進度條
  const pipCount = 24;
  const pipAreaW = 286;
  const pipStartX = x + w - pipAreaW;
  const pipStep = pipAreaW / pipCount;
  for (let i = 1; i <= pipCount; i++) {
    const px = pipStartX + (i - 1) * pipStep;
    const isDone = i < sample.round;
    const isCur = i === sample.round;
    ctx.fillStyle = isCur
      ? PALETTE.gold
      : isDone
        ? (i >= 5 && i <= 19 ? withAlpha(DRIVERS.PIA.color, 0.85) : withAlpha(DRIVERS.NOR.color, 0.85))
        : 'rgba(255,255,255,0.16)';
    roundRectPath(ctx, px, y + (isCur ? 8 : 12), Math.max(5, pipStep - 4), isCur ? 20 : 12, 3);
    ctx.fill();
  }

  // Row 2: 三強即時積分卡片（依當下總分排序 P1 / P2 / P3）
  const ordered = ['NOR', 'VER', 'PIA']
    .map((code) => ({ code, ...sample.drivers[code] }))
    .sort((a, b) => b.pts - a.pts || (a.code === 'VER' ? -1 : 1));

  const cardY = y + 46;
  const cardH = 102;
  const gap = 16;
  const cardW = (w - gap * 2) / 3;

  ordered.forEach((item, idx) => {
    const d = DRIVERS[item.code];
    const cx = x + idx * (cardW + gap);
    const isLeader = idx === 0;
    const isFocus = highlightCode === item.code;

    roundRectPath(ctx, cx, cardY, cardW, cardH, 15);
    ctx.fillStyle = isLeader ? 'rgba(22, 24, 32, 0.86)' : PALETTE.panelBg;
    ctx.fill();
    ctx.strokeStyle = isFocus
      ? d.color
      : isLeader
        ? withAlpha(d.color, 0.78)
        : PALETTE.borderSubtle;
    ctx.lineWidth = isFocus ? 2.8 : isLeader ? 2.2 : 1.4;
    ctx.stroke();

    // 左側車隊色條
    roundRectPath(ctx, cx + 6, cardY + 11, 6, cardH - 22, 3);
    ctx.fillStyle = d.color;
    ctx.fill();

    // 排名＋車手代碼
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.font = `800 19px ${FONT_FAMILIES.mono}`;
    ctx.fillStyle = isLeader ? PALETTE.gold : PALETTE.textMute;
    ctx.fillText(`P${idx + 1}`, cx + 22, cardY + 12);

    ctx.font = `900 29px ${FONT_FAMILIES.display}`;
    ctx.fillStyle = PALETTE.textHi;
    ctx.fillText(d.code, cx + 58, cardY + 8);

    // 總積分數字（先量測寬度再切換小字繪製 PTS，絕不重疊）
    const ptsInt = Math.round(item.pts);
    ctx.font = `800 37px ${FONT_FAMILIES.mono}`;
    ctx.fillStyle = d.color;
    const ptsW = ctx.measureText(`${ptsInt}`).width;
    ctx.fillText(`${ptsInt}`, cx + 22, cardY + 49);

    ctx.font = `600 17px ${FONT_FAMILIES.mono}`;
    ctx.fillStyle = PALETTE.textMute;
    ctx.fillText('PTS', cx + 30 + ptsW, cardY + 65);

    // 右側領先／分差膠囊
    const gapVal = Math.round(item.gap);
    const pillTxt = isLeader ? '領先' : `${gapVal}`;
    ctx.font = `800 20px ${FONT_FAMILIES.mono}`;
    const pillW = Math.max(66, ctx.measureText(pillTxt).width + 18);
    const pillX = cx + cardW - pillW - 12;
    const pillY = cardY + 11;
    roundRectPath(ctx, pillX, pillY, pillW, 30, 8);
    ctx.fillStyle = isLeader
      ? withAlpha(PALETTE.gold, 0.22)
      : gapVal <= -80
        ? 'rgba(244, 63, 94, 0.26)'
        : 'rgba(255, 255, 255, 0.08)';
    ctx.fill();
    ctx.fillStyle = isLeader
      ? PALETTE.gold
      : gapVal <= -80
        ? '#FF7B8E'
        : PALETTE.textHi;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(pillTxt, pillX + pillW / 2, pillY + 15);
  });

  ctx.restore();
}

/** 取得單一車手於任意浮點站次的累計總分（與 sampleStandings 同曲線零誤差） */
function getDriverPtsAtRound(rows, roundFloat, key) {
  const ptsKey = `${key.toLowerCase()}_pts`;
  const rClamped = clamp(roundFloat, 1, rows.length);
  const idx0 = Math.min(rows.length - 1, Math.floor(rClamped) - 1);
  const idx1 = Math.min(rows.length - 1, idx0 + 1);
  const frac = rClamped - Math.floor(rClamped);
  const u = ease.inOutCubic(frac);
  return lerp(Number(rows[idx0][ptsKey]), Number(rows[idx1][ptsKey]), u);
}

/**
 * 繪製全片靈魂 v2：滿版動態追焦累計總分背景圖層
 * - 縱軸為真實累計總分（所有線條持續向上攀升），每 10 分一條橫貫全屏高度刻線（逢 50 / 100 加粗高亮）
 * - 攝影機頂部動態緊跟領先者總分，刻線隨領先者升高而不斷向下滾動，產生強烈爬升動感
 * - 無外框直接融入背景並延伸至下方半透明照片卡後方；荷蘭站可全螢幕拉遠揭露落後 -104 分的 VER！
 */
export function drawDynamicPointsBackdrop(ctx, width, height, rows, {
  roundFloat = 1,
  viewTopPts = 40,
  pxPerPt = 12,
  xMinRound = 1,
  xMaxRound = 9,
  stageTopY = 272,
  stageBotY = 1528,
  upperTopY = 308,
  lowerCardTopY = 876,
  lowerCardAlpha = 0,
  leaderCode = 'NOR',
  leaderPts = 25,
  milestoneRounds = [],
  abyssBeam = null,
  vegasDsqEffect = 0,
  verSparkIntensity = 0,
  alpha = 1,
} = {}) {
  if (alpha <= 0.01 || !rows?.length) return;
  ctx.save();
  ctx.globalAlpha *= clamp(alpha);

  const plotL = 98;
  const plotR = 810; // 右側留出 184px 供動態車手總分＋分差膠囊完整留在安全邊距 (x<=994) 內
  const plotW = plotR - plotL;
  const rSpan = Math.max(0.5, xMaxRound - xMinRound);

  const toX = (r) => plotL + ((r - xMinRound) / rSpan) * plotW;
  const toY = (pts) => upperTopY + (viewTopPts - pts) * pxPerPt;

  // 裁切至滿版舞台區（橫貫整個 1080px，縱向嚴格止於頂部 HUD 下緣與底部字幕安全線上緣）
  ctx.save();
  ctx.beginPath();
  ctx.rect(0, stageTopY, width, stageBotY - stageTopY);
  ctx.clip();

  // 1. 頂部平滑滾動站次尺規（y = stageTopY + 14，永遠不被下方照片卡遮擋）
  const firstIntR = Math.max(1, Math.floor(xMinRound) - 2);
  const lastIntR = Math.min(rows.length, Math.ceil(xMaxRound) + 2);
  const pxPerRound = plotW / rSpan;
  const showCode = pxPerRound >= 108;
  const minRulerGap = showCode ? 98 : 66;
  let lastRulerX = -999;

  ctx.font = `700 17px ${FONT_FAMILIES.mono}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  for (let r = firstIntR; r <= lastIntR; r++) {
    const rx = toX(r);
    if (rx < -20 || rx > width + 20) continue;

    // 極細垂直站次格線
    ctx.beginPath();
    ctx.moveTo(rx, stageTopY + 28);
    ctx.lineTo(rx, stageBotY);
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.03)';
    ctx.lineWidth = 1;
    ctx.stroke();

    // 站次文字（依每站寬度自動切換 R10 CAN 或精簡 R10，絕不擁擠相撞）
    if (rx >= plotL - 6 && rx <= plotR + 28 && rx - lastRulerX >= minRulerGap) {
      const rowObj = rows[r - 1];
      const isReached = r <= roundFloat + 0.05;
      const lbl = showCode && rowObj ? `R${r} ${rowObj.code}` : `R${r}`;
      ctx.fillStyle = isReached ? 'rgba(226, 232, 240, 0.74)' : 'rgba(255, 255, 255, 0.24)';
      ctx.fillText(lbl, rx, stageTopY + 13);
      lastRulerX = rx;
    }
  }

  // 2. 滿版每 10 分高度刻線（隨領先者升高而持續向下滾動！）
  const topVisiblePts = viewTopPts + (upperTopY - stageTopY) / pxPerPt;
  const botVisiblePts = viewTopPts - (stageBotY - upperTopY) / pxPerPt;
  const minGridPts = Math.max(0, Math.floor(botVisiblePts / 10) * 10);
  const maxGridPts = Math.ceil(topVisiblePts / 10) * 10;

  for (let p = minGridPts; p <= maxGridPts; p += 10) {
    const gy = toY(p);
    if (gy < stageTopY + 26 || gy > stageBotY - 4) continue;

    const is100 = p > 0 && p % 100 === 0;
    const is50 = p > 0 && p % 50 === 0 && !is100;

    if (is100) {
      // 逢 100 分（100 / 200 / 300 / 400）鋪設金色高光水平光帶
      const bandG = ctx.createLinearGradient(0, gy - 14, 0, gy + 14);
      bandG.addColorStop(0, 'rgba(245, 196, 81, 0)');
      bandG.addColorStop(0.5, 'rgba(245, 196, 81, 0.075)');
      bandG.addColorStop(1, 'rgba(245, 196, 81, 0)');
      ctx.fillStyle = bandG;
      ctx.fillRect(0, gy - 14, width, 28);
    }

    ctx.beginPath();
    ctx.moveTo(0, gy);
    ctx.lineTo(width, gy);
    if (is100) {
      ctx.strokeStyle = 'rgba(245, 196, 81, 0.34)';
      ctx.lineWidth = 2.0;
    } else if (is50) {
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.15)';
      ctx.lineWidth = 1.3;
    } else {
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.068)';
      ctx.lineWidth = 1.0;
    }
    ctx.stroke();

    // 逢 100 分於右側顯示低調建築水印（強化高度空間感）
    if (is100) {
      ctx.save();
      ctx.font = `800 18px ${FONT_FAMILIES.mono}`;
      ctx.fillStyle = 'rgba(245, 196, 81, 0.24)';
      ctx.textAlign = 'right';
      ctx.textBaseline = 'bottom';
      ctx.fillText(`${p} PTS`, width - 26, gy - 5);
      ctx.restore();
    }
  }

  // 3. 領先者動態追焦基準線（極淡領跑車隊色虛線，直觀標示視角頂部跟拍領先者）
  const leaderY = toY(leaderPts);
  if (leaderY >= stageTopY + 26 && leaderY <= stageBotY) {
    const lColor = DRIVERS[leaderCode]?.color || PALETTE.gold;
    const skyG = ctx.createLinearGradient(0, leaderY - 40, 0, leaderY);
    skyG.addColorStop(0, withAlpha(lColor, 0));
    skyG.addColorStop(1, withAlpha(lColor, 0.08));
    ctx.fillStyle = skyG;
    ctx.fillRect(plotL, leaderY - 40, width - plotL, 40);

    ctx.save();
    ctx.beginPath();
    ctx.moveTo(plotL, leaderY);
    ctx.lineTo(width, leaderY);
    ctx.strokeStyle = withAlpha(lColor, 0.36);
    ctx.lineWidth = 1.6;
    ctx.setLineDash([7, 7]);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.restore();
  }

  // 4. 荷蘭絕壁深紅氛圍漸層（僅於拉遠展示 -104 深淵時於兩線間亮起）
  if (abyssBeam && abyssBeam.progress > 0.01) {
    const topY = clamp(toY(abyssBeam.topPts), stageTopY, stageBotY);
    const botY = clamp(toY(abyssBeam.botPts), stageTopY, stageBotY);
    if (botY > topY + 20) {
      const ag = ctx.createLinearGradient(0, topY, 0, botY);
      ag.addColorStop(0, 'rgba(225, 6, 0, 0)');
      ag.addColorStop(0.55, withAlpha(PALETTE.f1Red, 0.14 * abyssBeam.progress));
      ag.addColorStop(1, withAlpha(PALETTE.f1Red, 0.26 * abyssBeam.progress));
      ctx.fillStyle = ag;
      ctx.fillRect(0, topY, width, botY - topY);
    }
  }

  // 5. 拉斯維加斯 DOUBLE DSQ 向上原完賽虛線崩落特效（在總分空間呈現最直觀震撼！）
  if (vegasDsqEffect > 0.01 && roundFloat >= 21.35) {
    const x21 = toX(21);
    const x22 = toX(22);
    const ghostAlpha = vegasDsqEffect < 0.72
      ? ease.outCubic(clamp(vegasDsqEffect / 0.22))
      : 1 - clamp((vegasDsqEffect - 0.72) / 0.28);
    const dropPhase = ease.outExpo(clamp((vegasDsqEffect - 0.24) / 0.32));

    if (ghostAlpha > 0.02) {
      const ghosts = [
        { code: 'NOR', fromPts: 390, provPts: 408, finalPts: 390, loss: '-18' },
        { code: 'PIA', fromPts: 366, provPts: 378, finalPts: 366, loss: '-12' },
      ];
      ctx.save();
      ctx.globalAlpha *= ghostAlpha;
      for (const gh of ghosts) {
        const d = DRIVERS[gh.code];
        const yFrom = toY(gh.fromPts);
        const yProv = toY(gh.provPts);
        const yFinal = toY(gh.finalPts);

        // 原完賽向上虛線（P2 NOR 衝破 408、P4 PIA 達 378）
        ctx.beginPath();
        ctx.moveTo(x21, yFrom);
        ctx.lineTo(x22, yProv);
        ctx.strokeStyle = withAlpha(d.color, 0.85 * (1 - dropPhase * 0.45));
        ctx.lineWidth = 3.8;
        ctx.setLineDash([7, 6]);
        ctx.stroke();
        ctx.setLineDash([]);

        // 原完賽空心節點與紅色叉叉＋微標註分數
        ctx.beginPath();
        ctx.arc(x22, yProv, 7, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(20, 10, 14, 0.92)';
        ctx.fill();
        ctx.strokeStyle = PALETTE.f1Red;
        ctx.lineWidth = 2.6;
        ctx.stroke();

        // 小型紅色刪除叉
        ctx.beginPath();
        ctx.moveTo(x22 - 4, yProv - 4);
        ctx.lineTo(x22 + 4, yProv + 4);
        ctx.moveTo(x22 + 4, yProv - 4);
        ctx.lineTo(x22 - 4, yProv + 4);
        ctx.strokeStyle = '#FF7B8E';
        ctx.lineWidth = 2;
        ctx.stroke();

        ctx.font = `800 15px ${FONT_FAMILIES.mono}`;
        ctx.fillStyle = '#FF7B8E';
        ctx.textAlign = 'left';
        ctx.textBaseline = 'middle';
        ctx.fillText(`${gh.provPts} DSQ`, x22 + 12, yProv);

        // FIA DSQ 垂直砸落紅光箭頭（408 ↓ 390 / 378 ↓ 366）
        if (dropPhase > 0.02) {
          const curDropY = lerp(yProv, yFinal, dropPhase);
          ctx.beginPath();
          ctx.moveTo(x22, yProv + 8);
          ctx.lineTo(x22, curDropY);
          ctx.strokeStyle = PALETTE.f1Red;
          ctx.lineWidth = 4;
          ctx.stroke();

          // 箭頭尖端
          ctx.beginPath();
          ctx.moveTo(x22 - 8, curDropY - 10);
          ctx.lineTo(x22, curDropY + 2);
          ctx.lineTo(x22 + 8, curDropY - 10);
          ctx.stroke();
        }
      }

      // 懸浮紅框警訊膠囊（位於 NOR 408 原完賽點左上方，清楚說明分數蒸發）
      if (dropPhase > 0.15) {
        const tagTxt = 'FIA DSQ · NOR 408↓390  PIA 378↓366';
        ctx.font = `800 18px ${FONT_FAMILIES.mono}`;
        const tagW = ctx.measureText(tagTxt).width + 24;
        const tx = clamp(x22 - tagW - 18, plotL + 10, plotR - tagW);
        const ty = clamp(toY(408) - 20, stageTopY + 42, lowerCardTopY - 60);
        roundRectPath(ctx, tx, ty, tagW, 34, 9);
        ctx.fillStyle = 'rgba(34, 8, 14, 0.94)';
        ctx.fill();
        ctx.strokeStyle = withAlpha(PALETTE.f1Red, 0.92);
        ctx.lineWidth = 2;
        ctx.stroke();
        ctx.fillStyle = '#FF7B8E';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(tagTxt, tx + tagW / 2, ty + 17);
      }
      ctx.restore();
    }
  }

  // 6. 繪製三強真實累計總分曲線（自 R01 一路畫到 roundFloat，左端平滑流暢出框！）
  const driverKeys = ['PIA', 'NOR', 'VER'];
  const endPoints = [];
  const maxDrawn = clamp(roundFloat, 1, rows.length);
  const fullEnd = Math.min(rows.length, Math.floor(maxDrawn));

  for (const key of driverKeys) {
    const d = DRIVERS[key];
    const ptsKey = `${key.toLowerCase()}_pts`;
    const pts = [];

    for (let idx = 0; idx < fullEnd; idx++) {
      const rNum = Number(rows[idx].round);
      const val = Number(rows[idx][ptsKey]);
      pts.push({ x: toX(rNum), y: toY(val), ptsVal: val, round: rNum });
    }

    if (maxDrawn > fullEnd && fullEnd < rows.length && fullEnd >= 1) {
      const curVal = getDriverPtsAtRound(rows, maxDrawn, key);
      pts.push({ x: toX(maxDrawn), y: toY(curVal), ptsVal: curVal, round: maxDrawn });
    }

    if (!pts.length) continue;

    ctx.save();
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    ctx.beginPath();
    pts.forEach((pt, idx) => {
      if (idx === 0) ctx.moveTo(pt.x, pt.y);
      else ctx.lineTo(pt.x, pt.y);
    });

    // 外光暈
    ctx.strokeStyle = withAlpha(d.color, 0.28);
    ctx.lineWidth = 14;
    ctx.stroke();

    // 紅牛電光藍＋熾紅尾焰雙層描邊
    if (key === 'VER') {
      ctx.strokeStyle = withAlpha(d.edge, 0.50);
      ctx.lineWidth = 8.5;
      ctx.stroke();
    }

    // 主核心線條
    ctx.strokeStyle = d.color;
    ctx.lineWidth = 5.4;
    ctx.stroke();

    // 歷史站次微光節點
    for (let i = 0; i < pts.length - 1; i++) {
      const pNode = pts[i];
      if (pNode.x < plotL - 8 || pNode.x > width) continue;
      if (pNode.y < stageTopY || pNode.y > stageBotY) continue;
      ctx.beginPath();
      ctx.arc(pNode.x, pNode.y, 3.8, 0, Math.PI * 2);
      ctx.fillStyle = d.color;
      ctx.fill();
    }

    // 頭端發光點
    const tip = pts[pts.length - 1];
    if (tip.y >= stageTopY - 12 && tip.y <= stageBotY + 12) {
      // VER 蓄能／反撲雷達波紋
      if (key === 'VER' && verSparkIntensity > 0.02) {
        const wave1 = (verSparkIntensity * 2.2) % 1;
        const rWave = lerp(12, 46, ease.outCubic(wave1));
        ctx.beginPath();
        ctx.arc(tip.x, tip.y, rWave, 0, Math.PI * 2);
        ctx.strokeStyle = withAlpha(d.edge, (1 - wave1) * 0.85);
        ctx.lineWidth = 3;
        ctx.stroke();
      }

      ctx.beginPath();
      ctx.arc(tip.x, tip.y, 12, 0, Math.PI * 2);
      ctx.fillStyle = withAlpha(d.color, 0.36);
      ctx.fill();

      ctx.beginPath();
      ctx.arc(tip.x, tip.y, 6.8, 0, Math.PI * 2);
      ctx.fillStyle = '#FFFFFF';
      ctx.fill();
      ctx.strokeStyle = d.color;
      ctx.lineWidth = 3.2;
      ctx.stroke();
    }
    ctx.restore();

    endPoints.push({
      key,
      d,
      x: tip.x,
      rawY: tip.y,
      y: tip.y,
      ptsVal: tip.ptsVal,
      gap: tip.ptsVal - leaderPts,
    });
  }

  // 7. 荷蘭站 -104 分垂直雷射尺規（拉遠揭露絕壁深淵！）
  if (abyssBeam && abyssBeam.progress > 0.02) {
    const bp = abyssBeam.progress;
    const rx = toX(abyssBeam.round || 15);
    const beamX = clamp(rx - 44, plotL + 36, plotR - 40);
    const topY = toY(abyssBeam.topPts);
    const botY = toY(abyssBeam.botPts);
    const curBotY = lerp(topY, botY, ease.outExpo(bp));

    ctx.save();
    ctx.globalAlpha *= clamp(bp * 1.4);

    // 上下水平引線指向 PIA 309 與 VER 205
    ctx.strokeStyle = withAlpha(PALETTE.danger, 0.72);
    ctx.lineWidth = 2;
    ctx.setLineDash([5, 5]);
    ctx.beginPath();
    ctx.moveTo(beamX, topY);
    ctx.lineTo(rx - 10, topY);
    if (bp > 0.45) {
      ctx.moveTo(beamX, botY);
      ctx.lineTo(rx - 10, botY);
    }
    ctx.stroke();
    ctx.setLineDash([]);

    // 垂直發光紅線
    ctx.strokeStyle = withAlpha(PALETTE.f1Red, 0.32);
    ctx.lineWidth = 12;
    ctx.beginPath();
    ctx.moveTo(beamX, topY);
    ctx.lineTo(beamX, curBotY);
    ctx.stroke();

    ctx.strokeStyle = '#FF4D6D';
    ctx.lineWidth = 3.4;
    ctx.beginPath();
    ctx.moveTo(beamX, topY);
    ctx.lineTo(beamX, curBotY);
    ctx.stroke();

    // 上下端點橫帽
    ctx.beginPath();
    ctx.moveTo(beamX - 11, topY);
    ctx.lineTo(beamX + 11, topY);
    ctx.moveTo(beamX - 11, curBotY);
    ctx.lineTo(beamX + 11, curBotY);
    ctx.stroke();

    // VER 205 深淵醒目聚焦光環
    if (bp > 0.35 && botY <= stageBotY - 10) {
      const ringA = clamp((bp - 0.35) / 0.5);
      ctx.beginPath();
      ctx.arc(rx, botY, 26, 0, Math.PI * 2);
      ctx.strokeStyle = withAlpha('#FF4D6D', ringA * 0.85);
      ctx.lineWidth = 3;
      ctx.stroke();

      ctx.beginPath();
      ctx.arc(rx, botY, 42, 0, Math.PI * 2);
      ctx.strokeStyle = withAlpha(DRIVERS.VER.color, ringA * 0.45);
      ctx.lineWidth = 2;
      ctx.setLineDash([6, 6]);
      ctx.stroke();
      ctx.setLineDash([]);
    }

    // 中央 -104 PTS 戲劇化大標牌（全螢幕拉遠置於左上方純淨留白區＋虛線指向尺規，絕不遮擋任何爬升曲線！）
    const isFull = abyssBeam.fullScreen > 0.45;
    if (bp > 0.35) {
      const cardA = clamp((bp - 0.35) / 0.45);
      ctx.globalAlpha *= cardA;
      if (isFull) {
        const bw = 396;
        const bh = 114;
        const bx = plotL + 26;
        const by = clamp(lerp(topY, botY, 0.38) - bh / 2, stageTopY + 130, stageBotY - bh - 120);

        // 水平虛線指針由標牌右側直指垂直 -104 紅線
        ctx.beginPath();
        ctx.moveTo(bx + bw, by + bh / 2);
        ctx.lineTo(beamX, by + bh / 2);
        ctx.strokeStyle = withAlpha('#FF4D6D', 0.72);
        ctx.lineWidth = 2;
        ctx.setLineDash([6, 5]);
        ctx.stroke();
        ctx.setLineDash([]);

        // 交會亮點
        ctx.beginPath();
        ctx.arc(beamX, by + bh / 2, 5, 0, Math.PI * 2);
        ctx.fillStyle = '#FF4D6D';
        ctx.fill();

        roundRectPath(ctx, bx, by, bw, bh, 18);
        const cg = ctx.createLinearGradient(bx, by, bx + bw, by + bh);
        cg.addColorStop(0, 'rgba(38, 10, 18, 0.94)');
        cg.addColorStop(1, 'rgba(18, 14, 24, 0.94)');
        ctx.fillStyle = cg;
        ctx.fill();
        ctx.strokeStyle = '#FF4D6D';
        ctx.lineWidth = 2.8;
        ctx.stroke();

        ctx.font = `900 48px ${FONT_FAMILIES.mono}`;
        ctx.fillStyle = '#FF4D6D';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'top';
        ctx.fillText(abyssBeam.gapText || '-104 PTS', bx + bw / 2, by + 14);

        ctx.font = `700 22px ${FONT_FAMILIES.sans}`;
        ctx.fillStyle = PALETTE.textHi;
        ctx.fillText(abyssBeam.subText || '鏡頭拉遠揭露：落後逾四場勝分！', bx + bw / 2, by + 72);
      } else {
        const bw = 136;
        const bh = 36;
        const bx = clamp(beamX - bw - 14, plotL + 14, plotR - bw - 14);
        const by = clamp((topY + botY) * 0.52 - bh / 2, stageTopY + 50, lowerCardTopY - bh - 34);
        roundRectPath(ctx, bx, by, bw, bh, 9);
        ctx.fillStyle = 'rgba(38, 10, 18, 0.92)';
        ctx.fill();
        ctx.strokeStyle = '#FF4D6D';
        ctx.lineWidth = 2;
        ctx.stroke();

        ctx.font = `900 21px ${FONT_FAMILIES.mono}`;
        ctx.fillStyle = '#FF4D6D';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('-104 PTS', bx + bw / 2, by + bh / 2);
      }
    }
    ctx.restore();
  }

  // 8. 下半部半透明暗角托底（僅在有照片卡時微壓暗曲線背景，保持照片文字銳利同時隱約可見走勢）
  if (lowerCardAlpha > 0.01) {
    const scrimG = ctx.createLinearGradient(0, lowerCardTopY - 36, 0, stageBotY);
    scrimG.addColorStop(0, 'rgba(9, 11, 16, 0)');
    scrimG.addColorStop(0.18, withAlpha('#090B10', 0.34 * lowerCardAlpha));
    scrimG.addColorStop(1, withAlpha('#090B10', 0.44 * lowerCardAlpha));
    ctx.fillStyle = scrimG;
    ctx.fillRect(0, lowerCardTopY - 36, width, stageBotY - (lowerCardTopY - 36));
  }

  // 9. 左側每 10 分高度刻度尺（置於曲線之上＋微暗漸層護底，確保所有數字永不與左滑曲線打架）
  const leftFeather = ctx.createLinearGradient(0, 0, plotL - 2, 0);
  leftFeather.addColorStop(0, 'rgba(10, 12, 17, 0.90)');
  leftFeather.addColorStop(0.75, 'rgba(10, 12, 17, 0.68)');
  leftFeather.addColorStop(1, 'rgba(10, 12, 17, 0)');
  ctx.fillStyle = leftFeather;
  ctx.fillRect(0, stageTopY, plotL, stageBotY - stageTopY);

  const labelStep = pxPerPt * 10 >= 26 ? 10 : 20;
  ctx.textBaseline = 'middle';
  for (let p = minGridPts; p <= maxGridPts; p += labelStep) {
    const gy = toY(p);
    if (gy < stageTopY + 34 || gy > stageBotY - 12) continue;

    const is100 = p > 0 && p % 100 === 0;
    const is50 = p > 0 && p % 50 === 0 && !is100;

    // 刻度小橫線
    ctx.beginPath();
    ctx.moveTo(86, gy);
    ctx.lineTo(94, gy);
    ctx.strokeStyle = is100 ? PALETTE.gold : is50 ? 'rgba(255,255,255,0.48)' : 'rgba(255,255,255,0.22)';
    ctx.lineWidth = is100 ? 2.4 : 1.4;
    ctx.stroke();

    if (is100) {
      // 100 分里程碑發光金色徽章
      roundRectPath(ctx, 22, gy - 14, 60, 28, 7);
      ctx.fillStyle = 'rgba(245, 196, 81, 0.18)';
      ctx.fill();
      ctx.strokeStyle = withAlpha(PALETTE.gold, 0.72);
      ctx.lineWidth = 1.6;
      ctx.stroke();
      ctx.font = `900 18px ${FONT_FAMILIES.mono}`;
      ctx.fillStyle = PALETTE.gold;
      ctx.textAlign = 'center';
      ctx.fillText(`${p}`, 52, gy + 0.5);
    } else {
      ctx.font = is50 ? `800 18px ${FONT_FAMILIES.mono}` : `600 16px ${FONT_FAMILIES.mono}`;
      ctx.fillStyle = is50 ? PALETTE.textHi : 'rgba(203, 213, 225, 0.66)';
      ctx.textAlign = 'right';
      ctx.fillText(`${p}`, 80, gy + 0.5);
    }
  }

  // 10. 關鍵里程碑事件標記膠囊（自動停駐於上方視野底緣或滿版底緣，並啟用雙列防碰撞）
  const placedRows = [[], []];
  const msBaseY = lowerCardAlpha > 0.35 ? lowerCardTopY - 29 : stageBotY - 38;
  for (const ms of milestoneRounds) {
    if (ms.round < xMinRound - 0.15 || ms.round > maxDrawn + 0.05) continue;
    const mx = toX(ms.round);
    if (mx < plotL + 12 || mx > plotR + 10) continue;

    ctx.save();
    ctx.beginPath();
    ctx.moveTo(mx, stageTopY + 30);
    ctx.lineTo(mx, msBaseY - 4);
    ctx.strokeStyle = withAlpha(ms.color || PALETTE.amber, 0.34);
    ctx.lineWidth = 1.5;
    ctx.setLineDash([5, 5]);
    ctx.stroke();
    ctx.setLineDash([]);

    ctx.font = `800 16px ${FONT_FAMILIES.mono}`;
    const tw = ctx.measureText(ms.label).width + 16;
    const bx = clamp(mx - tw / 2, plotL + 6, plotR - tw + 10);
    let rowIdx = 0;
    if (placedRows[0].some(([l, r]) => bx < r + 8 && bx + tw > l - 8)) {
      rowIdx = 1;
    }
    placedRows[rowIdx].push([bx, bx + tw]);
    const by = msBaseY - rowIdx * 30;
    roundRectPath(ctx, bx, by, tw, 25, 7);
    ctx.fillStyle = 'rgba(11, 13, 19, 0.90)';
    ctx.fill();
    ctx.strokeStyle = withAlpha(ms.color || PALETTE.amber, 0.72);
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.fillStyle = ms.color || PALETTE.amber;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(ms.label, bx + tw / 2, by + 12.5);
    ctx.restore();
  }

  // 11. 右側車手動態總分＋分差浮動膠囊（僅對仍在視野內的車手繪製；跌出畫面即真實淡出消失！）
  const visibleEps = endPoints
    .map((ep) => {
      const offFade = ep.rawY > stageBotY - 26
        ? clamp(1 - (ep.rawY - (stageBotY - 26)) / 36)
        : ep.rawY < stageTopY + 14
          ? clamp((ep.rawY - (stageTopY - 12)) / 26)
          : 1;
      return { ...ep, visAlpha: offFade };
    })
    .filter((ep) => ep.visAlpha > 0.02)
    .sort((a, b) => a.rawY - b.rawY);

  const minPillDist = 40;
  for (let i = 1; i < visibleEps.length; i++) {
    if (visibleEps[i].y - visibleEps[i - 1].y < minPillDist) {
      visibleEps[i].y = visibleEps[i - 1].y + minPillDist;
    }
  }
  const maxPillY = stageBotY - 24;
  if (visibleEps.length && visibleEps[visibleEps.length - 1].y > maxPillY) {
    const shift = visibleEps[visibleEps.length - 1].y - maxPillY;
    for (let i = visibleEps.length - 1; i >= 0; i--) {
      visibleEps[i].y -= shift;
      if (i > 0 && visibleEps[i].y - visibleEps[i - 1].y < minPillDist) {
        visibleEps[i - 1].y = visibleEps[i].y - minPillDist;
      }
    }
  }

  const pillW = 166;
  const pillH = 34;
  const pillX = clamp(toX(maxDrawn) + 18, plotL + 72, width - 86 - pillW);

  for (const ep of visibleEps) {
    // 若端點位於下半部照片卡後方，適度降低標籤亮度避免與照片文字重疊干擾
    const behindCard = lowerCardAlpha > 0.35 && ep.y > lowerCardTopY - 6;
    const finalA = ep.visAlpha * (behindCard ? 0.24 : 1.0);
    if (finalA <= 0.02) continue;

    const ptsInt = Math.round(ep.ptsVal);
    const gapInt = Math.round(ep.gap);
    const isP1 = gapInt >= 0;

    ctx.save();
    ctx.globalAlpha *= finalA;

    // 細導引線連接發光頭端與膠囊
    ctx.beginPath();
    ctx.moveTo(ep.x + 8, ep.rawY);
    ctx.lineTo(pillX, ep.y);
    ctx.strokeStyle = withAlpha(ep.d.color, 0.58);
    ctx.lineWidth = 1.6;
    ctx.stroke();

    roundRectPath(ctx, pillX, ep.y - pillH / 2, pillW, pillH, 9);
    ctx.fillStyle = 'rgba(11, 13, 19, 0.92)';
    ctx.fill();
    ctx.strokeStyle = isP1 ? ep.d.color : withAlpha(ep.d.color, 0.85);
    ctx.lineWidth = isP1 ? 2.4 : 1.9;
    ctx.stroke();

    // 左側：代碼 + 真實累計總分
    ctx.font = `800 18px ${FONT_FAMILIES.mono}`;
    ctx.fillStyle = ep.d.color;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(`${ep.key} ${ptsInt}`, pillX + 10, ep.y + 0.5);

    // 右側：P1 或落後分差
    ctx.font = `800 16px ${FONT_FAMILIES.mono}`;
    ctx.fillStyle = isP1 ? PALETTE.gold : gapInt <= -80 ? '#FF7B8E' : PALETTE.textMid;
    ctx.textAlign = 'right';
    ctx.fillText(isP1 ? 'P1' : `${gapInt}`, pillX + pillW - 10, ep.y + 0.5);

    ctx.restore();
  }

  ctx.restore(); // end clip
  ctx.restore();
}

/**
 * 繪製中下方大型事件聚焦卡（半透明暗黑玻璃卡片，讓滿版 10 分刻線與走勢曲線隱約透出於後方）
 * 嚴格落在 y = 876..1512（高 636px），絕對保留底部字幕安全區！
 */
export function drawEventSpotlightCard(ctx, x, y, w, h, {
  theme,
  imageAsset = null,
  layout = 'hero-photo', // 'hero-photo' | 'zandvoort-split' | 'telemetry-only'
  badge = '',
  badgeColor = PALETTE.f1Red,
  accentColor = DRIVERS.NOR.color,
  headline = '',
  body = '',
  statPills = [],
  progress = 1,
  revealProgress = 1,
  kenBurns = { zoomFrom: 1.0, zoomTo: 1.07, panX: 0, panY: 0 },
  fxMode = 'none', // 'none' | 'clash' | 'baku-wall' | 'speed-surge' | 'vegas-dsq' | 'qatar-sc'
  stampText = '',
  stampProgress = 0,
  alpha = 1,
} = {}) {
  const rev = clamp(revealProgress);
  if (alpha <= 0.01 || rev <= 0.01) return;

  ctx.save();
  ctx.globalAlpha *= clamp(alpha) * ease.outCubic(clamp(rev * 1.4));
  const slideY = (1 - ease.outExpo(rev)) * 36;
  ctx.translate(0, slideY);

  // 外層半透明暗黑玻璃卡片（後方 10 分刻線與追擊紅牛光束微微透出）
  roundRectPath(ctx, x, y, w, h, 24);
  ctx.fillStyle = PALETTE.panelGlass;
  ctx.fill();
  ctx.strokeStyle = fxMode === 'vegas-dsq'
    ? withAlpha(PALETTE.f1Red, 0.88)
    : withAlpha(accentColor, 0.62);
  ctx.lineWidth = fxMode === 'vegas-dsq' ? 3 : 2.2;
  ctx.stroke();

  // 頂部玻璃微反光高光細線
  const glossG = ctx.createLinearGradient(x + 24, y + 1, x + w - 24, y + 1);
  glossG.addColorStop(0, 'rgba(255,255,255,0)');
  glossG.addColorStop(0.5, 'rgba(255,255,255,0.22)');
  glossG.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = glossG;
  ctx.fillRect(x + 24, y + 1, w - 48, 2);

  const pad = 20;
  const innerX = x + pad;
  const innerW = w - pad * 2;
  let textStartY = y + pad;

  if (layout === 'hero-photo' && imageAsset?.img) {
    const imgH = Math.round(h * 0.562); // 於 h=636 時約 357px，電影寬銀幕比例不擁擠
    drawImageFrame(ctx, imageAsset, innerX, y + pad, innerW, imgH, {
      theme,
      frameStyle: 'cinema',
      radius: 16,
      fit: 'cover',
      progress,
      reveal: 'zoom',
      revealProgress: rev,
      kenBurns,
      badge,
      caption: '',
      credit: '',
      borderColor: fxMode === 'vegas-dsq' ? withAlpha(PALETTE.f1Red, 0.85) : withAlpha(accentColor, 0.52),
      scrim: false,
      tint: fxMode === 'vegas-dsq'
        ? { color: '#450A0A', alpha: 0.22 * clamp(stampProgress * 1.4) }
        : fxMode === 'baku-wall'
          ? { color: '#1F1215', alpha: 0.14 }
          : null,
    });

    // 專屬事件特效疊層（於圖片畫框範圍內）
    ctx.save();
    roundRectPath(ctx, innerX, y + pad, innerW, imgH, 16);
    ctx.clip();

    // 1. FIA 技術違規掃描線＋巨型 DOUBLE DSQ 印章重砸！
    if (fxMode === 'vegas-dsq' && stampProgress > 0.01) {
      const scanY = y + pad + ((progress * 1.9) % 1) * imgH;
      const sg = ctx.createLinearGradient(0, scanY - 30, 0, scanY + 30);
      sg.addColorStop(0, 'rgba(225, 6, 0, 0)');
      sg.addColorStop(0.5, 'rgba(255, 45, 45, 0.65)');
      sg.addColorStop(1, 'rgba(225, 6, 0, 0)');
      ctx.fillStyle = sg;
      ctx.fillRect(innerX, scanY - 30, innerW, 60);

      roundRectPath(ctx, innerX + innerW - 266, y + pad + 16, 250, 36, 8);
      ctx.fillStyle = 'rgba(225, 6, 0, 0.92)';
      ctx.fill();
      ctx.font = `800 18px ${FONT_FAMILIES.mono}`;
      ctx.fillStyle = '#FFFFFF';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('PLANK WEAR < 9.00mm', innerX + innerW - 141, y + pad + 34);

      const sp = ease.outBack(clamp(stampProgress));
      ctx.save();
      ctx.translate(innerX + innerW / 2, y + pad + imgH * 0.52);
      ctx.rotate(-0.12);
      const scale = lerp(2.05, 1.0, clamp(sp));
      ctx.scale(scale, scale);
      ctx.globalAlpha *= clamp(stampProgress * 2.2);

      const sw = 440;
      const sh = 104;
      roundRectPath(ctx, -sw / 2, -sh / 2, sw, sh, 14);
      ctx.fillStyle = 'rgba(153, 27, 27, 0.88)';
      ctx.fill();
      ctx.strokeStyle = '#FF4D4F';
      ctx.lineWidth = 6;
      ctx.stroke();

      ctx.font = `900 54px ${FONT_FAMILIES.mono}`;
      ctx.fillStyle = '#FFFFFF';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(stampText || 'DOUBLE DSQ', 0, 2);
      ctx.restore();
    }

    // 2. 碰撞衝擊閃光與紅旗標記（加拿大／巴庫）
    if ((fxMode === 'clash' || fxMode === 'baku-wall') && progress < 0.25) {
      const fl = Math.pow(1 - progress / 0.25, 2);
      ctx.fillStyle = withAlpha('#FF4D4F', fl * 0.34);
      ctx.fillRect(innerX, y + pad, innerW, imgH);
    }
    if (fxMode === 'baku-wall') {
      roundRectPath(ctx, innerX + innerW - 220, y + pad + 16, 204, 36, 8);
      ctx.fillStyle = 'rgba(225, 6, 0, 0.90)';
      ctx.fill();
      ctx.font = `800 18px ${FONT_FAMILIES.mono}`;
      ctx.fillStyle = '#FFFFFF';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('LAP 1 · WALL DNF', innerX + innerW - 118, y + pad + 34);
    }

    // 3. 巴西維修區狂飆動感斜線光暈
    if (fxMode === 'speed-surge') {
      const surgeG = ctx.createLinearGradient(innerX, y + pad, innerX + innerW, y + pad + imgH);
      surgeG.addColorStop(0, withAlpha(DRIVERS.VER.color, 0.16));
      surgeG.addColorStop(0.5, 'rgba(0,0,0,0)');
      surgeG.addColorStop(1, withAlpha(PALETTE.f1Red, 0.18));
      ctx.fillStyle = surgeG;
      ctx.fillRect(innerX, y + pad, innerW, imgH);

      roundRectPath(ctx, innerX + innerW - 266, y + pad + 16, 250, 36, 8);
      ctx.fillStyle = 'rgba(37, 99, 235, 0.92)';
      ctx.fill();
      ctx.font = `800 18px ${FONT_FAMILIES.mono}`;
      ctx.fillStyle = '#FFFFFF';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('PIT LANE → P3 PODIUM', innerX + innerW - 141, y + pad + 34);
    }
    ctx.restore();

    textStartY = y + pad + imgH + 18;
  } else if (layout === 'zandvoort-split' && imageAsset?.img) {
    // 荷蘭站專屬雙欄設計：左 408×294 檔案轉播框（不將 242px 圖過度放大，保持銳利！）＋右 440×294「-104 絕壁儀表」
    const splitH = 294;
    const leftW = 408;
    const rightW = innerW - leftW - 20;
    const rightX = innerX + leftW + 20;

    drawImageFrame(ctx, imageAsset, innerX, y + pad, leftW, splitH, {
      theme,
      frameStyle: 'cinema',
      radius: 16,
      fit: 'cover',
      progress,
      reveal: 'fade',
      revealProgress: rev,
      kenBurns: { zoomFrom: 1.0, zoomTo: 1.05, panX: 0, panY: 0 },
      badge: 'LAP 65 · OIL LEAK DNF',
      caption: '',
      credit: '',
      borderColor: withAlpha(DRIVERS.NOR.color, 0.72),
      scrim: false,
      tint: { color: '#14110E', alpha: 0.14 },
    });

    // 右側：-104 分絕壁巨型數據儀表卡片
    roundRectPath(ctx, rightX, y + pad, rightW, splitH, 16);
    const ag = ctx.createLinearGradient(rightX, y + pad, rightX, y + pad + splitH);
    ag.addColorStop(0, 'rgba(30, 14, 20, 0.90)');
    ag.addColorStop(1, 'rgba(72, 12, 24, 0.88)');
    ctx.fillStyle = ag;
    ctx.fill();
    ctx.strokeStyle = withAlpha(PALETTE.danger, 0.75);
    ctx.lineWidth = 2.5;
    ctx.stroke();

    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    ctx.font = `800 20px ${FONT_FAMILIES.mono}`;
    ctx.fillStyle = '#FDA4AF';
    ctx.fillText('VERSTAPPEN DEFICIT', rightX + rightW / 2, y + pad + 22);

    const dropAnim = Math.round(lerp(-97, -104, ease.outExpo(clamp(progress * 2.4))));
    ctx.font = `900 100px ${FONT_FAMILIES.mono}`;
    ctx.fillStyle = '#FF4D6D';
    ctx.fillText(`${dropAnim}`, rightX + rightW / 2, y + pad + 56);

    ctx.font = `700 23px ${FONT_FAMILIES.sans}`;
    ctx.fillStyle = PALETTE.textHi;
    ctx.fillText('落後榜首高達 104 分', rightX + rightW / 2, y + pad + 176);

    roundRectPath(ctx, rightX + 18, y + pad + 222, rightW - 36, 50, 10);
    ctx.fillStyle = 'rgba(0, 0, 0, 0.38)';
    ctx.fill();
    ctx.font = `700 20px ${FONT_FAMILIES.mono}`;
    ctx.fillStyle = DRIVERS.PIA.color;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText('PIA 309 大滿貫', rightX + 32, y + pad + 247);
    ctx.fillStyle = DRIVERS.NOR.color;
    ctx.textAlign = 'right';
    ctx.fillText('NOR -34', rightX + rightW - 32, y + pad + 247);

    textStartY = y + pad + splitH + 22;
  } else {
    // 純 Telemetry 事件解說卡（無照片時用於卡達策略失誤、開季快節奏轉折等）
    if (badge) {
      ctx.font = `800 20px ${FONT_FAMILIES.mono}`;
      const bw = ctx.measureText(badge).width + 32;
      roundRectPath(ctx, innerX, textStartY, bw, 36, 10);
      ctx.fillStyle = withAlpha(badgeColor, 0.22);
      ctx.fill();
      ctx.strokeStyle = withAlpha(badgeColor, 0.72);
      ctx.lineWidth = 1.8;
      ctx.stroke();
      ctx.fillStyle = badgeColor;
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.fillText(badge, innerX + 16, textStartY + 18);
      textStartY += 50;
    }
  }

  // 事件大標
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.font = `900 33px ${FONT_FAMILIES.sans}`;
  ctx.fillStyle = PALETTE.textHi;
  ctx.fillText(headline, innerX, textStartY);

  // 精簡解說文案（支援 **高亮**，嚴格使用 fontSize / fontWeight / lineHeight 倍率）
  const bodyY = textStartY + 45;
  drawWrappedText(ctx, body, innerX, bodyY, innerW, {
    fontSize: 24,
    fontWeight: 500,
    fontFamily: FONT_FAMILIES.sans,
    lineHeight: 1.44,
    color: PALETTE.textMid,
    highlightColor: accentColor,
  });

  // 底部 Telemetry 關鍵數據膠囊列
  if (statPills.length) {
    const pillH = 48;
    const pillY = y + h - pad - pillH;
    const pGap = 14;
    const pW = (innerW - pGap * (statPills.length - 1)) / statPills.length;
    statPills.forEach((sp, i) => {
      const px = innerX + i * (pW + pGap);
      roundRectPath(ctx, px, pillY, pW, pillH, 12);
      ctx.fillStyle = withAlpha(sp.color || accentColor, 0.16);
      ctx.fill();
      ctx.strokeStyle = withAlpha(sp.color || accentColor, 0.58);
      ctx.lineWidth = 1.8;
      ctx.stroke();

      ctx.font = `800 21px ${FONT_FAMILIES.mono}`;
      ctx.fillStyle = sp.color || PALETTE.textHi;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(sp.text, px + pW / 2, pillY + pillH / 2);
    });
  }

  ctx.restore();
}

/**
 * 繪製 Act 8：阿布達比最終戰前形勢簡報（滿版 380–420 氛圍刻線＋三強奪冠條件矩陣＋Verstappen 桿位警訊）
 * 嚴格落在 y = 120..1512
 */
export function drawAbuDhabiBriefingBoard(ctx, safe, localT, { theme, trioAsset, width = 1080 } = {}) {
  const x = safe.x;
  const w = safe.width;

  ctx.save();

  // 背景延續 10 分高度刻線（370–420 淡淡透出於玻璃卡片後方，貫通全片視覺語言）
  ctx.save();
  const base400Y = 740;
  const stepPx = 148;
  for (let p = 360; p <= 430; p += 10) {
    const gy = base400Y - ((p - 400) / 10) * stepPx;
    if (gy < 100 || gy > 1525) continue;
    const is400 = p === 400;
    ctx.beginPath();
    ctx.moveTo(0, gy);
    ctx.lineTo(width, gy);
    ctx.strokeStyle = is400 ? 'rgba(245, 196, 81, 0.22)' : 'rgba(255, 255, 255, 0.048)';
    ctx.lineWidth = is400 ? 1.8 : 1;
    ctx.stroke();
    ctx.font = is400 ? `800 17px ${FONT_FAMILIES.mono}` : `600 15px ${FONT_FAMILIES.mono}`;
    ctx.fillStyle = is400 ? 'rgba(245, 196, 81, 0.55)' : 'rgba(203, 213, 225, 0.34)';
    ctx.textAlign = 'right';
    ctx.textBaseline = 'middle';
    ctx.fillText(`${p}`, 74, gy);
  }
  ctx.restore();

  // 頂部標題橫幅
  const headP = ease.outExpo(clamp(localT / 0.6));
  ctx.save();
  ctx.globalAlpha = headP;
  roundRectPath(ctx, x, 124, 360, 40, 10);
  ctx.fillStyle = 'rgba(225, 6, 0, 0.24)';
  ctx.fill();
  ctx.strokeStyle = withAlpha(PALETTE.f1Red, 0.78);
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.font = `800 21px ${FONT_FAMILIES.mono}`;
  ctx.fillStyle = '#FF6B6B';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('FINAL ROUND 24 · ABU DHABI', x + 180, 144);

  ctx.font = `900 46px ${FONT_FAMILIES.sans}`;
  ctx.fillStyle = PALETTE.textHi;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.fillText('15 年來首度三強終戰決冠', x, 178);

  ctx.font = `600 25px ${FONT_FAMILIES.sans}`;
  ctx.fillStyle = PALETTE.textMid;
  ctx.fillText('自 2010 年以來頭一遭：三人站上亞斯碼頭最終決戰起跑線', x, 238);
  ctx.restore();

  // 中上：阿布達比三強並駕齊驅高解析大畫框（y = 288..664）
  if (trioAsset?.img) {
    drawImageFrame(ctx, trioAsset, x, 288, w, 376, {
      theme,
      frameStyle: 'cinema',
      radius: 20,
      fit: 'cover',
      focalX: 0.5,
      focalY: 0.48,
      progress: clamp(localT / 14.5),
      reveal: 'zoom',
      revealProgress: clamp(localT / 0.9),
      kenBurns: { zoomFrom: 1.0, zoomTo: 1.08, panX: 0, panY: 0 },
      badge: 'YAS MARINA · 58 LAPS TO GLORY',
      caption: '',
      credit: '',
      borderColor: withAlpha(PALETTE.gold, 0.65),
      scrim: false,
    });
  }

  // 中下：三強生死奪冠條件矩陣卡片（y = 690..1260）
  const scenarios = [
    {
      code: 'NOR',
      pts: '408',
      gap: '領先 +12',
      tag: '最有利',
      cond: '只要登上**頒獎台（前 3 名）**，無論對手成績直接封王！',
      sub: '第 4 名以下才需看 Verstappen 臉色',
    },
    {
      code: 'VER',
      pts: '396',
      gap: '-12 分',
      tag: '全力強攻',
      cond: '必須**奪下分站冠軍**，並寄望 Norris **跌出前三（P4 以下）**',
      sub: '從 -104 追到只剩一步，衝擊五連霸！',
    },
    {
      code: 'PIA',
      pts: '392',
      gap: '-16 分',
      tag: '背水一戰',
      cond: '必須**奪冠**且 Norris **P6 以下**（或 P2 且雙對手皆失常）',
      sub: '曾領跑 15 站，保留最後一線奇蹟',
    },
  ];

  scenarios.forEach((sc, i) => {
    const p = stagger(localT - 1.2, i, 0.45, 0.65, ease.outExpo);
    if (p <= 0.01) return;
    const d = DRIVERS[sc.code];
    const cy = 690 + i * 192 + (1 - p) * 26;
    const ch = 172;

    ctx.save();
    ctx.globalAlpha = clamp(p * 1.4);
    roundRectPath(ctx, x, cy, w, ch, 18);
    ctx.fillStyle = PALETTE.panelGlass;
    ctx.fill();
    ctx.strokeStyle = withAlpha(d.color, 0.72);
    ctx.lineWidth = 2.2;
    ctx.stroke();

    // 左側車手積分方塊
    roundRectPath(ctx, x + 14, cy + 14, 198, ch - 28, 12);
    ctx.fillStyle = withAlpha(d.color, 0.14);
    ctx.fill();

    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    ctx.font = `900 30px ${FONT_FAMILIES.display}`;
    ctx.fillStyle = d.color;
    ctx.fillText(`#${d.num} ${d.code}`, x + 113, cy + 26);

    ctx.font = `900 44px ${FONT_FAMILIES.mono}`;
    ctx.fillStyle = PALETTE.textHi;
    ctx.fillText(sc.pts, x + 113, cy + 64);

    ctx.font = `800 20px ${FONT_FAMILIES.mono}`;
    ctx.fillStyle = i === 0 ? PALETTE.gold : '#FCA5A5';
    ctx.fillText(sc.gap, x + 113, cy + 120);

    // 右側奪冠條件說明
    const rx = x + 234;
    const rw = w - 252;
    ctx.textAlign = 'left';
    drawWrappedText(ctx, sc.cond, rx, cy + 22, rw, {
      fontSize: 26,
      fontWeight: 700,
      fontFamily: FONT_FAMILIES.sans,
      lineHeight: 1.44,
      color: PALETTE.textHi,
      highlightColor: d.color,
    });

    ctx.font = `500 22px ${FONT_FAMILIES.sans}`;
    ctx.fillStyle = PALETTE.textMute;
    ctx.fillText(sc.sub, rx, cy + 124);
    ctx.restore();
  });

  // 底部壓迫警訊：排位賽 Verstappen 強奪桿位（於 localT >= 6.8s 隨定音鼓滾奏震撼彈出！）
  const poleP = ease.outBack(clamp((localT - 6.8) / 0.65));
  if (poleP > 0.01) {
    const py = 1286 + (1 - clamp(poleP)) * 30;
    const ph = 216;
    const pulse = 0.72 + 0.28 * Math.sin(localT * 8);
    ctx.save();
    ctx.globalAlpha = clamp(poleP * 1.5);
    roundRectPath(ctx, x, py, w, ph, 20);
    const pg = ctx.createLinearGradient(x, py, x + w, py + ph);
    pg.addColorStop(0, 'rgba(18, 28, 52, 0.90)');
    pg.addColorStop(1, 'rgba(92, 14, 24, 0.88)');
    ctx.fillStyle = pg;
    ctx.fill();
    ctx.strokeStyle = withAlpha(PALETTE.f1Red, 0.65 + 0.35 * pulse);
    ctx.lineWidth = 3;
    ctx.stroke();

    roundRectPath(ctx, x + 22, py + 24, 336, 40, 8);
    ctx.fillStyle = PALETTE.f1Red;
    ctx.fill();
    ctx.font = `900 20px ${FONT_FAMILIES.mono}`;
    ctx.fillStyle = '#FFFFFF';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('QUALIFYING · POLE POSITION', x + 190, py + 44);

    ctx.font = `900 38px ${FONT_FAMILIES.mono}`;
    ctx.fillStyle = DRIVERS.VER.color;
    ctx.textAlign = 'right';
    ctx.fillText('VER 1:22.207', x + w - 26, py + 44);

    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    drawWrappedText(
      ctx,
      'Verstappen 強勢搶下阿布達比桿位！此地**自 2015 年起連 10 屆桿位全勝**——排位第 2 的 Norris 承受極限重壓！',
      x + 24,
      py + 88,
      w - 48,
      {
        fontSize: 27,
        fontWeight: 700,
        fontFamily: FONT_FAMILIES.sans,
        lineHeight: 1.48,
        color: PALETTE.textHi,
        highlightColor: PALETTE.gold,
      }
    );
    ctx.restore();
  }

  ctx.restore();
}

/**
 * 繪製 Act 9：阿布達比 58 圈決戰實況＋即時攀越 420 分線背景圖（0..6.4s）→ 方格旗橫掃與 2 分加冕終局（6.4..14.4s）
 * 嚴格落在 y = 118..1512
 */
export function drawAbuDhabiRaceAndCrown(ctx, width, height, safe, localT, { theme, trioAsset, standings = [] } = {}) {
  const x = safe.x;
  const w = safe.width;
  const crownAt = 6.4;

  // Phase 1: 58 圈生死戰進程（localT < 6.4s）
  if (localT < crownAt + 0.45) {
    const phaseAlpha = localT > crownAt ? 1 - clamp((localT - crownAt) / 0.45) : 1;
    ctx.save();
    ctx.globalAlpha = phaseAlpha;

    // 1. 全幅即時終戰總分背景圖（看著三強從 408/396/392 同步飆破 410 與 420 分刻線，最終 NOR 423 vs VER 421 僅差 2 分！）
    const pRace = ease.inOutCubic(clamp((localT - 0.25) / 5.4));
    const rLive = lerp(23.0, 24.0, pRace);
    const liveNor = lerp(408, 423, pRace);

    if (standings.length >= 24) {
      drawDynamicPointsBackdrop(ctx, width, height, standings, {
        roundFloat: rLive,
        viewTopPts: liveNor + 7.5,
        pxPerPt: 8.6,
        xMinRound: 20.5,
        xMaxRound: 24.3,
        stageTopY: 222,
        stageBotY: 1524,
        upperTopY: 266,
        lowerCardTopY: 574,
        lowerCardAlpha: 1,
        leaderCode: 'NOR',
        leaderPts: liveNor,
        milestoneRounds: [
          { round: 22, label: 'LAS DSQ', color: PALETTE.f1Red },
          { round: 23, label: 'QAT -12', color: DRIVERS.VER.color },
          { round: 24, label: 'ABU +2 分封王!', color: PALETTE.gold },
        ],
      });
    }

    // 2. 頂部即時圈數條（y = 118..212）
    const lapNow = Math.min(58, Math.max(1, Math.round(lerp(1, 58, ease.inOutCubic(clamp(localT / 5.8))))));
    roundRectPath(ctx, x, 118, w, 92, 18);
    ctx.fillStyle = PALETTE.panelStrong;
    ctx.fill();
    ctx.strokeStyle = withAlpha(PALETTE.gold, 0.65);
    ctx.lineWidth = 2.2;
    ctx.stroke();

    ctx.font = `900 24px ${FONT_FAMILIES.mono}`;
    ctx.fillStyle = PALETTE.f1Red;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText('● LIVE DECIDER · ABU DHABI GP', x + 24, 148);

    ctx.font = `900 32px ${FONT_FAMILIES.mono}`;
    ctx.fillStyle = PALETTE.gold;
    ctx.textAlign = 'right';
    ctx.fillText(`LAP ${String(lapNow).padStart(2, '0')} / 58`, x + w - 24, 148);

    roundRectPath(ctx, x + 24, 176, w - 48, 14, 7);
    ctx.fillStyle = 'rgba(255,255,255,0.12)';
    ctx.fill();
    roundRectPath(ctx, x + 24, 176, (w - 48) * (lapNow / 58), 14, 7);
    const barG = ctx.createLinearGradient(x + 24, 0, x + w - 24, 0);
    barG.addColorStop(0, DRIVERS.VER.color);
    barG.addColorStop(1, PALETTE.gold);
    ctx.fillStyle = barG;
    ctx.fill();

    // 3. 三大決戰時刻半透明玻璃時間軸卡片（y = 574..1496，下方 390/380/370 刻線淡淡透出）
    const beats = [
      {
        at: 0.25,
        lap: 'LAP 01',
        title: '起跑變陣：Norris 滑落至懸崖邊緣 P3！',
        desc: 'Verstappen 守住領先，Piastri 強硬超車搶下 P2——Norris 只要再掉 **1 個名次**，冠軍立刻拱手讓人！',
        color: DRIVERS.PIA.color,
      },
      {
        at: 2.05,
        lap: 'LAP 17–23',
        title: '窒息突圍：與紅牛角田裕毅輪對輪激戰！',
        desc: 'Norris 進站後殺穿中游車陣，第 23 圈強行超車遭**角田多次變線防守**（角田受罰 5 秒），驚險過關！',
        color: PALETTE.f1Red,
      },
      {
        at: 3.95,
        lap: 'LAP 40–58',
        title: '死守硬胎扛住 Leclerc，衝線僅差 2 分！',
        desc: 'Verstappen 奪下賽季第 **8 勝**（收官 3 連勝）、Piastri 居亞軍——Norris 穩住關鍵 **P3 頒獎台**，鎖定生涯首冠！',
        color: DRIVERS.NOR.color,
      },
    ];

    beats.forEach((bt, i) => {
      const bp = ease.outExpo(clamp((localT - bt.at) / 0.65));
      if (bp <= 0.01) return;
      const by = 574 + i * 308 + (1 - bp) * 32;
      const bh = 282;

      ctx.save();
      ctx.globalAlpha *= bp;
      roundRectPath(ctx, x, by, w, bh, 20);
      ctx.fillStyle = PALETTE.panelGlass;
      ctx.fill();
      ctx.strokeStyle = withAlpha(bt.color, 0.72);
      ctx.lineWidth = 2.4;
      ctx.stroke();

      // 圈數徽章
      roundRectPath(ctx, x + 24, by + 22, 168, 40, 10);
      ctx.fillStyle = withAlpha(bt.color, 0.2);
      ctx.fill();
      ctx.font = `900 22px ${FONT_FAMILIES.mono}`;
      ctx.fillStyle = bt.color;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(bt.lap, x + 108, by + 42);

      ctx.textAlign = 'left';
      ctx.textBaseline = 'top';
      ctx.font = `900 34px ${FONT_FAMILIES.sans}`;
      ctx.fillStyle = PALETTE.textHi;
      ctx.fillText(bt.title, x + 24, by + 80);

      drawWrappedText(ctx, bt.desc, x + 24, by + 138, w - 48, {
        fontSize: 26,
        fontWeight: 500,
        fontFamily: FONT_FAMILIES.sans,
        lineHeight: 1.48,
        color: PALETTE.textMid,
        highlightColor: bt.color,
      });
      ctx.restore();
    });
    ctx.restore();
  }

  // 方格旗高速對角線橫掃轉場（6.15s → 7.05s）
  if (localT >= 6.1 && localT <= 7.15) {
    const wp = invLerp(6.1, 7.15, localT);
    const sweepCenter = lerp(-width * 0.4, width * 1.45, ease.inOutCubic(wp));
    ctx.save();
    ctx.translate(sweepCenter, height / 2);
    ctx.rotate(-0.18);
    const cols = 6;
    const rowsN = 28;
    const cell = 76;
    const bw = cols * cell;
    const bh = rowsN * cell;
    for (let r = 0; r < rowsN; r++) {
      for (let c = 0; c < cols; c++) {
        ctx.fillStyle = (r + c) % 2 === 0 ? 'rgba(255,255,255,0.94)' : 'rgba(14,15,18,0.96)';
        ctx.fillRect(-bw / 2 + c * cell, -bh / 2 + r * cell, cell + 1, cell + 1);
      }
    }
    ctx.restore();
  }

  // Phase 2: 史詩加冕與最終積分定格（localT >= 6.55s）
  if (localT >= 6.55) {
    const ct = localT - 6.55;
    const revealP = ease.outExpo(clamp(ct / 0.8));
    ctx.save();
    ctx.globalAlpha = revealP;

    // 頂部冠軍桂冠眉標
    const tagW = 540;
    roundRectPath(ctx, safe.centerX - tagW / 2, 126, tagW, 46, 23);
    ctx.fillStyle = 'rgba(245, 196, 81, 0.18)';
    ctx.fill();
    ctx.strokeStyle = withAlpha(PALETTE.gold, 0.88);
    ctx.lineWidth = 2.5;
    ctx.stroke();
    ctx.font = `900 23px ${FONT_FAMILIES.mono}`;
    ctx.fillStyle = PALETTE.gold;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('2025 F1 WORLD DRIVERS\' CHAMPION', safe.centerX, 149);

    ctx.font = `900 72px ${FONT_FAMILIES.display}`;
    ctx.fillStyle = PALETTE.textHi;
    ctx.textBaseline = 'top';
    ctx.fillText('LANDO NORRIS', safe.centerX, 190);

    ctx.font = `700 30px ${FONT_FAMILIES.sans}`;
    ctx.fillStyle = DRIVERS.NOR.color;
    ctx.fillText('McLaren #4 · 生涯首冠 · 僅以 2 分之差寫下傳奇', safe.centerX, 276);

    // 中上：阿布達比三強榮耀畫框（y = 336..726）
    if (trioAsset?.img) {
      drawImageFrame(ctx, trioAsset, x, 336, w, 390, {
        theme,
        frameStyle: 'cinema',
        radius: 22,
        fit: 'cover',
        focalX: 0.48,
        focalY: 0.48,
        progress: clamp(ct / 7.8),
        reveal: 'zoom',
        revealProgress: clamp(ct / 0.85),
        kenBurns: { zoomFrom: 1.06, zoomTo: 1.0, panX: 0, panY: 0 },
        badge: 'ABU DHABI · 423 vs 421 vs 410',
        caption: '',
        credit: '',
        borderColor: withAlpha(PALETTE.gold, 0.85),
        scrim: false,
      });
    }

    // 中下：最終三強終局積分榜（y = 754..1224）
    const finals = [
      { pos: '1ST', code: 'NOR', pts: '423', meta: '7 勝 · 生涯首冠', gap: 'CHAMPION', crown: true },
      { pos: '2ND', code: 'VER', pts: '421', meta: '8 勝（全季最多）· -104 絕地狂追', gap: '-2 PTS', crown: false },
      { pos: '3RD', code: 'PIA', pts: '410', meta: '7 勝 · 連續領跑 15 站', gap: '-13 PTS', crown: false },
    ];
    finals.forEach((f, i) => {
      const fp = stagger(ct - 0.35, i, 0.25, 0.65, ease.outExpo);
      if (fp <= 0.01) return;
      const d = DRIVERS[f.code];
      const fy = 754 + i * 158 + (1 - fp) * 24;
      const fh = 140;

      ctx.save();
      ctx.globalAlpha *= fp;
      roundRectPath(ctx, x, fy, w, fh, 18);
      ctx.fillStyle = f.crown ? 'rgba(42, 31, 14, 0.94)' : PALETTE.panelStrong;
      ctx.fill();
      ctx.strokeStyle = f.crown ? PALETTE.gold : withAlpha(d.color, 0.65);
      ctx.lineWidth = f.crown ? 3.2 : 2;
      ctx.stroke();

      // 左側色條
      roundRectPath(ctx, x + 8, fy + 14, 8, fh - 28, 4);
      ctx.fillStyle = f.crown ? PALETTE.gold : d.color;
      ctx.fill();

      ctx.textAlign = 'left';
      ctx.textBaseline = 'top';
      ctx.font = `900 26px ${FONT_FAMILIES.mono}`;
      ctx.fillStyle = f.crown ? PALETTE.gold : PALETTE.textMute;
      ctx.fillText(f.pos, x + 32, fy + 22);

      ctx.font = `900 38px ${FONT_FAMILIES.display}`;
      ctx.fillStyle = PALETTE.textHi;
      ctx.fillText(d.name, x + 114, fy + 16);

      ctx.font = `600 24px ${FONT_FAMILIES.sans}`;
      ctx.fillStyle = PALETTE.textMid;
      ctx.fillText(f.meta, x + 32, fy + 82);

      ctx.textAlign = 'right';
      ctx.font = `900 50px ${FONT_FAMILIES.mono}`;
      ctx.fillStyle = f.crown ? PALETTE.gold : d.color;
      ctx.fillText(f.pts, x + w - 28, fy + 16);

      ctx.font = `800 21px ${FONT_FAMILIES.mono}`;
      ctx.fillStyle = f.crown ? '#FDE68A' : '#FCA5A5';
      ctx.fillText(f.gap, x + w - 28, fy + 84);
      ctx.restore();
    });

    // 終章史詩銘文卡（y = 1252..1504，穩穩高於字幕安全線！）
    const epP = ease.outCubic(clamp((ct - 1.6) / 0.8));
    if (epP > 0.01) {
      ctx.save();
      ctx.globalAlpha *= epP;
      roundRectPath(ctx, x, 1252, w, 244, 20);
      const eg = ctx.createLinearGradient(x, 1252, x + w, 1496);
      eg.addColorStop(0, 'rgba(28, 22, 16, 0.94)');
      eg.addColorStop(1, 'rgba(18, 20, 28, 0.94)');
      ctx.fillStyle = eg;
      ctx.fill();
      ctx.strokeStyle = withAlpha(PALETTE.gold, 0.65);
      ctx.lineWidth = 2.2;
      ctx.stroke();

      ctx.textAlign = 'center';
      ctx.textBaseline = 'top';
      ctx.font = `700 30px ${FONT_FAMILIES.sans}`;
      ctx.fillStyle = PALETTE.textMid;
      ctx.fillText('Verstappen 贏了最多勝（8 勝）', safe.centerX, 1288);
      ctx.fillText('Piastri 領跑了最久（15 站）', safe.centerX, 1336);

      ctx.font = `900 36px ${FONT_FAMILIES.sans}`;
      ctx.fillStyle = PALETTE.gold;
      ctx.fillText('但最後加冕的是 Lando Norris —— 僅憑 2 分！', safe.centerX, 1404);
      ctx.restore();
    }

    ctx.restore();
  }
}
