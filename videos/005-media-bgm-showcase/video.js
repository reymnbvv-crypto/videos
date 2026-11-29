/**
 * 005-media-bgm-showcase — 圖文素材與原創配樂校準片（16:9 · 56.5s · yunxi 人聲 · maritime-chronicle 原創 BGM）
 * 實戰示範 CodeReel Studio 升級後的製作模式：
 *  1. 由 env.assets 自動預載解碼 3 張高畫質 WebP 圖片與 1 份外部 CSV 規格表（vessels.csv）
 *  2. 6 幕依序完整示範 6 套預製版型與照片標註引線（drawHeroPhotoLayout / drawSplitMediaLayout /
 *     drawMediaTableLayout / drawCompareMediaLayout / drawGalleryGridLayout / drawDataBoardLayout）
 *  3. 直接讀取 env.subtitles 句級時間碼同步動畫節奏，免去手動複製時間表
 */

import {
  applyCamera,
  clamp,
  createPRNG,
  createTimeline,
  lerp,
} from '../../engine/core.js';
import { drawThemeBackground, getTheme, withAlpha } from '../../engine/themes.js';
import {
  drawAmbientParticles,
  drawCompareMediaLayout,
  drawDataBoardLayout,
  drawGalleryGridLayout,
  drawHeroPhotoLayout,
  drawMediaTableLayout,
  drawSplitMediaLayout,
  getSafeArea,
} from '../../engine/components.js';

/** 依 scripts/tts.py 真實 yunxi 人聲時間碼鎖定之 6 幕章節切點 */
export const chapters = [
  { id: '01-hero-pin', title: '全幅照片與標註引線', start: 0.0, end: 8.26 },
  { id: '02-split-media', title: '左文右圖與資產預載', start: 8.26, end: 18.77 },
  { id: '03-media-table', title: '照片與外部 CSV 數據表', start: 18.77, end: 27.63 },
  { id: '04-compare', title: '雙圖對比與檔案照相框', start: 27.63, end: 36.63 },
  { id: '05-gallery-bgm', title: '多格畫廊與原創曲庫 BGM', start: 36.63, end: 47.0 },
  { id: '06-databoard', title: 'KPI 指標與系統總覽看板', start: 47.0, end: 56.5 },
];

/** 對齊每幕轉場換氣空檔與關鍵標註點之 SFX 節奏表 */
export const audioCues = [
  { at: 0.12, sfx: 'rise', gain: 0.36 },
  { at: 2.0, sfx: 'pop', gain: 0.26, pitch: 0.96 },
  { at: 3.3, sfx: 'pop', gain: 0.26, pitch: 1.06 },
  { at: 4.6, sfx: 'chime', gain: 0.30, pitch: 1.1 },

  { at: 8.26, sfx: 'whoosh', gain: 0.38 },
  { at: 10.1, sfx: 'pop', gain: 0.24, pitch: 0.94 },
  { at: 12.2, sfx: 'pop', gain: 0.24, pitch: 1.06 },
  { at: 14.3, sfx: 'pop', gain: 0.24, pitch: 1.16 },

  { at: 18.77, sfx: 'whoosh', gain: 0.38 },
  { at: 20.6, sfx: 'tick', gain: 0.24, pitch: 0.96 },
  { at: 22.6, sfx: 'tick', gain: 0.24, pitch: 1.06 },
  { at: 24.6, sfx: 'chime', gain: 0.28, pitch: 1.12 },

  { at: 27.63, sfx: 'whoosh', gain: 0.38 },
  { at: 28.4, sfx: 'slide', gain: 0.26, pitch: 1.0 },
  { at: 32.1, sfx: 'pop', gain: 0.26, pitch: 1.12 },

  { at: 36.63, sfx: 'whoosh', gain: 0.38 },
  { at: 39.2, sfx: 'tick', gain: 0.24, pitch: 0.98 },
  { at: 42.2, sfx: 'tick', gain: 0.24, pitch: 1.08 },
  { at: 44.6, sfx: 'chime', gain: 0.30, pitch: 1.14 },

  { at: 47.0, sfx: 'whoosh', gain: 0.38 },
  { at: 47.8, sfx: 'pop', gain: 0.26, pitch: 1.0 },
  { at: 50.6, sfx: 'notify', gain: 0.28, pitch: 1.05 },
  { at: 54.4, sfx: 'sparkle', gain: 0.34, pitch: 1.04 },
];

const SYSTEM_CAPABILITY_ROWS = [
  ['一級素材收件匣', 'upload/ → prepare_assets.py', '自動縮放轉 WebP、取用後清空不留存'],
  ['非同步資源預載', 'engine/assets.js', '圖片解碼與 CSV/JSON 預載、零漏圖'],
  ['預製圖文與表格', 'engine/components.js (6 版型)', '相框、標註引線、逐列高亮規格表'],
  ['原創曲庫與試配', 'library/bgm/ + #/bgm', '多聲部無縫循環、即時試配與還原原片'],
];

export function setup(env) {
  const rng = createPRNG(20261129);
  return {
    theme: getTheme(env.meta.theme || 'science-blue'),
    timeline: createTimeline(chapters),
    vesselsTable: env.assets?.getData('vessels') || {
      headers: ['艦艇型號', '時代分類', '排水量', '最大航速', '續航力'],
      rows: [],
    },
    particles: Array.from({ length: 46 }, () => ({
      x: rng(),
      y: rng(),
      r: 1.3 + rng() * 2.2,
      vx: (rng() - 0.5) * 0.01,
      vy: -0.004 - rng() * 0.009,
      freq: 0.55 + rng() * 1.1,
      phase: rng() * Math.PI * 2,
      alpha: 0.24 + rng() * 0.42,
      accent: rng() > 0.72,
    })),
  };
}

export function render(ctx, t, env, state) {
  const { width, height, duration } = env;
  const { theme, timeline, particles, vesselsTable } = state;
  const safe = getSafeArea(width, height);
  const scene = timeline.getState(t, 0.42, 0.42);
  const imgs = env.assets?.images || {};

  // 直接讀取 env.subtitles 取得本幕句級說話進度（無須手抄時間陣列）
  const activeSub = (env.subtitles || [])[scene.index] || null;
  const voiceProg = activeSub
    ? clamp((t - activeSub.start) / Math.max(0.1, activeSub.end - activeSub.start))
    : scene.progress;

  drawThemeBackground(ctx, width, height, theme, t);
  drawAmbientParticles(ctx, width, height, particles, t, { theme, alpha: 0.34 });

  // 頂部細緻播放進度條
  ctx.fillStyle = withAlpha(theme.accent, 0.85);
  ctx.fillRect(0, 0, width * clamp(t / Math.max(0.1, duration)), 4);

  ctx.save();
  applyCamera(ctx, width, height, {
    zoom: lerp(1.0, 1.016, scene.progress),
    y: lerp(4, -4, scene.progress),
  });
  ctx.globalAlpha = scene.envelope;

  if (scene.id === '01-hero-pin') {
    // 版型 5：全幅沉浸照片 ＋ 3 組紀錄片船體標註引線
    drawHeroPhotoLayout(ctx, safe, {
      theme,
      image: imgs['aurora-polaris'],
      imageOptions: {
        badge: 'SHOWCASE · 01 / HERO PHOTO + CALLOUTS',
        caption: '',
        credit: 'CodeReel Studio · 示範船艦實景素材',
      },
      kicker: 'CODEREEL STUDIO v2 · MEDIA & BGM',
      title: '照片畫框與**標註引線**',
      subtitle: '在決定性 Canvas 舞台中精準融合真實照片、Ken Burns 緩推與動態引線拆解。',
      titleAlign: 'bottom-left',
      callouts: [
        { nx: 0.49, ny: 0.25, label: '極地衛星雷達桅杆', sublabel: 'S/X-BAND RADAR', dx: 112, dy: -40, delay: 1.5 },
        { nx: 0.44, ny: 0.47, label: '360° 全景駕駛艦橋', sublabel: 'ICE-CLASS BRIDGE', dx: -118, dy: -56, delay: 2.8 },
        { nx: 0.81, ny: 0.56, label: '艦尾 A 型深海吊架', sublabel: '40T STERN GANTRY', dx: -120, dy: -82, delay: 4.1 },
      ],
      localTime: scene.localTime,
      progress: scene.progress,
    });
  } else if (scene.id === '02-split-media') {
    // 版型 1：左文右圖（split-media）
    drawSplitMediaLayout(ctx, safe, {
      theme,
      kicker: 'SHOWCASE · 02 / SPLIT-MEDIA',
      title: '統一投遞與**零漏圖預載**',
      subtitle: '把照片或表格放進根目錄 upload/，腳本自動壓縮轉 WebP 並於取用後清空原檔。',
      bullets: [
        '**自動最佳化**：高解析圖自動縮放並壓縮 75% 以上體積。',
        '**全管線預解碼**：片庫縮圖、播放器與匯出啟動前皆先完成影像解碼。',
        '**對焦點與緩推**：自訂對焦座標防切主體，拖曳時間軸零抖動。',
      ],
      image: imgs['bridge-console'],
      imageOptions: {
        frameStyle: 'card',
        badge: 'PRELOADED WEBP · 113 KB',
      },
      mediaSide: 'right',
      splitRatio: 0.45,
      localTime: scene.localTime,
      progress: scene.progress,
    });
  } else if (scene.id === '03-media-table') {
    // 版型 4：照片＋外部 CSV 動態數據表雙拼（media-and-table），依口播進度逐列高亮
    const hlRow = voiceProg < 0.28 ? 0 : voiceProg < 0.54 ? 1 : voiceProg < 0.78 ? 2 : 3;
    drawMediaTableLayout(ctx, safe, {
      theme,
      kicker: 'SHOWCASE · 03 / MEDIA + CSV TABLE',
      title: '外部 **CSV 數據表**即時對拍',
      image: imgs['aurora-polaris'],
      imageOptions: {
        frameStyle: 'archival',
        badge: 'vessels.csv 連動',
      },
      table: {
        data: vesselsTable,
        title: '代表性探險船艦核心規格對照',
        footnote: '資料來源：直接由 env.assets.getData("vessels") 解析 assets/vessels.csv',
        colWeights: [1.45, 1.45, 0.9, 0.9, 0.95],
        highlightRow: hlRow,
      },
      mediaRatio: 0.41,
      localTime: scene.localTime,
      progress: scene.progress,
    });
  } else if (scene.id === '04-compare') {
    // 版型 2：雙圖對比卡（compare-media），前後半段各自聚焦對比
    const focusIdx = voiceProg < 0.16 ? -1 : voiceProg < 0.56 ? 0 : 1;
    drawCompareMediaLayout(ctx, safe, {
      theme,
      kicker: 'SHOWCASE · 04 / COMPARE-MEDIA',
      title: '歷史檔案照 vs. **現代科考實景**',
      items: [
        {
          tag: 'ARCHIVAL · 19TH CENTURY',
          title: '三桅遠洋木造帆船',
          stat: '1,820 t',
          desc: '以 **archival 檔案相框**呈現復古紀實質感，依靠季風橫越未知海域。',
          image: imgs['tall-ship'],
          imageOptions: { frameStyle: 'archival', caption: '' },
          accent: theme.accentSecondary,
        },
        {
          tag: 'MODERN · POLAR CLASS',
          title: '極光北極星號科考艦',
          stat: '8,450 t',
          desc: '配備衛星雷達、冰區破冰船殼與 **15,000 海浬**超長續航能力。',
          image: imgs['aurora-polaris'],
          imageOptions: { frameStyle: 'card', caption: '' },
          accent: theme.accent,
        },
      ],
      focusIndex: focusIdx,
      localTime: scene.localTime,
      progress: scene.progress,
    });
  } else if (scene.id === '05-gallery-bgm') {
    // 版型 3：多圖展覽格（gallery-grid）＋ 原創 BGM 曲庫實戰展示
    const focusIdx = voiceProg < 0.34 ? 0 : voiceProg < 0.67 ? 1 : 2;
    drawGalleryGridLayout(ctx, safe, {
      theme,
      kicker: 'SHOWCASE · 05 / GALLERY-GRID & ORIGINAL BGM',
      title: '多格畫廊與**《海洋紀年》原創配樂**',
      items: [
        {
          image: imgs['aurora-polaris'],
          badge: '01 · 航行實景',
          caption: '極光北極星號 · 破曉啟航',
          credit: 'BGM: maritime-chronicle (92 BPM)',
        },
        {
          image: imgs['bridge-console'],
          badge: '02 · 數位艦橋',
          caption: '雷達海圖整合控制中心',
          credit: '1x 無縫循環 · 倍速不變調',
        },
        {
          image: imgs['tall-ship'],
          badge: '03 · 歷史傳承',
          caption: '跨世紀遠洋探索對照',
          credit: '播放器可即時試配並一鍵還原',
        },
      ],
      focusIndex: focusIdx,
      localTime: scene.localTime,
      progress: scene.progress,
    });
  } else {
    // 版型 6：純數據看板（data-board）收尾
    drawDataBoardLayout(ctx, safe, {
      theme,
      kicker: 'SHOWCASE · 06 / DATA-BOARD SUMMARY',
      title: '圖文、數據與原創配樂**全面就緒**',
      kpis: [
        { value: 3, suffix: ' 首', label: '首批原創固定旋律 BGM 曲庫', accent: theme.accent },
        { value: 6, suffix: ' 套', label: '響應式預製圖文數據版型', accent: theme.accentSecondary },
        { value: 100, suffix: '%', label: '決定性渲染與零削波母帶', accent: '#4CB07B' },
      ],
      table: {
        headers: ['核心模組', '入口與檔案位置', '升級亮點'],
        rows: SYSTEM_CAPABILITY_ROWS,
        title: 'CodeReel Studio 新世代製作工作流總覽',
        footnote: '配音：原聲雲希 (yunxi) · 配樂：library/bgm/tracks/maritime-chronicle.mp3',
        colWeights: [1.0, 1.2, 1.8],
        highlightRow: voiceProg > 0.52 ? [0, 1, 2, 3] : Math.min(3, Math.floor(voiceProg * 6)),
      },
      localTime: scene.localTime,
    });
  }

  ctx.restore();
}
