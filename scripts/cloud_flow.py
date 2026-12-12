"""《雲山巨城》連續三格的畫面位移、方向變化與明暗起伏。需 OpenCV Python。"""
import argparse
import csv
from pathlib import Path
import subprocess
import cv2 as cv
import numpy as np

cv.setNumThreads(1)
cv.ocl.setUseOpenCL(False)
FIELDS = ['time','tracks','speed50','speed90','bend50','bend90','flicker50','flicker90']
# 避開完全沒有紋理的天空。視差大時，遠景和擦身而過的前景會有很不同的位移。
def track(a,b,c):
    h,w = b.shape
    middle = cv.goodFeaturesToTrack(b, maxCorners=460, qualityLevel=.0028,
                                    minDistance=max(8,w/50), blockSize=5)
    if middle is None:
        return None
    x,y = middle.reshape(-1,2).T
    ok = (x>9)&(x<w-10)&(y>9)&(y<h-10)
    points = []
    for im in [a,c]:
        q,valid,err = cv.calcOpticalFlowPyrLK(b,im,middle,None,winSize=(17,17),maxLevel=3,
                                            criteria=(cv.TERM_CRITERIA_COUNT|cv.TERM_CRITERIA_EPS,18,.015))
        u,v = q.reshape(-1,2).T
        ok &= (valid[:,0]>0)&(err[:,0]<19)&(u>6)&(v>6)&(u<w-6)&(v<h-6)
        points.append(q)
    if not np.any(ok):
        return None
    return [p[ok].reshape(-1,2) for p in [points[0],middle,points[1]]]


PATCH = np.mgrid[-2:3,-2:3].T.reshape(1,-1,2).astype('float32')


def metrics(frames,points):
    """同一批角點可套到同構圖的其他樣本，供抗鋸齒比較。"""
    prev,center,nxt = points
    speed = np.linalg.norm((nxt-prev)*.5,axis=1)
    bend = np.linalg.norm(nxt-2*center+prev,axis=1)
    # 由前後格的局部亮度估計中間格。也會量到遮擋、材質反光和跟蹤誤差，不能單靠這個值判定瑕疵。
    p,q,r = [cv.remap(frame,pos[:,None,:]+PATCH,None,cv.INTER_LINEAR).astype('float32')
             for frame,pos in zip(frames,points)]
    flicker = np.mean(abs(q-.5*(p+r)),axis=1)
    return [len(speed),*np.percentile(speed,[50,90]),*np.percentile(bend,[50,90]),
            *np.percentile(flicker,[50,90])]


def frames(path,width):
    height = round(width*9/16)
    proc = subprocess.Popen(['ffmpeg','-v','error','-xerror','-threads','3','-i',path,
                             '-map','0:v:0','-vf',f'scale={width}:{height}:flags=area',
                             '-fps_mode','passthrough','-pix_fmt','gray','-f','rawvideo','-'],
                            stdout=subprocess.PIPE)
    try:
        while buffer := proc.stdout.read(width*height):
            yield np.frombuffer(buffer,np.uint8).reshape(height,width)
        if proc.wait():
            raise ValueError('影像解碼失敗')
    finally:
        proc.stdout.close()
        if proc.poll() is None:
            proc.terminate()
            proc.wait()


def measure(path,start,fps,width,output):
    images = iter(frames(path,width))
    a,b = next(images),next(images)
    rows=[]
    for i,c in enumerate(images,1):
        points=track(a,b,c)
        if points is None:
            raise ValueError(f'{start+i/fps:.3f} 秒無可追蹤特徵')
        rows.append([start+i/fps,*metrics((a,b,c),points)])
        a,b=b,c
    if not rows:
        raise ValueError('至少需要三格')
    if output:
        with output.open('w',newline='') as f:
            writer=csv.writer(f)
            writer.writerow(FIELDS)
            writer.writerows(np.round(rows,5))
    t,n,mid,fast,turn,outer,flicker,shimmer=np.asarray(rows).T
    print(f'{len(t)+2} 格 · 分析寬 {width} · 每格中位數 {np.median(n):.0f} 個角點，最少 {min(n):.0f}')
    print('位移單位為分析畫面的像素／格，起伏為跟蹤後的灰階差。')
    print('   秒     位移中位   快端90%   速度差中位   速度差90%  起伏中位   起伏90%')
    for lo in np.arange(np.floor(t[0]),t[-1],1.):
        idx=(t>=lo)&(t<lo+1.)
        if idx.any():
            print(f'  {lo:4.0f}  ',*(f'{np.median(a[idx]):10.3f}' for a in [mid,fast,turn,outer,flicker,shimmer]))
    for title,values in [('速度向量變化中位數',turn),('明暗起伏第 90 百分位',shimmer)]:
        picked=[]
        for i in values.argsort()[::-1]:
            if all(abs(t[i]-t[j])>.37 for j in picked):
                picked.append(i)
                if len(picked)==5:
                    break
        print(title,'，'.join(f'{t[i]:.3f}s ({values[i]:.3f})' for i in picked))


if __name__=='__main__':
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('file',type=Path)
    parser.add_argument('--start',type=float,default=0)
    parser.add_argument('--fps',type=float,default=60)
    parser.add_argument('--width',type=int,default=640)
    parser.add_argument('--csv',type=Path)
    args=parser.parse_args()
    if not 128<=args.width<=4096 or not 0<args.fps<=240:
        parser.error('請輸入有效的寬度和幀率')
    measure(args.file,args.start,args.fps,args.width,args.csv)
