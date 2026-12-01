/* Conway Instagram carousel — slow auto-swipe, drag/swipe, dots, prev/next, pause on touch.
   Uses Instagram's OFFICIAL post embeds (iframes). Nothing is downloaded or re-hosted.
   Post list lives in js/data.js (DW_DATA.conway.posts). No Instagram login is ever used. */
(function () {
  'use strict';
  const cfg = (window.DW_DATA || {}).conway;
  const cv = document.getElementById('cv');
  if (!cfg || !cv) return;
  const track = document.getElementById('ctrack'), dotsEl = document.getElementById('cdots'), status = document.getElementById('cStatus');
  const handle = cfg.handle || 'whoisconway', profile = cfg.profile || ('https://www.instagram.com/' + handle + '/');
  const GAP = 12, AUTO = Math.max(4, cfg.slideSeconds || 7) * 1000;
  const reduce = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  const codes = (cfg.posts || []).filter((c) => /^[A-Za-z0-9_-]{6,20}$/.test(c));
  const slides = []; let idx = 0, per = 1, sw = 300, timer = null;
  const pause = { user: reduce, touch: false, hidden: document.hidden, off: false, live: false, hover: false };
  document.getElementById('cCredit').href = profile; document.getElementById('cCredit').textContent = '@' + handle;

  /* ── build slides ── */
  codes.forEach((code, i) => {
    const el = document.createElement('div'); el.className = 'cslide'; el.setAttribute('role', 'group'); el.setAttribute('aria-roledescription', 'slide'); el.setAttribute('aria-label', 'Post ' + (i + 1) + ' of ' + codes.length);
    el.innerHTML = '<div class="cframe"><div class="cgrip"><span class="n">POST ' + (i + 1) + '/' + codes.length + '</span><button type="button" class="done" hidden>DONE ✕</button><a href="https://www.instagram.com/p/' + code + '/" target="_blank" rel="noopener noreferrer">OPEN ↗</a></div>' +
      '<div class="cembed"><div class="cslot"></div><div class="cshield" role="button" tabindex="0" aria-label="Post ' + (i + 1) + ': tap to interact with this Instagram post"><i>TAP TO INTERACT</i></div>' +
      '<div class="cfail"><b>CAN’T SHOW THIS POST HERE</b><span>Instagram didn’t load the embed.</span><a href="https://www.instagram.com/p/' + code + '/" target="_blank" rel="noopener noreferrer">OPEN ON INSTAGRAM</a></div></div></div>';
    slides.push({ el, code, frame: null, loaded: false, h: 0, t: null });
  });
  const more = document.createElement('div'); more.className = 'cslide'; more.setAttribute('role', 'group'); more.setAttribute('aria-label', 'More on Instagram');
  more.innerHTML = '<div class="cframe"><div class="cgrip"><span class="n">MORE</span></div><div class="cembed cmore"><img src="assets/kndrx-logo-white.png" alt="" width="220" height="60"><p>See every post by @' + handle + '</p><a class="btn" href="' + profile + '" target="_blank" rel="noopener noreferrer">OPEN ON INSTAGRAM</a></div></div>';
  slides.push({ el: more, more: true, loaded: true });
  slides.forEach((s) => track.appendChild(s.el));

  /* ── dots ── */
  function buildDots() {
    const n = maxIdx() + 1; dotsEl.innerHTML = '';
    for (let i = 0; i < n; i++) { const b = document.createElement('button'); b.type = 'button'; b.setAttribute('role', 'tab'); b.setAttribute('aria-label', 'Go to post ' + (i + 1)); b.addEventListener('click', () => { userGo(i); }); dotsEl.appendChild(b); }
  }
  const maxIdx = () => Math.max(0, slides.length - per);

  /* ── layout ── */
  function layout() {
    const vw = cv.clientWidth - 4; per = vw >= 940 ? 3 : vw >= 640 ? 2 : 1;
    sw = Math.floor((vw - GAP * (per - 1)) / per);
    slides.forEach((s) => { s.el.style.width = sw + 'px'; if (s.frame) s.frame.width = sw - 10; });
    buildDots(); go(Math.min(idx, maxIdx()), true);
  }
  const est = (w) => Math.round(w * 1.22 + 175);
  function setH(s, h) { s.h = h; if (s.frame) s.frame.style.height = h + 'px'; s.el.querySelector('.cembed').style.height = h + 'px'; fitHeight(); }
  function fitHeight() {
    let m = 0; for (let i = idx; i < Math.min(slides.length, idx + per); i++) m = Math.max(m, slides[i].el.offsetHeight);
    if (m) cv.style.height = m + 16 + 'px';
  }

  /* ── lazy embeds (only the visible slides and the next two) ── */
  function ensure(i) {
    const s = slides[i]; if (!s || s.loaded || s.more) return; s.loaded = true;
    const f = document.createElement('iframe'); f.title = 'Instagram post ' + (i + 1) + ' by @' + handle; f.setAttribute('scrolling', 'no'); f.setAttribute('allowtransparency', 'true'); f.setAttribute('loading', 'lazy'); f.referrerPolicy = 'strict-origin-when-cross-origin';
    f.width = sw - 10; f.src = 'https://www.instagram.com/p/' + s.code + '/embed/'; s.frame = f; setH(s, est(sw - 10));
    s.el.querySelector('.cslot').appendChild(f);
    s.t = setTimeout(() => { if (!s.ok) s.el.classList.add('failed'); }, 20000);
  }
  window.addEventListener('message', (e) => {
    if (!/^https:\/\/(www\.)?instagram\.com$/.test(e.origin)) return;
    let d = e.data; if (typeof d === 'string') { try { d = JSON.parse(d); } catch (x) { return; } }
    if (!d || d.type !== 'MEASURE' || !d.details || !d.details.height) return;
    const s = slides.find((x) => x.frame && x.frame.contentWindow === e.source); if (!s) return;
    s.ok = true; clearTimeout(s.t); setH(s, Math.ceil(d.details.height));
  });

  /* ── movement ── */
  function offsetFor(i) { return -i * (sw + GAP); }
  function go(i, instant) {
    idx = Math.max(0, Math.min(maxIdx(), i));
    if (instant) track.classList.add('drag'); track.style.transform = 'translateX(' + offsetFor(idx) + 'px)'; if (instant) { void track.offsetWidth; track.classList.remove('drag'); }
    for (let k = idx; k < Math.min(slides.length, idx + per + 2); k++) ensure(k);
    slides.forEach((s, k) => { const vis = k >= idx && k < idx + per; s.el.classList.toggle('act', vis); s.el.setAttribute('aria-hidden', vis ? 'false' : 'true'); s.el.querySelectorAll('a,button,[tabindex]').forEach((n) => { n.tabIndex = vis ? 0 : -1; }); if (s.live) setLive(s, false); });
    $dots();
    fitHeight(); setTimeout(fitHeight, 400);
  }
  function $dots() { Array.from(dotsEl.children).forEach((b, i) => b.setAttribute('aria-selected', i === idx ? 'true' : 'false')); }
  function userGo(i) { go(i); restart(); }
  const next = () => go(idx >= maxIdx() ? 0 : idx + 1);
  document.getElementById('cNext').addEventListener('click', () => { userGo(idx >= maxIdx() ? 0 : idx + 1); });
  document.getElementById('cPrev').addEventListener('click', () => { userGo(idx <= 0 ? maxIdx() : idx - 1); });

  /* ── interact with an embed (tap) ── */
  function setLive(s, on) {
    s.live = on; s.el.classList.toggle('live', on); s.el.querySelector('.done').hidden = !on; pause.live = slides.some((x) => x.live); update();
  }
  slides.forEach((s) => {
    if (s.more) return;
    const sh = s.el.querySelector('.cshield');
    sh.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); setLive(s, true); } });
    s.el.querySelector('.done').addEventListener('click', () => setLive(s, false));
    sh.addEventListener('pointerup', (e) => { if (!drag.moved && e.button === 0) setLive(s, true); });
  });

  /* ── drag / swipe ── */
  const drag = { on: false, moved: false, x0: 0, y0: 0, base: 0, t0: 0, dx: 0 };
  cv.addEventListener('pointerdown', (e) => {
    if (e.button !== 0 || (e.target.closest('a,button') && !e.target.closest('.cgrip'))) return;
    if (e.target.closest('.cslide.live .cembed')) return;
    drag.on = true; drag.moved = false; drag.x0 = e.clientX; drag.y0 = e.clientY; drag.base = offsetFor(idx); drag.t0 = performance.now(); drag.dx = 0; pause.touch = true; update();
  });
  cv.addEventListener('pointermove', (e) => {
    if (!drag.on) return; const dx = e.clientX - drag.x0, dy = e.clientY - drag.y0;
    if (!drag.moved) { if (Math.abs(dx) < 7 || Math.abs(dx) < Math.abs(dy)) return; drag.moved = true; track.classList.add('drag'); try { cv.setPointerCapture(e.pointerId); } catch (x) {} }
    drag.dx = dx; let off = drag.base + dx; const min = offsetFor(maxIdx()); if (off > 0) off *= 0.35; else if (off < min) off = min + (off - min) * 0.35;
    track.style.transform = 'translateX(' + off + 'px)';
  });
  function end() {
    if (!drag.on) return; drag.on = false; track.classList.remove('drag');
    if (drag.moved) {
      const v = drag.dx / Math.max(1, performance.now() - drag.t0), step = sw + GAP; let n = Math.round(-(drag.base + drag.dx) / step);
      if (Math.abs(v) > 0.45) n = idx + (v < 0 ? 1 : -1); else if (Math.abs(drag.dx) > step * 0.18) n = idx + (drag.dx < 0 ? 1 : -1);
      go(n); restart();
    }
    setTimeout(() => { drag.moved = false; }, 0); pause.touch = false; setTimeout(update, 4000);   // resume ~4s after letting go
  }
  cv.addEventListener('pointerup', end); cv.addEventListener('pointercancel', end); cv.addEventListener('lostpointercapture', () => { if (drag.on) end(); });
  cv.addEventListener('mouseenter', () => { pause.hover = true; update(); }); cv.addEventListener('mouseleave', () => { pause.hover = false; update(); });
  cv.addEventListener('focusin', () => { pause.hover = true; update(); }); cv.addEventListener('focusout', () => { pause.hover = false; update(); });
  cv.addEventListener('keydown', (e) => { if (e.key === 'ArrowRight') { userGo(idx + 1); e.preventDefault(); } else if (e.key === 'ArrowLeft') { userGo(idx - 1); e.preventDefault(); } else if (e.key === 'Escape') slides.forEach((s) => s.live && setLive(s, false)); });

  /* ── auto-advance: slow, and paused when hidden / off-screen / touched / user-paused ── */
  const pbtn = document.getElementById('cPause');
  pbtn.setAttribute('aria-pressed', pause.user ? 'true' : 'false');
  pbtn.addEventListener('click', () => { pause.user = !pause.user; pbtn.setAttribute('aria-pressed', pause.user ? 'true' : 'false'); pbtn.setAttribute('aria-label', pause.user ? 'Resume auto-advance' : 'Pause auto-advance'); update(); });
  function paused() { return pause.user || pause.touch || pause.hidden || pause.off || pause.live || pause.hover; }
  function update() {
    clearInterval(timer); timer = null;
    if (!paused()) timer = setInterval(() => { if (!paused() && !drag.on) next(); }, AUTO);
    const why = pause.user ? 'Paused' : pause.live ? 'Paused while you interact with a post' : paused() ? 'Paused' : 'Auto-advance every ' + Math.round(AUTO / 1000) + ' seconds';
    status.textContent = why + ' · swipe or drag to browse · tap a post to interact with it.';
  }
  function restart() { update(); }
  document.addEventListener('visibilitychange', () => { pause.hidden = document.hidden; update(); });
  if ('IntersectionObserver' in window) new IntersectionObserver((en) => { pause.off = !en[0].isIntersecting; update(); }, { threshold: 0.25 }).observe(cv);
  window.addEventListener('resize', layout);

  layout(); update();
  window.__dwCarousel = { get idx() { return idx; }, get per() { return per; }, slides, paused, go };
})();
