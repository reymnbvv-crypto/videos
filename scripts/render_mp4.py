#!/usr/bin/env python3
"""以 Chromium 逐格繪製並直接送往 FFmpeg，輸出 H.264 MP4。"""

import argparse
import asyncio
import functools
import hashlib
import json
import math
import secrets
import shutil
import signal
import subprocess
import sys
import threading
import time
from contextlib import asynccontextmanager
from http.server import ThreadingHTTPServer
from pathlib import Path
from tempfile import TemporaryDirectory
from urllib.parse import quote

from playwright.async_api import async_playwright

from frame_cache import FrameCache
from verify import CHROME_PATH, MANIFEST_PATH, REPO_ROOT, QuietHandler


# 在站台根目錄的空白分頁執行，保留模組與曲庫的相對路徑。無須啟動劇院或播放時鐘。
SETUP = """async ({baseUrl, meta, subtitles, width, height, start, frames, burn, sink, storyboard, sampleGrid}) => {
    const { preloadVideoAssets } = await import('./engine/assets.js');
    const { createRenderSession } = await import('./engine/render-session.js');
    const mod = await import(baseUrl + (storyboard ? '/storyboard.js' : '/video.js'));
    if (sampleGrid && !mod.sampleGrids?.includes(sampleGrid))
        throw new Error('這支影片不支援指定的超取樣倍率，請移除 --sample-grid');
    const assets = await preloadVideoAssets(meta, mod, baseUrl);
    if (assets.errors.length) throw new Error(assets.errors.join(', '));
    const env = { meta, assets, baseUrl, subtitles, sampleGrid, width: meta.width, height: meta.height,
                  duration: meta.duration, fps: meta.fps };
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    const session = await createRenderSession(mod, env, {purpose: 'export', quality: 'high', width, height});
    window.dispose = () => session.dispose();

    // 接收端寫完才傳下一批，避免長片在瀏覽器或主機累積未編碼的影格。
    async function send(track, index, body) {
        const r = await fetch(sink + '/' + track + '/' + index, {method: 'POST', body: new Blob([body])});
        if (!r.ok) throw new Error(track + ' 第 ' + index + ' 批寫入失敗，HTTP ' + r.status);
    }
    window.writeAudio = async ({offset, samples, bgmWav}) => {
        // 從零開始混音，保留剪輯點前已啟動的聲源、延音與降音，再按取樣位置裁切。
        const { AudioEngine } = await import('./engine/audio.js');
        const audioConfig = { ...meta.audio };
        if (bgmWav) audioConfig.bgm = { ...audioConfig.bgm, src: bgmWav };
        const buffer = await AudioEngine.renderExportMix({
            duration: (offset + samples) / 48000, audioConfig, baseUrl, subtitles,
            cues: mod.audioCues || [], volumes: new AudioEngine().volumes
        });
        if (buffer.numberOfChannels !== 2 || buffer.sampleRate !== 48000 || buffer.length < offset + samples)
            throw new Error('無法取得完整的 48 kHz 雙聲道混音');
        const left = buffer.getChannelData(0), right = buffer.getChannelData(1);
        for (let i = 0; i < samples; i += 48000) {
            const chunk = new Float32Array(Math.min(48000, samples - i) * 2);
            for (let j = 0; j < chunk.length / 2; j++) {
                chunk[2*j] = left[offset + i + j];
                chunk[2*j+1] = right[offset + i + j];
            }
            await send('audio', i / 48000, chunk);
        }
    };
    window.writeVideo = async range => {
        await document.fonts.ready;
        const first = range?.first ?? 0, count = range?.count ?? frames;
        for (let i = 0; i < count; i++) {
            const t = start + (first + i) / meta.fps;
            session.paint(ctx, t, burn ? 'auto' : 'off');
            if (ctx.isContextLost()) throw new Error('畫布已失效，停止於第 ' + (first + i) + ' 格');
            await send('video', i, ctx.getImageData(0, 0, width, height).data);
        }
    };
}"""


class RenderHandler(QuietHandler):
    """只接受本機算圖分頁依序傳送、長度正確的二進位資料。"""

    protocol_version = "HTTP/1.1"

    def do_GET(self):
        if self.path != "/":
            files = self.server.files
            if files is not None:
                file = Path(self.translate_path(self.path)).resolve()
                if file.is_file():
                    files.add(file)
            return super().do_GET()
        html = b'<!doctype html><meta charset="utf-8"><link rel="icon" href="data:,">'
        self.send_response(200)
        self.send_header("Content-Type", "text/html")
        self.send_header("Content-Length", str(len(html)))
        self.end_headers()
        self.wfile.write(html)

    def do_POST(self):
        server = self.server
        if self.headers.get("Origin") != server.origin or not self.path.startswith(server.sink + "/"):
            self.send_error(403)
            return
        try:
            server.receive(self.path, int(self.headers.get("Content-Length", "-1")), self.rfile)
        except (ValueError, OSError) as exc:
            if server.cancelled:
                self.close_connection = True
                return
            print(f"寫入失敗，{exc}", file=sys.stderr)
            self.send_error(500)
            return
        self.send_response(204)
        self.end_headers()


@asynccontextmanager
async def render_page(*, gl_egl=False):
    handler = functools.partial(RenderHandler, directory=str(REPO_ROOT))
    with ThreadingHTTPServer(("127.0.0.1", 0), handler) as server:
        server.origin = f"http://127.0.0.1:{server.server_port}"
        server.sink = "/render-" + secrets.token_hex(16)
        server.cancelled = False
        server.files = None
        threading.Thread(target=server.serve_forever, daemon=True).start()
        try:
            async with async_playwright() as playwright:
                # 在本機離線算圖時可選用 EGL，Linux 無獨顯的環境可藉 Mesa 平行運算。
                graphics = ["--use-gl=angle", "--use-angle=gl-egl", "--ignore-gpu-blocklist"] if gl_egl else []
                browser = await playwright.chromium.launch(executable_path=CHROME_PATH, args=graphics)
                page = await browser.new_page()
                errors = []
                page.on("pageerror", lambda exc: errors.append(str(exc)))
                page.on("console", lambda msg: errors.append(msg.text) if msg.type == "error" else None)
                await page.goto(server.origin + "/")
                try:
                    yield page, server
                    if errors:
                        raise RuntimeError("\n".join(errors))
                finally:
                    try:
                        await page.evaluate("() => window.dispose?.()")
                    finally:
                        await browser.close()
        finally:
            server.shutdown()


async def transfer(page, server, track, target, total, block, params=None):
    """逐塊寫入，確認每個編號只出現一次且資料量符合預期。"""
    received = 0
    started = last_report = time.monotonic()

    def receive(path, size, source):
        nonlocal received, last_report
        index = received // block
        if path != f"{server.sink}/{track}/{index}" or size != min(total - received, block) or size <= 0:
            raise ValueError("資料長度或順序異常")
        data = source.read(size)
        if len(data) != size or target.write(data) != size:
            raise OSError("資料傳輸中斷")
        received += size
        now = time.monotonic()
        if track == "video" and (now - last_report >= 10 or received == total):
            last_report = now
            rate = (index + 1) / max(now - started, 0.001)
            remain = (total // block - index - 1) / rate
            estimate = f" · 約剩 {remain:.0f} 秒" if received < total else ""
            offset = params["first"] if params else 0
            print(f"  已傳送 {offset + index + 1} / {offset + total // block} 格 · 平均 {rate:.2f} 格/秒{estimate}", flush=True)

    server.receive = receive
    try:
        await page.evaluate("window.writeAudio" if track == "audio" else "window.writeVideo", params)
    except asyncio.CancelledError:
        server.cancelled = True
        raise
    if received != total:
        raise RuntimeError(f"{track} 資料不完整，預期 {total} 位元組，實際 {received}")


def original_mix(job, filename):
    """只替換離線混音的配樂來源。時間軸、音量、音效與劇院原檔均不變。"""
    bgm = (job["meta"].get("audio") or {}).get("bgm") or {}
    if not isinstance(bgm, dict) or not bgm.get("src") or bgm.get("track"):
        raise ValueError("這支影片沒有可替換的自帶配樂原檔")
    source = (REPO_ROOT / filename).resolve()
    if not (source.is_relative_to(REPO_ROOT) and source.is_file() and source.suffix.lower() == ".wav"):
        raise ValueError("配樂母帶須為儲存庫內的 WAV")
    output = subprocess.check_output([
        "ffprobe", "-v", "error", "-show_entries",
        "stream=codec_type,codec_name,channels,sample_rate,time_base,duration_ts", "-of", "json", str(source)
    ])
    streams = json.loads(output)["streams"]
    if (len(streams) != 1 or streams[0].get("codec_type") != "audio"
            or streams[0].get("codec_name") not in {"pcm_s16le", "pcm_s24le", "pcm_s32le", "pcm_f32le"}
            or streams[0].get("sample_rate") != "48000" or streams[0].get("channels") != 2
            or streams[0].get("time_base") != "1/48000"
            or streams[0].get("duration_ts") != round(job["meta"]["duration"] * 48000)):
        raise ValueError("請提供與原片等長的 48 kHz 雙聲道 PCM WAV，不足的檔案會提前循環")
    return "./" + quote(source.relative_to(REPO_ROOT).as_posix())


async def encode(page, server, job, audio, path, cache=None, crf=16, aac_kbps=192):
    w, h, fps = job["width"], job["height"], job["meta"]["fps"]
    command = ["ffmpeg", "-hide_banner", "-loglevel", "error", "-nostdin", "-xerror"]
    if cache:
        gaps = await asyncio.to_thread(lambda: list(cache.gaps()))
        missing = sum(count for _, count in gaps)
        print(f"  快取 {cache.folder.relative_to(REPO_ROOT)} · 可沿用 {cache.frames - missing} 格", flush=True)
        for first, count in gaps:
            cache.index = first
            await transfer(page, server, "video", cache, w * h * 4 * count, w * h * 4,
                           {"first": first, "count": count})
        command += ["-f", "image2", "-framerate", str(fps), "-start_number", "0",
                    "-i", str(cache.folder / "%06d.png")]
        print("  從無損 PNG 序列編碼…", flush=True)
    else:
        command += ["-f", "rawvideo", "-pixel_format", "rgba", "-video_size", f"{w}x{h}",
                    "-framerate", str(fps), "-i", "pipe:0"]
    if audio:
        command += ["-f", "f32le", "-ar", "48000", "-ac", "2", "-i", str(audio),
                    "-c:a", "aac", "-b:a", f"{aac_kbps}k"]
    command += ["-c:v", "libx264", "-preset", "medium", "-crf", str(crf), "-fps_mode", "passthrough",
                # 新版 FFmpeg 可能沿用輸入影格的未知原色與轉換特性。縮放後也明訂三項 BT.709 標記。
                "-vf", "scale=out_color_matrix=bt709,"
                       "setparams=range=limited:color_primaries=bt709:color_trc=bt709:colorspace=bt709",
                "-pix_fmt", "yuv420p", "-colorspace", "bt709",
                "-color_primaries", "bt709", "-color_trc", "bt709", "-movflags", "+faststart", str(path)]
    with subprocess.Popen(command, stdin=subprocess.PIPE) as process:
        try:
            if not cache:
                await transfer(page, server, "video", process.stdin, w * h * 4 * job["frames"], w * h * 4)
            process.stdin.close()
            if await asyncio.to_thread(process.wait) != 0:
                raise RuntimeError("FFmpeg 編碼失敗")
        finally:
            if process.poll() is None:
                process.kill()


def write_mix(pcm, destination, samples):
    """將 AAC 編碼前的取樣無損封裝，複核此選段實際解出的浮點內容。"""
    if pcm.stat().st_size != samples * 8:
        raise ValueError("劇院輸出的聲音取樣數不符")
    command = ["ffmpeg", "-nostdin", "-loglevel", "error", "-xerror"]
    subprocess.run([*command, "-f", "f32le", "-ar", "48000", "-ac", "2", "-i", str(pcm),
                    "-c:a", "pcm_f32le", "-rf64", "auto", str(destination)], check=True)
    expected = hashlib.sha256()
    with pcm.open("rb") as f:
        while block := f.read(1024 * 1024):
            expected.update(block)
    decoded = subprocess.check_output([
        *command, "-i", str(destination), "-map", "0:a:0", "-c:a", "pcm_f32le",
        "-f", "hash", "-hash", "sha256", "-"
    ], text=True).strip()
    if decoded != "SHA256=" + expected.hexdigest():
        raise ValueError("WAV 重讀後的聲音與劇院混音不同")


def check_output(path, job, audio_seconds):
    info = json.loads(subprocess.check_output([
        "ffprobe", "-v", "error", "-count_frames", "-show_streams", "-of", "json", str(path)
    ]))
    streams = {s["codec_type"]: s for s in info["streams"]}
    video = streams["video"]
    seconds = job["frames"] / job["meta"]["fps"]
    if (video["codec_name"] != "h264" or int(video["nb_read_frames"]) != job["frames"]
            or [video["width"], video["height"]] != [job["width"], job["height"]]
            or abs(float(video["duration"]) - seconds) > 0.001):
        raise ValueError("輸出影片的編碼、格數、尺寸或片長不符")
    if (video.get("color_range") != "tv" or any(video.get(key) != "bt709"
            for key in ("color_space", "color_primaries", "color_transfer"))):
        raise ValueError("影片色彩標記必須完整指定 BT.709 和有限範圍")
    audio = streams.get("audio")
    if audio_seconds is None:
        if audio:
            raise ValueError("無聲匯出包含非預期的音軌")
    elif (not audio or audio["codec_name"] != "aac" or int(audio["sample_rate"]) != 48000
          or audio["channels"] != 2 or int(audio["nb_read_frames"]) <= 0
          or abs(float(audio["duration"]) - audio_seconds) > 0.025):
        raise ValueError("輸出音訊缺失、長度不符或不是 48 kHz 雙聲道 AAC")


def make_job(args):
    if args.fixture:
        folder = REPO_ROOT / "scripts/fixtures/orbit"
    else:
        entries = json.loads(MANIFEST_PATH.read_text(encoding="utf-8"))["videos"]
        if args.video not in [v["id"] for v in entries] or Path(args.video).name != args.video:
            raise ValueError("請指定 videos/manifest.json 中的影片 ID")
        folder = REPO_ROOT / "videos" / args.video
    meta = json.loads((folder / "meta.json").read_text(encoding="utf-8"))
    subs = folder / "subtitles.json"
    subtitles = json.loads(subs.read_text(encoding="utf-8")) if subs.exists() else []
    if not args.fixture and meta["id"] != args.video:
        raise ValueError("影片 ID 與 meta.json 不一致")
    start, scale = args.start, args.scale
    storyboard = getattr(args, "storyboard", False)
    if storyboard:
        # 試映片可以只佔分鏡的一段，依各自的時間軸驗證選段。
        meta["duration"] = meta.get("storyboardDuration", meta["duration"])
    duration = args.duration if args.duration is not None else meta["duration"] - start
    if storyboard and not (folder / "storyboard.js").is_file():
        raise ValueError("這支影片沒有提供 storyboard.js 動態分鏡")
    fps = 12 if storyboard else meta.get("fps", 60)
    if not all(math.isfinite(n) and n > 0 for n in (scale, duration, fps, meta["duration"])):
        raise ValueError("長度、幀率與縮放倍率必須為正數")
    if not math.isfinite(start) or start < 0 or start + duration > meta["duration"] + 1e-9:
        raise ValueError("指定區間超出影片範圍")
    width, height = (math.floor(meta[k] * scale / 2 + 0.5) * 2 for k in ("width", "height"))
    if not (2 <= width <= 8192 and 2 <= height <= 8192):
        raise ValueError("輸出寬高需介於 2 和 8192 像素之間")
    frames = math.ceil(duration * fps - 1e-9)
    if frames < 1 or round(duration * 48000) < 1:
        raise ValueError("指定區間太短")
    meta["fps"] = fps
    job = dict(baseUrl="./" + folder.relative_to(REPO_ROOT).as_posix(), meta=meta, subtitles=subtitles,
               width=width, height=height, start=start, frames=frames,
               storyboard=storyboard, burn=not (args.no_subtitles or storyboard))
    grid = getattr(args, "sample_grid", None)
    if grid:
        if grid not in (2, 3, 4) or max(width, height) * grid > 8192:
            raise ValueError("超取樣每軸限 2、3 或 4 倍，內部寬高最多 8192 像素")
        job["sampleGrid"] = grid
    return job, duration


async def render(args):
    # 由事件迴圈取消任務，讓 Playwright、FFmpeg 和暫存檔都能正常清理。
    if sys.platform != "win32":
        asyncio.get_running_loop().add_signal_handler(signal.SIGTERM, asyncio.current_task().cancel)
    output = (REPO_ROOT / args.output).resolve()
    if not output.is_relative_to(REPO_ROOT) or output.suffix.lower() != ".mp4":
        raise ValueError("請指定儲存庫內的 .mp4 輸出路徑")
    for tool in ("ffmpeg", "ffprobe"):
        if not shutil.which(tool):
            raise RuntimeError(f"找不到 {tool}，請安裝 FFmpeg")
    job, duration = make_job(args)
    bgm = getattr(args, "bgm_wav", None)
    if bgm and (args.no_audio or job["storyboard"]):
        raise ValueError("無聲模式不能指定配樂母帶")
    mix = output.with_suffix(".mix.wav") if getattr(args, "save_mix", False) else None
    if mix:
        if args.no_audio or job["storyboard"]:
            raise ValueError("無聲模式不能另存電影混音")
        if mix.is_symlink() or (mix.exists() and not mix.is_file()) or (bgm and (REPO_ROOT / bgm).resolve() == mix):
            raise ValueError("電影混音輸出不可與配樂來源相同或指向非一般檔案")
    bgm_url = original_mix(job, bgm) if bgm else None
    aac_kbps = getattr(args, "aac_kbps", 192)
    print(f"{job['baseUrl']} · {job['width']}×{job['height']} · {job['meta']['fps']} fps · "
          f"{job['frames']} 格 · 從 {job['start']} 秒起算", flush=True)
    if "sampleGrid" in job:
        n = job["sampleGrid"]
        print(f"  主場景 {job['width']*n}×{job['height']*n}，每個輸出像素取 {n*n} 個樣本", flush=True)
    output.parent.mkdir(parents=True, exist_ok=True)
    # 在目的地所在的檔案系統建立暫存檔，完整驗證後才原子取代成品。
    with TemporaryDirectory(prefix=".codereel-", dir=output.parent) as tmp:
        path = Path(tmp, "render.mp4")
        audio = None
        async with render_page(gl_egl=getattr(args, "gl_egl", False)) as (page, server):
            cache = None
            if getattr(args, "frame_cache", None):
                server.files = set()
            await page.evaluate(SETUP, {**job, "sink": server.sink})
            if server.files is not None:
                # 設定、解碼完成後凍結資產清單。音訊仍依每次的內容從零開始混合。
                files = server.files
                server.files = None
                cache = FrameCache(args.frame_cache, job, files, SETUP,
                                   page.context.browser.version, getattr(args, "gl_egl", False))
            if not args.no_audio and not job["storyboard"]:
                source = "WAV 母帶" if bgm_url else "原片設定"
                print(f"  混合 48 kHz 雙聲道音訊 · {source} · AAC {aac_kbps} kb/s", flush=True)
                audio = Path(tmp, "audio.f32le")
                samples = round(duration * 48000)
                with audio.open("wb") as file:
                    await transfer(page, server, "audio", file, samples * 8, 48000 * 8,
                                   {"offset": round(args.start * 48000), "samples": samples, "bgmWav": bgm_url})
            await encode(page, server, job, audio, path, cache, getattr(args, "crf", 16), aac_kbps)
        await asyncio.to_thread(check_output, path, job, duration if audio else None)
        if mix:
            wav = Path(tmp, "render.mix.wav")
            await asyncio.to_thread(write_mix, audio, wav, samples)
            wav.replace(mix)
            print(f"  逐取樣核對通過 {mix}", flush=True)
        path.replace(output)
    print(f"完成並驗證 {output}")


def main():
    parser = argparse.ArgumentParser(description=__doc__, epilog="畫面取樣時間為開始秒數加影格序號除以原片幀率。"
                                     "不足一格的尾段以一格輸出。需要 Playwright、Chromium 及含 libx264 的 FFmpeg。")
    source = parser.add_mutually_exclusive_group(required=True)
    source.add_argument("--video", metavar="ID", help="片庫影片 ID，例如 005-media-bgm-showcase")
    source.add_argument("--fixture", action="store_true", help="改用 scripts/fixtures/orbit 的 3D 校準場景")
    parser.add_argument("--output", type=Path, required=True, help="儲存庫內的 MP4 路徑，相對於專案根目錄。成功後取代同名檔")
    parser.add_argument("--start", type=float, default=0, help="起始秒數，預設 0")
    parser.add_argument("--duration", type=float, help="選段長度（秒），預設到片尾")
    parser.add_argument("--scale", type=float, default=1, help="輸出尺寸倍率，預設 1，寬高取最近偶數")
    parser.add_argument("--sample-grid", type=int, choices=(2, 3, 4),
                        help="支援超取樣的影片可指定主場景每軸取樣倍率，輸出尺寸不變")
    parser.add_argument("--frame-cache", type=Path, help="續算用的無損 PNG 資料夾，限 renders 下的子目錄")
    parser.add_argument("--crf", type=int, choices=range(52), default=16, metavar="0–51",
                        help="H.264 固定品質參數，愈小品質愈高，預設 16")
    parser.add_argument("--gl-egl", action="store_true", help="選用本機 EGL 後端離線算圖，需已安裝相容驅動")
    parser.add_argument("--storyboard", action="store_true", help="改繪同目錄的 storyboard.js，12 fps 無聲無字幕")
    parser.add_argument("--bgm-wav", type=Path, help="以全長 48 kHz 雙聲道 PCM WAV 取代片內 bgm.src 進行混音")
    parser.add_argument("--aac-kbps", type=int, choices=(128, 160, 192, 224, 256, 320), default=192,
                        help="匯出 AAC 位元率，預設 192 kb/s")
    parser.add_argument("--save-mix", action="store_true",
                        help="同時將 AAC 編碼前的 48 kHz 雙聲道浮點混音存成同名 .mix.wav，成功後取代同名檔")
    parser.add_argument("--no-audio", action="store_true", help="省略混音與 AAC 音軌")
    parser.add_argument("--no-subtitles", action="store_true", help="不燒錄字幕，保留分鏡及混音原有的字幕時間")
    args = parser.parse_args()
    try:
        asyncio.run(render(args))
    except (KeyboardInterrupt, asyncio.CancelledError):
        sys.exit("算圖已取消")
    except Exception as exc:
        sys.exit(f"算圖失敗，{exc}")


if __name__ == "__main__":
    main()
