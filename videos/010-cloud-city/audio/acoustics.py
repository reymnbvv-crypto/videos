"""影片裡的聲源。取與 Three.js 視圖相同的公尺座標，求發聲時刻和聲音到達攝影機的時刻。"""
import json
from functools import lru_cache
import subprocess

import numpy as np
from scipy import signal

from orchestration import HERE, SR, smooth, band

SPEED_OF_SOUND = 343
CONTROL = 120

# 以實景不透明三角面挑選的少數早期反射。記錄離表面約 3.3 公分的取樣點與相對強度。
# 餘下空間交給長殘響。更換山壁和橋面後以 verify_cloud_audio.py --space 重新核對聲路。
ECHOES = {
    'viaduct': [([49.603,141.56,-618.252],.163), ([271.27,157.88,-561.612],.299),
                ([349.057,173.274,-438.117],.184)],
    'port': [([146.157,270.308,-1214.055],.304), ([377.662,294.039,-1283.693],.214)],
    'pier': [([13.023,269.675,-1348.624],.291), ([387.924,311.077,-1255.543],.179)],
    'hull': [([343.697,306.004,-1296.75],.247), ([13.596,266.28,-1347.384],.316),
             ([156.154,231.98,-1231.791],.139)],
    'isles': [([-174.433,325.441,-1387.469],.169), ([335.611,290.137,-1517.137],.133)],
}


@lru_cache(maxsize=1)
def flight_data():
    # 引擎在高幀率與低幀率預覽間可切換。音效固定使用每秒 120 筆的原始航線。
    js = """
        import {flight,length} from './flight.js';
        import {lift,cageHeight,mills,cataracts,sluices,tide,release,viaduct,fleet,isles} from './layout.js';
        import {carriage} from './ropeway.js';
        import {berth,transfer} from './harbour.js';
        import {eccentric,pinionAngle,stroke} from './mill.js';
        import {shipPose,shaftAngle,tailFlags} from './fleet.js';
        import {THREE as T} from '../../engine/three.js';
        import {pennants} from './trade.js';
        import {lipAngle} from './cascade.js';
        import {formation} from './cranes.js';
        const hz = +process.argv[1];
        const near = formation().filter(b=>b.first);
        const rows=[],birds=[],cars=[],cranes=[],plungers=[],shafts=[];
        const berths=[berth(0),berth(1)];
        const flag=pennants(new T.Group(),{solid:new T.MeshBasicMaterial()},[tailFlags[0]]);
        const cloth=[],tip=new T.Vector3();
        const indices=eccentric.flatMap((r,i)=>r?[i]:[]);
        for(let i=0; i<=Math.round(length*hz); i++) {
          const t=i/hz,p=flight(t),ships=fleet.map((_,i)=>shipPose(i,t));
          cars.push([-1,1].map(k=>{
            const {x,y,z,s,turn}=carriage(k,t);
            return [x,y,z,s,turn];
          }));
          cranes.push(berths.map((_,k)=>{
            const {change,travel,turn}=transfer(k,t);
            return [change,travel,turn];
          }));
          plungers.push(indices.map(k=>{
            const theta=pinionAngle(t*mills[k][5]+k*.43);
            const {dy,down}=stroke(k,theta);
            return dy-down;
          }));
          shafts.push(fleet.map((_,k)=>[-13.93,27.27].map(z=>shaftAngle(k,t,-16.24,z))));
          flag(t);
          cloth.push(flag.tip(0,tip).toArray());
          birds.push(near.map(b=>{
            const q=b.pose(t);
            return [q.x,q.y,q.z,q.wing,q.power];
          }));
          rows.push([t,p.x,p.y,p.z,p.speed,p.yaw,p.pitch,p.bank,p.distance,cageHeight(t),...ships.flat()]);
        }
        console.log(JSON.stringify({lift,mills,cataracts,sluices,tide,release,viaduct,isles,birds,rows,lipAngle,
                                    cars,berths,cranes,indices,plungers,shafts,fleet,cloth}));
    """
    raw = subprocess.check_output(['node','--input-type=module','-e',js,str(CONTROL)],cwd=HERE.parent)
    return json.loads(raw)


def magnitude(v):
    return np.sqrt(np.sum(v*v,axis=0))


def unit(v):
    return v/np.maximum(.001,magnitude(v))


def row_sum(a,b):
    return np.sum(a*b,axis=0)


def pad(v,n):
    if v.ndim==1:
        return np.broadcast_to(v[:,None],(3,n))
    return v


class Valley:
    def __init__(self):
        data = flight_data()
        records = np.asarray(data['rows']).T
        self.t = records[0]
        self.pos = records[1:4]
        self.speed = records[4]
        yaw,pitch,bank = np.radians(records[5:8])
        self.run = records[8]
        self.mills, self.falls, self.isles = data['mills'], data['cataracts'], data['isles']
        self.sluices = data['sluices']
        self.release = data['release']
        self.lip = data['lipAngle']
        self.tide = data['tide']
        # YXZ 依序對應偏航、俯仰和側傾。以影片的方向把世界座標送到兩耳。
        sy,cy = np.sin(yaw),np.cos(yaw)
        sp,cp = np.sin(pitch),np.cos(pitch)
        sr,cr = np.sin(bank),np.cos(bank)
        self.right = np.stack([cy*cr-sy*sp*sr,cp*sr,sy*cr+cy*sp*sr])
        self.front = np.stack([sy*cp,sp,-cy*cp])
        X,Z,H,a = data['lift']
        self.cage = np.stack([np.full_like(self.t,X+np.sin(a)*13.68),records[9]+6,
                              np.full_like(self.t,Z+np.cos(a)*13.68)])
        self.shaft = np.array([X+np.sin(a)*7.18,H+5.41,Z+np.cos(a)*7.18])
        self.rail = [X,Z]
        self.birds = np.asarray(data['birds']).transpose(1,2,0)
        self.vessels = records[10:].reshape(-1,6,len(self.t))
        self.scales = np.asarray(data['fleet'])[:,5]/150.
        self.shafts = np.asarray(data['shafts']).transpose(1,2,0)
        self.cloth = np.asarray(data['cloth']).T
        self.cars = np.asarray(data['cars']).transpose(1,2,0)
        self.berths = data['berths']
        self.hoists = np.asarray(data['cranes']).transpose(1,2,0)
        self.plungers = dict(zip(data['indices'],np.asarray(data['plungers']).T))
        bridge = data['viaduct']
        self.bridge = bridge
        self.train = np.stack([86-(self.t-17)*13.76,np.full_like(self.t,bridge['cap']+4),
                               np.full_like(self.t,bridge['z']+12.05)])

    def project(self,position):
        return Source(self,position)

    def at(self,t,x):
        return np.interp(t,self.t,x)

    def vessel(self,i,x=0,y=0,z=0):
        # 船身局部公尺數。依 Three.js 的 YXZ 變換，把船長、側傾和升沉交給同一個模型。
        a,b,c,yaw,pitch,bank = self.vessels[i]
        x,y,z = self.scales[i]*np.array([x,y,z])
        x,y = x*np.cos(bank)-y*np.sin(bank), x*np.sin(bank)+y*np.cos(bank)
        y,z = y*np.cos(pitch)-z*np.sin(pitch), y*np.sin(pitch)+z*np.cos(pitch)
        u,v = np.sin(yaw),np.cos(yaw)
        return np.stack([a+v*x+u*z,b+y,c-u*x+v*z])

    def call(self,name):
        if name=='viaduct':
            return self.train+np.array([[1.291],[2.294],[0]])
        if name=='hull':
            return self.vessel(0,-7,-31,36)
        if name=='isles':
            return np.asarray(self.isles[0][:3])+[17,19,26]
        if name in ('port','pier'):
            pier = self.berths[int(name=='pier')]
            return np.array([pier['x']-13,pier['floor']+39,pier['z']])
        raise ValueError('沒有這個聲源 '+name)

    def gear(self,i):
        x,y,z,r,a,_ = self.mills[i]
        d = -37.2/np.sqrt(2)
        return np.array([x,y,z])+r/68*np.array([d*np.cos(a)+8.72*np.sin(a),d,8.72*np.cos(a)-d*np.sin(a)])

    def pump(self,i):
        # 模型的副軸在主輪 225 度方向。用曲柄行程定位十字頭上隨行的滑塊。
        x,y,z,r,a,_ = self.mills[i]
        d = -49.6/np.sqrt(2)
        s = r/68
        return np.stack([np.full_like(self.t,x+s*(d*np.cos(a)+26.65*np.sin(a))),
                         y+s*(d+self.plungers[i]),
                         np.full_like(self.t,z+s*(26.65*np.cos(a)-d*np.sin(a)))])

    def rotor(self,i,u=.5):
        x,y,z,r,a,w = self.mills[i]
        dx = -np.sign(w)*r*np.sin(u)
        return np.array([x+dx*np.cos(a),y+r*np.cos(u),z-dx*np.sin(a)])

    def stream(self,i,h):
        x,y,z,w,a,speed = self.falls[i][:6]
        age = np.sqrt(2*h/9.81)
        d = speed*age/(1+.052*age)
        return np.array([x+d*np.sin(a),y-h,z+d*np.cos(a)])

    def sluice(self,i,ratio,side=0.):
        """沿水幕指定相對落差，橫向 0 是閘口中心，兩邊為正負 1。"""
        x,y,z,a,width,_ = self.sluices[i]
        down = self.release['down']
        h = (y-self.tide)*ratio
        t = (np.sqrt(down**2 + 19.62*h)-down)/9.81
        d = self.release['speed']*t/(1+.052*t)
        u = (side*.5+.108*np.sqrt(ratio))*width
        return np.array([x+d*np.sin(a)+u*np.cos(a),y-h,z+d*np.cos(a)-u*np.sin(a)])

    def downstrokes(self,index):
        # 肩部與腕部由不同相位決定，兩者之間是整片翼面向下最快的時刻。
        phase,power = self.birds[index,3:]
        peak = np.arange(np.pi+.4,phase[-1],2*np.pi)
        peak = peak[peak>phase[0]]
        return np.interp(peak,phase,self.t),np.interp(peak,phase,power)


class Source:
    def __init__(self, scene, pos, via=None):
        self.scene = scene
        self.t = scene.t
        self.path = pad(np.asarray(pos),len(scene.t))
        # 直達與早期反射一起回推發聲時刻。反射路徑有兩段，聲像朝向最後一段的起點。
        end = scene.pos if via is None else pad(np.asarray(via),len(scene.t))
        extra = 0. if via is None else magnitude(end-scene.pos)
        out = self.path
        for _ in range(4):
            travel = (magnitude(out-end)+extra)/SPEED_OF_SOUND
            out = np.stack([scene.at(self.t-travel,p) for p in self.path])
        diff = (out if via is None else end)-scene.pos
        self.distance = magnitude(out-end)+extra
        self.emit = scene.t-self.distance/SPEED_OF_SOUND
        self.pan = row_sum(unit(diff),scene.right)
        self.behind = smooth(-row_sum(unit(diff),scene.front))
        if not np.all(np.diff(self.emit)>0):
            raise ValueError('聲源的到達時序異常')

    def nearest(self):
        k = np.argmin(self.distance)
        return self.t[k], self.distance[k], self.pan[k]

    def at_ear(self, emitted):
        return np.interp(emitted,self.emit,self.t)

    def where(self,t,ref):
        pan = np.interp(t,self.t,self.pan)
        d = np.interp(t,self.t,self.distance)
        return pan, 1./np.sqrt(1.+(d/ref)**2)

    def moving(self,b,first,wave,level,ref,send=.36,width=.84,wall=.0,room=1,echo=None):
        """左右耳分開計時，高頻經距離與頭部遮蔽衰減。輸入訊號的零點是發聲時間。"""
        last = first+wave.shape[-1]/SR
        begin = max(0, self.at_ear(first)-.015)
        end = min(b.seconds,self.at_ear(last)+.015)
        if end <= begin or not wave.size:
            return
        k = round(begin*SR)
        t = (k+np.arange(round(end*SR)-k))/SR
        pan = self.scene.at(t,self.pan)
        d = self.scene.at(t,self.distance)
        behind = self.scene.at(t,self.behind)
        start = self.scene.at(t,self.emit)-first
        dry = np.zeros((2,len(t)),np.float32)
        # 兩耳的延遲差上限為 0.57 毫秒。先限制頻寬，避免迎面接近時產生混疊。
        wave = band(wave,21,15100)
        far = signal.sosfiltfilt(signal.butter(2,1860,fs=SR,output='sos'),wave)
        close = np.exp(-d*.00268)*(.98-.55*behind)*(1.-wall)
        source = np.arange(wave.shape[-1])
        for ear,s in enumerate((-1,1)):
            audible = close*(1.-.44*smooth(-s*pan))
            at = (start+.000284*s*pan)*SR
            near0 = np.interp(at,source,wave,left=0,right=0)
            far0 = np.interp(at,source,far,left=0,right=0)
            dry[ear] = near0*audible+far0*(1-audible)
        power = level/np.sqrt(1+(d/ref)**2) * (1-.145*behind)
        b.put(k/SR,dry,power,pan*width,send,room=room,width=1)
        if echo:
            for via,gain in ECHOES[echo]:
                reflection = Source(self.scene,self.path,via)
                reflection.moving(b,first,wave,level*gain,ref,.42,.938,wall=.65)
