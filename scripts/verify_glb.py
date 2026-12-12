"""使用記憶體中的 GLB 檢查模型預載、動畫跳轉及切片釋放。"""

import io
import json
import struct

from PIL import Image
from playwright.sync_api import sync_playwright

from verify import CHROME_PATH, REPO_ROOT, start_temp_server


def make_model(external=False):
    """合成貼圖三角形，附兩段各一秒的平移動畫。"""
    png = io.BytesIO()
    Image.new("RGB", (2, 2), "red").save(png, format="PNG")
    binary = struct.pack("<23f", -1, -1, 0, 1, -1, 0, 0, 1, 0,  # 位置
                         0, 0, 1, 0, 0.5, 1, 0, 1,  # UV、時間
                         0, 0, 0, 4, 0, 0) + png.getvalue()  # 動畫鍵、圖片
    model = {
        "asset": {"version": "2.0"}, "scene": 0, "scenes": [{"nodes": [0]}],
        "nodes": [{"mesh": 0}], "meshes": [{"primitives": [
            {"attributes": {"POSITION": 0, "TEXCOORD_0": 1}, "material": 0}
        ]}],
        "materials": [{"pbrMetallicRoughness": {"baseColorTexture": {"index": 0}}}],
        "textures": [{"source": 0}],
        "images": [{"uri": "external.png"} if external else {"bufferView": 4, "mimeType": "image/png"}],
        "buffers": [{"byteLength": len(binary)}],
        "bufferViews": [{"buffer": 0, "byteOffset": offset, "byteLength": length}
                        for offset, length in [(0, 36), (36, 24), (60, 8), (68, 24), (92, len(png.getvalue()))]],
        "accessors": [
            {"bufferView": 0, "componentType": 5126, "count": 3, "type": "VEC3",
             "min": [-1, -1, 0], "max": [1, 1, 0]},
            {"bufferView": 1, "componentType": 5126, "count": 3, "type": "VEC2"},
            {"bufferView": 2, "componentType": 5126, "count": 2, "type": "SCALAR", "min": [0], "max": [1]},
            {"bufferView": 3, "componentType": 5126, "count": 2, "type": "VEC3"},
        ],
        "animations": [{
            "samplers": [{"input": 2, "output": 3, "interpolation": mode}],
            "channels": [{"sampler": 0, "target": {"node": 0, "path": "translation"}}],
        } for mode in ("LINEAR", "STEP")],
    }
    data = json.dumps(model).encode()
    data += b' ' * (-len(data) % 4)
    binary += b'\0' * (-len(binary) % 4)
    return (struct.pack('<4sIII4s', b'glTF', 2, 28 + len(data) + len(binary), len(data), b'JSON') +
            data + struct.pack('<I4s', len(binary), b'BIN\0') + binary)


CHECK = """async () => {
    const { loadGLB } = await import('/engine/glb.js');
    const { THREE, disposeObject3D } = await import('/engine/three.js');
    const { GLTFLoader } = await import('/engine/vendor/three/GLTFLoader.js');
    const { createRenderSession } = await import('/engine/render-session.js');
    const env = { baseUrl: './project/models' };
    const path = 'assets/test.glb';
    const root = new THREE.Scene();
    const session = await createRenderSession({
        async setup(env) {
            env.onDispose(() => disposeObject3D(root));
            return loadGLB(env, path);
        }
    }, env);
    const model = session.state;
    root.add(model.scene);
    const mesh = model.scene.children[0];
    const image = mesh.material.map.image;
    let released = 0;
    for (const obj of [mesh.geometry, mesh.material, mesh.material.map]) {
        obj.addEventListener('dispose', () => released++);
    }
    const positions = [[0.25], [0.75], [0.25], [1.25], [0.75, 1], [-0.25]]
        .map(args => model.sample(...args).children[0].position.x);
    session.dispose();
    model.dispose();
    const failures = [];
    const expectFailure = async (src, extra = {}) => {
        try { await loadGLB({ ...env, ...extra }, src); }
        catch (err) { failures.push(err.name === 'AbortError' ? err.name : err.message); }
    };
    await expectFailure('assets/external.glb');
    await expectFailure('https://example.invalid/test.glb');
    await expectFailure(path, { signal: AbortSignal.abort() });
    const controller = new AbortController();
    const parse = GLTFLoader.prototype.parseAsync;
    let lateReleases = 0;
    GLTFLoader.prototype.parseAsync = async function (...args) {
        const result = await parse.apply(this, args);
        result.scene.children[0].geometry.addEventListener('dispose', () => lateReleases++);
        controller.abort();
        return result;
    };
    await expectFailure(path, { signal: controller.signal });
    return {positions, failures, released, lateReleases, closed: !(image instanceof ImageBitmap) || !image.width};
}"""


def main():
    server, port = start_temp_server(REPO_ROOT)
    try:
        with sync_playwright() as playwright:
            browser = playwright.chromium.launch(executable_path=CHROME_PATH)
            page = browser.new_page()
            page.goto(f'http://127.0.0.1:{port}/videos/manifest.json')
            page.route('**/videos/project/models/assets/*.glb', lambda route: route.fulfill(
                content_type='model/gltf-binary', body=make_model(route.request.url.endswith('external.glb'))))
            links = []
            page.on('request', lambda r: links.append(r.url) if 'external.png' in r.url or 'example.invalid' in r.url else None)
            result = page.evaluate(CHECK)
            assert result['positions'] == [1, 3, 1, 1, 0, 3], result
            assert result['released'] == 3 and result['lateReleases'] == 1 and result['closed'], result
            assert not links, links
            errors = result['failures']
            assert len(errors) == 4 and '內嵌' in errors[0] and '同源' in errors[1], result
            assert errors[2:] == ['AbortError', 'AbortError'], result
            print('通過 GLB 內嵌貼圖、動畫倒拖／切換、外部資源拒絕、取消與一次性釋放')
            browser.close()
    finally:
        server.shutdown()
        server.server_close()


if __name__ == '__main__':
    main()
