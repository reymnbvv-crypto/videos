"""實測《紙鯨》15 秒試片的劇院播放、倒拖與原生繪製。可另以 --clip 核對現有 MP4。"""

import argparse
import array
import math
import statistics
import subprocess
from pathlib import Path

from benchmark import PLAYBACK, VIEWPORT, inspect_clip
from verify import (CHROME_PATH, REPO_ROOT, start_temp_server, sync_playwright,
                    validate_bgm_library, validate_manifest_and_files)


VIDEO_ID = "009-paper-whale"
TIMES = [2, 7.55, 13.5]


def measure_playback(page, label):
    # 沿用基準工具的三段取樣。無旁白影片直接以 Web Audio 時鐘決定每格的影片時間。
    result = page.evaluate("""async config => {
        const { playback } = await import('/scripts/benchmark.js');
        const result = await playback(config);
        if (window.__CODEREEL_APP__.player.audio.ctx?.state !== 'running')
            throw new Error('未啟動音訊時鐘');
        return result;
    }""", PLAYBACK)
    windows = result["windows"]
    errors = [abs(w["mediaMs"] - w["elapsedMs"]) for w in windows]
    rates = "、".join(str(w["drawsPerSec"]) for w in windows)
    print(f"{label}每秒繪製 {result['drawsPerSec']} 次（三段各 {rates}），"
          f"間隔 P95 {result['intervalP95Ms']} ms，音訊時鐘與實際經過時間最大差 {max(errors):.2f} ms",
          flush=True)


def check_pixels(page, mode, label):
    # 排除字幕變化造成假陽性。只在播放量測結束後才同步讀回整張畫布。
    page.select_option("#subtitle-mode-select", "off")
    target, costs = page.evaluate("""times => {
        const qa = window.__CODEREEL_PLAYER__;
        const { fps, target } = qa.getState();
        const canvas = document.getElementById('player-canvas');
        const ctx = canvas.getContext('2d');
        const pixels = t => {
            qa.seek(t);
            return new Uint32Array(ctx.getImageData(0, 0, canvas.width, canvas.height).data.buffer);
        };
        const same = (a, b) => a.length === b.length && a.every((v, i) => v === b[i]);
        const shots = [];
        for (const t of times) {
            const frame = pixels(t), colors = new Set();
            for (let i = 0; i < frame.length; i += 97) colors.add(frame[i]);
            if (colors.size < 16) throw new Error(t + ' 秒畫面疑似空白');
            if (shots.some(other => same(frame, other))) throw new Error(t + ' 秒與其他畫面相同');
            shots.push(frame);
        }
        if (!same(shots[0], pixels(times[0]))) throw new Error('倒拖後像素不一致');
        const costs = [];
        if (target.quality === 'high') {
            for (const t of times) for (let i = 1; i <= 3; i++) {
                const before = performance.now();
                pixels(t + i / fps);
                costs.push(performance.now() - before);
            }
        }
        return [target, costs];
    }""", TIMES)
    width, height = target["layerWidth"], target["layerHeight"]
    assert target["quality"] == ("high" if mode == "high" else "preview")
    if mode == "high":
        assert (width, height) == (1920, 1080)
    elif mode == "lite":
        assert (width, height) == (480, 270)
    print(f"{label} 3D 圖層 {width}×{height}，{TIMES} 秒三格非空白且不同，倒拖至 2 秒像素一致")
    if costs:
        ms = statistics.mean(costs)
        print(f"原生暖機後 {len(costs)} 格，繪製及完整回讀平均 {ms:.1f} ms，"
              f"中位 {statistics.median(costs):.1f} ms，最慢 {max(costs):.1f} ms")
        print("同等畫面成本外推三分鐘（未含傳輸與編碼）",
              *[f"{fps} fps 約 {ms * fps * 180 / 60000:.1f} 分鐘" for fps in (30, 60)])


def check_theater(browser, port):
    # 每種模式各開一頁，避免前一次的像素回讀或自動降階改變後續量測。
    for mode, label in (("lite", "輕量"), ("auto", "自動"), ("high", "原生")):
        page = browser.new_page(viewport=VIEWPORT, device_scale_factor=1)
        errors = []
        page.route("https://fonts.googleapis.com/**", lambda r: r.fulfill(content_type="text/css", body=""))
        # 模擬曾載入第三階段試片的瀏覽器。無版號的舊 tide.js 沒有匯出 wave。
        page.route("**/009-paper-whale/tide.js", lambda r: r.fulfill(
            content_type="text/javascript", body="export function createTide() {}"))
        page.on("pageerror", lambda error: errors.append(str(error)))
        page.on("console", lambda m: errors.append(m.text) if m.type == "error" else None)
        page.on("response", lambda r: errors.append(f"HTTP {r.status} {r.url}") if r.status >= 400 else None)
        page.goto(f"http://127.0.0.1:{port}/index.html#/video/{VIDEO_ID}", wait_until="domcontentloaded")
        page.wait_for_function("id => window.__CODEREEL_PLAYER__?.getState().videoId === id", arg=VIDEO_ID)
        page.evaluate("document.fonts.ready")
        labels = page.locator("[data-sub-index] .cue-time").all_text_contents()
        assert "00:04.80" in labels and "00:07.55" in labels, labels
        page.select_option("#preview-mode", mode)
        if mode != "high":
            measure_playback(page, label)
        check_pixels(page, mode, label)
        assert not errors, errors
        page.close()


def check_clip(path, meta):
    result = dict(duration=meta["duration"], scale=1, bytes=path.stat().st_size, frameBased=True)
    inspect_clip(path, result, meta)
    samples = array.array("f")
    samples.frombytes(subprocess.check_output([
        "ffmpeg", "-v", "error", "-xerror", "-i", str(path), "-map", "0:a:0", "-f", "f32le", "-"
    ]))
    assert all(map(math.isfinite, samples)), "解碼後有無效取樣"
    peaks = [max(map(abs, samples[i::2])) for i in (0, 1)]
    assert min(peaks) > 0.001 and max(peaks) < 1, f"聲道疑似靜音或削波，線性峰值 {peaks}"
    print(f"{path} · 1080p{meta['fps']} {result['video']}，{result['duration']} 秒 {result['frames']} 格，"
          f"最大 PTS 誤差 {result['maxPtsErrorMs']} ms，{result['audio']} 48 kHz 雙聲道 "
          f"{result['decodedAudioSec']} 秒，左右峰值 {20*math.log10(peaks[0]):.2f} / "
          f"{20*math.log10(peaks[1]):.2f} dBFS")


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--clip", type=Path, help="以 ffprobe 和 ffmpeg 解碼核對已匯出的原生成片")
    args = parser.parse_args()
    meta, = validate_manifest_and_files(VIDEO_ID, validate_bgm_library())
    assert (meta["width"], meta["height"], meta["duration"]) == (1920, 1080, 15)
    assert meta["fps"] in (30, 60) and not meta.get("hasVoiceover") and not meta["audio"].get("voiceover")
    server, port = start_temp_server(REPO_ROOT)
    try:
        with sync_playwright() as p:
            browser = p.chromium.launch(executable_path=CHROME_PATH)
            check_theater(browser, port)
            browser.close()
    finally:
        server.shutdown()
        server.server_close()
    if args.clip:
        check_clip(args.clip, meta)


if __name__ == "__main__":
    main()
