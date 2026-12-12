"""《雲山巨城》的演奏與空間。沿用前片的 48 kHz 樂手取樣讀取器與混音台。

箏弦、簫笛氣流、皮鼓與銅鑼在此依音高與力度生成。沒有引用前片的樂句或成品錄音。
"""
from pathlib import Path
import sys

import numpy as np
from scipy import signal

HERE = Path(__file__).resolve().parent
sys.path.insert(1, str(HERE.parents[1] / '009-paper-whale' / 'audio'))
from orchestra import sample
from studio import Bus, SR, TAU, clock, smooth, phase, band, curve, envelope, tone


class Ensemble(Bus):
    def zheng(self, at, n, strength, pan=-.44, bend=0., linger=2.32, soft=False):
        """雙碼之間的弦有微小剛性。由右手撥弦點產生缺失諧波，左手延後按滑。"""
        t = clock(linger)
        rng = self.rng
        pluck = rng.uniform(.139, .241)
        hz = tone(n + rng.uniform(-.018, .018))
        strain = .016 * np.sin(TAU*t*rng.uniform(4.41, 5.6)) * smooth((t-.14)/.23)
        shift = .085*np.exp(-28*t) + bend*smooth((t-.16)/.32) + strain
        drive = phase(hz * 2**(shift/12))
        note = np.zeros_like(t)
        # 弦軸與面板造成延音和拍頻。較高的分音衰退較快。
        for k in range(1, 13 if soft else 18):
            if k*hz > 14300:
                break
            harmonic = k*np.sqrt(1+.000084*k*k)
            vol = np.sin(k*np.pi*pluck) / (k**(1.55 if soft else 1.13))
            fall = np.exp(-t*(.79+.38*k**1.19)*(hz/240)**.32)
            note += vol * np.sin(drive*harmonic+.08*k) * fall
        soundboard = 0
        for f, q in [(202, 12), (367, 23), (536, 28), (799, 20)]:
            a,b = signal.iirpeak(f, q, SR)
            soundboard += signal.lfilter(a,b,note)
        nail = self.noise(t, 1410, 7950) * np.exp(-244*t)
        chink = self.noise(t, 270, 1440) * np.exp(-62*t)
        note = note*.917 + .472*soundboard + .149*chink + (.031 if soft else .126)*nail
        note *= envelope(t, .009 if soft else .0018, min(.61, linger*.32))
        self.put(at, note, strength, pan, .66 if soft else .47)

    def flute(self, at, n, length, strength, pan=.14, attack=.1, scoop=.0, airy=1):
        """以真正的長笛音色保留氣口，再加入氣流、按孔與笛膜共鳴。"""
        t = clock(length)
        f = tone(n)
        freq = self.rng.uniform(4.47, 5.83)
        breath = smooth((t-.024)/.093) * smooth((length-t)/min(.34, length*.6))
        strain = (-scoop*np.exp(-t/.052) - .113*np.exp(-t/.037)
                  + .059*smooth((t-.139)/.22)*np.sin(TAU*freq*t)
                  - .118*smooth((t-length+.14)/.14))
        pitch = 2**(strain / 12.)
        notes = sample('flute', n, length+.25, SR, start=.05)
        seek = np.cumsum(pitch)-pitch[0]
        real = np.interp(seek, np.arange(notes.shape[-1]), np.mean(notes, axis=0))
        phi = phase(f*pitch)
        roll = .31*np.sin(phi) + .079*np.sin(2*phi) + .056*np.sin(3*phi)
        ribbon = np.tanh(1.7*roll + .12*self.noise(t, f*1.71, f*4.49))
        air = self.noise(t, 916, 6371) * (.017+.073*np.exp(-t/.08)) * airy
        vibrato = 1. + .071*np.sin(TAU*freq*t+.51) * breath
        wave = (.82*real+.56*ribbon+.26*roll+air) * vibrato
        wave *= envelope(t, min(length*.24, attack), min(.28,length*.43))
        self.put(at, wave, strength, pan, .75)

    def gong(self, at, n, strength, length=5, pan=.26, pitch_drop=1.):
        """鑼心較晚發聲，邊緣先激起高頻。成對的金屬模態在殘響裡相互拍動。"""
        t = clock(length)
        f = tone(n)
        y = np.zeros_like(t)
        pairs = ((1,.81,1.69), (1.347,.26,1.37), (2.012,.41,1.72), (2.427,.21,.83),
                 (3.043,.33,1.14), (3.657,.18,.92), (4.72,.17,.69), (5.431,.109,.68),
                 (7.233,.083,.57), (9.27,.082,.44), (11.736,.064,.34))
        for ratio, weight, life in pairs:
            delay = .157/ratio
            q = f*ratio
            rise = 1-np.exp(-t/delay)
            theta = TAU*q*(t+.011*pitch_drop*(1-np.exp(-t/.229)))
            modes = np.sin(theta) + .56*np.sin(theta*(1+.0021*ratio**.27)+.59)
            y += weight * rise * modes * np.exp(-t/life)
        y += (.23*self.noise(t, 263, 1423)+.102*self.noise(t, 1824, 7670))*np.exp(-13*t)
        self.put(at, y*envelope(t, .005, .88), strength, pan, .81)

    def drum(self, at, n, strength, pan=0, edge=False, deep=False):
        t = clock(1.7)
        f = tone(n)
        force = self.rng.uniform(.92,1.14)
        # 鼓心的張力在起音後鬆開，保留木槌碰皮的短響。
        theta = TAU*f*(t+.019*force*(1-np.exp(-34*t)))
        modes = [(1,1,5.7), (1.596,.47,7.63), (2.135,.31,11.9), (2.644,.217,21.), (3.8,.11,36)]
        drum = sum(np.sin(theta*k)*a*np.exp(-t*r) for k,a,r in modes)
        stick = (.54*self.noise(t, 226, 1052)+(.28 if edge else .078)*self.noise(t, 920, 6820))
        y = drum + stick * np.exp(-t*64)
        self.put(at, y*envelope(t,.002,.37), strength, pan, .488)
        if deep:
            self.hit(at-.008, 'drum', strength*.64, pan*.4, -2.5)
        self.hit(at+.006, 'tap' if edge else 'mallet', strength*(.511 if edge else .41), pan, self.rng.uniform(-4,2), 1.51)
