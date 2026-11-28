# PROGRESS.md — CodeReel Studio 開發進度與交接紀錄

## 1. 目前檔案架構
- `README.md`：繁體中文專案說明、快速預覽、GitHub Pages 部署、AI 創作範例與驗證指令。
- `AGENTS.md` / `docs/DIRECTOR.md` / `docs/VOICEOVER.md`：專案最高開發規範、AI 導演創作手冊與人聲配音工作流協作規範。
- `index.html` / `styles.css`：零建置單頁應用入口與亮暗雙主題設計系統（放映室炭黑／編輯桌紙白）。
- `app/`：`main.js`（狀態持久化與 Hash 路由）、`gallery.js`（片庫篩選、真實縮圖與懸停預覽、提示詞彈窗）、`player.js`（劇院播放器、章節條、逐格/倍速、三軌音量、4 分頁側欄、瀏覽器匯出）。
- `engine/`：`core.js`、`themes.js`（6 套美學主題）、`components.js`、`audio.js`（三軌混音與 10 種合成 SFX）、`subtitles.js`、`exporter.js`。
- `scripts/`：`verify.py`（Playwright 零錯誤驗證與 3×2 關鍵影格 Contact Sheet 視覺自檢）、`tts.py`（選配 `edge-tts` 台灣繁中旁白與字幕對拍腳本）。
- `videos/`：`manifest.json` 索引、`001-quantum-superposition`（16:9 科普藍）、`002-deep-work-rule`（9:16 暖編輯風）、`000-studio-welcome`（16:9 草稿校準片）。
- `.gitignore` / `PROGRESS.md`：忽略 Python 快取雜檔與跨對話進度交接紀錄。

## 2. 已完成功能
- **Phase 1 — 核心引擎與 AI 導演規範（完成）**：決定性時間軸引擎、6 套美學主題、視覺元件庫、三軌音訊混音、雙樣式字幕、瀏覽器匯出與 `docs/DIRECTOR.md`。
- **Phase 2 — 片庫與劇院播放器（完成）**：亮暗雙主題片庫、多維篩選（搜尋/收藏/精選/狀態/比例/分類/排序）、劇院播放器（Scrubbing/章節/逐格/倍速/三軌音量/側欄檢視/匯出）。
- **Phase 3 — Remote 工具、多比例示範片與 README（完成）**：`scripts/verify.py`、`scripts/tts.py`、`001-quantum-superposition`（16:9）、`002-deep-work-rule`（9:16）與 `README.md`。
- **Phase 4 — 全站端對端與視覺自檢精修（完成）**：
  - 通過 `scripts/verify.py --all` 零 Console/Page/HTTP 錯誤驗證。
  - 依 Contact Sheet 審查結果精修：圓環副標內邊距、直式短影音指標卡片留白、專注力曲線 C1 平滑連續函式、影片封面時間點最佳化與 `.gitignore` 清理。
- **播放器音訊倍速與全螢幕 HUD 修復（完成）**：
  - 音訊引擎改採「變速不變調（方案 A）」：程式合成 SFX 時長與內部延遲、程式 BGM 和弦節拍與即時變速重排皆依 `playbackRate` 縮放且保留原音高；外部人聲／BGM 於即時播放器優先以 `<audio>` + `preservesPitch` 接入 Web Audio；雜訊緩衝區改為循環避免慢放截斷。
  - 全螢幕目標改為同時包裹畫布與控制列的 `#stage-viewport`，全螢幕下控制列化為底部漸層懸浮 HUD（附明確「退出全螢幕」圖示與文字），播放中靜止 2.5 秒自動淡出與隱藏游標，移動滑鼠即浮現，暫停／懸停控制列／拖曳進度條／開啟音量或下拉選單時維持常駐。
- **人聲配音工作流規範（階段 ① 完成）**：建立 `docs/VOICEOVER.md`（2 階段對齊檢查點、口播稿 vs 字幕分軌寫法、`voiceover-script.json` 契約、模式 A 預設對拍與重配流程），並已串聯至 `AGENTS.md` 與 `docs/DIRECTOR.md`。
- **人聲配音系統建置（階段 ② 完成）**：
  - 升級 `scripts/tts.py`：支援 `--video` / `--check-env`（含推薦語音即時探測）/ `--dry-run`、新版 `voiceover-script.json` 物件格式與單句 `rate`/`pitch`、自動重試、`ffmpeg` 絕對時間戳零漂移混音（`adelay` + `amix` + 柔和限幅）、無 `ffmpeg` 合法靜音 MP3 幀補償，以及自動章節對拍切點報告。
  - 升級動態降音（Dynamic Ducking）：`engine/audio.js`、`app/player.js` 與 `engine/exporter.js` 依字幕有聲區間自動於人聲開口前 0.14s 柔和壓低 BGM、停頓留白時平順回升。
  - 補齊 UI 與 QA 配套：片庫卡片「🎙 旁白」徽章、播放器標題與創作資訊「人聲旁白」聲線規格、提示詞範本串接 `docs/VOICEOVER.md`，以及 `scripts/verify.py` 含旁白音檔與滑桿自動驗證。

## 3. 進行中與待辦事項（Next Steps）
- [ ] **階段 ③ — 引擎校準片配音示範**：待使用者依 `docs/VOICEOVER.md` Checkpoint 2 確認 `000-studio-welcome` 聲線（因微軟端點 `zh-TW-YunJheNeural` 目前異常）與口播稿後，生成配音並以模式 A 對齊分鏡與音效（維持 `draft`）。
- [ ] **後續擴充（選項 B）**：實作 Remote CLI 逐格高畫質 FFmpeg MP4 算圖腳本（`scripts/render_mp4.py`）。

## 4. 活躍文件導航
- 無臨時規劃檔。
