"""原創配樂《逆雨》。從開縫瓷環的音高取出 D、降 E、A 三音動機。
固定拍號在斬擊之前瓦解。倒城出現時聲部逆行，火種落地才重回主音。
"""
import numpy as np
from scipy import signal
from acoustics import Stage, CUE, TAU, SR, clock, curve, smooth, envelope, phase, tone, modes, orchestra


class Ensemble(Stage):
    def bow(self, at, n, duration, gain, pan=None, attack=.249, fade=.435,
            intensity=1, articulation=0., tilt=0., send=.526):
        # 把升降滑音放在拉弓中段，不改變起弓的長度。
        v='bass' if n<36 else ('cello'+str(intensity) if n<51 else 'violas1' if n<65 else 'violins1')
        if pan is None:
            pan=(-.117 if n<36 else .37 if n<51 else .16 if n<65 else -.45)
        shape=self.rng.uniform(-.032,.031)
        if tilt:
            source=orchestra.sample(v,n,duration*1.19,SR,start=.04,detune=shape)
            t=clock(duration)
            bend=smooth((t/duration-.35)/.59)
            index=np.cumsum(2**((tilt*bend)/12))-1
            x=np.arange(source.shape[-1])
            sample=np.array([np.interp(index,x,row) for row in source])
        else:
            sample=orchestra.sample(v,n,duration,SR,start=.053,detune=shape)
            t=np.arange(sample.shape[-1])/SR
        strength=.63+.37*smooth(t/duration/.66)
        if articulation:
            speed=articulation*(1+.018*np.cos(6.073*t))
            strength*=.75+.35*np.abs(np.sin(phase(speed)*.5+.7))**2
        env=envelope(t, min(attack,.59*duration), min(fade,.5*duration))
        self.put(at,sample*strength*env,gain,pan,send,width=.81)

    def string_section(self, at, tones, duration, gain, attack=.281, fade=.44, wide=.81, trem=0.):
        # 一弓一音。不同座位的弓速與弓根噪聲不完全相同。
        for i,n in enumerate(tones):
            pan=(.02 if n<36 else .47 if n<51 else .203 if n<64 else -.597)
            p=pan*wide+self.rng.uniform(-.133,.136)
            level=gain*(1.132 if n<36 else .98 if n<53 else .789 if n<71 else .61)
            self.bow(at+i*.012,n,duration,level,p,attack*self.rng.uniform(.83,1.227),fade,
                     intensity=2 if n>=36 and n<51 else 1,
                     articulation=trem*self.rng.uniform(.89,1.1))
            if n>=45 and wide>1:
                self.bow(at+.024+i*.009,n,duration*.98,.45*level,-pan*.964,
                         attack*.96,fade*.95,articulation=trem*.94)

    def brass(self, at, notes, length, gain, edge=.38):
        for i,n in enumerate(notes):
            pos=[.11,-.46,.49,-.23][i%4]
            self.play(at+.018*i,'horn2',n,length,gain*(1.03-.13*i),pos,
                      attack=edge,release=min(.75,length*.38),detune=.017*(i-1),
                      start=.033,send=.52,width=.76,
                      shape=lambda t:.57+.43*smooth(t/(length*.61)))

    def wire(self, at, n, gain, pan, linger=2.82, lift=0., soft=False):
        """撥出雙弦的顫動、弦碼摩擦和左手按音。D 與降 E 的彎音回應鋼皮的音色。"""
        t=clock(linger)
        rng=self.rng
        f=tone(n+rng.uniform(-.014,.016))
        slide=smooth((t-.066)/.227)
        vib=.036*slide*np.sin(31.13*t)
        pluck=rng.uniform(.176,.289)
        p=phase(f * 2**((.17*np.exp(-47*t)+slide*lift+vib)/12))
        y=np.zeros_like(t)
        k0=.000117 if soft else .00019
        for h in range(1,10 if soft else 23):
            if h*f>16000:break
            phi=p*h*np.sqrt(1+k0*h*h)
            shape=np.sin(np.pi*h*pluck)/h**(1.26 if soft else .94)
            tail=np.exp(-t*(.62+.239*h**1.33)*(f/413)**.327)
            y+=shape*tail*(np.sin(phi)+.53*np.sin(phi*1.0036+.31))
        s=0
        for hz,r in [(149,7),(338,12),(515,17),(771,21)]:
            num,den=signal.iirpeak(hz,r,SR)
            s+=signal.lfilter(num,den,y)
        y+=s*.29
        y+=(.21*self.noise(t,802,2873)+.149*self.noise(t,1902,7866))*np.exp(-176*t)
        self.put(at,y*envelope(t,.019 if soft else .00093,min(.45,linger*.41)),
                 gain,pan,.72 if soft else .43)

    def drum(self, at, key, gain, pan=.0, big=False):
        """不同皮面的張力分配，中央重槌加上近鼓框的短槌。"""
        f=tone(key)
        t=clock(1.946 if big else .879)
        d=.338 if big else .146
        y=modes(t,f,[(1,1,d),(1.528,.68,d*.731),(2.137,.29,d*.631),
                     (2.319,.22,d*.512),(2.931,.18,d*.414),(3.599,.12,d*.27)],.356,.0017)
        strike=self.noise(t,220,2060)*.483*np.exp(-73*t)
        strike+=.32*self.noise(t,1800,6891)*np.exp(-227*t)
        self.put(at, np.tanh(1.38*y+strike)*envelope(t,.0014,.14),gain,pan,.391)
        self.hit(at+.005,'drum',gain*.331,pan,-4.4 if big else 2.9,1.06,.381)
        if big:
            self.hit(at+.021,'timpani',gain*.238,pan-.17,-7.,2.162,.38)

    def spiccato(self, at, n, level, pan, length=.28):
        self.play(at,'short1',n,length,level,pan,.008,.079,
                  start=.003,detune=self.rng.uniform(-.027,.027),send=.41)
        self.play(at+.018,'pizz2',n-12,length+.21,level*.72,-pan,.002,.14,
                  detune=self.rng.uniform(-.029,.029),send=.31)

    def glass_harmonic(self, at, n, volume, length, pan, reverse=False):
        """虛按弦長的高次共振，將近似瓷聲的泛音留在動作間隙。"""
        t=clock(length)
        f=tone(n)
        p=phase(f*(1+.0016*np.cos(24.5*t)+.0022*np.sin(8.87*t)))
        y=.54*np.sin(p)+.31*np.sin(p*1.0026+.38)+.22*np.sin(p*2.712)+.081*np.sin(p*3.91)
        y*=np.exp(-t*(3.27/length))*envelope(t,.048,.411)
        self.put(at, y[::-1] if reverse else y,volume,pan,.871)


def prologue(o):
    # 近景的第一聲留給雨滴。動機從低音大提琴拋向鏡片內的高泛音。
    o.bow(-.34,38,4.221,.0143,.18,.89,.91)
    o.glass_harmonic(-.1,74,.0111,1.26,-.376,True)
    o.bow(.5,57,3.62,.0095,-.298,1.1,.95,tilt=-.92)
    o.glass_harmonic(1.784,75,.0139,1.86,.43)
    o.wire(2.59,57,.037,-.27,2.81,-.09,True)
    o.bow(2.643,34,3.284,.018,.133,.971,.67)
    o.bow(3.837,50,3.063,.015,.344,.72,.53)
    o.bow(4.085,53,3.951,.0137,-.214,1.076,.77)
    # 隨著雨棚錯位，撥弦逐漸縮短。
    for at,n,g,pan,bend in [(4.863,62,.073,-.333,.11),(5.259,63,.052,.369,-.36),
                            (5.633,57,.042,-.23,.0),(6.608,50,.061,.286,-.135),
                            (7.236,46,.058,-.317,.08),(7.753,51,.052,.37,-.47),
                            (8.308,45,.063,-.38,.11)]:
        o.wire(at,n,g,pan,1.536,bend)
    o.string_section(6.16,[31,43,51,62],2.68,.015,.849,.462)
    o.string_section(8.452,[26,38,45,53,63],3.91,.0214,.533,.665)
    o.bow(9.297,69,2.82,.0168,-.412,1.22,.561,tilt=.975)
    o.bow(9.611,74,2.51,.0131,.28,1.013,.631,tilt=-.141)
    o.play(9.623,'brush',54,2.532,.0146,-.12,.901,.3,send=.587)
    o.bow(10.1,27,2.131,.0187,.03,.84,.21)
    o.glass_harmonic(10.916,69,.024,1.119,.47,True)


def bridge(o):
    # 速度以 132 bpm 為中心，跨過匝道後由斬擊主導拍點。
    o.string_section(11.87,[26,38,57,65],2.58,.0191,.197,.28,trem=8.4)
    o.string_section(13.67,[27,39,46,62,69],2.195,.0231,.349,.187,trem=11.2)
    o.bow(13.845,62,1.79,.026,-.363,.283,.162,tilt=2.81)
    o.bow(14.61,75,.994,.0124,-.47,.562,.12,tilt=1.87)
    for i,(dt,n,weight) in enumerate([
        (0,62,1.25),(.341,63,.79),(.487,69,.86),(.884,63,.984),(1.132,62,.84),
        (1.365,57,1.073),(1.79,58,1.),(2.016,62,.87),(2.219,63,1.21),
        (2.613,69,.91),(2.826,70,1.01),(3.0,74,1.12),(3.18,75,1.17)]):
        o.spiccato(12.013+dt,n,.033*weight,(-1)**i*.414,.311 if i<8 else .235)
    for at,n,g,pan in [(12,38,.102,.084),(12.438,47,.064,-.37),(12.914,41,.084,.26),
                       (13.376,38,.091,-.11),(13.962,44,.062,.433),(14.437,39,.092,-.34),
                       (14.863,49,.066,-.37),(15.084,46,.061,.42),(15.277,50,.057,-.14)]:
        o.drum(at,n,g,pan)
    o.play(14.198,'roll',49,1.404,.019,.12,.739,.143,start=.68)
    o.drum(15.612,32,.134,.016,True)
    o.bow(15.565,38,2.335,.019,.12,.161,1.276)
    o.glass_harmonic(16.545,74,.021,2.025,-.212)
    o.wire(17.427,63,.037,.297,1.484,-.87,True)
    o.bow(17.649,45,1.66,.014,.183,.391,.337,tilt=.54)
    o.wire(18.043,57,.0367,-.261,.884,.21)
    o.glass_harmonic(18.257,69,.026,.549,.146,True)


def office(o):
    a=CUE['grid']
    o.string_section(18.964,[26,38,45,57],1.215,.029,.219,.191,1.02,8.36)
    o.string_section(19.974,[27,39,46,58,65],1.093,.028,.144,.331,1.03,11.13)
    o.string_section(20.902,[31,43,50,63,69],1.219,.028,.203,.18,1.04,12.89)
    o.string_section(21.918,[33,45,58,66,70,74],.661,.031,.179,.21,1.02,15.31)
    # 在兩刀之間拉弓，保留每一聲金屬的頭部。
    for i,(at,n) in enumerate(zip(a,[62,63,69,65,63,62,58,62,63,69,70,75])):
        gap=a[i+1]-at if i<11 else .198
        side=(-1 if i%2 else 1)*.45
        o.spiccato(at+.46*gap,n,.043+i*.001,side,min(.34,.13+gap*.58))
        if i<6:
            o.wire(at+.66*gap,n-12,.051,-side,.584,.34)
    for j,(at,k,g) in enumerate([(19.225,33,.134),(19.705,46,.083),(20.08,38,.114),
                                 (20.48,51,.067),(20.833,34,.111),(21.169,44,.069),
                                 (21.441,39,.097),(21.625,43,.077),(21.781,44,.081),
                                 (21.916,45,.071),(22.009,48,.076),(22.201,39,.109)]):
        o.drum(at,k,g,.293*(-1)**j)
    o.brass(20.79,[38,45],1.56,.029,.719)
    o.play(21.53,'roll',60,.832,.032,.18,.566,.091,start=2.10)
    o.drum(22.361,27,.206,.038,True)
    o.brass(22.254,[34,41,46],1.69,.052,.204)
    o.string_section(22.27,[22,34,41,46,53,62],1.85,.036,.16,.561,1.154)
    o.bow(22.141,74,1.762,.024,-.438,.169,.217,tilt=-3.21)
    o.bow(22.446,69,1.453,.026,.41,.111,.31,tilt=-2.86)
    o.play(22.367,'scrape',54,1.593,.023,.04,.374,.39,start=.53)
    # 高空的鏡片只餘泛音，一根弦逐漸拉高後止住。
    o.glass_harmonic(23.94,81,.045,2.04,.164)
    o.wire(24.461,74,.039,-.382,2.091,.0,True)
    o.bow(24.69,26,2.563,.018,.22,.73,.197)
    o.bow(25.061,69,2.225,.013,.41,.95,.117,tilt=1.03)
    o.bow(25.459,50,1.79,.026,-.33,.96,.056)
    o.bow(25.964,51,1.313,.017,.04,.851,.056)
    o.glass_harmonic(26.026,75,.036,1.24,-.23,True)


def reversal(o):
    # 截斷後沉默約 0.2 秒，橫切畫面時完全讓位給瓷環與斬風。
    o.brass(28.078,[38,45,51],3.879,.038,.861)
    o.string_section(28.066,[26,38,45,57,62],2.281,.029,.439,.582,1.21)
    o.string_section(29.96,[27,39,46,58,63],2.392,.032,.44,.451,1.17)
    for at,n,pan in [(28.347,57,-.27),(29.238,63,.248),(30.128,62,-.33)]:
        o.wire(at,n,.054,pan,2.116,-.16,True)
    o.bow(28.46,74,3.49,.0186,-.56,1.099,.48,tilt=.934)
    o.bow(28.732,75,3.22,.0167,.48,.79,.521,tilt=-1.017)
    o.play(30.546,'scrape',47,1.951,.019,-.18,.78,.463,start=2.81)
    o.string_section(31.417,[26,45,50],2.115,.014,.281,.96,.66)
    o.glass_harmonic(32.717,69,.0169,1.821,-.07)
    # 留出石階升起的空間。瓷環重新亮起時由高音倒放般接近。
    o.glass_harmonic(37.941,81,.0135,.824,.241,True)
    o.glass_harmonic(38.825,86,.013,2.093,-.334)
    o.glass_harmonic(39.431,75,.016,1.594,.372)
    o.bow(39.774,62,1.223,.009,.129,.44,.279,tilt=-.94)


def conflagration(o):
    # 三個火面依原速再現前三音，階梯每升一層都多疊一個八度。
    for i,(at,n) in enumerate(zip(CUE['ignite'],[38,39,45])):
        o.drum(at-.014,31+2*i,.093+i*.022,.17*(-1)**i,True)
        o.wire(at+.079,n+12,.071,(-1)**i*.337,.824,.09)
        o.string_section(at-.101,[n-12,n,n+7,n+12,n+24],.91,
                .021+.006*i,.183,.184,1.03+i*.092,8.71+i*2)
        o.brass(at-.034,[n,n+7],.867,.034+i*.004,.259)
    o.play(42.31,'roll',54,1.527,.027,.32,.914,.174,start=4.1)
    o.bow(42.674,69,1.16,.024,-.47,.427,.121,tilt=2.15)
    for j,n in enumerate([62,63,69,70,74,75,81]):
        o.spiccato(42.541+.194*j,n,.033,(-1)**j*.54,.217)
    a=CUE['fire']
    o.drum(a+.16,26,.204,.0,True)
    o.play(a+.137,'roll',44,2.39,.0376,-.17,.079,1.272,start=2.841)
    o.brass(a+.093,[38,45,50,53],3.918,.059,.37)
    o.string_section(a+.136,[26,38,45,50,53,57,65],4.068,.039,.36,.449,1.19)
    # 瓷環動機高出一個八度，火浪蓋過最後一拍才驟停。
    for i,(at,d,n) in enumerate([(44.193,1.157,74),(45.11,.813,75),
                                  (45.795,.994,81),(46.598,.743,77),(47.196,.93,74)]):
        o.bow(at,n,d,.047,-.467,.146,.276)
        o.bow(at+.049,n-12,d*.97,.041,.48,.194,.207)
        o.bow(at+.018,n+12,d*.89,.0146,.061,.219,.33)
        if i<4:
            o.drum(at+.016,34+i%2*4,.121,.23*(-1)**i,i%2==0)
    o.string_section(46.206,[26,41,57,62,69],1.886,.031,.361,.325,1.13,12.11)
    o.glass_harmonic(47.934,74,.0439,2.86,-.192)
    o.bow(47.882,38,2.673,.0176,.06,.223,1.881)
    o.glass_harmonic(49.382,69,.017,1.586,.26)
    o.wire(49.572,62,.0226,-.327,1.473,-.084,True)


def compose():
    o=Ensemble(5732)
    for block in (prologue,bridge,office,reversal,conflagration):
        block(o)
    t=o.t
    music=o.print(3.49,.649)
    # 斬風最密集時讓出弦樂的中頻。領域形成後音樂退盡，讓雨完全消失。
    music*=curve(t,(0,.94),(1.18,.74),(2.49,.82),(4.4,1.13),(7.8,1.),
                 (12.01,1.21),(14.75,1.08),(15.748,.809),(16.18,.472),(17.094,.92),
                 (18.88,.764),(19.44,.971),(22.239,1.114),(22.36,.88),(23.73,.784),
                 (24.29,.5),(25.38,.96),(27.19,1.04),(27.298,0),(27.957,0),
                 (28.3,.946),(30.21,1.12),(32.029,.89),(33.83,0),(37.9,0),
                 (38.54,.83),(40.54,.81),(41.076,.11),(41.42,.91),(43.65,1.06),
                 (43.839,0),(44.103,0),(44.36,.84),(45.59,1.02),(47.78,1.06),
                 (48.13,.479),(48.71,.72),(50.69,.63),(51.18,.0))
    return music
