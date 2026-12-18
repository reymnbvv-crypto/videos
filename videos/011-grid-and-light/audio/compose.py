#!/usr/bin/env python3
"""
《格律與光｜Grid & Light》客製 15.00 秒 120 BPM 原創配樂合成器（純 Python 標準函式庫）
所有音符、濾波轉場與打擊樂皆鎖定 0.50 秒一拍（60fps = 30 格），
精準對應五幕轉場：0.0s / 3.0s / 6.5s / 9.5s（光暗一刀掃描高潮）/ 12.5s（留白落款）。
用法：python3 videos/011-grid-and-light/audio/compose.py
輸出：videos/011-grid-and-light/audio/grid-and-light.mp3（48kHz 立體聲 192kbps）
"""

import math
import random
import struct
import subprocess
import tempfile
import wave
from pathlib import Path

SR = 48000
DURATION = 15.0
N = int(SR * DURATION)
BPM = 120.0
BEAT = 60.0 / BPM  # 0.50s exactly


def midi_to_hz(m):
    return 440.0 * (2.0 ** ((m - 69.0) / 12.0))


def clamp(v, lo=-1.0, hi=1.0):
    return lo if v < lo else (hi if v > hi else v)


def smoothstep(e0, e1, x):
    t = clamp((x - e0) / max(1e-9, e1 - e0), 0.0, 1.0)
    return t * t * (3.0 - 2.0 * t)


def add_stereo(buf_l, buf_r, start_s, samples, pan=0.0, gain=1.0):
    """Equal-power stereo placement."""
    angle = (pan + 1.0) * 0.25 * math.pi
    gl = math.cos(angle) * gain
    gr = math.sin(angle) * gain
    i0 = int(start_s * SR)
    if i0 >= N:
        return
    count = min(len(samples), N - i0)
    for k in range(count):
        s = samples[k]
        idx = i0 + k
        buf_l[idx] += s * gl
        buf_r[idx] += s * gr


def synth_ep_note(freq, dur, vel=0.5, bright=1.0):
    """Warm Rhodes/DX-inspired electric piano tone with gentle tine bell."""
    n = int(dur * SR)
    out = [0.0] * n
    w = 2.0 * math.pi * freq / SR
    rel = min(0.28, dur * 0.35)
    rel_start = dur - rel
    for i in range(n):
        t = i / SR
        if t < 0.008:
            env = t / 0.008
        elif t < rel_start:
            env = math.exp(-t * 1.45) * 0.85 + 0.15 * math.exp(-t * 0.4)
        else:
            base = math.exp(-rel_start * 1.45) * 0.85 + 0.15 * math.exp(-rel_start * 0.4)
            u = (t - rel_start) / max(1e-6, rel)
            env = base * (1.0 - u) ** 1.8

        # Fundamental + subtle FM tine attack + soft 2nd/3rd harmonics
        tine_env = math.exp(-t * 11.0) * bright
        mod = math.sin(w * 7.0 * i) * 0.35 * tine_env
        fm = math.sin(w * i + mod)
        h2 = math.sin(w * 2.0 * i) * 0.16 * math.exp(-t * 2.5)
        h3 = math.sin(w * 3.0 * i) * 0.05 * math.exp(-t * 4.5)
        trem = 1.0 + 0.05 * math.sin(2.0 * math.pi * 4.0 * t)
        out[i] = (fm * 0.82 + h2 + h3) * env * trem * vel
    return out


def synth_pad_note(freq, dur, vel=0.22, detune_hz=0.7):
    """Silky dual-detuned analog pad voice."""
    n = int(dur * SR)
    out = [0.0] * n
    w1 = 2.0 * math.pi * (freq - detune_hz) / SR
    w2 = 2.0 * math.pi * (freq + detune_hz) / SR
    att = min(0.55, dur * 0.30)
    rel = min(0.75, dur * 0.35)
    for i in range(n):
        t = i / SR
        if t < att:
            env = (t / att) ** 1.5
        elif t > dur - rel:
            env = max(0.0, (dur - t) / rel) ** 1.6
        else:
            env = 1.0
        s = (
            math.sin(w1 * i) * 0.45
            + math.sin(w2 * i) * 0.45
            + math.sin(w1 * 2.0 * i) * 0.09
            + math.sin(w2 * 2.0 * i) * 0.09
        )
        out[i] = s * env * vel
    return out


def synth_sub_bass(freq, dur, vel=0.5):
    """Tight editorial sub bass with warm second harmonic."""
    n = int(dur * SR)
    out = [0.0] * n
    w = 2.0 * math.pi * freq / SR
    for i in range(n):
        t = i / SR
        att = min(1.0, t / 0.012)
        dec = math.exp(-t * 2.2)
        rel = 1.0 if t < dur - 0.06 else max(0.0, (dur - t) / 0.06)
        s = math.sin(w * i) * 0.85 + math.sin(w * 2.0 * i) * 0.18 * math.exp(-t * 5.0)
        out[i] = s * att * (0.4 + 0.6 * dec) * rel * vel
    return out


def synth_kick(vel=0.65, punch=135.0, low=48.0):
    """Warm, punchy modern editorial kick."""
    dur = 0.32
    n = int(dur * SR)
    out = [0.0] * n
    phase = 0.0
    for i in range(n):
        t = i / SR
        f = low + (punch - low) * math.exp(-t * 26.0)
        phase += 2.0 * math.pi * f / SR
        env = math.exp(-t * 9.5) * min(1.0, t / 0.0025)
        click = math.sin(2.0 * math.pi * 1800.0 * t) * math.exp(-t * 220.0) * 0.12
        out[i] = math.tanh((math.sin(phase) * env + click) * 1.15) * vel
    return out


def synth_hat(rng, dur=0.055, vel=0.16, tone=0.7):
    """Soft papery high-passed brush hat."""
    n = int(dur * SR)
    out = [0.0] * n
    prev = 0.0
    prev2 = 0.0
    for i in range(n):
        t = i / SR
        white = rng.uniform(-1.0, 1.0)
        # 2-stage differentiator approximates airy high-pass
        hp = white - 0.82 * prev
        prev = white
        hp2 = hp - 0.45 * prev2
        prev2 = hp
        env = math.exp(-t * (1.0 / (dur * 0.24))) * min(1.0, t / 0.0015)
        out[i] = (hp2 * tone + white * (1.0 - tone) * 0.25) * env * vel
    return out


def synth_wood_click(freq=1120.0, vel=0.22):
    """Crisp tactile drafting-pen / Dieter Rams switch click."""
    dur = 0.042
    n = int(dur * SR)
    out = [0.0] * n
    for i in range(n):
        t = i / SR
        env = math.exp(-t * 145.0) * min(1.0, t / 0.0008)
        s = math.sin(2.0 * math.pi * freq * t) + 0.35 * math.sin(2.0 * math.pi * freq * 2.41 * t)
        out[i] = s * env * vel * 0.72
    return out


def synth_bell_pluck(freq, dur=0.9, vel=0.22):
    """Crystalline glass marimba/bell accent."""
    n = int(dur * SR)
    out = [0.0] * n
    for i in range(n):
        t = i / SR
        env = math.exp(-t * 5.2) * min(1.0, t / 0.003)
        h = (
            math.sin(2.0 * math.pi * freq * t) * 0.78
            + math.sin(2.0 * math.pi * freq * 2.0 * t) * 0.22 * math.exp(-t * 9.0)
            + math.sin(2.0 * math.pi * freq * 3.0 * t) * 0.12 * math.exp(-t * 14.0)
        )
        out[i] = h * env * vel
    return out


def synth_riser(rng, start_s, dur_s, vel=0.24):
    """Filtered silky shimmer sweep leading into the 9.50s split-wipe climax."""
    n = int(dur_s * SR)
    out = [0.0] * n
    lp = 0.0
    phase = 0.0
    for i in range(n):
        u = i / max(1, n - 1)
        t = i / SR
        env = (u ** 2.3) * (1.0 - max(0.0, (u - 0.96) / 0.04))
        white = rng.uniform(-1.0, 1.0)
        alpha = 0.015 + 0.38 * (u ** 2.0)
        lp += alpha * (white - lp)
        # Rising harmonic pitch tone
        f = 180.0 * (2.0 ** (u * 2.2))
        phase += 2.0 * math.pi * f / SR
        out[i] = (lp * 0.85 + math.sin(phase) * 0.20) * env * vel
    return out


def apply_lowpass(buf, cutoff_fn):
    """Gentle one-pole musical low-pass with time-varying cutoff Hz."""
    y = 0.0
    two_pi_dt = 2.0 * math.pi / SR
    # Update coefficient every 64 samples for speed & smooth automation
    a = 0.5
    for i in range(len(buf)):
        if (i & 63) == 0:
            fc = cutoff_fn(i / SR)
            rc = 1.0 / (two_pi_dt * max(80.0, min(18000.0, fc)))
            a = 1.0 / (1.0 + rc)
        y += a * (buf[i] - y)
        buf[i] = y


def apply_stereo_reverb(dry_l, dry_r, mix=0.22):
    """Clean Schroeder-style stereo comb + all-pass diffusion reverb."""
    comb_l_delays = [int(0.0297 * SR), int(0.0371 * SR), int(0.0411 * SR), int(0.0437 * SR)]
    comb_r_delays = [int(0.0309 * SR), int(0.0383 * SR), int(0.0427 * SR), int(0.0451 * SR)]
    fb = 0.72
    damp = 0.28

    def run_combs(inp, delays):
        wet = [0.0] * N
        for d in delays:
            cb = [0.0] * d
            lp = 0.0
            idx = 0
            for i in range(N):
                out = cb[idx]
                lp = out * (1.0 - damp) + lp * damp
                cb[idx] = inp[i] + lp * fb
                wet[i] += out * 0.25
                idx += 1
                if idx == d:
                    idx = 0
        return wet

    wl = run_combs(dry_l, comb_l_delays)
    wr = run_combs(dry_r, comb_r_delays)

    # Gentle cross-feed for spacious stereo imaging
    for i in range(N):
        dry_l[i] = dry_l[i] * (1.0 - mix * 0.35) + (wl[i] * 0.8 + wr[i] * 0.2) * mix
        dry_r[i] = dry_r[i] * (1.0 - mix * 0.35) + (wr[i] * 0.8 + wl[i] * 0.2) * mix


def main():
    rng = random.Random(2026011)
    buf_l = [0.0] * N
    buf_r = [0.0] * N

    # Chord progression locked to five acts (Fmaj9 editorial warmth -> luminous Cmaj9 resolve)
    chords = [
        # (start, dur, midi_notes, bass_midi, vel, bright, pad_vel)
        (0.0,  3.0, [53, 57, 60, 64, 67], 41, 0.22, 0.90, 0.12),  # Act 1: Fmaj9
        (3.0,  2.0, [52, 55, 59, 62, 67], 40, 0.24, 1.05, 0.11),  # Act 2a: Em7(add11)
        (5.0,  1.5, [50, 53, 57, 60, 64], 38, 0.23, 1.05, 0.11),  # Act 2b: Dm9
        (6.5,  3.0, [48, 52, 55, 59, 62], 36, 0.23, 1.10, 0.13),  # Act 3: Cmaj9 (rising tension)
        (9.5,  1.5, [57, 60, 64, 67, 71], 45, 0.28, 1.35, 0.18),  # Act 4a: Am9 (CLIMAX bloom!)
        (11.0, 1.5, [53, 57, 60, 64, 69], 41, 0.26, 1.25, 0.17),  # Act 4b: Fmaj9 (#11 air)
        (12.5, 2.5, [48, 55, 59, 62, 67, 72], 36, 0.25, 1.00, 0.15),  # Act 5: Cmaj9 wide resolve
    ]

    for start, dur, notes, bass_m, vel, bright, pvel in chords:
        # Gently rolled chord strumming for human feel
        for idx, m in enumerate(notes):
            pan = -0.35 + 0.70 * (idx / max(1, len(notes) - 1))
            note_s = synth_ep_note(midi_to_hz(m), dur + 0.25, vel=vel, bright=bright)
            add_stereo(buf_l, buf_r, start + idx * 0.022, note_s, pan=pan, gain=0.68)
            pad_s = synth_pad_note(midi_to_hz(m), dur + 0.5, vel=pvel, detune_hz=0.65)
            add_stereo(buf_l, buf_r, start, pad_s, pan=pan * 0.85, gain=0.52)

        bass_s = synth_sub_bass(midi_to_hz(bass_m), dur, vel=0.38 if start < 9.5 else 0.48)
        add_stereo(buf_l, buf_r, start, bass_s, pan=0.0, gain=0.82)

    # Signature crystalline arpeggio motifs locked to 16th/8th grid
    arp_events = [
        # Act 1 Swiss blueprint sparkles
        (0.00, 76, 0.0, 0.15),
        (0.50, 79, -0.28, 0.18),  # Beat 1 headline reveal
        (1.00, 81, 0.28, 0.14),
        (1.50, 84, -0.20, 0.17),  # Sub-title sweep
        (2.50, 79, 0.25, 0.13),
        # Act 2 Living Bento pulse
        (3.00, 79, -0.3, 0.19),
        (3.25, 74, 0.3, 0.12),
        (3.50, 76, -0.2, 0.14),
        (4.00, 83, 0.32, 0.19),   # Swatch click lock
        (4.50, 81, -0.32, 0.20),  # Toggle throw
        (5.00, 79, 0.20, 0.15),
        (5.50, 77, -0.25, 0.16),  # Layout morph
        (6.00, 76, 0.25, 0.15),
        # Act 3 Bezier curves ascending sequence
        (6.50, 72, -0.35, 0.18),
        (6.75, 76, 0.25, 0.13),
        (7.00, 79, -0.25, 0.15),
        (7.50, 83, 0.35, 0.20),   # Elastic overshoot peak
        (8.00, 84, -0.20, 0.16),
        (8.50, 86, 0.30, 0.18),   # Silk curve
        (9.00, 88, -0.15, 0.22),  # Blade launch
        # Act 4 Dark optical bloom shimmer
        (9.50, 84, 0.0, 0.24),
        (9.75, 88, 0.35, 0.17),
        (10.00, 91, -0.35, 0.18),
        (10.50, 88, 0.0, 0.23),   # 50/50 equilibrium pause!
        (11.00, 84, -0.3, 0.18),
        (11.50, 86, 0.3, 0.19),
        (12.00, 83, -0.2, 0.16),
        # Act 5 Final resonant chime triad
        (12.50, 79, -0.25, 0.20),
        (13.00, 84, 0.25, 0.22),
        (13.50, 91, 0.0, 0.17),
    ]
    for at, midi_n, pan, vel in arp_events:
        s = synth_bell_pluck(midi_to_hz(midi_n), dur=1.05 if at >= 12.5 else 0.72, vel=vel)
        add_stereo(buf_l, buf_r, at, s, pan=pan, gain=0.72)

    # Editorial kick + brushed shaker groove (restrained in Act 1, crisp in 2-4, silent in 5)
    kick_times = [
        0.50, 2.50,
        3.00, 3.50, 4.00, 4.50, 5.00, 5.50, 6.00,
        6.50, 7.00, 7.50, 8.00, 8.50, 9.00,
        9.50, 10.00, 10.50, 11.00, 11.50, 12.00,
        12.50,
    ]
    for kt in kick_times:
        v = 0.42 if kt < 3.0 else (0.52 if kt < 9.5 else 0.62)
        if kt == 12.50:
            v = 0.48
        k = synth_kick(vel=v, punch=140.0 if kt >= 9.5 else 125.0, low=46.0 if kt >= 9.5 else 50.0)
        add_stereo(buf_l, buf_r, kt, k, pan=0.0, gain=0.78)

    # Subtle swung 8th brushed hats (Beats 6 through 24)
    t_hat = 3.0
    step = 0
    while t_hat < 12.3:
        swing = 0.022 if (step % 2 == 1) else 0.0
        accent = 0.14 if (step % 2 == 0) else 0.21
        if t_hat >= 9.5:
            accent *= 1.15
        h = synth_hat(rng, dur=0.055 if step % 2 == 0 else 0.075, vel=accent)
        pan = 0.22 if (step % 2 == 0) else -0.22
        add_stereo(buf_l, buf_r, t_hat + swing, h, pan=pan, gain=0.55)
        t_hat += 0.25
        step += 1

    # Drafting-pen tactile wood clicks synchronized to UI micro-actions
    for ct, freq, pan in [
        (0.05, 1320, 0.0), (0.18, 1520, -0.3), (0.31, 1420, 0.3),
        (3.00, 1180, -0.4), (3.12, 1340, 0.2), (3.24, 1260, 0.4),
        (4.00, 1680, 0.15), (4.50, 1480, -0.2), (5.50, 1280, 0.25),
        (6.50, 1120, -0.2), (7.50, 1580, 0.25), (8.50, 1380, -0.2),
        (10.50, 1820, 0.0),
    ]:
        c = synth_wood_click(freq=freq, vel=0.22)
        add_stereo(buf_l, buf_r, ct, c, pan=pan, gain=0.65)

    # Shimmer riser sweeping cleanly into 9.50s diagonal split-wipe
    riser = synth_riser(rng, 7.6, 1.92, vel=0.26)
    add_stereo(buf_l, buf_r, 7.6, riser, pan=0.0, gain=0.72)

    # Dynamic master low-pass sweep: intimate matte warmth in light world -> crystal open in dark optical world
    def cutoff_at(t):
        if t < 8.4:
            return 3400.0 + 1800.0 * smoothstep(0.0, 6.5, t)
        if t < 9.5:
            return 5200.0 + 6800.0 * smoothstep(8.4, 9.5, t)
        if t < 12.5:
            return 14500.0
        return 14500.0 - 9200.0 * smoothstep(12.5, 15.0, t)

    apply_lowpass(buf_l, cutoff_at)
    apply_lowpass(buf_r, cutoff_at)

    # Spacious stereo plate reverb
    apply_stereo_reverb(buf_l, buf_r, mix=0.25)

    # Clean fade-in (15ms) and graceful resonant fade-out (14.2s -> 15.0s)
    peak = 0.0
    for i in range(N):
        t = i / SR
        fade = min(1.0, t / 0.015) * (1.0 - smoothstep(14.15, 14.98, t))
        buf_l[i] *= fade
        buf_r[i] *= fade
        peak = max(peak, abs(buf_l[i]), abs(buf_r[i]))

    # Soft limiter targeting -2.4 dBFS peak so SFX cues layer cleanly with zero clipping
    target_peak = 10.0 ** (-2.4 / 20.0)
    norm_gain = (target_peak / peak) if peak > 1e-6 else 1.0
    norm_gain = min(norm_gain, 3.2)

    pcm = bytearray()
    out_peak = 0.0
    for i in range(N):
        sl = math.tanh(buf_l[i] * norm_gain * 1.08) * 0.96
        sr = math.tanh(buf_r[i] * norm_gain * 1.08) * 0.96
        out_peak = max(out_peak, abs(sl), abs(sr))
        pcm += struct.pack("<hh", int(clamp(sl) * 32767), int(clamp(sr) * 32767))

    out_mp3 = Path(__file__).resolve().parent / "grid-and-light.mp3"
    with tempfile.NamedTemporaryFile(suffix=".wav", delete=False) as tmp:
        wav_path = Path(tmp.name)
    try:
        with wave.open(str(wav_path), "wb") as wf:
            wf.setnchannels(2)
            wf.setsampwidth(2)
            wf.setframerate(SR)
            wf.writeframes(pcm)
        subprocess.run(
            [
                "ffmpeg", "-y", "-hide_banner", "-loglevel", "error",
                "-i", str(wav_path),
                "-c:a", "libmp3lame", "-b:a", "192k", "-ar", str(SR),
                str(out_mp3),
            ],
            check=True,
        )
    finally:
        wav_path.unlink(missing_ok=True)

    dbfs = 20.0 * math.log10(max(1e-6, out_peak))
    size_kb = out_mp3.stat().st_size / 1024.0
    print(f"✓ 已生成 {out_mp3.name} ({DURATION:.2f}s, {SR}Hz, {size_kb:.1f} KB, peak {dbfs:.2f} dBFS)")


if __name__ == "__main__":
    main()
