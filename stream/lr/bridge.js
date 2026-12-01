/* Drum Work Radio — bridge between the ported Lowride control-room code and this page.
   - window.ETB_API(path, opt): the API helper the Lowride code calls (same contract as its app.js).
   - fetch / XMLHttpRequest for "/api/...", "/manager-status.json" and "/media/..." are routed:
       API_BASE set (stream/config.js)  -> the real station API (API_BASE replaces the "/api" prefix)
       API_BASE empty                   -> the labeled DEMO mock (lr/mock.js), nothing leaves the browser
   - DW_LR.socket(path): WebSocket to the station (connected) or a local stand-in that sends nothing (demo).
   - Marks the Lowride page wrappers (#p-onair, #p-events, #p-mgr, #p-videos, #p-listeners) with .on
     when their DW page is showing, so the ported code's "only when visible" polling keeps working. */
(function () {
  'use strict';
  const ST = window.DW_STATION || {};
  const BASE = String(ST.API_BASE || '').replace(/\/+$/, '');
  const demo = !BASE;
  let ORIGIN = ''; try { ORIGIN = BASE ? new URL(BASE).origin : ''; } catch (e) {}
  const ours = (u) => typeof u === 'string' && (/^\/api\//.test(u) || /^\/manager-status\.json/.test(u) || /^\/media\//.test(u));
  function remote(u) {
    if (/^\/api\//.test(u)) return BASE + u.slice(4);
    if (/^\/manager-status\.json/.test(u)) return BASE + '/manager/status' + (u.split('?')[1] ? '?' + u.split('?')[1] : '');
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
    constructor(url) { this.url = url; this.readyState = 0; this.binaryType = 'arraybuffer'; setTimeout(() => { this.readyState = 1; this.onopen && this.onopen({}); setTimeout(() => this.onmessage && this.onmessage({ data: JSON.stringify({ type: 'status', state: 'live', demo: true }) }), 900); }, 300); }
    send() { /* demo: audio stays in this browser; nothing is sent */ }
    close() { if (this.readyState === 3) return; this.readyState = 3; setTimeout(() => this.onclose && this.onclose({ code: 1000 }), 0); }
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
  window.toastCR = (t) => { if (window.DWS && DWS.toast) DWS.toast(t); };
  window.NP_STATE = { mode: demo ? 'demo' : 'auto' };
  window.DW_LR = { demo, base: BASE, socket, remote, api };
  if (demo) document.documentElement.classList.add('lr-demo');

  /* login (connected mode only): same flow as the Lowride page (auth/login, then auth/totp when asked) */
  function openLogin() {
    if (demo) return;
    let d = document.getElementById('lrLogin');
    if (!d) {
      d = document.createElement('dialog'); d.id = 'lrLogin'; d.className = 'win lr-login';
      d.innerHTML = '<header class="titlebar"><h2>SIGN IN TO THE STATION</h2></header><div class="win-body"><form class="form" id="loginF" autocomplete="on"><label>ACCOUNT<input id="user" autocomplete="username" placeholder="owner"></label><label>PASSWORD<input id="pw" type="password" autocomplete="current-password"></label><label id="totpL" hidden>6-DIGIT CODE<input id="totp" inputmode="numeric" maxlength="6" autocomplete="one-time-code"></label><p class="fine" id="loginErr" role="alert"></p><div class="rowbtn"><button class="chip" type="submit">SIGN IN</button><button class="chip" type="button" value="cancel" id="loginX">CANCEL</button></div></form></div>';
      document.body.appendChild(d);
      d.querySelector('#loginX').onclick = () => { d.close(); document.body.classList.remove('need-login'); };
      d.querySelector('#loginF').onsubmit = async (e) => {
        e.preventDefault(); const err = d.querySelector('#loginErr'); err.textContent = '';
        try {
          let r; const tl = d.querySelector('#totpL');
          if (!tl.hidden) r = await api('/api/auth/totp', { method: 'POST', body: JSON.stringify({ code: d.querySelector('#totp').value.trim() }), silent: true });
          else r = await api('/api/auth/login', { method: 'POST', body: JSON.stringify({ username: d.querySelector('#user').value.trim() || 'owner', password: d.querySelector('#pw').value }), silent: true });
          if (r && r.next === '2fa') { if ((r.methods || []).includes('totp')) { tl.hidden = false; d.querySelector('#totp').focus(); err.textContent = 'Enter the 6-digit code from your authenticator app'; } else err.textContent = 'This account needs a passkey. Sign in on the station first, then come back.'; return; }
          d.querySelector('#pw').value = ''; d.close(); document.body.classList.remove('need-login'); if (window.mgrAfterLogin) window.mgrAfterLogin();
        } catch (x) { err.textContent = /429|locked/i.test(x.message) ? 'Too many attempts. Wait and try again.' : 'Wrong account, password or code'; }
      };
    }
    document.body.classList.add('need-login'); if (!d.open) try { d.showModal(); } catch (e) {}
  }
  window.dwOpenLogin = openLogin;
  new MutationObserver(() => { if (!demo && document.body.classList.contains('need-login')) openLogin(); }).observe(document.body, { attributes: true, attributeFilter: ['class'] });

  /* page wrappers get .on while their page shows */
  const WRAP = { onair: ['p-onair'], group: ['p-events'], manager: ['p-mgr'], videos: ['p-videos'], listeners: ['p-listeners'], library: ['p-library'] };
  let last = '';
  function onPage(t) {
    Object.keys(WRAP).forEach((k) => WRAP[k].forEach((id) => { const el = document.getElementById(id); if (el) el.classList.toggle('on', k === t); }));
    if (window.snShowEvTab) try { window.snShowEvTab(t === 'group' ? 'group' : t === 'manager' ? 'manager' : 'events'); } catch (e) {}
    if (t === 'manager' && window.mgrPixel && window.mgrPixel.init) try { window.mgrPixel.init(); } catch (e) {}
    if (t !== last) { last = t; try { window.dispatchEvent(new HashChangeEvent('hashchange')); } catch (e) {} }
  }
  function hook() { if (!window.DWS || !DWS.on) return setTimeout(hook, 50); DWS.on('page', onPage); DWS.on('status', (s) => { if (!demo && s) window.NP_STATE = Object.assign({}, window.NP_STATE, { mode: s.killSwitch === 'safe' ? 'safe' : s.killSwitch === 'off' || s.onAir === false ? 'off' : 'auto' }); }); }
  hook();
})();
