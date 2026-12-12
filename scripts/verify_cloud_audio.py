"""解碼《雲山巨城》混音與分軌。可指定 MP4 逐段量測電影音軌相對於原始混音的延遲。"""
import argparse
import json
import re
import subprocess
from pathlib import Path

import numpy as np
from scipy import signal

from verify import REPO_ROOT

ROOT = REPO_ROOT / 'videos/010-cloud-city'
SR = 48000


def decode(path, seconds, *, exact=False):
    streams = json.loads(subprocess.check_output([
        'ffprobe', '-v', 'error', '-select_streams', 'a', '-show_entries',
        'stream=codec_name,duration,sample_rate,channels,start_time', '-of', 'json', path]))['streams']
    assert len(streams)==1, (path,streams)
    info = streams[0]
    assert info['sample_rate']==str(SR) and info['channels']==2, info
    if not exact:
        assert info['codec_name']=='aac' and abs(float(info['start_time']))<.001, info
        assert abs(float(info['duration'])-seconds)<.023, info
    pcm = subprocess.check_output(['ffmpeg','-v','error','-xerror','-i',path,'-map','0:a:0','-f','f32le','-'])
    data = np.frombuffer(pcm,'<f4').reshape(-1,2)
    n = round(seconds*SR)
    assert n<=len(data)<=n+(0 if exact else 1023), (path,data.shape,n)
    y = data[:n]
    assert np.max(np.abs(y))<.995 and np.min(y.std(axis=0))>.006, path
    assert np.std(y[:,0]-y[:,1])>.005, path
    return y


def loudness(path):
    data = subprocess.run(['ffmpeg','-hide_banner','-nostats','-i',path,'-map','0:a:0',
                           '-af','ebur128=peak=true','-f','null','-'],capture_output=True,text=True,check=True)
    summary = data.stderr.split('Summary:')[-1]
    def read(label):
        return float(re.search(label+r':\s+(-?[\d.]+)',summary).group(1))
    integrated,peak,lra = read('I'),read('Peak'),read('LRA')
    print(f'{path.name}  {integrated} LUFS  {peak} dBTP  響度範圍 {lra} LU')
    assert -21<integrated<-11 and peak<=-1, summary


def compare(master, take, start):
    # 取左右聲道的中間聲道，避免強烈聲像偏移影響量測。保護鏈會增加一個固定前視延遲。
    length = int(SR*.918)
    matches,offsets = [],[]
    for i in np.linspace(0,len(take)-length,min(19,int(len(take)/SR)),dtype=int):
        a = master[start+i:start+i+length].mean(axis=1)
        b = take[i:i+length].mean(axis=1)
        both = signal.correlate(b,a,method='fft')
        index = both.argmax()
        ratio = both[index]/np.sqrt(np.sum(a*a)*np.sum(b*b))
        delay = index-len(a)+1
        offsets.append(delay)
        matches.append(ratio)
    print(f'{len(matches)} 段波形，最小相關 {min(matches):.4f}，'
          f'相對原始混音的延遲 {min(offsets)/48:.3f} 至 {max(offsets)/48:.3f} ms')
    assert min(matches)>.91 and max(map(abs,offsets))<SR/60 and np.ptp(offsets)<SR*.001


def verify(path=None,start=0,duration=None):
    meta = json.loads((ROOT/'meta.json').read_text())
    captions = json.loads((ROOT/'subtitles.json').read_text())
    assert not meta['hasVoiceover'] and not meta['audio']['voiceover']
    assert captions
    prev = 0
    for c in captions:
        assert prev<=c['start']<c['end']<=meta['duration'] and c['text'].strip(),c
        prev = c['end']
    settings = meta['audio']
    assert set(settings['stems'])=={'score','ambience','foley'}
    mix = ROOT/settings['bgm']['src']
    tracks = [decode(ROOT/p,meta['duration'],exact=True) for p in settings['stems'].values()]
    master = decode(mix,meta['duration'],exact=True)
    # 每軌各自經過 MP3 心理聲學編碼，相減後不會完全歸零。
    error = np.std(master-sum(tracks))/np.std(master)
    print(f'{len(captions)} 段字幕，混音及三分軌各 {len(master)} 組 48 kHz 立體聲取樣，'
          f'各軌相加後相對殘差 {20*np.log10(error):.2f} dB')
    assert error<.098, error
    loudness(mix)
    if path:
        duration = duration if duration is not None else meta['duration']-start
        assert 0<=start and 1<=duration<=meta['duration']-start
        take = decode(path,duration)
        loudness(path)
        compare(master,take,round(start*SR))


if __name__=='__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('file',type=Path,nargs='?')
    parser.add_argument('--start',type=float,default=0)
    parser.add_argument('--duration',type=float)
    args = parser.parse_args()
    verify(args.file,args.start,args.duration)
