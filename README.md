# CodeReel Studio

**專為大語言模型（LLM）程式碼生成影片打造的靜態製作、放映與片庫管理平台。**

有別於專用 AI 影片模型，CodeReel Studio 將每一支影片以**決定性純程式碼（HTML5 Canvas 2D + Web Audio + ES Modules）**撰寫並集中管理——零建置工具、推送至 GitHub 即自動透過 GitHub Pages 線上放映，並內建完整的美學引擎、AI 導演手冊與無頭瀏覽器視覺自檢工作流，讓簡短提示詞也能產出高質感動態影片。

---

## 核心特色

- **零建置純靜態片庫**：原生 HTML5 / CSS / ES Modules，開啟 GitHub Pages 即可於電腦或手機即時瀏覽，單一儲存庫可輕鬆管理數十至上百支獨立影片。
- **專業劇院播放器**：
  - **決定性時間軸渲染**：所有畫面皆由純函式 `render(ctx, t, env, state)` 計算，進度條拖曳（Scrubbing）、暫停、多段倍速（`0.25x`～`2x`）與逐格預覽（`←` / `→` 精準至 `1/fps`）完全零漂移。
  - **全螢幕沉浸控制列（HUD）**：進入全螢幕時自動隱藏游標與底部漸層控制列（播放中靜止 2.5 秒自動淡出），滑鼠移動即喚醒並附明確「退出全螢幕」按鈕。
  - **分鏡章節標記**：進度條直接顯示分鏡分隔線與懸停章節預覽。
  - **多比例自動適配**：原生支援 `16:9`（預設）、`9:16`、`1:1`、`4:3`、`21:9`。
  - **三軌變速不變調混音引擎**：內建 10 種現代程式合成音效（SFX）、4 種氛圍背景音（BGM），並支援掛載 `edge-tts` 人聲旁白 `.mp3`、依字幕有聲區間自動執行**動態降音（Dynamic Ducking）**，且全音軌皆支援**變速不變調**。
  - **互動字幕與匯出**：支援電影底條與短影音字卡雙樣式、點擊字幕跳轉、一鍵下載 `.srt`，以及瀏覽器端一鍵錄製匯出影片（自動混合畫面、字幕與三軌動態降音音訊）。
- **片庫管理體驗**：搜尋、分類、標籤、畫面比例、狀態標記（已完成／草稿／封存）、精選（✦）、旁白標記（🎙 旁白）與本機收藏（★）、亮／暗雙主題切換、真實 Canvas 縮圖與懸停微預覽，以及每支影片的原始碼、配音聲線與生成 Prompt 紀錄檢視。
- **短提示詞也能高質感**：內建 6 套美學主題、中英混排視覺元件庫、[`docs/DIRECTOR.md`](docs/DIRECTOR.md) AI 導演製作規範、[`docs/VOICEOVER.md`](docs/VOICEOVER.md) 人聲配音協作規範，以及 `scripts/verify.py` 關鍵影格截圖視覺自檢腳本。

---

## 快速開始

### 1. 本機預覽
本專案無須安裝任何前端依賴或執行打包：

```bash
python3 -m http.server 8000
```
接著用瀏覽器開啟 `http://localhost:8000` 即可瀏覽片庫與放映影片。

### 2. 部署到 GitHub Pages
1. 進入 GitHub 儲存庫的 **Settings → Pages**。
2. **Build and deployment → Source** 選擇 **Deploy from a branch**。
3. Branch 選擇 `main`、資料夾選擇 `/ (root)` 並儲存。
4. 等待數十秒後即可透過專屬 Pages 網址隨時看片，日後只要 `git push` 新增影片就會自動更新！

---

## 在 Antigravity Remote 創作新影片

在 Antigravity Remote 模式中，只需直接下達簡短指令即可（Agent 會自動讀取 [`AGENTS.md`](AGENTS.md)、[`docs/DIRECTOR.md`](docs/DIRECTOR.md) 與 [`docs/VOICEOVER.md`](docs/VOICEOVER.md)）：

- **預設橫式影片（16:9・無旁白＋程式音效＋字幕）**：
  > 「幫我做一支 25 秒介紹 HTTP/3 QUIC 原理的影片」
- **直式短影音（9:16）**：
  > 「做一支 9:16、18 秒的短影音，介紹費曼學習法」
- **新建或替既有影片加配 AI 人聲旁白**：
  > 「幫我做一支介紹黑洞事件視界的配音影片」或「幫 `001-quantum-superposition` 加上人聲配音」

Agent 完成後會自動執行驗證並擷取 6 格關鍵影格拼貼圖（Contact Sheet）進行視覺審查，確認構圖與排版無誤後再提交推送。

---

## 人聲配音工作流教學（`edge-tts` 全自動路線）

完整協作規範請見 [`docs/VOICEOVER.md`](docs/VOICEOVER.md)。凡涉及人聲配音，系統預設採用 **先有聲、再配畫（Voice-First）** 原則；若為既有影片補配音，預設採 **模式 A（依真實人聲長度彈性微調分鏡切點與總時長）**。

### 1. 前置環境一鍵安裝與檢測
> 註：在 Antigravity Remote 中，每個新開對話都會配發全新的乾淨 VM，系統層套件不會跨對話保留；執行以下一鍵腳本即可自動補裝並探測可用聲線（已安裝時會自動跳過）。

```bash
# 一鍵冪等安裝 edge-tts、zhconv（zh-CN 防破音）與 ffmpeg，並即時探測各推薦中文神經語音的可用狀態
bash scripts/setup_voiceover.sh

# 若環境已就緒，也可單獨執行探測或查看聲線代碼
python3 scripts/tts.py --check-env
python3 scripts/tts.py --list-voices
```

### 2. AI 協作 2 階段對齊流程
請 AI 製作配音片時，AI 會先自動執行 `bash scripts/setup_voiceover.sh` 確保環境就緒並探測此刻可用聲線，再完成兩次確認才生成音檔（除非你主動指定「全部由你決定並直接生成」）：
1. **Checkpoint 1（聲線與風格定位）**：對齊聲線角色、語速（`-5%`～`+15%`）、既有影片時間軸策略（預設模式 A）與 BGM 搭配。
2. **Checkpoint 2（口播稿 × 畫面字幕審核）**：列出逐句對照表，確認「給 TTS 唸的口播稿 `text`」與「**逐字完全一致**的畫面字幕 `display`（僅可加上 `**重點高亮**` 標記，禁止增刪改寫）」以及句尾停頓 `pauseAfter`。

### 3. 撰寫 `voiceover-script.json` 並一鍵生成對拍
於目標影片資料夾建立 `voiceover-script.json`（可參考示範片 [`videos/000-studio-welcome/voiceover-script.json`](videos/000-studio-welcome/voiceover-script.json)）：

```json
{
  "voice": "yunyang",
  "rate": "+0%",
  "pitch": "+0Hz",
  "leadIn": 0.3,
  "tailOut": 0.9,
  "segments": [
    {
      "chapter": "boot",
      "text": "歡迎來到 CodeReel Studio，以程式碼驅動的動態影片片庫。",
      "display": "歡迎來到 **CodeReel Studio**，以程式碼驅動的動態影片片庫。",
      "pauseAfter": 0.6
    }
  ]
}
```

執行一鍵生成指令：
```bash
# 僅檢查腳本格式（不呼叫 TTS）
python3 scripts/tts.py --video 000-studio-welcome --dry-run

# 生成 audio/voiceover.mp3、精準 subtitles.json 與建議分鏡切點
python3 scripts/tts.py --video 000-studio-welcome
```

腳本完成後會自動印出：
- 每段 `chapter` 的精準 `start` / `end` 切點（剛好落在換氣留白中央，適合安排 `whoosh` 轉場音效）
- 建議的影片總時長 `duration`
- 可直接寫入 `meta.json` 與 `videos/manifest.json` 的 `audio.voiceoverMeta` 欄位

### 4. 日後單句改稿或更換聲線
只需修改該影片資料夾內的 `voiceover-script.json`（改單句文字、停頓秒數、語速或切換 `voice`），重新執行 `python3 scripts/tts.py --video <video-id>` 並同步更新分鏡切點，即可快速完成重配！

---

## 影片計畫與外部素材工作區（`workspace/`）

凡開始規劃一支影片（除明確要求直接完成且無須討論／無配音問題外），AI 會預設建立 `workspace/<NNN-slug>/PLAN.md` 並在 `PROGRESS.md` 掛上活躍導航（完整規範與範本見 [`workspace/README.md`](workspace/README.md)）：

- **討論持續追蹤**：分鏡構想、配音定位、口播稿對照表與進度清單會隨討論同步更新，跨對話也能無縫接手。
- **外部素材存放**：參考圖片、原始數據（CSV/JSON）、筆記或草檔皆可放入 `workspace/<NNN-slug>/assets/` 供 AI 讀取（正式需嵌入影片渲染的素材，製作時會複製進 `videos/<NNN-slug>/`）。
- **兩段式防誤刪結案**：初版製作與驗證完成後先標記 `待驗收` 並保留工作區供試看微調；**等你明確確認影片完成後**，AI 再刪除該支影片專屬的 `workspace/<NNN-slug>/` 二級資料夾、於正式資料夾補上 `videos/<NNN-slug>/README.md` 影片介紹，並清理 `PROGRESS.md` 導航。

---

## 專案目錄結構

```text
videos/
├── index.html                  # 單頁應用入口（片庫總覽 + 劇院播放器）
├── styles.css                  # 亮暗雙主題設計系統、全螢幕 HUD 與響應式樣式
├── app/
│   ├── main.js                 # 狀態持久化（主題/收藏/狀態覆寫）與 Hash 路由
│   ├── gallery.js              # 片庫篩選、旁白徽章、真實縮圖與懸停預覽、提示詞彈窗
│   └── player.js               # 劇院播放器、全螢幕自動隱藏 HUD、動態降音與檢視側欄
├── engine/
│   ├── core.js                 # 分鏡時間軸、緩動/彈簧曲線、PRNG、虛擬攝影機與比例表
│   ├── themes.js               # 6 套美學主題與動態光影背景
│   ├── components.js           # 中英混排文字、卡片、數據圖表、流程圖、程式碼框與粒子
│   ├── audio.js                # 三軌變速不變調混音（10 SFX / 4 氛圍 BGM / 動態降音旁白）
│   ├── subtitles.js            # 雙樣式字幕疊加與 .srt 匯出
│   └── exporter.js             # 瀏覽器端 Canvas + Web Audio 混音錄製匯出
├── docs/
│   ├── DIRECTOR.md             # AI 導演與高質感程式碼影片創作手冊
│   └── VOICEOVER.md            # 人聲配音工作流、2 階段協作檢查點與對拍規範
├── workspace/
│   └── README.md               # 製作中影片計畫（workspace/<NNN-slug>/PLAN.md）與素材工作區規範
├── scripts/
│   ├── setup_voiceover.sh      # 一鍵冪等補裝 edge-tts / zhconv / ffmpeg 並執行聲線探測
│   ├── verify.py               # Playwright 無錯誤驗證、旁白檢查與 6 格關鍵影格視覺自檢
│   └── tts.py                  # edge-tts 人聲旁白生成、環境探測、零漂移混音與對拍腳本
├── videos/
│   ├── manifest.json           # 片庫中央索引清單
│   ├── 003-etops-history/          # 正式長片（16:9 航空航圖藍・人聲旁白）：雙發動機延程飛行（ETOPS）歷史
│   ├── 001-quantum-superposition/  # 範例（16:9 科普藍）：直覺看懂量子疊加態
│   ├── 002-deep-work-rule/         # 範例（9:16 編輯風）：為什麼 25 分鐘番茄鐘有效？
│   └── 000-studio-welcome/         # 引擎校準與人聲旁白示範片（草稿，含 voiceover.mp3）
├── AGENTS.md                   # 協作與開發總規範
└── PROGRESS.md                 # 跨對話進度交接紀錄
```

---

## 播放器快捷鍵

| 快捷鍵 | 功能 |
| :--- | :--- |
| `Space` | 播放 / 暫停 |
| `←` / `→` | 上一格 / 下一格（逐格微調 `1/fps`） |
| `Shift` + `←/→` | 倒退 / 快轉 1 秒 |
| `C` | 快速開關字幕 |
| `M` | 靜音切換 |
| `F` | 切換全螢幕 |

---

## 開發與自動化驗證指令

```bash
# 語法檢查所有 JavaScript 與 Python 模組
node --check engine/*.js app/*.js videos/*/*.js
python3 -m py_compile scripts/tts.py scripts/verify.py

# 驗證全部頁面、旁白音檔與影片，並輸出 6 格關鍵影格審查拼貼圖（Contact Sheet）
python3 scripts/verify.py --all --screenshot-dir /tmp/codereel-qa

# 僅快速驗證單支新製作或剛完成配音的影片
python3 scripts/verify.py --video 000-studio-welcome

# 檢查人聲配音環境並探測各推薦中文語音即時可用狀態
python3 scripts/tts.py --check-env
```
