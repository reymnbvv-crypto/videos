# PROGRESS.md — CodeReel Studio 開發進度與交接紀錄

## 1. 目前檔案架構
- `AGENTS.md`：專案最高開發規範與 CodeReel Studio 專屬技術限制。
- `docs/DIRECTOR.md`：AI 導演與高質感程式碼影片創作手冊（分鏡方法論、美學防雷、音效打點、模組介面契約）。
- `index.html` / `styles.css`：零建置單頁應用入口與亮暗雙主題設計系統（放映室炭黑／編輯桌紙白）。
- `app/main.js`：應用狀態管理（`manifest.json` 載入、主題與收藏持久化、本機狀態覆寫、Hash 路由）。
- `app/gallery.js`：片庫總覽（多維篩選、真實 Canvas 縮圖封面、懸停動態預覽、AI 創作提示詞彈窗）。
- `app/player.js`：劇院播放器（決定性時間軸、Scrubbing 章節條、逐格步進、倍速、三軌音量、4 分頁檢視側欄、瀏覽器匯出）。
- `engine/`：`core.js`（時間軸/緩動/PRNG/攝影機）、`themes.js`（6 主題）、`components.js`（視覺元件）、`audio.js`（三軌混音與 10 種合成 SFX）、`subtitles.js`（雙樣式字幕與 SRT）、`exporter.js`（瀏覽器錄製匯出）。
- `videos/manifest.json` & `videos/000-studio-welcome/`：片庫索引與 Phase 2 引擎校準測試片（`16:9`、12 秒、草稿狀態）。
- `PROGRESS.md`：跨對話開發進度與待辦交接檔。

## 2. 已完成功能
- **Phase 1 — 核心引擎與 AI 導演規範（完成）**：決定性渲染引擎、6 套美學主題、Canvas 視覺元件庫、三軌 Web Audio 混音引擎、雙樣式字幕引擎、瀏覽器匯出器與 `docs/DIRECTOR.md`。
- **Phase 2 — 片庫管理與專業劇院播放器（完成）**：
  - 亮暗雙主題切換（`localStorage` 記憶）與響應式介面。
  - 片庫搜尋、收藏（★）、精選（✦）、狀態（已完成/草稿/封存）、比例、分類與排序篩選，附真實 Canvas 縮圖與懸停微預覽。
  - 劇院播放器支援進度條拖曳（含章節標記與懸停提示）、逐格步進（`←`/`→`）、`0.25x–2x` 倍速、字幕切換與 `.srt` 下載、三軌獨立音量、Prompt/分鏡/原始碼檢視與一鍵匯出。
  - 內建 `000-studio-welcome` 引擎校準片驗證完整管線。

## 3. 進行中與待辦事項（Next Steps）
- [ ] **Phase 3**：建立 Remote 視覺自檢腳本 `scripts/verify.py`、選配旁白工具 `scripts/tts.py`，以及 2 支多比例示範片（`001-quantum-superposition` 16:9、`002-deep-work-rule` 9:16）。
- [ ] **Phase 4**：全站與示範片視覺自檢審查、微調與最終 Walkthrough 交付。
- [ ] **後續擴充**：Remote CLI 逐格高畫質 FFmpeg MP4 算圖腳本（選項 B）。

## 4. 活躍文件導航
- 無臨時規劃檔（目前採兩段式推進：Phase 1 & 2 完成待使用者檢視 UI 後繼續 Phase 3 & 4）。
