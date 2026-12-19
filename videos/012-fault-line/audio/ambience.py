"""雨夜、橋洞、真空和熱氣。雨的近、中、遠景在不同時刻消失。"""
import numpy as np
from acoustics import Stage, SR, TAU, CUE, clock, smooth, band, curve, phase, envelope, modes


def drops(bus, start, length, density, force, hard=.36):
    # 落在水窪上的氣泡與鐵皮上的脆響。小雨滴的頻率較高，落點分散到兩耳。
    rng = bus.rng
    y = np.zeros((2, round(SR*(length+.13))))
    C = clock(.135)
    for _ in range(round(length*density)):
        i = int(rng.uniform(0, length)*SR)
        k = rng.uniform(.28, 1.42)
        f = min(9610, rng.lognormal(7.61,.57)/k)
        t = C[:min(round(SR*rng.uniform(.016,.063)*k), y.shape[1]-i)]
        life = len(t)/(SR*6.71)
        if rng.random() < hard:
            wave = (.49*np.sin(TAU*.603*f*t) + .39*np.sin(TAU*1.517*f*t+.18)
                    + .12*np.sin(TAU*2.047*f*t))*np.exp(-t/life)
        else:
            b = life*rng.uniform(.32, .86)
            wave = np.sin(TAU*f*(t-.29*b*(1-np.exp(-t/b))))*.76*np.exp(-t/life)
        wave += rng.normal(0, .42, size=len(t))*np.exp(-t/(life*.32))
        wave *= smooth(t/.00031)*(.17+rng.random()**3)*k
        side = rng.uniform(-1.4,1.4)
        y[0,i:i+len(t)] += wave*np.cos(.78+.49*side)
        y[1,i:i+len(t)] += wave*np.sin(.78+.49*side)
    y = band(y,480,12600,3)
    e = envelope(np.arange(y.shape[1])/SR,.084,.201)
    bus.put(start,y*e,force,.0,.19,0,width=.98)


def showers(bus):
    # 水泥地面的低沉散射、隔街屋簷、鏡頭前密雨分開退場。
    for a,d,v in [(-.14,33.43,1.),(48.04,4.18,.93)]:
        bus.air(a,d,[(164,560,.56),(1100,3450,.21)],.0091*v,
                attack=.64,fade=.86,roughness=.1,width=.69,send=.35)
        bus.air(a,d-.16,[(482,1750,.33),(1980,6880,.29),(7400,12890,.17)],
                .0121*v,attack=.58,fade=.78,roughness=.078,width=.92,send=.21,room=0)
        drops(bus,a,d-.39,261,.0232*v)
    drops(bus,1.51,3.48,81,.0293,.88)
    drops(bus,4.92,3.24,163,.0421,.91)
    drops(bus,16.17,1.96,28,.0372,.25)
    drops(bus,25.1,2.2,113,.0173,.44)
    drops(bus,29.49,3.25,84,.0185)
    drops(bus,48.47,3.19,55,.0261,.68)
    # 鏡背的螺絲和支架接住幾滴較大的雨。殘鏡高頻變暗，響聲位置左移。
    for p,pan,f,k in [(.11,-.79,1256,.85),(.531,.43,816,.66),(.67,.51,911,.35),
                     (1.585,.71,1540,.67),(2.734,-.43,1623,.41),(3.061,-.29,914,.35),
                     (4.281,.18,1037,.81),(4.55,.36,1132,.47),(6.29,-.56,1866,.49),
                     (7.394,.39,997,.57),(11.883,-.71,842,.53),(16.86,-.3,654,.68),
                     (17.38,.55,1156,.64),(17.788,.63,718,.5),(25.8,.16,1598,.24),
                     (26.53,-.71,861,.42),(32.38,.83,1944,.29),(48.921,-.75,1294,.43),
                     (49.28,-.43,807,.46),(50.48,-.17,1057,.36)]:
        t=clock(.229)
        y=modes(t,f,[(1,.87,.028),(1.68,.64,.011),(3.97,.34,.009),(5.8,.26,.007)],-.142)
        y+=bus.noise(t,800,9790)*np.exp(-t*463)*.88*envelope(t,.0004,.01)
        bus.put(p,y,.077*k,pan,.24,0)
        bus.bubble(p+.01,f*.58,.032*k,pan,.011)


def city(bus):
    # 遠方低沉機具與窄巷裡繞樓的風，依運鏡改變遮蔽。
    for a,d in [(-.4,33.89),(47.83,4.46)]:
        t = clock(d)
        grid = .49*np.sin(TAU*59.83*t+.75*np.sin(1.08*t))+.37*np.sin(TAU*120.05*t)
        grid += .24*np.sin(TAU*180.13*t+.16*np.sin(t*2.91))
        grid += .143*np.sin(TAU*298.94*t+2.41)
        bus.put(a,grid*envelope(t,.82,1.28),.0082,-.32,.55)
        bus.air(a,d,[(38,131,.78),(130,453,.35),(411,710,.14)],.0118,.02,
                attack=.79,fade=1.41,roughness=.046,send=.37)
    for a,span,g,pan in [(-1.6,4.48,.0162,-1),(3.41,4.8,.0133,1),
                         (6.89,5.65,.018,-1),(11.67,4.76,.038,1),
                         (15.91,3.93,.013,-1),(19,4.67,.021,-1),
                         (22.91,3.53,.0241,1),(27.69,5.54,.0213,-1),
                         (47.27,4.12,.0147,1)]:
        bus.air(a,span,[(86,262,.84),(226,736,.39),(1286,2986,.117)],g,
                pan=lambda t:pan*.69*np.tanh((t/span-.5)*4.21),
                attack=span*.61,fade=span*.62,roughness=.174,send=.42)
    # 高架橋下，穿過每組橋墩都短暫遮住一道偏高頻的氣流。
    for i,p in enumerate([12.135,12.965,13.844,14.557,15.289,15.829,16.12]):
        direction=1 if i%2 else -1
        t=clock(.582)
        u=t-.22
        doppler=1.-.3*np.tanh(u*17.)
        pitch=phase((299-18*i)*doppler)
        whistle=.36*np.sin(pitch+.22*np.sin(123*t))+.145*np.sin(pitch*1.488)
        mat=bus.noise(t,109+30*i,970)+.23*bus.noise(t,1500,6140)+whistle
        y=mat*envelope(t,.2,.32)/(1+(u*11.21)**2)
        bus.put(p-.22,y,.034+i*.0037,direction*(.15+.72*smooth(t/.313)),.26,0)
    bus.air(16.18,2.37,[(319,1297,.31),(143,488,.68)],.0176,.05,.31,.66,.68)
    bus.spray(16.42,1.66,.0079,-.18,1.9,146,.29)


def suspended(bus):
    # 擴張邊緣的雨仍在外圈，從街谷的寬聲場退成幾個遙遠的反射。
    t = clock(3.3)
    sw = smooth(t/3.26)
    wave = bus.noise(t,391,1463)*.71+.19*bus.noise(t,1590,4660)
    for side in (-1,1):
        at = 32.61+side*.036
        bus.put(at,wave*envelope(t,.14,2.54),.0116,
                side*(.46+.38*sw),.59)
    for p,span,f,g,pan in [(31.9,4.18,154,.0081,-.47),(33,5.71,83,.011,.21),
                            (33.45,4.85,310,.0051,.56),(36.27,4.99,231,.0066,-.41),
                            (38.51,2.59,466,.0032,.63)]:
        t=clock(span)
        pos=smooth(t/span)
        phi=phase(f*(1.-.119*pos+.009*np.sin(6.11*t)))
        wind=.19*bus.noise(t,f*.87,f*1.93)+.53*np.sin(phi)+.26*np.sin(1.011*phi+.78)
        bus.put(p,wind*envelope(t,span*.47,span*.62),g,pan*(1-1.71*pos),.69)
    # 風帶起雨珠，水膜張力釋放最後幾個高音。
    for i in range(23):
        dt=bus.rng.uniform(33.21,40.93)
        freq=bus.rng.choice([587.,880.,1244.,1397.,1760.,1975.])
        t=clock(.632)
        y=modes(t,freq,[(1,.8,.116),(2.353,.199,.085),(4.221,.099,.024)],-.021,.004)
        bus.put(dt,y,bus.rng.uniform(.003,.011),bus.rng.uniform(-.96,.96),.88)
    bus.air(41.43,2.49,[(91,366,.68),(974,4057,.21)],.0138,.16,.41,.31,.49)
    drops(bus,41.52,2.25,93,.0182,.38)


def heat(bus):
    # 穿過上下兩座城市的熱浪。水汽先從中央冒出，到鏡頭旁時向兩耳散開。
    a=CUE['fire']
    bus.air(a,4.1,[(37,126,.85),(120,440,.54),(640,1620,.21)],.057,.01,
            .19,.8,.33,roughness=.12,
            contour=lambda t:curve(t,(0,.1),(.33,.93),(1.22,.54),(2.4,.81),(3.65,1.0)))
    for side in [-1,1]:
        bus.air(a+1.42+side*.106,2.79,[(200,650,.72),(1167,4380,.48),(5500,11710,.21)],
                .0468,pan=lambda t:side*(.22+.62*smooth(t/2.04)),attack=1.198,
                fade=.36,send=.174,roughness=.34,width=.57)
    bus.air(47.34,3.42,[(30,92,.81),(97,286,.43)],.032,.16,.33,2.73,.27)
    # 燒灼的細小氣穴，氣浪過去後只留星星點點的爆音。
    rng=bus.rng
    span=6.7
    t=clock(span)
    y=np.zeros((2,len(t)))
    for _ in range(2177):
        u=rng.beta(1.96,2.56)
        j=round((span-.14)*u*SR)
        life=rng.uniform(.0007,.0055)
        seg=t[:round(life*6.1*SR)]
        f=np.clip(rng.lognormal(7.5,.77),194,8600)
        pop=(np.sin(TAU*f*seg)+.68*rng.standard_normal(len(seg))) * np.exp(-seg/life)
        pop*=smooth(seg/.00023)*rng.power(.52)
        p=rng.uniform(-.92,.92)
        y[0,j:j+len(seg)]+=pop*(1-p)
        y[1,j:j+len(seg)]+=pop*(1+p)
    heat=curve(t,(0,.23),(1.01,.53),(3.93,.91),(4.17,.48),(5.2,.26),(6.71,0))
    bus.put(43.91,band(y,279,12710)*heat,.0542,0,.167,0,.92)


def compose():
    bus=Stage(312711)
    showers(bus)
    city(bus)
    suspended(bus)
    heat(bus)
    y=bus.print(3.16,.76)
    # 提前抽掉雨，以及第一記空間反射。斬擊和火種由動作分軌獨立發聲。
    t=bus.t
    y*=curve(t,(0,1.),(.89,.9),(1.22,.39),(1.56,.61),(2.4,1.),
             (4.99,1.08),(8.53,.87),(10.57,.86),(12.01,1.01),(14.9,1),
             (16.21,.63),(16.64,.94),(18.23,.81),(18.8,.39),(19.2,.8),
             (23.93,.84),(24.65,.56),(25.91,.74),(27.15,.53),(27.302,0),
             (27.78,0),(28.52,.38),(31.47,.74),(32.32,.83),(33.78,.56),
             (36.67,.86),(39.41,.7),(40.96,.35),(41.39,.84),(43.56,1.),
             (43.849,0),(44.09,0),(44.32,1.),(47.79,1.),(48.03,.72),
             (49.39,.94),(50.61,.81),(51.13,.39),(51.43,.68),(51.88,.28))
    return y
