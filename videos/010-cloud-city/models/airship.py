"""《雲山巨城》巡雲貨艇。Blender 4.3，長 150 m，船艏朝局部 -Z。重建見 docs/RENDERING.md。"""
from math import pi, sin, cos, sqrt, atan2
from pathlib import Path
import random
import sys

sys.path.insert(0, str(Path(__file__).resolve().parent))
from foundry import Metal, begin, finish, group, palette, paint, tau, radial, V, X, Y, Z, O


def paints():
    palette()
    for args in [
        ('honey', 6, 0xB58356), ('flax', 6, 0xDBBC89), ('silk', 6, 0xC79561),
        ('ochre', 6, 0xD18B3F), ('claret', 6, 0xA73223), ('rubine', 6, 0x7B251F),
        ('blood', 6, 0xC94624), ('indigo', 6, 0x214143), ('badge', 6, 0xC14124),
        ('fringe', 6, 0xE1B87C), ('rope', 1, 0x784925), ('abalone', 2, 0x36766B),
        ('glaze', 4, 0x255050), ('enamel', 1, 0x493B2C), ('oldgold', 2, 0xCE9652),
        ('rawhide', 1, 0x795135), ('cinder', 3, 0x2D3232), ('hot', 5, 0xFF6F18), ('linen', 0, 0xD1BC9C), ('pine', 1, 0xAE7742)
    ]:
        paint(*args)
        name, kind, rgb = args
        if kind == 6:
            paint('panel_'+name, 15, rgb)
            paint('sail_'+name, 16, rgb)


def row(n):
    return (i/n for i in range(n+1))


def shape(a, z, extra=0):
    # 壓力囊各片向外鼓起。腰圍較闊，尾段比船頭收得更細。
    u = z/71
    base = max(0, 1-u*u)**.553
    seam = (.5-.5*cos(a*24))**.61
    cell = (.5-.5*cos(z*pi/6))**.68
    # 囊布夾在縱索和腰箍間。各片有一點不均勻的氣壓，邊緣仍然回到縫線。
    bulge = .071*sin(7*a+.19*z)*sin(24*a)*seam + .046*sin(49*a-.061*z)*cell
    r = base*(22.32-3.26*u+.356*seam+.176*cell+bulge)+extra
    return V((r*cos(a), r*.96*sin(a)+.87*u-.56, z))


def gasbag(b, fine):
    n, length = (240, 144) if fine else (48, 42)
    layers = [[shape(i*tau/n, -70.97*cos(j*pi/length)) for i in range(n)]
              for j in range(length+1)]

    def livery(j, i):
        z = -70.97*cos((j+.5)*pi/length)
        a = (i+.5)*tau/n
        top = sin(a)
        side = int(24*i/n)
        shade = ((1+cos(z*.3))*.5+sin(a*7)**2)*.5
        if abs(z) > 64:
            return 'rubine'
        if z > 52 or z < -57:
            return 'blood' if side % 2 else 'claret'
        if top > .77:
            return 'claret' if side % 3 else 'blood'
        if top < -.79:
            return 'rubine' if side % 2 else 'claret'
        if top < -.59:
            return 'honey'
        return 'flax' if side % 3 or shade > .92 else 'silk'

    b.loft(layers, lambda j,i: 'panel_'+livery(j,i), smooth=True)


def gores(b, fine):
    # 腰箍、織物上的邊條與定位鋼索。細節版的每一環在袖口處都留有一道壓條。
    n = 120 if fine else 48

    def belt(z, width, material, offset):
        b.loft([[shape(tau*i/n, z+v*width, offset) for i in range(n)]
                for v in (-.5, 0, .5)], material, smooth=True)

    def gore(a, thickness, colour, offset):
        b.loft([[shape(a+t*thickness, -66+132*f, offset) for t in (-.5, .5)]
                for f in row(83 if fine else 28)], colour, loop=False, smooth=True)

    for z in (-65.1, -56.42, -47, -24, 23, 42, 52, 64):
        band = (abs(z) > 50)
        w = 1.27 if band else 1.81
        belt(z, w, 'rubine' if band else 'claret', .156)
        belt(z, .46 if band else .662, 'oldgold', .29)
        if fine:
            for k in (-1, 1):
                belt(z+k*(w*.5+.33), .18, 'fringe', .121)
            for i in range(24):
                a = i*tau/24
                p = shape(a, z, .28)
                b.rod(p, shape(a, z, .698), .354, 'oldgold', 6)
                if i%2 == 0:
                    # 束帶皮墊的兩端順著壓力囊放樣。鎖片在承力箍上，露出下方的皮邊。
                    b.loft([[shape(a+s, z+j, .326) for s in (-.024, 0, .024)]
                            for j in (-1.24, -.56, .56, 1.24)], 'rawhide', loop=False)
                    b.rod(shape(a, z, .675), shape(a, z, .754), .219, 'iron', 6)
    for z in (-36, 0, 34):
        belt(z, .332 if z else .69, 'honey', .217)
    for i in range(24):
        a = i*tau/24
        gore(a, .012, 'honey' if i % 3 else 'oldgold', .084 if fine else .184)
        if fine:
            b.cable([shape(a, -69+137*t, .251) for t in row(48)], .057, 'rope', 4)
    for s in (-1, 1):
        for a in (.817, -.724):
            angle = a if s == 1 else pi-a
            gore(angle, .062, 'fringe', .156)
            gore(angle, .027, 'oldgold', .214)
    for sign in (-1, 1):
        pressure_head(b, sign, fine)


def pressure_head(b, sign, fine):
    # 首尾的承力帽以分瓣銅板包住繫索。退火的底板、鉚釘、密封圈與風向錐分件車製。
    axis = Z*sign
    n = 96 if fine else 28
    profile = [(7.63, 66.04), (7.46, 66.8), (7.12, 67.74), (6.71, 68.41),
               (6.21, 69.11), (5.56, 69.87), (4.97, 70.43), (4.31, 70.96),
               (4.08, 71.34), (3.81, 71.62), (1.86, 72.22), (.12, 72.44)]
    b.turn(O, profile, n, 'bronze', axis=axis, smooth=True)
    b.turn(O, [(4.34, 70.96), (4.66, 71.04), (4.73, 71.24), (4.65, 71.43),
               (4.29, 71.56), (4.13, 71.59), (2.69, 72.06)], n, 'abalone', axis=axis, smooth=True)
    b.turn(O, [(2.76, 71.87), (2.84, 72.1), (2.53, 72.34), (1.89, 72.62),
               (1.21, 72.73), (.34, 72.76)], n//2, 'iron', axis=axis, smooth=True)
    b.turn(O, [(1.27, 72.51), (1.25, 72.81), (.94, 73.41), (.41, 74.21),
               (.15, 74.66), (.019, 74.71)], n//2, 'oldgold', axis=axis, smooth=True)
    if not fine:
        b.rim(4.11, 4.79, 71.4, .31, 'gold', segments=n, axis=axis)
        return
    for inner, outer, z, width, metal in [
        (7.19, 7.68, 66.66, .48, 'copper'), (7.46, 7.79, 66.75, .12, 'gold'),
        (6.53, 6.95, 68.31, .27, 'oldgold'), (5.76, 6.16, 69.51, .18, 'copper'),
        (4.59, 4.83, 71.03, .17, 'gold'), (4.28, 4.72, 71.5, .17, 'gold'),
        (3.82, 4.07, 71.74, .12, 'oldgold'), (2.5, 2.87, 72.1, .24, 'oldgold'),
        (1.38, 1.89, 72.63, .18, 'bronze'), (1.02, 1.28, 72.91, .14, 'gold')]:
        b.rim(inner, outer, z, width, metal, .038, n if outer>4 else n//2, axis=axis)
    for i in range(16):
        a = tau*i/16
        d = radial(a)
        b.cable([shape(a, sign*62, .71), shape(a, sign*66, .84),
                 d*7.82+axis*66.59, d*7.14+axis*68.31, d*6.06+axis*69.57,
                 d*4.91+axis*70.71, d*4.59+axis*70.98], .097, 'oldgold', 6)
        p = d*4.72+axis*71.26
        b.rod(p-d*.087,p+d*.23,.116,'iron',6)
        p = radial(a+pi/16)*3.38+axis*71.96
        b.rod(p-axis*.27, p+axis*.12, .166, 'gold', 6)
        b.beam(axis*72.12+d*2.79,axis*71.72+d*4.18,.147,.147,'copper',side=axis)
        for rr, zz in [(7.64,66.53),(6.92,68.32),(5.96,69.53)]:
            p = rr*d+zz*axis
            b.rod(p-d*.19,p+d*.21,.132,'bronze',6)
        p = d*2.35+axis*72.43
        b.beam(p+d*.18-axis*.09,p-d*.32+axis*.16,.14,.13,'oldgold',side=axis)


def crest(b, sign, fine):
    # 記號由水輪、日冠與盤旋的雲尾組成。依氣囊的曲面畫出，並保留金線的厚度。
    def on(u, v, d):
        a = v/21.89
        return shape(a if sign == 1 else pi-a, u-2.31, d)

    def disk(profile, colour):
        n = 72 if fine else 30
        b.loft([[on(r*cos(tau*i/n), r*sin(tau*i/n), d) for i in range(n)]
                for r, d in profile], colour, smooth=True)

    disk([(r*.67, .56) for r in range(18)], 'claret')
    disk([(11.32, .57), (11.76, .67), (12.28, .58)], 'fringe')
    disk([(12.39, .43), (12.75, .49)], 'oldgold')
    disk([(10.13, .58), (10.43, .7)], 'fringe')
    # 每片金葉在中心折脊。雲尾與囊體之間的陰影由實際厚度投射。
    if fine:
        disk([(.025, 1.244), (2.63, 1.212), (4.63, .977), (5.31, .76)], 'abalone')
        disk([(4.69, 1.04), (4.78, 1.197), (5.09, 1.122), (5.25, .89)], 'gold')
        disk([(5.89, .74), (6.24, .81)], 'oldgold')
        disk([(3.24, 1.139), (3.43, 1.314), (3.58, 1.167)], 'copper')
        disk([(.04, 1.63), (1.31, 1.57), (2.25, 1.416), (2.716, 1.179)], 'oldgold')
        disk([(2.68, 1.247), (2.91, 1.388), (3.12, 1.195)], 'gold')
        disk([(11.79, .51), (11.81, .71), (12.03, .74), (12.19, .54)], 'copper')
        for i in range(36):
            angle = tau*i/36
            for r, h, width in [(11.47, .706, .136), (4.17, 1.154, .123)]:
                p = on(r*cos(angle),r*sin(angle),h)
                b.rod(p-X*sign*.167,p+X*sign*.144,width,'gold',6)
    else:
        disk([(0, .93), (2.48, .94), (4.91, .84)], 'oldgold')
        disk([(2.584, .96), (3.37, .93)], 'jade')
    for j in range(12):
        a = j*tau/12
        points = []
        for t in row(8 if fine else 4):
            r = 4.72+t*4.95
            def tip(k):
                theta = a+t*.301+k*(.144*(1-t)**.55+.012)
                h = .83+.243*(1-abs(k))*(1-t*.86)
                return on(r*cos(theta), r*sin(theta), h)
            points.append([tip(-1), tip(-.17), tip(1)] if fine else [tip(-1),tip(1)])
        b.loft(points, (lambda j, i: 'gold' if i else 'oldgold') if fine else 'fringe', loop=False)
        if fine:
            b.cable([p[0] for p in points], .084, 'bronze', 4)
    # 如意雲穿過腰側的兩條環箍，翼尖在前後收窄。
    for direction in (-1, 1):
        for j in range(3):
            start = 10.21+j*1.1
            end = (45, 39, 32)[j]
            stripes = []
            for t in row(38 if fine else 9):
                x = direction*(start+t*(end-start))
                w = 1.62*(1-.75*t)*sin(.021+t*3.06)**.52
                v = direction*((j-1)*4.21+3.8*sin(pi*t*(1+.23*j))-.4)
                stripes.append([on(x, v+w*k, .61) for k in (-1, 0, 1)])
            b.loft(stripes, 'claret' if j < 2 else 'ochre', loop=False, smooth=True)
            if fine:
                b.cable([s[0] for s in stripes], .12, 'gold', 4)
                cx, cy = direction*(end-2.06), stripes[-1][0].y-.5*direction
                b.cable([on(cx+direction*1.88*(1-.86*t)*cos(tau*t),
                            cy+direction*2.23*(1-.87*t)*sin(tau*t), .67) for t in row(24)],
                        .39, 'rubine', 5)

def fins(b, fine):
    # 竹骨張帆式尾舵。每一格均由前後兩根弧桿支撐，風面只在桿間膨起。
    def sail(hub, tips, colour, reverse=False):
        count = len(tips)-1
        ribs = []
        for j, corner in enumerate(tips):
            spine = []
            for t in row(8 if fine else 3):
                lift = sin(t*pi)
                bend = Y if reverse else X
                start = hub+Z*j*.61
                spine.append(start.lerp(corner, t)+bend*(lift*.95))
            ribs.append(spine)
        for j in range(count):
            layers = []
            for p, q in zip(ribs[j], ribs[j+1]):
                bow = (Y if reverse else X)*min((p-q).length*.123, .72)
                t = len(layers)/(len(ribs[j])-1)
                layers.append([p.lerp(q, s)+bow*(sin(s*pi)+.088*sin(6*pi*s)*sin(pi*t))
                               for s in row(9 if fine else 2)])
            b.loft(layers, 'sail_'+(colour if j % 2 else 'rubine'), loop=False, smooth=True)
            if fine:
                b.cable([n[-1] for n in layers], .149, 'gold', 6)
                b.cable([n[0] for n in layers], .138, 'bronze', 6)
            # 舵邊有黑漆夾條與銅束環，接角的銅帽將帆肋釘在夾條上。
            p, q = tips[j], tips[j+1]
            b.rod(p, q, .306, 'blackwood', 7)
            if fine:
                u = (q-p).normalized()
                ring = (Y if reverse else X)*.268
                b.rod(p+ring, q+ring, .083, 'gold', 5)
                b.rod(p-ring, q-ring, .083, 'oldgold', 5)
                for k in (.096, .394, .904):
                    c = p.lerp(q,k)
                    b.rod(c-u*.124,c+u*.124,.372,'bronze',7)
                b.rod(p-1.45*ring,p+1.45*ring,.423,'cinder',8)
                b.rod(p-1.68*ring,p+1.68*ring,.286,'gold',6)
        for i in (0, -1):
            b.cable(ribs[i], .351, 'blackwood', 7)
        if fine:
            for i in (-2, -3):
                b.cable([r[i] for r in ribs], .117, 'oldgold', 5)
            for i in (-4, -6):
                b.cable([r[i] for r in ribs], .08, 'rope', 4)
    corners = [V((.2, y, z)) for y, z in [(18.13, 28), (24.78, 35.72), (30.56, 43), (32.31, 51),
                (33.58, 60), (37.4, 68.1), (29.33, 65.97), (21.28, 64.87), (12.41, 66.62), (5.65, 71.4)]]
    sail(V((0, 11, 45)), corners, 'blood')
    b.rod(V((0, 9, 56)), V((0, 35.4, 66.04)), .53, 'bronze', 8, .197)
    for s in (-1, 1):
        sail(V((s*9, 1, 42)), [V((s*x, y, z)) for x, y, z in [
            (15, 1, 27), (21, 2, 34), (28, 3, 40), (34, 6.7, 49), (37, 10, 55),
            (31, 4.1, 55.7), (25, 1.4, 57), (20, .1, 60), (8, -.91, 66)]], 'claret', True)
        b.rod(V((s*7, 1.48, 63)), V((s*34, 7.14, 51)), .396, 'bronze', 8, .265)
        b.cable([V((0, 34, 65.72)), V((s*19, 15.38, 60)), V((s*36.5, 9, 55))], .142, 'rope', 6)
        # 下方的配平翼與伸出的艉柱。
        sail(V((s*4, -8, 48)), [V((s*x, y, z)) for x, y, z in [
            (6, -9, 63), (7, -8, 70), (8, -12, 67), (9, -17, 64), (9, -21, 64),
            (10, -25, 67), (8, -25, 57), (7, -23, 44)]], 'claret')


def sheer(z):
    t = z/49
    return -31.63+3.21*t*t+.86*abs(t)**4


def breadth(z):
    t = z/49
    return 8.53*max(.006, 1-abs(t)**2.65)**.584*(1+.19*t)+.52


def hull_at(z, s, k):
    h = 10.63*(.17+.83*sqrt(max(0, 1-(z/49)**2)))
    return V((s*breadth(z)*(.29+.74*sin(k*1.71)), sheer(z)-(1-k)*h, z))


def hull(b, fine):
    m = 58 if fine else 20
    timbers = [-49+98*t for t in row(m)]
    colours = ['blackwood', 'iron', 'chestnut', 'copper', 'lacquer', 'chestnut', 'lacquer',
               'lacquer', 'blackwood', 'elm', 'lacquer', 'copper', 'blackwood', 'elm', 'chestnut', 'lacquer']
    for sign in (-1, 1):
        def shade(j, i):
            return colours[i] if fine else ('lacquer' if i > 2 else 'blackwood')
        b.loft([[hull_at(z, sign, t) for t in row(16 if fine else 6)] for z in timbers],
               shade, loop=False, smooth=True)
        for k in ([.124, .272, .533, .784, .92, 1] if fine else [.552, 1]):
            b.cable([hull_at(z, sign, k) for z in timbers], .192 if k < .85 else .31,
                    'gold' if k > .271 else 'copper', 6)
        # 側壁長窗的每一塊玻璃略為內縮，金屬窗框突出船殼。
        if fine:
            for j in range(27):
                z = (j-13)*3.04
                p = hull_at(z, sign, .641)
                p.x += sign*.09
                b.rod(p-X*.182, p+X*.182, .776, 'copper', 10)
                b.rod(p-X*.232, p+X*.232, .543, 'light' if j % 5 else 'black', 10)
                b.beam(p-X*.27-Y*.693, p+Y*.693-X*.27, .072, .061, 'iron')
                for d in (.22, .52):
                    q = hull_at(z+1.41, sign, d)
                    r = hull_at(z+1.41, sign, d+.24)
                    b.beam(q, r, .343, .342, 'iron')
            for j in range(7):
                z = -37+j*12.72
                b.cable([hull_at(z, sign, k) for k in row(13)], .26, 'bronze', 6)
        rails = [hull_at(z, sign, 1) for z in timbers]
        b.cable([p+Y*1.46 for p in rails], .14, 'gold', 5)
        if fine:
            b.cable([p+Y*.51 for p in rails], .095, 'chestnut', 4)
        for p in rails:
            b.rod(p, p+Y*1.53, .143, 'lacquer', 5)
        # 船底向上挑起的雕花首柱。
        spine = [V((sign*x, y, z)) for x, y, z in
                 [(3.23, -33.86, -41), (1.93, -29.63, -47), (1.01, -26, -50),
                  (1.1, -23.86, -54), (1.61, -22.87, -59), (2.84, -20.04, -61.83)]]
        b.cable(spine, .61, 'oldgold', 8)
        for j in range(4):
            p = spine[j+1]
            b.rod(p, p+X*sign*(4.57-j*.67)+Y*(2.21+j*.58)+Z*3.7, .44, 'gold', 6, .05)
    b.loft([[hull_at(z, -1, 1), hull_at(z, 1, 1)] for z in timbers], 'elm', loop=False)
    b.loft([[hull_at(z, -1, 0), hull_at(z, 1, 0)] for z in timbers], 'blackwood', loop=False)
    b.cable([hull_at(z, 0, 0)-Y*.21 for z in timbers], .547, 'bronze', 7)
    if fine:
        for z in timbers[2:-2]:
            w = breadth(z)*1.014
            b.rod(V((-w, sheer(z)+.013, z)), V((w, sheer(z)+.013, z)), .043, 'blackwood', 4)


def eave(b, x, y, z, w, d, h, fine):
    a, k = .5*w, .5*d
    foot = [V((s*a, 0, t*k)) for s, t in [(-1, 1), (1, 1), (1, -1), (-1, -1), (-1, 1)]]
    top = [V((p.x*.171, 0, p.z*.67)) for p in foot]
    for i in range(4):
        rows = []
        for v in row(6 if fine else 2):
            strip = []
            for u in row(12 if fine else 4):
                edge = foot[i].lerp(foot[i+1], u)
                ridge = top[i].lerp(top[i+1], u)
                p = edge.lerp(ridge, v)
                p.y = h*(v*.39+v*v*.61+.37*(2*abs(u-.5))**3*(1-v)**2)
                strip.append(p+V((x, y, z)))
            rows.append(strip)
        b.loft(rows, 'glaze', loop=False, smooth=True)
        b.cable(rows[0], .139, 'gold', 5)
        b.cable([strip[0] for strip in rows], .178, 'oldgold', 5)
        if fine:
            p = rows[0][0]
            b.rod(p, p+foot[i]*.162+Y*.72, .254, 'gold', 6, .052)
            for s in rows[0][::3]:
                b.beam(s-Y*.24, s.lerp(V((x, y-.91, z)), .61), .26, .29, 'lacquer')
    b.box(x, y+h, z, .41*w, .269, .71*d, 'bronze')


def cabin(b, z, w, d, h, fine):
    y = sheer(z)-.35
    b.box(0, y+h*.42, z, w, h*.9, d, 'lacquer')
    b.box(0, y+h*.53, z, w+.22, h*.295, d+.25, 'light')
    for s in (-1, 1):
        for i in range(1+int(d/1.03)):
            u = z+d*(i/int(d/1.03)-.5)
            b.box(s*w*.5, y+h*.44, u, .377, h*.886, .195, 'chestnut')
        for i in range(1+int(w)):
            x = w*(i/int(w)-.5)
            b.box(x, y+h*.43, z+s*d*.5, .152, h*.868, .411, 'blackwood')
        if fine:
            for j in range(3):
                yy = y+h*(.31+.19*j)
                b.box(0, yy, z+s*(d*.5+.17), w, .127, .165, 'oldgold')
                b.box(s*(w*.5+.11), yy, z, .193, .138, d, 'bronze')
            for i in range(5):
                u = z+(i/4-.5)*d
                b.rod(V((s*(w*.51), y+h*.53, u)), V((s*(w*.59), y+h*.87, u)), .114, 'gold', 6)
    b.box(0, y+h*.85, z, w+.51, .48, d+.63, 'blackwood')
    eave(b, 0, y+.881*h, z, w+2.67, d+2.67, 2.17, fine)

def engine(b, pos, fine):
    # 機艙懸在船側，傳動軸朝艉。螺旋槳另存剛體供 Three.js 轉動。
    n = 28 if fine else 12
    b.turn(pos, [(.1, -6.6), (.81, -6.42), (1.77, -5.94), (2.12, -4.7), (2.21, 1.37),
                 (1.78, 4.49), (1.04, 5.41), (.75, 6.23), (.2, 6.25)], n, 'abalone')
    b.rim(2.05, 2.33, -3.13, 2.24, 'bronze', .073, n, pos)
    b.rim(1.65, 2.378, 2.2, 1.79, 'iron', .116, n, pos)
    b.rim(1.35, 2.011, 4.02, .943, 'gold', .126, n, pos)
    b.rim(.88, 1.62, 5.18, .737, 'bronze', .08, n, pos)
    for i in range(12 if fine else 4):
        d = radial(tau*i/(12 if fine else 4))
        b.rod(pos+d*2.263-Z*1.87, pos+d*2.263+Z*1.62, .178, 'copper', 6)
        if fine:
            b.rod(pos+d*2.369-Z*1.87, pos+d*2.369+Z*1.55, .077, 'gold' if i % 2 else 'hot', 5)
            b.rod(pos+d*1.98-Z*5.4, pos+d*1.98-Z*4.45, .155, 'gold', 5)
            b.rod(pos+d*1.82+Z*4.22, pos+d*1.82+Z*4.78, .192, 'steel', 5)
    # 造出散熱鰭、護環與排汽彎管。槳盤與內側斜撐之間保留軸向空間。
    if fine:
        for z in (-6.06,-5.732,-5.421,-5.13,-4.81):
            r = 2.242+(z+4.81)*.34
            b.rim(r-.18,r+.181,z,.118,'cinder',.034,n,pos)
        for i in range(24):
            d = radial((i+.5)*tau/24)
            c = pos+d*5.83+Z*7.401
            b.rod(c-Z*.196,c+Z*.117,.123,'steel',6)
        for j in (-1,1):
            a = .5*pi+j*.68
            d = radial(a)
            b.cable([pos+d*2.24-Z*3.46, pos+d*2.671-Z*3.147,
                     pos+d*2.85-Z*2.266, pos+d*2.881+Z*2.257, pos+d*2.692+Z*3.773],
                    .238,'iron',8)
            b.rod(pos+d*2.724+Z*3.655,pos+d*2.703+Z*3.938,.308,'bronze',8)
            for k in range(3):
                c = pos+d*2.881+Z*(k*1.73-1.765)
                b.rod(c-Z*.115,c+Z*.115,.29,'oldgold',7)
    b.rim(5.53, 5.92, 6.75, 1.09, 'bronze', .11, 48 if fine else 28, pos)
    b.rim(5.64, 6.04, 7.28, .264, 'gold', .02, 48 if fine else 28, pos)
    for i in range(6):
        d = radial(i*tau/6)
        b.rod(pos+d*1.71+Z*1.82, pos+d*5.79+Z*6.52, .18, 'iron', 6)
        if fine:
            b.rod(pos+d*5.41+Z*6.287, pos+d*5.9+Z*6.92, .271, 'bronze', 6)


def screw():
    b = Metal()
    b.rod(-Z*1.16, Z*.81, 1.15, 'iron', 18)
    b.rod(Z*.63, Z*1.37, .846, 'gold', 16, .46)
    for i in range(5):
        v, u = radial(tau*i/5), radial(tau*i/5+pi/2)
        sections = []
        for t in row(9):
            p = v*(.85+4.44*t)-u*(t*t*.97)
            width = .165+.413*sin(pi*t)**.56
            angle = 1.08-.96*t
            chord = cos(angle)*u+sin(angle)*Z
            thick = (cos(angle)*Z-sin(angle)*u)*(.104-.053*t)
            sections.append([p+chord*(width*cos(j*tau/6))+thick*sin(j*tau/6) for j in range(6)])
        b.loft(sections, lambda k,j: 'gold' if k > 6 else 'copper', smooth=True)
    return b


def rig(b, fine):
    for s in (-1, 1):
        # 穿過腰帶的雙索，分別繫到龍骨和甲板兩側。
        for j, z in enumerate([-56.44, -47, -36, -24, -14, 0, 12, 23, 34, 42, 52, 64]):
            a = -.402 if s == 1 else pi+.402
            p = shape(a, z, .62)
            anchor = z*.706
            q = hull_at(anchor, s, .911)
            b.rod(p, q, .132 if fine else .216, 'iron', 5)
            if j % 2 == 0:
                b.rod(p, hull_at(anchor+5.63, s, .974), .148, 'bronze', 5)
            if fine:
                # 大墊片分散每組吊索的拉力，長圓扣連接兩條拉杆。
                normal = radial(a)
                lug = shape(a,z,.804)
                b.rod(shape(a,z,.096),lug,.714,'rawhide',10)
                b.rod(lug-normal*.15,lug+normal*.181,.61,'cinder',9)
                b.rod(lug,lug+normal*.279,.343,'oldgold',7)
                axis = (q-p).normalized()
                tangent = axis.cross(Z).normalized()
                for k in (-1,1):
                    b.rod(p+axis*.163+Z*k*.885,p+axis*1.37+Z*.117*k,.138,'bronze',6)
                    b.rod(p+axis*1.91+Z*.24*k,p+axis*3.866+Z*.24*k,.073,'steel',5)
                for h in (1.627,3.932):
                    m = p+axis*h
                    b.rod(m-axis*.184,m+axis*.184,.311,'oldgold',7)
                if j%2:
                    # 主索旁垂一條檢修繩，兩端張緊，中間略向船尾偏移。
                    sling = p.lerp(q,.71)
                    b.cable([p.lerp(sling,t)+Z*.92*sin(t*pi)-tangent*.43*sin(t*pi)
                             for t in row(8)],.058,'rope',5)
                b.rod(q, q.lerp(p, .12), .29, 'bronze', 7)
                b.rod(q.lerp(p, .13), q.lerp(p, .18), .207, 'gold', 6)
                b.rod(p, hull_at(anchor-3.43, s, .79), .067, 'rope', 4)
        for z in (-20.67, 20.53):
            p = V((s*16.24, -27.6, z))
            engine(b, p, fine)
            h = hull_at(z, s, .62)
            for k in (-1, 1):
                b.beam(h+Z*5.08*k, p+Z*.58*k, .74, .61, 'bronze', .063)
                b.beam(h+Y*4.43+Z*3.4*k, p+Z*.53*k, .46, .54, 'iron', .075)
                b.rod(p+Z*.63*k, shape(-.69 if s == 1 else pi+.69, z+8.91*k, .53), .228, 'bronze', 7)
                if fine:
                    b.cable([p+Z*1.45*k+Y*1.42, p-X*s*4.92+Y*1.91+Z*2.18*k,
                             h+Y*2.56+Z*2.22*k], .22, 'copper', 7)
    if fine:
        # 兩道風向桅與壓力囊上緣的檢修走道。
        for z in (-39, 29):
            foot = shape(pi*.5, z)
            high = foot+Y*6.28
            b.rod(foot, high, .28, 'bronze', 8, .112)
            b.rod(high-Y*.91-X*2.16, high-Y*.91+X*2.16, .082, 'gold', 6)
            b.rod(high-Y*.22, high+Y*.48, .31, 'light', 8, .23)
            for x in (-2.36, 2.36):
                b.rod(high-Y*1.58, shape(pi*.5+x*.18, z+1.84), .078, 'rope', 4)
        for s in (-1, 1):
            points = [shape(pi/2+s*.072, -44+78*u, .49) for u in row(32)]
            b.cable(points, .17, 'oldgold', 6)
            b.cable([p+Y for p in points], .061, 'rope', 4)
            for p in points:
                b.rod(p, p+Y*1.11, .082, 'iron', 5)

def deck(b, fine):
    cabin(b, -29.2, 9.46, 12.76, 5.22, fine)
    cabin(b, 27.41, 10.54, 15.48, 6.78, fine)
    cabin(b, 3.21, 9.21, 13.61, 4.89, fine)
    if not fine:
        return
    # 兩部絞車、麻繩捲筒、帆布包和堆疊的貨匣。
    rng = random.Random(811)
    for z in (14, -13):
        for x in (-4, -2, .6, 3.3):
            for k in (-1, 1):
                y = sheer(z)-.19
                u = z+k*2.11
                height = 1.21+rng.random()*2.4
                b.box(x, y+height*.5, u, 1.89, height, 3.25, 'oak' if k < 0 else 'pine', .062)
                for d in (-1, 1):
                    b.box(x+d*.619, y+height*.5, u, .133, height+.13, 3.34, 'iron')
        for s in (-1, 1):
            p = V((s*6.26, sheer(z)+1, z))
            b.rod(p-Z*.96, p+Z*.96, .57, 'rope', 9)
            for t in (-1, 1):
                b.rod(p+Z*(.77*t), p+Z*(.91*t), .803, 'gold', 9)
                b.rod(p+Z*(.91*t), p+Z*(.91*t)-Y*1.14, .213, 'iron', 6)
    for s in (-1, 1):
        for z in (-28.2, -11.8, 4.3, 20.6, 34):
            p = hull_at(z, s, .98)
            tip = p+Y*3.64+X*s*1.21
            b.rod(p, p+Y*3.94, .146, 'lacquer', 7)
            b.rod(p+Y*3.7, tip, .127, 'bronze', 7)
            b.turn(tip, [(.106, -.22), (.412, -.39), (.428, -.81), (.21, -1.22)], 10, 'light')
            b.rod(tip-Y*1.29, tip-Y*1.17, .311, 'gold', 7)
            b.rod(tip-Y*1.24, tip-Y*1.68, .072, 'lacquer', 5)


def launch(fine):
    root = group('Aerial' if fine else 'Merchant', O if fine else X*137)
    for fn in (gasbag, gores, fins, hull, rig, deck):
        b = Metal()
        fn(b, fine)
        b.mesh(fn.__name__, root)
    b = Metal()
    for sign in (-1, 1):
        crest(b, sign, fine)
    b.mesh('Heraldry', root)
    for side in (-1, 1):
        for z in (-20.67, 20.53):
            screw().mesh('Propeller', None, root.location.x*X+V((side*16.24, -27.6, 6.74+z)))


begin()
paints()
launch(True)
launch(False)
finish('airship')
