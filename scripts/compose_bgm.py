#!/usr/bin/env python3
"""
CodeReel Studio — 固定旋律 BGM 離線作曲渲染與共用曲庫管理工具
支援：
  1. 宣告式多聲部樂譜（library/bgm/scores/<id>.json）→ 離線雙引擎渲染：
     - engine: "sf2"   使用 FluidSynth + General MIDI SoundFont 渲染真實樂器（鋼琴、弦樂、木吉他、馬林巴、電鋼琴、定音鼓、鼓組）
     - engine: "synth" 使用 Python NumPy 渲染現代溫暖類比 Pad、Sub Bass 與 Lo-Fi 輕打擊
  2. 無縫循環尾音折回（雙倍循環渲染取第 2 遍 [L, 2L)），確保混響尾音與延音在接縫處 100% 連續不斷裂。
  3. 專業母帶處理：次低頻清理、中頻人聲避讓微凹（2.2kHz）、柔和立體聲空間感、響度正規化（目標約 -16 dBFS RMS / 柔限上限 -1.5 dBFS）。
  4. 外部音檔入庫（--import-upload）：從根目錄 upload/ 匯入外部音樂標準化轉為曲庫 .mp3 並自動清除 upload/ 原檔。
  5. 自動維護 library/bgm/manifest.json 全站 BGM 曲庫索引。

用法：
  python3 scripts/compose_bgm.py --check-env
  python3 scripts/compose_bgm.py --score library/bgm/scores/maritime-chronicle.json
  python3 scripts/compose_bgm.py --all
  python3 scripts/compose_bgm.py --import-upload my-song.wav --id custom-theme --title "自訂主題曲" --mood "電影敘事"
"""

import argparse
import datetime
import json
import math
import re
import shutil
import subprocess
import sys
import tempfile
import wave
from pathlib import Path

REPO_ROOT = Path(__file__).resolve().parent.parent
BGM_DIR = REPO_ROOT / "library" / "bgm"
SCORES_DIR = BGM_DIR / "scores"
TRACKS_DIR = BGM_DIR / "tracks"
MANIFEST_PATH = BGM_DIR / "manifest.json"
UPLOAD_DIR = REPO_ROOT / "upload"

SAMPLE_RATE = 44100
TICKS_PER_BEAT = 480

SF2_CANDIDATES = [
    "/usr/share/sounds/sf2/FluidR3_GM.sf2",
    "/usr/share/sounds/sf2/default-GM.sf2",
    "/usr/share/soundfonts/FluidR3_GM.sf2",
    "/usr/share/sounds/sf2/TimGM6mb.sf2",
]

NOTE_BASE = {
    "C": 0, "D": 2, "E": 4, "F": 5, "G": 7, "A": 9, "B": 11,
}


def find_soundfont() -> Path | None:
    for candidate in SF2_CANDIDATES:
        p = Path(candidate)
        if p.exists():
            return p
    return None


def check_env():
    sf2 = find_soundfont()
    has_fs = bool(shutil.which("fluidsynth"))
    has_ff = bool(shutil.which("ffmpeg"))
    try:
        import numpy  # noqa: F401
        has_np = True
    except ImportError:
        has_np = False
    try:
        import mido  # noqa: F401
        has_mido = True
    except ImportError:
        has_mido = False

    print("CodeReel BGM 離線作曲環境狀態：")
    print(f"  - fluidsynth : {'✓ ' + shutil.which('fluidsynth') if has_fs else '✗ 未安裝'}")
    print(f"  - SoundFont  : {'✓ ' + str(sf2) if sf2 else '✗ 未找到 .sf2'}")
    print(f"  - ffmpeg     : {'✓ ' + shutil.which('ffmpeg') if has_ff else '✗ 未安裝'}")
    print(f"  - numpy      : {'✓ 已安裝' if has_np else '✗ 未安裝'}")
    print(f"  - mido       : {'✓ 已安裝' if has_mido else '✗ 未安裝'}")

    if not (has_fs and sf2 and has_ff and has_np and has_mido):
        print("\n提示：執行 bash scripts/setup_bgm.sh 即可一鍵補裝缺少的套件。")
        return False
    print("\n✅ BGM 雙引擎合成環境已完全就緒！")
    return True


def note_to_midi(token) -> int:
    if isinstance(token, (int, float)):
        return max(0, min(127, int(round(token))))
    s = str(token).strip()
    m = re.match(r"^([A-Ga-g])([#b]?)(-?\d+)$", s)
    if not m:
        raise ValueError(f"無法解析音符名稱：{token}")
    letter = m.group(1).upper()
    acc = m.group(2)
    octave = int(m.group(3))
    semi = NOTE_BASE[letter] + (1 if acc == "#" else -1 if acc == "b" else 0)
    midi = (octave + 1) * 12 + semi
    return max(0, min(127, midi))


def midi_to_freq(midi: int) -> float:
    return 440.0 * (2.0 ** ((midi - 69) / 12.0))


def expand_note_events(track_cfg: dict, total_beats: float):
    """將軌道的 notes（支援單音或和弦陣列、repeat）展開成標準事件列表"""
    raw_notes = track_cfg.get("notes", [])
    pattern_len = track_cfg.get("patternBeats")
    events = []

    def add_list(note_list, beat_offset=0.0):
        for item in note_list:
            if isinstance(item, dict):
                start = float(item["beat"]) + beat_offset
                dur = float(item.get("dur", 1.0))
                pitch = item["note"]
                vel = int(item.get("vel", track_cfg.get("defaultVel", 80)))
            else:
                start = float(item[0]) + beat_offset
                dur = float(item[1])
                pitch = item[2]
                vel = int(item[3]) if len(item) > 3 else int(track_cfg.get("defaultVel", 80))

            if start >= total_beats - 1e-6:
                continue
            pitches = pitch if isinstance(pitch, list) else [pitch]
            for p in pitches:
                events.append((start, max(0.05, dur), note_to_midi(p), max(1, min(127, vel))))

    if pattern_len and float(pattern_len) > 0:
        step = float(pattern_len)
        offset = 0.0
        while offset < total_beats - 1e-6:
            add_list(raw_notes, offset)
            offset += step
    else:
        add_list(raw_notes, 0.0)

    return events


def render_sf2_tracks(score: dict, total_beats: float, loop_seconds: float, sf2_path: Path):
    """將全部 engine=sf2 軌道編寫為雙倍長度 MIDI，透過 FluidSynth 算圖並擷取第 2 遍達無縫循環"""
    import mido
    import numpy as np

    sf2_tracks = [t for t in score.get("tracks", []) if t.get("engine", "sf2") == "sf2"]
    if not sf2_tracks:
        return np.zeros((int(round(loop_seconds * SAMPLE_RATE)), 2), dtype=np.float64)

    bpm = float(score.get("bpm", 100))
    tempo = mido.bpm2tempo(bpm)
    mid = mido.MidiFile(ticks_per_beat=TICKS_PER_BEAT)

    # Track 0: tempo & time signature
    meta_tr = mido.MidiTrack()
    meta_tr.append(mido.MetaMessage("set_tempo", tempo=tempo, time=0))
    beats_per_bar = int(score.get("beatsPerBar", 4))
    meta_tr.append(mido.MetaMessage("time_signature", numerator=beats_per_bar, denominator=4, time=0))
    mid.tracks.append(meta_tr)

    # 依序分配 MIDI channel（跳過 9，除非該軌明確指定 channel 9 鼓組）
    used_channels = set()
    next_ch = 0

    for t_cfg in sf2_tracks:
        if "channel" in t_cfg:
            ch = int(t_cfg["channel"])
        else:
            while next_ch == 9 or next_ch in used_channels:
                next_ch += 1
            ch = next_ch
            next_ch += 1
        used_channels.add(ch)

        tr = mido.MidiTrack()
        mid.tracks.append(tr)

        program = int(t_cfg.get("program", 0))
        pan = max(0, min(127, int(t_cfg.get("pan", 64))))
        volume = max(0, min(127, int(round(float(t_cfg.get("gain", 0.85)) * 100))))
        reverb = max(0, min(127, int(t_cfg.get("reverbSend", 42))))
        chorus = max(0, min(127, int(t_cfg.get("chorusSend", 18))))

        if ch != 9:
            tr.append(mido.Message("program_change", channel=ch, program=program, time=0))
        tr.append(mido.Message("control_change", channel=ch, control=7, value=volume, time=0))
        tr.append(mido.Message("control_change", channel=ch, control=10, value=pan, time=0))
        tr.append(mido.Message("control_change", channel=ch, control=91, value=reverb, time=0))
        tr.append(mido.Message("control_change", channel=ch, control=93, value=chorus, time=0))

        # 雙遍鋪排：第 1 遍 [0, L) ＋ 第 2 遍 [L, 2L) ＋ 第 3 遍微預留 2 拍防結尾截斷
        base_events = expand_note_events(t_cfg, total_beats)
        midi_msgs = []
        sustain_pedal = bool(t_cfg.get("sustainBars", False))

        for pass_idx in (0, 1):
            pass_offset = pass_idx * total_beats
            for start_b, dur_b, note_num, vel in base_events:
                on_tick = int(round((start_b + pass_offset) * TICKS_PER_BEAT))
                off_tick = int(round((start_b + dur_b + pass_offset) * TICKS_PER_BEAT))
                off_tick = max(on_tick + 12, off_tick)
                midi_msgs.append((on_tick, 2, mido.Message("note_on", channel=ch, note=note_num, velocity=vel, time=0)))
                midi_msgs.append((off_tick, 1, mido.Message("note_off", channel=ch, note=note_num, velocity=0, time=0)))

            if sustain_pedal and ch != 9:
                bar_step = float(t_cfg.get("sustainStepBeats", beats_per_bar))
                b = 0.0
                while b < total_beats - 1e-4:
                    t_down = int(round((b + pass_offset) * TICKS_PER_BEAT)) + 4
                    t_up = int(round((min(total_beats, b + bar_step) + pass_offset) * TICKS_PER_BEAT)) - 12
                    if t_up > t_down:
                        midi_msgs.append((t_down, 0, mido.Message("control_change", channel=ch, control=64, value=110, time=0)))
                        midi_msgs.append((t_up, 0, mido.Message("control_change", channel=ch, control=64, value=0, time=0)))
                    b += bar_step

        # 尾端補靜音延時確保 fluidsynth 渲染完整 2L + 2 秒
        end_tick = int(round((total_beats * 2.0 + 4.0) * TICKS_PER_BEAT))
        midi_msgs.append((end_tick, 3, mido.MetaMessage("end_of_track", time=0)))

        midi_msgs.sort(key=lambda item: (item[0], item[1]))
        prev_tick = 0
        for tick, _order, msg in midi_msgs:
            delta = max(0, tick - prev_tick)
            tr.append(msg.copy(time=delta))
            prev_tick = tick

    with tempfile.TemporaryDirectory(prefix="codereel-bgm-") as tmp:
        tmp_dir = Path(tmp)
        midi_path = tmp_dir / "score.mid"
        wav_path = tmp_dir / "raw.wav"
        mid.save(str(midi_path))

        cmd = [
            "fluidsynth",
            "-ni",
            "-F", str(wav_path),
            "-r", str(SAMPLE_RATE),
            "-g", str(float(score.get("sf2Gain", 0.52))),
            "-R", "1",
            "-C", "1",
            str(sf2_path),
            str(midi_path),
        ]
        res = subprocess.run(cmd, capture_output=True, text=True)
        if res.returncode != 0 or not wav_path.exists():
            raise RuntimeError(f"FluidSynth 渲染失敗：{res.stderr}")

        with wave.open(str(wav_path), "rb") as wf:
            n_ch = wf.getnchannels()
            n_frames = wf.getnframes()
            raw = wf.readframes(n_frames)
            pcm = np.frombuffer(raw, dtype=np.int16).astype(np.float64) / 32768.0
            if n_ch == 2:
                stereo = pcm.reshape(-1, 2)
            else:
                stereo = np.column_stack([pcm, pcm])

    loop_samples = int(round(loop_seconds * SAMPLE_RATE))
    # 精準擷取第 2 遍區間 [loop_samples, 2 * loop_samples)，完整繼承第 1 遍尾音！
    start_idx = loop_samples
    end_idx = loop_samples * 2
    if len(stereo) < end_idx:
        pad = np.zeros((end_idx - len(stereo), 2), dtype=np.float64)
        stereo = np.vstack([stereo, pad])
    return stereo[start_idx:end_idx].copy()


def _one_pole_lowpass(x, cutoff_hz: float):
    import numpy as np
    rc = 1.0 / (2.0 * math.pi * max(20.0, cutoff_hz))
    dt = 1.0 / SAMPLE_RATE
    alpha = dt / (rc + dt)
    out = np.empty_like(x)
    y = 0.0
    for i in range(len(x)):
        y += alpha * (x[i] - y)
        out[i] = y
    return out


def render_synth_tracks(score: dict, total_beats: float, loop_seconds: float):
    """以 NumPy 合成現代溫暖 Pad / Sub Bass / 輕巧 Lo-Fi 節奏，採雙遍擷取第 2 遍無縫循環"""
    import numpy as np

    synth_tracks = [t for t in score.get("tracks", []) if t.get("engine") == "synth"]
    loop_samples = int(round(loop_seconds * SAMPLE_RATE))
    if not synth_tracks:
        return np.zeros((loop_samples, 2), dtype=np.float64)

    bpm = float(score.get("bpm", 100))
    sec_per_beat = 60.0 / bpm
    total_buf_samples = loop_samples * 2 + SAMPLE_RATE * 2
    buf = np.zeros((total_buf_samples, 2), dtype=np.float64)
    rng = np.random.default_rng(abs(hash(score.get("id", "codereel"))) % (2**32))

    for t_cfg in synth_tracks:
        voice = t_cfg.get("voice", "warm-pad")
        gain = float(t_cfg.get("gain", 0.25))
        pan_val = (max(0, min(127, int(t_cfg.get("pan", 64)))) / 127.0)
        pan_l = math.cos(pan_val * math.pi * 0.5)
        pan_r = math.sin(pan_val * math.pi * 0.5)
        events = expand_note_events(t_cfg, total_beats)

        for pass_idx in (0, 1):
            pass_offset_beats = pass_idx * total_beats
            for start_b, dur_b, note_num, vel in events:
                vel_scale = (vel / 127.0) * gain
                t0 = (start_b + pass_offset_beats) * sec_per_beat
                s0 = int(round(t0 * SAMPLE_RATE))
                dur_s = max(0.04, dur_b * sec_per_beat)

                if voice == "warm-pad":
                    rel_s = 0.65
                    n_s = int(round((dur_s + rel_s) * SAMPLE_RATE))
                    if s0 + n_s > total_buf_samples:
                        n_s = total_buf_samples - s0
                    if n_s <= 0:
                        continue
                    t = np.arange(n_s, dtype=np.float64) / SAMPLE_RATE
                    f0 = midi_to_freq(note_num)
                    # 三層微失諧溫暖鋸齒/三角疊加＋慢速呼吸濾波
                    w_l = (
                        0.55 * np.sin(2.0 * np.pi * f0 * t)
                        + 0.25 * np.sin(2.0 * np.pi * (f0 * 1.003) * t + 0.4)
                        + 0.14 * np.sin(2.0 * np.pi * (f0 * 2.0) * t)
                        + 0.06 * np.sin(2.0 * np.pi * (f0 * 3.0) * t)
                    )
                    w_r = (
                        0.55 * np.sin(2.0 * np.pi * (f0 * 0.997) * t + 0.9)
                        + 0.25 * np.sin(2.0 * np.pi * f0 * t)
                        + 0.14 * np.sin(2.0 * np.pi * (f0 * 2.002) * t + 0.3)
                        + 0.06 * np.sin(2.0 * np.pi * (f0 * 3.0) * t)
                    )
                    atk = min(0.45, dur_s * 0.35)
                    env = np.ones(n_s, dtype=np.float64)
                    atk_n = max(1, int(atk * SAMPLE_RATE))
                    rel_n = max(1, int(rel_s * SAMPLE_RATE))
                    env[:atk_n] = np.linspace(0.0, 1.0, atk_n) ** 1.3
                    if rel_n < n_s:
                        env[-rel_n:] = np.linspace(1.0, 0.0, rel_n) ** 1.8
                    lfo = 0.88 + 0.12 * np.sin(2.0 * np.pi * 0.35 * t)
                    buf[s0:s0 + n_s, 0] += w_l * env * lfo * vel_scale * pan_l
                    buf[s0:s0 + n_s, 1] += w_r * env * lfo * vel_scale * pan_r

                elif voice == "sub-bass":
                    rel_s = 0.12
                    n_s = int(round((dur_s + rel_s) * SAMPLE_RATE))
                    if s0 + n_s > total_buf_samples:
                        n_s = total_buf_samples - s0
                    if n_s <= 0:
                        continue
                    t = np.arange(n_s, dtype=np.float64) / SAMPLE_RATE
                    f0 = midi_to_freq(note_num)
                    wave_sig = 0.82 * np.sin(2.0 * np.pi * f0 * t) + 0.18 * np.sin(2.0 * np.pi * (f0 * 2.0) * t)
                    atk_n = max(1, int(0.015 * SAMPLE_RATE))
                    rel_n = max(1, int(rel_s * SAMPLE_RATE))
                    env = np.ones(n_s, dtype=np.float64)
                    env[:atk_n] = np.linspace(0.0, 1.0, atk_n)
                    if rel_n < n_s:
                        env[-rel_n:] = np.linspace(1.0, 0.0, rel_n) ** 1.5
                    mono = wave_sig * env * vel_scale
                    buf[s0:s0 + n_s, 0] += mono * pan_l
                    buf[s0:s0 + n_s, 1] += mono * pan_r

                elif voice == "glass-pluck":
                    n_s = int(round(min(1.6, dur_s + 0.55) * SAMPLE_RATE))
                    if s0 + n_s > total_buf_samples:
                        n_s = total_buf_samples - s0
                    if n_s <= 0:
                        continue
                    t = np.arange(n_s, dtype=np.float64) / SAMPLE_RATE
                    f0 = midi_to_freq(note_num)
                    # FM 柔和鐘琴撥弦
                    mod = 0.85 * np.exp(-t * 7.5) * np.sin(2.0 * np.pi * (f0 * 2.0) * t)
                    sig = np.sin(2.0 * np.pi * f0 * t + mod) + 0.18 * np.sin(2.0 * np.pi * (f0 * 3.0) * t) * np.exp(-t * 11.0)
                    env = (1.0 - np.exp(-t * 140.0)) * np.exp(-t * 3.6)
                    mono = sig * env * vel_scale
                    buf[s0:s0 + n_s, 0] += mono * pan_l
                    buf[s0:s0 + n_s, 1] += mono * pan_r

                elif voice == "soft-perc":
                    # 以 MIDI 音號分派柔和 Lo-Fi / 現代打擊：36=暖底鼓, 38=柔和木邊擊, 42=輕柔刷鈸/沙鈴
                    if note_num == 36:
                        n_s = int(round(0.24 * SAMPLE_RATE))
                        if s0 + n_s > total_buf_samples:
                            continue
                        t = np.arange(n_s, dtype=np.float64) / SAMPLE_RATE
                        f_inst = 46.0 + 78.0 * np.exp(-t * 28.0)
                        phase = 2.0 * np.pi * np.cumsum(f_inst) / SAMPLE_RATE
                        env = (1.0 - np.exp(-t * 260.0)) * np.exp(-t * 13.0)
                        mono = np.sin(phase) * env * vel_scale * 1.1
                        buf[s0:s0 + n_s, 0] += mono * 0.72
                        buf[s0:s0 + n_s, 1] += mono * 0.72
                    elif note_num == 38:
                        n_s = int(round(0.14 * SAMPLE_RATE))
                        if s0 + n_s > total_buf_samples:
                            continue
                        t = np.arange(n_s, dtype=np.float64) / SAMPLE_RATE
                        noise = _one_pole_lowpass(rng.standard_normal(n_s), 2600.0)
                        body = np.sin(2.0 * np.pi * 195.0 * t) * np.exp(-t * 35.0)
                        env = (1.0 - np.exp(-t * 320.0)) * np.exp(-t * 24.0)
                        mono = (0.52 * body + 0.48 * noise * env) * vel_scale * 0.85
                        buf[s0:s0 + n_s, 0] += mono * pan_l
                        buf[s0:s0 + n_s, 1] += mono * pan_r
                    else:
                        n_s = int(round(0.08 * SAMPLE_RATE))
                        if s0 + n_s > total_buf_samples:
                            continue
                        t = np.arange(n_s, dtype=np.float64) / SAMPLE_RATE
                        raw_n = rng.standard_normal(n_s)
                        # 簡單高通去除低頻泥濘
                        hp = raw_n - _one_pole_lowpass(raw_n, 4800.0)
                        env = (1.0 - np.exp(-t * 240.0)) * np.exp(-t * 42.0)
                        mono = hp * env * vel_scale * 0.36
                        buf[s0:s0 + n_s, 0] += mono * pan_l
                        buf[s0:s0 + n_s, 1] += mono * pan_r

                elif voice == "pulse-bass":
                    # 電影競速推進型類比貝斯脈動（動態低通諧波衰減，呈現引擎轉速推進感）
                    rel_s = 0.09
                    n_s = int(round((dur_s + rel_s) * SAMPLE_RATE))
                    if s0 + n_s > total_buf_samples:
                        n_s = total_buf_samples - s0
                    if n_s <= 0:
                        continue
                    t = np.arange(n_s, dtype=np.float64) / SAMPLE_RATE
                    f0 = midi_to_freq(note_num)
                    # 基頻渾厚正弦＋前 6 階隨時間快衰之鋸齒諧波（模擬類比濾波包絡）
                    sig_l = 0.56 * np.sin(2.0 * np.pi * f0 * t)
                    sig_r = 0.56 * np.sin(2.0 * np.pi * (f0 * 1.0015) * t + 0.15)
                    for k, amp in ((2, 0.24), (3, 0.15), (4, 0.09), (5, 0.055), (6, 0.032)):
                        if f0 * k < 3200.0:
                            filt_env = np.exp(-t * (4.5 + k * 4.2))
                            sig_l += amp * filt_env * np.sin(2.0 * np.pi * (f0 * k) * t)
                            sig_r += amp * filt_env * np.sin(2.0 * np.pi * (f0 * k * 0.9988) * t + 0.2 * k)
                    atk_n = max(1, int(0.006 * SAMPLE_RATE))
                    rel_n = max(1, int(rel_s * SAMPLE_RATE))
                    env = np.ones(n_s, dtype=np.float64)
                    env[:atk_n] = np.linspace(0.0, 1.0, atk_n)
                    if rel_n < n_s:
                        env[-rel_n:] = np.linspace(1.0, 0.0, rel_n) ** 1.7
                    # 輕微飽和讓低頻在手機喇叭依然有穿透力
                    out_l = np.tanh(sig_l * 1.25) * env * vel_scale
                    out_r = np.tanh(sig_r * 1.25) * env * vel_scale
                    buf[s0:s0 + n_s, 0] += out_l * pan_l
                    buf[s0:s0 + n_s, 1] += out_r * pan_r

                elif voice == "brass-pad":
                    # 暗黑史詩寬銀幕類比銅管長音（銜接真實法國號與弦樂群的空間厚度）
                    rel_s = 0.75
                    n_s = int(round((dur_s + rel_s) * SAMPLE_RATE))
                    if s0 + n_s > total_buf_samples:
                        n_s = total_buf_samples - s0
                    if n_s <= 0:
                        continue
                    t = np.arange(n_s, dtype=np.float64) / SAMPLE_RATE
                    f0 = midi_to_freq(note_num)
                    swell = 0.45 + 0.55 * (1.0 - np.exp(-t * 2.2))
                    w_l = (
                        0.48 * np.sin(2.0 * np.pi * f0 * t)
                        + 0.24 * swell * np.sin(2.0 * np.pi * (f0 * 2.0 * 1.003) * t + 0.3)
                        + 0.14 * swell * np.sin(2.0 * np.pi * (f0 * 3.0) * t + 0.7)
                        + 0.07 * swell * np.sin(2.0 * np.pi * (f0 * 4.0 * 0.998) * t)
                    )
                    w_r = (
                        0.48 * np.sin(2.0 * np.pi * (f0 * 0.9965) * t + 0.6)
                        + 0.24 * swell * np.sin(2.0 * np.pi * (f0 * 2.0) * t + 0.1)
                        + 0.14 * swell * np.sin(2.0 * np.pi * (f0 * 3.0 * 1.002) * t + 0.4)
                        + 0.07 * swell * np.sin(2.0 * np.pi * (f0 * 4.0) * t + 0.9)
                    )
                    atk = min(0.55, dur_s * 0.38)
                    atk_n = max(1, int(atk * SAMPLE_RATE))
                    rel_n = max(1, int(rel_s * SAMPLE_RATE))
                    env = np.ones(n_s, dtype=np.float64)
                    env[:atk_n] = np.linspace(0.0, 1.0, atk_n) ** 1.4
                    if rel_n < n_s:
                        env[-rel_n:] = np.linspace(1.0, 0.0, rel_n) ** 1.8
                    buf[s0:s0 + n_s, 0] += w_l * env * vel_scale * pan_l
                    buf[s0:s0 + n_s, 1] += w_r * env * vel_scale * pan_r

                elif voice == "epic-perc":
                    # 史詩電影級打擊：36=戰鼓大鼓, 38=交響重擊桶鼓/鐵砧, 42=競速計時高頻脈動, 49=劇院級低頻重震 Boom
                    if note_num == 36:
                        n_s = int(round(0.52 * SAMPLE_RATE))
                        if s0 + n_s > total_buf_samples:
                            continue
                        t = np.arange(n_s, dtype=np.float64) / SAMPLE_RATE
                        f_inst = 42.0 + 96.0 * np.exp(-t * 21.0)
                        phase = 2.0 * np.pi * np.cumsum(f_inst) / SAMPLE_RATE
                        sub_body = np.sin(phase) * (1.0 - np.exp(-t * 320.0)) * np.exp(-t * 6.8)
                        punch = np.sin(2.0 * np.pi * 155.0 * t) * np.exp(-t * 34.0)
                        skin_n = int(round(0.09 * SAMPLE_RATE))
                        skin = np.zeros(n_s, dtype=np.float64)
                        skin[:skin_n] = _one_pole_lowpass(rng.standard_normal(skin_n), 1200.0) * np.exp(-t[:skin_n] * 38.0)
                        mono = np.tanh((0.88 * sub_body + 0.28 * punch + 0.32 * skin) * 1.3) * vel_scale * 1.15
                        buf[s0:s0 + n_s, 0] += mono * 0.74
                        buf[s0:s0 + n_s, 1] += mono * 0.74
                    elif note_num == 38:
                        n_s = int(round(0.36 * SAMPLE_RATE))
                        if s0 + n_s > total_buf_samples:
                            continue
                        t = np.arange(n_s, dtype=np.float64) / SAMPLE_RATE
                        f_tom = 92.0 + 72.0 * np.exp(-t * 24.0)
                        ph_tom = 2.0 * np.pi * np.cumsum(f_tom) / SAMPLE_RATE
                        body = np.sin(ph_tom) * np.exp(-t * 11.5)
                        n_crack = int(round(0.18 * SAMPLE_RATE))
                        raw_n = rng.standard_normal(n_crack)
                        crack_f = _one_pole_lowpass(raw_n, 3600.0) - _one_pole_lowpass(raw_n, 480.0)
                        crack = np.zeros(n_s, dtype=np.float64)
                        crack[:n_crack] = crack_f * np.exp(-t[:n_crack] * 22.0)
                        hit = (0.62 * body + 0.55 * crack) * (1.0 - np.exp(-t * 380.0))
                        # 錄音棚空間雙耳短反射，增添史詩大廳寬度
                        d1 = int(round(0.055 * SAMPLE_RATE))
                        d2 = int(round(0.095 * SAMPLE_RATE))
                        hit_l = hit.copy()
                        hit_r = hit.copy()
                        if d1 < n_s:
                            hit_l[d1:] += hit[:-d1] * 0.24
                        if d2 < n_s:
                            hit_r[d2:] += hit[:-d2] * 0.22
                        buf[s0:s0 + n_s, 0] += hit_l * vel_scale * pan_l * 0.92
                        buf[s0:s0 + n_s, 1] += hit_r * vel_scale * pan_r * 0.92
                    elif note_num == 49:
                        n_s = int(round(1.35 * SAMPLE_RATE))
                        if s0 + n_s > total_buf_samples:
                            continue
                        t = np.arange(n_s, dtype=np.float64) / SAMPLE_RATE
                        f_sub = 36.0 + 58.0 * np.exp(-t * 8.5)
                        ph_sub = 2.0 * np.pi * np.cumsum(f_sub) / SAMPLE_RATE
                        boom = (
                            0.78 * np.sin(ph_sub)
                            + 0.22 * np.sin(ph_sub * 2.0 + 0.4) * np.exp(-t * 3.2)
                            + 0.12 * np.sin(ph_sub * 3.0) * np.exp(-t * 5.0)
                        ) * (1.0 - np.exp(-t * 140.0)) * np.exp(-t * 2.4)
                        n_whoosh = int(round(0.28 * SAMPLE_RATE))
                        whoosh = np.zeros(n_s, dtype=np.float64)
                        whoosh[:n_whoosh] = _one_pole_lowpass(rng.standard_normal(n_whoosh), 900.0) * np.exp(-t[:n_whoosh] * 9.0)
                        mono = np.tanh((boom + 0.25 * whoosh) * 1.25) * vel_scale * 1.2
                        buf[s0:s0 + n_s, 0] += mono * 0.72
                        buf[s0:s0 + n_s, 1] += mono * 0.72
                    else:
                        n_s = int(round(0.065 * SAMPLE_RATE))
                        if s0 + n_s > total_buf_samples:
                            continue
                        t = np.arange(n_s, dtype=np.float64) / SAMPLE_RATE
                        raw_n = rng.standard_normal(n_s)
                        hp = raw_n - _one_pole_lowpass(raw_n, 5600.0)
                        ping = np.sin(2.0 * np.pi * 5200.0 * t) * np.exp(-t * 68.0)
                        env = (1.0 - np.exp(-t * 420.0)) * np.exp(-t * 52.0)
                        mono = (0.78 * hp + 0.22 * ping) * env * vel_scale * 0.40
                        buf[s0:s0 + n_s, 0] += mono * pan_l
                        buf[s0:s0 + n_s, 1] += mono * pan_r

    return buf[loop_samples:loop_samples * 2].copy()


def apply_master_and_export(stereo, out_mp3: Path, master_cfg: dict):
    """套用防削波柔限、中頻人聲避讓 EQ、目標響度正規化並透過 FFmpeg 輸出高品質 MP3"""
    import numpy as np

    # 1. 移除 DC 偏移與些微邊界平滑（5ms 循環交叉平滑確保 0 爆點）
    stereo = stereo - np.mean(stereo, axis=0, keepdims=True)
    peak_raw = float(np.max(np.abs(stereo))) + 1e-12
    rms_raw = float(np.sqrt(np.mean(stereo ** 2))) + 1e-12

    # 目標 RMS 約 -17.5 dBFS（背景音樂溫潤飽滿且與人聲旁白自然契合），峰值柔限於 -1.8 dBFS (≈ 0.812)
    target_rms_db = float(master_cfg.get("targetRmsDbfs", -17.2))
    ceiling_db = float(master_cfg.get("ceilingDbfs", -1.8))
    target_rms = 10.0 ** (target_rms_db / 20.0)
    ceiling = 10.0 ** (ceiling_db / 20.0)

    gain = target_rms / rms_raw
    # 避免把原本就輕柔的段落硬拉過度
    gain = min(gain, (ceiling * 1.35) / peak_raw)
    mixed = stereo * gain

    # 2. 柔膝上限曲線（與 engine/audio.js 母帶哲學一致：0.65 以下 100% 線性透明，以上平滑趨近 ceiling）
    knee = ceiling * 0.78
    headroom = max(0.02, ceiling - knee)
    ax = np.abs(mixed)
    over = ax > knee
    if np.any(over):
        y = knee + headroom * np.tanh((ax[over] - knee) / headroom)
        mixed[over] = np.sign(mixed[over]) * y

    # 3. 寫入暫存 WAV，經 FFmpeg 做高通(30Hz)＋人聲中頻避讓微凹(2200Hz -1.8dB)＋128kbps 立體聲 MP3 編碼
    out_mp3.parent.mkdir(parents=True, exist_ok=True)
    voice_carve_db = float(master_cfg.get("voiceCarveDb", -1.8))

    with tempfile.TemporaryDirectory(prefix="codereel-master-") as tmp:
        tmp_wav = Path(tmp) / "master.wav"
        clipped = np.clip(mixed, -0.99, 0.99)
        pcm16 = (clipped * 32767.0).astype(np.int16)
        with wave.open(str(tmp_wav), "wb") as wf:
            wf.setnchannels(2)
            wf.setsampwidth(2)
            wf.setframerate(SAMPLE_RATE)
            wf.writeframes(pcm16.tobytes())

        af_filters = [
            "highpass=f=30",
            f"equalizer=f=2200:t=q:w=1.2:g={voice_carve_db}",
            "equalizer=f=11000:t=q:w=0.9:g=-1.2",
            "alimiter=limit=0.79:level=disabled:attack=2:release=50",
        ]
        cmd = [
            "ffmpeg", "-y", "-v", "error",
            "-i", str(tmp_wav),
            "-af", ",".join(af_filters),
            "-c:a", "libmp3lame",
            "-b:a", "128k",
            "-ar", str(SAMPLE_RATE),
            "-ac", "2",
            str(out_mp3),
        ]
        subprocess.run(cmd, check=True)

        # 回讀最終 MP3 解碼量測真實母帶真峰值與 RMS
        verify_wav = Path(tmp) / "verify.wav"
        subprocess.run(
            ["ffmpeg", "-y", "-v", "error", "-i", str(out_mp3), "-ar", str(SAMPLE_RATE), "-ac", "2", str(verify_wav)],
            check=True,
        )
        with wave.open(str(verify_wav), "rb") as wf:
            raw = wf.readframes(wf.getnframes())
            vpcm = np.frombuffer(raw, dtype=np.int16).astype(np.float64) / 32768.0
            final_peak = float(np.max(np.abs(vpcm))) + 1e-12
            final_rms = float(np.sqrt(np.mean(vpcm ** 2))) + 1e-12
            final_dur = wf.getnframes() / float(wf.getframerate())

    return {
        "duration": round(final_dur, 2),
        "peakDbfs": round(20.0 * math.log10(final_peak), 2),
        "rmsDbfs": round(20.0 * math.log10(final_rms), 2),
        "sizeKB": round(out_mp3.stat().st_size / 1024.0, 1),
    }


def load_manifest() -> dict:
    if MANIFEST_PATH.exists():
        return json.loads(MANIFEST_PATH.read_text(encoding="utf-8"))
    return {
        "studio": "CodeReel Studio",
        "version": 1,
        "updatedAt": datetime.date.today().isoformat(),
        "tracks": [],
    }


def upsert_manifest_entry(entry: dict):
    manifest = load_manifest()
    tracks = manifest.get("tracks", [])
    idx = next((i for i, t in enumerate(tracks) if t.get("id") == entry["id"]), -1)
    if idx >= 0:
        tracks[idx] = entry
    else:
        tracks.append(entry)
    manifest["tracks"] = tracks
    manifest["updatedAt"] = datetime.date.today().isoformat()
    MANIFEST_PATH.parent.mkdir(parents=True, exist_ok=True)
    MANIFEST_PATH.write_text(json.dumps(manifest, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")


def render_score_file(score_path: Path):
    sf2_path = find_soundfont()
    if not sf2_path or not shutil.which("fluidsynth") or not shutil.which("ffmpeg"):
        raise RuntimeError("缺少 fluidsynth / SoundFont / ffmpeg，請先執行 bash scripts/setup_bgm.sh")

    score = json.loads(score_path.read_text(encoding="utf-8"))
    track_id = score["id"]
    bpm = float(score.get("bpm", 100))
    bars = int(score.get("bars", 16))
    beats_per_bar = int(score.get("beatsPerBar", 4))
    total_beats = bars * beats_per_bar
    loop_seconds = total_beats * (60.0 / bpm)

    print(f"▸ 作曲渲染 [{track_id}]：{score.get('title', track_id)} ({bpm:.0f} BPM · {bars} 小節 · 理論 {loop_seconds:.2f}s)...")
    sf2_stereo = render_sf2_tracks(score, total_beats, loop_seconds, sf2_path)
    synth_stereo = render_synth_tracks(score, total_beats, loop_seconds)

    n = min(len(sf2_stereo), len(synth_stereo))
    combined = sf2_stereo[:n] + synth_stereo[:n]

    out_mp3 = TRACKS_DIR / f"{track_id}.mp3"
    stats = apply_master_and_export(combined, out_mp3, score.get("master", {}))

    entry = {
        "id": track_id,
        "title": score.get("title", track_id),
        "subtitle": score.get("subtitle", ""),
        "description": score.get("description", ""),
        "mood": score.get("mood", "原創配樂"),
        "tags": score.get("tags", []),
        "recommendedFor": score.get("recommendedFor", ""),
        "bpm": int(round(bpm)),
        "key": score.get("key", ""),
        "bars": bars,
        "duration": stats["duration"],
        "loopSeamless": True,
        "defaultVolume": float(score.get("defaultVolume", 0.28)),
        "source": "composed",
        "instruments": score.get("instruments", []),
        "src": f"tracks/{track_id}.mp3",
        "score": f"scores/{score_path.name}",
        "audioStats": {
            "peakDbfs": stats["peakDbfs"],
            "rmsDbfs": stats["rmsDbfs"],
            "sizeKB": stats["sizeKB"],
        },
        "createdAt": score.get("createdAt") or datetime.date.today().isoformat(),
    }
    upsert_manifest_entry(entry)
    print(
        f"  ✓ 已入庫：library/bgm/tracks/{track_id}.mp3 "
        f"({stats['duration']}s · {stats['sizeKB']} KB · 峰值 {stats['peakDbfs']} dBFS · RMS {stats['rmsDbfs']} dBFS)"
    )
    return entry


def import_upload_audio(filename: str, args):
    if not shutil.which("ffmpeg"):
        raise RuntimeError("匯入外部音檔需要 ffmpeg，請先執行 bash scripts/setup_bgm.sh")

    src = Path(filename)
    if not src.is_absolute():
        in_upload = UPLOAD_DIR / filename
        src = in_upload if in_upload.exists() else (REPO_ROOT / filename)
    if not src.exists():
        raise RuntimeError(f"找不到外部音樂檔：{filename}")

    track_id = args.id or re.sub(r"[^a-z0-9-]+", "-", src.stem.lower()).strip("-") or "custom-bgm"
    TRACKS_DIR.mkdir(parents=True, exist_ok=True)
    out_mp3 = TRACKS_DIR / f"{track_id}.mp3"

    cmd = [
        "ffmpeg", "-y", "-v", "error",
        "-i", str(src),
        "-af", "highpass=f=30,loudnorm=I=-16:TP=-1.5:LRA=11",
        "-c:a", "libmp3lame",
        "-b:a", "128k",
        "-ar", str(SAMPLE_RATE),
        "-ac", "2",
        str(out_mp3),
    ]
    subprocess.run(cmd, check=True)

    # 量測時長
    dur_out = subprocess.check_output(
        ["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "default=noprint_wrappers=1:nokey=1", str(out_mp3)],
        text=True,
    ).strip()
    dur = round(float(dur_out), 2)

    # 若來源位於 upload/ 且未指定保留，匯入後自動清空原檔
    try:
        src.resolve().relative_to(UPLOAD_DIR.resolve())
        in_upload = True
    except ValueError:
        in_upload = False
    if in_upload and not args.keep_source and src.name != "README.md":
        src.unlink()
        print(f"  ✓ 已自 upload/ 移除原檔：{src.name}")

    entry = {
        "id": track_id,
        "title": args.title or track_id,
        "subtitle": args.subtitle or "外部匯入標準化背景音樂",
        "description": args.description or "自 upload/ 匯入並經響度標準化處理之共用曲庫 BGM。",
        "mood": args.mood or "自訂曲庫",
        "tags": [t.strip() for t in (args.tags or "").split(",") if t.strip()] or ["自訂匯入"],
        "recommendedFor": args.recommended_for or "依題材自由搭配",
        "bpm": int(args.bpm) if args.bpm else None,
        "key": args.key or "",
        "bars": None,
        "duration": dur,
        "loopSeamless": False,
        "defaultVolume": 0.28,
        "source": "imported",
        "instruments": [],
        "src": f"tracks/{track_id}.mp3",
        "score": None,
        "audioStats": {
            "sizeKB": round(out_mp3.stat().st_size / 1024.0, 1),
        },
        "createdAt": datetime.date.today().isoformat(),
    }
    upsert_manifest_entry(entry)
    print(f"✓ 外部音樂已標準化入庫：library/bgm/tracks/{track_id}.mp3 ({dur}s · {entry['audioStats']['sizeKB']} KB)")


def main():
    parser = argparse.ArgumentParser(description="CodeReel Studio 固定旋律 BGM 離線作曲渲染與曲庫管理")
    parser.add_argument("--check-env", action="store_true", help="檢查 FluidSynth / SoundFont / FFmpeg / Python 合成環境")
    parser.add_argument("--score", help="指定單一樂譜 .json 檔進行渲染入庫")
    parser.add_argument("--all", action="store_true", help="重新渲染 library/bgm/scores/*.json 全部曲目")
    parser.add_argument("--import-upload", help="將 upload/ 內外部音樂標準化轉檔入庫並刪除原檔")
    parser.add_argument("--id", help="匯入外部音樂時的曲庫 ID")
    parser.add_argument("--title", help="匯入外部音樂時的顯示標題")
    parser.add_argument("--subtitle", help="匯入外部音樂時的副標")
    parser.add_argument("--description", help="匯入外部音樂時的說明")
    parser.add_argument("--mood", help="匯入外部音樂時的情緒分類")
    parser.add_argument("--tags", help="匯入外部音樂時的逗號分隔標籤")
    parser.add_argument("--recommended-for", help="適用題材說明")
    parser.add_argument("--bpm", type=int, help="曲速 BPM（選填）")
    parser.add_argument("--key", help="調性（選填）")
    parser.add_argument("--keep-source", action="store_true", help="測試用：保留 upload/ 來源檔")
    args = parser.parse_args()

    if args.check_env:
        ok = check_env()
        sys.exit(0 if ok else 1)

    if args.import_upload:
        import_upload_audio(args.import_upload, args)
        return

    if args.score:
        p = Path(args.score)
        if not p.is_absolute():
            p = REPO_ROOT / p
        render_score_file(p)
        return

    if args.all:
        scores = sorted(SCORES_DIR.glob("*.json"))
        if not scores:
            print("library/bgm/scores/ 目前尚無樂譜檔案。")
            return
        for sp in scores:
            render_score_file(sp)
        print(f"\n✅ 共完成 {len(scores)} 首原創 BGM 渲染與曲庫註冊！")
        return

    parser.print_help()


if __name__ == "__main__":
    main()
