#!/usr/bin/env python3
"""
CodeReel Studio — AI 人聲旁白與精準字幕／分鏡對拍生成工具（edge-tts 全自動路線）
請先閱讀 docs/VOICEOVER.md 遵守 2 階段對齊規範。

功能：
  1. 讀取 videos/<video-id>/voiceover-script.json（或 --script 指定路徑），支援新版物件格式與舊版陣列格式。
  2. 呼叫微軟神經網路語音（edge-tts）逐句合成，內建重試機制與清楚的上游異常診斷。
  3. 透過 ffmpeg 依絕對時間戳（adelay + amix）零漂移混成單一 audio/voiceover.mp3（無 ffmpeg 時以合法靜音 MP3 幀補償）。
  4. 自動輸出精準對拍的 subtitles.json，並回報各 chapter 建議切點與 meta.json voiceoverMeta 欄位。

常用指令：
  python3 scripts/tts.py --check-env
  python3 scripts/tts.py --list-voices
  python3 scripts/tts.py --video 000-studio-welcome
"""

import argparse
import asyncio
import importlib.util
import json
import math
import shutil
import subprocess
import sys
import tempfile
from pathlib import Path

REPO_ROOT = Path(__file__).resolve().parent.parent

# 內建推薦中文神經語音（key -> (ShortName, 中文顯示標籤)）
VOICES = {
    "hsiaochen": ("zh-TW-HsiaoChenNeural", "台灣女聲・曉臻（自然親切）"),
    "hsiaoyu": ("zh-TW-HsiaoYuNeural", "台灣女聲・曉雨（明快活潑）"),
    "yunjhe": ("zh-TW-YunJheNeural", "台灣男聲・雲哲（沉穩清晰；上游偶發異常時可選 yunyang/yunxi）"),
    "yunyang": ("zh-CN-YunyangNeural", "中文男聲・雲揚（沉穩專業・科普播報）"),
    "yunxi": ("zh-CN-YunxiNeural", "中文男聲・雲希（自然清朗・流暢解說）"),
    "yunjian": ("zh-CN-YunjianNeural", "中文男聲・雲健（沉厚磁性・敘事旁白）"),
}

# MPEG-2 Layer 3 (24kHz, 48kbps, Mono) 單幀靜音（144 bytes = 24ms，與 edge-tts 輸出編碼完全一致）
SILENT_MP3_FRAME_24MS = bytes([0xFF, 0xF3, 0x64, 0xC4]) + bytes(140)


def resolve_voice(voice_input: str):
    """將簡稱或完整 ShortName 解析為 (voice_key, voice_id, voice_label)"""
    key = (voice_input or "hsiaochen").strip()
    if key in VOICES:
        vid, label = VOICES[key]
        return key, vid, label
    for k, (vid, label) in VOICES.items():
        if vid.lower() == key.lower():
            return k, vid, label
    return key, key, key


def make_silence_mp3_bytes(seconds: float) -> bytes:
    """產生指定秒數的合法靜音 MP3 資料（無 ffmpeg 時用於精準補償間隔）"""
    if seconds <= 0:
        return b""
    frames = max(0, int(round(seconds / 0.024)))
    return SILENT_MP3_FRAME_24MS * frames


def probe_mp3_duration_seconds(mp3_path: Path) -> float:
    """以 ffprobe 精準量測 MP3 秒數；無 ffprobe 時依 edge-tts 固定 48kbps 計算"""
    if shutil.which("ffprobe"):
        cmd = [
            "ffprobe",
            "-v", "error",
            "-show_entries", "format=duration",
            "-of", "default=noprint_wrappers=1:nokey=1",
            str(mp3_path),
        ]
        out = subprocess.check_output(cmd, text=True).strip()
        return float(out)
    return max(0.05, mp3_path.stat().st_size / 6000.0)


def parse_script_payload(raw_data, cli_voice=None, cli_rate=None, cli_pitch=None):
    """解析新版 voiceover-script.json（物件）或舊版純陣列格式"""
    if isinstance(raw_data, list):
        cfg = {
            "voice": cli_voice or "hsiaochen",
            "rate": cli_rate or "+0%",
            "pitch": cli_pitch or "+0Hz",
            "leadIn": 0.25,
            "tailOut": 0.8,
            "segments": raw_data,
        }
    elif isinstance(raw_data, dict):
        segments = raw_data.get("segments")
        if not isinstance(segments, list) or not segments:
            raise ValueError("腳本物件格式必須包含非空的 segments 陣列")
        cfg = {
            "voice": cli_voice or raw_data.get("voice") or "hsiaochen",
            "rate": cli_rate or raw_data.get("rate") or "+0%",
            "pitch": cli_pitch or raw_data.get("pitch") or "+0Hz",
            "leadIn": float(raw_data.get("leadIn", 0.3)),
            "tailOut": float(raw_data.get("tailOut", 0.9)),
            "segments": segments,
        }
    else:
        raise ValueError("腳本 JSON 根節點必須為物件或陣列")

    if cfg["leadIn"] < 0 or cfg["tailOut"] < 0:
        raise ValueError("leadIn 與 tailOut 不得為負數")

    normalized_segments = []
    for idx, item in enumerate(cfg["segments"]):
        if not isinstance(item, dict):
            raise ValueError(f"第 {idx + 1} 個段落必須為 JSON 物件")
        spoken = str(item.get("text", "")).strip()
        if not spoken:
            continue
        display = str(item.get("display") or spoken).strip()
        pause_before = max(0.0, float(item.get("pauseBefore", 0.0)))
        pause_after = max(0.0, float(item.get("pauseAfter", 0.4)))
        seg_voice = item.get("voice") or cfg["voice"]
        seg_rate = item.get("rate") or cfg["rate"]
        seg_pitch = item.get("pitch") or cfg["pitch"]
        chapter = item.get("chapter")
        normalized_segments.append({
            "chapter": str(chapter).strip() if chapter else None,
            "text": spoken,
            "display": display,
            "pauseBefore": pause_before,
            "pauseAfter": pause_after,
            "voice": seg_voice,
            "rate": seg_rate,
            "pitch": seg_pitch,
        })

    if not normalized_segments:
        raise ValueError("腳本中沒有任何有效的口播文字段落")

    cfg["segments"] = normalized_segments
    return cfg


def normalize_tts_input(text: str, voice_id: str) -> tuple[str, bool]:
    """
    針對 zh-CN-* 簡體詞典訓練之神經語音，送出前執行純字形繁轉簡（zh-hans），
    不替換台灣詞彙、不更動字數，可避免繁體分詞碎裂與多音字誤讀（如「門檻」誤讀為門鑑）。
    字幕 display 仍 100% 保留原始繁體中文。
    """
    if not voice_id or not voice_id.lower().startswith("zh-cn-"):
        return text, False
    if importlib.util.find_spec("zhconv") is None:
        return text, False
    import zhconv
    return zhconv.convert(text, "zh-hans"), True


async def synthesize_segment_with_retry(
    text: str,
    voice_id: str,
    rate: str,
    pitch: str,
    out_file: Path,
    max_retries: int = 3,
):
    """逐句呼叫 edge-tts 合成音檔，內建指數退避重試與 zh-CN 純字形繁轉簡"""
    import edge_tts

    tts_text, _ = normalize_tts_input(text, voice_id)
    last_err = None
    for attempt in range(1, max_retries + 1):
        try:
            comm = edge_tts.Communicate(tts_text, voice=voice_id, rate=rate, pitch=pitch)
            await comm.save(str(out_file))
            if out_file.exists() and out_file.stat().st_size > 200:
                return
            last_err = RuntimeError("產出的音檔為空")
        except Exception as exc:
            last_err = exc
        if attempt < max_retries:
            await asyncio.sleep(0.45 * attempt)
    raise RuntimeError(f"語音 {voice_id} 合成失敗（已重試 {max_retries} 次）：{last_err}")


async def check_environment(probe_voices: bool = True):
    """檢查 edge-tts、zhconv、ffmpeg、ffprobe 並實測各推薦語音當下可用性"""
    has_edge_tts = importlib.util.find_spec("edge_tts") is not None
    has_zhconv = importlib.util.find_spec("zhconv") is not None
    ffmpeg_path = shutil.which("ffmpeg")
    ffprobe_path = shutil.which("ffprobe")

    print("CodeReel Studio 人聲配音環境檢測")
    print("=" * 42)
    if has_edge_tts:
        import edge_tts
        ver = getattr(edge_tts, "__version__", "unknown")
        print(f"  ✓ edge-tts : 已安裝 (v{ver})")
    else:
        print("  ✗ edge-tts : 尚未安裝（請執行 pip install edge-tts）")
    print(f"  {'✓' if has_zhconv else '!' } zhconv   : {'已安裝（zh-CN 聲線將自動純字形繁轉簡防破音）' if has_zhconv else '未安裝（建議 pip install zhconv 防 zh-CN 繁體多音字誤讀）'}")
    print(f"  {'✓' if ffmpeg_path else '!' } ffmpeg   : {ffmpeg_path or '未安裝（將使用靜音幀備援拼接）'}")
    print(f"  {'✓' if ffprobe_path else '!' } ffprobe  : {ffprobe_path or '未安裝（將以 48kbps 位元率推算長度）'}")

    if not has_edge_tts:
        return 2

    if probe_voices:
        import edge_tts
        print("\n正在探測推薦中文神經語音即時推論狀態...")
        probe_text = "歡迎來到動態影片工作室，系統音訊測試正常。"

        async def probe_one(key, vid, label):
            try:
                audio_len = 0
                async for msg in edge_tts.Communicate(probe_text, voice=vid).stream():
                    if msg["type"] == "audio":
                        audio_len += len(msg["data"])
                return key, vid, label, audio_len > 0, f"{audio_len} bytes"
            except Exception as exc:
                return key, vid, label, False, type(exc).__name__

        results = await asyncio.gather(*(probe_one(k, v, l) for k, (v, l) in VOICES.items()))
        ok_count = 0
        for key, vid, label, ok, detail in results:
            mark = "✓" if ok else "✗"
            if ok:
                ok_count += 1
            print(f"  {mark} {key:10s} ({vid:24s}) [{detail}] — {label}")
        if ok_count == 0:
            print("\n✗ 目前無法自微軟 TTS 取得音訊，請檢查網路連線。", file=sys.stderr)
            return 1
    return 0


def build_chapter_timeline(timed_segments, suggested_duration: float):
    """依據段落 chapter 標記計算建議分鏡起訖秒數（切點落在跨鏡停頓正中央）"""
    groups = []
    for seg in timed_segments:
        ch = seg.get("chapter")
        if not ch:
            continue
        if groups and groups[-1]["id"] == ch:
            groups[-1]["last_end"] = seg["end"]
            groups[-1]["last_pause_after"] = seg["pauseAfter"]
            groups[-1]["segments"].append(seg)
        else:
            groups.append({
                "id": ch,
                "first_start": seg["start"],
                "last_end": seg["end"],
                "last_pause_after": seg["pauseAfter"],
                "segments": [seg],
            })

    if not groups:
        return []

    chapters = []
    for idx, grp in enumerate(groups):
        if idx == 0:
            ch_start = 0.0
        else:
            prev = groups[idx - 1]
            # 切點落在前章尾句結束與本章首句開始之間的自然換氣處
            gap = max(0.0, grp["first_start"] - prev["last_end"])
            ch_start = round(prev["last_end"] + gap * 0.5, 2)

        if idx < len(groups) - 1:
            nxt = groups[idx + 1]
            gap_next = max(0.0, nxt["first_start"] - grp["last_end"])
            ch_end = round(grp["last_end"] + gap_next * 0.5, 2)
        else:
            ch_end = suggested_duration

        chapters.append({
            "id": grp["id"],
            "start": ch_start,
            "end": ch_end,
            "speechStart": round(grp["first_start"], 2),
            "speechEnd": round(grp["last_end"], 2),
        })
    return chapters


async def generate_voiceover(cfg: dict, output_dir: Path, normalize: bool = True):
    audio_dir = output_dir / "audio"
    audio_dir.mkdir(parents=True, exist_ok=True)
    out_mp3 = audio_dir / "voiceover.mp3"
    out_subs = output_dir / "subtitles.json"

    subtitles = []
    timed_segments = []
    cursor = cfg["leadIn"]

    with tempfile.TemporaryDirectory() as tmp:
        tmp_path = Path(tmp)
        for idx, seg in enumerate(cfg["segments"]):
            _, voice_id, _ = resolve_voice(seg["voice"])
            seg_file = tmp_path / f"seg_{idx:03d}.mp3"

            await synthesize_segment_with_retry(
                text=seg["text"],
                voice_id=voice_id,
                rate=seg["rate"],
                pitch=seg["pitch"],
                out_file=seg_file,
            )
            dur = probe_mp3_duration_seconds(seg_file)
            cursor += seg["pauseBefore"]
            start_t = cursor
            end_t = start_t + dur

            subtitles.append({
                "start": round(start_t, 2),
                "end": round(end_t, 2),
                "text": seg["display"],
            })
            timed_segments.append({
                "file": seg_file,
                "chapter": seg["chapter"],
                "start": start_t,
                "end": end_t,
                "duration": dur,
                "pauseBefore": seg["pauseBefore"],
                "pauseAfter": seg["pauseAfter"],
            })
            cursor = end_t + seg["pauseAfter"]

        last_speech_end = timed_segments[-1]["end"]
        raw_total = max(cursor, last_speech_end + cfg["tailOut"])
        suggested_duration = round(math.ceil(raw_total * 2.0) / 2.0, 1)

        if shutil.which("ffmpeg"):
            # 以絕對時間戳（adelay + amix）零累積漂移混成單一無縫 MP3
            inputs = []
            filters = []
            for idx, seg in enumerate(timed_segments):
                inputs.extend(["-i", str(seg["file"])])
                delay_ms = max(0, int(round(seg["start"] * 1000)))
                fade_out_st = max(0.0, seg["duration"] - 0.012)
                chain = (
                    f"[{idx}:a]"
                    f"aformat=sample_rates=44100:channel_layouts=stereo,"
                    f"afade=t=in:st=0:d=0.008,"
                    f"afade=t=out:st={fade_out_st:.4f}:d=0.012,"
                    f"adelay={delay_ms}|{delay_ms}"
                    f"[a{idx}]"
                )
                filters.append(chain)

            if len(timed_segments) > 1:
                mix_in = "".join(f"[a{i}]" for i in range(len(timed_segments)))
                mix_chain = f"{mix_in}amix=inputs={len(timed_segments)}:duration=longest:normalize=0:dropout_transition=0[mixed]"
                last_label = "[mixed]"
                filters.append(mix_chain)
            else:
                last_label = "[a0]"

            post_steps = []
            if normalize:
                post_steps.append("volume=1.12")
                post_steps.append("alimiter=limit=0.95:attack=5:release=50")
            # 補齊尾端靜音至 last_speech_end + tailOut，方便播放器尾段平順收束
            target_audio_len = round(last_speech_end + cfg["tailOut"], 3)
            post_steps.append(f"apad=whole_dur={target_audio_len:.3f}")
            post_steps.append(f"atrim=end={target_audio_len:.3f}")
            filters.append(f"{last_label}{','.join(post_steps)}[out]")

            subprocess.run(
                [
                    "ffmpeg", "-y",
                    *inputs,
                    "-filter_complex", ";".join(filters),
                    "-map", "[out]",
                    "-c:a", "libmp3lame",
                    "-b:a", "96k",
                    str(out_mp3),
                ],
                check=True,
                stdout=subprocess.DEVNULL,
                stderr=subprocess.DEVNULL,
            )
        else:
            # 無 ffmpeg 時以合法 24kHz/48kbps 靜音 MP3 幀精準補齊片頭與句間停頓
            with out_mp3.open("wb") as fout:
                written_sec = 0.0
                for seg in timed_segments:
                    gap = max(0.0, seg["start"] - written_sec)
                    if gap > 0:
                        fout.write(make_silence_mp3_bytes(gap))
                        written_sec += gap
                    fout.write(seg["file"].read_bytes())
                    written_sec += seg["duration"]
                if cfg["tailOut"] > 0:
                    fout.write(make_silence_mp3_bytes(cfg["tailOut"]))

    out_subs.write_text(json.dumps(subtitles, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    actual_mp3_dur = probe_mp3_duration_seconds(out_mp3)
    chapters = build_chapter_timeline(timed_segments, suggested_duration)
    return {
        "mp3_path": out_mp3,
        "sub_path": out_subs,
        "actual_mp3_duration": round(actual_mp3_dur, 2),
        "speech_end": round(last_speech_end, 2),
        "suggested_duration": suggested_duration,
        "chapters": chapters,
        "subtitles": subtitles,
    }


def main():
    parser = argparse.ArgumentParser(description="CodeReel Studio AI 人聲旁白生成與精準對拍工具")
    parser.add_argument("--video", help="目標影片 ID（自動讀取 videos/<id>/voiceover-script.json 並輸出至該資料夾）")
    parser.add_argument("--script", help="自訂旁白腳本 JSON 檔路徑")
    parser.add_argument("--output-dir", help="目標影片資料夾路徑（例如 videos/000-studio-welcome）")
    parser.add_argument("--voice", help="覆寫預設語音代碼（如 hsiaochen / hsiaoyu / yunjhe / yunyang / yunxi / yunjian 或完整名稱）")
    parser.add_argument("--rate", help="覆寫預設語速（例如 +5% 或 -5%）")
    parser.add_argument("--pitch", help="覆寫預設音高（例如 +0Hz 或 -2Hz）")
    parser.add_argument("--no-normalize", action="store_true", help="停用柔和增益與限幅處理")
    parser.add_argument("--dry-run", action="store_true", help="僅解析與驗證腳本格式，不實際呼叫 TTS")
    parser.add_argument("--list-voices", action="store_true", help="列出內建推薦中文神經語音")
    parser.add_argument("--check-env", action="store_true", help="檢查 edge-tts / ffmpeg 環境並探測各語音即時可用性")
    args = parser.parse_args()

    if args.list_voices:
        print("內建推薦中文神經語音（edge-tts）：")
        for key, (vid, desc) in VOICES.items():
            print(f"  - {key:10s} → {vid:24s} ({desc})")
        return

    if args.check_env:
        code = asyncio.run(check_environment(probe_voices=True))
        raise SystemExit(code)

    script_path = Path(args.script) if args.script else None
    out_dir = Path(args.output_dir) if args.output_dir else None

    if args.video:
        video_dir = REPO_ROOT / "videos" / args.video
        if out_dir is None:
            out_dir = video_dir
        if script_path is None:
            script_path = video_dir / "voiceover-script.json"

    if not script_path or not out_dir:
        parser.error("請指定 --video <video-id>，或同時提供 --script 與 --output-dir（亦可用 --list-voices / --check-env）")

    if not script_path.exists():
        print(f"找不到旁白腳本檔案：{script_path}", file=sys.stderr)
        raise SystemExit(2)

    raw_data = json.loads(script_path.read_text(encoding="utf-8"))
    cfg = parse_script_payload(raw_data, cli_voice=args.voice, cli_rate=args.rate, cli_pitch=args.pitch)
    voice_key, voice_id, voice_label = resolve_voice(cfg["voice"])

    if args.dry_run:
        print(f"✓ 腳本格式驗證通過：{script_path}")
        print(f"  預設語音：{voice_key} ({voice_id}) · 語速 {cfg['rate']} · 音高 {cfg['pitch']}")
        print(f"  片頭留白：{cfg['leadIn']}s · 片尾留白：{cfg['tailOut']}s · 共 {len(cfg['segments'])} 句")
        return

    if importlib.util.find_spec("edge_tts") is None:
        print("尚未安裝 edge-tts。請先執行：pip install edge-tts", file=sys.stderr)
        raise SystemExit(2)

    try:
        res = asyncio.run(generate_voiceover(cfg, out_dir, normalize=not args.no_normalize))
    except Exception as exc:
        print(f"\n✗ 旁白生成失敗：{exc}", file=sys.stderr)
        print("提示：可先執行 `python3 scripts/tts.py --check-env` 檢查各語音當下於微軟端點的可用狀態。", file=sys.stderr)
        raise SystemExit(1)

    if voice_id.lower().startswith("zh-cn-"):
        if importlib.util.find_spec("zhconv") is not None:
            print("▸ zh-CN 防破音：已自動套用純字形繁轉簡送入 TTS（字幕仍維持 100% 台灣繁體）")
        else:
            print("! 提示：未安裝 zhconv，zh-CN 聲線朗讀繁體多音字可能有誤讀風險（建議執行 bash scripts/setup_voiceover.sh）")
    print(f"✅ 旁白音檔已生成：{res['mp3_path']}（真實長度 {res['actual_mp3_duration']:.2f}s，最後一句結束於 {res['speech_end']:.2f}s）")
    print(f"✅ 精準字幕時間碼：{res['sub_path']}（共 {len(res['subtitles'])} 句）")
    print(f"▸ 建議影片總時長（duration）：{res['suggested_duration']} 秒")

    if res["chapters"]:
        print("\n▸ 建議對拍分鏡切點（video.js chapters）：")
        for ch in res["chapters"]:
            print(
                f"  - {ch['id']:12s}: start={ch['start']:5.2f}s, end={ch['end']:5.2f}s "
                f"(口播 {ch['speechStart']:.2f}s ~ {ch['speechEnd']:.2f}s)"
            )

    voiceover_meta = {
        "engine": "edge-tts",
        "voice": voice_id,
        "voiceKey": voice_key,
        "voiceLabel": voice_label,
        "rate": cfg["rate"],
        "script": script_path.name,
    }
    print("\n▸ 建議寫入 meta.json 的 audio.voiceoverMeta：")
    print(json.dumps(voiceover_meta, ensure_ascii=False, indent=2))


if __name__ == "__main__":
    main()
