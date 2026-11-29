> 【臨時文件】本檔案與所屬 `workspace/005-media-bgm-showcase/` 資料夾僅供本支影片討論與製作追蹤使用，待使用者明確確認影片完成後即整份刪除。

# 影片製作計畫：005-media-bgm-showcase — 圖文素材與原創 BGM 新系統校準片

## 1. 基本規格
- **影片 ID**：`005-media-bgm-showcase`
- **目前狀態**：`待驗收`（初版精修驗證通過，保留工作區待使用者最終確認）
- **畫面比例與時長**：`16:9`（`1920×1080`，`60fps`）· Voice-First 鎖定 `56.5s`
- **美學主題**：`science-blue`
- **人聲配音**：`edge-tts` 原聲 `yunxi`（`zh-CN-YunxiNeural`，`rate: "+2%"`，`pitch: "+0Hz"`），口播與字幕 100% 逐字完全一致
- **背景音樂（BGM）**：共用曲庫原創固定旋律 `maritime-chronicle`（海洋紀年，92 BPM，無縫循環，`volume: 0.28`）

## 2. 進度追蹤
- [x] 準備 3 張海洋船艦寫實素材與 `vessels.csv` 經 `upload/` → `scripts/prepare_assets.py` 歸檔並清空 `upload/`
- [x] 生成 `yunxi` 原聲旁白 `audio/voiceover.mp3` 與精準 `subtitles.json`（56.5s）
- [x] 實作 `video.js`（完整示範 6 套預製版型、圖片畫框、標註引線、CSV 動態高亮數據表與 `env.subtitles` 對拍）、`meta.json` 並註冊於 `videos/manifest.json`（`draft`）
- [x] 通過 `scripts/verify.py --all` 零錯誤驗證與 Contact Sheet 逐格肉眼視覺審查精修
- [ ] 使用者最終驗收確認 → 刪除 `workspace/005-media-bgm-showcase/`、建立 `videos/005-media-bgm-showcase/README.md` 並清理 `PROGRESS.md` 導航

## 3. 正式素材清點（皆已自 `upload/` 處理移轉至 `videos/005-media-bgm-showcase/assets/`）
- `assets/aurora-polaris.webp`（1376×768，156.7 KB）：現代極地深海科考船側面實景風（用於 `hero-photo`＋`drawCalloutPin`、`media-and-table`、`compare-media`、`gallery-grid`）
- `assets/bridge-console.webp`（1376×768，113.3 KB）：現代艦橋數位海圖控制台（用於 `split-media`、`gallery-grid`）
- `assets/tall-ship.webp`（1200×896，265.5 KB）：經典十九世紀三桅遠洋木造帆船（用於 `compare-media` `archival` 檔案照框、`gallery-grid`）
- `assets/vessels.csv`（324 B）：四艘代表船艦規格數據表（由 `env.assets.getData('vessels')` 動態載入 `drawDataTable`）

## 4. 分鏡與口播／字幕（100% 逐字一致）
| 分鏡 (`chapter`) | 示範版型與元件 | 口播稿 (`text`)／畫面字幕 (`display`) |
| :--- | :--- | :--- |
| `01-hero-pin` | `drawHeroPhotoLayout` ＋ 3 組 `drawCalloutPin` | 歡迎來到新版 **CodeReel Studio**，現在我們能在影片畫框中直接嵌入**真實照片與標註引線**。 |
| `02-split-media` | `drawSplitMediaLayout`（左文右圖） | 所有圖片素材由統一投遞區整理歸檔，在片庫縮圖、劇院播放與匯出前皆會**預先解碼**，確保零漏圖。 |
| `03-media-table` | `drawMediaTableLayout`（照片＋外部 CSV 逐列高亮） | 除了照片畫框，引擎也能直接讀取**外部 CSV 數據表**，隨旁白節奏逐列高亮每一項關鍵規格。 |
| `04-compare` | `drawCompareMediaLayout`（檔案照 vs 現代照雙圖對比） | 內建**雙圖對比**與**多格畫廊版型**，從歷史檔案照到現代實景都能一鍵完成安全邊距排版。 |
| `05-gallery-bgm` | `drawGalleryGridLayout`（3 圖聚焦展覽格＋曲庫 BGM 示範） | 現在聽見的**海洋紀年**，是由離線多聲部作曲引擎生成的**無縫循環原創配樂**，已收入共用曲庫供隨時試配與還原。 |
| `06-databoard` | `drawDataBoardLayout`（KPI 指標卡＋系統總覽數據看板） | 圖文、數據與原創配樂全面到位，下一部作品只需丟進素材即可**立即開拍**。 |

## 5. 討論決策紀錄
- 2026-11-29：依使用者拍板，保留 `000-studio-welcome` 原樣不動，新增本示範校準片（`draft`）並指定使用原聲 `yunxi` 配音。
