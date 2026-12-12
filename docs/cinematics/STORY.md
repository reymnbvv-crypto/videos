# 01　無聲敘事｜讓一尾金魚改變主角的決定

[導演手冊](../CINEMATIC.md)　·　[互動圖版](https://reymnbvv-crypto.github.io/videos/#/guide/story)　·　[比對池邊分鏡](https://reymnbvv-crypto.github.io/videos/#/video/009-paper-whale?tab=study&t=35.55&mode=split)　·　[看第二次試水](https://reymnbvv-crypto.github.io/videos/#/video/009-paper-whale?tab=study&t=100.8&mode=board)

![第 35.7 秒，靠近池邊的紙鯨被金魚濺出的水花嚇了一跳。](frames/story-b.webp)

## 先讓觀眾看懂因果

把主角和動詞寫在一起。紙鯨縮尾，金魚張嘴，紙鯨抬頭。每個動作可以被畫出來。「牠有勇氣」可以留到觀眾看完後自己說。

| 全片秒數 | 觀眾先看哪裡 | 往下一鏡帶什麼 |
| --- | --- | --- |
| 2.10 | 濕痕從尾尖長出來 | 紙怕水，下一鏡縮進傘下 |
| 26–32 | 金魚在淺水張嘴 | 誰需要這場雨 |
| 35.55 | 金魚向上，紙鯨向後 | 水花接成倒影裡的漣漪 |
| 91–96 | 鯨眼裡的金魚 | 在出發前再提醒一次動機 |
| 100.80 | 同一片尾鰭主動碰水 | 把開場的退縮改成一次決定 |
| 172.91 | 紅傘水面下有影子拍尾 | 以觀眾認得的動作回答「牠去了哪裡」 |

### 兩個鏡頭之間要交接什麼

取前一鏡最後半秒和下一鏡最初半秒，標出注視的位置、運動方向、最亮色塊及重要聲音。至少保留一條可追蹤的線索。例如修傘舖的傘面掃過鏡頭，切到街巷紅燈籠。若要故意使人迷失，先拍好重新定位的地標。

## 讓分鏡和正片共用時間表

在影片的 `shots.js` 寫下起點和片長，從下一個起點推導終點。以左閉右開區間處理切點，時間軸拉到最右端仍回傳最後一鏡。

```js
const starts = [[0, '落水'], [1.8, '收尾'], [3.5, '回望']];
export const chapters = starts.map(([start, title], i) => ({
  title, start, end: starts[i + 1]?.[0] ?? 5,
}));
export const shotAt = t => chapters.find(ch => t < ch.end) ?? chapters.at(-1);
```

在 `storyboard.js` 和 `video.js` 引入同一個 `shotAt`。把分鏡姿勢量化到每秒 12 格，正片仍以每秒 60 格繪製。如果兩者要精確地在同一時間切換，先用原始時間選鏡，再將鏡內時間量化。60 和 12 會在每五格重合一次。

```js
const shot = shotAt(t);
const local = Math.max(0, t - shot.start);
const poseTime = Math.floor(local * 12 + 1e-7) / 12;
const progress = Math.min(1, poseTime / (shot.end - shot.start));
```

《紙鯨》的 30 鏡切點都落在 12 fps 格上。分鏡只畫大色塊和輪廓，保留遮擋、重心變化與主要動線。可以直接檢查[分鏡程式](../../videos/009-paper-whale/storyboard.js)與[完整鏡次表](../../videos/009-paper-whale/shots.js)。

```bash
python3 scripts/render_mp4.py --video 009-paper-whale --storyboard \
  --start 32 --duration 12.5 --scale 0.666667 --output renders/pond-board.mp4
```

這段含池邊和倒影兩鏡。預期 1280 × 720、150 格、無聲。試著遮住倒影那一鏡，只看前後兩段。若仍能清楚解釋紙鯨怎麼發現天上的海，檢查這一鏡是否還有新的訊息。

## 常見問題

- **觀眾只記得動作。** 在決定前重新拍一次困境，讓眼睛或身體方向把兩者連起來。
- **每個鏡頭都很快。** 在觀眾需要看懂因果的那一刻，先停住一種運動，例如讓背景停止橫移。
- **成片看不懂分鏡裡的重點。** 拖動左右比對，先關掉增加的光暈、粒子或近景，逐一找出最搶眼的層。

## 換你試試

為一個怕光的角色畫三張關鍵格。它要替誰打開窗？只用一個道具和一個反覆出現的動作。

[下一章　美術與光色](ART.md)　·　[回到目錄](../CINEMATIC.md)
