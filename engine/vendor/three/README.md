# Three.js r180

取自 [three@0.180.0](https://registry.npmjs.org/three/-/three-0.180.0.tgz)，採 [MIT 授權](LICENSE)。原始 npm 壓縮檔的 SHA-256 為 `ad66d724565ee29a2467277fa84daa5ed0211d6b8d446e9ef29f6bae0cd14144`。

- `build/three.module.min.js`、`build/three.core.min.js` 原樣保留。
- `examples/jsm/loaders/GLTFLoader.js`、`examples/jsm/utils/BufferGeometryUtils.js` 移至同一目錄。兩檔將模組來源 `three` 改為 `./three.module.min.js`，載入器將 `../utils/BufferGeometryUtils.js` 改為 `./BufferGeometryUtils.js`。

升級時請一併更新四個模組與授權，重跑 `scripts/verify_three.py`、`scripts/verify_glb.py` 及星軌儀校準。一般 2D 影片不會載入這些檔案。
