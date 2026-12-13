// 檢查兩條裝卸線的交接、鋼索長度和滾動，並用實際頂點檢查12名腳夫的落腳。
import { THREE as T } from '../engine/three.js';

export function quayCheck({world,light}){
  const find=name=>light.moving.getObjectByName(name);
  const berths=[0,1].map(i=>{
    const g=find('泊位吊運 '+i);
    const [load,rope,cart,drum]=['聯運貨盤','牽引繩','碼頭台車','吊頭絞盤'].map(n=>g.getObjectByName(n));
    for(const mesh of [load,cart,...cart.children])mesh.geometry.computeBoundingBox();
    for(const wheel of cart.children){
      const rim=wheel.geometry.boundingBox;
      if(Math.abs(rim.min.x+1.815)>.001||Math.abs(rim.max.x-1.836)>.001||Math.abs(rim.min.y+.708)>.001)
        throw Error('請核對台車輪緣 '+JSON.stringify(rim));
    }
    return {load,rope,cart,drum,platform:cart.geometry.boundingBox.max.y-load.geometry.boundingBox.min.y,
            lift:new T.Box3(),track:new T.Box3(),start:null,end:null};
  });
  const people=find('埠頭行人').children.map(m=>({m,last:[null,null],steps:[0,0]}));
  if(people.length!==12)throw Error('請使用完整港區模型');
  const paths=[new T.Box3(),new T.Box3()];
  const p=new T.Vector3();
  let slip=0,clearance=Infinity;
  function sample(frame) {
    for(const berth of berths){
      const {load,rope,cart,drum,platform}=berth;
      const up=load.position.y-platform;
      const down=rope.position.y-rope.scale.y;
      if(frame===0)berth.start=up;
      berth.end=up;
      if(up<-.00001||Math.abs(up+drum.rotation.z*drum.position.x)>.00001||
         rope.scale.y<3||Math.abs(down-load.position.y-7.618)>.001)
        throw Error('吊臂交接或捲盤出錯 '+JSON.stringify({frame,platform,up,down}));
      if(Math.abs(cart.position.z)>.001)clearance=Math.min(clearance,up);
      for(const wheel of cart.children){
        if(Math.abs(wheel.position.y-.708-.47)>.001||Math.abs(wheel.position.x)>.001||
           Math.abs(wheel.rotation.x*.708-cart.position.z)>.001)throw Error('碼頭台車離軌 '+frame);
      }
      if(frame%6===0){
        berth.lift.expandByObject(load);
        berth.track.expandByObject(cart);
      }
    }
    for(const {m,last,steps} of people){
      const pos=m.geometry.attributes.position;
      const foot=[null,null];
      for(let k=0;k<pos.count;k++){
        const y=pos.getY(k);
        if(y<-.00001)throw Error('步行穿過棧板 '+frame);
        if(y>1e-7)continue;
        p.fromBufferAttribute(pos,k);
        const j=p.x>0?1:0;
        p.applyMatrix4(m.matrixWorld);
        foot[j]=Math.min(foot[j]??Infinity,p.z);
      }
      if(foot.every(z=>z===null))throw Error('步行雙腳離地 '+frame);
      for(let j=0;j<2;j++){
        if(foot[j]!==null){
          if(last[j]===null)steps[j]++;
          else slip=Math.max(slip,Math.abs(foot[j]-last[j]));
        }
        last[j]=foot[j];
      }
      if(frame%6===0)paths[m.position.x<304?0:1].expandByObject(m,true);
    }
  }
  function result(){
    const rise=berths.map(({start,end})=>end-start);
    const steps=people.flatMap(w=>w.steps);
    if(clearance<1||rise[0]<29||rise[1]>-31||slip>.00001||Math.min(...steps)<46)
      throw Error('港區動作不完整 '+JSON.stringify({clearance,rise,steps,slip}));
    const boxes=paths.map(b=>b.expandByScalar(.01));
    for(const {lift,track} of berths){
      track.min.y=282.48; // 容許輪緣貼軌
      boxes.push(track,lift);
    }
    for(const b of paths)b.min.y=282.124; // 只略過鋪板及釘頭
    const tri=new T.Triangle(),hits=[];
    world.getObjectByName('雲港').traverse(m=>{
      if(!m.isMesh)return;
      const pos=m.geometry.attributes.position,idx=m.geometry.index.array;
      for(let i=0;i<idx.length;i+=3){
        tri.a.fromBufferAttribute(pos,idx[i]).applyMatrix4(m.matrixWorld);
        tri.b.fromBufferAttribute(pos,idx[i+1]).applyMatrix4(m.matrixWorld);
        tri.c.fromBufferAttribute(pos,idx[i+2]).applyMatrix4(m.matrixWorld);
        for(const [j,b] of boxes.entries())if(b.intersectsTriangle(tri)&&!hits[j])
          hits[j]={id:m.name,p:tri.a.toArray().map(x=>+x.toFixed(2))};
      }
    });
    if(hits.length)throw Error('港區路徑碰撞 '+JSON.stringify(hits));
    return {clearance,rise,steps:steps.reduce((a,b)=>a+b,0),slip};
  }
  return {sample,result};
}
