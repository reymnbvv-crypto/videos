/**
 * F1 2025 史詩三強爭冠戰 — 轉播級 Telemetry、上界分差圖與電影特效繪製模組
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
  panelBg: 'rgba(18, 19, 23, 0.88)',
  panelStrong: 'rgba(14, 15, 19, 0.94)',
  borderSubtle: 'rgba(255, 255, 255, 0.11)',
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

    // 圖表視角預告標籤（自然引導觀眾理解「榜首為上界 0」規則）
    const guideP = ease.outCubic(clamp((postOut - 1.35) / 0.65));
    if (guideP > 0.01) {
      ctx.save();
      ctx.globalAlpha = guideP;
      const gw = 760;
      const gx = safe.centerX - gw / 2;
      const gy = safe.y + 1020;
      roundRectPath(ctx, gx, gy, gw, 82, 18);
      ctx.fillStyle = 'rgba(245, 196, 81, 0.12)';
      ctx.fill();
      ctx.strokeStyle = withAlpha(PALETTE.gold, 0.5);
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.font = `700 26px ${FONT_FAMILIES.sans}`;
      ctx.fillStyle = PALETTE.gold;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('▲ 接下來以「榜首為 0 分上界」實時追蹤三強拉鋸', safe.centerX, gy + 41);
      ctx.restore();
    }
    ctx.restore();
  }

  ctx.restore();
}

/** 繪製頂部 F1 轉播級賽季進度與三強即時積分榜（嚴格佔用 y=126..298） */
export function drawTopSeasonHud(ctx, safe, sample, {
  alpha = 1,
  customTag = null,
  highlightCode = null,
  dsqAlert = false,
} = {}) {
  if (alpha <= 0.01) return;
  const x = safe.x;
  const y = 126;
  const w = safe.width;

  ctx.save();
  ctx.globalAlpha *= clamp(alpha);

  // Row 1: F1 2025 Badge + Current GP + 24-Round Progress Pips
  roundRectPath(ctx, x, y, 134, 38, 8);
  ctx.fillStyle = PALETTE.f1Red;
  ctx.fill();
  ctx.font = `900 22px ${FONT_FAMILIES.mono}`;
  ctx.fillStyle = '#FFFFFF';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('F1 2025', x + 67, y + 19);

  const gpText = customTag || `R${String(sample.round).padStart(2, '0')} · ${sample.gp}大獎賽 ${sample.code}`;
  ctx.font = `800 26px ${FONT_FAMILIES.sans}`;
  ctx.fillStyle = dsqAlert ? '#FF6B6B' : PALETTE.textHi;
  ctx.textAlign = 'left';
  ctx.fillText(gpText, x + 150, y + 20);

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
    roundRectPath(ctx, px, y + (isCur ? 9 : 13), Math.max(5, pipStep - 4), isCur ? 20 : 12, 3);
    ctx.fill();
  }

  // Row 2: 三強即時積分卡片（依當下分數排序 P1 / P2 / P3）
  const ordered = ['NOR', 'VER', 'PIA']
    .map((code) => ({ code, ...sample.drivers[code] }))
    .sort((a, b) => b.pts - a.pts || (a.code === 'VER' ? -1 : 1));

  const cardY = y + 50;
  const cardH = 120;
  const gap = 16;
  const cardW = (w - gap * 2) / 3;

  ordered.forEach((item, idx) => {
    const d = DRIVERS[item.code];
    const cx = x + idx * (cardW + gap);
    const isLeader = idx === 0;
    const isFocus = highlightCode === item.code;

    roundRectPath(ctx, cx, cardY, cardW, cardH, 16);
    ctx.fillStyle = isLeader ? 'rgba(28, 29, 36, 0.96)' : PALETTE.panelBg;
    ctx.fill();
    ctx.strokeStyle = isFocus
      ? d.color
      : isLeader
        ? withAlpha(d.color, 0.78)
        : PALETTE.borderSubtle;
    ctx.lineWidth = isFocus ? 3 : isLeader ? 2.5 : 1.5;
    ctx.stroke();

    // 左側車隊色條
    roundRectPath(ctx, cx + 6, cardY + 12, 7, cardH - 24, 4);
    ctx.fillStyle = d.color;
    ctx.fill();

    // 排名＋車手代碼
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.font = `800 20px ${FONT_FAMILIES.mono}`;
    ctx.fillStyle = isLeader ? PALETTE.gold : PALETTE.textMute;
    ctx.fillText(`P${idx + 1}`, cx + 24, cardY + 14);

    ctx.font = `900 32px ${FONT_FAMILIES.display}`;
    ctx.fillStyle = PALETTE.textHi;
    ctx.fillText(d.code, cx + 64, cardY + 10);

    // 總積分數字（先量測 40px 寬度再切換 18px 繪製 PTS，絕不重疊）
    const ptsInt = Math.round(item.pts);
    ctx.font = `800 40px ${FONT_FAMILIES.mono}`;
    ctx.fillStyle = d.color;
    const ptsW = ctx.measureText(`${ptsInt}`).width;
    ctx.fillText(`${ptsInt}`, cx + 24, cardY + 58);

    ctx.font = `600 18px ${FONT_FAMILIES.mono}`;
    ctx.fillStyle = PALETTE.textMute;
    ctx.fillText('PTS', cx + 32 + ptsW, cardY + 76);

    // 右側上界分差膠囊（LEADER 或 -XX）
    const gapVal = Math.round(item.gap);
    const pillTxt = isLeader ? '榜首 0' : `${gapVal}`;
    ctx.font = `800 22px ${FONT_FAMILIES.mono}`;
    const pillW = Math.max(76, ctx.measureText(pillTxt).width + 20);
    const pillX = cx + cardW - pillW - 14;
    const pillY = cardY + 14;
    roundRectPath(ctx, pillX, pillY, pillW, 34, 9);
    ctx.fillStyle = isLeader
      ? withAlpha(PALETTE.gold, 0.2)
      : gapVal <= -80
        ? 'rgba(244, 63, 94, 0.24)'
        : 'rgba(255, 255, 255, 0.08)';
    ctx.fill();
    ctx.fillStyle = isLeader
      ? PALETTE.gold
      : gapVal <= -80
        ? '#FF7B8E'
        : PALETTE.textHi;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(pillTxt, pillX + pillW / 2, pillY + 17);
  });

  ctx.restore();
}

/**
 * 繪製全片靈魂：以「積分榜第一為 0 上界」的相對分差動態折線圖
 * 上界固定為 0（當站榜首），挑戰者往下展開負分差，極大化拉開與反撲張力！
 */
export function drawLeaderCeilingChart(ctx, x, y, w, h, rows, {
  roundFloat = 1,
  minGapFloor = -112,
  maxVisibleRound = 24,
  minVisibleRound = 1,
  milestoneRounds = [],
  focusDriver = null,
  abyssHighlight = 0,
  vegasDsqEffect = 0, // 0=無, 0..0.5=顯示 DSQ 前虛線, 0.5..1=紅光掃過虛線崩潰
  alpha = 1,
} = {}) {
  if (alpha <= 0.01 || !rows?.length) return;
  ctx.save();
  ctx.globalAlpha *= clamp(alpha);

  // 圖表外框背板
  roundRectPath(ctx, x, y, w, h, 22);
  ctx.fillStyle = 'rgba(13, 15, 20, 0.90)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.12)';
  ctx.lineWidth = 2;
  ctx.stroke();

  const padL = 76;
  const padR = 128; // 預留右側動態浮動標籤空間，絕不超框
  const padT = 56;
  const padB = 46;
  const plotX = x + padL;
  const plotY = y + padT;
  const plotW = w - padL - padR;
  const plotH = h - padT - padB;

  const rSpan = Math.max(1, maxVisibleRound - minVisibleRound);
  const toX = (r) => plotX + ((r - minVisibleRound) / rSpan) * plotW;
  const toY = (gap) => {
    const norm = clamp(gap / minGapFloor, 0, 1.04); // 0 -> top, minGapFloor -> bottom
    return plotY + norm * plotH;
  };

  // 圖表頂部標題列
  ctx.font = `700 20px ${FONT_FAMILIES.mono}`;
  ctx.fillStyle = PALETTE.gold;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText('▲ 積分榜首上界 (0 PTS) · 挑戰者落後分差走勢', x + 22, y + 26);

  ctx.font = `600 18px ${FONT_FAMILIES.mono}`;
  ctx.fillStyle = PALETTE.textMute;
  ctx.textAlign = 'right';
  ctx.fillText(`R${minVisibleRound} → R${maxVisibleRound}`, x + w - 22, y + 26);

  // 深淵警示漸層（荷蘭站 -104 絕壁時在下方亮起暗紅深淵感）
  if (abyssHighlight > 0.01 && minGapFloor <= -80) {
    const abyssY = toY(-45);
    const ag = ctx.createLinearGradient(0, abyssY, 0, plotY + plotH);
    ag.addColorStop(0, 'rgba(225, 6, 0, 0)');
    ag.addColorStop(1, withAlpha(PALETTE.f1Red, 0.24 * abyssHighlight));
    ctx.fillStyle = ag;
    ctx.fillRect(plotX, abyssY, plotW, plotY + plotH - abyssY);
  }

  // 水平分差格線（依目前縱軸跨度智慧挑選刻度）
  const stepGap = minGapFloor <= -90 ? 20 : minGapFloor <= -50 ? 15 : 10;
  ctx.font = `600 19px ${FONT_FAMILIES.mono}`;
  ctx.textAlign = 'right';
  ctx.textBaseline = 'middle';
  for (let g = 0; g >= minGapFloor; g -= stepGap) {
    const gy = toY(g);
    ctx.beginPath();
    ctx.moveTo(plotX, gy);
    ctx.lineTo(plotX + plotW, gy);
    if (g === 0) {
      ctx.strokeStyle = withAlpha(PALETTE.gold, 0.72);
      ctx.lineWidth = 2.5;
    } else {
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.07)';
      ctx.lineWidth = 1.2;
      ctx.setLineDash([6, 6]);
    }
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = g === 0 ? PALETTE.gold : PALETTE.textMute;
    ctx.fillText(g === 0 ? '0' : `${g}`, plotX - 12, gy);
  }

  // 底部站次 X 軸刻度
  ctx.font = `600 18px ${FONT_FAMILIES.mono}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'top';
  const tickStep = rSpan > 16 ? 4 : rSpan > 10 ? 2 : 1;
  for (let r = minVisibleRound; r <= maxVisibleRound; r++) {
    const isEdge = r === minVisibleRound || r === maxVisibleRound;
    const isMajor = (r - 1) % tickStep === 0 || isEdge || r === 5 || r === 15 || r === 20 || r === 22 || r === 24;
    if (!isMajor) continue;
    const rx = toX(r);
    // 避免太靠近的標籤重疊
    if (!isEdge && r === maxVisibleRound - 1 && rSpan > 10) continue;
    ctx.fillStyle = r <= Math.floor(roundFloat + 0.05) ? PALETTE.textMid : 'rgba(255,255,255,0.28)';
    const rowObj = rows[r - 1];
    ctx.fillText(rSpan <= 10 && rowObj ? rowObj.code : `R${r}`, rx, plotY + plotH + 12);
  }

  // 上界領跑者色帶（清楚呈現 R1-R4 NOR → R5-R19 PIA → R20-R24 NOR 的王座易主！）
  const maxDrawn = clamp(roundFloat, minVisibleRound, maxVisibleRound);
  const segs = [
    { start: 1, end: 4.5, color: DRIVERS.NOR.color },
    { start: 4.5, end: 19.5, color: DRIVERS.PIA.color },
    { start: 19.5, end: 24, color: DRIVERS.NOR.color },
  ];
  for (const seg of segs) {
    const s0 = Math.max(minVisibleRound, seg.start);
    const s1 = Math.min(maxDrawn, seg.end);
    if (s1 <= s0) continue;
    ctx.fillStyle = withAlpha(seg.color, 0.24);
    ctx.fillRect(toX(s0), plotY - 8, toX(s1) - toX(s0), 8);
  }

  // 關鍵里程碑垂直標記線與防碰撞雙列膠囊
  const placedRows = [[], []];
  for (const ms of milestoneRounds) {
    if (ms.round < minVisibleRound || ms.round > maxDrawn + 0.02) continue;
    const mx = toX(ms.round);
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(mx, plotY);
    ctx.lineTo(mx, plotY + plotH);
    ctx.strokeStyle = withAlpha(ms.color || PALETTE.amber, 0.36);
    ctx.lineWidth = 1.6;
    ctx.setLineDash([5, 5]);
    ctx.stroke();
    ctx.setLineDash([]);

    // 底部小膠囊標記（自動偵測水平碰撞並錯開到第 2 列，絕不重疊也不擋 0 上界！）
    ctx.font = `800 16px ${FONT_FAMILIES.mono}`;
    const tw = ctx.measureText(ms.label).width + 14;
    const bx = clamp(mx - tw / 2, plotX + 4, plotX + plotW - tw - 4);
    let rowIdx = 0;
    if (placedRows[0].some(([l, r]) => bx < r + 6 && bx + tw > l - 6)) {
      rowIdx = 1;
    }
    placedRows[rowIdx].push([bx, bx + tw]);
    const by = plotY + plotH - 30 - rowIdx * 28;
    roundRectPath(ctx, bx, by, tw, 24, 6);
    ctx.fillStyle = 'rgba(13, 15, 20, 0.92)';
    ctx.fill();
    ctx.strokeStyle = withAlpha(ms.color || PALETTE.amber, 0.68);
    ctx.lineWidth = 1.4;
    ctx.stroke();
    ctx.fillStyle = ms.color || PALETTE.amber;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(ms.label, bx + tw / 2, by + 12);
    ctx.restore();
  }

  // 拉斯維加斯 DOUBLE DSQ 視覺殘影（先顯示原本完賽的 P2/P4 分數虛線，再遭 FIA 紅線蒸發！）
  if (vegasDsqEffect > 0.01 && maxDrawn >= 21.5 && minVisibleRound <= 22 && maxVisibleRound >= 22) {
    const x21 = toX(21);
    const x22 = toX(22);
    const ghostAlpha = vegasDsqEffect < 0.65
      ? ease.outCubic(clamp(vegasDsqEffect / 0.25)) * 0.85
      : (1 - clamp((vegasDsqEffect - 0.65) / 0.35)) * 0.85;
    if (ghostAlpha > 0.02) {
      ctx.save();
      ctx.globalAlpha *= ghostAlpha;
      ctx.setLineDash([6, 6]);
      ctx.lineWidth = 3.5;
      ctx.strokeStyle = withAlpha(DRIVERS.VER.color, 0.85);
      ctx.beginPath();
      ctx.moveTo(x21, toY(-49));
      ctx.lineTo(x22, toY(-42));
      ctx.stroke();
      ctx.setLineDash([]);
      // 向上紅線標出 DSQ 把 VER 從 -42 瞬間抬升到 -24
      ctx.strokeStyle = PALETTE.f1Red;
      ctx.lineWidth = 3.2;
      ctx.beginPath();
      ctx.moveTo(x22, toY(-42));
      ctx.lineTo(x22, toY(-24));
      ctx.stroke();

      const tagTxt = 'DSQ +18 差距腰斬!';
      ctx.font = `800 18px ${FONT_FAMILIES.mono}`;
      const tagW = ctx.measureText(tagTxt).width + 20;
      const tx = x22 - tagW - 14;
      const ty = toY(-56);
      roundRectPath(ctx, tx, ty - 15, tagW, 30, 8);
      ctx.fillStyle = 'rgba(24, 10, 14, 0.94)';
      ctx.fill();
      ctx.strokeStyle = withAlpha(PALETTE.f1Red, 0.85);
      ctx.lineWidth = 1.6;
      ctx.stroke();
      ctx.fillStyle = '#FF7B8E';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(tagTxt, tx + tagW / 2, ty);
      ctx.restore();
    }
  }

  // 建立三強曲線點陣（決定性逐站＋末段平滑插值）
  const driverKeys = ['PIA', 'NOR', 'VER'];
  const endPoints = [];

  for (const key of driverKeys) {
    const d = DRIVERS[key];
    const gapKey = `${key.toLowerCase()}_gap`;
    const pts = [];

    const firstIdx = Math.max(0, minVisibleRound - 1);
    const fullEnd = Math.min(rows.length, Math.floor(maxDrawn));
    for (let idx = firstIdx; idx < fullEnd; idx++) {
      const rNum = Number(rows[idx].round);
      pts.push({ x: toX(rNum), y: toY(Number(rows[idx][gapKey])), gap: Number(rows[idx][gapKey]) });
    }

    // 末段平滑小數插值（讓曲線如絲般前進）
    if (maxDrawn > fullEnd && fullEnd < rows.length && fullEnd >= 1) {
      const a = rows[fullEnd - 1];
      const b = rows[fullEnd];
      const frac = maxDrawn - fullEnd;
      const u = ease.inOutCubic(frac);
      const aPts = lerp(Number(a.nor_pts), Number(b.nor_pts), u);
      const bPts = lerp(Number(a.ver_pts), Number(b.ver_pts), u);
      const cPts = lerp(Number(a.pia_pts), Number(b.pia_pts), u);
      const topP = Math.max(aPts, bPts, cPts);
      const curP = key === 'NOR' ? aPts : key === 'VER' ? bPts : cPts;
      const gVal = curP - topP;
      pts.push({ x: toX(maxDrawn), y: toY(gVal), gap: gVal });
    }

    if (!pts.length) continue;
    const isDim = focusDriver && focusDriver !== key;
    const lineAlpha = isDim ? 0.34 : 1.0;

    // 繪製外發光暈＋核心折線
    ctx.save();
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    ctx.beginPath();
    pts.forEach((pt, idx) => {
      if (idx === 0) ctx.moveTo(pt.x, pt.y);
      else ctx.lineTo(pt.x, pt.y);
    });

    // 外光暈
    ctx.strokeStyle = withAlpha(d.color, 0.28 * lineAlpha);
    ctx.lineWidth = isDim ? 7 : 13;
    ctx.stroke();

    // 若是 VER 追擊，疊加一絲紅牛熾紅內光邊
    if (key === 'VER' && !isDim) {
      ctx.strokeStyle = withAlpha(d.edge, 0.45);
      ctx.lineWidth = 8;
      ctx.stroke();
    }

    // 核心銳利線條
    ctx.strokeStyle = withAlpha(d.color, lineAlpha);
    ctx.lineWidth = isDim ? 3.5 : 5.2;
    ctx.stroke();

    // 歷史站次小節點
    if (!isDim) {
      for (let i = 0; i < pts.length - 1; i++) {
        ctx.beginPath();
        ctx.arc(pts[i].x, pts[i].y, 3.6, 0, Math.PI * 2);
        ctx.fillStyle = d.color;
        ctx.fill();
      }
    }

    // 當前領先頭端發光點
    const tip = pts[pts.length - 1];
    ctx.beginPath();
    ctx.arc(tip.x, tip.y, isDim ? 6 : 11, 0, Math.PI * 2);
    ctx.fillStyle = withAlpha(d.color, 0.35 * lineAlpha);
    ctx.fill();

    ctx.beginPath();
    ctx.arc(tip.x, tip.y, isDim ? 4 : 6.5, 0, Math.PI * 2);
    ctx.fillStyle = '#FFFFFF';
    ctx.fill();
    ctx.strokeStyle = d.color;
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.restore();

    endPoints.push({ key, d, x: tip.x, y: tip.y, gap: tip.gap, isDim });
  }

  // 右側浮動標籤防碰撞排程（即使 NOR 0 與 PIA -1 或 VER -2 緊貼也絕不重疊！）
  endPoints.sort((a, b) => a.y - b.y);
  const minLabelDist = 38;
  for (let i = 1; i < endPoints.length; i++) {
    if (endPoints[i].y - endPoints[i - 1].y < minLabelDist) {
      endPoints[i].y = endPoints[i - 1].y + minLabelDist;
    }
  }
  // 若最底部超過 plot 下緣則整體微往上推回安全範圍
  const maxAllowedY = plotY + plotH - 12;
  if (endPoints.length && endPoints[endPoints.length - 1].y > maxAllowedY) {
    const shift = endPoints[endPoints.length - 1].y - maxAllowedY;
    for (let i = endPoints.length - 1; i >= 0; i--) {
      endPoints[i].y -= shift;
      if (i > 0 && endPoints[i].y - endPoints[i - 1].y < minLabelDist) {
        endPoints[i - 1].y = endPoints[i].y - minLabelDist;
      }
    }
  }

  // 繪製右側車手標籤膠囊
  const labelX = Math.min(plotX + plotW + 14, Math.max(toX(maxDrawn) + 16, plotX + plotW * 0.12));
  const clampedLabelX = Math.min(x + w - 122, labelX);
  for (const ep of endPoints) {
    const gapInt = Math.round(ep.gap);
    const txt = `${ep.key} ${gapInt === 0 ? '0' : gapInt}`;
    ctx.save();
    ctx.globalAlpha *= ep.isDim ? 0.55 : 1;
    // 細導引線連接端點與標籤
    ctx.beginPath();
    ctx.moveTo(ep.x + 8, toY(ep.gap));
    ctx.lineTo(clampedLabelX, ep.y);
    ctx.strokeStyle = withAlpha(ep.d.color, 0.55);
    ctx.lineWidth = 1.6;
    ctx.stroke();

    roundRectPath(ctx, clampedLabelX, ep.y - 16, 110, 32, 8);
    ctx.fillStyle = PALETTE.panelStrong;
    ctx.fill();
    ctx.strokeStyle = ep.d.color;
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.font = `800 18px ${FONT_FAMILIES.mono}`;
    ctx.fillStyle = ep.d.color;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(txt, clampedLabelX + 55, ep.y);
    ctx.restore();
  }

  ctx.restore();
}

/**
 * 繪製中下方大型事件聚焦卡（整合實景照片畫框＋專屬特效＋Telemetry 解說＋關鍵數據膠囊）
 * 嚴格落在 y = 852..1512，絕對保留底部字幕安全區！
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
  const slideY = (1 - ease.outExpo(rev)) * 32;
  ctx.translate(0, slideY);

  // 外層大卡片
  roundRectPath(ctx, x, y, w, h, 24);
  ctx.fillStyle = PALETTE.panelStrong;
  ctx.fill();
  ctx.strokeStyle = fxMode === 'vegas-dsq'
    ? withAlpha(PALETTE.f1Red, 0.85)
    : withAlpha(accentColor, 0.55);
  ctx.lineWidth = fxMode === 'vegas-dsq' ? 3 : 2;
  ctx.stroke();

  const pad = 22;
  const innerX = x + pad;
  const innerW = w - pad * 2;
  let textStartY = y + pad;

  if (layout === 'hero-photo' && imageAsset?.img) {
    const imgH = Math.round(h * 0.595); // 約 392px，呈現 864×392 電影寬銀幕比例，完整容納 16:9 / 3:2 賽車照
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
      borderColor: fxMode === 'vegas-dsq' ? withAlpha(PALETTE.f1Red, 0.85) : withAlpha(accentColor, 0.5),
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
      // 紅色水平掃描線（底板磨耗 < 9.00mm）
      const scanY = y + pad + ((progress * 1.9) % 1) * imgH;
      const sg = ctx.createLinearGradient(0, scanY - 30, 0, scanY + 30);
      sg.addColorStop(0, 'rgba(225, 6, 0, 0)');
      sg.addColorStop(0.5, 'rgba(255, 45, 45, 0.65)');
      sg.addColorStop(1, 'rgba(225, 6, 0, 0)');
      ctx.fillStyle = sg;
      ctx.fillRect(innerX, scanY - 30, innerW, 60);

      // FIA 規格警示小字
      roundRectPath(ctx, innerX + innerW - 266, y + pad + 16, 250, 36, 8);
      ctx.fillStyle = 'rgba(225, 6, 0, 0.92)';
      ctx.fill();
      ctx.font = `800 18px ${FONT_FAMILIES.mono}`;
      ctx.fillStyle = '#FFFFFF';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('PLANK WEAR < 9.00mm', innerX + innerW - 141, y + pad + 34);

      // 巨型 DOUBLE DSQ 印章砸落（彈性縮放，居中於畫框）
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

    textStartY = y + pad + imgH + 20;
  } else if (layout === 'zandvoort-split' && imageAsset?.img) {
    // 荷蘭站專屬雙欄設計：左 408×310 檔案轉播框（不將 242px 圖過度放大，保持銳利！）＋右 436×310「-104 絕壁儀表」
    const splitH = 310;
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
    ag.addColorStop(0, 'rgba(30, 14, 20, 0.96)');
    ag.addColorStop(1, 'rgba(72, 12, 24, 0.92)');
    ctx.fillStyle = ag;
    ctx.fill();
    ctx.strokeStyle = withAlpha(PALETTE.danger, 0.75);
    ctx.lineWidth = 2.5;
    ctx.stroke();

    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    ctx.font = `800 20px ${FONT_FAMILIES.mono}`;
    ctx.fillStyle = '#FDA4AF';
    ctx.fillText('VERSTAPPEN DEFICIT', rightX + rightW / 2, y + pad + 26);

    const dropAnim = Math.round(lerp(-97, -104, ease.outExpo(clamp(progress * 2.2))));
    ctx.font = `900 104px ${FONT_FAMILIES.mono}`;
    ctx.fillStyle = '#FF4D6D';
    ctx.fillText(`${dropAnim}`, rightX + rightW / 2, y + pad + 64);

    ctx.font = `700 24px ${FONT_FAMILIES.sans}`;
    ctx.fillStyle = PALETTE.textHi;
    ctx.fillText('落後榜首高達 104 分', rightX + rightW / 2, y + pad + 188);

    // 底部兩小條對比：PIA 309 大滿貫 vs NOR -34
    roundRectPath(ctx, rightX + 18, y + pad + 236, rightW - 36, 52, 10);
    ctx.fillStyle = 'rgba(0, 0, 0, 0.38)';
    ctx.fill();
    ctx.font = `700 21px ${FONT_FAMILIES.mono}`;
    ctx.fillStyle = DRIVERS.PIA.color;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText('PIA 309 大滿貫', rightX + 32, y + pad + 262);
    ctx.fillStyle = DRIVERS.NOR.color;
    ctx.textAlign = 'right';
    ctx.fillText('NOR -34', rightX + rightW - 32, y + pad + 262);

    textStartY = y + pad + splitH + 26;
  } else {
    // 純 Telemetry 事件解說卡（無照片時用於卡達策略失誤、開季快節奏轉折等）
    if (badge) {
      ctx.font = `800 20px ${FONT_FAMILIES.mono}`;
      const bw = ctx.measureText(badge).width + 32;
      roundRectPath(ctx, innerX, textStartY, bw, 38, 10);
      ctx.fillStyle = withAlpha(badgeColor, 0.22);
      ctx.fill();
      ctx.strokeStyle = withAlpha(badgeColor, 0.72);
      ctx.lineWidth = 1.8;
      ctx.stroke();
      ctx.fillStyle = badgeColor;
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.fillText(badge, innerX + 16, textStartY + 19);
      textStartY += 54;
    }
  }

  // 事件大標
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.font = `900 34px ${FONT_FAMILIES.sans}`;
  ctx.fillStyle = PALETTE.textHi;
  ctx.fillText(headline, innerX, textStartY);

  // 精簡解說文案（支援 **高亮**，嚴格使用 fontSize / fontWeight / lineHeight 倍率）
  const bodyY = textStartY + 48;
  drawWrappedText(ctx, body, innerX, bodyY, innerW, {
    fontSize: 25,
    fontWeight: 500,
    fontFamily: FONT_FAMILIES.sans,
    lineHeight: 1.46,
    color: PALETTE.textMid,
    highlightColor: accentColor,
  });

  // 底部 Telemetry 關鍵數據膠囊列
  if (statPills.length) {
    const pillH = 52;
    const pillY = y + h - pad - pillH;
    const pGap = 14;
    const pW = (innerW - pGap * (statPills.length - 1)) / statPills.length;
    statPills.forEach((sp, i) => {
      const px = innerX + i * (pW + pGap);
      roundRectPath(ctx, px, pillY, pW, pillH, 12);
      ctx.fillStyle = withAlpha(sp.color || accentColor, 0.14);
      ctx.fill();
      ctx.strokeStyle = withAlpha(sp.color || accentColor, 0.55);
      ctx.lineWidth = 1.8;
      ctx.stroke();

      ctx.font = `800 22px ${FONT_FAMILIES.mono}`;
      ctx.fillStyle = sp.color || PALETTE.textHi;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(sp.text, px + pW / 2, pillY + pillH / 2);
    });
  }

  ctx.restore();
}

/**
 * 繪製 Act 8：阿布達比最終戰前形勢簡報（三強奪冠條件矩陣＋Verstappen 桿位魔咒警訊）
 * 嚴格落在 y = 126..1512
 */
export function drawAbuDhabiBriefingBoard(ctx, safe, localT, { theme, trioAsset } = {}) {
  const x = safe.x;
  const w = safe.width;

  ctx.save();
  // 頂部標題橫幅
  const headP = ease.outExpo(clamp(localT / 0.6));
  ctx.save();
  ctx.globalAlpha = headP;
  roundRectPath(ctx, x, 126, 360, 40, 10);
  ctx.fillStyle = 'rgba(225, 6, 0, 0.24)';
  ctx.fill();
  ctx.strokeStyle = withAlpha(PALETTE.f1Red, 0.78);
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.font = `800 21px ${FONT_FAMILIES.mono}`;
  ctx.fillStyle = '#FF6B6B';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('FINAL ROUND 24 · ABU DHABI', x + 180, 146);

  ctx.font = `900 46px ${FONT_FAMILIES.sans}`;
  ctx.fillStyle = PALETTE.textHi;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.fillText('15 年來首度三強終戰決冠', x, 180);

  ctx.font = `600 25px ${FONT_FAMILIES.sans}`;
  ctx.fillStyle = PALETTE.textMid;
  ctx.fillText('自 2010 年以來頭一遭：三人站上亞斯碼頭最終決戰起跑線', x, 240);
  ctx.restore();

  // 中上：阿布達比三強並駕齊驅高解析大畫框（y = 290..666）
  if (trioAsset?.img) {
    drawImageFrame(ctx, trioAsset, x, 290, w, 376, {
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

  // 中下：三強生死奪冠條件矩陣卡片（y = 692..1262）
  const scenarios = [
    {
      code: 'NOR',
      pts: '408',
      gap: '榜首 0',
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
    const cy = 692 + i * 192 + (1 - p) * 26;
    const ch = 172;

    ctx.save();
    ctx.globalAlpha = clamp(p * 1.4);
    roundRectPath(ctx, x, cy, w, ch, 18);
    ctx.fillStyle = PALETTE.panelStrong;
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
    const py = 1288 + (1 - clamp(poleP)) * 30;
    const ph = 216;
    const pulse = 0.72 + 0.28 * Math.sin(localT * 8);
    ctx.save();
    ctx.globalAlpha = clamp(poleP * 1.5);
    roundRectPath(ctx, x, py, w, ph, 20);
    const pg = ctx.createLinearGradient(x, py, x + w, py + ph);
    pg.addColorStop(0, 'rgba(18, 28, 52, 0.96)');
    pg.addColorStop(1, 'rgba(92, 14, 24, 0.94)');
    ctx.fillStyle = pg;
    ctx.fill();
    ctx.strokeStyle = withAlpha(PALETTE.f1Red, 0.65 + 0.35 * pulse);
    ctx.lineWidth = 3;
    ctx.stroke();

    // 左側桿位標牌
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
 * 繪製 Act 9：阿布達比 58 圈決戰實況（0..6.4s）→ 方格旗橫掃與 2 分加冕終局（6.4..14.4s）
 * 嚴格落在 y = 126..1512
 */
export function drawAbuDhabiRaceAndCrown(ctx, width, height, safe, localT, { theme, trioAsset } = {}) {
  const x = safe.x;
  const w = safe.width;
  const crownAt = 6.4;

  // Phase 1: 58 圈生死戰進程（localT < 6.4s）
  if (localT < crownAt + 0.45) {
    const phaseAlpha = localT > crownAt ? 1 - clamp((localT - crownAt) / 0.45) : 1;
    ctx.save();
    ctx.globalAlpha = phaseAlpha;

    // 頂部即時圈數條
    const lapNow = Math.min(58, Math.max(1, Math.round(lerp(1, 58, ease.inOutCubic(clamp(localT / 5.8))))));
    roundRectPath(ctx, x, 126, w, 92, 18);
    ctx.fillStyle = PALETTE.panelStrong;
    ctx.fill();
    ctx.strokeStyle = withAlpha(PALETTE.gold, 0.6);
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.font = `900 24px ${FONT_FAMILIES.mono}`;
    ctx.fillStyle = PALETTE.f1Red;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText('● LIVE DECIDER · ABU DHABI GP', x + 24, 156);

    ctx.font = `900 32px ${FONT_FAMILIES.mono}`;
    ctx.fillStyle = PALETTE.gold;
    ctx.textAlign = 'right';
    ctx.fillText(`LAP ${String(lapNow).padStart(2, '0')} / 58`, x + w - 24, 156);

    // 圈數進度條
    roundRectPath(ctx, x + 24, 184, w - 48, 14, 7);
    ctx.fillStyle = 'rgba(255,255,255,0.12)';
    ctx.fill();
    roundRectPath(ctx, x + 24, 184, (w - 48) * (lapNow / 58), 14, 7);
    const barG = ctx.createLinearGradient(x + 24, 0, x + w - 24, 0);
    barG.addColorStop(0, DRIVERS.VER.color);
    barG.addColorStop(1, PALETTE.gold);
    ctx.fillStyle = barG;
    ctx.fill();

    // 即時上界分差張力計（看著 VER 從 -12 壓縮到 -2，離 Norris 上界只剩 2 分！！）
    const pRace = ease.inOutCubic(clamp((localT - 0.3) / 5.4));
    const liveNor = Math.round(lerp(408, 423, pRace));
    const liveVer = Math.round(lerp(396, 421, pRace));
    const livePia = Math.round(lerp(392, 410, pRace));
    const verGapLive = liveVer - liveNor;
    const piaGapLive = livePia - liveNor;

    roundRectPath(ctx, x, 240, w, 300, 20);
    ctx.fillStyle = 'rgba(13, 15, 21, 0.94)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.14)';
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.font = `800 22px ${FONT_FAMILIES.mono}`;
    ctx.fillStyle = PALETTE.gold;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.fillText('▲ 即時動態積分對決（NOR 守住 P3 上界 vs VER 狂撲！）', x + 24, 260);

    // 三條橫向衝線壓迫條（右側頂線即為榜首上界 0！）
    const bars = [
      { code: 'NOR', racePos: 'P3 死守頒獎台', pts: liveNor, gap: 0, ratio: 1.0 },
      { code: 'VER', racePos: 'P1 領跑全場', pts: liveVer, gap: verGapLive, ratio: clamp(1 + verGapLive / 24, 0.3, 0.985) },
      { code: 'PIA', racePos: 'P2 緊追不捨', pts: livePia, gap: piaGapLive, ratio: clamp(1 + piaGapLive / 24, 0.2, 0.92) },
    ];
    const trackL = x + 118;
    const trackW = w - 332;

    // 右側上界虛線
    ctx.beginPath();
    ctx.moveTo(trackL + trackW, 304);
    ctx.lineTo(trackL + trackW, 514);
    ctx.strokeStyle = withAlpha(PALETTE.gold, 0.8);
    ctx.lineWidth = 3;
    ctx.setLineDash([6, 5]);
    ctx.stroke();
    ctx.setLineDash([]);

    bars.forEach((b, i) => {
      const d = DRIVERS[b.code];
      const by = 312 + i * 70;
      ctx.font = `900 28px ${FONT_FAMILIES.display}`;
      ctx.fillStyle = d.color;
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.fillText(b.code, x + 24, by + 22);

      roundRectPath(ctx, trackL, by + 4, trackW, 36, 10);
      ctx.fillStyle = 'rgba(255,255,255,0.06)';
      ctx.fill();

      const bw = Math.max(40, trackW * b.ratio);
      roundRectPath(ctx, trackL, by + 4, bw, 36, 10);
      const g = ctx.createLinearGradient(trackL, 0, trackL + bw, 0);
      g.addColorStop(0, withAlpha(d.color, 0.35));
      g.addColorStop(1, d.color);
      ctx.fillStyle = g;
      ctx.fill();

      ctx.font = `700 20px ${FONT_FAMILIES.sans}`;
      ctx.fillStyle = '#0F1117';
      ctx.textAlign = 'left';
      ctx.fillText(b.racePos, trackL + 14, by + 22);

      ctx.font = `900 25px ${FONT_FAMILIES.mono}`;
      ctx.fillStyle = b.gap === 0 ? PALETTE.gold : PALETTE.textHi;
      ctx.textAlign = 'right';
      ctx.fillText(`${b.pts} (${b.gap === 0 ? '0' : b.gap})`, x + w - 22, by + 22);
    });

    // 三大決戰時刻垂直時間軸（y = 564..1500）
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
      ctx.fillStyle = PALETTE.panelStrong;
      ctx.fill();
      ctx.strokeStyle = withAlpha(bt.color, 0.72);
      ctx.lineWidth = 2.5;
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
