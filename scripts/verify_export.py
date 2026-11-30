"""用 Chromium 及 FFmpeg 核對匯出成品。執行 python3 scripts/verify_export.py。"""

import array
import json
import shutil
import subprocess
from pathlib import Path
from tempfile import TemporaryDirectory

from playwright.sync_api import sync_playwright

from verify import REPO_ROOT, start_temp_server


# 已知分鏡及音效位置，便於直接在解碼後的成品辨識。讓背景停留時間超過原片長。
EXPORT_CLIP = """async ({audio, cancel}) => {
    const { exportVideoToFile } = await import('/engine/exporter.js');
    const controller = new AbortController();
    let hidden = false, switched = false, paused = false;
    Object.defineProperty(document, 'hidden', { configurable: true, get: () => hidden });
    function visibility(value) {
        hidden = value;
        document.dispatchEvent(new Event('visibilitychange'));
    }
    try {
        const result = await exportVideoToFile({
            meta: { id: 'test', width: 192, height: 108, duration: 2.23, fps: 24 },
            preloadedAssets: {}, includeAudio: audio, signal: controller.signal,
            videoModule: {
                audioCues: [{ at: 1, sfx: 'pop', gain: 1 }],
                render(ctx, t) {
                    ctx.fillStyle = ['red', 'lime', 'blue'][Math.min(2, Math.floor(t / 0.75))];
                    ctx.fillRect(0, 0, 192, 108);
                },
            },
            onProgress(p) {
                if (hidden) throw new Error('背景期間匯出進度仍在推進');
                if (p > 0.2 && !switched) {
                    switched = true;
                    visibility(true);
                    if (!cancel) setTimeout(() => visibility(false), 2500);
                }
            },
            onStatus(message) {
                if (message.includes('暫停')) {
                    paused = true;
                    if (cancel) controller.abort();
                }
            },
        });
        return { paused, filename: result.filename };
    } catch (error) {
        if (cancel && paused && error.name === 'AbortError') return { cancelled: true };
        throw error;
    } finally {
        delete document.hidden;
    }
}"""


def check_file(path, audio, frame_based):
    probe = subprocess.check_output([
        'ffprobe', '-v', 'error', '-count_packets', '-show_entries',
        'stream=codec_type,nb_read_packets:format=duration', '-of', 'json', str(path),
    ])
    info = json.loads(probe)
    streams = {s['codec_type']: s for s in info['streams']}
    assert ('audio' in streams) == audio
    assert abs(float(info['format']['duration']) - 2.23) < (0.002 if frame_based else 0.25)
    if frame_based:
        assert int(streams['video']['nb_read_packets']) == 54
    for channel, time in enumerate([0.3, 1.1, 2.0]):
        pixel = subprocess.check_output([
            'ffmpeg', '-v', 'error', '-ss', str(time), '-i', str(path), '-frames:v', '1',
            '-vf', 'scale=1:1', '-pix_fmt', 'rgb24', '-f', 'rawvideo', '-',
        ])
        assert len(pixel) == 3 and pixel[channel] > 220 and sum(pixel) - pixel[channel] < 35
    if audio:
        samples = array.array('f')
        samples.frombytes(subprocess.check_output([
            'ffmpeg', '-v', 'error', '-i', str(path), '-vn', '-ac', '1', '-ar', '16000', '-f', 'f32le', '-',
        ]))
        assert max(map(abs, samples[:9600])) < 0.005
        assert max(map(abs, samples[13600:21920])) > 0.01
        assert max(map(abs, samples[24800:])) < 0.005


def main():
    server, port = start_temp_server(REPO_ROOT)
    try:
        with sync_playwright() as p, TemporaryDirectory() as tmp:
            browser = p.chromium.launch(executable_path=shutil.which('google-chrome') or shutil.which('chromium'))
            for frame_based, audio in [(True, True), (True, False), (False, True)]:
                page = browser.new_page(accept_downloads=True)
                if not frame_based:
                    page.add_init_script("Object.defineProperty(window, 'VideoEncoder', { value: undefined });")
                page.goto(f'http://127.0.0.1:{port}/videos/manifest.json')
                downloads = []
                page.on('download', lambda download: downloads.append(download))
                cancelled = page.evaluate(EXPORT_CLIP, {'audio': audio, 'cancel': True})
                assert cancelled['cancelled'] and not downloads
                with page.expect_download() as event:
                    result = page.evaluate(EXPORT_CLIP, {'audio': audio, 'cancel': False})
                assert result['paused'] and len(downloads) == 1
                path = Path(tmp) / result['filename']
                event.value.save_as(path)
                check_file(path, audio, frame_based)
                print(f'通過：{"逐格" if frame_based else "即時"}匯出、{"含音訊" if audio else "無音訊"}、暫停續接與取消重試')
                page.close()
            browser.close()
    finally:
        server.shutdown()
        server.server_close()


if __name__ == '__main__':
    main()
