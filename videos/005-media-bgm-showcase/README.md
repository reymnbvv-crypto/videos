# 圖文素材與原創配樂校準片

**照片畫框、標註引線、外部 CSV 數據表、6 套預製版型與原創曲庫 BGM 實戰展示**

本作品為 CodeReel Studio 新世代製作模式的系統校準示範片（維持 `draft` 草稿校準定位），以海洋探險船艦為視覺主題，實戰驗證一級外部素材投遞區（`upload/`）轉檔歸檔與清空流程、同源圖片與外部 CSV 數據非同步預載解碼、6 套響應式預製圖文數據版型、照片標註引線、共用固定旋律原創配樂《海洋紀年》與原聲雲希（`yunxi`）人聲動態降音對拍。

---

## 基本規格

| 項目 | 內容 |
| :--- | :--- |
| **影片 ID** | `005-media-bgm-showcase` |
| **狀態** | `draft`（系統功能示範校準片，已完成驗收結案） |
| **畫面比例與解析度** | `16:9`（`1920×1080`，`60fps`） |
| **總片長** | `56.5s`（Voice-First 依 `yunxi` 真實人聲定軌） |
| **美學主題** | `science-blue`（深靛科普藍，搭配微浮粒子與高對比護底漸層） |
| **人聲旁白** | `edge-tts` · 原聲 `yunxi`（`zh-CN-YunxiNeural`，語速 `+2%`，音高 `+0Hz`） |
| **背景音樂與音效** | 共用曲庫原創固定旋律 `maritime-chronicle`（海洋紀年，92 BPM，1x 無縫循環，音量 `0.28`，含人聲動態降音）＋ 23 組精準對拍合成 SFX |
| **外部圖片與數據** | 3 張輕量 `.webp` 船艦實景／檔案風圖片 ＋ 1 份外部 `assets/vessels.csv` 船艦規格表 |
| **字幕規格** | 6 句繁體中文（台灣用語），**與人聲口播實質文字 100% 逐字一致** |

---

## 全片 6 幕章節導覽

| 幕數 | 章節 ID | 時間碼 | 示範版型與視覺重點 |
| :-: | :--- | :---: | :--- |
| 01 | `01-hero-pin` | `00:00.0 – 00:08.3` | **全幅照片與標註引線（`drawHeroPhotoLayout` ＋ `drawCalloutPin`）**：全幅《極光北極星號》破曉航行實景 Ken Burns 緩推，隨口播依序拉出極地衛星雷達桅杆、360° 全景駕駛艦橋與艦尾 A 型深海吊架 3 組紀錄片標註引線。 |
| 02 | `02-split-media` | `00:08.3 – 00:18.8` | **左文右圖與資產預載（`drawSplitMediaLayout`）**：左側重點交錯進場說明 `upload/` 轉輕量 WebP 與全管線預解碼機制，右側呈現現代艦橋數位海圖控制台畫框。 |
| 03 | `03-media-table` | `00:18.8 – 00:27.6` | **照片與外部 CSV 數據表（`drawMediaTableLayout` ＋ `drawDataTable`）**：左側以 `archival` 檔案照相框展示船艦，右側由 `env.assets.getData("vessels")` 直接讀取外部 `assets/vessels.csv`，依 `env.subtitles` 說話進度逐列高亮 4 艘船艦核心規格。 |
| 04 | `04-compare` | `00:27.6 – 00:36.6` | **雙圖對比與檔案照相框（`drawCompareMediaLayout`）**：左右雙圖卡對照十九世紀三桅遠洋木造帆船（`archival` 檔案框）與現代極地科考艦，隨時間軸前後聚焦切換。 |
| 05 | `05-gallery-bgm` | `00:36.6 – 00:47.0` | **多格畫廊與原創曲庫 BGM（`drawGalleryGridLayout`）**：三欄對齊畫廊依序輪播高亮 3 張海洋主題影像，同步展示《海洋紀年》原創無縫循環曲庫配樂與播放器即時試配／一鍵還原特性。 |
| 06 | `06-databoard` | `00:47.0 – 00:56.5` | **KPI 指標與系統總覽看板（`drawDataBoardLayout`）**：頂部 3 張動態滾動 KPI 指標卡（`3 首` 原創曲庫、`6 套` 預製版型、`100%` 決定性渲染）搭配下方新工作流總覽表收束。 |

---

## 技術驗證與展示亮點

- **完整走過 `upload/` 素材工作流**：3 張船艦圖與 `vessels.csv` 經 `scripts/prepare_assets.py` 自 `upload/` 自動壓縮轉為輕量 WebP（單張縮小 74%～85%）並移轉至 `assets/`，同時清空 `upload/` 不留殘檔。
- **同源預載零漏圖與零 CORS 匯出**：透過 `meta.json → assets` 由 `engine/assets.js` 於啟動前完成圖片 `decode()` 與 CSV 解析，片庫縮圖、劇院播放器第 0 幀與瀏覽器匯出皆 100% 完整顯示。
- **免手抄句級時間碼對拍**：直接從 `env.subtitles` 讀取本幕真實口播區間推算 `voiceProg`，驅動表格逐列高亮與雙圖／三圖焦點切換。
- **曲庫原創配樂跨循環實測**：總片長 `56.5s` 自然跨過《海洋紀年》（`41.74s`）一次無縫循環點，實測 1x 零接縫循環、人聲動態降音與播放器即時試配後一鍵還原原片設定皆正常運作。

---

## 資料夾檔案結構

```text
videos/005-media-bgm-showcase/
├── README.md                    # 本影片正式說明文件
├── meta.json                    # 影片規格、assets 圖片數據宣告、曲庫 BGM 與聲線中繼資料
├── video.js                     # 主進入點：6 幕時間軸、23 組對拍 SFX 與 6 套預製版型展示
├── subtitles.json               # 6 句精準對拍繁體中文字幕（與口播逐字一致）
├── voiceover-script.json        # 原聲 yunxi 口播底稿（便於日後微調或重配）
├── assets/
│   ├── aurora-polaris.webp      # 現代極地深海科考船實景照（1376×768 · 156.7 KB）
│   ├── bridge-console.webp      # 現代艦橋數位海圖控制台（1376×768 · 113.3 KB）
│   ├── tall-ship.webp           # 經典三桅遠洋帆船檔案風（1200×896 · 265.5 KB）
│   └── vessels.csv              # 外部船艦規格對照 CSV 數據表
└── audio/
    └── voiceover.mp3            # edge-tts 原聲 yunxi 旁白音軌（56.19s）
```

---

## 本機預覽與驗證

於專案根目錄執行：

```bash
# 啟動本機靜態伺服器並開啟本影片
python3 -m http.server 8000
# 瀏覽器開啟：http://localhost:8000/#/video/005-media-bgm-showcase

# 執行無頭瀏覽器自動化驗證（含資產、試配還原與 6 格關鍵影格截圖）
python3 scripts/verify.py --video 005-media-bgm-showcase --screenshot-dir /tmp/codereel-qa
```
