"""離線檢查 MP4 黑閃自測頁。自製有黑塊的 H.264 測資，不需要使用者的影片。"""
import argparse
import csv
import json
from pathlib import Path
import subprocess
from tempfile import TemporaryDirectory

from playwright.sync_api import expect

from verify import CHROME_PATH, REPO_ROOT, start_temp_server, sync_playwright


def video_test(page, folder):
    src = folder / "known.mp4"
    # 亮色背景第 12 格有一塊 80 × 32 黑矩形。保留 B 格，核對以播放時間取得的格號。
    subprocess.run([
        "ffmpeg", "-v", "error", "-f", "lavfi", "-i", "color=c=0xaaaaff:s=1920x1080:r=60:d=0.5",
        "-vf", "drawbox=x=64:y=576:w=80:h=32:c=black:t=fill:enable=eq(n\\,12)",
        "-an", "-c:v", "libx264", "-crf", "15", "-bf", "3", "-threads", "2", str(src),
    ], check=True)
    page.click("#files")
    page.set_input_files("#input", src)
    expect(page.locator("#time")).to_contain_text("F0012")
    assert page.locator(".hit").count() == 1
    page.click("#next")
    expect(page.locator("#time")).to_contain_text("F0013")
    page.click("#back")
    expect(page.locator("#time")).to_contain_text("F0012")
    page.check("#mark")
    with page.expect_download() as download:
        page.click("#save")
    dest = folder / "result.csv"
    download.value.save_as(dest)
    with dest.open(encoding="utf-8-sig") as f:
        entries = list(csv.reader(f))[1:]
    assert len(entries) == 30 and entries[12][:3] == ["12", "0.200000", "80"], entries[12]
    assert sum(int(r[-1]) for r in entries) == 1
    page.set_input_files("#input", dest)
    page.locator("#empty").wait_for(state="visible")
    page.click("#bench")
    print("定點黑塊、B 格排序、前後格、CSV 和無效檔案檢查通過", flush=True)


def test_codec(page, folder, mode):
    page.select_option("#suite", mode)
    page.click("#runTest")
    page.locator("#testResult").wait_for(state="visible", timeout=150000)
    with page.expect_download() as download:
        page.click("#downloadReport")
    dest = folder / (mode + ".json")
    download.value.save_as(dest)
    report = json.loads(dest.read_text(encoding="utf-8"))
    expected = {"path": "ABCDE", "timing": "AFGHI", "hardware": "BJKE"}[mode]
    assert report["study"] == mode and report["frames"] == 48
    assert "".join(r["id"] for r in report["results"]) == expected
    for row in report["results"]:
        if row["id"] in ("J", "K") and row.get("error"):
            print(row["id"], row["error"], flush=True)
            continue
        assert row["decoded"] == 48 and not row["faults"] and not row["before"], row
        if mode == "hardware":
            alt = row["hardwareDecode"]
            assert alt.get("error") or (alt["decoded"] == 48 and not alt["faults"]), alt
        if mode == "timing":
            assert (row["batch"], row["pause"]) == {
                "A": (8, 8), "F": (5, 8), "G": (11, 8), "H": (0, 8), "I": (8, 0),
            }[row["id"]]
    print(mode, "自測與紀錄下載通過", flush=True)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--gl-egl", action="store_true")
    args = parser.parse_args()
    flags = ["--use-gl=angle", "--use-angle=gl-egl", "--ignore-gpu-blocklist"] if args.gl_egl else []
    path = REPO_ROOT / "renders"
    path.mkdir(exist_ok=True)
    server, port = start_temp_server(REPO_ROOT)
    try:
        with sync_playwright() as pw, TemporaryDirectory(dir=path) as tmp:
            browser = pw.chromium.launch(executable_path=CHROME_PATH, args=flags)
            page = browser.new_page(accept_downloads=True)
            errors, outgoing = [], []
            page.on("pageerror", lambda e: errors.append(str(e)))
            page.on("console", lambda m: errors.append(m.text) if m.type == "error" else None)
            page.goto(f"http://127.0.0.1:{port}/docs/examples/mp4-check.html", wait_until="load")
            page.context.set_offline(True)
            page.on("request", lambda r: outgoing.append(r.url) if r.url.startswith("http") else None)
            for w, h in ((320, 640), (390, 844), (844, 390), (1320, 830)):
                page.set_viewport_size(dict(width=w, height=h))
                assert page.evaluate("document.body.scrollWidth <= innerWidth + 1"), w
            video_test(page, Path(tmp))
            # 獨立像素讀回後與解碼後都應檢出同一格，避免只測到無異常的路徑。
            check = page.evaluate("""async () => {
                const source = {paint(ctx,i) {
                    ctx.fillStyle = '#bfc7ce';
                    ctx.fillRect(0,0,W,H);
                    if (i===8) {
                        ctx.fillStyle = 'black';
                        ctx.fillRect(16,576,80,32);
                    }
                }};
                return await routeTest(source,paths[1],12,new AbortController().signal,()=>{});
            }""")
            for step in ("before", "faults"):
                assert check[step] == [{"frame": 8, "left": 80, "total": 80}], check
            for mode in ("path", "timing", "hardware"):
                test_codec(page, Path(tmp), mode)
            page.click("#runTest")
            page.click("#cancelTest")
            expect(page.locator("#testMsg")).to_contain_text("已停止")
            assert page.is_enabled("#files") and not outgoing and not errors, (outgoing, errors)
            browser.close()
            print("四種視窗、停止測試、無外送請求與零瀏覽器錯誤檢查通過")
    finally:
        server.shutdown()
        server.server_close()


if __name__ == "__main__":
    main()
