"""用 Chromium 與 Python websockets 驗證實際分頁切換、起播競態與播放時鐘。"""

import json
import shutil
import subprocess
import time
from pathlib import Path
from tempfile import TemporaryDirectory
from urllib.request import urlopen

from websockets.sync.client import connect

from verify import REPO_ROOT, start_temp_server


class NavigationInterrupted(RuntimeError):
    """初始文件被真正的劇院頁面取代。"""


def command(ws, method, **params):
    ws.send(json.dumps(dict(id=1, method=method, params=params)))
    while True:
        reply = json.loads(ws.recv(timeout=20))
        if reply.get('id') == 1:
            error = reply.get('error', {})
            if error.get('code') == -32000 and 'Execution context was destroyed' in error.get('message', ''):
                raise NavigationInterrupted(error)
            assert 'error' not in reply, reply
            return reply['result']


def evaluate(ws, expression):
    result = command(ws, 'Runtime.evaluate', expression=expression, returnByValue=True,
                     awaitPromise=True, userGesture=True)
    assert 'exceptionDetails' not in result, result
    return result['result'].get('value')


def wait_for_player(tab, url):
    # /json/list 可能先顯示目的網址，舊文件的 JS 環境隨後才卸載。
    # 起播前只查詢狀態，不讓帶副作用的播放測試跨導覽重跑。
    end = time.monotonic() + 20
    while time.monotonic() < end:
        try:
            if evaluate(tab, f"location.href === {json.dumps(url)} && !!window.__CODEREEL_PLAYER__"):
                return
        except NavigationInterrupted:
            pass
        time.sleep(0.05)
    raise TimeoutError("等待劇院播放器就緒逾時")


def run_checks(browser, tab, target):
    evaluate(tab, """(async () => {
        await document.fonts.ready;
        window.player = window.__CODEREEL_APP__.player;
        window.audioEngine = player.audio;
        window.delay = ms => new Promise(r => setTimeout(r, ms));
        window.nextFrame = () => new Promise(requestAnimationFrame);
        const render = player.renderFrame.bind(player);
        player.renderFrame = t => { window.lastDraw = t; render(t); };
        window.sample = () => {
            const voice = audioEngine.voiceMedia.el.currentTime;
            return { draw: lastDraw, voice, gap: Math.abs(voice - lastDraw),
                subtitle: Number(document.querySelector('[data-sub-index].is-active')?.dataset.subIndex ?? -1),
                expected: player.subtitles.findIndex(s => s.start <= voice && voice <= s.end) };
        };
        const starting = player.play();
        player.setSpeed(2);
        await starting;
        await delay(120);
    })()""")
    rates = '([audioEngine.voiceMedia.el.playbackRate, audioEngine.bgmMedia.el.playbackRate, audioEngine.bgmMedia.el.paused, !!audioEngine.activeBgmSource])'
    assert evaluate(tab, rates) == [2, 2, False, False]

    # 暫停在 1× 配樂解碼途中，來回拖曳並改速，再放行舊請求。
    evaluate(tab, """(async () => {
        const decode = audioEngine._ensureBgmBufferDecoded.bind(audioEngine);
        let release;
        audioEngine._ensureBgmBufferDecoded = async () => {
            await new Promise(r => { release = r; });
            return decode();
        };
        player.setSpeed(1);
        player.pause();
        player.seek(23);
        const starting = player.play();
        player.seek(6);
        player.setSpeed(2);
        release();
        await starting;
        await delay(300);
        audioEngine._ensureBgmBufferDecoded = decode;
    })()""")
    assert evaluate(tab, rates) == [2, 2, False, False]
    assert evaluate(tab, 'audioEngine.voiceMedia.el.currentTime') < 8
    assert evaluate(tab, 'Math.abs(audioEngine.voiceMedia.el.currentTime - audioEngine.bgmMedia.el.currentTime)') < 0.2

    metrics = evaluate(tab, """(async () => {
        player.seek(7);
        await delay(150);
        const cues = player.audioCues;
        const playSfx = audioEngine.playSfx;
        const played = [];
        player.audioCues = [7.6, 7.8, 8.0].map(at => ({ at, sfx: 'pop' }));
        audioEngine.playSfx = type => played.push(type);
        const until = performance.now() + 1150;
        while (performance.now() < until) {}
        await nextFrame();
        const first = sample();
        await nextFrame();
        player.audioCues = cues;
        audioEngine.playSfx = playSfx;
        return { first, next: sample(), played };
    })()""")
    for frame in [metrics['first'], metrics['next']]:
        assert frame['gap'] < 0.1 and frame['subtitle'] == frame['expected'] == 1, metrics
    assert not metrics['played'], metrics
    print(f"2× 主執行緒停頓 1.15 秒，首幀與下一幀各差 "
          f"{metrics['first']['gap'] * 1000:.1f} / {metrics['next']['gap'] * 1000:.1f} ms，字幕正確")

    other = command(browser, 'Target.createTarget', url='about:blank', background=True)['targetId']
    for seconds, rate in [(5, 2), (30, 1)]:
        evaluate(tab, f'player.setSpeed({rate}); player.seek(8); delay(400)')
        before = evaluate(tab, 'audioEngine.voiceMedia.el.currentTime')
        # 在切回前先登記，量測 visibilitychange 後第一個真正畫出的影格。
        evaluate(tab, """document.addEventListener('visibilitychange', function onHide() {
            if (document.hidden) document.addEventListener('visibilitychange', () => {
                requestAnimationFrame(() => { window.returnSample = sample(); });
            }, {once: true});
        }, {once: true}); window.returnSample = null""")
        command(browser, 'Target.activateTarget', targetId=other)
        assert evaluate(tab, 'document.hidden')
        time.sleep(seconds)
        command(browser, 'Target.activateTarget', targetId=target)
        metrics = evaluate(tab, '(async () => { while (!window.returnSample) await nextFrame(); return returnSample; })()')
        advanced = metrics['voice'] - before
        assert abs(advanced - seconds * rate) < 0.7, (before, metrics)
        assert metrics['gap'] < 0.1 and metrics['subtitle'] == metrics['expected'], metrics
        print(f"{rate}× 背景 {seconds} 秒，旁白前進 {advanced:.3f} 秒，"
              f"返回首幀與旁白相差 {metrics['gap'] * 1000:.1f} ms，字幕正確")

    result = evaluate(tab, """(async () => {
        player.loop = false;
        player.setSpeed(2);
        player.seek(audioEngine.voiceMedia.duration - 0.2);
        await delay(850);
        const end = [player.currentTime === player.env.duration, !player.isPlaying];
        player.loop = true;
        player.seek(player.env.duration - 0.2);
        await player.play();
        await delay(450);
        return [...end, player.isPlaying && player.currentTime > 0 && player.currentTime < 2];
    })()""")
    assert all(result), result
    print('通過起播、解碼中切速、拖曳、旁白結束後的靜音片尾及循環')

    steps = evaluate(tab, """(async () => {
        location.hash = '#/video/002-deep-work-rule';
        while (window.__CODEREEL_PLAYER__?.getState().videoId !== '002-deep-work-rule'
               || !document.querySelector('#play-pause-btn') || window.__CODEREEL_APP__.player.audio === audioEngine) {
            await delay(50);
        }
        player.seek(1);
        await player.play();
        const steps = [];
        for (const rate of [0.25, 0.5, 1, 1.25, 1.5, 2]) {
            player.setSpeed(rate);
            const time = player.audio.getPlaybackTime();
            const start = player.audio.ctx.currentTime;
            await delay(260);
            await nextFrame();
            const elapsed = player.audio.ctx.currentTime - start;
            steps.push(Math.abs(lastDraw - time - elapsed * rate));
        }
        player.pause();
        const paused = player.currentTime;
        await delay(150);
        return [...steps, Math.abs(paused - player.audio.getPlaybackTime())];
    })()""")
    assert max(steps) < 0.1, steps
    print('無旁白影片六種倍速及暫停均通過')


def main():
    server, port = start_temp_server(REPO_ROOT)
    try:
        with TemporaryDirectory() as profile:
            url = f'http://127.0.0.1:{port}/#/video/005-media-bgm-showcase'
            proc = subprocess.Popen([
                shutil.which('chromium') or shutil.which('google-chrome'), '--headless=new',
                '--no-sandbox', '--disable-dev-shm-usage', '--autoplay-policy=no-user-gesture-required',
                '--remote-debugging-port=0', f'--user-data-dir={profile}',
                url,
            ], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
            try:
                active = Path(profile, 'DevToolsActivePort')
                for _ in range(100):
                    if active.exists() and active.read_text().count('\n'):
                        break
                    time.sleep(0.1)
                debug_port, path = active.read_text().splitlines()[:2]
                # 除錯連線會早於初始導覽就緒。等劇院網址生效，避免在即將卸載的空白頁起跑。
                for _ in range(100):
                    with urlopen(f'http://127.0.0.1:{debug_port}/json/list') as response:
                        page = next((t for t in json.load(response)
                                     if t['type'] == 'page' and t['url'] == url), None)
                    if page:
                        break
                    time.sleep(0.1)
                else:
                    raise RuntimeError('等待劇院初始導覽逾時')
                with connect(f'ws://127.0.0.1:{debug_port}{path}') as browser, connect(page['webSocketDebuggerUrl']) as tab:
                    wait_for_player(tab, url)
                    run_checks(browser, tab, page['id'])
                    command(browser, 'Browser.close')
                    # 先讓 Chromium 收尾，避免程序仍在寫入即將清理的暫存設定檔。
                    proc.wait(timeout=10)
            finally:
                if proc.poll() is None:
                    proc.terminate()
                proc.wait(timeout=10)
    finally:
        server.shutdown()
        server.server_close()


if __name__ == '__main__':
    main()
