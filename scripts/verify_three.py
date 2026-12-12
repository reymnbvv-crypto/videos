"""用 Chromium 驗證 3D 圖層的合成、跳轉、資源釋放與 WebGL 2 失效處理。"""

from playwright.sync_api import sync_playwright

from verify import CHROME_PATH, REPO_ROOT, start_temp_server


CHECK = """async disabled => {
    const {THREE, createCameraTrack, createPBRMaterial, addStudioLights, createThreeLayer,
           disposeObject3D} = await import('/engine/three.js');
    const {createRenderSession} = await import('/engine/render-session.js');
    function check(ok, message) { if (!ok) throw new Error(message); }
    function expectError(fn, pattern) {
        try { fn(); }
        catch (e) { if (pattern.test(e.message)) return; throw e; }
        throw new Error('應回報錯誤 ' + pattern);
    }
    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d', {willReadFrequently: true});
    const env = {width: 1920, height: 1080};
    if (disabled) {
        expectError(() => createThreeLayer(env), /WebGL 2/);
        return;
    }

    const track = createCameraTrack([
        {time: 0, position: [0, 0, 6], fov: 43},
        {time: 2, position: [2, 1, 5], target: [0, 1, 0], fov: 34, roll: 0.5},
        {time: 7, position: [-2, 2, 6], fov: 49, roll: 2},
    ]);
    const controller = new AbortController();
    const session = await createRenderSession({
        setup: createThreeLayer,
        render(ctx, t, env, layer) {
            track.apply(layer.camera, t);
            layer.draw(ctx);
        },
    }, env, {signal: controller.signal});
    const {camera, scene, renderer} = session.state;
    const gl = renderer.getContext();
    const rig = addStudioLights(scene, {key: {intensity: 3.15}});
    check(rig.key.intensity === 3.15, '燈光設定未生效');
    const group = new THREE.Group();
    const geometry = new THREE.TorusKnotGeometry(1, 0.28, 60, 16);
    const map = new THREE.DataTexture(new Uint8Array([255, 222, 180, 255]), 1, 1);
    map.needsUpdate = true;
    const material = createPBRMaterial({map, roughness: 0.25, clearcoat: 0.4});
    group.add(new THREE.Mesh(geometry, material));
    scene.add(group);
    const counts = [0, 0, 0];
    [map, material, geometry].forEach((obj, i) => obj.addEventListener('dispose', () => counts[i]++));

    function frame(t, purpose, w, h) {
        const quality = purpose === 'export' ? 'high' : 'preview';
        Object.assign(session.env.target, {purpose, quality});
        session.paint(ctx, t);
        check(gl.drawingBufferWidth === w && gl.drawingBufferHeight === h, '3D 算圖尺寸錯誤');
        check(session.env.target.layerWidth === w && session.env.target.layerHeight === h, '3D 尺寸回報錯誤');
    }
    const pixels = () => ctx.getImageData(0, 0, canvas.width, canvas.height).data;
    canvas.width = 1920;
    canvas.height = 1080;
    frame(2, 'preview', 1280, 720);
    check(camera.position.x === 2 && camera.fov === 34, '關鍵影格未命中');
    frame(0.2, 'preview', 1280, 720);
    const first = pixels();
    check(first[3] === 0 && first.some((n, i) => i % 4 === 3 && n === 255), '主體或透明背景錯誤');
    check(first.some((n, i) => i % 4 === 3 && n > 0 && n < 255), '缺少半透明邊緣');
    frame(3, 'preview', 1280, 720);
    check(pixels().some((n, i) => n !== first[i]), '運鏡未生效');
    frame(5, 'thumbnail', 560, 315);
    session.env.target.previewLimit = 480;
    frame(4, 'preview', 480, 270);
    frame(4, 'export', 1920, 1080);
    session.env.target.previewLimit = 1600;
    frame(0.2, 'preview', 1280, 720);
    check(pixels().every((n, i) => n === first[i]), '相同時間的像素不一致');
    controller.abort();
    check(gl.isContextLost(), '取消時未釋放 WebGL 2');
    session.dispose();
    disposeObject3D(group);
    check(counts.every(n => n === 1), '貼圖、材質、幾何應各釋放一次');

    const layer = createThreeLayer(env, {scale: 0.5, antialias: false});
    layer.draw(ctx);
    check(layer.renderer.domElement.width === 640, '縮放比例錯誤');

    const broken = createThreeLayer(env);
    broken.scene.add(new THREE.Mesh(new THREE.BoxGeometry(),
        new THREE.ShaderMaterial({fragmentShader:'void main(){ gl_FragColor = invalidColor; }'})));
    ctx.fillStyle = '#68dfe4';
    ctx.fillRect(0, 0, 12, 12);
    expectError(() => broken.draw(ctx), /著色器.*編譯/);
    check(ctx.getImageData(6, 6, 1, 1).data[0] === 104, '錯誤影格不可覆蓋原圖');
    expectError(() => broken.draw(ctx), /著色器.*編譯/);
    broken.dispose();
    layer.renderer.getContext().getExtension('WEBGL_lose_context').loseContext();
    expectError(() => layer.draw(ctx), /中斷/);
    layer.dispose();
}"""


def main():
    server, port = start_temp_server(REPO_ROOT)
    try:
        with sync_playwright() as p:
            for disabled in [False, True]:
                args = ['--disable-webgl'] if disabled else []
                browser = p.chromium.launch(executable_path=CHROME_PATH, args=args)
                page = browser.new_page()
                page.goto(f'http://127.0.0.1:{port}/videos/manifest.json')
                page.evaluate(CHECK, disabled)
                browser.close()
                print('通過 WebGL 2 不可用提示' if disabled else '通過 3D 合成、運鏡、跳轉、取消、著色器失效和繪圖環境中斷')
    finally:
        server.shutdown()
        server.server_close()


if __name__ == '__main__':
    main()
