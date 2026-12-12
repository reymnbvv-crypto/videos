# 05　攝影機｜用燈籠拍出巷子的速度

[導演手冊](../CINEMATIC.md)　·　[互動圖版](https://reymnbvv-crypto.github.io/videos/#/guide/camera)　·　[旋轉街巷機位](https://reymnbvv-crypto.github.io/videos/#/video/009-paper-whale?tab=study&t=54.29&mode=camera&orbit=-43)　·　[追蹤入水光軸](https://reymnbvv-crypto.github.io/videos/#/video/009-paper-whale?tab=study&t=103.55&mode=camera)

![第 54.29 秒，紙鯨從燈籠和山城招牌之間穿過。](frames/camera-b.webp)

## 把「推近」分成兩個可以測量的動作

相機朝主角移動時，前後物件的相對大小會改變。站在原地縮小視角，整幅圖一起放大，遮擋關係大致不變。兩者在觀眾眼裡傳達的距離感相當不同。

[第 9 鏡](../../videos/009-paper-whale/alley.js)從 50 秒開始。`chase` 讓紙鯨沿負 Z 方向每秒前進 8.13 個世界單位。相機在牠後方，帶有一點側移和不同相位的起伏。近景燈籠掠過，遠景窗戶緩慢靠近，紙鯨仍有足夠空間轉身。

## 用兩組位置描述運鏡

以下是六秒練習。攝影機跟著物體往巷子裡走。每個關鍵格同時給出位置、注視目標與垂直視角。框外的路燈和屋簷需要另外建立在場景中。

```js
import { createCameraTrack } from '../../engine/three.js';

const track = createCameraTrack([
  { time: 0, position: [-.4, 1.7, 6], target: [0, 1.4, 0], fov: 47, roll: 0 },
  { time: 2, position: [.8, 1.2, 1], target: [0, 1.6, -5], fov: 51, roll: -.09 },
  { time: 6, position: [0, 2.6, -9], target: [0, 2.8, -15], fov: 42, roll: 0 },
]);
// 在 render 中，以本鏡相對秒數取樣
track.apply(layer.camera, localTime);
```

`fov` 以度表示，`roll` 用弧度。`Math.PI` 會翻過半圈。連續繞一圈可把終點寫成 `2 * Math.PI`。`createCameraTrack` 依實際秒數做分段三次插值，轉向和端點會減速。需要硬切時分開兩組軌跡，避免用極短時間跨越整條街。

### 怎麼固定主角的畫面位置

若主角距相機前方深度為 `d`，畫面高 `H` 個邏輯像素，垂直視角為 `f` 弧度，則同一深度的畫面每像素對應 `2 × d × tan(f / 2) / H` 個世界單位。這裡的深度是相機座標的負 Z，偏離中心時不要直接拿到眼睛的直線距離。

1. 先把要盯住的眼睛或尾鰭從局部座標轉成世界座標，再乘上 `camera.matrixWorldInverse`。
2. 用像素換算求出它和預設錨點的差距。畫布 Y 朝下，相機 Y 朝上，換算時需反號。
3. 把這個平移量乘相機的旋轉，再移動模型根節點。這適合鏡頭已定、仍需精準貼住水面的特寫。

實際程式見 [`stage.anchor` 和 `stage.units`](../../videos/009-paper-whale/stage.js)。在[攝影機圖](frames/camera-a.webp)上，橘點是眼睛，虛線是光軸，綠線只在有輸出路徑的巷道和穿海段落出現。右邊是相機看見的成片，拖動「觀察方向」只轉動示意圖。

## 檢查一個容易暈的鏡頭

關掉「場景與道具」，檢查角色本身的翻轉。接著用場景作參照，看相機幾秒後才跟進。第 11 鏡的整圈旋轉分別由本鏡第 2.18 秒和 2.87 秒開始。把這兩個起點調成一樣，比較主角的相對運動。若角色失去可追蹤的輪廓，先把一方的幅度降到一半。

## 換你試試

設計六秒跟拍，途中掠過三根路燈。寫下三根路燈通過畫框的順序、主角的落點和最後露出的遠山。

[下一章　水與特效](VFX.md)　·　[回到目錄](../CINEMATIC.md)
