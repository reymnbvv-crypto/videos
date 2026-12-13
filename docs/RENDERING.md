# CodeReel Studio 2.0｜3D 製作與離線算圖

在專案根目錄執行 `python3 -m http.server 8000`，開啟 [3D 校準室](http://localhost:8000/#/lab/orbit)。也可以從片庫右上方進入。系統會載入 [《星軌儀》](../scripts/fixtures/orbit/video.js)，五秒內可以觀察行星交會、盤面陰影、金屬反射與鏡頭逐漸升高的效果。場景使用程序幾何、材質和音效，獨立於九部正式影片。

## 預覽和成片

| 劇院選項 | 適用時機 | 預設 3D 圖層尺寸 |
| --- | --- | --- |
| 自動預覽 | 檢查動作節奏與聲音同步 | 依視窗與裝置像素比計算。長邊上限在 480、640、960、1280 間逐級調整 |
| 輕量預覽 | 行動裝置或播放吃力時 | 長邊最多 480 像素 |
| 原生檢視 | 暫停、逐格檢查材質和陰影 | 影片原生尺寸，縮放至劇院顯示 |

左上角「3D」旁顯示本格實際算圖尺寸。自動模式連續四次繪製間隔超過 1/24 秒就降一級，連續 90 次低於 22 ms 才升一級。這只改變預覽細節，時間軸仍跟隨音訊。慢速裝置可能略過部分預覽畫面。若裝置無法建立 WebGL 2，劇院會提供重試及返回片庫的選項，舊有 2D 影片仍可使用。

《雲山巨城》在原生檢視中還會載入細部模型。可從 [33.08 秒的貨廂](https://reymnbvv-crypto.github.io/videos/#/video/010-cloud-city?tab=study&t=33.0833&hide=glass&quality=high) 和 [42.30 秒的船艉](https://reymnbvv-crypto.github.io/videos/#/video/010-cloud-city?tab=study&t=42.3&hide=glass&quality=high) 找兩名揮旗的工人。這兩個連結都已暫時關閉「鏡頭效果」。打開效果能看回原有的快門模糊。原生檢視適合停格和逐格觀察。劇院匯出和離線算圖都能在主場景加開超採樣。

劇院匯出會建立獨立的高品質場景。預覽尺寸、幕後圖層開關與試聽的單一音軌都不會限制成片。可以分別選擇輸出解析度、影格率、取樣與壓縮設定。

### 在劇院匯出《雲山巨城》

想先比較畫質，可讀[航拍手記的快門與超採樣](https://reymnbvv-crypto.github.io/videos/docs/examples/cloud-city/#sampling)。[黑閃排查紀錄](https://reymnbvv-crypto.github.io/videos/docs/examples/cloud-city/#mp4)另有五組逐格測試和 3D 匯出改用獨立像素的原因。

1. 在桌機版 Chrome 或 Edge 開啟[飛艇與水輪的機位](https://reymnbvv-crypto.github.io/videos/#/video/010-cloud-city?t=16.083333333333332)，按「匯出影片」。查看「本機效能」列出的繪圖裝置。若顯示軟體算圖，先確認瀏覽器已開啟圖形加速。部分瀏覽器會隱藏顯示卡名稱。
2. 先選原生 1920 × 1080、60 fps 和「高畫質 · 僅逐格 MP4」。本片預設關閉超採樣。想比對細節，可選 4 × 4，影片目標 35 Mbps、音訊 320 kbps。取消「燒錄字幕」，保留「包含音訊混音」。本片沒有旁白。試配中可取消「匯出時採用目前試配中的 BGM」以使用原曲《引水入雲》。
3. 按「試算各倍率」評估目前區間。每個倍率用獨立場景繪製第一格暖機，再抽最多四格，包含合成及畫布讀回。全片 54 秒共 3,240 格。估時只計一次暖機和剩餘畫格的算圖，混音、編碼與寫檔另計。編碼器回報支援仍可能遇到驅動或記憶體限制。
4. 按「從目前位置取 5 秒」或手填起點和終點後試匯出。建議也看 10 至 15 秒快速掠過水輪時，細桿是否閃爍。區間含起點、不含終點，運鏡、字幕和音效按原片時間計算。切回「全片」才會處理全部航段。
5. 可選「分段續算」再按「開始匯出並下載」。保持分頁在前景，切換分頁會暫停。進度顯示完成格數與實際耗時。匯出速度低於播放速度仍可逐格完成。

| 成片尺寸 | 可選超採樣 | 選用最高倍率時的主場景 |
| --- | --- | --- |
| 1280 × 720 | 2 × 2、3 × 3、4 × 4 | 5120 × 2880 |
| 1920 × 1080 | 2 × 2、3 × 3、4 × 4 | 7680 × 4320 |
| 2560 × 1440 | 2 × 2、3 × 3 | 7680 × 4320 |
| 3840 × 2160 | 2 × 2 | 7680 × 4320 |

上表假設裝置允許這些尺寸。面板取 WebGL 2 紋理、渲染緩衝和視埠上限與 8192 像素中最低的值，停用超出的組合。尺寸合格仍須預留顯示記憶體。3D 主場景的像素數隨倍率平方增加，主場景同尺寸時，較大的成片仍需更多後製與編碼資源。

[放大比較兩種取樣的細節](cinematics/frames/cloud-sampling.webp)。圖中兩欄取自同一機位的 1080p 畫面，均在壓縮前擷取。左欄為原生取樣，右欄為離線繪製的[每軸四倍取樣](#雲山巨城的精細取樣與動態複查)。現在劇院也可選用同一個 4 × 4 算法。放到 100% 可比較 12.08 秒的水輪斜撐與 16.08 秒的飛艇繫索、殿頂金環和屋簷。

### 位元率、相容性與續算

- **一般模式**保留原片影格率與全片錄製。原生和快速輕量分別以 8 和 4.5 Mbps 為目標。逐格編碼無法使用時可改用即時錄製，複雜場景可能掉格。
- **高畫質模式**只接受 WebCodecs 逐格 MP4。選段、提高解析度、改變影格率、超採樣、自訂位元率或分段續算都會啟用此模式。可選原片影格率或 24、30、60 fps。對 1080p 原片，720p、1080p、1440p、4K 的自動目標依序是 10、20、35、80 Mbps。也能自訂 1 至 120 Mbps。音訊可選 128、192、256、320 kbps。位元率和檔案大小都是估計值。
- **3D 逐格匯出**在後製及字幕完成後，逐格讀回成片尺寸的獨立像素，讓瀏覽器自選編碼器。這樣可避開直接送出 3D 合成畫布時出現的黑塊。主場景尺寸與超採樣數不變。1080p 每批最多八格，4K 最多兩格。先前直接傳送 3D 畫布的續算資料不再沿用。既有 2D 和相容模式的進度仍可接續。
- **相容模式**適合排查匯出後的黑塊或閃爍。先保留原始 MP4。保持瀏覽器的圖形加速開啟，選擇有問題的一小段，例如[飛艇旁的第 45 秒](https://reymnbvv-crypto.github.io/videos/#/video/010-cloud-city?t=45)，起點填 45、終點填 46。用相同解析度、影格率和取樣各匯出一次，第二次勾選「相容模式」。新檔名以 `-compat.mp4` 結尾，兩次的續算資料分開保存。
  - 勾選後，2D 及 3D 影片都使用獨立像素。合成畫布啟用頻繁讀取選項，每批最多兩格，並要求優先用軟體編碼。實際使用的編碼器由瀏覽器決定。3D 仍由 WebGL 繪製。這個選項可能增加耗時。
  - 成功送出逐格下載後，瀏覽器會為本片記住是否勾選相容模式。手動取消勾選後再匯出一次，就會記住關閉的選擇。其他裝置與影片各自獨立。停用網站儲存時需自行重選。若有較新的續算工作，會先載入該工作設定。
  - 若同一小段只有自動編碼會閃，可用相容模式處理較長的選段。若兩份都閃，先用另一台裝置播放同一份檔案，再試關閉超採樣或用下方離線工具輸出同一段，逐一區分播放、編碼與繪圖問題。
- **封裝與混音**依瀏覽器支援選 H.264 或 VP9、48 kHz 雙聲道 AAC 或 Opus。需要指定 H.264 與 AAC 時可使用下方離線工具。選段時會從片頭混音到終點，再取出所選範圍，保留配樂、跨界音效與殘響。若不要聲音，可取消「包含音訊混音」。
- **分段續算**需 HTTPS 或 localhost。勾選後每兩秒影片在瀏覽器的 IndexedDB 保存一段已編碼的畫格，尾段也會保存。中斷後以同一個瀏覽器設定檔、同一網址來源打開該片，選用相同版本和設定。面板會嘗試還原上次的欄位，並列出可沿用的格數。音訊每次依當下的配樂與音量重新混合。暫存只在本機，無法和命令列的 PNG 快取互換。
- **重新下載與清理**可再次進入面板按「重新封裝並下載」。確認 MP4 成功存檔後，使用「清除本片暫存」釋放空間，會一併刪除這部影片其他設定的進度。儲存空間不足、無痕模式、清除網站資料或瀏覽器回收空間可能使續算無法使用。

### 在本機檢查黑塊

開啟[MP4 匯出自測](https://reymnbvv-crypto.github.io/videos/docs/examples/mp4-check.html)後，使用原本匯出影片的瀏覽器與繪圖設定。這張單檔網頁可另存到本機，運算時無需連線，不傳送影片或檢查結果。

- **畫布與編碼器**採用 1080p60、2 × 2、20 Mbps 的明亮動態測試圖。A 為原本的畫布直送，B 為目前 3D 預設的獨立像素。C、D 各自保留 A、B 的送幀方式，改成偏好軟體編碼。E 使用相容模式的畫布設定及兩格批次。逐組檢查 H.264 解碼後是否多出 8 × 4 的黑塊。
- [硬體編碼與解碼](https://reymnbvv-crypto.github.io/videos/docs/examples/mp4-check.html#hardware)多測 J、K，兩組都偏好硬體編碼，分別採用獨立像素和畫布直送。每組都用同一份 H.264 資料對照兩種解碼偏好。裝置若未提供某種規格，結果會列為未完成。WebCodecs 的偏好和標頭均無法證明實際使用的晶片。
- [等候時機](https://reymnbvv-crypto.github.io/videos/docs/examples/mp4-check.html#timing)以 A 為對照，保留畫布直送和自動編碼。F、G 改為每五或十一格等待編碼器完成，H 只在結尾等候，I 維持八格一次但移除額外的計時器暫停。為避免佇列塞滿而多出來的等候會記在報告中。
- [檢查已有的 MP4](https://reymnbvv-crypto.github.io/videos/docs/examples/mp4-check.html#file)支援劇院輸出的非分段 H.264 或 VP9 MP4。掃描左側 30% 的畫面，排出需要複查的時間點。格號從零起算，可用方向鍵比較前後格，下載原圖或 CSV。暗物經過亮背景時可能誤報，零候選也不代表整段影片處處正常。

## 離線輸出 MP4

使用 Python 3.11 以上、Playwright、Pillow、Chrome 或 Chromium，以及含 libx264、AAC 和 ffprobe 的近期 FFmpeg。若已有系統 Chrome 或 Chromium，程式會優先使用。需要安裝 Python 套件和瀏覽器時可執行以下指令。

```bash
python3 -m pip install playwright pillow
python3 -m playwright install chromium
```

在專案根目錄執行以下任一指令。工具會自行建立本機 HTTP 服務，結束後關閉。

```bash
# 完整匯出校準室的 5 秒場景
python3 scripts/render_mp4.py --fixture --output renders/orbit.mp4

# 輸出片庫作品從 2 秒到 7 秒的片段，預設包含字幕和原片音軌
python3 scripts/render_mp4.py --video 005-media-bgm-showcase \
  --start 2 --duration 5 --output renders/detail.mp4

# 快速檢查直式構圖，省略聲音與字幕
python3 scripts/render_mp4.py --video 002-deep-work-rule \
  --scale 0.5 --no-audio --no-subtitles --output renders/portrait.mp4
```

- `--start` 和 `--duration` 的單位是秒，預設從頭算到片尾。取樣時間為 `start + i / fps`，影格數向上取整。選段起訖對齊影格可避免影音尾端相差不到一格。保留原片時間與字幕資料，音軌自片頭混到選段終點再裁切，包含剪輯點前的延音。
- `--scale` 預設為 1，寬高各取最接近的偶數。離線版本使用系統字型和原片音量設定。請先確認目標電腦有需要的中文字型，字寬與網站下載的字型可能略有差異。
- 畫布逐格送入 FFmpeg，使用 H.264、BT.709、yuv420p 及 faststart。明訂有限範圍、原色、轉換特性和色彩矩陣，輸出後用 FFprobe 讀回這四個標記。`--crf` 預設 16，可用 0 到 51 之間的整數。數值愈小，編碼品質通常愈高，檔案也愈大。有聲時加入 48 kHz 立體聲 AAC，目標 192 kbps。用 `--aac-kbps` 可選 128、160、192、224、256 或 320。記憶體仍需容納場景、貼圖與離線混音。
- 若要保留與 MP4 相同的最終混音，加 `--save-mix`。例如 `--output renders/film.mp4` 會同時寫入 `renders/film.mix.wav`。音軌為雙聲道 48 kHz、32 位元浮點 PCM，已包含打點和母帶保護器。劇院混音只解算一次，選段會裁成同一起訖。成功時取代同名檔。匯出器在搬出暫存檔前會重新解碼 WAV，逐取樣計算雜湊，與送進 AAC 的取樣比對。
- 片內配樂用 `audio.bgm.src` 時，可加 `--bgm-wav renders/原片混音.wav`，直接從無損檔混音，避免從 MP3 再壓成 AAC。請準備專案內與原片完整等長的 48 kHz 雙聲道 PCM WAV（16、24、32 位元整數或 32 位元浮點數）。選段也要給全長。原來的音量、音效、時間點和母帶保護器都會保留。這個選項不適用曲庫曲目、無聲選段和分鏡，也不會替換劇院的音檔。
- 輸出位置限專案內的 `.mp4`。建議放在 Git 忽略的 `renders/`。完成後以 ffprobe 解碼，核對尺寸、時長、格數與音軌規格，再取代同名成品。中途按 Ctrl+C 可保留既有檔案。

### 中斷後續算

耗時的原生算圖可加上 `--frame-cache`，路徑限於 `renders/` 下的子目錄。中途取消後重跑同一個指令即可。沒有指定快取時，仍直接把畫面傳給編碼器。

```bash
python3 scripts/render_mp4.py --video 010-cloud-city --no-subtitles \
  --start 7 --duration 15 --crf 14 --frame-cache renders/scene-test \
  --output renders/scene-test.mp4
```

- 每格獨立寫成無損 RGBA PNG，成功後才改成正式檔名。下次啟動會先核對尺寸、編號、識別碼與 PNG 校驗碼，再以原片時間補缺格。程式會保留 PNG，可作畫質比對，長片建議先預留每千格數 GB 的磁碟空間。完成驗收後可自行清理。
- 快取依算圖設定、片庫資料、字幕、Chromium 版本、EGL 選項及場景初始化時本機伺服器收到的資產請求分開。修改模型或程式後會另開資料夾。適用於預先載入同源素材、任意秒數都能直接重畫的場景。更換系統字型、驅動或外部資產時也請換一個目錄。
- 更換 `--crf`、`--bgm-wav`、`--aac-kbps`、`--save-mix`、輸出檔名或 `--no-audio` 可沿用影格。有聲輸出每次重新混音。若音效含隨機雜訊，不同次算圖的聲音位元組可能略有差異。
- 可用 `python3 scripts/verify_render_mp4.py` 檢查取消及續算。它會在測試目錄刻意截斷一格、放錯一格，檢查補格結果和完整輸出是否吻合。

### 《雲山巨城》的連續航線

在專案根目錄執行下列指令。第一行需要 Node.js 22.7 以上，依每秒 60 格的時間取出相機姿態，量測與分鏡表面最近的距離。這項測量只涵蓋比例模型，加入吊索、樹冠和輪葉後仍要看實際輸出。第二行用同一條航線製作 12 fps 無聲動態分鏡。第三行從原生場景抽格到 `renders/look/`。

```bash
node scripts/verify_flight.mjs
python3 scripts/render_mp4.py --video 010-cloud-city --storyboard --scale 0.666667 --output renders/010-animatic.mp4
python3 scripts/cloud_frames.py --width 1920 --out look 4 12.8 16 27.5 33 42.1 51
```

無獨立顯示卡的 Linux 機器可以在後兩行加上 `--gl-egl`，讓本機離線 Chromium 透過 ANGLE 使用 EGL。雲端測試環境的後端是 Mesa llvmpipe。這個選項會略過該次算圖瀏覽器的 GPU 驅動封鎖清單，限使用已知相容的本機驅動與自己信任的場景。先用幾秒片段比較時間與畫面。若 EGL 無法啟動，移除選項即可使用原本的瀏覽器設定。劇院的六格檢查也可指定同一個驅動，例如 `python3 scripts/verify.py --video 010-cloud-city --gl-egl --screenshot-dir renders/verify-cloud`。

每次改機位或實景後，另跑下列檢查。它在瀏覽器中建立原生模型，使用正式算圖的 `advance(t)` 和動畫。全長每 1/60 秒量測鏡頭中心至 32 公尺內不透明三角面的距離。樹葉採完整卡片計，遇到水幕、粒子和頂點著色器位移還要人工看抽格。另由 `scripts/rotor_clearance.js` 將實景三角形轉到各主輪局部座標，按載入後的水斗、外護板和鉚釘計算最大半徑與輪緣寬度，先用輪寬裁切，再測試剩餘多邊形與轉動圓盤是否相交。這項檢查涵蓋山體、植被和固定建築，機架的動力銜接及齒輪仍須看近拍。

第一座浮島的子午儀將刻度和支架合併到靜態建築。日月輪由獨立的局部軸轉動。檢查時先設定第 0 秒的轉向，再由每個三角形的最厚處決定歸入軌道或球體的掃掠範圍。另在六座柱礎與兩座角樓各取九點檢查是否接上岩面。島底三組司辰環各自依軸心配對島身。四個轉輪都參與航道淨空檢查。

`scripts/dock_clearance.js` 在同一次檢查中以氣囊、引擎、艙底、水平翼和尾舵五個矩形範圍掃過各自航道，與實景三角面比對。測試先從兩種 GLB 網格和槳葉量出外廓，逐點檢查加入姿態變化和上下起伏後是否仍在範圍內。兩船接近時再以包圍球逐格檢查。這項預檢適用於目前的直線航道，若改為彎道或調整船體尺寸，須同步改動掃掠方式。浮島下方的三圈齒環另用涵蓋全部旋轉角度的球形範圍檢查航道，把岩根的三角面裁到齒環上下緣之間，逐一量測可旋轉的內徑。水運儀象臺的子午圈和四柱列在固定模型裡，黃道圈與窺衡由同心的兩根軸帶動。航道另以涵蓋全部轉角的球體檢查。引風旗、蒸汽和船身陰影另以成片畫面核對。

[鶴群](../videos/010-cloud-city/cranes.js)的 **位置和振翅相位** 同時供畫面及[動作聲](../videos/010-cloud-city/audio/foley.py)使用。近處的六隻鶴在下降時依次飛過鏡頭左側，後段十四隻鶴從浮島下方穿過。在前八秒及最後十秒，每秒十次檢查對應鶴群與山壁、林木及建築的距離，每格檢查個體間距與相機淨距。改動 `formation()` 後需重跑混音，回看第 6–8 秒與結尾。

水門的日輪幡從橫桿分節往下計算。每一節在風中變換角度，沿著布長累加位置。`verify_valley.py` 以每秒 60 格檢查兩面幡的三角面，將每條邊在飛行期間的長度和未變形的布料比對。修改裁片時請同步檢查 UV、寬度與長度。

`scripts/spillway_clearance.js` 從六座閘樓下方 1.75 公尺起，每隔半公尺切出一個水平方向的主水流範圍。水流依初速與重力加速，預留橫風、散開和第二層水束的距離。程式按高度切開實景三角形，檢查切面和水流是否相交，也會比對水輪旋轉範圍、直線飛艇航程與每格的鏡頭。水花和著色器的極端偏移仍須抽格查看，尤其是 27.74 至 29.05 秒的第二座閘。

`node scripts/verify_springs.mjs` 分別建出預覽和原生地形。在每處天然瀑布沿主水幕寬度取九個位置，向流向前後投射射線，檢查水源與岩床的銜接。沿中心水束的拋物線每 0.2 秒取樣，確認泉水在前 3.6 秒內能離開山壁。另檢查獨立崖唇和基岩有交疊。細束的風偏、落下之後的遮擋與反濺位置仍要看畫面。

`scripts/rope_clearance.js` 每 1/60 秒量測索輪和客艙，依行程每兩公尺合併一個外廓，和兩岸車站、山林、靜態建築逐面比對。檢查交會距離、最高速與第 19 至 24 秒的畫面位置。入鏡幀數以中心投影計算，遮擋和細線閃爍另看實際抽格。

高架水渠另由 `scripts/spillway_clearance.js` 核對。幾何標記每段的橫斷面、到出口的距離、流向及速度。水輪槽與閘口順著這組座標驅動水紋，瀑幕沿相同的離岸速度拋出。程式把 33 段明渠的頂點轉到世界座標，核對 17 處落水點，並逐段檢查主水束和山壁、立柱、輪緣、航道的距離。島上的短泉槽另容許水從石門內流到外緣。

八艘河船的船長從 15 到 31 公尺不等。船殼依船長縮放，船夫維持自己的身高。四艘帆船的主桅和前桅各撐起六幅布。帆布的兩端和竹肋共用同一排支點。受風時，日輪、收邊和縫線按原有的裁片座標隨布面彎曲。其餘四艘運礦駁船在船樓前方排汽。

`scripts/river_clearance.js` 先檢查八艘河船的桅頂、船底和左右搖擺是否都在預留範圍內，連同逐格變形的 48 幅帆布檢查邊長、固定點與外廓。對行程的兩側與首尾各再留六公尺，與兩岸地形、橋墩和固定建築逐面比對。河船之間每 1/60 秒核對一次外廓的間距。另依瀑布在桅頂和水面的預估落點，檢查整段航道會不會穿過主水流。

同一輪測試也會檢查兩名信號工的頂點速度與活動範圍。並飛時另把主艇的船身、引風旗及槳葉頂點投影到實際畫幅。40.75 至 42.75 秒應完整入鏡，之後才由近景越過船尾。在 32.25 至 33.25 秒，以及 41.25 至 43.50 秒，從攝影機向旗面日輪和四個靠近旗角的點投射射線，記錄五點均未被本體擋住、且投影外框在 1080p 大於 10 × 7 像素的最長連續時間。其他景物、對比與快門模糊仍要看實際畫面。

```bash
python3 scripts/verify_valley.py --gl-egl
python3 scripts/verify_cloud_light.py --gl-egl
```

第二行針對正式算圖的近景投影。太陽的全谷深度圖和 512 公尺的局部深度圖分別保留大山與近處街屋的遮蔽，後者每次沿日照相機的水平或垂直方向平移 128 公尺，剛好是原圖寬度的四分之一。這個檢查找出航線跨過的每一條換區界線，把鏡頭、世界和動畫固定，只將投影定位點移到界線兩側各 0.1 毫米，再比對畫面。預設用 512 像素寬的成片取樣，深度圖仍為正式精度。移動中的輪葉和飛艇另有隨鏡頭前進的深度圖。

換區檢查也會驗證五張天光、雲層和反光貼圖已實際啟用，再以相同的低飛角度繪製單色平面。檢查河面中段逐列的平均亮度，以二階差分排除鏡頭暗角。超取樣倍率為偶數時，輸出像素的中心落在深度紋素交界，法線重建若因浮點誤差交替選到相鄰行，就會在水面產生橫紋。請保持縮圖、霧和陰影取樣的深度來源一致。

`videos/010-cloud-city/models` 內有 Blender 4.3.2 可編輯的場景，網頁僅使用自包含 GLB。要依程式重建才執行下列指令，會重寫同名的 .blend 和 .glb。主軸、副齒輪、每部螺旋槳各用一個原點，在 Blender 編輯時請保留名稱與軸心。材質名稱以數字與底線開頭，對應 `daylight.js` 的材質號。木紋、銅綠、石紋和水痕由 Three.js 著色器加上。若更新模型也要更新載入網址的版本號，再執行 `python3 scripts/version_video.py 010-cloud-city`。

```bash
blender -b -t 4 --factory-startup -P videos/010-cloud-city/models/watermill.py
blender -b -t 4 --factory-startup -P videos/010-cloud-city/models/airship.py
python3 scripts/cloud_contacts.py --directions 160 --workers 3 --install
```

最後一步用 C++17、OpenMP、NumPy 和 SciPy 計算零件彼此遮住的光。每個頂點的正反兩面各投射 160 條餘弦加權的射線，以 0.94 與 14 公尺為範圍，將兩種可見度存為 GLB 自訂屬性 `_CAVITY`，每點共四個位元組。只納入共用一組運動的幾何。螺旋槳與船身分開計算，避免把槳影固定在艇身。實際的日照和機械投影仍逐格更新。可用 `--model airship` 或 `--model watermill` 單獨處理，略去 `--install` 會將測試結果留在 `renders/contact-build/`。更改模型後務必重算，`verify_cloud_light.py` 會檢查網頁端的數值。

### 《雲山巨城》的天光、積雲與金屬反光

劇院隨片預載五張無損 WebP，用來儲存光照資料。重製須有支援 OpenMP 的 C++17 編譯器、Python 的 NumPy、SciPy、Pillow，以及可執行逐格算圖的 Chromium。高空雲帶的程式單獨執行時約需 2.6 GB 記憶體。移除 `--install` 便只會輸出到 `renders/`，不覆寫正式檔案。

```bash
python3 scripts/cloud_skylight.py --gl-egl --directions 384 --workers 2 --install
python3 scripts/cloud_cumulus.py --workers 2 --install
python3 scripts/cloud_reflections.py --gl-egl --workers 2 --install
```

- 第一行從 Three.js 的實景模型擷取地形、建築和植被。先用兩公尺的格子估算遮光和各面的反射。再以八公尺為間隔，在 192 × 96 × 384 個位置各取 384 個方向，用餘弦權重計算天頂和東西南北四面的可見天光。`skylight.webp` 收錄側向平均值、天頂值和一次漫反射。`lateral.webp` 收錄東西、南北的差值及兩軸的平均差，按表面法線還原受光方向。格點間做三線性內插，外緣淡回環境光。改動山形、靜態建築或太陽方向時應重算。以 `--directions 48` 試烘可以縮短等待時間。
- 第二行在 2048 × 2048 × 192 個格子裡模擬積雲。每邊 16.384 公里，水平循環。沿陽光和鉛直方向計算光的衰減，再把雲底向上所見的遮蔽、太陽和天光積分到 `cloudband.webp`。繪圖時依機位與風速，按海拔 4010 公尺的代表高度做視差校正。從雲底往太陽的方向另外積分消光量，按週期柔化後存成 `sunfall.webp`。山壁、屋面、輪緣和飛艇沿陽光方向投射回雲底，依風向取得各自的雲影。這是遠處雲層的近似。山谷裡的霧和水氣另按場景深度運算。兩側方位各保留 120 度，改動航線後以 `node scripts/verify_flight.mjs` 檢查。
- 前兩行完成後，第三行會沿航線取十二處，每處從六個方向拍攝 256 × 256 的山壁、天光和建築，排除飛艇、貨廂與輪葉等活動物件。濾波程式反推色調映射前的亮度，在線性空間計算 GGX 鏡面反射。依 0.17、0.37、0.57、0.77 四種粗糙度各存一張 192 × 192 的八面體投影，排進 `reflections.webp`。實景繪圖時依縱深、觀看方向和表面粗糙度混合取樣。這是沿航線的反光近似。改變山形、建築、天空、光照或航線後須重新擷取。`--reuse` 只供相同場景調校反光濾波時使用。
- 寫入後再重讀 WebP，逐位元組比對。天光的三個通道各 32 階，側向差值各 33 階，中間一階代表沒有方向差。高空積雲、雲影與反射各保留 256 階。程式會檢查反射圖外緣的鏡像接縫。天光和積雲的 C++ 程式須和 `daylight.js` 中的光源方向一致。

晨霧在預覽與高畫質分別沿著視線取 17 與 80 步。每一步同時查山谷的太陽投影與高空雲影。北峰間的薄雲有另一組高度、風向及濃度變化，從 800 公尺外漸入，也會受前景遮擋。進入渡槽時，機位從海拔 184 公尺降至 64 公尺的過程裡逐漸提亮暗部，爬升時收回。重播和跳轉都按現在的機位求值。

高畫質的山林保留近處的立體老松，另以 217 個航線位置與視角預估沿崖樹冠的最大投影。按 1080p 換算達 83 像素的候選樹會生成樹幹、分枝與多層葉簇，超過 137 像素會再增加枝條。這組選擇在載入時固定，匯出每軸 2、3、4 倍和中途跳轉均相同。葉梢隨風動，天光和樹影採用靜止時的位置。`verify_cloud_light.py` 會核對樹種、16 格葉片圖譜的取樣位置和風動係數。改動林地與樹幹後也要更新天光與反光。

`lamplight.js` 在載入場景時把固定燈籠的位置展開到世界座標，依影響範圍登記在邊長 16 公尺的格子裡。燈光在近處照亮石牆和周圍機械，還依表面粗糙度留下反光。每盞燈的水霧散射沿視線積分到第一個不透明表面為止。這是短距離的局部照明近似，沒有為數千盞燈各自繪製投影。移動的貨廂與街屋窗光保有各自的室內照明。換區測試會逐格檢查燈具索引與主跨的兩盞吊燈。

著色器在客戶端編譯。若某款驅動無法編譯或連結，`createThreeLayer` 會終止該次繪圖並保留錯誤。當格不會被當作完成的圖像寫進續算快取。修正原因後重新建立算圖工作階段。

### 《雲山巨城》的精細取樣與動態複查

一般播放保留原預覽設定。劇院匯出可選「超採樣」，本機命令可選用 `--sample-grid 2`、`3` 或 `4`。例如每軸四倍時，Three.js 把同一格的主場景算到 7680 × 4320，每個輸出像素覆蓋 4 × 4 樣本，合成 1920 × 1080 後再做鏡頭效果。三種倍率縮圖都先將主場景的顏色平方，近似還原線性光。濾波範圍向四周各多取一枚紋素，降低移動時細索和屋瓦的亮度跳動。霧、投影和河面倒影維持各自的解析度。時間軸和輸出尺寸不變，沒有時間插格。每軸四倍的主場景色彩和深度緩衝約需 253 MiB，另須預留網格、貼圖、瀏覽器和後製的資源。顯示記憶體較少時可降低倍率，或省略該參數沿用四倍多重取樣。

```bash
python3 scripts/cloud_frames.py --gl-egl --sample-grid 4 --width 1920 --out fine 13.24 16.083 40.36 53.88
python3 scripts/render_mp4.py --video 010-cloud-city --gl-egl --no-subtitles \
  --sample-grid 4 --start 9.25 --duration 0.33333 --crf 14 --output renders/gridclip.mp4
python3 scripts/cloud_motion.py renders/gridclip.mp4 --start 9.25 --duration 0.33333
python3 scripts/cloud_flow.py renders/gridclip.mp4 --start 9.25 --width 1920 --csv renders/grid-flow.csv
```

最後一行需額外安裝 OpenCV Python，測試版本為 `opencv-python-headless==4.13.0.92`。程式從中間畫格抽取角點，跨前後各一格追蹤。以每秒的中位數檢視常見位移和前景較大的位移，用速度向量變化及對齊後的亮度差找出應回看的時刻。畫面運動受距離、轉向、動物和船體等影響，單位是分析寬度下的像素。相機的真實速度請看航線圖。

`flight.js` 將空間路線與航速分開。調速度時修改 `speeds` 的秒數和公尺／秒，按弧長反查位置，使起點、終點和沿途的樹木街屋固定。方位與鏡頭視角控制點對應空間路線的參數，實際抵達秒數會隨航速改變。修改後應驗證全谷淨空、重拍環境反射並重新合成音軌。

高畫質以 60 fps、135 度快門為基準。每格取前一格到當格的螢幕位移，以當格為中心，沿這段位移的 37.5% 近似 1/160 秒的曝光。最近處限制在畫面高度的 19/1080。超取樣時，`shutter.js` 會從絕對時間重算前一格的翼尖、旗面、輪葉、船槳和貨廂。以當前表面深度判斷遮擋，在每一個像素記下近物和相機之間的相對位移。近景軌跡長時會沿途多取樣，讓移動物體的邊緣能自然帶過遠處的風景。接觸陰影在快門前合成。即使只算一格也能得到相同結果。一般播放保留較輕量的相機運動與深度效果。

其他影片要支援此選項，可在 `video.js` 匯出 `sampleGrids` 陣列列出支援的倍率，在 `setup(env)` 讀取 `env.sampleGrid`，由該片的繪圖程序負責合併樣本。劇院和算圖指令都會拒絕未宣告支援的場景，以及任一軸超過 8192 的內部畫面。倍率會納入快取識別。

### 《雲山巨城》的幕後

在劇院打開「幕後」後，選「航線與速度」或使用 [橋下的機位連結](https://reymnbvv-crypto.github.io/videos/#/video/010-cloud-city?tab=study&t=27.85&mode=camera)。金色取景框和右側畫面使用當格的相機姿態。左圖按配置圖簡化地形和地標。軌跡上的點相隔一秒，下方曲線是每秒飛過的公尺數。轉動觀察方向可以分辨俯衝和橫移，正片的運鏡維持原樣。

九個圖層可以單獨關閉。固定山體和建築的投影在載入時統一計算，拆解街屋或樹木時也能另外關閉投影。線框隱去水和樹冠，只標示可見面的邊。動態分鏡與成片可左右對照，兩者採用同一秒數。進入機位圖時，聲音字幕移到右側說明欄。

```bash
python3 scripts/verify_cloud_study.py --gl-egl
python3 scripts/cloud_frames.py --mode camera --width 1280 --out chart 6.85 13.667 27.85 40.75 50.4
```

**從同一機位取 4K 劇照。** 設定長邊 3840，主場景每軸取兩倍樣本。第一行保留飛行時的快門效果，第二行用劇院的圖層開關，方便看清快速掠過的機件。每張覆蓋整個畫框，都是獨立的 PNG。劇照尺寸不會更改影片預設的 1080p60。

```bash
python3 scripts/cloud_frames.py --gl-egl --width 3840 --sample-grid 2 --out stills-4k 16.08333333333 42.3
python3 scripts/cloud_frames.py --gl-egl --width 3840 --sample-grid 2 --out details-4k --hide glass 12.08333333333 33.08333333333 42.3
```

`--hide` 接受 [behind.js](../videos/010-cloud-city/behind.js) 的圖層代號，可重複指定。例如 `--hide town --hide shadows` 可以看城牆下方的原始山形。使用這個選項時，圖片會沿用劇院的幕後模式。

### 4K 航拍圖錄

[打開圖錄](https://reymnbvv-crypto.github.io/videos/videos/010-cloud-city/stills/index.html)或從放映室點「4K 航拍圖錄」，後者會找到最接近播放時間的一格。看 [12.08 秒的輪緣](https://reymnbvv-crypto.github.io/videos/videos/010-cloud-city/stills/index.html?t=12.0833)、[33.08 秒的貨廂](https://reymnbvv-crypto.github.io/videos/videos/010-cloud-city/stills/index.html?t=33.0833)或 [42.30 秒的船艉](https://reymnbvv-crypto.github.io/videos/videos/010-cloud-city/stills/index.html?t=42.3)，可以在同一位置切換鏡頭效果，對照輪葉的銅邊和旗手的手勢。航速曲線、離水高度與累積航程取自影片機位。

縮圖下方的金點代表有一張同機位的對照圖。點圖或按 `1` 放大到原始像素，拖曳移動，按 `C` 切換鏡頭效果。左右鍵或在全圖上滑動換圖，按 `F` 進出全螢幕。圖錄不需 WebGL。放映室只提供連結，打開圖錄才載入縮圖和當前的 3840 × 2160 WebP。

```bash
python3 scripts/pack_cloud_stills.py --gl-egl --render
python3 scripts/pack_cloud_stills.py --site --archive
python3 scripts/verify_cloud_stills.py --archive
```

- `--render` 用 Three.js 重算十八格與三張對照圖，輸出到 `renders/cloud-stills/`。繪製完成後才替換原圖，並複核場景、模型、光影和圖片的 SHA-256，存為 `sources.json`。只更改說明和圖錄版面時可沿用原有 PNG。
- `--render --reuse` 會核對來源與每張圖的紀錄，只補算換過格號、遺失或內容有變的圖片。更動場景或引擎時仍會重繪整組。已有紀錄而比對不符的快取無法打包。
- `--site` 以 FFmpeg 編碼 WebP，依相機程式生成圖錄資料，連同片庫索引更新。依 `posterTime` 從同一格產生 1280 × 720 的 `media/poster.webp`。每個圖檔的網址附帶內容版號，入口也會隨換圖或修訂而更新。請一起提交 `stills/`、`media/poster.webp`、`meta.json` 和 `videos/manifest.json`。
- `--archive` 在本機產生 `renders/010-cloud-city-4K.zip`。解壓縮後開啟 `index.html` 即可瀏覽原始 PNG。圖錄的文字與飛行曲線都在檔案內，前往影片或幕後時才需要網路。若瀏覽器限制開啟本機網頁，可直接看資料夾內的 PNG。
- 檢查程式預設核對網站的封面、39 個圖檔、圖說、機位、放大位置和觸控操作。加上 `--archive` 會另在暫存目錄解壓縮，從獨立的本機 HTTP 站台重跑一次。測試使用 Python 的 Pillow、NumPy、Playwright，以及支援 ES 模組偵測的 Node.js，製作環境為 Node.js 24。

### 《雲山巨城》的混音與試片

片中原創配樂《引水入雲》共 24 小節。重製會用到 Node.js、NumPy、SciPy 和 FFmpeg。沿用《紙鯨》的取樣讀取器與 [VSCO 2 CE 的 CC0 樂器索引](../videos/009-paper-whale/audio/instruments.json)，只使用單音和打擊取樣。錄音為 Sam Gossner、Simon Dalzell，取樣剪輯為 Elan Hickler / Soundemote。詳見[來源與授權](https://github.com/sgossner/VSCO-2-CE/tree/440300901dfe9275fd84e0b7763af1f8443ae62e)。

電影混音及配樂、環境、動作三條試聽軌已在影片目錄中。若要從樂譜重製，請執行前兩行，會核對或下載樂器並重寫 MP3，在 `renders/` 另存 24 位元 WAV。改動音樂或算圖後，以後三行檢查混音、轉場與選段。所有秒數均從原片起點計算。

```bash
python3 videos/009-paper-whale/audio/orchestra.py
python3 videos/010-cloud-city/audio/compose.py
python3 scripts/render_mp4.py --video 010-cloud-city --gl-egl --no-subtitles --start 7 --duration 15 --frame-cache renders/m3-frames --crf 14 --output renders/010-trial.mp4
python3 scripts/cloud_motion.py renders/010-trial.mp4 --start 7 --duration 15
python3 scripts/verify_cloud_audio.py renders/010-trial.mp4 --start 7 --duration 15
```

片長 54 秒的母帶建議採用以下設定。WAV 由以上第二行產生。保留無字幕畫面，另行封裝可切換的字幕軌。

```bash
python3 scripts/render_mp4.py --video 010-cloud-city --gl-egl --sample-grid 4 \
  --no-subtitles --bgm-wav renders/010-soundtrack.wav --aac-kbps 320 --save-mix \
  --frame-cache renders/master-frames --crf 10 --output renders/010-cloud-city.mp4
python3 scripts/verify_cloud_audio.py renders/010-cloud-city.mp4 --lossless renders/010-cloud-city.mix.wav
```

`acoustics.py` 從航線和場景資料每秒取 120 組位置，回推聲音發出時的位置與左右耳的到達時間。水輪、水閘、鋼索、飛艇的位置或速率改動後，要重製混音。幾個近距離的接觸聲另由 `video.js` 的 `audioCues` 疊入。總輸出經過 Web Audio 母帶保護器，可能有數毫秒固定前視延遲。`verify_cloud_audio.py` 會比對解碼後的聲道、取樣數和峰值，並沿時間軸取多個視窗交叉比對波形，分辨固定差值和音訊逐漸漂移。檢查全片時，去掉選段參數。全片核對整合響度，選段則依 48 kHz 的起訖取樣與原片同段比較，允許相差 1 LU。提供 `--lossless` 時以這份全長混音為準，未提供時比對影片目錄的混音。兩種檢查都要求真峰值不超過 −1 dBTP。

客車的輪軸角度和吊點弧長、吊臂捲筒的收繩量、往復泵的十字頭行程都由畫面提供。艇槳按船身的俯仰與側傾定位，布料短音取引風旗外端相對船身的加速度。列車與飛艇的汽笛、港鐘和島上遠鐘另有 12 處早期反射。聲音先從發聲時的位置到反射點，再由反射點傳到移動中的鏡頭。其餘尾音由立體聲殘響補上。反射點來自山谷的固定實景，強度按混音選定，沒有模擬整座城的聲波繞射。

調整山壁、橋面、碼頭或聲源後可執行 `python3 scripts/verify_cloud_audio.py --space --gl-egl`。檢查行程和旗面時序，於發聲前後抽查通往反射點的兩段聲程與最近的實景，並把距離除以每秒 343 公尺，核對傳聲時間。幾何檢查忽略樹葉、霧和活動物體。如反射面已搬移，需於 `audio/acoustics.py` 的 `ECHOES` 更新該組世界座標，重製混音並回聽。

每秒另核對左右兩條波形及左右差，避免只比對中央聲道時漏掉聲像錯置。以 `--lossless` 指定全長電影混音，可比較 AAC 編碼前後的全頻與高頻誤差。合併單聲道時採左右等量相加取半，在 0.4 秒的視窗內分別計算全頻、30–140 Hz 和 240–7000 Hz 的能量變化。這些是數位訊號量測，無法代表特定喇叭上的聽感。

### 下載用的立體聲分軌

想在剪輯軟體裡拆開樂曲、風瀑和飛行聲，可以從相同的樂譜與定位程式重製三軌。先依上節產生 `renders/010-soundtrack.wav`，再執行第一行。第二行先做試聽。第三行須等全長無損混音、母帶 MP4 和[網站播放檔](#同時提供-720p-與-1080p)都完成。

```bash
python3 scripts/pack_cloud_sound.py --stems
python3 scripts/pack_cloud_sound.py --audition --gl-egl
python3 scripts/pack_cloud_sound.py --archive
```

- `--stems` 產生 `renders/010-sound/` 下三條 24 位元 WAV 和一條合奏。重製過程不會寫入網站的 MP3。程式會把合奏逐樣本對照原始混音，再驗證三軌的和。
- `--audition` 用劇院離線混音，直接得到 `renders/010-cloud-city-audition.wav` 和 `renders/010-cloud-city-audition.zip`。預先檢查左右聲道、合奏和 12 個額外打點。章節與聲音字幕由當下的航段與字幕檔生成，無須先算出 MP4。可以和 `--stems` 合用。
- `--archive` 加入 `renders/010-cloud-city.mix.wav`，核對這條送入 AAC 前的 32 位元浮點混音與母帶的時間對齊，並查驗兩份 WebVTT 和航段。完成後在 `renders/010-cloud-city-sound.zip` 保留五份 WAV、[分軌說明](../videos/010-cloud-city/audio/分軌說明.txt)、章節、聲音字幕和逐段航拍時間表。可以和 `--stems` 合用。
- 所有聲音檔都和第 0 秒對齊。要重新調整平衡，請只開 01、02、03。要搭配成片畫面並保留放映引擎的 12 個聲音打點，只開 05。

### 逐格檢視編碼損失

`scripts/inspect_quality.py` 讀取固定幀率、BT.709 有限範圍的 YUV 4:2:0 MP4，核對每格的呈現時間。參照可以是 MP4，或 `--frame-cache` 下直接存放 `000000.png` 的那一層資料夾。以 `--first` 指定母帶或快取的起始格，預設從零開始。以下範例的萬用字元適用於資料夾裡只有一種快取的情況。

```bash
python3 scripts/inspect_quality.py renders/010-cloud-city.mp4 renders/master-frames/*/ --csv renders/hd.csv
python3 scripts/inspect_quality.py videos/010-cloud-city/media/screening.mp4 renders/010-cloud-city.mp4 --xpsnr
```

可選的 `--csv` 會用新檔記下各格的結果。`--xpsnr` 需要有 xpsnr 濾鏡的 FFmpeg。在縮圖前先用與匯出相同的方式將 PNG 轉為亮度和色度，然後按網站版的 Lanczos 方法縮到相同尺寸。PSNR 用各格平均誤差能量換算。SSIM 與逐格 XPSNR 採算術平均。報表使用亮度通道。數字適合找出容易受壓縮影響的位置，還須檢查該段的紋理、邊緣和移動中的細節。

## 交付有章節的原畫質 MP4

先依照上一節匯出原生全片，保留混音並用 `--no-subtitles` 關掉字幕燒錄。若要給剪接師或觀眾一個能跳鏡、自由開關聲音字幕的單一 MP4，執行以下指令。

```bash
python3 scripts/screening_mp4.py --video 009-paper-whale --input renders/film.mp4 --offline renders/film-chapters.mp4
```

`--offline` 只建立新檔。它保留輸入的畫質與音質，逐軌比對 H.264 和 AAC 封包的 SHA-256，再解碼檢查影格、章節和字幕。選用字幕採用 MP4 的 mov_text，預設關閉。章節選單和字幕開關取決於播放器，片庫頁的「流暢播放」另有網頁控制項。若只想重新包裝，修改鏡名或字幕後用新檔名執行即可，無須重畫全片。

## 把成片放進網站

在裝置上看[《紙鯨》流暢播放版](https://reymnbvv-crypto.github.io/videos/#/video/009-paper-whale?watch=1)。這條路徑使用瀏覽器內建的 MP4 播放器，不會載入影片場景、Three.js 或另外下載混音。從片庫、即時劇院、3D 載入失敗的提示頁都能進入。分鏡選單可跳到指定鏡頭，按 C 或「繁中字幕」開關聲音字幕。下載影片或字幕時，請把兩個同名檔放在一起。

1. 先逐格算出完整原生 MP4。保留混音，關掉字幕燒錄。
2. 從原生 MP4 產生網站版本。以下指令會改寫該片的 `media/screening.mp4`、兩份 WebVTT 與兩處 JSON 索引。原生 MP4 留在 `renders/`。
3. 用 `verify_screening.py` 測試《紙鯨》的連結、選鏡、字幕、片尾、手機版面、網路中斷及劇院往返。其他影片可透過 `verify.py --video <ID>` 檢查登錄與檔案。

```bash
python3 scripts/render_mp4.py --video 009-paper-whale --no-subtitles --output renders/film.mp4
python3 scripts/screening_mp4.py --video 009-paper-whale --input renders/film.mp4 --bitrate 3600
python3 scripts/verify_screening.py --full
```

`--full` 會從網站檔驗證一次離線封裝，再以正常速度從頭播放到片尾，核對 30 個鏡頭與 41 句字幕，並列出本次瀏覽器顯示影格與等候資料的統計。省略時保留跳轉、字幕、重試、停用 WebGL 與即時劇院測試。

`--bitrate` 指整部片的目標視訊位元率，單位 kb/s。FFmpeg 先分析每一格，再按畫面複雜度分配位元。長邊最多 1280 像素，每兩秒設一個跳轉點，保留原幀率，直接複製 AAC 音軌。重製後以 ffprobe 實際解碼，核對時間戳、影格、尺寸與音軌起訖。若接近 GitHub 單檔大小限制，可在保留原生檔的情況下調低位元率再試。

- `screening` 欄位同時登錄於 `meta.json`、`videos/manifest.json`。`src`、`captions`、`chapters` 都以該片目錄為基準。所有登錄的播放檔與字幕共用同一個媒體版號。字幕來自 `subtitles.json`，鏡次來自 `video.js` 的 `chapters`，沒有對應資料時省略該軌。畫面或混音有變時，先重算原生檔。
- `#/video/009-paper-whale?watch=1&t=103.55` 可直接停在穿海瞬間。「複製此刻連結」保留秒數。切去即時劇院後即可檢查機位與分軌。
- 支援 HTTP Range 的伺服器可按播放位置回傳片段。若本機靜態伺服器只給完整檔案，播放器會沿用這次回應建立暫時的本機位址。載入完成再跳轉，離開頁面時釋放。請等「正在開啟影片」提示消失後再試播。

### 同時提供 720p 與 1080p

當原片為 1920 × 1080 或 1080 × 1920、每秒至多 60 格，可以加上 `--hd-bitrate` 另做一份原尺寸的播放檔。以《雲山巨城》的 54 秒航拍為例，畫面裡的簷瓦、纜索和逆光水花很細，適合讓編碼器多花時間追蹤移動中的邊線。兩種尺寸各跑兩遍，音軌均沿用原生檔。

```bash
python3 scripts/screening_mp4.py --video 010-cloud-city --input renders/010-cloud-city.mp4 \
  --png-source renders/master-frames/*/ --bitrate 6700 --hd-bitrate 14100 --detailed
python3 scripts/verify_cloud_screening.py --gl-egl --full
```

- `--png-source` 可以直接從原生無損快取製作網站版，避免先壓成母帶再壓一次。參數指向含有 `000000.png` 的資料夾。上例的萬用字元只適用於只有一種快取的情況。有多種時，請用原生算圖日誌內的完整快取路徑。程式逐張核對數量、長寬、序號、快取識別碼與 PNG 校驗碼。音訊取自 `--input`。請選擇同一版的全長、無燒錄字幕畫格，避免混用格數相同的舊鏡位或舊片。省略這項時，仍會由母帶轉檔。
- `--detailed` 會採用較慢的 x264 預設值，把動態搜尋範圍擴到 32 像素，預讀 96 格。1080p60 用 H.264 Level 4.2，上限四個參考影格。網站檔採 BT.709、4:2:0、一般電視範圍。各檔要小於 100 MiB。估算檔案大小時，把視訊和音訊的 kb/s 相加，乘以秒數再除以 8,000，得到約略的 MB，另留封裝及編碼誤差空間。
- `screening.src` 指向基本版，`screening.hd.src` 指向 `media/screening-1080.mp4`。索引、下載檔名、尺寸和大小跟著選擇的畫質變動。分鏡與字幕共用，兩個 MP4 和兩份 WebVTT 一起決定媒體版號。
- 桌機優先載入 1080p。窄螢幕、橫拿的小型觸控裝置、開啟節省流量或瀏覽器回報慢速連線時，優先用 720p。只會請求選定的畫質。切換時保留秒數、音量、字幕與倍速。若裝置要求手動啟播，按播放繼續。
- 若有離線製作手記，可在影片的兩處索引加上 `booklet` 物件。`file` 填 `docs/cinematics/` 下的 PDF 檔名，`title` 填連結名稱，`version` 使用檔案 SHA-256 的前 12 個十六進位字元。放映頁會在觀眾按下下載時才取檔。
- `verify_cloud_screening.py` 先核對 10 段、21 句字幕、時間戳、色彩及 AAC 封包。接著檢查切換、下載、行動排版、慢速連線、載入中斷和回到幕後的位置。加上 `--full` 會把兩個版本各播放一次。若預覽環境不使用 EGL，可省略 `--gl-egl`。

## 為影片加入 3D

依 [導演手冊](DIRECTOR.md) 建立影片，在 `meta.json` 加入 `"renderer": "three"` 啟用劇院畫質選單。於 `videos/<影片 ID>/video.js` 引入本機的 [Three.js r180](../engine/vendor/three/README.md)。此例使用兩個攝影機關鍵影格和一個旋轉的琺瑯色圓環。

```js
import {
  THREE, createThreeLayer, createCameraTrack, createPBRMaterial, addStudioLights,
} from '../../engine/three.js';

export function setup(env) {
  const layer = createThreeLayer(env, { near: 0.1, far: 50, exposure: 1 });
  const ring = new THREE.Mesh(
    new THREE.TorusGeometry(1, 0.24, 32, 96),
    createPBRMaterial({ color: 0x168c88, roughness: 0.24, clearcoat: 0.6 }),
  );
  layer.scene.add(ring);
  addStudioLights(layer.scene);
  const track = createCameraTrack([
    { time: 0, position: [-2, 1, 5], fov: 36, roll: -0.12 },
    { time: 5, position: [2, 3, 5], target: [0, 0, 0], fov: 32, roll: 0 },
  ]);
  return { layer, ring, track };
}

export function render(ctx, t, env, { layer, ring, track }) {
  ctx.fillStyle = '#0c1520';
  ctx.fillRect(0, 0, env.width, env.height);
  track.apply(layer.camera, t);
  ring.rotation.set(0.35, 0.8 * t, 0);
  layer.draw(ctx);
  // 在這裡加上前景圖文，劇院會在最上層繪製字幕。
}
```

- 攝影機的 `time` 以秒為單位，`position` 和 `target` 為世界座標，`fov` 以度數表示，`roll` 以弧度表示。鏡頭在關鍵點之間平滑移動，在範圍外停留於首尾姿勢。使用絕對時間設定物件位置和角度，避免依賴上一格或真實時鐘。
- 邏輯尺寸為 `env.width`、`env.height`。每格的 `env.target` 另提供合成畫布像素 `width`、`height`，用途 `purpose` 為 `thumbnail`、`preview` 或 `export`。縮圖長邊最多 560 像素。`quality` 為 `preview` 或 `high`，在同一次播放中可能切換。可在 `render` 內據此調整星塵數、陰影與材質。匯出時兩種編碼模式皆為 `high`。
- 如果必須在 `setup` 時依畫質決定幾何細節，可以在 `videos/manifest.json` 對應影片加入 `"rebuildPreviewOnQualityChange": true`。劇院切入或離開原生檢視會暫停計時，建立新場景，保留分層和音軌後釋放舊場景。模型下載失敗時會沿用原場景。自動與輕量之間只調整畫布上限。使用原生檢視時，幕後連結會附上 `quality=high`。可執行 `python3 scripts/verify_cloud_native.py --gl-egl` 檢查切換和連結還原。
- `setup(env)` 可非同步預載，`render` 必須同步完成。劇院、縮圖、懸停及匯出各自持有狀態。切換場景或取消時 `env.signal` 會中止。圖層和模型會自動回收，其他資源可於建立時登記 `env.onDispose(() => resource.dispose())`，或匯出 `dispose(state, env)`。同一資源只需登記一次。場景外自建的貼圖、材質和計時器也需要處理。
- 要載入模型時，於非同步 `setup` 中從 `../../engine/glb.js` 匯入 `loadGLB`，使用 `const model = await loadGLB(env, 'assets/model.glb')` 和 `layer.scene.add(model.scene)`，並讓狀態包含 `model`。每格合成前呼叫 `model.sample(t, 0)`，第二個參數是 `model.clips` 內的循環片段索引。靜態模型無須取樣。
- 使用同源、自帶貼圖與緩衝資料的 GLB 2.0。外連資源與重新導向會被拒絕，請於製作端先將 Draco、Meshopt 或 KTX2 等需另外解碼的內容轉成一般幾何與 PNG/JPEG 貼圖。

## 驗證方式

```bash
python3 scripts/verify_sessions.py
python3 scripts/verify_export.py
python3 scripts/verify_export_advanced.py
python3 scripts/verify_mp4_check.py --gl-egl
python3 scripts/verify_export_dialog.py --gl-egl --full
python3 scripts/verify_three.py
python3 scripts/verify_glb.py
python3 scripts/verify_orbit.py
python3 scripts/verify_render_mp4.py
```

`verify_orbit.py` 預設只以劇院高畫質模式下載前 6 格，加入 `--full` 可下載並檢查全部 120 格。片庫相容性和長片時間戳的量測方法見 [第一階段基準](BENCHMARK.md)。

## 第二階段實測

2026-12-12，劇院與引擎版本 `6e78438`。同一台 Linux 雲端機器，Chromium 156.0.8078.79、SwiftShader 軟體渲染。影片取樣以 1440 × 900、DPR 1、本機字型執行。每項數字來自各版本一次量測，可能受系統負載影響。

| 九部舊片 | [第一階段](benchmark-baseline.json) | [第二階段](benchmark-phase2.json) |
| --- | ---: | ---: |
| 每秒繪製次數中位數 | 59.50 | 59.59 |
| 每秒繪製至少 58 次的影片 | 7 | 7 |
| 跳轉至另一時間後再返回，像素相同 | 9 / 9 | 9 / 9 |
| 720p 兩秒片段匯出耗時中位數 | 2.34 秒 | 2.27 秒 |
| 1080p 兩秒片段匯出耗時中位數 | 3.70 秒 | 3.62 秒 |
| 逐格輸出且解碼得到完整 120 格 | 18 / 18 | 18 / 18 |

逐片比對，繪製次數最大降幅 0.9%，間隔 P95 最大增幅 4.1%，短片匯出時間最大增幅 13.0%。均低於第一階段建議的複查門檻。較重的兩部舊片 003 和 004 分別為 47.85 和 50.22 次／秒。簡單的 1080p WebGL 2 色帶合成含讀回，P95 從 16.0 ms 變成 17.1 ms，已超過 60 Hz 的單格時間。

### 連續三分鐘匯出

用既有 2D 影片 006 的前 180 秒，測試一般模式的原生 1080p60 逐格輸出，保留字幕、旁白、配樂和音效。

| 指標 | [第一階段](benchmark-180s.json) | [第二階段](benchmark-phase2-180s.json) |
| --- | ---: | ---: |
| 匯出耗時 | 288.17 秒 | 300.37 秒 |
| H.264 / Opus 檔案大小 | 59,202,144 位元組 | 59,202,144 位元組 |
| 解碼影格 | 10,800 | 10,800 |
| 最大影格時間戳偏差 | 0.0003 ms | 0.0003 ms |
| 解碼音訊起訖 | 0.0065–180 秒 | 0.0065–180 秒 |

本次多用 12.20 秒，約增加 4.2%。兩次都通過影格數、時間戳與音訊長度檢查。這項測試衡量既有長片的編碼與混音能力，3D 場景另測如下。

### 《星軌儀》校準場景

- 劇院以輕量預覽顯示 480 × 270，從下載介面選擇高畫質與原生尺寸。實測編碼器收到 20 Mbps 的目標設定，下載後解碼確認 1080p24、120 格、時間戳及 48 kHz 立體聲通過。切換畫質、跳轉再回到同一時間與品質，像素雜湊一致。關閉 WebGL 2 後，能由提示頁返回片庫並播放 2D 影片。
- 命令列完整算圖耗時約 131 秒。成品 7,042,756 位元組，1920 × 1080、24 fps、H.264 和 48 kHz 雙聲道 AAC。兩軌均為 5 秒，解碼得到 120 格，縮至 96 × 54 後的逐格雜湊仍有 120 種。音訊樣本峰值約 −13.9 dBFS。
- 預覽以簡化材質、減少星塵和停用陰影節省運算。此機使用 SwiftShader，640 × 360 暖機後的幾次預覽取樣約每格 54–72 ms，無法穩定達到 24 fps。原生檢視會恢復場景的完整材質與陰影。實體 GPU 與手機硬體速度仍須分別測量。
- 這支短片只校準機械運動與透明合成。其他場景的模型數、燈光、粒子、畫面尺寸與幀率都會影響耗時，製作長片前應先測算其中最複雜的鏡頭。

### 同一部影片拆成多個 ES 模組時

瀏覽器載入 `video.js?v=2` 時，不會自動把版本參數帶給 `import './tide.js'`。若同一頁先用舊檔畫過縮圖，重試入口檔也可能繼續取得舊模組。曾發生的症狀是 `does not provide an export named 'wave'`。

多檔影片可選用內容版號。修改後在專案根目錄執行下列指令，將更新的 JS、`meta.json` 和 `videos/manifest.json` 一起提交。

```bash
python3 scripts/version_video.py 009-paper-whale
python3 scripts/version_video.py 009-paper-whale --check
```

工具從 `video.js` 和可選的 `storyboard.js` 追蹤影片資料夾內以 `./` 開頭的靜態 JS 引用，以去掉舊版號的內容計算同一份雜湊。動態匯入、其他查詢參數和共用引擎由各自的入口管理。網站仍可直接用 HTTP 伺服器開啟。已啟用 `moduleVersion` 的影片也會在 `verify.py` 自動檢查版號。
