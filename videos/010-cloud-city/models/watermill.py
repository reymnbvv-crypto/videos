"""古水輪。從專案根目錄執行 blender -b -t 4 --factory-startup -P videos/010-cloud-city/models/watermill.py"""
from pathlib import Path
import sys
sys.path.insert(0, str(Path(__file__).resolve().parent))
from foundry import Metal, begin, finish, group, palette, tau, radial, X, Y, Z, O


def teeth(b, count, r, z, deep):
    # 相嚙的銅牙以相同節距切削，齒根較寬、齒頂略收。
    step = tau/count
    for i in range(count):
        profile = [(-.33, -.94), (.33, -.94), (.26, -.24), (.17, .78), (-.17, .78), (-.26, -.24)]
        b.loft([[radial((i+u)*step)*(r+h)+Z*k for u, h in reversed(profile)]
                for k in (z-deep*.5, z+deep*.5)], 'bronze', caps=True)


def gear(b, large, fine):
    n, r, depth, z = (72, 37.2, 2.05, 8.72) if large else (24, 12.4, 2.42, 0)
    cut = .12 if fine else 0
    seg = 2*n if fine else n
    b.rim(r-3.1, r-.81, z, depth, 'iron', cut, seg)
    b.rim(r-2.72, r-2.33, z+depth*.5, .52, 'gold', cut, seg)
    if fine:
        teeth(b, n, r, z, depth*.87)
        b.rim(r-2.08, r-1.66, z+depth*.5, .26, 'copper', cut, seg)
    else:
        b.rim(r-1, r+.47, z, depth*.64, 'bronze', 0, n)
    if not large:
        b.rim(2, 4.1, z, 3.1, 'bronze', cut, seg)
        # 軸頭止於小齒輪背面，讓主輪的木輻條在後方通過。
        b.rod(-Z*1.58, Z*4.9, 2.07, 'iron', 18 if fine else 12)
        b.rod(Z*4.7, Z*5.25, 2.48, 'gold', 12)
        for i in range(8):
            v = radial(i*tau/8)
            b.beam(v*3.1, v*(r-2.5), 1.8, 1.5, 'jade', cut)
            if fine:
                b.rod(v*8.6+Z*.75, v*8.6+Z*1.1, .45, 'gold', 6)
                b.rod(v*3.31+Z*1.51, v*3.31+Z*1.99, .34, 'steel', 6)
                b.beam(v*5.27+Z*.78, v*7.74+Z*.78, .27, .32, 'bronze', .056)
                b.beam(v*6.46, radial((i+.44)*tau/8)*9.68, .39, .62, 'iron', .06)
        if fine:
            b.rim(8.86, 9.61, z+.16, 1.77, 'lacquer', .091, 64)
            b.rim(2.42, 2.95, z+1.51, .378, 'gold', .07, 32)


def hub(b, fine):
    b.rod(-Z*23, Z*14.5, 5.62, 'blackwood', 24)
    for i, (start, end, z, depth, c) in enumerate([
        (5.5, 9.9, 0, 14, 'iron'), (7, 13.9, 0, 9.5, 'lacquer'),
        (11.8, 14, 5.6, 2, 'bronze'), (8, 13, 7, 1.1, 'jade'),
        (7.9, 11, 8, 3.6, 'iron'), (5.4, 9, 10, 3.7, 'copper'),
        (6.9, 9.7, 11.9, 1.2, 'gold'), (5.4, 6.5, 13.2, 2.9, 'jade'),
        (5.4, 6.1, -8, 3, 'bronze'), (5.4, 7.8, -12, 3.2, 'iron')
    ]):
        if fine or i < 7:
            b.rim(start, end, z, depth, c, .19 if fine else 0, 48 if fine else 24)
    b.rod(Z*14.2, Z*15.5, 5.94, 'bronze', 36)
    b.rod(Z*15.3, Z*15.91, 4.72, 'iron', 36)
    b.rod(Z*15.6, Z*16.33, 2.7, 'gold', 16)
    if fine:
        for i in range(24):
            v = radial(tau*i/24)
            b.rod(Z*7.4+v*11.7, Z*7.92+v*11.7, .52, 'gold', 6)
            b.rod(Z*9.7+v*10, Z*10.16+v*10, .34, 'steel', 6)
            b.rod(Z*12.39+v*8.32, Z*12.92+v*8.32, .36, 'iron', 6)
            if i % 2 == 0:
                b.beam(v*2.1+Z*16, v*4.4+Z*16, .4, .57, 'gold', .071)


def ribs(b, fine):
    cut = .109 if fine else 0
    for s in (-1, 1):
        p = Z*4.71*s
        for i in range(24):
            a = tau*i/24
            v, u = radial(a), radial(a+tau*.25)
            b.beam(p*.74+v*7, p+v*63, 1.97, 2.36, 'chestnut' if i % 2 else 'lacquer', cut)
            # 斜撐的端點落在相鄰的輻條上，中央保留通透的三角形。
            b.beam(p+v*34, p+radial(a-tau/24)*56.2, 1.08, 1.14, 'oak', cut)
            if not fine:
                continue
            b.beam(p+v*36.8, p+radial(a+tau/24)*55.8, .66, .87, 'blackwood', cut)
            b.beam(p*.83+v*12, p+radial(a-tau/24)*34.1, .48, .69, 'iron', .067)
            for r in (17.1, 32.4, 39.1, 54.2):
                b.beam(p*(.94 if r < 25 else 1)+v*(r-.58),
                       p*(.94 if r < 25 else 1)+v*(r+.58), 2.51, 2.74, 'bronze', .09)
            if s > 0:
                b.beam(v*36+p, v*36+Z*8.71, 2.38, 2.36, 'iron', .17)
                b.rod(v*35.79+Z*9.73, v*35.79+Z*10.32, .48, 'steel', 6)
                b.rod(v*54.2+Z*5.86, v*54.2+Z*6.31, .54, 'gold', 6)
                b.rod(v*16.9+Z*5.42, v*16.9+Z*6.06, .47, 'gold', 6)
                b.beam(v*57+p, v*57-p, 1.18, 1.75, 'iron', .08, u)
        b.rim(54.7, 57, 4.6*s, 2.6, 'blackwood', cut, 96 if fine else 48)
        b.rim(34.8, 36.8, 4.1*s, 2.7, 'bronze', cut, 72)
        b.rim(59.3, 64.1, 5.1*s, 2.09, 'lacquer', cut, 96)
        b.rim(59.0, 60.2, 5.41*s, 2.27, 'bronze', cut, 96)
        b.rim(63.4, 64.4, 5.47*s, 2.19, 'iron', cut, 96)
        if fine:
            b.rim(55.1, 55.8, 5.97*s, .57, 'gold', .13, 96)
            b.rim(62.3, 62.85, 6.16*s, .51, 'gold', .082, 144)
            b.rim(64.2, 64.62, 5.54*s, 1.96, 'gold', .081, 144)


def buckets(b, fine):
    # 每片水斗由四道橡木板和一道金屬護唇組成。兩側抱箍用外露的六角釘固定。
    for i in range(48):
        v, u = radial(tau*i/48), radial(tau*(i/48+.25))
        if fine:
            for k, (a, h, c) in enumerate([(60, -.89, 'chestnut'), (62, -.97, 'oak'),
                                            (64, -.6, 'elm'), (66, .17, 'oak')]):
                b.beam(v*(a-.1)+u*h, v*(a+1.92)+u*(h+(k-1)*.31),
                       11.9, .42, c, .074)
            for sign in (-1, 1):
                p = Z*6.06*sign
                b.beam(v*57+p-u*1.36, v*67.62+p+u*.51, .69, 1.41, 'iron', .1)
                b.beam(v*59+p-u*2.4, v*65+p, .82, 1.14, 'bronze', .086)
                b.rod(v*61+p, v*61+p*1.142, .42, 'gold', 6)
                b.rod(v*65+p, v*65+p*1.12, .35, 'steel', 6)
            b.beam(v*67.43+u*.69, v*68+u*.96, 12.65, .84, 'bronze', .09)
            b.beam(v*60-u*1.24, v*60+u*5.3, 10.1, .43, 'blackwood', .062)
            for sign in (-1, 1):
                p = Z*3.42*sign
                b.beam(v*60+p-u*1.03, v*67.3+p+u*.25, .32, .69, 'iron', .062)
        else:
            b.beam(v*59-u*1.25, v*68+u*.9, 12.47, .66, 'oak')
            b.rod(v*61+Z*6.11, v*61+Z*6.91, .62, 'gold', 5)


def cladding(root):
    """一組水斗的包銅、外側導流板、壓條與錨栓。48 片共用網格，Three.js 按輪心一併旋轉。"""
    v,u=X,Y
    b=Metal()
    centre=v*68+u*.96
    outward=(v*.57+u*.27).normalized()
    cross=Z.cross(outward)
    # 銅護唇分節更換。中間及兩端各有排水的窄縫，最外側留出框料厚度。
    for j in range(-4,5):
        p=centre+Z*(1.367*j)
        b.beam(p-outward*.025,p+outward*.086,1.274,.718,'copper' if j%2 else 'bronze',.056)
        for s in (-1,1):
            pin=p+Z*(.438*s)
            b.rod(pin+outward*.074,pin+outward*.134,.122,'iron',8)
            b.rod(pin+outward*.124,pin+outward*.201,.079,'steel' if j%3 else 'gold',6)
        b.beam(p+cross*.286+outward*.066,p+cross*.286+outward*.121,1.19,.071,'gold')
    for sign in (-1,1):
        # 斜撐上的銅套。水斗轉到下半圈，水珠會沿銅套邊緣脫落。
        outer=Z*sign
        p=outer*6.434
        b.beam(p+v*64.8-u*.14,p+v*67.27+u*.42,.153,1.051,'bronze',.068)
        for r,h in ((64.42,-.31),(65.2,.259),(65.73,-.06),(66.22,.484),(66.84,.2)):
            q=p+v*r+u*h
            b.rod(q-outer*.091,q+outer*.103,.18,'black',7)
            b.rod(q+outer*.1,q+outer*.192,.131,'gold',6)
        b.beam(p+v*63.59-u*.744,p+v*67.17-u*.011,.091,.149,'steel',.043)
        # 扣住每片橡木板的壓帶順著凹形輪廓。銅釘頭朝出水面。
        for z in (1.23,4.976):
            q=outer*z
            hinge=q+v*65.83-u*.447
            b.beam(q+v*60.31-u*1.34,hinge,.297,.236,'iron',.043)
            b.beam(hinge,q+v*67.77+u*.421,.295,.234,'iron',.044)
            for r,h in [(61.03,-1.32),(63,-.96),(65.37,-.522),(66.82,-.063)]:
                pin=q+v*r+u*h
                b.rod(pin,pin-u*.19,.122,'bronze',6)
    # 片末的凸緣和第二條承壓銅帶，兩端都收進箍裡。
    b.beam(v*67.37+u*.18-Z*5.87,v*67.37+u*.18+Z*5.87,.147,.142,'copper',.043,v)
    b.beam(v*67.63+u*1.209-Z*6.27,v*67.63+u*1.209+Z*6.27,.125,.107,'gold',.04,v)
    holder=group('Cladding',parent=root)
    first=b.mesh('Scuppers',parent=holder)
    # Blender 和 GLB 都保留共用實例，讓更改一片護板時全周一致。
    import bpy
    for i in range(1,48):
        item=first.copy()
        item.rotation_euler.y=-tau*i/48
        bpy.context.collection.objects.link(item)


def wheel(fine):
    root = group('Mill' if fine else 'Sluice', O if fine else X*171)
    rotor = group('Rotor' if fine else 'RotorFar', parent=root)
    for fn in (hub, ribs, buckets):
        b = Metal()
        fn(b, fine)
        b.mesh(fn.__name__, rotor)
    if fine:
        cladding(root)
    crown = Metal()
    gear(crown, True, fine)
    crown.mesh('Driving', rotor)
    pinion = Metal()
    gear(pinion, False, fine)
    driven = pinion.mesh('Output' if fine else 'OutputFar', root, radial(tau*5/8)*49.6+Z*8.72)
    driven.rotation_euler.y = -tau/48


begin()
palette()
wheel(True)
wheel(False)
finish('watermill')
