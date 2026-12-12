"""將《紙鯨》與可修改的五秒教學做成獨立練習包，不更動正式片庫。"""

import argparse
import json
from pathlib import Path
import re
import shutil
import subprocess
import sys
from tempfile import TemporaryDirectory
from zipfile import ZIP_DEFLATED, ZIP_STORED, ZipFile

from mp4_tracks import stream_hash
from screening_mp4 import inspect, timestamp
from verify import REPO_ROOT, validate_bgm_library, validate_manifest_and_files

FILM = "009-paper-whale"
LESSON = "010-fold-river"
# 只取片庫、說明和兩部片需要的檔案，保留內建元件的授權。
INPUTS = [
    "app", "engine", "library/bgm", "styles.css", "docs", f"videos/{FILM}",
    "scripts/fixtures/orbit", "scripts/benchmark.js", "scripts/benchmark-webgl.js",
    *[f"scripts/{name}.py" for name in (
        "benchmark", "render_mp4", "verify", "version_video", "screening_mp4", "mp4_tracks"
    )],
]


def read(path):
    return path.read_text(encoding="utf-8")


def write(path, text):
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(text, encoding="utf-8", newline="\n")


def copy_studio(folder):
    # 不把本機額外放入的素材或工作區文件收入壓縮檔。
    paths = subprocess.check_output(["git", "ls-files", "-z", "--", *INPUTS], cwd=REPO_ROOT)
    for name in paths.decode("utf-8").split("\0"):
        if not name or any(part.startswith(".") for part in Path(name).parts):
            continue
        src = REPO_ROOT / name
        if not src.resolve().is_relative_to(REPO_ROOT) or src.is_symlink():
            raise ValueError(f"請確認教學素材路徑 {name}")
        target = folder / name
        target.parent.mkdir(parents=True, exist_ok=True)
        shutil.copyfile(src, target)
    # 只在副本中移除網路字型，讓無網路的教室也能載入。
    lines = read(REPO_ROOT / "index.html").splitlines()
    write(folder / "index.html", "".join(s + "\n" for s in lines if 'href="https://fonts.' not in s))


def register_lesson(folder):
    # 讀者貼進編輯器的範例就是實際跑過的程式與參數。
    text = read(folder / "docs/cinematics/MODELING.md")
    meta, cues = [json.loads(block) for block in re.findall(r"```json\n(.*?)\n```", text, re.S)]
    if (meta["id"], meta["duration"], meta["fps"]) != (LESSON, 5, 60):
        raise ValueError("請同步建模教學與五秒練習規格")
    videos = folder / "videos"
    manifest = json.loads(read(REPO_ROOT / "videos/manifest.json"))
    film, = [entry for entry in manifest["videos"] if entry["id"] == FILM]
    manifest["videos"] = [meta, film]
    for file, data in [("manifest.json", manifest), (f"{LESSON}/meta.json", meta),
                       (f"{LESSON}/subtitles.json", cues)]:
        write(videos / file, json.dumps(data, ensure_ascii=False, indent=2) + "\n")
    rows = json.loads(read(videos / FILM / "subtitles.json"))
    blocks = []
    for i, cue in enumerate(rows, 1):
        interval = " --> ".join(timestamp(cue[key]).replace(".", ",") for key in ("start", "end"))
        blocks.append(f"{i}\n{interval}\n{cue['text']}\n")
    write(folder.parent / "Paper-Whale.zh-Hant.srt", "\ufeff" + "\n".join(blocks))
    return meta


def render_pair(studio, meta):
    lab = studio.parent / "Lab"
    lab.mkdir()
    script = studio / "videos" / LESSON / "video.js"
    original = read(studio / "docs/examples/FOLD.js")
    if original.count("* .92 * k") != 1:
        raise ValueError("範例摺角已改動，請同步調整對照組與 START.html")
    for label, code in [("Fold", original), ("Shallow", original.replace("* .92 * k", "* .48 * k"))]:
        write(script, code)
        movie = lab / f"{label}.mp4"
        subprocess.run([sys.executable, "scripts/render_mp4.py", "--video", LESSON,
                        "--no-subtitles", "--output", f"renders/{label}.mp4"], cwd=studio, check=True)
        src = studio / "renders" / movie.name
        if label == "Fold":
            src.replace(movie)
        else:
            # 兩次即時音效的雜訊取樣可能不同。固定用第一遍的 AAC，讓讀者只比較角度。
            subprocess.run(["ffmpeg", "-nostdin", "-v", "error", "-xerror", "-i", str(src),
                            "-i", str(lab / "Fold.mp4"), "-map", "0:v:0", "-map", "1:a:0",
                            "-c", "copy", "-movflags", "+faststart", str(movie)], check=True)
            inspect(movie, meta, 1)
        subprocess.run(["ffmpeg", "-nostdin", "-v", "error", "-xerror", "-ss", "2.90", "-i", str(movie),
                        "-frames:v", "1", "-vf", "scale=1280:720:flags=lanczos", "-q:v", "2",
                        str(movie.with_suffix(".jpg"))], check=True)
    shutil.copyfile(studio / "docs/examples/FOLD.js", script)
    a = stream_hash(lab / "Fold.mp4", audio_only=True)
    b = stream_hash(lab / "Shallow.mp4", audio_only=True)
    if not a or a != b:
        raise RuntimeError("練習片的兩條音軌不同")


def build(output):
    validate_manifest_and_files(FILM, validate_bgm_library())
    output.parent.mkdir(parents=True, exist_ok=True)
    with TemporaryDirectory(dir=output.parent, prefix=".practice-") as tmp:
        folder = Path(tmp, "Paper-Whale")
        studio = folder / "Studio"
        copy_studio(studio)
        meta = register_lesson(studio)
        shutil.copyfile(REPO_ROOT / "scripts/fixtures/lesson/START.html", folder / "START.html")
        render_pair(studio, meta)
        path = Path(tmp, "practice.zip")
        with ZipFile(path, "w") as archive:
            for src in sorted(folder.rglob("*")):
                parts = src.relative_to(folder).parts
                if not src.is_file() or "renders" in parts or "__pycache__" in parts:
                    continue
                compressed = src.suffix in (".mp4", ".mp3", ".jpg", ".webp", ".pdf")
                archive.write(src, src.relative_to(tmp), ZIP_STORED if compressed else ZIP_DEFLATED)
        with ZipFile(path) as archive:
            broken = archive.testzip()
            if broken:
                raise RuntimeError(f"壓縮包檢查失敗 {broken}")
        if output.exists():
            raise FileExistsError(output)
        path.replace(output)
    print(f"練習包已驗證　{output}　{output.stat().st_size:,} bytes")


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--output", type=Path, default=Path("renders/Paper-Whale-Studio.zip"))
    args = parser.parse_args()
    output = (REPO_ROOT / args.output).resolve()
    if not output.is_relative_to(REPO_ROOT) or output.suffix.lower() != ".zip" or output.exists():
        parser.error("請指定專案內尚不存在的 .zip 檔案")
    build(output)


if __name__ == "__main__":
    main()
