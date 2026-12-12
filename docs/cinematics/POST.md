# 08　合成與後製｜讓水膜經過鏡頭

[導演手冊](../CINEMATIC.md)　·　[互動圖版](https://reymnbvv-crypto.github.io/videos/#/guide/post)　·　[切換水膜後製](https://reymnbvv-crypto.github.io/videos/#/video/009-paper-whale?tab=study&t=103.73&hide=post)　·　[看雨滴裡的山城](https://reymnbvv-crypto.github.io/videos/#/video/009-paper-whale?tab=study&t=140.21)

![第 103.73 秒，水膜和白沫從四周遮住畫面，紙鯨的眼睛短暫透出來。](frames/post-b.webp)

## 先決定一滴水能折射什麼

把每一層想成在相機前的不同距離。遠山、角色和水面在水膜後方，先合成到同一張底圖。最靠近觀眾的泡沫可以最後再畫。這樣能同時表現透過水看城市和水滴落在鏡頭上的距離差。

### 穿海的實際合成順序

1. [`tide.drawBackground`](../../videos/009-paper-whale/tide.js) 畫山城和海，留下當格的水面遮罩。
2. [`shoal.js`](../../videos/009-paper-whale/shoal.js) 畫遠處魚群、光柱和發光軌跡。
3. [`seascape`](../../videos/009-paper-whale/crossing.js) 把紙鯨畫在透明畫布，套水下照明，再依水線合成反射和本體。
4. [`optics.js`](../../videos/009-paper-whale/optics.js) 把底圖交給第二次 WebGL 繪製。片段著色器以流動紋理的局部斜率決定取樣位置，讓景物透過水膜產生位移。
5. 補上近處魚群和穿越水膜時的飛沫。最後由 [`finish`](../../videos/009-paper-whale/art.js) 加上暗角與高品質模式的紙面顆粒。劇院字幕疊在這些效果之外。

## 小範圍折射的做法

下面是著色器中的取樣練習。`uv` 在 0 到 1 之間。`slopeMap` 的紅綠通道各自儲存一個方向的斜率，0.5 表示水平。`mask` 和 `pulse` 分別控制位置與時間。`size` 使用實際取樣貼圖尺寸。

```glsl
vec3 throughWater(sampler2D plate, sampler2D slopeMap, vec2 uv,
                  vec2 size, float t, float mask, float pulse) {
  vec2 slope = texture2D(slopeMap, uv * 2.0 + vec2(.03, -.08) * t).rg * 2.0 - 1.0;
  vec2 shift = slope * (12.0 * mask * pulse) / size;
  vec2 safeUV = clamp(uv + shift, .5 / size, 1.0 - .5 / size);
  return texture2D(plate, safeUV).rgb;
}
```

這裡的 12 是貼圖像素。若要跨畫質保持相同的相對位移，先乘 `size.x / 1920.0`，再除以實際尺寸。遮罩邊緣用平滑曲線過渡，讓波線和透明邊接上。範例省略主程式、色彩空間與 alpha 處理，完整接法見 `createOptics`。

## 常見破綻與定位順序

| 看到的症狀 | 一次只關一層 | 先查哪裡 |
| --- | --- | --- |
| 紙邊有黑線 | 暫停折射 | 離屏畫布邊緣的透明像素與預乘 alpha |
| 整張圖變灰或過亮 | 只顯示輸入底圖 | sRGB 和線性顏色的轉換有沒有多做一次 |
| 翻轉時海面離開倒影 | 暫停粒子和暗角 | 遮罩與倒影是否使用相同原點、角度及時間 |
| 一跳轉就有殘影 | 在兩個完全不同的鏡頭之間倒拖 | 緩衝畫布尺寸、清除、變換矩陣和合成模式是否重設 |

獨立的[第一滴雨](../../videos/009-paper-whale/heights.js)則用三維水珠的表面取樣城景。當水珠從細頸到脫離，檢查倒置的燈火是否跟著曲率改變。遠景可以模糊，水珠表面仍需有清楚的亮邊。

## 換你試試

用同一張城市底圖做一扇有雨滴的窗。讓窗外招牌折射，室內的窗框保持筆直，再輸出關閉和開啟兩版。

[下一章　效能調校](OPTIMIZATION.md)　·　[回到目錄](../CINEMATIC.md)
