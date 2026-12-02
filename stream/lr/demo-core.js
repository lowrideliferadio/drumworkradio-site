/* Drum Work Radio — DEMO station core (browser only).
   Answers the Lowride station API's core routes (nowplaying, kill, skip, ops/*, queue, library, schedule, playblocks,
   rules, events, listeners, history, audit, health) from a small SIMULATED station kept in this browser, with the same
   response shapes the real server sends (see API-CONTRACT.md). Nothing is broadcast, no audio plays, every number is a
   made-up sample. Also provides a tiny `window.DWS` stand-in that lr/mock.js (AI host / Boss / videos demo) reads.
   Loaded only for the stream page; used only while stream/config.js has no API_BASE. */
(function () {
  'use strict';
  const ST = window.DW_STATION || {}, IDN = ST.IDENTITY || {};
  const NAME = IDN.NAME || 'Drum Work Radio';
  const H = IDN.HOSTS && IDN.HOSTS.length ? IDN.HOSTS : [{ id: 'h1', name: 'Host One' }, { id: 'h2', name: 'Host Two' }];
  const KEY = (IDN.STORAGE_PREFIX || 'dw') + '_lr_core_v1';
  const now = () => Date.now() / 1000;
  const DAYS = 'mon,tue,wed,thu,fri,sat,sun';
  const T = [
    ['Cinder Pad Groove', 'Sample Artist A', 'music', 252, -9.8, 92], ['Rim Shot Sunrise', 'Sample Artist B', 'music', 228, -11.2, 88],
    ['Snare Parade', 'Sample Artist C', 'music', 261, -13.6, 96], ['Half-Time Hustle', 'Sample Artist A', 'music', 216, -10.4, 101],
    ['Kick Drum Weather', 'Sample Artist D', 'music', 238, -12.1, 84], ['Hi-Hat Harbor', 'Sample Artist B', 'music', 249, -14.9, 78],
    ['Brush Stroke Boulevard', 'Sample Artist C', 'music', 245, -10.9, 94], ['Ghost Note Lane', 'Sample Artist D', 'music', 233, -9.1, 90],
    ['Station ID 04', NAME, 'id', 9, -15.5, null], ['Promo – Weekend Mix', NAME, 'promo', 30, -16.8, null],
    ['Jingle – Sweeper 02', NAME, 'jingle', 6, -13.0, null], ['Airhorn', 'Sound FX', 'sfx', 2, -12.0, null],
    ['Fakebrand Tire Co. (demo ad)', 'Commercial', 'commercial', 30, -15.9, null], ['Weekend Recap', 'News Desk', 'news', 95, -17.2, null],
    ['Interview – Guest Drummer (sample)', NAME, 'interview', 412, -18.4, null], ['Late Groove', 'Sample Artist A', 'music', 274, -11.7, 82]];
  const LIB = T.map((t, i) => ({ id: i + 1, title: t[0], artist: t[1], type: t[2], duration: t[3], lufs: t[4], gain_db: -16 - t[4], bpm: t[5], plays: 40 - i * 2, added_at: now() - i * 86400 * 0.9 }));
  const SHOWS = [['Overnight Loops', DAYS, 0, 360, '#3A3F55', 'AutoDJ', 'Standard Rotation'], ['Morning Groove', 'mon,tue,wed,thu,fri', 360, 600, '#3A8DFF', 'AutoDJ', 'Standard Rotation'],
    ['Midday Mix', 'mon,tue,wed,thu,fri', 600, 900, '#7A5CFF', 'AutoDJ', 'Weekend Mix'], ['Afternoon Drive', 'mon,tue,wed,thu,fri', 900, 1140, '#CCA847', H[0].name, 'Afternoon Drive'],
    ['Daily Request Show', DAYS, 1140, 1260, '#EC50A3', H[0].name, 'Request Hour'], ['Late Night Loops', DAYS, 1260, 1440, '#2D8C6A', 'AutoDJ', 'Late Night Loops'],
    ['Saturday Drum Lab', 'sat', 360, 1140, '#ED7334', 'Guest DJs', 'Weekend Mix'], ['Sunday Session', 'sun', 360, 1140, '#E0281D', (H[1] || H[0]).name, 'Weekend Mix']]
    .map(([name, days, start_min, end_min, color, host, playblock], i) => ({ id: i + 1, name, days, start_min, end_min, color, host, playblock }));
  const PBS = [['Standard Rotation', 'music,music,id,music,promo'], ['Afternoon Drive', 'music,jingle,music,id,music,commercial'], ['Request Hour', 'music,music,jingle'],
    ['Late Night Loops', 'music,music,music,id'], ['Weekend Mix', 'music,jingle,music,music,promo,id']].map(([name, s], i) => ({ id: i + 1, name, slots: s.split(',').map((type) => ({ type })) }));
  const FRESH = () => ({ mode: 'normal', safety: false, queue: [], qseq: 1, shows: SHOWS, seq: SHOWS.length + 1, edits: {},
    rules: { artist_min: 60, title_min: 180, album_min: 30, type_exempt: ['id', 'jingle', 'sfx', 'promo', 'commercial'] },
    events: [{ name: 'Top-of-hour Station ID', kind: 'hourly', minute: 0, type: 'id', enabled: 1 }, { name: 'Spot break :30', kind: 'hourly', minute: 30, type: 'commercial', enabled: 1 }],
    hist: [], audit: [], rot: {}, pls: [{ id: 1, name: 'Sample Set A', tracks: [1, 3, 5, 7] }, { id: 2, name: 'Sample Set B', tracks: [2, 4, 6, 8] }], plseq: 3,
    mac: { A: { title: 'Sample deck A', playing: false, killed: false }, B: { title: 'Sample deck B', playing: false, killed: false }, live: false, mic: false }, site: null, siteHist: [], siteSeq: 1 });
  let S; try { S = JSON.parse(localStorage.getItem(KEY) || 'null'); } catch (e) { S = null; }
  S = Object.assign(FRESH(), S || {});
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) {} };
  /* ---- the simulated "now playing" (not stored: starts mid-track on every page load) ---- */
  const MUSIC = LIB.filter((t) => t.type === 'music');
  let cur = MUSIC[0], t0 = now() - 37, rot = 1; const plays = [];
  const trk = (id) => LIB.find((t) => String(t.id) === String(id));
  const tOf = (t) => { const o = Object.assign({}, t, S.edits[t.id] || {}); o.type = String(o.type || 'music').toLowerCase(); o.duration = o.duration || o.len || 210; o.artist = o.artist || ''; o.added_at = o.added_at || now(); return o; };
  function pickNext() {
    if (S.queue.length) { const q = S.queue.shift(); return trk(q.track_id) || MUSIC[rot++ % MUSIC.length]; }
    const nx = MUSIC[rot++ % MUSIC.length]; return nx;
  }
  function advance(why) {
    plays.push({ title: cur.title, artist: cur.artist, at: now() });
    S.hist.unshift({ ts: now(), kind: 'track', title: cur.title, artist: cur.artist, duration: cur.duration, listeners: L() });
    S.hist = S.hist.slice(0, 60); cur = pickNext(); t0 = now(); save();
  }
  const tick = () => { while (now() - t0 > cur.duration) { t0 += cur.duration; advance(); } };
  const L = () => S.mode === 'off' ? 0 : Math.max(2, Math.round(6 + 2.2 * Math.sin(now() / 37) + 1.4 * Math.sin(now() / 11)));
  const PEAK = 14, ALLT = 31;
  const curShow = () => { const d = new Date(new Date().toLocaleString('en-US', { timeZone: 'America/Chicago' })), m = d.getHours() * 60 + d.getMinutes(), wd = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'][d.getDay()]; return S.shows.find((s) => s.days.includes(wd) && s.start_min <= m && m < s.end_min); };
  const audit = (action, detail) => { S.audit.unshift({ ts: now(), actor: 'dashboard', action, detail: detail || '' }); S.audit = S.audit.slice(0, 40); save(); };
  const hist = (kind, title) => { S.hist.unshift({ ts: now(), kind, title, listeners: L() }); save(); };
  if (!S.hist.length) { for (let i = 1; i <= 6; i++) { const t = MUSIC[(MUSIC.length - i) % MUSIC.length]; S.hist.push({ ts: now() - i * 240, kind: 'track', title: t.title, artist: t.artist, duration: t.duration, listeners: 6 }); } }
  const nowObj = () => { tick(); const c = tOf(cur); return { title: c.title, artist: c.artist, type: c.type, duration: c.duration, elapsed: Math.floor(now() - t0), track_id: c.id }; };
  const qRows = () => S.queue.map((q) => { const t = tOf(trk(q.track_id) || LIB[0]); return { id: q.id, qid: q.id, track_id: t.id, title: t.title, artist: t.artist, type: t.type, duration: t.duration, source: 'manual' }; });
  function upcoming() {
    tick(); const c = tOf(cur), rows = qRows(), t = now() + (c.duration - (now() - t0)); let eta = t;
    const up = rows.map((r, i) => { const o = Object.assign({}, r, { role: i === 0 ? 'next' : 'queued', source_kind: 'owner', source_label: 'Owner queue', eta }); eta += r.duration; return o; });
    const fc = []; let k = rot; for (let i = 0; i < 4; i++) { const m = tOf(MUSIC[k++ % MUSIC.length]); fc.push({ track_id: m.id, title: m.title, artist: m.artist, type: m.type, duration: m.duration, role: 'forecast', source_kind: 'auto', source_label: 'AutoDJ', eta }); eta += m.duration; }
    return { now: Object.assign({}, nowObj(), { source_kind: 'auto', source_label: 'AutoDJ' }), upcoming: up, forecast: fc };
  }
  const startOf = Date.now() / 1000 - 3 * 3600;
  function samples() {
    const out = [], n0 = now();
    for (let i = 0; i < 288; i++) { const t = n0 - 24 * 3600 + i * 300, d = new Date(t * 1000), hrs = ((d.getUTCHours() - 6 + 24) % 24) + d.getUTCMinutes() / 60;
      const v = 180 + 420 * Math.exp(-((hrs - 8) ** 2) / 6) + 560 * Math.exp(-((hrs - 17.3) ** 2) / 4.5) + 300 * Math.exp(-((hrs - 12.5) ** 2) / 8) - 120 * Math.exp(-((hrs - 3.5) ** 2) / 5);
      out.push({ ts: t, listeners: Math.max(1, Math.round(v * 0.011 + 0.5 * Math.sin(i * 0.37))) }); }
    out[out.length - 1].listeners = L(); return out;
  }
  const mounts = () => ({ stream: { listeners: Math.ceil(L() * 0.8), bitrate: 128 }, 'stream.aac': { listeners: Math.floor(L() * 0.2), bitrate: 96 } });

  const mac = () => ({ connected: true, demo: true, name: 'Demo Mac (simulated)', status: { decks: { A: Object.assign({}, S.mac.A), B: Object.assign({}, S.mac.B) }, live: { on: !!S.mac.live, state: S.mac.live ? 'sim live' : 'sim ready' }, mic: !!S.mac.mic } });
  const SITE_DEF = () => ({ version: 1, station: NAME, tagline: 'Live demo · nothing is broadcast', hero_text: '', banner: { enabled: false, text: '', link: '' },
    seo: { title: NAME, description: NAME + ' — demo settings' },
    theme: { scheme: 'chrome-blue', accent: '#2f8bff', accent2: '#53f0ff', bg: '#05080f', vfd: { nightrider: '#53f0ff', multicd: '#9fe6ff', stack: '#43d8ff', touch: '#2f8bff' }, onair: '#FFD400', ink: '#eef1f7', mute: '#9aa3b5', link: '#8fc3ff', foot: '#6f7789', line: '#ffffff', line_op: 8 },
    decks: { enabled: ['nightrider', 'multicd', 'stack', 'touch'], default: 'nightrider' },
    presets: [{ label: 'LIVE', target: 'live' }, { label: 'SCHED', target: 'schedule' }, { label: 'REQ', target: 'requests' }, { label: 'RECENT', target: 'recent' }, { label: 'MAP', target: 'map' }, { label: 'SOCIAL', target: 'socials' }],
    socials: [{ label: 'Instagram', url: '' }, { label: 'TikTok', url: '' }, { label: 'YouTube', url: '' }], logo: '',
    background: { same: true, desktop: { type: 'preset', preset: 'black-flake', color: '#000000', color2: '#2a0845', angle: 160, url: '', dim: 0, blur: 0, overlay: '#000000', overlay_op: 0 }, mobile: { type: 'preset', preset: 'black-flake', color: '#000000', color2: '#2a0845', angle: 160, url: '', dim: 0, blur: 0, overlay: '#000000', overlay_op: 0 } },
    video: { enabled: true, shuffle: false, loop: true }, schedule_note: '', fonts: {}, labels: {}, borders: {} });
  const DEMOTXT = 'DEMO: simulated, nothing on a real server was touched.';
  const opRes = (op) => ({ rebuffer: 'rebuffered (simulated)', reconnect: 'source reconnected (simulated)', restart_autodj: 'AutoDJ restarted (simulated)', restart_icecast: 'Icecast restarted (simulated)', safety_on: 'safety loop ON (simulated)', safety_off: 'safety loop OFF (simulated)', skip: 'track skipped (simulated)' }[op] || 'done (simulated)');
  function route(M, p, q, b) {
    let m;
    if (p === '/api/nowplaying') { const sh = curShow(); return { demo: true, station: NAME, on_air: S.mode !== 'off', mode: S.mode, source: 'autodj', live: false, now: nowObj(), listeners: L(), peak_today: PEAK, peak_all_time: ALLT, show: sh ? sh.name : '—', streams: { mp3: '', aac: '', hls: '' } }; }
    if (p === '/api/air/upcoming') return upcoming();
    if (p === '/api/health') return { demo: true, ok: true, icecast: S.mode !== 'off', liquidsoap: true, mode: S.mode, live_connected: false, listeners: L(), peak_today: PEAK, load: [0.06, 0.05, 0.04], time: now(), mounts: mounts() };
    if (p === '/api/kill') { if (M === 'POST') { const st = b.stage; S.mode = st === 'off' ? 'off' : st === 'safe' ? 'safe' : 'normal';
        hist('kill', st === 'restore' ? 'RESTORE: normal operation (demo)' : st === 'safe' ? 'KILL (safe): live + mic cut, AutoDJ on air (demo)' : 'KILL (off): outputs stopped (demo)'); audit('kill:' + st, 'dashboard'); }
      return { mode: S.mode, live_connected: false, demo: true }; }
    if (p === '/api/skip') { advance('skip'); audit('skip'); return { ok: true, demo: true }; }
    if (p === '/api/ops/health') { const off = S.mode === 'off';
      return { demo: true, buffer: { level: S.mode === 'normal' ? 'normal' : 'safe', burst_bytes: 131072, burst_seconds: 8.2 }, encoder_kbps: { stream: off ? 0 : 128.4, 'stream.aac': off ? 0 : 96.1 }, log: { catchup: 0, icecast_errors: 0 }, listeners: L(),
        system: { load: [0.21, 0.18, 0.12], cpus: 2, mem: { used_mb: 612, total_mb: 2048 } }, liquidsoap: { uptime: Math.floor(now() - startOf), forced_safety: S.safety } }; }
    if (p === '/api/ops/autofix' && M === 'POST') { audit('ops:autofix'); return { demo: true, fixed: true, steps: [{ step: 'rebuffer', ok: true, result: 'rebuffered (simulated)' }, { step: 'reconnect', ok: true, result: 'source reconnected (simulated)' }, { step: 'health', ok: true, result: DEMOTXT }] }; }
    if ((m = p.match(/^\/api\/ops\/([a-z_]+)$/)) && M === 'POST') { const op = m[1]; if (op === 'safety_on') S.safety = true; if (op === 'safety_off') S.safety = false; if (op === 'skip') advance('skip'); audit('ops:' + op); save(); return { demo: true, ok: true, op, result: opRes(op) }; }
    if (p === '/api/audit') return S.audit;
    if (p === '/api/history') return S.hist.slice(0, +q.get('limit') || 40);
    if (p === '/api/listeners') return { demo: true, current: L(), peak_today: PEAK, peak_all_time: ALLT, samples: samples() };
    if (p === '/api/queue/order' && M === 'PUT') { const o = (b.order || []).map(String); S.queue.sort((a, c) => o.indexOf(String(a.id)) - o.indexOf(String(c.id))); save(); return { ok: true }; }
    if ((m = p.match(/^\/api\/queue\/(\d+)$/)) && M === 'DELETE') { S.queue = S.queue.filter((x) => String(x.id) !== m[1]); save(); return { ok: true }; }
    if (p === '/api/queue') { if (M === 'POST') { const row = { id: S.qseq++, track_id: b.track_id }; if (b.position === 0) S.queue.unshift(row); else S.queue.push(row); save(); return { ok: true, id: row.id }; } return qRows(); }
    if (p === '/api/library/tree') { const types = [['music', 'Music'], ['sfx', 'Sound FX'], ['jingle', 'Jingle'], ['promo', 'Promo'], ['id', 'Station ID'], ['news', 'News'], ['commercial', 'Commercial'], ['interview', 'Interview']];
      const lib = LIB.map(tOf); return { demo: true, total: lib.length, media_types: types.map(([type, label]) => ({ type, label, count: lib.filter((t) => t.type === type).length })), recent: { 1: 2, 7: 8, 30: lib.length },
        playlists: S.pls.map((x) => ({ id: x.id, name: x.name, n: x.tracks.length })), storage: { used_bytes: 42e6, quota_bytes: 1e9 }, host_segments: { count: 0 } }; }
    if (p === '/api/library' && M === 'GET') { let r = LIB.map(tOf); const ty = q.get('type'), s = (q.get('q') || '').toLowerCase(), pl = q.get('playlist_id') || q.get('playlist'), rc = +q.get('recent_days') || +q.get('recent') || 0;
      if (q.get('hosts') === '1' || q.get('hosts') === 'true') return [];
      if (ty) r = r.filter((t) => t.type === ty); if (s) r = r.filter((t) => (t.title + ' ' + t.artist).toLowerCase().includes(s));
      if (pl) { const P = S.pls.find((x) => String(x.id) === String(pl)); r = r.filter((t) => P && P.tracks.includes(t.id)); } const lim = +q.get('limit') || 0; if (rc) r = r.filter((t) => t.added_at > now() - rc * 86400); return lim ? r.slice(0, lim) : r; }
    if ((m = p.match(/^\/api\/library\/(\d+)$/))) { const id = +m[1]; if (M === 'PATCH') { S.edits[id] = Object.assign(S.edits[id] || {}, b); save(); } const t = LIB.find((x) => x.id === id); return t ? tOf(t) : {}; }
    if (p === '/api/schedule') { const sh = curShow(); return { shows: S.shows, current: sh, tz: 'America/Chicago' }; }
    if (p === '/api/shows' && M === 'POST') { const s = Object.assign({ id: S.seq++, name: 'New show', days: DAYS, start_min: 0, end_min: 60, color: '#3A8DFF', host: 'AutoDJ', playblock: '' }, b, {}); s.id = S.seq - 1; S.shows = S.shows.concat([s]); save(); audit('shows:add', s.name); return s; }
    if ((m = p.match(/^\/api\/shows\/(\d+)$/))) { const id = +m[1]; if (M === 'DELETE') S.shows = S.shows.filter((s) => s.id !== id); else if (M === 'PATCH' || M === 'PUT') S.shows = S.shows.map((s) => s.id === id ? Object.assign({}, s, b, { id }) : s); save(); audit('shows:' + M.toLowerCase(), String(id)); return { ok: true }; }
    if (p === '/api/playblocks') return PBS;
    if (p === '/api/rules') { if (M === 'PUT') { S.rules = Object.assign({}, S.rules, b); save(); audit('rules:save'); } return S.rules; }
    if (p === '/api/events') return S.events;

    /* ---- studio remote (phone console): state, play now, jingles, rotation, playlists ---- */
    if (p === '/api/remote/state') { const u = upcoming(), sh = curShow(), n = nowObj();
      return { demo: true, now: route('GET', '/api/nowplaying', q, {}), remaining: Math.max(0, n.duration - n.elapsed), queue: u.upcoming, upcoming: u.forecast,
        history: S.hist.filter((h) => h.kind === 'track').slice(0, 25).map((h) => ({ ts: h.ts, title: h.title, artist: h.artist, type: 'music', source: 'autodj', listeners: h.listeners })),
        listeners: { current: L(), peak_today: PEAK, peak_all_time: ALLT }, air: { mode: S.mode, live_connected: false, liquidsoap: true, icecast: S.mode !== 'off' }, rotation: S.rot || {}, show: sh || null, studio: mac() }; }
    if (p === '/api/remote/playnow' && M === 'POST') { if (b.qid) { const i = S.queue.findIndex((x) => String(x.id) === String(b.qid)); if (i < 0) throw new Error('not in queue'); S.queue.unshift(S.queue.splice(i, 1)[0]); }
      else if (b.track_id && trk(b.track_id)) S.queue.unshift({ id: S.qseq++, track_id: b.track_id }); else throw new Error('track_id or qid required'); advance('playnow'); audit('playnow', String(b.track_id || b.qid)); return { ok: true }; }
    if (p === '/api/remote/jingle' && M === 'POST') { const ty = b.type || 'jingle', pool = LIB.filter((t) => t.type === ty); if (!pool.length) throw new Error('no ' + ty + ' in the library'); const t = b.track_id ? trk(b.track_id) : pool[Math.floor(now() / 7) % pool.length];
      S.queue.unshift({ id: S.qseq++, track_id: t.id }); if (b.now) advance('jingle'); audit('jingle', t.title); save(); return { ok: true, track: { id: t.id, title: t.title, type: t.type } }; }
    if (p === '/api/rotation' && M === 'PUT') { S.rot = (b.playblock_id || b.playlist_id) ? { playblock_id: b.playblock_id || null, playlist_id: b.playlist_id || null, until: b.hours ? now() + b.hours * 3600 : null, by: 'demo-owner' } : {}; audit('rotation', JSON.stringify(S.rot)); save(); return S.rot; }
    if (p === '/api/playlists' && M === 'POST') { const x = { id: S.plseq++, name: String(b.name || 'New playlist').slice(0, 60), tracks: [] }; S.pls.push(x); save(); return { id: x.id, name: x.name }; }
    if (p === '/api/playlists') return S.pls.map((x) => ({ id: x.id, name: x.name, n: x.tracks.length, secs: x.tracks.reduce((a, id) => a + ((trk(id) || {}).duration || 0), 0) }));
    if ((m = p.match(/^\/api\/playlists\/(\d+)(?:\/(tracks|order)(?:\/(\d+))?)?$/))) { const x = S.pls.find((y) => y.id === +m[1]); if (!x) throw new Error('no playlist');
      if (m[2] === 'tracks' && M === 'POST') { if (!x.tracks.includes(+m[3])) x.tracks.push(+m[3]); save(); return { ok: true }; }
      if (m[2] === 'tracks' && M === 'DELETE') { x.tracks = x.tracks.filter((i) => i !== +m[3]); save(); return { ok: true }; }
      if (m[2] === 'order' && M === 'PUT') { const o = (b.order || []).map(Number); x.tracks.sort((a, c) => o.indexOf(a) - o.indexOf(c)); save(); }
      else if (M === 'PATCH') { x.name = String(b.name || x.name).slice(0, 60); save(); return { ok: true }; }
      else if (M === 'DELETE') { S.pls = S.pls.filter((y) => y !== x); save(); return { ok: true }; }
      return { id: x.id, name: x.name, tracks: x.tracks.map((id, i) => Object.assign({ pos: i }, tOf(trk(id) || LIB[0]))) }; }
    /* ---- simulated Mac studio app (demo): decks, GO LIVE, mic. Nothing is sent anywhere. ---- */
    if (p === '/api/studio' && M === 'GET') return mac();
    if (p === '/api/studio/cmd' && M === 'POST') { const c = String(b.cmd || ''), d = S.mac[b.deck];
      if (/^deck\./.test(c) && d) { if (c === 'deck.play') { d.playing = true; d.killed = false; } else if (c === 'deck.stop') d.playing = false; else if (c === 'deck.kill') { d.playing = false; d.killed = true; } }
      else if (c === 'golive.start') S.mac.live = true; else if (c === 'golive.stop') S.mac.live = false; else if (c === 'mic.on') S.mac.mic = true; else if (c === 'mic.off') S.mac.mic = false;
      audit('studio:' + c); save(); try { window.dispatchEvent(new Event('dw-studio')); } catch (e) {} return { ok: true, demo: true, detail: S.mac.live && c === 'golive.start' ? 'SIM LIVE: nothing is broadcast' : 'DEMO: simulated Mac, nothing was sent' }; }
    if (p === '/api/studio/link' && M === 'POST') return { ok: false, demo: true, detail: 'DEMO: there is no real Mac link in the demo.' };
    if (p === '/api/studio/ack' && M === 'POST') return { ok: true, demo: true };
    /* ---- homepage settings (public site look) kept in this browser ---- */
    if (p === '/api/site' && M === 'GET') return { config: S.site || SITE_DEF(), defaults: SITE_DEF(), history: S.siteHist.map((h) => ({ id: h.id, ts: h.ts, actor: h.actor })), demo: true };
    if (p === '/api/site' && M === 'PUT') { S.siteHist.unshift({ id: S.siteSeq++, ts: now(), actor: 'demo-owner', config: S.site || SITE_DEF() }); S.siteHist = S.siteHist.slice(0, 30); S.site = b; audit('site:save (demo)'); save(); return b; }
    if (p === '/api/site/undo' && M === 'POST') { const h = b.hid ? S.siteHist.find((x) => x.id === +b.hid) : S.siteHist[0]; const hid = q.get('hid'); const hh = hid ? S.siteHist.find((x) => x.id === +hid) : h; if (!hh) throw new Error('nothing to undo'); S.site = hh.config; S.siteHist = S.siteHist.filter((x) => x.id < hh.id); save(); return S.site; }
    if (p === '/api/site/asset' && M === 'POST') throw new Error('DEMO: pictures are not stored in the demo');
    return undefined;
  }
  /* AI host / Boss / videos demo (lr/mock.js) reads this stand-in; there is no other station engine on this page */
  window.DWS = {
    D: { library: LIB, hosts: H, schedule: SHOWS.map((s) => ({ name: s.name, start: String(Math.floor(s.start_min / 60)).padStart(2, '0') + ':' + String(s.start_min % 60).padStart(2, '0') })), folders: [] },
    engine: { status: () => ({ nowPlaying: { title: cur.title, artist: cur.artist, len: cur.duration } }), state: { plays }, listeners: () => ({ now: L() }) },
    isSim: () => true,
    boss: {
      analyze: () => [],
      autofix: () => '',
      reply: (text) => { const t = String(text || '').toLowerCase();
        if (/wrong|problem|issue|health/.test(t)) return 'DEMO RULES: nothing is wrong. This is a simulated station (' + S.mode + ' mode, ' + S.queue.length + ' queued). Real checks run on the station server.';
        if (/fix/.test(t)) return 'DEMO RULES: nothing to fix, and nothing here can touch a real server.';
        return 'DEMO RULES: I only see the simulated station. Ask “what’s wrong?” or “fix it”.'; }
    },
    toast: () => {}
  };
  window.DW_DEMO_CORE = { route, reset() { localStorage.removeItem(KEY); location.reload(); }, state: () => S };
})();
