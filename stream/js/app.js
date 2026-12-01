/* Drumwork Radio — Station Control page. DEMO until stream/config.js has an API_BASE.
   Everything shown is either (a) a clearly-labelled local draft saved in this browser, or
   (b) data returned by the station API once connected. Nothing is simulated as live. */
(function () {
  'use strict';
  const ST = window.DW_STATION || {};
  const EP = Object.assign({}, ST.ENDPOINTS || {});
  const API_BASE = (ST.API_BASE || '').replace(/\/+$/, '');
  const connected = !!API_BASE;
  const TH = window.DW_THEME;
  const K = (n, a) => TH.c(n, 'lcd', a), DF = () => { const f = TH.displayFont(); return f.px + 'px "' + f.family + '"'; };
  const $ = (s, r) => (r || document).querySelector(s);
  const $$ = (s, r) => Array.from((r || document).querySelectorAll(s));
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const uid = () => Math.random().toString(36).slice(2, 9);
  const LS = {
    get(k, d) { try { const v = localStorage.getItem('dw_stream_' + k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } },
    set(k, v) { try { localStorage.setItem('dw_stream_' + k, JSON.stringify(v)); } catch (e) {} },
    del(k) { try { localStorage.removeItem('dw_stream_' + k); } catch (e) {} }
  };
  const fmtLen = (s) => { s = Math.round(s || 0); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); };
  const parseLen = (t) => { const m = /^(\d{1,3}):(\d{2})$/.exec((t || '').trim()); return m ? (+m[1]) * 60 + (+m[2]) : 0; };
  const hhmm = (s) => { const [h, m] = s.split(':').map(Number); return h * 60 + m; };
  const t12 = (m) => { const h = Math.floor(m / 60) % 24, mm = m % 60; return ((h % 12) || 12) + (mm ? ':' + String(mm).padStart(2, '0') : '') + (h < 12 ? 'a' : 'p'); };
  let toastT;
  function toast(msg) { const t = $('#toast'); t.textContent = msg; t.classList.add('show'); clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('show'), 3200); }

  /* ───────── pixel icons ───────── */
  const ICONS = {
    live: ['.#####.', '#.....#', '..###..', '.#...#.', '...#...', '...#...', '...#...'],
    clock: ['.#####.', '#..#..#', '#..#..#', '#..###.', '#.....#', '#.....#', '.#####.'],
    disc: ['..###..', '.#####.', '###.###', '##...##', '###.###', '.#####.', '..###..'],
    mic: ['..###..', '..###..', '#.###.#', '#.###.#', '.#####.', '...#...', '..###..'],
    mega: ['.....##', '...####', '#####.#', '#####.#', '..###.#', '..##...', '..#....'],
    ear: ['.....#.', '.....#.', '..#..#.', '..#.##.', '#.#.##.', '#.####.', '#######'],
    gear: ['..#.#..', '.#####.', '###.###', '.#...#.', '###.###', '.#####.', '..#.#..'],
    play: ['#.....', '###...', '#####.', '#######', '#####.', '###...', '#.....'],
    stop: ['#######', '#######', '#######', '#######', '#######', '#######', '#######'],
    next: ['.#....#', '.##...#', '.###..#', '.####.#', '.###..#', '.##...#', '.#....#'],
    vol: ['...#....', '..##.#..', '###..#.#', '###..#.#', '###..#.#', '..##.#..', '...#....'],
    up: ['...#...', '..###..', '.#####.', '#######'],
    down: ['#######', '.#####.', '..###..', '...#...'],
    x: ['#.....#', '.#...#.', '..#.#..', '...#...', '..#.#..', '.#...#.', '#.....#'],
    boss: ['.#####.', '#.#.#.#', '#######', '#.###.#', '.#####.', '..###..', '.#####.'],
    heart: ['.##.##.', '#######', '#######', '#######', '.#####.', '..###..', '...#...'],
    link: ['..###.#', '.#...##', '#...##.', '#..##..', '.###...', '#......', '.......'],
    wave: ['...#...', '.#.#...', '.#.#.#.', '##.#.##', '.#.#.#.', '.#.#...', '...#...'],
    crew: ['.#...#.', '###.###', '.#...#.', '.......', '##...##', '###.###', '###.###'],
    film: ['#######', '#.#.#.#', '#######', '#.....#', '#######', '#.#.#.#', '#######'],
    edit: ['.....##', '....###', '...###.', '..###..', '.###...', '###....', '##.....']
  };
  function pxSvg(name, s) {
    const g = ICONS[name]; if (!g) return ''; const w = g[0].length, h = g.length; let r = '';
    g.forEach((row, y) => { for (let x = 0; x < w; x++) if (row[x] === '#') r += '<rect x="' + x + '" y="' + y + '" width="1" height="1"/>'; });
    return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ' + w + ' ' + h + '" width="' + w * s + '" height="' + h * s + '" aria-hidden="true" focusable="false">' + r + '</svg>';
  }
  const ic = (n, s) => '<span data-px="' + n + '">' + pxSvg(n, s || 2) + '</span>';
  function hydrate(root) { $$('[data-px]', root).forEach((el) => { if (!el.firstElementChild) el.innerHTML = pxSvg(el.dataset.px, el.closest('.kb') ? 3 : 2); }); }

  /* ───────── API layer ───────── */
  async function api(method, path, body) {
    if (!connected) throw new Error('NOT_CONNECTED');
    const h = { Accept: 'application/json', 'X-ETB': '1' }; if (body !== undefined) h['Content-Type'] = 'application/json';
    let tok = ''; try { tok = sessionStorage.getItem('dw_stream_token') || ''; } catch (e) {}
    if (ST.AUTH === 'bearer' && tok) h.Authorization = 'Bearer ' + tok;
    const r = await fetch(API_BASE + path, { method, headers: h, credentials: ST.AUTH === 'cookie' ? 'include' : 'omit', body: body === undefined ? undefined : JSON.stringify(body), cache: 'no-store' });
    if (r.status === 401 && typeof window.dwOpenLogin === 'function') { try { window.dwOpenLogin(); } catch (e) {} }
    if (!r.ok) throw new Error('HTTP ' + r.status);
    if (r.status === 204) return null;
    const ct = r.headers.get('content-type') || ''; return ct.includes('json') ? r.json() : null;
  }

  /* ───────── state (local drafts) ───────── */
  const DAYS = ['MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT', 'SUN'], DL = ['M', 'T', 'W', 'T', 'F', 'S', 'S'];
  const TYPES = ['Music', 'Jingle', 'Promo', 'Station ID', 'Commercial', 'Skit', 'Interview', 'SFX', 'News'];
  const SEEDS = window.DW_SEEDS;
  const D = {};
  Object.keys(SEEDS).forEach((k) => { D[k] = LS.get(k, null) || SEEDS[k](); });
  const save = (k) => LS.set(k, D[k]);
  const OBJ_KEYS = ['settings', 'rules', 'liveCfg', 'boss', 'weekly'];
  let status = null, statusErr = '';

  /* ───────── tabs ───────── */
  /* Pages follow the Lowride control-room menu (STATION / SYSTEM). Each page shows one or more DW views. */
  const PAGES = { onair: ['studio', 'hosts'], library: ['libtop', 'library'], live: ['onair', 'live'], schedule: ['schedule'], videos: ['videos'], playblocks: ['clocks'], rules: ['rules'], events: ['events', 'promos'], group: ['crew'], manager: ['boss'], listeners: ['listeners'], health: ['health'], widgets: ['widgets'], settings: ['settings'] };
  const ALIAS = { studio: 'onair', hosts: 'onair', boss: 'manager', crew: 'group', clocks: 'playblocks', promos: 'events', golive: 'live' };
  let curPage = '';
  function showTab(t) {
    t = ALIAS[t] || t; if (!PAGES[t]) t = 'library';
    const views = PAGES[t].map((v) => 'v-' + v);
    $$('.view').forEach((v) => { v.hidden = !views.includes(v.id); });
    $$('#side button[data-tab]').forEach((b) => { if (b.dataset.tab === t) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current'); });
    document.body.classList.remove('nav-open'); const mb = $('#menuBtn'); if (mb) mb.setAttribute('aria-expanded', 'false'); const bd = $('#navBackdrop'); if (bd) bd.hidden = true;
    const changed = t !== curPage; curPage = t;
    if (history.replaceState) history.replaceState(null, '', '#' + t);
    onResize(); if (window.DWS) { PAGES[t].forEach((v) => DWS.emit('tab', v)); DWS.emit('page', t); if (changed) DWS.emit('page-changed', t); }
  }

  /* ───────── connection banner / badges ───────── */
  const isSim = () => !connected && !!(window.DWS && DWS.engine && DWS.engine.enabled());
  function renderConn() {
    const bar = $('#demoBar'), sim = isSim(); let html = '';
    if (!connected && sim) {
      bar.className = 'demo-bar sim'; html = '<b>DEMO MODE · DEMO ENGINE ON.</b> No station is connected (<b>stream/config.js</b> has no API_BASE). Everything that moves on this page is a <b>client-side simulation</b> made in your browser. Nothing is broadcasting and nothing here controls a real stream. <button type="button" class="linkbtn" id="engOffBtn">TURN DEMO ENGINE OFF</button>';
    } else if (!connected) {
      bar.className = 'demo-bar'; html = '<b>DEMO MODE · NOT CONNECTED · DEMO ENGINE OFF.</b> Nothing here controls any stream and no live data is shown. Edits are saved only in this browser as drafts. <button type="button" class="linkbtn" id="engOnBtn">TURN DEMO ENGINE ON</button>';
    } else if (status) { bar.className = 'demo-bar ok'; html = '<b>CONNECTED</b> to ' + esc(API_BASE) + '. Showing what the station reports.'; }
    else { bar.className = 'demo-bar'; html = '<b>' + (statusErr ? 'CONNECTION PROBLEM' : 'CONNECTING…') + '</b> ' + esc(API_BASE) + (statusErr ? ' — ' + esc(statusErr) : '') + '. Treat everything below as NOT CONNECTED.'; }
    if (bar._h !== html) { bar.innerHTML = html; bar._h = html; const eb = $('#engOffBtn') || $('#engOnBtn'); if (eb) eb.addEventListener('click', () => { DWS.engine.set(!DWS.engine.enabled()); }); }
    const ok = (connected && !!status) || (sim && !!status);
    $$('[data-badge]').forEach((b) => {
      if (b.classList.contains('nc')) { b.textContent = connected ? (ok ? 'CONNECTED' : 'NOT CONNECTED') : (sim ? 'SIMULATED' : 'NOT CONNECTED'); b.classList.toggle('ok', connected && ok); b.classList.toggle('simb', sim); }
      else b.textContent = connected ? 'DRAFT' : 'DEMO';
    });
    const on = ok && status.onAir === true;
    $('#airPill').classList.toggle('live', on && !sim); $('#airPill').classList.toggle('sim', on && sim); $('#airPill').classList.toggle('off', !(on));
    $('#airText').textContent = sim ? (on ? 'SIM ON AIR · DEMO' : 'SIM OFF AIR · DEMO') : on ? 'ON AIR' : (ok ? 'OFF AIR' : 'OFF AIR · DEMO');
    const sign = $('#sign'); sign.classList.toggle('live', on && !sim); sign.classList.toggle('sim', on && sim);
    $('#signText').textContent = sim ? (on ? 'SIM ON AIR' : 'SIM OFF AIR') : on ? 'ON AIR' : 'OFF AIR';
    $('#signSub').textContent = sim ? 'DEMO ENGINE · nothing is broadcasting' : ok ? (on ? 'The station reports it is on air.' : 'The station reports it is off air.') : 'DEMO · no station is running';
    const kv = (id, v) => { const e = $(id); e.textContent = v || '—'; e.classList.toggle('empty', !v); };
    kv('#kvSource', ok && status.source); kv('#kvMode', ok && status.mode); kv('#kvNext', ok && status.next && ((status.next.title || '') + (status.next.artist ? ' — ' + status.next.artist : '')));
    const H = status && status.health || {};
    const hv = (v) => (v && typeof v === 'object' ? v.s : v);
    const rows = [['STREAM (ICECAST)', hv(H.icecast) || hv(H.stream)], ['AUTODJ (LIQUIDSOAP)', hv(H.autodj)], ['CONTROL API', ok ? 'ok' : (connected && statusErr ? 'down' : null)], ['LIVE DJ INPUT', hv(H.live)]];
    $('#health').innerHTML = rows.map(([n, v]) => '<li class="' + (v === 'ok' ? 'ok' : v ? 'bad' : '') + '"><i class="led"></i><b>' + n + '</b><span>' + (v ? esc(String(v).toUpperCase()) + (sim ? ' · SIM' : '') : 'NOT CONNECTED') + '</span></li>').join('');
    $('#ctlNote').textContent = connected ? 'Commands are sent to the station API. If the station is unreachable they will show as FAILED in the log.' : sim ? 'DEMO ENGINE: buttons drive the simulation only. Nothing is sent anywhere and no real stream changes.' : 'Buttons don’t control anything yet — there is no station server. Each press is only written to the log below as NOT SENT.';
    $$('[data-publish]').forEach((b) => { b.title = connected ? 'Send this list to the station' : 'Not connected — nothing will be sent'; });
    $('#cMon').setAttribute('aria-disabled', ST.STREAM_URL ? 'false' : 'true');
    $('#lcdText').textContent = lcdInfo().title + '. ' + (sim ? 'Demo engine simulation.' : ok ? (on ? 'On air.' : 'Off air.') : 'Not connected.');
    if (window.DWS) DWS.emit('status', status);
  }
  async function pollStatus() {
    if (isSim()) { status = DWS.engine.status(); statusErr = ''; renderConn(); return; }
    if (!connected) { status = null; renderConn(); return; }
    try { const np = await api('GET', EP.status || '/nowplaying'); let up = null; try { up = await api('GET', EP.upcoming || '/air/upcoming'); } catch (e) { /* signed out: public now-playing only */ }
      status = window.DW_LRL.status(np, up); statusErr = ''; } catch (e) { status = null; statusErr = e.message; }
    renderConn();
  }

  /* ───────── commands ───────── */
  const cmdLog = LS.get('cmdlog', []);
  function logCmd(cmd, result, bad) { cmdLog.unshift({ t: Date.now(), cmd, result, bad: !!bad }); cmdLog.length = Math.min(cmdLog.length, 30); LS.set('cmdlog', cmdLog); renderLog(); }
  function renderLog() {
    const ol = $('#cmdLog');
    ol.innerHTML = cmdLog.length ? cmdLog.map((c) => '<li><b>' + new Date(c.t).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit', second: '2-digit' }) + '</b> ' + esc(c.cmd) + ' — ' + (c.bad ? '<i>' + esc(c.result) + '</i>' : esc(c.result)) + '</li>').join('') : '<li class="empty">No commands yet.</li>';
  }
  async function command(name, key, fallback, body) {
    if (isSim()) { const r = DWS.engine.command(key, body); logCmd(name, 'SIM: ' + r, false); toast('SIM · ' + name + ': ' + r); pollStatus(); return r; }
    if (!connected) { logCmd(name, 'NOT SENT (not connected)', true); toast(name + ': not connected — nothing was sent.'); return; }
    const rt = window.DW_LRL.cmd(key, body, status);
    if (rt.none) { logCmd(name, 'NOT SENT (' + rt.none + ')', true); toast(name + ': not sent — ' + rt.none + '.'); return; }
    try { await api(rt.method, rt.path, rt.body); logCmd(name, 'sent OK'); toast(name + ' sent.'); pollStatus(); return 'ok'; }
    catch (e) { logCmd(name, 'FAILED (' + e.message + ')', true); toast(name + ' failed: ' + e.message); }
  }
  async function publish(kind) {
    const data = kind === 'settings' ? D.settings : D[kind];
    if (isSim()) { const m = 'SIM: accepted by the demo engine only — nothing was sent to any station'; logCmd('PUBLISH ' + kind.toUpperCase(), m); toast(m); return; }
    if (!connected) { logCmd('PUBLISH ' + kind.toUpperCase(), 'NOT SENT (not connected)', true); toast('Not connected — ' + kind + ' was not sent. Your draft is saved in this browser.'); return; }
    const rt = window.DW_LRL.publish(kind, data);
    if (rt.none) { logCmd('PUBLISH ' + kind.toUpperCase(), 'NOT SENT (' + rt.none + ')', true); toast('Not sent — ' + rt.none + '.'); return; }
    try { await api(rt.method, rt.path, rt.body); logCmd('PUBLISH ' + kind.toUpperCase(), 'sent OK'); toast('Published ' + kind + '.'); }
    catch (e) { logCmd('PUBLISH ' + kind.toUpperCase(), 'FAILED (' + e.message + ')', true); toast('Publish failed: ' + e.message); }
  }
  async function syncFromStation() {
    if (!connected) return;
    for (const k of Object.keys(window.DW_LRL.SYNC)) {
      try { const sy = window.DW_LRL.SYNC[k], r = await api('GET', sy.path); const d = r == null ? null : sy.map(r, D[k]); if (d != null && (OBJ_KEYS.indexOf(k) >= 0 ? (d && typeof d === 'object' && !Array.isArray(d)) : Array.isArray(d))) { D[k] = d; save(k); } } catch (e) { /* keep local draft */ }
    }
    renderAll();
  }

  /* ───────── LCD ───────── */
  const lcdC = $('#lcd'), lcx = lcdC.getContext('2d'); const lcd = { W: 180, H: 72, bg: null, mq: null, scroll: 0 };
  const maskCache = new Map(), BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map((v) => (v + .5) / 16);
  function mask(text, color) {
    const key = color + '|' + text; let m = maskCache.get(key); if (m) return m;
    const c = document.createElement('canvas'), x = c.getContext('2d', { willReadFrequently: true }); x.font = DF();
    const w = Math.max(1, Math.ceil(x.measureText(text).width) + 1); c.width = w; c.height = 12; x.font = DF(); x.fillStyle = '#fff'; x.fillText(text, 0, 8);
    const id = x.getImageData(0, 0, w, 12), d = id.data, rgb = color.match(/\d+/g).map(Number);
    for (let i = 0; i < d.length; i += 4) { const on = d[i + 3] > 120; d[i] = rgb[0]; d[i + 1] = rgb[1]; d[i + 2] = rgb[2]; d[i + 3] = on ? 255 : 0; }
    x.putImageData(id, 0, 0); m = { c, w }; maskCache.set(key, m); return m;
  }
  const txt = (x, s, px, py, col) => { const m = mask(s, col || K('cy')); x.drawImage(m.c, Math.round(px), Math.round(py)); return m.w; };
  function makeBg(W, H) {
    const c = document.createElement('canvas'); c.width = W; c.height = H; const x = c.getContext('2d'), id = x.createImageData(W, H), d = id.data, c1 = [3, 30, 42], c2 = [2, 12, 20];
    for (let y = 0; y < H; y++) for (let xx = 0; xx < W; xx++) { const t = y / (H - 1) * 5, lo = Math.floor(t), q = (t - lo > BAYER[(y & 3) * 4 + (xx & 3)] ? lo + 1 : lo) / 5, i = (y * W + xx) * 4; for (let k = 0; k < 3; k++) d[i + k] = c1[k] + (c2[k] - c1[k]) * q; d[i + 3] = 255; }
    x.putImageData(id, 0, 0); return c;
  }
  const SEG = { 0: 'abcdef', 1: 'bc', 2: 'abdeg', 3: 'abcdg', 4: 'bcfg', 5: 'acdfg', 6: 'acdefg', 7: 'abc', 8: 'abcdefg', 9: 'abcdfg', '-': 'g' };
  function digit(x, ch, X, Y) {
    const w = 11, h = 21, t = 3, hf = (h - t) / 2;
    const s = { a: [X + 1, Y, w - 2, t], d: [X + 1, Y + h - t, w - 2, t], g: [X + 1, Y + hf, w - 2, t], f: [X, Y + 1, t, hf + t - 2], b: [X + w - t, Y + 1, t, hf + t - 2], e: [X, Y + hf + 1, t, hf + t - 2], c: [X + w - t, Y + hf + 1, t, hf + t - 2] }, on = SEG[ch] || '';
    for (const k in s) { const r = s[k], lit = on.indexOf(k) >= 0; x.fillStyle = lit ? K('mid') : K('cy', .08); x.fillRect(r[0], r[1], r[2], r[3]); if (lit) { x.fillStyle = K('hi'); if (r[2] > r[3]) x.fillRect(r[0], r[1], r[2], 1); else x.fillRect(r[0], r[1], 1, r[3]); } }
  }
  const logo = new Image(); logo.src = 'assets/kndrx-pixel-cyan.png';
  function lcdInfo() {
    const np = status && status.nowPlaying;
    if ((connected || isSim()) && status && np) return { title: ((np.title || 'Unknown') + (np.artist ? ' - ' + np.artist : '')), el: np.elapsed, on: status.onAir === true, ok: true, sim: isSim() };
    if (isSim()) return { title: 'DEMO ENGINE - PRESS START', el: null, on: false, ok: false, sim: true };
    return { title: connected ? (statusErr ? 'CONNECTION PROBLEM' : 'CONNECTING') : 'NOT CONNECTED', el: null, on: false, ok: false };
  }
  function drawLCD(now) {
    const { W, H } = lcd, x = lcx; x.imageSmoothingEnabled = false;
    if (!lcd.bg || lcd.bg.width !== W) lcd.bg = makeBg(W, H); x.drawImage(lcd.bg, 0, 0);
    const i = lcdInfo(), sec = i.el != null ? Math.floor(i.el) : null;
    let s4 = ['-', '-', '-', '-']; if (sec != null) { const m = Math.min(99, Math.floor(sec / 60)), ss = sec % 60; s4 = [Math.floor(m / 10), m % 10, Math.floor(ss / 10), ss % 10]; }
    digit(x, s4[0], 5, 4); digit(x, s4[1], 19, 4); x.fillStyle = K('hi'); x.fillRect(33, 10, 3, 3); x.fillRect(33, 17, 3, 3); digit(x, s4[2], 39, 4); digit(x, s4[3], 53, 4);
    txt(x, TH.text('stationName').toUpperCase().slice(0, 20), 71, 3, K('hi'));
    txt(x, i.sim ? 'DEMO ENGINE - SIM' : i.ok ? 'STATION REPORTS' : 'NO STATION LINKED', 71, 12, K('mid'));
    txt(x, i.on ? (i.sim ? 'SIM ON AIR' : 'ON AIR') : (i.sim ? 'SIM OFF AIR' : 'OFF AIR'), 71, 21, i.sim ? 'rgb(255,199,96)' : i.on ? 'rgb(255,110,110)' : K('ax'));
    x.fillStyle = 'rgba(0,0,0,.45)'; x.fillRect(3, 29, W - 6, 11); x.fillStyle = K('cy', .18); x.fillRect(3, 29, W - 6, 1); x.fillRect(3, 39, W - 6, 1);
    const line = i.title.toUpperCase() + (i.ok ? '' : '  ***  DEMO - NOTHING IS PLAYING  ***  ');
    if (!lcd.mq || lcd.mq.line !== line) lcd.mq = { line, m: mask(line, K('tx')) };
    x.save(); x.beginPath(); x.rect(5, 29, W - 10, 11); x.clip();
    if (lcd.mq.m.w <= W - 10) x.drawImage(lcd.mq.m.c, 5, 30); else { lcd.scroll = (lcd.scroll + 0.5) % lcd.mq.m.w; const o = Math.floor(lcd.scroll); x.drawImage(lcd.mq.m.c, 5 - o, 30); x.drawImage(lcd.mq.m.c, 5 - o + lcd.mq.m.w, 30); }
    x.restore();
    const ay = 45, ah = 26;
    if (logo.complete && logo.naturalWidth) { x.globalAlpha = 0.45; x.drawImage(logo, Math.round((W - logo.naturalWidth) / 2), ay + Math.round((ah - logo.naturalHeight) / 2) - 1); x.globalAlpha = 1; }
    x.fillStyle = K('cy', .12); for (let px = 4; px < W - 4; px += 4) x.fillRect(px, ay + ah - 1, 3, 1);
    if (!i.ok && (Math.floor(now / 700) % 2)) { const m = mask('NO SIGNAL', K('hi')); x.fillStyle = K('bg2', .75); x.fillRect(Math.round((W - m.w) / 2) - 3, ay + 7, m.w + 6, 11); x.drawImage(m.c, Math.round((W - m.w) / 2), ay + 8); }
  }
  function fit(canvas, wrap, h) {
    const cw = wrap.clientWidth || 300, sc = TH.scaleFor(cw), W = Math.max(60, Math.floor(cw / sc));
    if (canvas.width !== W || canvas.height !== h) { canvas.width = W; canvas.height = h; }
    canvas.style.width = W * sc + 'px'; canvas.style.height = h * sc + 'px'; const s = wrap.querySelector('.lcd-scan'); if (s) s.style.setProperty('--s', sc); return { W, sc };
  }
  function onResize() {
    if ($('#v-onair').hidden === false) { const a = fit(lcdC, $('#lcdWrap'), lcd.H); lcd.W = a.W; lcd.bg = null; }
    drawChart();
  }
  function frame(now) { if (!document.hidden && !$('#v-onair').hidden) drawLCD(now); requestAnimationFrame(frame); }

  /* ───────── schedule ───────── */
  let editShow = null, selDays = [0, 1, 2, 3, 4];
  const hostName = (id) => { const h = D.hosts.find((x) => x.id === id); return h ? h.name : ''; };
  const plName = (id) => { const p = D.playlists.find((x) => x.id === id); return p ? p.name : ''; };
  const COLORS = [K('cy'), '#7ab8ff', K('hi'), '#5ad6c4', '#8fa8ff', '#6fd0ff'];
  function intervals(sh) { const a = hhmm(sh.start), b = hhmm(sh.end); return b > a ? [[a, b, 0]] : [[a, 1440, 0], [0, b, 1]]; }
  function renderSchedule() {
    $('#schEx').hidden = !D.schedule.some((s) => s.ex);
    $('#week').innerHTML = DAYS.map((d, di) => {
      const segs = [];
      D.schedule.forEach((sh, si) => {
        sh.days.forEach((dd) => intervals(sh).forEach(([a, b, nx]) => { const day = (dd + nx) % 7; if (day === di) segs.push('<button type="button" class="seg" data-edit="' + sh.id + '" style="left:' + a / 14.4 + '%;width:' + Math.max(1, (b - a) / 14.4) + '%;background:' + COLORS[si % COLORS.length] + '" aria-label="' + esc(sh.name) + ' ' + d + ' ' + t12(a) + '–' + t12(b % 1440) + '"><span>' + esc(sh.name) + '</span></button>'); }));
      });
      return '<div class="row"><span class="dn">' + d + '</span><div class="bar">' + segs.join('') + '</div></div>';
    }).join('');
    // overlaps
    const warns = [];
    for (let di = 0; di < 7; di++) {
      const list = []; D.schedule.forEach((sh) => sh.days.forEach((dd) => intervals(sh).forEach(([a, b, nx]) => { if ((dd + nx) % 7 === di) list.push({ n: sh.name, a, b }); })));
      for (let i = 0; i < list.length; i++) for (let j = i + 1; j < list.length; j++) if (list[i].a < list[j].b && list[j].a < list[i].b && list[i].n !== list[j].n) warns.push(DAYS[di] + ': “' + list[i].n + '” overlaps “' + list[j].n + '”');
    }
    $('#schWarn').textContent = warns.length ? 'Overlap warning — ' + warns.slice(0, 3).join('; ') : (D.schedule.length ? 'No overlaps. Times are ' + (D.settings.tz || 'local') + '.' : '');
    $('#schList').innerHTML = D.schedule.length ? D.schedule.map((sh) => '<li><div class="t"><b>' + esc(sh.name) + '</b><span>' + sh.days.map((d) => DAYS[d]).join(' ') + ' · ' + t12(hhmm(sh.start)) + '–' + t12(hhmm(sh.end)) + (hostName(sh.host) ? ' · ' + esc(hostName(sh.host)) : '') + (plName(sh.list) ? ' · ' + esc(plName(sh.list)) : '') + (sh.ex ? ' <em>EXAMPLE</em>' : '') + '</span></div><div class="act"><button class="kb kb-sm" type="button" data-edit="' + sh.id + '" aria-label="Edit ' + esc(sh.name) + '">' + ic('edit') + '</button><button class="kb kb-sm" type="button" data-del="' + sh.id + '" aria-label="Delete ' + esc(sh.name) + '">' + ic('x') + '</button></div></li>').join('') : '<li class="empty">No shows yet. Add one with the form.</li>';
    fillSelects();
  }
  function fillSelects() {
    const hs = $('#sHost'), ls = $('#sList'), hv = hs.value, lv = ls.value;
    hs.innerHTML = '<option value="">— none —</option>' + D.hosts.map((h) => '<option value="' + h.id + '">' + esc(h.name) + '</option>').join('');
    ls.innerHTML = '<option value="">— none —</option>' + D.playlists.map((p) => '<option value="' + p.id + '">' + esc(p.name) + '</option>').join('');
    hs.value = hv; ls.value = lv;
  }
  function renderDays() {
    $('#sDays').innerHTML = DL.map((l, i) => '<button type="button" class="chip" data-day="' + i + '" aria-pressed="' + (selDays.includes(i) ? 'true' : 'false') + '" aria-label="' + DAYS[i] + '">' + l + '</button>').join('');
  }
  function resetShowForm() { editShow = null; $('#schForm').reset(); $('#sT10').checked = true; selDays = [0, 1, 2, 3, 4]; renderDays(); $('#schFormTitle').textContent = 'ADD SHOW'; $('#sSave').textContent = 'SAVE SHOW'; $('#sCancel').hidden = true; $('#sDelete').hidden = true; }
  function loadShow(id) {
    const sh = D.schedule.find((s) => s.id === id); if (!sh) return; editShow = id;
    $('#sName').value = sh.name; $('#sStart').value = sh.start; $('#sEnd').value = sh.end; selDays = sh.days.slice(); renderDays(); fillSelects(); $('#sHost').value = sh.host || ''; $('#sList').value = sh.list || ''; $('#sT10').checked = sh.t10 !== false; $('#sCut').checked = !!sh.cut;
    $('#schFormTitle').textContent = 'EDIT SHOW'; $('#sSave').textContent = 'UPDATE SHOW'; $('#sCancel').hidden = false; $('#sDelete').hidden = false; $('#sName').focus();
  }
  function wireSchedule() {
    $('#sDays').addEventListener('click', (e) => { const b = e.target.closest('[data-day]'); if (!b) return; const d = +b.dataset.day; selDays = selDays.includes(d) ? selDays.filter((x) => x !== d) : selDays.concat(d).sort(); renderDays(); });
    $('#schForm').addEventListener('submit', (e) => {
      e.preventDefault(); const name = $('#sName').value.trim(), st = $('#sStart').value, en = $('#sEnd').value;
      if (!name || !st || !en) return; if (!selDays.length) { toast('Pick at least one day.'); return; } if (st === en) { toast('Start and end can’t be the same time.'); return; }
      const rec = { id: editShow || uid(), name, days: selDays.slice(), start: st, end: en, host: $('#sHost').value, list: $('#sList').value, t10: $('#sT10').checked, cut: $('#sCut').checked, ex: false };
      const i = D.schedule.findIndex((s) => s.id === rec.id); if (i >= 0) D.schedule[i] = rec; else D.schedule.push(rec);
      save('schedule'); resetShowForm(); renderSchedule(); toast('Show saved to this browser (draft).');
    });
    $('#sCancel').addEventListener('click', resetShowForm);
    $('#sDelete').addEventListener('click', () => { if (editShow) { D.schedule = D.schedule.filter((s) => s.id !== editShow); save('schedule'); resetShowForm(); renderSchedule(); } });
    $('#v-schedule').addEventListener('click', (e) => {
      const ed = e.target.closest('[data-edit]'); if (ed) { loadShow(ed.dataset.edit); return; }
      const dl = e.target.closest('[data-del]'); if (dl) { D.schedule = D.schedule.filter((s) => s.id !== dl.dataset.del); save('schedule'); if (editShow === dl.dataset.del) resetShowForm(); renderSchedule(); }
    });
    $('#schClearEx').addEventListener('click', () => { D.schedule = D.schedule.filter((s) => !s.ex); save('schedule'); renderSchedule(); });
  }

  /* ───────── listeners (placeholder) ───────── */
  let listeners = null;
  function renderStats() {
    const L = listeners || {}, v = (x) => ((connected || isSim()) && listeners && x != null ? String(x) : '--');
    $('#stats').innerHTML = [['LISTENING NOW', v(L.now)], ['PEAK 24 H', v(L.peak24h)], ['COUNTRIES', v(L.countries)], ['TOTAL TODAY', v(L.today)]].map(([n, x]) => '<div class="stat"><b>' + esc(x) + '</b><small>' + n + '</small></div>').join('');
    $('#chartMsg').hidden = !!((connected || isSim()) && listeners && Array.isArray(L.history) && L.history.length);
    drawChart();
  }
  function drawChart() {
    const c = $('#chart'); if (!c || !c.offsetParent) return; const w = c.parentElement.clientWidth - 10, sc = TH.scaleFor(w), W = Math.max(60, Math.floor(w / sc)), H = 40;
    c.width = W; c.height = H; c.style.width = W * sc + 'px'; c.style.height = H * sc + 'px'; const x = c.getContext('2d'); x.fillStyle = K('bg2'); x.fillRect(0, 0, W, H);
    x.fillStyle = K('cy', .14); for (let gy = 8; gy < H; gy += 8) for (let gx = 0; gx < W; gx += 3) x.fillRect(gx, gy, 1, 1);
    const hist = (connected || isSim()) && listeners && listeners.history; if (!Array.isArray(hist) || !hist.length) return;
    const max = Math.max(1, ...hist.map((p) => p.n || 0)); x.fillStyle = K('cy');
    hist.forEach((p, i) => { const px = Math.floor(i / hist.length * W), h = Math.round((p.n || 0) / max * (H - 4)); x.fillRect(px, H - h - 1, Math.max(1, Math.floor(W / hist.length) - 1), h); });
  }
  let lrange = 'today';
  async function loadListeners() {
    if (isSim()) { listeners = DWS.engine.listeners(lrange); renderStats(); return; }
    if (!connected) { listeners = null; renderStats(); return; }
    try { listeners = window.DW_LRL.listeners(await api('GET', (EP.listeners || '/listeners') + '?hours=' + (window.DW_LRL.HOURS[lrange] || 24))); } catch (e) { listeners = null; } renderStats();
  }

  /* ───────── settings / connection ───────── */
  function renderSettings() {
    const s = D.settings;
    $('#stName').value = s.name || ''; $('#stTag').value = s.tag || ''; $('#stTz').value = s.tz || ''; $('#stBr').value = String(s.br || '128'); $('#stXf').value = s.xf; $('#stLufs').value = s.lufs; $('#stDuck').checked = !!s.duck; $('#stLive').checked = !!s.live;
    const rows = [['API_BASE', ST.API_BASE || 'not set'], ['STREAM_URL', ST.STREAM_URL || 'not set'], ['STREAM_AAC_URL', ST.STREAM_AAC_URL || 'not set'], ['STATUS_URL', ST.STATUS_URL || 'not set'], ['STATION_IS_LIVE', String(!!ST.STATION_IS_LIVE)], ['AUTH', ST.AUTH || 'cookie']];
    $('#conn').innerHTML = rows.map(([k, v]) => '<div><dt>' + k + '</dt><dd class="' + (/not set|false/.test(v) ? 'empty' : '') + '">' + esc(v) + '</dd></div>').join('');
  }
  function wireSettings() {
    $('#setForm').addEventListener('submit', (e) => { e.preventDefault(); Object.assign(D.settings, { name: $('#stName').value.trim(), tag: $('#stTag').value.trim(), tz: $('#stTz').value.trim(), br: $('#stBr').value, xf: +$('#stXf').value, lufs: +$('#stLufs').value, duck: $('#stDuck').checked, live: $('#stLive').checked }); save('settings'); toast('Settings draft saved in this browser.'); });
    $('#stExport').addEventListener('click', () => {
      const out = { exportedAt: new Date().toISOString(), note: 'DEMO DRAFT from the Drumwork station control page. Not live station data.', drafts: D };
      const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([JSON.stringify(out, null, 2)], { type: 'application/json' })); a.download = 'drumwork-station-draft.json'; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 2000);
    });
    let armed = 0; const rb = $('#stReset');
    rb.addEventListener('click', () => {
      if (!armed) { armed = 1; rb.textContent = 'TAP AGAIN TO CONFIRM'; setTimeout(() => { armed = 0; rb.textContent = 'RESET ALL DEMO DATA'; }, 4000); return; }
      Object.keys(D).concat(['cmdlog', 'engine', 'engstate']).forEach((k) => LS.del(k)); location.reload();
    });
    const tok = $('#tok'); try { tok.value = sessionStorage.getItem('dw_stream_token') || ''; } catch (e) {} tok.addEventListener('input', () => { try { sessionStorage.setItem('dw_stream_token', tok.value); } catch (e) {} });
    $('#connTest').addEventListener('click', async () => {
      const m = $('#connMsg');
      if (!connected) { m.textContent = 'NOT CONNECTED — API_BASE is empty in stream/config.js, so there is nothing to test.'; return; }
      m.textContent = 'Testing ' + API_BASE + (EP.health || '/health') + ' …';
      try { await api('GET', EP.health || '/health'); m.textContent = 'OK — the station API answered.'; pollStatus(); } catch (e) { m.textContent = 'FAILED — ' + e.message + '. Check API_BASE, CORS and login.'; }
    });
  }

  /* ───────── monitor ───────── */
  function wireMonitor() {
    const b = $('#cMon'), a = $('#monitor');
    b.addEventListener('click', async () => {
      if (!ST.STREAM_URL) { toast('Monitor needs STREAM_URL in stream/config.js (not set).'); return; }
      if (!a.paused) { a.pause(); a.removeAttribute('src'); a.load(); b.setAttribute('aria-pressed', 'false'); return; }
      a.src = ST.STREAM_URL; try { await a.play(); b.setAttribute('aria-pressed', 'true'); } catch (e) { toast('Could not play the stream: ' + e.message); }
    });
  }

  /* shared namespace for the extra modules (engine.js, pro-*.js) */
  const hooks = {};
  window.DWS = {
    ST, EP, API_BASE, connected, $, $$, esc, clamp, uid, LS, toast, api, D, save, DAYS, DL, TYPES, fmtLen, parseLen, hhmm, t12, ic, hydrate, logCmd, renderLog,
    command, publish, showTab, pollStatus, isSim, loadListeners, modules: [], ready: false,
    get status() { return status; }, get statusErr() { return statusErr; },
    setRange(r) { lrange = r; loadListeners(); }, get range() { return lrange; },
    on(ev, f) { (hooks[ev] = hooks[ev] || []).push(f); }, emit(ev, a) { (hooks[ev] || []).forEach((f) => { try { f(a); } catch (e) { console.error(e); } }); },
    renderConn, renderSchedule, renderAll, fillSelects, K
  };
  function renderAll() { renderConn(); renderSchedule(); renderStats(); renderSettings(); renderLog(); }
  function init() {
    hydrate(document); renderDays(); wireSchedule(); wireSettings(); wireMonitor();
    $$('#side button').forEach((b) => b.addEventListener('click', () => showTab(b.dataset.tab)));
    $('#cStart').addEventListener('click', () => command('START', 'start', '/kill'));
    $('#cStop').addEventListener('click', () => command('STOP', 'stop', '/kill'));
    $('#cSkip').addEventListener('click', () => command('SKIP', 'skip', '/skip'));
    $$('[data-publish]').forEach((b) => b.addEventListener('click', () => publish(b.dataset.publish)));
    DWS.ready = true; (DWS.modules || []).forEach((f) => { try { f(); } catch (e) { console.error(e); } });
    renderAll(); showTab((location.hash || '#library').slice(1));
    window.addEventListener('hashchange', () => showTab((location.hash || '#library').slice(1)));
    window.addEventListener('resize', onResize);
    const go = () => { onResize(); requestAnimationFrame(frame); };
    (document.fonts && document.fonts.load ? document.fonts.load('8px Silkscreen').catch(() => {}) : Promise.resolve()).then(go);
    if (connected) { pollStatus(); syncFromStation(); loadListeners(); setInterval(pollStatus, 10000); }
    else { pollStatus(); loadListeners(); }
    window.addEventListener('dw-theme', () => { maskCache.clear(); lcd.bg = null; lcd.mq = null; drawChart(); });
    window.__dwStream = { D, get status() { return status; } };
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
