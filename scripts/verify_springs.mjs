// 以正片的真實地形檢查天然山泉。水幕為透明材質，直接從出水位置往前後找不透明的岩壁。
import assert from 'node:assert/strict';
import { THREE as T } from '../engine/three.js';
import { stoneForest } from '../videos/010-cloud-city/karst.js';
import { cataracts } from '../videos/010-cloud-city/layout.js';

function inspect(fine){
  const root=new T.Group();
  const rock=new T.MeshBasicMaterial({side:T.DoubleSide});
  stoneForest(root,{rock},fine);
  root.updateMatrixWorld(true);
  let total=0,gap=0,buried=0;
  for(const [id,[x,y,z,width,az]] of cataracts.entries()){
    const d=new T.Vector3(Math.sin(az),0,Math.cos(az));
    const side=new T.Vector3(d.z,0,-d.x);
    const start=new T.Vector3(x,y,z);
    function depth(p){
      // 岩唇可能和好幾段山壁交疊。從遠處依三角形的面向累計覆蓋層數。
      const hits=new T.Raycaster(p,d,0,2340).intersectObjects(nearby,false);
      let layers=0,exit=0;
      for(const hit of hits.reverse()){
        if(!layers)exit=hit.distance;
        layers+=hit.face.normal.dot(d)>0?1:-1;
      }
      return layers>0?exit:0;
    }
    const lip=root.getObjectByName('泉口 '+id);
    const nearby=root.children.filter(m=>{
      const g=m.geometry;
      if(!g.boundingBox)g.computeBoundingBox();
      return g.boundingBox.distanceToPoint(start)<129;
    });
    // 取主水幕中央及兩側八個位置。計算出水前穿過的岩層。
    for(let k=-4;k<=4;k++){
      const p=start.clone().addScaledVector(side,width*k*.1);
      if(depth(p)){
        if(k===0){
          const [,,,,,speed,down=0]=cataracts[id];
          let fall=0;
          for(let j=1;j<=18;j++){
            const t=j*.2;
            const v=p.clone().addScaledVector(d,speed*t/(1+.052*t));
            fall=t*(down+4.905*t);
            v.y-=fall;
            if(!depth(v))break;
            assert(j<18,'瀑布 '+id+' 的中央主流未流出山壁');
          }
          buried=Math.max(buried,fall);
        }
      }else{
        const back=new T.Raycaster(p,d.clone().negate(),0,72).intersectObjects(nearby,false)[0];
        assert(back&&back.distance<2,'瀑布 '+id+' 開口 '+k+' 和崖唇相距 '+(back?.distance??'>72')+' m');
        gap=Math.max(gap,back.distance);
      }
      total++;
    }
    if(!lip)continue;
    // 對帶有獨立崖唇的山泉，在岩床裡取樣。至少有一點也必須在另一座基岩裡。
    // 從同一點向左、右都先碰到對應岩壁的背面，排除僅在畫面上重疊的情況。
    const mountains=nearby.filter(m=>!m.name.startsWith('泉口 '));
    const test=(p,m,s)=>{
      const ray=new T.Raycaster(p,side.clone().multiplyScalar(s),.001,1600);
      const hit=ray.intersectObject(m,false)[0];
      return hit&&hit.face.normal.dot(side)*s>0;
    };
    const coords=lip.geometry.attributes.position;
    let supported=false;
    for(let i=0;i<coords.count;i+=31){
      const p=new T.Vector3().fromBufferAttribute(coords,i);
      if(mountains.some(m=>m.geometry.boundingBox.containsPoint(p)&&test(p,m,1)&&test(p,m,-1))){
        supported=true;
        break;
      }
    }
    assert(supported,'瀑布 '+id+' 的崖唇和基岩未相交');
  }
  console.log(fine?'原生':'預覽',cataracts.length+' 處天然瀑布，'+total+' 個出口取樣，最近岩面最大間隙 '+
    gap.toFixed(2)+' m，中心流出岩壁高度落差最多約 '+buried.toFixed(2)+' m');
  root.children.forEach(m=>m.geometry.dispose());
  rock.dispose();
}
inspect(false);
inspect(true);
