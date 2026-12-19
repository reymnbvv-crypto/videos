"""檢查《錯層》分軌、連斬方向、相位及匯出時基。預設只需要片庫中的 MP3。
合成原始音軌後加 --compare 量兩種等響度試混，--mix 輸出劇院混音。
加 --mp4 檔案路徑 可再核對全長 MP4 中實際解碼的雙聲道音訊。
"""
import argparse
import asyncio
import json
from pathlib import Path
import subprocess
from tempfile import TemporaryDirectory
from types import SimpleNamespace

import numpy as np
from scipy import signal

from render_mp4 import SETUP, make_job, original_mix, render_page, transfer, write_mix
from verify_cloud_audio import (REPO_ROOT, SR, compare, decode, loudness, measure_loudness,
                                reference, stereo)

SLUG = '012-fault-line'
VIDEO = REPO_ROOT / 'videos' / SLUG
WORK = REPO_ROOT / 'renders' / '012'
META = json.loads((VIDEO / 'meta.json').read_text(encoding='utf8'))
DURATION = META['duration']
N = round(SR * DURATION)
SOURCE = WORK / 'fault-line.wav'
PREVIEW = WORK / 'theater.mix.wav'
MASTER = WORK / 'Fault-Line.mix.wav'
HITS = json.loads(subprocess.check_output([
    'node', '--input-type=module', '-e',
    "import {hits} from './shots.js'; console.log(JSON.stringify(hits))"
], cwd=VIDEO))


def db(x):
    return 10 * np.log10(np.maximum(x, 1.e-14))


def dynamics(samples):
    """把前後窗放在同一刀的兩端，量測聲像翻轉與單聲道中頻的起音。"""
    sos = signal.butter(3, [240, 7000], fs=SR, btype='bandpass', output='sos')
    y = signal.sosfilt(sos, samples, axis=0)

    def window(frame, start, end):
        offset = frame * SR // META['fps']
        return y[offset+48*start:offset+48*end]

    def direction(clip):
        left, right = db((clip**2).mean(axis=0))
        return right - left

    def mono(clip):
        return db((clip.mean(axis=1)**2).mean())

    motion, strikes = [], []
    for i, frame in enumerate(HITS['grid']):
        before = window(frame, -40, -6)
        after = window(frame, 10, 45)
        motion.append((-1)**i * (direction(after)-direction(before)))
        strikes.append(mono(window(frame, 0, 21))-mono(window(frame, -64, -36)))
    gaps = []
    for k in ['fault','fire']:
        # 在斬前與爆發前分別找低於 -60 dBFS 的最長安靜區間，以毫秒為單位。
        a = window(HITS[k], -250, 0).reshape(250,48,2)
        quiet = db((a*a).mean(axis=(1,2))) < -60
        starts, ends = np.flatnonzero(np.diff(np.r_[False,quiet,False])).reshape(-1,2).T
        gaps.append(max(ends-starts, default=0))
    print(f'十二刀左右移動 {sum(x>0 for x in motion)}/12，方向差中位 {np.median(motion):.1f} dB。'
          f'中頻起音對比中位 {np.median(strikes):+.1f} dB。'
          f'錯層和火浪前靜音 {gaps[0]}、{gaps[1]} ms')
    return np.array(motion), np.array(strikes), np.array(gaps)


def alternatives():
    levels = []
    for name in ['blade', 'music', 'fault-line']:
        path = WORK / (name+'.wav')
        integrated, peak, span = measure_loudness(path)
        print(name, integrated, 'LUFS', peak, 'dBTP', span, 'LU')
        levels.append(integrated)
        dynamics(decode(path, DURATION, exact=True))
    assert np.ptp(levels) < .2, levels


async def theater(egl):
    job, _ = make_job(SimpleNamespace(video=SLUG, fixture=False, start=0, duration=None,
                                   scale=1, no_audio=False, no_subtitles=True))
    assert not job['subtitles'] and not job['meta']['audio']['voiceover']
    async with render_page(gl_egl=egl) as (page, server):
        await page.evaluate(SETUP, {**job, 'sink': server.sink})
        for bgm, path in [(original_mix(job, SOURCE), PREVIEW), (None, WORK / 'web.mix.wav')]:
            with TemporaryDirectory(dir=WORK) as scratch:
                pcm, wav = Path(scratch) / 'take.raw', Path(scratch) / 'take.wav'
                with pcm.open('wb') as file:
                    await transfer(page, server, 'audio', file, N*8, SR*8,
                                   dict(offset=0, samples=N, bgmWav=bgm))
                write_mix(pcm, wav, N)
                wav.replace(path)


def offset(x, y):
    # 在全片各處量出實際前視延遲。不同版本 Web Audio 的延遲量未必相同。
    lags = []
    for cue in ['knock', 'tank', 'rail', 'pluck', 'fault', 'spark', 'water', 'fire', 'last']:
        frame = HITS[cue]*SR // META['fps']
        window = slice(frame-SR//4, frame+SR//4)
        a, b = x[window].mean(axis=1), y[window].mean(axis=1)
        cross = signal.correlate(b, a, method='fft')
        lags.append(int(cross.argmax()) - len(a)+1)
    assert len(set(lags)) == 1 and 0 <= lags[0] < SR/60, lags
    return lags[0]


def align(source, take):
    delay = offset(source, take)
    # 裁掉前端的無聲區，片尾原本已經切黑無聲，補入相同長度的零。
    assert np.max(np.abs(take[:delay]), initial=0) < .00001
    assert np.max(np.abs(take[-SR//25:])) < .00001
    with TemporaryDirectory(dir=WORK) as scratch:
        pcm, wav = Path(scratch) / 'aligned.raw', Path(scratch) / 'aligned.wav'
        pcm.write_bytes(take[delay:].astype('<f4').tobytes() + bytes(delay*8))
        write_mix(pcm, wav, N)
        wav.replace(MASTER)
    y = decode(MASTER, DURATION, exact=True)
    assert offset(source, y) == 0
    print(f'已補償 {delay} 個取樣，九個接觸點相對分軌的延遲均為零。')
    compare(source, y, 0)
    loudness(MASTER)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--compare', action='store_true')
    parser.add_argument('--mix', action='store_true')
    parser.add_argument('--gl-egl', action='store_true')
    parser.add_argument('--mp4', type=Path, action='append', default=[])
    args = parser.parse_args()
    assert N == 2496000 and META['fps'] == 60 and len(HITS['grid']) == 12
    web = VIDEO / META['audio']['bgm']['src']
    layers = META['audio']['stems']
    assert set(layers) == {'score', 'ambience', 'foley'}
    y = decode(web, DURATION, exact=True)
    loudness(web)
    stereo(y)
    motion, strikes, gaps = dynamics(y)
    assert min(motion)>1 and min(strikes)>1 and min(gaps)>95, (motion, strikes, gaps)
    stems = sum(decode(VIDEO / p, DURATION, exact=True) for p in layers.values())
    compare(y, stems, 0)
    if args.compare:
        alternatives()
    if args.mix:
        raw = decode(SOURCE, DURATION, exact=True)
        total = sum(decode(WORK / (k+'.wav'), DURATION, exact=True) for k in layers)
        print('24 位元 WAV 分軌加總最大誤差', np.abs(total-raw).max())
        assert np.max(np.abs(total-raw)) <= 4 / 2**23
        compare(raw, y, 0)
        asyncio.run(theater(args.gl_egl))
        for name in [PREVIEW, WORK / 'web.mix.wav']:
            loudness(name)
            take = decode(name, DURATION, exact=True)
            compare(raw, take, 0)
            stereo(take)
            dynamics(take)
            if name == PREVIEW:
                align(raw, take)
    for film in args.mp4:
        take = decode(film, DURATION)
        loudness(film, count=N)
        compare(y, take, 0)
        stereo(take)
        dynamics(take)
        if MASTER.is_file():
            reference(MASTER, take, DURATION, 0)
            assert offset(decode(MASTER, DURATION, exact=True), take)==0


if __name__ == '__main__':
    main()
