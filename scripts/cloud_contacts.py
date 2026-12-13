"""在動畫用 GLB 中保存正、反面兩種距離的環境可見度。只納入一起運動的物件。"""
from pathlib import Path
import argparse
import hashlib
import json
import os
import struct
import subprocess
import sys

import numpy as np
from scipy.spatial.transform import Rotation

ROOT = Path(__file__).resolve().parents[1]
MODELS = ROOT/'videos/010-cloud-city/models'
OUT = ROOT/'renders/contact-build'
PARTS = {'watermill': [('Rotor', 'Cladding'), ('RotorFar',), ('Output',), ('OutputFar',)],
         'airship': [('Aerial',), ('Merchant',), ('Propeller',)]}


class Model:
    def __init__(self, path):
        raw = path.read_bytes()
        magic, version, size, offset, tag = struct.unpack_from('<4sIII4s', raw)
        if (magic, version, size, tag) != (b'glTF', 2, len(raw), b'JSON'):
            raise ValueError('GLB 檔頭錯誤')
        self.doc = doc = json.loads(raw[20:20+offset])
        length, kind = struct.unpack_from('<I4s', raw, offset+20)
        if kind != b'BIN\0' or length+28+offset != size or len(doc['buffers']) != 1:
            raise ValueError('只支援獨立一個二進位緩衝的 GLB')
        self.data = bytearray(raw[28+offset:28+offset+doc['buffers'][0]['byteLength']])
        self.parts = {node['name']: i for i, node in enumerate(doc['nodes'])}
        self.primitives = [p for m in doc['meshes'] for p in m['primitives']]
        self.samples = []
        # 允許直接從已加工的檔案重算，只取原始幾何。防止重複附加資料。
        prior = doc['asset'].get('extras', {}).get('contacts')
        if prior:
            if (len(self.data) != prior['end'] or len(doc['accessors']) != prior['accessors']+len(self.primitives)
                    or len(doc['bufferViews']) != prior['views']+1):
                raise ValueError('模型結構已修改，請從 Blender 重新匯出')
            del self.data[prior['bytes']:]
            del doc['accessors'][prior['accessors']:]
            del doc['bufferViews'][prior['views']:]
            for p in self.primitives:
                del p['attributes']['_CAVITY']

    def read(self, i):
        q = self.doc['accessors'][i]
        v = self.doc['bufferViews'][q['bufferView']]
        dtype = np.dtype({5121:'u1', 5123:'<u2', 5125:'<u4', 5126:'<f4'}[q['componentType']])
        size = {'SCALAR':1, 'VEC3':3, 'VEC4':4}[q['type']]
        if 'sparse' in q:
            raise ValueError('不支援稀疏屬性')
        return np.ndarray((q['count'],size), dtype=dtype, buffer=self.data,
                          offset=v.get('byteOffset',0)+q.get('byteOffset',0),
                          strides=(v.get('byteStride',dtype.itemsize*size),dtype.itemsize))

    def subassembly(self, file, names):
        tris, points, seen = [], [], set()
        def visit(index, parent):
            node = self.doc['nodes'][index]
            local = np.eye(4)
            if 'matrix' in node:
                local = np.array(node['matrix']).reshape((4,4)).T
            else:
                local[:3,3] = node.get('translation', [0]*3)
                local[:3,:3] = Rotation.from_quat(node.get('rotation',[0,0,0,1])).as_matrix()
                local[:3,:3] *= node.get('scale', [1]*3)
            matrix = parent @ local
            for child in node.get('children',[]):
                visit(child, matrix)
            if 'mesh' not in node:
                return
            mesh = node['mesh']
            for p in self.doc['meshes'][mesh]['primitives']:
                attr = p['attributes']
                pos = self.read(attr['POSITION']) @ matrix[:3,:3].T + matrix[:3,3]
                indices = self.read(p['indices']).reshape(-1,3)
                tris.append(pos[indices])
                # 水斗的 48 份外護板共用網格。全數作遮擋，只需保存第一份的結果。
                if mesh not in seen:
                    normals = self.read(attr['NORMAL']) @ np.linalg.inv(matrix[:3,:3])
                    points.append(np.column_stack([pos,normals]))
                    self.samples.append((p,len(pos)))
            seen.add(mesh)
        for name in names:
            visit(self.parts[name], np.eye(4))
        vertices = np.concatenate(points).astype('<f4')
        faces = np.concatenate(tris).astype('<f4')
        if not (np.isfinite(vertices).all() and np.isfinite(faces).all()):
            raise ValueError('模型出現無效座標')
        file.write(struct.pack('<ii',len(faces),len(vertices)))
        file.write(vertices.tobytes())
        file.write(faces.tobytes())

    def attach(self, path, samples, directions):
        doc = self.doc
        info = dict(bytes=len(self.data), views=len(doc['bufferViews']),
                    accessors=len(doc['accessors']), directions=directions)
        total = sum(n for _,n in self.samples)
        if samples.shape != (total,4) or samples[:,0].min() == samples[:,0].max():
            raise ValueError('取樣檔長度或可見度範圍不正確')
        if (samples[:,::2] < samples[:,1::2]).any():
            raise ValueError('近場可見度應大於等於遠場可見度')
        start = 0
        data = {}
        for p,n in self.samples:
            data[id(p)] = samples[start:start+n].tobytes()
            start += n
        # 另七個槳葉物件在 Blender 內僅平移，驗證幾何完全相同再沿用第一組的取樣。
        for mesh in doc['meshes']:
            if not mesh['name'].startswith('Propeller.'):
                continue
            root = doc['nodes'][self.parts['Propeller']]
            orig = doc['meshes'][root['mesh']]['primitives']
            for p,q in zip(mesh['primitives'],orig,strict=True):
                for key in ['POSITION','NORMAL']:
                    if not np.array_equal(self.read(p['attributes'][key]),self.read(q['attributes'][key])):
                        raise ValueError('槳葉幾何已變更')
                data[id(p)] = data[id(q)]
        self.data.extend(bytes(-len(self.data)%4))
        first = len(self.data)
        for p in self.primitives:
            count = doc['accessors'][p['attributes']['POSITION']]['count']
            p['attributes']['_CAVITY'] = len(doc['accessors'])
            doc['accessors'].append(dict(bufferView=info['views'],byteOffset=len(self.data)-first,
                                         componentType=5121,count=count,type='VEC4',normalized=True))
            if len(data[id(p)]) != count*4:
                raise ValueError('可見度屬性與位置數目不同')
            self.data.extend(data[id(p)])
        doc['bufferViews'].append(dict(buffer=0,byteOffset=first,byteLength=len(self.data)-first,
                                       byteStride=4,target=34962))
        info['end'] = doc['buffers'][0]['byteLength'] = len(self.data)
        doc['asset'].setdefault('extras', {})['contacts'] = info
        head = json.dumps(doc,separators=(',',':')).encode()
        head += b' '*(-len(head)%4)
        with path.open('wb') as stream:
            stream.write(struct.pack('<4sIII4s',b'glTF',2,len(head)+len(self.data)+28,len(head),b'JSON'))
            stream.write(head)
            stream.write(struct.pack('<I4s',len(self.data),b'BIN\0'))
            stream.write(self.data)
        test = Model(path)
        if test.data != self.data[:info['bytes']]:
            raise ValueError('寫回時變動了既有的網格資料')
        print(path.name, f'正面可見度均值 {samples[:,0].mean()/255:.3f} / {samples[:,1].mean()/255:.3f}',
              'SHA-256', hashlib.sha256(path.read_bytes()).hexdigest(), flush=True)


def main():
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument('--model', choices=list(PARTS))
    p.add_argument('--workers', type=int, default=3)
    p.add_argument('--directions', type=int, default=128)
    p.add_argument('--install', action='store_true')
    args = p.parse_args()
    if sys.byteorder != 'little' or not 1<=args.workers<=128 or not 4<=args.directions<=1024:
        raise ValueError('需要小端序主機、1 至 128 執行緒、4 至 1024 方向')
    OUT.mkdir(parents=True, exist_ok=True)
    tracer = OUT/'trace'
    subprocess.run(['g++','-std=c++17','-Wall','-Wextra','-Wpedantic','-O3','-fopenmp',
                    str(Path(__file__).with_suffix('.cpp')),'-o',str(tracer)],check=True)
    targets = []
    for name,groups in PARTS.items():
        if args.model and args.model != name:
            continue
        original = MODELS/(name+'.glb')
        model = Model(original)
        geom, raw, path = (OUT/(name+ext) for ext in ('.mesh','.raw','.glb'))
        with geom.open('wb') as f:
            for names in groups:
                model.subassembly(f,names)
            f.write(bytes(4))
        subprocess.run([str(tracer),str(geom),str(raw),str(args.directions)],
                       env={**os.environ,'OMP_NUM_THREADS':str(args.workers)},check=True)
        model.attach(path,np.fromfile(raw,np.uint8).reshape(-1,4),args.directions)
        targets.append((original,path))
    if args.install:
        for original,path in targets:
            original.write_bytes(path.read_bytes())


if __name__ == '__main__':
    main()
