"""48 kHz 雙聲道音場和樂器演奏。音符和動作的起點以場次內的秒數表示。"""
from functools import lru_cache

import numpy as np
from scipy import signal
from scipy.interpolate import PchipInterpolator

from orchestra import sample

SR = 48000
TAU = 2 * np.pi


def clock(seconds):
    return np.arange(round(seconds * SR)) / SR


def smooth(x):
    u = np.clip(x, 0, 1)
    return u * u * (3 - 2 * u)


def envelope(t, attack=.005, release=.1):
    return smooth(t / attack) * smooth((t[-1] - t) / release)


def band(x, low, high, order=2):
    return signal.sosfilt(signal.butter(order, [low, high], btype='bandpass', fs=SR, output='sos'), x)


def tone(n):
    return 440 * 2 ** ((n - 69) / 12)


def phase(frequencies):
    return np.cumsum(frequencies) * (TAU / SR)


def curve(x, *pairs):
    return PchipInterpolator(*zip(*pairs), extrapolate=False)(np.clip(x, pairs[0][0], pairs[-1][0]))


@lru_cache(maxsize=8)
def hall(decay, channel):
    """由早期反射到較暗的殘響尾巴，保留左右寬度與景深。"""
    rng = np.random.default_rng(8032 + channel)
    t = clock(decay * 1.17)
    air = band(rng.standard_normal(len(t)), 153, 2860) * np.exp(-6.91*t/decay)
    air += .47 * band(rng.standard_normal(len(t)), 2600, 10800) * np.exp(-13*t/decay)
    delay = .006 + .009 * decay
    air *= smooth((t-delay) / (.018 + .015 * decay))
    air *= .81 / np.linalg.norm(air)
    for j, dt in enumerate([.012, .033, .063, .103, .18]):
        i = round(SR * (dt + delay*1.3 + rng.uniform(-.006, .009)))
        air[i] += .47 * (-.8) ** j
    return air.astype(np.float32)


class Bus:
    def __init__(self, seconds, seed):
        self.seconds = seconds
        self.t = clock(seconds)
        self.rng = np.random.default_rng(seed)
        self.dry = np.zeros((2, len(self.t)), dtype=np.float32)
        self.sends = [np.zeros_like(self.dry), np.zeros_like(self.dry)]

    def noise(self, t, low, high, order=2):
        x = band(self.rng.standard_normal(len(t)), low, high, order)
        return x / max(1e-8, np.sqrt(np.mean(x*x)))

    def put(self, at, wave, gain, pan=0, send=.34, room=1, width=.65):
        """等功率聲像。可對每個取樣指定位置和增益，禁用硬截斷的單聲道位移。"""
        start = round(at * SR)
        stop = min(len(self.t), start + wave.shape[-1])
        if stop <= max(0, start):
            return
        angle = (1 + np.clip(pan, -1, 1)) * np.pi / 4
        if wave.ndim == 2 and wave.shape[0] == 2:
            mid, side = (wave[0]+wave[1])*.5, (wave[0]-wave[1])*width*.5
            left, right = mid + side, mid - side
        else:
            left = right = wave.ravel()
        seek = slice(max(-start, 0), stop - start)
        region = slice(max(0, start), stop)
        for c, raw in enumerate((left * np.cos(angle), right * np.sin(angle))):
            samples = (raw * gain)[seek]
            self.dry[c, region] += samples
            if send:
                self.sends[room][c, region] += samples * send

    def print(self, decay=3.3, room=.66):
        for aux, length in zip(self.sends, (room, decay)):
            if not np.any(aux):
                continue
            for ch in range(2):
                source = aux[ch] * .82 + aux[1-ch] * .18
                ir = hall(length, ch)
                self.dry[ch] += signal.oaconvolve(source, ir)[:len(self.t)]
        return self.dry

    def play(self, at, voice, pitch, duration, level, pan=0, attack=.09, release=.26,
             start=0, detune=0, send=.59, shape=None, width=.84):
        y = sample(voice, pitch, duration, SR, start=start, detune=detune)
        t = np.arange(y.shape[1]) / SR
        gain = envelope(t, attack, release) * level
        if shape is not None:
            gain *= shape(t)
        self.put(at, y, gain, pan, send, width=width)

    def hit(self, at, name, gain, pan=0, pitch=0, length=3, send=.53):
        self.play(at, name, 60+pitch, length, gain, pan, .002, min(.7, length*.28), send=send)

    def harp(self, at, n, gain, pan=0, length=2.7):
        self.play(at, 'harp', n, length, gain, pan, .003, .72, send=.61)

    def strings(self, at, notes, duration, amp, dynamic=1, attack=.48, release=.74, swell=0):
        # 低音提琴坐在右側，第一小提琴在左。各聲部稍微錯開下弓的時刻。
        for i, n in enumerate(notes):
            if n is None:
                continue
            inst = 'bass' if n < 36 else ('cello' if n < 51 else 'violas' if n < 64 else 'violins') + str(dynamic)
            pan = {'bass': .18, 'cello': .42, 'violas': .12, 'violins': -.49}[inst.rstrip('12')]
            level = amp * (1.19 if n < 54 else .81 if n > 73 else .96)
            self.play(at + self.rng.uniform(-.021, .024), inst, n, duration, level,
                      pan + self.rng.uniform(-.13, .13), attack * self.rng.uniform(.87, 1.1), release,
                      detune=self.rng.uniform(-.029, .023), send=.64, start=.045,
                      shape=lambda t: 1 - swell + swell*smooth(t/(duration*.75)))

    def key(self, at, pitch, gain, pan=0, glass=False):
        """敲弦的雙弦微拍、琴槌和弦板，玻璃音改用非整數模態。"""
        t = clock(3.4)
        f = tone(pitch)
        y = np.zeros_like(t)
        modes = [(1., 1.), (2.013, .24), (2.718, .092), (4.075, .05)] if glass else [
            (i*np.sqrt(1 + .00013*i*i), a)
            for i, a in enumerate([1, .54, .18, .13, .025, .044, .02, .011], 1)
        ]
        for ratio, weight in modes:
            base = TAU * f * ratio
            life = 1.42 / ratio ** .65
            pair = np.sin(base*t) + .58 * np.sin((base*1.0018+.4)*t)
            y += weight*pair * (.26*np.exp(-23*t) + .74*np.exp(-t/life))
        if not glass:
            y += (.46*self.noise(t, 170, 900) + .08*self.noise(t, 1000, 4200)) * np.exp(-110*t)
        self.put(at, y*envelope(t, .018 if glass else .004, .75), gain, pan, .60)

    def fold(self, at, length, gain, pan, width=.09):
        """先有一小段指腹擦過纖維的摩擦，接著摺痕移動，紙翼向後回彈。"""
        t = clock(length)
        u = t/length
        rng = self.rng
        crinkle = np.zeros_like(t)
        for _ in range(max(6, round(309*length))):
            j = round(len(t) * rng.uniform(.04, .91))
            s = t[:min(1170, len(t)-j)]
            f = rng.uniform(670, 5200)
            wave = np.sin(TAU*f*s) + .64*np.sin(TAU*f*1.67*s+.18)
            crinkle[j:j+len(s)] += wave * np.exp(-s*rng.uniform(335, 1430))*rng.uniform(.09, .41)
        bend = envelope(t, length*.24, length*.58) * (.47 + .76*np.sin(u*np.pi*1.85)**6)
        fibre = self.noise(t, 1080, 4670) + .48*self.noise(t, 5400, 11831)
        local = .46 + .76*np.abs(self.noise(t, 33, 112))
        y = .14*fibre*local + .39*crinkle + .24*self.noise(t, 484, 1414)
        self.put(at-.22*length, y*bend, gain, pan + width*np.sin(u*TAU), .29, 0)
        flutter = (.56*self.noise(t, 118, 590, 3) + .31*self.noise(t, 655, 2832))
        pop = np.exp(-((u-.36)/.098)**2) + .42*np.exp(-((u-.71)/.119)**2)
        self.put(at-.32*length, flutter*pop*envelope(t, .01, length*.13), gain*.73, pan, .21, 0)

    def spray(self, at, duration, level, pan, size=1, count=400, travel=0):
        """一團水珠各有共振腔和短暫撞擊。主音高度和衰減隨氣泡半徑改變。"""
        rng = self.rng
        t = clock(duration+.16)
        grain = np.zeros((2, len(t)))
        for _ in range(count):
            age = rng.beta(1.39, 2.46)
            pos = round(age*duration*SR)
            radius = np.clip(size*rng.lognormal(.31, .91)*(1.28-.75*age), .24, 19)
            f = min(8100, 3192/radius)
            decay = rng.uniform(.86, 1.39) * (.0018 + 8.3/f)
            s = t[:min(len(t)-pos, round(5 * decay * SR))]
            # 物體落水時先排開空氣，小水珠縮緊後音高往上滑。
            rate = rng.uniform(.044, .47)
            phi = TAU*f*(s - rate*decay*(1 - np.exp(-s/decay)))
            y = (np.sin(phi) + .16*np.sin(phi*1.71))*np.exp(-s/decay)
            y += .26*rng.standard_normal(len(s))*np.exp(-s*4.81/decay)
            y *= smooth(s/.00066)*rng.uniform(.17, 1.2)
            g = rng.uniform(-.71, .71)
            grain[0, pos:pos+len(s)] += y*(1+g)
            grain[1, pos:pos+len(s)] += y*(1-g)
        foam = band(grain, 90, 8800, 3)
        foam /= max(np.std(foam), np.max(np.abs(foam))/9, .001)
        self.put(at, foam*envelope(t, .006, .14), level, pan+travel*np.sin(TAU*t/(2*duration)), .29, width=1)

    def bubble(self, at, f, gain, pan, decay):
        t = clock(decay * 7)
        phi = phase(f*(1 - .27*np.exp(-t/(decay*.71)) + .021*t/decay))
        y = (np.sin(phi) + .18*np.sin(2.05*phi)) * np.exp(-t/decay)
        self.put(at, y * envelope(t, min(.0018, decay*.16), decay), gain, pan, .23)

    def rush(self, end, length, gain, pan, low=150, high=1900, send=.21, pitch=1):
        """貼近、擦身、遠離的氣流各自塑形。低頻位於中央，遠端尾流往側邊移動。"""
        t = clock(length)
        x = (t / length - .61) * 3.1
        whoosh = 1 / (1 + 6*x*x)
        f = 191 * pitch * (1 - .37 * np.tanh(x*3))
        phi = phase(f)
        y = self.noise(t, low, high, 3) + .18*self.noise(t, 2300, 9100) * whoosh
        y += (.31*np.sin(phi) + .16*np.sin(phi*1.52)) * whoosh
        self.put(end-.61*length, y*envelope(t, length*.34, length*.25)*whoosh,
                 gain, pan*np.tanh(x*2.62), send)
