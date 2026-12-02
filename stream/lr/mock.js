/* Drum Work Radio — DEMO backend for the ported Lowride control-room screens.
   Used ONLY when stream/config.js has no API_BASE. It answers the same /api/... routes the real
   station API answers (see API-CONTRACT.md, section "Control-room routes"), from data kept in this
   browser. Everything it returns is labeled demo. No audio is broadcast, no AI model runs, no web
   research happens, no voice is produced. Small numbers only. */
(function () {
  'use strict';
  const IDN = (window.DW_STATION || {}).IDENTITY || {};
  const KEY = (IDN.STORAGE_PREFIX || 'dw') + '_lr_demo_v1';
  const now = () => Date.now() / 1000;
  const W = () => window.DWS || {};
  const D = () => (W().D || {});
  const hhmm = (t) => new Date(t * 1000).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit', timeZone: 'America/Chicago' });
  const uid = () => Math.random().toString(36).slice(2, 9);
  const DEF = {
    enabled: false, host: 'h1', min_gap: 20, max_gap: 40, show: true, shows_per_day: 12, explicit: false, humor_level: 2, skits: true, skit_min_gap: 45, skit_max_gap: 90,
    fx_intensity: 'light', skip_adapt: true, talk_bed: true, talk_bed_pct: 45, talk_bed_file: '', talk_show: true, talk_show_min: 5, talk_show_max: 12, talk_shows_per_day: 2, talk_show_callers: true,
    lunch_mix: true, lunch_start: '12:00', lunch_end: '13:00', lunch_days: [0, 1, 2, 3, 4, 5, 6], rush: true, rush_start: '17:00', rush_end: '18:00', rush_days: [0, 1, 2, 3, 4],
    countdown: true, countdown_size: 10, countdown_time: '19:00', countdown_days: [4], thug_mix: true, thug_time: '22:00', thug_days: [0, 1, 2, 3, 4, 5, 6],
    morning_mix: true, morning_time: '08:00', morning_days: [0, 1, 2, 3, 4, 5, 6], mimi_edition: '1.0', brain_model: 'rules', voice_engine: 'edge', tts_model: 'demo-tts', tts_voice: 'Aoede',
    break_every: 'random', shift: { h1: true, h2: false }, duo_freq: 85, lola_voice: 'Kore', et_voice: '', group_auto: false, group_every: 10,
    segments: { time: true, weather: true, news: true, spurs: true, nba: false, picks: true, tracks: true, drops: true, jokes: true }
  };
  const FEMALE_EDGE = ['en-US-AvaNeural', 'en-US-JennyNeural', 'en-US-AriaNeural', 'en-GB-LibbyNeural', 'en-AU-NatashaNeural'];
  const FEMALE_GEM = ['Aoede', 'Kore', 'Leda', 'Zephyr', 'Despina', 'Erinome', 'Sulafat'].map((id) => ({ id, label: id + ' (female)' }));
  let S;
  function load() {
    try { S = JSON.parse(localStorage.getItem(KEY) || 'null'); } catch (e) { S = null; }
    S = S || {};
    S.config = Object.assign({}, DEF, S.config || {});
    ['chat', 'notes', 'research', 'group', 'ideas', 'bank', 'mgrChat', 'mgrAudit', 'pending', 'videos', 'customHosts', 'favorites', 'history', 'avatars'].forEach((k) => { if (!Array.isArray(S[k])) S[k] = []; });
    S.locks = S.locks || {}; S.veto = S.veto || {}; S.mgr = Object.assign({ advanced: true, avatar: 'default' }, S.mgr || {});
  }
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) {} };
  load();

  /* ---------- helpers on top of the DW drafts + demo engine ---------- */
  function hosts() {
    const dh = (D().hosts || []).filter((h) => h.name);
    const base = dh.length ? dh : (IDN.HOSTS && IDN.HOSTS.length ? IDN.HOSTS : [{ id: 'h1', name: 'Host One' }, { id: 'h2', name: 'Host Two' }]);
    return base.map((h, i) => ({ id: h.id, name: String(h.name).replace(/\s*\(sample\)\s*/i, ''), voice: h.voice || FEMALE_EDGE[i % FEMALE_EDGE.length], style: 'warm', bio: h.persona || '', custom: false, engine: 'demo' }))
      .concat(S.customHosts.map((h) => Object.assign({ custom: true, engine: 'demo' }, h)));
  }
  function host() { const hs = hosts(); return hs.find((h) => h.id === S.config.host) || hs[0]; }
  function engState() { try { return W().engine && W().engine.status ? W().engine.status() : null; } catch (e) { return null; } }
  function sim() { try { return !!(W().isSim && W().isSim()); } catch (e) { return false; } }
  function np() { const s = engState(); return (s && s.nowPlaying) || null; }
  function library() { return (D().library || []).filter((x) => x.on !== false); }
  function music() { return library().filter((x) => /music/i.test(x.type || 'Music')); }
  const fmtNow = () => { const n = np(); return n ? '“' + n.title + '”' + (n.artist ? ' by ' + n.artist : '') : 'nothing (demo engine is off)'; };
  function roster() { const sh = S.config.shift || {}; return hosts().filter((h) => !h.custom).slice(0, 2).map((h, i) => ({ id: h.id, name: h.name, on: sh[h.id] !== undefined ? !!sh[h.id] : i === 0, voice: h.voice })); }
  function setlist(tab) {
    const size = tab === 'countdown' ? (S.config.countdown_size || 10) : 5;
    const pool = music().filter((t) => !(S.veto[tab] || []).includes(t.id));
    const L = S.locks[tab];
    let ids = L && L.ids ? L.ids : pool.map((t) => t.id);
    const tracks = ids.map((id) => library().find((t) => t.id === id)).filter(Boolean).slice(0, size).map((t, i) => ({ id: t.id, title: t.title, artist: t.artist || '', duration: t.len || 210, rank: tab === 'countdown' ? size - i : null, plays: 0, favorite: S.favorites.includes(t.id), reason: 'DEMO: picked from your library drafts in order (the real pick logic runs on the station).' }));
    return { tracks, locked: !!(L && L.locked), note: tracks.length ? 'DEMO setlist from your library drafts.' : 'Add music to the LIBRARY tab to build a set.', status: 'planned', mode: 'tracks' };
  }
  function setlists() { const c = S.config, o = {}; if (c.lunch_mix) o.lunch = setlist('lunch'); if (c.rush) o.rush = setlist('rush'); if (c.countdown) o.countdown = setlist('countdown'); if (c.thug_mix) o.thug = setlist('thug'); if (c.morning_mix) o.morning = setlist('morning'); return o; }
  function state() {
    const c = S.config, h = host();
    return {
      demo: true, config: c, host: { id: h.id, name: h.name, voice: h.voice }, busy: false,
      next_break: c.enabled ? now() + c.min_gap * 60 : null, next_skit: c.enabled && c.skits ? now() + c.skit_min_gap * 60 : null, show_times: [],
      last_air: null, history: S.history.slice(-8), picks: { w: 0, l: 0, recent: [] }, opinions: { w: 0, l: 0 },
      llm: { available: false, label: 'DEMO RULES · no AI model in demo' }, health: { incidents: [], ok: true },
      notes: S.notes, setlists: setlists(), favorites: S.favorites, talk_times: [], on_demand: S.cue || null, edition: c.mimi_edition,
      brain_model: 'rules', voice_engine: c.voice_engine, tts_model: c.tts_model, tts_voice: c.tts_voice,
      tts: { available: false, calls_today: 0, daily_limit: 0, cooling: false, groq_tts: false, note: 'demo: no voices are produced' },
      break_every: c.break_every, songs_since_break: 0,
      crew: { roster: roster(), on_shift: roster().filter((r) => r.on).map((r) => r.id), duo_freq: c.duo_freq, group_auto: c.group_auto, group_every: c.group_every, last_duo: null, ideas_pending: S.ideas.filter((i) => i.status === 'proposed').length },
      aheadq: []
    };
  }
  /* a short chime so preview buttons give feedback; no voice is synthesized */
  let CHIME = null;
  function chime() {
    if (CHIME) return CHIME;
    const sr = 22050, n = Math.floor(sr * 0.5), b = new ArrayBuffer(44 + n * 2), v = new DataView(b);
    const w = (o, s) => { for (let i = 0; i < s.length; i++) v.setUint8(o + i, s.charCodeAt(i)); };
    w(0, 'RIFF'); v.setUint32(4, 36 + n * 2, true); w(8, 'WAVEfmt '); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true); v.setUint32(24, sr, true); v.setUint32(28, sr * 2, true); v.setUint16(32, 2, true); v.setUint16(34, 16, true); w(36, 'data'); v.setUint32(40, n * 2, true);
    for (let i = 0; i < n; i++) { const t = i / sr, f = t < 0.18 ? 880 : 1320; v.setInt16(44 + i * 2, Math.sin(2 * Math.PI * f * t) * Math.exp(-t * 6) * 9000, true); }
    CHIME = URL.createObjectURL(new Blob([b], { type: 'audio/wav' })); return CHIME;
  }
  const SCRIPTS = {
    break: (h) => ['(DEMO SCRIPT, template only) That was ' + fmtNow() + '.', 'You are tuned to ' + stationName() + '. More music right after this.'],
    skit: (h) => ['(DEMO SKIT, template only) A short bit would go here, written by the station brain.', 'Fake sponsor read: “Brightside Snacks”, a made-up brand for the demo.'],
    show: (h) => ['(DEMO) Show intro: welcome in, the next hour is all yours.'],
    talk: (h) => ['(DEMO) Talk show opener. Topics come from your show notes and research.'],
    lunch: (h) => ['(DEMO) Lunch hour mix intro.'], rush: (h) => ['(DEMO) Five o’clock rush intro.'], countdown: (h) => ['(DEMO) Countdown starts now.'],
    thug: (h) => ['(DEMO) Late night loops intro.'], morning: (h) => ['(DEMO) Morning mix: easy wake-up tracks.'], spurs: (h) => ['(DEMO) Sports + picks segment.']
  };
  const script = (k) => (SCRIPTS[k] || SCRIPTS.break)(host().name);
  function stationName() { return IDN.NAME || (window.DW_THEME && DW_THEME.get && DW_THEME.get().text && DW_THEME.get().text.stationName) || 'the station'; }
  function hostReply(text) {
    const t = text.toLowerCase();
    if (/play|song|track|now/.test(t)) return 'Right now it is ' + fmtNow() + '. (DEMO RULES reply, not an AI.)';
    if (/shout|say|mention|talk about/.test(t)) { S.notes.push({ id: uid(), kind: 'shout-out', text: text.slice(0, 140) }); return 'Saved that as a show note for the next break. (DEMO: nothing airs.)'; }
    if (/next|up next|break/.test(t)) return S.config.enabled ? 'Next break in about ' + S.config.min_gap + '–' + S.config.max_gap + ' minutes (demo timing).' : 'I am switched OFF. Flip the AI host switch to plan breaks (demo).';
    return 'Got it. In the real station this chat goes to the host brain (etb-sonia). In the demo I answer from simple rules and your drafts.';
  }
  function bossReply(text) {
    try { if (W().boss && W().boss.reply) return W().boss.reply(text); } catch (e) {}
    return 'DEMO RULES: I can see your drafts. Ask “what’s wrong?” or “fix it”.';
  }
  function mgrStatus() {
    const d = new Date(), opp = (W().boss && W().boss.analyze) ? W().boss.analyze() : [];
    const sched = (D().schedule || []).slice(0, 6).map((s) => ({ name: s.name, scheduled: s.start, aired: '—', status: 'upcoming' }));
    const plays = (W().engine && W().engine.state && W().engine.state.plays) || [];
    const last3 = plays.slice(-40), uniq = new Set(last3.map((p) => p.title)).size, arts = {};
    last3.forEach((p) => { if (p.artist) arts[p.artist] = (arts[p.artist] || 0) + 1; });
    const top = Object.entries(arts).sort((a, b) => b[1] - a[1])[0];
    return {
      demo: true, updated: d.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit', timeZone: 'America/Chicago' }) + ' CT · DEMO',
      shows: sched,
      mimi: { ready: !!S.config.enabled, next_slot: S.config.enabled ? 'next break in ~' + S.config.min_gap + ' min (demo)' : '', checks: [
        { ok: !!S.config.enabled, label: 'AI host switched on', detail: S.config.enabled ? 'demo' : 'off' },
        { ok: false, label: 'Voice service', detail: 'not in demo (server-side)' },
        { ok: music().length > 4, label: 'Library has music', detail: music().length + ' tracks in drafts' }] },
      rotation: { shows: [] },
      diversity: last3.length ? { score_3h: Math.round(uniq / last3.length * 100), score_24h: Math.round(uniq / last3.length * 100), status: uniq / last3.length > 0.7 ? 'ok' : 'watch', plays_3h: last3.length, unique_titles_3h: uniq, plays_24h: last3.length, unique_titles_24h: uniq, top_artist: top ? top[0] : '', top_share: top ? Math.round(top[1] / last3.length * 100) : 0 } : {},
      alerts: opp.slice(0, 5).map((o) => ({ time: 'demo', text: o.title })),
      fixes: S.mgrAudit.filter((a) => a.auto).slice(0, 5).map((a) => ({ time: a.time, text: a.action + ': ' + a.result })),
      boss: { chat: [], thinking: false }
    };
  }
  function geo(days) {
    const C = [['Chicago', 'US', 'United States', 'NA', 41.9, -87.6], ['Austin', 'US', 'United States', 'NA', 30.3, -97.7], ['Atlanta', 'US', 'United States', 'NA', 33.7, -84.4], ['London', 'GB', 'United Kingdom', 'EU', 51.5, -0.1], ['Toronto', 'CA', 'Canada', 'NA', 43.7, -79.4], ['Berlin', 'DE', 'Germany', 'EU', 52.5, 13.4]];
    let total = 0; try { if (sim() && W().engine.listeners) total = +W().engine.listeners('today').now || 0; } catch (e) {}
    const k = Math.max(1, +days || 1), nowL = [];
    if (total) { let left = total; C.forEach((c, i) => { if (left <= 0) return; const n = i === C.length - 1 ? left : Math.max(1, Math.round(left * 0.45)); left -= n; nowL.push({ city: c[0], country: c[1], country_name: c[2], continent: c[3], lat: c[4], lon: c[5], listeners: n, avg_minutes: 12 + i * 3 }); }); }
    const agg = (key, f) => Object.values(nowL.reduce((a, p) => { const kk = p[key]; a[kk] = a[kk] || f(p); a[kk].sessions += p.listeners * k; return a; }, {})).sort((a, b) => b.sessions - a.sessions);
    const names = { NA: 'North America', EU: 'Europe' };
    return { demo: true, example_data: true, geo_enabled: true, now: nowL, listeners_now: total, top_countries: agg('country', (p) => ({ country: p.country, country_name: p.country_name, sessions: 0 })), top_cities: nowL.map((p) => ({ city: p.city, country: p.country, sessions: p.listeners * k })), regions: agg('continent', (p) => ({ continent: p.continent, name: names[p.continent], sessions: 0 })), sessions_histogram: ['<1m', '1–5m', '5–15m', '15–30m', '30–60m', '1–2h', '2h+'].map((b, i) => ({ bucket: b, n: total ? Math.max(0, Math.round(total * k * [0.2, 0.3, 0.4, 0.3, 0.2, 0.1, 0.05][i])) : 0 })) };
  }

  /* ---------- quick/crew segment jobs (fake stages, nothing airs) ---------- */
  const JOBS = {};
  function startJob(kind, label) { JOBS[kind] = { t0: now(), label }; }
  function jobStatus(kind) {
    const j = JOBS[kind]; if (!j) return { state: 'idle' };
    const el = now() - j.t0, stages = ['starting', 'huddling', 'writing', 'voicing'];
    if (el < 6) return { state: 'building', stage: stages[Math.min(3, Math.floor(el / 1.5))], elapsed: el, host: host().name };
    delete JOBS[kind];
    return { state: 'failed', secs: Math.round(el), result: { why: 'DEMO: segments are written and voiced by the station server (etb-sonia). Nothing was built or queued.' } };
  }

  /* ---------- router ---------- */
  function body(opt) { try { return opt && opt.body ? JSON.parse(opt.body) : {}; } catch (e) { return {}; } }
  function route(method, path, opt) {
    const u = new URL(path, 'http://x'), p = u.pathname, q = u.searchParams, b = body(opt), M = (method || 'GET').toUpperCase();
    let m;
    const core = window.DW_DEMO_CORE && window.DW_DEMO_CORE.route(M, p, q, b); if (core !== undefined) return core;
    /* auth */
    if (p === '/api/auth/me') return { user: 'demo-owner', role: 'owner', demo: true, totp: false, passkeys: [] };
    if (p === '/api/auth/login' || p === '/api/auth/totp' || p === '/api/logout') return { ok: true, demo: true };
    /* station basics */
    if (p === '/api/nowplaying') { const n = np(); return { demo: true, mode: sim() ? 'auto' : 'off', live: false, now: n ? { title: n.title, artist: n.artist, elapsed: 0, duration: n.len || 0 } : {} }; }
    if (p === '/api/remote/state') return { studio: { connected: false, status: { live: { on: false, state: 'demo' } } } };
    if (p === '/api/studio/cmd') return { ok: false, detail: 'DEMO: there is no Mac studio app linked. Nothing was sent.' };
    if (p === '/api/listeners/geo') return geo(q.get('days'));
    /* AI host (etb-sonia) */
    if (p === '/api/sonia/state') return state();
    if (p === '/api/sonia/models') return { brain: [{ id: 'rules', label: 'Rules only (demo)' }], tts_models: ['demo-tts'], gemini_voices: FEMALE_GEM, edge_voices: FEMALE_EDGE, crew_voices: { lola: FEMALE_GEM, et: [] }, selected: { brain_model: 'rules' }, tts: state().tts };
    if (p === '/api/sonia/hosts' && M === 'GET') return { hosts: hosts(), voices: FEMALE_EDGE, styles: ['warm', 'hype', 'dry', 'late-night', 'storyteller'] };
    if (p === '/api/sonia/hosts' && M === 'POST') { const h = { id: 'c' + uid(), name: (b.name || 'New host').slice(0, 32), voice: FEMALE_EDGE.includes(b.voice) ? b.voice : FEMALE_EDGE[0], style: b.style || 'warm', bio: b.catch || '' }; S.customHosts.push(h); save(); return h; }
    if ((m = p.match(/^\/api\/sonia\/hosts\/([^/]+)$/))) { const id = decodeURIComponent(m[1]); if (M === 'DELETE') S.customHosts = S.customHosts.filter((h) => h.id !== id); else { const h = S.customHosts.find((x) => x.id === id); if (h && b.name) h.name = b.name.slice(0, 32); } save(); return { ok: true }; }
    if (p === '/api/sonia/beds') return { beds: [] };
    if (p === '/api/sonia/config') { const nb = Object.assign({}, b); if (nb.voice_engine === 'gemini' || (nb.tts_voice && !FEMALE_EDGE.includes(nb.tts_voice) && !FEMALE_GEM.some((g) => g.id === nb.tts_voice))) { if (nb.tts_voice && !FEMALE_GEM.some((g) => g.id === nb.tts_voice) && !FEMALE_EDGE.includes(nb.tts_voice)) delete nb.tts_voice; } Object.assign(S.config, nb); save(); return state(); }
    if (p === '/api/sonia/chat') { if (M === 'DELETE') { S.chat = []; save(); return { ok: true }; } if (M === 'POST') { const text = String(b.message || b.text || '').slice(0, 1200); S.chat.push({ role: 'user', text }); S.chat.push({ role: 'assistant', text: hostReply(text), fallback: true, speaker: host().name }); S.chat = S.chat.slice(-40); save(); } return { messages: S.chat, notes: S.notes, llm: state().llm }; }
    if (p === '/api/sonia/notes' && M === 'POST') { const n = { id: uid(), kind: b.kind || 'topic', text: String(b.text || '').slice(0, 300) }; S.notes.push(n); save(); return n; }
    if ((m = p.match(/^\/api\/sonia\/notes\/(.+)$/))) { S.notes = S.notes.filter((n) => n.id !== decodeURIComponent(m[1])); save(); return { notes: S.notes }; }
    if (p === '/api/sonia/favorites') { const id = b.id || b.track_id; if (S.favorites.includes(id)) S.favorites = S.favorites.filter((x) => x !== id); else S.favorites.push(id); save(); return { favorites: S.favorites }; }
    if ((m = p.match(/^\/api\/sonia\/setlists\/([a-z]+)\/(rebuild|lock|veto|swap)$/))) { const tab = m[1], act = m[2]; if (act === 'lock') { const cur = setlist(tab); S.locks[tab] = S.locks[tab] && S.locks[tab].locked ? null : { locked: true, ids: cur.tracks.map((t) => t.id) }; } else if (act === 'rebuild') { S.locks[tab] = null; } else { (S.veto[tab] = S.veto[tab] || []).push(b.id || b.track_id); if (S.locks[tab]) S.locks[tab] = null; } save(); return Object.assign({ ok: true }, setlist(tab), { setlists: setlists() }); }
    if (p === '/api/sonia/preview' || p === '/api/sonia/preview-voice' || p === '/api/sonia/crew/preview' || p === '/api/sonia/imaging') { const k = b.kind || 'break'; return { demo: true, host: host().name, hosts: roster().filter((r) => r.on).map((r) => r.name), script: script(k).concat(['[DEMO: no voice is produced here; a chime plays instead. Real previews come from the station voice service.]']), url: chime(), engine: 'demo chime' }; }
    if (p === '/api/sonia/air') { throw new Error('DEMO: nothing airs. The station server (etb-sonia) renders and queues breaks.'); }
    if (p === '/api/sonia/cue/cancel') { S.cue = null; save(); return { on_demand: null }; }
    if (p === '/api/sonia/cohost/arm') return { state: 'error', error: 'demo: co-host voice runs on the station server', total_ms: 0, ctx: [] };
    if (p === '/api/sonia/cohost/status') return { state: 'idle' };
    if (p === '/api/sonia/cohost/off') return { ok: true };
    if (p === '/api/sonia/cohost') return { reply: hostReply(String(b.transcript || '')) + ' (text only in demo; no voice)', url: null, ms: 5, model: 'demo-rules' };
    if (p === '/api/sonia/research' && M === 'POST') { S.research.push({ id: uid(), title: String(b.topic || b.title || '').slice(0, 120), status: 'failed', priority: b.priority || 'normal', error: 'DEMO: web research runs on the station server', by: 'owner' }); save(); }
    if (p === '/api/sonia/research') { const t = S.research; return { topics: t, counts: { ready: 0, queued: 0, used: 0, failed: t.length } }; }
    if ((m = p.match(/^\/api\/sonia\/research\/([^/]+)(\/(priority|retry))?$/))) { const id = decodeURIComponent(m[1]); if (M === 'DELETE') S.research = S.research.filter((t) => t.id !== id); else if (m[3] === 'priority') { const t = S.research.find((x) => x.id === id); if (t) t.priority = b.dir === 'up' || b.priority === 'high' ? 'high' : 'low'; } save(); return { topics: S.research, counts: { failed: S.research.length } }; }
    if (p === '/api/sonia/quick-segment') { startJob('quick', b.topic); return { ok: true }; }
    if (p === '/api/sonia/quick-segment/status') return jobStatus('quick');
    if (p === '/api/sonia/crew-segment') { startJob('crew', b.format); return { ok: true }; }
    if (p === '/api/sonia/crew-segment/status') return jobStatus('crew');
    if (p.startsWith('/api/sonia/group')) return group(p, M, b);
    /* the Boss (manager) */
    if (p === '/api/manager/chat') {
      if (M === 'POST') { const text = String(b.message || b.text || '').slice(0, 1200), t = hhmm(now()); const r = bossReply(text); S.mgrChat.push({ kind: 'owner', text, time: t }, { kind: 'boss', text: r, time: t }); S.mgrChat = S.mgrChat.slice(-40); save(); return { ok: true, reply: r, time: t, messages: S.mgrChat }; }
      return { messages: S.mgrChat };
    }
    if (p === '/api/manager/settings' || p === '/api/manager/avatar') {
      if (M === 'POST') { if (b.advanced !== undefined) S.mgr.advanced = !!b.advanced; if (b.avatar) S.mgr.avatar = b.avatar; save(); }
      const opts = [{ key: 'default', label: 'Pixel Boss', src: 'assets/boss-face.png' }].concat(S.avatars.map((a) => ({ key: a.key, label: a.label, src: a.src })));
      const cur = opts.find((o) => o.key === S.mgr.avatar) || opts[0];
      return { ok: true, demo: true, advanced: S.mgr.advanced, avatar: cur.key, src: cur.src, options: opts, pending: S.pending };
    }
    if (p === '/api/manager/audit') return { audit: S.mgrAudit };
    if (p === '/api/manager/diagnose') { const opp = W().boss && W().boss.analyze ? W().boss.analyze() : []; const fix = S.mgr.advanced && W().boss && W().boss.autofix ? W().boss.autofix() : ''; if (fix) S.mgrAudit.unshift({ time: hhmm(now()), action: 'autofix (drafts)', auto: true, reason: 'full check', result: fix }); save(); return { summary: 'DEMO CHECK of your drafts: ' + (opp.length ? opp.length + ' thing(s) to look at: ' + opp.slice(0, 4).map((o) => o.title).join('; ') : 'nothing wrong found') + (fix ? '. Fixed in drafts: ' + fix : '') + '. (The real check reads the live station.)' }; }
    if (p === '/api/manager/approve') { S.pending = S.pending.filter((x) => x.id !== b.id); save(); return { result: 'DEMO: nothing to apply.' }; }
    if (p === '/api/manager/avatar-upload') { if (!/^data:image\//.test(b.image || '')) return { ok: false, error: 'try a JPG or PNG' }; if (b.image.length > 900000) return { ok: false, error: 'demo keeps pictures under ~650 KB in this browser' }; const a = { key: 'u' + uid(), label: 'My upload', src: b.image }; S.avatars.push(a); S.avatars = S.avatars.slice(-3); S.mgr.avatar = a.key; save(); return route('GET', '/api/manager/settings'); }
    if (p === '/manager-status.json') return mgrStatus();
    /* videos */
    if (p === '/api/videos' && M === 'GET') return { videos: S.videos, usage: { used_bytes: 0, quota_bytes: 1e9, disk_free_bytes: 5e9 }, demo: true };
    if (p === '/api/videos/demo-add') { const id = (S.videos.reduce((a, v) => Math.max(a, v.id), 0) || 0) + 1; const v = { id, title: String(b.title || 'Clip ' + id).slice(0, 100) + ' (demo)', status: 'ready', enabled: false, duration: 0, width: 'demo', height: 'demo', size: b.bytes || 0, src: null, poster: null, demo: true }; S.videos.push(v); save(); return v; }
    if (p === '/api/videos/order') { const o = b.order || []; S.videos.sort((a, c) => o.indexOf(a.id) - o.indexOf(c.id)); save(); return { ok: true }; }
    if ((m = p.match(/^\/api\/videos\/(\d+)$/))) { const id = +m[1]; if (M === 'DELETE') S.videos = S.videos.filter((v) => v.id !== id); else { const v = S.videos.find((x) => x.id === id); if (v) Object.assign(v, b.title ? { title: String(b.title).slice(0, 80) } : {}, b.enabled !== undefined ? { enabled: !!b.enabled } : {}); } save(); return { ok: true }; }
    /* uploads (chunked protocol) */
    if (p === '/api/uploads' && M === 'POST') { const id = uid(); UP[id] = { id, name: b.name, size: b.size, type: b.type || 'music', offset: 0, status: 'receiving' }; return UP[id]; }
    if ((m = p.match(/^\/api\/uploads\/([^/]+)$/))) { const u = UP[m[1]]; if (!u) throw new Error('no such upload (demo)'); if (u.status === 'processing' && now() - u.t > 1.2) { u.status = 'done'; u.track = { title: u.name.replace(/\.[^.]+$/, ''), lufs: null, bpm: null }; addTrack(u); } return u; }
    if (p === '/api/library/tree') return { storage: { used_bytes: 0, quota_bytes: 1 }, demo: true };
    throw new Error('DEMO: no demo answer for ' + M + ' ' + p);
  }
  const UP = {};
  function addTrack(u) { const DD = D(); if (!DD.library) return; DD.library.unshift({ id: 'up' + u.id, title: u.track.title, artist: '', type: u.type === 'music' ? 'Music' : u.type, folder: (DD.folders && DD.folders[0] && DD.folders[0].name) || '', len: u.len || 210, tags: ['uploaded-demo'], explicit: false, on: true, added: Date.now() / 1000 }); try { W().save && W().save('library'); W().emit && W().emit('draft'); } catch (e) {} }
  function chunk(id, bytes) { const u = UP[id]; if (!u) return null; u.offset += bytes; if (u.offset >= u.size) { u.offset = u.size; u.status = 'processing'; u.phase = 'analyzing'; u.t = now(); } return u; }

  function group(p, M, b) {
    const ros = roster(), on = ros.filter((r) => r.on), say = (h, text) => S.group.push({ kind: 'host', who: h.id, name: h.name, text, ts: now(), provider: 'rules', model: 'demo' });
    let m;
    if (p === '/api/sonia/group' && M === 'DELETE') { S.group = []; }
    else if (p === '/api/sonia/group/message') { S.group.push({ kind: 'owner', who: 'owner', name: 'You', text: String(b.message || '').slice(0, 1200), ts: now() }); (on.length ? on : ros).slice(0, 2).forEach((h, i) => say(h, i ? 'Seconded. I’ll put it in the ideas list for your OK. (DEMO RULES)' : 'Heard you: “' + String(b.message).slice(0, 80) + '”. (DEMO RULES — no AI in the demo.)')); S.ideas.push({ id: uid(), title: 'From chat: ' + String(b.message).slice(0, 50), pitch: 'Owner idea captured from the group chat (demo).', status: 'proposed', format: 'talk', by: on[0] ? on[0].id : 'h1' }); }
    else if (p === '/api/sonia/group/round') { const h = on[0] || ros[0]; say(h, 'Riff (DEMO): now playing is ' + fmtNow() + '. Real riffs come from the station brain.'); }
    else if ((m = p.match(/^\/api\/sonia\/group\/ideas\/(.+)$/))) { const i = S.ideas.find((x) => x.id === decodeURIComponent(m[1])); let res = ''; if (i) { if (b.action === 'approve') { i.status = 'approved'; S.notes.push({ id: uid(), kind: 'topic', text: i.title }); res = 'Added to show notes (demo). Nothing airs.'; } else if (b.action === 'delete') { S.ideas = S.ideas.filter((x) => x !== i); } else { i.status = b.action === 'reject' ? 'rejected' : 'approved'; res = b.action === 'reject' ? 'Rejected.' : 'DEMO: nothing airs.'; } } save(); return Object.assign(grp(), { result: res }); }
    S.group = S.group.slice(-60); save(); return grp();
  }
  function grp() { return { demo: true, messages: S.group, ideas: S.ideas, bank: S.bank, bank_count: S.bank.length, hosts: roster(), auto: S.config.group_auto, every: S.config.group_every }; }

  window.DW_LR_MOCK = { route, chunk, reset() { localStorage.removeItem(KEY); load(); }, state: () => S, mgrStatus };
})();
