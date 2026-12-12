"""以同一機位測量精細靜態陰影換區時的亮度誤差。"""
import argparse
import asyncio
import base64
import io
import json
import numpy as np
from PIL import Image

from cloud_frames import REPO_ROOT, SETUP, render_page

# 依日光相機的右向與上向，二分查找兩次更新之間的區界。
CROSSINGS = """async () => {
 const {THREE:T}=await import('./engine/three.js');
 const {flight}=await import('./videos/010-cloud-city/flight.js');
 const {light}=window.valley, sun=light.sun;
 const u=new T.Vector3(0,0,-1).cross(sun).normalize();
 const v=sun.clone().cross(u);
 const boundaries=[];
 for(const normal of [u,v]){
   const index=t=>Math.round(normal.dot(flight(t))/128);
   let last=index(0);
   for(let i=1;i<=54*60;i++){
     const current=index(i/60);
     if(current===last)continue;
     let a=(i-1)/60,b=i/60;
     for(let j=0;j<31;j++){
       const mid=(a+b)*.5;
       if(index(mid)===last)a=mid;
       else b=mid;
     }
     boundaries.push([(a+b)*.5,normal]);
     last=current;
   }
 }
 const update=light.update;
 window.fixedShot=(entry)=>{
   const [index,side]=entry,[t,n]=boundaries[index];
   light.update=eye=>{
     const anchor=eye.clone();
     anchor.position.addScaledVector(n,.0001*side);
     anchor.updateMatrixWorld(true);
     update(anchor);
   };
   try{
     const {data}=window.frame(t);
     const shift=light.uniforms.streetVP.value.elements.slice(12,14);
     return {data,t,shift};
   }finally{light.update=update}
 };
 return boundaries.map(x=>x[0]);
}"""

def rgb(frame):
    with Image.open(io.BytesIO(base64.b64decode(frame['data']))) as picture:
        return np.array(picture.convert('RGB'),np.int16)

async def inspect(args):
    meta = json.loads((REPO_ROOT/'videos/010-cloud-city/meta.json').read_text())
    async with render_page(gl_egl=args.gl_egl) as (page, server):
        errors=[]
        page.on('console',lambda msg:errors.append(msg.text[:2000]) if msg.type=='error' else None)
        page.on('pageerror',lambda error:errors.append(str(error)))
        setup = SETUP.replace('window.dispose=', 'window.valley=session.state;window.dispose=')
        await page.evaluate(setup, dict(meta=meta,width=args.width,board=False,mode='',sampleGrid=args.sample_grid))
        cuts=await page.evaluate(CROSSINGS)
        print(f'近景陰影共有 {len(cuts)} 次換區',flush=True)
        if not cuts:
            raise ValueError('航線沒有跨越陰影換區界線')
        pairs=[]
        for i in sorted(range(len(cuts)),key=lambda k:cuts[k]):
            a,b=[await page.evaluate('window.fixedShot',[i,side]) for side in (-1,1)]
            jump=np.linalg.norm(np.subtract(a['shift'],b['shift']))
            if abs(jump-.5)>.000001:
                raise RuntimeError(f'{i} 沒有更新靜態陰影 {jump}')
            diff=abs(rgb(a)-rgb(b)).astype(np.float32)
            med=diff.mean()
            changed=(diff.max(2)>4).mean()
            print(f'{cuts[i]:.6f}s　平均差 {med:.6f}　最大 {int(diff.max())}　變動超過四階 {changed:.6%}',flush=True)
            pairs.append([med,changed])
        await page.evaluate('window.dispose()')
        if errors:
            raise RuntimeError(errors)
    error,area=np.max(pairs,axis=0)
    print(f'最大平均差 {error:.6f}，超過四階的最大比例 {area:.6%}',flush=True)
    if error>.05 or area>.002:
        raise ValueError('投影換區的變動過大')

if __name__=='__main__':
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument('--gl-egl',action='store_true')
    p.add_argument('--width',type=int,default=512)
    p.add_argument('--sample-grid',type=int,choices=[2,3,4],default=2)
    asyncio.run(inspect(p.parse_args()))
