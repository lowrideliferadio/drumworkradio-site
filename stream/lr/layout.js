/* Drum Work Radio — Lowride control-room layout and skin:
   header (menu button, logo + name + BROADCASTER · CLOUD, ON AIR light, NOW PLAYING strip, LISTENERS),
   slide-out STATION / SYSTEM menu, and the page split (Separation Rules and Scheduled Events get their own pages). */
(function () {
  'use strict';
  const $ = (s, r) => (r || document).querySelector(s), $$ = (s, r) => [...(r || document).querySelectorAll(s)];
  const fmt = (s) => { s = Math.max(0, Math.round(+s || 0)); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); };
  function setNav(open) {
    document.body.classList.toggle('nav-open', open);
    const b = $('#menuBtn'), bd = $('#navBackdrop'); if (b) b.setAttribute('aria-expanded', open ? 'true' : 'false'); if (bd) bd.hidden = !open;
    if (open) { const c = $('#navClose'); if (c) c.focus(); }
  }
  function header(s) {
    const src = $('#airSrc'); if (src) src.textContent = !s ? (window.DW_LR && DW_LR.demo ? 'DEMO' : 'NOT CONNECTED') : s.onAir ? (s.source === 'live' ? 'LIVE DJ' : s.source === 'safety' ? 'SAFETY LOOP' : 'AUTODJ') + (s.sim ? ' · SIM' : '') : (s.sim ? 'SIM' : '—');
    const n = s && s.nowPlaying;
    $('#hdrNpT').textContent = n ? n.title : '—';
    $('#hdrNpA').textContent = n ? [n.artist, n.type, n.length ? '−' + fmt(n.length - (n.elapsed || 0)) : ''].filter(Boolean).join(' · ') : (s ? '' : 'nothing playing');
    let lis = 0; try { if (s && s.sim && window.DWS.engine) lis = DWS.engine.listeners('today').now; else if (s && s.listeners != null) lis = typeof s.listeners === 'object' ? s.listeners.now || s.listeners.current || 0 : s.listeners; } catch (e) {}
    $('#hdrLis').textContent = lis;
  }
  function moveWin(title, dest) {
    const d = $(dest); if (!d) return;
    const w = $$('article.win').find((a) => { const h = a.querySelector('.titlebar h2'); return h && h.textContent.trim() === title; });
    if (w && w.parentNode !== d) d.appendChild(w);
  }
  /* station identity from config.js IDENTITY + theme.json (config-only rebrand) */
  function identity() {
    const I = (window.DW_STATION || {}).IDENTITY || {}, th = (window.DW_THEME && DW_THEME.get && DW_THEME.get().text) || {};
    const name = I.NAME || th.stationName || 'Station';
    const b = $('.lrtop .word') || $('.lrtop .dtitle b'); if (b) b.textContent = name.toUpperCase();
    const sub = $('.lrtop .sub') || $('.lrtop .dtitle span'); if (sub && I.SUBLINE) sub.textContent = I.SUBLINE;
    const ns = $('#npShow'); if (ns) ns.textContent = name.toUpperCase();
    if (I.LOGO) { const l = $('.lrtop .logo img') || $('.lrtop .dlogo'); if (l) { l.src = I.LOGO; l.alt = I.LOGO_ALT || name; } }
    try {
      const c = (window.DW_THEME && DW_THEME.get && DW_THEME.get().colors) || {};
      if (c.accent) document.documentElement.style.setProperty('--accent', c.accent);
      if (c.glow || c.lcd) document.documentElement.style.setProperty('--accent2', c.glow || c.lcd);
    } catch (e) {}
    if (I.LOGO_MINI) $$('img.tb-logo').forEach((im) => { if (im.getAttribute('src') !== I.LOGO_MINI) im.src = I.LOGO_MINI; });
    document.title = document.title.replace(/—\s*[^(]+\(/, '— ' + name + ' (');
    /* ported labels say Host One / Host Two and the station name: swap in this station's names */
    const H = I.HOSTS || [], map = [];
    if (H[0] && H[0].name && H[0].name !== 'Host One') map.push([/Host One/g, H[0].name], [/HOST ONE/g, H[0].name.toUpperCase()]);
    if (H[1] && H[1].name && H[1].name !== 'Host Two') map.push([/Host Two/g, H[1].name], [/HOST TWO/g, H[1].name.toUpperCase()]);
    map.push([/Drum Work Radio|Drumwork Radio/g, name]);
    $$('.lr').forEach((root) => { const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT); let n; while ((n = w.nextNode())) { let t = n.nodeValue, o = t; map.forEach(([re, v]) => { t = t.replace(re, v); }); if (t !== o) n.nodeValue = t; } });
    $$('a[href="../#video"]').forEach((a) => { if (I.PUBLIC_SITE) a.href = I.PUBLIC_SITE.replace(/#.*$/, '') + '#video'; });
  }
  function init() {
    if (!window.DWS || !DWS.on || !$('#v-clocks') || !$('#v-promos')) return setTimeout(init, 60);
    $('#menuBtn').onclick = () => setNav(!document.body.classList.contains('nav-open'));
    $('#navClose').onclick = () => setNav(false); $('#navBackdrop').onclick = () => setNav(false);
    document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && document.body.classList.contains('nav-open')) { setNav(false); $('#menuBtn').focus(); } });
    moveWin('ROTATION RULES', '#ruL');
    moveWin('SCHEDULED EVENTS', '#evTop');
    const rr = $('#ruR'); if (rr && !rr.children.length) rr.innerHTML = '<article class="win"><header class="titlebar"><img class="tb-logo" src="assets/kndrx-pixel-mini.png" alt="" width="78" height="21"><h2>HOW SEPARATION WORKS</h2><span class="tb-grip"></span></header><div class="win-body"><p class="fine">These rules keep the same artist, title and album apart, cap how often a folder plays and stop explicit tracks outside the explicit window. The demo engine follows them when it picks the next track; a connected station gets them with PUBLISH. The Boss (MANAGER) checks them and flags anything the library cannot meet.</p></div></article>';
    DWS.on('status', header); header(DWS.status || null);
    const ct = $('#connTest'); if (ct && window.DW_LR && !DW_LR.demo && !$('#lrSignIn')) { ct.insertAdjacentHTML('afterend', '<button class="chip" type="button" id="lrSignIn">SIGN IN (STATION ACCOUNT)</button><button class="chip" type="button" id="lrSignOut">SIGN OUT</button>'); $('#lrSignIn').onclick = () => window.dwOpenLogin && dwOpenLogin(); $('#lrSignOut').onclick = async () => { try { await window.ETB_API('/api/logout', { method: 'POST', body: '{}' }); } catch (e) {} location.reload(); }; }
    identity(); if (window.DW_THEME && DW_THEME.on) try { DW_THEME.on('change', identity); } catch (e) {}
    DWS.on('page', () => setTimeout(identity, 400));
    const lis = $('#lisBox'); if (lis) lis.addEventListener('click', (e) => { e.preventDefault(); DWS.showTab('listeners'); });
  }
  init();
})();
