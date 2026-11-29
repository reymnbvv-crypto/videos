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

   > **男聲偏好設定**：使用者實測偏好 **原聲 `yunxi`（`+0Hz`）** 與 **原聲 `yunjian`（`+0Hz`）**。未來規劃男聲旁白時，預設優先從這兩組原聲依題材推薦（不需預設調降 `pitch`）；**`yunyang` 音色偏尖炸且長聽易耳疲勞，除使用者明確指定外不作為預設推薦**。

   | 代碼 | 語音名稱 | 聲線特色 | 推薦題材 |
   | :--- | :--- | :--- | :--- |
   | `yunxi` | `zh-CN-YunxiNeural` | 中文男聲・雲希（自然清朗・耐聽柔和） | **男聲首選（原聲 `+0Hz`）**：科普解說、產品展示、教學引導、長片知識敘述 |
   | `yunjian` | `zh-CN-YunjianNeural` | 中文男聲・雲健（沉厚磁性・有張力） | **男聲首選（原聲 `+0Hz`）**：紀錄片敘事、歷史專題、電影感開場、深度故事 |
   | `hsiaochen` | `zh-TW-HsiaoChenNeural` | 台灣女聲・曉臻（自然親切） | 產品導覽、知識故事、生活與效率分享 |
   | `hsiaoyu` | `zh-TW-HsiaoYuNeural` | 台灣女聲・曉雨（明快活潑） | `9:16` 短影音、快節奏觀點、重點清單 |
   | `yunjhe` | `zh-TW-YunJheNeural` | 台灣男聲・雲哲（沉穩清晰） | 科普解說、系統展示（註：微軟端點偶有無音訊異常，先跑 `--check-env` 確認） |
   | `yunyang` | `zh-CN-YunyangNeural` | 中文男聲・雲揚（硬派新聞播報感） | 僅供明確指定時使用（2–5kHz 偏尖且動態衝擊較強，不作為預設推薦） |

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

| 分鏡 (`chapter`) | 口播稿 (`text`，給 TTS 唸) | 畫面字幕 (`display`，與口播逐字一致，可加 `**高亮**`) | 句尾停頓 (`pauseAfter`) | 備註／單句微調 |
| :--- | :--- | :--- | :--- | :--- |
| `boot` | 歡迎來到 CodeReel Studio，以程式碼驅動的影片片庫。 | 歡迎來到 **CodeReel Studio**，以程式碼驅動的影片片庫。 | `0.55s` | 轉場留白 |

- **工作區同步追蹤**：凡涉及配音對齊之影片，皆預設依 [`workspace/README.md`](../workspace/README.md) 建立 `workspace/<NNN-slug>/PLAN.md`，將 Checkpoint 1 的聲線定位與 Checkpoint 2 的口播稿對照表同步記錄其中；待使用者確認口播稿後，再輸出正式的 `videos/<NNN-slug>/voiceover-script.json` 並執行生成、對拍與驗證。初版交付後先保留工作區為「待驗收」，待使用者明確確認完成後再刪除 `workspace/<NNN-slug>/`。

---

## 三、口播稿撰寫與台灣繁中 TTS 最佳實務

1. **硬性鐵則：字幕（`display`）與人聲口播（`text`）必須逐字完全一致**：
   - **禁止視聽錯位**：觀眾邊聽旁白邊看字幕時，任何增字、減字、濃縮改寫或替換同義詞都會嚴重影響觀影體驗。因此 `text` 與 `display` 的實質文字內容、詞彙與語序**必須完全相同**。
   - **唯一允許的技術標記差異**：
     - `display` 可在完全相同的字詞外包裹 `**重點高亮**`（僅改變顯示配色，絕不增減任何字元；`text` 則不放 Markdown 星號）。
     - 若某些符號或比例寫法經實測會被 TTS 誤讀，僅允許在 `text` 改為讀音完全等價的寫法（例如 `16:9` → `十六比九`），不得藉此改寫句子結構；**凡 TTS 能正確朗讀的數字、年份、機型與英文詞，一律讓 `text` 與 `display` 連字面都保持一致**。
   - 標點符號同樣優先保持一致，並以全形逗號、句號自然控制呼吸與斷句，避免在字幕或口播中添加無聲裝飾破折號造成閱讀差異。
2. **中英混排、數字、機型代號與 `zh-CN` 繁體防破音處理**：
   - 比例、符號、型號與容易誤讀的項目，字幕 `display` 保留標準專業寫法，口播 `text` 改為讀音完全等價的寫法（絕不增減詞彙或改寫語意）：
     - 比例與運算：`16:9` → `十六比九`；`9:16` → `九比十六`；`3×2` → `三乘二`；`25+5` → `二十五加五`
     - 三位數機型與連字號型號（避免 TTS 唸成百位數或在 `-` 處異常停頓）：`波音 707` → `波音七零七`、`波音 777-200` → `波音七七七兩百`、`DC-10` → `DC十`、`MD-11` → `MD十一`、`A330` → `A三三零`、`A350-900` → `A三五零九百`；若 `zh-CN` 語音將編號中的「一」變讀為「幺」（如 `A310` 誤唸成「A三幺零」），口播 `text` 可改用同音字（如 `A三伊零`）鎖定標準第一聲讀音。
   - **`zh-CN-*` 聲線自動純字形繁轉簡**：微軟大陸普通話神經語音（如 `yunyang`、`yunxi`、`yunjian`）以簡體詞典訓練，直接輸入繁體易造成斷詞碎裂與多音字誤讀（例如「門檻」誤讀成「門鑑」）。[`scripts/tts.py`](../scripts/tts.py) 已內建自動純字形轉換（`zhconv` `zh-hans`，僅轉換字形、不替換任何台灣詞彙），腳本與畫面字幕一律維持 100% 台灣繁體中文即可。
   - 英文品牌詞或縮寫（如 `CodeReel Studio`、`ETOPS`、`APU`、`HTTP/3`、`API`）於定稿前應以所選聲線實測語音斷詞與自然度，確認無誤讀再定案。
3. **短句呼吸與停頓設計**：
   - 台灣中文自然語速（`+0%`）約為 **4.2 ～ 5.2 字／秒**，每句建議控制在 **12 ～ 28 字**（約 2.5 ～ 6 秒），避免超長書面句讓語氣變平，同時也確保逐字一致的字幕在畫面上優雅好讀。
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
  "voice": "yunxi",
  "rate": "+0%",
  "pitch": "+0Hz",
  "leadIn": 0.3,
  "tailOut": 0.9,
  "segments": [
    {
      "chapter": "boot",
      "text": "歡迎來到 CodeReel Studio，以程式碼驅動的動態影片工作室。",
      "display": "歡迎來到 **CodeReel Studio**，以程式碼驅動的動態影片工作室。",
      "pauseAfter": 0.55
    },
    {
      "chapter": "pipeline",
      "text": "每一幀都由決定性時間函式精準繪製，隨時拖曳或逐格檢查都完全零漂移。",
      "display": "每一幀都由**決定性時間函式**精準繪製，隨時拖曳或逐格檢查都完全零漂移。",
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
