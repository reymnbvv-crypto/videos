"""沿相機飛行的林風、山泉、工坊底噪與雲港氣流，包含低空穿拱的早期反射。"""
import numpy as np

from orchestration import Bus, clock, TAU, SR, envelope, band, phase, curve, smooth
from acoustics import CONTROL, Valley, SPEED_OF_SOUND


def gust(b,t,hz,amount):
    """風壓包絡使用低頻控制軌。避免直接在音訊取樣率計算次聲濾波器。"""
    size = int(np.ceil(t[-1]*hz))+3
    p = np.arange(size)/hz
    return np.maximum(.06,1+amount*np.interp(t,p,b.rng.uniform(-1,1,size)))


def slipstream(b,v):
    t = b.t
    speed = v.at(t,v.speed)/80
    level = (.238+.846*speed**1.83) * gust(b,t,3.4,.091)
    turn = np.gradient(v.pos,1/CONTROL,axis=1)
    sideslip = np.sum(v.right*turn,axis=0)/v.speed
    pan = v.at(t,sideslip)
    # 低頻的壓力在兩耳同相，高頻的紊流各自掃過耳側。
    pressure = .43*b.noise(t,32,89,3) + .54*b.noise(t,72,211)
    wind = np.zeros_like(b.dry)
    height = v.at(t,v.pos[1])
    # 松林和高空有不同的中、高頻比例。過拱先聽到風變悶，出口才恢復高頻。
    arch = smooth((t-27.41)/.46)*smooth((28.691-t)/.51)
    air = (.5+.58*smooth((height-70)/263)) * (1-.58*arch)
    for i,s in enumerate([-1,1]):
        shadow = .79+.195*gust(b,t,17,.72)+pan*s*.119
        swirls = gust(b,t,5.41,.39)*gust(b,t,32,.19)
        wind[i] = pressure*(.97+.34*arch)
        wind[i] += (.39*b.noise(t,149,619,3)+.101*b.noise(t,521,1649))*shadow
        wind[i] += air*swirls*(.059*b.noise(t,735,4052) + .028*b.noise(t,3080,12410))
        wind[i] += speed**1.62 * swirls * (.076*b.noise(t,1103,4119)+.022*b.noise(t,5530,10180))
    b.put(0.,wind,.058*level,.096*pan,.074,width=1.)
    # 岩縫和吊橋纜索的氣音以空速緩慢變化，混進底風，不讓尖音長時間停留。
    for lead,stop,side in [(6.61,13.42,-.53),(23.3,29.2,.52),(29.48,35.04,-.39),(42.68,48.9,.38)]:
        u = clock(stop-lead)
        velocity = v.at(u+lead,v.speed)
        f = 116+velocity*4.12+9*np.sin(u*2.3)
        slow = gust(b,u,11,.4)
        col = b.noise(u,8,25,2)
        whistle = (np.sin(phase(f))+.34*np.sin(phase(2.07*f)))*col*slow
        b.put(lead,whistle*envelope(u,2.04,1.48),.00247,side,.47)


def ravine(b,v):
    # 不同瀑口分開計算發聲位置。水面低頻很寬，白沫的高頻留在落水處。
    for i,h,from_t,until,ref,level in [
        (0,102,-2,9,326,.012), (1,60,-2,15,155,.013), (3,48,2,16.3,93,.015),
        (4,75,2,17,117,.032), (5,38,5.4,14.79,79,.023), (6,89,6.8,21,107,.017),
        (8,110,26.1,48,183,.015),(9,52,39,56,215,.018)]:
        p = v.project(v.stream(i,h))
        t = clock(until-from_t)
        y = .71*b.noise(t,94,417,3) + .76*b.noise(t,375,1511,2) + .45*b.noise(t,1240,3980)
        y += .18*b.noise(t,3461,9582)*gust(b,t,12.1,.33)
        y *= envelope(t,2.24,3.75)*gust(b,t,.84,.141)
        p.moving(b,from_t,y,level,ref,.364,.768)
    for j in range(3):
        t = b.t
        y = (b.noise(t,46,294,3)+.39*b.noise(t,235,1263))*gust(b,t,2.63,.21)
        under = 1-smooth((v.at(t,v.pos[1])+48)/365)
        b.put(0,y,.009*(.25+under*1.31),-.74+.74*j,.39)
    for j,i in enumerate([0,1,3,4,5,6]):
        q = v.project(v.rotor(i,1.31))
        when,d,pan = q.nearest()
        start = min(when-7.1,[5.4,15,18,17,25,28][j])
        end = when+5.3
        t = clock(end-start)
        omega = abs(v.mills[i][5])
        k = (t+start)*48*omega
        pulse = .89+.18*np.cos(k+.17*j)+.063*np.sin(k*2.11)
        wave = (.75*b.noise(t,96,422,3)+.46*b.noise(t,453,2263)+.26*b.noise(t,1340,5964,2))
        wash = .48*b.noise(t,27,123,3)+.113*b.noise(t,7260,11742)
        audio = (wave*pulse+wash)*envelope(t,3.21,3.49)*gust(b,t,5.72,.19)
        q.moving(b,start,audio,[.061,.04,.037,.061,.055,.046][j],58,.364,.923)


def spillways(b,v):
    # 壩底的轟鳴擴散得遠。紊流和飛沫分開跟著水幕各段，近掠時左右聲程才有差異。
    for i,(_,_,_,_,width,_) in enumerate(v.sluices):
        foot = v.project(v.sluice(i,.957))
        middle = v.project(v.sluice(i,.36))
        at,d,_ = middle.nearest()
        k = (.5*width/11)**.56
        start = at - min(11.,6.41+d/103)
        t = clock(min(56.-start,17.9))
        fade = envelope(t,3.14,3.17)
        distant = .67*b.noise(t,51,192)+.58*b.noise(t,181,526)+.21*b.noise(t,641,1621)
        distant *= fade*gust(b,t,1.87,.13)
        foot.moving(b,start,distant,.0128*k,86,.501,.55)
        if d > 360:
            continue
        wash = .674*b.noise(t,255,861)+.733*b.noise(t,870,2841)
        wash += .372*b.noise(t,1919,5137)*gust(b,t,6.37,.32)
        wash *= fade*gust(b,t,2.61,.18)
        middle.moving(b,start,wash,(.029 if i==1 else .0132)*k,49,.38,.916)
        if d > 80:
            continue
        for edge,r in [(-.71,.271),(.23,.58),(.92,.389)]:
            sheet = v.project(v.sluice(i,r,edge))
            # 氣泡破裂和近處水珠的沙聲。高頻隨著機位越過水幕被迅速吸收。
            t = clock(5.71)
            drops = b.noise(t,1230,4770)+.74*b.noise(t,3380,9500)+.26*b.noise(t,7200,13000)
            drops *= gust(b,t,13.2,.57)*gust(b,t,38.7,.39)*gust(b,t,4.2,.27)
            sheet.moving(b,at-3.04,drops*envelope(t,1.36,1.47),.0213,20,.228,.937,room=0)


def pine_needles(b,v):
    # 兩側樹冠先後擦過，幾層針葉聲的短促起音在不同方位。
    for j,(at,duration,vol,side) in enumerate([(-.9,4.63,.014,-.65),(-.43,3.57,.014,.71),
                                            (2.4,3.16,.006,.12),(5.16,2.42,.004,-.6),
                                            (47.26,7.91,.003,-.71)]):
        t = clock(duration)
        rustle = np.zeros_like(t)
        for i in range(193):
            k = b.rng.integers(0,len(t)-4300)
            span = b.rng.integers(622,4300)
            leaf = b.rng.standard_normal(span)*np.hanning(span)
            rustle[k:k+span] += leaf*b.rng.uniform(.2,1.13)
        flick = band(rustle,1660,9946)
        y = (b.noise(t,260,1200,3)+.6*b.noise(t,1250,4712)+.39*flick)*gust(b,t,7.2,.46)
        b.put(at,y*envelope(t,duration*.35,duration*.47),vol,side,.44)
    # 谷口少數林鳥的遠鳴。讓高頻以不規則的節奏先後退入山壁。
    birds = [
        (.614, -1, 2085, .285, .83), (.928,-1,2761,.12,.52),
        (1.26,.71,1739,.24,.721), (1.566,.71,2201,.136,.576),(1.76,.71,2170,.097,.321),
        (2.88,-.45,3115,.246,.37),(3.209,-.45,3482,.149,.391),
        (4.43,.67,1627,.479,.42),(5.154,.61,2124,.237,.231),
        (48.971,-.65,2494,.34,.31),(49.37,-.65,2267,.21,.36),
        (51.69,.447,2180,.26,.47),(52.024,.447,2575,.16,.32),(52.28,.447,1960,.264,.37)]
    for at,side,f,dur,gain in birds:
        t = clock(dur)
        k = t/dur
        a = b.rng.uniform(.26,.47)
        freq = f*(1+a*np.sin(3.841*k-.66)+.03*np.sin(37*k))
        phi = phase(freq)
        y = np.sin(phi)+.177*np.sin(2*phi+.323)+.06*np.sin(3*phi)
        y *= envelope(t,.036,dur*.45)*(.87+.13*np.sin(51*k))
        b.put(at,y,gain*.012,side*.88,.68)


def foundry(b,v):
    # 水面遠處的鎚聲和港區蒸氣。這一層不包括近景齒輪與飛艇的動作聲。
    t = b.t
    level = curve(t,(0,0),(6,.03),(11,.39),(15,1.),(23,.93),(27,.47),
                  (32,.94),(36,.68),(41,.49),(47,.11),(54,.041))
    for i in range(4):
        u = 47.6+6.9*i
        phi = phase(u*(1+.011*np.sin(.639*t+.7*i)))
        q = (np.sin(phi)+.34*np.sin(2.003*phi)+.2*np.sin(phi*4.01))
        rumble = b.noise(t,67,232)+q*.49
        b.put(0,rumble,level*.0073*gust(b,t,1.41,.38),i*.47-.711,.51)
    for i in range(16):
        start = b.rng.uniform(12.9,42.21)
        strength = np.interp(start,t,level)*b.rng.uniform(.21,1.)
        s = clock(b.rng.uniform(1.4,4.71))
        p = b.rng.uniform(-.95,.95)
        steam = (.89*b.noise(s,584,1691) + .61*b.noise(s,1262,4851))
        steam *= envelope(s,.15,.6) * np.exp(-s*.79)
        b.put(start,steam,strength*.0061,p,.58)
    for i in range(5):
        first = [15.383,18.238,21.643,32.243,38.941][i]
        f = b.rng.uniform(388,662)
        pan = .631*(-1)**i
        for j in range(3):
            t = clock(.76)
            ringing = sum(a*np.sin(TAU*q*f*t)*np.exp(-r*t) for a,q,r in [(1,1,10),(.43,2.38,13),(.24,3.731,25)])
            y = ringing+.93*b.noise(t,500,2800)*np.exp(-88*t)
            b.put(first+j*.588,y*envelope(t,.003,.41),.00907*(1-.21*j),pan,.79)


def arch_echo(track,v):
    """石洞中央的短反射，左右聲程按兩座橋墩的實際距離改變。"""
    deck = v.bridge
    first,last = 26.46,29.49
    t = clock(last-first)+first
    target = slice(round(first*SR),round(last*SR))
    for side in [-1,1]:
        path = deck['x'] + (deck['span']*.5-9)*side
        x = v.at(t,v.pos[0])
        dz = v.at(t,v.pos[2])-deck['z']
        radius = np.hypot(path-x,dz)
        depth = 2*radius/SPEED_OF_SOUND
        samples = (t-depth)*SR
        strength = np.exp(-.000109*dz**2) * envelope(t-first,.31,.52)
        source = np.mean(track,axis=0)
        wet = band(np.interp(samples,np.arange(source.size),source),87,1778)
        track[int(side>0),target] += wet*strength*.427
    return track


def compose():
    b = Bus(54,71993)
    v = Valley()
    slipstream(b,v)
    ravine(b,v)
    pine_needles(b,v)
    foundry(b,v)
    spillways(b,v)
    return arch_echo(b.print(decay=3.89,room=.72),v)
