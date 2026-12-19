"""《錯層》的劇院分軌、無字幕放映、切換畫質與手機檢查。--full 加測兩版全程播放。"""
import argparse
import hashlib
import json
from pathlib import Path
import subprocess

from PIL import Image
from mp4_tracks import stream_hash
from screening_mp4 import inspect, chapters, webvtt
from verify import CHROME_PATH, REPO_ROOT, sync_playwright, validate_bgm_library, validate_manifest_and_files
from verify_screening import site
from verify_study import setup, visit

ID = '012-fault-line'
ROOT = REPO_ROOT / 'videos' / ID
OUT = REPO_ROOT / 'renders' / '012' / 'screening'
ROUTE = '#/video/' + ID


def study(browser, url):
    page, errors = setup(browser)
    page.set_default_timeout(90000)
    loads = set()
    page.on('request', lambda r: loads.add(Path(r.url.split('?')[0]).name) if '.mp3' in r.url else None)
    visit(page, url + ROUTE + '?tab=study&t=11.95&mode=split&split=33')
    assert page.locator('#study-shot').input_value() == '3'
    assert page.locator('#study-shot option').count() == 22
    assert page.locator('#study-mark option:not([value=""])').count() == 21
    assert page.evaluate("!p.subtitles.length && p.env.study.mode==='split' && p.env.study.split===.33")
    page.locator('#player-canvas').screenshot(path=OUT/'tank-split.png')
    assert loads == {'fault-line.mp3'}, loads
    assert '補強環' in page.inner_text('.study-lesson')
    page.click('[data-action="code"]')
    page.wait_for_selector('#study-line')
    assert 'function waterfall(' in page.inner_text('#study-line')
    page.click('#source-to-study')
    assert page.evaluate("p.currentTime===11.95 && p.env.study.mode==='split'")
    for shot in page.evaluate('p.chapters.map(({file,symbol})=>({file,symbol}))'):
        assert ('function '+shot['symbol']+'(') in (ROOT / shot['file']).read_text(encoding='utf8')
    for frame in (515,717,1328,1650,1651,2767):
        value = str(((frame*10000 + 59)//60)/10000).removesuffix('.0')
        page.select_option('#study-mark', value)
        assert page.evaluate('Math.floor(p.currentTime*60+1e-5)') == frame
    page.evaluate("""async () => {
        const original = p.audio.bgmMedia;
        const images = new Set();
        window.snap = () => document.querySelector('#player-canvas').toDataURL();
        for (const mode of ['film','board','split']) {
            document.querySelector('[data-choice="'+mode+'"]').click();
            if(p.env.study.mode!==mode) throw Error(mode);
            images.add(snap());
        }
        if(images.size!==3) throw Error('分鏡比對無變化');
        document.querySelector('[data-choice="film"]').click();
        for(const [key,t] of [['rain',2.0],['impact',27.5],['post',40.52]]) {
            p.seek(t);
            const primary = snap();
            const box = document.querySelector('[data-layer="'+key+'"]');
            box.click();
            if (snap() === primary) throw Error(key+' 關閉無效果');
            box.click();
            if (!box.checked) throw Error(key+' 未還原');
        }
        for (const track of ['foley','ambience','score']) {
            await p.study.listen(track);
            const a = p.audio;
            if (a.previewStem!==track || original===a.bgmMedia ||
                Math.abs(a.bgmMedia.duration-52)>.08 || a.isBgmOverridden()) throw Error(track);
        }
        await p.study.listen(null);
        if (p.audio.previewStem || p.audio.bgmMedia!==original) throw Error('未還原原曲');
        p.seek(19.45);
        document.querySelector('[data-choice="board"]').click();
        await p.play();
    }""")
    assert loads == {'fault-line.mp3','score.mp3','foley.mp3','ambience.mp3'}, loads
    for track in ['score','foley']:
        page.click(f'#study-stems [data-choice="{track}"]')
        page.wait_for_function("""name => p.audio.previewStem===name && p.audio.activeBgmSource &&
          ((p.audio.sfxGain.gain.value>.3)===(name==='foley'))""", arg=track)
    page.click('#tab-chapters')
    page.wait_for_function('!p.audio.previewStem && !p.env.study && p.audio.activeBgmSource && p.isPlaying')
    page.evaluate('p.pause()')
    assert not errors, errors
    page.close()
    print('劇院三種視圖、三層、三條分軌與播放中切換通過',flush=True)


def check_stills(shots):
    folder = ROOT / 'stills'
    markup = (folder / 'index.html').read_text(encoding='utf8')
    source, = (line for line in markup.splitlines() if line.startswith('const plates = '))
    records = json.loads(source.removeprefix('const plates = ').removesuffix(';'))
    frames = [n for n, _, _ in records]
    assert len(frames) == 30 and frames == sorted(set(frames))
    assert all(any(shot['start'] <= n / 60 < shot['end'] for n in frames) for shot in shots)
    for n, title, version in records:
        digest = hashlib.sha256()
        for part, size in [('frames', (3840, 2160)), ('thumb', (384, 216))]:
            asset = folder / part / f'{n:04}-{title}.webp'
            assert asset.resolve().is_relative_to(folder.resolve())
            digest.update(asset.read_bytes())
            with Image.open(asset, formats=['WEBP']) as im:
                assert im.size == size and im.mode == 'RGB', asset
                im.verify()
        assert digest.hexdigest()[:12] == version, title
    print('30 張 4K 原圖、縮圖及版號通過，涵蓋全部 22 鏡', flush=True)


def check_files():
    info = json.loads((ROOT / 'meta.json').read_text(encoding='utf-8'))
    movies = info['screening']
    assert not info['hasVoiceover'] and not movies.get('captions')
    assert json.loads((ROOT / 'subtitles.json').read_text(encoding='utf-8')) == []
    shots = chapters(ID)
    assert len(shots)==22
    check_stills(shots)
    assert webvtt(shots, 52, 'title') == (ROOT / movies['chapters']).read_text(encoding='utf-8')
    tracks = set()
    for entry, height in [(movies,720), (movies['hd'],1080)]:
        path = ROOT / entry['src']
        assert entry['height'] == height and entry['fps'] == 60
        with path.open('rb') as f:
            assert b'moov' in f.read(65536)
        probe = json.loads(subprocess.check_output([
            'ffprobe','-v','error','-show_streams','-of','json',path]))['streams']
        assert [v['codec_type'] for v in probe]==['video','audio']
        video, audio = probe
        assert all(video[tag]=='bt709' for tag in ['color_space','color_transfer','color_primaries'])
        assert video['pix_fmt']=='yuv420p' and video['color_range']=='tv'
        assert video['level'] <= (42 if height==1080 else 41)
        assert audio['sample_rate']=='48000' and audio['channels']==2
        inspect(path, info, height/1080)
        tracks.add(stream_hash(path, audio_only=True))
    assert len(tracks)==1, '切換畫質後音軌改變'
    print('兩種畫質的完整解碼、色彩、AAC 封包與空字幕通過', flush=True)


def gallery(page, mobile):
    # 正片只在觀眾點選後載入圖錄。相同切口、兩格漫畫來回對照。
    assert page.locator('#screening-stills').is_visible()
    with page.context.expect_page() as opening:
        page.click('#screening-stills')
    album = opening.value
    errors = []
    album.on('pageerror', lambda e: errors.append(str(e)))
    album.wait_for_load_state('domcontentloaded')

    def check(frame):
        album.wait_for_function("""frame=>{
          const img=document.querySelector('#main');
          return img && img.complete && img.naturalWidth===3840 && img.naturalHeight===2160 &&
            document.querySelector('#viewer').getAttribute('aria-busy')==='false' &&
            document.querySelector('#clock').textContent.endsWith('F'+('0000'+frame).slice(-4));
        }""", arg=frame)
        assert album.evaluate("""() => {
          const items=[...document.querySelectorAll('#strip button')];
          return items.length===30 && items.every(b=>Math.abs(b.offsetHeight-b.offsetWidth*9/16)<2)
            && items.filter(b=>b.getAttribute('aria-current')==='true').length===1
            && document.documentElement.scrollWidth<=innerWidth+1;
        }""")
        assert not album.inner_text('#alert')

    check(717)
    assert album.locator('#play').get_attribute('href').endswith('watch=1&t=11.95')
    assert album.locator('#study').get_attribute('href').endswith('tab=study&t=11.95')
    assert '中空鋼筒' in album.locator('#download').get_attribute('download')
    if not mobile:
        with album.expect_download() as saving:
            album.click('#download')
        image = saving.value
        assert image.suggested_filename == '錯層-0717-中空鋼筒.webp'
        assert image.path().read_bytes() == (ROOT/'stills/frames/0717-中空鋼筒.webp').read_bytes()
    album.click('#pair')
    check(585)
    album.click('#pair')
    check(717)
    album.click('#zoom')
    assert album.evaluate("document.querySelector('#main').width>document.querySelector('#viewer').clientWidth")
    album.keyboard.press('Escape')
    if mobile:
        album.set_viewport_size({'width':844,'height':390})
    album.click('[title="錯層・黑"]')
    check(1650)
    album.click('#pair')
    check(1651)
    assert album.locator('#study').get_attribute('href').endswith('t=27.5167')
    album.keyboard.press('End')
    check(3091)
    album.keyboard.press('ArrowRight')
    check(75)
    if mobile:
        album.set_viewport_size({'width':390,'height':844})
    album.click('[title="中空鋼筒"]')
    check(717)
    album.click('#play')
    ready(album, 720 if mobile else 1080, 11.95)
    assert album.input_value('#screening-scene')=='3'
    assert not errors, errors
    album.close()
    assert page.evaluate("film.paused && Math.abs(film.currentTime-11.95)<.003")


def ready(page, height, t):
    page.wait_for_function("""([h,t]) => {
        const v=document.querySelector('#screening-video');
        return v && v.videoHeight===h && !v.seeking && !v.error && v.readyState>=2
            && Math.abs(v.currentTime-t)<.003 && document.querySelectorAll('#screening-scene option').length===22;
    }""", arg=[height,t], timeout=90000)
    page.evaluate("window.film=document.getElementById('screening-video'); void 0")
    assert not page.is_visible('#screening-cc') and not page.is_visible('#screening-subs')
    assert page.evaluate("""film.playsInline && Math.abs(film.duration-52)<.01 &&
        film.textTracks.length===1 && film.textTracks[0].kind==='chapters' &&
        film.textTracks[0].mode==='hidden' && !window.__CODEREEL_APP__.player.audio""")
    assert page.input_value('#screening-quality')==f'{height}p60'
    assert f'{height}p60.mp4' in page.get_attribute('#screening-save','download')


def entry(browser, url):
    """從手機片庫點進來時，應看見實際封面，且不用額外下載本片的 3D 程式。"""
    page, errors = setup(browser, mobile=True)
    page.set_default_timeout(60000)
    loads = []
    page.on('request', lambda r: loads.append(r.url) if f'/videos/{ID}/' in r.url else None)
    page.goto(url+'#/', wait_until='domcontentloaded')
    card = page.locator(f'.video-card[data-video-id="{ID}"]')
    card.scroll_into_view_if_needed()
    page.wait_for_function("""id=>{
        const c=document.querySelector('[data-video-id="'+id+'"] canvas');
        return c && c.width===560 && c.height===315 && c.getContext('2d').getImageData(280,88,1,1).data[3]===255;
    }""", arg=ID)
    card.screenshot(path=OUT/'gallery-card.png')
    assert card.locator('.card-screening').get_attribute('href') == ROUTE+'?watch=1'
    card.locator('.card-screening').tap()
    ready(page, 720, 0)
    assert page.evaluate("""film.paused && !film.muted && film.controls &&
        film.poster.includes('/media/poster.webp?') && document.documentElement.scrollWidth<=innerWidth+1""")
    assert not any('/video.js' in req or '.mp3' in req for req in loads), loads
    page.screenshot(path=OUT/'entry.png')
    assert not errors, errors
    page.close()
    print('觸控片庫、靜態封面與片頭直達通過', flush=True)


def full_playback(page, height):
    page.select_option('#screening-scene','0')
    ready(page, height, 0)
    page.evaluate("""async () => {
        const ch = film.textTracks[0];
        const seen = new Set([0]);
        const collect = () => {
            for (const cue of ch.activeCues || []) seen.add(cue.startTime);
        };
        ch.addEventListener('cuechange',collect);
        // 瀏覽器累計值還包含跳轉至水塔、返回片頭的幾格。先記下起算點。
        window.test = {seen,stalls:0,before:film.getVideoPlaybackQuality()};
        await film.play();
        test.started = performance.now();
        film.addEventListener('waiting', () => test.stalls++);
        film.addEventListener('ended',() => {
            test.elapsed=(performance.now()-test.started)/1000;
            ch.removeEventListener('cuechange', collect);
        }, {once:true});
    }""")
    page.wait_for_function('film.error || test.elapsed',timeout=150000)
    result = page.evaluate("""() => {
        const q=film.getVideoPlaybackQuality();
        return [film.ended, test.seen.size, test.elapsed, q.totalVideoFrames-test.before.totalVideoFrames,
            q.droppedVideoFrames-test.before.droppedVideoFrames, test.stalls];
    }""")
    ended, count, seconds, frames, dropped, stalls = result
    print(f'{height}p60 實播 {seconds:.2f} 秒，依序 {count} 鏡，'
          f'開始播放後另計 {frames} 格，掉格 {dropped}、等候 {stalls} 次。', flush=True)
    assert ended and count==22 and 51<seconds<60, result


def player(browser, url, mobile, ranges, full):
    page, errors = setup(browser, mobile=mobile)
    page.set_default_timeout(75000)
    fetches, codes = [], []
    page.on('request', lambda r: fetches.append(r.url))
    page.on('response', lambda r: codes.append(r.status) if '.mp4?' in r.url else None)
    height, other = (720,1080) if mobile else (1080,720)
    page.goto(url+ROUTE+'?watch=1&t=11.95', wait_until='domcontentloaded')
    ready(page, height, 11.95)
    assert 206 in codes if ranges else 200 in codes, codes
    assert page.evaluate("film.src.startsWith('blob:')") != ranges
    assert not any('/vendor/three/' in x or '.mp3' in x or f'/{ID}/video.js' in x for x in fetches)
    assert page.locator('#screening-scene').input_value()=='3'
    assert page.evaluate('document.documentElement.scrollWidth <= innerWidth+1')
    page.keyboard.press('c')
    assert not page.evaluate("Array.from(film.textTracks).some(t=>t.mode==='showing')")
    if ranges:
        if not mobile:
            page.click('#screening-share')
            assert page.evaluate('navigator.clipboard.readText()') == url+ROUTE+'?watch=1&t=11.95'
        page.screenshot(path=OUT/f'watch-{height}.png')
        assert not any('/stills/' in r for r in fetches)
        gallery(page, mobile)
        if mobile:
            page.set_viewport_size({'width':844,'height':390})
            ready(page, height, 11.95)
            assert page.evaluate('document.documentElement.scrollWidth <= innerWidth+1')
            page.screenshot(path=OUT/'watch-landscape.png')
            page.set_viewport_size({'width':390,'height':844})
    # 先在預設尺寸實播一次，再切換畫質，避免把切換操作計入整片掉格數。
    if full:
        full_playback(page, height)
    for i, t in [(0,0),(7,19.25),(14,38),(19,44),(21,48),(3,8.25)]:
        page.select_option('#screening-scene', str(i))
        ready(page, height, t)
    page.evaluate("film.currentTime=11.95; film.volume=.4; film.muted=true; film.playbackRate=1.5")
    ready(page, height, 11.95)
    page.select_option('#screening-quality',f'{other}p60')
    ready(page, other, 11.95)
    assert page.evaluate('film.muted && film.volume===.4 && film.playbackRate===1.5')
    assert page.get_attribute('#screening-study','href').endswith('tab=study&t=11.95')
    if not mobile and ranges:
        page.click('#screening-study')
        page.wait_for_function("""window.__CODEREEL_APP__.player.ready &&
            window.__CODEREEL_APP__.player.study?.shot?.index===3""")
        assert page.evaluate('Math.abs(window.__CODEREEL_APP__.player.currentTime-11.95)<.003')
    assert not errors, errors
    page.close()
    print(f'預設 {height}p、HTTP {206 if ranges else 200}、無字幕、換畫質與跳鏡通過',flush=True)


def run():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--gl-egl', action='store_true')
    parser.add_argument('--full', action='store_true')
    parser.add_argument('--study-only', action='store_true')
    args = parser.parse_args()
    OUT.mkdir(parents=True, exist_ok=True)
    validate_manifest_and_files(ID, validate_bgm_library())
    if not args.study_only:
        check_files()
    flags = ['--use-gl=angle', '--use-angle=gl-egl', '--ignore-gpu-blocklist'] if args.gl_egl else []
    with sync_playwright() as p:
        browser = p.chromium.launch(executable_path=CHROME_PATH, args=flags)
        with site(True) as url:
            study(browser, url)
            if not args.study_only:
                entry(browser, url)
                for mobile in [False, True]:
                    player(browser, url, mobile, True, args.full)
        if not args.study_only:
            with site(False) as url:
                player(browser, url, True, False, False)
        browser.close()


if __name__ == '__main__':
    run()
