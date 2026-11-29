# PROGRESS.md — CodeReel Studio 開發進度與交接紀錄

## 1. 目前檔案架構
- `README.md`：繁體中文專案說明、快速預覽、GitHub Pages 部署、AI 創作範例與驗證指令。
- `AGENTS.md` / `docs/DIRECTOR.md` / `docs/VOICEOVER.md`：專案最高開發規範、AI 導演創作手冊與人聲配音工作流協作規範。
- `index.html` / `styles.css`：零建置單頁應用入口與亮暗雙主題設計系統（放映室炭黑／編輯桌紙白）。
- `app/`：`main.js`（狀態持久化與 Hash 路由）、`gallery.js`（片庫篩選、真實縮圖與懸停預覽、提示詞彈窗）、`player.js`（劇院播放器、章節條、逐格/倍速、三軌音量、4 分頁側欄、瀏覽器匯出）。
- `engine/`：`core.js`、`themes.js`（6 套美學主題）、`components.js`、`audio.js`（三軌混音、Master Limiter＋柔膝防削波曲線、16 種合成 SFX 含 6 種戰鬥劍決音效與 `duel-pulse` 戰鼓 BGM）、`subtitles.js`、`exporter.js`。
- `workspace/`：`README.md` 規範與範本；存放製作中影片之專屬臨時工作區 `workspace/<NNN-slug>/`（含 `PLAN.md` 與選配外部素材 `assets/`），待使用者明確確認完成後刪除並於正式資料夾補上 `README.md`。
- `scripts/`：`setup_voiceover.sh`（新對話 VM 一鍵冪等補裝 `edge-tts`/`zhconv`/`ffmpeg` 與聲線探測）、`verify.py`（Playwright 零錯誤驗證與 3×2 關鍵影格 Contact Sheet 視覺自檢）、`tts.py`（`edge-tts` 人聲旁白、`zh-CN` 純字形繁轉簡防破音與字幕對拍腳本）。
- `videos/`：`manifest.json` 索引、`004-sword-duel`（16:9 暗夜剪影流光・34s 無配音無文字高速劍決動作片 v2・`待驗收`）、`003-etops-history`（16:9 航空航圖藍・273.5s `yunyang` 人聲長片・`published` 含正式 `README.md`）、`001-quantum-superposition`（16:9 科普藍）、`002-deep-work-rule`（9:16 暖編輯風）、`000-studio-welcome`（16:9 草稿校準與 `edge-tts` 人聲旁白示範片）。
- `.gitignore` / `PROGRESS.md`：忽略 Python 快取雜檔與跨對話進度交接紀錄。

## 2. 已完成功能
- **Phase 1 — 核心引擎與 AI 導演規範（完成）**：決定性時間軸引擎、6 套美學主題、視覺元件庫、三軌音訊混音、雙樣式字幕、瀏覽器匯出與 `docs/DIRECTOR.md`。
- **Phase 2 — 片庫與劇院播放器（完成）**：亮暗雙主題片庫、多維篩選（搜尋/收藏/精選/狀態/比例/分類/排序）、劇院播放器（Scrubbing/章節/逐格/倍速/三軌音量/側欄檢視/匯出）。
- **Phase 3 — Remote 工具、多比例示範片與 README（完成）**：`scripts/verify.py`、`scripts/tts.py`、`001-quantum-superposition`（16:9）、`002-deep-work-rule`（9:16）與 `README.md`。
- **Phase 4 — 全站端對端與視覺自檢精修（完成）**：通過 `scripts/verify.py --all` 零錯誤驗證與 Contact Sheet 構圖細節精修。
- **播放器音訊倍速與全螢幕 HUD 修復（完成）**：全音軌改採變速不變調（方案 A）與 `#stage-viewport` 全螢幕自動隱藏漸層浮層控制列（2.5 秒淡出、滑鼠喚醒與明確「退出全螢幕」按鈕）。
- **人聲配音工作流規範、配音系統與示範片（完成）**：
  - 建立 `docs/VOICEOVER.md`、`scripts/setup_voiceover.sh` 與升級 `scripts/tts.py`（含 `zh-CN` 聲線自動 `zhconv` 純字形繁轉簡防破音），補齊動態降音（Dynamic Ducking）、片庫「🎙 旁白」徽章、播放器聲線規格、`verify.py` 旁白驗證與 `README.md` 教學；並於 `AGENTS.md` 與 `docs/VOICEOVER.md` 明確規範**人聲口播與畫面字幕須逐字完全一致**，且已於 `docs/VOICEOVER.md` 記錄男聲首選偏好（原聲 `yunxi` 與 `yunjian`，避免預設使用偏刺耳的 `yunyang`）。
  - 完成 `000-studio-welcome` 引擎校準片四組男聲連播試聽版（依序 `yunyang` → `yunxi +0Hz` → `yunxi -3Hz` → `yunjian +0Hz`，總長 `103.5s`、口播與字幕逐字一致、維持 `draft` 狀態）。
- **影片製片工作區與結案正式 `README.md` 規範（完成）**：建立 `workspace/README.md` 並串聯至 `AGENTS.md`、`docs/DIRECTOR.md` 與根目錄 `README.md`——規劃時預設建立 `workspace/<NNN-slug>/PLAN.md`，初版驗證後先標 `待驗收` 保留工作區；待使用者明確確認完成後再刪除 `workspace/<NNN-slug>/` 並於正式資料夾新增 `videos/<NNN-slug>/README.md` 撰寫影片介紹。
- **`003-etops-history` 全 8 幕配音長片正式結案（完成）**：完成獨立航空史查證、Voice-First 36 句 `yunyang` 人聲定軌（273.5s，全 11 種機型讀法修正與 100% 逐字一致字幕）、球面大圓航圖 `map-data.js`、航空工程向量庫 `aviation-gfx.js`、前後半部全分鏡 `scenes-part1.js`／`scenes-part2.js` 與 56 組對拍音效，通過 36 幀高密度肉眼視覺品管與全站零錯誤驗證；獲使用者確認完成後已刪除臨時工作區並補齊 `videos/003-etops-history/README.md`。
- **`004-sword-duel` 高速劍決無配音動畫 v2 全面精修（待驗收）**：
  - **音訊母帶升級（`engine/audio.js`）**：加入 Master Limiter（`DynamicsCompressorNode`）＋ 4x 超取樣柔膝上限（`WaveShaperNode`）與 `3–6ms` 戰鬥音效瞬態起音；OfflineAudioContext 實測全片 PCM 真峰值 **`-2.15 dBFS`**（徹底消除原 `+4.4 dBTP` 削波），並保持 `000`–`003` 完全向下相容。
  - **編舞、鏡頭與視覺全面重排（採 1.A 互貫換邊落地＋2.B 斜切雙人分割特寫）**：單一 `DUEL_EVENTS` 同步驅動 55 組音效、全橋左中右大位移追逐與離地彈飛、動態包圍鎖高（升空／降落 0 出框）、高空 5 輪紅藍獨立曲線＋景深錯層（`0.78x↔1.24x`）、月前雙向角力慢動作、加速俯衝零預停、精確 60fps 衝擊幀（地面 2 幀 `612W/613B`、高潮 4 幀 `1527W–1530B`）、互貫後 0 二次交疊換邊降落、貼地暗塵浪，以及 40 幀嚴格單調露刃漸縮入鞘（`114px→0px`＋`32.05s` 鎖定冷光）。
  - **多維驗證通過**：完成 36 幀（含 `?bare=1` 去特效純位移檢驗模式）肉眼視覺複核、15 節點正反向決定性 0 差異驗證與 `scripts/verify.py --all` 5 部影片零錯誤回歸；保留工作區待使用者最終驗收確認。

## 3. 進行中與待辦事項（Next Steps）
- [ ] **驗收結案 `004-sword-duel`**：待使用者看片確認 v2 成片無須微調後，刪除 `workspace/004-sword-duel/`、補齊 `videos/004-sword-duel/README.md` 並移除下方活躍導航。
- [ ] **後續擴充（選項 B）**：實作 Remote CLI 逐格高畫質 FFmpeg MP4 算圖腳本（`scripts/render_mp4.py`）。
- [ ] **持續創作**：透過 Antigravity Remote 依 `workspace/README.md`、`docs/DIRECTOR.md` 與 `docs/VOICEOVER.md` 製作更多不同主題、風格比例或含 AI 人聲旁白的程式碼影片。

## 4. 活躍文件導航
- [`workspace/004-sword-duel/PLAN.md`](workspace/004-sword-duel/PLAN.md) — `004-sword-duel` 雙雄高速劍決無配音動畫製作計畫與 v2 事件同步表（目前狀態：`待驗收（v2 精修完成）`）。
