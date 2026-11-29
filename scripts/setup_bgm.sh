#!/usr/bin/env bash
# CodeReel Studio — 自製固定旋律 BGM 合成環境一鍵補裝腳本
# 適用於新開啟的 Antigravity Remote 對話（全新隔離 VM）或本機初次設定。
# 冪等設計：已安裝的套件自動跳過，最後執行 scripts/compose_bgm.py --check-env 驗證環境。

set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"

# 1. 檢查並安裝系統層音訊合成工具（ffmpeg / fluidsynth / fluid-soundfont-gm）
NEED_APT=()
command -v ffmpeg >/dev/null 2>&1 || NEED_APT+=(ffmpeg)
command -v fluidsynth >/dev/null 2>&1 || NEED_APT+=(fluidsynth)

HAS_SF2=false
for sf in \
  /usr/share/sounds/sf2/FluidR3_GM.sf2 \
  /usr/share/sounds/sf2/default-GM.sf2 \
  /usr/share/soundfonts/FluidR3_GM.sf2 \
  /usr/share/sounds/sf2/TimGM6mb.sf2; do
  if [[ -f "$sf" ]]; then
    HAS_SF2=true
    break
  fi
done
if [[ "$HAS_SF2" == "false" ]]; then
  NEED_APT+=(fluid-soundfont-gm)
fi

if (( ${#NEED_APT[@]} > 0 )); then
  echo "▸ 補裝 BGM 合成系統套件：${NEED_APT[*]}..."
  if command -v apt-get >/dev/null 2>&1; then
    if [[ "$(id -u)" -eq 0 ]]; then
      apt-get update -qq && apt-get install -y -qq "${NEED_APT[@]}"
    elif command -v sudo >/dev/null 2>&1; then
      sudo apt-get update -qq && sudo apt-get install -y -qq "${NEED_APT[@]}"
    else
      echo "  ! 無 sudo 權限，請手動安裝：${NEED_APT[*]}"
    fi
  else
    echo "  ! 此系統非 apt 環境，請手動安裝：${NEED_APT[*]}"
  fi
else
  echo "✓ ffmpeg / fluidsynth / SoundFont 已就緒"
fi

# 2. 檢查並安裝 Python 依賴（numpy / mido）
NEED_PIP=()
python3 -c "import importlib.util, sys; sys.exit(0 if importlib.util.find_spec('numpy') else 1)" 2>/dev/null || NEED_PIP+=(numpy)
python3 -c "import importlib.util, sys; sys.exit(0 if importlib.util.find_spec('mido') else 1)" 2>/dev/null || NEED_PIP+=(mido)

if (( ${#NEED_PIP[@]} > 0 )); then
  echo "▸ 補裝 Python 套件：${NEED_PIP[*]}..."
  if command -v pip >/dev/null 2>&1; then
    pip install -q "${NEED_PIP[@]}"
  else
    python3 -m pip install -q "${NEED_PIP[@]}"
  fi
  echo "  ✓ Python 套件安裝完成"
else
  echo "✓ numpy / mido 已就緒"
fi

echo ""
python3 "${SCRIPT_DIR}/compose_bgm.py" --check-env
