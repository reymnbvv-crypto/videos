# PROGRESS.md — CodeReel Studio 開發進度與交接紀錄

## 1. 目前檔案架構
- `README.md`：繁體中文專案說明、快速預覽、GitHub Pages 部署、AI 創作範例與驗證指令。
- `AGENTS.md` / `docs/DIRECTOR.md` / `docs/VOICEOVER.md`：專案最高開發規範、AI 導演創作手冊與人聲配音工作流協作規範。
- `index.html` / `styles.css`：零建置單頁應用入口與亮暗雙主題設計系統（放映室炭黑／編輯桌紙白）。
- `app/`：`main.js`（三視圖路由 `#/`、`#/bgm`、`#/video/:id` 與狀態持久化）、`gallery.js`（片庫篩選、真實縮圖與懸停預覽）、`bgm-library.js`（純淨 BGM 曲庫試聽頁）、`player.js`（劇院播放器、混音器即時試配／一鍵還原原片 BGM、4 分頁側欄、瀏覽器匯出）。
- `engine/`：`core.js`、`themes.js`（6 套美學主題）、`assets.js`（圖片解碼與 CSV/JSON 統一預載）、`components.js`（含 `drawImageFrame`/`drawCalloutPin`/`drawDataTable` 與 6 套預製圖文數據版型）、`audio.js`（三軌混音、曲庫引用、1x 無縫循環＋倍速保調、即時試配／還原原片與母帶保護鏈）、`subtitles.js`、`exporter.js`。
- `library/bgm/`：全站共用固定旋律 BGM 曲庫（`manifest.json` 索引、`scores/*.json` 可編輯多聲部樂譜與 `tracks/*.mp3` 無縫循環母帶；已入庫首批 3 首原創曲 `maritime-chronicle`、`prism-discovery`、`atelier-breeze`）。
- `upload/`：一級外部素材統一收件匣（僅永久保留 `upload/README.md`，素材經取用最佳化移轉後即清空不留存）。
- `workspace/`：`README.md` 規範與範本；存放製作中影片之專屬臨時工作區 `workspace/<NNN-slug>/`（含 `PLAN.md` 與選配暫存素材），待使用者明確確認完成後刪除並於正式資料夾補上 `README.md`。
- `scripts/`：`setup_voiceover.sh`、`setup_bgm.sh`、`compose_bgm.py`（FluidSynth＋NumPy 雙引擎離線作曲與外部音樂標準化入庫）、`prepare_assets.py`（`upload/` 圖片縮放轉 WebP／數據檔歸檔並自動清除原檔）、`verify.py`、`tts.py`。
- `videos/`：`manifest.json` 索引、`004-sword-duel`（16:9 暗夜剪影流光・34s 無配音無文字高速劍決動作片 v2・`待驗收`）、`003-etops-history`（16:9 航空航圖藍・273.5s `yunyang` 人聲長片・`published` 含正式 `README.md`）、`001-quantum-superposition`（16:9 科普藍）、`002-deep-work-rule`（9:16 暖編輯風）、`000-studio-welcome`（16:9 草稿校準與 `edge-tts` 人聲旁白示範片）。
- `.gitignore` / `PROGRESS.md`：忽略 Python 快取雜檔與跨對話進度交接紀錄。

## 2. 已完成功能
- **Phase 1 — 核心引擎與 AI 導演規範（完成）**：決定性時間軸引擎、6 套美學主題、視覺元件庫、三軌音訊混音、雙樣式字幕、瀏覽器匯出與 `docs/DIRECTOR.md`。
- **Phase 2 — 片庫與劇院播放器（完成）**：亮暗雙主題片庫、多維篩選（搜尋/收藏/精選/狀態/比例/分類/排序）、劇院播放器（Scrubbing/章節/逐格/倍速/三軌音量/側欄檢視/匯出）。
- **Phase 3 — Remote 工具、多比例示範片與 README（完成）**：`scripts/verify.py`、`scripts/tts.py`、`001-quantum-superposition`（16:9）、`002-deep-work-rule`（9:16）與 `README.md`。
- **Phase 4 — 全站端對端與視覺自檢精修（完成）**：通過 `scripts/verify.py --all` 零錯誤驗證與 Contact Sheet 構圖細節精修。
- **播放器音訊倍速與全螢幕 HUD 修復（完成）**：全音軌改採變速不變調（方案 A）與 `#stage-viewport` 全螢幕自動隱藏漸層浮層控制列（2.5 秒淡出、滑鼠喚醒與明確「退出全螢幕」按鈕）。
- **人聲配音工作流規範、配音系統與示範片（完成）**：建立 `docs/VOICEOVER.md`、`scripts/setup_voiceover.sh` 與升級 `scripts/tts.py`（含 `zh-CN` 純字形繁轉簡防破音）、動態降音（Dynamic Ducking）、片庫「🎙 旁白」徽章、`000-studio-welcome` 四組男聲連播試聽版（103.5s、`draft`）與男聲首選偏好（原聲 `yunxi`/`yunjian`）。
- **影片製片工作區與結案正式 `README.md` 規範（完成）**：建立 `workspace/README.md` 兩段式結案機制；完成 `003-etops-history` 全 8 幕 273.5s 正式長片結案並補齊 `videos/003-etops-history/README.md`。
- **`004-sword-duel` 高速劍決無配音動畫 v2 全面精修（待驗收）**：升級 `engine/audio.js` 母帶保護鏈（`-2.15 dBFS` 零削波）、重排 1.A 互貫換邊落地＋2.B 斜切雙人分割特寫與 40 幀嚴格單調入鞘，通過 36 幀視覺與 15 節點決定性複核，保留工作區待最終驗收。
- **製作模式升級（階段 1–3 完成）**：
  - 階段 1：建立一級 `upload/` 收件匣、`scripts/prepare_assets.py`、`engine/assets.js` 非同步圖片／CSV／JSON 預載管線，並於 `engine/components.js` 新增 `drawImageFrame`、`drawCalloutPin`、`drawDataTable` 與 6 套預製版型。
  - 階段 2：建立 `scripts/setup_bgm.sh`、`scripts/compose_bgm.py` 與首批 3 首原創曲庫 BGM（`maritime-chronicle`、`prism-discovery`、`atelier-breeze`）；升級 `engine/audio.js` 曲庫引用、1x 無縫循環＋倍速保調、即時試配覆寫與 100% 還原原片設定。
  - 階段 3：新增 `#/bgm` 純淨 BGM 曲庫試聽分頁（`app/bgm-library.js`）、頂部 `片庫 / BGM 曲庫` 導覽切換、播放器混音器即時試配與「↩ 還原原片」UI，並升級 `scripts/verify.py` 驗證曲庫、素材與試配還原流程，亮暗雙主題截圖與 0 錯誤回歸驗證全數通過。

## 3. 進行中與待辦事項（Next Steps）
- [ ] **製作模式升級（階段 4）**：新增 `yunxi` 人聲功能示範校準片 `005-media-bgm-showcase`（實戰驗證 `upload/` 取用、圖片畫框、標註引線、外部 CSV 數據表、6 套版型與原創曲庫 BGM），同步更新全套規範文件並移除 `PLAN_MEDIA_BGM_UPGRADE.md`。
- [ ] **驗收結案 `004-sword-duel`**：待使用者看片確認 v2 成片無須微調後，刪除 `workspace/004-sword-duel/`、補齊 `videos/004-sword-duel/README.md` 並移除下方活躍導航。
- [ ] **後續擴充（選項 B）**：實作 Remote CLI 逐格高畫質 FFmpeg MP4 算圖腳本（`scripts/render_mp4.py`）。

## 4. 活躍文件導航
- [`PLAN_MEDIA_BGM_UPGRADE.md`](PLAN_MEDIA_BGM_UPGRADE.md) — 圖片／數據素材管線、一級 `upload/` 收件匣與自製固定旋律 BGM 曲庫系統升級計畫（目前進度：階段 1–3 完成，進行最後階段 4）。
- [`workspace/004-sword-duel/PLAN.md`](workspace/004-sword-duel/PLAN.md) — `004-sword-duel` 雙雄高速劍決無配音動畫製作計畫與 v2 事件同步表（目前狀態：`待驗收（v2 精修完成）`）。
