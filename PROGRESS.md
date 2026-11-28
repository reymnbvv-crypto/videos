# PROGRESS.md — CodeReel Studio 開發進度與交接紀錄

## 1. 目前檔案架構
- `README.md`：繁體中文專案說明、快速預覽、GitHub Pages 部署、AI 創作範例與驗證指令。
- `AGENTS.md` / `docs/DIRECTOR.md` / `docs/VOICEOVER.md`：專案最高開發規範、AI 導演創作手冊與人聲配音工作流協作規範。
- `index.html` / `styles.css`：零建置單頁應用入口與亮暗雙主題設計系統（放映室炭黑／編輯桌紙白）。
- `app/`：`main.js`（狀態持久化與 Hash 路由）、`gallery.js`（片庫篩選、真實縮圖與懸停預覽、提示詞彈窗）、`player.js`（劇院播放器、章節條、逐格/倍速、三軌音量、4 分頁側欄、瀏覽器匯出）。
- `engine/`：`core.js`、`themes.js`（6 套美學主題）、`components.js`、`audio.js`（三軌混音與 10 種合成 SFX）、`subtitles.js`、`exporter.js`。
- `scripts/`：`setup_voiceover.sh`（新對話 VM 一鍵冪等補裝 `edge-tts`/`ffmpeg` 與聲線探測）、`verify.py`（Playwright 零錯誤驗證與 3×2 關鍵影格 Contact Sheet 視覺自檢）、`tts.py`（`edge-tts` 人聲旁白與字幕對拍腳本）。
- `videos/`：`manifest.json` 索引、`001-quantum-superposition`（16:9 科普藍）、`002-deep-work-rule`（9:16 暖編輯風）、`000-studio-welcome`（16:9 草稿校準與 `edge-tts` 人聲旁白示範片）。
- `.gitignore` / `PROGRESS.md`：忽略 Python 快取雜檔與跨對話進度交接紀錄。

## 2. 已完成功能
- **Phase 1 — 核心引擎與 AI 導演規範（完成）**：決定性時間軸引擎、6 套美學主題、視覺元件庫、三軌音訊混音、雙樣式字幕、瀏覽器匯出與 `docs/DIRECTOR.md`。
- **Phase 2 — 片庫與劇院播放器（完成）**：亮暗雙主題片庫、多維篩選（搜尋/收藏/精選/狀態/比例/分類/排序）、劇院播放器（Scrubbing/章節/逐格/倍速/三軌音量/側欄檢視/匯出）。
- **Phase 3 — Remote 工具、多比例示範片與 README（完成）**：`scripts/verify.py`、`scripts/tts.py`、`001-quantum-superposition`（16:9）、`002-deep-work-rule`（9:16）與 `README.md`。
- **Phase 4 — 全站端對端與視覺自檢精修（完成）**：通過 `scripts/verify.py --all` 零錯誤驗證與 Contact Sheet 構圖細節精修。
- **播放器音訊倍速與全螢幕 HUD 修復（完成）**：全音軌改採變速不變調（方案 A）與 `#stage-viewport` 全螢幕自動隱藏漸層浮層控制列（2.5 秒淡出、滑鼠喚醒與明確「退出全螢幕」按鈕）。
- **人聲配音工作流規範、配音系統與示範片（階段 ①～③ 全部完成）**：
  - 建立 `docs/VOICEOVER.md`（開工前新 VM 自動補裝、2 階段對齊檢查點、口播稿 vs 字幕分軌寫法、`voiceover-script.json` 契約與既有影片模式 A 預設規則），並串聯至 `AGENTS.md`、`docs/DIRECTOR.md` 與 `README.md` 完整教學。
  - 新增 `scripts/setup_voiceover.sh`（一鍵冪等補裝 `edge-tts`/`ffmpeg` 並跑 `--check-env`），升級 `scripts/tts.py`（`--video` / `--check-env` 語音即時探測 / `--dry-run` / 自動重試 / `ffmpeg` 絕對時間戳無漂移混音 / 無 `ffmpeg` 靜音幀補償 / 自動章節切點報告）、動態降音（Dynamic Ducking）、片庫「🎙 旁白」徽章、播放器聲線規格與 `verify.py` 旁白驗證。
  - 完成 `000-studio-welcome` 引擎校準片人聲配音示範（`yunyang` 沉穩男聲、模式 A 對拍擴展至 25s、保留 `voiceover-script.json`、維持 `draft` 狀態），通過全站驗證、動態 Ducking 實測與截圖審查。

## 3. 進行中與待辦事項（Next Steps）
- [ ] **後續擴充（選項 B）**：實作 Remote CLI 逐格高畫質 FFmpeg MP4 算圖腳本（`scripts/render_mp4.py`）。
- [ ] **持續創作**：透過 Antigravity Remote 依 `docs/DIRECTOR.md` 與 `docs/VOICEOVER.md` 製作更多不同主題、風格比例或含 AI 人聲旁白的程式碼影片。

## 4. 活躍文件導航
- 無臨時規劃檔。
