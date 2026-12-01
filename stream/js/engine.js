/* Drumwork station control — DEMO ENGINE.
   A client-side SIMULATION, switched on only while stream/config.js has no API_BASE. It makes the page behave like a station
   (queue advancing, health pings, a rules-based Boss) so the controls can be tried. Everything it produces is labeled SIM / DEMO
   on screen. It never contacts a server and nothing it shows is real listeners, real health or real broadcasting.
   When API_BASE is set this file does nothing: the page calls the real API instead (see API-CONTRACT.md). */
(function () {
  'use strict';
  const W = window.DWS; if (!W) return;
  const { D, LS, uid } = W;
  let enabled = LS.get('engine', true) !== false;
  const E = { on: false, source: 'autodj', mode: 'normal', safety: false, kill: 'off', liveDj: false, el: 0, np: null, queue: [], plays: [], audit: [], alerts: [], speed: 1,
    simNow: Date.now(), slot: 0, relaxed: {}, svc: {}, started: null, startedAt: Date.now(), bootAt: Date.now(), watch: [], gaps: {}, restartIcecastUntil: 0, autodjDownUntil: 0, iceDownUntil: 0, lastTrigger: null };
  const SERVICES = [['icecast', 'ICECAST (STREAM)'], ['autodj', 'AUTODJ (LIQUIDSOAP)'], ['api', 'CONTROL API'], ['live', 'LIVE DJ INPUT'], ['hosts', 'HOSTS (VOICE)'], ['manager', 'BOSS (MANAGER)'], ['watchdog', 'WATCHDOG TIMER'], ['backup', 'BACKUP TIMER'], ['weekly', 'WEEKLY LOADER'], ['tls', 'HTTPS CERT']];
  SERVICES.forEach(([k]) => { E.svc[k] = { s: 'ok', ms: 5 + Math.floor(Math.random() * 20), note: '' }; });
  E.svc.live = { s: 'idle', ms: 0, note: 'no DJ connected' }; E.svc.backup = { s: 'idle', ms: 0, note: 'no backup has ever run (demo)' };
  const TZ = (W.ST && W.ST.TIMEZONE) || 'America/Chicago';

  function audit(who, what, result) { E.audit.unshift({ t: Date.now(), who, what, result: result || 'ok' }); E.audit.length = Math.min(E.audit.length, 80); }
  function alert(key, sev, title, detail) { if (E.alerts.some((a) => a.key === key && !a.cleared)) return; E.alerts.unshift({ id: uid(), key, sev, title, detail, t: Date.now(), cleared: false }); audit('engine', 'alert: ' + title, sev); }

  /* ───────── station time ───────── */
  function localParts(ms) {
    const f = new Intl.DateTimeFormat('en-US', { timeZone: TZ, weekday: 'short', hour: '2-digit', minute: '2-digit', hour12: false }).formatToParts(new Date(ms)), o = {};
    f.forEach((p) => { o[p.type] = p.value; });
    const dow = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].indexOf(o.weekday), min = (+o.hour % 24) * 60 + (+o.minute);
    return { dow: dow < 0 ? 0 : dow, min };
  }
  const toMin = (t) => { const [h, m] = String(t || '0:0').split(':').map(Number); return h * 60 + (m || 0); };
  const inWin = (m, s, e) => (s <= e ? m >= s && m < e : m >= s || m < e);
  function showNow(ms) { const L = localParts(ms || E.simNow); return D.schedule.filter((s) => s.days.includes(L.dow) && inWin(L.min, toMin(s.start), toMin(s.end)))[0] || null; }
  function nextShow(ms) {
    const L = localParts(ms || E.simNow); let best = null;
    D.schedule.forEach((s) => s.days.forEach((d) => { let diff = ((d - L.dow + 7) % 7) * 1440 + (toMin(s.start) - L.min); if (diff <= 0) diff += 7 * 1440; if (!best || diff < best.total) best = { show: s, total: diff }; }));
    return best;
  }
  function clockNow(ms) {
    const L = localParts(ms || E.simNow), sh = showNow(ms);
    if (sh) { const c = D.clocks.find((x) => /show/i.test(x.name)); if (c) return { clock: c, why: 'show: ' + sh.name, show: sh }; }
    const dp = D.dayparts.find((d) => d.days.includes(L.dow) && inWin(L.min, toMin(d.start), toMin(d.end === '24:00' ? '23:59' : d.end)));
    const c = dp && D.clocks.find((x) => x.id === dp.clock);
    return { clock: c || D.clocks[0], why: dp ? 'daypart: ' + dp.name : 'default clock', show: null, dp };
  }
  const isExplicitWindow = (ms) => { const R = D.rules, L = localParts(ms || E.simNow); return inWin(L.min, toMin(R.explicitStart), toMin(R.explicitEnd)); };

  /* ───────── picking (artist/title separation, caps, explicit window, folders, playlist) ───────── */
  const TYPE_OF = { Song: 'Music' };
  function eligible(type, relax) {
    const R = D.rules, now = E.simNow, ex = isExplicitWindow(), sh = showNow();
    let list = D.library.filter((it) => it.on && it.type === type && (D.folders.find((f) => f.name === it.folder) || { on: true }).on !== false);
    if (!ex) list = list.filter((it) => !it.explicit);
    if (type === 'Music' && sh && sh.list) { const pl = D.playlists.find((p) => p.id === sh.list); if (pl && pl.items.length) list = list.filter((it) => pl.items.includes(it.id)); }
    const hist = E.plays.concat(E.queue.map((q) => ({ id: q.id, artist: q.artist, type: q.type, folder: q.folder, t: now })));
    const lastT = (it) => { for (let i = hist.length - 1; i >= 0; i--) if (hist[i].id === it.id) return hist[i].t; return 0; };
    const recent = (fn, ms) => hist.filter((p) => now - p.t < ms && fn(p)).length;
    let out = list;
    if (!relax.sep) {
      const lastSong = hist.filter((p) => p.type === 'Music').slice(-1)[0];
      out = out.filter((it) => type !== 'Music' || ((!lastSong || lastSong.artist !== it.artist) && !hist.some((p) => p.type === 'Music' && p.artist === it.artist && now - p.t < R.sepArtist * 60000) && !hist.some((p) => p.id === it.id && now - p.t < R.sepTitle * 60000)));
    }
    if (!relax.cap) out = out.filter((it) => type !== 'Music' || (recent((p) => p.id === it.id, 86400000) < R.capTitle24 && recent((p) => p.artist === it.artist && p.type === 'Music', 86400000) < R.capArtist24));
    const fcap = (it) => { const f = D.folders.find((x) => x.name === it.folder); return !f || !f.capDay || recent((p) => p.folder === it.folder, 86400000) < f.capDay; };
    out = out.filter(fcap);
    out.sort((a, b) => lastT(a) - lastT(b));
    return out;
  }
  function pick(slotType) {
    const type = TYPE_OF[slotType] || slotType;
    if (type === 'Host break') {
      const h = D.hosts.find((x) => x.on);
      if (!h) { E.gaps['Host break'] = 'no enabled host'; return null; }
      return { id: 'hb-' + uid(), title: 'Host break · ' + h.name, artist: h.name, type: 'Host break', len: 20, folder: '', why: 'host break' };
    }
    let relax = { sep: false, cap: false }, list = eligible(type, relax);
    if (!list.length && type === 'Music') { relax = { sep: true, cap: false }; list = eligible(type, relax); if (list.length) E.relaxed.sep = (E.relaxed.sep || 0) + 1; }
    if (!list.length && type === 'Music') { relax = { sep: true, cap: true }; list = eligible(type, relax); if (list.length) E.relaxed.cap = (E.relaxed.cap || 0) + 1; }
    if (!list.length) { E.gaps[type] = 'nothing eligible'; return null; }
    delete E.gaps[type]; const it = list[0];
    return { id: it.id, title: it.title, artist: it.artist, type: it.type, len: it.len, folder: it.folder, explicit: it.explicit, why: '' };
  }
  function fill() {
    let guard = 0;
    while (E.queue.length < 7 && guard++ < 40) {
      const c = clockNow(); if (!c.clock || !c.clock.slots.length) break;
      const slotType = c.clock.slots[E.slot % c.clock.slots.length]; const n = E.slot % c.clock.slots.length + 1; E.slot++;
      const it = pick(slotType); if (!it) continue;
      it.qid = uid(); it.why = it.why || ('slot ' + n + ' · ' + c.clock.name + ' · ' + c.why); E.queue.push(it);
    }
  }
  function advance(manual) {
    if (!E.queue.length) fill();
    const n = E.queue.shift(); if (!n) { E.np = null; return; }
    E.plays.push({ id: n.id, artist: n.artist, type: n.type, folder: n.folder, t: E.simNow });
    E.plays = E.plays.slice(-300); E.np = n; E.el = 0; fill();
  }
  function etaList() { let t = E.simNow + Math.max(0, ((E.np ? E.np.len : 0) - E.el)) * 1000; return E.queue.map((q) => { const o = Object.assign({}, q, { eta: t }); t += q.len * 1000; return o; }); }

  /* ───────── status / health / server / listeners (all SIMULATED) ───────── */
  function status() {
    const q = etaList(), ns = nextShow(), c = clockNow();
    const health = {}; SERVICES.forEach(([k]) => { health[k] = Object.assign({}, E.svc[k]); });
    return { sim: true, onAir: E.on && E.kill === 'off', source: E.liveDj ? 'live' : E.safety ? 'safety' : 'autodj', mode: E.mode, killSwitch: E.kill,
      nowPlaying: E.np ? { id: E.np.id, title: E.np.title, artist: E.np.artist, type: E.np.type, elapsed: Math.floor(E.el), length: E.np.len } : null,
      next: q[0] ? { title: q[0].title, artist: q[0].artist, type: q[0].type } : null, queue: q, liveDj: { connected: E.liveDj, name: E.liveDj ? 'DJ (simulated)' : '' }, safetyLoop: E.safety,
      health, clock: { name: c.clock ? c.clock.name : '', why: c.why }, nextShow: ns ? { name: ns.show.name, inMin: ns.total } : null, serverTime: new Date(E.simNow).toISOString() };
  }
  function server() {
    const up = (Date.now() - E.bootAt) / 1000, r = (s) => { let x = Math.sin(s) * 10000; return x - Math.floor(x); };
    const k = Math.floor(Date.now() / 5000);
    return { sim: true, cpu: Math.round(8 + r(k) * 14 + (E.on ? 10 : 0)), ramUsedMb: Math.round(410 + r(k + 3) * 60 + (E.on ? 120 : 0)), ramTotalMb: 2048, diskUsedGb: 14.2, diskTotalGb: 45, load: +(0.1 + r(k + 5) * 0.4 + (E.on ? 0.3 : 0)).toFixed(2), uptimeSec: Math.floor(up) };
  }
  function listeners(range) {
    const n = range === '30d' ? 30 : range === '7d' ? 28 : 24, seedBase = range === 'today' ? 7 : range === '7d' ? 11 : 13;
    const r = (i) => { const x = Math.sin(i * 12.9898 + seedBase * 78.233) * 43758.5453; return x - Math.floor(x); };
    const hist = []; for (let i = 0; i < n; i++) { const w = range === 'today' ? Math.sin((i - 6) / 24 * Math.PI * 2) * 0.5 + 0.55 : 0.6 + 0.3 * Math.sin(i / 3); hist.push({ t: i, n: Math.max(0, Math.round((4 + w * 14) * (0.6 + r(i) * 0.8))) }); }
    const now = E.on && E.kill === 'off' && Date.now() > E.iceDownUntil ? Math.max(0, Math.round(5 + Math.sin(Date.now() / 20000) * 3 + (E.liveDj ? 4 : 0))) : 0;
    return { sim: true, now, peak24h: Math.max(...hist.map((h) => h.n)), countries: 4, today: hist.reduce((a, b) => a + b.n, 0), history: hist };
  }
  function backup() { const d = new Date(); const next = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate(), 4, 10)); if (next <= d) next.setUTCDate(next.getUTCDate() + 1); return { sim: true, last: E.backupLast || null, next: next.toISOString(), sizeMb: E.backupLast ? 38 : 0, ok: !!E.backupLast }; }

  /* ───────── tick ───────── */
  let lastTick = Date.now(), ticks = 0;
  function tick() {
    const now = Date.now(), dt = (now - lastTick) / 1000; lastTick = now; ticks++;
    if (E.on && E.kill === 'off') { E.simNow += dt * 1000 * E.speed; if (!E.liveDj && E.np) { E.el += dt * E.speed; if (E.el >= E.np.len) advance(); } }
    else E.simNow += dt * 1000;
    SERVICES.forEach(([k]) => { const s = E.svc[k]; if (s.s === 'ok') s.ms = Math.max(2, Math.min(90, s.ms + Math.round((Math.random() - 0.5) * 8))); });
    E.svc.icecast.s = now < E.iceDownUntil ? 'down' : 'ok'; E.svc.autodj.s = now < E.autodjDownUntil ? 'down' : (E.svc.autodj.s === 'down' ? 'ok' : E.svc.autodj.s);
    E.svc.live = E.liveDj ? { s: 'ok', ms: 12, note: 'DJ connected (simulated)' } : { s: 'idle', ms: 0, note: 'no DJ connected' };
    if (E.on && !E.started) E.started = now;
    if (E.started && now - E.started > 40000 && !E.scriptedHosts) { E.scriptedHosts = true; E.svc.hosts = { s: 'warn', ms: 900, note: 'host pipeline lagging (scripted demo event)' }; alert('hosts-lag', 'warn', 'Host voice pipeline is lagging', 'Scripted DEMO event: the engine marked the hosts service as slow so you can see the Boss propose a fix.'); }
    if (ticks % 30 === 0) { E.watch.unshift({ t: now, what: 'checked icecast, autodj, api' + (E.svc.hosts.s === 'warn' ? ' · hosts slow, noted' : ' · all ok'), acted: false }); E.watch.length = 20; }
    W.emit('engine', null); if (enabled && W.pollStatus && !document.hidden) W.pollStatus();
  }
  let timer = null;
  function setEnabled(v) {
    enabled = !!v; LS.set('engine', enabled); clearInterval(timer); timer = null;
    if (enabled) { fill(); lastTick = Date.now(); timer = setInterval(tick, 1000); } else { E.on = false; }
    W.renderConn && W.renderConn(); W.pollStatus && W.pollStatus(); W.loadListeners && W.loadListeners(); W.emit('engine-toggle', enabled);
  }

  /* ───────── commands ───────── */
  function command(key, body) {
    body = body || {};
    const done = (msg, bad) => { audit('owner', 'cmd ' + key + (body.kind ? ' ' + body.kind : ''), msg); return msg; };
    switch (key) {
      case 'start': if (E.kill === 'offair') return done('kill switch is on — press RESTORE first'); E.on = true; if (!E.np) { fill(); advance(); } return done('simulated station started');
      case 'stop': E.on = false; return done('simulated station stopped');
      case 'skip': if (!E.on) return done('station is not running'); advance(true); return done('skipped to “' + (E.np ? E.np.title : '—') + '”');
      case 'trigger': {
        const kind = body.kind, map = { break: 'Host break', skit: 'Skit', promo: 'Promo', id: 'Station ID', 'show-intro': 'Promo', jingle: 'Jingle' };
        let it = null;
        if (kind === 'show') { const sh = D.schedule.find((s) => s.id === body.showId); if (!sh) return done('no such show'); it = { id: 'show-' + uid(), title: 'SHOW: ' + sh.name, artist: 'whole show queued', type: 'Show', len: 90, why: 'manual trigger' }; }
        else { it = pick(map[kind] || 'Promo'); if (!it) return done((kind === 'break' ? 'no host is enabled — turn one on in HOSTS' : 'nothing eligible for “' + kind + '” in the library')); it = Object.assign({}, it, { why: 'manual trigger' }); }
        it.qid = uid(); E.queue.unshift(it); E.lastTrigger = kind; return done('queued ' + kind + ' next: “' + it.title + '”');
      }
      case 'mode': E.mode = ['normal', 'safe', 'max'].includes(body.mode) ? body.mode : 'normal'; return done('mode ' + E.mode);
      case 'autofix': { const r = W.boss ? W.boss.autofix() : 'no Boss loaded'; return done(r); }
      case 'reconnect': return done('source reconnect pinged (simulated)');
      case 'restart-autodj': E.svc.autodj.s = 'down'; E.autodjDownUntil = Date.now() + 4000; return done('AutoDJ restarting (simulated, 4 s)');
      case 'skip-bad': if (!E.on) return done('station is not running'); advance(true); return done('skipped the current track');
      case 'safety-loop': E.safety = !!body.on; return done('safety loop ' + (E.safety ? 'ON' : 'OFF'));
      case 'restart-icecast': if (!body.confirm) return done('needs confirm'); E.iceDownUntil = Date.now() + 5000; return done('Icecast restarting (simulated, listeners drop for 5 s)');
      case 'killswitch': if (body.level === 'cut-live') { E.liveDj = false; return done('live source and mic cut'); } if (body.level === 'off-air') { E.kill = 'offair'; return done('OFF AIR'); } E.kill = 'off'; return done('restored');
      case 'live-go': E.liveDj = true; return done('live DJ mode ON (simulated). AutoDJ bed ducked.');
      case 'live-handback': E.liveDj = false; return done('handed back to AutoDJ');
      case 'queue-add': { const it = D.library.find((x) => x.id === body.trackId); if (!it) return done('no such track'); const q = { qid: uid(), id: it.id, title: it.title, artist: it.artist, type: it.type, len: it.len, folder: it.folder, why: 'added by owner' }; if (body.position === 'end') E.queue.push(q); else E.queue.unshift(q); return done('queued “' + it.title + '” ' + (body.position === 'end' ? 'at the end' : 'next')); }
      case 'queue-remove': E.queue = E.queue.filter((q) => q.qid !== body.qid); fill(); return done('removed from queue');
      case 'queue-move': { const i = E.queue.findIndex((q) => q.qid === body.qid), j = i + (body.delta || 0); if (i < 0 || j < 0 || j >= E.queue.length) return done('cannot move'); const [x] = E.queue.splice(i, 1); E.queue.splice(j, 0, x); return done('moved'); }
      case 'queue-fill': E.queue.length = Math.min(E.queue.length, 2); fill(); return done('queue refilled from the clock');
      default: return done('unknown command (' + key + ')');
    }
  }
  function ack(id, how) { const a = E.alerts.find((x) => x.id === id); if (a) { a.cleared = true; audit('boss', 'cleared alert: ' + a.title, how || 'ok'); } }

  W.engine = {
    enabled: () => enabled, set: setEnabled, on: () => enabled && !W.connected, state: E, status, server, listeners, backup, command, audit, alert, ack, fill, clockNow, showNow, nextShow, isExplicitWindow, localParts, toMin,
    setSpeed: (n) => { E.speed = n; }, services: SERVICES, resetHosts() { E.svc.hosts = { s: 'ok', ms: 14, note: '' }; }
  };
  /* when connected the engine never runs */
  if (W.connected) { enabled = false; } else if (enabled) { fill(); timer = setInterval(tick, 1000); }
})();
