/* Drum Work Radio — station identity for the Lowride control room page (config only).
   Reads stream/config.js IDENTITY + ../theme.json: name, subline, logo, public site link, accent colors, AI host names.
   To reuse the control room for another station change those files only (see REUSE-FOR-JLR.md). */
(function () {
  'use strict';
  const $$ = (s) => [...document.querySelectorAll(s)];
  const I = (window.DW_STATION || {}).IDENTITY || {};
  let swaps = [], name = 'Drum Work Radio';
  function build() {
    const th = (window.DW_THEME && DW_THEME.get && DW_THEME.get().text) || {};
    name = I.NAME || th.stationName || 'Drum Work Radio';
    const H = I.HOSTS || []; swaps = [];
    if (H[0] && H[0].name && H[0].name !== 'Host One') swaps.push([/Host One/g, H[0].name], [/HOST ONE/g, H[0].name.toUpperCase()]);
    if (H[1] && H[1].name && H[1].name !== 'Host Two') swaps.push([/Host Two/g, H[1].name], [/HOST TWO/g, H[1].name.toUpperCase()]);
    if (name !== 'Drum Work Radio') swaps.push([/Drum Work Radio|DRUM WORK RADIO/g, name]);
  }
  function skin() {
    $$('.brand .word').forEach((w) => { w.textContent = name.toUpperCase(); });
    if (I.SUBLINE) $$('.top .brand .sub').forEach((s) => { s.textContent = I.SUBLINE; });
    if (I.LOGO) $$('.brand .logo img').forEach((l) => { l.src = I.LOGO; l.alt = I.LOGO_ALT || name; });
    $$('a[href="../#video"]').forEach((a) => { if (I.PUBLIC_SITE) a.href = I.PUBLIC_SITE.replace(/#.*$/, '') + '#video'; });
    document.title = document.title.replace(/—\s*[^(]+\(/, '— ' + name + ' (');
    try {
      const c = (window.DW_THEME && DW_THEME.get && DW_THEME.get().colors) || {};
      if (c.accent) document.documentElement.style.setProperty('--accent', c.accent);
      if (c.glow || c.lcd) document.documentElement.style.setProperty('--accent2', c.glow || c.lcd);
    } catch (e) {}
  }
  let busy = false;
  function text(root) {
    if (!swaps.length || busy) return; busy = true;
    const w = document.createTreeWalker(root || document.body, NodeFilter.SHOW_TEXT); let n;
    while ((n = w.nextNode())) { const p = n.parentNode && n.parentNode.nodeName; if (p === 'SCRIPT' || p === 'STYLE') continue; let t = n.nodeValue, o = t; swaps.forEach(([re, v]) => { t = t.replace(re, v); }); if (t !== o) n.nodeValue = t; }
    busy = false;
  }
  function run() { build(); skin(); text(); }
  run();
  window.addEventListener('load', run);
  if (window.DW_THEME && DW_THEME.on) try { DW_THEME.on('change', run); } catch (e) {}
  let tm = 0; new MutationObserver(() => { if (!swaps.length) return; clearTimeout(tm); tm = setTimeout(() => text(), 150); }).observe(document.body, { childList: true, subtree: true, characterData: true });
})();
