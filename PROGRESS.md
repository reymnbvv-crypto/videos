# PROGRESS.md — CodeReel Studio 開發進度與交接紀錄

## 1. 目前檔案架構
- `README.md`：繁體中文專案說明、快速預覽、GitHub Pages 部署、AI 創作範例與驗證指令。
- `AGENTS.md` / `docs/DIRECTOR.md` / `docs/VOICEOVER.md` / `docs/BGM.md`：專案最高開發規範、AI 導演創作手冊、人聲配音與原創 BGM 曲庫協作規範。
- `index.html` / `styles.css`：零建置單頁應用入口與亮暗雙主題設計系統（放映室炭黑／編輯桌紙白）。
- `app/`：`main.js`（路由 `#/`、`#/bgm`、`#/video/:id`、`#/guide`、`#/lab/orbit` 與狀態持久化）、`gallery.js`（片庫篩選、真實縮圖與懸停預覽、提示詞彈窗）、`bgm-library.js`（純淨 BGM 曲庫試聽頁）、`player.js`（劇院播放器、混音器即時試配／一鍵還原原片 BGM、5 分頁側欄）、`export-dialog.js`（劇院匯出、試算與進度）、`screening.js`（原生 MP4 播放、時間連結和選用聲音字幕）、`study.js`（跟著時間前進的鏡次說明、視圖、分軌試聽和來源定位）、`guide.js` 與 `guide.css`（製作指南與企劃練習）。
- `docs/CINEMATIC.md`、`docs/cinematics/` 與 `docs/examples/`　十章導演手冊、對照圖、五秒 3D 範例、《紙鯨》30 鏡實例、《雲山巨城》互動航拍手記與 MP4 自測。
- `engine/`：`core.js`、`themes.js`（6 套美學主題）、`assets.js`（圖片解碼與 CSV/JSON 統一預載）、`components.js`（含 `drawImageFrame`/`drawCalloutPin`/`drawDataTable` 與 6 套預製圖文數據版型）、`audio.js`（三軌混音、曲庫引用、1x 無縫循環＋倍速保調、即時試配／還原原片與母帶保護鏈）、`subtitles.js`、`render-session.js`（狀態與釋放）、`three.js` 與 `glb.js`（選用 3D）、`exporter.js` 與 `export-*.js`（匯出規格、裝置試算、分段快取、逐格 MP4 與即時錄製備援）。
- `library/bgm/`：全站共用固定旋律 BGM 曲庫（`manifest.json` 索引、`scores/*.json` 可編輯多聲部樂譜與 `tracks/*.mp3` 無縫循環母帶；已入庫 5 首原創曲：`maritime-chronicle`、`prism-discovery`、`atelier-breeze`、`apex-overdrive`、`corridor-capers`）。
- `upload/`：一級外部素材統一收件匣（僅永久保留 `upload/README.md`，素材經取用最佳化移轉後即清空不留存）。
- `workspace/`：`README.md` 規範與範本；存放製作中影片之專屬臨時工作區 `workspace/<NNN-slug>/`（含 `PLAN.md` 與選配暫存素材），待使用者明確確認完成後刪除並於正式資料夾補上 `README.md`。
- `scripts/`：`pack_practice.py`（《紙鯨》離線練習包）、`setup_voiceover.sh`、`setup_bgm.sh`、`compose_bgm.py`（FluidSynth＋NumPy 雙引擎離線作曲與外部音樂標準化入庫，含史詩混合交響音色）、`prepare_assets.py`（`upload/` 圖片縮放轉 WebP／數據檔歸檔並自動清除原檔）、`verify*.py`、`tts.py`、`benchmark.py`、`render_mp4.py`（FFmpeg 算圖與無損混音）、`inspect_quality.py`（逐格量測壓縮損失）、`screening_mp4.py` 與 `mp4_tracks.py`（網站版轉檔、原畫質離線章節與字幕封裝）、`fixtures/orbit/`（3D 校準場景）。
- `videos/`：`manifest.json` 索引、`012-fault-line`（《錯層》，52 秒無字動畫，`draft`，雙畫質放映、4K 劇照、分鏡及三條聲音分軌）、`011-grid-and-light`（《格律與光》，15 秒純 Canvas 2D 審美 Showreel，`published`，含正式 `README.md`、120 BPM 自製配樂與斜切亮暗封面）、`010-cloud-city`（《雲山巨城》，54 秒 Three.js 連續航拍，`published`，含正式介紹、Blender 模型、4K 圖錄與聲音分軌）、`009-paper-whale`（三分鐘 3D 動畫《紙鯨》，`published`，含正式 `README.md`）、`008-dorm-unflushed-life`（16:9 虛構敘事・170.5s `yunxi` 動態敘事人聲＋`corridor-capers`＋17 張連環 AI WebP 插畫・`published` 含正式 `README.md`）、`007-f1-2025-title-race`（9:16 炭黑夜賽・116.4s 無旁白＋`apex-overdrive`＋6 張實選圖＋24 站 CSV 滿版動態追焦總分攀升圖 v2・`published` 含正式 `README.md`）、`006-climate-hygiene`（16:9 暖白雜誌風・274.0s `yunxi` 原聲＋`atelier-breeze`・`published` 含正式 `README.md`）、`005-media-bgm-showcase`（16:9 科普藍・56.5s `yunxi` 原聲＋圖片/CSV/6版型/原創 BGM 新系統校準示範片・`draft` 含正式 `README.md`）、`004-sword-duel`（16:9 暗夜剪影流光・34s 劍決動作片 v2・`published` 含正式 `README.md`）、`003-etops-history`（16:9 航空航圖藍・273.5s `published` 含正式 `README.md`）、`001-quantum-superposition`、`002-deep-work-rule`、`000-studio-welcome`。
- `.gitignore` / `.nojekyll` / `PROGRESS.md`：忽略 Python 快取及 `renders/` 本機算圖成品、停用 GitHub Pages Jekyll 慢速建置與跨對話進度交接紀錄。

## 2. 已完成功能
- **《錯層》M6　雙畫質放映與 4K 劇照**　全片 52 秒、22 鏡、3,120 格。原生畫面和 48 kHz 混音已輸出。網站 1080p60 與 720p60 共用母片 AAC，無字幕。第 717 格可檢視中空水塔，30 張 4K 劇照提供 11 組對照。劇院六格、倒拖構圖、幾何、全長解碼與播放、切換畫質和三軌試聽均已驗證。雲端 Chromium 仍有顯示掉格，詳見製片紀錄。
- **《錯層》M5　原創配樂與聲音**　《逆雨》、雨城與動作聲均可獨立試聽，三條 48 kHz 分軌與劇院六格驗證通過。兩版等響度對照後採分段平衡，12 刀定位全數吻合。匯出無損混音 −17.0 LUFS、−2.4 dBTP，補償劇院 480 個取樣的延遲，52 段均對齊原始混音。
- **《錯層》M4　鏡城、火種與餘雨**　完成 22 鏡。祭壇升起時轉動指環，火種點亮三處舊切面，再推向水面人影。依回饋重做水塔上下半筒、補強環與內側水位，25 條垂直測線均直抵底板。劇院六格、幾何、40 點倒拖及 72 格 1080p60 火浪試片通過。
- **《錯層》M3　實體斬擊、連斬與錯層**　完成切面封口、分塊、碎屑與水幕。12 個斜面切出 43 塊辦公樓立面。第 1650、1651 格為黑白網點衝擊，回彩後到第 1680 格才開始滑落。幾何測試、35 點倒拖、劇院六格及 96 格 1080p60 連斬試片通過，EGL 該段約 1.39 格／秒。
- **《錯層》M2　雨城與施術者**　建立 3D 濕街、天橋、辦公樓和塔群，繪製原創人物、指節、瓷環與凸面鏡折射。劇院抽格及 22 鏡倒拖通過，攝影機、可見網格與 2D 繪圖座標一致，640 × 360 最大平均色差 0.019／255。第 32–48 秒暫用分鏡。
- **《錯層》M1　剪接與動態分鏡**　22 鏡共用 shots.js 的絕對時間與斬擊格號。無聲分鏡 960 × 540、12 fps，完整匯出 624 格並查看色塊構圖。劇院六格、倒拖步進及版號驗證通過。
- **《格律與光》2D 前端審美 Showreel 直接發布結案**　2026-12-18 依使用者要求直接製作、發布並結案（[`videos/011-grid-and-light/README.md`](videos/011-grid-and-light/README.md)）。全片 15.00 秒、120 BPM（900 格），零外部圖片素材：串連 PRNG 棉紙纖維／陽極碳黑紋理、12 欄瑞士網格與套色遮罩大標、彈性便當格與模擬游標三連點擊、數學置中貝茲切線與過衝頻閃競速軌、45.6% 斜切亮暗雙世界磨砂光學掃描（純海報封面 `10.75s`），並以純 Python `audio/compose.py` 合成 `-16.4 LUFS` 原創對拍配樂。已通過 `version_video.py`（`d97c1865f16a`）、0 像素誤差決定性比對、`scripts/verify.py` 與全五幕截圖視覺自檢。
- **《雲山巨城》正式結案**　2026-12-13 使用者確認完成。影片和片庫皆為 `published`，移除臨時工作區，補上[作品介紹與十段航線](videos/010-cloud-city/README.md)。正片沿用即時劇院，場景版號 `cf48d3437245`。依使用者決定未重啟長時間檢查或全長母帶，未掛載網站 MP4。
- **[航拍技術手記](https://reymnbvv-crypto.github.io/videos/docs/examples/cloud-city/)**　從 `#/guide` 進入。三組初版機位對照、定稿逐格仰角和航速、四段分軌試聽、兩面旗、超採樣與 MP4 黑閃實驗。結案時複驗版號、航線、圖錄及劇院六格。`verify_guide.py` 涵蓋十章和手記的觸控、版面及試聽區間。
- **M16　逐格 MP4**　原機兩輪無黑色測試圖，畫布直送配自動編碼有 4/48 和 13/120 格異常。3D 預設改用獨立 RGBA 像素配自動編碼，兩輪均零異常，實片重匯正常。保留 2D 直送和可選的相容模式。舊 3D 直送快取隔離。裝置總負載無法確認編碼器。另有[本機 MP4 檢查頁](docs/examples/mp4-check.html)。
- **M12–15　聲音、近景和圖錄**　依機件位置和 12 個山谷反射點製作《引水入雲》、環境及動作分軌，驗證 154 段聲路。[分軌重製](docs/RENDERING.md#下載用的立體聲分軌)可另存五份無損聲音。貨廂、艇艉旗號在 1080p 下分別有 61 與 125 格連續通過尺寸及視線檢查。[圖錄](docs/RENDERING.md#4k-航拍圖錄)含 18 張 4K 劇照和 3 張鏡頭效果對照，封面取第 965 格。
- **M7–11　定稿實景和航速**　21 個街坊、五處上城共 10,772 棟民居，4,224 段懸街。重製群峰、客運索道、飛艇、港口、水輪連桿、船隻、三座浮島與天光。航線全長 2,258.66 公尺，按速度積分定位，28.93 秒達 82.79 m/s。實景檢查含終點共 3,241 個時點，近景另以高畫質與 135° 快門抽格檢查。
- **M6　[劇院匯出工具](docs/RENDERING.md#在劇院匯出雲山巨城)**　可選尺寸、速率、區間、試算各倍率與分段續算。實測 1080p60 每軸 2、3、4 倍，1440p60 每軸 3 倍，4K60 每軸 2 倍的短段。回歸見 `verify_export_advanced.py`、`verify_export_dialog.py`。離線支援 `--frame-cache` 和 `--png-source`，劇院支援多畫質放映。
- **M1–5　[比例分鏡、原生模型與前期試片](docs/RENDERING.md#雲山巨城的連續航線)**　完成 12 fps 動態分鏡和初剪、Blender 與 GLB 模型、航線與速度視圖、圖層拆解、18 秒有聲預映、聲音與壓縮檢查。已實測 EGL 軟體算圖、無損續算與重算一致性。
- **《紙鯨》正式結案**　2026-12-12 獲使用者確認，片庫及影片資料改為 `published`，整理[影片介紹](videos/009-paper-whale/README.md)並移除臨時工作區。導演手冊新增[同規格新片提示詞](docs/CINEMATIC.md#沿用紙鯨規格委託新片)，可選是否使用 Blender。已驗證劇院、分鏡關鍵格和版號。
- **第三章有聲摺角比較**　`#/guide/modeling` 的 5 秒影片能切換原作、淺摺和左右並排，按鍵停在 2.90 秒。1920 × 540 的影片左右各放一個版本，共用同一格和同一條聲音。展開時才取用約 1.47 MB 的短片。`scripts/verify_guide.py` 已檢查停用 WebGL 的觸控操作、字幕、版號和離開釋放。另測過 3D 失敗和影片首次請求 404 的重試。
- **五秒可修改練習包**　[建模章](docs/cinematics/MODELING.md#直接練習兩種摺角) 說明如何使用 `scripts/pack_practice.py` 重建《紙鯨》和《摺一張河》兩部片的練習片庫。`START.html` 能在同一秒比較 0.92 和 0.48 弧度，兩支 1080p60 各 300 格，沿用同一條 AAC。實際解壓、修改成 0.70 弧度、檢查第 174 格，再以副本跑完片庫測試。正式片庫維持十部。
- **《紙鯨》完整 MP4 和流暢播放**　母帶 1920 × 1080、60 fps、10,800 格。原畫質章節版保留原始影音封包。網站版 1280 × 720、60 fps、86.7 MB，沿用同一條 AAC 音軌。全片 −15.8 LUFS，真峰值 −2.3 dBTP。片庫與劇院可切換至 `?watch=1`，可在無 WebGL 時播放、選鏡、開關字幕、下載和分享指定時間。停用 WebGL，單獨重播三分鐘，30 鏡和 41 句字幕全部出現，雲端 Chromium 等候資料 0 次，掉 43 格。[製作與驗證指令](docs/RENDERING.md) 可用於後續作品。
- **劇院高負載播放**　喇叭預覽向 Web Audio 請求 18 ms 緩衝。與雨巷逐格算圖同時測試，兩次背景 30 秒的旁白分別前進 29.994 和 30.029 秒。匯出仍使用獨立時鐘。片庫、劇院、混音、幕後和匯出引用同版音訊模組。圖文影片在瀏覽器空閒時依序準備常用字級。兩次高負載測試中，1,150 ms 停頓後的首格都與旁白對齊。
- **第六階段里程碑　離線分鏡手記**　[16 頁 PDF](docs/cinematics/Paper-Whale.pdf) 含 30 組同秒圖版、聲音落點、實測穿海波形、展紙與五段練習。已核對 120 個鏡次連結、兩組 QR 碼、字形及按需下載。另從空白片庫依照建模章完成劇院和 5 秒 1080p60 匯出，實際解碼 300 格。
- **第六階段里程碑　製作指南與導演手冊**　`#/guide` 有十章互動圖版、兩版穿海試聽、可拆解的五秒摺紙示範與可下載企劃。`scripts/verify_guide.py` 驗證幕後連結、30 鏡案例、範例、企劃表、行動裝置和停用 WebGL 的狀況。片庫先顯示預算好的封面，指向時才啟動 3D。全站十部影片及五首曲庫驗證通過。
- **第六階段里程碑　劇院幕後**　所有影片可複製鏡次提示詞及連結。《紙鯨》30 鏡支援成片、動態分鏡、左右比對、線框、素模和機位，另有 7 層開關、14 個定位點、聲音分軌和原始碼跳轉。`scripts/verify_study.py` 已驗證交錯載入、真實瀏覽器短樣匯出隔離、舊片與觸控操作。
- **第五階段里程碑《紙鯨》三分鐘劇院版**　180 秒、30 鏡。共用 3D 場景、修傘舖、金魚、立體街巷、懸海、展紙成地圖和屋瓦降雨。原創混音、三份分軌、14 個即時音效與 41 句聲音字幕。劇院以輕量、自動、原生檢視各做 22 點跨場倒拖，另驗證舊快取及手機畫幅。使用者已確認 Win11 的穿海載入問題解決。
- **網站載入修復**　重現 Win11 回報的 `./tide.js` 未匯出 `wave`。舊快取僅更新入口，現在 `scripts/version_video.py 009-paper-whale` 將同片靜態相依模組、分鏡和索引同步標記。修改同片 JS 後重跑，再用 `scripts/verify.py` 檢查版號。三種預覽都能在保留舊水面檔的情況下載入。
- **第五階段里程碑《紙鯨・穿海》第二版**　15 秒獨立預映。尾尖 4.80 秒觸水，7.55 秒穿過水膜。近身跟拍、浪冠、GLSL 折射、魚群與翻轉運鏡。支援原創管弦樂、環境和動作音軌重製，`audio/orchestra.py` 核對 CC0 樂器取樣。完整分鏡仍可用 `--storyboard` 匯出 180 秒。
- **Studio 2.0 第四階段**　《紙鯨》30 鏡動態分鏡完成。`scripts/render_mp4.py --storyboard` 採用同時間軸的 `storyboard.js`，無聲、無字幕，1280×720、12 fps、180 秒完整 2,160 格。既有選段、混音與中斷取消測試均通過。依觀片意見，第五階段重做 01:36–01:51 的表演、海面與聲音。
- **Studio 2.0 第三階段完成**　`scripts/verify_paper_whale.py` 確認輕量、自動、原生檢視倒拖像素一致。15 秒試片實測 1080p60，900 格完整，算圖約 243 秒。十部影片與五首曲庫通過驗證。修正劇院時間碼偶爾少顯示 0.01 秒的問題。
- **《紙鯨・穿海》劇院試片**　`videos/009-paper-whale/` 以 Three.js 摺紙鯨、四層手繪風山城、程序水面、光紋和音軌完成 15 秒無人聲試片。已通過 `scripts/verify.py --video 009-paper-whale` 與關鍵影格目視檢查。
- **交付分支**　依使用者最新指示，每個可交付的里程碑驗證後即可推送遠端 `main`，並核對遠端提交。任務完成時也須同步。
- **Studio 2.0 第二階段完成**　[製作指南與實測](docs/RENDERING.md) 記錄 3D 預覽與成片分離、模型載入及命令列算圖。劇院自輕量預覽匯出原生《星軌儀》120 格通過。九片回歸、18 份逐格短片及 006 的 180 秒 1080p60 測試均通過，長片 10,800 格耗時 300.37 秒，較基準增加 4.2%。
- **縮圖與離線算圖複驗**　搜尋與排序沿用素材快取，慢速懸停保留海報，離開劇院會清除音軌參照。`verify_sessions.py` 驗證八組資源各釋放一次。離線算圖每十秒回報影格數、速度與預估剩餘時間，取消與保留原檔測試通過。
- **3D 校準室與離線匯出**　由片庫進入 `#/lab/orbit`，可切換自動、輕量與原生檢視。`scripts/render_mp4.py` 實測《星軌儀》5 秒 1080p24 完整 120 格，H.264 與 48 kHz 雙聲道 AAC 各 5 秒。`scripts/verify_render_mp4.py` 驗證選段、字幕、配樂、逐格時間與取消保留原檔。
- **Studio 2.0 選用 3D 圖層**　`engine/three.js` 採用同源 Three.js r180，提供 WebGL 2 合成、相機軌跡、三點燈光、PBR 材質與資源釋放。`engine/glb.js` 載入內嵌式 GLB 2.0。`verify_three.py` 與 `verify_glb.py` 已驗證縮放、透明邊緣、動畫倒拖、取消與裝置不支援提示。
- **Studio 2.0 渲染生命週期與逐格模式**　劇院、片庫與匯出改用 `engine/render-session.js`。取消會釋放資源，過期的 setup 結果不再覆蓋新片。高畫質模式指定逐格 MP4 與較高位元率，保留一般模式的即時備援。`verify_sessions.py`、匯出、播放同步與手機測試通過。
- **Studio 2.0 第一階段完成**　[架構盤點與效能基準](docs/BENCHMARK.md) 記錄九部舊片的預覽、混音、兩種解析度短片驗證及 SwiftShader 合成成本。006 前 180 秒以 1080p60 逐格匯出耗時 288.17 秒，解碼確認 10,800 格及雙聲道音訊。未變更正式引擎或片庫。
- **Studio 2.0 效能量測工具**　`python3 scripts/benchmark.py` 量測實際劇院繪製間隔、跳轉前後像素、全片混音、兩種解析度的逐格編碼及 WebGL 2 合成。搭配 `--video 006-climate-hygiene --stress` 可核對三分鐘 MP4 的每格時間戳與音訊起訖。測試僅在獨立分頁執行。
- **Studio 2.0 第一階段相容性盤點**　`scripts/verify.py` 可依序使用系統 Chrome、Chromium 或 Playwright 預設瀏覽器。九部舊片、五首曲庫、手機版面、播放同步、逐格與即時匯出測試均通過。完整網頁驗證需能載入 Google Fonts。
- **手機劇院版面** 畫框依影片原始比例與可用高度縮放，手機控制列可分行，混音器可在螢幕底部捲動與關閉。播放時只捲動字幕清單。`scripts/verify_mobile.py` 檢查四種手機直向、兩種橫向、直式影片與全螢幕操作。
- **播放器同步與倍速** 畫面、字幕和音效讀取旁白的實際播放位置，無旁白及片尾使用音訊時鐘。背景可持續播放，返回時立即更新畫面並略過已過時的音效。配樂解碼、拖曳及重播會淘汰舊請求。`scripts/verify_playback.py` 使用兩個 Chromium 分頁檢查返回首幀、字幕、倍速與片尾。
- **逐格 MP4 匯出** 使用影片時間驅動 WebCodecs 與離線三軌混音，以站內的 mp4-muxer 5.2.2 封裝。18 秒直式影片在背景停留 28 秒後完整輸出 1,080 格。274 秒長片完整輸出 16,440 格，七個章節皆已解碼比對。
- **即時錄製備援** 切換分頁時同步暫停，返回後從相同媒體時間續錄，下載前核對成品片長。`scripts/verify_export.py` 驗證兩種匯出路徑的影格、音效位置、暫停續接、取消重試與無音軌輸出。
- **Phase 1–4 基礎平台、倍速保調與全螢幕 HUD（完成）**：決定性時間軸引擎、6 套美學主題、亮暗雙主題片庫、劇院播放器、三軌變速不變調混音、全螢幕 2.5 秒自動隱藏控制列、瀏覽器匯出與 `scripts/verify.py` 視覺自檢。
- **人聲配音系統、製片工作區與正式長片（完成）**：`docs/VOICEOVER.md`、`scripts/setup_voiceover.sh`、`scripts/tts.py`（含 `zh-CN` 純字形繁轉簡防破音與口播／字幕逐字一致規範）、男聲首選原聲 `yunxi`/`yunjian`、`workspace/README.md` 兩段式結案規範、`000-studio-welcome`（四男聲試聽 `draft`）與 `003-etops-history` 273.5s 全 8 幕長片結案（含正式 `README.md`）。
- **`004-sword-duel` 高速劍決無配音動畫 v2 正式結案（完成）**：升級 `engine/audio.js` 母帶保護鏈（`-2.15 dBFS` 零削波）、重排 1.A 互貫換邊落地＋2.B 斜切雙人分割特寫、60fps 精確 2 幀／4 幀衝擊幀與 40 幀嚴格單調入鞘（附 `?bare=1` 純位移檢驗模式）；獲使用者確認結案後已刪除臨時工作區 `workspace/004-sword-duel/` 並補齊 `videos/004-sword-duel/README.md`。
- **影片製作模式全面升級：圖片／數據管線、一級 `upload/` 收件匣與固定旋律原創 BGM 曲庫（完成）**：
  - **一級 `upload/` 與非同步資產管線**：建立 `upload/README.md`、`scripts/prepare_assets.py`（自動縮放轉輕量 WebP 並清空 `upload/` 原檔）與 `engine/assets.js`（串接 `player.js`/`gallery.js`/`exporter.js`、`async setup(env)` 與注入 `env.assets`/`env.subtitles`）。
  - **預製圖文數據元件（`engine/components.js`）**：新增 `drawImageFrame`、`drawCalloutPin`、`drawDataTable` 與 6 套響應式預製版型（`split-media` / `compare-media` / `gallery-grid` / `media-and-table` / `hero-photo` / `data-board`）。
  - **離線固定旋律 BGM 作曲與曲庫（`library/bgm/`）**：建立 `scripts/setup_bgm.sh`、`scripts/compose_bgm.py`（FluidSynth＋NumPy 雙引擎、雙遍尾音折回無縫循環、`-2.32~-3.26 dBFS` 防削波母帶與外部音樂入庫）與 5 首原創曲（`maritime-chronicle`、`prism-discovery`、`atelier-breeze`、`apex-overdrive`、`corridor-capers`）；升級 `engine/audio.js` 支援曲庫引用、1x 無縫循環＋倍速保調、即時試配、100% 還原原片設定、4 種賽車 SFX 與 4 種敘事 SFX（`door-knock`、`cctv-beep`、`tension-sting`、`footstep-sneak`）。
  - **純淨曲庫試聽與即時試配 UI**：新增 `#/bgm` 獨立純淨曲庫試聽分頁（`app/bgm-library.js`）、頂部 `片庫 / BGM 曲庫` 切換、播放器混音器即時試配選單與「↩ 還原原片」按鈕，並升級 `scripts/verify.py` 與全套規範文件（`AGENTS.md`/`docs/DIRECTOR.md`/`docs/BGM.md`/`workspace/README.md`/`README.md`）。
  - **新系統功能示範校準片 `005-media-bgm-showcase` 正式結案（完成）**：實戰走完 `upload/` 轉檔清空流程，以原聲 `yunxi`（56.5s）＋《海洋紀年》原創 BGM 完整展示 3 張寫實船艦圖、外部 `vessels.csv` 逐列高亮表、標註引線與全部 6 套版型，獲使用者確認後已刪除臨時工作區並補齊 `videos/005-media-bgm-showcase/README.md`。
- **GitHub Pages 模組防快取與載入容錯強化（完成）**：新增 `.nojekyll` 停用 Jekyll 慢速建置；於 `engine/assets.js` 加入 `computeVideoCacheKey`、`fetchWithRetry` 與 `importVideoModule`（防 `max-age=600` 舊快取與部署期瞬斷 404/503 造成 ES Module 永久失敗）；升級 `app/gallery.js`、`app/player.js` 與 `app/main.js` 補上載入提示、競態防護與錯誤強制重載介面。
- **`006-climate-hygiene` 氣候與人類清潔習慣長片正式結案（完成）**：完成 6 張實選圖 WebP 歸檔與清空 `upload/`、13 筆完整 9 欄位 `climate-bathing.csv`、原聲 `yunxi (+5%)` 274.0s 37 句 100% 逐字一致旁白字幕、`atelier-breeze` 原創配樂、`charts-gfx.js`／`scenes-part1.js`／`scenes-part2.js` 全 7 幕實證分鏡與 51 組音效點；獲使用者確認結案後已轉為 `published`、刪除臨時工作區 `workspace/006-climate-hygiene/` 並補齊 `videos/006-climate-hygiene/README.md`。
- **`007-f1-2025-title-race` F1 2025 史詩爭冠 9:16 直式 v2 正式結案（完成）**：完成 6 張實選賽事圖 WebP 歸檔並清空 `upload/`、24 站核實積分 `standings-2025.csv`、`engine/audio.js` 4 種賽車音效與原創史詩曲《巔峰超載》（`apex-overdrive`）雙循環鎖拍；v2 全面升級為滿版真實累計總分攀升＋動態追焦領先者視角＋每 10 分滾動刻線背景圖、荷蘭全螢幕拉遠揭露 `-104` VER、巴庫／奧斯汀鯊魚殺回鏡頭、賭城原完賽虛線崩落＋`DOUBLE DSQ` 印章與阿布達比即時飆破 `420` 終戰（全 9 幕 116.4s）；獲使用者確認結案後已轉為 `published`、刪除臨時工作區 `workspace/007-f1-2025-title-race/` 並補齊 `videos/007-f1-2025-title-race/README.md`。
- **`008-dorm-unflushed-life`《宿舍拉屎哥的一生》正式結案（完成）**：新增原創幽默懸疑曲《深夜走廊檔案》（`corridor-capers`，35.56s 無縫循環）與 4 組敘事 SFX（`door-knock`／`cctv-beep`／`tension-sting`／`footstep-sneak`）；完成 17 張高一致度校園漫畫×白圓臉表情包 16:9 WebP 插畫歸檔並清空 `upload/`、親聽複檢修正 8 處發音之 `yunxi` 動態敘事旁白（`170.03s`／27 句一致字幕），以及全 8 幕 `video.js`（開頭 JS「宿舍拉屎哥」超大縮入進場、Canvas 精準對位中英雙語紅紙公告、監視器 `REC` 紅框鎖定、三連敲門物理微震與右下角常駐半透明「虛構劇情，請勿當真」水印）；獲使用者確認結案後已刪除臨時工作區 `workspace/008-dorm-unflushed-life/` 並補齊 `videos/008-dorm-unflushed-life/README.md`。

## 3. 進行中與待辦事項（Next Steps）
- 012《錯層》待驗收。[直接播放](https://reymnbvv-crypto.github.io/videos/#/video/012-fault-line?watch=1)或[看第 717 格](https://reymnbvv-crypto.github.io/videos/videos/012-fault-line/stills/index.html?t=11.95)。保留影片草稿與製片資料夾，收到使用者明確確認後再結案。

## 4. 活躍文件導航
- [012《錯層》分鏡、製片與驗證紀錄](workspace/012-fault-line/PLAN.md)
