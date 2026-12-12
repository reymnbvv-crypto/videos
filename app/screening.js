// 獨立於場景、WebGL 和 Web Audio。全片、字幕和鏡次表都以同一版號載入。
import { clamp, formatTimecode, formatDuration } from '../engine/core.js';

export function screeningPath(id, time = 0) {
  const t = Number(time.toFixed(4));
  return `#/video/${encodeURIComponent(id)}?watch=1${t > 0 ? '&t=' + t : ''}`;
}

export function mountScreening(container, app, meta, start, signal) {
  const film = meta.screening;
  const id = encodeURIComponent(meta.id);
  const base = `./videos/${id}/`;
  const asset = path => base + path + '?v=' + encodeURIComponent(film.version);
  const duration = Number(meta.duration);
  const q = s => container.querySelector(s);
  container.innerHTML = `
    <article class="screening" aria-labelledby="screening-title">
      <div class="screening-heading">
        <a href="#/" class="btn btn-icon" aria-label="返回片庫" title="返回片庫">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 12H3m8-8-8 8 8 8"/></svg>
        </a>
        <div class="player-title-group">
          <h1 id="screening-title"></h1>
          <div class="player-title-meta"></div>
        </div>
        <button class="btn" id="screening-share" type="button">複製此刻連結</button>
        <a class="btn" id="screening-save" download>下載 MP4</a>
      </div>
      <video id="screening-video" controls playsinline preload="metadata"></video>
      <div id="screening-status" role="status">正在開啟影片…</div>
      <div id="screening-error" class="hidden" role="alert">
        <span>暫時無法播放。可以重試、下載 MP4，或切回劇院。</span>
        <button class="btn" id="screening-retry" type="button">重新載入</button>
      </div>
      <div class="screening-tools">
        <select class="filter-select hidden" aria-label="跳至分鏡" id="screening-scene"></select>
        <select class="filter-select hidden" aria-label="影片畫質" title="切換畫質，保留播放位置" id="screening-quality"></select>
        <button class="btn hidden" id="screening-cc" type="button" aria-pressed="false" title="切換繁體中文字幕 (C)">繁中字幕</button>
        <a class="btn" id="screening-theater">回到劇院</a>
        <a class="btn btn-primary" id="screening-study">看這一鏡的幕後</a>
      </div>
      <footer class="screening-note">
        <span>直接播放算好的影片，不需即時繪製場景。</span>
        <a class="hidden" id="screening-subs" download>下載字幕</a>
      </footer>
    </article>`;

  const video = q('video');
  const cc = q('#screening-cc');
  const select = q('#screening-scene');
  const quality = q('#screening-quality');
  const theater = q('#screening-theater');
  const study = q('#screening-study');
  const error = q('#screening-error');
  const status = q('#screening-status');
  const save = q('#screening-save');
  const link = q('#screening-subs');
  const versions = film.hd ? [film.hd, film] : [film];
  const label = version => Math.min(version.width, version.height) + 'p' + version.fps;
  const small = matchMedia('(max-width: 680px), (pointer: coarse) and (max-height: 540px)').matches;
  const network = navigator.connection;
  const limited = network?.saveData || ['slow-2g', '2g', '3g'].includes(network?.effectiveType);
  let current = small || limited ? film : versions[0];
  q('#screening-title').textContent = meta.title;
  if (versions.length > 1) {
    quality.replaceChildren(...versions.map(v => new Option(label(v), label(v))));
    quality.classList.remove('hidden');
    q('#screening-error span').textContent = '暫時無法播放。可以切換畫質、重試、下載 MP4 或切回劇院。';
  }
  // 手記只在按下連結時下載，不參與場景預載和畫質切換。
  if (meta.booklet) {
    const { file, title, version } = meta.booklet;
    const book = document.createElement('a');
    book.id = 'screening-book';
    book.href = './docs/cinematics/' + encodeURIComponent(file) + '?v=' + encodeURIComponent(version);
    book.download = meta.title + '-' + title + '.pdf';
    book.textContent = '下載' + title + ' PDF';
    q('.screening-note').append(book);
  }
  const stills = meta.stills && document.createElement('a');
  if (stills) {
    stills.id = 'screening-stills';
    stills.textContent = meta.stills.title;
    stills.title = '開啟最接近目前播放時間的劇照';
    stills.target = '_blank';
    stills.rel = 'noopener';
    stills.onclick = () => { video.pause(); sync(); };
    q('.screening-note').append(stills);
  }
  function describe() {
    const size = label(current), file = meta.id + '-' + size;
    quality.value = size;
    q('.player-title-meta').textContent = `流暢播放 · ${formatDuration(duration)} · ${size}`;
    save.href = asset(current.src);
    save.download = file + '.mp4';
    save.textContent = `下載 MP4 · ${(current.bytes / 1e6).toFixed(1)} MB`;
    link.download = file + '.zh-Hant.vtt';
    video.width = current.width;
    video.height = current.height;
  }
  describe();
  video.setAttribute('aria-label', meta.title);
  q('.screening').style.setProperty('--screen-ratio', film.width / film.height);
  if (meta.posterSrc && !start) video.poster = base + meta.posterSrc + '?v=' + app.getVideoCacheKey(meta);

  // iOS 可能等到使用者點擊播放才取得媒體長度。等待時保留深連結的時間。
  let pending = start;
  let scenes = [];
  const time = () => clamp(pending ?? video.currentTime, 0, duration);
  const sync = () => {
    const t = Number(time().toFixed(4));
    theater.href = `#/video/${id}?t=${t}`;
    study.href = `#/video/${id}?tab=study&t=${t}`;
    if (stills) stills.href = base + 'stills/index.html?v=' + encodeURIComponent(meta.stills.version) + '&t=' + t;
    if (scenes.length) {
      const index = scenes.findIndex(c => c.startTime <= t && t < c.endTime);
      select.selectedIndex = index === -1 && t >= duration ? scenes.length - 1 : index;
    }
  };
  function seek(t) {
    pending = t;
    if (video.readyState >= HTMLMediaElement.HAVE_METADATA) {
      if (t || video.currentTime) video.currentTime = t;
      pending = null;
    }
    sync();
  }
  video.addEventListener('loadedmetadata', () => seek(pending ?? video.currentTime), { signal });
  for (const event of ['timeupdate', 'seeked', 'pause']) video.addEventListener(event, sync, { signal });
  for (const el of [theater, study]) el.addEventListener('click', sync);
  q('#screening-share').onclick = () => {
    app.copyText(new URL(screeningPath(meta.id, time()), location.href).href, '已複製目前播放位置');
  };
  function addTrack(kind, src, label, retry = false) {
    const track = document.createElement('track');
    track.kind = kind;
    track.label = label;
    track.srclang = 'zh-Hant';
    track.src = asset(src) + (retry ? '&retry=' + Date.now() : '');
    video.append(track);
    return track;
  }
  if (film.chapters) {
    const chapterTrack = addTrack('chapters', film.chapters, '分鏡');
    chapterTrack.addEventListener('load', () => {
      scenes = Array.from(chapterTrack.track.cues || []);
      select.replaceChildren(...scenes.map((cue, i) => {
        const at = formatTimecode(cue.startTime).text.replace(/\.00$/, '');
        return new Option(`${String(i + 1).padStart(2, '0')}　${cue.text} · ${at}`, String(i));
      }));
      select.classList.toggle('hidden', !scenes.length);
      sync();
    }, { signal });
    chapterTrack.track.mode = 'hidden';
    select.onchange = () => {
      const scene = scenes[select.selectedIndex];
      if (scene) seek(scene.startTime);
    };
  }
  if (film.captions) {
    let track = addTrack('captions', film.captions, '繁體中文');
    link.href = track.src;
    cc.classList.remove('hidden');
    link.classList.remove('hidden');
    const syncCC = () => cc.setAttribute('aria-pressed', String(track.track.mode === 'showing'));
    video.textTracks.addEventListener('change', syncCC, { signal });
    cc.onclick = () => {
      if (track.readyState === HTMLTrackElement.ERROR) {
        // Chromium 不會再載入已進入 ERROR 的 track。只換軌，不重開影片。
        track.remove();
        track = addTrack('captions', film.captions, '繁體中文', true);
        track.addEventListener('error', captionError, { signal, once: true });
        cc.textContent = '繁中字幕';
      }
      track.track.mode = track.track.mode === 'showing' ? 'disabled' : 'showing';
      syncCC();
    };
    function captionError() {
      track.track.mode = 'disabled';
      syncCC();
      cc.textContent = '重試字幕';
      app.showToast('字幕暫時無法載入，影片可繼續播放。');
    }
    track.addEventListener('error', captionError, { signal, once: true });
    window.addEventListener('keydown', e => {
      if (e.key.toLowerCase() !== 'c' || e.repeat || e.metaKey || e.ctrlKey || e.altKey ||
          e.target.closest?.('input, textarea, select, [contenteditable]') ||
          document.querySelector('.modal-backdrop:not(.hidden)')) return;
      e.preventDefault();
      cc.click();
    }, { signal });
    syncCC();
  }
  // 先試取一個位元組。若伺服器忽略 Range（例如 python -m http.server），
  // 原生播放器的 seekable 可能永遠是 0。沿用這次回應建立本機播放網址，避免再抓整份。
  let localUrl, request, resume = false;
  function releaseSource() {
    request?.abort();
    video.pause();
    video.removeAttribute('src');
    video.load();
    if (localUrl) URL.revokeObjectURL(localUrl);
    localUrl = null;
  }
  function failed() {
    status.classList.add('hidden');
    error.classList.remove('hidden');
  }
  async function open(src) {
    request = new AbortController();
    const loading = request.signal;
    error.classList.add('hidden');
    status.classList.remove('hidden');
    status.textContent = '正在開啟影片…';
    try {
      const response = await fetch(src, { headers: { Range: 'bytes=0-0' }, signal: loading });
      if (loading.aborted) return;
      if (response.status === 200) {
        status.textContent = `這台伺服器需要先載入整部影片（${(current.bytes / 1e6).toFixed(1)} MB），完成後就能跳到指定鏡頭。`;
        const body = await response.blob();
        if (loading.aborted) return;
        localUrl = URL.createObjectURL(body);
        video.src = localUrl;
      } else {
        await response.body?.cancel();
        if (loading.aborted) return;
        if (!response.ok && response.status !== 416) return failed();
        video.src = src;
      }
      status.classList.add('hidden');
      if (resume) {
        resume = false;
        video.play().catch(e => {
          if (!loading.aborted && e.name === 'NotAllowedError') app.showToast('畫質已切換，請按播放繼續。');
        });
      }
    } catch {
      if (!loading.aborted) failed();
    }
  }
  video.addEventListener('error', failed, { signal });
  // 共用同一個 video 和字幕軌。重載前保存時間與倍速，快速切換時只接受最新請求。
  function change(next, retry = false) {
    pending = time();
    resume ||= !video.paused && !video.ended && !video.error;
    video.defaultPlaybackRate = video.playbackRate;
    if (pending) video.removeAttribute('poster');
    releaseSource();
    current = next;
    describe();
    open(save.href + (retry ? '&retry=' + Date.now() : ''));
  }
  quality.onchange = () => {
    const next = versions.find(v => label(v) === quality.value);
    if (next && next !== current) change(next);
  };
  q('#screening-retry').onclick = () => change(current, true);
  signal.addEventListener('abort', () => {
    releaseSource();
    video.replaceChildren();
    container.replaceChildren();
  }, { once: true });
  sync();
  open(save.href);
}
