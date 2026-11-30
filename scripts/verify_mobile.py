"""用 Chromium 觸控模擬驗證手機直橫向播放器。執行 python3 scripts/verify_mobile.py。"""

import shutil

from playwright.sync_api import sync_playwright

from verify import REPO_ROOT, start_temp_server


METRICS = """() => {
    const frame = document.querySelector('#theater-frame').getBoundingClientRect();
    const canvas = document.querySelector('#player-canvas').getBoundingClientRect();
    const controls = Array.from(document.querySelectorAll(
        '.header-inner a, .header-actions button, .player-topbar button, .transport-controls > div > :is(button, select), #mixer-toggle-btn'
    ), el => ({id: el.id, box: el.getBoundingClientRect().toJSON()}));
    const {width, height} = window.__CODEREEL_APP__.player.env;
    const time = document.querySelector('#timecode-text').getBoundingClientRect();
    const next = document.querySelector('#next-frame-btn').getBoundingClientRect();
    return { page: document.documentElement.scrollWidth,
             timeFits: time.left >= next.right || time.top >= next.bottom,
             bars: Math.max(frame.width - canvas.width, frame.height - canvas.height),
             ratio: Math.abs(canvas.width - canvas.height * width / height), controls };
}"""


def check_sheet(page, width, height):
    toggle = page.locator('#mixer-toggle-btn')
    toggle.tap()
    sheet = page.locator('#mixer-popover')
    box = sheet.bounding_box()
    assert box and box['x'] >= -1 and box['x'] + box['width'] <= width + 1, box
    assert box['y'] >= -1 and abs(box['y'] + box['height'] - height) <= 1, box
    assert toggle.get_attribute('aria-expanded') == 'true'
    # 最後一列在短螢幕可捲入並點選，再回到上方關閉。
    page.locator('#mute-toggle-btn').tap()
    assert page.evaluate('window.__CODEREEL_APP__.player.audio.muted')
    page.locator('#mute-toggle-btn').tap()
    page.locator('#mixer-close-btn').tap()
    assert not sheet.is_visible() and toggle.get_attribute('aria-expanded') == 'false'
    toggle.tap()
    page.keyboard.press('Escape')
    assert not sheet.is_visible() and toggle.evaluate('el => el === document.activeElement')


def check_player(page, url):
    errors = []
    page.on('pageerror', lambda exc: errors.append(str(exc)))
    page.goto(url + '#/video/006-climate-hygiene', wait_until='domcontentloaded')
    page.wait_for_function('window.__CODEREEL_PLAYER__')
    page.evaluate('document.fonts.ready')
    for width, height in [(320, 568), (360, 640), (390, 844), (430, 932), (667, 375), (844, 390)]:
        page.set_viewport_size(dict(width=width, height=height))
        page.evaluate('new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)))')
        data = page.evaluate(METRICS)
        assert data['page'] == width and data['bars'] < 4 and data['ratio'] < 1, (width, data)
        assert data['timeFits'], (width, data)
        for control in data['controls']:
            box = control['box']
            assert box['left'] >= 0 and box['right'] <= width + 1 and box['width'] > 0, (width, control)
        check_sheet(page, width, height)
        track = page.locator('#scrubber-track').bounding_box()
        page.locator('#scrubber-track').tap(position={'x': int(track['width'] / 2), 'y': 4})
        state = page.evaluate('window.__CODEREEL_PLAYER__.getState()')
        assert abs(state['currentTime'] / state['duration'] - 0.5) < 0.01, state
        page.evaluate('window.scrollTo(0, 0)')
        page.evaluate('''async () => {
            const player = window.__CODEREEL_APP__.player;
            player.seek(0);
            await player.play();
            player.seek(player.subtitles[21].start + 0.2);
        }''')
        page.wait_for_selector('[data-sub-index="21"].is-active', state='attached')
        assert page.evaluate('window.scrollY === 0 && document.querySelector("#inspector-body").scrollTop > 0')
        page.evaluate('window.__CODEREEL_PLAYER__.pause()')
        print(f"{width}×{height} 頁寬、畫框、控制列、混音操作與字幕局部捲動通過")

    page.locator('#fullscreen-btn').tap()
    page.wait_for_selector('#stage-viewport.is-fullscreen')
    check_sheet(page, width, height)
    page.locator('#fullscreen-btn').tap()
    page.wait_for_selector('#stage-viewport.is-fullscreen', state='detached')
    page.evaluate("location.hash = '#/video/002-deep-work-rule'")
    page.wait_for_function("window.__CODEREEL_PLAYER__?.getState().videoId === '002-deep-work-rule' && document.querySelector('#theater-frame.is-portrait')")
    for width, height in [(320, 568), (430, 932), (844, 390)]:
        page.set_viewport_size(dict(width=width, height=height))
        page.evaluate('new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)))')
        data = page.evaluate(METRICS)
        assert data['page'] == width and data['bars'] < 4 and data['ratio'] < 1, (width, data)
    assert not errors, errors
    print('直式影片原始比例及橫向全螢幕混音操作通過')


def main():
    server, port = start_temp_server(REPO_ROOT)
    try:
        with sync_playwright() as p:
            browser = p.chromium.launch(executable_path=shutil.which('chromium') or shutil.which('google-chrome'))
            page = browser.new_page(is_mobile=True, has_touch=True, viewport={'width': 390, 'height': 844})
            check_player(page, f'http://127.0.0.1:{port}/')
            browser.close()
    finally:
        server.shutdown()
        server.server_close()


if __name__ == '__main__':
    main()
