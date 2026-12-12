# 《紙鯨》製作紀錄｜三十個鏡頭如何接成三分鐘

[流暢播放](https://reymnbvv-crypto.github.io/videos/#/video/009-paper-whale?watch=1)　·　[進入劇院](https://reymnbvv-crypto.github.io/videos/#/video/009-paper-whale)　·　[圖解與練習](https://reymnbvv-crypto.github.io/videos/#/guide)　·　[導演手冊](../CINEMATIC.md)　·　[離線分鏡手記 PDF](../cinematics/Paper-Whale.pdf)

![紙鯨在倒懸海游過金魚群](../cinematics/frames/cover.webp)

紙鯨被水打濕就會失去形體。修傘舖外，三尾金魚卻快沒有水了。牠離開紅傘，游向倒掛在山城上方的海。等海水沾滿了身體，牠身上的河道展成一張地圖。第一滴雨從紙邊落在屋瓦上。

全片 180 秒，16:9、1920 × 1080、60 fps。無人聲，聲音字幕可切換。這份紀錄含結尾與製作細節。

## 三個先做的試驗

**先看動作，再聽音樂。** 用 12 fps 的動態分鏡先試看視線是否接得起來。開頭把滴水安排在尾尖，中段讓金魚潑起水花，後段讓牠主動把同一片尾鰭伸進海。這三個時刻確立後，才加上近鏡飛沫和吸水材質。

**最難的一鏡先做十五秒。** 初版穿海通過逐格檢查，觀眾仍覺得撞擊不夠有力。改版先換遠近關係，從巨海下的遠景切到尾鰭微距，再跟著主角撞過浪頭。把尾尖接觸、吻端破浪和光軸入水分開，讓觀眾先看見紙鯨穿過去，再輪到自己進水。

**先聽風聲退去。** 用相同時間窗比較 15 秒預映兩版的雙聲道 MP4。撞擊前後電平差從約 3.1 dB 增至 16.3 dB。關鍵改動是提早抽掉一部分風聲和伴奏，過水後再降低高頻。可在[聲音章](../cinematics/SOUND.md)看測量方式並試聽兩版。

## 從特定畫格進入幕後

點鏡名直接開啟該鏡的代表時刻。表中的起訖以全片秒數計算。按「從鏡首播放」回看整鏡，按檔名可開啟原始碼，按「回幕後」回到同一時間。

| 鏡次與秒數 | 劇院入口 | 檔案與函式 | 看或聽什麼 |
| --- | --- | --- | --- |
| 01 ｜ 0–6 | [懸珠](https://reymnbvv-crypto.github.io/videos/#/video/009-paper-whale?tab=study&t=2.1&stem=foley) | [`workshop.js · drop`](../../videos/009-paper-whale/workshop.js) | 尾尖先接水，濕痕沿纖維擴大。 |
| 02 ｜ 6–13 | [縮進傘下](https://reymnbvv-crypto.github.io/videos/#/video/009-paper-whale?tab=study&t=8.91&mode=clay) | [`workshop.js · shelter`](../../videos/009-paper-whale/workshop.js) | 退回傘底時，尾巴與胸口有先後。 |
| 03 ｜ 13–20 | [紙上的河](https://reymnbvv-crypto.github.io/videos/#/video/009-paper-whale?tab=study&t=16.47&mode=wire) | [`whale.js · paperTexture`](../../videos/009-paper-whale/whale.js) | 把河道與朱印的位置記在心裡。 |
| 04 ｜ 20–26 | [最後一窪水](https://reymnbvv-crypto.github.io/videos/#/video/009-paper-whale?tab=study&t=24.35) | [`pond.js · basin`](../../videos/009-paper-whale/pond.js) | 乾濕邊界和水泵的殘響。 |
| 05 ｜ 26–32 | [金魚的呼吸](https://reymnbvv-crypto.github.io/videos/#/video/009-paper-whale?tab=study&t=27.12&stem=ambience) | [`fish.js · swim`](../../videos/009-paper-whale/fish.js) | 張嘴和水泡的呼吸間隔。 |
| 06 ｜ 32–39 | [一線之隔](https://reymnbvv-crypto.github.io/videos/#/video/009-paper-whale?tab=study&t=35.55&mode=split) | [`pond.js · meet`](../../videos/009-paper-whale/pond.js) | 讓兩雙眼睛在水花前交會。 |
| 07 ｜ 39–44.5 | [天上的海](https://reymnbvv-crypto.github.io/videos/#/video/009-paper-whale?tab=study&t=43.28&mode=board) | [`pond.js · reflection`](../../videos/009-paper-whale/pond.js) | 先在池裡看到天空的異常。 |
| 08 ｜ 44.5–50 | [離開紅傘](https://reymnbvv-crypto.github.io/videos/#/video/009-paper-whale?tab=study&t=49.48&mode=split) | [`workshop.js · shelter`](../../videos/009-paper-whale/workshop.js) | 紅傘掠過畫框，下一鏡接燈籠。 |
| 09 ｜ 50–57 | [風從巷來](https://reymnbvv-crypto.github.io/videos/#/video/009-paper-whale?tab=study&t=54.29&mode=camera) | [`alley.js · chase`](../../videos/009-paper-whale/alley.js) | 看綠線代表的機位和街巷距離。 |
| 10 ｜ 57–63.5 | [掠影](https://reymnbvv-crypto.github.io/videos/#/video/009-paper-whale?tab=study&t=60.31&mode=wire) | [`alley.js · facade`](../../videos/009-paper-whale/alley.js) | 前景快速遮擋，遠處窗格較慢。 |
| 11 ｜ 63.5–70 | [沿線翻身](https://reymnbvv-crypto.github.io/videos/#/video/009-paper-whale?tab=study&t=66.37&mode=camera) | [`alley.js · chase`](../../videos/009-paper-whale/alley.js) | 比較胸鰭與攝影機開始翻轉的時刻。 |
| 12 ｜ 70–77.5 | [瓦上的風](https://reymnbvv-crypto.github.io/videos/#/video/009-paper-whale?tab=study&t=74.1&stem=score) | [`heights.js · ridge`](../../videos/009-paper-whale/heights.js) | 配樂第一次有了足夠的空間。 |
| 13 ｜ 77.5–85 | [海在上面](https://reymnbvv-crypto.github.io/videos/#/video/009-paper-whale?tab=study&t=81.2) | [`heights.js · summit`](../../videos/009-paper-whale/heights.js) | 小比例的主角交代巨海尺度。 |
| 14 ｜ 85–91 | [回望](https://reymnbvv-crypto.github.io/videos/#/video/009-paper-whale?tab=study&t=88.65&mode=board) | [`atlas.js · birdseye`](../../videos/009-paper-whale/atlas.js) | 在巷子旁找朱紅圓傘和水池。 |
| 15 ｜ 91–96 | [再看一眼](https://reymnbvv-crypto.github.io/videos/#/video/009-paper-whale?tab=study&t=92.33&mode=split) | [`heights.js · resolve`](../../videos/009-paper-whale/heights.js) | 動作收慢，眼睛裡映出金魚。 |
| 16 ｜ 96–99.5 | [懸海之下](https://reymnbvv-crypto.github.io/videos/#/video/009-paper-whale?tab=study&t=97.65&mode=clay) | [`whale.js · pose`](../../videos/009-paper-whale/whale.js) | 胸腹與尾梗朝不同方向出力。 |
| 17 ｜ 99.5–102.5 | [試水](https://reymnbvv-crypto.github.io/videos/#/video/009-paper-whale?tab=study&t=100.8&mode=split&stem=foley) | [`crossing.js · choreography`](../../videos/009-paper-whale/crossing.js) | 從尾尖投影的位置長出第一圈波。 |
| 18 ｜ 102.5–106 | [越過水線](https://reymnbvv-crypto.github.io/videos/#/video/009-paper-whale?tab=study&t=103.55&mode=camera) | [`tide.js · composite`](../../videos/009-paper-whale/tide.js) | 波線越過光軸，水膜短暫遮住整幅畫。 |
| 19 ｜ 106–111 | [倒懸的山城](https://reymnbvv-crypto.github.io/videos/#/video/009-paper-whale?tab=study&t=108.85&mode=split) | [`crossing.js · swim`](../../videos/009-paper-whale/crossing.js) | 畫框翻過半圈，山城倒懸。 |
| 20 ｜ 111–117.5 | [魚群點燈](https://reymnbvv-crypto.github.io/videos/#/video/009-paper-whale?tab=study&t=114.13&stem=score) | [`shoal.js · shoal`](../../videos/009-paper-whale/shoal.js) | 聽魚群和樂句如何轉向地圖。 |
| 21 ｜ 117.5–124.5 | [展紙](https://reymnbvv-crypto.github.io/videos/#/video/009-paper-whale?tab=study&t=121.67&mode=wire) | [`whale.js · unfold`](../../videos/009-paper-whale/whale.js) | 共用摺點從背脊向兩側打開。 |
| 22 ｜ 124.5–131 | [墨流](https://reymnbvv-crypto.github.io/videos/#/video/009-paper-whale?tab=study&t=127.63) | [`atlas.js · river`](../../videos/009-paper-whale/atlas.js) | 鏡頭、藍線和墨水前緣沿同一路徑。 |
| 23 ｜ 131–137 | [紙上山城](https://reymnbvv-crypto.github.io/videos/#/video/009-paper-whale?tab=study&t=135.8&mode=camera) | [`atlas.js · relief`](../../videos/009-paper-whale/atlas.js) | 地形和屋頂有先後，朱印上仍有紅傘。 |
| 24 ｜ 137–142.5 | [第一滴雨](https://reymnbvv-crypto.github.io/videos/#/video/009-paper-whale?tab=study&t=141.41) | [`heights.js · pearl`](../../videos/009-paper-whale/heights.js) | 頸部收細到水珠脫離的那一格。 |
| 25 ｜ 142.5–149 | [雨從遠山來](https://reymnbvv-crypto.github.io/videos/#/video/009-paper-whale?tab=study&t=142.5&stem=foley) | [`heights.js · storm`](../../videos/009-paper-whale/heights.js) | 第一聲瓦響領出遠處雨幕。 |
| 26 ｜ 149–155 | [整條街在響](https://reymnbvv-crypto.github.io/videos/#/video/009-paper-whale?tab=study&t=151.35&stem=ambience) | [`alley.js · chase`](../../videos/009-paper-whale/alley.js) | 街角鐵皮和濕地的反射。 |
| 27 ｜ 155–162 | [滿池](https://reymnbvv-crypto.github.io/videos/#/video/009-paper-whale?tab=study&t=158.5&mode=board) | [`pond.js · basin`](../../videos/009-paper-whale/pond.js) | 以旱池的水位邊界對照漲潮。 |
| 28 ｜ 162–168.5 | [同行](https://reymnbvv-crypto.github.io/videos/#/video/009-paper-whale?tab=study&t=166.4) | [`pond.js · below`](../../videos/009-paper-whale/pond.js) | 魚先越過舊岸，身後才出現影子。 |
| 29 ｜ 168.5–174 | [傘裡的海](https://reymnbvv-crypto.github.io/videos/#/video/009-paper-whale?tab=study&t=172.91&mode=split) | [`workshop.js · returnHome`](../../videos/009-paper-whale/workshop.js) | 讓屋簷下的傘成為另一片海。 |
| 30 ｜ 174–180 | [三聲雨](https://reymnbvv-crypto.github.io/videos/#/video/009-paper-whale?tab=study&t=175.75&stem=foley) | [`workshop.js · title`](../../videos/009-paper-whale/workshop.js) | 前後兩組三連音相隔同樣的時間。 |

## 讓技術服務於重複出現的線索

| 線索 | 前段 | 後段 | 實作 |
| --- | --- | --- | --- |
| 紙上的藍河 | 在鯨背閃過，觀眾還不知用途 | 水沿印刷線暈開，山城沿兩岸升起來 | [`RIVER_LINE`](../../videos/009-paper-whale/whale.js) 和 [`atlas.js`](../../videos/009-paper-whale/atlas.js) |
| 朱紅紙傘 | 靠傘擋水 | 傘翻面後接雨，水裡有熟悉的影子 | [`workshop.js`](../../videos/009-paper-whale/workshop.js) |
| 窄長的山城街巷 | 跟在紙鯨身後往高處飛 | 相機降到濕地旁，燈籠在路面拉長 | [`alley.js`](../../videos/009-paper-whale/alley.js) |
| 三聲輕響 | 2.55、3.00、3.65 秒，摺紙發顫 | 175.75、176.20、176.85 秒，雨滴落在傘上 | [`video.js`](../../videos/009-paper-whale/video.js) 和 [`effects.py`](../../videos/009-paper-whale/audio/effects.py) |

全片共用 [`stage.js`](../../videos/009-paper-whale/stage.js) 管理相機與三維場景。立體紙鯨、街道、金魚、水珠與手繪遠景在不同階段合成。水面以投影遮罩和著色器折射，依最終鏡位設計。可以在幕後觀察真實相機參數與主角網格。自由改動運鏡時，手繪遠景、反射和螢幕空間遮罩也需要跟著校準。

## 對照輸出和原始畫面

這版正片為 1920 × 1080、60 fps，180 秒。第 0 至 10,799 格覆蓋全片。在 [驗證與匯出](../cinematics/QA.md) 的逐格檢查之外，再做三種對照。

| 問題 | 做法 | 本片的結果 |
| --- | --- | --- |
| 快速亮暗變化是壞格嗎？ | 將每格縮成 320 × 180，對照相鄰影格的亮度差、鏡次表，再看原尺寸連續畫面 | 第 65.7 秒是纜線掠過機位。最亮的一格在穿海的 103.55 秒。只有最後三格有超過 95% 的取樣亮度低於 8／255，對應片尾淡出。 |
| 畫面是否對到正確時間？ | 從開頭、片尾與 30 鏡挑出 78 個時間點，對比原生繪製的 PNG 和成片解碼的 RGB | RGB 三個通道的平均絕對誤差為 2.67／255，細節差異最大的是 151.50 秒的雨巷。 |
| 聲音壓縮後移位了嗎？ | 每鏡選一點，另取 14 個音效及首尾兩點。每點取前後各 0.32 秒，分聲道與未壓縮 WAV 做互相關 | 92 段的相關峰值都在零偏移。AAC 全片 −15.8 LUFS，真峰值 −2.3 dBTP。穿海前後同一組時間窗在完整 MP4 相差 18.2 dB。 |

量測時保留檔名和版本。手記的波形取自 24 位元 WAV，兩個時窗相差 18.1 dB。網站版直接複製三分鐘原生 MP4 的 AAC，不再壓縮音訊。

## 重製與交付

1. 網站只需靜態 HTTP。播放用的混音與三個分軌已包含於影片目錄。重新製作音樂才需要[樂器取樣與 Python 合成環境](../cinematics/SOUND.md)。
2. [鏡次表](../../videos/009-paper-whale/shots.js)決定動態分鏡、劇院分鏡及幕後筆記。修改影片目錄內 JS 後先執行 `python3 scripts/version_video.py 009-paper-whale`。
3. 依[驗證與匯出](../cinematics/QA.md)逐格產生 12 fps 無聲分鏡、60 fps 有聲短樣和 10,800 格成片。`scripts/verify_paper_whale.py` 會檢查舊快取情境、四個 180 秒音檔、三種預覽的跨場倒拖與手機畫幅。
4. 如果鏡頭構圖有變，調整[圖版索引](../cinematics/guide.json)中的時間，再跑 `python3 scripts/guide_stills.py`。它會從實際模組重畫各章對照圖和片庫封面。可只指定章名，例如 `python3 scripts/guide_stills.py camera vfx`。
5. 從原生 MP4 依[算圖指南](../RENDERING.md)製作網站播放檔，用 `scripts/verify_screening.py` 檢查原生播放器、分段讀取、字幕和劇院跳轉。
6. 執行 `python3 scripts/verify_guide.py` 和 `python3 scripts/verify_study.py`。核對指南章節和鏡次連結，特別檢查單聽期間另開匯出時仍會取用原有混音。

[前往五秒練習](https://reymnbvv-crypto.github.io/videos/#/guide/modeling)　·　[為自己的原創短片寫企劃](https://reymnbvv-crypto.github.io/videos/#/guide/plan)
