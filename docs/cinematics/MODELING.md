# 03　三維建模｜折出一頭能展成地圖的鯨

[導演手冊](../CINEMATIC.md)　·　[互動圖版](https://reymnbvv-crypto.github.io/videos/#/guide/modeling)　·　[看紙鯨線框](https://reymnbvv-crypto.github.io/videos/#/video/009-paper-whale?tab=study&t=119.35&mode=wire)　·　[看半展的素模](https://reymnbvv-crypto.github.io/videos/#/video/009-paper-whale?tab=study&t=121.67&mode=clay)

![第 119.35 秒，有細小纖維、河流和朱印的立體摺紙鯨。](frames/modeling-b.webp)

## 五秒可動範例

開啟上方「互動圖版」，按「試摺這張紙」，將時間從零拖到 2.90 秒。再勾選線框。沿藍河追蹤一個頂點，它會隨紙面移動，但留在原本那個三角面上。

[下載或查看 FOLD.js](../examples/FOLD.js)。這是完整的影片模組。它只使用專案內建的 Three.js 和數學工具。放到 `videos/<新片 ID>/video.js` 後，相對匯入路徑不必修改。原始碼附兩個鏡次和四個 `audioCues`。「試摺這張紙」可無聲拖曳，劇院和下方的有聲影片可聽到三聲輕響與攤紙聲。

### 直接練習兩種摺角

在[第三章](https://reymnbvv-crypto.github.io/videos/#/guide/modeling)展開「有聲比較兩種摺角」，按「停在 2.90 秒」。切換原作、淺摺和左右並排，找出紅印移動的方向。這個步驟不需要 WebGL。播放中切換時，影片會沿用原來的時間和聲音。

[下載並排 MP4](fold/pair.mp4)　·　[繁中聲音字幕](fold/zh-Hant.vtt)　·　[第 174 格](fold/angle.webp)

每個版本占同一格的一半。原作在左側，最大摺角為 0.92 弧度，約 53°。淺摺在右側，最大摺角為 0.48 弧度，約 28°。兩側的紙面長度相同，傾角較小時，紙面投影在水平軸的長度會變大。前後比較時只改角度，固定運鏡和節奏，才能看出它的影響。

收到練習包時，先將整份 ZIP 解壓縮，開啟 `Paper-Whale/START.html`。比較原作與淺摺版，兩邊都是 300 格、五秒，使用同一條 AAC 音軌。停在 2.90 秒切換版本，沿著紅印和河道觀察傾角的影響。若裝置限制本機網頁，可直接播放 `Lab/Fold.mp4` 和 `Lab/Shallow.mp4`。

想自己動手時，練習包內的 `Studio` 已經有《紙鯨》和《摺一張河》。打開 `videos/010-fold-river/video.js`，把 `theta` 那行的 `.92` 改成 `.70`，依照起始頁的方式在本機開啟劇院。這只會改動練習副本。起始頁的兩支 MP4 會一直保留，方便對照。

若要從原專案重建練習包，先以 Git 取得完整專案，依[離線輸出說明](../RENDERING.md#離線輸出-mp4)準備環境。從專案根目錄執行以下指令。

```bash
python3 scripts/pack_practice.py --output renders/Paper-Whale-Studio.zip
```

指令只會建立新檔。程式從本章讀取下方兩段 JSON，配合 `FOLD.js` 在暫存目錄算出兩個版本，檢查音軌、生成同一格的靜幀，並將網頁版正片、聲音、範例、製作指南和手記放入壓縮包。程式複製 Git 已追蹤檔案的目前內容，若曾修改素材或教學，分享前請先查看副本。練習包內的片庫與原專案分開，手記中的外部連結仍需網路。

想把自己的兩個版本放在同一個影格時，可以在解壓後的 `Paper-Whale` 資料夾執行以下指令。輸入影片要先對齊相同的長度、起點和幀率。左右各 960 × 540，配第一支影片的聲音。網頁用 `object-fit: cover` 配合 `object-position` 切換要顯示的半邊。

```bash
ffmpeg -i Lab/Fold.mp4 -i Lab/Shallow.mp4 -filter_complex "[0:v]scale=960:540:flags=lanczos[left];[1:v]scale=960:540:flags=lanczos[right];[left][right]hstack=inputs=2:shortest=1[v]" -map "[v]" -map 0:a:0 -c:v libx264 -preset slow -tune animation -refs 4 -level:v 4.2 -profile:v high -crf 15 -pix_fmt yuv420p -g 60 -color_primaries bt709 -color_trc bt709 -colorspace bt709 -c:a copy -movflags +faststart pair.mp4
```

### 加入自己的片庫

選一個片庫尚未使用的 ID。以下以 `010-fold-river` 為例，請先確認目錄和索引均未占用。建立同名資料夾，將下列內容存為 `meta.json`，把整份物件也放入 `videos/manifest.json` 的 `videos` 陣列，更新 `updatedAt`。`createdAt` 請填入製作當日的日期。

```json
{
  "id": "010-fold-river",
  "title": "摺一張河",
  "subtitle": "沿藍線追蹤八個紙面。",
  "description": "一張地圖收起再攤開。",
  "status": "draft",
  "featured": false,
  "category": "動畫練習",
  "tags": ["摺紙", "3D"],
  "aspectRatio": "16:9",
  "width": 1920,
  "height": 1080,
  "renderer": "three",
  "fps": 60,
  "duration": 5,
  "posterTime": 2.9,
  "theme": "cinema-dark",
  "hasVoiceover": false,
  "audio": { "bgm": { "preset": "none" }, "voiceover": null },
  "createdAt": "2026-12-12"
}
```

`subtitles.json` 可直接試用兩句聲音字幕。

```json
[
  { "start": 0.63, "end": 2.6, "text": "〔三聲輕響，紙張折起〕" },
  { "start": 3.5, "end": 4.8, "text": "〔紙面刷地攤平〕" }
]
```

```bash
python3 scripts/verify.py --video 010-fold-river --screenshot-dir renders/fold-check
python3 scripts/render_mp4.py --video 010-fold-river --no-subtitles --output renders/fold.mp4
```

## 模型如何保持接合

把長方形沿水平方向分成八段。每段長度是 `4 / 8`。由最左端開始，依角度算出下一個摺點。相鄰兩段的共用邊只求一次。

```js
const length = width / count;
const theta = (i % 2 ? -1 : 1) * .92 * k;
edges[i + 1].set(Math.cos(theta), Math.sin(theta))
  .multiplyScalar(length).add(edges[i]);
```

- **形狀**　`k` 從 0 變成 1。由於 `cos²θ + sin²θ = 1`，每一段仍是 0.5 單位長。正負交替讓山摺、谷摺相接。
- **摺邊**　使用 `toNonIndexed()`，讓共用位置的兩個三角面保留獨立法線。改過位置後更新 `position.needsUpdate`，重算法線與包圍球，避免燈光或可見性沿用舊姿勢。
- **印刷**　`uv` 表示貼圖位置，從頭到尾不變。用 `u` 找第幾條摺線，用 `v` 找紙面前後的位置。印刷線隨頂點一起動。
- **資源**　燈、網格和材質在 `setup` 建立一次，由 `createThreeLayer` 的釋放流程回收。每格重用 `edges`，不必產生新幾何。

## 回到紙鯨

[`whale.js`](../../videos/009-paper-whale/whale.js) 的 `unfold` 先讓背脊回正，再逐段展開左右兩側。每一段從相鄰點取得前一個落點。背脊、鰭、尾扇各有延遲。魚形展成長方地圖時，線段長度也會逐漸轉向設計好的圖面比例。這是為動畫特製的變形，實際摺紙若要求等距，應另檢查所有邊長和碰撞。

沿著眼睛追到展平處。眼睛要在紙變得太薄之前收起，鰭和身體的接縫不能突然穿過紙面。若使用外部模型，參考 [GLB 載入與逐格取樣](../RENDERING.md)，檢查動畫時間和貼圖是否內嵌。

## 換你試試

做一隻能展回信紙的紙鳥。用三道摺痕和一排郵戳，檢查半展時郵戳是否跟著紙走。

[下一章　動作表演](ANIMATION.md)　·　[回到目錄](../CINEMATIC.md)
