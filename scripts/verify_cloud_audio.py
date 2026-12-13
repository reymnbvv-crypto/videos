"""解碼《雲山巨城》混音與分軌。可指定 MP4 逐段量測電影音軌相對於原始混音的延遲。"""
import argparse
import asyncio
import sys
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


def measure_loudness(path, offset=0, count=None):
    # 先按 48 kHz 取樣位置切出原片中的同一段，排除 AAC 尾端的補樣。
    trim = f'atrim=start_sample={offset}:end_sample={offset+count},asetpts=PTS-STARTPTS,' if count else ''
    data = subprocess.run(['ffmpeg','-hide_banner','-nostats','-xerror','-i',path,'-map','0:a:0',
                           '-af',trim+'ebur128=peak=true','-f','null','-'],capture_output=True,text=True,check=True)
    summary = data.stderr.split('Summary:')[-1]
    def read(label):
        match = re.search(label+r':\s+(-?[\d.]+)',summary)
        if not match:
            raise ValueError(f'{path} 無法取得 {label}，請確認聲道和音量')
        return float(match[1])
    return read('I'),read('Peak'),read('LRA')


def loudness(path, *, excerpt_of=None, offset=0, count=None):
    integrated,peak,lra = measure_loudness(path, count=count)
    print(f'{path.name}  {integrated} LUFS  {peak} dBTP  響度範圍 {lra} LU')
    assert peak <= -1, (path, peak)
    if excerpt_of is None:
        assert -21 < integrated < -11, (path, integrated)
    else:
        # 片頭的山風和遠處的水聲比進城後安靜。各選段應保有原來的強弱。
        assert count and count >= SR
        target,_,_ = measure_loudness(excerpt_of, offset, count)
        print(f'原片同段 {target} LUFS，選段差值 {integrated-target:+.1f} LU')
        assert abs(integrated-target) <= 1, (path, integrated, target)


def stereo(samples):
    # 每隔 0.1 秒取 0.4 秒的左右聲道，避開頭尾接近靜音的段落。
    # 比較等電壓單聲道 M=(L+R)/2 與原本兩聲道的平均功率。另量低頻和手機常用的中頻帶。
    def windows(a):
        block, step = int(SR*.4), int(SR*.1)
        prefix = np.empty(len(a)+1, dtype=np.float64)
        prefix[0] = 0
        np.cumsum(a, dtype=np.float64, out=prefix[1:])
        return (prefix[block::step] - prefix[:-block:step])/block
    def loss(clip, label):
        left, right = clip.T
        power = windows((left*left+right*right)*.5)
        live = power > max(1e-8, power.max()*.002)
        if not live.any():
            return
        mid = windows((.5*(left+right))**2)
        ratio = 10*np.log10(np.maximum(1e-14, mid[live]/power[live]))
        earliest = np.flatnonzero(live)[np.argmin(ratio)]
        mean = 10*np.log10(np.sum(mid[live])/np.sum(power[live]))
        print(f'{label} 合為單聲道後平均 {mean:.2f} dB，最低 {ratio.min():.2f} dB 在 {earliest*.1:.1f} 秒起')
    loss(samples, '全頻')
    for lo, hi in [(30, 140), (240, 7000)]:
        filt = signal.butter(3, [lo, hi], fs=SR, output='sos', btype='bandpass')
        loss(signal.sosfilt(filt, samples, axis=0), f'{lo}–{hi} Hz')


def check_sides(master, take, start, delay):
    # 同時核對每一秒的左右差，避免只測中央聲道時漏掉調換左右、相位反轉或誤混成單聲道。
    a = master[start:start+len(take)]
    b = take
    if delay > 0:
        a, b = a[:-delay], b[delay:]
    elif delay < 0:
        a, b = a[-delay:], b[:delay]
    indices = np.arange(0, len(a), SR)
    if len(a)-indices[-1] < SR*.2:
        indices = indices[:-1]
    def corr(x, y):
        power = lambda p: np.add.reduceat(p, indices, dtype=np.float64)
        return power(x*y)/np.sqrt(power(x*x)*power(y*y))
    left = corr(a[:,0], b[:,0])
    right = corr(a[:,1], b[:,1])
    side = corr(a[:,0]-a[:,1], b[:,0]-b[:,1])
    print(f'{len(indices)} 段雙聲道波形的最低相關　左 {min(left):.4f}，右 {min(right):.4f}，左右差 {min(side):.4f}')
    assert np.min(left)>.90 and np.min(right)>.90 and np.min(side)>.76


def compare(master, take, start):
    # 取左右聲道的中間聲道，避免強烈聲像偏移影響量測。保護鏈會增加一個固定前視延遲。
    length = int(SR*.918)
    matches,offsets = [],[]
    for i in np.linspace(0,len(take)-length,int(len(take)/SR),dtype=int):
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
    check_sides(master, take, start, int(np.median(offsets)))
    assert min(matches)>.91 and max(map(abs,offsets))<SR/60 and np.ptp(offsets)<SR*.001


def reference(path, take, seconds, start):
    # 全劇院混音包含打點與限制器，比對的是最終編碼前後的取樣，不應再有前視延遲。
    mix = decode(path, seconds, exact=True)
    offset = round(start*SR)
    original = mix[offset:offset+len(take)]
    treble = signal.butter(4, 5500, fs=SR, btype='highpass', output='sos')
    for name, x, y in [('全頻', original, take), ('5.5 kHz 以上',
                       signal.sosfilt(treble, original, axis=0), signal.sosfilt(treble, take, axis=0))]:
        snr = 20*np.log10(np.std(x)/max(1e-12, np.std(y-x)))
        print(f'相對無損混音 {name} 訊噪比 {snr:.2f} dB')
    # 不在此處用一個固定的訊噪比評判聽感。用每秒的差聲道核對聲像、時基與 AAC 首尾修剪。
    check_sides(original, take, 0, 0)


async def space(gl):
    """重放機械和旗面，抽查兩段聲路是否仍然貼著山谷實景。"""
    from cloud_frames import SETUP, render_page
    sys.path.insert(0,str(ROOT/'audio'))
    from acoustics import Valley, CONTROL, SPEED_OF_SOUND, Source, ECHOES
    from foley import valves, winding, snaps

    v = Valley()
    assert len(v.t)==54*CONTROL+1
    assert np.allclose(v.cars[0,3],-v.cars[1,3])
    assert np.max(abs(v.cars[:,3]+v.cars[:,4]*(.327*.96)))<1.e-6
    near = [v.project(c[:3]).nearest() for c in v.cars]
    assert near[0][2]<-.85 and near[1][2]>.1
    print('索輪最近距離與聲像','、'.join(f'{m:.2f} m ({pan:+.2f}) @ {t:.3f} s' for t,m,pan in near))
    for k in range(2):
        y,z,angle = v.hoists[k]
        assert np.max(abs(y+1.24*angle))<1.e-6
        assert np.max(abs(z[y<.01]))<.001
        start,end = winding(v,k)
        print(f'泊位 {k+1}，捲筒工作於 {start:.3f} 至 {end:.3f} 秒，行程 {np.ptp(y):.2f} m')
    assert len(v.plungers)==5
    events = 0
    for k in v.plungers:
        p = v.project(v.pump(k))
        for t,bottom in valves(v,k):
            assert p.at_ear(t)>t
            y = v.plungers[k]
            assert abs(v.at(t,y)-(min(y) if bottom else max(y)))<.0001
            events += 1
    assert events>=31
    tail = v.project(v.vessel(0,*v.cloth))
    closest,d,pan = tail.nearest()
    flaps = [tail.at_ear(t) for t,_ in snaps(v)]
    assert min(abs(t-closest) for t in flaps)<.34 and pan>.6
    print(f'泵閥折返 {events} 次，{len(flaps)} 次旗面彈動，旗尖聲源在 {closest:.3f} 秒距鏡頭 {d:.2f} m')

    times = {'viaduct':[18.448,19.159,19.478,19.9,20.61,21.064],
             'port':[36.39,36.71,37.2,37.782,38.5], 'pier':[42.36,42.66,43,43.34,44.23],
             'hull':[39.873,40.3,40.72,41.029,41.72,41.99,42.35,42.97,43.34],
             'isles':[46.98,47.5,48.01,49.439,49.87,50.71,51.05]}
    def at(t,pos):
        return np.array([v.at(t,x) for x in pos])
    paths = []
    timing = []
    for name,points in ECHOES.items():
        direct = v.project(v.call(name))
        for via,level in points:
            path = Source(v,direct.path,via)
            assert 0<level<1
            rays = []
            for t in times[name]:
                arrival = path.at_ear(t)
                assert arrival>direct.at_ear(t)
                if arrival>=v.t[-1]:
                    continue
                a,b = at(t,direct.path),at(arrival,v.pos)
                expected = (np.linalg.norm(via-a)+np.linalg.norm(b-via))/SPEED_OF_SOUND
                timing.append(abs(arrival-t-expected))
                rays.extend([a.tolist(),b.tolist()])
            assert rays
            paths.append(dict(name=name,via=via,rays=rays))
    assert max(timing)<1/SR
    meta = json.loads((ROOT/'meta.json').read_text())
    async with render_page(gl_egl=gl) as (page, _):
        setup = SETUP.replace('window.dispose=', 'window.valley=session.state;window.dispose=')
        await page.evaluate(setup, dict(meta=meta,width=720,board=False,mode='',sampleGrid=4))
        result = await page.evaluate((REPO_ROOT/'scripts/echo_clearance.js').read_text(),paths)
        await page.evaluate('window.dispose()')
    print(f"{result['count']} 個聲音反射點與實景相距至多 {result['far']:.3f} m，"
          f"{result['tests']} 段聲路無遮擋，最大時差 {max(timing)*1.e6:.2f} 微秒")


def verify(path=None,start=0,duration=None,lossless=None):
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
        if len(take) == len(master):
            loudness(path)
        else:
            loudness(path, excerpt_of=lossless or mix, offset=round(start*SR), count=len(take))
        stereo(take)
        compare(master,take,round(start*SR))
        if lossless:
            reference(lossless, take, meta['duration'], start)


if __name__=='__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('file',type=Path,nargs='?')
    parser.add_argument('--start',type=float,default=0)
    parser.add_argument('--duration',type=float)
    parser.add_argument('--lossless', type=Path, help='另與劇院完整無損混音比對，應已含音效及母帶保護')
    parser.add_argument('--space',action='store_true',help='以 Three.js 實景檢查機械時序與反射路徑')
    parser.add_argument('--gl-egl',action='store_true')
    args = parser.parse_args()
    if args.lossless and not args.file:
        parser.error('請指定要核對的電影檔案')
    if args.space:
        asyncio.run(space(args.gl_egl))
    verify(args.file,args.start,args.duration,args.lossless)
