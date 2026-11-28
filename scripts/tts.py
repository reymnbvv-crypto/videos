#!/usr/bin/env python3
"""
CodeReel Studio — 選配 AI 人聲旁白與精準字幕時間碼生成工具
僅在使用者明確要求「加旁白 / 配音 / TTS」時使用。
預設使用 edge-tts（微軟台灣繁體中文神經網路語音），輸出：
  - <output-dir>/audio/voiceover.mp3
  - <output-dir>/subtitles.json（依真實語音長度自動計算每句精準 start / end 秒數）

腳本輸入格式（JSON）：
[
  { "text": "你有沒有想過，一枚在空中旋轉的硬幣究竟是正面還是反面？", "display": "空中旋轉的硬幣，是**正面**還是**反面**？", "pauseAfter": 0.4 },
  ...
]
"""

import argparse
import asyncio
import importlib.util
import json
import shutil
import subprocess
import sys
import tempfile
from pathlib import Path

TAIWAN_VOICES = {
    "hsiaochen": ("zh-TW-HsiaoChenNeural", "台灣女聲・自然親切（預設）"),
    "yunjhe": ("zh-TW-YunJheNeural", "台灣男聲・沉穩科普"),
    "hsiaoyu": ("zh-TW-HsiaoYuNeural", "台灣女聲・明快活潑"),
}


def probe_mp3_duration_seconds(mp3_path: Path) -> float:
    """估算或用 ffprobe 精準量測 MP3 秒數"""
    if shutil.which("ffprobe"):
        cmd = [
            "ffprobe", "-v", "error",
            "-show_entries", "format=duration",
            "-of", "default=noprint_wrappers=1:nokey=1",
            str(mp3_path),
        ]
        out = subprocess.check_output(cmd, text=True).strip()
        return float(out)
    # 無 ffprobe 時依 Edge-TTS 固定 48kbps 估算（48000 bits/s = 6000 bytes/s）
    return max(0.3, mp3_path.stat().st_size / 6000.0)


async def generate_voiceover(script_items, output_dir: Path, voice: str, rate: str):
    import edge_tts

    audio_dir = output_dir / "audio"
    audio_dir.mkdir(parents=True, exist_ok=True)
    out_mp3 = audio_dir / "voiceover.mp3"
    out_subs = output_dir / "subtitles.json"

    subtitles = []
    segment_paths = []
    cursor = 0.25  # 片頭保留 0.25 秒呼吸空間

    with tempfile.TemporaryDirectory() as tmp:
        tmp_path = Path(tmp)
        for idx, item in enumerate(script_items):
            spoken = str(item.get("text", "")).strip()
            display = str(item.get("display") or spoken).strip()
            pause_after = float(item.get("pauseAfter", 0.35))
            if not spoken:
                continue

            seg_file = tmp_path / f"seg_{idx:03d}.mp3"
            comm = edge_tts.Communicate(spoken, voice=voice, rate=rate)
            await comm.save(str(seg_file))
            dur = probe_mp3_duration_seconds(seg_file)

            subtitles.append({
                "start": round(cursor, 2),
                "end": round(cursor + dur, 2),
                "text": display,
            })
            segment_paths.append((seg_file, pause_after))
            cursor += dur + pause_after

        if shutil.which("ffmpeg"):
            # 若有 ffmpeg 則以精準靜音間隔混成單一無縫 MP3
            inputs = []
            filters = []
            for idx, (seg_file, pause_after) in enumerate(segment_paths):
                inputs.extend(["-i", str(seg_file)])
                if idx == 0:
                    filters.append(f"[{idx}:a]adelay=250|250,apad=pad_dur={pause_after}[a{idx}]")
                else:
                    filters.append(f"[{idx}:a]apad=pad_dur={pause_after}[a{idx}]")
            concat_inputs = "".join(f"[a{i}]" for i in range(len(segment_paths)))
            filter_complex = ";".join(filters) + f";{concat_inputs}concat=n={len(segment_paths)}:v=0:a=1[out]"
            subprocess.run(
                ["ffmpeg", "-y", *inputs, "-filter_complex", filter_complex, "-map", "[out]", "-b:a", "96k", str(out_mp3)],
                check=True,
                stdout=subprocess.DEVNULL,
                stderr=subprocess.DEVNULL,
            )
        else:
            # 無 ffmpeg 時直接串接同編碼 MP3 片段
            with out_mp3.open("wb") as fout:
                for seg_file, _ in segment_paths:
                    fout.write(seg_file.read_bytes())

    out_subs.write_text(json.dumps(subtitles, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    return out_mp3, out_subs, round(cursor, 2)


def main():
    parser = argparse.ArgumentParser(description="CodeReel Studio 選配 AI 人聲旁白生成工具")
    parser.add_argument("--script", help="旁白腳本 JSON 檔路徑")
    parser.add_argument("--output-dir", help="目標影片資料夾路徑（例如 videos/003-demo）")
    parser.add_argument("--voice", default="hsiaochen", help="語音代碼（hsiaochen / yunjhe / hsiaoyu 或完整 edge-tts 語音名）")
    parser.add_argument("--rate", default="+0%", help="語速微調（例如 +5% 或 -5%）")
    parser.add_argument("--list-voices", action="store_true", help="列出內建推薦台灣繁體中文語音")
    args = parser.parse_args()

    if args.list_voices:
        print("推薦台灣繁體中文神經語音（edge-tts）：")
        for key, (vid, desc) in TAIWAN_VOICES.items():
            print(f"  - {key:10s} → {vid:24s} ({desc})")
        return

    if not args.script or not args.output_dir:
        parser.error("請指定 --script 與 --output-dir（或使用 --list-voices 查看語音）")

    if importlib.util.find_spec("edge_tts") is None:
        print("尚未安裝 edge-tts。請先執行：pip install edge-tts", file=sys.stderr)
        print("（若目前環境處於無外網受限模式，可改以無旁白模式：純視覺動態＋程式音效＋字幕）", file=sys.stderr)
        raise SystemExit(2)

    voice_id = TAIWAN_VOICES[args.voice][0] if args.voice in TAIWAN_VOICES else args.voice
    script_items = json.loads(Path(args.script).read_text(encoding="utf-8"))
    out_dir = Path(args.output_dir)

    try:
        mp3_path, sub_path, total_sec = asyncio.run(generate_voiceover(script_items, out_dir, voice_id, args.rate))
    except Exception as exc:
        print(f"旁白生成失敗（請確認環境網路可連線微軟 TTS 服務）：{exc}", file=sys.stderr)
        raise SystemExit(1)

    print(f"✅ 旁白生成完成：{mp3_path}")
    print(f"✅ 精準字幕時間碼：{sub_path}")
    print(f"▸ 建議影片總時長（duration）：約 {total_sec + 1.0:.1f} 秒")
    print("▸ 請記得將 meta.json 的 hasVoiceover 設為 true，並把 audio.voiceover 設為 \"audio/voiceover.mp3\"")


if __name__ == "__main__":
    main()
