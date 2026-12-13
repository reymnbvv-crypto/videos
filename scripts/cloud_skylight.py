"""《雲山巨城》由 Three.js 的實景三角形重算天光遮蔽與一次山壁反射。"""
import argparse
import asyncio
import hashlib
import json
import os
import subprocess
import sys

import numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter

from cloud_frames import SETUP, REPO_ROOT, render_page
from render_mp4 import transfer

SCRIPTS = REPO_ROOT / 'scripts'
VIDEO = REPO_ROOT / 'videos/010-cloud-city'
FOLDER = REPO_ROOT / 'renders/daylight-build'


async def extract(egl):
    meta = json.loads((VIDEO / 'meta.json').read_text(encoding='utf-8'))
    # 不預載本次即將重建的光場，保留其餘模型與貼圖的正常載入流程。
    for name in ('skylight', 'lateral'):
        meta.get('assets', {}).get('images', {}).pop(name, None)
    async with render_page(gl_egl=egl) as (page, server):
        setup = SETUP.replace('window.dispose=', 'window.valley=session.state;window.dispose=')
        await page.evaluate(setup, dict(meta=meta, width=720, board=False, mode='', sampleGrid=4))
        data = await page.evaluate((SCRIPTS / 'skylight_scene.js').read_text(encoding='utf-8'))
        print('三角形與日照方向', data, flush=True)
        block = 40 * 131072
        with (FOLDER / 'mountains.bin').open('wb') as geometry:
            await transfer(page, server, 'shell', geometry, data['faces']*40, block,
                           {'sink': server.sink, 'block': block})
        await page.evaluate('window.dispose()')
    return data


def compress(data, target, lateral=False):
    """先在三維空間低通。差分圖保留 33 階，確保中性值在中央一階。"""
    out = np.empty_like(data, dtype=np.float32)
    for k, sigma in enumerate([.484, .503, .81]):
        v = data[..., k].astype('f')/255
        # 反射光先還原成能量再柔化，最後用平方根保存較暗的部分。
        bounced = not lateral and k == 2
        field = gaussian_filter(v*v if bounced else v, .536 if lateral else sigma, truncate=2.87, mode='nearest')
        out[..., k] = np.sqrt(field) if bounced else field
    steps = 32 if lateral else 31
    quantized = np.rint(np.rint(out.clip(0, 1)*steps)*255/steps).astype(np.uint8)
    image = quantized.reshape((24, 16, 96, 192, 3)).transpose(0, 2, 1, 3, 4).reshape((2304, 3072, 3))
    Image.fromarray(image).save(target, 'WEBP', method=4, lossless=True)
    with Image.open(target) as check:
        unpacked = np.asarray(check.convert('RGB')).reshape((24, 96, 16, 192, 3))
        unpacked = unpacked.transpose(0, 2, 1, 3, 4).reshape(out.shape)
        if not np.array_equal(quantized, unpacked):
            raise ValueError('貼圖讀回後的天光值或順序與原始量化結果不符')
        error = np.abs(unpacked.astype('f')/255-out).max()
        if error > .019:
            raise ValueError('量化誤差過大')
    print(f'探針 {out[..., 0].size:,}，最大正規化誤差 {error:.5f}，檔案 {target.stat().st_size:,} 位元組')


def bake(args):
    if sys.byteorder != 'little':
        raise ValueError('需要小端序的本機及瀏覽器')
    if not 1 <= args.workers <= 128 or not 4 <= args.directions <= 1024 or args.directions%2:
        raise ValueError('執行緒數為 1–128，方向數為 4–1024 間的偶數')
    FOLDER.mkdir(parents=True, exist_ok=True)
    tool = FOLDER / 'bake'
    raw = FOLDER / f'daylight-{args.directions}.raw'
    subprocess.run(['g++', '-std=c++17', '-O3', '-fopenmp', '-Wall', '-Wextra', '-Wpedantic',
                    str(SCRIPTS/'cloud_skylight.cpp'), '-o', str(tool)], check=True)
    scene = asyncio.run(extract(args.gl_egl))
    subprocess.run([str(tool), str(FOLDER/'mountains.bin'), str(raw), str(scene['faces']),
                    str(args.directions), *map(str, scene['sun'])], check=True,
                   env={**os.environ, 'OMP_NUM_THREADS': str(args.workers)})
    probes = np.fromfile(raw, np.uint8).reshape((384, 96, 192, 6))
    files = []
    for index, name in enumerate(('skylight', 'lateral')):
        path = FOLDER / f'{name}-{args.directions}.webp'
        compress(probes[..., 3*index:3*index+3], path, bool(index))
        print(path.relative_to(REPO_ROOT), hashlib.sha256(path.read_bytes()).hexdigest(), flush=True)
        files.append((path, VIDEO / f'media/{name}.webp'))
    if args.install:
        for path, target in files:
            target.write_bytes(path.read_bytes())
            print('已更新', target.relative_to(REPO_ROOT))


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--gl-egl', action='store_true')
    parser.add_argument('--workers', type=int, default=2)
    parser.add_argument('--directions', type=int, default=384)
    parser.add_argument('--install', action='store_true', help='通過檢查後寫入本片的天光貼圖')
    bake(parser.parse_args())
