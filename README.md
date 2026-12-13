# CodeReel Studio

**專為大語言模型（LLM）程式碼生成影片打造的靜態製作、放映與片庫管理平台。**

CodeReel Studio 以時間軸驅動 Canvas 2D、選用的 Three.js / WebGL 2 圖層與 Web Audio。每一格都能由指定時間重新計算。網站使用原生 ES Modules，可直接在 GitHub Pages 放映，並附有導演手冊、無頭瀏覽器驗證和離線算圖工具。

---

## 《雲山巨城》如何把一萬戶人家藏進山裡？

[互動航拍手記](https://reymnbvv-crypto.github.io/videos/docs/examples/cloud-city/)　·　[即時劇院](https://reymnbvv-crypto.github.io/videos/#/video/010-cloud-city)　·　[4K 航拍圖錄](https://reymnbvv-crypto.github.io/videos/videos/010-cloud-city/stills/index.html?t=16.0833)　·　[作品介紹與十段航線](videos/010-cloud-city/README.md)

[![雲山巨城，船艉旗手回旗時的飛艇和山城](docs/examples/cloud-city/2538-now.webp)](https://reymnbvv-crypto.github.io/videos/docs/examples/cloud-city/)

這段 54 秒的 Three.js 長鏡頭飛過 2.26 公里。拖動分隔線比較山城、渡槽和飛艇的兩版實景。在[第 1,736 格](https://reymnbvv-crypto.github.io/videos/docs/examples/cloud-city/#flight)看飛行方向和鏡頭朝向為何分開，或[單聽飛艇的笛聲](https://reymnbvv-crypto.github.io/videos/docs/examples/cloud-city/#water)。文末記錄了如何用五組對照找出 [MP4 黑閃的解法](https://reymnbvv-crypto.github.io/videos/docs/examples/cloud-city/#mp4)。

## 跟著《紙鯨》做一部無配音短片

[流暢播放《紙鯨》](https://reymnbvv-crypto.github.io/videos/#/video/009-paper-whale?watch=1)　·　[即時劇院](https://reymnbvv-crypto.github.io/videos/#/video/009-paper-whale)　·　[十章製作指南](https://reymnbvv-crypto.github.io/videos/#/guide)　·　[同規格新片提示詞](docs/CINEMATIC.md#沿用紙鯨規格委託新片)　·　[五段企劃表](https://reymnbvv-crypto.github.io/videos/#/guide/plan)　·　[三十鏡製作手記 PDF](docs/cinematics/Paper-Whale.pdf)

[![紙鯨與金魚從倒懸的山城下方游過](docs/cinematics/frames/cover.webp)](https://reymnbvv-crypto.github.io/videos/#/guide)

第一次看，建議選「流暢播放」。三分鐘的 720p60 MP4 保留原始電影混音，可切換繁中聲音字幕、選鏡和下載。按「看這一鏡的幕後」能從同一秒進入即時劇院。劇院的「流暢播放」也會記住當前時間。

1. 看[第 18 鏡的機位圖](https://reymnbvv-crypto.github.io/videos/#/video/009-paper-whale?tab=study&t=103.55&mode=camera)。劇院「幕後」可逐鏡閱讀動作設計、拖曳分鏡對照、切換線框和圖層，再從對應函式看實作。
2. 在[聲音章](https://reymnbvv-crypto.github.io/videos/#/guide/sound)比較兩版入水，進劇院單聽配樂、環境及動作。一般播放只載入混音。幕後的預覽設定不會寫進匯出檔。
3. 用[五秒摺紙範例](docs/examples/FOLD.js)開始，或在企劃表下載 `PLAN.md` 和複製提示詞。完整做法見[程式動畫導演手冊](docs/CINEMATIC.md)和[《紙鯨》三十鏡實例](docs/examples/PAPER-WHALE.md)。
4. 要在本機反覆練習，可[製作獨立練習包](docs/cinematics/MODELING.md#直接練習兩種摺角)，用兩段五秒動畫比較摺角，再於副本裡修改和匯出作品。

## 核心特色

- **零建置純靜態片庫**：原生 HTML5 / CSS / ES Modules，開啟 GitHub Pages 即可於電腦或手機即時瀏覽，單一儲存庫可輕鬆管理數十至上百支獨立影片。
- **專業劇院播放器**：
  - **決定性時間軸渲染**：所有畫面皆由純函式 `render(ctx, t, env, state)` 計算，進度條拖曳（Scrubbing）、暫停、多段倍速（`0.25x`～`2x`）與逐格預覽（`←` / `→` 精準至 `1/fps`）完全零漂移。
  - **全螢幕沉浸控制列（HUD）**：進入全螢幕時自動隱藏游標與底部漸層控制列（播放中靜止 2.5 秒自動淡出），滑鼠移動即喚醒並附明確「退出全螢幕」按鈕。
  - **分鏡章節標記**：進度條直接顯示分鏡分隔線與懸停章節預覽。
  - **多比例自動適配**：原生支援 `16:9`（預設）、`9:16`、`1:1`、`4:3`、`21:9`。
  - **三軌變速不變調混音引擎與 BGM 曲庫**：內建 16 種現代程式合成音效（SFX）、5 種氛圍背景音預設，並支援**離線多聲部原創固定旋律 BGM 共用曲庫（`library/bgm/`）**（1x 無縫循環＋倍速保調、中頻避讓人聲母帶）、`edge-tts` 人聲旁白與動態降音（Dynamic Ducking），以及**純淨曲庫試聽分頁（`#/bgm`）**與**播放器即時試配 BGM＋一鍵還原原片設定**。
  - **圖片、數據表格與 6 套預製版型**：原生支援照片、AI 生成圖與外部 CSV/JSON 數據表同源預載解碼（零漏圖、無 CORS 匯出問題），內建 `drawImageFrame`、`drawCalloutPin`（照片標註引線）、`drawDataTable` 與 6 套響應式預製圖文版型。
  - **3D 預覽**可自動調整解析度，或手動切換「輕量預覽」和「原生檢視」。支援攝影機軌跡、三點燈光、物理材質與 GLB 動畫。一般 2D 影片無須載入 Three.js。
  - **互動字幕與匯出**支援電影底條與短影音字卡、點擊字幕跳轉及下載 `.srt`。瀏覽器可逐格編碼 MP4，選段、調整解析度、影格率與影音位元率，試算本機速度並分段續算。切換分頁暫停，回來後自動繼續。一般全片模式提供即時錄製備援。支援的場景可獨立指定超採樣倍率，詳見[在劇院匯出《雲山巨城》](docs/RENDERING.md#在劇院匯出雲山巨城)。
- **片庫與曲庫管理體驗**：頂部 `片庫 / BGM 曲庫 / 製作指南` 獨立分頁切換、搜尋、分類、標籤、畫面比例、狀態標記（已完成／草稿／封存）、精選（✦）、旁白標記（🎙 旁白）與本機收藏（★）、亮／暗雙主題切換、真實 Canvas 縮圖與懸停微預覽，以及每支影片的原始碼、配音聲線與生成 Prompt 紀錄檢視。
- **短提示詞也能高質感**：內建 6 套美學主題、圖文數據視覺元件庫、一級外部素材收件匣 `upload/`、[`docs/DIRECTOR.md`](docs/DIRECTOR.md) AI 導演製作規範、[`docs/VOICEOVER.md`](docs/VOICEOVER.md) 配音規範、[`docs/BGM.md`](docs/BGM.md) 作曲入庫規範，以及 `scripts/verify.py` 自動化驗證腳本。

---

## 快速開始

### 1. 本機預覽
本專案無須安裝任何前端依賴或執行打包：

```bash
python3 -m http.server 8000
```
接著用瀏覽器開啟 `http://localhost:8000` 即可瀏覽片庫、試聽 `#/bgm` 曲庫與放映影片。

從片庫點「3D 校準室」或開啟 `http://localhost:8000/#/lab/orbit`，可播放 5 秒的《星軌儀》，切換預覽品質並試匯出。這個場景獨立於正式片庫。

安裝 Python、Playwright、Chromium 和 FFmpeg 後，也可從專案根目錄逐格輸出 H.264 / AAC MP4。詳見 [3D 製作與離線算圖](docs/RENDERING.md)。

```bash
python3 scripts/render_mp4.py --fixture --output renders/orbit.mp4
python3 scripts/render_mp4.py --video 005-media-bgm-showcase --start 2 --duration 5 --output renders/clip.mp4
```

### 2. 部署到 GitHub Pages
1. 進入 GitHub 儲存庫的 **Settings → Pages**。
2. **Build and deployment → Source** 選擇 **Deploy from a branch**。
3. Branch 選擇 `main`、資料夾選擇 `/ (root)` 並儲存。
4. 等待數十秒後即可透過專屬 Pages 網址隨時看片，日後只要 `git push` 新增影片或新曲就會自動更新！

---

## 在 Antigravity Remote 創作新影片

在 Antigravity Remote 模式中，只需直接下達簡短指令即可（Agent 會自動讀取 [`AGENTS.md`](AGENTS.md)、[`docs/DIRECTOR.md`](docs/DIRECTOR.md)、[`docs/VOICEOVER.md`](docs/VOICEOVER.md) 與 [`docs/BGM.md`](docs/BGM.md)）：

- **預設橫式影片（16:9・無旁白＋程式音效＋字幕）**：
  > 「幫我做一支 25 秒介紹 HTTP/3 QUIC 原理的影片」
- **直式短影音（9:16）**：
  > 「做一支 9:16、18 秒的短影音，介紹費曼學習法」
- **帶外部照片／規格表（透過 `upload/`）與原創曲庫 BGM**：
  > 把照片或 CSV 丟進根目錄 `upload/`，接著說：「把 `upload/` 裡的船艦照片與規格表做成一支介紹短片，搭配曲庫的《海洋紀年》配樂並用 `yunxi` 配音」
- **譜寫新的固定旋律原創 BGM 入庫**：
  > 「幫我譜寫一首懸疑偵探風的固定旋律 BGM 放進 `library/bgm/` 曲庫」

Agent 完成後會自動執行驗證並擷取關鍵影格拼貼圖（Contact Sheet）進行視覺審查，確認構圖與排版無誤後再提交推送。

---

## 外部素材投遞（`upload/`）與原創 BGM 曲庫（`library/bgm/`）

### 1. 一級素材投遞區（`upload/`）
所有外部圖片、音樂、CSV/JSON 數據表或參考文檔皆直接丟進根目錄 [`upload/`](upload/README.md)：
- 正式圖片與數據檔由 `python3 scripts/prepare_assets.py --video <video-id> --files ...` 自動壓縮轉輕量 `.webp` 移轉至 `videos/<video-id>/assets/`。
- 外部音樂可由 `python3 scripts/compose_bgm.py --import-upload <檔名> --id <曲庫ID> --title "<曲名>"` 標準化轉檔匯入共用曲庫。
- **取用後即移走或刪除、絕不留存於 `upload/`**（僅永久保留 `upload/README.md`）。

### 2. 原創固定旋律 BGM 作曲與共用曲庫（`library/bgm/`）
完整規範見 [`docs/BGM.md`](docs/BGM.md)。使用 FluidSynth（真實 GM 樂器 SoundFont）＋ NumPy 雙引擎離線渲染無縫循環原創配樂：

```bash
# 一鍵冪等補裝 ffmpeg / fluidsynth / SoundFont / numpy / mido
bash scripts/setup_bgm.sh

# 依樂譜渲染單曲入庫（自動更新 library/bgm/manifest.json）
python3 scripts/compose_bgm.py --score library/bgm/scores/maritime-chronicle.json

# 重新渲染全部曲庫樂譜
python3 scripts/compose_bgm.py --all
```

---

## 人聲配音工作流教學（`edge-tts` 全自動路線）

完整協作規範請見 [`docs/VOICEOVER.md`](docs/VOICEOVER.md)。凡涉及人聲配音，系統預設採用 **先有聲、再配畫（Voice-First）** 原則；若為既有影片補配音，預設採 **模式 A（依真實人聲長度彈性微調分鏡切點與總時長）**，男聲首選原聲 `yunxi` 與 `yunjian`。

```bash
# 一鍵冪等補裝 edge-tts / zhconv / ffmpeg 並即時探測推薦中文神經語音
bash scripts/setup_voiceover.sh

# 生成 audio/voiceover.mp3、精準 subtitles.json 與建議分鏡切點
python3 scripts/tts.py --video 005-media-bgm-showcase
```

---

## 影片計畫工作區（`workspace/`）

凡開始規劃一支影片（除明確要求直接完成且無須討論／無配音問題外），AI 會預設建立 `workspace/<NNN-slug>/PLAN.md` 並在 `PROGRESS.md` 掛上活躍導航（詳見 [`workspace/README.md`](workspace/README.md)）：

- **討論持續追蹤**：分鏡構想、配音定位、口播稿對照表與進度清單會隨討論同步更新，跨對話無縫接手。
- **兩段式防誤刪結案**：初版製作與驗證完成後先標記 `待驗收` 並保留工作區供試看微調；**等你明確確認影片完成後**，AI 再刪除該支影片專屬的 `workspace/<NNN-slug>/` 二級資料夾、於正式資料夾補上 `videos/<NNN-slug>/README.md` 影片介紹，並清理 `PROGRESS.md` 導航。

---

## 專案目錄結構

```text
videos/
├── index.html                  # 單頁應用入口（片庫、曲庫、指南及劇院）
├── styles.css                  # 亮暗雙主題設計系統、全螢幕 HUD 與響應式樣式
├── app/
│   ├── main.js                 # 狀態持久化（主題/收藏/狀態覆寫）與 Hash 路由
│   ├── gallery.js              # 片庫篩選、旁白徽章、真實縮圖與懸停預覽、提示詞彈窗
│   ├── bgm-library.js          # #/bgm 純淨 BGM 曲庫試聽頁面與引用代碼複製
│   ├── guide.js / guide.css    # 十章圖解、雙版本試聽、互動摺紙及短片企劃表
│   ├── study.js                # 劇院同步幕後、分軌試聽與鏡次程式定位
│   ├── export-dialog.js        # 劇院匯出設定、試算與續算進度
│   └── player.js               # 劇院播放器、即時試配／還原原片 BGM、全螢幕 HUD 與檢視側欄
├── engine/
│   ├── core.js                 # 分鏡時間軸、緩動/彈簧曲線、PRNG、虛擬攝影機與比例表
│   ├── themes.js               # 6 套美學主題與動態光影背景
│   ├── assets.js               # 圖片解碼與外部 CSV/JSON 數據統一預載管線
│   ├── components.js           # 中英混排、圖片畫框、標註引線、數據表格與 6 套預製版型
│   ├── audio.js                # 三軌混音、曲庫無縫循環＋倍速保調、即時試配還原與母帶保護鏈
│   ├── subtitles.js            # 雙樣式字幕疊加與 .srt 匯出
│   ├── render-session.js       # 劇院、縮圖與匯出的獨立狀態和資源管理
│   ├── three.js / glb.js       # 選用 3D 圖層、攝影機、燈光、材質與模型動畫
│   ├── exporter.js             # 混音、即時錄製備援與下載
│   ├── export-settings.js      # 檢查解析度、影格、位元率與續算識別
│   ├── export-probe.js         # WebGL 尺寸上限與實景試算
│   ├── export-cache.js         # 本機分段暫存、還原與清理
│   └── export-mp4.js           # WebCodecs 逐格編碼與 MP4 封裝
├── library/bgm/                # 共用固定旋律 BGM 曲庫（manifest.json / scores / tracks）
├── upload/                     # 一級外部素材統一投遞區（僅保留 README.md，取用後清空）
├── docs/
│   ├── DIRECTOR.md             # AI 導演與高質感程式碼影片創作手冊
│   ├── CINEMATIC.md            # 程式動畫導演手冊與幕後介面
│   ├── cinematics/             # 十章技術說明、指南資料與影片圖版
│   ├── examples/               # 雲山巨城航拍手記、MP4 自測、紙鯨案例與五秒摺紙模組
│   ├── RENDERING.md            # 3D 製作、品質切換與離線算圖
│   ├── VOICEOVER.md            # 人聲配音工作流、2 階段協作檢查點與對拍規範
│   └── BGM.md                  # 自製固定旋律 BGM 作曲引擎、曲庫管理與試配規範
├── workspace/
│   └── README.md               # 製作中影片計畫（workspace/<NNN-slug>/PLAN.md）工作區規範
├── scripts/
│   ├── setup_voiceover.sh      # 一鍵冪等補裝 edge-tts / zhconv / ffmpeg 與聲線探測
│   ├── setup_bgm.sh            # 一鍵冪等補裝 ffmpeg / fluidsynth / SoundFont / numpy / mido
│   ├── compose_bgm.py          # 離線雙引擎固定旋律 BGM 作曲與外部音樂入庫腳本
│   ├── prepare_assets.py       # upload/ 圖片自動縮放轉 WebP 與數據歸檔（自動清空原檔）
│   ├── verify.py               # Playwright 無錯誤驗證、BGM/素材檢查與關鍵影格視覺自檢
│   ├── verify_export.py        # 解碼匯出成品，核對影格、音效時間與分頁暫停續錄
│   ├── verify_export_advanced.py # 4K、選段、超採樣、試算與跨分頁重載續算
│   ├── verify_export_dialog.py # 劇院面板操作及實景 MP4 測試
│   ├── guide_stills.py         # 重繪製作指南的示例圖與封面
│   ├── version_video.py        # 同步影片內的靜態相依模組版本
│   ├── fixtures/orbit/         # 3D 校準室的場景和規格
│   ├── render_mp4.py           # Chromium 逐格繪製，FFmpeg 編碼
│   └── tts.py                  # edge-tts 人聲旁白生成、環境探測、零漂移混音與對拍腳本
├── videos/                     # 正式影片目錄與 manifest.json 索引
├── AGENTS.md                   # 協作與開發總規範
└── PROGRESS.md                 # 跨對話進度交接紀錄
```

---

## 播放器快捷鍵

| 快捷鍵 | 功能 |
| :--- | :--- |
| `Space` | 播放 / 暫停 |
| `←` / `→` | 上一格 / 下一格（逐格微調 `1/fps`） |
| `Shift` + `←/→` | 倒退 / 快轉 1 秒 |
| `C` | 快速開關字幕 |
| `M` | 靜音切換 |
| `F` | 切換全螢幕 |

---

## 開發與自動化驗證指令

跨版本比較請參閱 [Studio 2.0 架構盤點與效能基準](docs/BENCHMARK.md)。效能測試使用獨立的 Chromium 分頁與本機字型，匯出完成後會解碼核對影格及音訊。若只想量測播放、混音與 WebGL 合成，可加上 `--skip-export`。

```bash
# 語法檢查所有 JavaScript 與 Python 模組
node --check engine/*.js app/*.js videos/*/*.js
python3 -m py_compile scripts/*.py

# 驗證片庫、#/bgm 曲庫、圖片素材、試配還原流程與所有影片，輸出 Contact Sheet
python3 scripts/verify.py --all --screenshot-dir /tmp/codereel-qa

# 以 Chromium 和 FFmpeg 驗證逐格與即時匯出，含取消重試及無音軌輸出
python3 scripts/verify_export.py
python3 scripts/verify_export_advanced.py
python3 scripts/verify_export_dialog.py --gl-egl  # 加上 --full 會在《雲山巨城》實算三種倍率並解碼

# 渲染狀態釋放、3D 合成與模型、劇院校準室、離線選段和取消
python3 scripts/verify_sessions.py
python3 scripts/verify_three.py
python3 scripts/verify_glb.py
python3 scripts/verify_orbit.py
python3 scripts/verify_render_mp4.py

# 劇院幕後、製作指南、片庫封面與三分鐘正片的相容性
python3 scripts/verify_study.py
python3 scripts/verify_guide.py
python3 scripts/verify_screening.py
python3 scripts/verify_paper_whale.py

# 量測全片庫，或用既有長片測試 180 秒原生解析度連續匯出
python3 scripts/benchmark.py --output run.json
python3 scripts/benchmark.py --video 006-climate-hygiene --stress --output long-run.json

# 僅快速驗證單支新製作或剛修改的影片
python3 scripts/verify.py --video 005-media-bgm-showcase

# 清點 upload/ 待取用素材 / 檢查配音與 BGM 環境
python3 scripts/prepare_assets.py --list
python3 scripts/tts.py --check-env
python3 scripts/compose_bgm.py --check-env
```
