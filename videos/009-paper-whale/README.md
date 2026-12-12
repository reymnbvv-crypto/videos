# 紙鯨

一頭怕水的紙鯨，看見修傘舖外的魚池快乾了。牠離開紅傘，游向山城上空倒掛的海。開場讓牠躲起來的水珠，最後變成牠帶回來的雨。

[看完整影片](https://reymnbvv-crypto.github.io/videos/#/video/009-paper-whale?watch=1)　·　[即時劇院](https://reymnbvv-crypto.github.io/videos/#/video/009-paper-whale)　·　[三十鏡製作紀錄](../../docs/examples/PAPER-WHALE.md)　·　[圖解手記 PDF](../../docs/cinematics/Paper-Whale.pdf)

![紙鯨和金魚游過倒懸的山城](media/poster.webp)

## 影片規格

| 項目 | 內容 |
| --- | --- |
| 片庫 | `009-paper-whale`，2026-12-12 確認結案，`published` |
| 正片 | 原創無配音動畫，16:9，180 秒，30 鏡 |
| 母帶 | 1920 × 1080，60 fps，共 10,800 格。H.264、BT.709、48 kHz 立體聲 AAC |
| 網站 | [720p60 MP4](media/screening.mp4)，另附 [30 章](media/chapters.vtt)及 [41 句繁體中文聲音字幕](media/zh-Hant.vtt) |
| 聲音 | 原創管弦配樂、環境、動作三份分軌，加上 14 個由劇院即時觸發的音效 |

## 分鏡導覽

| 時間 | 鏡次 | 觀察重點 |
| --- | --- | --- |
| 00:00–00:20 | 01–03 | 一滴水讓紙鯨縮回紅傘下。留意紙上河流和三聲紙響。 |
| 00:20–00:50 | 04–08 | 金魚呼吸、潑水，池中倒影露出懸海。紅傘一晃，紙鯨離家。 |
| 00:50–01:36 | 09–15 | 鯨沿電線上升，從高處回望魚池。鏡頭從狹巷放到遠山。 |
| [01:36–01:57.50](https://reymnbvv-crypto.github.io/videos/#/video/009-paper-whale?watch=1&t=96) | 16–20 | 尾尖主動試水，主角破浪後攝影機才入水。魚群照亮倒懸的山城。 |
| [01:57.50–02:17](https://reymnbvv-crypto.github.io/videos/#/video/009-paper-whale?tab=study&t=119.35&mode=wire) | 21–23 | 背脊、鰭和尾扇逐段展成紙面，開場的河道重新連起來。 |
| 02:17–02:48.50 | 24–28 | 第一滴水落在屋瓦上，雨聲沿著屋頂向街道擴散，魚池回滿。 |
| 02:48.50–03:00 | 29–30 | 回到紅傘下，三聲雨點接起開場的節奏。 |

## 製作與驗證

- [鏡次表](shots.js) 驅動[動態分鏡](storyboard.js)、[正片](video.js)及[幕後](behind.js)。紙鯨模型與展紙形變由 [Three.js 程式網格](whale.js) 建立，山城、水面和雨幕由程式繪製合成。這部片沒有使用 Blender。
- [第 18 鏡的機位](https://reymnbvv-crypto.github.io/videos/#/video/009-paper-whale?tab=study&t=103.55&mode=camera)對應第 103.55 秒的入水。關閉配樂單聽動作聲，再回到完整混音，觀察短暫收聲如何改變撞擊感。
- 管弦樂器取樣來自 [VSCO 2 Community Edition](https://github.com/sgossner/VSCO-2-CE)（CC0 1.0）。[取樣清單](audio/instruments.json)保留來源版本和校驗值，[配樂與音效製作](audio/compose.py)可分開重製。
- 成片逐格解碼核對時間戳，再用 78 個原生畫面及 46 個雙聲道取樣點檢查畫面與音訊。全片約 −15.8 LUFS、真峰值 −2.3 dBTP。詳細測法見[製作紀錄](../../docs/examples/PAPER-WHALE.md)。
- 重製時依[算圖指南](../../docs/RENDERING.md)匯出原生全片。執行 `python3 scripts/verify.py --video 009-paper-whale` 檢查劇院，`python3 scripts/verify_screening.py --full` 核對網站播放、跳鏡與字幕。

要委託下一部原創短片，可從[同規格提示詞](../../docs/CINEMATIC.md#沿用紙鯨規格委託新片)開始。
