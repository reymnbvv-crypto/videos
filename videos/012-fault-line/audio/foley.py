"""《錯層》的動作聲。斬風、材質和空間反應分開排程，火光再走一次同一條刀路。"""
import numpy as np
from acoustics import Stage, CUE, TAU, clock, smooth, envelope, phase, band, modes, curve, unit


class Foley(Stage):
    def porcelain(self, at, level, pitch=1., pan=.07, hold=.7):
        # 同一枚開縫瓷環的最強分音與配樂的 D、A 相接。
        t=clock(hold*2.51)
        ring=modes(t,1173.3*pitch,[(1,.69,.216*hold),(1.0073,.24,.161*hold),
                  (1.517,.32,.113*hold),(2.762,.31,.148*hold),(4.16,.21,.047),
                  (6.144,.16,.017),(7.76,.081,.009)],.008,.00028)
        tick=self.noise(t,1740,11100)*np.exp(-590*t)*.58
        tick+=.45*modes(t,494*pitch,[(1,1,.013),(1.9,.46,.007)],.091,.00045)
        tick+=self.noise(t,342,1921)*np.exp(-255*t)*.31
        self.put(at, ring+tick*envelope(t,.00026,.03),level,pan,.34)
        self.put(at+.031, tick*envelope(t,.0004,.03),level*.33,pan-.13,.29,0)
        self.put(at+.086, band(ring,300,3140),level*.12,-.48,.37)
        self.put(at+.174, band(ring,280,2480),level*.084,.59,.47)

    def knife(self, at, level, direction, pitch=1., length=.228, mass=.57,
              snap=1., air=1., send=.26):
        """細刃先有風洞低鳴，跨越聽點才出現斷裂。前後的掠過聲各有視角和尾跡。"""
        pre=length*.394
        t=clock(length*1.64)
        u=(t-pre)/length
        k=np.maximum(u,0.)
        transit=np.tanh((u-.035)*7.2)
        pan=.89*direction*transit
        freq=201*pitch*(1.21-.59*transit+.47*np.exp(-((u+.019)*8.7)**2))
        phi=phase(freq)
        whistle=.38*np.sin(phi)+.12*np.sin(2.37*phi+.71)+.077*np.sin(4.7*phi)
        # 破風時的音高隨氣流改變。三段寬頻嘶聲只有一瞬間同時抵達。
        low=self.noise(t,63*min(pitch,1.46),548*pitch,3)
        mid=self.noise(t,351*pitch,1657*pitch,3)
        top=self.noise(t,2160*pitch,min(17550,8950*pitch),3)
        soft=.46*np.exp(-((u+.038)/.193)**2)+.48*np.exp(-((u-.128)/.34)**2)
        pressure=soft*(.48*low+.29*mid+whistle*.89)
        cut=np.where(u<0,np.exp(u*31),np.exp(-k*6.32))
        grain=.29*top*np.exp(-((u-.016)/.053)**2)+.53*mid*cut
        grain+=.17*self.noise(t,3430,10650)*np.exp(-((u+.093)/.114)**2)
        grain*=.86+.19*self.noise(t,51,175,2)
        wind=(pressure*mass+grain*air)*envelope(t,length*.11,length*.23)
        self.put(at-pre,np.tanh(wind*1.43),level,pan,send,0)
        # 薄刃的前緣先聽見吸氣般的齒音。擦身後，振動的高次分音和氣流一起往另一側滑落。
        # 避開玻璃顆粒和金屬塊的起音，讓耳朵能分清楚刀路與撞擊方向。
        edge=.94*np.tanh((u-.023)*11.4)
        focus=np.exp(-((u-.006)/.213)**2)
        blow=phase(pitch**.6*(1180-698*edge+87*low))
        hiss=(.71*top+.24*mid)*(.53+.29*np.sin(blow)+.26*focus)
        upper=np.sin(blow)+.37*np.sin(2.58*blow-.1)+.26*np.sin(3.94*blow+.4)
        vibrato=(.77+.13*low+.18*mid)*upper
        arc=(hiss+.27*vibrato)*focus+.094*upper*np.exp(-((u-.14)/.365)**2)
        self.put(at-pre,arc*envelope(t,.012,.041),level*air*.74,edge*direction,.24,0)
        # 接觸點置中，聲場縮成極短一線。之後留一道金屬泛音與反向回聲。
        v=clock(.447/pitch)
        f=2690*pitch
        zing=modes(v,f,[(1,.228,.079),(1.21,.106,.051),(.375,.22,.074),
                        (.893,.25,.029),(2.83,.081,.011)],.18,.00026)
        chirp=phase(3090*pitch*(1-.58*smooth(v/.049)))
        zing+=.196*np.sin(chirp)*np.exp(-v*71)
        crack=.46*self.noise(v,980,6920)*np.exp(-v*279)+.338*self.noise(v,175,1350)*np.exp(-v*102)
        snapper=(1.27*zing+crack)*envelope(v,.00021,.027)
        self.put(at,snapper,level*snap,np.tanh(v*38)*direction*.54,send)
        self.put(at+.048,band(snapper,532,4680),level*.215,-direction*.72,.43)
        self.put(at+.114,band(snapper,230,3520),level*.11,direction*.36,.39)
        rush=modes(v,128*pitch,[(1,.8,.044),(1.48,.51,.041),(2.27,.22,.023)],1.06,.002)
        self.put(at+.012,rush,level*mass*.77,.026*direction,send*.75)

    def glass(self, at, duration, count, level, pan=.0, scatter=.61, scale=1.):
        """飛散、落地、再彈起三層。每塊玻璃的五個模態及撞擊位置固定。"""
        rng=self.rng
        for _ in range(count):
            u=rng.beta(.92,2.28)
            f=np.clip(rng.lognormal(7.59,.57)*scale,710,7180)
            life=(1791/f)**.774*rng.uniform(.024,.068)
            t=clock(.051+life*3.31)
            y=modes(t,f,[(1,.84,life),(1.62,.4,.63*life),(2.497,.27,.46*life),
                        (3.648,.23,.29*life),(5.632,.11,.21*life)],.012,.00033,.033)
            y+=.49*rng.normal(size=len(t))*np.exp(-711*t)*smooth(t/.00031)
            x=pan+scatter*rng.uniform(-.96,.96)
            gain=level*(.13+rng.random()**1.91)*(1.17-.55*u)*np.sqrt(1630/f)
            start=at+u*duration
            self.put(start,y,gain,x,.35,0)
            if rng.random()<.52:
                self.put(start+.034+.036*u,y,gain*.42,x+.061,.28)
        self.air(at,duration+.13,[(1700,3710,.46),(3750,8060,.32)],level*.36,
                 pan,.021,min(duration,.334),.24,0,.71)

    def metal(self, at, f, span, level, pan=.0, sheet=False, send=.35):
        # 薄板彎曲時聽得見音高下滑與回彈，箱梁以較暗的共振留尾。
        rng=self.rng
        t=clock(span)
        length=span*(.27 if sheet else .22)
        pitch=(1.02+.089*np.exp(-31*t)-.054*smooth(t/(.4*span)))
        if sheet:
            pitch+=.081*np.sin(TAU*(7.61*t-.44*t*t))*np.exp(-1.86*t)
        p=phase(f*pitch)
        y=np.zeros_like(t)
        for ratio,g,k in [(1,.63,1.12),(1.405,.39,1.25),(2.258,.36,1.54),
                          (2.972,.26,1.37),(4.154,.22,1.64),(5.075,.213,1.32),
                          (8.477,.231,1.89),(12.145,.117,2.74),(15.33,.096,2.96)]:
            phi=p*ratio
            beats=rng.uniform(.9963,1.0044)
            y+=(np.sin(phi)+.61*np.sin(phi*beats+.66))*g*np.exp(-k*t/length)
        tap=.48*self.noise(t,167,740)*np.exp(-t*38)+.61*self.noise(t,1380,8340)*np.exp(-t*122)
        self.put(at,(.53*y+tap)*envelope(t,.00091,.154),level,pan,send)
        if sheet:
            self.put(at+.107,band(y,799,3066),level*.44,-.47*pan,send*.74,0)

    def scrape(self, at, duration, level, pan=0, key=0., glass=False):
        """利用黏滑振動調變表面摩擦。在相同材質滑動時保留窄帶鳴響。"""
        t=clock(duration)
        u=t/duration
        p=smooth(u/.32)*(1.-.71*smooth((u-.66)/.33))
        base=239 if glass else 63
        mu=phase(base*2**(key/12)*(.57+.54*p+.043*np.cos(t*23.4)+.009*self.noise(t,22,38)))
        friction=self.noise(t,617 if glass else 103,3941 if glass else 931)
        friction+=.28*self.noise(t,2084,8510,3)
        chatter=(.36+.64*(.5+.5*np.sin(mu))**3)*(.97+.33*self.noise(t,4,52))
        rub=friction*chatter
        for i,g in [(2,.11),(3.21,.14),(5.31,.16),(7.03,.21),(11.23,.097)]:
            rub+=np.sin(i*mu)*g*(.1+.87*smooth(u/.35))*chatter
        self.put(at,rub*envelope(t,.075,duration*.32),level,
                 pan-.28+.55*smooth(u),.38)

    def paper(self, start, gap, level, pan):
        t=clock(gap)
        y=np.zeros_like(t)
        rng=self.rng
        for _ in range(round(gap*256)):
            k=round((len(t)-410)*rng.random())
            f=rng.uniform(1107,6735)
            u=t[:410]
            y[k:k+410]+=(np.sin(TAU*f*u)+.37*rng.normal(size=410))*np.exp(-u*870)*rng.random()
        y=unit(band(y,660,7580,2))
        self.put(start,y*envelope(t,.009,.091),level,pan,.22,0)

    def bead(self, at, level, pan, f=1260):
        self.bubble(at,f,level,pan,.0116)
        self.bubble(at+.019,f*1.736,level*.39,pan+.1,.0078)
        self.spray(at+.002,.082,level*.29,pan,1.21,12,.15)


def water_tank(b):
    t=CUE['tank']
    b.knife(t,.184,1,.87,.32,.69,.91)
    # 用空筒的低模態和鋼皮回音拉開距離，水位下降時內腔音高隨之降下。
    b.metal(t+.056,143,2.43,.169,.02,False,.47)
    b.metal(t+.088,308,1.43,.121,.29,True)
    b.scrape(t+.119,.86,.054,-.17,-1.6)
    v=clock(1.98)
    skin=modes(v,371,[(1,.83,.441),(1.009,.51,.517),(1.573,.29,.391),
                       (2.91,.167,.473),(4.47,.094,.236)],.031,.002)
    for dt,pan,amp in [(.085,.06,.074),(.112,-.46,.042),(.19,.48,.028)]:
        b.put(t+dt,skin,amp,pan,.32)
    u=clock(3.264)
    h=phase(124-45*smooth((u-.31)/2.8)+1.95*np.cos(u*7.5))
    pulse=(np.sin(h)+.47*np.sin(h*1.94)+.29*np.sin(h*2.63)+.28*b.noise(u,85,192))
    pulse*=envelope(u,.23,2.15)*(.71+.18*np.sin(12.4*u)+.19*np.sin(u*6.99))
    b.put(t+.13,pulse,.0701,-.08,.48)
    # 先聽見狹縫的嘶響，再聽見大股空氣和水。撞到屋頂時多一層較深的水花。
    b.air(t+.132,.82,[(1160,3260,.42),(4900,10320,.29)],.056,
          pan=lambda t: -.36+.77*smooth(t/.44),attack=.15,fade=.35,send=.33)
    for sign,delay in [(-1,.213),(1,.284)]:
        b.air(t+delay,3.41,[(137,449,.44),(570,1641,.41),(1530,5400,.22),
                            (7130,12816,.087)],.0472,
              pan=lambda t:sign*(.12+.51*smooth(t/1.04)),
              attack=.66,fade=1.22,send=.261,roughness=.187,width=.81)
        b.spray(t+delay,2.79,.0214,sign*.23,1.81,1900,sign*.38)
    b.air(t+1.043,2.69,[(76,228,.57),(219,828,.37),(1480,4850,.23)],.0731,
          -.16,.33,1.33,.34,roughness=.23)
    b.spray(t+1.168,2.195,.042,-.22,3.64,2639,.51)
    b.spray(t+2.55,1.18,.0281,-.35,1.41,628,.31)
    b.metal(t+2.64,158,.84,.062,-.63,True)
    b.metal(t+3.19,113,1.14,.114,-.77,False,.41)


def first_cut(b):
    b.rustle(.021,.48,.0196,-.55)
    b.rustle(.93,.31,.042,-.11)
    b.porcelain(CUE['knock'],.248)
    b.rustle(1.276,.23,.029,.03)
    b.knife(CUE['glass'],.125,1.,1.337,.154,.31,1.26,.78,.145)
    b.metal(1.831,761,.64,.065,.09,False,.41)
    b.glass(1.935,.47,18,.0562,.26,.49,1.48)
    b.scrape(1.966,.59,.057,.31,-2.7,True)
    b.glass(2.58,.75,16,.043,-.08,.73)
    b.rustle(2.957,.529,.019,.37)
    b.scrape(3.101,.74,.064,.33,-7.4,True)
    b.metal(3.184,378,.607,.059,-.42,True)
    b.glass(3.218,.641,37,.051,-.23,.47,1.07)
    b.air(3.28,.94,[(151,561,.56),(760,1310,.39)],.047,.46,.61,.293,.26)
    b.glass(4.263,.939,86,.089,.27,.87,.84)
    b.stones(4.238,.554,17,.109,.387,.66,.34)
    b.bead(4.732,.063,.17)
    b.riser(5.68,.789,.038,199,-.24)
    at=CUE['canopy']
    b.knife(at,.163,1,1.26,.222,.53,1.24)
    b.glass(at+.048,1.62,133,.075,-.31,.67,1.025)
    b.spray(at+.021,.36,.024,-.28,.92,146,.35)
    b.scrape(at+.11,1.53,.052,.29,3.8,True)
    b.metal(at+.146,260,1.433,.141,.37,True,.34)
    b.metal(6.557,221,1.84,.071,.5,True)
    b.stones(6.891,.782,16,.056,.31,.51)
    b.scrape(7.081,1.23,.082,.23,-1)
    b.air(7.47,1.06,[(124,324,.43),(346,925,.76)],.059,-.2,.641,.306)
    b.metal(7.835,146,1.16,.125,.21,True)
    water_tank(b)


def overpass(b):
    r,p,d=(CUE[k] for k in ('rail','pavement','drop'))
    b.knife(r,.198,.96,1.067,.265,.78,1.08)
    b.metal(r+.033,233,1.141,.147,.79,True)
    b.scrape(r+.053,.95,.066,.4,2.3)
    b.metal(r+.31,171,.59,.064,.275)
    b.knife(p,.235,-1,.813,.231,.81,1.1)
    b.metal(p+.061,159,1.07,.102,-.26)
    b.stones(p+.114,.493,62,.087,-.2,1.04)
    b.knife(d,.279,.92,.711,.296,1.04,1.31)
    b.metal(d+.081,113,1.649,.143,.33)
    b.air(d+.035,1.39,[(96,333,.64),(318,951,.52),(1517,2840,.29)],.059,-.133,.26,.5,.38)
    b.stones(d+.113,1.375,163,.099,.16,1.73,.81)
    b.scrape(d+.142,1.106,.086,-.2,-4.3)
    b.riser(15.581,.885,.085,64,.21)
    # 8.06 公尺自由落體的著地點。近處兩次撞擊，橋下反射再晚約 0.2 秒。
    land=d+np.sqrt(2*8.06/9.81)
    b.hit_low(land,.48,53,.476)
    b.hit_low(land+.107,.19,71,.22,-.26)
    b.hit_low(land+.213,.175,44,.36,.35,.47)
    b.metal(land+.016,92,1.04,.151,-.19)
    b.stones(land+.036,1.13,106,.121,-.12,2.37,.79)
    b.air(land+.021,1.294,[(92,286,.88),(410,1620,.37),(1710,4830,.14)],.117,
          -.063,.041,.94,.39,roughness=.243)
    b.spray(land+.098,.622,.0273,-.13,2.3,346,-.52)
    b.stones(16.348,1.28,23,.094,.07,1.173,.82)
    b.spray(16.392,.48,.0211,-.1,2.31,81,.46)
    for at,f,pan,k in [(16.33,770,.45,.071),(16.81,628,-.27,.092),
                       (17.11,581,.75,.067),(17.59,1277,-.72,.037),(17.84,988,.41,.062)]:
        b.bead(at,k,pan,f)
    b.rustle(16.323,.62,.036,-.2)
    b.rustle(17.467,.631,.024,-.18)
    b.rustle(18.06,.428,.0372,-.36)
    b.rustle(18.607,.286,.039,.18)
    at=CUE['pluck']
    b.metal(at,838,.19,.112,.46,False,.27)
    b.paper(at-.016,.083,.0217,.63)
    b.spray(at+.006,.276,.026,.41,.97,57,.53)
    b.knife(at+.009,.102,.91,1.64,.185,.39,.83)
    b.riser(19.46,.654,.081,125,.27)


def lattice(b):
    # 十二刀交替，前半每聲有獨立的金屬邊，後半距離縮短，碎玻璃和樓板匯合。
    intervals=[1.32,1.16,1.23,1.02,1.13,.91,.96,1.08,1.22,1.26,1.49,.76]
    for i,(at,pitch) in enumerate(zip(CUE['grid'],intervals)):
        k=i/11
        direction=1 if i%2==0 else -1
        volume=.148+.043*k+.047*(i in [3,6,11])
        b.knife(at,volume,direction,pitch,.247-.127*k if i<11 else .248,
                .71+.23*k,1.13-.16*k,.97,.21)
        b.paper(at+.009,.089+.034*k,.0263,direction*.49)
        b.glass(at+.053,.214,11,.054,direction*.41,.375,1.04+.24*k)
        if i<7 or i==11:
            b.metal(at+.09,258*pitch,.522,.072,direction*.38)
        if i in [3,6,11]:
            b.hit_low(at+.045,.169,78+22*k,.137)
    b.scrape(20.218,1.43,.048,.286,-1.48,True)
    b.riser(22.16,1.19,.047,89,-.06)
    b.air(21.617,1.75,[(116,343,.7),(411,1580,.3),(4450,7066,.16)],.047,.056,.63,.94,.37)
    b.scrape(21.83,1.938,.081,-.24,-4.3)
    b.hit_low(22.369,.341,55,.41)
    b.hit_low(22.622,.211,38,.59)
    b.glass(22.186,2.31,239,.072,.04,.92,.88)
    b.stones(22.21,2.123,182,.087,-.041,2.11,.83)
    b.metal(22.53,143,1.462,.129,-.34)
    b.metal(22.98,96,1.16,.115,.552,True)
    b.air(22.29,1.844,[(45,112,1.09),(170,434,.52),(476,1102,.24)],.096,
          .067,.293,.51,.32,roughness=.161)
    # 一塊翻面的大玻璃將高頻曳成長音。
    for at,g,pan in [(23.774,.052,-.66),(24.217,.031,.52),(24.612,.027,.03)]:
        b.air(at,.513,[(670,1390,.59),(2560,6260,.26)],g,pan,.203,.218,.44)
    u=clock(2.739)
    phi=phase(1511.-323*smooth(u/.91)+19*np.sin(5.73*u)*np.exp(-u*2.61))
    y=np.sin(phi)+.37*np.sin(phi*1.621)+.13*np.sin(phi*3.332+.76)
    b.put(23.987,y*envelope(u,.178,2.258),.0324,-.69+1.15*smooth(u/1.08),.87)
    b.glass(24.02,.712,7,.041,.26,.68,1.27)
    b.riser(27.296,1.92,.037,98,.047)

def fault(b):
    a=CUE['fault']
    # 黑白兩格。第一個音是片頭的瓷環，第二層才是畫面撕開的短爆音。
    b.porcelain(a,.295,.999,-.02,1.47)
    b.paper(a+.009,.184,.055,.42)
    b.knife(a+.021,.284,.94,.661,.179,1.21,.79,1.22,.42)
    b.knife(a+.028,.144,-.87,1.372,.134,.56,.83,.81,.11)
    b.hit_low(a+.04,.219,86,.081,.04,.32)
    b.metal(a+.075,627,.841,.097,-.38,False,.59)
    b.glass(a+.113,.39,21,.038,.09,.71)
    # 畫面短停，先近後遠，左右兩排樓群的斷面以不同時間滑開。
    p=CUE['part']
    b.scrape(p+.016,2.117,.089,-.07,-5.41)
    for at,pan,f,g in [(28.111,.07,47,.367),(28.468,-.31,51,.219),
                      (28.83,.37,41,.159),(29.239,-.17,53,.177),(30.131,.18,39,.148)]:
        b.hit_low(at,g,f,.501,pan,.43)
        b.stones(at+.069,1.193,32,.079,pan,2.65,.59)
        b.metal(at+.113,f*2.63,1.467,.086,pan*1.41)
    for side in [-1,1]:
        b.air(28.034+side*.117,3.836,[(38,127,.52),(124,373,.47),(368,1157,.249)],
              .071,pan=lambda t:side*(.06+.66*smooth(t/1.96)),attack=.616,
              fade=1.849,send=.37,roughness=.234)
    b.air(28.9,2.44,[(415,1060,.34),(663,2210,.29),(4500,6900,.12)],
          .0498,.06,.7,.97,.557)
    b.glass(28.21,1.55,71,.045,-.11,.93,.73)
    b.riser(32.019,2.813,.062,51.7,-.15)
    # 透過天空裂隙的氣流。用同一段摩擦聲倒向回流，將低鳴收進掌心。
    t=clock(2.11)
    p=phase(199.3*2**(-.45*smooth(t/1.8)) + np.sin(13*t)*1.45)
    wave=.49*np.sin(p)+.52*np.sin(p*1.458)+.33*np.sin(p*1.931)
    y=(.38*b.noise(t,137,740)+wave)*envelope(t,1.485,.524)
    b.put(29.92,y,.067,-.41+.99*smooth(t/1.1),.49)
    b.put(30.031,y[::-1],.034,.412-.61*smooth(t/2.),.68)


def altar(b):
    b.rustle(32.209,.724,.042,-.13)
    b.rustle(32.773,.342,.039,.04)
    a=CUE['turn']
    b.bead(a+.05,.081,-.11,814)
    b.spray(a+.085,.599,.027,-.02,1.97,159,-.23)
    t=clock(6.987)
    # 碰水後的瓷音放慢，似有另一個音源從水底向上靠近。
    for j,(f,g,pan) in enumerate([(146.83,.049,-.23),(293.61,.022,.322),
                    (443.59,.013,-.48),(611.32,.011,.12),(1173.3,.005,.61)]):
        k=np.exp(-.42*t)
        phi=phase(f*(1.+.012*k*np.sin(8.17*t)+.029*np.exp(-3.86*t)))
        ring=np.sin(phi)+.48*np.sin(phi*1.0077+.56)
        u=(.34+.64*smooth((t-.18)/1.62))*np.exp(-t*.328)
        b.put(a+.036*j,ring*u*envelope(t,.047,.94),g,pan*(1.69*smooth(t/3)-.67),.97)
    for side in [-1,1]:
        b.air(33.26+side*.019,1.989,[(62,196,.91),(161,618,.44),(1440,3130,.11)],
             .027,pan=lambda t: side*.9*smooth(t/1.432),attack=.48,fade=1.139,send=.61)
        b.spray(33.452,1.192,.014,side*.18,1.9,145,side*.54)
    # 升起與歸位兩記，一前一後。最後一層扣緊的聲音刻意讓給爆發。
    for i in range(15):
        st=34.21+i*.48
        lock=35.92+8.08*i/14
        pan=(-1)**i*(.51-.025*i)
        power=1.-.64*smooth((st-36.95)/1.61)
        b.stones(st,.65,13,.032*power,pan,2.91,.25)
        b.scrape(st,.876,.028*power,pan,-7.26+(.46*i))
        if i<14:
            amp=1.-.68*smooth((lock-36.96)/1.94)
            b.hit_low(lock-.059,.071*amp,76-i*1.71,.179,pan,.47)
            b.metal(lock,171-i*5.11,.667,.0416*amp,pan,False,.53)
    at=CUE['stone']
    b.hit_low(at,.111,41,.616)
    b.hit_low(35.247,.142,46,.848)
    b.air(at,6.793,[(32,108,.77),(136,308,.48),(456,914,.121)],
          .0375,.0,1.094,2.33,.59,roughness=.191)
    b.scrape(35.39,2.666,.048,-.17,-12.11)
    b.spray(35.405,2.51,.011,-.43,2.1,646,.79)
    b.glass(35.739,2.151,37,.0368,.02,.87,.81)
    b.metal(36.824,103,3.182,.059,.23,False,.84)
    b.metal(37.513,161,2.669,.023,-.513,False,.76)
    b.rustle(37.93,.493,.023,-.219)
    b.scrape(38.29,.532,.026,-.111,8.6,True)


def spark(b):
    a=CUE['spark']
    b.porcelain(a,.198,1.002,-.127,1.14)
    b.paper(a+.017,.052,.011,-.21)
    b.air(a+.026,.69,[(670,2170,.38),(2391,7390,.23)],.043,
          pan=lambda t: -.16+.39*smooth(t/.461),attack=.167,fade=.366,send=.46)
    b.bubble(39.22,1943,.031,.214,.0163)
    b.bubble(39.39,1341,.029,.284,.0194)
    # 火種掠過停住的水珠。一瞬間由手指右側回到聲像中心。
    fall=CUE['release']
    t=clock(1.78)
    flutter=.79+.15*np.cos(47*t)+.17*np.sin(25.2*t+.6)+.086*b.noise(t,38,69)
    p=phase(821*(1.-.493*smooth(t/1.83))+.97*np.sin(t*7.1))
    heat=.31*np.sin(p)+.11*np.sin(p*3.011)+.29*b.noise(t,615,1913)+.18*b.noise(t,2536,9700)
    env=curve(t,(0,0),(.2,.72),(.44,.46),(.92,.64),(1.42,.86),(1.741,1.),(1.776,0))
    b.put(fall-.494,heat*flutter*env,.037,.29-.38*smooth((t-.09)/.91),.63)
    b.air(fall,.992,[(911,2907,.39),(6401,10767,.133)],.0418,.19,.187,.73,.18)
    for i in range(24):
        dt=b.rng.uniform(39.415,40.994)
        b.bubble(dt,b.rng.uniform(2160,4419),b.rng.uniform(.007,.022),b.rng.uniform(-.24,.28),.0048)
    # 低頻在水下，高頻的水汽包住耳側。
    w=CUE['water']
    b.bead(w,.189,.003,967)
    b.spray(w+.006,.292,.0594,.03,1.75,175,-.38)
    b.hit_low(w+.023,.187,74,.183,.02,.38)
    b.air(w+.004,.664,[(1560,3882,.64),(4300,9230,.52),(9750,14673,.13)],.091,
          .013,.019,.495,.51,roughness=.314)
    b.riser(41.52,.415,.061,162,-.076)


def detonation(b):
    # 高架橋、幕牆、城市。分別回收橋的鋼鳴、短促紙裂與最後一刀的玻璃摩擦。
    r,l,c=CUE['ignite']
    b.metal(r+.026,155,1.04,.124,.55,False,.47)
    b.knife(r+.114,.165,-1,.735,.368,.86,.74,.794,.34)
    b.air(r+.077,.813,[(138,392,.63),(1480,3600,.28)],.0771,
          pan=lambda t:.59-1.17*smooth(t/.614),attack=.28,fade=.364,send=.29)
    for i in range(12):
        pos=l+i*.029
        d=1 if i%2 else -1
        b.paper(pos,.084,.0174,d*.456)
        if i in [0,4,8,11]:
            b.knife(pos,.119,d,.96+i*.032,.144,.82,.62,.77,.33)
    b.glass(l+.13,.58,57,.049,.12,.81,.947)
    b.hit_low(l+.19,.165,57,.241)
    b.air(l+.118,.889,[(60,156,.61),(204,662,.66),(960,2717,.28)],.061,.133,.23,.44,.295)
    b.scrape(c-.011,.71,.044,-.17,-2.17,True)
    b.knife(c+.068,.158,.86,.649,.28,.86,.81,1.07,.44)
    b.riser(43.838,.863,.113,63,.016)
    b.air(c,.843,[(32,103,.72),(169,547,.54),(950,3948,.22)],.086,.025,.538,.121,.32)
    # 亮光先抵達，十格後才擊中鏡頭。超低頻之外，二三次諧波支撐手機播放。
    a=CUE['fire']
    b.air(a,.374,[(836,2940,.62),(3810,9840,.47)],.073,.023,.017,.24,.49)
    b.paper(a+.016,.108,.0326,.09)
    b.metal(a+.068,299,.781,.078,.127)
    for dt,g,f,d,pan in [(.164,.561,46,.619,.01),(.224,.293,79,.218,-.133),
                          (.378,.255,37,.669,.083),(.77,.144,67,.348,-.13),
                          (1.131,.153,41,.411,.09),(1.77,.259,52,.559,-.027),
                          (2.461,.182,42,.612,.033)]:
        b.hit_low(a+dt,g,f,d,pan,.364)
    b.air(a+.146,2.22,[(43,164,.66),(166,390,.45),(481,1374,.38),(1600,4618,.162)],
          .158,.02,.035,1.646,.33,roughness=.248)
    b.air(a+.162,.885,[(185,671,.71),(753,3398,.496)],.109,
          pan=lambda t: -.58+1.16*smooth(t/.662),attack=.048,fade=.611,send=.36)
    b.stones(a+.19,2.162,147,.114,.047,2.33,.88)
    b.glass(a+.23,1.967,116,.075,-.047,.88)
    b.scrape(a+.377,1.684,.0816,-.09,-6.47)
    # 風壓追至腳下，左右兩道氣流錯開。看見披風、碎鏡後，突然切回細雨。
    wind=CUE['wind']
    b.riser(wind+.011,.875,.059,86,.0)
    for sign in (-1,1):
        b.air(wind+sign*.13-.27,2.624,[(46,159,.67),(158,544,.47),(790,1680,.125)],
              .085,pan=lambda t:sign*(.13+.69*smooth(t/2.28)),attack=.89,fade=.348,
              send=.27,roughness=.239)
    for at,k in [(45.729,.043),(45.966,.067),(46.279,.0412),(46.58,.053),(47.4,.036)]:
        b.rustle(at,.412,k,-.24)
        b.rustle(at+.108,.33,k*.59,.49)
    b.spray(45.941,1.889,.0281,.33,1.65,1291,-.82)
    b.glass(46.196,.493,21,.047,-.4,.36)
    b.knife(47.83,.159,-1.,1.36,.312,.74,.56,.82,.31)
    b.metal(47.926,685,.792,.091,-.11,False,.421)
    b.air(47.98,2.258,[(37,126,.82),(141,309,.48),(471,773,.15)],.031,
          .02,.09,1.94,.48,roughness=.07)


def exit_rain(b):
    for j in range(4):
        at=48.35+j*.61
        pan=[.36,.49,.63,.81][j]
        g=[.91,.83,.68,.47][j]
        b.rustle(at-.172,.39,.029*g,pan)
        b.stones(at,.117,11,.037*g,pan,1.82,.13,True)
        b.hit_low(at,.087*g,91,.04,pan,.28)
        b.spray(at+.021,.239,.019*g,pan,1.43,51,.09)
    # 剩下的地方留給滴落到鏡框上的一滴水。
    a=CUE['last']
    b.air(a-.229,.252,[(1587,3174,.47),(3740,7410,.27)],.016,.096,.162,.062,.17)
    b.bead(a,.173,.07,873)
    b.metal(a+.002,740,.328,.071,.068,False,.123)
    b.air(a+.004,.607,[(2104,4072,.37),(4190,8750,.55),(8870,13630,.217)],
          .0871,.06,.018,.491,.149,0,.21)
    b.spray(a+.003,.178,.021,.047,.84,42,.067)


def compose():
    b=Foley(41371)
    for scene in (first_cut,overpass,lattice,fault,altar,spark,detonation,exit_rain):
        scene(b)
    y=b.print(3.34,.721)
    t=b.t
    # 回聲一起壓下，在鋼筋聲中讓出每次新撞擊和故意的兩處抽氣。
    y*=curve(t,(0,1),(1.1,1.06),(3.44,1),(8.23,.92),(9.6,1.),(12,1.04),
             (15.03,.93),(16.21,.84),(16.89,1.07),(19.26,1.11),(21.81,1.),
             (23.21,.91),(24.37,.87),(26.98,.77),(27.293,0),(27.492,0),(27.5,1),
             (28.36,.96),(32.,1.03),(33.,1.06),(35.37,1.03),(37.62,.89),
             (38.68,1.09),(40.89,1.07),(41.62,1.03),(43.751,1.),
             (43.859,0),(43.991,0),(44.,1.),(44.32,.93),(45.69,.97),
             (47.83,.94),(48.035,.513),(48.4,.92),(50.66,.95),(51.2,1.14))
    return y
