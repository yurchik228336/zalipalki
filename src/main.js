import './style.css';
import { PRESETS, CATEGORIES, byId } from './presets/index.js';
import { Stage, AREAS, guideOf, W, H } from './engine/stage.js';
import { Sound } from './engine/audio.js';
import { Recorder, pickMime } from './engine/recorder.js';
import { randomSeed } from './engine/rng.js';
import { defaults, randomize, encodeState, decodeState } from './params.js';

const $ = (s) => document.querySelector(s);
const LS_FAV = 'zalipalki:favs';
const LS_SET = 'zalipalki:settings';

const sound = new Sound();
const recorder = new Recorder();
const canvas = $('#main');
const stage = new Stage(canvas, { audio: sound });
window.__stage = stage; // удобно для отладки и автотестов

const state = { presetId: PRESETS[0].id, seed: 1, params: defaults(PRESETS[0]) };

// ---------- настройки вида (сохраняются локально) ----------
const saved = (() => { try { return JSON.parse(localStorage.getItem(LS_SET)) || {}; } catch { return {}; } })();
Object.assign(stage.settings, saved.settings || {});
const saveSettings = () => localStorage.setItem(LS_SET, JSON.stringify({ settings: stage.settings }));

// ---------- тосты ----------
let toastT;
function toast(msg) {
  const el = $('#toast');
  el.textContent = msg;
  el.classList.add('show');
  clearTimeout(toastT);
  toastT = setTimeout(() => el.classList.remove('show'), 2200);
}

// ---------- карточки пресетов с живыми миниатюрами ----------
const thumbs = [];
const TALL = new Set(['race', 'sand', 'pendulum', 'shaft']);
let catFilter = 'all', query = '';
function buildCards() {
  const wrap = $('#presets');
  const bar = $('#presetBar');
  bar.innerHTML = CATEGORIES.map(([k, l]) => {
    const n = k === 'all' ? PRESETS.length : PRESETS.filter((p) => p.cat === k).length;
    return `<button class="chip${k === 'all' ? ' on' : ''}" data-cat="${k}">${l} <span>${n}</span></button>`;
  }).join('') + `<input id="presetSearch" class="psearch" type="search" placeholder="🔍 Поиск пресета…" aria-label="Поиск пресета">`;
  bar.querySelectorAll('.chip').forEach((ch) => ch.addEventListener('click', () => {
    catFilter = ch.dataset.cat;
    bar.querySelectorAll('.chip').forEach((c) => c.classList.toggle('on', c === ch));
    filterCards();
  }));
  $('#presetSearch').addEventListener('input', (e) => { query = e.target.value.trim().toLowerCase(); filterCards(); });
  PRESETS.forEach((p, i) => {
    const card = document.createElement('button');
    card.className = 'card';
    card.dataset.id = p.id;
    card.title = p.desc;
    card.innerHTML = `<canvas role="img" aria-label="Анимированное превью пресета «${p.title}»"></canvas>${p.isNew ? '<em class="new">NEW</em>' : ''}<b>${p.title}</b><small>${p.desc}</small>`;
    card.addEventListener('click', () => selectPreset(p.id, { fresh: true }));
    wrap.appendChild(card);
    const c = card.querySelector('canvas');
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    c.width = Math.round(160 * dpr); c.height = Math.round((c.width * 3) / 4);
    const st = new Stage(c, { thumb: true });
    st.settings.glow = 0.7;
    st.view = TALL.has(p.id) ? { x: -193, y: 960 - 560, w: 1467, h: 1100 } : { x: -100, y: 960 - 480, w: 1280, h: 960 };
    st.load(p, defaults(p), 7 + i);
    st.advance(1.2);
    st.render();
    thumbs.push({ st, card, p, visible: true, shown: true });
  });
  if ('IntersectionObserver' in window) {
    const io = new IntersectionObserver((es) => es.forEach((e) => {
      const t = thumbs.find((x) => x.card === e.target);
      if (t) t.visible = e.isIntersecting;
    }));
    thumbs.forEach((t) => io.observe(t.card));
  }
}
function filterCards() {
  let shown = 0;
  for (const t of thumbs) {
    const ok = (catFilter === 'all' || t.p.cat === catFilter) && (!query || (t.p.title + ' ' + t.p.desc).toLowerCase().includes(query));
    t.card.hidden = !ok; t.shown = ok; if (ok) shown++;
  }
  $('#presetEmpty').hidden = shown > 0;
}

// ---------- генерация контролов из схемы параметров ----------
function setFill(r) {
  const p = ((r.value - r.min) / (r.max - r.min)) * 100;
  r.style.setProperty('--fill', p + '%');
}
const fmt = (v, step) => {
  const d = String(step).includes('.') ? String(step).split('.')[1].length : 0;
  return Number(v).toFixed(d);
};

function buildControls() {
  const preset = byId(state.presetId);
  const box = $('#controls');
  box.innerHTML = '';
  for (const p of preset.params) {
    const v = state.params[p.key];
    const el = document.createElement('div');
    el.className = 'ctl ' + p.type;
    const id = 'prm_' + p.key;
    if (p.type === 'range') {
      el.innerHTML = `<label for="${id}">${p.label}${p.unit ? ` <span class="unit">(${p.unit})</span>` : ''}</label>
        <div class="rrow"><input id="${id}" type="range" min="${p.min}" max="${p.max}" step="${p.step}" value="${v}"><input class="num" type="number" min="${p.min}" max="${p.max}" step="${p.step}" value="${fmt(v, p.step)}" aria-label="${p.label}"></div>`;
      const r = el.querySelector('input[type=range]'), n = el.querySelector('.num');
      setFill(r);
      r.addEventListener('input', () => { n.value = fmt(r.value, p.step); setFill(r); setParam(p.key, parseFloat(r.value)); });
      n.addEventListener('change', () => {
        let x = Math.min(p.max, Math.max(p.min, parseFloat(n.value) || p.def));
        r.value = x; n.value = fmt(x, p.step); setFill(r); setParam(p.key, x);
      });
    } else if (p.type === 'color') {
      el.innerHTML = `<label for="${id}">${p.label}</label><div class="color-wrap"><code>${v}</code><input id="${id}" type="color" value="${v}"></div>`;
      const c = el.querySelector('input'), code = el.querySelector('code');
      c.addEventListener('input', () => { code.textContent = c.value; setParam(p.key, c.value); });
    } else if (p.type === 'toggle') {
      el.innerHTML = `<label for="${id}">${p.label}</label><label class="switch"><input id="${id}" type="checkbox" ${v ? 'checked' : ''}><span></span></label>`;
      const c = el.querySelector('input');
      c.addEventListener('change', () => setParam(p.key, c.checked));
    } else if (p.type === 'text') {
      el.innerHTML = `<label for="${id}">${p.label}</label><input id="${id}" type="text" maxlength="24">`;
      const c = el.querySelector('input');
      c.value = v;
      c.addEventListener('input', () => setParam(p.key, c.value));
    } else if (p.type === 'select') {
      el.innerHTML = `<label for="${id}">${p.label}</label><select id="${id}">${p.options.map(([k, l]) => `<option value="${k}" ${k === v ? 'selected' : ''}>${l}</option>`).join('')}</select>`;
      const s = el.querySelector('select');
      s.addEventListener('change', () => setParam(p.key, s.value));
    }
    box.appendChild(el);
  }
}

let restartT;
function setParam(key, value) {
  state.params[key] = value;
  clearTimeout(restartT);
  restartT = setTimeout(applySim, 60);
}

function applySim() {
  stage.load(byId(state.presetId), state.params, state.seed);
  $('#seed').value = state.seed;
  updateHash();
}

let hashT;
function updateHash() {
  clearTimeout(hashT);
  hashT = setTimeout(() => history.replaceState(null, '', '#' + encodeState(state)), 150);
}

function selectPreset(id, { fresh = false } = {}) {
  const preset = byId(id);
  state.presetId = preset.id;
  if (fresh) { state.params = defaults(preset); }
  document.querySelectorAll('.card').forEach((c) => c.classList.toggle('active', c.dataset.id === preset.id));
  const wrapEl = $('#presets'), act = wrapEl.querySelector('.card.active');
  if (act && wrapEl.scrollWidth > wrapEl.clientWidth + 4) wrapEl.scrollTo({ left: act.offsetLeft - 12, behavior: 'smooth' });
  $('#pTitle').textContent = preset.title;
  $('#pDesc').textContent = preset.desc;
  buildControls();
  applySim();
}

function doRandom(seed = randomSeed()) {
  state.seed = seed;
  state.params = randomize(byId(state.presetId), seed);
  buildControls();
  applySim();
}

// ---------- запись видео ----------
function exportCrop() {
  const a = AREAS[$('#exArea').value] || AREAS.full;
  const res = +$('#exRes').value; // ширина в пикселях для 9:16
  const scale = res / W;
  return { area: a, w: Math.round(a.w * scale), h: Math.round(a.h * scale), canvasW: res };
}

function setCanvasRes(w) {
  const h = Math.round((w * H) / W);
  if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
}

function previewRes() {
  const r = canvas.getBoundingClientRect();
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  return Math.max(360, Math.min(1080, Math.round(r.width * dpr)));
}

function startRecording() {
  if (recorder.active) { recorder.stop(); return; }
  const ex = exportCrop();
  setCanvasRes(ex.canvasW);
  const s = ex.canvasW / W;
  const crop = { x: Math.round(ex.area.x * s), y: Math.round(ex.area.y * s), w: Math.round(ex.area.w * s), h: Math.round(ex.area.h * s) };
  if ($('#exRestart').checked) stage.restart();
  stage.playing = true; syncPlay();
  stage.render();
  const seconds = +$('#exDur').value, fps = +$('#exFps').value;
  const audio = $('#exAudio').checked && sound.enabled ? sound.stream : null;
  const prog = $('#recProgress'), bar = prog.firstElementChild, badge = $('#recBadge'), btn = $('#btnRecord');
  $('#recResult').hidden = true;
  const ok = recorder.start({
    src: canvas, crop, w: ex.w, h: ex.h, fps, seconds, audio, prefer: $('#exFmt').value,
    onProgress: (p) => {
      bar.style.width = p * 100 + '%';
      badge.textContent = `● REC ${Math.floor(p * seconds)}/${seconds} с`;
    },
    onDone: (blob, ext) => {
      prog.hidden = true; badge.hidden = true;
      btn.textContent = '⏺ Записать видео'; btn.classList.add('primary'); btn.classList.remove('danger');
      setCanvasRes(previewRes());
      const url = URL.createObjectURL(blob);
      const name = `zalipalka-${state.presetId}-${state.seed}-${ex.w}x${ex.h}.${ext}`;
      const res = $('#recResult');
      res.hidden = false;
      res.innerHTML = `<video src="${url}" controls loop muted playsinline></video>
        <a class="btn primary" href="${url}" download="${name}">⬇ Скачать ${ext.toUpperCase()} (${(blob.size / 1048576).toFixed(1)} МБ)</a>`;
      window.__lastExport = { size: blob.size, type: blob.type, name };
      const a = document.createElement('a'); a.href = url; a.download = name; document.body.appendChild(a); a.click(); a.remove();
      toast('Видео готово! 🎉');
    },
    onError: (msg) => { toast(msg); prog.hidden = true; badge.hidden = true; setCanvasRes(previewRes()); },
  });
  if (ok) {
    prog.hidden = false; bar.style.width = '0%'; badge.hidden = false;
    btn.textContent = '⏹ Остановить'; btn.classList.remove('primary'); btn.classList.add('danger');
  }
}

function screenshot() {
  const ex = exportCrop();
  const prev = canvas.width;
  setCanvasRes(ex.canvasW);
  stage.render();
  const s = ex.canvasW / W, a = ex.area;
  const out = document.createElement('canvas');
  out.width = ex.w; out.height = ex.h;
  out.getContext('2d').drawImage(canvas, a.x * s, a.y * s, a.w * s, a.h * s, 0, 0, ex.w, ex.h);
  setCanvasRes(prev);
  out.toBlob((b) => {
    const url = URL.createObjectURL(b);
    const link = document.createElement('a');
    link.href = url; link.download = `zalipalka-${state.presetId}-${state.seed}.png`;
    document.body.appendChild(link); link.click(); link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 5000);
    toast('Скриншот сохранён 📸');
  }, 'image/png');
}

// ---------- избранное ----------
const loadFavs = () => { try { return JSON.parse(localStorage.getItem(LS_FAV)) || []; } catch { return []; } };
function renderFavs() {
  const list = $('#favList'), favs = loadFavs();
  list.innerHTML = favs.length ? '' : '<li class="fav-empty" style="cursor:default;border-style:dashed">Пока пусто — сохрани понравившуюся залипалку ⭐</li>';
  favs.forEach((f, i) => {
    const li = document.createElement('li');
    li.innerHTML = `<span></span><small>${byId(f.presetId).title}</small><button title="Удалить">✕</button>`;
    li.querySelector('span').textContent = f.name;
    li.addEventListener('click', (e) => {
      if (e.target.tagName === 'BUTTON') {
        const arr = loadFavs(); arr.splice(i, 1); localStorage.setItem(LS_FAV, JSON.stringify(arr)); renderFavs(); return;
      }
      const d = decodeState(f.hash);
      if (d) { Object.assign(state, d); selectPreset(d.presetId); toast('Загружено: ' + f.name); }
    });
    list.appendChild(li);
  });
}
function saveFav() {
  const favs = loadFavs();
  const name = $('#favName').value.trim() || `${byId(state.presetId).title} #${state.seed}`;
  favs.unshift({ name, presetId: state.presetId, hash: encodeState(state), date: Date.now() });
  localStorage.setItem(LS_FAV, JSON.stringify(favs.slice(0, 50)));
  $('#favName').value = '';
  renderFavs();
  toast('Сохранено в избранное ⭐');
}

// ---------- тулбар и настройки ----------
function syncPlay() { $('#btnPlay').textContent = stage.playing ? '⏸' : '▶'; }
function syncToggles() {
  $('#btnSound').textContent = sound.enabled ? '🔊' : '🔇';
  $('#btnSound').classList.toggle('on', sound.enabled);
  $('#btnCounters').classList.toggle('on', stage.settings.counters);
  $('#counters').checked = stage.settings.counters;
}
function bindRange(id, numId, fn) {
  const r = $(id), n = $(numId);
  setFill(r);
  r.addEventListener('input', () => { n.value = r.value; setFill(r); fn(+r.value); });
  n.addEventListener('change', () => { r.value = n.value; setFill(r); fn(+r.value); });
}
function updateGuide() {
  const g = guideOf(stage.settings.area);
  const el = $('#guide');
  el.style.top = (g.y / H) * 100 + '%';
  el.style.height = (g.h / H) * 100 + '%';
}
function setClean(on) {
  document.body.classList.toggle('clean', on);
  if (on) {
    toast('Чистый режим: Esc — выход');
    document.documentElement.requestFullscreen?.().catch(() => {});
  } else if (document.fullscreenElement) document.exitFullscreen?.().catch(() => {});
  setTimeout(() => setCanvasRes(previewRes()), 120);
}

function bindUI() {
  $('#btnRandom').addEventListener('click', () => doRandom());
  $('#btnDefault').addEventListener('click', () => { state.params = defaults(byId(state.presetId)); state.seed = 1; buildControls(); applySim(); });
  $('#btnSeedGen').addEventListener('click', () => doRandom(Math.max(1, parseInt($('#seed').value, 10) || 1)));
  $('#seed').addEventListener('change', () => { state.seed = Math.max(1, parseInt($('#seed').value, 10) || 1); applySim(); });
  $('#btnPlay').addEventListener('click', () => { stage.playing = !stage.playing; syncPlay(); });
  $('#btnRestart').addEventListener('click', () => stage.restart());
  $('#speed').addEventListener('change', (e) => { stage.speed = +e.target.value; });
  $('#btnSound').addEventListener('click', () => { sound.setEnabled(!sound.enabled); syncToggles(); toast(sound.enabled ? 'Звук включён 🔊' : 'Звук выключен'); });
  $('#btnCounters').addEventListener('click', () => { stage.settings.counters = !stage.settings.counters; syncToggles(); saveSettings(); });
  $('#counters').addEventListener('change', (e) => { stage.settings.counters = e.target.checked; syncToggles(); saveSettings(); });
  $('#btnClean').addEventListener('click', () => setClean(true));
  $('#cleanExit').addEventListener('click', () => setClean(false));
  document.addEventListener('fullscreenchange', () => { if (!document.fullscreenElement && document.body.classList.contains('clean')) setClean(false); });
  let mouseT;
  document.addEventListener('mousemove', () => { document.body.classList.add('mouse'); clearTimeout(mouseT); mouseT = setTimeout(() => document.body.classList.remove('mouse'), 1500); });

  const tt = $('#titleText');
  tt.value = stage.settings.title || '';
  tt.addEventListener('input', () => { stage.settings.title = tt.value; saveSettings(); });
  $('#bg').value = stage.settings.bg;
  $('#bg').addEventListener('change', (e) => { stage.settings.bg = e.target.value; saveSettings(); });
  $('#glow').value = $('#glowNum').value = stage.settings.glow;
  bindRange('#glow', '#glowNum', (v) => { stage.settings.glow = v; saveSettings(); });
  $('#autoRestart').checked = stage.settings.autoRestart;
  $('#autoRestart').addEventListener('change', (e) => { stage.settings.autoRestart = e.target.checked; saveSettings(); });
  bindRange('#volume', '#volumeNum', (v) => sound.setVolume(v));

  const area = $('#exArea');
  area.innerHTML = Object.entries(AREAS).map(([k, a]) => `<option value="${k}">${a.label}</option>`).join('');
  area.value = stage.settings.area;
  area.addEventListener('change', () => { stage.settings.area = area.value; updateGuide(); saveSettings(); });
  $('#btnRecord').addEventListener('click', startRecording);
  $('#btnShot').addEventListener('click', screenshot);
  $('#btnCopy').addEventListener('click', async () => {
    const url = location.origin + location.pathname + '#' + encodeState(state);
    history.replaceState(null, '', url);
    try { await navigator.clipboard.writeText(url); toast('Ссылка скопирована 🔗'); }
    catch { prompt('Скопируй ссылку:', url); }
  });
  $('#btnFav').addEventListener('click', saveFav);
  $('#favName').addEventListener('keydown', (e) => e.key === 'Enter' && saveFav());

  const mime = pickMime('mp4');
  if (!mime) $('#exNote').textContent = 'Твой браузер не умеет записывать видео из canvas. Открой сайт в Chrome, Edge или Firefox.';
  else {
    if (!mime.includes('mp4')) { $('#exFmt').value = 'webm'; $('#exFmt').querySelector('[value=mp4]').textContent = 'MP4 (недоступно)'; }
    $('#exNote').textContent = 'Запись идёт в реальном времени и полностью в браузере. Пунктир и интерфейс в видео не попадают, а текст и счётчики — попадают.';
  }

  window.addEventListener('keydown', (e) => {
    if (e.target.matches('input, select, textarea')) return;
    if (e.code === 'Space') { e.preventDefault(); stage.playing = !stage.playing; syncPlay(); }
    else if (e.code === 'KeyR') stage.restart();
    else if (e.code === 'KeyG') doRandom();
    else if (e.code === 'KeyF') setClean(!document.body.classList.contains('clean'));
    else if (e.code === 'KeyS') screenshot();
    else if (e.code === 'Escape' && document.body.classList.contains('clean')) setClean(false);
  });
  window.addEventListener('hashchange', () => {
    const d = decodeState(location.hash);
    if (d && encodeState(d) !== encodeState(state)) { Object.assign(state, d); selectPreset(d.presetId); }
  });
  let rt;
  window.addEventListener('resize', () => { clearTimeout(rt); rt = setTimeout(() => !recorder.active && setCanvasRes(previewRes()), 150); });
}

// ---------- главный цикл ----------
let last = performance.now(), frames = 0, fpsT = last, tick = 0, thumbDt = 0;
const thumbDt3 = new Array(PRESETS.length).fill(0);
function frame(now) {
  const dt = (now - last) / 1000;
  last = now;
  stage.update(dt);
  stage.render();
  if (recorder.active) recorder.frame();
  tick++;
  const thumbsOn = !recorder.active && !document.body.classList.contains('clean');
  if (thumbsOn) {
    // миниатюры обновляются по очереди (каждая ~20 к/с), чтобы не мешать основному превью
    thumbDt += dt;
    const phase = tick % 3;
    thumbs.forEach((t, i) => {
      if (i % 3 !== phase || !t.visible || !t.shown) return;
      t.st.update(thumbDt3[i] + dt);
      thumbDt3[i] = 0;
      t.st.render();
    });
    thumbs.forEach((t, i) => { if (i % 3 !== phase) thumbDt3[i] += dt; });
  }
  frames++;
  if (now - fpsT > 500) { $('#fps').textContent = Math.round((frames * 1000) / (now - fpsT)) + ' fps'; frames = 0; fpsT = now; }
  requestAnimationFrame(frame);
}

// ---------- старт ----------
buildCards();
bindUI();
const fromHash = decodeState(location.hash);
if (fromHash) Object.assign(state, fromHash);
selectPreset(state.presetId);
setCanvasRes(previewRes());
updateGuide();
syncPlay(); syncToggles(); renderFavs();
requestAnimationFrame(frame);

// PWA: офлайн-режим и установка как приложение
if ('serviceWorker' in navigator && location.protocol === 'https:') {
  window.addEventListener('load', () => navigator.serviceWorker.register('./sw.js').catch(() => {}));
}
