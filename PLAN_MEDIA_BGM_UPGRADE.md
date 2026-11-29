> 【臨時文件】本檔案僅供當前階段開發參考，任務完成後必須立即刪除。

# 系統升級實作計畫：圖片／數據素材管線、一級 `upload/` 收件匣與自製固定旋律 BGM 曲庫

## 1. 已拍板規格
1. **BGM 生成路線**：方案 A — Python 離線作曲渲染（支援 FluidSynth 真實 GM 樂器 SoundFont ＋ NumPy 合成音色、無縫循環尾音折回、空間混響、中頻避讓人聲 EQ 與響度母帶化），輸出 `.mp3` 與可編輯樂譜 `.json` 存入 `library/bgm/`。
2. **網頁 BGM 互動**：
   - 頂部導覽列新增獨立分頁 `BGM 曲庫`（路由 `#/bgm`），純淨試聽全站所有原創／入庫 BGM 與內建氛圍預設。
   - 播放器混音器內支援即時切換／試配任意 BGM，並提供明確「還原原片設定」按鈕；原影片已有 BGM 時，切回原狀 100% 保留原始曲目與原始音量，不改動原片檔案。
3. **圖片／數據元件與版型**：支援照片、AI 生成圖與 CSV/JSON 數據表；擴充 `engine/components.js` 新增 `drawImageFrame`、`drawDataTable`、`drawCalloutPin` 與 6 套預製版型（適配 16:9 / 9:16 並遵守底部字幕安全邊距）。
4. **統一外部素材收件匣 `upload/`**：根目錄建立一級資料夾 `upload/`（僅永久保留 `upload/README.md`），所有外部圖片、音樂、數據檔與參考文檔皆投遞至此，每次只移走／刪除本次取用的檔案，取用完畢不留存於 `upload/`。
5. **首批曲庫與示範校準**：創作首批 3 首原創固定旋律 BGM（`maritime-chronicle`、`prism-discovery`、`atelier-breeze`），並新增一支 `yunxi` 原聲配音示範校準片 `005-media-bgm-showcase`（`draft` 狀態）實戰驗證全流程。

## 2. 分階段執行清單
- [x] **階段 1**：一級 `upload/` 收件匣、`scripts/prepare_assets.py`、`engine/assets.js`、非同步資產預載串接（`player.js`/`gallery.js`/`exporter.js`）、`engine/components.js` 圖片／數據表格／標註線與 6 套預製版型
- [x] **階段 2**：`scripts/setup_bgm.sh`、`scripts/compose_bgm.py`、`library/bgm/` 曲庫與首批 3 首原創 BGM、`engine/audio.js` 曲庫引用／1x 無縫循環＋倍速保調／試配覆寫與還原原狀
- [ ] **階段 3**：`#/bgm` 純淨曲庫試聽分頁（`app/bgm-library.js`）、頂部導覽與路由（`index.html`/`app/main.js`/`styles.css`）、播放器即時試配與還原原片 UI（`app/player.js`）、`scripts/verify.py` 升級
- [ ] **階段 4**：新增 `005-media-bgm-showcase`（`yunxi` 人聲＋實戰走過 `upload/` 轉入流程＋展示全部新元件與 BGM）、更新全套規範文件（`AGENTS.md`/`docs/DIRECTOR.md`/`docs/BGM.md`/`workspace/README.md`/`README.md`）、全站 QA 視覺驗證與刪除本臨時計畫檔
