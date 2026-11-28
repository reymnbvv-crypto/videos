#!/usr/bin/env bash
# CodeReel Studio — 人聲配音環境一鍵補裝與聲線探測腳本
# 適用於新開啟的 Antigravity Remote 對話（每次皆為全新隔離 VM）或本機初次設定。
# 冪等設計：已安裝的套件會自動跳過，最後自動執行 scripts/tts.py --check-env。

set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
PROBE_VOICES=true

for arg in "$@"; do
  if [[ "$arg" == "--no-probe" ]]; then
    PROBE_VOICES=false
  fi
done

# 1. 檢查並安裝 edge-tts 與 zhconv（供 zh-CN 聲線純字形繁轉簡防多音字誤讀）
if ! python3 -c "import importlib.util, sys; sys.exit(0 if importlib.util.find_spec('edge_tts') else 1)" 2>/dev/null; then
  echo "▸ 尚未安裝 edge-tts，正在安裝..."
  if command -v pip >/dev/null 2>&1; then
    pip install -q edge-tts
  else
    python3 -m pip install -q edge-tts
  fi
  echo "  ✓ edge-tts 安裝完成"
else
  echo "✓ edge-tts 已就緒"
fi

if ! python3 -c "import importlib.util, sys; sys.exit(0 if importlib.util.find_spec('zhconv') else 1)" 2>/dev/null; then
  echo "▸ 尚未安裝 zhconv，正在安裝..."
  if command -v pip >/dev/null 2>&1; then
    pip install -q zhconv
  else
    python3 -m pip install -q zhconv
  fi
  echo "  ✓ zhconv 安裝完成"
else
  echo "✓ zhconv 已就緒"
fi

# 2. 檢查並安裝 ffmpeg / ffprobe（用於毫秒級零漂移混音與精準量測）
if ! command -v ffmpeg >/dev/null 2>&1 || ! command -v ffprobe >/dev/null 2>&1; then
  echo "▸ 尚未安裝 ffmpeg，嘗試自動補裝..."
  if command -v apt-get >/dev/null 2>&1; then
    if [[ "$(id -u)" -eq 0 ]]; then
      apt-get update -qq && apt-get install -y -qq ffmpeg
    elif command -v sudo >/dev/null 2>&1; then
      sudo apt-get update -qq && sudo apt-get install -y -qq ffmpeg
    else
      echo "  ! 無 sudo 權限安裝 ffmpeg，將以 scripts/tts.py 靜音幀備援模式運行"
    fi
  else
    echo "  ! 此系統非 apt 環境，請手動安裝 ffmpeg（未安裝時仍可使用 scripts/tts.py 靜音幀備援模式）"
  fi
else
  echo "✓ ffmpeg / ffprobe 已就緒"
fi

# 3. 執行環境檢查與推薦中文聲線即時探測
if [[ "$PROBE_VOICES" == "true" ]]; then
  echo ""
  python3 "${SCRIPT_DIR}/tts.py" --check-env
fi
