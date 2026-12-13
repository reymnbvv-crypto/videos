"""從《雲山巨城》的 3D 畫格建立網頁 4K 圖錄和原始 PNG 離線包。"""

import argparse
import asyncio
import csv
import hashlib
import io
import json
from pathlib import Path
import re
import subprocess
from tempfile import TemporaryDirectory
from zipfile import ZipFile, ZIP_STORED

from PIL import Image

from cloud_frames import frames
from frame_cache import sources
from verify import REPO_ROOT, media_version

ROOT = REPO_ROOT / "videos/010-cloud-city"
GALLERY = ROOT / "stills"
OUTPUT = REPO_ROOT / "renders"
CACHE = OUTPUT / "cloud-stills"
FRAMES = {
    0: ("谷口", "日光從對面的石峰間透進來。眼前只有樹梢、白霧，還有一條把山剖成兩半的河。"),
    148: ("松林與晨霧", "兩股白水從松林裡流下來。先看近處的樹冠，再往群峰深處找下一道瀑布。"),
    433: ("鶴翼", "最後一隻鶴從左邊的亮霧前掠過。沿著瀑布往右看，山壁後方露出了第一座水輪。"),
    606: ("沿瀑下降", "航速剛從第一次俯衝的高點回落。左側近崖向後掠過，水輪的輻條在瀑布後面一根根露出來。"),
    725: ("輪輻之間", "近處的水斗帶著水珠轉上來。透過銅護唇和輪輻的空隙，可以看見飛艇和下方的橋。"),
    785: ("掠過輪緣", "輪緣沿右側退開。第二組水輪出現在對岸，水與城市的尺度這才有了參照。"),
    965: ("水運儀象臺", "飛艇越過屋脊，讓出主殿上的渾儀。往下看，橋上的列車噴著白汽，兩部纜車沿著鋼索向彼此靠近。"),
    1203: ("天河", "鋼索下的兩部纜車就要交會。順著橋面的燈往山壁看，街屋一層疊著一層。"),
    1370: ("河谷", "鏡頭側傾，從纜車上方掠過。左邊的橋洞底下，一艘紅帆船在水上劃出兩道白浪。"),
    1578: ("渡槽的入口", "上方是跨河的渡槽，下方是船走的航道。兩面紅幡之間，一艘白帆船從水霧裡駛出來。"),
    1700: ("出橋", "橋影退到身後。左手是落水，右手是貼著屋群轉動的巨輪，兩者之間只留一條水道。"),
    1890: ("沿索抬頭", "最暗的橋洞過後，天空佔去半幅畫面。升降機和懸空步道一起把目光帶上山。"),
    1985: ("朱紅貨廂", "簷燈下的信號工站上腳凳，朝雲港揮動燕尾旗。往後翻兩張，可以找到飛艇上的回旗。"),
    2418: ("雲港", "從碼頭旁邊繞出來，飛艇的尾翼和巨大的木骨架幾乎平齊。遠處還有幾艘船正在進港。"),
    2538: ("船艉的旗子", "順著船尾的硬帆往下看，信號工舉起紅底金邊的日輪旗，回應第 13 張貨廂上的旗手。"),
    2700: ("並肩而過", "並肩飛過時，金色日輪與囊布的接縫占滿一側。另一側的屋脊和水道漸漸隱入山霧。"),
    2882: ("道觀浮島", "視線滑過氣囊，露出霧中的道觀。順著石壁下方的泉水，可以看見島嶼懸在空中的岩根。"),
    3214: ("雲海的另一邊", "飛艇往更遠的城去。吊橋、山崖、層層屋頂和雲海，把新的一段路藏在畫面深處。"),
}
CUT = {725: (2315, 796), 1985: (2839, 1302), 2538: (2220, 1778)}
URL = "https://reymnbvv-crypto.github.io/videos/#/video/010-cloud-city?watch=1&t="

INFO = """雲山巨城　／　航拍圖錄
CodeReel Studio，010

請完整解壓縮，使用網頁瀏覽器開啟 index.html。圖片與航速曲線可離線瀏覽。
「看這一刻的成片」和「進入幕後」會在新分頁連上 CodeReel Studio 網站。

翻頁　　　左右鍵換圖。Home 和 End 回到首張或末張。也可以在全圖左右滑動。
近看　　　點選要看的地方放大，再拖曳移動。再點一下或按 1 回到全圖。
全螢幕　　按 F 進入或離開全螢幕。移動游標或觸碰畫面可喚回工具。
效果對照　縮圖上有金點的三格，可以按 C 切換鏡頭效果。放大位置會保留。
　　　　　「看輪緣」和「找旗手」會放大到水斗、報信旗和回旗。

十八張劇照與影片共用同一條航線、模型和光影。從原片對應的世界座標重新繪製。
第 05、13、15 張還各有一份關閉鏡頭效果的版本，單獨附在「局部對照」目錄中。

劇照規格　3840 × 2160，16:9，全彩 PNG
影片規格　1920 × 1080，60 fps，共 3,240 格
取樣　　　劇照的主場景以 7680 × 4320 繪製，與 1080p 影片每軸四倍取樣相同。
　　　　　景深、霧光與快門按各自輸出尺寸計算。
檔名　　　F 後為原片格號，從第 0 格算起。精確秒數為格號除以 60。
索引　　　劇照表.csv 連到同一時刻的影片。飛行速度取自鏡頭軌跡，高度以河面為基準。

作品　https://reymnbvv-crypto.github.io/videos/#/video/010-cloud-city?watch=1
製作　https://github.com/reymnbvv-crypto/videos/tree/main/videos/010-cloud-city
圖錄說明　https://github.com/reymnbvv-crypto/videos/blob/main/docs/RENDERING.md#4k-航拍圖錄
"""


def inputs():
    # 封面和劇照是輸出。只改圖說或換封面不會改動劇照的輸入。
    meta = json.loads((ROOT / "meta.json").read_text(encoding="utf-8"))
    files = [
        *ROOT.glob("*.js"),
        *(ROOT / "models").glob("*.glb"),
        *(ROOT / item["src"] for item in meta["assets"]["images"].values()),
        *(REPO_ROOT / "engine").rglob("*.js"),
        REPO_ROOT / "scripts/cloud_frames.py",
    ]
    return {
        "inputs": sources(sorted(files)),
        "meta": {name: meta[name] for name in ("width", "height", "duration", "fps", "assets")},
        "film": list(FRAMES),
        "glass": list(CUT),
        "width": 3840,
        "sampleGrid": 2,
    }


def integrity(folder):
    files = [
        folder / group / name_at(i, k)
        for group, indices in [("film", FRAMES), ("glass", CUT)]
        for i, k in enumerate(indices)
    ]
    return {(REPO_ROOT / name).relative_to(folder).as_posix(): digest for name, digest in sources(files).items()}


def name_at(index, frame):
    return f"{index:03}-{frame / 60:06.3f}.png"


def prior_shots(record):
    # 航線、場景、取樣或貼圖不同時不能混用。只換抽格時間則可沿用其餘原圖。
    stamp = CACHE / "sources.json"
    if not stamp.is_file():
        return {}
    previous = json.loads(stamp.read_text(encoding="utf-8"))
    if any(previous["source"].get(key) != value for key, value in record.items() if key not in ("film", "glass")):
        return {}
    return previous["png"]


async def render(egl, reuse=False):
    # 兩輪共 21 張圖都通過校驗才替換快取，中途停止可保留前次的圖。
    record = inputs()
    cached = prior_shots(record) if reuse else {}
    CACHE.mkdir(parents=True, exist_ok=True)
    with TemporaryDirectory(dir=CACHE) as tmp:
        stage = Path(tmp)
        for group in ("film", "glass"):
            (stage / group).mkdir()
            pending = {}
            for i, k in enumerate(record[group]):
                rel = Path(group) / name_at(i, k)
                old = CACHE / rel
                if old.is_file() and rel.as_posix() in cached:
                    buf = old.read_bytes()
                    if hashlib.sha256(buf).hexdigest() == cached[rel.as_posix()]:
                        (stage / rel).write_bytes(buf)
                        continue
                pending[k] = stage / rel
            print(f"{group}　重繪 {len(pending)} 格，沿用 {len(record[group]) - len(pending)} 格", flush=True)
            if not pending:
                continue
            out = stage / (group + "-new")
            await frames(
                argparse.Namespace(
                    width=record["width"],
                    out=out.relative_to(OUTPUT).as_posix(),
                    board=False,
                    mode="",
                    sample_grid=record["sampleGrid"],
                    hide=["glass"] if group == "glass" else [],
                    gl_egl=egl,
                    times=[k / 60 for k in pending],
                )
            )
            for index, (k, path) in enumerate(pending.items()):
                (out / name_at(index, k)).replace(path)
                original(k, group == "glass", stage)
        if record != inputs():
            raise ValueError("算圖期間場景已改動，請按新版重新繪製")
        digests = integrity(stage)
        stamp = stage / "sources.json"
        stamp.write_text(json.dumps(dict(source=record, png=digests), ensure_ascii=False, indent=2), encoding="utf-8")
        for name in digests:
            target = CACHE / name
            target.parent.mkdir(exist_ok=True)
            (stage / name).replace(target)
        stamp.replace(CACHE / stamp.name)


def check_cache():
    stamp = CACHE / "sources.json"
    if not stamp.is_file():
        print("這份劇照沒有算圖紀錄，打包前請確認與現有影片屬於同一版。", flush=True)
        return
    record = json.loads(stamp.read_text(encoding="utf-8"))
    if record["source"] != inputs() or record["png"] != integrity(CACHE):
        raise ValueError("劇照快取與這一版的航線、模型、光影或原圖不符。請使用 --render 重繪。")


def navigation():
    # 鏡頭、機械和圖錄使用同一個時間原點。索引從第 0 格算起。
    code = """
    import {flight,length} from './flight.js';
    import {chapters} from './shots.js';
    import {tide} from './layout.js';
    const poses = Array.from({length: length*60+1}, (_,i)=>flight(i/60));
    console.log(JSON.stringify({poses,chapters,tide}));
    """
    data = json.loads(subprocess.check_output(["node", "--input-type=module", "-e", code], cwd=ROOT))
    if len(data["poses"]) != 3241 or len(data["chapters"]) != 10:
        raise ValueError("航程有變，請重新選擇劇照時間")
    return data


def original(k, glass=False, folder=CACHE):
    group, indices = ("glass", CUT) if glass else ("film", FRAMES)
    path = folder / group / name_at(list(indices).index(k), k)
    with Image.open(path, formats=["PNG"]) as image:
        if image.size != (3840, 2160) or image.mode not in ("RGB", "RGBA"):
            raise ValueError(f"劇照規格不合 {path}")
        image.verify()
    return path


def webp(path, destination, size=(3840, 2160), quality=97):
    # 保留原始尺寸。縮圖另存，第一屏只需要下載一張大圖。
    w, h = size
    args = ["-pix_fmt", "bgra"] if size == (3840, 2160) else ["-vf", f"scale={w}:{h}:flags=lanczos"]
    subprocess.run(
        [
            "ffmpeg",
            "-nostdin",
            "-loglevel",
            "error",
            "-threads",
            "1",
            "-i",
            path,
            "-frames:v",
            "1",
            "-c:v",
            "libwebp",
            *args,
            "-quality",
            str(quality),
            "-compression_level",
            "4",
            destination,
        ],
        check=True,
    )
    with Image.open(destination, formats=["WEBP"]) as image:
        if image.size != size:
            raise ValueError(f"WebP 尺寸不合 {destination}")
        image.load()


def version(text):
    return hashlib.sha256(text.encode()).hexdigest()[:12]


def register(html):
    # 只更動 010 的圖錄欄位。入口包含版號，連結到同次寫出的資料及圖片。
    value = json.dumps(dict(title="4K 航拍圖錄", version=version(html)), ensure_ascii=False)
    pattern = re.compile(r'(?m)^([ ]*)("title": "雲山巨城",)(?:\n[ ]*"stills": \{[^\n]*\},)?')
    for path in [ROOT / "meta.json", ROOT.parent / "manifest.json"]:
        old = path.read_text(encoding="utf-8")
        data = json.loads(old)
        (record,) = (v for v in data.get("videos", [data]) if v["id"] == ROOT.name)
        record["stills"] = json.loads(value)
        new, count = pattern.subn(lambda m: m[1] + m[2] + "\n" + m[1] + '"stills": ' + value + ",", old)
        if count != 1 or json.loads(new) != data:
            raise ValueError(f"無法安全更新圖錄入口 {path}")
        path.write_text(new, encoding="utf-8", newline="\n")


def offline(files):
    path = OUTPUT / "010-cloud-city-4K.zip"
    prefix = "010-雲山巨城-4K/"
    with TemporaryDirectory(dir=OUTPUT) as tmp:
        dest = Path(tmp, path.name)
        with ZipFile(dest, "w", ZIP_STORED) as archive:
            for name, source in sorted(files.items()):
                archive.write(source, prefix + name)
        with ZipFile(dest) as check:
            seen = set()
            for name, source in files.items():
                raw = check.read(prefix + name)
                digest = hashlib.sha256(raw).digest()
                if source.read_bytes() != raw or digest in seen:
                    raise ValueError(f"檔案重複或與原圖不同 {name}")
                seen.add(digest)
        dest.replace(path)
    print("劇照包已逐檔核對", path, path.stat().st_size, flush=True)


def pack(site, archive):
    check_cache()
    data = navigation()
    curve = "M" + " L".join(f"{n} {92 - p['speed']:.3f}" for n, p in enumerate(data["poses"][::10]))
    html = (GALLERY / "index.html").read_text(encoding="utf-8")
    inlet = r'<script src="\./stills\.js\?v=[a-f0-9]+"></script>'
    if len(re.findall(inlet, html)) != 1:
        raise ValueError("圖錄缺少唯一的圖片索引入口")
    table = io.StringIO()
    rows = csv.writer(table)
    rows.writerow(
        [
            "檔名",
            "格號",
            "秒數",
            "段名",
            "速度（公尺／秒）",
            "距河面（公尺）",
            "累積航程（公尺）",
            "垂直視角（度）",
            "回看原片",
        ]
    )
    with TemporaryDirectory(dir=OUTPUT) as temp:
        tmp = Path(temp)
        local, web, files = [], [], {}
        for i, (k, (title, note)) in enumerate(FRAMES.items(), 1):
            name = f"{i:02}-{title}-F{k:04}.png"
            src = original(k)
            detail = original(k, True) if k in CUT else None
            pose = data["poses"][k]
            (chapter,) = (c["title"] for c in data["chapters"] if c["start"] <= k / 60 < c["end"])
            shot = dict(
                frame=k,
                title=title,
                note=note,
                chapter=chapter,
                speed=round(pose["speed"], 4),
                height=round(pose["y"] - data["tide"], 3),
                distance=round(pose["distance"], 3),
            )
            if detail:
                shot["focus"] = CUT[k]
            thumb = tmp / f"t{k:04}.webp"
            webp(src, thumb, (384, 216), quality=85)
            if site:

                def coded(image):
                    return image.name + "?v=" + media_version([image])

                photo = tmp / f"f{k:04}.webp"
                webp(src, photo)
                web.append(dict(**shot, src=coded(photo), thumb=coded(thumb)))
                if detail:
                    other = tmp / f"d{k:04}.webp"
                    webp(detail, other)
                    web[-1]["cut"] = coded(other)
            if archive:
                miniature = "縮圖/" + thumb.name
                files[name] = src
                files[miniature] = thumb
                local.append(dict(**shot, src=name, thumb=miniature))
                if detail:
                    cut = "局部對照/" + name
                    files[cut] = detail
                    local[-1]["cut"] = cut
                rows.writerow(
                    [
                        name,
                        k,
                        round(k / 60, 5),
                        chapter,
                        round(pose["speed"], 2),
                        round(shot["height"], 2),
                        round(pose["distance"], 2),
                        round(pose["fov"], 2),
                        URL + str(round(k / 60, 4)),
                    ]
                )
            print(f"{i:02}／{len(FRAMES)}　F{k:04}　{title}", flush=True)

        def script(entries, format_name):
            content = json.dumps(
                dict(photos=entries, curve=curve, format=format_name), ensure_ascii=False, indent=2
            )
            return "const stills = " + content + ";\n"

        if archive:
            # 圖錄可直接在檔案總管開啟，不需要 fetch 或模組載入。
            page = re.sub(inlet, lambda _: "<script>\n" + script(local, "PNG") + "</script>", html)
            for name, text in [
                ("index.html", page),
                ("作品說明.txt", INFO),
                ("劇照表.csv", table.getvalue()),
            ]:
                files[name] = tmp / name
                files[name].write_text(
                    text, encoding="utf-8-sig" if name.endswith(".csv") else "utf-8", newline=""
                )
            offline(files)
        if site:
            js = script(web, "WebP")
            page = re.sub(inlet, f'<script src="./stills.js?v={version(js)}"></script>', html)
            meta = json.loads((ROOT / "meta.json").read_text(encoding="utf-8"))
            # 放映室按同一個機位顯示 1280 × 720 封面。與圖錄共用此處的原始 PNG。
            frame = round(meta["posterTime"] * meta["fps"])
            if frame not in FRAMES or meta["posterSrc"] != "media/poster.webp":
                raise ValueError("請檢查封面時間與圖錄的對應")
            cover = tmp / "poster.webp"
            webp(original(frame), cover, (1280, 720), quality=94)
            cover.replace(ROOT / meta["posterSrc"])
            for p in tmp.glob("*.webp"):
                p.replace(GALLERY / p.name)
            for filename, body in [("stills.js", js), ("index.html", page)]:
                (GALLERY / filename).write_text(body, encoding="utf-8", newline="\n")
            register(page)
            print("網站圖錄已更新", version(page), flush=True)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--render", action="store_true", help="從 Three.js 重算 18 張劇照和 3 張鏡頭效果對照")
    parser.add_argument("--gl-egl", action="store_true", help="使用 EGL，搭配 --render")
    parser.add_argument("--reuse", action="store_true", help="搭配 --render，只重算抽格變更或校驗不符的圖片")
    parser.add_argument("--site", action="store_true", help="更新網站 WebP 圖檔、封面與索引")
    parser.add_argument("--archive", action="store_true", help="將 PNG 和離線圖錄打包到 renders")
    options = parser.parse_args()
    if not (options.render or options.site or options.archive):
        parser.error("請指定 --render、--site 或 --archive")
    if options.reuse and not options.render:
        parser.error("--reuse 請與 --render 一起使用")
    if options.render:
        asyncio.run(render(options.gl_egl, options.reuse))
    if options.site or options.archive:
        pack(options.site, options.archive)
