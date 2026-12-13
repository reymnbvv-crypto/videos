/** 劇院的影片匯出面板。試算、下載和預覽各有獨立的場景及生命週期。 */
import { exportVideoToFile, exportCheckpoint, getSupportedExportFormat } from '../engine/exporter.js?v=20261213-8';
import { AUDIO_KBPS, exportSize, MAX_RENDER_EDGE, needsFrameEncoding, planExport, sampleGridsFor } from '../engine/export-settings.js?v=20261213-8';
import { benchmarkExport, readGpuLimits } from '../engine/export-probe.js?v=20261213-8';
import { resolveBgmLabel } from '../engine/audio.js?v=20261212-7';

const count = n => n.toLocaleString('zh-TW');
const dimensions = (w, h) => `${w} × ${h}`;
const gridName = grid => grid === 1 ? '原生取樣' : dimensions(grid, grid);
const time = s => {
  const n = Math.ceil(s);
  if (n < 60) return n + ' 秒';
  const hours = Math.floor(n / 3600);
  return (hours ? hours + ' 時 ' : '') + Math.floor(n / 60) % 60 + ' 分 ' + n % 60 + ' 秒';
};
const option = (value, label) => `<option value="${value}">${label}</option>`;
const field = (id, label, options) => `<label class="export-field">${label}
  <select id="export-${id}-select" class="filter-select">${options}</select></label>`;
const check = (id, label, selected) => `<label class="checkbox-row">
  <input type="checkbox" id="export-${id}-check" ${selected ? 'checked' : ''}><span>${label}</span></label>`;
const seconds = (id, label, value, max) => `<label class="export-field">${label}（秒）
  <input type="number" id="export-${id}" min="0" max="${max}" step="any" value="${value}" inputmode="decimal"></label>`;

// 短邊倍率維持原長寬比，包含 9:16 直式、方形與寬螢幕。原生及既有輕量選項維持原值。
function sizes(meta) {
  const short = Math.min(meta.width, meta.height);
  const scales = [1, ...[720, 1440, 2160].filter(n => n !== short).map(n => n === 720 && short === 1080 ? .667 : n / short)];
  return scales.map(scale => {
    const { width, height } = exportSize(meta, scale);
    const tag = scale === 1 ? '原生高畫質' : Math.min(width, height) === 2160 ? '4K' :
      scale < 1 ? '快速輕量' : '高解析度';
    return option(scale, `${tag}（${dimensions(width, height)}）`);
  }).join('');
}

function template(meta, grids, subtitles, overridden) {
  const rates = [...new Set([meta.fps, 24, 30, 60])].map(n => option(n, n + ' fps' + (n === meta.fps ? '（原片）' : ''))).join('');
  return `<div class="export-scroll">
    <div class="export-layout">
      <aside class="export-preview">
        <figure class="export-still"><canvas aria-hidden="true"></canvas><figcaption></figcaption></figure>
        <dl class="export-stats">
          <div><dt>主場景</dt><dd id="export-render-size"></dd></div>
          <div><dt>影片長度</dt><dd id="export-frame-count"></dd></div>
          <div><dt>預估檔案</dt><dd id="export-bytes"></dd></div>
        </dl>
        <section class="export-probe">
          <div class="export-heading"><h3>本機效能</h3>
            <button class="btn" type="button" id="export-test-btn">${grids.length > 1 ? '試算各倍率' : '試算速度'}</button>
          </div>
          <p id="export-device"></p>
          <div id="export-results" aria-live="polite"></div>
          <p id="export-probe-note">試算代表影格，估計所選區間的算圖時間。混音與編碼另計。</p>
        </section>
      </aside>
      <div class="export-controls">
        <div class="export-heading"><h3>輸出設定</h3><button class="btn btn-ghost" type="button" id="export-reset">重設</button></div>
        <div class="export-pair">
          ${field('scale', '輸出解析度', sizes(meta))}
          ${field('fps', '影格率', rates)}
          ${field('quality', '編碼模式', option('standard', '一般 · 自動選擇相容格式') + option('high', '高畫質 · 僅逐格 MP4'))}
          ${field('grid', '超採樣', grids.map(n => option(n, n === 1 ? '關閉' : gridName(n))).join(''))}
          ${field('bitrate', '影片位元率', option('auto', '自動') + [20,35,50,80].map(n => option(n, n + ' Mbps')).join('') + option('custom','自訂…'))}
          ${field('audio-rate', '音訊位元率', AUDIO_KBPS.map(n => option(n, n + ' kbps')).join(''))}
        </div>
        <label class="export-field hidden" id="export-custom">自訂影片位元率（1 至 120 Mbps）
          <input type="number" id="export-custom-mbps" value="35" min="1" max="120" step="any" inputmode="decimal">
        </label>
        <div class="export-heading export-section">
          <h3>匯出區間</h3>
          <button class="btn btn-ghost" type="button" id="export-range-all">全片</button>
          <button class="btn btn-ghost" type="button" id="export-range-here">從目前位置取 5 秒</button>
        </div>
        <div class="export-pair">${seconds('start', '起點', 0, meta.duration)}${seconds('end', '終點', meta.duration, meta.duration)}</div>
        <div class="export-toggles">
          ${check('audio','包含音訊混音',true)}
          ${check('subtitles','燒錄字幕',subtitles)}
          ${check('resume','分段續算',false)}
          ${check('compat','相容模式',false)}
        </div>
        ${overridden ? `<div class="export-bgm-note">${check('use-override-bgm','匯出時採用目前試配中的 BGM',true)}<small></small></div>` : ''}
        <div id="export-cache-note" class="hidden"><span></span>
          <button type="button" id="export-clear-cache" class="btn hidden">清除本片暫存</button>
        </div>
      </div>
    </div>
  </div>
  <div class="export-footer">
    <div class="hidden" id="export-progress-area" role="status">
      <div class="export-heading"><span id="export-status-text"></span><span id="export-pct-text"></span></div>
      <div class="progress-bar-outer"><div class="progress-bar-inner" id="export-progress-bar"></div></div>
    </div>
    <div class="modal-actions">
      <span id="export-summary"></span>
      <button type="button" class="btn" id="export-cancel-btn">關閉</button>
      <button type="button" class="btn btn-primary" id="export-start-btn">開始匯出並下載</button>
    </div>
  </div>`;
}

export function showExportDialog(player) {
  const { videoModule, subtitles, env, audio, meta } = player;
  const lifetime = player.mountController.signal;
  const format = getSupportedExportFormat();
  const grids = sampleGridsFor(videoModule);
  const gl = player.renderState?.layer?.renderer?.getContext?.();
  const gpu = meta.renderer === 'three' ? readGpuLimits(gl) : null;
  const maxEdge = Math.min(MAX_RENDER_EDGE, gpu?.maxDimension ?? Infinity);
  const override = audio.isBgmOverridden();
  const modal = document.querySelector('#export-modal');
  if (!modal.classList.contains('hidden')) return;
  const body = modal.querySelector('.modal-body');
  const hint = modal.querySelector('#export-format-hint');
  const close = modal.querySelector('#close-export-modal-btn');
  const previousFocus = document.activeElement;
  const get = id => body.querySelector('#export-' + id);
  const storage = 'codereel:pending-export:' + meta.id;
  const compatKey = 'codereel:export-compat:' + meta.id;
  const version = player.app.getVideoCacheKey(meta);
  body.innerHTML = template(meta, grids, subtitles.length && player.subtitleMode !== 'off', override);
  const scale = get('scale-select'), grid = get('grid-select'), quality = get('quality-select');
  const fps = get('fps-select'), bits = get('bitrate-select'), rate = get('audio-rate-select');
  const sound = get('audio-check'), burn = get('subtitles-check'), resume = get('resume-check');
  const compat = get('compat-check');
  compat.parentElement.title = '出現黑塊或閃爍時，可先勾選並試匯幾秒。送出下載後，這個瀏覽器會記住本片的選擇。';
  const start = get('start'), end = get('end'), custom = get('custom-mbps');
  const download = get('start-btn'), test = get('test-btn'), cancel = get('cancel-btn');
  const cache = get('cache-note'), clear = get('clear-cache');
  const progress = get('progress-area'), status = get('status-text');
  const summary = get('summary'), results = get('results');
  const inputs = [...body.querySelectorAll('input, select')];
  const controls = [...body.querySelectorAll('.export-controls button')];
  const canEncode = !!format?.frameBased;
  const canResume = canEncode && !!window.crypto?.subtle && 'indexedDB' in window;
  const defaultHint = get('probe-note').textContent;
  const isMounted = () => get('start-btn') === download && !modal.classList.contains('hidden');
  let busy = '', lookup = 0, lastTest = '', cacheTimer;
  const canvas = body.querySelector('canvas');
  const preview = document.querySelector('#player-canvas');
  canvas.width = 640;
  canvas.height = 360;
  const ratio = Math.min(canvas.width / preview.width, canvas.height / preview.height);
  const w = preview.width * ratio, h = preview.height * ratio;
  canvas.getContext('2d').drawImage(preview, (640 - w) / 2, (360 - h) / 2, w, h);
  body.querySelector('figcaption').textContent = meta.title;
  canvas.title = '目前的劇院畫面，匯出時依右側設定重新繪製。';
  if (override) {
    const track = cfg => resolveBgmLabel(cfg, player.bgmCatalog);
    body.querySelector('.export-bgm-note small').textContent =
      `目前為《${track(audio.getActiveBgmConfig())}》，取消勾選可用原片《${track(audio.getOriginalBgmConfig())}》。`;
  }
  const device = get('device');
  device.textContent = gpu ? (gpu.software ? '軟體算圖 · ' : gpu.webgl2 ? 'WebGL 2 · ' : '') +
    gpu.renderer.replace(/^ANGLE \([^,]+, /, '').replace(/ Direct3D.*$|, [^,]*\)$/, '') : 'Canvas 2D';
  if (gpu) device.title = gpu.renderer;
  if (gpu?.software) device.classList.add('export-warning');
  if (grids.length === 1) grid.options[0].textContent = '本片未提供';
  if (canEncode && grids.length > 1) quality.value = 'high';
  quality.options[1].disabled = !canEncode;
  const values = () => Object.fromEntries(inputs.map(el => [el.id, el.type === 'checkbox' ? el.checked : el.value]));
  const initial = values();
  function restore(fields) {
    for (const el of inputs) {
      if (!(el.id in fields)) continue;
      if (el.type === 'checkbox') el.checked = !!fields[el.id];
      else el.value = fields[el.id];
    }
  }
  // 相容模式只記在本機，不依顯示卡名稱猜測。較新的續算工作保留原設定。
  try {
    const pref = canEncode && JSON.parse(localStorage.getItem(compatKey));
    if (pref?.enabled) compat.checked = true;
    const saved = JSON.parse(localStorage.getItem(storage));
    if (canResume && saved?.version === version && saved.fields?.['export-resume-check'] &&
        (!pref || saved.time >= pref.time || !!saved.fields['export-compat-check'] === compat.checked))
      restore(saved.fields);
  } catch { /* 私密瀏覽可不提供表單記憶。 */ }

  function options() {
    return {
      meta, videoModule, subtitles, videoBaseUrl: env.baseUrl, preloadedAssets: env.assets,
      sourceVersion: [version, player.sourceFiles.videoJs],
      scale: +scale.value, quality: quality.value, sampleGrid: +grid.value,
      fps: +fps.value, start: start.valueAsNumber, end: end.valueAsNumber,
      bitrate: bits.value === 'auto' ? undefined : Math.round((bits.value === 'custom' ? custom.valueAsNumber : +bits.value) * 1e6),
      audioBitrate: +rate.value * 1000, includeAudio: sound.checked, resume: resume.checked, compatibility: compat.checked,
      burnSubtitles: burn.checked, subtitleStyle: player.subtitleMode === 'off' ? 'auto' : player.subtitleMode,
      bgmOverrideConfig: get('use-override-bgm-check')?.checked ? audio.getActiveBgmConfig() : null,
      volumes: { ...audio.volumes },
    };
  }
  const cacheText = text => { cache.querySelector('span').textContent = text; };
  async function checkCache(opts, revision) {
    try {
      const { listExportCheckpoints } = await import('../engine/export-cache.js?v=20261213-3');
      const [{ saved, mixChanged }, jobs] = await Promise.all([exportCheckpoint(opts), listExportCheckpoints(meta.id + ':')]);
      if (revision !== lookup || !isMounted()) return;
      clear.classList.toggle('hidden', !jobs.length);
      if (saved) {
        const complete = saved.frames === saved.totalFrames;
        download.textContent = complete ? '重新封裝並下載' : '繼續匯出並下載';
        const note = complete ? '所有畫格已保存，確認存檔後可清除暫存。' :
          `已保存 ${count(saved.frames)} / ${count(saved.totalFrames)} 格。`;
        cacheText(note + (mixChanged ? '配樂或音量已變更，將使用目前的混音。' : opts.includeAudio ? '將依目前設定重新混音。' : ''));
        cache.classList.toggle('export-warning', mixChanged);
      } else if (jobs.length) {
        cacheText('本機有其他設定的暫存。這組設定會重新算圖。');
      }
    } catch (error) {
      if (revision === lookup && isMounted()) cacheText(error.message);
    }
  }

  function refresh() {
    if (busy) return;
    const revision = ++lookup;
    clearTimeout(cacheTimer);
    for (const el of [...inputs, ...controls]) el.disabled = false;
    const out = exportSize(meta, +scale.value);
    const edge = Math.max(out.width, out.height);
    for (const item of scale.options) {
      const {width, height} = exportSize(meta, +item.value);
      item.disabled = Math.max(width, height) > maxEdge || (+item.value > 1 && !canEncode);
    }
    for (const item of grid.options) {
      item.disabled = (+item.value > 1 && !canEncode) || edge * +item.value > maxEdge;
      if (+item.value > 1) item.textContent = gridName(+item.value) + (edge * +item.value > maxEdge ? '（超出上限）' : '');
    }
    grid.disabled = !canEncode || grids.length === 1;
    fps.disabled = bits.disabled = start.disabled = end.disabled = !canEncode;
    get('range-here').disabled = !canEncode;
    rate.disabled = !canEncode || !sound.checked;
    burn.disabled = !subtitles.length;
    resume.disabled = !canResume;
    compat.disabled = !canEncode;
    get('custom').classList.toggle('hidden', bits.value !== 'custom');
    if (override) body.querySelector('.export-bgm-note').classList.toggle('hidden', !sound.checked);
    cache.classList.toggle('hidden', !resume.checked);
    clear.classList.add('hidden');
    download.textContent = '開始匯出並下載';
    cache.classList.remove('export-warning');
    cacheText('每 2 秒影片在本機保存一段。中斷後用相同設定接續，確認存檔後請手動清除。');
    const opts = options();
    // 進階規格不允許即時錄製備援。避免重新整理後仍選著不符實際工作的模式。
    const requiresMp4 = needsFrameEncoding(opts);
    if (requiresMp4) opts.quality = quality.value = 'high';
    quality.options[0].disabled = requiresMp4;
    quality.disabled = !canEncode;
    const signature = JSON.stringify([opts.scale, opts.start, opts.end, opts.fps, opts.bitrate, opts.includeAudio,
      opts.audioBitrate, opts.burnSubtitles, opts.quality, opts.compatibility]);
    if (lastTest !== signature) {
      results.replaceChildren();
      get('probe-note').textContent = defaultHint;
      lastTest = signature;
    }
    progress.classList.add('hidden');
    get('render-size').textContent = dimensions(out.width * opts.sampleGrid, out.height * opts.sampleGrid);
    get('frame-count').textContent = get('bytes').textContent = '—';
    summary.textContent = `${dimensions(out.width, out.height)} · ${opts.fps} fps`;
    hint.classList.remove('export-invalid');
    try {
      if (gpu && !gpu.webgl2) throw new Error('此裝置目前無法使用 WebGL 2。');
      if (edge * opts.sampleGrid > maxEdge) throw new Error(`主場景單邊上限為 ${maxEdge} 像素，請降低超採樣倍率或解析度。`);
      const plan = planExport(opts);
      const { frameCount, duration, bitrate, audioBitrate, includeAudio } = plan;
      get('frame-count').textContent = `${+duration.toFixed(4)} 秒 · ${count(frameCount)} 格`;
      const mb = (bitrate + (includeAudio ? audioBitrate : 0)) * duration / 8e6;
      get('bytes').textContent = mb >= 1000 ? `約 ${(mb / 1000).toFixed(2)} GB` : `約 ${+mb.toPrecision(3)} MB`;
      bits.options[0].textContent = opts.bitrate ? '自動' : `自動（${bitrate / 1e6} Mbps）`;
      if (!format) throw new Error('此瀏覽器無法匯出影片。');
      const mode = plan.compatibility ? '逐格讀回像素，優先用軟體編碼。下載後會記住本片的選擇。' :
        (plan.readback ? '逐格讀回像素，自動選擇編碼器。' : '編碼失敗時停止。') +
        '若出現黑塊，請勾選「相容模式」重試。';
      hint.textContent = (plan.strict ? `逐格 MP4 · 目標 ${bitrate / 1e6} Mbps。${mode}` :
        canEncode ? '優先逐格匯出 MP4，裝置需要時使用即時錄製。' : `將即時錄製 ${format.label}，複雜場景可能掉格。`) +
        '切換分頁會暫停。';
      if (resume.checked) cacheTimer = setTimeout(() => checkCache(opts, revision), 200);
      test.disabled = download.disabled = false;
    } catch (error) {
      hint.classList.add('export-invalid');
      hint.textContent = error.message;
      test.disabled = download.disabled = true;
    }
  }

  function resetRange(a, b) {
    start.value = a;
    end.value = b;
    refresh();
  }
  get('range-here').onclick = () => {
    const a = player.currentTime >= meta.duration ? Math.max(0, meta.duration - 5) : player.currentTime;
    resetRange(+a.toFixed(6), Math.min(meta.duration, +(a + 5).toFixed(6)));
  };
  get('range-all').onclick = () => resetRange(0, meta.duration);
  get('reset').onclick = () => { restore(initial); refresh(); };
  for (const el of inputs) el.oninput = refresh;
  clear.onclick = async () => {
    if (!window.confirm('要清除這台裝置上本片所有設定的續算資料嗎？')) return;
    clear.disabled = true;
    try {
      const store = await import('../engine/export-cache.js?v=20261213-3');
      for (const job of await store.listExportCheckpoints(meta.id + ':')) await store.clearExportCheckpoint(job.key);
      try { localStorage.removeItem(storage); } catch { /* 無表單記憶 */ }
      if (isMounted()) refresh();
    } catch (error) {
      cacheText(error.message);
      clear.disabled = false;
    }
  };

  function report(row) {
    const line = document.createElement('div');
    line.className = 'export-result';
    const tag = document.createElement('b');
    tag.textContent = gridName(row.grid);
    line.appendChild(tag);
    if (row.error) {
      line.append(row.error);
      line.classList.add('export-warning');
    } else {
      const eta = document.createElement('span');
      eta.textContent = '約 ' + time(row.seconds);
      line.append(`${row.fps.toFixed(row.fps < 1 ? 3 : 1)} fps`, eta);
    }
    results.appendChild(line);
    const codec = row.videoCodec?.startsWith('avc') ? 'H.264' : row.videoCodec ? 'VP9' : '';
    const track = !row.audioCodec ? '' : row.audioCodec === 'opus' ? ' + Opus' : ' + AAC';
    get('probe-note').textContent = codec ? `編碼器回報可用 ${codec}${track}。估時僅含算圖。` : '此規格無法逐格編碼，請調低設定。';
  }
  const showProgress = (msg, pct = 0) => {
    progress.classList.remove('hidden');
    status.textContent = msg;
    get('pct-text').textContent = pct ? pct + '%' : '';
    get('progress-bar').style.width = pct + '%';
  };
  function stop() {
    player.exportAbortController?.abort();
    player.exportAbortController = null;
    clearTimeout(cacheTimer);
    lookup++;
    busy = '';
  }
  function dismiss() {
    stop();
    modal.classList.add('hidden');
    lifetime.removeEventListener('abort', dismiss);
    close.onclick = modal.onkeydown = null;
    body.replaceChildren();
    if (!lifetime.aborted) previousFocus?.focus({ preventScroll: true });
  }
  close.onclick = () => {
    if (busy) player.app.showToast(busy === 'test' ? '已取消效能試算' : '已取消影片匯出');
    dismiss();
  };
  cancel.onclick = () => {
    if (!busy) return dismiss();
    const msg = busy === 'test' ? '已停止試算' : '已停止匯出';
    stop();
    resetActions();
    player.app.showToast(msg);
  };
  function resetActions() {
    cancel.textContent = '關閉';
    test.textContent = grids.length > 1 ? '試算各倍率' : '試算速度';
    refresh();
  }
  async function run(kind) {
    if (busy) return;
    const opts = options(), plan = planExport(opts);
    const controller = new AbortController();
    const { signal } = controller;
    const active = () => !signal.aborted && player.exportAbortController === controller && isMounted();
    player.exportAbortController = controller;
    busy = kind;
    lookup++;
    clearTimeout(cacheTimer);
    const testing = kind === 'test';
    for (const el of [...inputs, ...controls, download, test]) el.disabled = true;
    cancel.textContent = testing ? '停止試算' : '停止匯出';
    let percent = 0;
    const onStatus = msg => { if (active()) showProgress(msg, percent); };
    let errorText;
    try {
      if (testing) {
        test.textContent = '試算中…';
        results.replaceChildren();
        onStatus('正在確認本機支援的規格…');
        const available = grids.filter(n => Math.max(plan.width, plan.height) * n <= maxEdge && (n === 1 || canEncode));
        await benchmarkExport({ ...opts, plan, gl, grids: available, signal, onStatus, onResult: row => {
          if (active()) report(row);
        } });
        if (active()) results.scrollIntoView({ block: 'nearest' });
        return;
      }
      if (opts.resume) {
        try { localStorage.setItem(storage, JSON.stringify({ version, fields: values(), time: Date.now() })); } catch { /* 可以手動重選。 */ }
      }
      let started, paused = 0, hiddenAt = 0, reused = 0;
      function visibility() {
        if (!started) return;
        if (document.hidden) hiddenAt = performance.now();
        else if (hiddenAt) { paused += performance.now() - hiddenAt; hiddenAt = 0; }
      }
      document.addEventListener('visibilitychange', visibility, { signal });
      const res = await exportVideoToFile({
        ...opts, signal, onStatus(msg) {
          onStatus(msg);
          if (msg.startsWith('逐格編碼中')) started = performance.now();
        },
        onProgress(fraction, t, total, stage = '逐格編碼中') {
          if (!active()) return;
          const done = fraction === 1 ? plan.frameCount : Math.round(t * plan.fps);
          let text = `${stage} · ${count(done)} / ${count(plan.frameCount)} 格`;
          if (stage === '讀取續算資料') { reused = done; started = performance.now(); paused = 0; }
          else if (started && done > reused && fraction < 1) {
            const ms = Math.max(.01, performance.now() - started - paused) / (done - reused);
            text += ` · ${ms.toFixed(1)} ms/格 · 約剩 ${time((plan.frameCount - done) * ms / 1000)}`;
          } else if (stage === '錄製中') text = `錄製中 · ${t.toFixed(1)} / ${total.toFixed(1)} 秒`;
          percent = fraction === 1 ? 100 : Math.min(99, Math.floor(fraction * 100));
          showProgress(text, percent);
        },
      });
      if (!active()) return;
      // 試算、取消、編碼失敗與即時錄製備援都不覆寫上次逐格匯出的偏好。
      if (res.format.frameBased) {
        try {
          localStorage.setItem(compatKey, JSON.stringify({ enabled: opts.compatibility, time: Date.now() }));
        } catch { /* 停用本機儲存時仍可下載。 */ }
      }
      dismiss();
      player.app.showToast(opts.resume ? '已送出下載，確認存檔後可在匯出面板清除暫存。' : `已送出下載 · ${res.filename}`);
    } catch (error) {
      if (active()) errorText = (testing ? '試算失敗' : '匯出失敗') + ' · ' + (error.message || error);
    } finally {
      if (active()) {
        stop();
        resetActions();
        if (errorText) showProgress(errorText);
      }
    }
  }
  test.onclick = () => run('test');
  download.onclick = () => run('download');
  modal.onkeydown = e => {
    if (e.key === 'Escape') { e.stopPropagation(); close.click(); }
    if (e.key !== 'Tab') return;
    const items = [...modal.querySelectorAll('button:enabled,select:enabled,input:enabled')].filter(el => el.getClientRects().length);
    const edge = e.shiftKey ? items[0] : items.at(-1);
    if (edge === document.activeElement) {
      e.preventDefault();
      (e.shiftKey ? items.at(-1) : items[0]).focus();
    }
  };
  lifetime.addEventListener('abort', dismiss, { once: true });
  modal.classList.remove('hidden');
  close.focus({preventScroll:true});
  refresh();
}
