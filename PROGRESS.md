# PROGRESS.md — CodeReel Studio 開發進度與交接紀錄

## 1. 目前檔案架構
- `README.md`：繁體中文專案說明、快速預覽、GitHub Pages 部署、AI 創作範例與驗證指令。
- `AGENTS.md` / `docs/DIRECTOR.md` / `docs/VOICEOVER.md` / `docs/BGM.md`：專案最高開發規範、AI 導演創作手冊、人聲配音與原創 BGM 曲庫協作規範。
- `index.html` / `styles.css`：零建置單頁應用入口與亮暗雙主題設計系統（放映室炭黑／編輯桌紙白）。
- `app/`：`main.js`（路由 `#/`、`#/bgm`、`#/video/:id`、`#/guide`、`#/lab/orbit` 與狀態持久化）、`gallery.js`（片庫篩選、真實縮圖與懸停預覽、提示詞彈窗）、`bgm-library.js`（純淨 BGM 曲庫試聽頁）、`player.js`（劇院播放器、混音器即時試配／一鍵還原原片 BGM、5 分頁側欄）、`export-dialog.js`（劇院匯出、試算與進度）、`screening.js`（原生 MP4 播放、時間連結和選用聲音字幕）、`study.js`（跟著時間前進的鏡次說明、視圖、分軌試聽和來源定位）、`guide.js` 與 `guide.css`（製作指南與企劃練習）。
- `docs/CINEMATIC.md`、`docs/cinematics/` 與 `docs/examples/`　十章導演手冊、對照圖、五秒 3D 範例和《紙鯨》30 鏡實例。
- `engine/`：`core.js`、`themes.js`（6 套美學主題）、`assets.js`（圖片解碼與 CSV/JSON 統一預載）、`components.js`（含 `drawImageFrame`/`drawCalloutPin`/`drawDataTable` 與 6 套預製圖文數據版型）、`audio.js`（三軌混音、曲庫引用、1x 無縫循環＋倍速保調、即時試配／還原原片與母帶保護鏈）、`subtitles.js`、`render-session.js`（狀態與釋放）、`three.js` 與 `glb.js`（選用 3D）、`exporter.js` 與 `export-*.js`（匯出規格、裝置試算、分段快取、逐格 MP4 與即時錄製備援）。
- `library/bgm/`：全站共用固定旋律 BGM 曲庫（`manifest.json` 索引、`scores/*.json` 可編輯多聲部樂譜與 `tracks/*.mp3` 無縫循環母帶；已入庫 5 首原創曲：`maritime-chronicle`、`prism-discovery`、`atelier-breeze`、`apex-overdrive`、`corridor-capers`）。
- `upload/`：一級外部素材統一收件匣（僅永久保留 `upload/README.md`，素材經取用最佳化移轉後即清空不留存）。
- `workspace/`：`README.md` 規範與範本；存放製作中影片之專屬臨時工作區 `workspace/<NNN-slug>/`（含 `PLAN.md` 與選配暫存素材），待使用者明確確認完成後刪除並於正式資料夾補上 `README.md`。
- `scripts/`：`pack_practice.py`（《紙鯨》離線練習包）、`setup_voiceover.sh`、`setup_bgm.sh`、`compose_bgm.py`（FluidSynth＋NumPy 雙引擎離線作曲與外部音樂標準化入庫，含史詩混合交響音色）、`prepare_assets.py`（`upload/` 圖片縮放轉 WebP／數據檔歸檔並自動清除原檔）、`verify*.py`、`tts.py`、`benchmark.py`、`render_mp4.py`（FFmpeg 算圖與無損混音）、`inspect_quality.py`（逐格量測壓縮損失）、`screening_mp4.py` 與 `mp4_tracks.py`（網站版轉檔、原畫質離線章節與字幕封裝）、`fixtures/orbit/`（3D 校準場景）。
- `videos/`：`manifest.json` 索引、`010-cloud-city`（《雲山巨城》，54 秒 Three.js 連續航拍，`draft`，附 Blender 模型與音樂分軌）、`009-paper-whale`（三分鐘 3D 動畫《紙鯨》，`published`，含正式 `README.md`）、`008-dorm-unflushed-life`（16:9 虛構敘事・170.5s `yunxi` 動態敘事人聲＋`corridor-capers`＋17 張連環 AI WebP 插畫・`published` 含正式 `README.md`）、`007-f1-2025-title-race`（9:16 炭黑夜賽・116.4s 無旁白＋`apex-overdrive`＋6 張實選圖＋24 站 CSV 滿版動態追焦總分攀升圖 v2・`published` 含正式 `README.md`）、`006-climate-hygiene`（16:9 暖白雜誌風・274.0s `yunxi` 原聲＋`atelier-breeze`・`published` 含正式 `README.md`）、`005-media-bgm-showcase`（16:9 科普藍・56.5s `yunxi` 原聲＋圖片/CSV/6版型/原創 BGM 新系統校準示範片・`draft` 含正式 `README.md`）、`004-sword-duel`（16:9 暗夜剪影流光・34s 劍決動作片 v2・`published` 含正式 `README.md`）、`003-etops-history`（16:9 航空航圖藍・273.5s `published` 含正式 `README.md`）、`001-quantum-superposition`、`002-deep-work-rule`、`000-studio-welcome`。
- `.gitignore` / `.nojekyll` / `PROGRESS.md`：忽略 Python 快取及 `renders/` 本機算圖成品、停用 GitHub Pages Jekyll 慢速建置與跨對話進度交接紀錄。

## 2. 已完成功能
- **《雲山巨城》M7a　兩道山城與沿崖街巷**　保留航線，重排 21 個街坊，增建 5 處高街、6 道長橋與峽口岩丘。10,772 棟民居與 3,570 段懸街隨地塊分布。逐格淨空與劇院驗證通過，已比對前後機位。原 4K 圖錄與光照資料待整體美術定稿後更新。
- **劇院匯出工具與《雲山巨城》M6g**　[劇院匯出](docs/RENDERING.md#在劇院匯出雲山巨城)可分選解析度、影格率、影音位元率與區間，另有實景試算、本機分段續算和重新下載。010 支援 2 × 2、3 × 3、4 × 4 超採樣。實測 1080p60 三種倍率、1440p60 配 3 × 3 和 4K60 配 2 × 2 的短段，4 × 4 第 965 格壓縮前與離線 PNG 相同。加入 `verify_export_advanced.py`、`verify_export_dialog.py`。未變更影片或重啟母帶算圖。
- **《雲山巨城》M6f　18 秒預映與劇院原生匯出**　交付本機 1080p60 有聲預映。完成[航速與景物位移](docs/cinematics/frames/cloud-opening-flow.webp)、[劇院匯出設定與取樣對照](docs/RENDERING.md#在劇院匯出雲山巨城)。完整輸出依討論暫停，保留原有場景與逐格快取。
- **《雲山巨城》M6e　巨城封面與五份無損聲音**　封面取正式第 965 號畫格。加入[立體聲分軌重製](docs/RENDERING.md#下載用的立體聲分軌)，核對三軌、合奏、放映混音、時間表與字幕。該階段核對完前 990 格，尚未註冊網站 MP4。
- **《雲山巨城》M6d　從無損影格製作放映版與中斷續算**　網站轉檔可用 `--png-source` 直接讀取逐格快取。原尺寸、縮圖和原音訊比對通過。母帶在第 367 格後曾中斷，驗證 367 張快取並恢復，接點周圍四格和另外重算的結果逐像素相符。
- **《雲山巨城》M6c　4K 航拍圖錄與鏡頭效果對照**　從 Three.js 另算十八張 3840 × 2160 劇照和三張對照圖，支援原始像素放大、航段時間、速度與位置。從放映室開啟圖錄會選取離播放時間最近的一格。詳見[製作與檢查](docs/RENDERING.md#4k-航拍圖錄)。
- **《雲山巨城》M6b　原生檢視與細部模型**　修正原生檢視只改畫布尺寸的問題。升降架與船艉的信號工會換成有動作的模型。測試兩個角色的旗號、倒拖、幕後連結、失敗復原、切頁取消及換模後續播。
- **《雲山巨城》M6a　雙畫質放映和 4K 劇照**　增加 1080p60 與 720p60 切換、按需下載手記、橫向手機排版。獨立測試檔跑完兩種畫質，另驗證《紙鯨》原有的播放、選鏡、字幕與中斷處理。未發布測試媒體。4K 抽格可用劇院的圖層開關。
- **《雲山巨城》M3b　15 秒試片覆核與母帶開算**　實看原生 1080p60 第 7–22 秒試片，解碼核對 900 格。逐秒核對立體聲無累計漂移，回看輪緣近掠和城門。完成 15 個機位的高精度試算，54 秒母帶開始以每像素 16 樣本逐格繪製。
- **《雲山巨城》M4h　鶴群近飛與全長初剪**　54 秒初剪共 648 格，按 12 fps 核對位置、明暗與聲音。重新安排兩隻鶴，跟著每次振翅發聲。逐格檢查最近 6.30 公尺，全片混音 −15.6 LUFS。補齊 FFmpeg 的 BT.709 標記，九格解碼雜湊一致，匯出回歸與劇院截圖自檢通過。
- **《雲山巨城》M5　電影混音與逐格畫質檢查**　54 秒電影混音通過雙聲道、分軌和單聲道合併檢查。支援保留逐取樣驗證的浮點 WAV。新增 PNG 與 MP4 逐格誤差檢查，算圖器選段、續算及取消測試通過。
- **《雲山巨城》M4g　水運儀象臺和橋下的燈**　重製主殿、渾儀與橋拱，日輪幡逐邊驗證布長。重算天光、反光與二十次投影換區。九張母帶設定抽格包含倒拖重算，劇院與觸控模擬通過。
- **《雲山巨城》M4f　河船、工人與金屬反光**　重排四條河道，八艘船與岸景、水流、對船通過間距檢查。瀑口增加傳播的浮沫，濕面使用十二個位置烘焙的反光。依正式機位修正貨廂的旗心遮擋。
- **《雲山巨城》M4e　飛行快門與無損混音來源**　超取樣合成動物和機件的相對運動，六張原生畫格逐位元組重現。離線算圖支援全長雙聲道 PCM WAV 與 AAC 位元率。96 格穿橋測試無重複，相對未壓縮輸出的四段波形延遲均為零。劇院、續算與錯誤處理回歸通過。
- **《雲山巨城》M4d　街屋、水閘與山谷天光**　113 戶近景補瓦稜、木格和分窗燈影。六閘落水重新定位，通過河道、輪組與船隊檢查。烘焙全谷天光與積雲，依機位重投影。檢查摘要及重製方式見製片紀錄。
- **《雲山巨城》M4c　近景水斗與升降臺**　近拍的四座輪加了分段護唇與出水縫。精測外徑後退開四處斜撐。升降架補上管箍和紗燈，近景投影按日照方向移動。新增陰影換區檢查，劇院驗證可沿用本機 EGL 驅動。
- **《雲山巨城》M4b　岩層、松針與接水處**　按瀑口修整山壁和中段岩棚，松枝改成漸細曲面，片尾七座遠峰加上嶙峋的稜線。803 組幾何、八條航道、八座水輪複查通過。
- **《雲山巨城》算圖工具　主場景超取樣**　本機可用 `--sample-grid 4` 每軸四倍繪製主場景，輸出維持 1080p。20 格同秒比較中，追蹤後的局部明暗起伏約減少 11%。`cloud_flow.py` 可用 OpenCV 找出要回看的位置。
- **《雲山巨城》M4a　艇尾和浮島**　Blender 重製承力帽、繫索與鉚釘。三座浮島加上山巔道觀、出水亭、索橋和轉動的銅環。修正第七艘飛艇的航線與島底淨空，已按新島位重算鐘聲。
- **《雲山巨城》劇院　航跡和速度**　新增可旋轉的航跡、速度曲線、比例分鏡、左右對照、素模與線框。十個段落、九層開關和分軌試聽都能從同一格來回切換。
- **《雲山巨城》M3a　原創配樂與立體聲**　《引水入雲》以箏、笛、弦樂與銅鑼呼應十個飛行段落。環境、機械與音樂分軌可各自重製。已量測解碼後的時間、動態與峰值，附 20 段繁中聲音字幕。
- **《雲山巨城》M2d　山光、飛鳥與近景工藝**　加入振翅與滑翔的丹頂鶴、山壁節理與潮痕、晨霧中的燈光。精修主城牆面、飛沫、輪機與橋拱，已複查 791 組幾何和劇院封面。
- **《雲山巨城》算圖工具　無損續算**　`render_mp4.py` 支援限定在 `renders/` 下的 `--frame-cache` 和可調 `--crf`。實測中斷、錯格及補繪通過，原有的直接編碼預設不變。
- **《雲山巨城》M2c　雲港與船隊**　用 Blender 建立兩級飛艇，接上升降塔、纜車配重與港口。`verify_valley.py` 已加入航道和艇距檢查。全片仍是無聲預覽。
- **《雲山巨城》M2b　山城與渡槽**　21 街區、3,747 棟街屋、16 段廊橋或引水線、橫跨河谷的五孔渡槽、山線列車和八艘河船。八座水輪的掃掠區均通過固定幾何檢查。
- **《雲山巨城》M2a　瀑谷和水輪**　加入 Blender 可編輯水輪與自包含 GLB、實體機架、林地、山體、水花和大氣。實景檢查通過，最近輪緣 14.44 公尺。引擎支援可選的同步多次渲染。見[模型重製與檢查](docs/RENDERING.md#雲山巨城的連續航線)。
- **《雲山巨城》M1 動態分鏡**　54 秒、10 個連續觀看段落。1280 × 720、12 fps 完整輸出 648 格。航程 2,258.66 公尺，以 60 fps 檢查距離和姿態。離線工具新增可選的 EGL 算圖，通過匯出回歸測試。見[重製方法](docs/RENDERING.md#雲山巨城的連續航線)。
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
- [ ] **《雲山巨城》製作中**　第二輪先完成城區規模。接著處理山形、崖壁與植群、機械交通、空氣和材質，檢查快慢飛行過渡與聲音，重烘光照並更新圖錄。保留舊預映與逐格快取，54 秒完整匯出維持暫停。

## 4. 活躍文件導航
- [010-cloud-city《雲山巨城》（暫名）](workspace/010-cloud-city/PLAN.md)　美術方向、54 秒航線、成片品質檢查與製作里程碑。
