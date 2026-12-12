"""實際播放《紙鯨》的網站 MP4，涵蓋分段讀取、一般檔案伺服器、無 WebGL 與劇院切換。"""

import argparse
from contextlib import contextmanager
from functools import partial
from http.server import ThreadingHTTPServer
import json
from pathlib import Path
import re
import threading
from tempfile import TemporaryDirectory

from mp4_tracks import offline_copy
from screening_mp4 import chapters, inspect, webvtt
from verify import (CHROME_PATH, QuietHandler, REPO_ROOT, sync_playwright, validate_bgm_library,
                    validate_manifest_and_files)
from verify_study import setup

VIDEO = "009-paper-whale"
ROOT = REPO_ROOT / "videos" / VIDEO
ROUTE = "#/video/" + VIDEO


class PartialMedia(QuietHandler):
    """模擬靜態網站回傳 MP4 的 HTTP 206。限制測試只接受瀏覽器使用的單段位元組範圍。"""
    def do_GET(self):
        part = re.fullmatch(r"bytes=(\d+)-(\d*)", self.headers.get("Range", ""))
        path = Path(self.translate_path(self.path))
        if not part or path.suffix != ".mp4" or not path.is_file():
            return super().do_GET()
        size = path.stat().st_size
        start = int(part[1])
        end = min(size - 1, int(part[2] or size - 1))
        if start > end:
            self.send_error(416)
            return
        self.send_response(206)
        self.send_header("Accept-Ranges", "bytes")
        self.send_header("Content-Type", "video/mp4")
        self.send_header("Content-Length", str(end - start + 1))
        self.send_header("Content-Range", f"bytes {start}-{end}/{size}")
        self.end_headers()
        with path.open("rb") as f:
            f.seek(start)
            try:
                while f.tell() <= end:
                    self.wfile.write(f.read(min(128 * 1024, end + 1 - f.tell())))
            except (BrokenPipeError, ConnectionResetError):
                pass


@contextmanager
def site(ranges):
    handler = partial(PartialMedia if ranges else QuietHandler, directory=str(REPO_ROOT))
    with ThreadingHTTPServer(("127.0.0.1", 0), handler) as httpd:
        thread = threading.Thread(target=httpd.serve_forever, daemon=True)
        thread.start()
        try:
            yield f"http://127.0.0.1:{httpd.server_port}/index.html"
        finally:
            httpd.shutdown()
            thread.join()


def inspect_media(full):
    validate_manifest_and_files(VIDEO, validate_bgm_library())
    meta = json.loads((ROOT / "meta.json").read_text(encoding="utf-8"))
    cues = json.loads((ROOT / "subtitles.json").read_text(encoding="utf-8"))
    info = meta["screening"]
    scenes = chapters(VIDEO)
    for key, data, field in (("chapters", scenes, "title"), ("captions", cues, "text")):
        assert (ROOT / info[key]).read_text(encoding="utf-8") == webvtt(data, meta["duration"], field)
    movie = ROOT / info["src"]
    with movie.open("rb") as f:
        prefix = f.read(64 * 1024)
        assert b"moov" in prefix, "播放檔開頭缺少索引"
    scale = info["width"] / meta["width"]
    inspect(movie, meta, scale)
    if full:
        # 網站檔可代替本機原生母帶驗證封裝，乾淨簽出後也能執行。
        with TemporaryDirectory(dir=REPO_ROOT) as temp:
            out = Path(temp, "offline.mp4")
            offline_copy(movie, out, meta["title"], scenes, webvtt(cues, meta["duration"]))
            inspect(out, meta, scale)
            print("離線副本章節、選用字幕及原始影音封包通過", flush=True)


def ready(page, t):
    page.wait_for_function("""time => {
        const v = document.getElementById('screening-video');
        return v && v.readyState >= 2 && !v.seeking && Math.abs(v.currentTime - time) < .002 &&
            document.getElementById('screening-scene').options.length === 30;
    }""", arg=t)
    page.evaluate("window.film = document.getElementById('screening-video'); void 0")


def check_playback(browser, base, ranges):
    page, errors = setup(browser)
    reqs, codes = [], []
    page.on("request", lambda r: reqs.append(r.url))
    page.on("response", lambda r: codes.append(r.status) if "screening.mp4" in r.url else None)
    page.goto(base + ROUTE + "?watch=1&t=103.55", wait_until="domcontentloaded")
    ready(page, 103.55)
    assert (206 in codes if ranges else codes == [200]), codes
    assert page.evaluate("film.src.startsWith('blob:')") != ranges
    assert page.evaluate("""!window.__CODEREEL_PLAYER__ && !window.__CODEREEL_APP__.player.audio &&
        !window.__CODEREEL_APP__.player.renderSession && film.paused && film.playsInline &&
        film.videoWidth===1280 && film.videoHeight===720 && Math.abs(film.duration-180)<.05""")
    assert page.locator("#screening-scene").input_value() == "17"
    assert not page.is_visible("#screening-quality")
    assert not any("/vendor/three/" in r or "/engine/three.js" in r or ".mp3" in r or
                   re.search(r"/009-paper-whale/.*\.js(?:\?|$)", r) for r in reqs), reqs
    assert len({r for r in reqs if "/engine/audio.js" in r}) <= 1, "載入了多個版號的音訊引擎"
    assert page.locator("#screening-save").get_attribute("href").endswith(
        page.evaluate("window.__CODEREEL_APP__.videos.find(v=>v.id==='009-paper-whale').screening.version"))
    page.click("#screening-share")
    assert page.evaluate("navigator.clipboard.readText()") == base + ROUTE + "?watch=1&t=103.55"
    page.click("#screening-cc")
    page.wait_for_function("""() => [...film.textTracks].some(
        t => t.mode==='showing' && t.cues?.length===41 && t.activeCues[0]?.text.includes('轟然入水'))""")
    page.keyboard.press("c")
    assert page.locator("#screening-cc").get_attribute("aria-pressed") == "false"
    for i, t in ((29, 174), (0, 0), (15, 96)):
        page.select_option("#screening-scene", str(i))
        ready(page, t)
    page.evaluate("film.play()")
    page.wait_for_function("film.currentTime > 96.65")
    page.evaluate("film.pause()")
    assert page.evaluate("film.getVideoPlaybackQuality().totalVideoFrames > 4")
    page.evaluate("film.currentTime=179.65;film.play()")
    page.wait_for_function("film.ended")
    page.evaluate("film.currentTime=2.55")
    ready(page, 2.55)
    page.evaluate("film.play()")
    page.click("#nav-guide-link")
    page.wait_for_selector(".guide-index")
    assert page.evaluate("film.paused && !film.getAttribute('src') && !film.isConnected && !film.children.length")
    assert page.locator(".guide-screen").get_attribute("href") == ROUTE + "?watch=1"
    page.click(".guide-screen")
    ready(page, 0)
    assert not errors, errors
    print("停用 WebGL，" + ("分段讀取" if ranges else "不支援分段的完整回應") +
          "，定位、繁中字幕、選鏡、播放、片尾、重播、分享及離開釋放通過", flush=True)
    page.close()


def check_bridge(browser, base):
    page, errors = setup(browser)
    page.goto(base + ROUTE + "?tab=study&t=103.55&mode=camera", wait_until="domcontentloaded")
    page.wait_for_selector(".study-panel")
    page.click("#screening-btn")
    ready(page, 103.55)
    page.select_option("#screening-scene", "23")
    ready(page, 137)
    page.click("#screening-study")
    page.wait_for_selector(".study-panel")
    assert page.locator("#study-shot").input_value() == "23"
    assert page.evaluate("film.paused && !film.isConnected && window.__CODEREEL_APP__.player.currentTime===137")
    page.click("#screening-btn")
    ready(page, 137)
    page.evaluate("film.currentTime=100.8")
    ready(page, 100.8)
    page.click("#screening-theater")
    page.wait_for_function("window.__CODEREEL_PLAYER__ && window.__CODEREEL_APP__.player.ready")
    assert page.evaluate("window.__CODEREEL_APP__.player.currentTime===100.8")
    assert not page.locator(".study-panel").count()
    assert not errors, errors
    print("3D 劇院、幕後和原生播放往返保留秒數", flush=True)
    page.close()


def check_retry(browser, base):
    page, errors = setup(browser)
    page.route("**/screening.mp4?*", lambda r: r.abort("failed"), times=1)
    page.goto(base + ROUTE + "?watch=1&t=103.55", wait_until="domcontentloaded")
    page.wait_for_selector("#screening-retry")
    page.click("#screening-retry")
    ready(page, 103.55)
    page.route("**/zh-Hant.vtt?*", lambda r: r.abort("failed"), times=1)
    page.click("#screening-cc")
    page.wait_for_function("document.querySelector('#screening-cc').textContent==='重試字幕'")
    assert page.locator("#screening-cc").get_attribute("aria-pressed") == "false"
    page.click("#screening-cc")
    page.wait_for_function("""() => [...film.textTracks].some(
        t => t.mode==='showing' && t.activeCues?.[0]?.text.includes('轟然入水'))""")
    assert page.evaluate("film.currentTime===103.55 && !film.error")
    unexpected = [e for e in errors if "net::ERR_FAILED" not in e]
    assert not unexpected, unexpected
    page.close()
    print("首次媒體與字幕請求分別中斷後，原地重試與聆聽時間正確", flush=True)


def check_touch(browser, base):
    page, errors = setup(browser, mobile=True)
    page.goto(base + "#/", wait_until="domcontentloaded")
    page.tap(f'.card-screening[href="{ROUTE}?watch=1"]')
    ready(page, 0)
    page.tap("#screening-cc")
    page.select_option("#screening-scene", "18")
    ready(page, 106)
    for width, height in [(320, 670), (390, 844), (844, 390), (1024, 768)]:
        page.set_viewport_size(dict(width=width, height=height))
        assert page.evaluate("""() => {
            const rect = film.getBoundingClientRect();
            const controls = [...document.querySelectorAll('.screening :is(.btn,select):not(.hidden)')]
              .filter(e => e.offsetWidth);
            return document.documentElement.scrollWidth <= innerWidth &&
                Math.abs(rect.width / rect.height - 16/9) < .01 &&
                controls.every(el => el.getBoundingClientRect().left >= 0 &&
                                     el.getBoundingClientRect().right <= innerWidth);
        }"""), width
    page.tap("#screening-theater")
    page.wait_for_selector("#screening-fallback")
    assert any("影片載入失敗" in m and "WebGL" in m for m in errors), errors
    errors[:] = [m for m in errors if not ("影片載入失敗" in m and "WebGL" in m)]
    page.tap("#screening-fallback")
    ready(page, 106)
    assert not errors, errors
    page.close()
    print("觸控片庫、320 至 1024 像素、WebGL 啟動失敗後切換播放通過", flush=True)


def check_full(browser, base):
    """從頭播到片尾，額外核對每個鏡次和字幕都曾進入作用狀態。"""
    page, errors = setup(browser)
    page.goto(base + ROUTE + "?watch=1", wait_until="domcontentloaded")
    ready(page, 0)
    play_through(page, errors, 30, 41)
    page.close()


def play_through(page, errors, chapters, cues):
    page.click("#screening-cc")
    page.wait_for_function("n => [...film.textTracks].some(t => t.mode==='showing' && t.cues?.length===n)", arg=cues)
    page.evaluate("""async () => {
        window.seen = { chapters:new Set(), captions:new Set(), stalls:0 };
        for (const track of film.textTracks) {
            const observe = () => {
                for (const cue of track.activeCues || []) seen[track.kind].add(cue.startTime);
            };
            track.addEventListener('cuechange', observe);
            observe();
        }
        await film.play();
        seen.started = performance.now();
        film.addEventListener('waiting', () => seen.stalls++);
        film.addEventListener('ended', () => seen.ended = performance.now());
    }""")
    page.wait_for_function("film.error || seen.ended", timeout=240000)
    stats = page.evaluate("""() => {
        const q = film.getVideoPlaybackQuality();
        return [film.ended, seen.chapters.size, seen.captions.size, (seen.ended-seen.started)/1000,
                q.totalVideoFrames, q.droppedVideoFrames, seen.stalls];
    }""")
    ended, scenes, captions, seconds, frames, dropped, stalls = stats
    assert ended and scenes == chapters and captions == cues and not errors, (stats, errors)
    print(f"完整播放 {seconds:.2f} 秒，{scenes} 鏡、{captions} 句字幕依次出現。瀏覽器回報 {frames} 格，"
          f"掉 {dropped} 格，等候資料 {stalls} 次", flush=True)
    return stats


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--full", action="store_true", help="另以正常速度從頭播放到片尾")
    args = parser.parse_args()
    inspect_media(args.full)
    with sync_playwright() as p:
        disabled = p.chromium.launch(executable_path=CHROME_PATH, args=["--disable-webgl"])
        with site(False) as base:
            check_playback(disabled, base, False)
        with site(True) as base:
            check_playback(disabled, base, True)
            check_retry(disabled, base)
            check_touch(disabled, base)
            if args.full:
                check_full(disabled, base)
            disabled.close()
            browser = p.chromium.launch(executable_path=CHROME_PATH, args=["--enable-unsafe-swiftshader"])
            check_bridge(browser, base)
            browser.close()


if __name__ == "__main__":
    main()
