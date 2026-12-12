"""本機逐格匯出的可選 PNG 快取。每個檔案完整落盤後再改名，可從任意缺口補繪。"""
import hashlib
import json
import struct
from pathlib import Path
from tempfile import NamedTemporaryFile

from PIL import Image, PngImagePlugin

from verify import REPO_ROOT


def sources(files):
    """使用相對路徑，並逐檔雜湊本次載入的同源程式、模型和預載資產。"""
    result = {}
    for path in files:
        name = path.relative_to(REPO_ROOT).as_posix()
        digest = hashlib.sha256()
        with path.open('rb') as file:
            while block := file.read(1024 * 1024):
                digest.update(block)
        result[name] = digest.hexdigest()
    return result


def valid_frame(path, shape, index):
    """核對每格的尺寸、快取識別碼、序號與 PNG 內容。"""
    if path.is_symlink() or not path.is_file():
        return False
    try:
        with Image.open(path, formats=['PNG']) as image:
            if (image.size != shape or image.mode != 'RGBA'
                    or image.info.get('CodeReel') != f'{path.parent.name}/{index}'):
                return False
            image.verify()  # 驗證 PNG 資料塊校驗碼，含 IDAT
        return True
    except (EOFError, OSError, ValueError, SyntaxError, struct.error):
        return False


class FrameCache:
    def __init__(self, parent, job, files, setup, chromium, egl):
        root = (REPO_ROOT / 'renders').resolve()
        parent = (REPO_ROOT / parent).resolve()
        if not root.is_relative_to(REPO_ROOT) or not parent.is_relative_to(root) or parent == root:
            raise ValueError('影格快取限於 renders 下的子目錄')
        self.shape = job['width'], job['height']
        self.frames = job['frames']
        self.files = tuple(sorted(files))
        data = dict(job=job, chromium=chromium, egl=egl, files=sources(self.files), setup=setup, format=1)
        manifest = json.dumps(data, ensure_ascii=False, sort_keys=True, separators=(',', ':'))
        self.key = hashlib.sha256(manifest.encode()).hexdigest()
        self.folder = parent / self.key
        if self.folder.is_symlink():
            raise ValueError('影格快取資料夾不可為符號連結')
        self.folder.mkdir(exist_ok=True, parents=True)
        self.index = 0

    def frame(self, index):
        return self.folder / f'{index:06d}.png'

    def valid(self, index):
        return valid_frame(self.frame(index), self.shape, index)

    def gaps(self):
        start = None
        for i in range(self.frames):
            if not self.valid(i):
                if start is None:
                    start = i
            elif start is not None:
                yield start, i - start
                start = None
        if start is not None:
            yield start, self.frames - start

    def write(self, rgba):
        info = PngImagePlugin.PngInfo()
        info.add_text('CodeReel', f'{self.key}/{self.index}')
        with NamedTemporaryFile(dir=self.folder, suffix='.writing', delete=False) as file:
            tmp = Path(file.name)
        try:
            with Image.frombytes('RGBA', self.shape, rgba) as image:
                image.save(tmp, format='PNG', pnginfo=info, compress_level=1)
            tmp.replace(self.frame(self.index))
        finally:
            tmp.unlink(missing_ok=True)
        self.index += 1
        return len(rgba)
