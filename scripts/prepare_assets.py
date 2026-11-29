#!/usr/bin/env python3
"""
CodeReel Studio — 外部素材整理與最佳化腳本（upload/ → videos/<id>/assets/）
功能：
1. 列出 upload/ 目錄內待取用的素材檔案（忽略 README.md 與隱藏檔）。
2. 將指定圖片自動縮放至合理上限（預設最長邊 1600px）並轉換為輕量 WebP（保留透明度），
   或將 CSV / JSON 數據檔與 SVG 向量圖整理匯入 videos/<video-id>/assets/。
3. 取用完成後預設自動刪除（或搬移清空）upload/ 內的原始檔，貫徹「取用後不留存於 upload/」原則。

用法：
  python3 scripts/prepare_assets.py --list
  python3 scripts/prepare_assets.py --video 005-media-bgm-showcase --files ship.png specs.csv
  python3 scripts/prepare_assets.py --video 005-media-bgm-showcase --files ship.png --rename hero-ship
  python3 scripts/prepare_assets.py --video 005-media-bgm-showcase --all-upload
"""

import argparse
import json
import re
import shutil
import sys
from pathlib import Path

from PIL import Image, ImageOps

REPO_ROOT = Path(__file__).resolve().parent.parent
UPLOAD_DIR = REPO_ROOT / "upload"
VIDEOS_DIR = REPO_ROOT / "videos"

IMAGE_EXTS = {".png", ".jpg", ".jpeg", ".webp", ".bmp", ".tiff", ".tif"}
PASSTHROUGH_EXTS = {".svg", ".csv", ".json"}
AUDIO_EXTS = {".mp3", ".wav", ".ogg", ".m4a", ".flac"}
RESERVED_NAMES = {"README.md", ".gitkeep"}


def slugify_stem(name: str) -> str:
    stem = Path(name).stem.strip().lower()
    stem = re.sub(r"[\s_]+", "-", stem)
    stem = re.sub(r"[^a-z0-9\-\u4e00-\u9fff]+", "", stem)
    stem = re.sub(r"-{2,}", "-", stem).strip("-")
    return stem or "asset"


def list_upload_files():
    if not UPLOAD_DIR.exists():
        return []
    files = []
    for p in sorted(UPLOAD_DIR.iterdir()):
        if p.name in RESERVED_NAMES or p.name.startswith("."):
            continue
        if p.is_file():
            files.append(p)
    return files


def format_size(num_bytes: int) -> str:
    if num_bytes < 1024:
        return f"{num_bytes} B"
    if num_bytes < 1024 * 1024:
        return f"{num_bytes / 1024:.1f} KB"
    return f"{num_bytes / (1024 * 1024):.2f} MB"


def process_image(src: Path, dst_dir: Path, target_stem: str, max_dim: int, quality: int, keep_format: bool):
    with Image.open(src) as im:
        im = ImageOps.exif_transpose(im)
        orig_w, orig_h = im.size
        has_alpha = im.mode in ("RGBA", "LA") or ("transparency" in im.info)

        if max(orig_w, orig_h) > max_dim:
            scale = max_dim / max(orig_w, orig_h)
            new_w = max(1, round(orig_w * scale))
            new_h = max(1, round(orig_h * scale))
            im = im.resize((new_w, new_h), Image.Resampling.LANCZOS)
        else:
            new_w, new_h = orig_w, orig_h

        if keep_format and src.suffix.lower() in {".jpg", ".jpeg", ".png", ".webp"}:
            out_ext = ".jpg" if src.suffix.lower() == ".jpeg" else src.suffix.lower()
            out_path = dst_dir / f"{target_stem}{out_ext}"
            if out_ext == ".jpg":
                im.convert("RGB").save(out_path, format="JPEG", quality=quality, optimize=True)
            elif out_ext == ".png":
                im.save(out_path, format="PNG", optimize=True)
            else:
                im.save(out_path, format="WEBP", quality=quality, method=6)
        else:
            out_path = dst_dir / f"{target_stem}.webp"
            converted = im.convert("RGBA") if has_alpha else im.convert("RGB")
            converted.save(out_path, format="WEBP", quality=quality, method=6)

    return {
        "kind": "image",
        "key": target_stem,
        "output": out_path,
        "width": new_w,
        "height": new_h,
        "origSize": src.stat().st_size,
        "newSize": out_path.stat().st_size,
    }


def process_passthrough(src: Path, dst_dir: Path, target_stem: str):
    ext = src.suffix.lower()
    out_path = dst_dir / f"{target_stem}{ext}"
    if ext == ".json":
        data = json.loads(src.read_text(encoding="utf-8"))
        out_path.write_text(json.dumps(data, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    else:
        shutil.copy2(src, out_path)
    kind = "image" if ext == ".svg" else "data"
    return {
        "kind": kind,
        "key": target_stem,
        "output": out_path,
        "origSize": src.stat().st_size,
        "newSize": out_path.stat().st_size,
    }


def main():
    parser = argparse.ArgumentParser(description="CodeReel Studio 外部素材整理工具（upload/ → videos/<id>/assets/）")
    parser.add_argument("--list", action="store_true", help="列出 upload/ 目前所有待處理素材")
    parser.add_argument("--video", help="目標影片 ID（例如 005-media-bgm-showcase）")
    parser.add_argument("--files", nargs="+", help="指定要從 upload/ 取用的檔名（或專案內相對路徑）")
    parser.add_argument("--all-upload", action="store_true", help="取用 upload/ 內所有可支援之圖片與數據檔")
    parser.add_argument("--rename", nargs="+", help="對應 --files 的目標檔名主幹（不含副檔名）")
    parser.add_argument("--max-dim", type=int, default=1600, help="圖片最長邊上限像素（預設 1600）")
    parser.add_argument("--quality", type=int, default=86, help="WebP/JPEG 壓縮品質（預設 86）")
    parser.add_argument("--keep-format", action="store_true", help="保留原副檔名而不強制轉 WebP")
    parser.add_argument("--keep-source", action="store_true", help="測試用：保留來源檔不刪除（預設會清除 upload/ 內原檔）")
    args = parser.parse_args()

    if args.list:
        files = list_upload_files()
        if not files:
            print("upload/ 目前沒有待處理的外部素材。")
            return
        print(f"upload/ 待處理素材（共 {len(files)} 筆）：")
        for f in files:
            ext = f.suffix.lower()
            cat = "圖片" if ext in IMAGE_EXTS or ext == ".svg" else "數據" if ext in {".csv", ".json"} else "音訊" if ext in AUDIO_EXTS else "其他"
            print(f"  - [{cat}] {f.name} ({format_size(f.stat().st_size)})")
        return

    if not args.video:
        parser.error("請指定 --video <video-id> 或使用 --list 檢視 upload/ 內容")

    video_dir = VIDEOS_DIR / args.video
    assets_dir = video_dir / "assets"
    audio_dir = video_dir / "audio"

    selected = []
    if args.all_upload:
        selected = list_upload_files()
    elif args.files:
        for item in args.files:
            candidate = Path(item)
            if not candidate.is_absolute():
                in_upload = UPLOAD_DIR / item
                candidate = in_upload if in_upload.exists() else (REPO_ROOT / item)
            if not candidate.exists() or not candidate.is_file():
                raise SystemExit(f"找不到來源檔案：{item}")
            selected.append(candidate)
    else:
        parser.error("請指定 --files <檔名...> 或 --all-upload")

    if not selected:
        print("沒有可處理的素材檔案。")
        return

    if args.rename and len(args.rename) != len(selected):
        raise SystemExit("--rename 數量必須與來源檔案數量一致")

    assets_dir.mkdir(parents=True, exist_ok=True)
    results = []

    for idx, src in enumerate(selected):
        ext = src.suffix.lower()
        target_stem = slugify_stem(args.rename[idx]) if args.rename else slugify_stem(src.name)

        if ext in IMAGE_EXTS:
            info = process_image(src, assets_dir, target_stem, args.max_dim, args.quality, args.keep_format)
        elif ext in PASSTHROUGH_EXTS:
            info = process_passthrough(src, assets_dir, target_stem)
        elif ext in AUDIO_EXTS:
            audio_dir.mkdir(parents=True, exist_ok=True)
            out_path = audio_dir / f"{target_stem}{ext}"
            shutil.copy2(src, out_path)
            info = {
                "kind": "audio",
                "key": target_stem,
                "output": out_path,
                "origSize": src.stat().st_size,
                "newSize": out_path.stat().st_size,
            }
        else:
            raise SystemExit(f"不支援自動匯入正式目錄的副檔名：{src.name}（若為純參考檔請先讀取後手動移至 workspace 或刪除）")

        results.append(info)

        # 只要來源位於 upload/ 且未指定 --keep-source，處理成功後立刻刪除原檔不留存
        try:
            src.resolve().relative_to(UPLOAD_DIR.resolve())
            in_upload = True
        except ValueError:
            in_upload = False

        if in_upload and not args.keep_source and src.name not in RESERVED_NAMES:
            src.unlink()
            removed_note = "（已自 upload/ 移除原檔）"
        else:
            removed_note = ""

        rel_out = info["output"].relative_to(video_dir).as_posix()
        dim_note = f" {info['width']}×{info['height']}" if "width" in info else ""
        print(
            f"✓ [{info['kind']}] {src.name} → {args.video}/{rel_out}{dim_note} "
            f"({format_size(info['origSize'])} → {format_size(info['newSize'])}){removed_note}"
        )

    # 輸出可直接貼入 meta.json 的 assets 建議片段
    snippet = {"images": {}, "data": {}}
    for info in results:
        rel_out = info["output"].relative_to(video_dir).as_posix()
        if info["kind"] == "image":
            snippet["images"][info["key"]] = {
                "src": rel_out,
                "caption": "",
                "credit": "",
            }
        elif info["kind"] == "data":
            snippet["data"][info["key"]] = rel_out

    if snippet["images"] or snippet["data"]:
        clean = {k: v for k, v in snippet.items() if v}
        print("\n可直接貼入 meta.json 的 assets 欄位參考：")
        print(json.dumps({"assets": clean}, ensure_ascii=False, indent=2))


if __name__ == "__main__":
    main()
