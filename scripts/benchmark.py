#!/usr/bin/env python3
"""CodeReel Studio 效能基準。用法與指標定義見 docs/BENCHMARK.md。"""

import argparse
import json
import math
import platform
import subprocess
from datetime import datetime, timezone
from pathlib import Path
from tempfile import TemporaryDirectory

from verify import (CHROME_PATH, REPO_ROOT, start_temp_server, sync_playwright,
                    validate_bgm_library, validate_manifest_and_files)


VIEWPORT = {"width": 1440, "height": 900}
PLAYBACK = {"positions": [0.08, 0.42, 0.78], "warmupMs": 400, "sampleMs": 2000}


def inspect_clip(path, result, meta):
    """實際解碼計數並核對時間戳，避免把即時錄製的 MP4 當成逐格輸出。"""
    info = json.loads(subprocess.check_output([
        "ffprobe", "-v", "error", "-show_frames", "-show_entries",
        "stream=codec_type,codec_name,width,height,channels,sample_rate:"
        "frame=media_type,best_effort_timestamp_time,nb_samples:format=duration", "-of", "json", str(path),
    ]))
    streams = {s["codec_type"]: s for s in info["streams"]}
    video, audio = streams["video"], streams["audio"]
    times = [float(f["best_effort_timestamp_time"]) for f in info["frames"] if f["media_type"] == "video"]
    fps = meta.get("fps", 60)
    expected = math.ceil(result["duration"] * fps)
    size = [math.floor(meta[key] * result["scale"] / 2 + 0.5) * 2 for key in ("width", "height")]
    if [video["width"], video["height"]] != size or path.stat().st_size != result["bytes"]:
        raise ValueError("匯出解析度或檔案大小不符")
    audio_frames = [f for f in info["frames"] if f["media_type"] == "audio"]
    if audio["channels"] != 2 or int(audio["sample_rate"]) != 48000 or not audio_frames:
        raise ValueError("成品缺少可解碼的 48 kHz 立體聲音訊")
    # 允許 AAC 或 Opus 最後一個封包的補樣，同時檢查起訖與實際解碼取樣數。
    audio_start = float(audio_frames[0]["best_effort_timestamp_time"])
    audio_end = float(audio_frames[-1]["best_effort_timestamp_time"]) + audio_frames[-1]["nb_samples"] / 48000
    audio_seconds = sum(f["nb_samples"] for f in audio_frames) / 48000
    if max(abs(audio_start), abs(audio_end - result["duration"]), abs(audio_seconds - result["duration"])) > 0.025:
        raise ValueError(f"成品音軌長度或時間戳不符，取得 {audio_start} 至 {audio_end} 秒")
    if not result["frameBased"]:
        raise RuntimeError("此環境降級為即時錄製。無法量測逐格匯出，請改用 --skip-export 量測播放。")
    duration = float(info["format"]["duration"])
    if len(times) != expected or abs(duration - result["duration"]) > 0.002:
        raise ValueError(f"成品格數或片長不符，取得 {len(times)} 格、{duration} 秒")
    max_error = max(abs(t - i / fps) for i, t in enumerate(times))
    if max_error > 0.001:
        raise ValueError(f"影格時間戳偏差超過 1 ms，最大誤差 {max_error * 1000:.3f} ms")
    result.update(width=size[0], height=size[1], frames=len(times), maxPtsErrorMs=round(max_error * 1000, 4),
                  video=video["codec_name"], audio=audio["codec_name"], sampleRate=int(audio["sample_rate"]),
                  audioStartSec=audio_start, audioEndSec=round(audio_end, 6), decodedAudioSec=round(audio_seconds, 6))


def benchmark_video(browser, url, meta, scales, seconds):
    # 每片獨立新分頁，固定字型來源，排除公開字型服務延遲。所有站內請求照常驗證。
    page = browser.new_page(viewport=VIEWPORT, device_scale_factor=1, accept_downloads=True)
    errors = []
    page.route("https://fonts.googleapis.com/**", lambda route: route.fulfill(content_type="text/css", body=""))
    page.on("pageerror", lambda exc: errors.append(str(exc)))
    page.on("console", lambda msg: errors.append(msg.text) if msg.type == "error" else None)
    if seconds >= 30:
        page.on("console", lambda msg: print(msg.text, flush=True) if msg.text.startswith("[benchmark]") else None)
    page.on("response", lambda r: errors.append(f"HTTP {r.status} {r.url}") if r.status >= 400 else None)
    try:
        page.goto(f"{url}/index.html#/video/{meta['id']}", wait_until="domcontentloaded")
        page.wait_for_function("id => window.__CODEREEL_PLAYER__?.getState().videoId === id", arg=meta["id"])
        page.evaluate("document.fonts.ready")
        ready_ms = page.evaluate("Math.round(performance.now())")
        page.evaluate("""async () => {
            window.bench = await import('/scripts/benchmark.js');
            await import('/engine/export-mp4.js');
        }""")
        playback = page.evaluate("config => bench.playback(config)", PLAYBACK)
        mix = page.evaluate("() => bench.mix()")
        exports = []
        for scale in scales:
            timeout = max(180000, seconds * 10000)
            with page.expect_download(timeout=timeout + 5000) as download:
                clip = page.evaluate("config => bench.exportOpening(config)",
                                     {"scale": scale, "seconds": seconds, "timeout": timeout})
            if clip["duration"] != min(seconds, meta["duration"]):
                raise ValueError("實際匯出區間與指定長度不符")
            with TemporaryDirectory(dir=REPO_ROOT) as folder:
                path = Path(folder, "clip.mp4")
                download.value.save_as(path)
                inspect_clip(path, clip, meta)
            exports.append(clip)
        if errors:
            raise RuntimeError("\n".join(errors))
        return {"id": meta["id"], "readyMs": ready_ms, "playback": playback, "mix": mix, "exports": exports}
    finally:
        page.close()


def run(videos, scales, seconds):
    server, port = start_temp_server(REPO_ROOT)
    url = f"http://127.0.0.1:{port}"
    try:
        with sync_playwright() as p:
            browser = p.chromium.launch(executable_path=CHROME_PATH)
            probe = browser.new_page()
            probe.goto(f"{url}/videos/manifest.json")
            webgl = probe.evaluate("async () => (await import('/scripts/benchmark-webgl.js')).benchmarkWebGL()")
            result = {
                "schema": 1, "utc": datetime.now(timezone.utc).isoformat(timespec="seconds"),
                "system": platform.system(), "arch": platform.machine(), "chromium": browser.version,
                "hardwareConcurrency": probe.evaluate("navigator.hardwareConcurrency"),
                "viewport": VIEWPORT, "dpr": 1, "fonts": "system", "sampling": PLAYBACK,
                "exportSeconds": seconds, "scales": scales, "webgl": webgl, "videos": [],
            }
            print("WebGL 2", webgl.get("renderer") or webgl.get("reason"), flush=True)
            probe.close()
            for meta in videos:
                print(meta["id"], end="  ", flush=True)
                row = benchmark_video(browser, url, meta, scales, seconds)
                result["videos"].append(row)
                perf = row["playback"]
                print(f"{perf['drawsPerSec']} 次/秒，間隔 P95 {perf['intervalP95Ms']} ms，"
                      f"全片混音 {row['mix']['elapsedMs']} ms",
                      *[f"{c['width']}×{c['height']} 匯出 {c['elapsedMs']} ms" for c in row['exports']], flush=True)
            browser.close()
            return result
    finally:
        server.shutdown()
        server.server_close()


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--video", help="只測一部影片，預設測量完整片庫")
    modes = parser.add_mutually_exclusive_group()
    modes.add_argument("--skip-export", action="store_true", help="略過需 WebCodecs 及 ffprobe 的匯出測試")
    modes.add_argument("--stress", action="store_true", help="以指定影片的原生解析度匯出前 180 秒")
    parser.add_argument("--output", type=Path, help="將完整成功的結果另存為 JSON")
    args = parser.parse_args()
    videos = validate_manifest_and_files(args.video, validate_bgm_library())
    if args.stress:
        if not args.video or videos[0]["duration"] < 180:
            parser.error("--stress 需以 --video 指定長度至少 180 秒的影片")
        result = run(videos, [1.0], 180)
    else:
        result = run(videos, [] if args.skip_export else [0.667, 1.0], 2)
    if args.output:
        args.output.write_text(json.dumps(result, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
        print(f"結果已儲存至 {args.output}")


if __name__ == "__main__":
    main()
