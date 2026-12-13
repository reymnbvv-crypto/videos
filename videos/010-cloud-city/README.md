# 雲山巨城

松林外有一道瀑布。沿水往下飛，瀑聲裡漸漸聽出規律的拍水聲。轉過輪緣，山的背面住著一萬多戶人家。水一路往下，貨物卻沿著山壁往上走。跟上那只朱紅貨廂，就能看見雲港有人在等它的消息。

[進入即時劇院](https://reymnbvv-crypto.github.io/videos/#/video/010-cloud-city)　·　[讀互動手記《把一萬戶人家藏進山裡》](https://reymnbvv-crypto.github.io/videos/docs/examples/cloud-city/)　·　[翻看 4K 航拍圖錄](https://reymnbvv-crypto.github.io/videos/videos/010-cloud-city/stills/index.html?t=16.0833)

[![水輪與渡槽之間，飛艇越過藏在群峰裡的山城](media/poster.webp)](https://reymnbvv-crypto.github.io/videos/docs/examples/cloud-city/)

## 作品規格

| 項目 | 內容 |
| --- | --- |
| 片庫 | `010-cloud-city`，2026-12-13 確認結案，`published` |
| 形式 | 原創東方工業奇幻，第一視角連續航拍，無旁白 |
| 時間軸 | 16:9，1920 × 1080，60 fps，54 秒，共 3,240 格，航程 2,258.66 公尺 |
| 製作 | Three.js、WebGL 2、Blender，正式播放使用即時場景。MP4 可在[劇院逐格匯出](../../docs/RENDERING.md#在劇院匯出雲山巨城) |
| 聲音 | 原創配樂《引水入雲》、環境和動作分軌，48 kHz 立體聲。另有 12 個劇院音效和 [21 句可切換的聲音字幕](subtitles.json) |
| 圖錄 | 18 張 3840 × 2160 劇照，另有輪緣和兩名旗手的三張鏡頭效果對照 |

## 沿水路看十個段落

下表的時間是同一段長鏡頭的分段。點段名會停在值得看的那一格。劇院「幕後」能切換線框、素模、動態分鏡、航線和聲音分軌。

| 秒數 | 段落 | 畫面與聲音 |
| --- | --- | --- |
| 0–6 | [山外](https://reymnbvv-crypto.github.io/videos/#/video/010-cloud-city?tab=study&t=3.68) | 樹冠向兩側退開。第一道白水出現，笛聲裡有鶴鳴。 |
| 6–10 | [循瀑下行](https://reymnbvv-crypto.github.io/videos/#/video/010-cloud-city?tab=study&t=7.2167&mode=split) | 鶴翼掠過亮霧，遠處水輪從石峰旁露出來。 |
| 10–13 | [輪葉](https://reymnbvv-crypto.github.io/videos/#/video/010-cloud-city?tab=study&t=12.0833&mode=clay) | 透過水斗之間的空隙，能看見橋和船。 |
| 13–18 | [山裡的城](https://reymnbvv-crypto.github.io/videos/#/video/010-cloud-city?tab=study&t=16.0833) | 水輪讓出視線。從主殿上方的渾儀往右看，還有更高的一排房屋。 |
| 18–22 | [天河](https://reymnbvv-crypto.github.io/videos/#/video/010-cloud-city?tab=study&t=21.24) | 橋上列車鳴笛，兩輛纜車迎面交會。 |
| 22–27 | [水門](https://reymnbvv-crypto.github.io/videos/#/video/010-cloud-city?tab=study&t=25.45) | 紅帆從拱下出來，鏡頭順著兩面垂幡之間的亮處下降。 |
| 27–30 | [橋下](https://reymnbvv-crypto.github.io/videos/#/video/010-cloud-city?tab=study&t=28.9333&mode=camera) | 全程最快的一刻。航線仍往下走，視線已迎向上方的升降架。 |
| 30–37 | [往上走的貨](https://reymnbvv-crypto.github.io/videos/#/video/010-cloud-city?tab=study&t=33.0833&hide=glass&quality=high) | 水聲由左移到右。朱紅貨廂的欄杆裡，有人揮動一面燕尾旗。 |
| 37–45 | [並飛](https://reymnbvv-crypto.github.io/videos/#/video/010-cloud-city?tab=study&t=42.3&hide=glass&quality=high) | 巡雲艇追上來，紅帆下的旗手回信。留意汽笛從遠山傳回的第二聲。 |
| 45–54 | [雲上還有山](https://reymnbvv-crypto.github.io/videos/#/video/010-cloud-city?tab=study&t=52.62) | 船身移開，日月沿著子午儀轉動。浮島背後還有另一座城。 |

## 從鏡頭找到程式

- **尺度與航速**　[航線](flight.js)用弧長把路徑與速度分開。從[山城](highlands.js)到[街巷](streets.js)，21 個街坊與五處上城共 10,772 棟民居。試看[定稿航速與仰角](https://reymnbvv-crypto.github.io/videos/docs/examples/cloud-city/#flight)。
- **水與機械**　[水輪](models/watermill.blend)和[飛艇](models/airship.blend)保留可編輯的 Blender 模型。[輪機](mill.js)以齒比帶動曲柄和泵，[渡槽](aqueduct.js)、[索道](ropeway.js)和[港口](harbour.js)共用同一條時間軸。
- **光與快門**　[天光](daylight.js)讓相背的山壁有不同受光。[快門](shutter.js)和[合成](atmosphere.js)在超採樣時追蹤前一時刻的物體。高畫質的 135° 快門在 60 fps 下相當於曝光 1/160 秒。
- **聲音**　[聲學計算](audio/acoustics.py)取自實景動作和機位。可在[本文試聽四段](https://reymnbvv-crypto.github.io/videos/docs/examples/cloud-city/#water)，或讀[分軌說明](audio/分軌說明.txt)與[重製指令](../../docs/RENDERING.md#下載用的立體聲分軌)。

## 製作查證

- 全片以 60 fps 取 3,240 格。航線檢查另含第 54 秒終點，合計 3,241 個時點。[分鏡檢查](../../scripts/verify_flight.mjs)核對距離、速度與轉向，[實景檢查](../../scripts/verify_valley.py)再量測機件、船隻和航道的間距。水霧和高速畫面的清晰度另以實際影格判讀。
- [圖錄檢查](../../scripts/verify_cloud_stills.py)比對封面、航程與放大位置。第 1,985 與 2,538 格可按「找旗手」檢查揮旗的兩個人。
- [MP4 黑閃排查](https://reymnbvv-crypto.github.io/videos/docs/examples/cloud-city/#mp4)整理測試圖與實片重匯結果。3D 逐格匯出讀回獨立像素，保留瀏覽器自動選擇編碼器。[檢查工具](https://reymnbvv-crypto.github.io/videos/docs/examples/mp4-check.html)在本機處理檔案。

## 素材與署名

山谷、建築、人物、機械與飛艇為本片自建。配樂、音效和製作程式見 [audio](audio/compose.py)。部分樂器取樣來自 [VS Chamber Orchestra 2 Community Edition](https://github.com/sgossner/VSCO-2-CE/tree/440300901dfe9275fd84e0b7763af1f8443ae62e)，採 CC0 1.0。錄音為 Sam Gossner、Simon Dalzell，剪輯為 Elan Hickler / Soundemote。沿用《紙鯨》的[取樣索引](../009-paper-whale/audio/instruments.json)。
