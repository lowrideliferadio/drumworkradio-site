/* Drum Work control page → Lowride-style station API (the routes the Lowride etb-api really serves).
   The page's buttons keep their own names; this file turns each one into the LRL route it maps to.
   Paths are relative to API_BASE (API_BASE = "https://<station>/api"). See API-CONTRACT.md.
   A button with no LRL route returns { none: reason } and the page reports "not sent". */
(function () {
  'use strict';
  const num = (v) => (v == null || v === '' || isNaN(+v) ? v : +v);
  const ops = (a, extra) => ({ method: 'POST', path: '/ops/' + a, body: Object.assign({ confirm: true }, extra || {}) });
  const kill = (stage) => ({ method: 'POST', path: '/kill', body: { stage, reason: 'control page' } });

  function cmd(key, body, ctx) {
    body = body || {};
    switch (key) {
      case 'start': return kill('restore');
      case 'stop': return kill('off');
      case 'skip': case 'skip-bad': return { method: 'POST', path: '/skip' };
      case 'killswitch': return kill({ 'cut-live': 'safe', 'off-air': 'off', restore: 'restore' }[body.level] || 'restore');
      case 'restart-autodj': return ops('restart_autodj');
      case 'restart-icecast': return ops('restart_icecast');
      case 'reconnect': return ops('reconnect');
      case 'autofix': return ops('autofix');
      case 'safety-loop': return ops(body.on ? 'safety_on' : 'safety_off');
      case 'mode': return ops('rebuffer', { level: body.mode || 'normal' });
      case 'queue-add': return { method: 'POST', path: '/queue', body: { track_id: num(body.trackId), position: body.position === 'next' ? 0 : null } };
      case 'queue-remove': return { method: 'DELETE', path: '/queue/' + encodeURIComponent(body.qid) };
      case 'queue-move': {
        const ids = ((ctx && ctx.queue) || []).map((q) => q.qid).filter((q) => q != null);
        const i = ids.indexOf(body.qid) >= 0 ? ids.indexOf(body.qid) : ids.map(String).indexOf(String(body.qid)), j = i + (body.delta || 0);
        if (i < 0 || j < 0 || j >= ids.length) return { none: 'that item is not in the station queue' };
        ids.splice(j, 0, ids.splice(i, 1)[0]); return { method: 'PUT', path: '/queue/order', body: { order: ids.map(num) } };
      }
      case 'queue-fill': return { none: 'the Lowride-style AutoDJ refills the queue by itself (no route)' };
      case 'trigger': return { none: 'no trigger route on a Lowride-style server; use ON AIR STUDIO (AI host) or queue a track' };
      case 'live-go': case 'live-handback': return { none: 'live DJ audio takes over automatically when it connects (Icecast /live or GO LIVE in ON AIR STUDIO)' };
      case 'backup': return { none: 'backups run on the server timer (no route)' };
      case 'alert-ack': return { none: 'alerts clear themselves on a Lowride-style server' };
      case 'restart-hosts': return { none: 'ask the Manager in MANAGER chat' };
      default: return { none: 'no matching station route' };
    }
  }

  /* publish(kind) — only drafts that have a real LRL route are sent */
  const REV_RULES = (r) => ({ artist_min: num(r.sepArtist), title_min: num(r.sepTitle), album_min: num(r.sepAlbum) });
  function publish(kind, data) {
    if (kind === 'rules') return { method: 'PUT', path: '/rules', body: REV_RULES(data || {}) };
    if (kind === 'settings') return { method: 'PUT', path: '/settings/station', body: { value: { name: data.name, tz: data.tz || 'America/Chicago' } } };
    return { none: 'a Lowride-style server keeps ' + kind + ' in its own screens (no bulk route); your draft stays in this browser' };
  }
  /* sync: which drafts can be read back from the station */
  const SYNC = { rules: { path: '/rules', map: (r, cur) => Object.assign({}, cur, { sepArtist: r.artist_min, sepTitle: r.title_min, sepAlbum: r.album_min }) } };

  /* GET /nowplaying (+ /air/upcoming when signed in) → the page's status shape */
  function status(np, up) {
    np = np || {}; const now = np.now || {};
    const q = up && Array.isArray(up.upcoming) ? up.upcoming : [];
    const it = (t) => ({ qid: t.qid, id: t.track_id, title: t.title, artist: t.artist, type: t.type, len: t.duration, why: t.source_label || t.source || '' });
    const nxt = q[0] || (up && up.forecast && up.forecast[0]);
    return {
      onAir: !!np.on_air, source: np.live ? 'live' : (np.mode === 'safe' ? 'safety' : 'autodj'), mode: np.mode === 'normal' ? 'normal' : np.mode,
      killSwitch: np.mode === 'off' ? 'offair' : 'off',
      nowPlaying: { title: now.title, artist: now.artist, type: now.type, elapsed: now.elapsed, length: now.duration },
      next: nxt ? { title: nxt.title, artist: nxt.artist, type: nxt.type } : null,
      queue: q.filter((t) => t.qid != null).map(it),
      liveDj: { connected: !!np.live, name: '' }, safetyLoop: np.mode === 'safe',
      health: { api: 'ok', icecast: { s: np.on_air ? 'ok' : 'idle' }, autodj: { s: up ? (up.liq_ok ? 'ok' : 'down') : (np.on_air ? 'ok' : 'idle') }, live: { s: np.live ? 'ok' : 'idle' } },
      clock: np.show ? { name: np.show, why: 'show' } : null,
      listeners: np.listeners, peakToday: np.peak_today, station: np.station
    };
  }
  /* GET /listeners?hours= → the page's listeners shape */
  function listeners(j) {
    j = j || {};
    return { now: j.current || 0, peak24h: j.peak_today || 0, peakAll: j.peak_all_time || 0, today: j.peak_today || 0,
      history: (Array.isArray(j.samples) ? j.samples : []).map((s) => ({ t: new Date(s.ts * 1000).toISOString(), n: s.listeners })) };
  }
  const HOURS = { today: 24, '7d': 168, '30d': 720 };
  /* GET /ops/health + /audit → the page's health panel shape */
  function healthFull(h, audit) {
    h = h || {}; const sys = h.system || {}, mem = sys.mem || {};
    const s = (ok) => ({ s: ok ? 'ok' : 'down' });
    return {
      services: { icecast: s(h.icecast_ok), autodj: s(h.liquidsoap_ok), api: { s: 'ok' }, live: { s: h.mix && h.mix.live ? 'ok' : 'idle' },
        watchdog: { s: 'ok', note: 'server timer, every 20 s' } },
      server: { cpu: null, ramUsedMb: mem.used_mb, ramTotalMb: mem.total_mb, load: (sys.load || [])[0], uptimeSec: sys.uptime_s },
      watchdog: [], backup: null, alerts: [],
      audit: (Array.isArray(audit) ? audit : []).slice(0, 30).map((a) => ({ t: (a.ts || 0) * 1000, who: a.actor, what: a.action + (a.detail ? ' · ' + a.detail : ''), result: 'ok' }))
    };
  }
  function history(rows) { return (Array.isArray(rows) ? rows : []).map((r) => ({ t: (r.ts || 0) * 1000, title: r.title, artist: r.artist, type: r.type })); }

  window.DW_LRL = { cmd, publish, SYNC, status, listeners, HOURS, healthFull, history };
})();
