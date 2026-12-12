"""《紙鯨》穿海試片的原創聲音。以 Python 3、NumPy、SciPy 及 FFmpeg 重製 tide.mp3。"""

import subprocess
from pathlib import Path

import numpy as np
from scipy import signal
from scipy.interpolate import PchipInterpolator
from scipy.ndimage import maximum_filter1d


SR = 48000
TAU = 2 * np.pi
T = np.arange(15 * SR) / SR
RNG = np.random.default_rng(74109)
MIX = np.zeros((2, len(T)))
ROOM = np.zeros_like(MIX)
SEA = np.zeros_like(MIX)


def clock(seconds):
    return np.arange(round(seconds * SR)) / SR


def smooth(x):
    u = np.clip(x, 0, 1)
    return u * u * (3 - 2 * u)


def fade(t, attack, release):
    return smooth(t / attack) * smooth((t[-1] - t) / release)


def band(x, low, high):
    sos = signal.butter(2, [low, high], btype='bandpass', fs=SR, output='sos')
    return signal.sosfilt(sos, x)


def noise(t, low, high):
    x = band(RNG.standard_normal(len(t)), low, high)
    return x / np.sqrt(np.mean(x*x))


def note(n):
    return 440 * 2 ** ((n - 69) / 12)


def phase(frequencies):
    return np.cumsum(frequencies) * (TAU / SR)


def place(at, wave, gain, pan=0, space=SEA, send=0.32):
    """持續音的方位可隨運鏡改變。近處紙聲和遠處潮音有各自的殘響。"""
    i = round(at * SR)
    n = min(len(T) - i, len(wave))
    if n <= 0:
        return
    angle = (1 + np.asarray(pan)) * np.pi / 4
    stereo = np.array([np.cos(angle), np.sin(angle)]) * gain
    if stereo.ndim == 1:
        stereo = stereo[:, None]
    signal_lr = (wave * stereo)[:, :n]
    MIX[:, i:i+n] += signal_lr
    space[:, i:i+n] += signal_lr * send


def key(at, pitch, gain, pan, glass=False):
    """絨氈敲弦的雙弦微拍、琴槌與弦板。玻璃音改用非整數振動模態。"""
    t = clock(3.4)
    f = note(pitch)
    y = np.zeros_like(t)
    modes = [(1., 1.), (2.013, .24), (2.718, .092), (4.075, .05)] if glass else [
        (i * np.sqrt(1 + .00013 * i*i), a)
        for i, a in enumerate([1, .54, .18, .13, .025, .044, .02, .011], 1)
    ]
    for ratio, weight in modes:
        base = TAU * f * ratio
        life = 1.42 / ratio ** .65
        pair = np.sin(base*t) + .58 * np.sin((base*1.0018 + .4) * t)
        y += weight * pair * (.26*np.exp(-23*t) + .74*np.exp(-t/life))
    if not glass:
        y += (.46 * noise(t, 170, 900) + .08 * noise(t, 1000, 4200)) * np.exp(-110*t)
    place(at, y * fade(t, .018 if glass else .005, .75), gain, pan, send=.60)


def bow(at, pitch, length, gain, pan, attack=.65):
    """同一聲部由三把琴各自起弓。琴身共鳴隨弦的音域改變。"""
    t = clock(length)
    f = note(pitch)
    for shift in (-.43, .10, .38):
        vibrato = np.sin(TAU*RNG.uniform(4.25, 5.42)*t + RNG.uniform(0, TAU))
        drift = .002 * np.sin(TAU*RNG.uniform(.40, .66)*t)
        phi = phase(f*(1 + shift*.008 + drift + .0037*vibrato*smooth(t/.5)
                       - .015*np.exp(-t/.081)))
        y = np.zeros_like(t)
        for h in range(1, min(20, int(4900/f))):
            hz = f*h
            body = .82 + .38*np.exp(-((hz-410)/240)**2) + .57*np.exp(-((hz-1600)/520)**2)
            y += np.sin(h*phi + RNG.uniform(0, TAU)) * body / h ** 1.36
        y += .029 * noise(t, 720, 3700)
        env = fade(t, attack * RNG.uniform(.84, 1.08), min(length*.6, 1.20))
        env *= 1 + .083*np.cos(TAU*.83*t+shift) + .022*vibrato
        place(at+RNG.uniform(0, .045), y * env, gain*.56, pan + shift*.56, send=.53)


def fold(at, length, gain, pan):
    """紙面擦動、纖維微裂和紙翼彈回是三種不同時間尺度的聲音。"""
    t = clock(length)
    friction = noise(t, 640, 2800) + .35*noise(t, 3700, 9100)
    creases = np.zeros_like(t)
    for _ in range(round(260*length)):
        position = RNG.beta(1.35, 2.9)
        j = round(position * len(t))
        s = t[:min(790, len(t)-j)]
        crack = np.sin(TAU * RNG.uniform(1100, 7000) * s) * np.exp(-s*RNG.uniform(520, 1750))
        creases[j:j+len(s)] += crack * RNG.uniform(.16, 1.45)
    flap = noise(t, 140, 420) * np.exp(-20*t) + .62*noise(t, 370, 1150)*np.exp(-12*t)
    y = .23*friction * (.25 + np.abs(noise(t, 21, 77))) + .72*creases + flap
    place(at, y*fade(t, .009, length*.76), gain, pan + .10*np.sin(TAU*t/length), ROOM, .30)


def bubble(at, f, gain, pan, decay):
    t = clock(decay*7)
    phi = phase(f*(1 - .32*np.exp(-t/(decay*.66)) + .036*t/decay))
    y = (np.sin(phi) + .19*np.sin(2.05*phi)) * np.exp(-t/decay)
    place(at, y * fade(t, min(.002, decay*.16), decay), gain, pan, send=.22)


def whale():
    # 觸水後由胸腔的低頻漸漸打開上方泛音，隨後遠處有一聲較暗的回應。
    t = clock(4.55)
    melody = PchipInterpolator([0, .50, 1.08, 1.84, 2.45, 3.36, 3.82, 4.55],
                               [72, 92, 110, 115, 146.83, 142, 111, 96])
    f = melody(t) * (1 + .009*np.sin(TAU*3.8*t) + .003*noise(t, 2, 13))
    phi = phase(f)
    open_mouth = smooth(t/1.5) * smooth((4.35-t)/1.6)
    y = .76*np.sin(phi) + .61*np.sin(phi*2) + .25*np.sin(phi*3)
    y += open_mouth * (.37*np.sin(4*phi+.44) + .12*np.sin(5*phi) + .08*np.sin(7*phi))
    y += .052*noise(t, 140, 680)
    y *= fade(t, .78, 1.28) * (1 - .42*np.exp(-((t-1.63)/.25)**2))
    place(8.15, y, .15, .32*np.cos(.8*t), send=.71)
    place(9.61, band(y, 100, 460), .034, .52, send=.88)


def score():
    # 三摺的節奏為 0.45、0.65 秒，對應 A、D、E。穿海後弓弦把時值拉長一倍。
    for at, length, vol, x, p in [(.55, .21, .095, -.33, 57),
                                   (1., .16, .080, -.13, 62),
                                   (1.65, .31, .091, .18, 64)]:
        fold(at, length, vol, x)
        key(at+.034, p, .053, x*.66)
    for p, pan in [(35, -.03), (54, .22), (59, -.36), (69, .38)]:
        bow(0, p, 3.56, .041, pan)
    key(2.47, 54, .05, .11)
    key(2.94, 71, .028, -.48, True)
    for p, pan in [(43, 0), (50, -.12), (59, .28), (66, -.19)]:
        bow(2.52, p, 2.19, .039, pan)
    fold(3.69, .51, .049, .45)

    # 逆著漣漪展開的聲音，入水前所有弓弦先收住。
    key(4.846, 76, .040, .24, True)
    key(5.18, 69, .047, -.35)
    key(5.68, 59, .043, -.17)
    key(5.91, 62, .033, .18)
    for i, p in enumerate([33, 45, 52, 59, 64, 69]):
        bow(5.09+.135*i, p, 2.52-.135*i, .046, (-1)**i*.11*i, .87)
    for at, length, pitches in [
        (8.29, 2.90, [31, 50, 59, 66]), (10.46, 2.59, [35, 54, 62, 69]),
        (12.03, 2.83, [38, 45, 57, 64, 66]),
    ]:
        for i, p in enumerate(pitches):
            bow(at, p, length, .071 if i < 3 else .050, (-1)**i*.13*i)
    for at, p, length, pan in [(8.36, 69, 1.54, -.44), (9.26, 74, 1.98, -.25),
                               (10.56, 76, 2.48, .14), (12.35, 78, 2.17, .35)]:
        bow(at, p, length, .107, pan, .4)
        key(at+.31, p-12, .048, -pan)
    key(12.49, 50, .090, -.08)
    for i, (at, p) in enumerate([(12.55, 81), (13., 86), (13.65, 88)]):
        key(at, p, .045-.009*i, .54-.39*i, True)


def water():
    # 遠處潮汐的低頻始終在中央，兩側的風與飛沫則彼此獨立。
    surf = np.interp(T, [0, 2.1, 3.95, 4.66, 5.42, 6.58, 7.54, 7.69, 8.75, 12, 15],
                     [.35, .64, .92, .13, .43, .90, 1.7, .96, .65, .89, .20])
    place(0, noise(T, 37, 145)*surf, .035, send=.08)
    for side in [-1, 1]:
        wind = noise(T, 225, 890) + .31*noise(T, 1050, 6100)
        place(0, wind*surf*(1+.14*noise(T, 1, 6)), .016, side*.83, send=.15)
        t = clock(1.38)
        rush = noise(t, 140, 600) + .42*noise(t, 600, 2900) + .21*noise(t, 3500, 9800)
        place(6.32, rush*fade(t, 1.21, .13), .089, side*.58-.38*np.cos(2.48*t), send=.24)

    # 尾尖碰到倒掛海面。主水滴之後有幾圈較輕的回波。
    bubble(4.8, 672, .27, .25, .055)
    bubble(4.821, 1240, .094, .15, .021)
    for i in range(14):
        dt = RNG.uniform(.01, .52)
        bubble(4.8+dt, RNG.uniform(1160, 2960), .061*np.exp(-dt*6), .2+RNG.uniform(-dt, dt), .012)
    for i, dt in enumerate([0, .135, .308, .54]):
        t = clock(.13)
        place(4.8+dt, noise(t, 630, 6300)*fade(t, .005, .12), .047/(1+i), .21-.14*i)

    # 膜面破裂的短高頻與較長的水下壓力波。
    t = clock(1.45)
    phi = phase(46 + 91*np.exp(-t/.067))
    impact = np.sin(phi) + .21*np.sin(2*phi) + .33*noise(t, 39, 155)
    place(7.55, impact*fade(t, .014, .86)*np.exp(-t/.47), .34, send=.16)
    for side in [-1, 1]:
        foam = .64*noise(t, 155, 660) + .54*noise(t, 980, 6400)*np.exp(-t/.06)
        place(7.55, foam*fade(t, .01, .62)*np.exp(-t/.25), .14, side*.61, send=.13)
        for _ in range(86):
            dt = min(RNG.exponential(1.31), 4.5) + RNG.uniform(.012, .19)
            f = np.exp(RNG.uniform(np.log(185), np.log(2740)))
            pan = side*.57*np.cos(dt*1.34) + RNG.uniform(-.35, .35)
            bubble(7.58+dt, f, RNG.uniform(.018, .082)*np.exp(-dt/3.0), pan, .003+5.5/f)
    whale()


def reverb(source, decay, distance):
    # 短反射定方位，殘響的高音比低音早消散。左右聲道保留部分共用的直接音。
    t = clock(decay*1.28)
    for side in range(2):
        early = [.016, .033, .061, .081] if side else [.024, .043, .053, .105]
        ir = (noise(t, 130, 1900)*np.exp(-6.91*t/decay) +
              .37*noise(t, 1600, 8100)*np.exp(-12*t/decay)) * smooth((t-distance)/.06)
        ir *= .72 / np.linalg.norm(ir)
        for i, dt in enumerate(early):
            ir[round(SR*(dt+distance))] += .38 * .75**i
        dry = source[side]*.77 + source[1-side]*.23
        MIX[side] += signal.fftconvolve(dry, ir)[:len(T)]


def master():
    reverb(ROOM, .61, .003)
    reverb(SEA, 3.42, .047)
    # 鏡頭越過海面後迅速壓低高頻，再讓氣泡和弦樂打開水下空間。
    deep = smooth((T-7.565)/.056) * (1 - smooth((T-8.20)/1.45))
    y = band(MIX, 29, 18000)
    y += deep * (band(y, 27, 540) - y)
    y *= fade(T, .20, 1.48)
    # 左右共用增益，保護水滴與浪頭的瞬態，避免限制器拉動音像。
    y *= .151 / np.sqrt(np.mean(y*y))
    peak = maximum_filter1d(np.max(np.abs(y), axis=0), int(.094*SR))
    gain = np.minimum(1, .765/np.maximum(peak, 1e-8))
    gain = signal.sosfiltfilt(signal.butter(2, 17, fs=SR, output='sos'), gain)
    return y * np.minimum(1, gain)


if __name__ == '__main__':
    score()
    water()
    pcm = master().T.astype('<f4').tobytes()
    subprocess.run([
        'ffmpeg', '-hide_banner', '-loglevel', 'error', '-y', '-f', 'f32le', '-ar', str(SR),
        '-ac', '2', '-i', 'pipe:0', '-c:a', 'libmp3lame', '-b:a', '256k',
        '-metadata', 'title=紙鯨・穿海', str(Path(__file__).with_name('tide.mp3'))
    ], input=pcm, check=True)
