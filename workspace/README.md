# CodeReel Studio — 影片前製計畫與素材工作區（`workspace/`）

本資料夾專門存放**製作中／討論中影片的臨時計畫與外部參考素材**，讓跨對話協作能持續追蹤分鏡、口播稿、討論決策與製作進度，同時與正式片庫 `videos/` 保持清晰隔離。

> **保留提醒**：本 `workspace/README.md` 永久保留於儲存庫中；只有個別影片專屬的二級資料夾 `workspace/<NNN-slug>/` 會在影片確認完成後被刪除。

---

## 一、建立與刪除生命週期

1. **何時建立（預設必建）**：
   - 凡開始規劃一支新影片（或大型改版既有影片），**預設一律建立 `workspace/<NNN-slug>/PLAN.md`**，並在根目錄 [`PROGRESS.md`](../PROGRESS.md) 第 4 節「活躍文件導航」加入連結。
   - **唯一例外**：僅在使用者**明確要求直接完成**，且確實可直接一次做完（無須討論、無配音對齊或環境疑慮）時，才可省略建立工作區。
2. **討論過程中持續同步更新**：
   - 每次與使用者討論後定案的新方向、分鏡調整、口播稿修改或進度變化，AI 應即時更新 `workspace/<NNN-slug>/PLAN.md` 並提交推送，確保新對話接手不失憶。
3. **兩段式結案（防止誤刪）**：
   - **階段 1（待驗收）**：成品完成並通過 `scripts/verify.py` 驗證與推送後，將 `PLAN.md` 狀態更新為 `待驗收`，**先保留整個 `workspace/<NNN-slug>/` 二級資料夾**供使用者看片、試聽與微調。
   - **階段 2（確認完成 → 刪除並補齊正式 `README.md`）**：**必須等使用者明確回覆確認影片完成／結案後**，AI 再刪除整個 `workspace/<NNN-slug>/` 二級資料夾、移除 `PROGRESS.md` 中的對應導航連結，並**於正式資料夾 `videos/<NNN-slug>/` 內建立 `README.md` 撰寫該支影片介紹**（包含主題摘要、基本規格、分鏡導覽與技術／查證重點；未確認完成前不預先新增）後 commit & push。

---

## 二、外部素材投遞與流向規則（根目錄 `upload/` 優先）

使用者可將任何要讓 AI 讀取或放進影片的外部檔案（圖片、音樂、CSV/JSON 數據表、文章筆記等）直接放入**根目錄一級資料夾 [`upload/`](../upload/README.md)**：

- **取用後即清空 `upload/`**：AI 先清點本次要取用的檔案並與使用者核對；處理完畢後一律移走或刪除，**不留存於 `upload/`**（僅保留 `upload/README.md`）。
- **正式畫面圖片與數據檔**：透過 `python3 scripts/prepare_assets.py --video <NNN-slug> --files ...` 自動壓縮轉 WebP 並整理至 `videos/<NNN-slug>/assets/`，確保刪除臨時工作區後成品完全獨立不破圖。
- **納入全站共用 BGM 曲庫之音樂**：透過 `python3 scripts/compose_bgm.py --import-upload ...` 響度標準化後移入 `library/bgm/tracks/` 並註冊至 `library/bgm/manifest.json`。
- **僅供討論期間暫存參考之草檔**：由 AI 讀取摘要寫入 `PLAN.md`（若討論階段仍需暫存對照，可暫放 `workspace/<NNN-slug>/assets/`），待使用者確認影片完成後隨整個二級資料夾一併刪除，不佔正式目錄空間。
- **檔案體積提醒**：文字稿、數據表與輕量圖片直接放入即可；高解析圖片會由 `prepare_assets.py` 自動壓縮瘦身。

---

## 三、`workspace/<NNN-slug>/PLAN.md` 標準範本

新建影片工作區時，請依以下精簡架構建立 `workspace/<NNN-slug>/PLAN.md`：

```markdown
> 【臨時文件】本檔案與所屬 `workspace/<NNN-slug>/` 資料夾（含 `assets/`）僅供本支影片討論與製作追蹤使用，待使用者明確確認影片完成後即整份刪除。

# 影片製作計畫：<NNN-slug> — <影片標題>

## 1. 基本規格
- **影片 ID**：`<NNN-slug>`
- **目前狀態**：`討論中`（可選：`討論中` / `配音對齊中` / `製作中` / `待驗收`）
- **畫面比例與時長**：`16:9`（`1920×1080`，`60fps`）· 預計約 `25s`
- **美學主題**：`science-blue`
- **人聲配音**：`無`（或註明引擎、聲線代碼、語速與時間軸模式）
- **背景氛圍音（BGM）**：`science-pulse`

## 2. 進度追蹤
- [ ] 主題定位與分鏡結構定案
- [ ] 外部素材清點（見下方第 3 節）
- [ ] 配音定位與口播稿審核（若含人聲，依 `docs/VOICEOVER.md` Checkpoint 1 & 2）
- [ ] 生成人聲旁白與精準時間碼（若含人聲）
- [ ] 實作 `videos/<NNN-slug>/video.js`、`meta.json`、`subtitles.json` 並註冊 `manifest.json`
- [ ] 通過 `scripts/verify.py --video <NNN-slug>` 零錯誤與 Contact Sheet 視覺自檢
- [ ] 使用者最終驗收確認 → 刪除 `workspace/<NNN-slug>/`、建立 `videos/<NNN-slug>/README.md` 並清理 `PROGRESS.md` 導航

## 3. 外部素材清點（`assets/`）
- （若無則填「無」；若有則條列檔名、用途與是否需複製至正式目錄）

## 4. 分鏡與口播／字幕草案
| 分鏡 (`chapter`) | 畫面構想與動態重點 | 口播稿 (`text`)／字幕 (`display`) | 預計秒數與音效 |
| :--- | :--- | :--- | :--- |
| `01-hook` | ... | ... | ... |

## 5. 討論決策紀錄
- YYYY-MM-DD：記錄已拍板項目與待確認問題。
```
