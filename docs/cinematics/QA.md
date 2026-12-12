# 10　驗證與匯出｜把最後一滴雨送到銀幕上

[導演手冊](../CINEMATIC.md)　·　[互動圖版](https://reymnbvv-crypto.github.io/videos/#/guide/qa)　·　[逐格檢查水珠脫離](https://reymnbvv-crypto.github.io/videos/#/video/009-paper-whale?tab=study&t=141.41)　·　[聽片尾三聲雨](https://reymnbvv-crypto.github.io/videos/#/video/009-paper-whale?tab=study&t=175.75&stem=foley)

![第 141.62 秒，水珠的頸部斷開，整顆水珠加速落向屋瓦。](frames/qa-b.webp)

## 從 15 秒短樣走到三分鐘

在專案根目錄執行。安裝環境見[離線算圖](../RENDERING.md)。輸出 MP4 建議放在 Git 忽略的 `renders/`。命令成功會替代指定的同名輸出，保留歷史版本時請使用新檔名。

```bash
# 僅檢查同片相依模組版號。修改了同片 JS 時先執行不帶 --check 的版本
python3 scripts/version_video.py 009-paper-whale --check
python3 scripts/verify.py --video 009-paper-whale --screenshot-dir renders/qa

# 無聲動態分鏡和一段有聲的正片
python3 scripts/render_mp4.py --video 009-paper-whale --storyboard --scale 0.666667 --output renders/board.mp4
python3 scripts/render_mp4.py --video 009-paper-whale --start 96 --duration 15 --no-subtitles --output renders/sea-cut.mp4

# 逐格匯出全片並檢查
python3 scripts/render_mp4.py --video 009-paper-whale --no-subtitles --output renders/film.mp4
python3 scripts/verify_paper_whale.py --clip renders/film.mp4
```

`--no-subtitles` 讓成片保留乾淨畫面。省略這個選項可燒錄聲音字幕。`--storyboard` 固定輸出 12 fps、無字幕、無聲音，需要影片目錄內有 `storyboard.js`。從全片剪下的 15 秒會銜接下一鏡，與有片尾淡出的獨立預映略有差別。最後一行專門核對原生三分鐘成片，短片請用下方通用檢查。

如果影片要交給別人，可再做一份含章節和選用字幕的[原畫質離線版](../RENDERING.md#交付有章節的原畫質-mp4)。保留乾淨母帶，另選新檔名。

```bash
python3 scripts/screening_mp4.py --video 009-paper-whale --input renders/film.mp4 --offline renders/film-chapters.mp4
```

## 不要漏掉最後一格

| 版本 | 格數 | 每格取樣時間 | 最後一格的起點 |
| --- | ---: | --- | ---: |
| 三分鐘分鏡 | 2,160 | `i / 12` | 179.9167 秒 |
| 15 秒正片片段 | 900 | `96 + i / 60` | 全片 110.9833 秒 |
| 三分鐘正片 | 10,800 | `i / 60` | 179.9833 秒 |

180 秒是片尾邊界。再把它當成一格寫進檔案，就多出 1/60 秒。音軌長度則應覆蓋最後那一格。AAC 編碼的頭尾可能含補樣，要分辨容器標示的播放時間、解碼後的樣本數和畫面實際長度。

```bash
ffprobe -v error -count_frames -show_entries stream=codec_name,width,height,r_frame_rate,nb_read_frames,sample_rate,channels,duration -of json renders/film.mp4
ffmpeg -v error -xerror -i renders/film.mp4 -f null -
ffmpeg -hide_banner -i renders/film.mp4 -vn -af ebur128=peak=true -f null -
```

第一個命令列出尺寸、格數和音訊資料。第二個命令完整解碼，遇錯會停止。第三個命令量測整合響度與真峰值。時間戳要按每一格與 `i / fps` 比較，只看平均格率無法發現局部重複或缺格。

## 影片之外還要驗證什麼

| 操作 | 要抓出的問題 | 工具 |
| --- | --- | --- |
| 看縮圖、切換劇院再回來 | 舊載入請求晚到、GPU 資源未放掉 | `scripts/verify_sessions.py` |
| 從結尾倒拖到開頭，比較同秒像素 | 使用上一格狀態、隨機順序改變 | `scripts/verify_paper_whale.py` |
| 拖動對照線，改變機位、音軌再匯出 | 幕後選擇外漏到正式輸出 | `scripts/verify_study.py` |
| 進指南，切章、試聽，下載企劃 | 錯誤的深連結、失效的範例或時間表 | `scripts/verify_guide.py` |
| 停用 WebGL，從 103.55 秒開啟 MP4 | 第一次請求失敗、選鏡、字幕時間和劇院切換 | `scripts/verify_screening.py` |
| 手機橫直向、切到背景再回來 | 按鈕遮擋、字幕顯示、時鐘與起播競態 | `scripts/verify_mobile.py`、`scripts/verify_playback.py` |
| 高畫質和即時匯出，取消後重試 | 缺音、掉格、跨分頁多錄時間 | `scripts/verify_export.py`、`scripts/verify_render_mp4.py` |

### 不用 WebGL 看全片

直接[從穿海前進入流暢播放](https://reymnbvv-crypto.github.io/videos/#/video/009-paper-whale?watch=1&t=96)。開啟繁中聲音字幕，檢查「轟然入水」是否落在 01:43.55。裝置有 WebGL 2 時，暫停後按「看這一鏡的幕後」對照畫面。製作同類網站播放檔的指令見[離線算圖指南](../RENDERING.md)。

### 如果只有更新過的電腦無法載入

遇到某個模組缺少匯出名稱時，先檢查前後兩個檔案的 URL 和版本。只更新 `video.js` 仍可能讓瀏覽器沿用舊的相對相依檔。修改同一部多模組影片後，執行 `python3 scripts/version_video.py 009-paper-whale`，一併提交相依 JS、`meta.json` 和 `videos/manifest.json`。再用保留舊檔的情境測試。此命令處理影片目錄內的相對靜態匯入，共用引擎和動態匯入要另外檢查。

## 人眼和耳朵的最後一輪

先看整片，記下第一次跟丟主角的秒數。第二遍看有聲短樣，找出主體、音效、鏡頭切換三者的實際順序。第三遍檢查開頭與結尾、最擁擠的近景、最暗的漸層和最亮的水面。接著以接收者會用的播放器看最終檔案。自動測試和聯絡表都無法代替這一步。

## 換你試試

為一支 15 秒試片列出預期格數，另選四個事件時間。做一次順播、一次倒拖和一次檔案解碼，記下差異。

[閱讀《紙鯨》完整案例](../examples/PAPER-WHALE.md)　·　[回到目錄](../CINEMATIC.md)
