/* Drumwork Radio — Station Control page. DEMO until stream/config.js has an API_BASE.
   Everything shown is either (a) a clearly-labelled local draft saved in this browser, or
   (b) data returned by the station API once connected. Nothing is simulated as live. */
(function () {
  'use strict';
  const ST = window.DW_STATION || {};
  const EP = Object.assign({}, ST.ENDPOINTS || {});
  const API_BASE = (ST.API_BASE || '').replace(/\/+$/, '');
  const connected = !!API_BASE;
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
    const h = { Accept: 'application/json' }; if (body !== undefined) h['Content-Type'] = 'application/json';
    let tok = ''; try { tok = sessionStorage.getItem('dw_stream_token') || ''; } catch (e) {}
    if (ST.AUTH === 'bearer' && tok) h.Authorization = 'Bearer ' + tok;
    const r = await fetch(API_BASE + path, { method, headers: h, credentials: ST.AUTH === 'cookie' ? 'include' : 'omit', body: body === undefined ? undefined : JSON.stringify(body), cache: 'no-store' });
    if (!r.ok) throw new Error('HTTP ' + r.status);
    if (r.status === 204) return null;
    const ct = r.headers.get('content-type') || ''; return ct.includes('json') ? r.json() : null;
  }

  /* ───────── state (local drafts) ───────── */
  const DAYS = ['MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT', 'SUN'], DL = ['M', 'T', 'W', 'T', 'F', 'S', 'S'];
  const TYPES = ['Music', 'Jingle', 'Promo', 'Station ID', 'Commercial', 'Interview', 'SFX', 'News'];
  const seed = {
    schedule: () => [
      { id: uid(), name: 'Boom Bap Breakfast', days: [0, 1, 2, 3, 4], start: '06:00', end: '10:00', host: '', list: 'pl1', ex: true },
      { id: uid(), name: 'Basement Tapes', days: [0, 1, 2, 3, 4], start: '10:00', end: '14:00', host: '', list: 'pl1', ex: true },
      { id: uid(), name: 'Drumwork Cypher', days: [4, 5], start: '19:00', end: '22:00', host: '', list: 'pl1', ex: true },
      { id: uid(), name: 'Late Night Loops', days: [0, 1, 2, 3, 4, 5, 6], start: '22:00', end: '06:00', host: '', list: 'pl1', ex: true }
    ],
    library: () => [
      { id: 'l1', title: 'Owner Track 01', artist: 'Drumwork', type: 'Music', len: 259, on: true },
      { id: 'l2', title: 'Owner Track 02', artist: 'Drumwork', type: 'Music', len: 189, on: true },
      { id: 'l3', title: 'Drumwork Track 1', artist: 'Drumwork', type: 'Music', len: 215, on: true },
      { id: 'l4', title: 'Drumwork Track 2', artist: 'Drumwork', type: 'Music', len: 101, on: true }
    ],
    playlists: () => [{ id: 'pl1', name: 'Main rotation (demo)', items: ['l1', 'l2', 'l3', 'l4'] }],
    hosts: () => [],
    promos: () => [
      { id: uid(), name: 'Station ID (sample)', kind: 'Station ID', sponsor: '', every: 4, len: 8, on: true, ex: true },
      { id: uid(), name: 'Sponsor spot (sample)', kind: 'Ad', sponsor: 'Your sponsor here', every: 8, len: 30, on: false, ex: true }
    ],
    settings: () => ({ name: 'Drumwork Radio', tag: 'Underground hip hop internet radio', tz: ST.TIMEZONE || 'America/Chicago', br: '128', xf: 3, lufs: -14, duck: true, live: true })
  };
  const D = {};
  ['schedule', 'library', 'playlists', 'hosts', 'promos', 'settings'].forEach((k) => { D[k] = LS.get(k, null) || seed[k](); });
  const save = (k) => LS.set(k, D[k]);
  let curPl = (D.playlists[0] || {}).id;
  let status = null, statusErr = '';

  /* ───────── tabs ───────── */
  function showTab(t) {
    if (!$('#v-' + t)) t = 'onair';
    $$('.view').forEach((v) => { v.hidden = v.id !== 'v-' + t; });
    $$('#side button').forEach((b) => { if (b.dataset.tab === t) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current'); });
    if (history.replaceState) history.replaceState(null, '', '#' + t);
    onResize();
  }

  /* ───────── connection banner / badges ───────── */
  function renderConn() {
    const bar = $('#demoBar');
    if (!connected) {
      bar.className = 'demo-bar'; bar.innerHTML = '<b>DEMO MODE · NOT CONNECTED.</b> This page is not linked to a station yet (<b>stream/config.js</b> has no API_BASE). Nothing here controls any stream. Edits are saved only in this browser as drafts.';
    } else if (status) { bar.className = 'demo-bar ok'; bar.innerHTML = '<b>CONNECTED</b> to ' + esc(API_BASE) + '. Showing what the station reports.'; }
    else { bar.className = 'demo-bar'; bar.innerHTML = '<b>' + (statusErr ? 'CONNECTION PROBLEM' : 'CONNECTING…') + '</b> ' + esc(API_BASE) + (statusErr ? ' — ' + esc(statusErr) : '') + '. Treat everything below as NOT CONNECTED.'; }
    const ok = connected && !!status;
    $$('[data-badge]').forEach((b) => {
      if (b.classList.contains('nc')) { b.textContent = ok ? 'CONNECTED' : 'NOT CONNECTED'; b.classList.toggle('ok', ok); }
      else b.textContent = connected ? 'DRAFT' : 'DEMO';
    });
    const on = ok && status.onAir === true;
    $('#airPill').classList.toggle('live', on); $('#airText').textContent = on ? 'ON AIR' : (ok ? 'OFF AIR' : 'OFF AIR · DEMO');
    const sign = $('#sign'); sign.classList.toggle('live', on);
    $('#signText').textContent = on ? 'ON AIR' : 'OFF AIR';
    $('#signSub').textContent = ok ? (on ? 'The station reports it is on air.' : 'The station reports it is off air.') : 'DEMO · no station is running';
    const kv = (id, v) => { const e = $(id); e.textContent = v || '—'; e.classList.toggle('empty', !v); };
    kv('#kvSource', ok && status.source); kv('#kvMode', ok && status.mode); kv('#kvNext', ok && status.next && ((status.next.title || '') + (status.next.artist ? ' — ' + status.next.artist : '')));
    const H = status && status.health || {};
    const rows = [['STREAM (ICECAST)', H.icecast || H.stream], ['AUTODJ (LIQUIDSOAP)', H.autodj], ['CONTROL API', ok ? 'ok' : (connected && statusErr ? 'down' : null)], ['LIVE DJ INPUT', H.live]];
    $('#health').innerHTML = rows.map(([n, v]) => '<li class="' + (v === 'ok' ? 'ok' : v ? 'bad' : '') + '"><i class="led"></i><b>' + n + '</b><span>' + (v ? esc(String(v).toUpperCase()) : 'NOT CONNECTED') + '</span></li>').join('');
    $('#ctlNote').textContent = connected ? 'Commands are sent to the station API. If the station is unreachable they will show as FAILED in the log.' : 'Buttons don’t control anything yet — there is no station server. Each press is only written to the log below as NOT SENT.';
    $$('[data-publish]').forEach((b) => { b.title = connected ? 'Send this list to the station' : 'Not connected — nothing will be sent'; });
    $('#cMon').setAttribute('aria-disabled', ST.STREAM_URL ? 'false' : 'true');
    $('#lcdText').textContent = lcdInfo().title + '. ' + (ok ? (on ? 'On air.' : 'Off air.') : 'Not connected.');
  }
  async function pollStatus() {
    if (!connected) return;
    try { status = await api('GET', EP.status || '/status'); statusErr = ''; } catch (e) { status = null; statusErr = e.message; }
    renderConn();
  }

  /* ───────── commands ───────── */
  const cmdLog = LS.get('cmdlog', []);
  function logCmd(cmd, result, bad) { cmdLog.unshift({ t: Date.now(), cmd, result, bad: !!bad }); cmdLog.length = Math.min(cmdLog.length, 30); LS.set('cmdlog', cmdLog); renderLog(); }
  function renderLog() {
    const ol = $('#cmdLog');
    ol.innerHTML = cmdLog.length ? cmdLog.map((c) => '<li><b>' + new Date(c.t).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit', second: '2-digit' }) + '</b> ' + esc(c.cmd) + ' — ' + (c.bad ? '<i>' + esc(c.result) + '</i>' : esc(c.result)) + '</li>').join('') : '<li class="empty">No commands yet.</li>';
  }
  async function command(name, key, fallback) {
    if (!connected) { logCmd(name, 'NOT SENT (not connected)', true); toast(name + ': not connected — nothing was sent.'); return; }
    try { await api('POST', EP[key] || fallback); logCmd(name, 'sent OK'); toast(name + ' sent.'); pollStatus(); }
    catch (e) { logCmd(name, 'FAILED (' + e.message + ')', true); toast(name + ' failed: ' + e.message); }
  }
  async function publish(kind) {
    const data = kind === 'settings' ? D.settings : D[kind];
    if (!connected) { logCmd('PUBLISH ' + kind.toUpperCase(), 'NOT SENT (not connected)', true); toast('Not connected — ' + kind + ' was not sent. Your draft is saved in this browser.'); return; }
    try { await api('PUT', EP[kind] || '/' + kind, data); logCmd('PUBLISH ' + kind.toUpperCase(), 'sent OK'); toast('Published ' + kind + '.'); }
    catch (e) { logCmd('PUBLISH ' + kind.toUpperCase(), 'FAILED (' + e.message + ')', true); toast('Publish failed: ' + e.message); }
  }
  async function syncFromStation() {
    if (!connected) return;
    for (const k of ['schedule', 'library', 'playlists', 'hosts', 'promos', 'settings']) {
      try { const d = await api('GET', EP[k] || '/' + k); if (d != null && (k === 'settings' ? typeof d === 'object' : Array.isArray(d))) { D[k] = d; save(k); } } catch (e) { /* keep local draft */ }
    }
    renderAll();
  }

  /* ───────── LCD ───────── */
  const lcdC = $('#lcd'), lcx = lcdC.getContext('2d'); const lcd = { W: 180, H: 72, bg: null, mq: null, scroll: 0 };
  const maskCache = new Map(), BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map((v) => (v + .5) / 16);
  function mask(text, color) {
    const key = color + '|' + text; let m = maskCache.get(key); if (m) return m;
    const c = document.createElement('canvas'), x = c.getContext('2d', { willReadFrequently: true }); x.font = '8px Silkscreen';
    const w = Math.max(1, Math.ceil(x.measureText(text).width) + 1); c.width = w; c.height = 12; x.font = '8px Silkscreen'; x.fillStyle = '#fff'; x.fillText(text, 0, 8);
    const id = x.getImageData(0, 0, w, 12), d = id.data, rgb = color.match(/\d+/g).map(Number);
    for (let i = 0; i < d.length; i += 4) { const on = d[i + 3] > 120; d[i] = rgb[0]; d[i + 1] = rgb[1]; d[i + 2] = rgb[2]; d[i + 3] = on ? 255 : 0; }
    x.putImageData(id, 0, 0); m = { c, w }; maskCache.set(key, m); return m;
  }
  const txt = (x, s, px, py, col) => { const m = mask(s, col || 'rgb(53,224,255)'); x.drawImage(m.c, Math.round(px), Math.round(py)); return m.w; };
  function makeBg(W, H) {
    const c = document.createElement('canvas'); c.width = W; c.height = H; const x = c.getContext('2d'), id = x.createImageData(W, H), d = id.data, c1 = [3, 30, 42], c2 = [2, 12, 20];
    for (let y = 0; y < H; y++) for (let xx = 0; xx < W; xx++) { const t = y / (H - 1) * 5, lo = Math.floor(t), q = (t - lo > BAYER[(y & 3) * 4 + (xx & 3)] ? lo + 1 : lo) / 5, i = (y * W + xx) * 4; for (let k = 0; k < 3; k++) d[i + k] = c1[k] + (c2[k] - c1[k]) * q; d[i + 3] = 255; }
    x.putImageData(id, 0, 0); return c;
  }
  const SEG = { 0: 'abcdef', 1: 'bc', 2: 'abdeg', 3: 'abcdg', 4: 'bcfg', 5: 'acdfg', 6: 'acdefg', 7: 'abc', 8: 'abcdefg', 9: 'abcdfg', '-': 'g' };
  function digit(x, ch, X, Y) {
    const w = 11, h = 21, t = 3, hf = (h - t) / 2;
    const s = { a: [X + 1, Y, w - 2, t], d: [X + 1, Y + h - t, w - 2, t], g: [X + 1, Y + hf, w - 2, t], f: [X, Y + 1, t, hf + t - 2], b: [X + w - t, Y + 1, t, hf + t - 2], e: [X, Y + hf + 1, t, hf + t - 2], c: [X + w - t, Y + hf + 1, t, hf + t - 2] }, on = SEG[ch] || '';
    for (const k in s) { const r = s[k], lit = on.indexOf(k) >= 0; x.fillStyle = lit ? '#1fb6d8' : 'rgba(53,224,255,.08)'; x.fillRect(r[0], r[1], r[2], r[3]); if (lit) { x.fillStyle = '#9ff6ff'; if (r[2] > r[3]) x.fillRect(r[0], r[1], r[2], 1); else x.fillRect(r[0], r[1], 1, r[3]); } }
  }
  const logo = new Image(); logo.src = 'assets/kndrx-pixel-cyan.png';
  function lcdInfo() {
    const np = status && status.nowPlaying;
    if (connected && status && np) return { title: ((np.title || 'Unknown') + (np.artist ? ' - ' + np.artist : '')), el: np.elapsed, on: status.onAir === true, ok: true };
    return { title: connected ? (statusErr ? 'CONNECTION PROBLEM' : 'CONNECTING') : 'NOT CONNECTED', el: null, on: false, ok: false };
  }
  function drawLCD(now) {
    const { W, H } = lcd, x = lcx; x.imageSmoothingEnabled = false;
    if (!lcd.bg || lcd.bg.width !== W) lcd.bg = makeBg(W, H); x.drawImage(lcd.bg, 0, 0);
    const i = lcdInfo(), sec = i.el != null ? Math.floor(i.el) : null;
    let s4 = ['-', '-', '-', '-']; if (sec != null) { const m = Math.min(99, Math.floor(sec / 60)), ss = sec % 60; s4 = [Math.floor(m / 10), m % 10, Math.floor(ss / 10), ss % 10]; }
    digit(x, s4[0], 5, 4); digit(x, s4[1], 19, 4); x.fillStyle = '#9ff6ff'; x.fillRect(33, 10, 3, 3); x.fillRect(33, 17, 3, 3); digit(x, s4[2], 39, 4); digit(x, s4[3], 53, 4);
    txt(x, 'DRUMWORK RADIO', 71, 3, 'rgb(159,246,255)');
    txt(x, i.ok ? 'STATION REPORTS' : 'NO STATION LINKED', 71, 12, 'rgb(31,182,216)');
    txt(x, i.on ? 'ON AIR' : 'OFF AIR', 71, 21, i.on ? 'rgb(255,110,110)' : 'rgb(80,140,170)');
    x.fillStyle = 'rgba(0,0,0,.45)'; x.fillRect(3, 29, W - 6, 11); x.fillStyle = 'rgba(53,224,255,.18)'; x.fillRect(3, 29, W - 6, 1); x.fillRect(3, 39, W - 6, 1);
    const line = i.title.toUpperCase() + (i.ok ? '' : '  ***  DEMO - NOTHING IS PLAYING  ***  ');
    if (!lcd.mq || lcd.mq.line !== line) lcd.mq = { line, m: mask(line, 'rgb(191,248,255)') };
    x.save(); x.beginPath(); x.rect(5, 29, W - 10, 11); x.clip();
    if (lcd.mq.m.w <= W - 10) x.drawImage(lcd.mq.m.c, 5, 30); else { lcd.scroll = (lcd.scroll + 0.5) % lcd.mq.m.w; const o = Math.floor(lcd.scroll); x.drawImage(lcd.mq.m.c, 5 - o, 30); x.drawImage(lcd.mq.m.c, 5 - o + lcd.mq.m.w, 30); }
    x.restore();
    const ay = 45, ah = 26;
    if (logo.complete && logo.naturalWidth) { x.globalAlpha = 0.45; x.drawImage(logo, Math.round((W - logo.naturalWidth) / 2), ay + Math.round((ah - logo.naturalHeight) / 2) - 1); x.globalAlpha = 1; }
    x.fillStyle = 'rgba(53,224,255,.12)'; for (let px = 4; px < W - 4; px += 4) x.fillRect(px, ay + ah - 1, 3, 1);
    if (!i.ok && (Math.floor(now / 700) % 2)) { const m = mask('NO SIGNAL', 'rgb(159,246,255)'); x.fillStyle = 'rgba(2,12,20,.75)'; x.fillRect(Math.round((W - m.w) / 2) - 3, ay + 7, m.w + 6, 11); x.drawImage(m.c, Math.round((W - m.w) / 2), ay + 8); }
  }
  function fit(canvas, wrap, h) {
    const cw = wrap.clientWidth || 300, sc = cw >= 500 ? 3 : 2, W = Math.max(60, Math.floor(cw / sc));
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
  const COLORS = ['#35e0ff', '#7ab8ff', '#9ff6ff', '#5ad6c4', '#8fa8ff', '#6fd0ff'];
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
  function resetShowForm() { editShow = null; $('#schForm').reset(); selDays = [0, 1, 2, 3, 4]; renderDays(); $('#schFormTitle').textContent = 'ADD SHOW'; $('#sSave').textContent = 'SAVE SHOW'; $('#sCancel').hidden = true; $('#sDelete').hidden = true; }
  function loadShow(id) {
    const sh = D.schedule.find((s) => s.id === id); if (!sh) return; editShow = id;
    $('#sName').value = sh.name; $('#sStart').value = sh.start; $('#sEnd').value = sh.end; selDays = sh.days.slice(); renderDays(); fillSelects(); $('#sHost').value = sh.host || ''; $('#sList').value = sh.list || '';
    $('#schFormTitle').textContent = 'EDIT SHOW'; $('#sSave').textContent = 'UPDATE SHOW'; $('#sCancel').hidden = false; $('#sDelete').hidden = false; $('#sName').focus();
  }
  function wireSchedule() {
    $('#sDays').addEventListener('click', (e) => { const b = e.target.closest('[data-day]'); if (!b) return; const d = +b.dataset.day; selDays = selDays.includes(d) ? selDays.filter((x) => x !== d) : selDays.concat(d).sort(); renderDays(); });
    $('#schForm').addEventListener('submit', (e) => {
      e.preventDefault(); const name = $('#sName').value.trim(), st = $('#sStart').value, en = $('#sEnd').value;
      if (!name || !st || !en) return; if (!selDays.length) { toast('Pick at least one day.'); return; } if (st === en) { toast('Start and end can’t be the same time.'); return; }
      const rec = { id: editShow || uid(), name, days: selDays.slice(), start: st, end: en, host: $('#sHost').value, list: $('#sList').value, ex: false };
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

  /* ───────── library + playlists ───────── */
  function renderLibrary() {
    $('#libList').innerHTML = D.library.length ? D.library.map((it) => '<li class="' + (it.on ? '' : 'off') + '"><div class="t"><b>' + esc(it.title) + '</b><span>' + esc(it.artist || '—') + ' · ' + esc(it.type) + ' · ' + (it.len ? fmtLen(it.len) : '--:--') + '</span></div><div class="act"><button class="chip" type="button" data-ltog="' + it.id + '" aria-pressed="' + (it.on ? 'true' : 'false') + '">' + (it.on ? 'ON' : 'OFF') + '</button><button class="kb kb-sm" type="button" data-ldel="' + it.id + '" aria-label="Delete ' + esc(it.title) + '">' + ic('x') + '</button></div></li>').join('') : '<li class="empty">Library is empty.</li>';
    const sel = $('#plSel'); if (!D.playlists.find((p) => p.id === curPl)) curPl = (D.playlists[0] || {}).id;
    sel.innerHTML = D.playlists.length ? D.playlists.map((p) => '<option value="' + p.id + '"' + (p.id === curPl ? ' selected' : '') + '>' + esc(p.name) + '</option>').join('') : '<option value="">No playlists</option>';
    const pl = D.playlists.find((p) => p.id === curPl);
    $('#plItems').innerHTML = pl && pl.items.length ? pl.items.map((id, i) => { const it = D.library.find((x) => x.id === id); return '<li><div class="t"><b>' + (i + 1) + '. ' + esc(it ? it.title : '(removed item)') + '</b><span>' + (it ? esc(it.artist || '—') + ' · ' + esc(it.type) : '') + '</span></div><div class="act"><button class="kb kb-sm" type="button" data-pup="' + i + '" aria-label="Move up">' + ic('up') + '</button><button class="kb kb-sm" type="button" data-pdn="' + i + '" aria-label="Move down">' + ic('down') + '</button><button class="kb kb-sm" type="button" data-prm="' + i + '" aria-label="Remove">' + ic('x') + '</button></div></li>'; }).join('') : '<li class="empty">' + (pl ? 'This playlist is empty.' : 'Create a playlist.') + '</li>';
    $('#plAddSel').innerHTML = D.library.map((it) => '<option value="' + it.id + '">' + esc(it.title) + '</option>').join('');
    $('#plName').value = pl ? pl.name : '';
    fillSelects();
  }
  function wireLibrary() {
    $('#lType').innerHTML = TYPES.map((t) => '<option>' + t + '</option>').join('');
    $('#libForm').addEventListener('submit', (e) => { e.preventDefault(); const title = $('#lTitle').value.trim(); if (!title) return; D.library.push({ id: uid(), title, artist: $('#lArtist').value.trim(), type: $('#lType').value, len: parseLen($('#lLen').value), on: true }); save('library'); $('#libForm').reset(); renderLibrary(); toast('Added to the library draft (no audio file — needs the station server).'); });
    $('#libList').addEventListener('click', (e) => {
      const t = e.target.closest('[data-ltog]'); if (t) { const it = D.library.find((x) => x.id === t.dataset.ltog); it.on = !it.on; save('library'); renderLibrary(); return; }
      const d = e.target.closest('[data-ldel]'); if (d) { D.library = D.library.filter((x) => x.id !== d.dataset.ldel); D.playlists.forEach((p) => { p.items = p.items.filter((i) => i !== d.dataset.ldel); }); save('library'); save('playlists'); renderLibrary(); }
    });
    $('#plSel').addEventListener('change', (e) => { curPl = e.target.value; renderLibrary(); });
    $('#plNew').addEventListener('click', () => { const cur = D.playlists.find((x) => x.id === curPl); let n = $('#plName').value.trim(); if (!n || (cur && n === cur.name)) n = 'Playlist ' + (D.playlists.length + 1); const p = { id: uid(), name: n, items: [] }; D.playlists.push(p); curPl = p.id; save('playlists'); renderLibrary(); });
    $('#plRename').addEventListener('click', () => { const p = D.playlists.find((x) => x.id === curPl); const n = $('#plName').value.trim(); if (p && n) { p.name = n; save('playlists'); renderLibrary(); } });
    $('#plDel').addEventListener('click', () => { if (!curPl) return; D.playlists = D.playlists.filter((p) => p.id !== curPl); save('playlists'); curPl = (D.playlists[0] || {}).id; renderLibrary(); renderSchedule(); });
    $('#plAdd').addEventListener('click', () => { const p = D.playlists.find((x) => x.id === curPl), id = $('#plAddSel').value; if (!p || !id) { toast('Make a playlist and pick an item first.'); return; } p.items.push(id); save('playlists'); renderLibrary(); });
    $('#plItems').addEventListener('click', (e) => {
      const p = D.playlists.find((x) => x.id === curPl); if (!p) return; const b = e.target.closest('button'); if (!b) return;
      const a = b.dataset; let i;
      if (a.pup != null) { i = +a.pup; if (i > 0) [p.items[i - 1], p.items[i]] = [p.items[i], p.items[i - 1]]; }
      else if (a.pdn != null) { i = +a.pdn; if (i < p.items.length - 1) [p.items[i + 1], p.items[i]] = [p.items[i], p.items[i + 1]]; }
      else if (a.prm != null) p.items.splice(+a.prm, 1); else return;
      save('playlists'); renderLibrary();
    });
  }

  /* ───────── hosts ───────── */
  let editHost = null;
  function renderHosts() {
    $('#hostList').innerHTML = D.hosts.length ? D.hosts.map((h) => '<li class="' + (h.on ? '' : 'off') + '"><div class="t"><b>' + esc(h.name) + '</b><span>' + esc(h.voice || 'no voice set') + (h.notes ? ' · ' + esc(h.notes.slice(0, 60)) : '') + '</span></div><div class="act"><button class="chip" type="button" data-htog="' + h.id + '" aria-pressed="' + (h.on ? 'true' : 'false') + '">' + (h.on ? 'ON' : 'OFF') + '</button><button class="kb kb-sm" type="button" data-hed="' + h.id + '" aria-label="Edit ' + esc(h.name) + '">' + ic('edit') + '</button><button class="kb kb-sm" type="button" data-hdel="' + h.id + '" aria-label="Delete ' + esc(h.name) + '">' + ic('x') + '</button></div></li>').join('') : '<li class="empty">No hosts yet. Add one with the form (draft only).</li>';
    fillSelects();
  }
  function resetHost() { editHost = null; $('#hostForm').reset(); $('#hOn').checked = true; $('#hostFormTitle').textContent = 'ADD HOST'; $('#hCancel').hidden = true; }
  function wireHosts() {
    $('#hostForm').addEventListener('submit', (e) => { e.preventDefault(); const name = $('#hName').value.trim(); if (!name) return; const rec = { id: editHost || uid(), name, voice: $('#hVoice').value.trim(), notes: $('#hNotes').value.trim(), on: $('#hOn').checked }; const i = D.hosts.findIndex((h) => h.id === rec.id); if (i >= 0) D.hosts[i] = rec; else D.hosts.push(rec); save('hosts'); resetHost(); renderHosts(); toast('Host saved (draft).'); });
    $('#hCancel').addEventListener('click', resetHost);
    $('#hostList').addEventListener('click', (e) => {
      const t = e.target.closest('[data-htog]'); if (t) { const h = D.hosts.find((x) => x.id === t.dataset.htog); h.on = !h.on; save('hosts'); renderHosts(); return; }
      const d = e.target.closest('[data-hdel]'); if (d) { D.hosts = D.hosts.filter((x) => x.id !== d.dataset.hdel); D.schedule.forEach((s) => { if (s.host === d.dataset.hdel) s.host = ''; }); save('hosts'); save('schedule'); renderHosts(); renderSchedule(); return; }
      const ed = e.target.closest('[data-hed]'); if (ed) { const h = D.hosts.find((x) => x.id === ed.dataset.hed); editHost = h.id; $('#hName').value = h.name; $('#hVoice').value = h.voice; $('#hNotes').value = h.notes; $('#hOn').checked = h.on; $('#hostFormTitle').textContent = 'EDIT HOST'; $('#hCancel').hidden = false; $('#hName').focus(); }
    });
  }

  /* ───────── promos ───────── */
  let editPromo = null;
  function renderPromos() {
    $('#proEx').hidden = !D.promos.some((p) => p.ex);
    $('#promoList').innerHTML = D.promos.length ? D.promos.map((p) => '<li class="' + (p.on ? '' : 'off') + '"><div class="t"><b>' + esc(p.name) + '</b><span>' + esc(p.kind) + (p.sponsor ? ' · ' + esc(p.sponsor) : '') + ' · every ' + p.every + ' tracks · ' + p.len + 's' + (p.ex ? ' <em>EXAMPLE</em>' : '') + '</span></div><div class="act"><button class="chip" type="button" data-ptog="' + p.id + '" aria-pressed="' + (p.on ? 'true' : 'false') + '">' + (p.on ? 'ON' : 'OFF') + '</button><button class="kb kb-sm" type="button" data-ped="' + p.id + '" aria-label="Edit ' + esc(p.name) + '">' + ic('edit') + '</button><button class="kb kb-sm" type="button" data-pdel="' + p.id + '" aria-label="Delete ' + esc(p.name) + '">' + ic('x') + '</button></div></li>').join('') : '<li class="empty">No spots yet.</li>';
  }
  function resetPromo() { editPromo = null; $('#promoForm').reset(); $('#pOn').checked = true; $('#pEvery').value = 6; $('#pLen').value = 30; $('#pCancel').hidden = true; }
  function wirePromos() {
    $('#promoForm').addEventListener('submit', (e) => { e.preventDefault(); const name = $('#pName').value.trim(); if (!name) return; const rec = { id: editPromo || uid(), name, kind: $('#pKind').value, sponsor: $('#pSponsor').value.trim(), every: clamp(+$('#pEvery').value || 6, 1, 50), len: clamp(+$('#pLen').value || 30, 1, 300), on: $('#pOn').checked, ex: false }; const i = D.promos.findIndex((p) => p.id === rec.id); if (i >= 0) D.promos[i] = rec; else D.promos.push(rec); save('promos'); resetPromo(); renderPromos(); toast('Spot saved (draft).'); });
    $('#pCancel').addEventListener('click', resetPromo);
    $('#proClearEx').addEventListener('click', () => { D.promos = D.promos.filter((p) => !p.ex); save('promos'); renderPromos(); });
    $('#promoList').addEventListener('click', (e) => {
      const t = e.target.closest('[data-ptog]'); if (t) { const p = D.promos.find((x) => x.id === t.dataset.ptog); p.on = !p.on; save('promos'); renderPromos(); return; }
      const d = e.target.closest('[data-pdel]'); if (d) { D.promos = D.promos.filter((x) => x.id !== d.dataset.pdel); save('promos'); renderPromos(); return; }
      const ed = e.target.closest('[data-ped]'); if (ed) { const p = D.promos.find((x) => x.id === ed.dataset.ped); editPromo = p.id; $('#pName').value = p.name; $('#pKind').value = p.kind; $('#pSponsor').value = p.sponsor; $('#pEvery').value = p.every; $('#pLen').value = p.len; $('#pOn').checked = p.on; $('#pCancel').hidden = false; $('#pName').focus(); }
    });
  }

  /* ───────── listeners (placeholder) ───────── */
  let listeners = null;
  function renderStats() {
    const L = listeners || {}, v = (x) => (connected && listeners && x != null ? String(x) : '--');
    $('#stats').innerHTML = [['LISTENING NOW', v(L.now)], ['PEAK 24 H', v(L.peak24h)], ['COUNTRIES', v(L.countries)], ['TOTAL TODAY', v(L.today)]].map(([n, x]) => '<div class="stat"><b>' + esc(x) + '</b><small>' + n + '</small></div>').join('');
    $('#chartMsg').hidden = !!(connected && listeners && Array.isArray(L.history) && L.history.length);
    drawChart();
  }
  function drawChart() {
    const c = $('#chart'); if (!c || !c.offsetParent) return; const w = c.parentElement.clientWidth - 10, sc = w >= 500 ? 3 : 2, W = Math.max(60, Math.floor(w / sc)), H = 40;
    c.width = W; c.height = H; c.style.width = W * sc + 'px'; c.style.height = H * sc + 'px'; const x = c.getContext('2d'); x.fillStyle = '#02121b'; x.fillRect(0, 0, W, H);
    x.fillStyle = 'rgba(53,224,255,.14)'; for (let gy = 8; gy < H; gy += 8) for (let gx = 0; gx < W; gx += 3) x.fillRect(gx, gy, 1, 1);
    const hist = connected && listeners && listeners.history; if (!Array.isArray(hist) || !hist.length) return;
    const max = Math.max(1, ...hist.map((p) => p.n || 0)); x.fillStyle = '#35e0ff';
    hist.forEach((p, i) => { const px = Math.floor(i / hist.length * W), h = Math.round((p.n || 0) / max * (H - 4)); x.fillRect(px, H - h - 1, Math.max(1, Math.floor(W / hist.length) - 1), h); });
  }
  async function loadListeners() { if (!connected) return; try { listeners = await api('GET', EP.listeners || '/listeners'); } catch (e) { listeners = null; } renderStats(); }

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
      const out = { exportedAt: new Date().toISOString(), note: 'DEMO DRAFT from the Drumwork station control page. Not live station data.', schedule: D.schedule, library: D.library, playlists: D.playlists, hosts: D.hosts, promos: D.promos, settings: D.settings };
      const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([JSON.stringify(out, null, 2)], { type: 'application/json' })); a.download = 'drumwork-station-draft.json'; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 2000);
    });
    let armed = 0; const rb = $('#stReset');
    rb.addEventListener('click', () => {
      if (!armed) { armed = 1; rb.textContent = 'TAP AGAIN TO CONFIRM'; setTimeout(() => { armed = 0; rb.textContent = 'RESET ALL DEMO DATA'; }, 4000); return; }
      ['schedule', 'library', 'playlists', 'hosts', 'promos', 'settings', 'cmdlog'].forEach((k) => LS.del(k)); location.reload();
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

  function renderAll() { renderConn(); renderSchedule(); renderLibrary(); renderHosts(); renderPromos(); renderStats(); renderSettings(); renderLog(); }
  function init() {
    hydrate(document); renderDays(); wireSchedule(); wireLibrary(); wireHosts(); wirePromos(); wireSettings(); wireMonitor();
    $$('#side button').forEach((b) => b.addEventListener('click', () => showTab(b.dataset.tab)));
    $('#cStart').addEventListener('click', () => command('START', 'start', '/control/start'));
    $('#cStop').addEventListener('click', () => command('STOP', 'stop', '/control/stop'));
    $('#cSkip').addEventListener('click', () => command('SKIP', 'skip', '/control/skip'));
    $$('[data-publish]').forEach((b) => b.addEventListener('click', () => publish(b.dataset.publish)));
    renderAll(); showTab((location.hash || '#onair').slice(1));
    window.addEventListener('hashchange', () => showTab((location.hash || '#onair').slice(1)));
    window.addEventListener('resize', onResize);
    const go = () => { onResize(); requestAnimationFrame(frame); };
    (document.fonts && document.fonts.load ? document.fonts.load('8px Silkscreen').catch(() => {}) : Promise.resolve()).then(go);
    if (connected) { pollStatus(); syncFromStation(); loadListeners(); setInterval(pollStatus, 10000); }
    window.__dwStream = { D, get status() { return status; } };
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
