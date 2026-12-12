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
from verify import REPO_ROOT, media_version

ROOT = REPO_ROOT / "videos/010-cloud-city"
GALLERY = ROOT / "stills"
OUTPUT = REPO_ROOT / "renders"
CACHE = OUTPUT / "cloud-stills"
FRAMES = {
    0: ("谷口", "日光從對面的石峰間透進來。眼前只有樹梢、白霧，還有一條把山剖成兩半的河。"),
    148: ("松林與晨霧", "兩股白水從松林裡流下來。先看近處的樹冠，再往群峰深處找下一道瀑布。"),
    441: ("鶴翼", "一隻鶴橫越水霧。沿牠身後的山脊看過去，懸崖之外已經露出一小段木輪。"),
    606: ("沿瀑下降", "第一段俯衝在這裡最快。近處的水霧向上掃過，遠處的石柱卻像停在原地。"),
    725: ("輪輻之間", "從銅護唇、輪輻的空隙向遠處看。飛艇已經出現，船腹下方還有一道橋。"),
    785: ("掠過輪緣", "輪緣沿右側退開。第二組水輪出現在對岸，水與城市的尺度這才有了參照。"),
    965: ("水運儀象臺", "飛艇越過山腰的屋脊，讓出主殿上的渾儀。沿著底下的引水道，可以一路找到渡槽和水輪。"),
    1203: ("天河", "河谷兩端由一道長橋相連。順著橋面的燈往山壁看，街屋一層疊著一層。"),
    1370: ("河谷", "機身往一側壓。遠處兩座橋墩之間露出河面，橋外的瀑布和輪葉一同進入視野。"),
    1578: ("渡槽的入口", "上方是跨河的渡槽，下方是船走的航道。過橋的視線從水面的反光慢慢抬高。"),
    1700: ("出橋", "橋影退到身後。左手是落水，右手是貼著屋群轉動的巨輪，兩者之間只留一條水道。"),
    1890: ("沿索抬頭", "最暗的橋洞過後，天空佔去半幅畫面。升降機和懸空步道一起把目光帶上山。"),
    1985: ("朱紅貨廂", "紅燈籠下方有一排木箱。倚著欄杆的信號工舉起一面紅旗，通知上方的空港。"),
    2418: ("雲港", "從碼頭旁邊繞出來，飛艇的尾翼和巨大的木骨架幾乎平齊。遠處還有幾艘船正在進港。"),
    2538: ("船艉的旗子", "沿著繫索往下，船艉的信號工也舉起一面旗。回看第 13 張，可以找到另一端的信號。"),
    2700: ("並肩而過", "離氣囊最近時，金色日輪和織物的接縫佔滿一側。遠方山城已漸漸被水霧蓋住。"),
    2882: ("道觀浮島", "視線滑過氣囊，露出霧中的道觀。順著石壁下方的泉水，可以看見島嶼懸在空中的岩根。"),
    3214: ("雲海的另一邊", "飛艇往更遠的城去。吊橋、山崖、層層屋頂和雲海，把新的一段路藏在畫面深處。"),
}
CUT = {725: (2450, 745), 1985: (3078, 1356), 2538: (2243, 1782)}
URL = "https://reymnbvv-crypto.github.io/videos/#/video/010-cloud-city?watch=1&t="

INFO = """雲山巨城　／　航拍圖錄
CodeReel Studio，010

請完整解壓縮，使用網頁瀏覽器開啟 index.html。圖片與航速曲線可離線瀏覽。
「看這一刻的成片」和「進入幕後」會在新分頁連上 CodeReel Studio 網站。

翻頁　　　左右鍵換圖。Home 和 End 回到首張或末張。也可以在全圖左右滑動。
近看　　　點選要看的地方放大，再拖曳移動。再點一下或按 1 回到全圖。
全螢幕　　按 F 進入或離開全螢幕。移動游標或觸碰畫面可喚回工具。
效果對照　縮圖上有金點的三格，可以按 C 切換鏡頭效果。放大位置會保留。
　　　　　「看輪緣」和「找旗手」會放大對應位置。見《航拍手記》第 14 頁。

十八張劇照與影片共用同一條航線、模型和光影。從原片對應的世界座標重新繪製。
第 05、13、15 張還各有一份關閉鏡頭效果的版本，單獨附在「局部對照」目錄中。

劇照規格　3840 × 2160，16:9，全彩 PNG
影片規格　1920 × 1080，60 fps，共 3,240 格
主場景　　兩者均為 7680 × 4320。景深、霧光與快門按各自輸出尺寸計算。
檔名　　　F 後為原片格號，從第 0 格算起。精確秒數為格號除以 60。
索引　　　劇照表.csv 連到同一時刻的影片。飛行速度取自鏡頭軌跡，高度以河面為基準。

作品　https://reymnbvv-crypto.github.io/videos/#/video/010-cloud-city?watch=1
製作　https://github.com/reymnbvv-crypto/videos/tree/main/videos/010-cloud-city
手記　https://reymnbvv-crypto.github.io/videos/docs/cinematics/Cloud-City.pdf
"""


async def render(egl):
    for group, indices in [("film", FRAMES), ("glass", CUT)]:
        await frames(
            argparse.Namespace(
                width=3840,
                out="cloud-stills/" + group,
                board=False,
                mode="",
                sample_grid=2,
                hide=["glass"] if group == "glass" else [],
                gl_egl=egl,
                times=[k / 60 for k in indices],
            )
        )


def navigation():
    # 鏡頭、機械、手記和圖錄使用同一個時間原點。索引從第 0 格算起。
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


def original(k, glass=False):
    group, indices = ("glass", CUT) if glass else ("film", FRAMES)
    path = CACHE / group / f"{list(indices).index(k):03}-{k / 60:06.3f}.png"
    with Image.open(path, formats=["PNG"]) as image:
        if image.size != (3840, 2160) or image.mode not in ("RGB", "RGBA"):
            raise ValueError(f"劇照規格不合 {path}")
        image.verify()
    return path


def webp(path, destination, small=False):
    # 保留原始尺寸。縮圖另存，第一屏只需要下載一張大圖。
    args = ["-vf", "scale=384:216:flags=lanczos"] if small else ["-pix_fmt", "bgra"]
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
            "85" if small else "97",
            "-compression_level",
            "4",
            destination,
        ],
        check=True,
    )
    expected = (384, 216) if small else (3840, 2160)
    with Image.open(destination, formats=["WEBP"]) as image:
        if image.size != expected:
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
            webp(src, thumb, small=True)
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
    parser.add_argument("--site", action="store_true", help="更新網站 WebP 圖檔與索引")
    parser.add_argument("--archive", action="store_true", help="將 PNG 和離線圖錄打包到 renders")
    options = parser.parse_args()
    if not (options.render or options.site or options.archive):
        parser.error("請指定 --render、--site 或 --archive")
    if options.render:
        asyncio.run(render(options.gl_egl))
    if options.site or options.archive:
        pack(options.site, options.archive)
