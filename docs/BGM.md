# CodeReel Studio — 自製固定旋律 BGM 與共用曲庫工作流規範

> **給 AI Agent 的配樂製作與管理指導規範**：凡需為影片挑選原創配樂、撰寫新原創固定旋律 BGM 入庫，或將使用者放入 `upload/` 的外部音樂匯入曲庫時，請遵守本文件規範。

---

## 一、架構總覽

CodeReel Studio 支援三種互補的 BGM 來源（優先序由高至低），並由 [`engine/audio.js`](../engine/audio.js) 統一混音：

1. **共用曲庫固定旋律 BGM（`audio.bgm.track`）**：推薦首選！由離線多聲部作曲引擎渲染並母帶化的無縫循環 `.mp3`，存放於 `library/bgm/`，任何新舊影片皆可一行引用重複利用。
2. **單支影片專屬音檔（`audio.bgm.src`）**：僅用於單支影片的特定背景音樂（存放於 `videos/<NNN-slug>/audio/`）。
3. **內建程式合成氛圍預設（`audio.bgm.preset`）**：零音檔依賴的即時和弦鋪底（`ambient-tech`、`editorial-warm`、`science-pulse`、`upbeat-light`、`duel-pulse`、`none`）。

所有曲庫與外部 BGM 皆自動享有：
- **1x 正常播放真無縫循環**（Web Audio `AudioBufferSourceNode`）＋ **非 1x 倍速自動變速不變調**（`<audio preservesPitch>`）
- **人聲動態降音（Dynamic Ducking）** 與 **總輸出防削波母帶保護鏈**
- **網頁純淨試聽（`#/bgm`）** 與 **劇院播放器即時試配＋一鍵還原原片設定**

---

## 二、曲庫目錄結構（`library/bgm/`）

```text
library/bgm/
├── manifest.json            # 全站 BGM 曲庫索引（由 scripts/compose_bgm.py 自動維護）
├── scores/                  # 每首原創曲的可編輯多聲部樂譜原檔（JSON）
│   ├── maritime-chronicle.json
│   ├── prism-discovery.json
│   └── atelier-breeze.json
└── tracks/                  # 母帶完成之標準化音檔（44.1kHz 立體聲 128kbps MP3）
    ├── maritime-chronicle.mp3
    ├── prism-discovery.mp3
    └── atelier-breeze.mp3
```

### 影片如何引用曲庫 BGM？
於 `videos/<NNN-slug>/meta.json`（並同步至 `videos/manifest.json`）設定 `audio.bgm.track`：

```json
"audio": {
  "bgm": {
    "track": "maritime-chronicle",
    "volume": 0.28
  },
  "voiceover": "audio/voiceover.mp3"
}
```

> 若同時存在 `track` 與 `preset`，引擎優先播放 `track`；若 `track` 留空則回退 `src` 或 `preset`。

---

## 三、創作全新固定旋律 BGM 並入庫（SOP）

### 1. 環境一鍵補裝與檢測
在全新 Antigravity Remote 對話 VM 中，先執行冪等安裝腳本：
```bash
bash scripts/setup_bgm.sh
```
腳本會自動確認並補裝 `ffmpeg`、`fluidsynth`、`fluid-soundfont-gm`、`numpy`、`mido`。

### 2. 撰寫多聲部樂譜檔（`library/bgm/scores/<track-id>.json`）
建議編曲規格（可參考 `maritime-chronicle.json`、`prism-discovery.json`、`atelier-breeze.json`）：
- **結構完整**：建議 **16 小節（64 拍，約 35～45 秒）**，分為 **A 段（8 小節核心固定旋律）＋ B 段（8 小節和聲展開並自然回歸第 1 小節）**。
- **雙合成引擎自由混搭**：
  - `engine: "sf2"`：透過 FluidSynth + General MIDI SoundFont 渲染真實樂器（如 `0` 平台鋼琴、`4` 電鋼琴、`12` 馬林巴琴、`24` 尼龍木吉他、`32/33` 貝斯、`42` 大提琴、`46` 豎琴、`47` 定音鼓、`49` 慢弦樂、`channel: 9` 鼓組）。
  - `engine: "synth"`：透過 NumPy 渲染現代音色（`warm-pad`、`sub-bass`、`glass-pluck`、`soft-perc`）。
- **無縫循環機制**：腳本自動以**雙遍長度渲染取第 2 遍 `[L, 2L)`**，完整保留最後一拍的踏板延音與空間混響尾音，確保頭尾循環 0 斷層。
- **人聲友善母帶**：自動套用 30Hz 高通清理、2.2kHz 中頻微凹避讓人聲（`-1.8～-2.0 dB`）、目標 RMS 約 `-17.5～-18.0 dBFS` 與非自動補增益限幅（真峰值低於 `-2.0 dBFS`），即使疊加人聲與 SFX 也絕不削波。

### 3. 渲染並自動註冊入庫
```bash
# 渲染單一新樂譜並更新 library/bgm/manifest.json
python3 scripts/compose_bgm.py --score library/bgm/scores/<track-id>.json

# 重新渲染全部曲庫樂譜
python3 scripts/compose_bgm.py --all
```

---

## 四、從根目錄 `upload/` 匯入外部音樂入庫

當使用者將外部音樂檔（`.mp3` / `.wav` / `.ogg` / `.m4a` / `.flac`）放入根目錄 `upload/` 並希望納入共用曲庫時：

```bash
python3 scripts/compose_bgm.py \
  --import-upload my-music.wav \
  --id sunset-drive \
  --title "日落公路" \
  --mood "暖調敘事" \
  --tags "公路,放鬆,敘事" \
  --recommended-for "旅行紀錄、人物專訪"
```

腳本會自動進行 `-16 LUFS` 響度標準化轉檔、寫入 `library/bgm/tracks/sunset-drive.mp3`、註冊至 `library/bgm/manifest.json`，並**自動刪除 `upload/` 內的原檔**（維持 `upload/` 取用後不留存原則）。

---

## 五、網頁純淨試聽與播放器即時試配規則

1. **純淨曲庫試聽（`#/bgm`）**：頂部導覽列可直接進入，純淨試聽全部固定旋律曲庫與內建氛圍預設，切換頁面時自動停止音訊不互相干擾。
2. **播放器即時試配與原狀保全**：在劇院播放器右下角「音量 / BGM」混音浮層中，可即時切換曲庫任意 BGM 或暫時靜音試看；此為**預覽覆寫、不會修改原影片檔案**，點擊「**↩ 還原原片**」或選回原片設定即 100% 恢復原影片生成時的 BGM 曲目與原始音量。
