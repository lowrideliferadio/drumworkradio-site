/* Drum Work Radio — station identity for the studio remote page (config only: stream/config.js IDENTITY + ../theme.json). */
(function () {
  'use strict';
  const I = (window.DW_STATION || {}).IDENTITY || {};
  const th = () => (window.DW_THEME && DW_THEME.get && DW_THEME.get().text) || {};
  function run() {
    const name = I.NAME || th().stationName || 'Drum Work Radio'; window.DW_NAME = name;
    document.querySelectorAll('.unit-top b').forEach((b) => { b.textContent = name.toUpperCase(); });
    if (I.LOGO) document.querySelectorAll('.unit-top img').forEach((l) => { l.src = new URL(I.LOGO, new URL('../', location.href)).href; l.alt = I.LOGO_ALT || name; });
    document.title = document.title.replace(/·\s*[^(]+\(/, '· ' + name + ' (');
    try {
      const c = (window.DW_THEME && DW_THEME.get && DW_THEME.get().colors) || {};
      if (c.accent) document.documentElement.style.setProperty('--blue', c.accent);
    } catch (e) {}
  }
  run(); window.addEventListener('load', run);
})();
