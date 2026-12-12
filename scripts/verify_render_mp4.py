"""執行 python3 scripts/verify_render_mp4.py，實際解碼 CLI 成品並檢查中途取消。"""

import array
import json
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
        "frame=media_type,best_effort_timestamp_time", "-of", "json", str(output)
    ]))
    frames = [f for f in info["frames"] if f["media_type"] == "video"]
    assert any(f["media_type"] == "audio" for f in info["frames"]) == audio
    count, fps = expected
    assert len(frames) == count
    assert all(abs(float(f["best_effort_timestamp_time"]) - i / fps) < 0.001 for i, f in enumerate(frames))
    decode = ["ffmpeg", "-v", "error", "-xerror", "-i", str(output)]
    if audio:
        samples = array.array("f")
        samples.frombytes(subprocess.check_output(decode + ["-vn", "-ac", "1", "-f", "f32le", "-"]))
        assert max(map(abs, samples)) > 0.001, "混音不應全為靜音"
    return subprocess.check_output(decode + ["-an", "-vf", "scale=96:54", "-pix_fmt", "gray", "-f", "rawvideo", "-"])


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

        check_cancel(path)
        print("取消算圖後保留原檔並清理暫存通過")


if __name__ == "__main__":
    main()
