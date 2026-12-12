"""穿過懸海，從 01:36.00 起算。三條聲軌保留獨立的空間與動態。"""
import numpy as np

from studio import Bus, SR, TAU, band, clock, curve, envelope, phase, smooth

LENGTH = 23.5


def score():
    b = Bus(LENGTH, 9124)
    # 三摺音型藏在低音絃。海面壓近時，上方只留一根微顫的高音。
    for at, n, vol, pan in [(.55, 45, .077, -.43), (1, 50, .076, -.27), (1.65, 52, .081, .18)]:
        b.harp(at+.02, n, vol, pan)
        b.key(at+.01, n+12, .037, pan*.64)
    b.strings(.04, [35, 42, 54], 3.37, .046, 1, .76, .89, .22)
    b.play(.42, 'trill', 66, 3.06, .026, -.41, .77, 1.36)
    b.play(1.36, 'horn1', 47, 2.11, .032, .29, .74, .89)
    b.strings(2.38, [31, 43, 59, 62], 2.01, .048, 1, .54, .53)
    b.harp(2.52, 71, .031, .32)
    b.play(2.81, 'flute', 69, .78, .026, .21, .15, .33, start=.12)
    b.play(3.40, 'flute', 66, .98, .027, .17, .16, .47, start=.1)

    # 接觸點不疊高音。等波紋擴展，豎琴和泛音反向上行。
    for i, n in enumerate([57, 64, 69, 71, 76, 81]):
        b.harp(5.107 + i*.107, n, .047 - i*.003, .55-.18*i)
    b.strings(5.31, [33, 45, 52, 59, 64], 2.04, .049, 2, 1.05, .22, .55)
    b.play(5.44, 'trill', 76, 1.92, .027, -.62, 1.15, .28)
    b.play(5.82, 'horn2', 52, 1.54, .053, .11, .92, .22)
    b.hit(5.53, 'roll', .047, .04, -2, 1.84)
    b.hit(6.5, 'mallet', .082, -.36, -3)
    b.hit(6.54, 'drum', .051, .07, -4)
    b.hit(6.72, 'tap', .061, .41, 1)
    b.hit(6.93, 'tap', .068, -.27, 4)

    # 入水之後先讓鯨歌唱出主音，魚群帶進遠處號角。展開時把三音拉長一倍。
    b.strings(8.84, [31, 38, 50, 59], 2.81, .041, 1, .99, .7, .44)
    b.play(9.31, 'horn1', 57, 1.27, .044, .26, .32, .48)
    for i, n in enumerate([47, 54, 59, 62, 66, 69, 71, 78]):
        b.harp(9.39 + i*.103, n, .034, -.68+.079*i)
    b.strings(10.31, [35, 42, 54, 62, 66], 2.27, .05, 2, .56, .67, .28)
    b.strings(11.95, [31, 43, 50, 59, 66], 2.53, .049, 2, .5, .82, .18)
    b.strings(13.55, [38, 45, 54, 61, 64], 2.36, .044, 1, .6, .88)
    for at, n, length, level in [(9.08, 69, 1.53, .056), (9.99, 74, 2.06, .078),
                                 (11.29, 76, 1.12, .083), (12.05, 78, 1.61, .087),
                                 (13.17, 76, 1.04, .064), (13.87, 73, 1.88, .053)]:
        b.play(at, 'violins2', n, length, level, -.47, min(.41, length*.29),
               min(.67, length*.32), start=.075, send=.69)
        b.play(at+.024, 'horn2', n-12, length, level*.68, .31, .25, .49, start=.068)
    b.hit(10.27, 'brush', .028, -.3, -2)
    b.hit(10.33, 'mallet', .056, .08, -4)
    b.hit(11.67, 'roll', .029, .24, 2, .91)
    b.hit(12.37, 'boom', .039, -.38, -3, 3.66)
    b.hit(12.38, 'drum', .081, .08, -3)
    b.hit(12.43, 'bells', .018, .68, 5)
    for j, n in enumerate([47, 54, 59, 62, 66, 71, 74, 78, 81]):
        b.harp(11.79 + j*.076, n, .039 + .013*(j == 8), .5 - .09*j)
    for at, n, x in [(12.55, 81, .38), (13., 86, -.08), (13.65, 88, -.56)]:
        b.play(at, 'glass', n, 1.92, .014, x, .007, .72, send=.94)
        b.harp(at, n-12, .045, -x)
    b.strings(15.03, [33, 45, 52, 59, 62], 2.58, .036, 1, .49, .71)
    b.strings(16.92, [35, 42, 54, 62, 69], 2.89, .038, 1, .65, .66)
    b.strings(19.15, [31, 43, 50, 59], 3.2, .031, 1, .47, 1.33)
    for i, n in enumerate([81, 78, 76, 74, 69, 71, 74, 76]):
        b.harp(15.18+i*.436, n, .046-.002*i, -.53*np.cos(.64*i))
    for at, n, length in [(15.04, 76, 1.18), (15.78, 73, .94), (16.44, 69, .81),
                          (16.97, 71, 1.44), (18, 66, 1.26), (18.9, 62, 2.5)]:
        b.play(at, 'flute', n, length, .051, .16, .28, .41, start=.124, send=.75)
    y = b.print(3.76)
    quiet = curve(b.t, (0, 1), (3.97, .84), (4.58, .035), (4.95, .065), (5.42, 1),
                  (7.02, .88), (7.35, .02), (8.48, .01), (9.31, .66), (10.2, .77),
                  (13.5, .81), (16, .96), (21, .8), (23.5, 0))
    return y * quiet


def ambience():
    b = Bus(LENGTH, 10912)
    t = b.t
    roll = curve(t, (0, .53), (1.3, 1.16), (2.8, .61), (3.5, .95), (4.49, .18), (4.76, .07),
                 (5.48, .42), (6.5, .77), (7.19, 1.55), (7.35, .03), (7.56, .64),
                 (8.62, 1.29), (10.18, .83), (12.47, 1.24), (16, .54), (20, .81), (23.5, 0))
    b.put(0, b.noise(t, 34, 91, 3)*roll, .029, send=.11)
    b.put(0, np.sin(phase(36.74 + .46*np.sin(t*.6)))*roll, .034, send=.08)
    for side in [-1, 1]:
        wind = b.noise(t, 115, 584) + .23*b.noise(t, 740, 3700) + .048*b.noise(t, 4680, 11600)
        gusts = .81 + .22*np.sin(.52*t + side) + .18*b.noise(t, .6, 3.3)
        b.put(0, wind * gusts * roll, .019, .77*side, .29)
        # 海面下的碎浪由小簇噪聲形成。遠處比近處的反射更早到達另一耳。
        for j in range(59):
            at = b.rng.uniform(0, 7.2)
            life = b.rng.uniform(.028, .27)
            s = clock(life)
            wave = b.noise(s, 670, 3900) * envelope(s, .32*life, .59*life)
            b.put(at, wave, b.rng.uniform(.001, .011)*roll[int(at*SR)], side*b.rng.uniform(.16, .96), .37)
        tide = b.noise(t, 409, 1310) + .24*b.noise(t, 1370, 3300)
        b.put(0, tide * smooth((t-8.2)/1.51) * roll, .011, .89*side, .42)
    y = b.print(4.6)
    return y*envelope(t, .23, 1.74)


def whale_call(b, at, gain, pan=1, lower=0):
    """胸腔基頻與稍微游離的上方泛音有獨立呼吸，回聲從另一側靠近。"""
    t = clock(5.34)
    f = curve(t, (0, 49), (.6, 88), (1.24, 101.3), (1.88, 109.8), (2.36, 111.6),
              (2.87, 146.3), (3.17, 143.5), (3.96, 117.9), (4.21, 92), (5.35, 61))
    f *= 2**(lower/12) * (1 + .009*np.sin(TAU*4.13*t) + .004*b.noise(t, 2, 12))
    p = phase(f)
    lift = smooth(t/1.42) * smooth((4.56-t)/1.38)
    glide = phase(f * curve(t, (0, 4.07), (.85, 3.86), (1.9, 4.04), (3.24, 4.71), (4.62, 3.52)))
    y = .77*np.sin(p) + .54*np.sin(2*p+.52) + .22*np.sin(3*p+.04)
    y += lift * (.41*np.sin(glide) + .12*np.sin(glide*2.022) + .065*np.sin(p*7.18))
    y += .079*b.noise(t, 145, 691) * (.67 + .22*np.sin(t*9))
    breath = 1 - .44*np.exp(-((t-1.58)/.24)**2) - .32*np.exp(-((t-3.42)/.31)**2)
    y *= envelope(t, .71, 1.62)*breath
    b.put(at, y, gain, pan*.45*np.cos(.96*t), .71)
    b.put(at+1.05, band(y, 100, 460), gain*.29, -.56*pan, .82)


def surf(b, at, gain, pan, length, amount):
    """破裂、碎浪、液體中的含氣空腔。不同粒徑的氣泡分布在三個頻帶。"""
    rng = b.rng
    t = clock(length)
    for side in [-1, 1]:
        pulse = .62 + .35*np.abs(b.noise(t, 11, 43))
        rough = b.noise(t, 120, 566) + .83*b.noise(t, 573, 2780) + .39*b.noise(t, 3430, 13430)
        y = rough * pulse * envelope(t, .005, .68*length) * np.exp(-t*3.96/length)
        b.put(at+.002*(side+1), y, gain*.67, pan + side*.36*(1 + np.tanh(4*t-.8)), .25)
    for _ in range(amount):
        dt = rng.exponential(.36)*length
        if dt > length*1.4:
            continue
        f = np.exp(rng.uniform(np.log(221), np.log(5836)))
        life = rng.uniform(.002, .007) + 3.6/f
        level = gain*rng.uniform(.061, .35)*np.exp(-dt/length*1.84)
        b.bubble(at+dt, f, level, pan+rng.uniform(-.81, .81), life)


def foley():
    b = Bus(LENGTH, 14509)
    rng = b.rng
    for at, length, level, x in [(.55, .206, .112, -.52), (1., .15, .105, -.28), (1.65, .268, .118, .18)]:
        b.fold(at, length, level, x)
        b.fold(at+.044, length*.55, level*.41, x+.26)
    b.rush(2.61, 1.69, .055, .74, 72, 528, .47, .73)
    b.fold(2.84, .51, .048, .57)
    b.rush(3.48, .87, .065, -.77, 134, 1150)
    b.fold(3.56, .27, .054, .38)
    b.rush(4.35, .89, .017, .21, 3140, 8070, .51, 1.43)

    # 先近乎無聲，再出現一小口水。讓音色從脆裂變成吸水後的黏連。
    b.spray(4.797, .31, .049, .26, 1.68, 84, .12)
    b.spray(4.856, .61, .022, .19, .78, 156, -.29)
    b.bubble(4.813, 562, .181, .32, .047)
    b.bubble(4.826, 1297, .064, .19, .022)
    for dt, gain in [(.09, .038), (.24, .054), (.49, .036), (.71, .031)]:
        b.bubble(4.8+dt, 1744-1303*dt, gain, .32-.53*dt, .018)
    b.fold(4.943, .54, .045, .08)
    b.fold(5.415, .36, .06, -.24)
    b.spray(5.67, .33, .021, .28, 1.23, 46)
    b.bubble(5.848, 748, .084, .25, .026)
    # 兩聲沉在紙內的心跳，第二下連到拍尾。
    for at, vol in [(4.09, .13), (4.29, .067), (5.87, .18), (6.05, .096), (6.34, .14)]:
        t = clock(.46)
        y = np.sin(phase(48 + 51*np.exp(-42*t))) + .32*b.noise(t, 53, 126)
        b.put(at, y*envelope(t, .013, .26)*np.exp(-10*t), vol, -.06, .18)
    b.rush(6.49, 1.28, .073, .76, 123, 960, .29, .71)
    b.fold(6.47, .47, .127, .36, .42)
    b.fold(6.68, .3, .114, -.28)
    b.rush(6.97, .99, .074, -.93, 79, 780, .18, .65)
    surf(b, 7.089, .049, -.23, .47, 121)
    b.spray(7.072, .43, .093, -.34, 3.66, 702, .26)
    b.spray(7.127, .3, .047, .12, 1.19, 461, .71)
    b.rush(7.23, .62, .063, .9, 244, 2204, .25, 1.31)
    t = clock(1.04)
    pull = phase(53 + 260 * t**5)
    b.put(6.35, np.sin(pull)*envelope(t, .92, .14), .072, .02, .17)
    y = b.print()
    # 水下的壓力波要在空白後到達。前一事件的殘響也一起截斷，聽得見落差。
    y *= 1 - .963*smooth((b.t-7.27)/.144)
    impact = Bus(LENGTH, 32087)
    t = clock(2.14)
    p = phase(42 + 107*np.exp(-t/.056) + 17*np.exp(-t/.59))
    thump = np.sin(p)+.31*np.sin(2*p+.48)+.24*np.sin(3*p+.71) + .38*impact.noise(t, 38, 173)
    thump = np.tanh(1.35*thump) * envelope(t, .009, 1.33)*np.exp(-t/.597)
    impact.put(7.548, thump, .68, -.022, .12)
    # 紙面破風與水膜碎裂比最低頻早數毫秒，讓小型喇叭也聽得見撞擊的前緣。
    impact.fold(7.545, .117, .161, -.17)
    impact.spray(7.526, .19, .119, -.08, 1.44, 367, .23)
    impact.spray(7.534, .71, .169, .08, 5.48, 1024, -.06)
    impact.spray(7.654, 1.36, .084, -.26, 8.91, 561, .62)
    impact.spray(7.881, 1.65, .047, .36, 3.72, 719, -.27)
    surf(impact, 7.543, .134, .03, .93, 464)
    for side in (-1, 1):
        front = impact.noise(t, 120, 610, 3) + .83*impact.noise(t, 650, 5200)*np.exp(-t/.081)
        impact.put(7.555 + .003*side, front*envelope(t, .008, 1.03)*np.exp(-t/.27), .103, side*.46, .19)
        body = impact.noise(t, 65, 308) * (.72+.36*impact.noise(t, 2, 13))
        impact.put(7.61, body*envelope(t, .23, 1.4)*np.exp(-t/.88), .121, side*.68, .29)
        for _ in range(217):
            dt = min(rng.exponential(1.52), 5.42)
            f = np.exp(rng.uniform(np.log(149), np.log(3368)))
            pan = side*.78*np.cos(dt*1.78) + rng.uniform(-.16, .16)
            impact.bubble(7.64+dt, f, rng.uniform(.02, .086)*np.exp(-dt/2.83), pan, .003+5.5/f)
    whale_call(impact, 7.93, .168)
    whale_call(impact, 15.05, .074, -1, -5)
    # 翻轉時三股魚群分別由遠而近掠過，尾鰭是低沉水響，魚鱗帶一點亮音。
    for j, at in enumerate([9.59, 10.49, 11.97, 12.52, 14.47, 16.07, 18.8, 20.43]):
        pan = -1 if j % 2 else 1
        impact.rush(at, 1.92 if j % 3 else .82, (.041, .062, .045, .031, .024, .019, .017, .015)[j],
                    .83*pan, 108+j*11, 813-j*43, .46, .71)
        impact.spray(at-.28, .63, .013 if j < 4 else .006, -.45*pan, 2.12, 52, .82*pan)
        for _ in range(25):
            dt = rng.normal(.08, .198)
            f = rng.choice([1174.66, 1318.5, 1760, 2217.4, 2349, 2959.9])
            impact.bubble(at+dt, f*rng.uniform(.87, 1.1), .016, pan*np.tanh(dt*7), .008)
    return (y + impact.print(4.04))*envelope(b.t, .18, 1.64)


def compose():
    return np.asarray([score(), ambience(), foley()], dtype=np.float32)
