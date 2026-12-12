"""重製《紙鯨》原創配樂、音景、動作音效與電影混音。

首次重製請先執行同目錄的 orchestra.py 準備 CC0 樂器取樣。需要 NumPy、SciPy、FFmpeg。
"""
import argparse
from pathlib import Path
import subprocess

import numpy as np
from scipy import signal
from scipy.ndimage import maximum_filter1d

import crossing
import effects
import score
from studio import SR, band, clock, envelope, smooth

HERE = Path(__file__).resolve().parent
RENDERS = HERE.parents[2] / 'renders'
STEMS = ('score', 'ambience', 'foley')


def arrange():
    master = np.zeros((3, 2, SR*180), dtype=np.float32)

    def add(at, tracks, levels):
        print(f'場次 {at} 秒', flush=True)
        for dest, part, gain in zip(master, tracks, levels):
            samples = part()
            i = round(at*SR)
            assert samples.shape[1] + i <= dest.shape[1]
            dest[:, i:i+samples.shape[1]] += samples * gain

    add(0, [score.under_the_eaves, effects.covered, effects.first], [1.04, 1.06, 1.24])
    add(50, [score.ascent, effects.ridge, effects.flight], [.91, .94, 1.13])
    add(96, [crossing.score, crossing.ambience, crossing.foley], [1, 1, 1])
    add(117.5, [score.rainfall, effects.rain, effects.atlas], [1, 1.26, 1.27])
    return master


def dive(t, a, b, c, d):
    return smooth((t-a)/(b-a)) * (1 - smooth((t-c)/(d-c)))


def master(tracks, offset=0):
    # 進入小池、懸海、回到雨中的池子，三次越界用不同深度和開啟時間。
    t = clock(tracks.shape[-1]/SR) + offset
    deep = (dive(t, 103.601, 103.703, 104.054, 105.274) +
            .71*dive(t, 25.87, 26.08, 31.72, 32.25) + .83*dive(t, 161.9, 162.13, 168.09, 168.59))
    fade = envelope(t-offset, .13, .84 if not offset else .58)
    for track in tracks:
        for ch in track:
            ch[:] = band(ch, 28, 18800)
            ch += deep * (band(ch, 28, 841) - ch)
            ch *= 1.16 * fade
    # 在總和上求出立體聲連動的增益，套回各軌，相加便可還原編碼前的混音。
    peak = maximum_filter1d(np.max(np.abs(np.sum(tracks, axis=0)), axis=0), int(.052*SR))
    hold = np.minimum(1, .824/np.maximum(peak, 1e-7))
    gain = signal.sosfiltfilt(signal.butter(2, 32, fs=SR, output='sos'), hold)
    tracks *= np.minimum(1, gain)
    assert np.isfinite(tracks).all()
    return tracks


def output(path, samples, codec, label):
    peak, std = np.max(np.abs(samples)), np.std(samples)
    if not 0 < peak < 1:
        raise ValueError(f'{label} 的峰值異常 {peak}')
    print(f'{label} · sample peak {20*np.log10(peak):.1f} dBFS · RMS {20*np.log10(std):.1f} dBFS')
    subprocess.run(['ffmpeg', '-hide_banner', '-loglevel', 'error', '-y', '-f', 'f32le', '-ar', str(SR),
                    '-ac', '2', '-i', 'pipe:0', *codec, '-metadata', 'title=紙鯨・'+label, str(path)],
                   input=samples.T.astype('<f4').tobytes(), check=True)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--crossing', action='store_true', help='只重製 15 秒穿海試聽，片尾加淡出')
    args = parser.parse_args()
    RENDERS.mkdir(exist_ok=True)
    if args.crossing:
        raw = crossing.compose()[:, :, :15*SR]
        mix = master(raw, 96).sum(axis=0)
        output(RENDERS/'Paper-Whale-Crossing.wav', mix, ['-c:a', 'pcm_s24le'], '穿海')
        output(HERE/'crossing.mp3', mix, ['-c:a', 'libmp3lame', '-b:a', '256k'], '穿海')
        return
    tracks = master(arrange())
    for stem, track, label in zip(STEMS, tracks, ['配樂', '環境', '動作']):
        output(HERE/(stem+'.mp3'), track, ['-c:a', 'libmp3lame', '-b:a', '192k'], label)
    mix = tracks.sum(axis=0)
    output(HERE/'paper-whale.mp3', mix, ['-c:a', 'libmp3lame', '-b:a', '256k'], '電影混音')
    output(RENDERS/'Paper-Whale-Soundtrack.wav', mix, ['-c:a', 'pcm_s24le'], '電影混音')


if __name__ == '__main__':
    main()
