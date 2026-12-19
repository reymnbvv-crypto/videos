"""從《錯層》原始場景直接繪製 4K 劇照。檔名前四位是 60 fps 下從零起算的格號。"""
import argparse
import asyncio
import base64
import hashlib
import json
import re
import subprocess
from io import BytesIO
from pathlib import Path
from tempfile import TemporaryDirectory
from zipfile import ZipFile

from PIL import Image

from render_mp4 import REPO_ROOT, render_page


OUTPUT = REPO_ROOT / 'renders/012'
STILLS = {
    75: '瓷環', 109: '鏡中塔燈', 352: '街角', 585: '湧流', 717: '中空鋼筒',
    764: '越橋', 930: '墜落', 1046: '見證者', 1138: '撥指', 1276: '裂帛',
    1310: '交錯', 1392: '幕牆崩解', 1491: '碎鏡', 1534: '空城', 1650: '錯層・黑',
    1651: '錯層・白', 1910: '倒城初現', 1997: '止雨', 2057: '擴張', 2276: '鏡城',
    2366: '指尖的火', 2437: '落下', 2518: '橋的餘溫', 2564: '舊傷', 2632: '傳火',
    2727: '火浪', 2759: '逆風', 2827: '烈焰', 2910: '餘燼', 3091: '餘雨',
}
# 翻掌、水滴與指尖火線的邊緣在高解析度下也須完全覆蓋背景。
CHECKS = {1936, 1970, 1986, 1992, 2002, 2006, 2365, 2367}


SETUP = """async frames => {
    const baseUrl='./videos/012-fault-line';
    const {createRenderSession}=await import('./engine/render-session.js');
    const {preloadVideoAssets}=await import('./engine/assets.js');
    const meta=await (await fetch(baseUrl+'/meta.json')).json();
    const video=await import(baseUrl+'/video.js?v='+meta.moduleVersion);
    if(meta.fps!==60 || video.chapters.length!==22 ||
       !video.chapters.every(s=>frames.some(n=>s.start<=n/meta.fps && n/meta.fps<s.end)))
        throw Error('劇照未涵蓋全片 22 鏡');
    const assets=await preloadVideoAssets(meta,video,baseUrl);
    if(assets.errors.length) throw Error(assets.errors.join(', '));
    const {width,height,fps,duration}=meta;
    const env={meta,baseUrl,assets,width,height,fps,duration,subtitles:[]};
    const canvas=document.createElement('canvas');
    canvas.width=3840;
    canvas.height=2160;
    const c=canvas.getContext('2d',{willReadFrequently:true});
    const session=await createRenderSession(video,env,
        {purpose:'export',quality:'high',width:canvas.width,height:canvas.height});
    window.dispose=()=>session.dispose();
    window.capture=n=>{
        session.paint(c,n/fps,'off');
        const pixels=c.getImageData(0,0,canvas.width,canvas.height).data;
        let low=255,high=0;
        for(let i=3;i<pixels.length;i+=4) {
            if(pixels[i]!==255) throw Error('第 '+n+' 格背景不完整，像素 '+(i>>2));
            low=Math.min(low,pixels[i-2]);
            high=Math.max(high,pixels[i-2]);
        }
        if(c.isContextLost()||high-low<15) throw Error('空白影格 '+n);
        if(!frames.includes(n)) return null;
        return canvas.toDataURL('image/webp',.966).split(',')[1];
    };
}"""


async def pack(egl):
    OUTPUT.mkdir(exist_ok=True, parents=True)
    target = OUTPUT / 'Fault-Line-4K-stills.zip'
    with TemporaryDirectory(dir=OUTPUT) as folder:
        path = Path(folder) / target.name
        async with render_page(gl_egl=egl) as (page, _):
            errors = []
            page.on('pageerror', lambda error: errors.append(str(error)))
            await page.evaluate(SETUP, list(STILLS))
            try:
                with ZipFile(path, 'w') as archive:
                    for n in sorted(STILLS.keys() | CHECKS):
                        data = await page.evaluate('n=>window.capture(n)', n)
                        if errors:
                            raise RuntimeError('\n'.join(errors))
                        if n in STILLS:
                            filename = f'{n:04}-{STILLS[n]}.webp'
                            image = base64.b64decode(data, validate=True)
                            with Image.open(BytesIO(image)) as im:
                                if im.size != (3840, 2160) or im.mode != 'RGB' or im.format != 'WEBP':
                                    raise ValueError(f'劇照規格有誤 {filename}')
                                im.load()
                            archive.writestr(filename, image)
                        print(n, STILLS.get(n, '合成檢查通過'), flush=True)
            finally:
                await page.evaluate('window.dispose()')
        with ZipFile(path) as archive:
            if len(archive.namelist()) != len(STILLS) or archive.testzip() is not None:
                raise ValueError('劇照壓縮檔不完整')
        path.replace(target)
    print(f'{len(STILLS)} 張 4K 劇照已寫入 {target}')


def gallery():
    """沿用已驗證的 4K 畫格。只對導覽縮圖重新編碼。"""
    root = REPO_ROOT / 'videos/012-fault-line'
    site = root / 'stills'
    (site / 'frames').mkdir(exist_ok=True)
    (site / 'thumb').mkdir(exist_ok=True)
    info, files = [], []
    with ZipFile(OUTPUT / 'Fault-Line-4K-stills.zip') as source:
        for frame, title in STILLS.items():
            name = f'{frame:04}-{title}.webp'
            original = source.read(name)
            dest = site / 'frames' / name
            thumb = site / 'thumb' / name
            dest.write_bytes(original)
            subprocess.run([
                'ffmpeg', '-v', 'error', '-nostdin', '-y', '-threads', '1', '-i', str(dest),
                '-filter_threads', '1', '-vf', 'scale=384:216:flags=lanczos', '-frames:v', '1',
                '-c:v', 'libwebp', '-quality', '84', str(thumb)
            ], check=True)
            files += [dest, thumb]
            version = hashlib.sha256(original + thumb.read_bytes()).hexdigest()[:12]
            info.append([frame, title, version])
    page = site / 'index.html'
    data = json.dumps(info, ensure_ascii=False, separators=(',', ':'))
    text, edits = re.subn(r'(?m)^const plates = .*;$', f'const plates = {data};', page.read_text(encoding='utf-8'))
    if edits != 1:
        raise ValueError('找不到劇照清單')
    page.write_text(text, encoding='utf-8')
    label = {'title': '4K 劇照', 'version': hashlib.sha256(text.encode()).hexdigest()[:12]}
    for path in [root / 'meta.json', REPO_ROOT / 'videos/manifest.json']:
        content = path.read_text(encoding='utf-8')
        index = json.loads(content)
        entry, = (item for item in index.get('videos', [index]) if item['id'] == root.name)
        entry['stills'] = label
        lines = content.splitlines(keepends=True)
        start, = (i for i, line in enumerate(lines) if line.strip() == f'"id": "{root.name}",')
        offset = next(i for i in range(start+1, len(lines)) if lines[i].strip().startswith('"title":'))
        if lines[offset-1].strip().startswith('"stills":'):
            offset -= 1
            lines.pop(offset)
        indent = lines[offset].partition('"')[0]
        lines.insert(offset, f'{indent}"stills": {json.dumps(label, ensure_ascii=False)},\n')
        updated = ''.join(lines)
        if json.loads(updated) != index:
            raise ValueError(f'更新 {path} 時欄位有誤')
        path.write_text(updated, encoding='utf-8')
    with TemporaryDirectory(dir=OUTPUT) as folder:
        offline = Path(folder) / 'Fault-Line-Gallery.zip'
        with ZipFile(offline, 'w') as archive:
            for asset in [page, *files]:
                archive.write(asset, asset.relative_to(site).as_posix())
        with ZipFile(offline) as archive:
            if archive.testzip() is not None:
                raise ValueError('圖錄不完整')
        offline.replace(OUTPUT / offline.name)
    print(f'完成 {len(info)} 張 4K 劇照的網站與離線圖錄')


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--gl-egl', action='store_true')
    parser.add_argument('--site', action='store_true', help='沿用本機 4K 劇照包，更新網站與離線圖錄')
    args = parser.parse_args()
    if args.site:
        gallery()
    else:
        asyncio.run(pack(args.gl_egl))
