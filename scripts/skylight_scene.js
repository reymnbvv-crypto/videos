// cloud_skylight.py 在本機 Chromium 內執行。每面輸出三個世界座標和一個反射率，共十個浮點數。
async () => {
  const {THREE:T}=await import('./engine/three.js');
  const {world,grove,light,layer}=window.valley;
  layer.scene.updateMatrixWorld(true);
  const groups=[];
  let faces=0;
  function append(top,leaf){
    top.traverseVisible(m=>{
      if(!m.isMesh||m.material.transparent)return;
      const g=m.geometry;
      if(!g.index||g.index.count%3||g.isInstancedBufferGeometry||Array.isArray(m.material))throw Error('不支援此網格 '+m.name);
      const total=g.index.count/3;
      const record=M=>{
        groups.push({g,M,leaf});
        faces+=total;
      };
      if(m.isInstancedMesh){
        for(let i=0;i<m.count;i++){
          const matrix=new T.Matrix4();
          m.getMatrixAt(i,matrix);
          record(matrix.premultiply(m.matrixWorld));
        }
      }else record(m.matrixWorld);
    });
  }
  append(world,false);
  append(grove.trees,true);
  window.writeVideo=async ({sink,block})=>{
    let k=0,index=0;
    const values=new Float32Array(block/4),u=new T.Vector3();
    const post=async()=>{
      const url=sink+'/shell/'+index++;
      const r=await fetch(url,{method:'POST',body:new Blob([values.subarray(0,k)])});
      if(!r.ok)throw Error('傳送失敗');
      k=0;
    };
    for(const {g,M,leaf} of groups){
      const {position:p,color:c}=g.attributes,i=g.index.array;
      for(let j=0;j<i.length;j+=3){
        let shade=0;
        for(let f=0;f<3;f++){
          const n=i[j+f];
          u.fromBufferAttribute(p,n).applyMatrix4(M);
          values[k++]=u.x;
          values[k++]=u.y;
          values[k++]=u.z;
          if(c)shade+=.2126*c.getX(n)+.7152*c.getY(n)+.0722*c.getZ(n);
        }
        // 負數代表有稀疏針葉的卡片。每兩公尺的遮光率由烘焙器按位置決定。
        values[k++]=leaf?-.11:c?Math.min(.81,shade/3):.15;
        if(k===values.length)await post();
      }
    }
    if(k>0)await post();
  };
  return {faces,sun:light.sun.toArray()};
}
