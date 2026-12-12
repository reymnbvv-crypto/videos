"""《雲山巨城》零件工坊。公尺制，建模時以影片座標計算，寫入 Blender 時轉為 Z 向上。"""
from math import sin, cos, tau
from pathlib import Path

import bpy
from mathutils import Vector

HERE = Path(__file__).resolve().parent
V = Vector
X, Y, Z = V((1, 0, 0)), V((0, 1, 0)), V((0, 0, 1))
O = X * 0
materials = {}


def begin():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.context.preferences.filepaths.save_version = 0
    bpy.context.scene.unit_settings.system = 'METRIC'
    materials.clear()


def finish(name):
    bpy.ops.object.select_all(action='DESELECT')
    for area in bpy.context.screen.areas:
        if area.type == 'VIEW_3D':
            for space in area.spaces:
                if space.type == 'VIEW_3D':
                    space.clip_end = 4000
                    space.region_3d.view_distance = 180
                    space.shading.color_type = 'MATERIAL'
    bpy.ops.wm.save_as_mainfile(filepath=str(HERE / (name+'.blend')), compress=True)
    bpy.ops.export_scene.gltf(filepath=str(HERE / (name+'.glb')), export_format='GLB',
                              export_yup=True, export_tangents=False, export_normals=True,
                              export_materials='EXPORT', export_animations=False, export_cameras=False)


def paint(key, kind, rgb):
    def linear(v):
        x = v / 255
        return ((x + .055) / 1.055)**2.4 if x > .04045 else x / 12.92
    m = bpy.data.materials.new(str(kind)+'_'+key)
    m.diffuse_color = [linear((rgb >> p) & 255) for p in (16, 8, 0)]+[1]
    m.metallic = {2: .81, 3: .66}.get(kind, 0)
    m.roughness = {1: .64, 2: .33, 3: .43, 4: .51, 6: .88}.get(kind, .73)
    materials[key] = m


def palette():
    for p in [
        ('elm', 1, 0x935839), ('lacquer', 1, 0x9F341F), ('chestnut', 1, 0x593025),
        ('blackwood', 1, 0x392523), ('oak', 1, 0x815037), ('gold', 2, 0xF3C779),
        ('bronze', 2, 0xC27A42), ('copper', 2, 0x945236), ('jade', 2, 0x4B8F84),
        ('iron', 3, 0x3C4245), ('steel', 3, 0x738080), ('black', 3, 0x1C2327),
        ('tile', 4, 0x2D5555), ('light', 5, 0xFFB24A), ('paper', 6, 0xF0C898)
    ]:
        paint(*p)


def coords(v):
    return (v.x, -v.z, v.y)


def radial(a):
    return X*cos(a)+Y*sin(a)


def axes(d, side):
    k = (d.normalized())
    if side is None or abs(k.dot(side.normalized())) > .998:
        side = Z if abs(k.z) < .94 else Y
    u = (side-k*side.dot(k)).normalized()
    return u, k.cross(u)


def group(name, at=O, parent=None):
    obj = bpy.data.objects.new(name, None)
    bpy.context.collection.objects.link(obj)
    obj.parent = parent
    obj.location = coords(at)
    return obj


class Metal:
    """每一件可獨立變動的零件群是一個可編輯網格。帶圓角的斷面、轉成與船舷共用放樣。"""
    def __init__(self):
        self.points, self.faces, self.colours, self.smooth = [], [], [], []

    def mesh(self, name, parent=None, at=O):
        if not self.faces:
            return None
        g = bpy.data.meshes.new(name)
        g.from_pydata(self.points, [], self.faces)
        ids = list(dict.fromkeys(self.colours))
        for mat in ids:
            g.materials.append(materials[mat])
        g.polygons.foreach_set('material_index', [ids.index(c) for c in self.colours])
        g.polygons.foreach_set('use_smooth', self.smooth)
        g.update()
        obj = bpy.data.objects.new(name, g)
        bpy.context.collection.objects.link(obj)
        obj.parent = parent
        obj.location = coords(at)
        return obj

    def face(self, indices, colour, smooth=False):
        self.faces.append(indices)
        self.colours.append(colour)
        self.smooth.append(smooth)

    def loft(self, stations, colour, loop=True, caps=False, smooth=False, closed=False):
        base = len(self.points)
        n, length = len(stations[0]), len(stations)
        for layer in stations:
            self.points.extend(coords(v) for v in layer)
        for j in range(length if closed else length-1):
            a, b = base+n*j, base+n*((j+1) % length)
            for i in range(n if loop else n-1):
                k = (i+1) % n
                c = colour(j, i) if callable(colour) else colour
                self.face((a+i, a+k, b+k, b+i), c, smooth)
        if caps:
            self.face(tuple(range(base+n-1, base-1, -1)), colour)
            self.face(tuple(range(base+n*(length-1), base+n*length)), colour)

    def beam(self, p, q, w, h, colour, bevel=0, side=Z):
        if (q-p).length < 1e-5:
            return
        u, v = axes(q-p, side)
        a, b = w*.5, h*.5
        k = min(bevel, .8*min(a, b))
        if k > 0:
            contour = [(-a+k, -b), (a-k, -b), (a, -b+k), (a, b-k),
                       (a-k, b), (-a+k, b), (-a, b-k), (-a, -b+k)]
        else:
            contour = [(-a, -b), (a, -b), (a, b), (-a, b)]
        self.loft([[pos+u*x+v*y for x, y in contour] for pos in (p, q)], colour, caps=True)

    def box(self, x, y, z, w, h, d, colour, bevel=0):
        self.beam(V((x, y, z-d*.5)), V((x, y, z+d*.5)), w, h, colour, bevel, X)

    def turn(self, center, profile, segments, colour, axis=Z, closed=False, angle=0, smooth=False):
        u, v = axes(axis, X)
        circle = [u*cos(tau*i/segments+angle)+v*sin(tau*i/segments+angle) for i in range(segments)]
        layers = [[center+axis*y+c*r for c in circle] for r, y in profile]
        self.loft(layers, colour, closed=closed, smooth=smooth)

    def rim(self, inner, outer, z, width, colour, bevel=0, segments=96, p=O, axis=Z):
        i, o, t, b = inner, outer, z+width*.5, z-width*.5
        k = min((o-i)*.38, width*.38, bevel)
        profile = [(i, b), (o, b), (o, t), (i, t)] if not k else [
            (i+k, b), (o-k, b), (o, b+k), (o, t-k),
            (o-k, t), (i+k, t), (i, t-k), (i, b+k)]
        self.turn(p, profile, segments, colour, axis=axis, closed=True)

    def rod(self, p, q, r, colour, n=8, r2=None):
        if (q-p).length < 1e-5:
            return
        u, v = axes(q-p, X)
        dirs = [u*cos(i*tau/n)+v*sin(i*tau/n) for i in range(n)]
        self.loft([[p+r*w for w in dirs], [q+(r if r2 is None else r2)*w for w in dirs]],
                  colour, caps=True, smooth=n > 7)

    def cable(self, stations, r, colour, n=5, side=X):
        rows = []
        for j, p in enumerate(stations):
            d = stations[min(j+1, len(stations)-1)]-stations[max(0, j-1)]
            u, v = axes(d, side)
            rows.append([p+r*(cos(tau*i/n)*u+sin(tau*i/n)*v) for i in range(n)])
            side = u
        self.loft(rows, colour, smooth=True)
