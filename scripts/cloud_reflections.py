"""沿著《雲山巨城》的航線烘焙山壁、天空和街燈在金屬濕面的反光。"""
import argparse
import asyncio
import base64
import hashlib
import io
import json
from pathlib import Path
import subprocess

import numpy as np
from PIL import Image

from cloud_frames import REPO_ROOT, SETUP, render_page

FOLDER = REPO_ROOT / 'renders/reflections'
FILM = REPO_ROOT / 'videos/010-cloud-city'
FACE = 256
DIRECTIONS = 6
ZONES = 12
EDGE = 192

# 只收靜態景物。隱藏輪葉、飛艇與貨廂，避免船身映出自己。捕捉不帶攝影機後製的清晨光線。
CUBES = """async edge=>{
 const {THREE:T}=await import('./engine/three.js');
 const {flight}=await import('./videos/010-cloud-city/flight.js');
 const {layer,light,advance,ships}=window.valley;
 const {scene,camera,renderer}=layer;
 const lens=new T.PerspectiveCamera(90,1,.66,11500);
 renderer.setSize(edge,edge,false);
 light.moving.visible=false;
 ships.trails.visible=false;
 if(!light.defines.SKY_FIELD||!light.defines.SKY_SIDES||!light.sky.material.defines.CLOUD_DECK)throw Error('請先安裝天光和雲層');
 if(light.defines.POLISH)throw Error('避免把前一輪反光烘進場景');
 window.cube=(i)=>{
   let lo=0,hi=54;
   const z=170-150*i;
   for(let step=0;step<26;step++){
     const t=.5*(lo+hi);
     if(flight(t).z>z)lo=t;else hi=t;
   }
   advance(hi);
   light.update(camera);
   lens.position.copy(camera.position);
   if(Math.abs(z-lens.position.z)>.01)throw Error('航線未到達第 '+i+' 處');
   return {time:hi,position:lens.position.toArray()};
 };
 const directions=[[1,0,0],[-1,0,0],[0,1,0],[0,-1,0],[0,0,1],[0,0,-1]];
 window.face=(i)=>{
   const axis=directions[i];
   lens.up.set(0,axis[1]?0:1,-axis[1]);
   lens.lookAt(lens.position.clone().add(new T.Vector3(...axis)));
   lens.updateMatrixWorld();
   renderer.render(scene,lens);
   return renderer.domElement.toDataURL().split(',')[1];
 };
}"""


async def capture(gl_egl, path):
    meta = json.loads((FILM/'meta.json').read_text())
    meta['assets']['images'].pop('reflections', None)
    setup = SETUP.replace('window.dispose=', 'window.valley=session.state;window.dispose=')
    async with render_page(gl_egl=gl_egl) as (page, _):
        await page.evaluate(setup, dict(meta=meta, width=FACE, board=False, mode=''))
        await page.evaluate(CUBES, FACE)
        with path.open('wb') as fp:
            for i in range(ZONES):
                step = await page.evaluate('i=>window.cube(i)', i)
                print(f"{i:02d}　{step['time']:6.3f} 秒　{np.round(step['position'], 2)}", flush=True)
                for j in range(DIRECTIONS):
                    frame = await page.evaluate('i=>window.face(i)', j)
                    with Image.open(io.BytesIO(base64.b64decode(frame))) as im:
                        if im.size != (FACE, FACE):
                            raise ValueError('反射面尺寸錯誤')
                        fp.write(im.convert('RGB').tobytes())


def build(args):
    FOLDER.mkdir(parents=True, exist_ok=True)
    cube = FOLDER/'environment.rgb'
    if not args.reuse:
        asyncio.run(capture(args.gl_egl, cube))
    if cube.stat().st_size != ZONES*6*FACE**2*3:
        raise ValueError('六面的資料量不足')
    binary = FOLDER/'filter'
    raw = FOLDER/'polished.rgb'
    subprocess.run(['g++', '-std=c++17', '-O3', '-fopenmp', Path(__file__).with_suffix('.cpp'),
                    '-o', binary], check=True)
    subprocess.run([binary, cube, raw, str(args.workers)], check=True)
    data = np.fromfile(raw, np.uint8).reshape(12*EDGE, 4*EDGE, 3)
    for k in range(4):
        region = data[:, k*EDGE:(k+1)*EDGE].astype('f')/255
        print(f'反光第 {k+1} 級　平均 {region.mean():.4f}　標準差 {region.std():.4f}')
        if not .16 < region.mean() < .61 or not .041 < region.std() < .34:
            raise ValueError('請檢查取景亮度')
    # 八面體圖的四條外緣各自左右對稱。量化後若出現一階以上差異，反射跨面時會有一條縫。
    cube = data.reshape(ZONES, EDGE, 4, EDGE, 3).astype(np.int16)
    seam = max(max(np.abs(cube[:, j]-cube[:, j, :, ::-1]).max(),
                   np.abs(cube[:, :, :, j]-cube[:, ::-1, :, j]).max()) for j in (0, -1))
    print(f'四邊鏡像最大色階差 {seam}')
    if seam > 1:
        raise ValueError('反光球圖接縫錯位')
    output = (FILM/'media' if args.install else FOLDER)/'reflections.webp'
    Image.fromarray(data).save(output, 'WEBP', lossless=True, method=5)
    with Image.open(output) as im:
        if not np.array_equal(data, np.asarray(im.convert('RGB'))):
            raise ValueError('反光球圖未能無損儲存')
    print(output.relative_to(REPO_ROOT), output.stat().st_size, hashlib.sha256(output.read_bytes()).hexdigest())


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--gl-egl', action='store_true')
    parser.add_argument('--workers', type=int, default=2)
    parser.add_argument('--reuse', action='store_true', help='直接使用上一次擷取的六面資料，僅供調校濾波')
    parser.add_argument('--install', action='store_true')
    build(parser.parse_args())
