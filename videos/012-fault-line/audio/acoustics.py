"""《錯層》的時間、取樣及聲場。沿用專案既有的 CC0 樂器讀取和等功率定位。
其餘聲響逐粒、逐振型生成。各聲部分用固定種子，改動配樂不會改變雨滴位置。
"""
import json
from pathlib import Path
import subprocess
import sys

import numpy as np
from scipy import signal

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[2]
WORK = ROOT / 'renders' / '012'
VIDEO = ROOT / 'videos' / '012-fault-line'
sys.path.insert(1, str(ROOT / 'videos' / '009-paper-whale' / 'audio'))
import orchestra
from studio import Bus, SR, TAU, clock, smooth, band, curve, envelope, tone, phase

# 只用舊片取樣表裡實際需要的幾個聲部，原始錄音仍存放在 renders/instruments。
BANK = {
    'bass': (30, 34, 38, 42),
    'cello1': (36, 40, 43, 47, 50, 53, 57),
    'cello2': (36, 40, 43, 47, 50, 53, 57),
    'violas1': (48, 52, 55, 59, 62, 65),
    'violins1': (59, 62, 66, 69, 72, 76, 79, 83, 86),
    'horn2': (39, 43, 46, 50, 53, 57, 60),
    'short1': (59, 62, 66, 69, 72, 76, 79),
    'pizz2': (40, 47, 53, 60),
    'roll': (60,), 'timpani': (60,), 'brush': (60,), 'scrape': (60,), 'drum': (60,),
}
orchestra.SAMPLES = [s for s in orchestra.SAMPLES if s[1] in BANK.get(s[0], ())]

meta = json.loads((VIDEO / 'meta.json').read_text(encoding='utf8'))
SEC, FPS = meta['duration'], meta['fps']
_events = json.loads(subprocess.check_output([
    'node', '--input-type=module', '-e',
    "import {hits} from './shots.js'; console.log(JSON.stringify(hits));"
], cwd=VIDEO))
CUE = {key: np.asarray(row) / FPS if isinstance(row,list) else row / FPS
       for key, row in _events.items()}


def db(level):
    return 10. ** (level / 20.)


def unit(wave):
    return wave / max(.00001, np.std(wave))


def modes(t, freq, pattern, chirp=0., strike=.00064, cutoff=.025):
    """多個自由振動疊合。每一個分音有自己的衰減時間、強度和不協和度。"""
    base = TAU * freq * (t + chirp*.022*(1-np.exp(-t/.022)))
    y = np.zeros(len(t))
    for ratio, weight, decay in pattern:
        if freq * ratio < 17800:
            y += weight * np.sin(base * ratio) * np.exp(-t / decay)
    return y * envelope(t, strike, cutoff)


class Stage(Bus):
    def __init__(self, seed):
        super().__init__(SEC, seed)

    def air(self, at, span, bands, gain, pan=0., attack=.04, fade=.45,
            send=.26, room=1, roughness=.25, width=.54, contour=None):
        """有緩慢亂流的寬頻氣流。用中央訊號保留單聲道的質感，兩翼異步。"""
        t = clock(span)
        env = envelope(t, min(span*.8, attack), min(span*.86, fade))
        if contour is not None:
            env *= contour(t)
        slow = np.clip(1 + roughness*self.noise(t, 3.2, 16.8, 1), .12, 1.98)
        y = np.zeros((2,len(t)))
        for low, high, level in bands:
            mid = self.noise(t, low, high, 3)
            side = self.noise(t, max(low, 112), high, 2) if high > 135 else 0
            y[0] += level * (mid + width * side)
            y[1] += level * (mid - width * side)
        self.put(at, y * (env*slow), gain, pan(t) if callable(pan) else pan,
                 send, room, width=.92)

    def hit_low(self, at, gain, base=48, tail=.58, pan=0., send=.36):
        """下沉的衝擊。基頻留在中央，空間與重量由泛音、扭曲和反射表現。"""
        t = clock(.45+tail*4.17)
        f = base*(.89 + .19*np.exp(-9.4*t) + 1.67*np.exp(-46*t) + .053*np.sin(23*t)*np.exp(-6*t))
        phi = phase(f)
        body = (np.sin(phi) + .34*np.sin(phi*2.01+.13) + .21*np.sin(phi*3.09+.63)
                + .12*np.sin(phi*5.11+1.7)*np.exp(-4.6*t))
        body = np.tanh(body*1.51) * np.exp(-t/tail)
        thump = self.noise(t, 54, 225, 3)*np.exp(-t/(tail*.52))
        knock = self.noise(t, 145, 1250, 3)*np.exp(-t*49)
        y = (.92*body + .23*thump + .19*knock)*envelope(t,.0038,.31)
        self.put(at, y, gain, pan, send)
        self.put(at+.136, band(y,81,490)*.29, gain, -.37, send*.72)
        self.put(at+.259, band(y,60,294)*.22, gain, .51, send*.69)

    def stones(self, at, span, count, gain, pan=0., size=1., spread=.58, wood=False):
        """地面與牆體上的彈跳，一塊碎片的後續碰撞維持其音色。"""
        rng = self.rng
        for _ in range(count):
            u = rng.beta(1.32,2.51)
            pitch = np.clip(rng.lognormal(0,.85)/size, .38, 5.1)
            hz = (266 if wood else 397)*pitch
            t = clock(.126/pitch+.044)
            mass = .012/pitch
            y = modes(t,hz,[(1,.61,mass),(1.42,.42,.69*mass),
                            (2.98,.33,.42*mass),(4.66,.216,.39*mass)],.034)
            y += (.56*self.noise(t, min(3545,hz*.39), min(15466,hz*5.6))
                  * np.exp(-t/(mass*.57)) * envelope(t,.0004,.02))
            direction = pan + spread*rng.uniform(-1,1)
            start = at+span*u
            level = gain*rng.uniform(.18,1.16)*(.79+.41/pitch)
            self.put(start,y,level,direction,.35,0)
            if rng.random()<.39:
                lag = rng.uniform(.038,.17)
                self.put(start+lag,y,level*.44,direction+.026,.26,0)
                self.put(start+1.65*lag,y,level*.19,direction+.063,.21,0)

    def rustle(self, at, duration, level, pan):
        t = clock(duration)
        y = self.noise(t,188,1070)*.76 + .23*self.noise(t,1030,8310)
        y *= .51+.49*np.abs(self.noise(t,42,89))
        env = envelope(t,duration*.31,duration*.55)
        self.put(at,y*env,level,pan,.12,0)

    def riser(self, end, span, gain, freq=57, pan=0.):
        """短弓倒吸。持續增強摩擦的高頻，不以固定節拍循環。"""
        t = clock(span)
        u = t/span
        y = np.zeros_like(t)
        for k in range(4):
            base = freq*2**(k-1)
            phi = phase(base * 2**(u*(.86+.01*k)))
            bow = self.noise(t, base*1.01, base*4.98, 3)
            y += (np.sin(phi) + .3*bow) * (.26+.19*k) * u**(1+k*.48)
        y += self.noise(t,760,3970)*u**5*.39
        self.put(end-span, y*envelope(t,.037,.028), gain, pan, .24,0)
