"""核對《雲山巨城》兩種播放畫質、章節、字幕、換片與行動裝置。"""

import argparse
import filecmp
import json
from pathlib import Path
import re
import subprocess
from tempfile import TemporaryDirectory

from mp4_tracks import stream_hash
from screening_mp4 import chapters, inspect, webvtt
from verify import (
    CHROME_PATH,
    REPO_ROOT,
    sync_playwright,
    validate_bgm_library,
    validate_manifest_and_files,
    validate_screening,
)
from verify_screening import play_through, site
from verify_study import setup

VIDEO = "010-cloud-city"
ROOT = REPO_ROOT / "videos" / VIDEO
ROUTE = "#/video/" + VIDEO
WATCH = ROUTE + "?watch=1"
OUT = REPO_ROOT / "renders" / "cloud-screening"


def inspection():
    validate_manifest_and_files(VIDEO, validate_bgm_library())
    meta = json.loads((ROOT / "meta.json").read_text(encoding="utf-8"))
    if not meta.get("screening", {}).get("hd"):
        raise ValueError("請先用 screening_mp4.py --hd-bitrate 產生兩種畫質的播放檔")
    rejected_versions(meta)
    info = meta["screening"]
    subs = json.loads((ROOT / "subtitles.json").read_text(encoding="utf-8"))
    scenes = chapters(VIDEO)
    assert len(scenes) == 10 and len(subs) == 21
    for kind, data, key in [("chapters", scenes, "title"), ("captions", subs, "text")]:
        assert (ROOT / info[kind]).read_text(encoding="utf-8") == webvtt(data, meta["duration"], key)
    tracks = set()
    for version, height, level in [(info, 720, 41), (info["hd"], 1080, 42)]:
        file = ROOT / version["src"]
        assert version["height"] == height and version["fps"] == 60
        with file.open("rb") as f:
            assert b"moov" in f.read(65536), "網頁必須能從開頭取得索引"
        inspect(file, meta, height / 1080)
        (tags,) = json.loads(
            subprocess.check_output(
                ["ffprobe", "-v", "error", "-select_streams", "v:0", "-show_streams", "-of", "json", str(file)]
            )
        )["streams"]
        assert tags["level"] <= level and tags["pix_fmt"] == "yuv420p" and tags["color_range"] == "tv"
        assert all(tags[k] == "bt709" for k in ["color_space", "color_transfer", "color_primaries"])
        tracks.add(stream_hash(file, audio_only=True))
    assert len(tracks) == 1, "切換畫質後 AAC 內容不一致"
    print("雙畫質 H.264 色彩標記、完整解碼、AAC 封包、章節和字幕同步通過", flush=True)


def rejected_versions(meta):
    info = meta["screening"]
    hd = info["hd"]
    for version in [
        dict(hd, src=info["src"]),
        dict(hd, height=720),
        dict(hd, fps=30),
        dict(hd, bytes=hd["bytes"] - 1),
        dict(hd, src="../../index.html"),
    ]:
        test = dict(meta, screening=dict(info, hd=version))
        try:
            validate_screening(ROOT, test, test)
        except RuntimeError as exc:
            assert "1080p" in str(exc), exc
        else:
            raise AssertionError(f"接受不符規格的畫質 {version}")
    stale = dict(meta, screening=dict(info, version="000000000000"))
    try:
        validate_screening(ROOT, stale, stale)
    except RuntimeError as exc:
        assert "版號過期" in str(exc), exc
    else:
        raise AssertionError("未攔下舊的網站檔版本")
    print("可阻擋畫質重用、比例、幀率、大小、路徑與版號錯誤", flush=True)


def downloaded(page, height):
    files = [
        ("#screening-save", "screening-1080.mp4" if height == 1080 else "screening.mp4"),
        ("#screening-subs", "zh-Hant.vtt"),
    ]
    book = json.loads((ROOT / "meta.json").read_text(encoding="utf-8")).get("booklet")
    assert page.is_visible("#screening-book") is bool(book)
    if height == 1080 and book:
        files.append(("#screening-book", book["file"]))
    with TemporaryDirectory(dir=OUT) as dest:
        for selector, filename in files:
            with page.expect_download(timeout=45000) as pending:
                page.click(selector)
            data = pending.value
            assert data.suggested_filename == page.get_attribute(selector, "download")
            local = Path(dest, filename)
            data.save_as(local)
            assets = REPO_ROOT / "docs/cinematics" if filename.endswith(".pdf") else ROOT / "media"
            assert filecmp.cmp(local, assets / filename, shallow=False), filename
            data.delete()
    print(f"核對 {height}p60 的下載內容及檔名通過", [name for _, name in files], flush=True)


def ready(page, t, height):
    page.wait_for_function(
        """([time,h]) => {
        const v = document.getElementById('screening-video');
        return v && !v.error && v.readyState>=2 && !v.seeking && v.videoHeight===h &&
            (time===null || Math.abs(v.currentTime-time)<.003) &&
            document.getElementById('screening-scene').options.length===10;
    }""",
        arg=[t, height],
        timeout=45000,
    )
    page.evaluate("window.film=document.getElementById('screening-video'); void 0")
    assert page.input_value("#screening-quality") == f"{height}p60"
    assert f"-{height}p60.mp4" in page.get_attribute("#screening-save", "download")
    assert f"-{height}p60.zh-Hant.vtt" in page.get_attribute("#screening-subs", "download")
    assert f"{height}p60" in page.inner_text(".screening-heading .player-title-meta")
    assert page.evaluate("film.playsInline && Math.abs(film.duration-54)<.05 && !film.error")
    assert not page.is_visible("#screening-error")
    assert not page.is_visible("#screening-status")


def captions(page):
    page.wait_for_function("""() => [...film.textTracks].some(t =>
        t.mode==='showing' && t.cues?.length===21 && t.activeCues?.[0]?.text.includes('燈鏈'))""")
    assert page.get_attribute("#screening-cc", "aria-pressed") == "true"


def controls(browser, base, ranges):
    page, errors = setup(browser)
    urls, codes = [], []
    page.on("request", lambda r: urls.append(r.url))
    page.on("response", lambda r: codes.append(r.status) if "screening-1080.mp4" in r.url else None)
    page.goto(base + WATCH + "&t=27.85", wait_until="domcontentloaded")
    ready(page, 27.85, 1080)
    assert 206 in codes if ranges else codes == [200], codes
    assert page.evaluate("film.src.startsWith('blob:')") != ranges
    assert not any(
        "/screening.mp4?" in u
        or "/vendor/three/" in u
        or "/engine/three.js" in u
        or ".mp3" in u
        or re.search(r"/010-cloud-city/.*\.js(?:\?|$)", u)
        for u in urls
    )
    assert not any(".pdf" in u or "/stills/" in u for u in urls)
    stills = json.loads((ROOT / "meta.json").read_text(encoding="utf-8")).get("stills")
    assert page.is_visible("#screening-stills") is bool(stills)
    if stills:
        href = page.get_attribute("#screening-stills", "href")
        assert href.endswith("/stills/index.html?v=" + stills["version"] + "&t=27.85"), href
        if ranges:
            with page.context.expect_page() as popup:
                page.click("#screening-stills")
            gallery = popup.value
            gallery.wait_for_function("""() => {
                const pic=document.querySelector('#art');
                return pic?.naturalWidth===3840 && pic.complete;
            }""", timeout=45000)
            assert gallery.inner_text("#title") == "出橋"
            assert "t=28.3333" in gallery.get_attribute("#watch", "href")
            assert gallery.get_attribute("#watch", "href").startswith(base + WATCH)
            gallery.close()
            assert page.evaluate("film.paused && Math.abs(film.currentTime-27.85)<.003")
    if ranges:
        downloaded(page, 1080)
    assert page.input_value("#screening-scene") == "6"
    assert "screening-1080.mp4" in page.get_attribute("#screening-save", "href")
    assert page.evaluate("film.paused && !window.__CODEREEL_APP__.player.audio")
    page.click("#screening-cc")
    captions(page)
    page.evaluate("film.playbackRate=1.5;film.volume=.4;film.muted=true")
    page.select_option("#screening-quality", "720p60")
    ready(page, 27.85, 720)
    captions(page)
    assert page.evaluate("film.paused && film.muted && film.playbackRate===1.5 && Math.abs(film.volume-.4)<.001")
    assert "/screening.mp4?" in page.get_attribute("#screening-save", "href")
    if ranges:
        downloaded(page, 720)
    page.click("#screening-share")
    assert page.evaluate("navigator.clipboard.readText()") == base + WATCH + "&t=27.85"
    page.keyboard.press("c")
    assert page.get_attribute("#screening-cc", "aria-pressed") == "false"
    page.evaluate("film.play()")
    page.wait_for_function("film.currentTime>28.1")
    page.select_option("#screening-quality", "1080p60")
    ready(page, None, 1080)
    page.wait_for_function("!film.paused && film.currentTime>28.3")
    page.evaluate("film.pause()")
    assert page.evaluate("film.playbackRate===1.5 && film.currentTime<34")
    for index, t in [(9, 45), (3, 13), (0, 0), (7, 30), (1, 6)]:
        page.select_option("#screening-scene", str(index))
        ready(page, t, 1080)
    page.evaluate("film.currentTime=53.72;film.play()")
    page.wait_for_function("film.ended")
    page.evaluate("film.currentTime=16.0833")
    ready(page, 16.0833, 1080)
    page.click("#nav-guide-link")
    page.wait_for_selector(".guide-index")
    assert page.evaluate("film.paused && !film.getAttribute('src') && !film.isConnected && !film.children.length")
    assert not errors, errors
    print(
        ("支援分段" if ranges else "單次完整回應")
        + "，只載入選定畫質、切換前後的時間、播放狀態、字幕、音量、倍速、分享和離開釋放通過",
        flush=True,
    )
    page.close()


def interrupted(browser, base):
    page, errors = setup(browser)
    page.route("**/screening-1080.mp4?*", lambda r: r.abort("failed"), times=1)
    page.goto(base + WATCH + "&t=27.85", wait_until="domcontentloaded")
    page.wait_for_selector("#screening-retry")
    page.click("#screening-retry")
    ready(page, 27.85, 1080)
    page.click("#screening-cc")
    captions(page)
    # 連續切換三次，刻意延遲第一次請求。舊的回應不可以改回上一個畫質。
    page.evaluate(r"""() => {
        const native=window.fetch;
        window.race={};
        window.fetch=(url,options)=>{
            if(!/screening\.mp4/.test(url))return native(url,options);
            window.fetch=native;
            race.signal=options.signal;
            return new Promise(resolve=>race.release=()=>resolve(new Response(null,{status:404})));
        };
        const q=document.getElementById('screening-quality');
        for(const size of ['720p60','1080p60','720p60']){
            q.value=size;
            q.dispatchEvent(new Event('change'));
        }
    }""")
    ready(page, 27.85, 720)
    assert page.evaluate("race.signal.aborted")
    page.evaluate("race.release()")
    ready(page, 27.85, 720)
    captions(page)
    assert not page.is_visible("#screening-error")
    assert not [msg for msg in errors if "net::ERR_FAILED" not in msg], errors
    print("讀取失敗後原地重試、連續換畫質及淘汰延遲回應通過", flush=True)
    page.close()


def bandwidth(browser, base):
    for save_data, band in [(True, "4g"), (False, "3g")]:
        page, errors = setup(browser)
        preference = {"saveData": save_data, "effectiveType": band}
        page.add_init_script("Object.defineProperty(navigator,'connection',{value:" + json.dumps(preference) + "})")
        urls = []
        page.on("request", lambda r: urls.append(r.url) if ".mp4?" in r.url else None)
        page.goto(base + WATCH + "&t=42.3", wait_until="domcontentloaded")
        ready(page, 42.3, 720)
        assert urls and not any("screening-1080.mp4" in u for u in urls), urls
        page.select_option("#screening-quality", "1080p60")
        ready(page, 42.3, 1080)
        assert not errors, errors
        page.close()
    print("桌機啟用節省流量、慢速連線時只取 720p60，仍能手動升級", flush=True)


def touch(browser, base):
    page, errors = setup(browser, mobile=True)
    media = []
    page.on("request", lambda r: media.append(r.url) if ".mp4?" in r.url else None)
    page.goto(base + "#/", wait_until="domcontentloaded")
    page.tap(f'.card-screening[href="{WATCH}"]')
    ready(page, 0, 720)
    assert not any("screening-1080.mp4" in u for u in media), media
    page.select_option("#screening-scene", "8")
    ready(page, 37, 720)
    # 切換航段後，等瀏覽器隱去影片上方的原生載入動畫，再留存截圖。
    page.wait_for_function("film.readyState>=3")
    page.wait_for_timeout(1200)
    for w, h in [(320, 670), (390, 844), (568, 320), (844, 390), (1024, 768)]:
        page.set_viewport_size({"width": w, "height": h})
        assert page.evaluate("""() => {
            const r=film.getBoundingClientRect();
            const controls=[...document.querySelectorAll('.screening :is(.btn,select)')]
                .filter(e=>e.offsetWidth);
            return document.documentElement.scrollWidth<=innerWidth &&
                Math.abs(r.width/r.height -16/9)<.01 &&
                controls.every(el=>{
                    const b=el.getBoundingClientRect();
                    return b.left>=0 && b.right<=innerWidth+.1 && el.scrollWidth<=el.clientWidth+1;
                });
        }"""), w
        if w > h and h <= 520:
            assert page.evaluate("""() => {
                const frame = film.getBoundingClientRect();
                return frame.top >= document.getElementById('site-header').getBoundingClientRect().bottom &&
                       frame.bottom <= innerHeight && frame.height >= innerHeight*.65;
            }"""), (w, h)
        if w <= 390 and page.is_visible("#screening-book"):
            assert page.evaluate("""() => {
                const top = selector => document.querySelector(selector).getBoundingClientRect().top;
                return top('#screening-book')===top('#screening-subs') &&
                  [...document.querySelectorAll('.screening-note a')].every(a=>a.getBoundingClientRect().height>=44);
            }"""), (w, h)
        page.screenshot(path=OUT / f"phone-{w}.png", full_page=True)
    page.select_option("#screening-quality", "1080p60")
    ready(page, 37, 1080)
    assert not errors, errors
    page.close()
    print("觸控片庫、320 至 1024 像素排版、預設 720p60 及手動切換 1080p60 通過", flush=True)


def theater(browser, base):
    page, errors = setup(browser)
    page.goto(base + ROUTE + "?tab=study&mode=camera&t=27.85", wait_until="domcontentloaded")
    page.wait_for_selector(".study-panel", timeout=120000)
    page.click("#screening-btn")
    ready(page, 27.85, 1080)
    page.select_option("#screening-quality", "720p60")
    ready(page, 27.85, 720)
    page.select_option("#screening-scene", "8")
    ready(page, 37, 720)
    page.click("#screening-study")
    page.wait_for_selector(".study-panel", timeout=120000)
    assert page.input_value("#study-shot") == "8"
    assert page.evaluate("film.paused && !film.isConnected && window.__CODEREEL_APP__.player.currentTime===37")
    assert not errors, errors
    page.close()
    print("從互動機位進入影片、換畫質和航段、同秒回幕後通過", flush=True)


def playback(browser, base, height):
    page, errors = setup(browser)
    page.goto(base + WATCH, wait_until="domcontentloaded")
    ready(page, 0, 1080)
    if height == 720:
        page.select_option("#screening-quality", "720p60")
        ready(page, 0, 720)
    print(f"播放 {height}p60", flush=True)
    stats = play_through(page, errors, 10, 21)
    assert abs(stats[3] - 54) < 2 and stats[4] >= 3238, stats
    page.close()


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--full", action="store_true", help="兩種畫質各以正常速度播完一次")
    parser.add_argument("--gl-egl", action="store_true", help="劇院使用 ANGLE 的 OpenGL ES 後端")
    args = parser.parse_args()
    OUT.mkdir(exist_ok=True, parents=True)
    inspection()
    with sync_playwright() as p:
        disabled = p.chromium.launch(executable_path=CHROME_PATH, args=["--disable-webgl"])
        with site(False) as base:
            controls(disabled, base, False)
        with site(True) as base:
            controls(disabled, base, True)
            interrupted(disabled, base)
            bandwidth(disabled, base)
            touch(disabled, base)
            if args.full:
                for h in [1080, 720]:
                    playback(disabled, base, h)
            disabled.close()
            flags = (
                ["--use-gl=angle", "--use-angle=gl-egl", "--ignore-gpu-blocklist"]
                if args.gl_egl
                else ["--enable-unsafe-swiftshader"]
            )
            browser = p.chromium.launch(executable_path=CHROME_PATH, args=flags)
            theater(browser, base)
            browser.close()


if __name__ == "__main__":
    main()
