/* Drumwork station control — shared helpers + ON AIR queue/triggers, HEALTH, WIDGETS, listener ranges, settings extras.
   Every panel works three ways: DEMO ENGINE (labeled SIM), CONNECTED (real API, see API-CONTRACT.md) or NOT CONNECTED (drafts only). */
(function () {
  'use strict';
  const W = window.DWS; if (!W) return;
  const { $, $$, esc, D, LS, toast } = W;
  const P = W.P = {};
  const sim = () => W.isSim();
  P.sim = sim; P.tagHtml = () => (sim() ? '<span class="simtag">SIM</span>' : '');
  P.mmss = (s) => { s = Math.max(0, Math.round(s)); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); };
  P.title = (t) => '<header class="titlebar"><img class="tb-logo" src="assets/kndrx-pixel-mini.png" alt="" width="78" height="21"><h2>' + t + '</h2><span class="tb-grip"></span><span class="badge nc" data-badge>NOT CONNECTED</span></header>';
  P.win = (title, body, cls) => '<article class="win ' + (cls || '') + '">' + P.title(title) + '<div class="win-body">' + body + '</div></article>';
  P.view = (id, label, inner) => { const ex = $('#v-' + id); if (ex) { ex.insertAdjacentHTML('beforeend', inner); return ex; } const s = document.createElement('section'); s.className = 'view'; s.id = 'v-' + id; s.hidden = true; s.setAttribute('aria-label', label); s.innerHTML = inner; $('#content').insertBefore(s, $('#v-listeners')); return s; };
  P.hint = (kind) => (W.connected ? '' : sim() ? '<p class="fine">DEMO ENGINE: this panel edits your local draft and the simulation reads it. Nothing is sent anywhere.</p>' : '<p class="fine">NOT CONNECTED: edits are saved as drafts in this browser only.</p>');
  P.saved = (k, msg) => { W.save(k); toast(msg || 'Draft saved in this browser.'); };
  P.arm = (btn, label, fn) => { let t = 0, orig = btn.textContent; btn.addEventListener('click', () => { if (!t) { btn.textContent = label; btn.classList.add('danger'); t = setTimeout(() => { t = 0; btn.textContent = orig; btn.classList.remove('danger'); }, 4000); return; } clearTimeout(t); t = 0; btn.textContent = orig; btn.classList.remove('danger'); fn(); }); };
  P.copy = (txt, btn) => { const done = () => { const o = btn.textContent; btn.textContent = 'COPIED'; setTimeout(() => { btn.textContent = o; }, 1400); }; if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(txt).then(done, () => toast('Copy failed — select the text and copy it.')); else toast('Copy not available — select the text and copy it.'); };
  P.dl = (name, text, type) => { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([text], { type: type || 'application/json' })); a.download = name; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 2000); };
  P.fetchJSON = async (path) => { if (sim()) return null; if (!W.connected) return null; try { return await W.api('GET', path); } catch (e) { return null; } };
  P.cur = () => { const s = W.status; return s && (W.connected || sim()) ? s : null; };
  /* run `fn` whenever status changes, but only re-render when the signature changes (keeps buttons clickable) */
  P.live = (sigFn, render) => { let last = ''; const f = () => { const sg = sigFn(); if (sg !== last) { last = sg; render(); } }; W.on('status', f); W.on('engine-toggle', () => { last = ''; f(); }); W.on('draft', () => { last = ''; f(); }); f(); return () => { last = ''; f(); }; };
  P.dayName = (i) => W.DAYS[i];
  P.on = (root, ev, sel, fn) => root.addEventListener(ev, (e) => { const t = e.target.closest(sel); if (t && root.contains(t)) fn(t, e); });

  W.modules.push(function () {
    /* ───────── ON AIR: queue + triggers ───────── */
    const stack = $('#v-onair .stack');
    const q = document.createElement('div'); q.innerHTML = P.win('UP NEXT · QUEUE', '<div id="qHead" class="fine"></div><ol class="qlist" id="qList" aria-label="Queue"></ol><div class="rowbtn"><select id="qAddSel" aria-label="Track to add"></select></div><div class="rowbtn"><button class="chip" type="button" id="qAddNext">ADD NEXT</button><button class="chip" type="button" id="qAddEnd">ADD TO END</button><button class="chip" type="button" id="qFill">REFILL FROM CLOCK</button></div><p class="fine" id="qNote"></p>');
    stack.insertBefore(q.firstChild, stack.firstChild);
    const t = document.createElement('div'); t.innerHTML = P.win('TRIGGERS', '<div class="rowbtn trig"><button class="chip" type="button" data-trig="break">HOST BREAK</button><button class="chip" type="button" data-trig="skit">SKIT</button><button class="chip" type="button" data-trig="promo">PROMO</button><button class="chip" type="button" data-trig="id">STATION ID</button><button class="chip" type="button" data-trig="jingle">SWEEPER</button></div><div class="rowbtn"><select id="trShow" aria-label="Show to queue"></select><button class="chip" type="button" id="trShowGo">QUEUE WHOLE SHOW</button></div><p class="fine">Each trigger puts one item at the front of the queue. The rules (separation, caps, explicit window) still apply when the station picks it. An empty pool says so instead of guessing.</p>');
    stack.insertBefore(t.firstChild, stack.children[1]);
    const cmd = (n, k, fb, b) => W.command(n, k, fb, b);
    $$('[data-trig]').forEach((b) => b.addEventListener('click', () => cmd('TRIGGER ' + b.dataset.trig.toUpperCase(), 'trigger', '(none)', { kind: b.dataset.trig })));
    $('#trShowGo').addEventListener('click', () => { const id = $('#trShow').value; if (!id) return toast('Add a show on the SCHEDULE tab first.'); cmd('QUEUE SHOW', 'trigger', '(none)', { kind: 'show', showId: id }); });
    $('#qAddNext').addEventListener('click', () => $('#qAddSel').value && cmd('QUEUE ADD', 'queue-add', '/queue', { action: 'add', trackId: $('#qAddSel').value, position: 'next' }));
    $('#qAddEnd').addEventListener('click', () => $('#qAddSel').value && cmd('QUEUE ADD', 'queue-add', '/queue', { action: 'add', trackId: $('#qAddSel').value, position: 'end' }));
    $('#qFill').addEventListener('click', () => cmd('QUEUE REFILL', 'queue-fill', '/queue', { action: 'fill' }));
    P.on($('#qList'), 'click', '[data-q]', (b) => { const id = b.dataset.id, a = b.dataset.q; if (a === 'rm') cmd('QUEUE REMOVE', 'queue-remove', '/queue', { action: 'remove', qid: id }); else cmd('QUEUE MOVE', 'queue-move', '/queue', { action: 'move', qid: id, delta: a === 'up' ? -1 : 1 }); });
    const fillSel = () => { $('#qAddSel').innerHTML = D.library.filter((x) => x.on).map((x) => '<option value="' + esc(x.id) + '">' + esc(x.title) + (x.artist ? ' — ' + esc(x.artist) : '') + '</option>').join('') || '<option value="">(library is empty)</option>'; $('#trShow').innerHTML = D.schedule.map((s) => '<option value="' + esc(s.id) + '">' + esc(s.name) + '</option>').join('') || '<option value="">(no shows yet)</option>'; };
    const renderQ = () => {
      const s = P.cur(), L = $('#qList'); fillSel();
      const items = (s && s.queue) || (s && s.next ? [s.next] : []);
      $('#qHead').innerHTML = s ? (P.tagHtml() + (s.clock ? 'Clock: <b>' + esc(s.clock.name) + '</b> · ' + esc(s.clock.why) : '') + (s.nextShow ? ' · next show “' + esc(s.nextShow.name) + '” in ' + Math.floor(s.nextShow.inMin / 60) + 'h ' + (s.nextShow.inMin % 60) + 'm' : '')) : 'NOT CONNECTED — no queue to show.';
      L.innerHTML = items.length ? items.map((it, i) => '<li><span class="qn">' + (i + 1) + '</span><span class="t"><b>' + esc(it.title) + '</b><span>' + esc(it.artist || '') + ' · ' + esc(it.type || '') + ' · ' + P.mmss(it.len || 0) + '</span>' + (it.why ? '<em>' + esc(it.why) + '</em>' : '') + '</span>' + (it.qid ? '<span class="act"><button class="chip" type="button" data-q="up" data-id="' + esc(it.qid) + '" aria-label="Move up">▲</button><button class="chip" type="button" data-q="dn" data-id="' + esc(it.qid) + '" aria-label="Move down">▼</button><button class="chip" type="button" data-q="rm" data-id="' + esc(it.qid) + '" aria-label="Remove">✕</button></span>' : '') + '</li>').join('') : '<li class="empty">' + (s ? 'Queue is empty.' : 'NOT CONNECTED') + '</li>';
      $('#qNote').textContent = sim() ? 'SIM: this queue is built by the demo engine from your clocks, library and rules. It is not a real broadcast.' : W.connected ? 'Queue as reported by the station.' : 'No station connected, so there is no queue.';
    };
    P.live(() => { const s = P.cur(); return s ? (s.queue ? s.queue.map((x) => x.qid || x.title).join('|') : '') + '|' + (s.nowPlaying && s.nowPlaying.id) + '|' + W.D.library.length + '|' + sim() : 'x' + sim(); }, renderQ);

    /* ───────── HISTORY ───────── */
    const hh = document.createElement('div'); hh.innerHTML = P.win('HISTORY · RECENTLY PLAYED', '<ol class="log" id="histList"></ol><p class="fine" id="histNote"></p>'); stack.insertBefore(hh.firstChild, stack.children[2]);
    let hist = [];
    async function loadHist() {
      if (sim()) hist = W.engine.state.plays.slice(-8).reverse().map((x) => { const it = D.library.find((l) => l.id === x.id); return { t: x.t, title: it ? it.title : x.id, artist: x.artist, type: x.type }; });
      else { const d = window.DW_LRL.history(await P.fetchJSON((W.EP.history || '/history') + '?limit=8')); hist = Array.isArray(d) ? d.slice(0, 8) : []; }
      $('#histList').innerHTML = hist.length ? hist.map((h) => '<li><b>' + new Date(h.t).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }) + '</b> ' + esc(h.title) + (h.artist ? ' — ' + esc(h.artist) : '') + ' <i>' + esc(h.type || '') + '</i></li>').join('') : '<li>Nothing has played yet.</li>';
      $('#histNote').textContent = sim() ? 'SIM: plays the demo engine pretended to air (time is simulated).' : W.connected ? 'From the station’s play history.' : 'NOT CONNECTED — no history.';
    }
    P.live(() => { const s = P.cur(); return (s && s.nowPlaying ? s.nowPlaying.id : '') + sim() + W.connected; }, loadHist);

    /* ───────── LISTENERS range chips ───────── */
    P.on($('#lRange'), 'click', '[data-r]', (b) => { $$('#lRange [data-r]').forEach((x) => x.setAttribute('aria-pressed', String(x === b))); W.setRange(b.dataset.r); });

    /* ───────── SETTINGS: THEME + ACCESS panels ───────── */
    const g = $('#v-settings .grid2'), th = document.createElement('div');
    th.innerHTML = P.win('THEME', '<dl class="kv" id="thInfo"></dl><div class="rowbtn"><a class="chip" href="../studio/">OPEN THE STUDIO</a><a class="chip" href="../theme.json">VIEW theme.json</a></div><p class="fine">Colors, fonts, effects and text for this page come from the same theme as the public site. Design them in the Studio; save locally to preview, or publish <b>theme.json</b> to the repo to make it public.</p>') + P.win('ACCESS · NOT SECURE YET', '<p class="fine warnline"><b>This page has no login.</b> Anyone who knows the address can open it. It is marked noindex, but that is not security. In demo mode nothing here can hurt anything because it controls nothing.</p><p class="fine">Before it controls a real station the API must require sign-in (cookie session or token, over HTTPS) and refuse unknown origins. A real password is checked on the server, never in this page. No password, token or key is stored in this site’s files. See <b>API-CONTRACT.md</b> (Auth) and <b>SERVER-PACKAGE.md</b>.</p>');
    while (th.firstChild) g.appendChild(th.firstChild);
    const renderTh = () => { const T = window.DW_THEME; if (!T) return; const t = T.get(); $('#thInfo').innerHTML = [['THEME', t.name || t.preset || 'custom'], ['SOURCE', T.source()], ['STATION NAME', t.text.stationName]].map(([k, v]) => '<div><dt>' + k + '</dt><dd>' + esc(String(v)) + '</dd></div>').join(''); };
    renderTh(); window.addEventListener('dw-theme', renderTh);

    /* ───────── HEALTH ───────── */
    const hv = P.view('health', 'Health and maintenance', '<div class="grid2 wide-first"><div class="stack" id="hLeft"></div><div class="stack" id="hRight"></div></div>');
    $('#hLeft').innerHTML = P.win('SERVICES', '<div id="hSvc"></div><p class="fine" id="hSvcNote"></p>') + P.win('ALERTS', '<ul class="items" id="hAlerts"></ul>') + P.win('AUDIT TRAIL', '<ol class="log" id="hAudit"></ol><p class="fine">Who changed what and when. Connected: the station’s audit log. Demo: the demo engine’s own log.</p>');
    $('#hRight').innerHTML = P.win('SERVER', '<div id="hSrv"></div>') + P.win('WATCHDOG', '<div id="hWatch"></div>') + P.win('BACKUP', '<div id="hBak"></div><div class="rowbtn"><button class="chip" type="button" id="hBakRun">RUN BACKUP NOW</button></div><p class="fine" id="hBakNote"></p>') + P.win('SAFE ACTIONS', '<div class="rowbtn"><button class="chip" type="button" id="hRestartAuto">RESTART AUTODJ</button><button class="chip" type="button" id="hRestartIce">RESTART ICECAST</button></div><p class="fine">Restarting Icecast drops every listener for a few seconds, so it asks twice.</p>');
    const meter = (label, pct, txt) => '<div class="meter" role="img" aria-label="' + esc(label + ' ' + txt) + '"><b>' + esc(label) + '</b><i><u style="width:' + Math.max(2, Math.min(100, pct)) + '%"></u></i><span>' + esc(txt) + '</span></div>';
    const fmtT = (ms) => (ms ? new Date(ms).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit', second: '2-digit' }) : '—');
    let full = null;
    async function loadFull() {
      if (sim()) { const E = W.engine; full = { sim: true, services: W.status && W.status.health, server: E.server(), watchdog: E.state.watch, backup: E.backup(), alerts: E.state.alerts.filter((a) => !a.cleared), audit: E.state.audit }; }
      else { const h = await P.fetchJSON(W.EP.opsHealth || '/ops/health'); full = h ? window.DW_LRL.healthFull(h, await P.fetchJSON(W.EP.audit || '/audit')) : null; }
      renderHealth();
    }
    function renderHealth() {
      const f = full, tag = f && f.sim ? '<span class="simtag">SIM</span>' : '';
      if (!f) { ['hSvc', 'hSrv', 'hWatch', 'hBak'].forEach((id) => { $('#' + id).innerHTML = '<p class="empty-note">NOT CONNECTED — no live data. ' + (W.connected ? 'The station did not answer /ops/health (sign in first).' : 'Turn the demo engine on for a labeled simulation, or connect a station.') + '</p>'; }); $('#hAlerts').innerHTML = '<li class="empty">NOT CONNECTED</li>'; $('#hAudit').innerHTML = '<li>NOT CONNECTED</li>';$('#hWatch').insertAdjacentHTML('afterbegin', '<p class="fine"><b>WATCHDOG AUTO-RESTART: ON</b> (owner decision, Dec 1 2026): on the real server it checks every 20 s and restarts Drum Work’s own services with backoff.</p>'); return; }
      const names = (W.engine && W.engine.services) || Object.keys(f.services || {}).map((k) => [k, k.toUpperCase()]);
      $('#hSvc').innerHTML = '<ul class="health">' + names.map(([k, n]) => { const s = (f.services || {})[k]; if (!s) return ''; const st = typeof s === 'object' ? s.s : s; return '<li class="' + (st === 'ok' ? 'ok' : st === 'idle' ? '' : 'bad') + '"><i class="led"></i><b>' + esc(n) + '</b><span>' + esc(String(st).toUpperCase()) + (s.ms ? ' · ' + s.ms + ' ms' : '') + (s.note ? ' · ' + esc(s.note) : '') + '</span></li>'; }).join('') + '</ul>';
      $('#hSvcNote').textContent = f.sim ? 'SIM: pings are made up by the demo engine.' : 'Reported by the station.';
      const sv = f.server || {};
      $('#hSrv').innerHTML = tag + (sv.cpu != null ? meter('CPU', sv.cpu, sv.cpu + '%') : '') + (sv.ramTotalMb ? meter('RAM', sv.ramUsedMb / sv.ramTotalMb * 100, sv.ramUsedMb + ' / ' + sv.ramTotalMb + ' MB') : '') + (sv.diskTotalGb ? meter('DISK', sv.diskUsedGb / sv.diskTotalGb * 100, sv.diskUsedGb + ' / ' + sv.diskTotalGb + ' GB') : '') + '<p class="fine">load ' + esc(String(sv.load)) + ' · up ' + P.mmss(sv.uptimeSec || 0) + (f.sim ? ' · a simulated machine, not real hardware' : '') + '</p>';
      const wd = f.watchdog || [];
      $('#hWatch').innerHTML = tag + '<p class="fine">WATCHDOG AUTO-RESTART: ON (owner decision, Dec 1 2026). A timer on the server checks the chain every 20 s and restarts Drum Work’s own services by itself (Icecast, AutoDJ/Liquidsoap, the web proxy, the control API): softest fix first (reconnect, skip dead air), then a restart, with backoff (60 s, 2, 4, 8 min… max 15 min between restarts of one service). ' + (W.connected ? 'Its log stays on the server.' : '') + ' Here is what it last did:</p><ol class="log">' + (wd.length ? wd.slice(0, 6).map((w) => '<li><b>' + fmtT(w.t) + '</b> ' + esc(w.what) + '</li>').join('') : '<li>no checks yet — start the demo station</li>') + '</ol>';
      const b = f.backup || {};
      $('#hBak').innerHTML = tag + '<dl class="kv"><div><dt>LAST</dt><dd class="' + (b.last ? '' : 'empty') + '">' + (b.last ? new Date(b.last).toLocaleString() : 'never') + '</dd></div><div><dt>NEXT</dt><dd>' + (b.next ? new Date(b.next).toLocaleString() : '—') + '</dd></div><div><dt>SIZE</dt><dd>' + (b.sizeMb ? b.sizeMb + ' MB' : '—') + '</dd></div></dl>';
      $('#hBakNote').textContent = f.sim ? 'SIM: no file is written. The real job packs the config, schedule, host personas and library index (not the audio) and keeps the last 14.' : '';
      const al = f.alerts || [];
      $('#hAlerts').innerHTML = al.length ? al.map((a) => '<li><span class="t"><b>' + esc(a.title) + '</b><span>' + esc(a.detail || '') + '</span><em>' + esc((a.sev || '').toUpperCase()) + ' · ' + fmtT(a.t) + '</em></span><span class="act"><button class="chip" type="button" data-ack="' + esc(a.id) + '">CLEAR</button></span></li>').join('') : '<li class="empty">No open alerts.</li>';
      $('#hAudit').innerHTML = (f.audit || []).length ? f.audit.slice(0, 14).map((a) => '<li><b>' + fmtT(a.t) + '</b> ' + esc(a.who) + ': ' + esc(a.what) + ' — ' + esc(a.result) + '</li>').join('') : '<li>nothing yet</li>';
    }
    P.on(hv, 'click', '[data-ack]', (b) => { if (sim()) { W.engine.ack(b.dataset.ack, 'by owner'); loadFull(); } else W.command('CLEAR ALERT', 'alert-ack', '(none)', { id: b.dataset.ack }).then(loadFull); });
    $('#hBakRun').addEventListener('click', async () => { if (sim()) { W.engine.state.backupLast = new Date().toISOString(); W.engine.audit('owner', 'backup run', 'simulated'); toast('SIM: backup “ran” — no file was written.'); loadFull(); } else { await W.command('BACKUP NOW', 'backup', '(none)', {}); loadFull(); } });
    $('#hRestartAuto').addEventListener('click', () => W.command('RESTART AUTODJ', 'restart-autodj', '/ops/restart_autodj', {}));
    const ri = $('#hRestartIce'); P.arm(ri, 'CONFIRM: DROP LISTENERS', () => W.command('RESTART ICECAST', 'restart-icecast', '/ops/restart_icecast', { confirm: true }));
    W.on('tab', (tb) => { if (tb === 'health') loadFull(); });
    setInterval(() => { if (!$('#v-health').hidden) loadFull(); }, 3000);

    /* ───────── WIDGETS ───────── */
    P.view('widgets', 'Widgets and links', '<div class="grid2"><div class="stack" id="wL"></div><div class="stack" id="wR"></div></div>');
    const site = new URL('../', location.href).href;
    const embed = '<iframe src="' + site + '" title="Drumwork Radio player" width="420" height="700" style="border:0;max-width:100%" loading="lazy"></iframe>';
    const ST = W.ST;
    $('#wL').innerHTML = P.win('EMBED THE PLAYER', '<p class="fine">Paste this on any web page. It embeds the public site, which uses whatever theme.json is published.</p><textarea id="wEmbed" rows="4" readonly></textarea><div class="rowbtn"><button class="chip" type="button" data-copy="#wEmbed">COPY EMBED CODE</button></div>') + P.win('LISTEN LINKS', '<dl class="kv" id="wLinks"></dl><p class="fine">These stay “not set” until <b>stream/config.js</b> has a real STREAM_URL. They never point at anything made up.</p>');
    $('#wR').innerHTML = P.win('NOW-PLAYING JSON', '<p class="fine">What other sites and apps can read. Shape shown below; values appear only when the station (or the demo engine, labeled) reports them.</p><pre class="code" id="wJson"></pre><div class="rowbtn"><button class="chip" type="button" data-copy="#wJson">COPY</button></div>') + P.win('SHARE', '<dl class="kv"><div><dt>PUBLIC SITE</dt><dd>' + esc(site) + '</dd></div><div><dt>THIS PAGE</dt><dd>' + esc(location.href.split('#')[0]) + '</dd></div></dl><p class="fine">Don’t share this page’s link as a “listen” link — it is the control room.</p>');
    $('#wEmbed').value = embed;
    $('#wLinks').innerHTML = [['MP3 STREAM', ST.STREAM_URL], ['AAC STREAM', ST.STREAM_AAC_URL], ['STATUS JSON', ST.STATUS_URL], ['CONTROL API', ST.API_BASE]].map(([k, v]) => '<div><dt>' + k + '</dt><dd class="' + (v ? '' : 'empty') + '">' + esc(v || 'not set') + '</dd></div>').join('');
    P.on($('#v-widgets'), 'click', '[data-copy]', (b) => P.copy($(b.dataset.copy).value || $(b.dataset.copy).textContent, b));
    const renderJson = () => { const s = P.cur(), np = s && s.nowPlaying; $('#wJson').textContent = JSON.stringify({ station: (window.DW_THEME ? DW_THEME.get().text.stationName : 'Drumwork Radio'), onAir: !!(s && s.onAir), simulated: sim() || undefined, nowPlaying: np ? { title: np.title, artist: np.artist, type: np.type } : null, listeners: null }, null, 2); };
    W.on('status', renderJson); renderJson();

    /* ───────── listener extras (demo label under chart) ───────── */
    W.on('engine-toggle', () => { W.loadListeners(); loadFull(); });
    loadFull();
  });
})();
