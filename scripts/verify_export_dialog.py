"""從劇院操作匯出面板，含選段、續算、取消、行動版和選用的實景高解析度檢查。"""
import argparse
from pathlib import Path
from tempfile import TemporaryDirectory

from benchmark import inspect_clip
from verify import CHROME_PATH, REPO_ROOT, sync_playwright
from verify_screening import site
from verify_study import setup, visit


def check_widths(page, out):
    for w, h in [(320, 568), (390, 844), (568, 320), (844, 390), (1024, 768), (1320, 880)]:
        page.set_viewport_size(dict(width=w, height=h))
        assert page.evaluate("""() => {
            const dlg=document.querySelector('#export-modal');
            const ok=el=>el.scrollWidth<=el.clientWidth+1;
            const rect=dlg.querySelector('#export-start-btn').getBoundingClientRect();
            const close=dlg.querySelector('#close-export-modal-btn').getBoundingClientRect();
            return [...dlg.querySelectorAll('.modal-card,.export-scroll,.export-layout,.export-controls,.modal-actions')]
              .every(ok) && rect.bottom<=innerHeight && rect.right<=innerWidth && close.y>=0;
        }"""), (w,h)
        if w in (320,390,844,1320):
            page.screenshot(path=out/f'panel-{w}.png')


def cloud(browser, base, out, full):
    page, errors = setup(browser)
    page.set_default_timeout(240000)
    visit(page, base + '#/video/010-cloud-city?t=16.083333333333332')
    page.click('#open-export-btn')
    select = page.select_option
    grid = '#export-grid-select'
    scale = '#export-scale-select'
    download = page.locator('#export-start-btn')
    assert page.input_value('#export-quality-select') == 'high'
    assert not page.is_checked('#export-compat-check')
    page.check('#export-compat-check')
    assert '軟體編碼' in page.inner_text('#export-format-hint')
    assert page.input_value(grid) == '1'
    assert page.inner_text('#export-frame-count').endswith('3,240 格')
    for n in [2,3,4]:
        select(grid, str(n))
        assert page.inner_text('#export-render-size') == f'{1920*n} × {1080*n}'
    select(scale, '2')
    assert download.is_disabled() and '上限' in page.inner_text('#export-format-hint')
    assert page.locator(grid+' option[value="3"]').evaluate("el=>el.disabled")
    select(grid, '2')
    assert download.is_enabled() and '7680 × 4320' == page.inner_text('#export-render-size')
    select(scale, str(1440/1080))
    assert not page.locator(grid+' option[value="3"]').evaluate("el=>el.disabled")
    assert page.locator(grid+' option[value="4"]').evaluate("el=>el.disabled")
    page.click('#export-range-here')
    assert abs(float(page.input_value('#export-start')) - 16.083333)<1e-5
    assert page.inner_text('#export-frame-count') == '5 秒 · 300 格'
    page.fill('#export-end', '10')
    assert download.is_disabled()
    page.click('#export-range-all')
    page.click('#export-reset')
    assert not page.is_checked('#export-compat-check')
    select(grid, '4')
    select('#export-audio-rate-select','320')
    select('#export-bitrate-select','35')
    page.uncheck('#export-subtitles-check')
    page.check('#export-resume-check')
    check_widths(page, out)
    page.locator('#export-modal .modal-card').screenshot(path=out/'settings.png')
    print('實景面板 2×2、3×3、4×4，解析度上限、無效選段、重設及六種視窗通過',flush=True)
    if full:
        # 攔下瀏覽器分配的紋理尺寸，確認選項實際到達 Three.js 主場景。
        page.evaluate("""() => {
            const proto = WebGL2RenderingContext.prototype, original = proto.texStorage2D;
            window.sizes = [];
            proto.texStorage2D=function(target,levels,format,w,h) {
                if(w>=1920) sizes.push([w,h]);
                return original.apply(this,arguments);
            };
        }""")
        for i, (height, n) in enumerate(((1080,4), (1080,3), (1080,2), (1440,3), (2160,2))):
            if i:
                page.click('#open-export-btn')
            page.fill('#export-start','16')
            page.fill('#export-end','16.05')
            page.uncheck('#export-subtitles-check')
            select('#export-audio-rate-select','320')
            select('#export-bitrate-select','80' if height == 2160 else '35')
            page.check('#export-resume-check')
            select(grid,str(n))
            factor = height / 1080
            width = round(1920 * factor)
            select(scale, '1' if factor == 1 else '2' if factor == 2 else str(factor))
            page.evaluate('sizes.length=0')
            page.locator('#export-modal .modal-card').screenshot(path=out/f'range-{height}-{n}.png')
            with page.expect_download(timeout=600000) as event:
                download.click()
                page.wait_for_function("""() => {
                    if (document.querySelector('#export-modal').classList.contains('hidden')) return true;
                    const msg=document.getElementById('export-status-text').textContent;
                    if(msg.includes('失敗')) throw new Error(msg);
                }""", timeout=600000)
            target=out/f'cloud-{height}-{n}.mp4'
            event.value.save_as(target)
            data = dict(duration=.05,scale=factor,bytes=target.stat().st_size,frameBased=True)
            inspect_clip(target,data,dict(width=1920,height=1080,fps=60))
            sizes = page.evaluate('sizes')
            assert [width*n,height*n] in sizes, sizes
            assert data['frames']==3 and data['sampleRate']==48000 and not errors, (data,errors)
            print(f'實景下載 {height}p60 ×{n}，主場景 {width*n} × {height*n}，{data}',flush=True)
    assert not errors, errors
    page.close()


def controls(browser, base, out):
    page, errors = setup(browser)
    page.set_default_timeout(40000)
    page.add_init_script("localStorage.setItem('codereel:theme','light')")
    url = base + '#/video/001-quantum-superposition?t=3'
    visit(page, url)
    page.evaluate("p.audio.setVolume('bgm', 0.12)")
    page.click('#open-export-btn')
    assert page.is_disabled('#export-grid-select')
    assert page.input_value('#export-quality-select') == 'standard'
    pref = "localStorage.getItem('codereel:export-compat:001-quantum-superposition')"
    assert not page.evaluate(pref)
    page.click('#export-range-here')
    assert page.input_value('#export-start') == '3'
    assert page.input_value('#export-end') == '8'
    assert page.input_value('#export-quality-select') == 'high'
    page.select_option('#export-bitrate-select', 'custom')
    page.fill('#export-custom-mbps', '300')
    assert page.is_disabled('#export-start-btn')
    page.fill('#export-custom-mbps', '7.5')
    assert '7.5 Mbps' in page.inner_text('#export-format-hint')
    page.uncheck('#export-audio-check')
    assert page.is_disabled('#export-audio-rate-select')
    page.check('#export-audio-check')
    page.select_option('#export-scale-select', '0.667')
    page.select_option('#export-fps-select', '24')
    page.select_option('#export-audio-rate-select', '192')
    page.click('#export-test-btn')
    page.wait_for_selector('.export-result')
    assert 'fps' in page.inner_text('#export-results')
    page.wait_for_function("!document.getElementById('export-start-btn').disabled")
    page.check('#export-compat-check')
    assert not page.locator('.export-result').count()
    page.locator('#export-modal .modal-card').screenshot(path=out/'light.png')
    assert page.evaluate('p.currentTime === 3 && !p.isPlaying')
    page.check('#export-resume-check')
    page.fill('#export-end','5.5')
    # 完成第一個兩秒區段時按停止。使用與下載相同的進度回報和公開操作。
    page.evaluate("""() => {
      const progress=document.getElementById('export-pct-text');
      new MutationObserver((_,observer)=>{
        if(progress.textContent==='80%') {
          observer.disconnect();
          document.getElementById('export-cancel-btn').click();
        }
      }).observe(progress,{childList:true});
    }""")
    page.click('#export-start-btn')
    page.wait_for_function("document.getElementById('export-start-btn').textContent.includes('繼續')")
    assert '48 / 60' in page.inner_text('#export-cache-note')
    assert not page.evaluate(pref)
    page.reload()
    page.wait_for_function('window.__CODEREEL_PLAYER__ && window.__CODEREEL_APP__.player.ready')
    page.click('#open-export-btn')
    page.wait_for_function("document.getElementById('export-start-btn').textContent.includes('繼續')")
    assert '配樂或音量已變更' in page.inner_text('#export-cache-note')
    assert page.input_value('#export-start')=='3' and page.input_value('#export-end')=='5.5'
    assert page.input_value('#export-fps-select')=='24' and page.input_value('#export-custom-mbps')=='7.5'
    assert page.is_checked('#export-compat-check')
    page.uncheck('#export-compat-check')
    page.wait_for_function("document.getElementById('export-cache-note').textContent.includes('其他設定')")
    assert '開始' in page.inner_text('#export-start-btn')
    page.check('#export-compat-check')
    page.wait_for_function("document.getElementById('export-start-btn').textContent.includes('繼續')")
    with page.expect_download() as download:
        page.click('#export-start-btn')
    page.wait_for_selector('#export-modal', state='hidden')
    assert download.value.suggested_filename.endswith('-compat.mp4')
    assert page.evaluate(f'JSON.parse({pref}).enabled')
    film=out/'resume.mp4'
    download.value.save_as(film)
    stats=dict(duration=2.5,scale=.667,bytes=film.stat().st_size,frameBased=True)
    inspect_clip(film,stats,dict(width=1920,height=1080,fps=24))
    assert stats['frames']==60 and stats['sampleRate']==48000
    assert not page.locator('#export-modal-body > *').count()
    page.click('#open-export-btn')
    page.wait_for_function("document.getElementById('export-start-btn').textContent.includes('重新封裝')")
    page.once('dialog', lambda d: d.accept())
    page.click('#export-clear-cache')
    page.wait_for_function("document.getElementById('export-start-btn').textContent.includes('開始')")
    assert page.evaluate("""async()=>!(await (await import('/engine/export-cache.js')).listExportCheckpoints()).length""")
    # 清除影像暫存不改變本機的畫格傳送偏好，且下次手動關閉後也會記住。
    page.reload()
    page.wait_for_function('window.__CODEREEL_PLAYER__ && window.__CODEREEL_APP__.player.ready')
    page.click('#open-export-btn')
    assert page.is_checked('#export-compat-check') and not page.is_checked('#export-resume-check')
    assert page.input_value('#export-quality-select') == 'high'
    page.fill('#export-end', '0.05')
    page.uncheck('#export-compat-check')
    with page.expect_download() as normal:
        page.click('#export-start-btn')
    page.wait_for_selector('#export-modal', state='hidden')
    assert not normal.value.suggested_filename.endswith('-compat.mp4')
    assert not page.evaluate(f'JSON.parse({pref}).enabled')
    page.click('#open-export-btn')
    assert not page.is_checked('#export-compat-check')
    print('相容模式只記住本機本片已送出的逐格下載，停算、試算或清除影格不改變偏好', flush=True)
    page.evaluate("location.hash = '#/'")
    page.wait_for_selector('#export-modal', state='hidden')
    assert not page.locator('#export-modal-body > *').count()
    assert not errors, errors
    print('亮色面板、試算、選段、位元率、音軌、相容模式、停止及重新載入續算 48 → 60 格通過', flush=True)
    page.close()
    page, errors = setup(browser)
    page.add_init_script("Object.defineProperty(window, 'VideoEncoder', {value:undefined})")
    visit(page, url)
    page.click('#open-export-btn')
    for selector in ('#export-fps-select','#export-grid-select','#export-start','#export-range-here',
                     '#export-audio-rate-select','#export-bitrate-select','#export-resume-check','#export-compat-check'):
        assert page.is_disabled(selector), selector
    assert page.is_enabled('#export-start-btn')
    page.keyboard.press('Escape')
    assert not page.is_visible('#export-modal') and not errors, errors
    print('無 WebCodecs 時維持一般全片錄製，停用逐格選項', flush=True)
    page.close()


def main():
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--gl-egl', action='store_true')
    parser.add_argument('--full', action='store_true',help='另以雲山巨城五種尺寸與倍率組合各算三格並解碼')
    args=parser.parse_args()
    renders=REPO_ROOT/'renders'
    renders.mkdir(exist_ok=True)
    flags=['--use-gl=angle','--use-angle=gl-egl','--ignore-gpu-blocklist'] if args.gl_egl else []
    with site(True) as base, sync_playwright() as pw, TemporaryDirectory(dir=renders) as tmp:
        browser=pw.chromium.launch(executable_path=CHROME_PATH,args=flags)
        controls(browser,base,Path(tmp))
        cloud(browser,base,Path(tmp),args.full)
        browser.close()


if __name__=='__main__':
    main()
