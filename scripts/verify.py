#!/usr/bin/env python3
"""
CodeReel Studio — Antigravity Remote 自動化驗證與視覺自檢工具
功能：
1. 檢查 videos/manifest.json 與各影片 meta.json / subtitles.json 結構完整性。
2. 啟動本機臨時 HTTP 伺服器，使用內建 Chrome + Playwright 進行無錯誤驗證（零 console.error / pageerror / HTTP 4xx+）。
3. 驗證進度條拖曳（Scrubbing）與逐格步進（Frame Stepping）精確度，並檢查畫布非全空白。
4. 為每支影片擷取 6 張關鍵影格並拼貼成 Contact Sheet（3×2），供 AI Agent 視覺審查構圖與排版。

用法：
  python3 scripts/verify.py --all --screenshot-dir /tmp/codereel-qa
  python3 scripts/verify.py --video 001-quantum-superposition --screenshot-dir /tmp/codereel-qa
"""

import argparse
import functools
import http.server
import io
import json
import os
import socketserver
import sys
import threading
import time
from pathlib import Path

from PIL import Image, ImageDraw
from playwright.sync_api import sync_playwright

REPO_ROOT = Path(__file__).resolve().parent.parent
MANIFEST_PATH = REPO_ROOT / "videos" / "manifest.json"
CHROME_PATH = "/usr/bin/google-chrome"
VALID_RATIOS = {"16:9", "9:16", "1:1", "4:3", "21:9"}
VALID_STATUSES = {"published", "draft", "archived"}


class QuietHandler(http.server.SimpleHTTPRequestHandler):
    def log_message(self, format, *args):
        pass


def start_temp_server(root_dir: Path):
    handler = functools.partial(QuietHandler, directory=str(root_dir))
    socketserver.TCPServer.allow_reuse_address = True
    httpd = socketserver.TCPServer(("127.0.0.1", 0), handler)
    port = httpd.server_address[1]
    thread = threading.Thread(target=httpd.serve_forever, daemon=True)
    thread.start()
    return httpd, port


def validate_manifest_and_files(target_video_id=None):
    if not MANIFEST_PATH.exists():
        raise RuntimeError(f"找不到片庫索引檔：{MANIFEST_PATH}")

    manifest = json.loads(MANIFEST_PATH.read_text(encoding="utf-8"))
    videos = manifest.get("videos", [])
    if not isinstance(videos, list) or not videos:
        raise RuntimeError("videos/manifest.json 的 videos 欄位必須為非空陣列")

    seen_ids = set()
    selected = []
    for entry in videos:
        vid = entry.get("id")
        if not vid or vid in seen_ids:
            raise RuntimeError(f"影片 id 缺失或重複：{vid}")
        seen_ids.add(vid)

        vdir = REPO_ROOT / "videos" / vid
        meta_path = vdir / "meta.json"
        js_path = vdir / "video.js"
        sub_path = vdir / "subtitles.json"

        for req in (meta_path, js_path):
            if not req.exists():
                raise RuntimeError(f"影片 {vid} 缺少必要檔案：{req.relative_to(REPO_ROOT)}")

        meta = json.loads(meta_path.read_text(encoding="utf-8"))
        if meta.get("id") != vid:
            raise RuntimeError(f"{vid}/meta.json 的 id 與 manifest 不一致")
        if meta.get("aspectRatio", "16:9") not in VALID_RATIOS:
            raise RuntimeError(f"{vid} 使用未支援的比例：{meta.get('aspectRatio')}")
        if meta.get("status", "published") not in VALID_STATUSES:
            raise RuntimeError(f"{vid} 使用無效的狀態：{meta.get('status')}")
        if not isinstance(meta.get("duration"), (int, float)) or meta["duration"] <= 0:
            raise RuntimeError(f"{vid} 的 duration 必須大於 0")

        if sub_path.exists():
            subs = json.loads(sub_path.read_text(encoding="utf-8"))
            if not isinstance(subs, list):
                raise RuntimeError(f"{vid}/subtitles.json 必須為陣列")

        script_path = vdir / "voiceover-script.json"
        if script_path.exists():
            script_data = json.loads(script_path.read_text(encoding="utf-8"))
            if not isinstance(script_data, (dict, list)):
                raise RuntimeError(f"{vid}/voiceover-script.json 格式無效")

        if meta.get("hasVoiceover"):
            vo_rel = (meta.get("audio") or {}).get("voiceover")
            if not vo_rel:
                raise RuntimeError(f"{vid} 標記 hasVoiceover=true 但未設定 audio.voiceover")
            vo_path = vdir / vo_rel
            if not vo_path.exists() or vo_path.stat().st_size < 1000:
                raise RuntimeError(f"{vid} 缺少有效旁白音檔：{vo_path.relative_to(REPO_ROOT)}")

        if target_video_id is None or target_video_id == vid:
            selected.append(meta)

    if target_video_id and not selected:
        raise RuntimeError(f"在 manifest.json 中找不到影片：{target_video_id}")
    return selected


def check_frame_not_blank(img: Image.Image, label: str):
    rgb = img.convert("RGB").resize((64, 36))
    extrema = rgb.getextrema()
    spread = sum(hi - lo for lo, hi in extrema)
    if spread < 15:
        raise RuntimeError(f"畫布疑似全空白或純色異常：{label}（色階分佈={spread}）")


def build_contact_sheet(frames, out_path: Path, title: str):
    """將 6 張關鍵影格拼貼為 3×2 高清審查圖（自動適配橫式或直式比例）"""
    if not frames:
        return
    cols, rows = 3, 2
    sample_w, sample_h = frames[0][1].size
    is_portrait = sample_h > sample_w
    cell_w = 420 if is_portrait else 640
    cell_h = int(cell_w * sample_h / max(1, sample_w))
    pad = 18
    header_h = 52
    label_h = 28

    sheet_w = pad + cols * (cell_w + pad)
    sheet_h = header_h + pad + rows * (cell_h + label_h + pad)
    sheet = Image.new("RGB", (sheet_w, sheet_h), (18, 17, 16))
    draw = ImageDraw.Draw(sheet)
    draw.text((pad, 16), f"CodeReel QA Contact Sheet - {title}", fill=(244, 241, 234))

    for idx, (caption, img) in enumerate(frames[: cols * rows]):
        r = idx // cols
        c = idx % cols
        x = pad + c * (cell_w + pad)
        y = header_h + pad + r * (cell_h + label_h + pad)
        resized = img.convert("RGB").resize((cell_w, cell_h), Image.Resampling.LANCZOS)
        sheet.paste(resized, (x, y))
        draw.rectangle([x, y, x + cell_w - 1, y + cell_h - 1], outline=(70, 66, 62), width=1)
        draw.text((x + 4, y + cell_h + 6), caption, fill=(195, 188, 178))

    out_path.parent.mkdir(parents=True, exist_ok=True)
    sheet.save(out_path, format="PNG")


def verify_gallery_and_videos(videos, screenshot_dir: Path, check_gallery: bool):
    httpd, port = start_temp_server(REPO_ROOT)
    base_url = f"http://127.0.0.1:{port}/index.html"
    errors = []

    try:
        with sync_playwright() as p:
            launch_kwargs = {"headless": True, "args": ["--no-sandbox"]}
            if os.path.exists(CHROME_PATH):
                launch_kwargs["executable_path"] = CHROME_PATH
            browser = p.chromium.launch(**launch_kwargs)
            page = browser.new_page(viewport={"width": 1440, "height": 900}, device_scale_factor=2)

            page.on("console", lambda m: errors.append(f"[console.{m.type}] {m.text}") if m.type == "error" else None)
            page.on("pageerror", lambda e: errors.append(f"[pageerror] {e}"))
            page.on("response", lambda r: errors.append(f"[HTTP {r.status}] {r.url}") if r.status >= 400 else None)

            if check_gallery:
                print("▸ 驗證片庫首頁（暗色 / 亮色模式、篩選與收藏）...")
                page.goto(base_url, wait_until="networkidle")
                page.wait_for_selector(".video-card")
                time.sleep(0.7)
                if screenshot_dir:
                    screenshot_dir.mkdir(parents=True, exist_ok=True)
                    page.screenshot(path=str(screenshot_dir / "gallery_dark.png"))

                # 驗證收藏與篩選
                initial_count = page.locator(".video-card").count()
                if initial_count != len(videos):
                    raise RuntimeError(f"片庫卡片數量不符：預期 {len(videos)}，實際 {initial_count}")

                page.click(".card-star-btn >> nth=0")
                page.click("#filter-col-favorites")
                if page.locator(".video-card").count() != 1:
                    raise RuntimeError("收藏篩選未正確過濾為 1 部作品")
                page.click("#filter-col-all")

                # 驗證亮色主題切換
                page.click("#theme-toggle-btn")
                time.sleep(0.35)
                if page.evaluate("document.documentElement.getAttribute('data-theme')") != "light":
                    raise RuntimeError("亮色主題切換失敗")
                if screenshot_dir:
                    page.screenshot(path=str(screenshot_dir / "gallery_light.png"))

                # 切回暗色主題
                page.click("#theme-toggle-btn")
                time.sleep(0.2)

            for meta in videos:
                vid = meta["id"]
                dur = float(meta["duration"])
                print(f"▸ 驗證影片 [{vid}] ({meta.get('aspectRatio', '16:9')}, {dur}s)...")
                page.goto(f"{base_url}#/video/{vid}", wait_until="networkidle")
                page.wait_for_selector("#player-canvas")
                page.wait_for_function(
                    "(id) => window.__CODEREEL_PLAYER__ && window.__CODEREEL_PLAYER__.getState().videoId === id",
                    arg=vid,
                )
                time.sleep(0.35)

                # 若為含旁白影片，確認人聲軌道音量滑桿已正確啟用
                if meta.get("hasVoiceover"):
                    voice_disabled = page.evaluate("() => Boolean(document.querySelector('#vol-voice')?.disabled)")
                    if voice_disabled:
                        raise RuntimeError(f"{vid} 標記含人聲旁白，但播放器 #vol-voice 滑桿仍處於停用狀態")

                # 驗證 Scrubbing 與逐格步進精準度
                probe_t = round(dur * 0.35, 2)
                page.evaluate("(t) => window.__CODEREEL_PLAYER__.seek(t)", probe_t)
                st0 = page.evaluate("() => window.__CODEREEL_PLAYER__.getState()")
                if abs(st0["currentTime"] - probe_t) > 0.02:
                    raise RuntimeError(f"{vid} Scrubbing 定位不準：{st0}")

                page.evaluate("() => window.__CODEREEL_PLAYER__.stepFrame(1)")
                st1 = page.evaluate("() => window.__CODEREEL_PLAYER__.getState()")
                if st1["frame"] != st0["frame"] + 1:
                    raise RuntimeError(f"{vid} 下一格步進異常：{st0['frame']} -> {st1['frame']}")

                page.evaluate("() => window.__CODEREEL_PLAYER__.stepFrame(-1)")
                st2 = page.evaluate("() => window.__CODEREEL_PLAYER__.getState()")
                if st2["frame"] != st0["frame"]:
                    raise RuntimeError(f"{vid} 上一格步進異常：{st1['frame']} -> {st2['frame']}")

                # 擷取 6 個關鍵時間點並製作 Contact Sheet
                sample_ratios = [0.08, 0.24, 0.42, 0.60, 0.78, 0.93]
                frames = []
                canvas_el = page.locator("#player-canvas")
                for ratio in sample_ratios:
                    ts = round(dur * ratio, 2)
                    page.evaluate("(t) => window.__CODEREEL_PLAYER__.seek(t)", ts)
                    time.sleep(0.08)
                    raw_png = canvas_el.screenshot()
                    img = Image.open(io.BytesIO(raw_png))
                    check_frame_not_blank(img, f"{vid} @ {ts}s")
                    frames.append((f"t = {ts:.2f}s ({int(ratio * 100)}%)", img))

                if screenshot_dir:
                    sheet_path = screenshot_dir / f"contact_{vid}.png"
                    build_contact_sheet(frames, sheet_path, f"{vid} ({meta.get('aspectRatio', '16:9')})")
                    print(f"  ✓ Contact Sheet 已輸出：{sheet_path}")

                    # 另存一張完整劇院播放器檢視圖（停在 posterTime）
                    poster_t = float(meta.get("posterTime", dur * 0.35))
                    page.evaluate("(t) => window.__CODEREEL_PLAYER__.seek(t)", poster_t)
                    time.sleep(0.15)
                    player_shot = screenshot_dir / f"player_{vid}.png"
                    page.screenshot(path=str(player_shot))
                    print(f"  ✓ 劇院截圖已輸出：{player_shot}")

            browser.close()
    finally:
        httpd.shutdown()

    if errors:
        print("\n✗ 偵測到以下瀏覽器執行錯誤：", file=sys.stderr)
        for err in errors:
            print(f"  - {err}", file=sys.stderr)
        raise SystemExit(1)


def main():
    parser = argparse.ArgumentParser(description="CodeReel Studio 自動化驗證與視覺自檢工具")
    parser.add_argument("--video", help="只驗證指定影片 ID（例如 001-quantum-superposition）")
    parser.add_argument("--all", action="store_true", help="驗證片庫首頁與所有註冊影片")
    parser.add_argument("--screenshot-dir", default="/tmp/codereel-qa", help="截圖與 Contact Sheet 輸出目錄")
    args = parser.parse_args()

    target_id = args.video if args.video else None
    check_gallery = args.all or (target_id is None)
    screenshot_dir = Path(args.screenshot_dir) if args.screenshot_dir else None

    print("▸ 檢查 manifest.json 與影片檔案格式...")
    videos = validate_manifest_and_files(target_id)
    print(f"  ✓ 檔案結構驗證通過（共 {len(videos)} 部目標影片）")

    verify_gallery_and_videos(videos, screenshot_dir, check_gallery)
    print("\n✅ 全部自動化驗證通過（0 Console/Page/HTTP 錯誤）！")


if __name__ == "__main__":
    main()
