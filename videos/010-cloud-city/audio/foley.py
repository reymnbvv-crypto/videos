"""水輪、索道、火車、飛艇、吊運和鶴群的動作聲。短響按發聲時刻排入同一張攝影機時間表。"""
import numpy as np
from scipy.signal import find_peaks

from acoustics import CONTROL, Valley, magnitude
from ambience import gust, arch_echo
from orchestration import Ensemble, SR, TAU, clock, curve, envelope, phase, smooth, tone


def strike(b, hz, material, size=1):
    """每種材料有自己的非整比共振模態和衰減，保留接觸時短促的噪聲。"""
    modes = {
        'cedar': [(1,1,.146),(1.48,.81,.116),(2.86,.36,.091),(4.13,.33,.079),(6.13,.31,.044)],
        'iron': [(1,1,.43),(1.67,.59,.29),(2.18,.49,.39),(3.43,.28,.25),(4.77,.23,.17),(8.47,.18,.14)],
        'bronze': [(1,.78,.94),(1.48,.36,1.15),(2.004,.82,1.06),(2.448,.31,.71),
                   (3.094,.27,.56),(4.517,.34,.37),(5.716,.22,.35),(7.86,.18,.27)]
    }[material]
    decay = max(m[-1] for m in modes)*size
    t = clock(min(6.3,decay*5.1))
    y = np.zeros_like(t)
    for k,a,d in modes:
        f = hz*k*b.rng.uniform(.993,1.007)
        phi = TAU*f*(t+.000317*np.exp(-t*61)) + b.rng.uniform(-.5,.5)
        y += a*np.sin(phi)*np.exp(-t/(d*size))
        if material=='bronze':
            y += a*.42*np.sin(1.004*phi)*np.exp(-t/(d*size))
    v = b.noise(t,311,2176,3) + .39*b.noise(t,2011,7837)
    y += v * np.exp(-t*(68 if material=='cedar' else 131))
    return y*envelope(t,.0018,.29*decay)


def calls(b,v):
    # 飛鶴的氣囊與喉音。遇見機位之前偶爾短促對鳴，振翼越過左耳。
    for index,at,length,f,g in [(1,2.446,.486,543,.027),(3,3.74,.36,631,.021),
                                (4,4.322,.481,589,.019),(5,6.005,.291,512,.014)]:
        bird = v.project(v.birds[index,:3])
        t = clock(length)
        u = t/length
        glide = curve(u,(0,.714),(.163,1.024),(.41,1),(.83,.89),(1,.669))
        reed = 1+.017*np.sin(118*t)+.0069*b.noise(t,9,61)
        phi = phase(f*glide*reed)
        rasp = sum(a*np.sin(i*phi) for i,a in enumerate([0,.61,.84,.44,.36,.26,.19,.147,.073,.111]))
        cry = (rasp+.287*b.noise(t,914,3538,3))*envelope(u,.149,.448)
        bird.moving(b,at,cry,g*1.69,84,.68)
    for index in (2,0,4,5):
        p = v.project(v.birds[index,:3])
        times,power = v.downstrokes(index)
        # 最後五次下拍。滑翔時只留羽梢漏風的輕響。
        end = np.searchsorted(times,p.emit[np.argmin(p.distance)])
        for k,(at,strength) in enumerate(zip(times[end-5:end],power[end-5:end])):
            t = clock(.37)
            pulse = np.exp(-((t-.138)/.092)**2)
            whoof = (.93*b.noise(t,69,311,3) + .61*b.noise(t,311,993) + .34*b.noise(t,878,5691))
            feathers = .69+.26*np.sin(39*t)+.14*np.cos(126*t)
            gain = (.021 if k<3 else .037)*strength**1.26
            p.moving(b,at-.138,pulse*whoof*feathers,gain,29,.37,.78)


def hydraulic(b,v):
    # 水斗每次到達槽口下方就濺水，輪齒和軸承在稍後受力。與場景共用八座輪的相位。
    for i in [0,1,4,5,6]:
        x,y,z,r,a,w = v.mills[i]
        p = v.project(v.rotor(i,1.51))
        axle = v.project([x,y,z])
        mouth = v.project(v.rotor(i,.799))
        when = p.nearest()[0]
        lo = when - (8.14 if i in (0,1) else 5.24)
        hi = when + (6.48 if i in (0,1) else 4.27)
        gain = {0:1,1:.71,4:.93,5:.8,6:.87}[i]
        step = TAU/48
        t = clock(hi-lo)
        omega = abs(w)
        a0 = (i*.43+v.lip)*np.sign(w)
        u = ((lo+t)*omega + a0-.799)*48
        motion = .69+.197*np.cos(u) + .063*np.sin(2*u)
        scratches = b.noise(t,182,756,3)*gust(b,t,47,.43)
        hull = b.noise(t,45,98,3) + .57*b.noise(t,83,214)
        drone = (np.sin(u*47+.19*np.sin(.28*u))+.42*np.sin(u*138+.29*np.sin(.61*u)))
        y = (.58*scratches + hull + drone*.61) * motion
        axle.moving(b,lo,y*envelope(t,3.26,2.94),.051*gain,94,.49,.52)
        # 木軸的吱聲隨負載顫動，靠近時才有連串齒響。
        for k in range(-3,4):
            at = when+.078+k*1.893+i*.44
            q = clock(.92+b.rng.uniform(-.187,.31))
            amp = (.71+.214*np.sin(q*46)+.084*b.noise(q,24,153))*envelope(q,.247,.56)
            strain = phase((133+21*np.sin(k))*(1+.12*np.sin(5*q)+.095*q+.047*np.sin(29*q)))
            creak = (.714*np.sin(strain) + .46*np.sin(strain*1.89) + .21*np.sin(strain*4.41))
            wave = (creak+.39*b.noise(q,241,1243))*amp
            p.moving(b,at,wave,.023*gain,59,.54)
        k0 = int(np.ceil((lo*omega+a0-.799)/step))
        k1 = int(np.floor((hi*omega+a0-.799)/step))
        for k in range(k0,k1+1):
            impact = (.799+step*k-a0)/omega
            at = mouth.at_ear(impact)
            pan,atten = mouth.where(at,84)
            u = (at-when)
            g = gain*np.exp(-.074*u*u)*b.rng.uniform(.74,1.176)
            b.spray(at-.011,.459,.0127*g*atten,pan*.81,2.23,552,-pan*.18)
            knock = strike(b,b.rng.uniform(63,94),'cedar',.964)
            mouth.moving(b,impact-.023,knock,.078*g,83,.47)
            for n in range(2):
                pitch = b.rng.uniform(124,169) if not n else b.rng.uniform(255,288)
                clank = strike(b,pitch,'iron',.433 if n else .75)
                axle.moving(b,impact+.119+n*.058,clank,g*(.034 if not n else .02),102,.47)
        # 耳邊掠過下行的輪緣時，風壓、水滴、低頻的重心並不同時抵達。
        if i!=1:
            pan,att = p.where(when,44)
            t = clock(1.796)
            wave = (1.27*b.noise(t,29,92,3)+.69*b.noise(t,116,421)+.21*b.noise(t,376,2333))
            wake = wave*np.exp(-((t-.823)/.45)**2)*envelope(t,.26,.32)
            p.moving(b,when-.957,wake,gain*.073,43,.464,.633)
            for j in range(4):
                at = when-.893+j*.219+b.rng.uniform(-.064,.066)
                d,a = p.where(at,49)
                b.spray(at,.511,gain*a*.026,d*.77,.867+.514*j,793,-.237*d)
                q = clock(.331)
                front = b.noise(q,119,547,2) + .581*b.noise(q,810,4981)
                y = front * np.exp(-((q-.154)/.057)**2)
                p.moving(b,at-.222,y*envelope(q,.061,.121),.048*gain,46,.249)
            # 軸榫與弧形鐵條的兩級撞擊。聽見的節距取自 72 齒大輪與 24 齒副輪。
            contact = v.project(v.gear(i))
            rate = TAU/(72*omega)
            # 兩輪嚙合點在局部座標的 225 度方向，與水斗的護唇有不同的零點。
            origin = (TAU*5/8-i*.43)/w
            centre = np.interp(when,v.t,contact.emit)
            for m in range(-4,4):
                beat = origin+(round((centre-origin)/rate)+m)*rate
                strength = gain*np.exp(-.561*(beat-centre)**2)
                contact.moving(b,beat,strike(b,79.4,'iron',.79),.069*strength,64,.58)
                latch = strike(b,234+m*.37,'cedar',.61)
                contact.moving(b,beat+.046,latch,.067*strength,63,.44)
                ring = strike(b,457,'iron',.38)
                contact.moving(b,beat+.080,ring,.036*strength,59,.57)
            b.put(when+.011,strike(b,56.3,'cedar',1.33),.051*gain*att,.84*pan,.558)



def valves(v,i):
    """用十字頭位移的極值觸發止回閥，求拋物線頂點以免挑到較早的一格。"""
    y = v.plungers[i]
    peaks = np.flatnonzero(np.diff(np.sign(np.diff(y))))+1
    for k in peaks:
        q = y[k-1]-2*y[k]+y[k+1]
        at = v.t[k]+.5*(y[k-1]-y[k+1])/q/CONTROL
        yield at, q>0


def pumps(b,v):
    # 回程吸水、去程加壓。中段聽滑塊摩擦，折返才有閥瓣和受壓水管的聲音。
    for i,drive in v.plungers.items():
        piston = v.project(v.pump(i))
        when = piston.emit[np.argmin(piston.distance)]
        travel = np.gradient(drive,1/CONTROL)
        first = when-5.4
        t = clock(10.42)
        velocity = v.at(first+t,travel)/np.max(abs(travel))
        friction = b.noise(t,114,539,3)+.27*b.noise(t,661,3410)
        air = .69*b.noise(t,54,137)+.41*b.noise(t,263,878)
        wave = friction*abs(velocity)**1.1 + air*np.maximum(0,-velocity)
        piston.moving(b,first,wave*gust(b,t,4.1,.26)*envelope(t,2.78,2.41),.018,59,.31)
        for at,bottom in valves(v,i):
            if abs(at-when)>5.23:
                continue
            flux = np.exp(-.035*(at-when)**2)*(.87 if not bottom else 1)
            # 水錘的頭一波壓力在管內迅速下降，留下較細的一聲銅環。
            u = clock(1.428)
            theta = phase((47.3+1.2*i)*(1+.594*np.exp(-u*12)))
            chamber = (np.sin(theta)+.46*np.sin(2.032*theta)+.19*np.sin(3.22*theta))
            rebound = chamber*np.exp(-u*3.7)*envelope(u,.032,.37)
            release = b.noise(u,469,1611)*.56+.81*b.noise(u,74,254)
            rebound += release*np.exp(-u*3.1)*envelope(u,.091,.43)
            piston.moving(b,at,rebound,.075*flux,104,.49,.8)
            piston.moving(b,at+.013,strike(b,109+6*i,'iron',.81),.058*flux,112,.51)
            piston.moving(b,at+.112,strike(b,282+11*i,'bronze',.46),.018*flux,91,.47)


def ropeway(b,v):
    # 兩條車線的輪軸都按夾索器的轉角計時，遠處交會，掠過時已在兩耳的不同位置。
    meet = v.t[np.argmin(abs(v.cars[0,3]))]
    for j,car in enumerate(v.cars):
        holder = v.project(car[:3])
        cabin = v.project(car[:3]-np.array([[0],[5.87],[0]]))
        near = holder.emit[np.argmin(holder.distance)]
        first = meet-2.66
        t = clock(near+4.94-first)
        spin = v.at(first+t,car[4])
        # 表面綁線、轉軸和木廂分別激起不同頻帶。兩耳的頻移在傳聲時才計入。
        buzz = .634*b.noise(t,227,791,3)+.41*b.noise(t,969,4911)+.19*b.noise(t,4201,9896)
        hum = (.58*np.sin(spin*24)+.3*np.sin(spin*48+.08*np.sin(spin*2.7))
               +.23*np.sin(spin*72)+.13*np.sin(spin*145.2))
        rim = .62+.243*np.sin(spin)+.168*np.cos(4*spin+j*.89)
        rustle = (.85*b.noise(t,76,299)+.49*b.noise(t,407,1422))*gust(b,t,11,.47)
        strength = envelope(t,3.82,3.28)*gust(b,t,3.9,.164)
        holder.moving(b,first,(buzz*rim+.52*hum)*strength,[.042,.039][j],47,.49,.954)
        cabin.moving(b,first,rustle*strength,.025,33,.3,.887,room=0)
        # 兩部客廂各一聲短鈴，讓遠處的汽笛先收尾。
        ring = strike(b,tone([74,81][j]),'bronze',.758)
        cabin.moving(b,meet+.716+.477*j,ring,[.044,.035][j],84,.63,.92)
        for k in range(-6,7):
            contact = TAU*(round(v.at(near,car[4])/TAU)+k)
            if car[4,-1]<0:
                at = np.interp(-contact,-car[4],v.t)
            else:
                at = np.interp(contact,car[4],v.t)
            g = np.exp(-1.612*(at-near)**2)*b.rng.uniform(.86,1.07)
            holder.moving(b,at,strike(b,281+j*39,'iron',.233),.021*g,43,.49,.89)
            holder.moving(b,at+.064,strike(b,111+j*9,'cedar',.52),.027*g,38,.312,.87,room=0)
        # 近處聲音跟著索輪轉過，廂架較低且帶有側向風壓。
        u = clock(1.52)
        breath = b.noise(u,41,139,3)+.46*b.noise(u,109,589)+.18*b.noise(u,1157,4490)
        surge = np.exp(-((u-.694)/.226)**2)
        cabin.moving(b,near-.62,breath*surge*envelope(u,.2,.31),.061,32,.24,.94,room=0)


def bridge(b,v):
    loco = v.project(v.call('viaduct'))
    # 貨車越過對岸。汽笛不是畫面切點，三根發聲管依蒸氣壓力先後開啟。
    for start,dur in [(18.448,.711),(19.478,1.586)]:
        t = clock(dur)
        frequency = 1-.039*np.exp(-29*t)-.042*smooth((t-dur+.22)/.223)+.00144*np.sin(t*41)
        vapor = b.noise(t,902,4347,3)
        whistle = 0.
        for j,f in enumerate((294.2,440.1,585.74)):
            phi = phase(f*frequency)
            wave = np.sin(phi)+.33*np.sin(2*phi)+.131*np.sin(3*phi)
            whistle += wave*envelope(t,.107+j*.027,.198)*(.59-.112*j)
        whistle += .119*vapor*envelope(t,.061,.43)
        loco.moving(b,start,whistle,.091,219,.67,.753,echo='viaduct')
    t = clock(10.71)
    cadence = (13.76/.815)*t*2.0
    steam = np.maximum(0,np.cos(cadence))**2.76
    chuff = b.noise(t,99,439)+.283*b.noise(t,503,2219)
    carriage = b.noise(t,127,446)*gust(b,t,31,.37)
    exhaust = v.project(v.train+np.array([[-5.71],[2.844],[0]]))
    exhaust.moving(b,16.6,(.66*steam*chuff+.237*carriage)*envelope(t,1.51,3.44),.065,216,.337)
    # 主拱西端的鋼軌接縫。四對動輪先過，五部貨車各有前後兩對輪。
    x = v.bridge['x']-.5*v.bridge['span']
    joint = v.project([x,v.bridge['cap']+.96,v.bridge['z']+12.05])
    for i in range(6):
        offset = i*12.7+2.08 if i else 0.
        axles = (-1,1) if i else (-1,-1/3,1/3,1)
        for sign in axles:
            axle = offset+sign*.336*(11.64 if i else 15.97)
            at = np.interp(axle-x,-v.train[0],v.t)
            clack = strike(b,153+16*i,'iron',.31)
            joint.moving(b,at,clack,.037,145,.54)
    # 掠過兩盞鏈燈，兩耳依拱孔實際位置錯開。接著是穿拱聲和出洞的尾流。
    x = v.bridge['x']
    z = v.bridge['z']
    for s in [-1,1]:
        lantern = v.project([x+33.4*s,81,z+18.32])
        when,d,p = lantern.nearest()
        t = clock(.994)
        buffeting = .911*b.noise(t,41,194)+.754*b.noise(t,255,1230)+.32*b.noise(t,942,4199)
        pulse = .477*np.exp(-((t-.336)/.127)**2)+.619*np.exp(-((t-.679)/.149)**2)
        lantern.moving(b,when-.647,buffeting*envelope(t,.23,.31)*pulse,.069,47,.31,.89,room=0)
        for j in range(4):
            ring = strike(b,442+119*j,'iron',.219)
            lantern.moving(b,when-.228+.09*j,ring,.0118,54,.61,.87,room=0)
        bell = strike(b,tone(66 if s>0 else 62),'bronze',.789)
        lantern.moving(b,when-.089 if s>0 else when+.088,bell,.049,42,.83,.913)
    b.rush(28.039,1.09,.067,-.35,41,239,.44,.41)
    b.rush(28.391,1.22,.046,.77,186,1006,.49,.69)
    t = clock(1.561)
    psi = phase(39+43*np.exp(-t*3.86))
    mod = .683*np.sin(psi) + .412*np.sin(2.013*psi)
    b.put(27.827,mod*envelope(t,.14,.863),.094,0,.231)
    b.spray(28.166,1.61,.013,-.32,1.23,689,.77)

def ascent(b,v):
    # 兩道鋼索以 6.5 公尺半徑收放。以貨廂和導軌所在的每一個孔格求出兩種碰撞時刻。
    car = v.project(v.cage)
    pulley = v.project(v.shaft)
    theta = v.cage[1]/6.5
    t = clock(11)
    angle = v.at(t+28,theta)
    spin = 1.29*np.sin(32*angle)+.51*np.sin(32*angle*2.018)
    air = (.944*b.noise(t,70,181)+.45*b.noise(t,256,1140)+.184*b.noise(t,1573,5961))
    rumble = air*(.81+.261*np.cos(24*angle))+.5*spin
    rumble *= envelope(t,3.41,3.66)
    car.moving(b,28,rumble,.046,57,.31)
    winch = b.noise(t,119,604,3)*(.51+.25*np.cos(angle*94))
    chain = np.sin(angle*718+.33*np.sin(angle*21))
    y = (winch + .39*chain + .196*np.sin(angle*1526))*envelope(t,3.12,2.91)
    pulley.moving(b,28,y,.051,73,.62)
    for j in range(11,17):
        level = -7+14.36*j
        emitted = np.interp(level,v.cage[1]-5.9,v.t)
        if 28<emitted<38:
            car.moving(b,emitted,strike(b,80,'cedar',1.06),.086,51,.38)
            car.moving(b,emitted+.091,strike(b,217,'iron',.79),.054,46,.471)
            car.moving(b,emitted+.139,strike(b,608,'iron',.42),.023,46,.377)
        # 另一個時鐘是相機向上掠過橫桁，遠快於貨物。
        when = np.interp(level,v.pos[1,30*CONTROL:],v.t[30*CONTROL:])
        if 32.37<when<35.41:
            r = v.project([v.rail[0]-14,level,v.rail[1]])
            s = clock(.44)
            y = (b.noise(s,83,477,3) + .46*b.noise(s,771,5631))
            y *= np.exp(-((s-.189)/.076)**2)
            r.moving(b,when-.226,y,.052,32,.36,.84)
    for at,f in [(32.831,183),(33.294,230),(33.937,167),(34.761,211)]:
        t = clock(.553)
        u = t/.553
        freq = f*(.82+.39*np.sin(u*3.47)+.033*np.sin(138*t))
        psi = phase(freq)
        wire = sum(np.sin(psi*k)*k**-.78 for k in [1,2.027,3.113,4.17,5.29])
        wire *= envelope(t,.041,.396) * gust(b,t,35,.486)
        car.moving(b,at,wire,.027,29,.68)
    for k in range(18):
        t = 32.17+.1561*k
        sound = strike(b,[462,772,613][k%3],'iron',.257)
        weight = np.exp(-.93*(t-33.989)**2)
        car.moving(b,t,sound,.046*weight,49,.54)
        if k%3==0:
            car.moving(b,t+.047,strike(b,132,'cedar',.76),.072*weight,49,.54)
    b.rush(34.052,1.52,.076,.57,41,226,.43,.47)



def winding(v,k):
    """取捲筒有移動的第一段到最後一段。忽略浮點數造成的末位來回。"""
    delta = np.flatnonzero(abs(np.diff(v.hoists[k,2]))>1.e-9)
    return v.t[delta[0]], v.t[delta[-1]+1]


def quay(b,v):
    for k,port in enumerate(v.berths):
        x,y,z = port['x']-21,port['floor'],port['z']
        _,travel,angle = v.hoists[k]
        drum = v.project([x+1.24,y+port['h']+13.22,z])
        cart = v.project(np.stack([np.full_like(v.t,x),np.full_like(v.t,y+1.178),z+travel]))
        first,last = winding(v,k)
        t = clock(last-first)
        spin = v.at(first+t,angle)
        speed = abs(v.at(first+t,np.gradient(angle,1/CONTROL)))
        weight = (speed/speed.max())**.617
        # 繩股刮過捲筒，負載越大，繩索與齒箱的共鳴越明顯。
        iron = sum(a*np.sin(n*spin+w) for n,a,w in [(91,.537,1.1),(180,.21,.67),(366,.186,.121)])
        drag = .61*b.noise(t,102,532)+.334*b.noise(t,626,3118)
        shunt = (.781+.172*np.sin(8*spin)+.104*np.cos(24*spin))
        drum.moving(b,first,(iron+drag*shunt)*weight*envelope(t,.61,.78),.023,103,.413)
        drum.moving(b,first,strike(b,211,'iron',.48),.042,97,.53)
        drum.moving(b,last,strike(b,143+k*22,'iron',.72),.044,97,.53)
        # 台車在同一座泊位的軌縫上前、後輪分別通過。先釋放空車，再由另一部接貨。
        for joint in ([7.67] if k==0 else [-17.26,-7.67]):
            for axle in (3.127,-3.127):
                moment = np.interp(joint-axle,travel,v.t)
                cart.moving(b,moment,strike(b,167+8*k,'iron',.43),.032,114,.43)
                cart.moving(b,moment+.047,strike(b,67,'cedar',.93),.037,81,.29)
        if k==1:
            cart.moving(b,last,strike(b,59,'cedar',1.41),.093,121,.58)
            cart.moving(b,last+.113,strike(b,287,'iron',.82),.041,107,.57)


def engine(b,v,i,first,last,level):
    """五葉槳的通過頻率、引擎機匣、齒輪箱和排氣。左右主機不是同相訊號。"""
    t = clock(last-first)
    lift = envelope(t,min(3.27,t[-1]*.44),min(4.44,t[-1]*.41))
    scale = v.scales[i]
    for side in (-1,1):
        x = side*16.24
        shaft = v.project(v.vessel(i,x,-27.6,27.27))
        spin = -side*v.at(t+first,v.shafts[i,1])*5
        slip = spin+side*.22+.06*np.sin(t*2.03)
        # 葉片掠過，低音來自包絡而非低於人耳的槳軸基頻。
        blade = (.63+.34*np.sin(slip)+.09*np.sin(2*slip-.761))
        turbulence = b.noise(t,42,128) + .35*b.noise(t,125,516) + .129*b.noise(t,372,942)
        motor = 0
        for n,p in [(9,1),(13,.73),(17,.51),(27,.43),(33,.41),(55,.19),(77,.131)]:
            motor += p*np.sin(n*slip*(1+side*.00216)*scale**-.383 + side*n*.133)
        wake = b.noise(t,686,5723,3)*gust(b,t,41,.41)
        drive = (.519*motor+blade*turbulence+.099*blade**2*wake)
        # 從側後方接近時，靠近鏡頭的左機先變得突出。
        power = curve(t+first,(31,.24),(37,.64),(40,1.24),(42,1.09),(44.29,1.08),(47,.49),(51,.21)) if i==0 else 1.
        wave = drive*lift*power*gust(b,t,2.22,.12)
        shaft.moving(b,first,wave,level,93 if i==0 else 108,.314,.68)
        if i==0:
            port = v.project(v.vessel(i,side*16.24,-25.68,-13.93))
            lead = -side*v.at(t+first,v.shafts[i,0])*5
            release = .119+.832*np.maximum(0,np.sin(lead+.718*side))**4
            whirl = .42*np.sin(lead*17)+.29*np.sin(lead*43+.33*np.cos(t*2.31))
            y = (b.noise(t,56,235)+.48*b.noise(t,417,1937)+whirl)*release*lift*power
            port.moving(b,first,y,.033,104,.47)


def snaps(v):
    # 只看相對於船身的旗尖加速度。船本身的直線運動交給聲源定位處理。
    speed = np.gradient(v.cloth,1/CONTROL,axis=1)
    flex = magnitude(np.gradient(speed,1/CONTROL,axis=1))
    peaks = find_peaks(flex,distance=round(.29*CONTROL),prominence=2.)[0]
    for k in peaks:
        if 38.45 < v.t[k] < 47.18:
            yield v.t[k], flex[k]


def skyport(b,v):
    engine(b,v,1,12.3,28.739,.021)
    engine(b,v,4,26.5,35.1,.021)
    engine(b,v,0,30.7,52.11,.046)
    engine(b,v,5,45.0,56,.017)
    for j,t0 in enumerate([36.39,37.782,42.36]):
        # 港鐘的三組泛音在絞索與槳風之上。讓對岸晚幾百毫秒傳回來。
        key = 'port' if j<2 else 'pier'
        dock = v.project(v.call(key))
        metal = strike(b,tone(62 if j<2 else 57),'bronze',1.7)
        dock.moving(b,t0,metal,[.083,.054,.047][j],147,.71,.91,echo=key)
    tail = v.project(v.vessel(0,*v.cloth))
    for at,force in snaps(v):
        t = clock(.63)
        f = b.rng.uniform(61,144)
        # 索具拉緊、帆布回彈，先有低拍，再散成短促的細響。
        flap = b.noise(t,109,609,3)*.83 + b.noise(t,1023,4381)*.296
        pop = .61*b.noise(t,42,159,3)+.463*np.sin(TAU*f*t)
        thud = (pop*.83+flap*gust(b,t,29,.61))*np.exp(-((t-.138)/.086)**2)
        thud += flap*gust(b,t,49,.59)*.34*np.exp(-((t-.31)/.162)**2)
        amplitude = .045*(force/17)**.697*(1+.79*np.exp(-.594*(at-45.45)**2))
        tail.moving(b,at-.138,thud*envelope(t,.027,.16),amplitude,52,.36,.927)
    # 近掠時，布邊的聲音先於艇身引擎移向右耳。
    tip = tail.emit[np.argmin(tail.distance)]
    u = clock(2.76)
    wash = b.noise(u,47,196,3)+.407*b.noise(u,254,937)+.23*b.noise(u,1141,5860)
    y = wash*gust(b,u,17,.284)*envelope(u,.37,.69)*np.exp(-((u-1.24)/.391)**2)
    tail.moving(b,tip-1.24,y,.058,43,.32,.93)
    # 汽笛以低八度呼應旋律。讓銅管共鳴有微弱的拍頻與暖機滑音。
    horn = v.project(v.call('hull'))
    for t0,dur,g in [(39.873,.879,.064),(41.029,2.306,.079)]:
        t = clock(dur)
        y = np.zeros_like(t)
        sag = 1-.106*np.exp(-t*24)-.053*smooth((t-dur+.34)/.34)
        for k,n in enumerate((33,40,45)):
            f = tone(n)*sag*(1+.00152*np.sin(14.703*t+k)+k*.0012)
            pipe = phase(f)
            y += sum(np.sin(i*pipe)/(i**1.14) for i in range(1,8))*envelope(t,.117+.094*k,.312)*(.94-.23*k)
        steam = (.47*b.noise(t,79,208)+.13*b.noise(t,266,1310)) * envelope(t,.17,.361)
        horn.moving(b,t0,.67*y+steam,g,127,.72,.79,echo='hull')
    b.rush(44.718,2.93,.031,-.59,34,274,.437,.352)
    # 在山中殘留一聲細遠的鐘。遠方水聲和林鳥仍由環境軌演奏。
    island = v.project(v.call('isles'))
    for at,pitch,level in [(46.98,62,.059),(49.439,69,.05),(50.71,74,.039)]:
        island.moving(b,at,strike(b,tone(pitch),'bronze',1.242),level,439,.91,.59,echo='isles')


def compose():
    b = Ensemble(54,52143)
    v = Valley()
    calls(b,v)
    hydraulic(b,v)
    bridge(b,v)
    ascent(b,v)
    skyport(b,v)
    pumps(b,v)
    ropeway(b,v)
    quay(b,v)
    return arch_echo(b.print(decay=3.47,room=.59),v)
