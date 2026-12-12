"""從《紙鯨》原始場景和幕後參數重繪網站指南的對照圖。"""

import argparse
import base64
import json

from verify import CHROME_PATH, REPO_ROOT, start_temp_server, sync_playwright

ROOT = REPO_ROOT / 'docs' / 'cinematics'
GUIDE = ROOT / 'guide.json'
IMAGES = ROOT / 'frames'


def selections(book):
    yield 'cover', book['cover'], 1600
    for chapter in book['chapters']:
        for suffix, frame in zip(('a', 'b'), chapter['frames'], strict=True):
            yield chapter['id'] + '-' + suffix, frame, 1088


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("ids", nargs="*", help="只更新指定章節，例如 camera vfx，省略則重繪全部")
    args = parser.parse_args()
    book = json.loads(GUIDE.read_text('utf-8'))
    names = {c['id'] for c in book['chapters']} | {'cover'}
    if not set(args.ids) <= names:
        parser.error("不存在的章節")
    IMAGES.mkdir(exist_ok=True)
    server, port = start_temp_server(REPO_ROOT)
    try:
        with sync_playwright() as p:
            browser = p.chromium.launch(executable_path=CHROME_PATH)
            page = browser.new_page()
            page.goto(f'http://127.0.0.1:{port}/videos/manifest.json')
            page.evaluate("""async id => {
                const v = await import('/videos/' + id + '/video.js');
                const {createRenderSession} = await import('/engine/render-session.js');
                const meta = await fetch('/videos/' + id + '/meta.json').then(r => r.json());
                const {width, height, fps, duration} = meta;
                const src = document.createElement('canvas'), dst = document.createElement('canvas');
                src.width=width; src.height=height;
                const session = await createRenderSession(v,{meta, width, height, fps, duration});
                window.frame = (f,w) => {
                    if (!Object.hasOwn(v.study.modes,f.mode || 'film') ||
                        f.hide?.some(k => !Object.hasOwn(v.study.layers,k)) ||
                        !(f.t >= 0 && f.t < duration)) throw new Error('無效的幕後參數');
                    session.env.target.quality=f.lite ? 'preview' : 'high';
                    session.env.target.previewLimit=f.lite ? 480 : width;
                    session.env.study={mode:f.mode || 'film', orbit:f.orbit ?? -52,
                        hidden:Object.fromEntries((f.hide || []).map(k=>[k,true]))};
                    session.paint(src.getContext('2d'),f.t);
                    dst.width=w; dst.height=w*height/width;
                    const ctx=dst.getContext('2d');
                    ctx.imageSmoothingQuality='high';
                    ctx.drawImage(src,0,0,dst.width,dst.height);
                    return dst.toDataURL('image/webp',.88).split(',')[1];
                };
                window.done=session.dispose;
            }""", book['video'])
            for key, frame, w in selections(book):
                if args.ids and key.split('-')[0] not in args.ids:
                    continue
                blob = base64.b64decode(page.evaluate("([f,w]) => frame(f,w)", [frame, w]))
                if blob[8:12] != b'WEBP' or len(blob) < 2500:
                    raise RuntimeError(f'{key} 沒有產生有效的 WebP')
                (IMAGES / f'{key}.webp').write_bytes(blob)
                if key == 'cover':
                    # 片庫先顯示同一格的輕量封面，懸停時才啟用動畫。
                    media = REPO_ROOT / 'videos' / book['video'] / 'media'
                    media.mkdir(exist_ok=True)
                    (media / 'poster.webp').write_bytes(base64.b64decode(
                        page.evaluate("f => frame(f,800)", frame)))
                print(f"{key:<18} {frame['t']:>7.2f} 秒 · {len(blob):,} bytes", flush=True)
            page.evaluate("done()")
            browser.close()
    finally:
        server.shutdown()
        server.server_close()


if __name__ == '__main__':
    main()
