/** 跟著劇院時間更新的分鏡筆記、取景比較及分軌試聽。只讀取影片公開的鏡次和選配教學資料。 */
import { clamp, formatTimecode } from '../engine/core.js';
import { fetchWithRetry } from '../engine/assets.js?v=20261212-3';
import { resolveBgmLabel } from '../engine/audio.js?v=20261212-7';

const esc = text => String(text ?? '').replaceAll('&', '&amp;').replaceAll('<', '&lt;')
  .replaceAll('>', '&gt;').replaceAll('"', '&quot;');
const tc = t => formatTimecode(t).text;
const pad = n => String(n).padStart(2, '0');
const stemNames = { mix: '混音', score: '配樂', ambience: '環境', foley: '動作' };
const hints = {
  film: '關閉下方圖層，觀察它在這一鏡的作用。',
  board: '以每秒 12 格檢查動作和剪接。聲音可在下方分開試聽。',
  split: '拖動畫面或滑桿。左側是動態分鏡，右側是同一時刻的成片。',
  wire: '細線標出三角面。手繪景片保留原貌。',
  clay: '以單色材質觀察模型的明暗和起伏。',
  camera: '轉動觀察方向。琥珀色是光軸和畫框頂邊，綠線是街巷或穿海的機位路徑。數值取自當前畫格的三維攝影機。',
};

function options(entries) {
  return Object.entries(entries).map(([id, title]) =>
    `<button type="button" data-choice="${esc(id)}" aria-pressed="false">${esc(title)}</button>`).join('');
}
function valueOf(params, key, initial, low, high) {
  const val = params.get(key);
  return val && Number.isFinite(Number(val)) ? clamp(Number(val), low, high) : initial;
}

export class StudyPanel {
  constructor(player, params = new URLSearchParams()) {
    this.player = player;
    this.guide = player.videoModule.study;
    this.stems = player.meta.audio?.stems;
    this.chapters = player.chapters.length ? player.chapters : [
      { title: player.meta.title, start: 0, end: player.env.duration },
    ];
    const mode = params.get('mode');
    this.settings = {
      mode: Object.hasOwn(this.guide?.modes || {}, mode) ? mode : 'film',
      hidden: {},
      split: valueOf(params, 'split', 50, 0, 100) / 100,
      orbit: valueOf(params, 'orbit', -52, -180, 180),
    };
    for (const key of (params.get('hide') || '').split(',')) {
      if (Object.hasOwn(this.guide?.layers || {}, key)) this.settings.hidden[key] = true;
    }
    this.firstStem = this.stems && Object.hasOwn(this.stems, params.get('stem')) ? params.get('stem') : null;
    this.trackRequest = 0;
    this.cache = new Map();
  }

  link() {
    const p = this.player, s = this.settings;
    const q = new URLSearchParams({ tab: 'study', t: String(+p.currentTime.toFixed(4)) });
    if (p.previewMode === 'high') q.set('quality', 'high');
    if (this.guide && s.mode !== 'film') q.set('mode', s.mode);
    if (s.mode === 'split') q.set('split', Math.round(s.split * 100));
    if (s.mode === 'camera') q.set('orbit', s.orbit);
    const off = Object.keys(s.hidden).filter(k => s.hidden[k]);
    if (off.length) q.set('hide', off.join(','));
    if (p.audio.previewStem) q.set('stem', p.audio.previewStem);
    return location.href.split('#')[0] + (p.lab ? '#/lab/orbit' : '#/video/' + encodeURIComponent(p.videoId)) + '?' + q;
  }

  render(body) {
    const p = this.player, guide = this.guide;
    if (this.host?.isConnected) return;
    if (guide) p.env.study = this.settings;
    body.innerHTML = `<section class="study-panel" aria-label="幕後製作">
      <div class="study-head">
        <a class="study-eyebrow" href="#/guide" title="開啟十章製作指南">製作指南 ↗</a>
        <span class="study-frame"></span>
      </div>
      <div class="study-jump">
        <button type="button" class="btn" data-step="-1" aria-label="上一鏡">‹</button>
        <select aria-label="選擇分鏡" class="filter-select" id="study-shot">
          ${this.chapters.map((ch, i) => `<option value="${i}">${pad(i + 1)}　${esc(ch.title)}</option>`).join('')}
        </select>
        <button type="button" class="btn" data-step="1" aria-label="下一鏡">›</button>
      </div>
      <div class="study-time"><span></span><button type="button" data-action="replay">從鏡首播放</button></div>
      <div class="study-progress" aria-hidden="true"><div></div></div>
      <div class="study-notes"></div>
      ${guide ? `<div class="study-section">
        <div class="study-head"><h3>看畫面</h3><button type="button" data-action="reset">還原成片</button></div>
        <div id="study-views" class="study-options" role="group" aria-label="預覽視圖">${options(guide.modes)}</div>
        <label class="study-adjust hidden"><span></span>
          <input id="study-slider" type="range" step="1" min="0" max="100" value="50">
          <output for="study-slider"></output>
        </label>
        <p class="study-hint"></p>
        <p class="study-caption hidden"></p>
        <details class="study-layers">
          <summary>拆解圖層 <span></span></summary>
          <div class="study-checks">
          ${Object.entries(guide.layers).map(([key, title]) => `<label>
            <input type="checkbox" data-layer="${esc(key)}" checked>${esc(title)}
          </label>`).join('')}
          </div>
          <p class="study-hint-small">各鏡使用不同圖層，切換只會影響當下用到的部分。分鏡保留原貌。</p>
        </details>
      </div>` : ''}
      <div class="study-section">
        <div class="study-head"><h3>聽聲音</h3><span class="study-stem-state" role="status"></span></div>
        ${this.stems ? `<div id="study-stems" class="study-options" role="group" aria-label="單獨試聽">
          ${options(Object.fromEntries(Object.entries(stemNames).filter(([key]) => key === 'mix' || this.stems[key])))}
        </div>` : `<p class="study-hint">${esc(resolveBgmLabel(p.audio.getActiveBgmConfig(), p.bgmCatalog))}
          ${p.meta.hasVoiceover ? ' · 含旁白' : ' · 無旁白'}</p>`}
        <div class="study-cues"></div>
      </div>
      ${guide?.marks ? `<div class="study-section">
        <label class="study-mark-label" for="study-mark">跳到關鍵動作</label>
        <select id="study-mark" class="filter-select"><option value="">選擇畫格</option>
          ${guide.marks.map(([at, text]) => `<option value="${at}">${tc(at)}　${esc(text)}</option>`).join('')}
        </select></div>` : ''}
      <div class="study-section study-links">
        <button type="button" class="study-code-link" data-action="code"></button>
        <div class="study-link-row">
          <button type="button" class="btn" data-action="prompt">複製鏡頭提示詞</button>
          <button type="button" class="btn" data-action="link">複製幕後連結</button>
        </div>
        <p class="study-hint-small">離開幕後會恢復預覽。圖層與分軌試聽不會寫入匯出檔。</p>
      </div>
    </section>`;
    body.scrollTop = 0;
    this.host = body.querySelector('.study-panel');
    this.shot = null;
    const q = selector => this.host.querySelector(selector);
    this.host.addEventListener('click', e => this.onClick(e.target.closest('button')));
    q('#study-shot').onchange = e => this.go(this.chapters[+e.target.value].start);
    if (guide) {
      q('#study-mark').onchange = e => {
        if (e.target.value !== '') this.go(+e.target.value);
        e.target.value = '';
      };
      q('#study-slider').oninput = e => {
        const value = Number(e.target.value);
        if (this.settings.mode === 'split') this.settings.split = value / 100;
        else this.settings.orbit = value;
        this.updateVisual();
      };
      for (const el of this.host.querySelectorAll('[data-layer]')) {
        el.onchange = () => {
          this.settings.hidden[el.dataset.layer] = !el.checked;
          this.updateVisual();
        };
      }
      this.updateVisual(false);
    }
    this.updateAudio();
    if (this.firstStem) {
      this.listen(this.firstStem);
      this.firstStem = null;
    }
    this.sync(p._getChapterAt(p.currentTime));
    if (p.ready) p.renderFrame(p.currentTime);
  }

  go(t) {
    this.player.pause();
    this.player.seek(t);
  }

  onClick(button) {
    if (!button) return;
    const { step, choice, action } = button.dataset, p = this.player;
    if (step) return this.go(this.chapters[this.shot.index + Number(step)].start);
    if (choice && button.closest('#study-stems')) return this.listen(choice === 'mix' ? null : choice);
    if (choice || action === 'reset') {
      this.settings.mode = choice || 'film';
      if (!choice) this.settings.hidden = {};
      return this.updateVisual();
    }
    if (action === 'replay') {
      p.seek(this.shot.start);
      if (!p.isPlaying) p.play();
    }
    if (action === 'code') this.jumpToSource();
    if (action === 'prompt') p.app.copyText(this.prompt(), '已複製本鏡的製作提示詞');
    if (action === 'link') p.app.copyText(this.link(), '已複製這一格的幕後連結');
    if (button.dataset.at) this.go(Number(button.dataset.at));
  }

  updateVisual(redraw = true) {
    const { hidden, mode, orbit, split } = this.settings;
    const h = this.host;
    for (const el of h.querySelectorAll('#study-views [data-choice]')) {
      el.setAttribute('aria-pressed', String(el.dataset.choice === mode));
    }
    for (const el of h.querySelectorAll('[data-layer]')) {
      el.checked = !hidden[el.dataset.layer];
      el.disabled = mode === 'board';
    }
    const count = Object.values(hidden).filter(Boolean).length;
    h.querySelector('.study-layers summary span').textContent = count ? `${count} 層已關閉` : '全開';
    h.querySelector('.study-hint').textContent = this.guide.hints?.[mode] ?? hints[mode];
    const adjust = h.querySelector('.study-adjust'), input = adjust.querySelector('input');
    const angle = mode === 'camera';
    if (!angle) this.showCaption(null);
    adjust.classList.toggle('hidden', !angle && mode !== 'split');
    adjust.querySelector('span').textContent = angle ? '觀察方向' : '分隔線';
    input.min = angle ? -180 : 0;
    input.max = angle ? 180 : 100;
    input.value = angle ? orbit : Math.round(split * 100);
    adjust.querySelector('output').value = input.value + (angle ? '°' : '%');
    this.player.container.querySelector('#player-canvas').classList.toggle('study-split', mode === 'split');
    if (redraw) this.player.renderFrame(this.player.currentTime);
  }

  // 滑動分隔線時不觸發播放器的點擊播放。手指仍可沿垂直方向捲動頁面。
  bindCanvas(canvas) {
    let drag = null;
    const move = e => {
      if (drag !== e.pointerId || !this.host) return;
      const { left, width } = canvas.getBoundingClientRect();
      this.settings.split = clamp((e.clientX - left) / width);
      this.updateVisual();
    };
    canvas.addEventListener('pointerdown', e => {
      if (this.host && this.settings.mode === 'split' && e.isPrimary && e.button === 0) {
        drag = e.pointerId;
        canvas.setPointerCapture(drag);
        move(e);
      }
    });
    canvas.addEventListener('pointermove', move);
    canvas.addEventListener('lostpointercapture', () => { drag = null; });
  }

  showCaption(sub) {
    const el = this.host?.querySelector('.study-caption');
    if (!el) return;
    const text = sub?.text?.replaceAll('**', '') || '';
    if (el.textContent !== text) {
      el.textContent = text;
      el.classList.toggle('hidden', !text);
    }
  }

  updateAudio(busy = this.loading) {
    if (!this.host) return;
    const active = this.player.audio.previewStem || 'mix';
    for (const b of this.host.querySelectorAll('#study-stems button')) {
      b.setAttribute('aria-pressed', String(b.dataset.choice === active));
    }
    const label = active === 'mix' ? (this.player.audio.isBgmOverridden() ? '試配中' : '原片') : '單聽' + stemNames[active];
    this.host.querySelector('.study-stem-state').textContent = busy ? '載入中…' : label;
  }

  async listen(stem) {
    const request = ++this.trackRequest;
    const p = this.player;
    this.audition?.abort();
    this.audition = new AbortController();
    this.loading = true;
    this.updateAudio();
    try {
      await p.audio.auditionStem(stem, this.stems[stem], this.audition.signal);
    } catch (error) {
      if (request === this.trackRequest && this.host) p.app.showToast(error.message);
    } finally {
      if (request === this.trackRequest) {
        this.loading = false;
        this.updateAudio();
      }
    }
  }

  sync(chapter) {
    if (!this.host) return;
    const ch = chapter || { ...this.chapters[0], index: 0 };
    const p = this.player, h = this.host;
    const progress = clamp((p.currentTime - ch.start) / Math.max(.01, ch.end - ch.start));
    h.querySelector('.study-progress div').style.transform = 'scaleX(' + progress + ')';
    h.querySelector('.study-frame').textContent = 'F' + Math.round(p.currentTime * p.env.fps) + '　' + tc(p.currentTime);
    if (ch.index === this.shot?.index) return;
    this.shot = ch;
    h.querySelector('#study-shot').value = String(ch.index);
    h.querySelector('[data-step="-1"]').disabled = ch.index === 0;
    h.querySelector('[data-step="1"]').disabled = ch.index === this.chapters.length - 1;
    h.querySelector('.study-time span').textContent =
      tc(ch.start) + ' – ' + tc(ch.end) + (ch.lens ? '　' + ch.lens : '');
    const cues = p.audioCues.filter(cue => cue.at >= ch.start && cue.at < ch.end);
    const lines = p.subtitles.filter(s => s.start < ch.end && s.end > ch.start);
    const frames = Math.round(ch.end * p.env.fps) - Math.round(ch.start * p.env.fps);
    const intro = ch.action || lines[0]?.text?.replaceAll('**', '') || ch.title;
    const tip = ch.lesson || `這一段有 ${frames} 格、${lines.length} 句字幕。${cues.length
      ? '跳到下方的音效點，逐格往前找出動作的起點，再看聲音是領先還是跟在動作之後。'
      : '在分鏡開始和結束各停一次，找出兩個畫面之間改變幅度最大的元素。'}`;
    h.querySelector('.study-notes').innerHTML =
      `<p>${esc(intro)}</p><p class="study-lesson">${esc(tip)}</p>`;
    h.querySelector('.study-cues').innerHTML = cues.length ? cues.map(cue =>
      `<button type="button" data-at="${cue.at}">${tc(cue.at)} · ${esc(cue.sfx)}</button>`).join('') :
      `<span>${esc(this.guide && lines.length ? lines[0].text : '這段沒有額外的即時音效點。')}</span>`;
    h.querySelector('.study-code-link').textContent = ch.file ?
      `↗  ${ch.file}  /  ${ch.symbol}()` : '↗  開啟 video.js';
    this.advice = [intro, tip];
  }

  prompt() {
    const p = this.player, ch = this.shot;
    const cues = p.audioCues.filter(cue => cue.at >= ch.start && cue.at < ch.end);
    return [
      `請為 CodeReel Studio 設計一個 ${+(ch.end - ch.start).toFixed(3)} 秒的原創${ch.lens || '鏡頭'}。`,
      `參考《${p.meta.title}》第 ${ch.index + 1} 鏡「${ch.title}」的做法（${tc(ch.start)}–${tc(ch.end)}）。`,
      this.advice.join('\n'),
      `畫幅 ${p.meta.aspectRatio}，${p.env.fps} fps，${p.meta.hasVoiceover ? '對齊口播與字幕' : '無配音，以畫面和聲音傳達動機'}。`,
      cues.length ? '參考音效在鏡頭內的相對秒數為 ' +
        cues.map(c => `${c.sfx} +${(c.at - ch.start).toFixed(3)} s`).join('、') + '。' : '',
      `請先列出起點、動作轉折與落點，再用絕對時間求值。匯出短樣並比對倒拖後的畫面。`,
      `可查看 ${p.env.baseUrl}/${ch.file || 'video.js'}${ch.symbol ? ' 的 ' + ch.symbol + '()' : ''}。`,
    ].filter(Boolean).join('\n');
  }

  async jumpToSource() {
    const p = this.player;
    const { file, symbol, index } = this.shot;
    p.pause();
    if (!file || !symbol) {
      p.activeSourceFile = 'videoJs';
      return p.switchTab('source');
    }
    if (!/^[a-zA-Z0-9_-]+\.js$/.test(file)) return;
    const signal = p.mountController.signal;
    const host = this.host;
    try {
      let source = this.cache.get(file);
      if (!source) {
        const version = p.meta.moduleVersion || p.app.getVideoCacheKey(p.meta);
        const res = await fetchWithRetry(`${p.env.baseUrl}/${file}?v=${version}`, { signal });
        if (!res.ok) throw new Error('無法開啟 ' + file);
        source = await res.text();
        this.cache.set(file, source);
      }
      if (signal.aborted || host !== this.host || index !== this.shot.index) return;
      const line = source.split('\n').findIndex(s => s.includes('function ' + symbol + '('));
      p.studySource = { file, symbol, code: source, line };
      p.activeSourceFile = 'shot';
      p.switchTab('source');
    } catch (err) {
      if (!signal.aborted) p.app.showToast(err.message);
    }
  }

  leave(destroying = false) {
    if (!this.host) return;
    const p = this.player;
    this.host = null;
    this.trackRequest++;
    this.loading = false;
    this.audition?.abort();
    delete p.env.study;
    p.container.querySelector('#player-canvas')?.classList.remove('study-split');
    if (destroying) return;
    if (this.stems) p.audio.auditionStem(null);
    if (this.guide) p.renderFrame(p.currentTime);
  }
}
