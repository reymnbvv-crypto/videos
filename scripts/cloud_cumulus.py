"""《雲山巨城》重建 16.384 公里見方的上層積雲和三個透光係數。"""
import argparse
import hashlib
import os
from pathlib import Path
import subprocess

import numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter

SCRIPTS = Path(__file__).resolve().parent
ROOT = SCRIPTS.parent
FOLDER = ROOT / 'renders/cumulus-build'
WIDTH, HEIGHT = 4096, 1536
SEED = 1287


def pack(source, path):
    data = np.fromfile(source, np.uint8).reshape((HEIGHT, WIDTH, 3))
    cover, sun, diffuse = data.transpose(2, 0, 1)
    if np.any(sun > cover) or np.any(diffuse > cover) or np.any(cover[:34]):
        raise ValueError('係數未按消光量積分或地平線淡出不完全')
    amount = cover.mean() / 255
    if not .42 < amount < .46 or not .31 < sun.mean() / cover.mean() < .42:
        raise ValueError('請檢查雲量和光源方向')
    Image.fromarray(data).save(path, 'WEBP', lossless=True, method=4)
    with Image.open(path) as image:
        if not np.array_equal(np.asarray(image.convert('RGB')), data):
            raise ValueError('高空雲帶係數經過壓縮後不一致')
    print(f'雲圖大小 {path.stat().st_size:,} 位元組，平均覆蓋 {amount:.2%}')
    print(path.relative_to(ROOT), hashlib.sha256(path.read_bytes()).hexdigest())


def shadow_map(source, path):
    """地表的雲影。按週期銜接，以太陽的張角柔化邊緣，再把 8 公尺的間距縮為 16 公尺。"""
    opacity = np.fromfile(source, np.uint8).reshape((2048, 2048))
    if not .19 < opacity.mean()/255 < .71:
        raise ValueError('陰影覆蓋比例異常')
    # 仰角約 33 度，投影長軸接近東西向。
    soft = gaussian_filter(opacity.astype('f'), sigma=(2.41, 3.63), mode='wrap')
    data = np.rint(soft.reshape(1024, 2, 1024, 2).mean(axis=(1, 3))).astype(np.uint8)
    Image.fromarray(data).save(path, 'WEBP', lossless=True, method=4)
    with Image.open(path) as image:
        if not np.array_equal(np.asarray(image.convert('L')), data):
            raise ValueError('儲存後的雲影不一致')
    print(f'雲影大小 {path.stat().st_size:,} 位元組，平均遮光 {opacity.mean()/255:.2%}')
    print(path.relative_to(ROOT), hashlib.sha256(path.read_bytes()).hexdigest())


def bake(args):
    FOLDER.mkdir(parents=True, exist_ok=True)
    tool = FOLDER / 'cumulus'
    source = FOLDER / 'volume.rgb'
    path = FOLDER / 'cloudband.webp'
    shade = FOLDER / 'shade.raw'
    mask = FOLDER / 'sunfall.webp'
    subprocess.run(['g++', '-std=c++17', '-O3', '-Wall', '-Wextra', '-Wpedantic', '-fopenmp',
                    str(SCRIPTS/'cloud_cumulus.cpp'), '-o', str(tool)], check=True)
    subprocess.run([str(tool), '2048', str(WIDTH), str(HEIGHT), str(SEED), str(source), str(shade)], check=True,
                   env={**os.environ, 'OMP_NUM_THREADS': str(args.workers)})
    pack(source, path)
    shadow_map(shade, mask)
    if args.install:
        for source in (path, mask):
            target = ROOT / 'videos/010-cloud-city/media' / source.name
            target.write_bytes(source.read_bytes())
            print('已更新', target.relative_to(ROOT))


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--workers', type=int, default=2)
    parser.add_argument('--install', action='store_true', help='通過檢查後寫入本片的高空雲帶')
    options = parser.parse_args()
    if not 1 <= options.workers <= 128:
        parser.error('工作數須為 1 至 128 之間的整數')
    bake(options)
