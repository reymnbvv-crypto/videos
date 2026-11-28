# CodeReel Studio — 人聲配音工作流與協作規範

> **給 AI Agent 的配音最高指導規範**：凡使用者要求為新影片加入人聲旁白、替既有影片補配音，或修改／重配現有人聲時，必須優先閱讀本文件，並依照本流程先與使用者對齊聲音定位與口播稿，再產出音檔與同步動畫時間軸。

---

## 一、核心原則

1. **預設引擎**：統一採用 **`edge-tts` 全自動路線**（透過 [`scripts/tts.py`](../scripts/tts.py) 呼叫微軟台灣繁體中文神經網路語音，並搭配 `ffmpeg` 精準混成單一音檔）。
2. **先有聲、再配畫（Voice-First）**：
   - 製作**全新配音影片**時，一律先定口播稿 → 生成 `audio/voiceover.mp3` 與真實句級時間碼 `subtitles.json` → 再依真實秒數撰寫 `video.js` 的 `chapters`、`audioCues` 與 `duration`。
   - 替**既有影片加配音**時，一律預設採 **模式 A（畫面微調配合人聲）**：依真實人聲長度與自然停頓，彈性調整既有影片的 `chapters` 切點、`audioCues` 與 `duration`，確保口播從容自然、不硬塞趕拍。僅在使用者明確要求維持原秒數時，才採用 **模式 B（鎖死原片長，精簡口播稿或微調語速）**。
3. **先討論、再生成（除明確授權跳過外）**：
   - 除非使用者明確表示「不用問，全部由你決定並直接生成」，否則 AI **必須完成下方兩階段確認（Checkpoints）** 後，再正式產出音檔並修改影片程式碼。
4. **腳本可追蹤留檔**：每支含人聲影片皆在資料夾內保留 `voiceover-script.json`，日後改單句文案、換聲線或調停頓時可直接重配，不需重頭拆解。

---

## 二、開工前 2 階段對齊流程（AI 與使用者協作檢查點）

> **環境自動就緒前置動作（新對話必做）**：由於 Antigravity Remote 每個新對話皆為獨立乾淨的 Linux VM，系統套件不會跨對話保留。進入配音任務時，AI 應先直接執行：
> ```bash
> bash scripts/setup_voiceover.sh
> ```
> 若當前 VM 尚未安裝 `edge-tts` 或 `ffmpeg`，此腳本會自動冪等補裝（約 15 秒）並接著執行 `python3 scripts/tts.py --check-env` 即時探測各聲線可用性。**請在環境就緒並掌握此刻真正可用的聲線後，再帶著可用選項進入 Checkpoint 1 與使用者討論**（無須因新 VM 未預裝而中止或讓使用者手動處理）。

### Checkpoint 1：配音定位與風格對齊
當使用者提出配音需求、但尚未指定所有細節時，AI 必須先依題材與剛剛的實測可用聲線給出**明確的預設推薦方案**，再請使用者快速確認以下 4 點（已由使用者指定的項目直接套用，不重複發問）：

1. **聲線角色（`edge-tts` 中文神經語音，以剛剛 `--check-env` 實測可用的語音為準）**：

   | 代碼 | 語音名稱 | 聲線特色 | 推薦題材 |
   | :--- | :--- | :--- | :--- |
   | `hsiaochen` | `zh-TW-HsiaoChenNeural` | 台灣女聲・曉臻（自然親切） | 產品導覽、知識故事、生活與效率分享 |
   | `hsiaoyu` | `zh-TW-HsiaoYuNeural` | 台灣女聲・曉雨（明快活潑） | `9:16` 短影音、快節奏觀點、重點清單 |
   | `yunjhe` | `zh-TW-YunJheNeural` | 台灣男聲・雲哲（沉穩清晰） | 科普解說、系統展示（註：微軟端點偶有無音訊異常，先跑 `--check-env` 確認） |
   | `yunyang` | `zh-CN-YunyangNeural` | 中文男聲・雲揚（沉穩專業・播報感） | 科普解說、技術原理、引擎校準（高穩定度首選男聲） |
   | `yunxi` | `zh-CN-YunxiNeural` | 中文男聲・雲希（自然清朗） | 產品展示、教學引導、輕鬆知識解說 |
   | `yunjian` | `zh-CN-YunjianNeural` | 中文男聲・雲健（沉厚磁性） | 紀錄片敘事、電影感開場、深度專題 |

2. **語速與語氣節奏**：
   - 沉穩科普／系統展示：`-5%` ～ `+0%`
   - 自然流暢解說：`+0%` ～ `+5%`
   - `9:16` 短影音明快節奏：`+8%` ～ `+15%`
   - 必要時可針對單句覆寫 `rate` 或 `pitch`（例如結尾金句略放慢、重點數據略強調）。
3. **時間軸策略**：
   - 新片：Voice-First。
   - 既有影片：預設 **模式 A（彈性調整分鏡與總時長配合人聲）**，若使用者想鎖定原片長則改採模式 B。
4. **混音與 BGM 策略**：
   - 確認背景氛圍音（`bgm.preset`）與人聲搭配是否合適；播放器與匯出引擎會依有聲區間自動執行**動態降音（Ducking）**（人聲講話時柔和壓低 BGM，換氣與轉場留白時平順回升）。

### Checkpoint 2：口播稿 × 畫面字幕對照表審核（生成音檔前）
在真正呼叫 `scripts/tts.py` 之前，AI 必須先列出逐句對照表供使用者檢視與微調：

| 分鏡 (`chapter`) | 口播稿 (`text`，給 TTS 唸) | 畫面字幕 (`display`，給觀眾看) | 句尾停頓 (`pauseAfter`) | 備註／單句微調 |
| :--- | :--- | :--- | :--- | :--- |
| `boot` | 歡迎來到 CodeReel Studio，以程式碼驅動的影片片庫。 | 歡迎來到 **CodeReel Studio** — 以程式碼驅動的影片片庫 | `0.55s` | 轉場留白 |

- **工作區同步追蹤**：凡涉及配音對齊之影片，皆預設依 [`workspace/README.md`](../workspace/README.md) 建立 `workspace/<NNN-slug>/PLAN.md`，將 Checkpoint 1 的聲線定位與 Checkpoint 2 的口播稿對照表同步記錄其中；待使用者確認口播稿後，再輸出正式的 `videos/<NNN-slug>/voiceover-script.json` 並執行生成、對拍與驗證。初版交付後先保留工作區為「待驗收」，待使用者明確確認完成後再刪除 `workspace/<NNN-slug>/`。

---

## 三、口播稿撰寫與台灣繁中 TTS 最佳實務

1. **分離「唸給人聽（`text`）」與「顯示給人看（`display`）」**：
   - `text` 專為語音合成最佳化，**不放 Markdown 符號（如 `**`）或視覺裝飾破折號（`—`）**；改用全形逗號、句號控制自然停頓與語氣。
   - `display` 專為畫面字幕最佳化，可比口播更精練並保留 `**重點高亮**` 與符號排版。
2. **中英混排、數字與單位發音處理**：
   - 比例、符號與單位建議在 `text` 中轉為台灣口語念法，避免 TTS 誤讀或斷詞生硬：
     - `16:9` → `十六比九`；`9:16` → `九比十六`
     - `60fps` → `每秒六十幀` 或 `六十 FPS`
     - `3×2` → `三乘二`；`25+5` → `二十五加五`
   - 英文品牌詞或縮寫（如 `CodeReel Studio`、`HTTP/3`、`API`、`JSON`）若連讀容易含糊，可在前後加空格或微調逗號節奏，產出後透過試聽確認，必要時改用自然中文說法。
3. **短句呼吸與停頓設計**：
   - 台灣中文自然語速（`+0%`）約為 **4.2 ～ 5.2 字／秒**，每句建議控制在 **12 ～ 28 字**（約 2.5 ～ 6 秒），避免超長書面句讓語氣變平。
   - **建議停頓值**：
     - 片頭 `leadIn`：`0.25s ～ 0.35s`（讓開場動畫與 `rise` 音效先站穩）
     - 同分鏡內句與句之間 `pauseAfter`：`0.25s ～ 0.40s`
     - 跨分鏡切換 `pauseAfter`：`0.50s ～ 0.75s`（把 `whoosh` 轉場音效剛好放進換氣空檔！）
     - 片尾 `tailOut`：`0.7s ～ 1.2s`（讓結尾畫面與 `sparkle` / BGM 優雅收束）

---

## 四、檔案結構與 `voiceover-script.json` 契約

含人聲配音的影片資料夾結構如下：

```text
videos/000-studio-welcome/
├── meta.json               # hasVoiceover: true、audio.voiceover 與 audio.voiceoverMeta
├── video.js                # chapters 與 audioCues 對齊人聲真實時間碼
├── voiceover-script.json   # 可追蹤重配的口播腳本原始檔（含聲線、語速、逐句設定）
├── subtitles.json          # 由 scripts/tts.py 依真實語音秒數自動生成
└── audio/
    └── voiceover.mp3       # 由 scripts/tts.py 生成之單一混音旁白檔（96kbps MP3）
```

### `voiceover-script.json` 標準格式
```json
{
  "voice": "yunjhe",
  "rate": "+0%",
  "pitch": "+0Hz",
  "leadIn": 0.3,
  "tailOut": 0.9,
  "segments": [
    {
      "chapter": "boot",
      "text": "歡迎來到 CodeReel Studio，用純程式碼打造的動態影片工作室。",
      "display": "歡迎來到 **CodeReel Studio** — 以程式碼驅動的影片工作室",
      "pauseAfter": 0.55
    },
    {
      "chapter": "pipeline",
      "text": "每一幀畫面都由決定性時間函式精準繪製，隨時拖曳進度條，或逐格檢查都完全零漂移。",
      "display": "每一幀皆由**決定性時間函式**精準繪製，支援任意拖曳與逐格檢查",
      "rate": "+2%",
      "pauseAfter": 0.55
    }
  ]
}
```
- 支援於單一 segment 覆寫 `voice`、`rate`、`pitch`、`pauseBefore`、`pauseAfter`。
- 亦向下相容舊版純陣列（`[ { "text": "...", "display": "...", "pauseAfter": 0.4 } ]`）格式。

### `meta.json` 人聲相關欄位（須同步至 `videos/manifest.json`）
```json
"hasVoiceover": true,
"audio": {
  "bgm": { "preset": "ambient-tech", "volume": 0.24 },
  "voiceover": "audio/voiceover.mp3",
  "voiceoverMeta": {
    "engine": "edge-tts",
    "voice": "zh-TW-YunJheNeural",
    "voiceKey": "yunjhe",
    "voiceLabel": "台灣男聲・雲哲（沉穩清晰）",
    "rate": "+0%",
    "script": "voiceover-script.json"
  }
}
```

---

## 五、生成、對拍、混音與驗證標準流程（SOP）

1. **環境自動補裝與聲線探測**：
   ```bash
   bash scripts/setup_voiceover.sh
   ```
   自動補裝 `edge-tts` 與 `ffmpeg` / `ffprobe`（已安裝則跳過）並即時探測推薦中文聲線可用狀態。若網路受限無法連線 TTS 服務，**禁止靜默跳過旁白**，應立即向使用者回報原因並討論替代方式。
2. **一鍵生成旁白與精準字幕時間碼**：
   ```bash
   python3 scripts/tts.py --video <video-id>
   ```
   （預設讀取 `videos/<video-id>/voiceover-script.json`，輸出 `audio/voiceover.mp3` 與 `subtitles.json`，並印出各 `chapter` 的精準起訖秒數與建議 `duration`。）
3. **精準對拍與混音平衡**：
   - 依腳本回報的章節時間碼更新 `video.js` 中的 `chapters` 與關鍵轉場 `audioCues`（將 `whoosh` / `slide` 安排在跨分鏡停頓處，避免壓在人聲關鍵字上；SFX `gain` 建議控制在 `0.28 ～ 0.45`）。
   - 更新 `meta.json` 與 `videos/manifest.json` 的 `duration`、`hasVoiceover`、`audio.voiceover`、`audio.voiceoverMeta`。
   - 確認 `bgm.volume` 位於 `0.22 ～ 0.28`，其餘降音交由引擎依字幕有聲區間自動執行動態 Ducking。
4. **自動化與視覺驗證**：
   ```bash
   node --check engine/*.js app/*.js videos/*/*.js
   python3 scripts/verify.py --video <video-id> --screenshot-dir /tmp/codereel-qa
   ```
   確認 `audio/voiceover.mp3` 存在且正常載入、人聲軌道滑桿解鎖、0 Console/HTTP 錯誤，並檢視 Contact Sheet 確保調整時間軸後畫面動畫與字幕排版依然精緻無破版。

---

## 六、單句修稿與重配流程

當使用者試聽後希望調整（例如「第二句唸太快」、「某個英文發音不自然」、「想換成曉臻女聲」）：
1. 直接修改該影片目錄內的 `voiceover-script.json`（改 `voice`、`rate`、`text` 或 `pauseAfter`）。
2. 重新執行 `python3 scripts/tts.py --video <video-id>`。
3. 若章節起訖秒數有變化，同步更新 `video.js` 的 `chapters` / `audioCues` 以及 `meta.json` / `manifest.json` 的 `duration`。
4. 重新執行 `scripts/verify.py --video <video-id>` 驗證後 commit & push。
