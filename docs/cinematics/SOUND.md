# 07　音樂與聲效｜先讓海安靜一瞬

[導演手冊](../CINEMATIC.md)　·　[互動圖版](https://reymnbvv-crypto.github.io/videos/#/guide/sound)　·　[單聽破浪動作](https://reymnbvv-crypto.github.io/videos/#/video/009-paper-whale?tab=study&t=102.5&stem=foley)　·　[單聽環境聲](https://reymnbvv-crypto.github.io/videos/#/video/009-paper-whale?tab=study&t=102.5&stem=ambience)

![第 103.55 秒，近鏡飛沫與氣泡暫時遮滿畫面。](frames/sound-b.webp)

## 先做一個只靠耳朵就能辨認的切點

開啟上方「互動圖版」，先把音量調低，再按「初版」和「第二版」。兩次都從獨立預映第 6 秒開始。先找風聲在哪裡消失，再找水下第一段低鳴。當畫面已經被泡沫遮住，介質的改變主要由聲音交代。

### 用同一個時窗比較預映

下面量的是兩版 15 秒 MP4 的實際解碼，包含劇院的即時音效。網站比較使用各自的 MP3 預混，會有細微差異。數值代表兩個短時窗的雙聲道均方根電平，整片的整合響度需另外量測。

| 片段時間 | 初版 | 第二版 |
| --- | ---: | ---: |
| 7.35 至 7.55 秒 | −16.5 dBFS | −26.5 dBFS |
| 7.55 至 7.74 秒 | −13.4 dBFS | −10.2 dBFS |
| 撞擊前後落差 | 3.1 dB | 16.3 dB |

先降低撞擊前一瞬的掩蔽，再調撞擊本身。第二版約從全片第 103.60 秒往低通音色過渡，保留短暫的高頻破裂。水下低鳴接上管弦樂。減少安靜段落的雜聲時保留一點空間底噪，避免聽來像斷訊。

## 同時間軸，分開調聲

| 聲部 | 先單獨聽 | 在本片的來源 |
| --- | --- | --- |
| 配樂 `score` | 旋律何時開口、何時讓位給動作 | [樂句與配器](../../videos/009-paper-whale/audio/score.py) |
| 環境 `ambience` | 風在屋內、巷中和高處各有何不同 | [場景音景](../../videos/009-paper-whale/audio/effects.py) |
| 動作 `foley` | 紙、瓦、鐵皮、水的接觸能不能分清 | [聲音合成器](../../videos/009-paper-whale/audio/studio.py) |
| 即時音效 `audioCues` | 只替特定格補短小的觸感 | [全片的 14 個音效點](../../videos/009-paper-whale/video.js) |

三支檔從全片零秒開始，留白也照常輸出。以 `round(t * 48000)` 定位樣本，第 103.55 秒是第 4,970,400 個取樣位置（從零算）。切換分軌時沿用播放器目前秒數。劇院「動作」會保留即時音效，「配樂」和「環境」會暫時關閉它們。

在 `meta.json` 和片庫索引使用同樣的聲音設定。下例採本片原值，音量 2.4 是配合本片預混和引擎推桿校準的值，套到其他音檔時從較小音量開始試。

```json
{
  "audio": {
    "bgm": { "src": "audio/paper-whale.mp3", "volume": 2.4 },
    "stems": { "score": "audio/score.mp3", "ambience": "audio/ambience.mp3", "foley": "audio/foley.mp3" },
    "voiceover": null
  }
}
```

[`compose.py`](../../videos/009-paper-whale/audio/compose.py) 在三份聲部相加後量測立體聲峰值，將同一條增益曲線套回各軌。這樣可在編碼前重建預混。分開壓成 MP3 會引入有損差異，網站直接載入電影混音，有需要才載入選中的聲部。`paper-whale.mp3` 與製作端 WAV 都尚未加上即時音效。

## 重製樂器和聲音

本片採自製音效與原創配樂。樂器取樣來自 [VSCO 2 Community Edition](https://github.com/sgossner/VSCO-2-CE/tree/440300901dfe9275fd84e0b7763af1f8443ae62e)，CC0 1.0。Sam Gossner、Simon Dalzell 錄音，Elan Hickler / Soundemote 剪輯。[取樣索引](../../videos/009-paper-whale/audio/instruments.json) 固定版本和每個 Git blob 的雜湊。播放、試聽、重繪影片都不需要下載原始樂器。

在已裝好 Python、curl、FFmpeg 的製作機上，以下指令會重建音檔，請在需要更新配樂時使用。音檔放在影片資料夾，未壓縮的預混在 `renders/Paper-Whale-Soundtrack.wav`。

```bash
python3 -m pip install numpy scipy
python3 videos/009-paper-whale/audio/orchestra.py
python3 videos/009-paper-whale/audio/compose.py
```

若只重建第二版 15 秒預混，最後一行加 `--crossing`。在正片中，魚群會接著游向展紙鏡頭。獨立版本多了片尾淡出，兩者的尾端不同。

## 交付前聽三次

1. 戴耳機聽聲音從哪個方向進來，確認它與畫面中的相對位置一致。
2. 用小喇叭低音量播放，確認高頻減弱後仍能辨識入水。折成單聲道再聽，有些左右聲道反相的音色會消失。
3. 播實際交付檔，核對音軌長度、取樣峰值與真峰值。若音效太滿，先把同頻段伴奏移開，再決定是否增益。

另開 `subtitles.json`，寫下聽不到聲音時會漏掉的訊息，例如「〔轟然入水，四周的聲音悶了下來〕」。若日後改為有人聲的作品，依[配音流程](../VOICEOVER.md)重新安排口播和字幕。

## 換你試試

替門被風吹開的三秒動作做兩版聲音。固定最高峰值，分別改變風聲退去的時刻和房內的餘響，說明哪版更有空間感。

[下一章　合成與後製](POST.md)　·　[回到目錄](../CINEMATIC.md)
