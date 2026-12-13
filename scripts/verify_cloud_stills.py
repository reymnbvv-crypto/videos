"""在無 WebGL 的瀏覽器檢查 4K 圖錄、連結、放大中心及觸控操作。"""

import argparse
import io
import json
from pathlib import Path
import re
from tempfile import TemporaryDirectory
from urllib.parse import urlsplit, parse_qs
from zipfile import ZipFile

import numpy as np
from PIL import Image
from pack_cloud_stills import FRAMES, GALLERY, ROOT, navigation, version
from verify import CHROME_PATH, REPO_ROOT, media_version, sync_playwright, start_temp_server

R = REPO_ROOT / "renders" / "stills-check"


def validate():
    html = (GALLERY / "index.html").read_text(encoding="utf-8")
    script = (GALLERY / "stills.js").read_text(encoding="utf-8")
    meta = json.loads((ROOT / "meta.json").read_text(encoding="utf-8"))
    manifest = json.loads((ROOT.parent / "manifest.json").read_text(encoding="utf-8"))
    (listing,) = (v for v in manifest["videos"] if v["id"] == ROOT.name)
    for name in ("posterTime", "posterSrc", "stills"):
        assert listing[name] == meta[name], name
    assert meta["stills"]["version"] == version(html)
    cover = round(meta["posterTime"] * meta["fps"])
    assert cover in FRAMES
    with Image.open(ROOT / meta["posterSrc"], formats=["WEBP"]) as image:
        assert image.size == (1280, 720)
        with Image.open(GALLERY / f"f{cover:04}.webp") as still:
            difference = np.asarray(image.convert("RGB"), dtype=np.float32) - np.asarray(
                still.convert("RGB").resize(image.size, Image.Resampling.LANCZOS)
            )
            assert np.abs(difference).mean() < 4, "封面和劇照不同"
    assert "stills.js?v=" + version(script) in html
    data = json.loads(script.removeprefix("const stills = ").strip().removesuffix(";"))
    assert data["format"] == "WebP"
    assert [item["frame"] for item in data["photos"]] == list(FRAMES)
    poses = navigation()
    total = 0
    digests = set()
    for p in data["photos"]:
        pose = poses["poses"][p["frame"]]
        assert (p["title"], p["note"]) == FRAMES[p["frame"]]
        assert abs(p["speed"] - pose["speed"]) < 0.0001 and abs(p["distance"] - pose["distance"]) < 0.001
        assert abs(p["height"] - pose["y"] + poses["tide"]) < 0.001
        for key in ["src", "thumb", "cut"]:
            if key not in p:
                continue
            filename, digest = p[key].split("?v=")
            prefix = {"thumb": "t", "src": "f", "cut": "d"}[key]
            assert filename == f"{prefix}{p['frame']:04}.webp"
            path = GALLERY / filename
            assert media_version([path]) == digest and digest not in digests
            digests.add(digest)
            total += path.stat().st_size
            with Image.open(path) as image:
                assert image.size == ((384, 216) if key == "thumb" else (3840, 2160))
                image.load()
    assert len(digests) == 39
    print("核對 18 張劇照、18 張縮圖和 3 張對照圖", total, "bytes", flush=True)


def ready(page):
    page.wait_for_function(
        'art.complete&&art.naturalWidth===3840&&art.naturalHeight===2160&&!$("failure").offsetWidth'
    )
    page.evaluate("art.decode()")
    assert page.evaluate("document.documentElement.scrollWidth<=innerWidth+1")


def snap(page, name):
    page.screenshot(path=R / f"album-{name}.png", full_page=True)


def center(page, width, base):
    k = page.evaluate("photos[i].frame")
    # 實看 4K 畫面定位水斗銅邊與兩面信號旗。檢查螢幕中央，和原始畫格逐像素對照。
    aim = {725: (2311, 798), 1985: (2838, 1300), 2538: (2218, 1777)}[k]
    x, y = page.evaluate("""() => {
      const a=box.getBoundingClientRect(),b=art.getBoundingClientRect();
      return [(a.left+a.width/2-b.left)*3840/b.width,(a.top+a.height/2-b.top)*2160/b.height];
    }""")
    assert max(abs(x - aim[0]), abs(y - aim[1])) < 36, (k, x, y, aim)
    assert page.evaluate("art.clientWidth===3840")
    shot = page.locator("#frame").screenshot(path=R / f"album-{width}-{k}-focus.png")
    plate = Image.open(io.BytesIO(shot)).convert("RGB")
    u, v = plate.width // 2, plate.height // 2
    seen = np.array(plate.crop((u - 48, v - 48, u + 48, v + 48))).astype("float32")
    with Image.open(base / page.get_attribute("#art", "src").split("?")[0]) as src:
        patch = np.array(
            src.convert("RGB").crop((round(x) - 52, round(y) - 52, round(x) + 52, round(y) + 52))
        )
    delta = min(abs(seen - patch[dy : dy + 96, dx : dx + 96]).mean() for dy in range(9) for dx in range(9))
    assert delta < 4, (k, x, y, delta)
    print("畫面中央", k, width, round(x), round(y), "與來源圖的平均色差", round(delta, 2), flush=True)


def run(browser, base, url, width, height, web):
    mobile = width < 500
    path = url + "index.html"
    page = browser.new_page(viewport=dict(width=width, height=height), has_touch=mobile, is_mobile=mobile)
    page.set_default_timeout(60000)
    failures, loads = [], []
    page.on("request", lambda r: loads.append(r.url))
    page.on(
        "request",
        lambda r: failures.append("連線 " + r.url)
        if not r.url.startswith(url) and not r.url.startswith("data:")
        else None,
    )
    page.on("response", lambda r: failures.append(f"{r.status} {r.url}") if r.status >= 400 else None)
    page.on("requestfailed", lambda r: failures.append("無法開啟 " + r.url))
    page.on("pageerror", lambda r: failures.append(str(r)))
    page.on("console", lambda r: failures.append(r.text) if r.type == "error" else None)
    page.goto(path)
    ready(page)
    assert page.inner_text("#title") == "水運儀象臺"
    assert page.evaluate(
        '[...document.querySelectorAll("nav img")].every(n=>n.complete&&n.naturalWidth===384)'
    )
    assert page.evaluate("photos.length===18&&photos.filter(p=>p.cut).length===3")
    if web:
        assert len([s for s in loads if re.search(r"/f\d{4}\.webp", s)]) == 1, loads
    else:
        assert len([s for s in loads if ".png" in s]) == 1, loads
    assert page.evaluate("photos.every((p,n)=>!n||p.frame>photos[n-1].frame)")
    snap(page, str(width))
    if mobile:
        page.locator("nav [title^=船艉]").tap()
        ready(page)
        page.tap("#detail")
        assert page.get_attribute("#fit", "aria-pressed") == "true"
        transform = page.evaluate("art.style.transform")
        page.tap("#lens")
        ready(page)
        assert "hide=glass" in page.get_attribute("#study", "href")
        assert transform == page.evaluate("art.style.transform")
        assert page.evaluate("document.documentElement.scrollWidth<=innerWidth+1")
        snap(page, str(width) + "-deck")
        center(page, width, base)
        assert page.evaluate('document.querySelector("#tools").clientHeight<93')
        page.tap("#fit")
        client = page.context.new_cdp_session(page)
        a = page.locator("#frame").bounding_box()
        for j in range(11):
            if j == 0:
                typ = "touchStart"
            elif j == 10:
                typ = "touchEnd"
            else:
                typ = "touchMove"
            pts = [dict(x=round(a["x"] + a["width"] * (0.72 - 0.05 * j)), y=round(a["y"] + a["height"] / 2))]
            client.send("Input.dispatchTouchEvent", dict(type=typ, touchPoints=pts if j < 10 else []))
        ready(page)
        assert page.inner_text("#title") != "船艉的旗子"
    else:
        page.keyboard.press("Home")
        ready(page)
        assert page.inner_text("#title") == "谷口"
        page.keyboard.press("ArrowLeft")
        ready(page)
        assert page.inner_text("#title") == "雲海的另一邊"
        page.keyboard.press("ArrowRight")
        ready(page)
        assert page.inner_text("#title") == "谷口"
        page.locator("nav [title^=朱紅]").click()
        ready(page)
        page.click("#detail")
        assert page.evaluate("zoom&&art.clientWidth===3840")
        initial = page.evaluate("art.style.transform")
        page.keyboard.press("c")
        ready(page)
        assert page.evaluate("art.style.transform") == initial
        assert page.evaluate("art.getAttribute('src')===photos[i].cut")
        snap(page, "detail")
        a = page.locator("#frame").bounding_box()
        x, y = a["x"] + a["width"] / 2, a["y"] + a["height"] / 2
        page.mouse.move(x, y)
        page.mouse.down()
        page.mouse.move(x + 80, y - 60, steps=4)
        page.mouse.up()
        assert page.evaluate("art.style.transform") != initial
        page.keyboard.press("Escape")
        assert not page.evaluate("zoom")
        page.keyboard.press("f")
        page.wait_for_function('document.body.classList.contains("theatre")')
        ready(page)
        page.keyboard.press("f")
        page.wait_for_function('!document.body.classList.contains("theatre")')
        for n in range(page.locator("nav button").count()):
            page.evaluate("n=>choose(n)", n)
            ready(page)
            # 核對顯示與點圖深連結
            stamp = page.evaluate("photos[i].frame")
            for key in ["watch", "study"]:
                link = page.get_attribute("#" + key, "href")
                qs = parse_qs(urlsplit(link).fragment.partition("?")[2])
                assert round(float(qs["t"][0]) * 60) == stamp
                if key == "study":
                    assert qs["quality"] == ["high"]
            if not page.locator("#lens").is_hidden():
                page.keyboard.press("c")
                ready(page)
                page.click("#detail")
                center(page, width, base)
        assert page.inner_text("#title") == "雲海的另一邊"
        page.evaluate("choose(photos.findIndex(s=>s.frame===965))")
        ready(page)
        for w, h in [(1920, 1080), (1366, 768), (844, 390), (768, 1024)]:
            page.set_viewport_size(dict(width=w, height=h))
            ready(page)
            snap(page, str(w))
    if web and not mobile:
        page.goto(path + "?t=27.85")
        ready(page)
        assert page.evaluate("photos[i].frame===1700")
        assert page.inner_text("#title") == "出橋"
    assert not failures, failures
    page.close()
    print("通過", width, height, "touch" if mobile else "desktop", flush=True)


def browse(browser, folder, web):
    server, port = start_temp_server(folder.resolve())
    try:
        for w, h in [(1440, 960), (390, 844), (320, 640)]:
            run(browser, folder, f"http://127.0.0.1:{port}/", w, h, web)
    finally:
        server.shutdown()
        server.server_close()


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--archive", action="store_true", help="另驗證解壓縮後的 PNG 版圖錄")
    opts = parser.parse_args()
    validate()
    R.mkdir(exist_ok=True, parents=True)
    with sync_playwright() as pw:
        browser = pw.chromium.launch(executable_path=CHROME_PATH, args=["--disable-gpu", "--disable-webgl"])
        browse(browser, GALLERY, True)
        if opts.archive:
            archive = REPO_ROOT / "renders/010-cloud-city-4K.zip"
            with TemporaryDirectory(dir=R) as d, ZipFile(archive) as source:
                base = Path(d, "010-雲山巨城-4K")
                assert len(source.namelist()) == 42
                for name in source.namelist():
                    dest = (Path(d) / name).resolve()
                    if not dest.is_relative_to(base.resolve()):
                        raise ValueError("圖錄有不合法路徑")
                    source.extract(name, d)
                browse(browser, base, False)
        browser.close()


if __name__ == "__main__":
    main()
