/* Drum Work Radio — bridge between the ported Lowride control-room code and this page.
   - window.ETB_API(path, opt): the API helper the Lowride code calls (same contract as its app.js).
   - fetch / XMLHttpRequest for "/api/...", "/manager-status.json" and "/media/..." are routed:
       API_BASE set (stream/config.js)  -> the real station API (API_BASE replaces the "/api" prefix)
       API_BASE empty                   -> the labeled DEMO mock (lr/mock.js), nothing leaves the browser
   - DW_LR.socket(path): WebSocket to the station (connected) or a local stand-in that sends nothing (demo).
   The page itself is the Lowride control room markup, so it signs in with its own login card. */
(function () {
  'use strict';
  const ST = window.DW_STATION || {};
  const BASE = String(ST.API_BASE || '').replace(/\/+$/, '');
  const demo = !BASE;
  let ORIGIN = ''; try { ORIGIN = BASE ? new URL(BASE).origin : ''; } catch (e) {}
  const ours = (u) => typeof u === 'string' && (/^\/api\//.test(u) || /^\/manager-status\.json/.test(u) || /^\/media\//.test(u));
  function remote(u) {
    if (/^\/api\//.test(u)) return BASE + u.slice(4);
    return ORIGIN + u;
  }
  function token() { try { return sessionStorage.getItem('dw_stream_token') || ''; } catch (e) { return ''; } }
  const json = (obj, status) => new Response(JSON.stringify(obj), { status: status || 200, headers: { 'Content-Type': 'application/json', 'X-DW-Demo': '1' } });
  const realFetch = window.fetch.bind(window);
  window.fetch = function (input, init) {
    const u = typeof input === 'string' ? input : (input && input.url) || '';
    if (!ours(u)) return realFetch(input, init);
    init = Object.assign({}, init || {});
    if (demo) {
      if (/^\/media\//.test(u)) return Promise.resolve(new Response('', { status: 404 }));
      const um = u.match(/^\/api\/uploads\/([^/?]+)/), bsz = init.body && (init.body.size || init.body.byteLength);
      if (um && (init.method || 'GET') === 'PATCH' && bsz) { const r = window.DW_LR_MOCK.chunk(um[1], bsz); return Promise.resolve(r ? json(r) : new Response('no such upload', { status: 404 })); }
      return new Promise((res) => setTimeout(() => {
        try { res(json(window.DW_LR_MOCK.route(init.method || 'GET', u, init))); }
        catch (e) { res(new Response(String(e.message || e), { status: 409, headers: { 'Content-Type': 'text/plain' } })); }
      }, 60));
    }
    const h = new Headers(init.headers || {}); h.set('X-ETB', '1');
    if (ST.AUTH === 'bearer' && token()) h.set('Authorization', 'Bearer ' + token());
    init.headers = h; init.credentials = ST.AUTH === 'cookie' ? 'include' : 'omit';
    return realFetch(remote(u), init);
  };
  /* XHR (chunk uploads, video uploads) */
  const XO = XMLHttpRequest.prototype.open, XS = XMLHttpRequest.prototype.send;
  XMLHttpRequest.prototype.open = function (m, u) { this._dw = ours(u) ? { m, u } : null; const a = [].slice.call(arguments); if (this._dw && !demo) a[1] = remote(u); return XO.apply(this, a); };
  XMLHttpRequest.prototype.send = function (body) {
    if (!this._dw) return XS.call(this, body);
    if (!demo) { if (ST.AUTH === 'bearer' && token()) this.setRequestHeader('Authorization', 'Bearer ' + token()); this.withCredentials = ST.AUTH === 'cookie'; return XS.call(this, body); }
    const x = this, info = this._dw, size = (body && (body.size || body.byteLength)) || 0;
    let resp, status = 200, id;
    try {
      const m = info.u.match(/^\/api\/uploads\/([^/?]+)/);
      if (m && info.m === 'PATCH') { resp = window.DW_LR_MOCK.chunk(m[1], size); if (!resp) { status = 404; resp = { error: 'no such upload' }; } }
      else if (/^\/api\/videos/.test(info.u) && info.m === 'POST') { resp = window.DW_LR_MOCK.route('POST', '/api/videos/demo-add', { body: JSON.stringify({ title: new URL(info.u, 'http://x').searchParams.get('title'), bytes: size }) }); }
      else resp = window.DW_LR_MOCK.route(info.m, info.u, { body: typeof body === 'string' ? body : '' });
    } catch (e) { status = 409; resp = String(e.message || e); }
    let done = 0; const steps = 5;
    const def = (k, v) => Object.defineProperty(x, k, { configurable: true, get: () => v });
    id = setInterval(() => {
      done++;
      if (x.upload && x.upload.onprogress) try { x.upload.onprogress({ lengthComputable: true, loaded: Math.round(size * done / steps), total: size }); } catch (e) {}
      if (done >= steps) {
        clearInterval(id); def('readyState', 4); def('status', status); def('responseText', typeof resp === 'string' ? resp : JSON.stringify(resp)); def('response', typeof resp === 'string' ? resp : JSON.stringify(resp));
        if (x.onload) x.onload({}); if (x.onreadystatechange) x.onreadystatechange({}); x.dispatchEvent(new Event('load')); x.dispatchEvent(new Event('loadend'));
      }
    }, 120);
    x.abort = () => clearInterval(id);
  };
  /* WebSocket */
  class DemoSocket {
    constructor(url) {
      this.url = url; this.readyState = 0; this.binaryType = 'arraybuffer'; const feed = /^\/ws(\/admin)?(\?|$)/.test(url);
      setTimeout(() => {
        this.readyState = 1; this.onopen && this.onopen({});
        if (feed) { const push = () => { try {
          const np = window.DW_LR_MOCK.route('GET', '/api/nowplaying'), ls = window.DW_LR_MOCK.route('GET', '/api/listeners');
          this.onmessage && this.onmessage({ data: JSON.stringify({ type: 'nowplaying', data: np }) });
          this.onmessage && this.onmessage({ data: JSON.stringify({ type: 'listeners', data: { current: ls.current, peak_today: ls.peak_today, peak_all_time: ls.peak_all_time } }) });
        } catch (e) {} }; push(); this._t = setInterval(push, 3000);
          if (/admin/.test(url)) { const st = () => { try { this.onmessage && this.onmessage({ data: JSON.stringify({ type: 'studio', data: window.DW_LR_MOCK.route('GET', '/api/studio') }) }); } catch (e) {} }; this._h = st; window.addEventListener('dw-studio', st); } }
      }, 30);
    }
    send() { /* demo: audio stays in this browser; nothing is sent */ }
    close() { clearInterval(this._t); if (this._h) window.removeEventListener('dw-studio', this._h); if (this.readyState === 3) return; this.readyState = 3; setTimeout(() => this.onclose && this.onclose({ code: 1000 }), 0); }
  }
  function socket(path) { if (demo) return new DemoSocket(path); return new WebSocket(ORIGIN.replace(/^http/, 'ws') + path); }
  /* Lowride api() helper */
  async function api(path, opt) {
    opt = opt || {}; const silent = !!opt.silent;
    const headers = Object.assign({ 'Content-Type': 'application/json', 'X-ETB': '1' }, opt.headers || {});
    const rest = Object.assign({}, opt); delete rest.silent; delete rest.headers;
    const r = await window.fetch(path, Object.assign({ credentials: 'same-origin', headers }, rest));
    if (r.status === 401) { if (!silent) openLogin(); throw new Error('auth'); }
    if (!r.ok) throw new Error(await r.text());
    return r.json();
  }
  window.ETB_API = api;
  /* track art: the station serves /api/art/:id; the demo has one placeholder cover */
  const art = (id) => demo ? 'assets/art-station.jpg' : BASE + '/art/' + id;
  window.DW_LR = { demo, base: BASE, socket, remote, api, art };
  if (demo) document.documentElement.classList.add('lr-demo');

})();
