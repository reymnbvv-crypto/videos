# 02　美術與光色｜讓觀眾在遠景認出那把傘

[導演手冊](../CINEMATIC.md)　·　[互動圖版](https://reymnbvv-crypto.github.io/videos/#/guide/art)　·　[切換傘下燈光](https://reymnbvv-crypto.github.io/videos/#/video/009-paper-whale?tab=study&t=8.91&hide=lights)　·　[從高處找紅傘](https://reymnbvv-crypto.github.io/videos/#/video/009-paper-whale?tab=study&t=88.65)

![第 8.91 秒，暖色紙傘底下，紙鯨由冷色補光勾出腹面。](frames/art-b.webp)

## 先用三個明度安排視線

紙鯨是暖白紙，容易和天空混在一起。先把場景分成三塊。最暗處保留屋簷，灰階中段給木材與遠山，最亮處給紙鯨靠近邊緣的摺面。留一小片較暗的背景在頭頂，觀眾就能追住輪廓。

在[修傘舖](../../videos/009-paper-whale/workshop.js)找出傘、鯨魚和背景三層。對照第 8.91 秒[關燈的版本](frames/art-a.webp)。房間仍有明暗，立體物件卻變成一團暗影，因為手繪底景已經包含一部分光色。

## 為場景畫色稿

| 畫面 | 顏色在交代什麼 | 可觀察的證據 |
| --- | --- | --- |
| 修傘舖 | 朱紅傘提供保護，紙張比傘更亮 | 觀眾能看出牠縮進傘底 |
| 山城 | 暗藍屋瓦襯出橘燈，細雨降低遠方反差 | 近處看得出瓦片，遠處仍能分清山的層次 |
| 穿海 | 冷綠水面把冷白的鯨包起來，金魚形成暖色導線 | 第一群魚從哪裡游來、最後指向哪裡 |
| 地圖 | 朱印重現傘的位置，藍河沿背脊展開 | 極遠景的紅傘和地圖上的印記能互認 |

先做一張寬約 320 像素的色稿，再回到原尺寸補紙纖維。下面是可以放進 `setup` 的打光起點。實作前確認場景尚未加入同一組燈。

```js
import { addStudioLights } from '../../engine/three.js';

const rig = addStudioLights(layer.scene, {
  key:  { color: 0xffe5b5, intensity: 2.35, position: [4, 5, 3] },
  fill: { color: 0xa3d8ec, intensity: .98,  position: [-5, 2, 2] },
  rim:  { color: 0xffc979, intensity: 2.66, position: [1, 4, -4] },
  ambient: .44,
});
```

正面主燈塑造紙面，另一側補光讓摺縫裡還有細節，後方的邊光把鯨背從背景分開。可以先讓 `rig.fill.intensity` 和 `rig.rim.intensity` 都為零，再逐盞加回。如果眼睛映出兩個同樣亮的白點，先減弱離主燈最遠的反光。

## 材質和影像空間

- 用 `createPRNG(seed)` 在建立材質時產生固定紙紋，印刷線和朱印畫在同一張貼圖上。每格重新隨機會使暗部像雜訊在跳。
- 由 Canvas 繪製的顏色貼圖使用 `texture.colorSpace = THREE.SRGBColorSpace`。粗糙度與法線屬於數值資料，別把它們當顏色轉換。
- 素模看得出曲面和稜角後再疊印刷。近景加細節，遠景把相近筆畫合併，避免縮小後變成鹽粒。
- 在同一張暫停畫面上，交替看彩色、灰階和小尺寸。若只有放大後能辨出主角，就調整背景的明度或細節密度。

紙面生成見 [`paperTexture`](../../videos/009-paper-whale/whale.js)，遠山和燈火見 [`createCity`](../../videos/009-paper-whale/city.js)。把同一張原景放回雨景後檢查，保留能讓觀眾認出的屋頂和窗格。

## 換你試試

為同一座車站設計清晨和深夜兩張色稿。保留唯一一張黃長椅，改變它周圍的明度和冷暖。

[下一章　三維建模](MODELING.md)　·　[回到目錄](../CINEMATIC.md)
