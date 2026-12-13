// 從同源 GLB 按可動部件取出剛體。Blender 的顏色保留為線性值，不經過十六進位再量化。
import { THREE as T } from '../../engine/three.js';
import { loadGLB } from '../../engine/glb.js';

function batch(root) {
  root.updateWorldMatrix(true,true);
  const inverse=root.matrixWorld.clone().invert(),offset=new T.Matrix4();
  const normal=new T.Matrix3(),v=new T.Vector3(),meshes=[];
  let verts=0,indices=0;
  root.traverse(m=>{
    if(!m.isMesh) return;
    meshes.push(m);
    verts+=m.geometry.attributes.position.count;
    indices+=m.geometry.index.count;
  });
  if(!meshes.length) throw new Error('零件沒有可見的網格 '+root.name);
  const g=new T.BufferGeometry(),xyz=new Float32Array(verts*3),rgb=new Float32Array(verts*3);
  const n=new Float32Array(verts*3),kind=new Float32Array(verts);
  const cavity=new Uint8Array(4*verts);
  const index=verts>65535?new Uint32Array(indices):new Uint16Array(indices);
  let start=0,first=0;
  for(const mesh of meshes){
    const {position,normal:ns,_cavity:light}=mesh.geometry.attributes;
    // Blender 原稿也能直接預覽。離線雙面可見度以每頂點四個位元組內嵌在 GLB。
    if(!light)cavity.fill(255,start*4,(start+position.count)*4);
    else {
      if(light.itemSize!==4||light.count!==position.count||!light.normalized||!(light.array instanceof Uint8Array)){
        throw new Error('模型遮光資料與頂點不符 '+mesh.name);
      }
      cavity.set(light.array.subarray(0,4*position.count),start*4);
    }
    const col=mesh.material.color, id=Number(mesh.material.name.split('_')[0]);
    if(!Number.isFinite(id))throw new Error('不明的工坊材質 '+mesh.material.name);
    offset.multiplyMatrices(inverse,mesh.matrixWorld);
    normal.getNormalMatrix(offset);
    for(let i=0;i<position.count;i++) {
      const j=i+start;
      v.fromBufferAttribute(position,i).applyMatrix4(offset).toArray(xyz,3*j);
      v.fromBufferAttribute(ns,i).applyNormalMatrix(normal).toArray(n,3*j);
      col.toArray(rgb,3*j);
      kind[j]=id;
    }
    for(const i of mesh.geometry.index.array) index[first++]=start+i;
    start+=position.count;
  }
  g.setAttribute('position',new T.BufferAttribute(xyz,3));
  g.setAttribute('normal',new T.BufferAttribute(n,3));
  g.setAttribute('color',new T.BufferAttribute(rgb,3));
  g.setAttribute('kind',new T.BufferAttribute(kind,1));
  g.setAttribute('cavity',new T.BufferAttribute(cavity,4,true));
  g.setIndex(new T.BufferAttribute(index,1));
  g.computeBoundingSphere();
  return g;
}

export async function foundry(env,src) {
  const glb=await loadGLB(env,'models/'+src);
  const cache=new Map();
  return {
    part(name,material) {
      const raw=glb.scene.getObjectByName(name);
      if(!raw)throw new Error('GLB 缺少零件 '+name);
      if(!cache.has(name))cache.set(name,batch(raw));
      const mesh=new T.Mesh(cache.get(name),material);
      mesh.name=name;
      mesh.position.copy(raw.position);
      mesh.quaternion.copy(raw.quaternion);
      return mesh;
    },
    done:glb.dispose
  };
}
