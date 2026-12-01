/* Drum Work Radio — Lowride control-room screens that lived in its app.js, ported:
   1) LIBRARY: on-air card (ON AIR / now playing + time left / SKIP TRACK · GO LIVE · UP NEXT), search,
      ALL / 7 DAYS / 30 DAYS / HOST ONE · TWO / LIBRARY filters, UPLOAD (resumable chunked uploads),
      track table with select boxes, art, title/artist and queue buttons.
   2) LISTENERS: live world map, audience counters, regions, top countries / cities, session length.
   Connected (API_BASE set): uses the station routes /api/library, /api/queue, /api/uploads, /api/listeners/geo.
   Demo (no API_BASE): reads and writes the DW drafts and the demo engine. Labeled DEMO, small numbers. */
(function () {
  'use strict';
  const $ = (s, r) => (r || document).querySelector(s), $$ = (s, r) => [...(r || document).querySelectorAll(s)];
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const fmt = (s) => { s = Math.max(0, Math.round(+s || 0)); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); };
  const fmtBytes = (n) => n >= 1048576 ? (n / 1048576).toFixed(1) + ' MB' : Math.max(1, Math.round(n / 1024)) + ' KB';
  const LR = () => window.DW_LR || { demo: true };
  const api = (p, o) => window.ETB_API(p, o);
  const post = (p, b, m) => api(p, { method: m || 'POST', body: JSON.stringify(b || {}) });
  const win = (title, body, extra) => '<article class="win ' + (extra || '') + '"><header class="titlebar"><img class="tb-logo" src="assets/kndrx-pixel-mini.png" alt="" width="78" height="21"><h2>' + title + '</h2><span class="tb-grip"></span><span class="badge nc" data-badge>NOT CONNECTED</span></header><div class="win-body">' + body + '</div></article>';
  let ST = null;

  /* ───────── LIBRARY: on-air card ───────── */
  function buildAir() {
    const v = $('#v-libtop'); if (!v || $('#libAirWrap')) return;
    v.innerHTML = '<div class="lr" id="p-library"><div class="lib-air-wrap" id="libAirWrap"><div class="lib-air" id="libAir" role="region" aria-label="Live controls">' +
      '<div class="lib-air-status lcd"><i class="led" id="libLiveLed"></i><div><div class="silk" id="libAirLbl">ON AIR</div><div class="digits" id="libAirSrc">AUTODJ</div></div></div>' +
      '<div class="lib-air-np lcd"><div class="silk">NOW PLAYING <span id="libRem"></span></div><div class="ttl" id="libNpT">—</div><div class="sub2" id="libNpA"></div></div>' +
      '<div class="lib-air-acts"><button type="button" class="cap" id="libSkip">⏭ SKIP TRACK</button><a class="cap red lit" href="#onair" id="libGoLive">● GO LIVE</a><button type="button" class="cap blue lit" id="libQToggle" aria-expanded="false" aria-controls="libQPanel">UP NEXT <span class="lib-qbadge" id="libQCount">0</span></button></div></div>' +
      '<div class="lib-qpanel lcd" id="libQPanel" role="region" aria-label="Up Next" hidden><div id="libQMimi" class="lib-qmimi" hidden></div><div class="lib-qlist" id="libQList"></div></div></div></div>';
    $('#libSkip').onclick = () => { if (window.DWS) DWS.command('SKIP', 'skip', '/skip'); };
    const btn = $('#libQToggle'), apply = (on) => { btn.setAttribute('aria-expanded', on ? 'true' : 'false'); $('#libQPanel').hidden = !on; };
    let on0 = false; try { on0 = localStorage.getItem('dw-libq') === '1'; } catch (e) {} apply(on0);
    btn.onclick = () => { const on = btn.getAttribute('aria-expanded') !== 'true'; try { localStorage.setItem('dw-libq', on ? '1' : '0'); } catch (e) {} apply(on); };
  }
  function paintAir(s) {
    ST = s; if (!$('#libAirWrap')) return;
    const sim = s && s.sim, on = s && s.onAir, src = !s ? 'OFF' : s.source === 'live' ? 'LIVE DJ' : s.source === 'safety' ? 'SAFETY LOOP' : 'AUTODJ';
    $('#libAirLbl').textContent = !s ? 'NOT CONNECTED' : on ? (sim ? 'SIM ON AIR · DEMO' : 'ON AIR') : (sim ? 'SIM OFF AIR · DEMO' : 'OFF AIR');
    $('#libAirSrc').textContent = on ? src : '—'; $('#libAirSrc').className = 'digits ' + (on ? 'glow-g' : 'glow-r');
    $('#libLiveLed').className = 'led' + (on ? ' on' : '');
    const n = s && s.nowPlaying;
    $('#libNpT').textContent = n ? n.title : '—'; $('#libNpA').textContent = n ? [n.artist, n.type].filter(Boolean).join(' · ') : (s ? '' : 'Turn the demo engine on (top bar) for a labeled simulation');
    $('#libRem').textContent = n && n.length ? '· −' + fmt(n.length - (n.elapsed || 0)) : '';
    const q = (s && s.queue) || [];
    $('#libQCount').textContent = q.length;
    $('#libQList').innerHTML = q.length ? q.slice(0, 12).map((r, i) => '<div class="upn-item' + (i ? '' : ' next') + '"><span class="upn-role">' + (i ? 'THEN' : 'NEXT') + '</span><div class="upn-body"><div class="ttl">' + esc(r.title) + '</div><div class="sub2">' + esc([r.artist, r.type, r.len ? fmt(r.len) : ''].filter(Boolean).join(' · ')) + '</div></div></div>').join('') : '<span class="sub2">Nothing queued.' + (s ? '' : ' (not connected)') + '</span>';
  }

  /* ───────── LIBRARY: search, filters, upload, table ───────── */
  let LIBF = { q: '', recent: null, hosts: false, library: false }, SEL = null, ROWS = [];
  function buildLib() {
    const host = $('#v-library'); if (!host || $('#lrLib')) return;
    host.insertAdjacentHTML('afterbegin', '<div class="lr" id="lrLib"><div class="ph lib-ph"><h1>LIBRARY</h1>' +
      '<input class="input search" id="q" placeholder="Search title, artist, album…" type="search" enterkeyhint="search" aria-label="Search the library">' +
      '<div class="seg" id="libDays"><button type="button" class="cap lit" data-v="all">ALL</button><button type="button" class="cap" data-v="7">7 DAYS</button><button type="button" class="cap" data-v="30">30 DAYS</button><button type="button" class="cap" data-v="hosts">HOST ONE / TWO</button><button type="button" class="cap" data-v="library">LIBRARY</button></div>' +
      '<label class="cap blue lit up-btn">⬆ UPLOAD<input type="file" id="up" multiple accept="audio/*,.mp3,.m4a,.aac,.wav,.flac,.ogg,.opus,.mp4" hidden></label></div>' +
      '<div class="up-status silk" id="upStatus" hidden></div><ul class="up-jobs" id="upJobs"></ul>' +
      '<div class="box plate libbox"><div class="lcd scroll"><table class="grid" id="tracks"></table></div>' +
      '<div class="lib-foot"><button class="cap green lit" id="qAdd" type="button">＋ QUEUE NEXT</button><button class="cap" id="qEnd" type="button">ADD TO END</button><span class="sp"></span><span class="silk" id="libCount"></span></div></div></div>');
    $('#q').oninput = (e) => { LIBF.q = e.target.value; clearTimeout(window._qt); window._qt = setTimeout(loadLib, 250); };
    $$('#libDays .cap').forEach((b) => b.onclick = () => { const v = b.dataset.v; LIBF.hosts = v === 'hosts'; LIBF.library = v === 'library'; LIBF.recent = (v === 'all' || v === 'hosts' || v === 'library') ? null : +v; loadLib(); });
    $('#qAdd').onclick = () => qadd(0); $('#qEnd').onclick = () => qadd(null);
    $('#up').onchange = onUpload;
    loadLib();
  }
  const isHostSeg = (x) => /skit|interview|host/i.test(x.type || '') || (x.tags || []).some((t) => /host|mimi|lola/.test(t));
  async function rows() {
    if (!LR().demo) { const qs = new URLSearchParams(); if (LIBF.hosts) qs.set('host_segments', '1'); if (LIBF.recent) qs.set('recent_days', LIBF.recent); if (LIBF.library) { qs.set('type', 'music'); qs.set('limit', '1000'); } if (LIBF.q) qs.set('q', LIBF.q); return api('/api/library?' + qs); }
    const D = (window.DWS && DWS.D) || {}, now = Date.now() / 1000, q = LIBF.q.toLowerCase();
    return (D.library || []).filter((x) => (!q || (x.title + ' ' + (x.artist || '')).toLowerCase().includes(q)) && (!LIBF.hosts || isHostSeg(x)) && (!LIBF.library || /music/i.test(x.type || '')) && (!LIBF.recent || (x.added && now - x.added < LIBF.recent * 86400)))
      .map((x) => ({ id: x.id, title: x.title, artist: x.artist || 'Unknown', type: x.type || 'Music', duration: x.len, plays: 0, added_at: x.added || null, host: isHostSeg(x) ? (x.tags || []).join(', ') : '', demo: true }));
  }
  async function loadLib() {
    if (!$('#tracks')) return;
    try { const rr = await rows(); ROWS = Array.isArray(rr) ? rr : []; } catch (e) { ROWS = []; $('#libCount').textContent = 'Library not reachable: ' + e.message; }
    $$('#libDays .cap').forEach((x) => x.classList.toggle('lit', LIBF.library ? x.dataset.v === 'library' : LIBF.hosts ? x.dataset.v === 'hosts' : (LIBF.recent ? x.dataset.v === String(LIBF.recent) : x.dataset.v === 'all')));
    $('#libCount').textContent = ROWS.length + ' ITEMS' + (LR().demo ? ' · DEMO (your library drafts)' : '');
    const art = (r) => LR().demo ? '<span class="art art-ph" aria-hidden="true"></span>' : '<img class="art" src="' + esc(r.art ? r.art : LR().remote('/api/art/' + r.id)) + '" alt="" loading="lazy">';
    $('#tracks').innerHTML = '<tr><th><input type="checkbox" id="tagChkAll" title="Select all" aria-label="Select all"></th><th></th><th>TITLE / ARTIST</th>' + (LIBF.hosts ? '<th>HOST</th>' : '') + '<th class="lib-qacts">QUEUE</th><th class="wide">TYPE</th><th class="wide">LENGTH</th><th class="wide">PLAYS</th><th class="wide">ADDED</th></tr>' +
      (ROWS.map((r) => '<tr data-id="' + esc(r.id) + '" class="' + (SEL === String(r.id) ? 'sel' : '') + '"><td><input type="checkbox" class="tag-chk" data-id="' + esc(r.id) + '" aria-label="Select ' + esc(r.title) + '"></td><td>' + art(r) + '</td><td><div class="ttl">' + esc(r.title) + '</div><div class="sub2">' + esc(r.artist) + '</div></td>' + (LIBF.hosts ? '<td><span class="tag">' + esc(r.host || 'Host') + '</span></td>' : '') +
        '<td class="lib-qacts"><button type="button" class="lib-qbtn" data-act="next" data-id="' + esc(r.id) + '" title="Play next" aria-label="Play next: ' + esc(r.title) + '">⏭</button><button type="button" class="lib-qbtn" data-act="end" data-id="' + esc(r.id) + '" title="Add to queue" aria-label="Add to queue: ' + esc(r.title) + '">≡+</button></td>' +
        '<td class="wide"><span class="tag">' + esc(r.type) + '</span></td><td class="wide num">' + fmt(r.duration) + '</td><td class="wide sub2">' + (r.plays || 0) + '</td><td class="wide sub2">' + (r.added_at ? new Date(r.added_at * 1000).toLocaleDateString('en-US', { timeZone: 'America/Chicago' }) : '—') + '</td></tr>').join('') || '<tr><td colspan="9" class="sub2">No tracks match.</td></tr>');
    $$('#tracks tr[data-id]').forEach((tr) => {
      tr.onclick = (e) => { if (e.target.closest('input, .lib-qbtn')) return; SEL = tr.dataset.id; $$('#tracks tr').forEach((x) => x.classList.toggle('sel', x === tr)); };
      tr.ondblclick = (e) => { if (!e.target.closest('.lib-qbtn')) qadd(0, tr.dataset.id); };
      $$('.lib-qbtn', tr).forEach((b) => { b.onclick = (e) => { e.preventDefault(); e.stopPropagation(); SEL = b.dataset.id; qadd(b.dataset.act === 'next' ? 0 : null, b.dataset.id); }; });
    });
    const all = $('#tagChkAll'); if (all) all.onchange = () => $$('#tracks .tag-chk').forEach((c) => { c.checked = all.checked; });
  }
  async function qadd(position, id) {
    const sel = $$('#tracks .tag-chk:checked').map((c) => c.dataset.id), ids = id ? [id] : sel.length ? sel : SEL ? [SEL] : [];
    if (!ids.length) return window.toastCR('Select a track first.');
    for (const tid of ids) {
      if (LR().demo) { if (window.DWS && DWS.isSim && DWS.isSim()) DWS.command(position === 0 ? 'QUEUE NEXT' : 'QUEUE END', 'queue-add', '/queue', { trackId: tid, position: position === 0 ? 'next' : 'end' }); else window.toastCR('Turn the demo engine on to try the queue (nothing is connected).'); }
      else { try { await post('/api/queue', { track_id: isNaN(+tid) ? tid : +tid, position }); window.toastCR(position === 0 ? 'Queued next' : 'Added to queue'); } catch (e) { window.toastCR('Queue failed: ' + e.message); } }
    }
  }
  /* uploads — resumable, chunked (same protocol as the Lowride page) */
  function setUpStatus(msg, cls) { const el = $('#upStatus'); el.hidden = !msg; el.textContent = msg || ''; el.className = 'up-status silk' + (cls ? ' ' + cls : ''); }
  function upJobRow(file) {
    const li = document.createElement('li'); li.className = 'up-job';
    li.innerHTML = '<div class="up-job-h"><div class="up-job-n"></div><div class="up-job-s">starting…</div></div><div class="up-bar"><i></i></div>';
    li.querySelector('.up-job-n').textContent = file.name; $('#upJobs').prepend(li);
    const bar = li.querySelector('i'), stl = li.querySelector('.up-job-s');
    return { update(off, total, text, cls) { if (total) bar.style.width = Math.min(100, off / total * 100).toFixed(1) + '%'; if (text) stl.textContent = text; li.classList.remove('ok', 'bad', 'analyzing'); if (cls) li.classList.add(cls); } };
  }
  function patchChunk(id, offset, blob, onProg) {
    return new Promise((resolve, reject) => {
      const x = new XMLHttpRequest(); x.open('PATCH', '/api/uploads/' + id);
      x.setRequestHeader('Upload-Offset', String(offset)); x.setRequestHeader('Content-Type', 'application/offset+octet-stream'); x.setRequestHeader('X-ETB', '1');
      x.upload.onprogress = (e) => { if (e.lengthComputable && onProg) onProg(offset + e.loaded); };
      x.onload = () => { if (x.status === 409) { const err = new Error('offset'); err.resume = true; return reject(err); } if (x.status < 200 || x.status >= 300) return reject(new Error((x.responseText || '').slice(0, 200) || 'upload failed ' + x.status)); try { resolve(JSON.parse(x.responseText)); } catch (e) { reject(e); } };
      x.onerror = () => { const err = new Error('network'); err.resume = true; reject(err); };
      x.send(blob);
    });
  }
  async function uploadOne(file, row) {
    const key = 'dw.up:' + file.name + ':' + file.size + ':' + file.lastModified, chunk = 8 * 1048576;
    let st = null, tries = 0; const saved = localStorage.getItem(key);
    if (saved) { try { st = await api('/api/uploads/' + saved); } catch (e) { st = null; } }
    if (!st || !/receiving|processing|queued/.test(st.status)) st = await post('/api/uploads', { name: file.name, size: file.size, type: 'music' });
    localStorage.setItem(key, st.id); const t0 = Date.now();
    while (st.status === 'receiving' && st.offset < file.size) {
      const end = Math.min(file.size, st.offset + chunk);
      try { st = await patchChunk(st.id, st.offset, file.slice(st.offset, end), (loaded) => { const sp = loaded / Math.max(0.2, (Date.now() - t0) / 1000); row.update(loaded, file.size, (LR().demo ? 'DEMO · stays in this browser · ' : 'Uploading ') + Math.round(loaded / file.size * 100) + '% · ' + fmtBytes(loaded) + ' / ' + fmtBytes(file.size) + ' · ' + fmtBytes(sp) + '/s'); }); tries = 0; }
      catch (err) { if (!err.resume || ++tries > 12) throw err; row.update(st.offset || 0, file.size, 'Connection dropped — resuming (' + tries + ')…'); await new Promise((r) => setTimeout(r, Math.min(15000, 1000 * 2 ** tries))); try { st = await api('/api/uploads/' + st.id); } catch (e) {} }
    }
    const t1 = Date.now();
    while (/processing|queued|receiving/.test(st.status)) { if (Date.now() - t1 > 30 * 60 * 1000) throw new Error('processing timed out'); row.update(file.size, file.size, 'Uploaded — ' + (st.phase || 'analyzing') + '…', 'analyzing'); await new Promise((r) => setTimeout(r, 800)); st = await api('/api/uploads/' + st.id); }
    localStorage.removeItem(key);
    if (st.status !== 'done') throw new Error(st.reason || 'upload ' + (st.status || 'failed'));
    const tr = st.track || {}, bits = [tr.lufs != null ? tr.lufs.toFixed(1) + ' LUFS' : null, tr.bpm ? Math.round(tr.bpm) + ' BPM' : null].filter(Boolean);
    row.update(file.size, file.size, LR().demo ? '✓ DEMO: added to your library drafts (title only — the audio was not stored or sent)' : '✓ in the library' + (bits.length ? ' · ' + bits.join(' · ') : ''), 'ok');
  }
  async function onUpload(e) {
    const files = [...(e.target.files || [])]; e.target.value = ''; if (!files.length) return;
    setUpStatus('Uploading ' + files.length + ' file' + (files.length === 1 ? '' : 's') + '…');
    let ok = 0, bad = [];
    const jobs = files.map((f) => ({ f, row: upJobRow(f) })), pend = jobs.slice();
    const worker = async () => { while (pend.length) { const j = pend.shift(); try { await uploadOne(j.f, j.row); ok++; } catch (err) { j.row.update(0, j.f.size, '✕ ' + (err.message || err), 'bad'); bad.push(j.f.name); } } };
    await Promise.all([worker(), worker()]);
    setUpStatus(bad.length ? 'Uploaded ' + ok + ', failed ' + bad.length + ': ' + bad.join(', ') : 'Uploaded ' + ok + ' file' + (ok === 1 ? '' : 's') + (LR().demo ? ' (DEMO: titles only)' : ''), bad.length ? 'err' : 'ok');
    loadLib();
  }

  /* ───────── LISTENERS: world map ───────── */
  let GEO = { now: [] }, GEO_DAYS = 1, RAF = 0; const MAPB = { lat0: 84, lat1: -58 };
  function buildGeo() {
    const v = $('#v-listeners'); if (!v || $('#globe')) return;
    v.insertAdjacentHTML('afterbegin', '<div class="lr" id="p-listeners">' + win('LIVE WORLD MAP', '<div class="ph"><span class="exdata simtag" id="exData" data-lr-demo>DEMO · SIMULATED</span><span class="sp"></span><div class="seg" id="geoDays"><button class="cap lit" data-v="1" type="button">TODAY</button><button class="cap" data-v="7" type="button">7 DAYS</button><button class="cap" data-v="30" type="button">30 DAYS</button></div></div>' +
      '<div class="silk" id="mapInfo"></div><div class="lcd globe" id="globe"><img src="assets/world-dots.png" alt="World map of listeners"><canvas id="mapc"></canvas><div class="maptip" id="mapTip"></div></div>' +
      '<div class="geo-cols"><div class="box plate counters"><h3>AUDIENCE</h3><div class="bigc"><span class="silk">LISTENING NOW</span><b class="digits" id="gNow">0</b></div><div class="bigc"><span class="silk">PEAK TODAY</span><b class="digits" id="gPeak">0</b></div><h3>REGIONS</h3><div id="gRegions" class="bars"></div></div>' +
      '<div class="box plate"><h3>TOP COUNTRIES</h3><div id="gCountries" class="bars"></div></div><div class="box plate"><h3>TOP CITIES</h3><div id="gCities" class="bars"></div></div><div class="box plate"><h3>SESSION LENGTH</h3><div id="gHist" class="hist"></div></div></div>' +
      '<p class="fine">City / country totals only · listener IP addresses are never stored or shown. Real numbers need the station’s GeoIP service (see SERVER-PACKAGE.md). In the demo the map follows the simulated listener count (small numbers).</p>', 'lr-win') + '</div>');
    $$('#geoDays button').forEach((b) => b.onclick = () => { $$('#geoDays button').forEach((x) => x.classList.toggle('lit', x === b)); GEO_DAYS = +b.dataset.v; loadGeo(); });
    $('#globe').addEventListener('mousemove', (e) => { const r = mapRect(), bb = $('#globe').getBoundingClientRect(), mx = e.clientX - bb.left, my = e.clientY - bb.top; const hit = GEO.now.filter((p) => p.lat != null).find((p) => { const [px, py] = project(p.lat, p.lon, r); return Math.hypot(px - mx, py - my) < 10 + Math.sqrt(p.listeners); }); const tip = $('#mapTip'); if (!hit) { tip.style.display = 'none'; return; } tip.innerHTML = '<b>' + hit.listeners + '</b> listening · ' + esc(hit.city) + ', ' + esc(hit.country_name || hit.country) + (LR().demo ? ' · DEMO' : ''); tip.style.display = 'block'; tip.style.left = (mx + 14) + 'px'; tip.style.top = (my - 10) + 'px'; });
  }
  const segbar = (frac, n) => { n = n || 22; return '<div class="seg segbar">' + Array.from({ length: n }, (_, i) => '<i class="' + (i < Math.max(1, Math.round(frac * n)) ? 'on' : '') + '"></i>').join('') + '</div>'; };
  async function loadGeo() {
    if (!$('#globe')) return;
    let g; try { g = await api('/api/listeners/geo?days=' + GEO_DAYS, { silent: true }); } catch (e) { g = { now: [], top_countries: [], top_cities: [], regions: [], sessions_histogram: [], listeners_now: 0 }; $('#mapInfo').textContent = 'Listener map not reachable: ' + e.message; }
    GEO = g;
    const mx = (a) => Math.max(1, ...a.map((c) => c.sessions || c.n || 0));
    const cnt = g.now.filter((p) => p.lat != null).length;
    if (!$('#mapInfo').textContent.startsWith('Listener map not')) $('#mapInfo').textContent = g.listeners_now + ' LISTENING · ' + cnt + ' CITIES · ' + new Set(g.now.map((p) => p.country)).size + ' COUNTRIES' + (g.demo ? ' · DEMO' : '');
    $('#gNow').textContent = g.listeners_now || 0;
    try { $('#gPeak').textContent = g.demo ? (window.DWS && DWS.isSim && DWS.isSim() ? DWS.engine.listeners('today').peak24h : 0) : (g.peak_today || 0); } catch (e) {}
    const bar = (cc, nm, v, m, n) => '<div class="bar"><span class="cc">' + esc(cc) + '</span><span class="nm">' + esc(nm) + '</span>' + segbar(v / m, n) + '<span class="v">' + v + '</span></div>';
    const empty = '<span class="sub2">No listeners right now.</span>';
    $('#gCountries').innerHTML = g.top_countries.slice(0, 7).map((c) => bar(c.country, c.country_name, c.sessions, mx(g.top_countries))).join('') || empty;
    $('#gCities').innerHTML = g.top_cities.slice(0, 7).map((c) => bar(c.country, c.city, c.sessions, mx(g.top_cities))).join('') || empty;
    $('#gRegions').innerHTML = g.regions.slice(0, 6).map((r) => bar(r.continent, r.name, r.sessions, mx(g.regions), 16)).join('') || empty;
    const mH = mx(g.sessions_histogram), N = 14;
    $('#gHist').innerHTML = g.sessions_histogram.map((b) => '<div class="col"><span class="n">' + b.n + '</span><div class="stack">' + Array.from({ length: N }, (_, i) => '<i class="' + (i < Math.round(b.n / mH * N) ? 'on' : '') + '"></i>').join('') + '</div><span class="l">' + esc(b.bucket) + '</span></div>').join('') || empty;
    if (!RAF) RAF = requestAnimationFrame(drawMap);
  }
  function mapRect() { const el = $('#globe'), Wd = el.clientWidth, H = el.clientHeight, ar = 1600 / 631; const w = Math.min(Wd, H * ar), h = w / ar; return { W: Wd, H, x: (Wd - w) / 2, y: (H - h) / 2, w, h }; }
  function project(lat, lon, r) { return [r.x + (lon + 180) / 360 * r.w, r.y + (MAPB.lat0 - lat) / (MAPB.lat0 - MAPB.lat1) * r.h]; }
  function cssv(n, d) { const v = getComputedStyle(document.documentElement).getPropertyValue(n).trim(); return v || d; }
  function drawMap(ts) {
    RAF = 0; const page = $('#p-listeners'); if (!page || !page.classList.contains('on')) return;
    const c = $('#mapc'), r = mapRect(), dpr = devicePixelRatio || 1; if (!r.W) { RAF = requestAnimationFrame(drawMap); return; }
    if (c.width !== Math.round(r.W * dpr)) { c.width = Math.round(r.W * dpr); c.height = Math.round(r.H * dpr); }
    const x = c.getContext('2d'); x.setTransform(dpr, 0, 0, dpr, 0, 0); x.clearRect(0, 0, r.W, r.H);
    const t = (ts || 0) / 1000, cy = cssv('--cyan', '#5cdbff'), am = cssv('--amber', '#ffc760');
    const sx = r.x + ((t * 0.06) % 1) * r.w; x.globalAlpha = 0.08; x.fillStyle = cy; x.fillRect(sx - 60, r.y, 60, r.h); x.globalAlpha = 0.3; x.fillRect(sx, r.y, 1, r.h); x.globalAlpha = 1;
    const pts = GEO.now.filter((p) => p.lat != null);
    pts.forEach((p, i) => {
      const [px, py] = project(p.lat, p.lon, r), s = 2.2 + Math.sqrt(p.listeners) * 1.15 * (r.w / 1100), ph = (t * 0.55 + i * 0.137) % 1;
      x.globalAlpha = 0.6 * (1 - ph); x.strokeStyle = am; x.lineWidth = 1.4; x.beginPath(); x.arc(px, py, s + ph * s * 3.2, 0, 7); x.stroke();
      x.globalAlpha = 0.25; x.fillStyle = am; x.beginPath(); x.arc(px, py, s * 2.6, 0, 7); x.fill();
      x.globalAlpha = 1; x.fillStyle = '#fff'; x.beginPath(); x.arc(px, py, s * 0.6, 0, 7); x.fill(); x.fillStyle = am; x.beginPath(); x.arc(px, py, s, 0, 7); x.globalAlpha = 0.7; x.fill(); x.globalAlpha = 1;
      if (i < 5) { x.font = '10px ' + (cssv('--mono', 'monospace')); x.fillStyle = cy; x.fillText(p.city.toUpperCase() + ' · ' + p.listeners, px + s + 6, py - s - 4); }
    });
    RAF = requestAnimationFrame(drawMap);
  }

  /* ───────── wiring ───────── */
  function init() {
    if (!window.DWS || !DWS.on || !$('#lbL')) return setTimeout(init, 60);
    buildAir(); buildLib(); buildGeo();
    DWS.on('status', paintAir); paintAir(DWS.status || null);
    DWS.on('draft', () => { if (LR().demo) loadLib(); });
    DWS.on('page', (p) => { if (p === 'library') loadLib(); if (p === 'listeners') { setTimeout(loadGeo, 30); } });
    setInterval(() => { const pg = $('#p-listeners'); if (pg && pg.classList.contains('on') && !document.hidden) loadGeo(); }, 15000);
    if (window.DWS.emit) try { DWS.emit('lr-ready'); } catch (e) {}
  }
  init();
})();
