"""重製《雲山巨城》的同步 WAV，核對原始混音與放映版並打包。"""

import argparse
import asyncio
import csv
import io
import json
from pathlib import Path
import subprocess
import sys
from tempfile import TemporaryDirectory
from zipfile import ZIP_DEFLATED, ZipFile

import numpy as np
from scipy.io import wavfile

from pack_cloud_stills import ROOT, OUTPUT, navigation
from render_mp4 import SETUP, make_job, original_mix, render_page, transfer, write_mix
from screening_mp4 import webvtt
from verify_cloud_audio import SR, compare as compare_audio, decode, reference

STEMS = OUTPUT / "010-sound"
TRACK = OUTPUT / "010-soundtrack.wav"
MIX = OUTPUT / "010-cloud-city.mix.wav"
LISTEN = OUTPUT / "010-cloud-city-audition.wav"
MOVIE = OUTPUT / "010-cloud-city.mp4"
DURATION = 54


def components():
    # 音樂與機械素材都按同一個取樣點開始。使用本片的作曲工具及母帶保護器設定。
    folder = str(ROOT / "audio")
    if folder not in sys.path:
        sys.path.insert(0, folder)
    import compose

    return compose


def samples(path, bits=24):
    (info,) = json.loads(
        subprocess.check_output(["ffprobe", "-v", "error", "-show_streams", "-of", "json", str(path)])
    )["streams"]
    codec = "pcm_f32le" if bits == 32 else "pcm_s24le"
    if info["codec_name"] != codec or info["channels"] != 2 or int(info["sample_rate"]) != SR:
        raise ValueError(f"{path} 預期為 48 kHz 立體聲 {codec}")
    rate, data = wavfile.read(path)
    if rate != SR or data.shape != (SR * DURATION, 2):
        raise ValueError(f"{path} 取樣數不符")
    if bits == 32:
        if data.dtype != np.float32 or not np.max(np.abs(data)) < 1:
            raise ValueError(f"{path} 浮點混音異常")
        return data
    if data.dtype != np.int32 or np.any(data % 256):
        raise ValueError(f"{path} 24 位元 PCM 讀取失敗")
    return data // 256


def names():
    return [f"{i:02d}-{label}.wav" for i, label in enumerate([*components().LABELS, "三軌合奏"], 1)]


def compare(folder):
    music, ambience, action, mix = (samples(folder / name) for name in names())
    if not np.array_equal(mix, samples(TRACK)):
        raise ValueError(f"三軌合奏與 {TRACK} 的取樣不一致")
    error = np.abs(music + ambience + action - mix).max()
    print(f"合奏檔逐樣本比對相同，三條分軌相加後最大誤差為 24 位元的 {error} 個最小單位")
    if error > 2:
        raise ValueError("請檢查三軌時間與音量")


def render():
    compose = components()
    tracks = compose.master(compose.arrange())
    with TemporaryDirectory(dir=OUTPUT) as tmp:
        files = names()
        for name, signal in zip(files, [*tracks, tracks.sum(axis=0)], strict=True):
            compose.export(Path(tmp, name), signal, Path(name).stem[3:])
        compare(Path(tmp))
        STEMS.mkdir(exist_ok=True)
        for name in files:
            Path(tmp, name).replace(STEMS / name)


def schedule(data):
    lines = io.StringIO()
    out = csv.writer(lines)
    out.writerow(
        [
            "航段",
            "段名",
            "起點（秒）",
            "終點（秒）",
            "起始格",
            "結束格（不含）",
            "航程（公尺）",
            "首格速度（公尺／秒）",
            "末格速度（公尺／秒）",
            "最高速度（公尺／秒）",
            "最高速度時間（秒）",
        ]
    )
    flight = data["poses"]
    last = 0
    for i, scene in enumerate(data["chapters"], 1):
        begin, end = scene["start"], scene["end"]
        start, stop = round(begin * 60), round(end * 60)
        if start != last or end <= begin:
            raise ValueError("航段時間不連續")
        last = stop
        speed, index = max((flight[j]["speed"], j) for j in range(start, stop))
        out.writerow(
            [
                i,
                scene["title"],
                begin,
                end,
                start,
                stop,
                round(flight[stop]["distance"] - flight[start]["distance"], 3),
                round(flight[start]["speed"], 3),
                round(flight[stop - 1]["speed"], 3),
                round(speed, 3),
                round(index / 60, 4),
            ]
        )
    if last != DURATION * 60:
        raise ValueError("最後一段時間不符")
    return lines.getvalue().encode("utf-8-sig")


async def audition(gl):
    """只跑匯出引擎的聲音通道，保留片頭與片尾，測試聲音無須逐格算圖。"""
    job, seconds = make_job(argparse.Namespace(
        video=ROOT.name, fixture=False, start=0, duration=None, scale=.25, no_subtitles=True,
    ))
    if seconds != DURATION:
        raise ValueError("片長已改動，請同步檢查時間表")
    count = round(seconds * SR)
    settings = {"offset": 0, "samples": count, "bgmWav": original_mix(job, TRACK)}
    with TemporaryDirectory(dir=OUTPUT) as tmp:
        raw, wav = Path(tmp, "audio.f32le"), Path(tmp, LISTEN.name)
        async with render_page(gl_egl=gl) as (page, server):
            await page.evaluate(SETUP, {**job, "sink": server.sink})
            with raw.open("wb") as sound:
                await transfer(page, server, "audio", sound, count * 8, SR * 8, settings)
        write_mix(raw, wav, count)
        compare_audio(decode(TRACK, seconds, exact=True), samples(wav, 32), 0)
        wav.replace(LISTEN)
    print("已核對劇院試聽混音", LISTEN)


def package(preview=False):
    compare(STEMS)
    if not preview:
        samples(MIX, 32)
        reference(MIX, decode(MOVIE, DURATION), DURATION, 0)
    data = navigation()
    captions = json.loads((ROOT / "subtitles.json").read_text(encoding="utf-8"))
    if len(captions) != 21:
        raise ValueError("字幕數量改變，請同步修訂分軌說明")
    files = {name: STEMS / name for name in names()}
    files["05-放映混音.wav"] = LISTEN if preview else MIX
    files["分軌說明.txt"] = ROOT / "audio/分軌說明.txt"
    titles = {}
    for name, src, rows, key in [
        ("章節.vtt", "chapters.vtt", data["chapters"], "title"),
        ("聲音字幕.vtt", "zh-Hant.vtt", captions, "text"),
    ]:
        source = ROOT / "media" / src
        text = webvtt(rows, DURATION, key)
        if preview:
            titles[name] = text
            continue
        if source.read_text(encoding="utf-8") != text:
            raise ValueError(f"放映版 {src} 與時間表不符")
        files[name] = source
    dest = OUTPUT / ("010-cloud-city-audition.zip" if preview else "010-cloud-city-sound.zip")
    prefix = "010-雲山巨城-聲音/"
    with TemporaryDirectory(dir=OUTPUT) as tmp:
        path = Path(tmp, dest.name)
        table = Path(tmp, "航拍時間表.csv")
        table.write_bytes(schedule(data))
        files[table.name] = table
        for name, text in titles.items():
            files[name] = Path(tmp, name)
            files[name].write_text(text, encoding="utf-8", newline="\n")
        with ZipFile(path, "w", ZIP_DEFLATED, compresslevel=4) as out:
            for name, source in sorted(files.items()):
                out.write(source, prefix + name)
        with ZipFile(path) as check:
            if sorted(check.namelist()) != sorted(prefix + name for name in files):
                raise ValueError("分軌檔案清單不符")
            for name, source in files.items():
                if check.read(prefix + name) != source.read_bytes():
                    raise ValueError(f"封裝後 {name} 與原檔不一致")
        path.replace(dest)
    print("已逐檔核對", len(files), "個檔案", dest, dest.stat().st_size, "bytes")


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--stems", action="store_true", help="重製 24 位元分軌，不改動影片或網站的聲音檔")
    parser.add_argument("--gl-egl", action="store_true")
    mode = parser.add_mutually_exclusive_group()
    mode.add_argument("--audition", action="store_true", help="僅跑劇院混音，製作獨立試聽 WAV 和分軌壓縮檔")
    mode.add_argument(
        "--archive", action="store_true", help="使用已重製的分軌、完整母帶混音和放映字幕打包"
    )
    args = parser.parse_args()
    if not (args.stems or args.archive or args.audition):
        parser.error("請選擇 --stems、--archive 或 --audition")
    if not TRACK.is_file():
        raise FileNotFoundError(f"{TRACK} 不存在，請先重製本片的原始混音")
    if args.stems:
        render()
    if args.audition:
        asyncio.run(audition(args.gl_egl))
    if args.archive or args.audition:
        package(args.audition)


if __name__ == "__main__":
    main()
