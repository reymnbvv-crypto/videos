"""執行 python3 scripts/verify_render_mp4.py，實際解碼 CLI 成品並檢查中途取消。"""

import array
import json
import math
import signal
import subprocess
import sys
import time
from pathlib import Path
from tempfile import TemporaryDirectory

from verify import REPO_ROOT


def render(output, args, expected, audio):
    subprocess.run([sys.executable, "scripts/render_mp4.py", "--output", str(output),
                    "--scale", "0.25", *args], cwd=REPO_ROOT, check=True, timeout=180)
    info = json.loads(subprocess.check_output([
        "ffprobe", "-v", "error", "-show_frames", "-show_entries",
        "frame=media_type,best_effort_timestamp_time,color_range,color_space,color_primaries,color_transfer",
        "-of", "json", str(output)
    ]))
    frames = [f for f in info["frames"] if f["media_type"] == "video"]
    assert any(f["media_type"] == "audio" for f in info["frames"]) == audio
    count, fps = expected
    assert len(frames) == count
    assert all(f.get("color_range") == "tv" and all(f.get(k) == "bt709" for k in
               ("color_space", "color_transfer", "color_primaries")) for f in frames)
    assert all(abs(float(f["best_effort_timestamp_time"]) - i / fps) < 0.001 for i, f in enumerate(frames))
    decode = ["ffmpeg", "-v", "error", "-xerror", "-i", str(output)]
    if audio:
        samples = array.array("f")
        samples.frombytes(subprocess.check_output(decode + ["-vn", "-ac", "1", "-f", "f32le", "-"]))
        assert max(map(abs, samples)) > 0.001, "混音不應全為靜音"
    return subprocess.check_output(decode + ["-an", "-vf", "scale=96:54", "-pix_fmt", "gray", "-f", "rawvideo", "-"])


def check_original_mix(output):
    # 片頭兩秒用 439 Hz，之後改為 997 Hz，能同時檢查選段、中文檔名和混音來源。
    wav = output.with_name("測試 # 音.wav")
    subprocess.run([
        "ffmpeg", "-loglevel", "error", "-f", "lavfi",
        "-i", "sine=frequency=439:duration=2:sample_rate=48000",
        "-f", "lavfi", "-i", "sine=frequency=997:duration=178:sample_rate=48000",
        "-filter_complex", "[0:a][1:a]concat=n=2:v=0:a=1", "-ac", "2", "-c:a", "pcm_s24le", str(wav),
    ], check=True, timeout=30)
    original = output.read_bytes()
    film = ["--video", "009-paper-whale"]
    for args, reason in [
        (["--fixture"], "沒有可替換的自帶配樂"),
        (film + ["--no-audio"], "無聲模式"),
        (film + ["--storyboard"], "無聲模式"),
        (["--video", "010-cloud-city"], "與原片等長"),
    ]:
        proc = subprocess.run([sys.executable, "scripts/render_mp4.py", "--bgm-wav", str(wav),
                               "--output", str(output), "--duration", ".2", *args],
                              cwd=REPO_ROOT, capture_output=True, text=True, timeout=30)
        assert proc.returncode and reason in proc.stderr, proc.stderr
        assert output.read_bytes() == original
    # 同一個選段另存浮點混音，必須在 AAC 之前開始且沒有 AAC 補白。
    mix = output.with_suffix(".mix.wav")
    assert not mix.exists()
    for args in (["--no-audio"], ["--storyboard"]):
        proc = subprocess.run([sys.executable, "scripts/render_mp4.py", *film, *args,
                               "--save-mix", "--output", str(output), "--duration", ".2"],
                              cwd=REPO_ROOT, capture_output=True, text=True, timeout=30)
        assert proc.returncode and "無聲模式" in proc.stderr
        assert output.read_bytes() == original and not mix.exists()
    conflict = wav.with_name(wav.stem + ".mix.wav")
    conflict.write_bytes(b"source")
    proc = subprocess.run([sys.executable, "scripts/render_mp4.py", *film, "--save-mix", "--bgm-wav",
                           str(conflict), "--output", str(wav.with_suffix(".mp4")), "--duration", ".2"],
                          cwd=REPO_ROOT, capture_output=True, text=True, timeout=30)
    assert proc.returncode and "配樂來源相同" in proc.stderr
    assert conflict.read_bytes() == b"source"
    render(output, film + ["--start", "2", "--duration", ".2", "--bgm-wav", str(wav),
                            "--aac-kbps", "320", "--save-mix"], (12, 60), True)
    stream, = json.loads(subprocess.check_output([
        "ffprobe", "-v", "error", "-show_streams", "-of", "json", str(mix)
    ]))["streams"]
    assert stream["codec_name"] == "pcm_f32le" and stream["sample_rate"] == "48000"
    assert stream["channels"] == 2 and int(stream["duration_ts"]) == 9600
    raw = array.array("f")
    raw.frombytes(subprocess.check_output([
        "ffmpeg", "-v", "error", "-xerror", "-i", str(mix), "-ac", "1", "-f", "f32le", "-"
    ]))
    assert len(raw) == 9600
    samples = array.array("f")
    samples.frombytes(subprocess.check_output([
        "ffmpeg", "-v", "error", "-i", str(output), "-vn", "-ac", "1", "-f", "f32le", "-"
    ]))
    delta = sum((x-y)**2 for x, y in zip(raw, samples))
    assert delta < .03*sum(x*x for x in raw), "無損混音與 AAC 的取樣沒有對齊"
    segment = samples[1440:8640]
    energy = sum(x*x for x in segment)
    def power(frequency):
        omega = 2 * math.pi * frequency / 48000
        return sum(sum(x * wave(i*omega) for i, x in enumerate(segment)) ** 2
                   for wave in (math.sin, math.cos)) / (len(segment) * energy)
    assert power(997) > .4 and power(439) < .01, "配樂來源或起始時間錯誤"


def check_sample_grid(output):
    # 超取樣由各片明示支援。拒絕不支援的影片或尺寸時，已完成的檔案須原封不動。
    original = output.read_bytes()
    for args, reason in [([], "不支援指定的超取樣倍率"), (["--scale", "3"], "最多 8192")]:
        proc = subprocess.run([sys.executable, "scripts/render_mp4.py", "--fixture",
                               "--output", str(output), "--duration", ".1", "--sample-grid", "4", *args],
                              cwd=REPO_ROOT, capture_output=True, text=True, timeout=90)
        assert proc.returncode and reason in proc.stderr, proc.stderr
        assert output.read_bytes() == original


def check_cancel(output):
    original = output.read_bytes()
    with subprocess.Popen([sys.executable, "scripts/render_mp4.py", "--output", str(output),
                           "--video", "001-quantum-superposition", "--no-audio", "--scale", "0.25"],
                          cwd=REPO_ROOT) as process:
        try:
            # 等 FFmpeg 已開啟暫存成品才中斷，確認舊檔仍完整保留。
            for _ in range(400):
                if any(output.parent.glob(".codereel-*/render.mp4")):
                    break
                assert process.poll() is None
                time.sleep(0.05)
            else:
                raise TimeoutError("未開始逐格編碼")
            process.send_signal(signal.SIGINT)
            assert process.wait(timeout=15) != 0
        finally:
            if process.poll() is None:
                process.kill()
    assert output.read_bytes() == original and not list(output.parent.glob(".codereel-*"))


def check_quality(output, source):
    from inspect_quality import measure

    fps, count, delta = measure(output, source, 0, False)
    assert fps == 24 and count == 9 and all(.90 < q <= 1 for q in delta["ssim"])
    # 解碼一個 5 格、縮圖的選段，無損編碼後核對第二次解碼與參考格的亮度完全一致。
    selection = output.with_name("trimmed.mp4")
    subprocess.run(["ffmpeg", "-nostdin", "-v", "error", "-xerror", "-i", str(output),
                    "-vf", "trim=start_frame=2:end_frame=7,setpts=PTS-STARTPTS,scale=224:126:flags=lanczos,fps=24",
                    "-c:v", "libx264", "-crf", "0", "-colorspace", "bt709", "-pix_fmt", "yuv420p", "-an",
                    str(selection)], check=True)
    _, frames, same = measure(selection, output, 2, False)
    assert frames == 5 and all(x == 1 for x in same["ssim"]) and all(math.isinf(x) for x in same["psnr"])
    assert min(measure(selection, output, 1, False)[2]["ssim"]) < .9999
    for movie, ref, first in [(selection, output, 5), (output, selection, 0), (output, source, 1)]:
        try:
            measure(movie, ref, first, False)
        except (ValueError, FileNotFoundError):
            pass
        else:
            raise AssertionError((movie, ref, first))


def check_screening_source(output, cache):
    from mp4_tracks import stream_hash
    from inspect_quality import measure
    from screening_mp4 import checked_frames, inspect, screening_inputs, transcode

    meta = dict(width=480, height=270, fps=24, duration=.375)
    frames = checked_frames(cache, meta, 9)
    reference = output.with_name("lossless.mp4")
    # 多執行緒 x264 的位元分配可能有別。核對進入編碼器前的全部 YUV 樣本以及封裝後的 AAC。
    def raw(source, size, images=None):
        inputs, vf, _ = screening_inputs(source, size, images)
        return subprocess.check_output([
            "ffmpeg", "-nostdin", "-v", "error", "-xerror", *inputs, "-map", "0:v:0", "-vf", vf,
            "-fps_mode", "passthrough", "-pix_fmt", "yuv420p", "-c:v", "rawvideo", "-f", "rawvideo", "-",
        ])

    subprocess.run(["ffmpeg", "-nostdin", "-v", "error", "-xerror", "-framerate", "24", "-i",
                    str(cache / "%06d.png"), "-i", str(output), "-map", "0:v:0", "-map", "1:a:0",
                    "-vf", "scale=out_color_matrix=bt709", "-colorspace", "bt709", "-c:v", "libx264",
                    "-crf", "0", "-pix_fmt", "yuv420p", "-c:a", "copy", str(reference)], check=True)
    for w, h in [(480, 270), (224, 126)]:
        before = raw(output, [w, h], frames)
        assert len(before) == w * h * 9 * 3 // 2 and before == raw(reference, [w, h])
        direct = output.with_name(f"direct-{w}.mp4")
        transcode(output, direct, [w, h], 440, detailed=True, frames=frames)
        assert stream_hash(direct, audio_only=True) == stream_hash(output, audio_only=True)
        assert min(measure(direct, cache, 0, False)[2]["ssim"]) > .90
        inspect(direct, meta, w / 480)
    print("網站版從 PNG 直接轉檔的原始像素與無損封裝相符，AAC 沿用母帶")


def bad_screening_source(folder, count=9, width=480):
    from screening_mp4 import checked_frames

    try:
        checked_frames(folder, dict(width=width, height=270, fps=24), count)
    except ValueError:
        return
    raise AssertionError("網站轉檔接受了有誤的快取")


def check_resume(output, reference):
    original = output.read_bytes()
    root = REPO_ROOT / "renders"
    root.mkdir(exist_ok=True)
    with TemporaryDirectory(dir=root) as tmp:
        cache = Path(tmp) / "frames"
        args = ["--fixture", "--start", "2.4", "--duration", "0.375", "--frame-cache", str(cache)]
        with subprocess.Popen([sys.executable, "scripts/render_mp4.py", "--output", str(output),
                               "--scale", "0.25", *args], cwd=REPO_ROOT) as process:
            try:
                for _ in range(4000):
                    if list(cache.glob("*/000001.png")):
                        break
                    assert process.poll() is None
                    time.sleep(0.01)
                else:
                    raise TimeoutError("未寫入快取")
                process.send_signal(signal.SIGINT)
                assert process.wait(timeout=15) != 0
            finally:
                if process.poll() is None:
                    process.kill()
        first = next(cache.glob("*/000000.png"))
        saved = first.stat().st_mtime_ns
        assert output.read_bytes() == original and not list(output.parent.glob(".codereel-*"))
        assert render(output, args, (9, 24), True) == reference
        assert len(list(cache.glob("*/*.png"))) == 9 and first.stat().st_mtime_ns == saved

        check_screening_source(output, first.parent)
        bad_screening_source(first.parent, count=8)
        bad_screening_source(first.parent, width=482)
        bad_screening_source(cache)

        # 刻意模擬中間一格截斷，另一格錯置，檢查兩段缺口與後續影格的時間。
        lost = first.with_name("000002.png")
        misplaced = first.with_name("000006.png")
        lost.write_bytes(lost.read_bytes()[:51])
        bad_screening_source(first.parent)
        misplaced.write_bytes(first.read_bytes())
        last = first.with_name("000008.png")
        untouched = last.stat().st_mtime_ns
        assert render(output, args + ["--no-audio"], (9, 24), False) == reference
        assert last.stat().st_mtime_ns == untouched and first.stat().st_mtime_ns == saved
        check_quality(output, first.parent)
        print("量測逐格快取、等比例無損選段、錯一格和參照長度測試通過")
        changed = args + ["--no-subtitles", "--no-audio", "--crf", "14"]
        render(output, changed, (9, 24), False)
        assert len(list(cache.glob("*/000000.png"))) == 2


def main():
    with TemporaryDirectory(dir=REPO_ROOT) as tmp:
        path = Path(tmp, "clip.mp4")
        orbit = render(path, ["--fixture", "--start", "2.4", "--duration", "0.375"], (9, 24), True)
        size = 96 * 54
        assert sum(abs(a - b) for a, b in zip(orbit[:size], orbit[-size:])) > size
        print("3D 場景有動態，24 fps 影格與音效通過")

        # 原片 2 秒處有字幕，片頭沒有，可同時驗證選段使用原片時間。
        args = ["--video", "005-media-bgm-showcase", "--start", "2", "--duration", "0.2"]
        mixed = render(path, args, (12, 60), True)
        raw = render(path, args + ["--no-subtitles", "--no-audio"], (12, 60), False)
        bottom = slice(44 * 96, size)
        assert sum(abs(a - b) for a, b in zip(mixed[bottom], raw[bottom])) > 1000
        print("60 fps 含圖文與配樂片段、原片字幕時間、無字幕與無音軌通過")

        board = ["--video", "009-paper-whale", "--storyboard", "--start", "103.5", "--duration", "1"]
        draft = render(path, board, (12, 12), False)
        assert sum(abs(a - b) for a, b in zip(draft[:size], draft[-size:])) > size
        print("12 fps 動態分鏡依原片時間選段，無聲、無燒錄字幕")

        check_resume(path, orbit)
        print("中止後從 PNG 續算、偵測截斷及錯置、補格不重畫、設定分離通過")
        check_original_mix(path)
        print("全長 PCM 母帶、浮點電影混音、編碼音調、選段和無聲限制通過")
        check_sample_grid(path)
        print("不支援的場景和超限尺寸拒絕超取樣且保留原檔")
        check_cancel(path)
        print("取消算圖後保留原檔並清理暫存通過")


if __name__ == "__main__":
    main()
