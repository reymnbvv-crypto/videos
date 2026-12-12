#!/usr/bin/env python3
"""把逐格成片製成網站播放檔或原畫質離線版，保留原幀率、AAC 和可切換的字幕。"""

import argparse
from html import escape
import json
import math
from pathlib import Path
import re
import subprocess
from tempfile import TemporaryDirectory

from benchmark import inspect_clip
from mp4_tracks import offline_copy, stream_hash
from verify import CHROME_PATH, MANIFEST_PATH, REPO_ROOT, media_version, start_temp_server, sync_playwright


def chapters(video_id):
    # 只取時間表，不建立場景。播放時連影片模組都不必載入。
    server, port = start_temp_server(REPO_ROOT)
    try:
        with sync_playwright() as p:
            browser = p.chromium.launch(executable_path=CHROME_PATH)
            page = browser.new_page()
            page.goto(f"http://127.0.0.1:{port}/videos/manifest.json")
            rows = page.evaluate("""async id => {
                const mod = await import('/videos/' + id + '/video.js');
                return (mod.chapters || []).map(({start, end, title}) => ({start, end, title}));
            }""", video_id)
            browser.close()
            return rows
    finally:
        server.shutdown()
        server.server_close()


def timestamp(seconds):
    s, ms = divmod(round(seconds * 1000), 1000)
    h, s = divmod(s, 3600)
    m, s = divmod(s, 60)
    return f"{h:02}:{m:02}:{s:02}.{ms:03}"


def webvtt(rows, duration, field="text"):
    lines = ["WEBVTT\n"]
    for i, row in enumerate(rows):
        start = row["start"]
        end = row.get("end")
        if end is None:
            end = rows[i + 1]["start"] if i + 1 < len(rows) else duration
        text = str(row[field]).replace("**", "").strip()
        if not (0 <= start < end <= duration and text) or (i and start < rows[i - 1]["start"]):
            raise ValueError(f"字幕或分鏡時間有誤 {row}")
        lines.append(f"{timestamp(start)} --> {timestamp(end)}\n{escape(text, quote=False)}\n")
    return "\n".join(lines)


def inspect(path, meta, scale):
    stats = dict(duration=meta["duration"], bytes=path.stat().st_size, scale=scale, frameBased=True)
    inspect_clip(path, stats, meta)
    if stats["video"] != "h264" or stats["audio"] != "aac":
        raise ValueError("需要 H.264 和 AAC 的逐格 MP4")
    print(f"{path.name}　{stats['width']}×{stats['height']}，{stats['frames']} 格，"
          f"最大 PTS 偏差 {stats['maxPtsErrorMs']} ms，{stats['bytes']:,} bytes", flush=True)
    return stats


def checked_frames(path, meta, count):
    from frame_cache import valid_frame

    folder = (REPO_ROOT / path).resolve()
    root = (REPO_ROOT / "renders").resolve()
    if (not root.is_relative_to(REPO_ROOT) or not folder.is_relative_to(root)
            or not re.fullmatch(r"[0-9a-f]{64}", folder.name) or not folder.is_dir()
            or len(list(folder.glob("*.png"))) != count):
        raise ValueError("請指定 renders 下存放 000000.png 的完整快取，格數需與影片一致")
    for i in range(count):
        frame = folder / f"{i:06d}.png"
        if not valid_frame(frame, (meta["width"], meta["height"]), i):
            raise ValueError(f"快取的第 {i} 格來源、完整性、序號或尺寸有誤")
    print(f"將從 {count} 張無損 PNG 編碼畫面，沿用 MP4 音軌", flush=True)
    return folder, meta["fps"]


def screening_inputs(source, size, frames=None):
    # 依照 render_mp4.py 與 inspect_quality.py 的色彩與縮放順序，避開母帶的有損壓縮。
    inputs, convert, audio = ["-i", str(source)], "", "0:a:0"
    if frames:
        folder, fps = frames
        inputs = ["-f", "image2", "-framerate", str(fps), "-start_number", "0", "-start_number_range", "1",
                  "-i", str(folder / "%06d.png"), "-i", str(source)]
        convert = "scale=out_color_matrix=bt709,format=yuv420p,"
        audio = "1:a:0"
    vf = (f"{convert}scale={size[0]}:{size[1]}:flags=lanczos,"
          "setparams=range=limited:color_primaries=bt709:color_trc=bt709:colorspace=bt709")
    return inputs, vf, audio


def transcode(source, output, size, bitrate, *, detailed=False, frames=None):
    # 分析整部片的動作，把更多位元分給雨絲與泡沫。每兩秒至少有一格可供跳轉。
    # animation 預設會倍增參考影格數。在 720p60 下限制為五格，避免要求 H.264 Level 5。
    full = max(size) > 1280
    opts = ["-preset", "veryslow" if detailed else "slow", "-tune", "animation"]
    if detailed:
        opts += ["-x264-params", "rc-lookahead=96:merange=32"]
    maxrate, bufsize = bitrate*4, bitrate*6
    if full:
        # 1920 × 1080、60 fps 每秒最多用到 489,600 個巨集區塊。高階規格 4.2 下留四個參考畫面。
        maxrate, bufsize = min(maxrate, 40000), min(bufsize, 48000)
        opts += ["-level:v", "4.2"]
    elif detailed:
        maxrate, bufsize = min(maxrate, 24000), min(bufsize, 30000)
    inputs, vf, audio = screening_inputs(source, size, frames)
    for n in (1, 2):
        print(f"{size[0]} × {size[1]} 網站播放檔　第 {n} 遍", flush=True)
        command = [
            "ffmpeg", "-nostdin", "-loglevel", "error", "-xerror", *inputs,
            "-map", "0:v:0", "-map_metadata", "-1", "-map_chapters", "-1",
            "-vf", vf,
            "-c:v", "libx264",
            *opts, "-refs", "4" if full else "5", "-bf", "4",
            "-b:v", f"{bitrate}k", "-maxrate", f"{maxrate}k",
            "-bufsize", f"{bufsize}k", "-force_key_frames", "expr:gte(t,n_forced*2)",
            "-pass", str(n), "-passlogfile", str(output.with_suffix(".pass")),
            "-fps_mode", "passthrough", "-pix_fmt", "yuv420p",
            "-colorspace", "bt709", "-color_primaries", "bt709", "-color_trc", "bt709",
        ]
        if n == 1:
            command += ["-an", "-f", "null", "-"]
        else:
            command += ["-map", audio, "-c:a", "copy", "-movflags", "+faststart", str(output)]
        subprocess.run(command, check=True)


def registration(path, video_id, screening):
    # 只替換對應影片的一行。避免改寫手動整理的其他影片與音軌格式。
    content = path.read_text(encoding="utf-8")
    data = json.loads(content)
    entry, = (x for x in data.get("videos", [data]) if x["id"] == video_id)
    entry["screening"] = screening
    lines = content.splitlines(keepends=True)
    key = f'"id": "{video_id}",'
    i, = (ix for ix, line in enumerate(lines) if line.strip() == key)
    indent = lines[i].partition('"')[0]
    start = i + 1
    if lines[start].strip().startswith('"moduleVersion"'):
        start += 1
    if lines[start].strip().startswith('"screening"'):
        lines.pop(start)
    lines.insert(start, f'{indent}"screening": {json.dumps(screening, ensure_ascii=False)},\n')
    new = "".join(lines)
    if json.loads(new) != data:
        raise ValueError(f"不能安全更新 {path}，請確認索引格式")
    return new


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--video", required=True, help="片庫影片 ID")
    parser.add_argument("--input", type=Path, required=True, help="已完成的全長原生 MP4，請勿燒錄字幕")
    mode = parser.add_mutually_exclusive_group()
    mode.add_argument("--bitrate", type=int, default=3600, help="網站版全片平均視訊位元率，單位 kb/s")
    mode.add_argument("--offline", type=Path, help="只製作原畫質離線 MP4，指定新檔名，不更改網站")
    parser.add_argument("--hd-bitrate", type=int, help="另做 1080p 網站版，指定平均視訊位元率 kb/s")
    parser.add_argument("--detailed", action="store_true", help="網站版加長動作搜尋和預讀，適合密集材質與長鏡頭")
    parser.add_argument("--png-source", type=Path, help="直接從相同的原生逐格 PNG 快取編碼網站版，音訊取自 --input")
    args = parser.parse_args()
    if args.offline and (args.hd_bitrate is not None or args.detailed or args.png_source):
        parser.error("--hd-bitrate、--detailed 和 --png-source 僅供網站版使用")
    if args.hd_bitrate is not None and not (args.bitrate < args.hd_bitrate <= 40000):
        parser.error("請將 1080p 平均位元率設為高於 720p 且不超過 40000 kb/s")
    source = (REPO_ROOT / args.input).resolve()
    if not (source.is_relative_to(REPO_ROOT) and source.is_file() and source.suffix.lower() == ".mp4"):
        parser.error("請指定儲存庫中的 MP4")
    if not re.fullmatch(r"[a-z0-9][a-z0-9-]*", args.video) or args.bitrate <= 0:
        parser.error("影片 ID 或位元率無效")
    root = REPO_ROOT / "videos" / args.video
    meta_path = root / "meta.json"
    meta = json.loads(meta_path.read_text(encoding="utf-8"))
    media = root / "media"
    if not media.resolve().is_relative_to(root.resolve()):
        parser.error("請將播放檔保留在影片目錄內")
    if args.hd_bitrate and (sorted([meta["width"], meta["height"]]) != [1080, 1920] or meta["fps"] > 60):
        parser.error("雙畫質請使用 1920 × 1080 或 1080 × 1920 的原生影片，每秒至多 60 格")
    if meta["id"] != args.video or source in {(media / f).resolve() for f in ("screening.mp4", "screening-1080.mp4")}:
        parser.error("無效的影片或與輸出重名")
    scale = min(1, 1280 / max(meta["width"], meta["height"]))
    size = [math.floor(meta[key] * scale / 2 + 0.5) * 2 for key in ("width", "height")]
    if args.offline:
        dest = (REPO_ROOT / args.offline).resolve()
        if not dest.is_relative_to(REPO_ROOT) or dest.suffix.lower() != ".mp4" or dest.exists():
            parser.error("離線版請指定專案內尚不存在的 .mp4 檔案")
    native = inspect(source, meta, 1)
    frames = checked_frames(args.png_source, meta, native["frames"]) if args.png_source else None
    subs = root / "subtitles.json"
    cues = json.loads(subs.read_text(encoding="utf-8")) if subs.exists() else []
    scenes = chapters(args.video)
    if args.offline:
        dest.parent.mkdir(parents=True, exist_ok=True)
        with TemporaryDirectory(prefix=".offline-", dir=dest.parent) as tmp:
            movie = Path(tmp, "offline.mp4")
            captions = webvtt(cues, meta["duration"]) if cues else None
            offline_copy(source, movie, meta["title"], scenes, captions)
            inspect(movie, meta, 1)
            if dest.exists():
                raise FileExistsError(dest)
            movie.replace(dest)
        print(f"影音封包與原生檔相同，{len(cues)} 句選用字幕及 {len(scenes)} 個章節　{dest}")
        return
    media.mkdir(exist_ok=True)
    (REPO_ROOT / "renders").mkdir(exist_ok=True)
    with TemporaryDirectory(prefix=".screening-", dir=REPO_ROOT / "renders") as tmp:
        movie = Path(tmp, "screening.mp4")
        files = [movie]
        info = dict(src="media/screening.mp4", width=size[0], height=size[1], fps=meta["fps"])
        for name, rows, field, filename in (("captions", cues, "text", "zh-Hant.vtt"),
                                             ("chapters", scenes, "title", "chapters.vtt")):
            if rows:
                files.append(Path(tmp, filename))
                files[-1].write_text(webvtt(rows, meta["duration"], field), encoding="utf-8")
                info[name] = "media/" + filename
        original = stream_hash(source, audio_only=True)

        def encode(path, track, factor, bitrate):
            transcode(source, path, [track["width"], track["height"]], bitrate, detailed=args.detailed, frames=frames)
            stats = inspect(path, meta, factor)
            if original != stream_hash(path, audio_only=True):
                raise ValueError(f"{path.name} 音軌與原生檔不同")
            if stats["bytes"] >= 100 * 1024 * 1024:
                raise ValueError(f"{path.name} 超過 GitHub 單檔大小限制，請降低位元率")
            track["bytes"] = stats["bytes"]

        encode(movie, info, scale, args.bitrate)
        if args.hd_bitrate:
            hd = Path(tmp, "screening-1080.mp4")
            info["hd"] = dict(src="media/" + hd.name, width=meta["width"], height=meta["height"], fps=meta["fps"])
            encode(hd, info["hd"], 1, args.hd_bitrate)
            files.append(hd)
        info["version"] = media_version(files)
        edits = {p: registration(p, args.video, info) for p in [meta_path, MANIFEST_PATH]}
        for file in files:
            file.replace(media / file.name)
        for path, text in edits.items():
            path.write_text(text, encoding="utf-8")
    print(f"已更新 {args.video} 的網站播放檔、{len(cues)} 句字幕及 {len(scenes)} 個分鏡")


if __name__ == "__main__":
    main()
