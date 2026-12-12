"""無配音音景。雨、木料、傘骨、魚、水泵、紙張與金屬均由振動模態和噪聲生成。"""
import numpy as np

from studio import Bus, SR, TAU, band, clock, curve, envelope, phase, smooth, tone
from crossing import surf, whale_call


def ring(b, at, f, gain, pan, material='wood', decay=.45, room=0):
    modes = {
        'wood': [(1, 1), (1.94, .38), (3.81, .12), (6.1, .1)],
        'iron': [(1, .88), (1.43, .61), (2.62, .41), (3.96, .19), (5.84, .22), (7.28, .08)],
        'glass': [(1, 1), (2.48, .23), (4.21, .14), (5.31, .063)],
        'paper': [(1, .91), (1.34, .53), (1.69, .14), (2.17, .19), (3.46, .12)],
        'tile': [(1, 1), (1.76, .44), (2.14, .17), (3.27, .27), (5.68, .12)],
    }
    t = clock(decay*2.36)
    y = np.zeros_like(t)
    for ratio, amount in modes[material]:
        if f*ratio > 16000:
            continue
        phi = TAU * f * ratio*t
        y += amount*np.sin(phi)*np.exp(-t*3.7/decay*ratio**.34)
    y += (.47*b.noise(t, 320, 1830)+.38*b.noise(t, 2700, 11200))*np.exp(-t*162)
    b.put(at, y*envelope(t, .0017, .41*decay), gain, pan, .38, room)


def spatter(b, at, seconds, gain, pan, density, low, high, direction=0, decay=.011, send=.28):
    """小水點敲擊硬表面。每一次先有寬頻的接觸聲，再由材料的一小段餘振接手。"""
    t = clock(seconds)
    pulse = np.zeros_like(t)
    random = b.rng
    for i in range(density):
        start = int(len(t) * random.beta(1.15, 2.41)) if i else 0
        life = decay*random.uniform(.37, 1.42)
        s = t[:min(len(t)-start, round(5.1*life*SR))]
        pitch = random.uniform(low, high)
        attack = random.standard_normal(len(s))
        attack *= .47 + .96*np.exp(-s/(life*.19))
        hit = attack + .67*np.sin(TAU*pitch*(s+.0003*np.exp(-s/.003)))
        hit *= np.exp(-s/life) * smooth(s/.0004)
        pulse[start:start+len(s)] += hit*random.uniform(.17, 1.08)**2
    pulse = band(pulse, low*.59, min(16300, high*1.64), 3)
    pulse /= max(.001, 1.36 * np.std(pulse), np.max(np.abs(pulse)) / 7.5)
    pan = pan + direction * smooth(t/(.89*seconds))
    b.put(at, pulse * envelope(t, .001, min(.06, seconds*.27)), gain, pan, send, 0)


def calls(b, positions):
    for at, pan, f, gain in positions:
        for j in range(3):
            t = clock(.102+j*.029)
            u = t/t[-1]
            pitch = f * (1-.167*j)*(1+.21*np.sin(u*3.67)-.053*u+.009*np.sin(114*t))
            y = np.sin(phase(pitch)) + .16*np.sin(phase(2.07*pitch))
            b.put(at+.187*j, y * envelope(t, .021, .059), gain*(1-.18*j), pan+.056*j, .89)


def wind(b, shape, low, high, gain, at=0):
    t = clock(shape[-1][0])
    bed = curve(t, *shape)
    for side in (-1, 1):
        eddies = .81+.22*np.sin(1.3*t+side)+.174*b.noise(t, .93, 4.2)
        wave = b.noise(t, low, high, 3) + .19*b.noise(t, 1250, 4200)
        b.put(at, wave*bed*eddies*envelope(t, .49, .96), gain, .81*side, .31, 0)


def covered():
    """近處的桌面反射加上巷外的長殘響。水泵的轉速先降再回升，最後完全咬空。"""
    b = Bus(52.5, 3295)
    wind(b, [(0, .63), (6, .81), (13, .51), (20, .88), (25, 1.07), (26.3, .38),
             (31.95, .57), (32.37, 1.32), (38, .82), (44, 1.74), (46, .69), (52.5, 0)], 108, 687, .017)
    for n, x in [(1, .66), (2, -.33), (3, -.59), (5, .41), (7, .28)]:
        t = clock(21.49)
        f = 59.98*n + .34*np.sin(t*1.2)
        b.put(0, np.sin(phase(f))*envelope(t, 1., 4.24), .0093/n**.41, x, .13, 0)
    for at, n, x, vol in [(1.04, 86, .47, .026), (1.49, 81, .37, .024), (7.54, 78, -.62, .027),
                          (12.17, 76, .51, .018), (17.92, 81, .55, .021), (43.83, 74, -.55, .026),
                          (46.5, 78, -.7, .029), (47.78, 69, .73, .027), (49.08, 86, .78, .033)]:
        ring(b, at, tone(n), vol, x, 'glass', 1.32, 1)
    calls(b, [(4.19, -.6, 2813, .009), (9.8, .31, 2212, .013), (10.84, -.72, 2722, .011),
              (32.52, .62, 2390, .009), (36.86, -.51, 2952, .007), (44.73, .53, 2614, .013)])
    # 騎樓底下由遠而近的空轉聲。轉速控制葉片震動、嘶聲和交流電泛音。
    t = clock(7.65)
    hz = curve(t, (0, 54), (2.1, 58), (3.2, 61), (4.19, 52), (4.87, 58), (5.82, 43),
               (6.12, 51), (6.76, 37), (7.38, 19), (7.65, 4))
    angle = phase(hz * (1+.011*b.noise(t, 3, 19)))
    motor = np.zeros_like(t)
    for i, a in enumerate([.8, .44, .77, .24, .31, .23, .11, .18], 1):
        motor += a*np.sin(i*angle + np.sin(t*5.5)*.064)
    motor += .27*b.noise(t, 240, 1408) * (1 + .38*np.cos(angle*2))
    duty = (1 - .68*np.exp(-((t-5.26)/.19)**2))*(1 - .59*np.exp(-((t-6.4)/.21)**2))
    b.put(17.16, motor*envelope(t, 3.3, 1.12)*duty, .038, .59-.91*smooth(t/3.5), .26, 0)
    t = clock(14.34)
    b.put(37.27, b.noise(t, 36, 134)*envelope(t, 5.41, 4.97), .041, send=.19)
    return b.print(2.72, .72)


def first():
    b = Bus(52.5, 7128)
    # 傘骨的細響、水珠脫離、第一圈濕痕。細小裂紋在畫面中央朝兩側散開。
    ring(b, .19, 332, .058, .22, 'wood', .34)
    b.fold(.41, .47, .084, -.27)
    for j, (at, f) in enumerate([(.62, 1042), (1.29, 772), (1.57, 595)]):
        b.bubble(at, f, .056+.007*j, -.11, .033+.007*j)
    b.rush(1.99, .43, .019, .15, 2300, 5540, .27, 2.3)
    b.bubble(2.108, 553, .221, -.17, .043)
    b.bubble(2.113, 1335, .094, -.093, .025)
    spatter(b, 2.107, .25, .027, -.18, 51, 421, 5770, .13, .004)
    ring(b, 2.118, 181, .124, -.13, 'paper', .32)
    t = clock(1.96)
    y = b.noise(t, 1370, 7320)*(.42 + .61*np.abs(b.noise(t, 36, 93)))
    b.put(2.104, y*envelope(t, .11, 1.56), .022, -.16+.23*smooth(t/.86), .31, 0)
    for at, duration, vol, pan in [(2.55, .24, .162, -.31), (3, .19, .142, -.09),
                                   (3.65, .32, .139, .23), (5.38, .61, .061, .31),
                                   (6.11, .44, .111, .57), (6.52, .37, .074, .32),
                                   (6.92, .31, .114, .05), (7.24, .63, .062, -.28),
                                   (8.78, .38, .054, -.36), (11.33, .76, .044, -.16),
                                   (12.69, .56, .047, .24), (14.29, .73, .059, -.31),
                                   (16.54, .43, .042, .28), (18.79, .22, .084, .26)]:
        b.fold(at, duration, vol, pan)
    b.rush(6.41, 1.42, .063, -.71, 164, 980)
    for j in range(4):
        ring(b, 6.64+.093*j, 279+32*j, .079/(j+1), .41-.18*j, 'wood', .29)
    for at, f, vol in [(18.62, 214, .086), (19.79, 257, .066), (20.56, 183, .079),
                       (21.21, 217, .093), (22.46, 165, .067), (23.63, 271, .119), (24.35, 190, .083)]:
        ring(b, at, f, vol, -.34, 'iron', .29)
        # 管道先震出幾下顆粒狀的乾響，水量不足後只剩馬達聲。
        t = clock(.43)
        spin = TAU*(43*t + 15*t**2 + .041*b.noise(t, 4, 19))
        air = (b.noise(t, 234, 858) + .28*b.noise(t, 1850, 5850)) * (.43 + .74*np.sin(spin)**4)
        b.put(at+.009, air * envelope(t, .023, .36), vol*.51, -.31, .33, 0)
    b.spray(20.14, 2.87, .012, -.39, 3.11, 1058, .37)
    spatter(b, 20.22, 3.32, .018, -.37, 631, 220, 2730, .29)
    spatter(b, 23.59, .55, .022, -.34, 82, 373, 3180, -.21)
    b.bubble(21.69, 563, .123, -.42, .047)
    b.fold(23.2, 1.24, .056, .51)
    b.fold(24.7, .87, .054, -.6)
    # 張嘴吸水，每次的間隔都縮短。最後拍到淺灘的硬面。
    for i, at in enumerate([26.39, 27.98, 29.23, 30.31, 31.21]):
        b.spray(at-.09, .37, .029, .28, 4.82, 96, -.19)
        b.bubble(at, 311+34*i, .137, .33, .053)
        b.bubble(at+.054, 726+87*i, .068, .21, .025)
    for at in [27.32, 28.91, 30.64, 31.72]:
        ring(b, at, 171, .082, -.59, 'tile', .37)
        b.rush(at+.024, .51, .054, .49, 107, 550)
    b.rush(32.07, 1.15, .042, .48, 192, 1116)
    b.fold(32.65, .42, .077, -.49)
    b.bubble(34.36, 703, .103, .36, .035)
    surf(b, 35.55, .047, .21, .42, 101)
    spatter(b, 35.554, .62, .057, .57, 208, 266, 5930, -.81)
    b.spray(35.579, .67, .031, .45, 2, 439, -.81)
    b.rush(35.83, .61, .057, -.59, 450, 2070)
    b.fold(35.94, .27, .154, -.35)
    b.fold(36.21, .26, .092, -.51)
    b.bubble(37.07, 1482, .062, .11, .032)
    b.bubble(39.02, 665, .143, .23, .055)
    b.spray(39.06, .92, .012, .24, 1.45, 208, -.72)
    for j in range(3):
        b.rush(40.01+j*1.37, 2.27, .037+.01*j, (-1)**j*.46, 92, 830, .64, .46)
    for j in range(4):
        b.fold(44.64 + j*.85, .51, .059+.019*j, -.7 + j*.29)
    b.rush(47.56, 2.14, .077, .82, 77, 913, .48, .86)
    b.rush(49.48, 1.41, .105, -.97, 133, 1832, .26)
    for j in range(10):
        at = 48.61 + .172*j - .006*j*j
        ring(b, at, 142+j*18, .067, -.84+j*.17, 'wood', .19)
        b.fold(at+.019, .097, .064, -.65+.14*j)
    return b.print(2.44, .57) * envelope(b.t, .07, 2.12)

def ridge():
    b = Bus(47.35, 6391)
    wind(b, [(0, 1.04), (2, 1.53), (5, .74), (7, 1.53), (10.61, 1.23), (14, 1.61), (18, 2.18),
             (20.1, .4), (22, .66), (27, .35), (27.8, 1.27), (32, 1.02), (35.2, 1.46),
             (40, .69), (42.1, .27), (45, .36), (47.35, 0)], 73, 630, .024)
    # 越高，街聲越遠，微微擺動的高壓線聲才露出。
    t = clock(19.86)
    street = b.noise(t, 127, 340) + .29*b.noise(t, 420, 2240)
    b.put(0, street*envelope(t, .16, 7.9), .021, .57*np.sin(t*.66), .32, 0)
    t = clock(13.27)
    for i, n in enumerate([54, 57, 62]):
        k = phase(tone(n)*(1 + .043*np.sin(t*1.8 + i) + .002*b.noise(t, 1, 8)))
        y = np.sin(k) + .28*np.sin(2.98*k) + .18*b.noise(t, 560, 840)
        b.put(11.18, y*envelope(t, 4.6, 4.9), .011, -.62+.64*i, .36)
    calls(b, [(20.16, .62, 2464, .017), (20.71, -.44, 3104, .013), (21.53, -.31, 2831, .018),
              (23.1, .35, 2701, .019), (24.08, .71, 2641, .014), (25.66, -.23, 3145, .011)])
    t = clock(19.71)
    level = curve(t, (0, 0), (2.16, .14), (4.34, .91), (8, 1), (12, .56), (15, 1.1), (17.12, .19), (19.71, 0))
    b.put(25.37, b.noise(t, 36, 123)*level, .052, send=.18)
    b.put(25.37, b.noise(t, 315, 2604)*level, .019, .67*np.sin(t*.47), .29)
    return b.print(3.68, 1.1)


def flight():
    b = Bus(47.35, 32638)
    # 一側是木窗和招牌，一側是燈籠，只有最近的幾個掠過才給飽滿的聲壓。
    for j, at in enumerate([.34, 1.33, 2.72, 3.83, 4.74, 5.91, 6.89, 7.6, 8.51, 9.64, 10.73,
                            11.86, 12.71, 13.62, 15.04, 16.34, 17.99, 19.4]):
        sign = (-1)**j
        gain = [.036, .024, .087, .041, .032, .078, .024][j % 7]
        b.rush(at, .72+.37*np.cos(j), gain, sign*.83, 90+13*j, 1210+310*(j%3), .24, .77+j*.044)
        if j % 3 != 1:
            b.fold(at+.127, .18+.15*(j%2), .035+.032*abs(np.sin(j*1.17)), -.67*sign)
        if j < 13:
            ring(b, at+.11, 283+72*(j%4), .067, -.73*sign, 'wood' if j%3 else 'iron', .28)
    for j in range(9):
        ring(b, 13.89+j*.601, tone([62, 66, 69, 71, 78][j%5]), .043, .69*np.sin(j*1.59), 'iron', .67, 1)
    b.rush(19.93, 1.85, .107, -.69, 77, 853, .54, .58)
    for j in range(8):
        b.fold(20.84 + j*.32, .16, .046-j*.003, -.87+.22*j)
    b.fold(24.71, .533, .068, -.23)
    b.rush(27.4, 2.89, .081, .62, 78, 1290, .76, .71)
    t = clock(6.62)
    f = phase(36.71+.6*np.sin(t*.94))
    b.put(27.51, (np.sin(f)+.46*np.sin(2*f))*envelope(t, .25, 4.41), .097, .01, .24)
    b.spray(28.07, 2.41, .019, -.46, 2.41, 607, .76)
    b.rush(34.99, 1.47, .069, -.66, 224, 944, .41)
    b.rush(38.9, 2.44, .044, .54, 77, 810, .51, .54)
    ring(b, 40.97, 233, .049, .21, 'iron', .35, 1)
    b.bubble(41.54, 563, .091, .04, .056)
    b.spray(41.59, .49, .009, .08, 1.32, 126)
    b.fold(43.38, .25, .059, .12)
    b.rush(45.92, 1.47, .039, -.38, 90, 690, .31, .61)
    return b.print(3.56, .86)*envelope(b.t, .06, 1.29)
def rain():
    """遠山雨帶、屋瓦和近處的排水。密雨用相關的頻帶和數千顆短促落點疊合。"""
    b = Bus(62.5, 9357)
    wind(b, [(0, .61), (7, .83), (11, .91), (14, .63), (17.8, 1.37), (22.5, .53), (24, 0)],
         59, 716, .021)
    t = clock(37.5)
    high = curve(t, (0, 0), (2, .12), (5.6, .62), (7.14, 1.31), (9.74, .88), (12.54, 1.29),
                 (15, .83), (19.4, .69), (19.75, .21), (24.6, .23), (25.8, 1.11),
                 (28.98, .72), (31.39, .34), (33.18, .13), (37.5, 0))
    low = curve(t, (0, 0), (1.33, .38), (4.21, 1.), (7.28, 1.38), (10.17, 1.1), (14.33, .91),
                (19.19, .77), (19.91, 1.16), (23.4, .73), (26.6, .86), (29.38, .62), (31.51, .18),
                (37, 0))
    for side in [-1, 1]:
        mist = .69*b.noise(t, 640, 1780) + .39*b.noise(t, 1770, 5800) + .14*b.noise(t, 6200, 14100)
        gust = .81 + .27*b.noise(t, .41, 2.7)
        roof = b.noise(t, 118, 730) + .42*b.noise(t, 83, 154)
        b.put(25, (roof*low*.86 + mist*high)*gust, .026, .93*side, .27, 0)
        # 因撞擊表面材質不同而有不同的落點包絡。由於粒子數量大，直接疊入局部聲場。
        grain = np.zeros(len(t))
        for i in range(9208):
            at = b.rng.uniform(.51, 36.81)
            index = round(at*SR)
            steel = (side == 1 if at < 10 else side == -1)
            f = b.rng.uniform(811, 4643) if steel else b.rng.uniform(214, 1930)
            s = t[:b.rng.integers(381, 1541)]
            hit = np.sin(TAU*f*s) + .83*b.rng.standard_normal(len(s))
            hit *= np.exp(-s*b.rng.uniform(221, 1670))*smooth(s/.00051)
            grain[index:index+len(s)] += hit*b.rng.uniform(.03, 1.72)**2
        b.put(25, grain*high, .038, .89*side, .37, 0)
    spatter(b, 31.54, 5.73, .025, -.73, 3231, 571, 4773, 1.15, .009)
    b.spray(37.52, 7.43, .014, .77, 2.8, 3285, -1.43)
    spatter(b, 37.52, 5.77, .016, .41, 3086, 148, 2225, -1.03)
    spatter(b, 51.04, 6.84, .022, -.41, 1071, 167, 2576, .68, .007)
    return b.print(3.1, .87) * envelope(b.t, .21, 4.36)


def atlas():
    b = Bus(62.5, 87602)
    for j, at in enumerate([.44, 1.05, 1.68, 2.27, 3.67, 5.02, 5.99]):
        pan = (-1)**j*.66
        length = .54+.124*j
        b.fold(at, length, .099+.006*j, pan*.65, .34)
        b.fold(at+.047, length*.85, .068, -pan*.71, .14)
        b.rush(at+.12, .73+.18*j, .048+.002*j, pan, 116, 737, .36, .54)
        b.spray(at, .38, .034, pan, 1.61, 93)
    # 墨沿印刷線進入，從高音轉向由街區抬起的木製共鳴。
    t = clock(6.84)
    wick = b.noise(t, 1273, 3471) + .44*b.noise(t, 3623, 11562)
    fiber = .43+.47*np.abs(b.noise(t, 14, 73))
    b.put(7.01, wick*fiber*envelope(t, .31, 1.58), .013, -.72+1.49*smooth(t/6.46), .17, 0)
    for j in range(19):
        u = j/18
        at = 7.06+6.41*u
        pan = -.78+1.47*u
        spatter(b, at, .72, .008+.005*np.sin(np.pi*u), pan, 139, 743, 5073, .14, .005)
        b.bubble(at+.032, 1100+1384*np.sin(4.28*u)**2, .033, pan, .009)
        if j%3 == 0:
            ring(b, at+.072, tone([81, 78, 76, 74, 71, 69, 66][j//3]), .037, pan, 'glass', .94, 1)
    for j in range(32):
        at = 13.53 + j*.174
        pan = .78*np.cos(j*.21+.09)
        f = tone([62, 66, 69, 71, 74, 76, 78, 76, 71, 69, 73, 76, 81, 76, 74, 73][j//2]-12)
        ring(b, at, f, b.rng.uniform(.026, .098), pan, 'wood', .28)
        if j % 3 == 0:
            b.fold(at, .35, .081, pan)
    b.rush(18.65, 1.89, .053, .68, 71, 522, .48, .43)
    spatter(b, 19.55, .94, .012, .14, 71, 1240, 6904, .14, .007)
    b.bubble(20.22, 842, .072, .22, .038)
    b.bubble(21.37, 531, .083, .18, .052)
    b.bubble(23.91, 574, .109, .04, .041)
    b.rush(24.17, .61, .043, -.35, 463, 4586, .13, 1.13)
    ring(b, 25, 323, .218, -.34, 'tile', .74, 1)
    ring(b, 25.007, 767, .089, -.39, 'tile', .32, 1)
    spatter(b, 25.006, .412, .052, -.37, 100, 582, 8124, .25, .007, .43)
    spatter(b, 25.048, .638, .019, -.16, 132, 550, 4188, .56, .008)
    t = clock(6.21)
    b.put(25.04, b.noise(t, 29, 98)*envelope(t, 2.2, 2.17), .052, -.33, .16)
    for j in range(181):
        dt = b.rng.uniform(0, 1)
        at = 25.7 + 17.89 * dt**.65
        pan = np.clip((dt-.5)*1.41 + b.rng.uniform(-.43, .47), -.91, .91)
        material = 'tile' if at < 31.82 or at > 37.51 else 'iron'
        ring(b, at, tone(int(b.rng.uniform(48, 87))), b.rng.uniform(.009, .067), pan, material,
             .18+.18*b.rng.random())
    for i, at in enumerate([31.5, 32.07, 33.24, 34.39, 35.55, 36.44, 37.67, 39.15, 41.86, 43.52]):
        if at < 37.57:
            spatter(b, at, .47, .034, (-1)**i*.65, 196, 369, 6634, .37, .013)
        else:
            b.spray(at, .67, .025, (-1)**i*.65, 2.06, 196, .39)
        if i % 3 == 0:
            b.rush(at+.094, 1.29, .052, -.57, 108, 779)
    for j in range(40):
        b.bubble(44.48+b.rng.uniform(0, 6.46), b.rng.uniform(216, 1667), b.rng.uniform(.028, .089),
                 b.rng.uniform(-.82, .82), b.rng.uniform(.016, .039))
    b.rush(45.28, 1.79, .059, -.73, 75, 643)
    b.rush(47.35, 1.51, .069, .83, 62, 523)
    whale_call(b, 46.23, .068, -1)
    ring(b, 51.19, 182, .113, .34, 'paper', .68)
    # 濕掉的傘面只回彈幾個週期。共鳴隨積水變低，給最後三個單獨的音高留位置。
    for j in range(142):
        age = b.rng.uniform(0, 5.84)
        at = 51.12 + age
        t = clock(.103)
        pan = b.rng.uniform(-.77, .77)
        freq = b.rng.uniform(171, 368) * (1-.058*age)
        ringout = np.sin(TAU*freq*(t-.0017*np.exp(-t/.003))) * np.exp(-t*119)
        body = b.noise(t, 156, 909)*np.exp(-t*163) + .48*b.noise(t, 1000, 7160)*np.exp(-t*413)
        y = (.79*ringout + body) * envelope(t, .0009, .06)
        b.put(at, y, b.rng.uniform(.012, .082)*(1.-.101*age), pan, .23, 0)
    b.rush(53.97, 1.91, .031, .61, 66, 443)
    b.fold(55.41, .38, .066, .43)
    # 收回開場 0.45 秒、0.65 秒的間距。最後只讓傘面和水圈唱完。
    for j, (at, n) in enumerate([(58.25, 57), (58.70, 62), (59.35, 64)]):
        pan = -.39+.35*j
        ring(b, at, tone(n), .173-.011*j, pan, 'paper', .46+.093*j, 1)
        b.bubble(at+.007, 2*tone(n), .169-.016*j, pan, .052)
        spatter(b, at+.01, .173, .017, pan, 26, 484, 4162, .073, .005)
        ring(b, at+.019, tone(n+12), .056, pan, 'glass', 1.53, 1)
    return b.print(3.13, .68) * envelope(b.t, .11, 1.09)
