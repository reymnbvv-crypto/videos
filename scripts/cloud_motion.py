"""核對《雲山巨城》實際解碼的時間、亮度與畫面差，列出需要回看的時刻。"""
import argparse
import json
from pathlib import Path
import subprocess
import numpy as np


def inspect(file, fps, start, duration):
    probe = subprocess.check_output(['ffprobe', '-v', 'error', '-select_streams', 'v:0', '-show_entries',
                                     'frame=best_effort_timestamp_time', '-of', 'json', file])
    t = np.array([float(f['best_effort_timestamp_time']) for f in json.loads(probe)['frames']])
    assert len(t) == round(duration*fps), (len(t), duration, fps)
    assert np.max(abs(t - np.arange(len(t))/fps)) < .0001
    proc = subprocess.Popen(['ffmpeg','-v','error','-xerror','-i',file,'-map','0:v:0','-vf','scale=320:180:flags=area',
                             '-pix_fmt','gray','-f','rawvideo','-'], stdout=subprocess.PIPE)
    levels,delta,prev = [],[],None
    for stamp in t:
        pixels = np.frombuffer(proc.stdout.read(320*180),np.uint8).astype(np.float32)
        assert pixels.size == 320*180, stamp
        levels.append(np.mean(pixels))
        if prev is not None:
            delta.append(np.mean(abs(pixels-prev)))
        prev=pixels
    assert proc.wait()==0
    delta=np.array(delta)
    print(f'{len(t)} 格 · 亮度範圍 {min(levels):.1f}–{max(levels):.1f} · 完全相同的相鄰縮圖 {sum(delta==0)}')
    print('平均差百分位數 5, 50, 95, 99',np.percentile(delta,[5,50,95,99]).round(2))
    picked=[]
    for i in delta.argsort()[::-1]:
        if all(abs(i-j) > fps*.55 for j in picked):
            picked.append(i)
            print(f'  {t[i+1]+start:6.3f}s  {delta[i]:.2f}')
            if len(picked)==8: break


if __name__ == '__main__':
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('file',type=Path)
    parser.add_argument('--fps',type=int,default=60)
    parser.add_argument('--start',type=float,default=0)
    parser.add_argument('--duration',type=float,default=54)
    args=parser.parse_args()
    inspect(args.file,args.fps,args.start,args.duration)
