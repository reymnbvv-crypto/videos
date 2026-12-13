"""以 Chromium 逐格匯出、重新載入與續算，再由 FFmpeg 核對實際下載檔。"""

import array
import json
import math
import subprocess
from pathlib import Path
from tempfile import TemporaryDirectory

from verify import CHROME_PATH, REPO_ROOT, start_temp_server, sync_playwright


# 每格的上半部是影片絕對時間的十位元條碼，下半部留白供核對燒錄字幕。
# 1.22 秒起的音效在 1.25 秒選段開始時仍在響，3.45 秒的音效落在續算接點之後。
EXPORT = """async ({stopAt, grids, size, probe, renderer, ...options}) => {
    const { exportVideoToFile, exportCheckpoint } = await import('/engine/exporter.js');
    const controller = new AbortController();
    const meta = { id: 'export-test', moduleVersion: '123456abcdef', width: size || 640,
                   height: (size || 640) * 9 / 16, duration: 6, fps: 60, renderer };
    const log = { times: [], video: [], audio: [], progress: [], releases: 0, disposals: 0 };
    const originals = [];
    const Frame = window.VideoFrame;
    const proto = CanvasRenderingContext2D.prototype;
    const read = proto.getImageData;
    log.reads = [];
    log.inputs = [];
    originals.push(() => { window.VideoFrame = Frame; proto.getImageData = read; });
    proto.getImageData = function(x, y, width, height, ...rest) {
        log.reads.push([width, height, this.getContextAttributes().willReadFrequently]);
        return read.call(this, x, y, width, height, ...rest);
    };
    window.VideoFrame = new Proxy(Frame, {
        construct(target, [data, init]) {
            log.inputs.push(data instanceof HTMLCanvasElement ? 'canvas' :
                ArrayBuffer.isView(data) && data.byteLength === init.codedWidth * init.codedHeight * 4
                    ? init.format : 'unknown');
            return new target(data, init);
        },
    });
    // 記錄瀏覽器實際收到的參數。編碼與封裝仍由正式 WebCodecs 路徑執行。
    for (const [type, list] of [[VideoEncoder, log.video], [AudioEncoder, log.audio]]) {
        const configure = type.prototype.configure;
        originals.push(() => { type.prototype.configure = configure; });
        type.prototype.configure = function (cfg) {
            list.push(cfg);
            return configure.call(this, cfg);
        };
    }
    const videoModule = {
        sampleGrids: grids ?? [2, 3, 4],
        audioCues: [0.25, 1.22, 1.7, 3.45, 4.02].map(at => ({ at, sfx: 'pop', gain: 1 })),
        setup(env) {
            env.onDispose(() => log.releases++);
            log.session = [env.target.purpose, env.target.quality, env.target.width, env.target.height,
                           env.width, env.height, env.duration, env.sampleGrid ?? null];
        },
        render(ctx, t, env) {
            log.times.push(t);
            ctx.fillStyle = 'white';
            ctx.fillRect(0, 0, env.width, env.height);
            const code = Math.round(t * 120);
            ctx.fillStyle = 'black';
            for (let i = 0; i < 10; i++) {
                if (!(code & (1 << i))) ctx.fillRect(i * env.width / 10, 0, env.width / 10, env.height / 2);
            }
        },
        dispose() { log.disposals++; },
    };
    try {
        const args = {
            meta, videoModule, preloadedAssets: {}, signal: controller.signal, quality: 'high',
            subtitles: [{ start: 1.5, end: 2.1, text: 'EXPORT TEST' }],
            ...options,
            onProgress(p, t) {
                log.progress.push(p);
                if (stopAt && t >= stopAt) controller.abort();
            },
        };
        if (probe) {
            const { planExport } = await import('/engine/export-settings.js');
            const { benchmarkExport } = await import('/engine/export-probe.js');
            log.rows = [];
            await benchmarkExport({
                ...args, plan: planExport(args), grids: probe,
                onResult(row) {
                    log.rows.push(row);
                    if (log.rows.length === stopAt) controller.abort();
                },
            });
            return log;
        }
        if (options.resume) log.saved = (await exportCheckpoint(args)).saved?.frames ?? 0;
        const result = await exportVideoToFile(args);
        log.bytes = result.size;
        log.filename = result.filename;
        log.frameBased = result.format.frameBased;
    } catch (error) {
        log.error = error.name;
        log.message = error.message;
    } finally {
        for (const restore of originals) restore();
    }
    return log;
}"""


def decode(path, *options):
    return subprocess.check_output([
        'ffmpeg', '-v', 'error', '-xerror', '-i', str(path), *options, '-',
    ])


def inspect(path, cfg, size, count):
    info = json.loads(subprocess.check_output([
        'ffprobe', '-v', 'error', '-show_entries',
        'stream=codec_type,width,height,sample_rate,channels,duration:format=duration:'
        'frame=media_type,best_effort_timestamp_time', '-of', 'json', str(path),
    ]))
    streams = {s['codec_type']: s for s in info['streams']}
    movie = streams['video']
    assert [movie['width'], movie['height']] == size, movie
    duration = cfg['end'] - cfg['start']
    assert abs(float(info['format']['duration']) - duration) < .002, info['format']
    times = [float(f['best_effort_timestamp_time']) for f in info['frames'] if f['media_type'] == 'video']
    assert len(times) == count and all(abs(t - i / cfg['fps']) < .001 for i, t in enumerate(times)), times

    # 同時檢查接點的前後格。僅靠時間戳無從分辨套用前一工作錯誤畫格的情形。
    frames = decode(path, '-an', '-vf', 'scale=10:12:flags=area', '-fps_mode', 'passthrough',
                    '-pix_fmt', 'gray', '-f', 'rawvideo')
    assert len(frames) == 120 * count, len(frames)
    for i in range(count):
        pixels = frames[i * 120:(i + 1) * 120]
        time = cfg['start'] + i / cfg['fps']
        code = sum((x > 127) << bit for bit, x in enumerate(pixels[:10]))
        assert code == round(time * 120), (i, time, code)
        if 1.7 < time < 1.9:
            assert (min(pixels[100:]) < 235) == cfg['burnSubtitles'], (i, time, pixels[100:])
        elif time < 1.45 or time > 2.2:
            assert min(pixels[100:]) >= 235, (i, time, pixels[100:])

    assert ('audio' in streams) == cfg['includeAudio'], streams
    if cfg['includeAudio']:
        audio = streams['audio']
        assert [audio['sample_rate'], audio['channels']] == ['48000', 2], audio
        assert abs(float(audio['duration']) - duration) < .025, audio
        signal = array.array('f')
        signal.frombytes(decode(path, '-vn', '-ac', '1', '-ar', '48000', '-f', 'f32le'))
        assert abs(len(signal) / 48000 - duration) < .025
        for start, end, audible in [(0, .06, True), (.15, .39, False), (.43, .56, True),
                                     (.72, 2.1, False), (2.17, 2.36, True)]:
            peak = max(map(abs, signal[round(start * 48000):round(end * 48000)]))
            assert (peak > .01 if audible else peak < .005), (start, end, peak)


DEFAULT = dict(start=1.25, end=3.75, scale=1, fps=24, bitrate=4_000_000, audioBitrate=192_000,
               includeAudio=True, burnSubtitles=True, sampleGrid=2)


def export(page, folder, cfg, skip=0):
    with page.expect_download() as download:
        log = page.evaluate(EXPORT, cfg)
        assert 'error' not in log, log
    assert log['frameBased'] and log['filename'] == download.value.suggested_filename
    path = folder / 'result.mp4'
    download.value.save_as(path)
    assert log['bytes'] == path.stat().st_size
    width = cfg.get('size', 640)
    source = [width, width * 9 // 16]
    output = [2 * math.floor(dim * cfg['scale'] / 2 + .5) for dim in source]
    grid = cfg['sampleGrid']
    assert log['session'] == ['export', 'high', *output, *source, 6, grid if grid > 1 else None], log
    assert log.get('saved', 0) == skip, log
    assert log['disposals'] == log['releases'] == 1, log
    assert log['progress'][-1] == 1 and log['progress'] == sorted(log['progress']), log['progress']
    fps = cfg['fps']
    count = math.ceil((cfg['end'] - cfg['start']) * fps - 1e-9)
    compat = cfg.get('compatibility', False)
    pixels = compat or cfg.get('renderer') == 'three'
    assert log['filename'].endswith('-compat.mp4') == compat, log['filename']
    assert log['inputs'] == ['RGBA' if pixels else 'canvas'] * (count - skip), log['inputs']
    assert log['reads'] == ([[*output, compat]] * (count - skip) if pixels else []), log['reads']
    assert all(v.get('hardwareAcceleration') == ('prefer-software' if compat else None)
               for v in log['video']), log['video']
    assert len(log['times']) == count - skip, log['times']
    for i, t in enumerate(log['times'], skip):
        assert abs(t - (cfg['start'] + i / fps)) < 1e-9 and t < cfg['end'], (i, t)
    assert log['video'] and all([v['width'], v['height'], v['framerate'], v['bitrate']] ==
                                [*output, fps, cfg['bitrate']] for v in log['video']), log['video']
    assert bool(log['audio']) == cfg['includeAudio']
    assert all(a['bitrate'] == cfg['audioBitrate'] for a in log['audio']), log['audio']
    inspect(path, cfg, output, count)
    print(f'{output[0]} × {output[1]}，取樣 {grid} × {grid}，{fps} fps，解碼 {count} 格，沿用 {skip} 格')


def check_probe(page):
    settings = DEFAULT | dict(probe=[1, 2, 3, 4], grids=[2, 4])
    log = page.evaluate(EXPORT, settings)
    assert [r['grid'] for r in log['rows']] == settings['probe'], log
    assert log['rows'][2].get('error') and log['disposals'] == log['releases'] == 3, log
    assert not log['video'] and not log['audio'] and len(log['times']) == 15, log
    assert log['reads'] == [[1, 1, False]] * 15, log['reads']
    compat = page.evaluate(EXPORT, settings | dict(compatibility=True, probe=[2]))
    assert compat['reads'] == [[640, 360, True]] * 5 and not compat['video'], compat
    for row in (log['rows'][0], log['rows'][1], log['rows'][3]):
        assert row['frames'] == 4 and row['fps'] > 0 and row['seconds'] > 0, row
    for t in log['times']:
        index = (t - settings['start']) * settings['fps']
        assert 0 <= index < 60 and abs(index - round(index)) < 1e-8, t
    aborted = page.evaluate(EXPORT, settings | dict(stopAt=1))
    assert aborted.get('error') == 'AbortError' and aborted['releases'] == 1, aborted
    print('各倍率試算只抽取選段中的影格。略過不支援的倍率、取消與釋放場景均通過')


def check_no_fallback(page):
    # 即時錄製無法保證選段首尾的聲畫時間，進階設定不可退回 MediaRecorder。
    page.evaluate('VideoEncoder.isConfigSupported = async () => ({ supported: false }); void 0')
    for cfg in [dict(start=1.25), dict(end=2.5), dict(resume=True), dict(sampleGrid=3), dict(compatibility=True),
                dict(scale=2), dict(fps=30), dict(bitrate=8_000_000), dict(audioBitrate=192_000)]:
        log = page.evaluate(EXPORT, dict(quality='standard') | cfg)
        assert 'error' in log and 'session' not in log, (cfg, log)
    page.reload()
    print('逐格編碼不支援所選規格時，選段與其他進階設定都在算圖前停止')


def run(page, folder):
    downloads = []
    page.on('download', lambda item: downloads.append(item))
    for invalid in [dict(start=-1), dict(end=6.01), dict(start=3.75), dict(fps=25), dict(scale=-1),
                    dict(sampleGrid=5), dict(grids=[]), dict(scale=2, size=1920, sampleGrid=3),
                    dict(bitrate=0), dict(bitrate=121_000_000), dict(audioBitrate=127_000)]:
        log = page.evaluate(EXPORT, DEFAULT | invalid)
        assert 'error' in log and 'session' not in log and not downloads, (invalid, log)
    print('無效選段、影格率、取樣與編碼設定在建立場景前遭攔截')
    check_probe(page)
    check_no_fallback(page)
    assert not downloads
    # 對照尚未加入 readback 時的簽章，僅停用曾經直接送畫布的 3D 暫存。
    assert page.evaluate("""async () => {
        const { planExport, checkpointKey } = await import('/engine/export-settings.js');
        const codec = { video: { codec: 'avc1.42002a' } };
        for (const renderer of ['canvas', 'three']) for (const compatibility of [true, false]) {
            const opts = { meta: { renderer, duration: 3 }, videoModule: {}, resume: true, compatibility };
            const plan = planExport(opts);
            const { readback, ...legacy } = plan;
            const same = await checkpointKey(opts, plan, codec) === await checkpointKey(opts, legacy, codec);
            if (same !== (renderer !== 'three' || compatibility)) return false;
        }
        return true;
    }""")

    # 1.25 - 1.15 的浮點數乘 60 會稍大於 6，尾端不應多出一格。
    export(page, folder, DEFAULT | dict(sampleGrid=1, grids=[], start=1.15, end=1.25, size=1920,
                                       scale=2, fps=60, includeAudio=False, bitrate=50_000_000))
    export(page, folder, DEFAULT | dict(sampleGrid=3, scale=2, fps=30, audioBitrate=256_000))
    export(page, folder, DEFAULT | dict(sampleGrid=4, end=3.71, fps=60, burnSubtitles=False,
                                       bitrate=7_500_000, audioBitrate=320_000))

    pending = DEFAULT | dict(resume=True)
    log = page.evaluate(EXPORT, pending | dict(stopAt=2))
    assert log.get('error') == 'AbortError' and len(downloads) == 3, log
    assert log['releases'] == log['disposals'] == 1 and 48 <= len(log['times']) < 60, log
    page.reload()
    entries = "() => import('/engine/export-cache.js').then(m => m.listExportCheckpoints())"
    checkpoint, = page.evaluate(entries)
    assert checkpoint['frames'] == 48, checkpoint
    # 取樣倍率不同須從零重繪，原工作仍可繼續。
    export(page, folder, pending | dict(sampleGrid=3))
    jobs = page.evaluate(entries)
    assert len(jobs) == 2 and checkpoint in jobs, jobs
    export(page, folder, pending, skip=48)
    page.reload()
    export(page, folder, pending, skip=60)
    jobs = page.evaluate(entries)
    assert len(jobs) == 2 and all(job['frames'] == 60 for job in jobs) and len(downloads) == 6
    # 同一組解析度、取樣及時間，改成相容模式應讀回全部像素，不能重用原有編碼。
    compat = pending | dict(compatibility=True)
    export(page, folder, compat)
    page.reload()
    export(page, folder, compat, skip=60)
    jobs = page.evaluate(entries)
    assert len(jobs) == 3 and all(job['frames'] == 60 for job in jobs) and len(downloads) == 8
    print('相容模式讀回 RGBA、軟體編碼偏好、續算隔離與免重算下載均通過')
    # 3D 預設使用獨立像素，讓瀏覽器自選編碼器。相容模式仍保留軟體編碼偏好。
    three = pending | dict(renderer='three', fps=60)
    export(page, folder, three)
    export(page, folder, three, skip=150)
    export(page, folder, three | dict(compatibility=True))
    jobs = page.evaluate(entries)
    assert len(jobs) == 5 and len(downloads) == 11, jobs
    print('3D 自動編碼與相容模式 60 fps 逐格讀回、字幕及舊快取隔離通過')
    for job in jobs:
        page.evaluate("key => import('/engine/export-cache.js').then(m => m.clearExportCheckpoint(key))", job['key'])
    assert not page.evaluate(entries)
    print('重新整理後續算、倍率隔離、接點時間與音效、免重算下載和清除暫存均通過')


def main():
    renders = REPO_ROOT / 'renders'
    renders.mkdir(exist_ok=True)
    server, port = start_temp_server(REPO_ROOT)
    try:
        with sync_playwright() as pw, TemporaryDirectory(dir=renders) as tmp:
            browser = pw.chromium.launch(executable_path=CHROME_PATH)
            page = browser.new_page(accept_downloads=True)
            errors = []
            page.on('pageerror', lambda error: errors.append(str(error)))
            page.on('console', lambda msg: errors.append(msg.text) if msg.type == 'error' else None)
            page.route('**/renders/export-test.html', lambda r: r.fulfill(
                content_type='text/html', body='<!doctype html><link rel="icon" href="data:,">'))
            page.goto(f'http://127.0.0.1:{port}/renders/export-test.html')
            run(page, Path(tmp))
            assert not errors, errors
            browser.close()
    finally:
        server.shutdown()
        server.server_close()


if __name__ == '__main__':
    main()
