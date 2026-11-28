# CodeReel Studio

**專為大語言模型（LLM）程式碼生成影片打造的靜態製作、放映與片庫管理平台。**

有別於專用 AI 影片模型，CodeReel Studio 將每一支影片以**決定性純程式碼（HTML5 Canvas 2D + Web Audio + ES Modules）**撰寫並集中管理——零建置工具、推送至 GitHub 即自動透過 GitHub Pages 線上放映，並內建完整的美學引擎、AI 導演手冊與無頭瀏覽器視覺自檢工作流，讓簡短提示詞也能產出高質感動態影片。

---

## 核心特色

- **零建置純靜態片庫**：原生 HTML5 / CSS / ES Modules，開啟 GitHub Pages 即可於電腦或手機即時瀏覽，單一儲存庫可輕鬆管理數十至上百支獨立影片。
- **專業劇院播放器**：
  - **決定性時間軸渲染**：所有畫面皆由純函式 `render(ctx, t, env, state)` 計算，進度條拖曳（Scrubbing）、暫停、多段倍速（`0.25x`～`2x`）與逐格預覽（`←` / `→` 精準至 `1/fps`）完全零漂移。
  - **分鏡章節標記**：進度條直接顯示分鏡分隔線與懸停章節預覽。
  - **多比例自動適配**：原生支援 `16:9`（預設）、`9:16`、`1:1`、`4:3`、`21:9`。
  - **三軌混音引擎**：內建 10 種現代程式合成音效（SFX）、4 種氛圍背景音（BGM），並支援掛載外部人聲旁白 `.mp3` 與自動降音（Ducking）。
  - **互動字幕與匯出**：支援電影底條與短影音字卡雙樣式、點擊字幕跳轉、一鍵下載 `.srt`，以及瀏覽器端一鍵錄製匯出影片（自動混合畫面、字幕與音訊）。
- **片庫管理體驗**：搜尋、分類、標籤、畫面比例、狀態標記（已完成／草稿／封存）、精選（✦）與本機收藏（★）、亮／暗雙主題切換、真實 Canvas 縮圖與懸停微預覽，以及每支影片的原始碼與生成 Prompt 紀錄檢視。
- **短提示詞也能高質感**：內建 6 套美學主題、中英混排視覺元件庫、[`docs/DIRECTOR.md`](docs/DIRECTOR.md) AI 導演製作規範，以及 `scripts/verify.py` 關鍵影格截圖視覺自檢腳本。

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

在 Antigravity Remote 模式中，只需直接下達簡短指令即可（Agent 會自動讀取 [`AGENTS.md`](AGENTS.md) 與 [`docs/DIRECTOR.md`](docs/DIRECTOR.md)）：

- **預設橫式影片（16:9・無旁白＋程式音效＋字幕）**：
  > 「幫我做一支 25 秒介紹 HTTP/3 QUIC 原理的影片」
- **直式短影音（9:16）**：
  > 「做一支 9:16、18 秒的短影音，介紹費曼學習法」
- **加配台灣繁中 AI 人聲旁白**：
  > 「幫我做一支介紹黑洞事件視界的影片，並使用 `scripts/tts.py` 加上台灣繁中人聲旁白」

Agent 完成後會自動執行驗證並擷取 6 格關鍵影格拼貼圖（Contact Sheet）進行視覺審查，確認構圖與排版無誤後再提交推送。

---

## 專案目錄結構

```text
videos/
├── index.html                  # 單頁應用入口（片庫總覽 + 劇院播放器）
├── styles.css                  # 亮暗雙主題設計系統與響應式樣式
├── app/
│   ├── main.js                 # 狀態持久化（主題/收藏/狀態覆寫）與 Hash 路由
│   ├── gallery.js              # 片庫篩選、真實縮圖與懸停預覽、AI 提示詞彈窗
│   └── player.js               # 劇院播放器、時間軸章節條、檢視側欄與匯出控制
├── engine/
│   ├── core.js                 # 分鏡時間軸、緩動/彈簧曲線、PRNG、虛擬攝影機與比例表
│   ├── themes.js               # 6 套美學主題與動態光影背景
│   ├── components.js           # 中英混排文字、卡片、數據圖表、流程圖、程式碼框與粒子
│   ├── audio.js                # 三軌 Web Audio 混音（10 音效 / 4 氛圍 BGM / 旁白同步）
│   ├── subtitles.js            # 雙樣式字幕疊加與 .srt 匯出
│   └── exporter.js             # 瀏覽器端 Canvas + Web Audio 混音錄製匯出
├── docs/
│   └── DIRECTOR.md             # AI 導演與高質感程式碼影片創作手冊
├── scripts/
│   ├── verify.py               # Playwright 無錯誤驗證與 6 格關鍵影格視覺自檢腳本
│   └── tts.py                  # 選配 AI 人聲旁白（edge-tts）與精準字幕對拍腳本
├── videos/
│   ├── manifest.json           # 片庫中央索引清單
│   ├── 001-quantum-superposition/  # 範例（16:9 科普藍）：直覺看懂量子疊加態
│   ├── 002-deep-work-rule/         # 範例（9:16 編輯風）：為什麼 25 分鐘番茄鐘有效？
│   └── 000-studio-welcome/         # 系統引擎校準測試片（草稿範例）
├── AGENTS.md                   # 協作與開發總規範
└── PROGRESS.md                 # 跨對話進度交接紀錄
```

---

## 播放器快捷鍵

| 快捷鍵 | 功能 |
| :--- | :--- |
| `Space` | 播放 / 暫停 |
| `←` / `→` | 上一格 / 下一格（逐格微調 `1/fps`） |
| `Shift` + `←` / `→` | 倒退 / 快轉 1 秒 |
| `C` | 快速開關字幕 |
| `M` | 靜音切換 |
| `F` | 切換全螢幕 |

---

## 開發與自動化驗證指令

```bash
# 語法檢查所有 JavaScript 模組
node --check engine/*.js app/*.js videos/*/*.js

# 驗證全部頁面與影片，並輸出 6 格關鍵影格審查拼貼圖（Contact Sheet）
python3 scripts/verify.py --all --screenshot-dir /tmp/codereel-qa

# 僅快速驗證單支新製作的影片
python3 scripts/verify.py --video 001-quantum-superposition

# 查看選配台灣繁中旁白語音清單
python3 scripts/tts.py --list-voices
```
