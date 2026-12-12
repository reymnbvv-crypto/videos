"""為影片目錄內的靜態 ES imports 標上同一版號，防止新入口誤用舊相依模組。

例：python3 scripts/version_video.py 009-paper-whale
重跑會忽略上次產生的版本參數。--check 僅比對，不寫入。網站仍由靜態檔案直接提供。
"""
import argparse
import hashlib
import json
from pathlib import Path
import re

VIDEOS = Path(__file__).resolve().parents[1] / 'videos'
# 專案採靜態 import、export ... from。只處理影片內 ./ 路徑，不動共用引擎或其他參數。
IMPORT = re.compile(
    r'''(?m)^(?P<head>[ \t]*(?:import\s+(?:(?:[\w*{},\s$]+?)\s+from\s+)?|export\s+(?:\*|\{[^}]*\})\s+from\s+)'''
    r'''(?P<quote>["']))(?P<file>\./[\w./-]+\.js)(?:\?v=[\w.-]+)?(?P=quote)'''
)


def update_versions(video_id, check=False):
    if not re.fullmatch(r'[a-z0-9][a-z0-9-]*', video_id):
        raise ValueError('請使用影片 ID')
    root = VIDEOS / video_id
    manifest = VIDEOS / 'manifest.json'
    meta = root / 'meta.json'
    if json.loads(meta.read_text(encoding='utf-8')).get('id') != video_id:
        raise ValueError('影片目錄和 meta.json 不一致')
    files = {}

    def visit(path):
        if not path.resolve().is_relative_to(root.resolve()):
            raise ValueError(f'影片相依檔不在目錄內 {path}')
        if path in files:
            return
        code = path.read_text(encoding='utf-8')
        files[path] = IMPORT.sub(r'\g<head>\g<file>\g<quote>', code)
        for dep in IMPORT.finditer(code):
            visit(path.parent / dep['file'])

    visit(root / 'video.js')
    if (root / 'storyboard.js').is_file():
        visit(root / 'storyboard.js')
    digest = hashlib.sha256()
    for path in sorted(files):
        digest.update(path.relative_to(root).as_posix().encode() + b'\0')
        digest.update(files[path].encode() + b'\0')
    version = digest.hexdigest()[:12]
    edits = {p: IMPORT.sub(r'\g<head>\g<file>?v=' + version + r'\g<quote>', code) for p, code in files.items()}
    # 保留現有 JSON 的縮排、欄位順序和其他影片資料。
    field = re.compile(r'(?m)^(?P<indent>[ \t]*)"id":\s*"' + re.escape(video_id) +
                       r'",(?:\s*"moduleVersion":\s*"[^"]*",)?')
    for path in (meta, manifest):
        contents = path.read_text(encoding='utf-8')
        replacement = (rf'\g<indent>"id": "{video_id}",' + '\n' +
                       rf'\g<indent>"moduleVersion": "{version}",')
        output, count = field.subn(replacement, contents)
        if count != 1:
            raise ValueError(f'找不到唯一影片索引 {path}')
        json.loads(output)
        edits[path] = output

    changes = [p for p, output in edits.items() if p.read_text(encoding='utf-8') != output]
    if check and changes:
        outdated = '、'.join(p.name for p in changes)
        raise ValueError(f'{outdated} 的版號過期，請執行 python3 scripts/version_video.py {video_id}')
    for path in changes:
        path.write_text(edits[path], encoding='utf-8')
    return version


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('video_id')
    parser.add_argument('--check', action='store_true')
    args = parser.parse_args()
    print(args.video_id, update_versions(args.video_id, args.check))
