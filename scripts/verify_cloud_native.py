"""核對劇院的原生幾何、切換時的時間與深連結。須能執行 WebGL 2。"""
import argparse
import base64
from urllib.parse import parse_qs, urlsplit

from verify import CHROME_PATH, REPO_ROOT, sync_playwright
from verify_study import setup, visit
from verify_screening import site

OUT = REPO_ROOT / 'renders' / 'cloud-native'


def save(page, name):
    data = page.evaluate("document.getElementById('player-canvas').toDataURL().split(',')[1]")
    (OUT / f'{name}.png').write_bytes(base64.b64decode(data))


def select_mode(page, mode):
    page.select_option('#preview-mode', mode)
    page.wait_for_function("!document.querySelector('#preview-mode').disabled")
    assert page.input_value('#preview-mode') == mode
    assert page.evaluate("p.previewMode") == mode


def details(page):
    return page.evaluate("""() => {
      const scene=p.renderState.layer.scene;
      return ['貨廂報信','船艉接旗'].map(id=>scene.getObjectByName(id)?.geometry.attributes.position.count||0);
    }""")


def test(browser, url):
    page, errors = setup(browser)
    page.set_default_timeout(160000)
    visit(page, url + '?tab=study&t=33.0833&hide=glass')
    assert page.evaluate("p.meta.rebuildPreviewOnQualityChange")
    assert details(page) == [0, 0]
    page.select_option('#subtitle-mode-select', 'off')
    page.evaluate("""() => {
      window.music=p.audio;
      window.settings=p.env.study;
      window.base=p.env.signal;
    }""")
    save(page, 'auto')
    select_mode(page, 'lite')
    assert page.evaluate("base===p.env.signal && p.env.target.layerWidth<=480")
    select_mode(page, 'high')
    counts = details(page)
    assert min(counts) > 100, counts
    assert page.evaluate("""base.aborted && music===p.audio && settings===p.env.study &&
      p.currentTime===33.0833 && p.env.target.layerWidth===1920 && p.env.target.layerHeight===1080 &&
      p.env.study.hidden.glass && !p.isPlaying && p.subtitleMode==='off'""")
    save(page, 'lift')
    # 同一批頂點隨動作改變，倒拖能逐值還原。
    page.evaluate("""() => {
      const stage=p.renderState;
      for(const [id,t,drift] of [['貨廂報信',33.0833,.05],['船艉接旗',42.3,.05],['雙桅魚骨帆',25.433,.004]]){
        const pos=stage.layer.scene.getObjectByName(id).geometry.attributes.position.array;
        stage.advance(t);
        const before=pos.slice();
        stage.advance(t+.5);
        const delta=pos.reduce((high,v,i)=>Math.max(high,Math.abs(v-before[i])),0);
        if(!(delta>drift))throw Error(id+' 的頂點沒動');
        stage.advance(t);
        if(!pos.every((v,i)=>v===before[i]))throw Error(id+' 無法還原');
      }
      for(let i=1;i<8;i+=2){
        const puff=stage.water.all.getObjectByName('河船排汽 '+i);
        const hull=stage.light.moving.getObjectByName('河船 '+i);
        if(!puff||!hull.position.equals(puff.position)||!hull.quaternion.equals(puff.quaternion)||
           !hull.scale.equals(puff.scale))throw Error('駁船排汽沒有跟上船身');
      }
      p.seek(42.3);
    }""")
    save(page, 'deck')
    link = page.evaluate('p.study.link()')
    assert parse_qs(urlsplit(link).fragment.partition('?')[2]) == dict(t=['42.3'], tab=['study'], quality=['high'], hide=['glass']), link
    print('升降架和飛艇原生旗手頂點', counts, '旗面與魚骨帆逐值倒拖及駁船排汽定位通過', flush=True)
    page.evaluate('window.nativeSignal = p.env.signal;void 0')
    select_mode(page, 'lite')
    assert details(page) == [0, 0]
    assert page.evaluate("""nativeSignal.aborted && p.currentTime===42.3 &&
      music===p.audio && p.env.study===settings && !p.study.link().includes('quality=high')""")
    # 測試模型失敗、重試和切頁。保留原場景，並在退出時取消仍未完成的 setup。
    page.evaluate("""async () => {
      const original=p.videoModule, session=p.renderSession;
      const select=document.querySelector('#preview-mode');
      const change=async()=>{
        select.value='high';
        await p.changePreviewMode(select);
      };
      p.videoModule={setup(){throw Error('重試測試')}};
      await change();
      if(select.disabled || select.value!=='lite'||session!==p.renderSession||session.env.signal.aborted)
        throw Error('未還原為輕量預覽');
      p.videoModule={setup(env){window.pending=env.signal;return new Promise(()=>{})}};
      const waiting=change();
      if(!select.disabled)throw Error('重載時應暫停選單');
      p.destroy();
      await waiting;
      if(!pending.aborted||!session.env.signal.aborted||p.renderSession)throw Error('離場後沒有釋放');
      p.videoModule=original;
    }""")
    assert not errors, errors
    page.close()
    page, errors = setup(browser)
    page.set_default_timeout(160000)
    visit(page, link)
    assert details(page) == counts
    assert page.input_value('#preview-mode') == 'high'
    assert page.evaluate("p.env.study.hidden.glass && p.currentTime===42.3 && p.env.target.layerWidth===1920")
    page.select_option('#subtitle-mode-select', 'off')
    save(page, 'deep')
    assert (OUT / 'deep.png').read_bytes() == (OUT / 'deck.png').read_bytes()
    # 播放中切換，在機位圖確認重建期間的時鐘和分層狀態。
    page.click('[data-choice="camera"]')
    page.evaluate("""async () => {
      window.music=p.audio;
      await p.play();
      const select=document.querySelector('#preview-mode');
      select.value='auto';
      const loading=p.changePreviewMode(select);
      const t=p.currentTime;
      if(p.isPlaying||!select.disabled)throw Error('沒有暫停計時');
      await loading;
      if(!p.isPlaying||p.currentTime!==t||p.audio!==music||p.env.study.mode!=='camera'||!p.env.study.hidden.glass)
        throw Error('播放狀態或機位圖有變化');
      p.pause();
    }""")
    assert not errors, errors
    page.close()
    print('升降畫質、失敗復原、離場取消、深連結逐像素一致及換模後續播通過', flush=True)


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--gl-egl', action='store_true')
    opts = parser.parse_args()
    graphics = ['--use-gl=angle', '--use-angle=gl-egl', '--ignore-gpu-blocklist'] if opts.gl_egl else []
    OUT.mkdir(parents=True, exist_ok=True)
    with site(True) as base, sync_playwright() as pw:
        browser = pw.chromium.launch(executable_path=CHROME_PATH, args=graphics)
        test(browser, base + '#/video/010-cloud-city')
        browser.close()
