# 06　水與特效｜讓三次接觸共用一片海

[導演手冊](../CINEMATIC.md)　·　[互動圖版](https://reymnbvv-crypto.github.io/videos/#/guide/vfx)　·　[打開水面圖層](https://reymnbvv-crypto.github.io/videos/#/video/009-paper-whale?tab=study&t=103.23&hide=water)　·　[定位尾尖觸水](https://reymnbvv-crypto.github.io/videos/#/video/009-paper-whale?tab=study&t=100.8&mode=split)

![第 103.23 秒，紙鯨穿入翻捲的白浪，露在外面的身體仍保留原來的紙色。](frames/vfx-b.webp)

## 事件要能定位到畫格

穿海從全片第 96 秒開始。動作函式讀局部時間 `u = t - 96`，分鏡、字幕和即時音效仍使用全片時間 `t`。下表用從零起算的格號。當事件位於兩格之間，分別查看事件前後的格。

| 事件 | 局部秒數 | 全片秒數 | 60 fps 全片格號 | 應看見的反應 |
| --- | ---: | ---: | ---: | --- |
| 尾尖試水 | 4.800 | 100.800 | 6048 | 尾扇的外角落在波線，接著才散出波環 |
| 吻端入水 | 約 7.095 | 約 103.095 | 6185 與 6186 之間 | 紙鯨前端先沒入，鏡頭還在空氣中 |
| 光軸入水 | 7.550 | 103.550 | 6213 | 白沫遮擋視線，空氣聲中斷 |

### 同一條波線，三種用途

[`wave(x,u)`](../../videos/009-paper-whale/tide.js)的 X 以畫幅中心為零點。先在局部座標算水線，再讓整片海跟著相機滾轉。若一層用畫幅左上為原點，另一層繞中心旋轉，兩者只在零度時看似對齊。

```js
const heightAt = x => shot.sea + wave(x, u);
const y = heightAt(tipX);
const gap = tipY - y;
```

- **遮罩**　以 `heightAt` 的採樣點形成封閉路徑，隔開水面內外。倒掛海的水側在浪線上方，別沿用一般地面水池的方向。
- **倒影**　沿同一高程做翻轉、壓縮及剪裁。倒影越遠離接觸處，分裂和衰減越明顯。
- **接觸**　選定尾扇同一個角，求出它的世界位置，在鏡頭座標裡消去接觸當下的 `gap`。若該特寫途中切換到另一片尾扇，位置會跳一整個尾寬。參考 [`crossing.js`](../../videos/009-paper-whale/crossing.js)。

## 把飛沫分成三種時間尺度

| 層 | 何時出現 | 主要變化 |
| --- | --- | --- |
| 水冠與波環 | 觸水後 | 迅速抬高，向兩側傳播，逐漸衰減 |
| 近鏡飛沫 | 鏡頭追上浪峰時 | 大、短暫、會遮擋眼睛，之後沿鏡面滑走 |
| 水下氣泡 | 穿過後 | 尺寸小、壽命長，浮向重力相反的方向 |

粒子可在 `setup` 配發固定的出生時間、初速和壽命。每格只算出生後經過的時間。畫布 Y 向下時，向上噴出的初速是負值。

```js
function splashAt(particle, u) {
  const age = u - particle.at;
  if (age < 0 || age >= particle.life) return null;
  return {
    x: particle.x + particle.vx * age,
    y: particle.y + particle.vy * age + .5 * particle.gravity * age * age,
    alpha: (1 - age / particle.life) ** 2,
  };
}
```

## 把入水前後的三格並排

檢查第 6212、6213、6214 格。先關「後製」，看浪線是否通過畫面中心。再關「粒子」，檢查白沫有沒有把本來就錯位的遮罩藏起來。最後恢復成片，檢查視線多久能找回眼睛。這套做法把紙鯨、魚群和機位放在三維場景，再以投影、水面遮罩和折射著色器完成近鏡效果。若改成能繞到水面側後方的自由相機，水面的幾何和遮擋也需要跟著改成世界空間計算。

## 換你試試

做一個紙片碰雨滴的微距鏡頭。讓波紋、濕痕和聲效都來自同一個接觸事件，並保留接觸前後各半秒。

[下一章　音樂與聲效](SOUND.md)　·　[回到目錄](../CINEMATIC.md)
