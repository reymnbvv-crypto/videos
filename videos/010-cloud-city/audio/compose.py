"""重製 54 秒《雲山巨城》無人聲混音及三條同步分軌。

從專案根目錄執行 python3 videos/009-paper-whale/audio/orchestra.py 核對 CC0 樂器取樣，
再執行 python3 videos/010-cloud-city/audio/compose.py。需要 NumPy、SciPy、Node.js 和 FFmpeg。
"""
from pathlib import Path
import subprocess

import numpy as np
from scipy import signal
from scipy.ndimage import maximum_filter1d

import score
import ambience
import foley
from orchestration import SR, clock, curve, envelope

HERE = Path(__file__).resolve().parent
OUTPUT = HERE.parents[2] / 'renders'
LABELS = ['引水入雲', '山谷與工坊', '飛行與機械']


def arrange():
    tracks = []
    for source,label in zip([score,ambience,foley],LABELS):
        print('演奏與定位',label,flush=True)
        y = source.compose()
        if y.shape != (2,round(score.SEC*SR)) or not np.isfinite(y).all():
            raise ValueError('錯誤的分軌格式 ' + label)
        tracks.append(y)
    return np.stack(tracks)


def master(tracks):
    t = clock(score.SEC)
    # 連續氣流避免堆積超低頻。木輪敲擊與短笛間讓出一些中高頻空間。
    for k,low in enumerate((29,34,28)):
        sos = signal.butter(3,[low,18310],fs=SR,btype='bandpass',output='sos')
        tracks[k] = signal.sosfilt(sos,tracks[k])
    music,wind,action = tracks
    music *= curve(t,(0,1),(6,.87),(9,.89),(12,.846),(13.64,1.014),(16.5,.937),
                   (19.7,.82),(22.9,.915),(27.8,.889),(29.5,.933),(32,.86),(34,.829),
                   (36.38,.975),(39,.89),(42,.88),(44.42,.962),(45.33,.816),
                   (46.51,1.016),(50,.954),(54,.89))
    wind *= 1.09
    action *= curve(t,(0,1.19),(6,1.294),(11,1.22),(13.12,1.13),(19.8,1.24),
                    (23,1.18),(29,1.125),(33.8,1.231),(37,1.25),(41,1.134),(51,1.27))
    # 以總和的前視峰值同時控制六聲道。單獨試聽與全部相加仍保留相位關係。
    tracks *= 1.22*envelope(t,.293,1.57)
    level = np.max(np.abs(tracks.sum(axis=0)),axis=0)
    peak = maximum_filter1d(level,round(.061*SR))
    target = np.minimum(1.,.79/np.maximum(peak,1e-8))
    correction = signal.sosfiltfilt(signal.butter(2,22,fs=SR,output='sos'),target)
    tracks *= np.minimum(1.,correction)
    if not np.isfinite(tracks).all() or np.max(np.abs(tracks.sum(axis=0)))>.887:
        raise ValueError('混音峰值超出預留範圍')
    return tracks


def export(path,samples,label,kbps=None):
    peak,rms = np.max(np.abs(samples)),np.std(samples)
    if not 0<rms<peak<1:
        raise ValueError('請複檢分軌的電平 '+label)
    codec = ['-c:a','libmp3lame','-b:a',str(kbps)+'k'] if kbps else ['-c:a','pcm_s24le']
    subprocess.run(['ffmpeg','-hide_banner','-loglevel','error','-y','-f','f32le',
                    '-ar',str(SR),'-ac','2','-i','pipe:0',*codec,
                    '-metadata','title=雲山巨城・'+label,str(path)],
                   input=samples.T.astype('<f4').tobytes(),check=True)
    print(f'{label}  峰值 {20*np.log10(peak):.2f} dBFS  RMS {20*np.log10(rms):.2f} dBFS')


def deliver(tracks):
    master(tracks)
    for name,track,label in zip(['score','ambience','foley'],tracks,LABELS):
        export(HERE/(name+'.mp3'),track,label,224)
    final = tracks.sum(axis=0)
    export(HERE/'cloud-city.mp3',final,'電影混音',320)
    export(OUTPUT/'010-soundtrack.wav',final,'電影混音')


if __name__=='__main__':
    OUTPUT.mkdir(exist_ok=True)
    deliver(arrange())
