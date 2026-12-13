"""驗證十章製作指南、圖版、幕後連結、分軌試聽、短片企劃與航拍手記。"""

import hashlib
import json
import re
from urllib.parse import parse_qs, urlsplit

from guide_stills import GUIDE, IMAGES, selections
from verify import CHROME_PATH, REPO_ROOT, start_temp_server, sync_playwright
from verify_study import setup

BOOK = json.loads(GUIDE.read_text(encoding='utf-8'))


def check_book():
    names = [c["id"] for c in BOOK["chapters"]]
    assert len(set(names)) == len(names) == 10
    for name, frame, _ in selections(BOOK):
        data = (IMAGES / (name + ".webp")).read_bytes()
        assert data[8:12] == b"WEBP" and frame["alt"] and frame["label"], name
    docs = REPO_ROOT / 'docs'
    case = docs / 'examples' / 'PAPER-WHALE.md'
    links = re.findall(r"\?tab=study&t=([0-9.]+)", case.read_text(encoding='utf-8'))
    assert len(links) == 30
    pages = [docs / 'CINEMATIC.md', case] + [GUIDE.with_name(name.upper() + '.md') for name in names]
    for path in pages:
        md = path.read_text(encoding="utf-8")
        for link in re.findall(r"\]\(([^()]+)\)", md):
            if link.startswith(("https://", "http://", "#")):
                continue
            assert (path.parent / link.split("#")[0]).is_file(), (path, link)
        for snippet in re.findall(r"```json\n(.*?)\n```", md, re.S):
            json.loads(snippet)
    for c in BOOK["chapters"]:
        assert len(c["steps"]) == 3 and len(c["frames"]) == 2
        assert all(c[k] for k in ["intro", "observe", "test", "exercise"])
        assert all(0 <= c[k]["t"] < 180 for k in ["link", "other"])
    # 快取版號跟著影片、停格和字幕的內容變動。
    guide = (REPO_ROOT / 'app/guide.js').read_text(encoding='utf-8')
    for ext in ['pair.mp4', 'zh-Hant.vtt', 'angle.webp']:
        file = docs / 'cinematics/fold' / ext
        raw = file.read_text(encoding='utf-8').encode() if file.suffix == '.vtt' else file.read_bytes()
        assert ext + '?v=' + hashlib.sha256(raw).hexdigest()[:12] in guide, ext
    return list(map(float, links))


def check_poster(browser, base, disabled=False):
    page, errors = setup(browser)
    card = '[data-video-id="009-paper-whale"]'
    page.goto(base + "#/", wait_until="networkidle")
    page.wait_for_function("""() => document.querySelector('[data-video-id="009-paper-whale"] canvas')?.width === 560""")
    assert not page.evaluate("""performance.getEntriesByType('resource').some(
        r=>r.name.includes('/engine/three.js') || r.name.includes('/vendor/three/'))""")
    page.evaluate("""() => {
        const c = document.querySelector('[data-video-id="009-paper-whale"] canvas');
        window.thumbnail = () => c.toDataURL();
        window.still = thumbnail();
        if(c.height !== 315 || still.length < 20000) throw Error('缺少封面');
    }""")
    page.hover(card + ' .card-thumb')
    if disabled:
        page.wait_for_function("""() => window.__CODEREEL_APP__.gallery.moduleCache.has('009-paper-whale')
            && !window.__CODEREEL_APP__.gallery.thumbnailJobs.size""")
    else:
        page.wait_for_function("thumbnail() !== still")
    page.hover("#nav-guide-link")
    page.wait_for_function("thumbnail() === still")
    assert not errors, errors
    print("片庫按需顯示動態預覽、離開還原封面" if not disabled else "無 WebGL 仍能顯示片庫封面", flush=True)
    page.close()


def check_guide(browser, base):
    page, errors = setup(browser)
    audio_files = []
    page.on("request", lambda req: audio_files.append(req.url) if ".mp3" in req.url else None)
    page.on("response", lambda res: errors.append(f"{res.status} {res.url}") if res.status >= 400 else None)
    page.goto(base + "#/guide", wait_until="domcontentloaded")
    page.wait_for_selector(".guide-index")
    assert page.locator(".guide-card").count() == 10
    assert page.locator("#nav-guide-link").get_attribute("aria-current") == "page"
    booklet = REPO_ROOT / "docs/cinematics/Paper-Whale.pdf"
    digest = hashlib.sha256(booklet.read_bytes()).hexdigest()[:12]
    assert not page.evaluate("performance.getEntriesByType('resource').some(r=>r.name.includes('Paper-Whale.pdf'))")
    assert page.locator("#guide-book").get_attribute("href").endswith(f"/{booklet.name}?v={digest}")
    with page.expect_download() as result:
        page.click("#guide-book")
    assert result.value.path().read_bytes() == booklet.read_bytes()
    print("分鏡手記按需下載，內容與站內 PDF 一致", flush=True)
    page.locator(".guide-card").first.click()
    links = []
    for i, c in enumerate(BOOK["chapters"]):
        if i:
            page.select_option(".guide-top select", c["id"])
        page.wait_for_function("title=>document.querySelector('.guide-lesson h1')?.textContent===title", arg=c["title"])
        page.evaluate("Promise.all([...document.querySelectorAll('.guide-compare img')].map(img=>img.decode()))")
        page.click('[data-position="100"]')
        assert page.locator(".guide-compare input").input_value() == "100"
        page.click('[data-position="50"]')
        slider = page.locator(".guide-compare input")
        slider.focus()
        page.keyboard.press("ArrowLeft")
        assert slider.input_value() == "49"
        assert page.locator(".guide-divider").is_visible()
        page.click('[data-position="0"]')
        assert page.locator(".guide-divider").is_hidden()
        if c["id"] == "modeling":
            page.click("#open-fold")
            page.wait_for_selector("#fold-preview canvas")
            page.evaluate("""() => {
                const slider = document.getElementById('fold-time');
                const check = document.getElementById('fold-wire');
                const image = t => {
                    slider.value = t;
                    slider.dispatchEvent(new Event('input'));
                    return document.querySelector('#fold-preview canvas').toDataURL();
                };
                const start = image(0), bent = image(174), end = image(300);
                if (start !== end || bent === start || image(174) !== bent) throw Error('摺痕未還原');
                check.click();
                if (image(174) === bent) throw Error('線框無變化');
                check.click();
                if (image(174) !== bent) throw Error('材質未還原');
            }""")
            with page.expect_download() as result:
                page.click('.guide-fold a[download]')
            assert result.value.suggested_filename == 'video.js'
            assert result.value.path().read_bytes() == (REPO_ROOT / 'docs/examples/FOLD.js').read_bytes()
        page.click("#guide-copy")
        prompt = page.evaluate("navigator.clipboard.readText()")
        assert c["exercise"] in prompt and c["id"].upper() + ".md" in prompt
        for n, key in enumerate(["link", "other"]):
            href = page.locator(".guide-try a").nth(n).get_attribute("href")
            params = parse_qs(urlsplit(href).fragment.partition("?")[2])
            d = c[key]
            assert href.startswith("#/video/" + BOOK["video"] + "?tab=study")
            assert float(params["t"][0]) == d["t"] and params.get("mode", [None])[0] == d.get("mode")
            links.append(href)
    assert not audio_files, audio_files
    page.select_option(".guide-top select", "sound")
    page.wait_for_selector(".guide-ab")
    for name in ("tide", "crossing", "tide"):
        page.click('button[data-take="' + name + '"]')
        page.wait_for_function("""name=>{
            const a=document.querySelector('.guide-ab audio');
            return !a.paused && a.currentSrc.includes(name+'.mp3') && a.currentTime >= 6 && a.readyState>=2;
        }""", arg=name, timeout=12000)
        assert page.evaluate("document.querySelector('.guide-ab audio').currentTime") < 9
    page.evaluate("window.lastTake = document.querySelector('.guide-ab audio'); void 0")
    page.click(".guide-try a:first-child")
    page.wait_for_function("window.__CODEREEL_APP__.player.audio?.previewStem==='foley'")
    assert page.evaluate("lastTake.paused && !lastTake.getAttribute('src')")
    assert page.evaluate("window.__CODEREEL_APP__.player.currentTime===102.5")
    assert page.evaluate("""times=>window.__CODEREEL_APP__.player.chapters.every(
        (c,i)=>c.start <= times[i] && times[i] < c.end)""", check_book())
    # 在實際影片提供的選項中查核十章的兩種幕後參數。
    page.evaluate("""links=>{
        const p = window.__CODEREEL_APP__.player, g=p.videoModule.study;
        for(const link of links){
            const q=new URLSearchParams(link.split('?')[1]);
            if (!Object.hasOwn(g.modes,q.get('mode') || 'film')) throw Error(link);
            if (q.has('stem') && !Object.hasOwn(p.meta.audio.stems,q.get('stem'))) throw Error(link);
            if (q.has('hide') && q.get('hide').split(',').some(key=>!Object.hasOwn(g.layers,key))) throw Error(link);
            if (!p.chapters.some(ch=>ch.start<=Number(q.get('t')) && ch.end>Number(q.get('t')))) throw Error(link);
        }
    }""", links)
    page.click(".study-eyebrow")
    page.wait_for_selector(".guide-index")
    assert page.evaluate("!window.__CODEREEL_PLAYER__ && !window.__CODEREEL_APP__.player.audio")
    assert not errors, errors
    print("十章圖版、二十個幕後連結、練習複製、兩版試聽與劇院互跳通過", flush=True)
    check_plan(page)
    assert not errors, errors
    page.close()


def check_plan(page):
    page.locator('a[href="#/guide/plan"]').first.click()
    page.wait_for_selector("#guide-form")
    assert "10800" in page.inner_text(".guide-format").replace(",", "")
    page.click('[data-fill="empty"]')
    assert page.locator('[name="start"]').input_value() == ""
    page.click('[data-fill="undo"]')
    assert page.locator('[name="start"]').input_value()
    page.fill('[name="title"]', "潮汐之間")
    page.fill('[name="start"]', "一葉紙舟 | 海與山\n白日 <草案>")
    page.fill('[name="seconds"]', "-1")
    assert page.locator("#copy-plan").is_disabled()
    page.fill('[name="seconds"]', "17")
    page.select_option('[name="ratio"]', "9:16")
    page.select_option('[name="fps"]', "24")
    page.select_option('[name="theme"]', "editorial-warm")
    assert "408 格" in page.inner_text(".guide-format")
    page.reload(wait_until="domcontentloaded")
    page.wait_for_selector("#guide-form")
    assert page.locator('[name="title"]').input_value() == "潮汐之間"
    page.click("#copy-plan")
    prompt = page.evaluate("navigator.clipboard.readText()")
    with page.expect_download() as saved:
        page.click("#download-plan")
    file = saved.value
    assert file.suggested_filename == "PLAN.md"
    body = file.path().read_text(encoding="utf-8")
    assert body in prompt and all(s in body for s in ["潮汐之間","1080 × 1920","408 格","editorial-warm","白日 <草案>"])
    assert "紙舟 \\| 海與山 白日" in body
    frames = re.findall(r"– [\d:.]+ \| (\d+) \|", body)
    assert len(frames) == 5 and sum(map(int, frames)) == 408, body
    print("企劃表暫存、復原、提示詞及 PLAN.md 輸出通過，17 秒 × 24 fps 等於五段共 408 格", flush=True)


def check_fold_movie(page, base):
    # 同一個六十分之一秒切換兩組角度，不必啟動 WebGL 或重開影片。
    page.goto(base + "#/guide/modeling")
    page.wait_for_selector(".fold-pair summary")
    assert page.evaluate("""!performance.getEntriesByType('resource').some(r=>r.name.includes('/fold/pair.mp4'))""")
    page.tap('.fold-pair summary')
    page.wait_for_function("""() => {
        window.pair = document.querySelector('.fold-pair video');
        return pair?.readyState >= 1 && pair.videoWidth === 1920 && pair.videoHeight === 540;
    }""")
    assert page.evaluate("pair.duration===5 && pair.playsInline && pair.paused")
    page.tap('.fold-pair .btn')
    page.wait_for_function("pair.readyState>=2 && !pair.seeking && Math.abs(pair.currentTime-2.9)<.002")
    page.evaluate("window.clipSrc=pair.currentSrc; pair.textTracks[0].mode='showing'")
    page.wait_for_function("pair.textTracks[0].cues?.length===2")
    for view in ['right','both','left']:
        page.tap(f'.fold-pair button[data-view="{view}"]')
        assert page.evaluate("""view => {
            const style=getComputedStyle(pair);
            const expected={left:['cover','0% 50%'],right:['cover','100% 50%'],both:['contain','50% 50%']};
            return pair.dataset.view===view && pair.currentSrc===clipSrc && !pair.seeking
                && Math.abs(pair.currentTime-2.9)<.002 && style.objectFit===expected[view][0]
                && style.objectPosition===expected[view][1];
        }""",view)
    page.evaluate("pair.play()")
    page.tap('.fold-pair button[data-view="right"]')
    page.wait_for_function("pair.currentTime > 3.51")
    assert page.evaluate("!pair.paused && pair.textTracks[0].activeCues?.length===1")
    page.tap('.fold-pair summary')
    page.wait_for_function("pair.paused")
    page.tap('.fold-pair summary')
    assert page.evaluate("pair.currentSrc===clipSrc")
    assert not page.evaluate("""performance.getEntriesByType('resource').some(r=>r.name.includes('/vendor/three/'))""")
    print("停用 WebGL 仍可播放兩種摺角，按需載入、同格對照、字幕與收起暫停通過",flush=True)


def check_cloud_story(browser, base):
    page, errors = setup(browser, True)
    page.on("response", lambda r: errors.append(r.url) if r.status >= 400 else None)
    # 不替換真實播放器，記下實際解碼後交給 Web Audio 的區間。
    page.add_init_script("""{
        window.cues = [];
        const proto = AudioBufferSourceNode.prototype, start = proto.start;
        proto.start = function(when, offset, duration) {
            start.apply(this, arguments);
            window.cues.push([offset, duration, Math.round(this.buffer.duration)]);
        };
    }""")
    page.goto(base + "#/guide")
    page.tap('.guide-feature')
    page.wait_for_selector('#speed:not(:empty)')
    assert page.inner_text('#speed') == '82.79 m/s'
    assert page.inner_text('#grade') == '-1.44°' and page.inner_text('#pitch') == '+4.98°'
    page.tap('[data-frame="965"]')
    assert page.inner_text('#speed') == '26.67 m/s'
    page.locator('#frame').press('ArrowRight')
    assert 't=16.100000&mode=camera' in page.get_attribute('#inspect', 'href')
    assert not page.evaluate("performance.getEntriesByType('resource').some(r=>r.name.includes('.mp3'))")
    for width in [320, 390, 700, 844, 1380]:
        page.set_viewport_size(dict(width=width, height=800))
        assert page.evaluate("document.documentElement.scrollWidth") == width
    page.set_viewport_size(dict(width=390, height=844))
    page.evaluate("""Promise.all(Array.from(document.images, img=>{
        img.loading = 'eager'; return img.decode();
    }))""")
    figures = page.locator('.wipe input')
    assert figures.count() == 3
    for slider in figures.all():
        slider.tap(position={'x': 86, 'y': 55})
        assert 19 < int(slider.input_value()) < 26
    for i, interval in enumerate([[19, 6], [28, 4], [40, 6], [13, 6]]):
        page.locator('[data-stem]').nth(i).tap()
        page.wait_for_function("n => cues.length === n", arg=i+1, timeout=5000)
        assert page.evaluate('cues.at(-1)') == [*interval, 54]
        assert page.locator('[data-stem][aria-pressed=true]').count() == 1
    page.tap('[data-stem="score"]')
    assert not page.locator('[data-stem][aria-pressed=true]').count()
    assert not errors, errors
    page.close()
    print("《雲山巨城》航拍手記的三組比較、逐格讀數、分軌區間與觸控版面通過", flush=True)


def check_mobile(browser, base):
    page, errors = setup(browser, True)
    page.goto(base + "#/guide", wait_until="domcontentloaded")
    page.wait_for_selector(".guide-index")
    for route, selector in (("", ".guide-index"), ("/vfx", ".guide-demo"),
                            ("/modeling", ".fold-pair"), ("/plan", "#guide-form")):
        if route == "/modeling":
            check_fold_movie(page, base)
        else:
            page.goto(base + "#/guide" + route)
        page.wait_for_selector(selector)
        if route == "/plan":
            assert page.evaluate("pair.paused && !pair.hasAttribute('src')")
        for width,height in [(320,568),(390,844),(480,800),(530,900),(681,940),
                             (744,840),(844,390),(915,750),(966,690),(1170,820),(1380,900)]:
            page.set_viewport_size(dict(width=width, height=height))
            page.evaluate("new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)))")
            data = page.evaluate("""()=>{
                const root=document.documentElement;
                const offenders=Array.from(document.querySelectorAll('.header-inner a, .header-actions button, #guide-view :is(a,button,input,select,textarea)'))
                .filter(el=>el.getBoundingClientRect().right>innerWidth+.5 || el.getBoundingClientRect().left<-.5)
                .map(el=>el.outerHTML.slice(0,90));
                return {width:root.scrollWidth,offenders};
            }""")
            assert data == {"width":width,"offenders":[]}, (route, width, data)
        if not route:
            for img in page.locator(".guide-index img").all():
                img.scroll_into_view_if_needed()
                img.evaluate("img=>img.decode()")
        elif route == "/vfx":
            page.set_viewport_size(dict(width=390, height=844))
            page.tap('[data-position="50"]')
            page.tap('.guide-compare input',position={"x":75, "y":75})
            assert 13 < int(page.locator(".guide-compare input").input_value()) < 30
    assert not errors, errors
    print("無 WebGL 的十章封面、直橫向觸控和 320 至 1380 像素版面通過", flush=True)
    page.close()


if __name__ == "__main__":
    server, port = start_temp_server(REPO_ROOT)
    base = f"http://127.0.0.1:{port}/index.html"
    try:
        with sync_playwright() as p:
            browser = p.chromium.launch(executable_path=CHROME_PATH)
            check_poster(browser, base)
            check_guide(browser, base)
            browser.close()
            browser = p.chromium.launch(executable_path=CHROME_PATH, args=['--disable-webgl'])
            check_poster(browser, base, True)
            check_mobile(browser, base)
            check_cloud_story(browser, base)
            browser.close()
    finally:
        server.shutdown()
        server.server_close()
