"""《雲山巨城》幕後回歸。實際開劇院比較六種視圖、九層、聲音與十個時間點。"""
import argparse
import base64
import json
from pathlib import Path

from verify import CHROME_PATH, REPO_ROOT, start_temp_server, sync_playwright
from verify_study import setup, visit, METRICS

OUT = REPO_ROOT / 'renders' / 'cloud-study'


def grab(page, name):
    data = page.evaluate("snapshot().split(',')[1]")
    (OUT / f'{name}.png').write_bytes(base64.b64decode(data))


def desktop(browser, url):
    page, errors = setup(browser)
    page.set_default_timeout(90000)
    loaded = []
    page.on("request", lambda req: loaded.append(Path(req.url).name) if '.mp3' in req.url else None)
    visit(page, url + "?tab=study&t=27.85&mode=camera")
    assert page.input_value('#study-shot') == '6'
    assert 'F1671' in page.inner_text('.study-frame')
    # 逐字比對這一格對應的聲音字幕，改編時不用在兩處同步維護字幕。
    cues = json.loads((REPO_ROOT/'videos/010-cloud-city/subtitles.json').read_text())
    expected, = [c['text'].replace('**','') for c in cues if c['start'] <= 27.85 < c['end']]
    assert page.is_visible('.study-caption')
    assert page.inner_text('.study-caption') == expected, page.inner_text('.study-caption')
    assert '航跡' in page.inner_text('.study-hint')
    assert loaded == ['cloud-city.mp3'], loaded
    page.evaluate("""() => {
      window.snapshot=()=>document.querySelector('#player-canvas').toDataURL();
      window.choose=id=>document.querySelector('[data-choice="'+id+'"]').click();
      window.slide=k=>{
        const slider=document.querySelector('#study-slider');
        slider.value=k;
        slider.dispatchEvent(new Event('input'));
      };
    }""")
    page.click('[data-action="code"]')
    page.wait_for_selector('#study-line')
    assert 'function arch(' in page.inner_text('#study-line')
    page.click('#source-to-study')
    assert page.evaluate("p.env.study.mode==='camera' && p.currentTime===27.85")
    page.select_option('#subtitle-mode-select', 'off')
    assert not page.is_visible('.study-caption')
    page.select_option('#study-mark','40.75')
    page.evaluate("""() => {
      const first=snapshot();
      slide(104);
      if(first===snapshot())throw Error('觀察角沒變');
      slide(-52);
      if(first!==snapshot())throw Error('機位圖沒有還原');
      const ref=p.videoModule.chapters;
      if(ref.length!==10)throw Error('章節數');
    }""")
    for mode in ['camera', 'film', 'clay', 'wire', 'board', 'split']:
        page.evaluate('id=>choose(id)',mode)
        assert page.evaluate('p.env.study.mode') == mode
        grab(page,mode)
        if mode == 'film':
            page.evaluate("window.firstFilm=snapshot();void 0")
        if mode == 'split':
            assert page.evaluate("()=>{const a=snapshot();slide(27);return a!==snapshot()}")
    assert len({(OUT / (s+'.png')).read_bytes() for s in ('camera','film','clay','wire','board','split')})==6
    page.click('#tab-chapters')
    assert page.evaluate('!p.env.study && snapshot()===window.firstFilm')
    page.click('#tab-study')
    page.click('[data-action="reset"]')
    assert page.evaluate('snapshot()===window.firstFilm')
    print('航跡與取景框、聲音字幕、原始碼往返、六種視圖、左右比對和還原通過',flush=True)
    page.evaluate("""async () => {
      for(const [i,ch] of p.videoModule.chapters.entries()){
        p.seek(.5*(ch.start+ch.end));
        if(p.study.shot.index!==i)throw Error(ch.title);
        const source=await fetch(p.env.baseUrl+'/'+ch.file).then(res=>res.text());
        if(!source.includes('function '+ch.symbol+'('))throw Error(ch.file+' '+ch.symbol);
      }
      p.seek(40.75);
      if(snapshot()!==window.firstFilm)throw Error('倒拖後成片不一致');
      for(const [key,time] of Object.entries({ships:40.75,grove:4.23,water:9.6,birds:6.85,
          wheels:13.24,glass:13.24,shadows:37.88,town:16.1,mist:50.1})){
        p.seek(time);
        const original=snapshot();
        const input=document.querySelector('[data-layer="'+key+'"]');
        input.click();
        if(snapshot()===original)throw Error('關閉失敗 '+key);
        input.click();
        if(snapshot()!==original)throw Error('還原失敗 '+key);
      }
    }""")
    print('十個章節、程式位置、倒拖與九個圖層的逐像素比對通過',flush=True)
    page.evaluate("""async () => {
      choose('board');
      p.seek(18);
      const original=p.audio.bgmMedia;
      await p.play();
      for(const id of ['score','ambience','foley']){
        await p.study.listen(id);
        if(p.audio.previewStem!==id||!p.audio.activeBgmSource||p.audio.isBgmOverridden())throw Error(id);
      }
      await p.study.listen(null);
      if(p.audio.previewStem||p.audio.bgmMedia!==original||original.duration<53.99)throw Error('混音');
    }""")
    page.wait_for_function("p.currentTime>18.25 && p.isPlaying")
    page.evaluate('p.pause()')
    assert sorted(loaded)==sorted(['cloud-city.mp3','ambience.mp3','foley.mp3','score.mp3']), loaded
    print('分軌按需載入、播放中切換及混音還原通過',flush=True)
    assert not errors, errors
    page.close()


def touch(browser, url):
    page, errors=setup(browser, True)
    page.set_default_timeout(90000)
    visit(page, url+'?tab=study&mode=split&split=28&hide=ships&t=41.3&stem=ambience')
    page.wait_for_function("p.audio.previewStem==='ambience'")
    assert page.evaluate('p.env.study.split===.28 && p.env.study.hidden.ships && p.currentTime===41.3')
    for w,h in [(320,568),(390,844),(844,390)]:
        page.set_viewport_size(dict(width=w,height=h))
        page.evaluate('new Promise(cb=>requestAnimationFrame(()=>requestAnimationFrame(cb)))')
        stats=page.evaluate(METRICS)
        assert stats['page']==w and stats['bars']<4 and stats['ratio']<1 and stats['timeFits'],stats
        for mode in ['camera','split']:
            page.tap(f'[data-choice="{mode}"]')
            assert page.evaluate('p.env.study.mode')==mode
            assert page.evaluate("""() => {
                const body=document.querySelector('#inspector-body');
                return body.scrollWidth<=body.clientWidth+1;
            }""")
    page.tap('#tab-chapters')
    assert page.evaluate('!p.env.study && !p.audio.previewStem')
    assert not errors,errors
    page.close()
    print('深連結、320／390／844 觸控模擬及離開幕後通過',flush=True)


if __name__=='__main__':
    arg=argparse.ArgumentParser(description=__doc__)
    arg.add_argument('--gl-egl',action='store_true')
    arg.add_argument('--touch-only',action='store_true')
    opts=arg.parse_args()
    graphics=['--use-gl=angle','--use-angle=gl-egl','--ignore-gpu-blocklist'] if opts.gl_egl else []
    OUT.mkdir(parents=True,exist_ok=True)
    server,port=start_temp_server(REPO_ROOT)
    try:
        with sync_playwright() as driver:
            browser=driver.chromium.launch(executable_path=CHROME_PATH,args=graphics)
            url=f'http://127.0.0.1:{port}/index.html#/video/010-cloud-city'
            if not opts.touch_only:
                desktop(browser,url)
            touch(browser,url)
            browser.close()
    finally:
        server.shutdown()
        server.server_close()
