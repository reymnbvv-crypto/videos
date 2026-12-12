"""以劇院實測同步幕後，包括深連結、分軌切換、原始碼位置及匯出隔離。"""

from verify import CHROME_PATH, REPO_ROOT, start_temp_server, sync_playwright
from verify_mobile import METRICS


def setup(browser, mobile=False):
    opts = dict(viewport=dict(width=390, height=844), is_mobile=True, has_touch=True) if mobile else {
        "viewport": dict(width=1320, height=880), "permissions": ["clipboard-write", "clipboard-read"]}
    page = browser.new_page(**opts)
    page.route("https://fonts.googleapis.com/**", lambda r: r.fulfill(body="", content_type="text/css"))
    errors = []
    page.on("pageerror", lambda e: errors.append(str(e)))
    page.on("console", lambda m: errors.append(m.text) if m.type == "error" else None)
    return page, errors


def visit(page, url):
    page.goto(url, wait_until="domcontentloaded")
    page.wait_for_function("window.__CODEREEL_PLAYER__ && window.__CODEREEL_APP__.player.ready")
    page.evaluate("window.p = window.__CODEREEL_APP__.player; void 0")
    page.evaluate("document.fonts.ready")


def check_study(browser, url):
    page, errors = setup(browser)
    tracks = []
    page.on("request", lambda r: tracks.append(r.url.split("/")[-1]) if ".mp3" in r.url else None)
    visit(page, url + "?tab=study&t=103.55&mode=camera")
    assert tracks == ["paper-whale.mp3"], tracks
    assert page.locator("#study-shot").input_value() == "17"
    assert "F6213" in page.inner_text(".study-frame") and "01:43.55" in page.inner_text(".study-frame")
    assert page.locator("#stage-play-overlay.is-visible").count() == 0
    assert "轟然入水" in page.inner_text(".study-caption")
    assert page.locator("#study-mark option").count() == 15
    page.click('[data-action="code"]')
    page.wait_for_selector("#study-line")
    assert "function composite(" in page.inner_text("#study-line")
    assert page.evaluate("""() => {
      const r=document.querySelector('#study-line').getBoundingClientRect();
      const box=document.querySelector('.source-code-box').getBoundingClientRect();
      return r.top >= box.top && r.bottom <= box.bottom;
    }""")
    page.click("#source-to-study")
    assert page.evaluate("p.currentTime === 103.55 && p.env.study.mode === 'camera'")
    page.click('[data-action="prompt"]')
    clip = page.evaluate("navigator.clipboard.readText()")
    assert "第 18 鏡" in clip and "tide.js" in clip and "impact +1.050" in clip, clip
    page.select_option("#subtitle-mode-select", "off")
    page.select_option("#study-mark", "108.85")
    page.evaluate("""() => {
        window.snapshot = () => document.querySelector('#player-canvas').toDataURL();
        window.choose = id => document.querySelector('[data-choice="' + id + '"]').click();
        window.slide = value => {
          const slider = document.querySelector('#study-slider');
          slider.value = String(value);
          slider.dispatchEvent(new Event('input'));
        };
    }""")
    page.evaluate("""() => {
        const modes = ['film', 'wire', 'clay', 'camera', 'board', 'split'];
        const frames = new Set();
        for (const mode of modes) {
            choose(mode);
            if (p.env.study.mode !== mode) throw Error(mode);
            const img = snapshot();
            if (frames.has(img)) throw Error('視圖未變更 ' + mode);
            frames.add(img);
            if (mode === 'film') window.film = img;
            if (mode === 'camera') {
                slide(-112);
                if (snapshot() === img) throw Error('未轉動機位圖');
                slide(-52);
                if (snapshot() !== img) throw Error('原角度沒有還原');
            }
        }
        const before = snapshot();
        slide(35);
        if (before === snapshot()) throw Error('分隔線沒有移動');
    }""")
    box = page.locator("#player-canvas").bounding_box()
    page.mouse.move(box["x"] + .29*box["width"], box["y"] + 15)
    page.mouse.down()
    page.mouse.move(box["x"] + .74*box["width"], box["y"] + 15)
    page.mouse.up()
    assert page.locator("#study-slider").input_value() == "74" and not page.evaluate("p.isPlaying")
    page.click(".study-layers summary")
    page.uncheck('[data-layer="water"]')
    page.click('[data-action="link"]')
    saved = page.evaluate("navigator.clipboard.readText()")
    assert "?tab=study&t=108.85&mode=split&split=74&hide=water" in saved, saved
    page.click("#tab-chapters")
    assert page.evaluate("!p.env.study && snapshot() === window.film")
    page.click("#tab-study")
    assert page.evaluate("p.env.study.hidden.water && p.env.study.mode === 'split'")
    page.click('[data-action="reset"]')
    assert page.evaluate("snapshot() === window.film && !Object.keys(p.env.study.hidden).length")
    # 由同格切除各層再還原。各層取確定有使用該層的畫格。
    page.evaluate("""() => {
        for (const [key,t] of Object.entries({model:97.4, texture:14, city:7.5, lights:9.5,
                                              water:103.5, particles:146.7, post:103.76})) {
            p.seek(t);
            const img = snapshot();
            const box = document.querySelector('[data-layer="' + key + '"]');
            box.click();
            if (img === snapshot()) throw Error(key + ' 沒有關閉');
            box.click();
            if (img !== snapshot()) throw Error(key + ' 沒有還原');
        }
    }""")
    page.select_option("#study-mark", "100.8")
    page.click('[data-step="1"]')
    assert page.evaluate("p.currentTime === 102.5")
    page.click('button[data-at="103.55"]')
    assert page.evaluate("p.currentTime === 103.55")
    print("六種視圖、七層、拖曳比對、提示詞與原始碼定位通過", flush=True)
    page.evaluate("""() => {
        choose("camera");
        for (const [i,ch] of p.chapters.entries()) {
            p.seek(.5*(ch.start+ch.end));
            if (p.study.shot.index !== i) throw Error('鏡次 ' + i);
        }
        p.seek(0);
    }""")
    assert page.locator('[data-step="-1"]').is_disabled()
    page.select_option("#study-shot", "29")
    assert page.locator('[data-step="1"]').is_disabled()
    page.click('[data-action="replay"]')
    page.wait_for_function("p.isPlaying && p.currentTime > 174.2")
    page.evaluate("p.pause()")
    assert not errors, errors
    print("30 鏡逐鏡機位、時間同步、前後界線及從鏡首播放通過", flush=True)
    check_audio(page)
    check_export(page)
    assert not errors, errors
    page.close()


def check_audio(page):
    page.evaluate("""async () => {
        const a = p.audio, study = p.study;
        const original = a.bgmMedia;
        const config = JSON.stringify(a.getOriginalBgmConfig()), volume = JSON.stringify(a.volumes);
        await Promise.all(['score','ambience','foley'].map(name => study.listen(name)));
        if (a.previewStem !== 'foley' || a.bgmMedia === original || a.isBgmOverridden()) throw Error('分軌選擇');
        if (JSON.stringify(a.getActiveBgmConfig()) !== config) throw Error('改變混音設定');
        const stale = study.listen('score');
        p.switchTab('info');
        await stale;
        if (a.previewStem || a.bgmMedia !== original || volume !== JSON.stringify(a.volumes)) throw Error('離開未還原');
        p.switchTab('study');
        const id = p.bgmCatalog.tracks[0].id;
        // 讓試配曲刻意晚於試聽聲部回來。解除試聽後應該仍能聽到該曲。
        let unlock, release;
        const arriving = new Promise(r => unlock = r);
        const hold = new Promise(r => release = r);
        const load = a._loadAudioFromUrl.bind(a);
        a._loadAudioFromUrl = async function(url,opts) {
            if (!url.includes('ambience.mp3')) { unlock(); await hold; }
            return load(url,opts);
        };
        const pending = p._applyBgmSelectValue('track:' + id);
        await arriving;
        await study.listen('ambience');
        const solo = a.bgmMedia;
        release();
        await pending;
        delete a._loadAudioFromUrl;
        if (a.previewStem !== 'ambience' || a.bgmMedia !== solo) throw Error('試配蓋過分軌');
        await study.listen(null);
        if (!a.isBgmOverridden() || a.previewStem || a.getActiveBgmConfig().track !== id ||
            !a.bgmMedia || a.bgmMedia === solo || !(a.bgmMedia.duration > 0)) throw Error('試配狀態遺失');
        await p._restoreOriginalBgm();
        if (a.isBgmOverridden() || a.previewStem || JSON.stringify(a.getActiveBgmConfig()) !== config)
            throw Error('原片設定沒有還原');
        p.seek(100.68);
        choose('board');
        await p.play();
        await study.listen('score');
        if (!a.activeBgmSource || a.previewStem !== 'score' || a.bgmBaseVolume !== a.originalBgmConfig.volume)
            throw Error('試聽音源沒有播放');
    }""")
    page.wait_for_function("p.audio.sfxGain.gain.value < .0001 && p.currentTime > 101")
    page.click('[data-choice="foley"]')
    page.wait_for_function("p.audio.previewStem === 'foley' && p.audio.sfxGain.gain.value > 0.3 && p.audio.activeBgmSource")
    page.click("#tab-chapters")
    page.wait_for_function("!p.audio.previewStem && p.audio.activeBgmSource && p.isPlaying")
    page.evaluate("p.pause()")
    assert page.evaluate("!p.audio._savedMix && p.audio.bgmMedia.duration > 179 && p.currentTime > 101")
    print("混音按需載入、單聽、播放中切換、交錯載入和離開還原通過", flush=True)


def check_export(page):
    # 短樣走真正的瀏覽器 MP4 匯出，檢查取用的音檔、工作階段及畫素。
    page.click("#tab-study")
    page.evaluate("""async () => {
        choose('wire');
        p.study.settings.hidden.model=true;
        await p.study.listen('score');
    }""")
    page.click("#open-export-btn")
    assert page.locator("#export-use-override-bgm-check").count() == 0
    audio = []
    page.on("request", lambda r: audio.append(r.url.split("/")[-1]) if ".mp3" in r.url else None)
    with page.expect_download(timeout=60000) as download:
        result = page.evaluate("""async () => {
            const { exportVideoToFile } = await import('/engine/exporter.js');
            let frames = 0;
            const module = {...p.videoModule, render(ctx,t,env,state) {
                if (env.target.purpose !== 'export' || env.study || !state.show('model')) throw Error('匯出含幕後設定');
                p.videoModule.render(ctx,97.2+t,env,state);
                if (!state.whale.root.visible || !ctx.getImageData(0,0,320,180).data.some(v => v > 50))
                    throw Error('匯出缺少主角或畫面');
                frames++;
            }};
            const out = await exportVideoToFile({
                meta: {...p.meta, duration:.2, fps:30}, videoModule:module, videoBaseUrl:p.env.baseUrl,
                scale:1/6, burnSubtitles:false, preloadedAssets:p.env.assets, quality:'high',
            });
            return [frames, out.format.ext, out.size, p.env.study.mode, p.audio.previewStem];
        }""")
    assert result[:2] == [6, "mp4"] and result[2] > 3000 and result[3:] == ["wire", "score"], result
    assert audio == ["paper-whale.mp3"], audio
    assert download.value.failure() is None
    print("線框關閉角色、單聽配樂期間另行匯出 6 格 MP4，成片保留角色和完整混音", flush=True)


def check_mobile_and_legacy(browser, url):
    page, errors = setup(browser, True)
    visit(page, url + "?tab=study&t=108.85&mode=split&split=74&hide=water&stem=ambience")
    page.wait_for_function("p.audio.previewStem === 'ambience'")
    assert page.evaluate("p.env.study.split === .74 && p.env.study.hidden.water && p.currentTime === 108.85")
    for width, height in [(320,568), (390,844), (844,390)]:
        page.set_viewport_size(dict(width=width, height=height))
        page.evaluate("new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))")
        data = page.evaluate(METRICS)
        assert data['page'] == width and data['bars'] < 4 and data['ratio'] < 1 and data['timeFits'], data
        if width < height:
            page.evaluate("window.scrollTo(0, document.documentElement.scrollHeight)")
            assert page.evaluate("""() => {
                const frame=document.querySelector('#theater-frame').getBoundingClientRect();
                const body=document.querySelector('.inspector-panel').getBoundingClientRect();
                return frame.top >= 48 && frame.bottom <= body.top && body.bottom <= innerHeight + 1;
            }"""), width
        for mode in ["split", "camera", "film"]:
            page.tap('[data-choice="' + mode + '"]')
            assert page.evaluate("p.env.study.mode") == mode
            assert page.evaluate("""() => {
                const body=document.querySelector('#inspector-body');
                return body.scrollWidth <= body.clientWidth + 1;
            }"""), (width, mode)
        page.tap('[data-action="code"]')
        page.wait_for_selector("#study-line")
        page.tap("#source-to-study")
    other = "000-studio-welcome"
    page.goto(url.replace("009-paper-whale", other) + "?tab=study&mode=wire&t=-10")
    page.wait_for_function("id => window.__CODEREEL_PLAYER__?.getState().videoId === id", arg=other)
    assert page.locator("#study-views, #study-stems").count() == 0
    assert page.evaluate("p.currentTime === 0 && !p.env.study && p.study.shot.index === 0")
    page.tap('[data-action="code"]')
    assert page.inner_text(".source-code-box").strip()
    assert not errors, errors
    print("幕後連結還原、320／390／844 觸控模擬及舊片相容通過")
    page.close()


if __name__ == "__main__":
    server, port = start_temp_server(REPO_ROOT)
    try:
        with sync_playwright() as driver:
            browser = driver.chromium.launch(executable_path=CHROME_PATH)
            url = f"http://127.0.0.1:{port}/index.html#/video/009-paper-whale"
            check_study(browser, url)
            check_mobile_and_legacy(browser, url)
            browser.close()
    finally:
        server.shutdown()
        server.server_close()
