"""離線 MP4 的選用章節和繁中聲音字幕，沿用原有的 H.264、AAC 封包。"""

from html import unescape
import json
import struct
import subprocess


def stream_hash(path, *, audio_only=False):
    args = [] if audio_only else ["-map", "0:v:0"]
    return subprocess.check_output([
        "ffmpeg", "-nostdin", "-v", "error", "-xerror", "-i", str(path), *args,
        "-map", "0:a:0", "-c", "copy", "-f", "streamhash", "-hash", "sha256", "-"
    ])


def boxes(fp, start, end):
    """僅循著 MP4 容器的長度欄位取出子區塊。範圍、表頭不完整時停止。"""
    while start + 8 <= end:
        fp.seek(start)
        size, kind = struct.unpack(">I4s", fp.read(8))
        head = 8
        if size == 1 and start + 16 <= end:
            size, = struct.unpack(">Q", fp.read(8))
            head = 16
        elif size == 0:
            size = end - start
        if not head <= size <= end - start:
            raise ValueError("MP4 區塊長度錯誤")
        yield kind, start + head, start + size
        start += size


def disable_default_caption(movie, track_id):
    # 部分 FFmpeg 版本仍會自動啟用唯一的字幕。只在新產生的暫存副本依
    # TrackHeaderBox 的 ID 關閉 track_enabled，保留畫面、音訊和章節的旗標。
    with movie.open("r+b") as fp:
        for kind, head, end in boxes(fp, 0, movie.stat().st_size):
            if kind != b"moov":
                continue
            for kind, inner, last in boxes(fp, head, end):
                if kind != b"trak":
                    continue
                for kind, start, stop in boxes(fp, inner, last):
                    if kind != b"tkhd" or stop - start < 16:
                        continue
                    fp.seek(start)
                    version, flags = fp.read(1)[0], fp.read(3)
                    if version > 1 or stop - start < 16 + 8 * version:
                        raise ValueError("無效的 MP4 軌道表頭")
                    fp.seek(start + 12 + 8 * version)
                    if int.from_bytes(fp.read(4), "big") == track_id:
                        fp.seek(start + 3)
                        fp.write(bytes([flags[2] & ~1]))
                        return
    raise ValueError("找不到 MP4 的字幕軌道")


def probe(movie):
    return json.loads(subprocess.check_output([
        "ffprobe", "-v", "error", "-show_streams", "-show_chapters", "-of", "json", str(movie)
    ]))


def check_tracks(movie, scenes, captions):
    info = probe(movie)
    if captions:
        def subtitle():
            track, = [s for s in info["streams"] if s["codec_type"] == "subtitle"]
            return track
        if subtitle()["disposition"]["default"]:
            disable_default_caption(movie, int(subtitle()["id"], 0))
            info = probe(movie)
        flags = subtitle()["disposition"]
        if flags["default"] or flags["forced"]:
            raise ValueError("無法將字幕設為預設關閉")
        srt = subprocess.check_output([
            "ffmpeg", "-nostdin", "-v", "error", "-i", str(movie), "-map", "0:s:0", "-f", "srt", "-"
        ]).decode("utf-8").replace("\r\n", "\n")
        actual = [s.split("\n", 1)[-1].strip() for s in srt.strip().split("\n\n")]
        expected = captions.strip().split("\n\n")[1:]
        for a, e in zip(actual, expected, strict=True):
            timing, text = e.split("\n", 1)
            if unescape(a) != timing.replace(".", ",") + "\n" + unescape(text):
                raise ValueError(f"字幕時間或內容有變動 {a}")
    for chapter, row in zip(info["chapters"], scenes, strict=True):
        if (chapter["tags"]["title"] != row["title"] or
                any(round(float(chapter[k + "_time"]) * 1000) != round(row[k] * 1000)
                    for k in ("start", "end"))):
            raise ValueError(f"章節時間或標題有變動 {row}")


def offline_copy(source, movie, title, scenes, captions):
    def escape(value):
        return "".join(("\\" if c in "\\;#=\n" else "") + c for c in value)

    lines = [";FFMETADATA1", f"title={escape(title)}", "artist=CodeReel Studio"]
    for row in scenes:
        lines.extend(["[CHAPTER]", "TIMEBASE=1/1000", f"START={round(row['start'] * 1000)}",
                      f"END={round(row['end'] * 1000)}", f"title={escape(row['title'])}"])
    spec = movie.with_suffix(".ffmeta")
    spec.write_text("\n".join(lines) + "\n", encoding="utf-8")
    inputs, tracks = [], []
    if captions:
        vtt = movie.with_suffix(".vtt")
        vtt.write_text(captions, encoding="utf-8")
        inputs = ["-i", str(vtt)]
        tracks = ["-map", "2:s:0", "-c:s", "mov_text", "-metadata:s:s:0", "language=zho",
                  "-metadata:s:s:0", "handler_name=繁體中文", "-disposition:s:0", "0"]
    subprocess.run([
        "ffmpeg", "-nostdin", "-v", "error", "-xerror", "-i", str(source), "-i", str(spec), *inputs,
        "-map", "0:v:0", "-map", "0:a:0", "-map_metadata", "1", "-map_chapters", "1",
        "-c:v", "copy", "-c:a", "copy", *tracks, "-movflags", "+faststart", str(movie)
    ], check=True)
    check_tracks(movie, scenes, captions)
    if stream_hash(source) != stream_hash(movie):
        raise ValueError("離線版與原生檔的影音內容不同")
