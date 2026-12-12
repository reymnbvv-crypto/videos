"""以無損逐格快取或母帶檢查網站 MP4 的壓縮損失與時間對齊。"""
import argparse
import csv
from fractions import Fraction
import json
import math
from pathlib import Path
import re
import subprocess
from tempfile import TemporaryDirectory

import numpy as np
from PIL import Image

ROOT = Path(__file__).resolve().parents[1]


def probe(path):
    if not path.is_file():
        raise FileNotFoundError(path)
    info = json.loads(subprocess.check_output([
        'ffprobe', '-v', 'error', '-select_streams', 'v', '-show_entries',
        'stream=width,height,pix_fmt,color_space,color_range,r_frame_rate,time_base,nb_frames,start_time,duration:packet=pts',
        '-of', 'json', str(path)]))
    stream, = info['streams']
    width, height = stream['width'], stream['height']
    fps = Fraction(stream['r_frame_rate'])
    count = int(stream['nb_frames'])
    pts = sorted(int(p['pts']) for p in info['packets'])
    tick = Fraction(stream['time_base'])
    if (len(pts) != count or any(abs(pts[i]*tick-i/fps) > tick/2 for i in range(count))):
        raise ValueError('檢查是否有遺失、重複或時間錯位的畫格')
    if (stream.get('color_range') != 'tv' or stream.get('color_space') != 'bt709' or stream['pix_fmt'] != 'yuv420p' or count <= 0
            or abs(float(stream['start_time'])) > .0001
            or abs(count/float(fps)-float(stream['duration'])) > .001):
        raise ValueError(f'請使用從零起算的 BT.709、yuv420p 定幀率成片 {stream}')
    return width, height, fps, count


def column(path, regex, count):
    values = []
    for line in path.read_text().splitlines():
        if not line.startswith('n:'):
            continue
        m = re.match(r'n:\s*(\d+)', line)
        match = re.search(regex, line)
        if not m or int(m[1]) != len(values)+1 or not match:
            raise ValueError(f'無法解析逐格結果 {line}')
        values.append(float(match[1]))
    if len(values) != count or np.isnan(values).any():
        raise ValueError(f'需要 {count} 筆，請確認 FFmpeg 有完整輸出度量值')
    return np.asarray(values)


def measure(movie, reference, first, perceptual):
    if first < 0:
        raise ValueError('起始格號需為零或正整數')
    width, height, fps, count = probe(movie)
    source = ['-threads', '2', '-i', str(movie)]
    if reference.is_dir():
        # 和 render_mp4 一樣，先將全尺寸 RGBA 轉換為 BT.709 4:2:0。再縮到網站版尺寸。
        shape = None
        for n in range(first, first+count):
            with Image.open(reference/f'{n:06d}.png', formats=['PNG']) as image:
                if shape and image.size != shape:
                    raise ValueError(f'第 {n} 格與其他參照尺寸不同')
                if 'CodeReel' in image.info and image.info['CodeReel'] != f'{reference.name}/{n}':
                    raise ValueError(f'第 {n} 格來自其他算圖工作或格號不符')
                shape = image.size
        rw, rh = shape
        ref = ['-framerate', str(fps), '-start_number', str(first), '-start_number_range', '1',
               '-threads', '2', '-i', str(reference/'%06d.png')]
        # 只在本次比較的格數內進行同步，避免一段測試用了後續幾格的圖。
        prep = f'trim=end_frame={count},scale=out_color_matrix=bt709,format=yuv420p'
    else:
        rw, rh, rate, total = probe(reference)
        if fps != rate or first + count > total:
            raise ValueError('母帶的時間範圍或幀率與待測影片不合')
        ref = ['-threads', '2', '-i', str(reference)]
        prep = f'trim=start_frame={first}:end_frame={first+count},setpts=PTS-STARTPTS'
    if rw < width or rh < height or abs(rw*height/rh-width) > 1:
        raise ValueError('參考影像應至少和成片一樣大，並保持原長寬比')
    specs = [('psnr', r'psnr_y:\s*([\d.]+|inf)'), ('ssim', r'Y:\s*([\d.]+|inf)')]
    if perceptual:
        specs.append(('xpsnr', r'XPSNR y:\s*([\d.]+|inf)'))
    n = len(specs)
    test = ''.join(f'[t{i}]' for i in range(n))
    gold = ''.join(f'[r{i}]' for i in range(n))
    # 經 trim 或 PNG 解碼後，以等速 fps 讓兩路的時間原點、格距和結束時刻一致。
    graph = [f'[0:v]split={n}'+test,
             f'[1:v]{prep},scale={width}:{height}:flags=lanczos,fps={fps},split={n}'+gold]
    for i, (name, _) in enumerate(specs):
        end = '[out]' if i == n-1 else ',nullsink'
        graph.append(f'[t{i}][r{i}]{name}=stats_file={name}.log'+end)
    command = ['ffmpeg', '-nostdin', '-hide_banner', '-v', 'error', '-xerror', *source, *ref,
               '-filter_complex_threads', '1', '-filter_complex', ';'.join(graph),
               '-map', '[out]', '-an', '-f', 'null', '-']
    tmp = ROOT/'renders'
    tmp.mkdir(exist_ok=True)
    with TemporaryDirectory(dir=tmp) as folder:
        subprocess.run(command, check=True, cwd=folder)
        results = {name: column(Path(folder)/(name+'.log'), pattern, count) for name, pattern in specs}
    return fps, count, results


def report(movie, reference, first=0, perceptual=False, csv_path=None):
    fps, count, values = measure(movie.resolve(), reference.resolve(), first, perceptual)
    t = np.arange(count)/float(fps)
    print(f'{movie.name} 共 {count} 格，參照從第 {first} 格起算。數值只代表影像編碼的亮度差異。')
    for key, row in values.items():
        index = int(row.argmin())
        # 以誤差能量的平均值換算 PSNR，XPSNR 報逐格 dB 平均以免與濾鏡內建的彙總混淆。
        if key == 'psnr':
            error = (10 ** (-.1*row)).mean()
            avg = -10 * math.log10(error) if error > 0 else math.inf
            title = 'PSNR Y (dB)'
        else:
            avg = row.mean()
            title = 'SSIM Y' if key == 'ssim' else '逐格 XPSNR Y (dB)'
        p5 = np.sort(row)[int((count-1)*.05)]
        print(f'{title} 平均 {avg:.5f}，第 5 百分位 {p5:.5f}，最低 {row[index]:.5f} 在 {t[index]:.4f} 秒')
    if csv_path:
        with csv_path.open('x', encoding='utf-8', newline='') as fp:
            out = csv.writer(fp)
            out.writerow(['frame','time','reference_frame',*values])
            for n in range(count):
                out.writerow([n, round(t[n], 6), first + n, *(row[n] for row in values.values())])
    return values


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('movie', type=Path, help='待檢查的 MP4')
    parser.add_argument('reference', type=Path, help='參照 MP4 或直接存放 000000.png 的資料夾')
    parser.add_argument('--first', type=int, default=0, help='母帶或 PNG 的起始格號')
    parser.add_argument('--xpsnr', action='store_true', help='額外量測感知加權的 PSNR，須有 FFmpeg xpsnr 濾鏡')
    parser.add_argument('--csv', type=Path, help='另存逐格表格，請指定尚不存在的檔案')
    args = parser.parse_args()
    if args.first < 0 or args.csv and (args.csv.exists() or args.csv.suffix.lower() != '.csv'):
        parser.error('請確認起始格號和 CSV 路徑')
    report(args.movie, args.reference, args.first, args.xpsnr, args.csv)
