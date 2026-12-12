"""從片庫操作 3D 校準室，驗證畫質切換、下載與 WebGL 2 不可用時的返回路徑。"""

import argparse
import json

from playwright.sync_api import sync_playwright

from benchmark import VIEWPORT, inspect_clip
from verify import CHROME_PATH, REPO_ROOT, start_temp_server


def open_gallery(browser, url):
    page = browser.new_page(viewport=VIEWPORT, accept_downloads=True)
    page.route("https://fonts.googleapis.com/**", lambda r: r.fulfill(content_type="text/css", body=""))
    page.goto(url, wait_until="networkidle")
    assert page.locator("#orbit-lab-link").is_visible()
    assert not page.evaluate("""performance.getEntriesByType('resource').some(
        r => r.name.includes('/engine/three.js') || r.name.includes('/vendor/three/'))""")
    return page


def check_preview(page):
    page.click("#orbit-lab-link")
    page.wait_for_function("window.__CODEREEL_PLAYER__?.getState().videoId === 'orbit'")
    assert page.input_value("#preview-mode") == "auto"

    def select(mode):
        page.select_option("#preview-mode", mode)
        target = page.evaluate("window.__CODEREEL_PLAYER__.getState().target")
        return target["layerWidth"], target["layerHeight"]

    def pixels(time):
        return page.evaluate("""async time => {
            window.__CODEREEL_PLAYER__.seek(time);
            const c = document.getElementById('player-canvas');
            const bytes = c.getContext('2d').getImageData(0, 0, c.width, c.height).data;
            return Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', bytes)));
        }""", time)

    assert select("lite") == (480, 270)
    first = pixels(3.85)
    assert first != pixels(1.5)
    assert select("high") == (1920, 1080)
    original = pixels(3.85)
    assert select("lite") == (480, 270) and first == pixels(3.85)
    assert select("high") == (1920, 1080) and original == pixels(3.85)
    # 以固定繪製間隔測試降階與恢復，排除測試機當下負載的影響。
    select("auto")
    assert page.evaluate("""() => {
        const p = window.__CODEREEL_APP__.player;
        let now = 0;
        p._adaptPreview(now);
        for (let i = 0; i < 12; i++) p._adaptPreview(now += 55);
        const slow = p.env.target.previewLimit;
        for (let i = 0; i < 270; i++) p._adaptPreview(now += 16);
        return [slow, p.env.target.previewLimit];
    }""") == [480, 1280]
    page.set_viewport_size({"width": 320, "height": 568})
    assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")
    assert page.locator("#preview-mode").bounding_box()["height"] >= 44
    page.set_viewport_size(VIEWPORT)
    select("lite")
    print("片庫按需載入、原生與輕量像素重現、自動升降及窄螢幕通過")


def check_download(page, full):
    meta = json.loads((REPO_ROOT / "scripts/fixtures/orbit/meta.json").read_text(encoding="utf-8"))
    page.evaluate("""() => {
        const configure = VideoEncoder.prototype.configure;
        VideoEncoder.prototype.configure = function(config) {
            window.requestedBitrate = config.bitrate;
            return configure.call(this, config);
        };
    }""")
    # 只縮短這次測試分頁的輸出區間，保留正式規格、劇院、匯出介面與編碼器。
    if not full:
        meta["duration"] = 0.25
        page.evaluate("s => window.__CODEREEL_APP__.player.meta.duration = s", meta["duration"])
    page.click("#open-export-btn")
    page.select_option("#export-quality-select", "high")
    assert "20 Mbps" in page.inner_text("#export-format-hint")
    with page.expect_download(timeout=600000) as download:
        page.click("#export-start-btn")
    clip = download.value.path()
    assert download.value.suggested_filename == "orbit.mp4"
    bitrate = page.evaluate("window.requestedBitrate")
    assert bitrate == 20_000_000
    result = dict(duration=meta["duration"], scale=1, bytes=clip.stat().st_size, frameBased=bool(bitrate))
    inspect_clip(clip, result, meta)
    assert result["video"] in ("h264", "vp9")
    assert page.evaluate("window.__CODEREEL_PLAYER__.getState().target.layerWidth") == 480
    print(f"輕量預覽下高畫質下載 1080p24 共 {result['frames']} 格，時間戳及音軌通過")
    page.click("#back-to-gallery-btn")
    page.wait_for_selector("#orbit-lab-link")


def check_disabled(page):
    page.click("#orbit-lab-link")
    page.wait_for_selector("#player-error-back-btn")
    assert "WebGL 2" in page.inner_text(".empty-state:visible")
    page.click("#player-error-back-btn")
    page.wait_for_selector("#orbit-lab-link")
    page.evaluate("location.hash = '#/video/001-quantum-superposition'")
    page.wait_for_function("window.__CODEREEL_PLAYER__?.getState().videoId.startsWith('001-')")
    assert not page.locator("#preview-mode").count()
    print("關閉 WebGL 2 會顯示支援提示，可回片庫開啟 2D 影片")


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--full", action="store_true", help="匯出完整 5 秒，預設取前 6 格")
    args = parser.parse_args()
    server, port = start_temp_server(REPO_ROOT)
    try:
        with sync_playwright() as p:
            for disabled in (False, True):
                browser = p.chromium.launch(executable_path=CHROME_PATH, args=["--disable-webgl"] if disabled else [])
                page = open_gallery(browser, f"http://127.0.0.1:{port}/index.html")
                errors = []
                page.on("pageerror", lambda error: errors.append(str(error)))
                if disabled:
                    check_disabled(page)
                else:
                    page.on("console", lambda msg: errors.append(msg.text) if msg.type == "error" else None)
                    check_preview(page)
                    check_download(page, args.full)
                assert not errors, errors
                browser.close()
    finally:
        server.shutdown()
        server.server_close()


if __name__ == "__main__":
    main()
