"""《紙鯨》管弦樂器。只在重製樂曲時使用原始 WAV，網頁不下載或執行這個模組。

取樣來自 VS Chamber Orchestra: Community Edition (CC0 1.0)。
Sam Gossner、Simon Dalzell 錄音，Elan Hickler / Soundemote 剪輯。
https://github.com/sgossner/VSCO-2-CE
"""
import hashlib
import json
import subprocess
import warnings
from concurrent.futures import ThreadPoolExecutor
from functools import lru_cache
from pathlib import Path
from urllib.parse import quote

import numpy as np
from scipy import signal
from scipy.io import wavfile

HERE = Path(__file__).resolve().parent
CACHE = HERE.parents[2] / 'renders' / 'instruments'
CATALOG = json.loads((HERE / 'instruments.json').read_text(encoding='utf-8'))
SAMPLES = CATALOG['samples']


def matches(data, sha):
    # 檢查 Git blob 雜湊，不能把伺服器的錯誤頁面當成音檔。
    return hashlib.sha1(f'blob {len(data)}\0'.encode() + data).hexdigest() == sha


def download(row):
    _, _, name, sha = row
    dest = CACHE / (sha + '.wav')
    if dest.is_file() and matches(dest.read_bytes(), sha):
        return 0
    path = '/'.join((CATALOG['repository'], CATALOG['commit'], quote(name)))
    data = subprocess.check_output(['curl', '-fsSL', '--max-time', '45', '--retry', '3',
                                    'https://raw.githubusercontent.com/' + path])
    if not matches(data, sha):
        raise ValueError('樂器檔案與索引不符 ' + name)
    dest.write_bytes(data)
    return len(data)


def prepare():
    CACHE.mkdir(parents=True, exist_ok=True)
    with ThreadPoolExecutor(max_workers=5) as workers:
        count = 0
        for i, size in enumerate(workers.map(download, SAMPLES), 1):
            count += size
            if i % 20 == 0:
                print(f'已核對 {i}/{len(SAMPLES)} 份取樣', flush=True)
    print(f'樂器備妥，共 {len(SAMPLES)} 份。新增 {count / 1e6:.1f} MB')


# 取樣以量到的實音為準，尤其豎琴採用另一套八度編號。
@lru_cache(maxsize=64)
def source(sha):
    path = CACHE / (sha + '.wav')
    if not path.is_file():
        raise RuntimeError('找不到樂器。請先執行 python3 videos/009-paper-whale/audio/orchestra.py')
    if not matches(path.read_bytes(), sha):
        raise ValueError('樂器檔案損毀 ' + path.name)
    with warnings.catch_warnings():
        # 有些樂器加有迴圈點標記，SciPy 只讀 PCM 資料，仍須保留截斷等其他警告。
        warnings.filterwarnings('ignore', 'Chunk .* not understood, skipping it', wavfile.WavFileWarning)
        sr, data = wavfile.read(path)
    samples = data.astype(np.float32)
    if samples.ndim == 1:
        samples = samples[:, None]
    mono = np.mean(samples, axis=1)
    peak = np.max(np.abs(samples))
    start = max(0, np.argmax(np.abs(mono) > .025 * peak) - round(.006 * sr))
    # 以短時能量平衡各音域音量，保留弓弦聲部的演奏起伏與打擊樂的尖峰。
    n = max(1, round(.065 * sr))
    levels = np.sqrt(np.mean(mono[:len(mono)//n*n].reshape(-1, n) ** 2, axis=1))
    norm = max(.85 * np.max(levels), peak / 6.4, .0001)
    return sr, samples[start:].T.copy() / norm


def sample(voice, pitch, seconds, rate, start=0, detune=0):
    bank = [row for row in SAMPLES if row[0] == voice]
    _, root, _, sha = min(bank, key=lambda row: abs(row[1] - pitch))
    sr, waveform = source(sha)
    k = sr / rate * 2 ** ((pitch + detune - root) / 12)
    offset = round(start * sr)
    size = min(round(seconds * rate), int((waveform.shape[1] - 2 - offset) / k))
    if size < 2:
        raise ValueError('取樣太短 ' + voice)
    if k > 1.06:
        stop = min(.985, .99 / k)
        waveform = signal.sosfilt(signal.butter(5, stop, output='sos'), waveform[:, :int(offset+k*size)+2])
    # 音高跨度小的相鄰聲部沿原波形取樣，保留樂手自身的顫音、換氣和起弓。
    x = np.arange(size) * k + offset
    i = x.astype(int)
    f = x - i
    return waveform[:, i] + (waveform[:, i+1] - waveform[:, i]) * f


if __name__ == '__main__':
    prepare()
