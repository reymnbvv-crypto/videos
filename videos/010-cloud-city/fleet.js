// 航程和船艏方向共用 layout。每一葉槳從船身座標旋轉，懸吊的尾旗由風相位驅動。
import { THREE as T } from '../../engine/three.js';
import { fleet, voyage } from './layout.js?v=56b5e6153531';
import { Shop, colors as C } from './architecture.js?v=56b5e6153531';
import { worker, pennants, signalman } from './trade.js?v=56b5e6153531';
import { foundry } from './model.js?v=56b5e6153531';

export function shipPose(i,t){
  const [x,y,z,yaw]=voyage(i,t);
  return [x,y,z,yaw,.013*Math.sin(.47*t+.76*i),.019*Math.sin(.53*t+1.31*i)];
}
export const shaftAngle=(i,t,x,z)=>(x<0?1:-1)*(t*(5.67+.21*i)+.29*z);

export const tailFlags=[
  [-36.59,9.32,55.15,14.21,1.64,-.14,1.91,0xba3524],[36.59,9.32,55.15,14.29,1.64,.083,4.68],
  [.2,36.43,67.88,16.9,1.71,.034,4.13,0x8b2418],[.2,34.96,67.28,11.26,.89,-.11,3.6,0xe6b25c]
];

export async function airships(env,water,light,fine) {
  const hangar=await foundry(env,'airship.glb?v=3');
  const fleetRoot=new T.Group();fleetRoot.name='雲海船隊';
  const trails=new T.Group();trails.name='排氣';
  const paint=[0x79231b,0x944526,0x236158,0x6a3426,0x29555e,0x9c4227,0x6a2524,0x9b662e];
  const rigs=fleet.map((ship,i)=>{
    const root=new T.Group(),puff=new T.Group();
    const tint=light.fabric(paint[i]);
    const detailed=fine&&i<=1;
    const deck=hangar.part(detailed?'Aerial':'Merchant',tint);
    deck.position.set(0,0,0);
    root.name='第 '+(i+1)+' 號艇';
    root.scale.setScalar(ship[5]/150);
    root.add(deck);
    let flags,answer;
    if(i===0){
      const watch=new Shop();
      for(const [x,z,a,c,task] of [[-6.51,22.39,-1.86,C.turquoise,1],[-7.57,10.1,-1.3,C.chalk,0],
          [-6.3,-22.6,-2.1,C.scarlet,0],[-7.22,-2.1,2.97,C.oiled,2],[2.18,39.16,.07,C.turquoise,0],
          [7.61,16,.01,C.red,2]]){
        const f=z/49;
        worker(watch,x,-31.61+3.21*f*f+.86*f**4,z,a,c,task);
      }
      // 艉甲板向上收窄，報信台墊成水平，避開橫過旗面的尾索。
      const x=-4.12,z=43.34,a=-.68,u=z/49;
      const y=-31.63+3.21*u*u+.86*u**4+.14;
      watch.block(1,x,y-.177,z,1.09,.35,1.11,C.cypress);
      watch.block(1,x,y-.046,z,1.14,.092,1.17,C.cedar);
      for(const s of [-1,1])watch.block(2,x+s*.469,y-.053,z,.083,.108,1.176,C.brass);
      if(fine)answer=signalman(root,light.solid,x,y,z,a,true);
      else worker(watch,x,y,z,a,C.turquoise,1);
      const crew=watch.mesh(light.solid);
      crew.name='值班船員';root.add(crew);
      flags=pennants(root,light,tailFlags);
    }
    const rotors=[];
    for(const x of [-16.24,16.24])for(const z of [-20.67,20.53]){
      const blade=hangar.part('Propeller',light.solid);
      blade.position.set(x,-27.6,z+6.74);
      root.add(blade);
      rotors.push(blade);
      if(z>0) {
        water.vent(puff,x,-26.67,26,9.6,1.86,3.34,39.3,detailed?17:8,.13);
        if(detailed)water.vent(puff,x,-26.8,42,15.9,1.1,5.6,47.2,10,.072);
      }
    }
    fleetRoot.add(root);trails.add(puff);
    return {root,puff,deck,rotors,flags,answer};
  });
  hangar.done();
  light.moving.add(fleetRoot);water.all.add(trails);
  function update(t) {
    rigs.forEach(({root,puff,rotors,flags,answer},i)=>{
      flags?.(t);answer?.(t);
      const [x,y,z,yaw,pitch,bank]=shipPose(i,t);
      root.position.set(x,y,z);
      root.rotation.set(pitch,yaw,bank,'YXZ');
      puff.position.copy(root.position);
      puff.rotation.copy(root.rotation);
      puff.scale.copy(root.scale);
      for(const blade of rotors)blade.rotation.z=shaftAngle(i,t,blade.position.x,blade.position.z);
    });
  }
  return {fleetRoot,trails,rigs,update};
}
