# CodeReel Studio — AI 導演與高質感程式碼影片創作手冊

> **給 AI Agent / 大語言模型的最高指導規範**：當使用者提出一句簡短想法（例如「幫我做一支介紹 XXX 的影片」）時，請嚴格遵循本手冊，將其自動轉化為具電影感節奏、專業視覺排版、決定性時間軸、適時音效與精準字幕的高品質作品。

---

## 原創動畫與無配音敘事

規劃大尺度場景或一鏡到底的航拍時，參考[《雲山巨城》十段航線](../videos/010-cloud-city/README.md)與[互動技術手記](https://reymnbvv-crypto.github.io/videos/docs/examples/cloud-city/)。看同一機位的兩版街區、速度積分、視線提前量，以及如何從機械動作決定聲音時刻。

製作有連續劇情、3D 運鏡或多場景的影片時，搭配[程式動畫導演手冊](CINEMATIC.md)。從[《紙鯨》30 鏡的實際程式和時間](examples/PAPER-WHALE.md)查看動態分鏡、立體模型、聲音分軌和入水設計。劇院「幕後」可將案例定位到相應函式，並複製該鏡的提示詞。

[網站製作指南](https://reymnbvv-crypto.github.io/videos/#/guide)提供十組可拖曳的圖版、原創短片企劃表，以及可下載的五秒摺紙案例。若已有使用者企劃，優先採用其片長、主題和節奏。多檔案影片修改後，用 `python3 scripts/version_video.py <影片 ID>` 同步靜態模組相依，再做[驗證](cinematics/QA.md)。

## 一、核心預設規則（未特別指定時自動套用）

1. **畫面比例**：未指定時一律預設 **`16:9`（`1920×1080`）**；若指定短影音/直式則使用 `9:16`（`1080×1920`），亦支援 `1:1`（`1080×1080`）、`4:3`、`21:9`。
2. **幀率與時長**：預設 **`60 fps`**；未指定時長時，科普/解說片建議 **20–30 秒**，短影音建議 **15–22 秒**。
3. **音訊策略**：
   - **背景音樂優先序（詳見 [`docs/BGM.md`](BGM.md)）**：優先從全站共用固定旋律曲庫 `library/bgm/` 挑選（`audio.bgm.track`，如 `maritime-chronicle`、`prism-discovery`、`atelier-breeze`），或自備單片音檔（`audio.bgm.src`），亦可選用內建程式氛圍預設（`audio.bgm.preset`）。
   - **預設模式（無旁白）**：動態視覺 ＋ **適時程式合成音效（`audioCues`）** ＋ 曲庫／氛圍背景音樂 ＋ 時間軸字幕（`subtitles.json`）。
   - **選配模式（有人聲旁白）**：僅在使用者明確要求「加旁白 / 配音 / TTS」時啟用，**必須先閱讀 [`docs/VOICEOVER.md`](VOICEOVER.md)** 與使用者對齊聲線與口播稿，再使用 `scripts/tts.py` 產出 `audio/voiceover.mp3` 與句級時間碼（保留 `voiceover-script.json`），**先鎖定人聲秒數再對齊分鏡與字幕**（既有影片預設採模式 A 彈性微調畫面時間軸）。
4. **語言與文案**：介面文字、畫面標題與字幕一律使用自然流暢的**繁體中文（台灣用語）**。

---

## 二、影片計畫工作區、一級 `upload/` 收件匣與分鏡方法論

1. **預設建立製片工作區（`workspace/<NNN-slug>/`）**：
   - 凡開始規劃新影片（除使用者明確要求直接完成且確實無須討論／無配音問題外），請先依 [`workspace/README.md`](../workspace/README.md) 建立 `workspace/<NNN-slug>/PLAN.md` 並在 `PROGRESS.md` 加入導航，於討論過程中持續同步更新規格、分鏡與進度。
2. **一級外部素材投遞區（`upload/`）**：
   - 凡製作影片需要引入照片、AI 生成圖、CSV/JSON 數據表或外部音樂，皆統一由根目錄 [`upload/`](../upload/README.md) 投遞。
   - 動手前先清點確認要取用的檔案，圖片與數據檔使用 `python3 scripts/prepare_assets.py --video <NNN-slug> --files ...` 自動壓縮轉輕量 `.webp` 移轉至 `videos/<NNN-slug>/assets/`，**取用完畢即自 `upload/` 刪除不留存**。
   - **同源防雷鐵則**：所有要畫進 Canvas 的圖片一律落盤於 `videos/<NNN-slug>/assets/` 並宣告在 `meta.json → assets.images`，**嚴禁在 `render()` 直接連外部網址圖片**（會造成 CORS 污染 Canvas 導致匯出報錯或外連失效）。
3. **結構化 4–6 段分鏡（每段 3.5～8 秒）**：動手寫 `video.js` 之前，必須先完成清楚的分鏡節奏：
   - **Hook（0–5s）**：拋出引人好奇的核心問題、震撼全幅照片（`drawHeroPhotoLayout`）或視覺隱喻，**3 秒內抓住注意力**。
   - **Visual Metaphor / Media & Data（中段 1）**：結合動態圖形、照片畫框＋標註引線（`drawCalloutPin`）或外部 CSV 數據表格（`drawMediaTableLayout`）解釋原理與規格，**絕不只放一整頁靜態文字**！
   - **Contrast / Deep Dive（中段 2）**：善用雙圖對比（`drawCompareMediaLayout`）或多格畫廊（`drawGalleryGridLayout`）突顯關鍵差異與演進脈絡。
   - **Takeaway（尾段 3–5s）**：以數據看板（`drawDataBoardLayout`）或核心金句優雅收束。

---

## 三、視覺美學、預製圖文版型與排版防雷守則（Design Guardrails）

### 必須遵守
- **使用內建美學主題**：依題材挑選最適合的 `engine/themes.js` 主題：
  - 科技/產品展示 → `cinema-dark`
  - 數學/物理/科普/歷史紀錄片 → `science-blue` 或 `kurzgesagt-pop`
  - 觀點/效率/閱讀/短影音 → `editorial-warm` 或 `monochrome-ink`
  - 程式教學/系統架構 → `terminal-amber`
- **善用 `engine/components.js` 圖文數據元件與 6 套預製版型**（皆自動遵守安全邊距並適配 `16:9` / `9:16`）：
  - 底層原子元件：`drawImageFrame`（支援 `cover`/`contain`、`focalX/Y`、Ken Burns 緩推、`card`/`cinema`/`archival`/`clean` 畫框、圖說與署名）、`drawCalloutPin`（照片相對座標 `(nx, ny)` 標註引線）、`drawDataTable`（直讀外部 CSV/JSON、數字右對齊與動態高亮列）。
  - 6 套預製版型：`drawSplitMediaLayout`（左文右圖）、`drawCompareMediaLayout`（雙圖對比）、`drawGalleryGridLayout`（2–4 圖展覽格）、`drawMediaTableLayout`（照片＋動態規格表）、`drawHeroPhotoLayout`（全幅沉浸照片＋標註）、`drawDataBoardLayout`（KPI＋數據總表看板）。
- **強制安全邊距**：所有主要內容必須繪製在 `getSafeArea(width, height)` 範圍內，**底部至少保留 14% 給字幕疊加層，嚴禁主視覺與字幕重疊**。
- **字體大小下限**（以 `1920×1080` 或 `1080×1920` 邏輯畫布計）：
  - 主標題：`56px – 92px`（粗體 `700`–`800`）
  - 副標題 / 卡片標題：`30px – 46px`
  - 內文 / 表格文字：`22px – 34px`（絕不小於 `20px`）
- **資訊密度控制（一屏一重點）**：單一畫面不超過 **3 個主要視覺區塊**、單張卡片文字不超過 **35 個中文字**，善用 `**重點詞**` 強調色引導視線（注意 Canvas 不支援反引號程式碼語法，請勿在畫面字串寫反引號）。
- **專業動態曲線**：所有進場/位移/縮放必須使用 `ease.outExpo`、`ease.outCubic`、`spring()`、`stagger()`，搭配輕微的 `applyCamera` 推拉運鏡，**禁止僵硬等速線性跳變**。

### 絕對禁止（防雷清單）
- **禁止非決定性狀態**：嚴禁在 `render()` 內使用 `Math.random()`、`Date.now()` 或逐幀累加變數（`x += 2`），否則拖曳進度條（Scrubbing）與逐格預覽會破圖！隨機粒子必須在 `setup()` 中用 `createPRNG(seed)` 預先生成。
- **禁止在 `render()` 臨時載入圖片**：所有圖片與數據檔必須宣告於 `meta.json → assets` 由 `engine/assets.js` 統一預載解碼，並透過 `env.assets.images` / `env.assets.getData()` 同步存取（亦支援 `async setup(env)`）。
- **禁止文字互相重疊或超出卡片/畫布邊界**：務必使用 `drawWrappedText` 控制 `maxWidth` 並依回傳高度往下排版。
- **禁止純黑無層次底色與刺眼螢光紫配色**：一律先呼叫 `drawThemeBackground(ctx, width, height, theme, t)`。

---

## 四、音效打點規範（`audioCues`）

好的音效節奏能讓程式碼動畫質感倍增！每支影片務必宣告 `export const audioCues = [...]`：

| 音效名稱 | 聽感特色 | 最佳使用時機 |
| :--- | :--- | :--- |
| `rise` | 柔和上升氣流感 | 片頭開場（`0.1s`）或大揭示前鋪墊 |
| `whoosh` | 電影級轉場風聲 | 每個分鏡切換點（`chapter.start`） |
| `slide` | 輕快滑入聲 | 面板、長條或側邊區塊滑入 |
| `pop` | 圓潤氣泡彈出聲 | 卡片、標註點、重點標記交錯出現（搭配 `pitch: 0.95 / 1.05 / 1.15` 做音高遞增！） |
| `tick` | 清脆機械微點擊 | 數據跳動、表格高亮切換、步驟序號 |
| `type` | 輕柔鍵盤敲擊 | 程式碼逐行顯示 |
| `chime` | 溫暖和弦鐘聲 | 核心概念揭曉、關鍵洞見高亮 |
| `notify` | 雙音現代提示音 | 補充小技巧、結論重點浮現 |
| `impact` | 低頻沉穩重擊 | 大標題落定、戲劇化轉折、最終金句 |
| `sparkle` | 晶瑩琶音點綴 | 結尾收束、成功狀態、驚喜效果 |

- **節奏原則**：平均每 1.5～3 秒安排 1 個與畫面動作完全對齊的音效點，轉場必有 `whoosh`/`slide`，重點必有 `chime`/`impact`，避免連珠炮轟炸。
- **背景音樂（`meta.json → audio.bgm`）**：優先引用共用固定旋律曲庫（`track: "maritime-chronicle" | "prism-discovery" | "atelier-breeze"` 等，詳見 [`docs/BGM.md`](BGM.md)），或選用內建氛圍預設（`preset: "ambient-tech" | "editorial-warm" | "science-pulse" | "upbeat-light" | "duel-pulse" | "none"`），音量建議 `0.24–0.30`。

---

## 五、影片資料夾與模組介面契約

使用 3D 的影片可在 `meta.json` 宣告 `"renderer": "three"`，在 `setup(env)` 建立圖層，於同步的 `render()` 依絕對時間取樣運鏡與動作。完整範例、GLB 素材限制、品質模式與逐格匯出請見 [3D 製作與離線算圖](RENDERING.md)。既有 Canvas 2D 影片可沿用原介面。

每支新影片建立於 `videos/<NNN-slug>/`（如 `videos/006-yamato-ship/`），並將中繼資料同步註冊至 `videos/manifest.json`：

```text
videos/006-yamato-ship/
├── meta.json              # 必填：標題、狀態、比例、時長、assets 圖片數據宣告、audio 與 Prompt 紀錄
├── video.js               # 必填：匯出 chapters, audioCues, setup(env), render(ctx, t, env, state)
├── subtitles.json         # 建議必填：[{ "start": 0.4, "end": 4.2, "text": "字幕支援**重點高亮**" }]
├── assets/                # 選配：正式同源圖片（.webp/.png/.svg）與外部數據檔（.csv/.json）
├── voiceover-script.json  # 選配：含旁白時留存之口播腳本（詳見 docs/VOICEOVER.md）
└── audio/                 # 選配：僅在要求加旁白或單片專屬音樂時放置 voiceover.mp3
```

> **提示**：引擎會將 `{ width, height, fps, duration, meta, baseUrl, assets, subtitles }` 完整傳入 `setup(env)` 與 `render(ctx, t, env, state)`，可直接透過 `env.subtitles` 讀取真實句級時間碼對拍，無須手動複製秒數陣列！

### `meta.json` 標準欄位
```json
{
  "id": "006-yamato-ship",
  "title": "影片標題（精簡有力）",
  "subtitle": "一句話副標說明",
  "description": "片庫卡片與詳情頁顯示的簡介文字",
  "status": "published",
  "featured": false,
  "category": "歷史紀錄",
  "tags": ["船艦", "歷史", "圖文"],
  "aspectRatio": "16:9",
  "width": 1920,
  "height": 1080,
  "fps": 60,
  "duration": 25,
  "posterTime": 5.5,
  "theme": "science-blue",
  "hasVoiceover": false,
  "assets": {
    "images": {
      "hero-ship": {
        "src": "assets/hero-ship.webp",
        "caption": "船艦實景照片說明",
        "credit": "來源與授權署名",
        "focalX": 0.5,
        "focalY": 0.5
      }
    },
    "data": {
      "specs": "assets/specs.csv"
    }
  },
  "audio": {
    "bgm": { "track": "maritime-chronicle", "volume": 0.28 },
    "voiceover": null
  },
  "createdAt": "2026-11-29",
  "generation": {
    "model": "Antigravity Agent",
    "prompt": "記錄使用者原本的提示詞",
    "notes": "分鏡設計理念與視覺亮點簡記"
  }
}
```
- `status` 可為 `"published"`（已完成）、`"draft"`（草稿）、`"archived"`（封存）。
- `posterTime` 請挑選**視覺最豐富、構圖最吸睛的秒數**，作為片庫自動縮圖封面！

### `video.js` 標準骨架
```js
import { createTimeline, ease, spring, stagger, lerp, clamp, createPRNG, applyCamera } from '../../engine/core.js';
import { getTheme, drawThemeBackground, withAlpha } from '../../engine/themes.js';
import { getSafeArea, drawTitleBlock, drawSurfaceCard, drawWrappedText, drawAmbientParticles } from '../../engine/components.js';

export const chapters = [
  { id: 'hook', title: '開場提問', start: 0, end: 4.5 },
  { id: 'core', title: '核心視覺化', start: 4.5, end: 16 },
  { id: 'outro', title: '關鍵總結', start: 16, end: 20 },
];

export const audioCues = [
  { at: 0.1, sfx: 'rise', gain: 0.4 },
  { at: 4.5, sfx: 'whoosh', gain: 0.5 },
  { at: 16.0, sfx: 'impact', gain: 0.45 },
];

export function setup(env) {
  const rng = createPRNG(1001);
  return {
    theme: getTheme(env.meta.theme || 'cinema-dark'),
    timeline: createTimeline(chapters),
    particles: Array.from({ length: 42 }, () => ({
      x: rng(), y: rng(), r: 1.5 + rng() * 2.5,
      vx: (rng() - 0.5) * 0.015, vy: -0.006 - rng() * 0.012,
      freq: 0.6 + rng() * 1.2, phase: rng() * Math.PI * 2,
      alpha: 0.35 + rng() * 0.5, accent: rng() > 0.72,
    })),
  };
}

export function render(ctx, t, env, state) {
  const { width, height } = env;
  const { theme, timeline, particles } = state;
  const safe = getSafeArea(width, height);
  const scene = timeline.getState(t, 0.45, 0.4);

  drawThemeBackground(ctx, width, height, theme, t);
  drawAmbientParticles(ctx, width, height, particles, t, { theme, alpha: 0.35 });

  ctx.save();
  ctx.globalAlpha = scene.envelope;
  // 依 scene.id 繪製各章節內容，善用 scene.localTime 與 scene.progress
  ctx.restore();
}
```

---

## 六、交付前強制品質驗證流程（Remote QA Loop）

每次新增或修改影片完成後，推送至 GitHub 前**必須執行**：

1. **語法與索引檢查**：確認 `video.js` 無語法錯誤、`meta.json` / `subtitles.json` / `videos/manifest.json` 皆為合法 JSON 且中繼資料同步。
2. **無頭瀏覽器自動化驗證與截圖審查**：
   ```bash
   python3 scripts/verify.py --video <video-id>
   ```
   - 確認 Console 錯誤數為 `0`。
   - 用檢視圖片工具開啟產出的關鍵影格拼貼圖，**逐格肉眼檢查**：文字是否清晰可讀、有無重疊或被切邊、字幕區是否留白、視覺是否有質感。
3. 若發現任何視覺瑕疵，立即修正後再次截圖驗證，直到滿意再更新 `PROGRESS.md` 並 commit & push。
4. **工作區兩段式結案與影片介紹 `README.md`**：若本片有建立 `workspace/<NNN-slug>/`，初版交付時請將 `PLAN.md` 狀態改為 `待驗收` 並**先保留工作區**（此時不先新增正式資料夾的 `README.md`）；**待使用者明確確認影片完成後**，再刪除整個 `workspace/<NNN-slug>/` 二級資料夾、於正式資料夾新增 `videos/<NNN-slug>/README.md` 撰寫影片介紹，並同步移除 `PROGRESS.md` 中的導航連結。
