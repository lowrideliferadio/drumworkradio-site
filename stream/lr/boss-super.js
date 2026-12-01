/* Ported from the Lowride Life Radio control room front end (owner's code) for Drum Work Radio by tools/port-lowride.py.
   API calls go through stream/lr/bridge.js: real station API when stream/config.js has API_BASE, otherwise the labeled DEMO (lr/demo-core.js + lr/mock.js). */
/* Boss Advanced Intelligence panel + avatar picker (mgr14). */
(function () {
  'use strict';
  var H = {'X-ETB': '1', 'Content-Type': 'application/json'};
  var DEF = 'assets/boss-face.png';
  function $(id) { return document.getElementById(id); }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return {'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;'}[c]; }); }

  function applyAvatar(info) {
    if (!info || !info.src) return;
    var custom = info.avatar && info.avatar !== 'default';
    window._bossFace = custom ? info.src : DEF;
    var root = $('mgrAvatar'), vid = $('mgrAvatarVideo'), fb = $('mgrAvatarFallback');
    if (vid) {
      if (custom) { try { vid.pause(); } catch (e) {} vid.style.display = 'none'; }
      else { vid.style.display = ''; try { var p = vid.play(); if (p && p.catch) p.catch(function () {}); } catch (e) {} }
    }
    if (fb) { fb.src = custom ? info.src : DEF; fb.hidden = false; }
    var pr = $('mgrPixelRoom'), badge = $('bxPxBadge');
    if (pr) {
      if (!badge) { badge = document.createElement('img'); badge.id = 'bxPxBadge'; badge.className = 'bx-px-badge'; badge.alt = ''; pr.appendChild(badge); }
      badge.src = window._bossFace; badge.hidden = !custom;
    }
    document.querySelectorAll('#mgrChatLog img.mgr-msg-face').forEach(function (im) { im.src = window._bossFace; });
    var picks = $('bxAvatars');
    if (picks && info.options) {
      picks.innerHTML = info.options.map(function (o) {
        return '<button type="button" class="bx-av' + (o.key === info.avatar ? ' on' : '') + '" data-k="' + esc(o.key) + '" title="' + esc(o.label) + '">' +
          '<img src="' + esc(o.src) + '" alt="" loading="lazy"><span>' + esc(o.label) + '</span></button>';
      }).join('');
    }
    paintToggle(info.advanced);
  }

  function paintToggle(on) {
    var b = $('bxToggle');
    if (!b || on === undefined) return;
    b.setAttribute('aria-pressed', on ? 'true' : 'false');
    b.textContent = 'Boss Advanced Intelligence: ' + (on ? 'ON' : 'OFF');
    b.classList.toggle('on', !!on);
    var n = $('bxToggleNote');
    if (n) n.textContent = on
      ? 'She watches the station every 5 min, fixes safe things herself, and asks you before anything bigger.'
      : 'Plain chat only. No auto-fixes, no proactive checks. (The basic 1-minute watchdog still runs.)';
  }

  function paintAudit(rows) {
    var el = $('bxAudit');
    if (!el) return;
    if (!rows || !rows.length) { el.innerHTML = '<span class="sub2">No actions logged yet.</span>'; return; }
    el.innerHTML = rows.slice(0, 40).map(function (r) {
      return '<div class="bx-row"><span class="when">' + esc(r.time) + '</span> <b>' + esc(r.action) + '</b>' +
        (r.auto ? ' <span class="bx-tag">auto</span>' : '') + ' — ' + esc(r.reason) + ' → <i>' + esc(r.result) + '</i></div>';
    }).join('');
  }

  function paintPending(list) {
    var el = $('bxPending');
    if (!el) return;
    if (!list || !list.length) { el.innerHTML = ''; return; }
    el.innerHTML = '<div class="silk">WAITING ON YOUR OK</div>' + list.map(function (p) {
      return '<div class="bx-row">#' + p.id + ' ' + esc(p.text) + ' <span class="sub2">(' + esc(p.reason) + ')</span> ' +
        '<button type="button" class="cap bx-ap" data-id="' + p.id + '">Approve</button> ' +
        '<button type="button" class="cap bx-dn" data-id="' + p.id + '">Deny</button></div>';
    }).join('') + '<p class="sub2">Or type “approve” in chat.</p>';
  }

  async function get(u) { var r = await fetch(u, {credentials: 'same-origin', headers: {'X-ETB': '1'}}); return r.json(); }
  async function post(u, b) { var r = await fetch(u, {method: 'POST', credentials: 'same-origin', headers: H, body: JSON.stringify(b || {})}); return r.json(); }

  async function loadPublic() { try { applyAvatar(await get('/api/manager/avatar')); } catch (e) {} }
  async function loadOwner() {
    var panel = $('bxPanel');
    try {
      var s = await get('/api/manager/settings');
      if (!s || !s.ok) { if (panel) panel.hidden = true; var mb0 = $('bxUpWrap'); if (mb0) mb0.hidden = true; return; }
      if (panel) panel.hidden = false; var mb = $('bxUpWrap'); if (mb) mb.hidden = false;
      applyAvatar(s); paintPending(s.pending);
      var a = await get('/api/manager/audit'); paintAudit(a.audit);
    } catch (e) { if (panel) panel.hidden = true; }
  }

  function bind() {
    var panel = $('bxPanel');
    if (!panel || panel._b) return; panel._b = 1;
    panel.addEventListener('click', async function (ev) {
      var t = ev.target.closest('button'); if (!t) return;
      if (t.id === 'bxToggle') {
        var on = t.getAttribute('aria-pressed') !== 'true';
        if (!on && !confirm('Turn OFF Boss Advanced Intelligence? She goes back to plain chat.')) return;
        applyAvatar(await post('/api/manager/settings', {advanced: on})); loadOwner();
      } else if (t.classList.contains('bx-av')) {
        applyAvatar(await post('/api/manager/settings', {avatar: t.getAttribute('data-k')})); loadOwner();
      } else if (t.id === 'bxUploadBtn' || t.id === 'bxUploadMain') {
        $('bxUpload').click();
      } else if (t.id === 'bxDiag') {
        t.disabled = true; t.textContent = 'Checking…';
        try { var d = await post('/api/manager/diagnose', {}); $('bxDiagOut').textContent = d.summary || d.error || ''; } catch (e) {}
        t.disabled = false; t.textContent = 'Run full check now'; loadOwner();
      } else if (t.classList.contains('bx-ap') || t.classList.contains('bx-dn')) {
        var r = await post('/api/manager/approve', {id: +t.getAttribute('data-id'), deny: t.classList.contains('bx-dn')});
        $('bxDiagOut').textContent = r.result || r.error || ''; loadOwner();
      }
    });
    var mainBtn = $('bxUploadMain');
    if (mainBtn) mainBtn.addEventListener('click', function () { var u = $('bxUpload'); if (u) u.click(); });
    var up = $('bxUpload');
    function say(t) { var o = $('bxDiagOut'), m = $('bxUpMsg'); if (o) o.textContent = t; if (m) m.textContent = t; }
    async function send(dataUrl) {
      say('Uploading her new picture…');
      try {
        var r = await post('/api/manager/avatar-upload', {image: dataUrl});
        say(r.ok ? 'Saved — that\'s her new picture. Your old one is still in the list.' : ('Upload failed: ' + (r.error || 'try a JPG or PNG')));
        applyAvatar(r); loadOwner();
      } catch (e) { say('Upload failed — check your connection and try again.'); }
    }
    function raw(f) {
      var fr = new FileReader();
      fr.onload = function () { send(String(fr.result || '')); };
      fr.onerror = function () { say('Could not read that file.'); };
      fr.readAsDataURL(f);
    }
    if (up) up.addEventListener('change', function () {
      var f = up.files && up.files[0]; up.value = '';
      if (!f) return;
      if (f.size > 12 * 1024 * 1024) { say('That photo is over 12 MB — pick a smaller one.'); return; }
      var heic = /hei[cf]/i.test(f.type || '') || /\.hei[cf]$/i.test(f.name || '');
      var img = new Image(), url = URL.createObjectURL(f);
      img.onload = function () {
        try {
          var c = document.createElement('canvas'); c.width = c.height = 544;
          var sc = Math.max(544 / img.naturalWidth, 544 / img.naturalHeight), w = img.naturalWidth * sc, h = img.naturalHeight * sc;
          c.getContext('2d').drawImage(img, (544 - w) / 2, (544 - h) / 2, w, h);
          URL.revokeObjectURL(url);
          send(c.toDataURL('image/jpeg', 0.9));
        } catch (e) { URL.revokeObjectURL(url); raw(f); }
      };
      // Browser can't draw it (e.g. HEIC on some Macs): send the original, the server converts it.
      img.onerror = function () { URL.revokeObjectURL(url); raw(f); };
      if (heic && !/Safari/.test(navigator.userAgent)) { raw(f); return; }
      img.src = url;
    });
  }

  // Keep chat faces in sync after the chat repaints.
  var obs = new MutationObserver(function () {
    if (!window._bossFace || window._bossFace === DEF) return;
    document.querySelectorAll('#mgrChatLog img.mgr-msg-face').forEach(function (im) { if (im.getAttribute('src') !== window._bossFace) im.src = window._bossFace; });
  });
  function start() {
    bind(); loadPublic(); loadOwner();
    var log = $('mgrChatLog'); if (log) obs.observe(log, {childList: true});
    setInterval(loadOwner, 30000);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
})();
