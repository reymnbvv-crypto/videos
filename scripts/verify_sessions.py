"""用 Chromium 重現切片時的非同步載入，檢查預覽、縮圖和匯出資源的生命週期。"""

import json

from playwright.sync_api import sync_playwright

from verify import CHROME_PATH, REPO_ROOT, start_temp_server


SLOW = '001-quantum-superposition'
FAST = '002-deep-work-rule'

# 只覆寫測試分頁的模組回應。第一部忽略中止訊號並延後返回，模擬無法取消的解碼工作。
DELAYED_MODULE = """export async function setup(env) {
    const entry = {
        id: env.meta.id, purpose: env.target.purpose, signal: env.signal,
        draws: 0, cleanups: 0, disposals: 0,
    };
    window.entries.push(entry);
    env.onDispose(() => entry.cleanups++);
    if (entry.id.startsWith('001-')) await new Promise(resolve => { entry.release = resolve; });
    return entry;
}
export function render(ctx, t, env, entry) {
    if (entry.id !== env.meta.id || entry.purpose !== env.target.purpose || entry.signal.aborted) {
        throw new Error('渲染使用了過期或其他影片的狀態');
    }
    if (env.target.width !== ctx.canvas.width || env.target.height !== ctx.canvas.height) {
        throw new Error('渲染尺寸與畫布實際像素不符');
    }
    entry.draws++;
    entry.lastTime = t;
}
export function dispose(entry) { entry.disposals++; }
"""


def check_navigation(page, url):
    manifest = json.loads((REPO_ROOT / 'videos/manifest.json').read_text(encoding='utf-8'))
    manifest['videos'] = [m for m in manifest['videos'] if m['id'] in (SLOW, FAST)]
    page.route('**/videos/manifest.json*', lambda r: r.fulfill(json=manifest))
    for vid in (SLOW, FAST):
        page.route(f'**/videos/{vid}/video.js*',
                   lambda r: r.fulfill(content_type='text/javascript', body=DELAYED_MODULE))
    page.add_init_script('window.entries = []')
    page.goto(f'{url}/index.html#/video/{SLOW}', wait_until='domcontentloaded')
    page.wait_for_function("entries.some(e => e.purpose === 'preview' && e.release)")
    page.evaluate("id => location.hash = '#/video/' + id", FAST)
    page.wait_for_function('id => window.__CODEREEL_PLAYER__?.getState().videoId === id', arg=FAST)
    # 未完成的 setup 不應讓先前登記的資源跟著等待，稍後返回的狀態則要另外釋放。
    assert page.evaluate("entries.some(e => e.release && e.signal.aborted && e.cleanups === 1 && !e.disposals)")
    page.evaluate("entries.find(e => e.purpose === 'preview' && e.release).release()")
    page.wait_for_function("entries.some(e => e.release && e.disposals)")
    page.evaluate('window.__CODEREEL_PLAYER__.seek(1.25)')
    assert page.evaluate("""id => entries.some(e => e.id === id && e.purpose === 'preview' &&
        e.lastTime === 1.25 && !e.cleanups && !e.disposals)""", FAST)

    # 讓劇院釋放第二部，片庫開始載入縮圖。在第一張仍等待時離開片庫，再放行舊結果。
    page.evaluate("location.hash = '#/'")
    page.wait_for_function("""() => entries.some(e => e.purpose === 'thumbnail' && e.release) &&
        entries.some(e => e.purpose === 'thumbnail' && e.draws && e.disposals)""")
    assert page.evaluate("window.__CODEREEL_APP__.player.audio === null")
    # 模擬已有海報，在懸停的慢速 setup 完成前不應清空畫布。
    slow_canvas = page.locator(f'.video-card[data-video-id="{SLOW}"] canvas')
    slow_canvas.evaluate("c => c.getContext('2d').fillRect(0, 0, 1, 1)")
    page.locator(f'.video-card[data-video-id="{SLOW}"]').dispatch_event('mouseenter')
    page.wait_for_function("entries.filter(e => e.purpose === 'thumbnail' && e.release).length === 2")
    assert slow_canvas.evaluate("c => c.getContext('2d').getImageData(0, 0, 1, 1).data[3]") == 255
    assert page.evaluate("""id => {
        const gallery = window.__CODEREEL_APP__.gallery;
        const cached = gallery.moduleCache.get(id);
        gallery.renderGrid();
        return cached && cached === gallery.moduleCache.get(id);
    }""", SLOW)
    page.wait_for_function("""entries.filter(e => e.purpose === 'thumbnail' && e.release).length === 3 &&
        entries.filter(e => e.purpose === 'thumbnail' && e.draws && e.disposals).length === 2""")
    page.locator(f'.video-card[data-video-id="{FAST}"]').dispatch_event('mouseenter')
    page.wait_for_function("entries.some(e => e.purpose === 'thumbnail' && e.draws > 1 && !e.disposals)")
    page.evaluate("location.hash = '#/bgm'")
    page.wait_for_selector('#bgm-audition-deck')
    assert page.evaluate("entries.some(e => e.purpose === 'thumbnail' && e.release && e.signal.aborted)")
    page.evaluate("entries.filter(e => e.purpose === 'thumbnail' && e.release).forEach(e => e.release())")
    page.wait_for_function('entries.every(e => e.disposals && e.cleanups)')
    records = page.evaluate("""entries.map(e => [e.id, e.purpose, e.draws, e.cleanups,
        e.disposals, e.signal.aborted])""")
    assert len(records) == 8, records
    for vid, purpose, draws, cleanups, disposals, aborted in records:
        assert cleanups == disposals == 1 and aborted, records
        assert (draws == 0 if vid == SLOW else draws > 0), (purpose, records)
    print('劇院切片、縮圖、懸停與重排阻止過期畫面，保留海報和素材快取，八組資源各釋放一次')


EXPORT_CASE = """async mode => {
    const { exportVideoToFile } = await import('/engine/exporter.js');
    const controller = new AbortController();
    const log = { frames: 0, cleanups: 0, disposals: 0 };
    const encoder = window.VideoEncoder;
    if (mode === 'unsupported') window.VideoEncoder = undefined;
    try {
        const result = await exportVideoToFile({
            meta: { id: 'session', width: 192, height: 108, duration: 0.5, fps: 24 },
            preloadedAssets: {}, signal: controller.signal, quality: 'high', includeAudio: false,
            videoModule: {
                setup(env) {
                    env.onDispose(() => log.cleanups++);
                    if (mode === 'setup') throw new Error('fixture-setup');
                    return log;
                },
                render(ctx, t, env, state) {
                    state.frames++;
                    log.target = [env.target.purpose, env.target.quality, env.target.width, env.target.height];
                    if (mode === 'render') throw new Error('fixture-render');
                    ctx.fillRect(0, 0, env.width, env.height);
                },
                dispose(state) { state.disposals++; },
            },
            onProgress() { if (mode === 'cancel') controller.abort(); },
        });
        log.frameBased = result.format.frameBased;
    } catch (e) {
        log.error = e.name;
        log.message = e.message;
    } finally {
        window.VideoEncoder = encoder;
    }
    return log;
}"""


def check_exports(page, url):
    page.goto(f'{url}/videos/manifest.json')
    downloads = []
    page.on('download', lambda download: downloads.append(download))
    for mode in ('unsupported', 'setup', 'render', 'cancel'):
        log = page.evaluate(EXPORT_CASE, mode)
        assert 'error' in log and not downloads, (mode, log)
        if mode == 'unsupported':
            assert log['frames'] == 0, log
            continue
        assert log['cleanups'] == 1 and log['disposals'] == int(mode != 'setup'), log
        if mode == 'cancel':
            assert log['error'] == 'AbortError' and 0 < log['frames'] < 12, log
        else:
            assert log['message'] == f'fixture-{mode}', log
    with page.expect_download():
        log = page.evaluate(EXPORT_CASE, 'success')
    assert len(downloads) == 1 and log.get('frameBased') and log['frames'] == 12, log
    assert log['cleanups'] == log['disposals'] == 1 and log['target'] == ['export', 'high', 192, 108], log
    print('高畫質匯出遇編碼器不支援時拒絕降級，初始化失敗、繪製失敗、取消與成功均釋放資源')


def check_idle_typography(page, url):
    # 先攔下閒置工作。重播量字時，要保留畫布內容及字型，切片時則應取消。
    page.goto(f'{url}/index.html#/bgm', wait_until='domcontentloaded')
    page.wait_for_selector('#bgm-audition-deck')
    page.evaluate("""() => {
        window.deferred = new Map();
        let id = 0;
        window.requestIdleCallback = fn => { deferred.set(++id, fn); return id; };
        window.cancelIdleCallback = id => deferred.delete(id);
        location.hash = '#/video/005-media-bgm-showcase';
    }""")
    page.wait_for_function('window.__CODEREEL_PLAYER__ && deferred.size > 0')
    assert page.evaluate("""() => {
        const canvas = document.querySelector('#player-canvas');
        const ctx = canvas.getContext('2d'), font = ctx.font, before = canvas.toDataURL();
        const [id, fn] = deferred.entries().next().value;
        deferred.delete(id);
        fn();
        return deferred.size === 1 && canvas.toDataURL() === before && ctx.font === font;
    }""")
    page.evaluate("location.hash = '#/bgm'")
    page.wait_for_selector('#bgm-audition-deck')
    assert page.evaluate("deferred.size === 0")
    print('圖文預覽在閒置時準備字型，保留當格內容、繪製狀態並於離開時取消')


def main():
    server, port = start_temp_server(REPO_ROOT)
    try:
        with sync_playwright() as p:
            browser = p.chromium.launch(executable_path=CHROME_PATH)
            page = browser.new_page(accept_downloads=True)
            page.set_default_timeout(10000)
            page.route('https://fonts.googleapis.com/**', lambda r: r.fulfill(content_type='text/css', body=''))
            errors = []
            page.on('pageerror', lambda error: errors.append(str(error)))
            page.on('console', lambda msg: errors.append(msg.text) if msg.type == 'error' else None)
            url = f'http://127.0.0.1:{port}'
            check_idle_typography(page, url)
            # 移除上個案例攔截的 idle callback，下一輪才會在新文件載入測試片庫。
            page.goto('about:blank')
            check_navigation(page, url)
            check_exports(page, url)
            assert not errors, errors
            browser.close()
    finally:
        server.shutdown()
        server.server_close()


if __name__ == '__main__':
    main()
