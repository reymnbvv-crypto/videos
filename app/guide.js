/** 原創動畫製作指南。靜態圖版與本文可在沒有 WebGL 的裝置上獨立使用。 */
import { ASPECT_PRESETS, formatTimecode } from '../engine/core.js';
import { THEME_LIST } from '../engine/themes.js';
import { fetchWithRetry } from '../engine/assets.js?v=20261212-3';

const version = '20261212-5';
const folder = './docs/cinematics';
const docs = 'https://github.com/reymnbvv-crypto/videos/blob/main/docs';
const docLink = (path, label) => `<a class="guide-text-link" href="${docs}/${path}.md"
  target="_blank" rel="noopener noreferrer">${label} <span aria-hidden="true">↗</span></a>`;
const pad = n => String(n).padStart(2, '0');
const time = n => formatTimecode(n).text;
const esc = s => String(s ?? '').replaceAll('&', '&amp;').replaceAll('<', '&lt;')
  .replaceAll('>', '&gt;').replaceAll('"', '&quot;');
const picture = name => `${folder}/frames/${name}.webp?v=${version}`;
const planLink = '<a class="btn" href="#/guide/plan">寫一份企劃</a>';
let book;

export async function mountGuide(app, container, id, signal) {
  if (!book) {
    const r = await fetchWithRetry(`${folder}/guide.json?v=${version}`, { signal });
    if (!r.ok) throw Error('找不到指南章節');
    book = await r.json();
  }
  if (signal.aborted) return;
  container.innerHTML = '<div class="guide-shell"></div>';
  const host = container.firstElementChild;
  const index = book.chapters.findIndex(ch => ch.id === id);
  if (id === 'plan') planner(app, host);
  else if (index >= 0) lesson(app, host, index, signal);
  else home(app, host);
}

function home(app, host) {
  const meta = app.videos.find(f => f.id === book.video);
  const watch = '#/video/' + book.video + (meta?.screening?.src ? '?watch=1' : '');
  host.innerHTML = `
    <header class="guide-cover">
      <img src="${picture('cover')}" alt="${esc(book.cover.alt)}" width="1600" height="900" fetchpriority="high">
      <div class="guide-intro">
        <div class="guide-kicker">製作指南　/　原創動畫</div>
        <h1>《紙鯨》是怎麼拍的？</h1>
        <p>一頭怕水的紙鯨，要替山城求一場雨。<br>跟著 30 個鏡頭，從第一張分鏡走到三分鐘的無配音短片。</p>
        <div class="guide-actions">
          <a class="btn btn-primary" href="#/guide/story">從第一章開始 <span aria-hidden="true">→</span></a>
          <a class="btn guide-screen" href="${watch}"><span aria-hidden="true">▶</span> 看《紙鯨》</a>
        </div>
      </div>
      <a class="guide-slate" href="${studyURL({t:book.cover.t,mode:'split'})}">
        <span>${time(book.cover.t)}</span>　${esc(book.cover.label)}　↗
      </a>
    </header>
    <a class="guide-feature" href="./docs/examples/cloud-city/">
      <img src="./videos/010-cloud-city/stills/t0965.webp" alt="" width="384" height="216">
      <div><div class="guide-kicker">航拍技術手記　/　Three.js</div>
        <h2>《雲山巨城》怎麼把一萬戶人家藏進山裡？</h2>
        <p>拖曳比較兩版山城，沿著 54 秒的航速曲線，聽水輪、纜車和飛艇接力。</p></div>
      <span aria-hidden="true">→</span>
    </a>
    <section aria-labelledby="guide-chapters">
      <div class="guide-row guide-section-title">
        <div><h2 id="guide-chapters">從分鏡到成片</h2>
          <p>拖曳圖像比對做法，或進入劇院拆解當下的畫格和聲音。</p></div>
        <div class="guide-actions">
          <a class="btn" id="guide-book" href="${folder}/Paper-Whale.pdf?v=57875a3fd2c5" download="紙鯨-三十鏡製作手記.pdf"
            title="16 頁橫式 PDF，含三十組對照圖、波形與五段分鏡練習">分鏡手記 PDF　↓</a>
          ${planLink}
        </div>
      </div>
      <div class="guide-index">
        ${book.chapters.map((ch, i) => `<a href="#/guide/${ch.id}" class="guide-card">
          <div class="guide-still">
            <img src="${picture(ch.id + (ch.id === 'sound' ? '-a' : '-b'))}" alt=""
              loading="lazy" width="1088" height="612">
            <span>${pad(i+1)}</span>
          </div>
          <div class="guide-card-text">
            <div class="guide-row"><b>${esc(ch.label)}</b><span aria-hidden="true">↗</span></div>
            <h3>${esc(ch.title)}</h3>
            <p>${esc(ch.excerpt)}</p>
          </div>
        </a>`).join('')}
      </div>
    </section>
    <section class="guide-next">
      <div><div class="guide-kicker">動手做</div><h2>下一部短片，從一個動作開始</h2>
        <p>填入角色、困境和聲音線索。試排時間，帶走一份分鏡企劃和 AI 製作提示詞。</p></div>
      <a class="btn btn-primary" href="#/guide/plan">打開企劃表　→</a>
    </section>
    <footer class="guide-row guide-footer">
      ${docLink('CINEMATIC','AI 導演手冊')}
      ${docLink('examples/PAPER-WHALE','《紙鯨》製作紀錄')}
      ${docLink('RENDERING','3D 與算圖指令')}
    </footer>`;
}

function studyURL({ t, mode, hide, orbit, stem }) {
  const q = new URLSearchParams({ tab:'study', t });
  if (mode) q.set('mode', mode);
  if (hide) q.set('hide', hide.join(','));
  if (orbit != null) q.set('orbit', orbit);
  if (stem) q.set('stem', stem);
  return '#/video/' + book.video + '?' + q;
}

function topNav(host, active) {
  const el = host.querySelector('.guide-top');
  el.innerHTML = `
    <a class="guide-back" href="#/guide">← 製作指南</a>
    <select class="filter-select" aria-label="切換章節">
      ${book.chapters.map((ch,i) => `<option value="${ch.id}">${pad(i+1)}　${esc(ch.label)}</option>`).join('')}
      <option value="plan">短片企劃表</option>
    </select>`;
  const menu = el.querySelector('select');
  menu.value = active;
  menu.onchange = () => { location.hash = '#/guide/' + menu.value; };
}

function lesson(app, host, index, signal) {
  const ch = book.chapters[index];
  const prev = book.chapters[index - 1], next = book.chapters[index + 1];
  host.innerHTML = `
    <nav class="guide-row guide-top" aria-label="指南章節"></nav>
    <article class="guide-lesson">
      <header>
        <div class="guide-kicker">第 ${pad(index+1)} 章　/　${esc(ch.label)}</div>
        <h1>${esc(ch.title)}</h1><p>${esc(ch.intro)}</p>
      </header>
      <div class="guide-columns">
        <div class="guide-left">
          <figure class="guide-demo"></figure>
          ${ch.id === 'sound' ? '<section class="guide-ab" aria-label="穿海兩版試聽"></section>' : ''}
          <div class="guide-actions guide-try">
            <a class="btn btn-primary" href="${esc(studyURL(ch.link))}">${esc(ch.link.text)} ↗</a>
            <a class="btn" href="${esc(studyURL(ch.other))}">${esc(ch.other.text)} ↗</a>
          </div>
          <p class="guide-help">以上連結會開啟劇院的「幕後」。按播放觀看動作，方向鍵可逐格移動。</p>
          ${ch.id === 'modeling' ? '<section class="guide-fold" aria-label="試摺一張紙"></section>' : ''}
        </div>
        <section class="guide-method">
          <h2>拍攝步驟</h2>
          <ol>${ch.steps.map(([title, text]) => `<li>
            <h3>${esc(title)}</h3><p>${esc(text)}</p>
          </li>`).join('')}</ol>
          <div class="guide-test"><h3>怎麼檢查</h3><p>${esc(ch.test)}</p></div>
          ${docLink('cinematics/' + ch.id.toUpperCase(), '閱讀本章程式與技術說明')}
        </section>
      </div>
      <section class="guide-next guide-task">
        <div><h2>換你試試</h2><p>${esc(ch.exercise)}</p></div>
        <div class="guide-actions">
          <button type="button" class="btn" id="guide-copy">複製練習提示詞</button>
          ${planLink}
        </div>
      </section>
    </article>
    <nav class="guide-row guide-bottom" aria-label="接著讀">
      <a href="#/guide${prev ? '/' + prev.id : ''}">← ${prev ? esc(prev.label) : '回到目錄'}</a>
      <a href="#/guide/${next ? next.id : 'plan'}">${next ? '下一章　' + esc(next.label) : '開始寫企劃'} →</a>
    </nav>`;
  topNav(host, ch.id);
  compare(host.querySelector('.guide-demo'), ch);
  if (ch.id === 'sound') soundExample(app, host.querySelector('.guide-ab'), signal);
  if (ch.id === 'modeling') foldExample(host.querySelector('.guide-fold'), signal);
  host.querySelector('#guide-copy').onclick = () => app.copyText([
    `在 CodeReel Studio 練習「${ch.label}」。請先讀 docs/DIRECTOR.md 與 docs/cinematics/${ch.id.toUpperCase()}.md。`,
    ch.exercise, '請為這個練習設計原創無配音短鏡。交代景別、動作時間、音效，以及要如何用兩版畫面或聲音驗證。',
    ...ch.steps.map(([title,text], i) => `${i+1}. ${title}　${text}`),
    `參考《紙鯨》的檢查方式並改寫為本練習的條件。${ch.test}`,
    `劇院參考　${location.href.split('#')[0]}${studyURL(ch.link)}`,
  ].join('\n'), '已複製本章練習提示詞');
}

function compare(figure, ch) {
  const [a,b] = ch.frames;
  const initial = a.t === b.t && a.mode !== 'camera' ? 44 : 0;
  figure.innerHTML = `
    <div class="guide-compare">
      <img src="${picture(ch.id + '-b')}" alt="${esc(b.alt)}" width="1088" height="612">
      <img src="${picture(ch.id + '-a')}" alt="${esc(a.alt)}" width="1088" height="612">
      <div class="guide-divider" aria-hidden="true"><span>↔</span></div>
      <input type="range" min="0" max="100" value="${initial}" aria-label="拖曳畫面比對，左為${esc(a.label)}，右為${esc(b.label)}">
    </div>
    <div class="guide-row guide-switches" role="group" aria-label="選擇對照圖">
      <button type="button" data-position="100">${esc(a.label)}<small>${time(a.t)}</small></button>
      <button type="button" data-position="50">拖曳比對</button>
      <button type="button" data-position="0">${esc(b.label)}<small>${time(b.t)}</small></button>
    </div>
    <figcaption>${esc(ch.observe)}</figcaption>`;
  const range = figure.querySelector('input');
  const buttons = [...figure.querySelectorAll('button')];
  const update = value => {
    range.value = value;
    range.setAttribute('aria-valuetext', `${a.label} ${value}%，${b.label} ${100-value}%`);
    figure.style.setProperty('--divide', value + '%');
    figure.querySelector('.guide-divider').hidden = value === 0 || value === 100;
    for (const btn of buttons) {
      const pos = Number(btn.dataset.position);
      btn.setAttribute('aria-pressed', pos === 50 ? value > 0 && value < 100 : pos === value);
    }
  };
  range.oninput = () => update(range.valueAsNumber);
  for (const btn of buttons) btn.onclick = () => update(Number(btn.dataset.position));
  update(initial);
}

// 兩版各占一半畫面。切換角度只改裁切，不重啟解碼，聲音和格號始終相同。
function foldMovie(el, signal) {
  const dir = folder + '/fold/';
  const src = dir + 'pair.mp4?v=ba27a36f87f0';
  el.innerHTML = `
    <summary>有聲比較兩種摺角 · 5 秒</summary>
    <p>先看紅印，再沿著藍線找摺痕。切換角度時，紙上那條河改變了多少？這段影片不需 WebGL。</p>
    <video controls playsinline preload="metadata" data-view="left" aria-label="原作摺角約 53 度">
      <track kind="captions" srclang="zh-Hant" label="繁體中文" src="${dir}zh-Hant.vtt?v=2d02327b1200">
    </video>
    <div class="guide-row guide-switches" role="group" aria-label="切換摺角">
      <button type="button" data-view="left" aria-pressed="true">原作 53°<small>0.92 rad</small></button>
      <button type="button" data-view="both" aria-pressed="false">左右並排</button>
      <button type="button" data-view="right" aria-pressed="false">淺摺 28°<small>0.48 rad</small></button>
    </div>
    <p role="status">影片準備中…</p>
    <div class="guide-row">
      <button class="btn" type="button" disabled>停在 2.90 秒</button>
      <a class="guide-text-link" href="${src}" download="Fold-Compare.mp4">並排 MP4 ↓</a>
    </div>
    <p>自己試做時，將範例裡 <code>theta</code> 那行的 <code>.92</code> 改成 <code>.70</code>。<a class="guide-text-link" href="${docs}/cinematics/MODELING.md#直接練習兩種摺角"
        target="_blank" rel="noopener noreferrer">練習包製作步驟 ↗</a></p>`;
  const video = el.querySelector('video');
  const stop = el.querySelector('button[disabled]');
  const status = el.querySelector('[role="status"]');
  const views = [...el.querySelectorAll('button[data-view]')];
  const labels = {left:'原作摺角約 53 度', right:'淺摺約 28 度', both:'左側原作約 53 度，右側淺摺約 28 度'};
  for (const b of views) b.onclick = () => {
    for (const other of views) other.setAttribute('aria-pressed', String(other === b));
    video.dataset.view = b.dataset.view;
    video.setAttribute('aria-label', labels[b.dataset.view]);
  };
  stop.onclick = () => { video.pause(); video.currentTime = 2.9; };
  let url, loading = false;
  const fail = () => {
    stop.disabled = true;
    status.hidden = false;
    status.textContent = '請收起再展開重試，或下載並排 MP4。';
    if (url) URL.revokeObjectURL(url);
    url = null;
  };
  video.addEventListener('error', fail, { signal });
  video.addEventListener('loadedmetadata', () => {
    stop.disabled = false;
    status.hidden = true;
  }, { signal });
  el.ontoggle = async () => {
    if (!el.open) { video.pause(); return; }
    if (url || loading || signal.aborted) return;
    loading = true;
    status.textContent = '影片準備中…';
    video.poster = dir + 'angle.webp?v=4f62417b7761';
    try {
      // 五秒片先取完整檔，沒有分段功能的本機靜態伺服器也能定位到第 174 格。
      const res = await fetchWithRetry(src, { signal, cache: 'default' });
      if (!res.ok) throw Error('無法讀取摺紙對照');
      const blob = await res.blob();
      if (signal.aborted) return;
      url = URL.createObjectURL(blob);
      video.src = url;
    } catch {
      if (!signal.aborted) fail();
    } finally { loading = false; }
  };
  signal.addEventListener('abort', () => {
    video.pause();
    video.removeAttribute('src');
    video.load();
    if (url) URL.revokeObjectURL(url);
  }, { once:true });
}

// 練習獨立開啟。讀者選擇試摺時才下載 Three.js，離開本章立即釋放。
function foldExample(el, signal) {
  el.innerHTML = `
    <div class="guide-row">
      <h3>摺一張河</h3>
      <a href="./docs/examples/FOLD.js" download="video.js" class="guide-text-link">下載 video.js ↓</a>
    </div>
    <p>用一張紙、八個平面和一條藍線試試看。五秒範例可無聲逐格查看，需 WebGL 2。</p>
    <button type="button" class="btn" id="open-fold">試摺這張紙</button>
    <div id="fold-preview" class="hidden">
      <canvas width="960" height="540" aria-label="摺痕與穿過紙面的藍色河流"></canvas>
      <div class="guide-row">
        <label>摺紙時間　<output for="fold-time"></output></label>
        <label><input type="checkbox" id="fold-wire"> 顯示線框</label>
      </div>
      <input type="range" id="fold-time" min="0" max="300" value="174" aria-label="摺紙時間">
    </div>
    <details class="fold-pair"></details>`;
  const pair = el.querySelector('.fold-pair');
  foldMovie(pair, signal);
  const open = el.querySelector('#open-fold');
  open.onclick = async () => {
    open.disabled = true;
    open.textContent = '準備紙面…';
    const viewer = el.querySelector('#fold-preview');
    let session;
    const fail = () => {
      session?.dispose();
      if (signal.aborted) return;
      viewer.classList.add('hidden');
      open.classList.remove('hidden');
      open.disabled = false;
      open.textContent = '無法開啟 3D，點此重試';
      pair.open = true;
    };
    try {
      const [example, {createRenderSession}] = await Promise.all([
        import('../docs/examples/FOLD.js?v=20261212-5'), import('../engine/render-session.js'),
      ]);
      if (signal.aborted) return;
      session = await createRenderSession(example, {
        width:1920, height:1080, duration:5, fps:60, meta:{theme:'cinema-dark'},
      }, {signal, width:960, height:540});
      const slider = viewer.querySelector('#fold-time'), wire = viewer.querySelector('#fold-wire');
      const ctx = viewer.querySelector('canvas').getContext('2d');
      const redraw = () => {
        const t = slider.valueAsNumber / 60;
        viewer.querySelector('output').value = time(t);
        try {
          session.state.sheet.material.wireframe = wire.checked;
          session.paint(ctx,t);
        } catch { fail(); }
      };
      slider.oninput = wire.onchange = redraw;
      open.classList.add('hidden');
      viewer.classList.remove('hidden');
      redraw();
    } catch { fail(); }
  };
}

function soundExample(app, el, signal) {
  el.innerHTML = `
    <div class="guide-row"><h3>試聽兩版穿海</h3><span>15 秒預映音軌</span></div>
    <p>將音量調低再開始。兩版都從第 6 秒播放，鏡頭在 7.55 秒入水。</p>
    <div class="guide-samples">
      <button type="button" class="btn" data-take="tide">▶ 初版</button>
      <button type="button" class="btn" data-take="crossing">▶ 第二版</button>
    </div>
    <audio controls preload="none" aria-label="穿海預映音軌"></audio>
    <p class="guide-which" role="status">按上方任一版本試聽。可用播放列回到開頭。</p>`;
  const audio = el.querySelector('audio');
  const state = el.querySelector('[role=status]');
  const takes = [...el.querySelectorAll('button')];
  let playId = 0;
  for (const button of takes) button.onclick = async () => {
    const id = ++playId;
    const take = button.dataset.take;
    const url = `./videos/${book.video}/audio/${take}.mp3?v=${version}`;
    audio.pause();
    if (audio.getAttribute('src') !== url) audio.src = url;
    audio.currentTime = 6;
    for (const b of takes) b.setAttribute('aria-pressed', String(b === button));
    state.textContent = (take === 'tide' ? '初版' : '第二版') + '　·　預映混音，未疊加劇院即時音效';
    try {
      await audio.play();
    } catch (err) {
      if (signal.aborted || id !== playId || err.name === 'AbortError') return;
      app.showToast('請點播放列重試，或開啟下方的劇院試聽。');
    }
  };
  signal.addEventListener('abort', () => {
    audio.pause();
    audio.removeAttribute('src');
    audio.load();
  }, { once: true });
}

const planKey = 'codereel:guide:plan';
const beats = [
  ['start', '開場', '先認出主角和目標', '天快亮了，螢火蟲提著一盞微光，要把它送回山上的燈塔。'],
  ['obstacle', '受阻', '什麼迫使主角停下來？', '一陣風把光吹熄。牠飛回草葉下，腳邊只剩一點倒影。'],
  ['change', '發現', '哪一件事讓主角想到辦法？', '牠看見一顆露珠裡有兩盞燈，輕輕推動葉尖。'],
  ['act', '行動', '讓主角做一個看得見的決定', '牠貼近一排露珠，點點微光沿著山徑接力，越過最後一道風口。'],
  ['end', '回應', '再見到開場的畫面時，哪裡變了？', '天空發白。燈塔一亮，山腳的露珠也跟著閃了一次。'],
];
const cues = [
  ['visual', '重複出現的形狀或顏色', '深藍霧氣中只有一顆琥珀色光點，最後變成一條光路。'],
  ['sound', '聲音線索', '起點是兩短一長的蟲鳴，結尾相同節拍換成燈塔的金屬迴響。'],
];
const defaults = {
  title:'露水燈塔', seconds:'180', ratio:'16:9', fps:'60', theme:'cinema-dark',
  ...Object.fromEntries(beats.map(([key,,,hint]) => [key,hint])),
  ...Object.fromEntries(cues.map(([key,,hint]) => [key,hint])),
};

function timing(values) {
  // 用格號切五段，從同一邊界算起訖，不累積四捨五入的誤差。
  const seconds = Number(values.seconds), fps = Number(values.fps);
  const total = Math.round(seconds * fps);
  const cuts = [0, .15, .35, .54, .84, 1].map(k => Math.round(total*k));
  return beats.map(([id, label, hint], i) => ({
    id, label, start:cuts[i], end:cuts[i+1], text:values[id]?.trim() || '待補　' + hint,
    range:time(cuts[i]/fps) + ' – ' + time(cuts[i+1]/fps),
  }));
}

function planText(values, sections) {
  const { width, height } = ASPECT_PRESETS[values.ratio];
  const title = values.title.trim() || '未命名短片';
  const row = content => content.replaceAll('|','\\|').replaceAll('\n',' ');
  const specs = `${values.ratio}（${width} × ${height}） · ${values.fps} fps · ${values.seconds} 秒 · 共 ${sections.at(-1).end} 格`;
  const theme = THEME_LIST.find(t => t.id === values.theme);
  const body = [
    '> 【臨時文件】本檔案與所屬 workspace/<NNN-slug>/ 資料夾僅供本支影片討論與製作追蹤使用，待使用者明確確認影片完成後即整份刪除。',
    '', '# 影片製作計畫　' + title,
    '', '## 1. 基本規格', '', '- 影片 ID 待依片庫索引選定', '- 目前狀態為討論中', '- 畫幅與片長　' + specs,
    '- 美學主題　' + theme.name + '（' + theme.id + '）', '- 無配音，以動作和聲音推進故事，附可切換的繁體中文聲音字幕。',
    '- 視覺線索　' + (values.visual.trim() || '待設計'), '- 聲音線索　' + (values.sound.trim() || '待設計'),
    '', '## 2. 進度追蹤', '',
    '- [ ] 依這份五段草案列出鏡次和動作時間，完成無聲動態分鏡',
    '- [ ] 清點素材、授權與需自製的音色，再驗證最困難的鏡頭',
    '- [ ] 細作場景、音效和配樂，核對關鍵接觸和轉場',
    '- [ ] 完成影片模組、字幕、索引及預覽，執行 scripts/verify.py 並檢視關鍵格',
    '- [ ] 匯出成片，核對影格與音軌，保留工作區待驗收',
    '', '## 3. 外部素材清點', '', '製作前確認本片是否有指定素材，記錄來源與用途。',
    '', '## 4. 分鏡與聲音草案', '',
    '| 段落 | 全片時間 | 格數 | 畫面動作 | 聲音與字幕 |', '| --- | --- | ---: | --- | --- |',
    ...sections.map(s => `| ${s.label} | ${s.range} | ${s.end-s.start} | ${row(s.text)} | 待配合動作打點 |`),
    '', '## 5. 討論決策紀錄', '', '時間切分是草案。先看動態分鏡，再依動作需要增減鏡長。', '',
  ].join('\n');
  const prompt = [
    '請用 CodeReel Studio 製作原創無配音短片《' + title + '》。先閱讀 AGENTS.md、PROGRESS.md、docs/DIRECTOR.md 及 docs/CINEMATIC.md。',
    '按附上的企劃建立工作區和鏡次表。安排景別、機位、主角動作與音效落點。先產出無聲分鏡和最難鏡頭的有聲短樣，依實測調整後完成全片。',
    '所有動作和聲音由絕對時間定位。保留配樂、環境和動作分軌，測試倒拖、手機構圖與成片解碼。提供無燒錄字幕的 MP4、聲音字幕和製作紀錄。',
    '', body,
  ].join('\n');
  return { specs, body, prompt };
}

function planner(app, host) {
  host.innerHTML = `
    <nav class="guide-row guide-top" aria-label="指南章節"></nav>
    <header class="guide-plan-intro">
      <div class="guide-kicker">無配音短片　/　前期製作</div>
      <h1>把一個念頭排成五段</h1>
      <p>先改寫下方的原創範例。分鏡草案會依片長與影格率分配時間，最後可以下載企劃或複製成提示詞。</p>
    </header>
    <div class="guide-plan">
      <form id="guide-form" autocomplete="off">
        <div class="guide-specs">
          <label class="guide-wide">片名<input name="title" placeholder="未命名短片"></label>
          <label>片長（秒）<input type="number" name="seconds" min="1" step="1" required inputmode="numeric"></label>
          <label>每秒格數<select name="fps">
            ${[24,25,30,50,60].map(n=>`<option value="${n}">${n} fps</option>`).join('')}
          </select></label>
          <label>畫面比例<select name="ratio">${Object.entries(ASPECT_PRESETS).map(([key,ratio]) =>
              `<option value="${key}">${esc(ratio.label)}</option>`).join('')}</select></label>
          <label>美學主題<select name="theme">${THEME_LIST.map(t =>
              `<option value="${esc(t.id)}">${esc(t.name)}</option>`).join('')}</select></label>
        </div>
        ${beats.map(([id,label,hint],i)=>`<label class="guide-field">
          <span><b>${pad(i+1)}</b>　${label}　<small>${esc(hint)}</small></span>
          <textarea name="${id}" rows="2" placeholder="${esc(hint)}"></textarea></label>`).join('')}
        ${cues.map(([id,label])=>`<label class="guide-field">${label}
          <textarea name="${id}" rows="2" placeholder="待設計"></textarea></label>`).join('')}
        <div class="guide-row">
          <button class="btn" type="button" data-fill="empty">清空故事</button>
          <button class="btn" type="button" data-fill="sample">載入範例</button>
          <button class="btn hidden" type="button" data-fill="undo">復原剛才的內容</button>
        </div>
      </form>
      <section class="guide-preview" aria-labelledby="guide-name">
        <div class="guide-kicker">分鏡草案</div>
        <h2 id="guide-name"></h2>
        <p class="guide-format"></p>
        <div class="guide-times"></div>
        <div class="guide-actions">
          <button type="button" class="btn btn-primary" id="copy-plan">複製製作提示詞</button>
          <button type="button" class="btn" id="download-plan">下載 PLAN.md</button>
        </div>
        <p class="guide-help guide-storage">內容暫存在本分頁。關閉前請先下載或複製。企劃不會自動送出。</p>
        <a class="guide-text-link" href="#/guide/story">回到無聲敘事練習 →</a>
      </section>
    </div>`;
  topNav(host, 'plan');
  const form = host.querySelector('#guide-form');
  form.onsubmit = e => e.preventDefault();
  const values = () => Object.fromEntries(new FormData(form));
  const undoButton = form.querySelector('[data-fill="undo"]');
  let undo;
  function render() {
    const value = values(), valid = form.checkValidity() && Number.isSafeInteger(value.seconds * value.fps);
    const sections = valid ? timing(value) : [];
    host.querySelector('#guide-name').textContent = value.title.trim() || '未命名短片';
    host.querySelector('.guide-format').textContent = valid ? planText(value, sections).specs : '請輸入有效的整數片長。';
    host.querySelector('.guide-times').innerHTML = sections.map(s=>`
      <div class="guide-beat"><div class="guide-row"><b>${s.label}</b><span>${s.range}</span></div>
      <p>${esc(s.text)}</p></div>`).join('');
    for (const btn of host.querySelectorAll('.guide-preview button')) btn.disabled = !valid;
    if (!valid) return;
    try { sessionStorage.setItem(planKey, JSON.stringify(value)); }
    catch { host.querySelector('.guide-storage').textContent = '這個瀏覽器無法暫存內容。離開前請下載或複製。'; }
  }
  function fill(model) {
    for (const [id,fallback] of Object.entries(defaults)) {
      const field = form.elements.namedItem(id);
      field.value = typeof model?.[id] === 'string' ? model[id] : fallback;
      if (field.tagName === 'SELECT' && field.selectedIndex < 0) field.value = fallback;
    }
    render();
  }
  let saved;
  try { saved = JSON.parse(sessionStorage.getItem(planKey)); } catch {}
  fill(saved || defaults);
  form.oninput = render;
  for (const btn of form.querySelectorAll('button')) btn.onclick = () => {
    if (btn === undoButton) {
      fill(undo);
      undoButton.classList.add('hidden');
      return;
    }
    undo = values();
    undoButton.classList.remove('hidden');
    const empty = Object.fromEntries(['title', ...beats.map(b=>b[0]), ...cues.map(c=>c[0])].map(k=>[k,'']));
    fill(btn.dataset.fill === 'sample' ? defaults : {...undo, ...empty});
  };
  const draft = () => {
    const v = values();
    return planText(v, timing(v));
  };
  host.querySelector('#copy-plan').onclick = () => app.copyText(draft().prompt, '已複製含分鏡時間的提示詞');
  host.querySelector('#download-plan').onclick = () => {
    const blob = new Blob([draft().body], { type: 'text/markdown;charset=utf-8' });
    const anchor = document.createElement('a');
    anchor.download = 'PLAN.md';
    anchor.href = URL.createObjectURL(blob);
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
    setTimeout(() => URL.revokeObjectURL(anchor.href), 5000);
  };
}
