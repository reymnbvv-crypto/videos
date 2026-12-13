# 程式動畫導演手冊｜一部無配音短片的製作方法

一頭怕水的紙鯨，要替山城求一場雨。只用兩個動作就能先試這個故事。第一滴水碰到尾巴，牠縮起來。再遇到水，牠主動伸出同一片尾鰭。把中間那段交給觀眾真正看得見的困境。

[![紙鯨和金魚從倒懸的山城下方游過](cinematics/frames/cover.webp)](https://reymnbvv-crypto.github.io/videos/#/video/009-paper-whale)

[網站圖解](https://reymnbvv-crypto.github.io/videos/#/guide)　·　[短片企劃表](https://reymnbvv-crypto.github.io/videos/#/guide/plan)　·　[《紙鯨》完整製作紀錄](examples/PAPER-WHALE.md)　·　[五秒可執行範例](examples/FOLD.js)

## 選一個入口

- **想拍連續航拍**　讀[《雲山巨城》技術手記](https://reymnbvv-crypto.github.io/videos/docs/examples/cloud-city/)。比較同一機位下兩版山城的輪廓，再從第 1,736 格觀察攝影機如何先抬頭、後爬升。[十段航線](../videos/010-cloud-city/README.md)可直達劇院的相應畫格。
- **離線翻閱**　下載[三十鏡製作手記 PDF](cinematics/Paper-Whale.pdf)。橫式 16 頁，第 3 到 12 頁對照同一刻的動態分鏡與正片。第 13 頁可讀穿海波形，第 14 頁看紙鯨展開，第 15 頁可列印畫分鏡。連網時點圖可開啟同一刻的畫面。
- **想先看懂手法**　打開[製作指南](https://reymnbvv-crypto.github.io/videos/#/guide)，先試第六章的水面開關。再進劇院按「幕後」，切換左右比對，拖動分隔線。按「從鏡首播放」看動作，暫停後用左右方向鍵檢查接觸。
- **想自己做一支**　用[企劃表](https://reymnbvv-crypto.github.io/videos/#/guide/plan)寫下五段動作、畫幅和聲音記號。複製提示詞或下載 `PLAN.md`。表單只暫存在目前瀏覽器分頁，不會代為建立專案。
- **想直接寫程式**　在專案根目錄執行 `python3 -m http.server 8000`，用瀏覽器開啟 [3D 摺紙練習](http://localhost:8000/#/guide/modeling)。按「試摺這張紙」，下載範例並參考[第三章](cinematics/MODELING.md)。網頁圖解不需 WebGL，三維練習與即時劇院需要 WebGL 2。

## 十章技術路線

| 章節 | 先做出什麼 | 如何判斷可往下走 |
| --- | --- | --- |
| [01　無聲敘事](cinematics/STORY.md) | 鏡次表和 12 fps 分鏡 | 靜音仍能辨出主角的選擇 |
| [02　美術與光色](cinematics/ART.md) | 同一地點兩張色稿 | 縮小後仍看得出焦點 |
| [03　三維建模](cinematics/MODELING.md) | 可轉動、展平的紙模型 | 轉到背面時印刷與摺邊仍相接 |
| [04　動作表演](cinematics/ANIMATION.md) | 三個關鍵姿勢及次要動作 | 身體的不同部位先後到位，倒拖能重現 |
| [05　攝影機](cinematics/CAMERA.md) | 機位曲線和視線參照 | 切鏡前後能找到主角，近景有視差 |
| [06　水與特效](cinematics/VFX.md) | 共用水線、接觸、遮擋和飛沫 | 落點沒有浮空或提前濺水 |
| [07　音樂與聲效](cinematics/SOUND.md) | 三份分軌、混音及聲音字幕 | 單聽能辨材質，混合能辨主次 |
| [08　合成與後製](cinematics/POST.md) | 合成順序與範圍遮罩 | 只有介質後方的景物受折射影響 |
| [09　效能調校](cinematics/OPTIMIZATION.md) | 最重的一鏡與成本記錄 | 預覽可降階，成片保持原生細節 |
| [10　驗證與匯出](cinematics/QA.md) | 短樣、成片和驗證記錄 | 核對畫面、聲音、時間戳與部署 |

## 給接手製作的 AI

先依 [AGENTS.md](../AGENTS.md)、[進度](../PROGRESS.md) 與 [AI 導演手冊](DIRECTOR.md) 確認目前影片和規格。下列做法以無配音劇情片為例，片長、鏡數和節奏依委託調整。

1. **把想法寫成一次選擇。** 記下主角、想完成的事、怕付出的代價、觀眾看得見的決定，以及能在結尾換一次意義的形狀或聲音。開設[製片工作區](../workspace/README.md)，記錄來源、授權和確定的取捨。
2. **先做時間表。** 以全片秒數表示每鏡起訖，另寫下景別、方向、落點、主要聲源與可執行函式。用同一張表驅動 `storyboard.js`、`video.js` 和劇院分鏡。先靜音看一次，剪掉重複交代動機的鏡頭。
3. **拿最難的幾秒驗證。** 選一段同時有運鏡、遮擋、形變和聲音變化的鏡頭。保留前一個版本，以相同尺寸、速度和音量比較。記錄是哪一格、哪一層、哪一聲需要修改。
4. **把表演帶到全片。** 每個場景先算絕對時間，再轉成相對秒數。攝影機、模型與音效共用事件，保留返回原場景時可辨認的地標。為長片分開預覽、逐格輸出和母帶重製的成本。
5. **交付並留下重製方法。** 跑[驗證指令](cinematics/QA.md)，查看實際成品和字幕，再測最窄畫幅與節目中段的連結。標出哪些是實機、哪些是模擬。保留影片計畫待驗收。

### 交給 AI 的起始文字

```text
用 CodeReel Studio 製作一支 60 秒、16:9、60 fps 的原創無配音短片。
主角是一隻怕光的夜蛾。它要在天亮前替窗內的幼苗推開百葉窗。
以逐漸拉長的條狀光斑做視覺記號，用木片的兩次輕響作前後呼應。
先做可靜音閱讀的動態分鏡，再驗證翅尖推動葉片那一鏡的接觸、投影和聲音。
保留配樂、環境、動作三份分軌，附可切換的繁體中文聲音字幕。
完成全片後檢查逆向跳轉、關鍵格、實際音軌與匯出檔，附可重製的命令和作品連結。
```

### 沿用紙鯨規格委託新片

把下面的【】換成自己的故事。若只有一句靈感，可以寫「其他由你提案」。若 AI 看不到這個專案，請一併提供[專案連結](https://github.com/reymnbvv-crypto/videos)和[成片規格](../videos/009-paper-whale/README.md)。

```text
請在 CodeReel Studio 製作一部全新的原創無配音 3D 短片，以已結案的《紙鯨》（009-paper-whale）為製作及驗收基準。另建新片 ID，保留原片。先讀專案規範、docs/DIRECTOR.md、docs/CINEMATIC.md 和 docs/examples/PAPER-WHALE.md。

故事是【主角】為了【目標】，必須克服【障礙】。我希望觀眾從【開場感受】走到【結尾感受】。視覺方向為【材質、光線或色彩】，最想看到【一個關鍵動作】。其他創意由你決定。

製作約 180 秒、16:9、1920 × 1080、60 fps，約 30 鏡，鏡數依敘事調整。以動作、表情、構圖和聲音推進故事，靜音也要看得懂主角的選擇。讓一個視覺細節和一個聲音在結尾呼應開場。用真正的三維模型和攝影機呈現重量、遮擋、接觸與形變。原創配樂、環境、動作聲各自保留分軌，附可開關的繁中聲音字幕。

先做全長低幀率動態分鏡，再選最難的 15 秒做帶聲試片。檢查最關鍵的接觸、運鏡、光影與聲音落點，實測算圖時間，修正後完成全片。交付 1080p60 逐格 MP4、免 WebGL 的 720p60 網站版、原始碼、章節、字幕及逐鏡幕後。檢查成片格數、音畫同步、切換與倒拖、手機版面及完整播放。每個驗證通過的里程碑可推送 main，完片先保留待驗收。
```

依需要再加一句。

- **先討論**　「先給我兩個創意方向和各自最難的一鏡，等我選完再做分鏡。」
- **想先看試片**　「完成 15 秒試片就先停下，讓我看畫面、聽聲音，再決定全片方向。」
- **直接製作**　「你自行比較試片並修正，接著完成全片，交付時說明試片做了哪些改動。」
- **採用 Blender**　「請用 Blender 建立可編輯的模型、材質和動畫。保留 .blend，另匯出自含貼圖的 GLB 2.0，在 CodeReel 中驗證動畫、倒拖和匯出。先測最難鏡頭，再評估哪些畫面值得由 Blender 直接算圖。」

[《紙鯨》製作紀錄](examples/PAPER-WHALE.md)的 30 鏡是節奏參考。若想保留同樣的衝擊力，可以指定一個需要被看清楚的瞬間，例如「玻璃鐘第一次敲響前，先讓鐘擺停住，再讓整座溫室的葉片同時顫一下」。

## 怎麼把自己的鏡頭接到「幕後」

所有影片都有分鏡、字幕與音效落點的基本筆記。劇院讀取影片模組的 `chapters` 與 `audioCues`。替每個鏡次加上 `lens`、`action`、`lesson`、`file` 和 `symbol`，就能把說明、單鏡提示詞和實際程式連在一起。`file` 使用影片目錄同層的 JS 檔名，`symbol` 對應具名函式。鏡次的起訖用全片秒數。

```js
export const chapters = [{
  start: 0, end: 5, title: '深呼吸', lens: '側面特寫',
  action: '窗簾鼓起，蛾翼停了一拍。',
  lesson: '先看布面移動，再讓風影落到翅膀。',
  file: 'video.js', symbol: 'render',
}];

export const study = {
  modes: { film: '成片', clay: '素模' },
  layers: { lights: '燈光', particles: '風塵' },
  marks: [[1.5, '翅尖碰到窗簾']],
};
```

宣告視圖還要在 `render` 實作相應畫法。例子裡，`lamp` 是本鏡的燈組，`dust` 是粒子物件，`surface`、`paper` 和 `clay` 由 `setup` 建立。每次重繪都讀取當格狀態，包含恢復全開的情況。

```js
const ui = env.target.purpose === 'preview' ? env.study : undefined;
lamp.visible = !ui?.hidden?.lights;
dust.visible = !ui?.hidden?.particles;
surface.material = ui?.mode === 'clay' ? clay : paper;
```

內建按鈕代號可選 `film`、`board`、`split`、`wire`、`clay`、`camera`。只列出實作過的視圖。`split` 讀 `env.study.split`（0 到 1），`camera` 讀 `env.study.orbit`（角度）。參考[本片幕後程式](../videos/009-paper-whale/behind.js)與[播放器控制](../app/study.js)。若有分軌，再依[聲音章](cinematics/SOUND.md)設定 `meta.audio.stems`。

分享連結可由「複製幕後連結」直接取得。例子 [103.55 秒的機位](https://reymnbvv-crypto.github.io/videos/#/video/009-paper-whale?tab=study&t=103.55&mode=camera&orbit=-52) 與 [關閉水層的畫面](https://reymnbvv-crypto.github.io/videos/#/video/009-paper-whale?tab=study&t=103.23&hide=water) 會保留各自的設定。離開幕後回到正常預覽。匯出使用獨立的工作階段。

## 延伸資料

[3D、GLB 和逐格算圖](RENDERING.md)　·　[配樂庫與素材授權](BGM.md)　·　[基準測試](BENCHMARK.md)　·　[有旁白的製作流程](VOICEOVER.md)
