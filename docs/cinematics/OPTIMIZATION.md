# 09　效能調校｜把時間花在看得見的地方

[導演手冊](../CINEMATIC.md)　·　[互動圖版](https://reymnbvv-crypto.github.io/videos/#/guide/optimization)　·　[在雨巷切換預覽](https://reymnbvv-crypto.github.io/videos/#/video/009-paper-whale?tab=study&t=151.35)　·　[關閉水面比較](https://reymnbvv-crypto.github.io/videos/#/video/009-paper-whale?tab=study&t=151.35&hide=water)

![第 151.35 秒，原生畫幅中的雨絲、濕地和明亮的燈籠反光。](frames/optimization-b.webp)

## 先分清楚三種成本

| 工作 | 量什麼 | 先看哪一段 |
| --- | --- | --- |
| 第一次開啟 | 下載、解碼、建立貼圖和首次編譯的時間 | 片庫、劇院第一次進巷、第一次折射 |
| 即時預覽 | 各段每秒真正繪製次數、最慢一批畫格、聲音和字幕有無落後 | 軌跡翻轉和雨巷反射 |
| 逐格輸出 | 每秒送出的影格、編碼器負載和最終檔案大小 | 原生 1080p 的代表性片段 |

`60 fps` 的播放時間預算約每格 16.67 毫秒。離線輸出可以花更久。每一格使用指定秒數，最終檔案的播放速度由時間戳決定。若 15 秒樣本容易畫，只拿它乘十二，會低估整部片的成本。

## 先測三種鏡頭

以同一台機器、相同畫幅和品質執行。第一次先暖機，再量連續播放、隨機跳轉和真正的短樣。以下指令在專案根目錄使用。

```bash
python3 scripts/benchmark.py --video 009-paper-whale --skip-export --output renders/whale-preview.json
python3 scripts/render_mp4.py --video 009-paper-whale --start 6 --duration 2 --no-audio --no-subtitles --output renders/eaves-cost.mp4
python3 scripts/render_mp4.py --video 009-paper-whale --start 103 --duration 2 --no-audio --no-subtitles --output renders/sea-cost.mp4
python3 scripts/render_mp4.py --video 009-paper-whale --start 151 --duration 2 --no-audio --no-subtitles --output renders/street-cost.mp4
```

記下每段 120 格的實際耗時與環境。需要估算整片時，將相似鏡頭的總秒數乘以相應的每秒製作成本，另外留出載入、混音和解碼驗證的時間。短樣包含首次啟動，這部分會高估連續算圖。若同時跑很多測試，記得把背景工作寫入紀錄。

## 對準主要瓶頸

1. **還沒看片就很慢。** 三維影片可以在 `meta.json` 和索引提供同樣的 `posterSrc`，例如 `media/poster.webp`，路徑相對於影片資料夾，比例與原片一致。片庫先顯示真實畫格，滑鼠停留才建立場景，移開還原封面。一般劇院先載入混音，單獨試聽才取分軌。
2. **幾何很多。** [街巷](../../videos/009-paper-whale/alley.js)將重複窗框、屋瓦分組實例化。先用小量實例檢查遮擋和方向，再擴展街道。相同幾何和材質的網格更適合合批。
3. **畫素很多。** 1920 × 1080 的單層 8 位元 RGBA 約佔 7.91 MiB，尚未計深度、抗鋸齒、貼圖與瀏覽器副本。濕地倒影再畫一次場景，可先降低反射目標的解析度，保留主畫面細節。
4. **畫布和音訊反覆建立。** 同一個 `setup` 內只建立一份靜態紙面、地圖與材質。暫存畫布需要在尺寸改變時重設，在每格清空內容。切換影片、取消匯出時，釋放掛在場景外的資源。

## 讓預覽和匯出使用相同的動作

[劇院](../../app/player.js) 的自動畫質只調整內部三維層。連續四次繪製間隔超過 1/24 秒便降一級，穩定九十次低於 22 毫秒才升一級。範例左圖的長邊上限是 480 像素。右圖在 1920 × 1080 生成後縮成網頁圖版。透過畫質選單切換，可從劇院標題旁讀到實際尺寸。

```js
const high = env.target.quality === 'high';
const count = high ? 400 : 135;
for (let i = 0; i < count; i++) paintDrop(ctx, fixedDrops[i], t);
```

`fixedDrops` 在 `setup` 一次建立完整清單。使用同一串種子，取前 135 個粒子，再依需求加回其餘粒子。主角、水線和雨幕抵達時間不要依細節級別切換。劇院以音訊時鐘取樣，匯出以格號取樣，兩者都能求得同一個姿勢。

## 留意最慢的一格

平均流暢仍可能在換景時卡住。用瀏覽器 Performance 面板先找持續過久的 `setup`、重建貼圖或首次編譯，再考慮分階段準備。觀察一次改善前後的取樣結果。若較快的代價是每次跳轉都累積一份材質，必須先修復釋放流程。可執行 `python3 scripts/verify_sessions.py` 做回歸。

## 換你試試

選一段有鏡面反射的街景，先記錄每格成本，再只降低倒影解析度。用成片尺寸截圖檢查哪些邊緣最先失真。

[下一章　驗證與匯出](QA.md)　·　[回到目錄](../CINEMATIC.md)
