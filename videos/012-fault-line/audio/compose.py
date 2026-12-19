"""在專案根目錄執行 python3 videos/012-fault-line/audio/compose.py。
需要 Node.js、NumPy、SciPy 和 FFmpeg。預設製作三條同步分軌、網頁混音和 48 kHz 無損母帶。
--compare 另存兩版等響度對照，--reuse 僅供試混時沿用本機上次合成的分軌。
"""
import argparse
import subprocess

import numpy as np
from scipy import signal
from scipy.ndimage import maximum_filter1d

from acoustics import HERE, WORK, SEC, SR, CUE, orchestra, clock, envelope, curve, db
import score
import foley
import ambience

TRACKS = [('score',score,'逆雨'), ('ambience',ambience,'街谷與雨'), ('foley',foley,'斬風與材質')]


def arrange(reuse):
    stems=[]
    for slug,source,title in TRACKS:
        path = WORK / (slug+'.npy')
        if reuse and path.exists():
            y=np.load(path)
        else:
            print('合成',title,flush=True)
            y=source.compose()
            np.save(path,y)
        if y.shape!=(2,round(SR*SEC)) or not np.isfinite(y).all():
            raise ValueError('聲道或取樣異常 '+title)
        stems.append(y)
    return np.stack(stems)


def loudness(y):
    """取 400 ms 重疊窗，以 ITU-R BS.1770 的 K 加權、絕對門檻和相對門檻計算。"""
    k=np.array([[1.53512485958697,-2.69169618940638,1.19839281085285,
                 1.,-1.69065929318241,.73248077421585],
                [1.,-2.,1.,1.,-1.99004745483398,.99007225036621]])
    power=(signal.sosfilt(k,y)**2).sum(axis=0)
    integral=np.r_[0.,np.cumsum(power,dtype=np.float64)]
    span=SR*4//10
    step=SR//10
    z=(integral[span::step]-integral[:-span:step])/span
    z=z[z>db(-70+.691)**2]
    z=z[z>np.mean(z)*.1]
    return -.691+10*np.log10(np.mean(z))


def polish(tracks):
    t=clock(SEC)
    # 低端置中。讓單聲道、耳機和近場播放都能保留橋面及爆發的重量。
    for index,lo in enumerate([27,37,29]):
        x=tracks[index]
        filtered=signal.sosfilt(signal.butter(3,[lo,18100],fs=SR,btype='bandpass',output='sos'),x)
        mid=(filtered[0]+filtered[1])*.5
        side=(filtered[0]-filtered[1])*.5
        bass=signal.sosfiltfilt(signal.butter(2,115,fs=SR,output='sos'),side)
        side-=.76*bass
        x[:]=[mid+side,mid-side]
    music,street,action=tracks
    # 以窄帶退讓給刃的瞬態。持續音仍可聽出運弓與和聲。
    mask=np.ones_like(t)
    accents=[CUE[k] for k in ['knock','glass','canopy','tank','rail','pavement','drop',
                               'pluck','spark','water','fire','last']]+list(CUE['grid'])
    for at in accents:
        mask-=.39*np.exp(-((t-at-.028)/.084)**2)
    mask=np.clip(mask,.43,1)
    zone=signal.butter(2,[633,3720],fs=SR,btype='bandpass',output='sos')
    music-=signal.sosfiltfilt(zone,music)*(1-mask)
    music*=curve(t,(0,1.24),(1.64,1.18),(5.,1.08),(8.5,1.14),(11.82,1.31),
                 (14.4,1.24),(15.24,1.08),(16.17,.84),(17.51,1.03),(18.74,.82),(19.83,1.18),
                 (21.62,1.16),(22.118,1.01),(23.75,.99),(26.7,1.23),(28.1,.92),(31.83,1.09),
                 (33.56,.83),(38.62,.96),(39.85,1.36),(40.93,.78),(41.77,1.02),(43.64,.91),
                 (44.4,1.12),(46.01,.93),(47.8,1.08),(49.16,1.41),(51.12,1.13))
    street*=curve(t,(0,1.53),(1.28,1.13),(2.6,1.27),(10,1.02),(13.63,1.06),
                  (16.68,1.41),(21,1.13),(25,1.54),(31.96,1.02),(33.88,1.27),
                  (38.63,1.21),(41.37,1.),(45,.9),(47.51,.86),(48.19,1.31),
                  (50.57,1.41),(51.19,.98),(52,1.26))
    action*=curve(t,(0,1.16),(1.23,1.17),(2.62,1.07),(5.86,1.06),(8.48,1.09),
                  (10.315,.95),(11.86,.987),(13.67,1.08),(15.68,.928),(16.63,1.21),
                  (19.29,1.18),(22.16,1.16),(23.35,.95),(25,1.13),(27.54,1.12),
                  (28.24,.94),(30.38,1.0),(32.75,1.21),(35.36,1.16),
                  (38.77,1.18),(40.42,1.38),(41.01,1.04),(42.63,1.18),(44.23,.92),
                  (45.36,.97),(47.90,1.11),(48.73,1.19),(50.82,1.15),(51.24,1.13))
    # 片頭接近本底，片尾切黑後不留跨圈的混響。
    tracks*=envelope(t,.081,.152)
    tracks*=np.interp(t,[0,51.831,51.905,52],[1,1,0,0])
    return tracks


def master(tracks,weights,goal=-16.8):
    weighted=tracks*np.array(weights,dtype='f4')[:,None,None]
    z=weighted.sum(axis=0)
    gain=db(goal-loudness(z))
    peak=np.abs(z).max(axis=0)
    guard=np.max(np.abs(weighted),axis=(0,1))
    # 母帶與三條分軌使用同一條增益曲線，混回去保持相位和瞬態。
    near=maximum_filter1d(np.maximum(peak,.897*guard),round(.036*SR))
    smooth=signal.butter(2,29.,fs=SR,output='sos')
    for _ in range(3):
        control=np.minimum(1.,.788/np.maximum(near*gain,1.e-8))
        adjust=np.clip(signal.sosfiltfilt(smooth,control),.03,1.)
        printed=weighted*(adjust*gain).astype('f4')
        y=printed.sum(axis=0)
        level=loudness(y)
        if abs(level-goal)<.028:
            break
        gain*=db(goal-level)
    print(f'原始混音 {level:.2f} LUFS，峰值 {20*np.log10(np.abs(y).max()):.2f} dBFS，'
          f'平均限幅 {np.mean(20*np.log10(adjust)):.2f} dB',flush=True)
    if np.max(np.abs(y))>.897 or np.max(np.abs(printed))>.948:
        raise ValueError('輸出超出母帶餘裕')
    return printed


def write(path,y,title,kbps=None):
    codec=['-c:a','libmp3lame','-b:a',str(kbps)+'k'] if kbps else ['-c:a','pcm_s24le']
    subprocess.run(['ffmpeg','-v','error','-y','-f','f32le','-ar',str(SR),'-ac','2',
                    '-i','pipe:0',*codec,'-metadata','title=錯層・'+title,str(path)],
                   input=y.T.astype('<f4').tobytes(),check=True)


def main():
    cli=argparse.ArgumentParser(description=__doc__)
    cli.add_argument('--reuse',action='store_true')
    cli.add_argument('--compare',action='store_true')
    args=cli.parse_args()
    WORK.mkdir(exist_ok=True,parents=True)
    if not args.reuse: orchestra.prepare()
    tracks=polish(arrange(args.reuse))
    if args.compare:
        for key,weights in [('blade',(.779,1.,1.146)),('music',(1.248,.96,.935))]:
            bus=master(tracks,weights)
            write(WORK/(key+'.wav'),bus.sum(axis=0),key)
    stems=master(tracks,(1.045,1.,1.079))
    for audio,(name,_,label) in zip(stems,TRACKS):
        write(WORK/(name+'.wav'),audio,label)
        write(HERE/(name+'.mp3'),audio,label,224)
    body=stems.sum(axis=0)
    write(WORK/'fault-line.wav',body,'混音')
    write(HERE/'fault-line.mp3',body,'混音',320)


if __name__=='__main__':
    main()
