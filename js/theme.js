/* Drumwork Radio — THEME ENGINE (shared by the player, the stream control page and the Studio).
   One theme = one JSON object (see theme.json). It is applied as CSS variables on <html>, so every page
   that loads this file picks up the same look.

   Where the theme comes from, strongest first:
     1) "local"     — saved in THIS browser by the Studio (localStorage). Only the person who saved it sees it.
     2) "published" — the theme.json file in the site (what everyone sees). Cached in localStorage for a flash-free load.
     3) built-in default (Blue Dungeon).
   No secrets live here. The theme is public data. Text from imported files is only ever inserted with textContent. */
(function () {
  'use strict';
  var KEY = 'dw_theme_v1', PUBKEY = 'dw_theme_pub_v1', VERSION = 1;
  var script = document.currentScript, SRC = script ? script.src : location.href;
  var URLATTR = script && script.getAttribute('data-theme-url');
  var FONT_BASE = new URL('../assets/fonts/', SRC).href;

  /* ───────── fonts (all self-hosted, SIL Open Font License) ───────── */
  var FONTS = {
    display: [
      { id: 'silkscreen', label: 'Silkscreen', family: 'Silkscreen', px: 8, note: 'default · tiny caps' },
      { id: 'pressstart', label: 'Press Start 2P', family: 'Press Start 2P', px: 8, note: 'chunky arcade', wide: 1 },
      { id: 'pixelify', label: 'Pixelify Sans', family: 'Pixelify Sans', px: 9, note: 'friendly pixel' },
      { id: 'jersey10', label: 'Jersey 10', family: 'Jersey 10', px: 10, note: 'tall sports pixel' },
      { id: 'tiny5', label: 'Tiny5', family: 'Tiny5', px: 8, note: 'very small' },
      { id: 'dotgothic', label: 'DotGothic16', family: 'DotGothic16', px: 9, note: 'dot-matrix' }
    ],
    body: [
      { id: 'vt323', label: 'VT323', family: 'VT323', note: 'default · terminal' },
      { id: 'sharetech', label: 'Share Tech Mono', family: 'Share Tech Mono', note: 'clean tech mono' },
      { id: 'plexmono', label: 'IBM Plex Mono', family: 'IBM Plex Mono', note: 'readable mono' },
      { id: 'spacemono', label: 'Space Mono', family: 'Space Mono', note: 'quirky mono' },
      { id: 'pixelify', label: 'Pixelify Sans', family: 'Pixelify Sans', note: 'pixel body' },
      { id: 'system', label: 'System font', family: 'system-ui', note: 'no download, fastest', stack: 'system-ui,-apple-system,"Segoe UI",Roboto,sans-serif' }
    ]
  };
  var FILES = { 'Pixelify Sans': 'pixelify-sans-400', 'Jersey 10': 'jersey-10-400', 'Tiny5': 'tiny5-400', 'DotGothic16': 'dotgothic16-400', 'Share Tech Mono': 'share-tech-mono-400', 'IBM Plex Mono': 'ibm-plex-mono-400', 'Space Mono': 'space-mono-400' };
  function injectFaces() {
    if (document.getElementById('dw-fonts')) return;
    var css = Object.keys(FILES).map(function (f) { return "@font-face{font-family:'" + f + "';src:url(" + FONT_BASE + FILES[f] + ".woff2) format('woff2');font-weight:400;font-display:swap}"; }).join('');
    var st = document.createElement('style'); st.id = 'dw-fonts'; st.textContent = css; (document.head || document.documentElement).appendChild(st);
  }

  /* ───────── defaults + presets ───────── */
  var DEFAULT = {
    version: VERSION, name: 'Blue Dungeon', preset: 'blue-dungeon',
    colors: { bg: '#040a16', panel: '#10233f', accent: '#35e0ff', lcd: '#35e0ff', text: '#bff3ff', glow: '#35e0ff' },
    viz: { mode: 'auto', low: '#1397b8', mid: '#35e0ff', high: '#9ff6ff' },
    fonts: { display: 'silkscreen', body: 'vt323' },
    fx: { glow: 1, bevel: 1, pixel: 'auto', radius: 0, crt: false, crtStrength: 0.5, texture: 'brick' },
    text: {
      stationName: 'Drumwork Radio',
      tagline: 'Underground hip hop internet radio',
      headerText: '',
      footer: '© Drumwork Radio · Drumwork Music Group',
      socials: [
        { label: 'Instagram', url: 'https://www.instagram.com/drumworkmusic/', handle: '@drumworkmusic' },
        { label: 'YouTube', url: 'https://www.youtube.com/@drumworkmusicgroup', handle: '@drumworkmusicgroup' },
        { label: 'SoundCloud', url: '', handle: 'TBD' },
        { label: 'Submit a beat', url: '', handle: 'TBD' }
      ]
    }
  };
  function P(id, name, bg, panel, accent, lcd, text, glow, extra) { return Object.assign({ id: id, name: name, colors: { bg: bg, panel: panel, accent: accent, lcd: lcd, text: text, glow: glow } }, extra || {}); }
  var PRESETS = [
    P('blue-dungeon', 'Blue Dungeon', '#040a16', '#10233f', '#35e0ff', '#35e0ff', '#bff3ff', '#35e0ff', { note: 'the current look' }),
    P('crimson-crypt', 'Crimson Crypt', '#14050a', '#3f1021', '#ff4d5e', '#ff5a4a', '#ffd9d9', '#ff3b4e'),
    P('toxic-green', 'Toxic Green', '#030f06', '#0f3a1b', '#39ff6a', '#8dff3a', '#d9ffdd', '#39ff6a'),
    P('royal-purple', 'Royal Purple', '#0b0518', '#2a1155', '#b57bff', '#d19bff', '#f0e2ff', '#a05cff'),
    P('gold-vault', 'Gold Vault', '#120d03', '#3b2a0a', '#ffc23a', '#ffd04a', '#fff0c9', '#ffb81f'),
    P('ice', 'Ice', '#05101a', '#1d3f5c', '#bfeaff', '#e6faff', '#f2fbff', '#9fdcff', { fx: { texture: 'grid' } }),
    P('ember-forge', 'Ember Forge', '#140803', '#45200c', '#ff8a2a', '#ffa03a', '#ffe4cb', '#ff7a1a'),
    P('neon-vapor', 'Neon Vapor', '#0a0318', '#2b1058', '#ff4fd8', '#3df5ff', '#ffe0f8', '#ff4fd8', { viz: { mode: 'custom', low: '#7a2cff', mid: '#ff4fd8', high: '#3df5ff' } }),
    P('midnight-teal', 'Midnight Teal', '#02100f', '#0d3b3a', '#2ef2d0', '#5cffe0', '#d4fff7', '#2ef2d0'),
    P('steel-slate', 'Steel Slate', '#06080b', '#2a313a', '#8fb4d8', '#a8c8e8', '#e3ebf3', '#7fa2c6', { fx: { texture: 'dots' } })
  ];

  /* ───────── colour maths (must match tools/themeify-css.py) ───────── */
  var BASE = { b: [4, 10, 22], p: [16, 35, 63], a: [53, 224, 255], t: [191, 243, 255], g: [53, 224, 255], l: [53, 224, 255] };
  function hex2rgb(h) { h = String(h || '').replace('#', ''); if (h.length === 3) h = h.replace(/./g, '$&$&'); var n = parseInt(h, 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; }
  function rgb2hex(c) { return '#' + c.map(function (v) { v = Math.max(0, Math.min(255, Math.round(v))); return (v < 16 ? '0' : '') + v.toString(16); }).join(''); }
  function rgb2hsl(c) {
    var r = c[0] / 255, g = c[1] / 255, b = c[2] / 255, mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = (mx + mn) / 2, h = 0, s = 0, d = mx - mn;
    if (d) { s = l > 0.5 ? d / (2 - mx - mn) : d / (mx + mn); h = mx === r ? (g - b) / d + (g < b ? 6 : 0) : mx === g ? (b - r) / d + 2 : (r - g) / d + 4; h *= 60; }
    return [h, s * 100, l * 100];
  }
  function hsl2rgb(h, s, l) {
    h = ((h % 360) + 360) % 360 / 360; s = Math.max(0, Math.min(100, s)) / 100; l = Math.max(0, Math.min(100, l)) / 100;
    if (!s) return [l * 255, l * 255, l * 255];
    var q = l < 0.5 ? l * (1 + s) : l + s - l * s, p = 2 * l - q;
    function f(t) { t = (t + 1) % 1; return t < 1 / 6 ? p + (q - p) * 6 * t : t < 0.5 ? q : t < 2 / 3 ? p + (q - p) * (2 / 3 - t) * 6 : p; }
    return [f(h + 1 / 3) * 255, f(h) * 255, f(h - 1 / 3) * 255];
  }
  var BASEHSL = {}; Object.keys(BASE).forEach(function (k) { BASEHSL[k] = rgb2hsl(BASE[k]); });
  function famTriple(k, hex) { var u = rgb2hsl(hex2rgb(hex)), b = BASEHSL[k]; return { h: u[0], s: b[1] ? u[1] / b[1] : 1, l: u[2] - b[2] }; }
  function shifted(def, k, hex) { // take the default colour `def` (rgb) and move it into the family chosen by `hex`
    var d = rgb2hsl(def), t = famTriple(k, hex), b = BASEHSL[k];
    return hsl2rgb(t.h + (d[0] - b[0]), d[1] * t.s, d[2] + t.l);
  }

  /* named default colours used by the canvases in js/player.js (all from the blue dungeon palette) */
  var NAMED = {
    cy: [53, 224, 255], hi: [159, 246, 255], mid: [31, 182, 216], d1: [19, 151, 184], d2: [13, 111, 143], d3: [13, 74, 102], top: [232, 255, 255],
    tx: [191, 248, 255], dim: [30, 80, 100], ax: [60, 140, 170], bl: [30, 110, 170], off: [84, 112, 137],
    bg1: [3, 30, 42], bg2: [2, 12, 20], vb1: [4, 28, 44], vb2: [2, 9, 18], cb1: [3, 26, 38]
  };
  var T = { cfg: null, ver: 0, cache: {} };
  function colorOf(name, fam, a) {
    var key = name + '|' + fam + '|' + a, hit = T.cache[key]; if (hit) return hit;
    var def = NAMED[name]; if (!def) def = [255, 255, 255];
    var th = T.cfg || DEFAULT, c = th.colors, rgb;
    if (fam === 'viz' && th.viz.mode === 'custom') {
      var v = th.viz, role = { d3: 'low', d2: 'low', d1: 'low', cy: 'mid', mid: 'mid', hi: 'high', top: 'high', tx: 'high' }[name] || 'mid';
      var hx = v[role], base = hex2rgb(hx);
      if (name === 'd3') base = shiftL(base, -16); else if (name === 'd2') base = shiftL(base, -8); else if (name === 'top') base = shiftL(base, 12);
      rgb = base;
    } else {
      if (fam === 'viz') fam = 'lcd';   // auto visualizer colours follow the LCD colour
      var MAP = { lcd: ['l', c.lcd], text: ['t', c.text], bg: ['b', c.bg], panel: ['p', c.panel], glow: ['g', c.glow], accent: ['a', c.accent] }, m = MAP[fam] || MAP.lcd;
      rgb = shifted(def, m[0], m[1]);
    }
    var r = rgb.map(Math.round), out = a == null || a >= 1 ? 'rgb(' + r.join(',') + ')' : 'rgba(' + r.join(',') + ',' + a + ')';
    T.cache[key] = out; return out;
  }
  function shiftL(rgb, d) { var h = rgb2hsl(rgb); return hsl2rgb(h[0], h[1], h[2] + d); }
  function rgbOf(name, fam) { var m = /rgb\((\d+),(\d+),(\d+)\)/.exec(colorOf(name, fam)); return [+m[1], +m[2], +m[3]]; }

  /* ───────── validate / merge ───────── */
  var HEX = /^#[0-9a-fA-F]{6}$/;
  function clampN(v, a, b, d) { v = parseFloat(v); return isFinite(v) ? Math.max(a, Math.min(b, v)) : d; }
  function str(v, d, max) { return typeof v === 'string' ? v.slice(0, max || 200) : d; }
  function fontId(group, v, d) { return FONTS[group].some(function (f) { return f.id === v; }) ? v : d; }
  function sanitize(src) {
    src = src && typeof src === 'object' ? src : {};
    var o = JSON.parse(JSON.stringify(DEFAULT)), c = src.colors || {};
    Object.keys(o.colors).forEach(function (k) { if (typeof c[k] === 'string' && HEX.test(c[k])) o.colors[k] = c[k].toLowerCase(); });
    var v = src.viz || {}; o.viz.mode = v.mode === 'custom' ? 'custom' : 'auto';
    ['low', 'mid', 'high'].forEach(function (k) { if (typeof v[k] === 'string' && HEX.test(v[k])) o.viz[k] = v[k].toLowerCase(); });
    var f = src.fonts || {}; o.fonts.display = fontId('display', f.display, 'silkscreen'); o.fonts.body = fontId('body', f.body, 'vt323');
    var x = src.fx || {};
    o.fx.glow = clampN(x.glow, 0, 2, 1); o.fx.bevel = clampN(x.bevel, 0, 2, 1); o.fx.radius = Math.round(clampN(x.radius, 0, 16, 0));
    o.fx.pixel = (x.pixel === 'auto' || x.pixel == null) ? 'auto' : Math.round(clampN(x.pixel, 1, 4, 2));
    o.fx.crt = x.crt === true || x.crt === 'on'; o.fx.crtStrength = clampN(x.crtStrength, 0, 1, 0.5);
    o.fx.texture = ['brick', 'grid', 'dots', 'none'].indexOf(x.texture) >= 0 ? x.texture : 'brick';
    var t = src.text || {};
    ['stationName', 'tagline', 'headerText', 'footer'].forEach(function (k) { o.text[k] = str(t[k], DEFAULT.text[k], k === 'footer' || k === 'headerText' ? 240 : 80); });
    if (Array.isArray(t.socials)) {
      o.text.socials = t.socials.slice(0, 8).map(function (s) {
        s = s || {}; var u = str(s.url, '', 300); if (u && !/^https?:\/\//i.test(u)) u = '';
        return { label: str(s.label, '', 40), url: u, handle: str(s.handle, '', 60) };
      }).filter(function (s) { return s.label; });
    }
    o.name = str(src.name, 'Custom', 60); o.preset = str(src.preset, 'custom', 40); o.version = VERSION;
    return o;
  }

  /* ───────── apply to the page ───────── */
  var root = document.documentElement;
  function brickFilter(c) {
    var p = rgb2hsl(hex2rgb(c.panel)), b = BASEHSL.p, ps = b[1] ? p[1] / b[1] : 1;
    return 'hue-rotate(' + Math.round(p[0] - b[0]) + 'deg) saturate(' + (1.1 * Math.min(2, ps)).toFixed(2) + ') brightness(' + (1 + (p[2] - b[2]) / 45).toFixed(2) + ')';
  }
  function apply(th) {
    T.cfg = th; T.ver++; T.cache = {};
    var s = root.style, c = th.colors, fam = { b: c.bg, p: c.panel, a: c.accent, t: c.text, g: c.glow };
    Object.keys(fam).forEach(function (k) { var t = famTriple(k, fam[k]); s.setProperty('--' + k + 'h', t.h.toFixed(1)); s.setProperty('--' + k + 's', t.s.toFixed(3)); s.setProperty('--' + k + 'l', t.l.toFixed(2) + '%'); });
    s.setProperty('--accent-rgb', hex2rgb(c.accent).join(',')); s.setProperty('--glow-rgb', hex2rgb(c.glow).join(','));
    s.setProperty('--lcd-color', c.lcd); s.setProperty('--accent-hex', c.accent); s.setProperty('--bg-hex', c.bg); s.setProperty('--panel-hex', c.panel); s.setProperty('--text-hex', c.text);
    s.setProperty('--glow', th.fx.glow); s.setProperty('--bevel', th.fx.bevel); s.setProperty('--r', th.fx.radius + 'px');
    var pn = th.fx.pixel === 'auto' ? 2 : th.fx.pixel; s.setProperty('--pixn', pn);
    s.setProperty('--brick-filter', brickFilter(c));
    var fh = Math.round(rgb2hsl(hex2rgb(c.accent))[0] - 200);
    s.setProperty('--flame-filter', 'hue-rotate(' + fh + 'deg)'); s.setProperty('--flame-inv', 'hue-rotate(' + (-fh) + 'deg)');
    s.setProperty('--crt', th.fx.crtStrength);
    var fd = FONTS.display.filter(function (f) { return f.id === th.fonts.display; })[0], fb = FONTS.body.filter(function (f) { return f.id === th.fonts.body; })[0];
    s.setProperty('--px', "'" + fd.family + "','Silkscreen','Press Start 2P',ui-monospace,monospace");
    s.setProperty('--mono', fb.stack || ("'" + fb.family + "','VT323',ui-monospace,Menlo,monospace"));
    root.setAttribute('data-crt', th.fx.crt ? 'on' : 'off'); root.setAttribute('data-tex', th.fx.texture);
    root.setAttribute('data-corners', th.fx.radius ? 'round' : 'square');
    var tc = document.querySelector('meta[name=theme-color]'); if (tc) tc.setAttribute('content', c.bg);
    applyText(th);
    try { window.dispatchEvent(new CustomEvent('dw-theme', { detail: th })); } catch (e) {}
  }
  function applyText(th) {
    if (!document.body) return;
    var t = th.text;
    [].forEach.call(document.querySelectorAll('[data-t]'), function (el) {
      var k = el.getAttribute('data-t'), v = t[k]; if (v == null) return;
      el.textContent = el.hasAttribute('data-t-upper') ? v.toUpperCase() : v;
      if (el.hasAttribute('data-t-hide-empty')) el.hidden = !v;
    });
    if (document.documentElement.hasAttribute('data-dw-title')) document.title = t.stationName + ' — ' + t.tagline;
  }

  /* ───────── storage ───────── */
  function readLS(k) { try { var v = localStorage.getItem(k); return v ? JSON.parse(v) : null; } catch (e) { return null; } }
  function writeLS(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch (e) { return false; } }
  function delLS(k) { try { localStorage.removeItem(k); } catch (e) {} }
  var local = readLS(KEY), pub = readLS(PUBKEY);
  var state = { source: local ? 'local' : pub ? 'published' : 'default', published: pub ? sanitize(pub) : null };
  var boot = sanitize(local || pub || DEFAULT);
  injectFaces(); apply(boot);

  var listeners = [];
  function same(a, b) { return JSON.stringify(a) === JSON.stringify(b); }
  var API = window.DW_THEME = {
    version: VERSION, FONTS: FONTS, PRESETS: PRESETS, DEFAULT: DEFAULT, NAMED: NAMED,
    get: function () { return T.cfg; },
    source: function () { return state.source; },
    published: function () { return state.published; },
    isLocalDifferent: function () { return state.source === 'local' && !same(T.cfg, state.published || DEFAULT); },
    sanitize: sanitize,
    preview: function (th) { apply(sanitize(th)); },               // apply only, nothing saved
    save: function (th) { var s = sanitize(th); var ok = writeLS(KEY, s); apply(s); state.source = 'local'; badge(); return ok; },   // this browser only
    useLocal: function () { var l = readLS(KEY); apply(sanitize(l || state.published || DEFAULT)); state.source = l ? 'local' : (state.published ? 'published' : 'default'); badge(); },
    clearLocal: function () { delLS(KEY); apply(sanitize(state.published || DEFAULT)); state.source = state.published ? 'published' : 'default'; badge(); },
    reset: function () { delLS(KEY); apply(sanitize(DEFAULT)); state.source = 'default'; badge(); },
    exportJSON: function (th) { var s = sanitize(th || T.cfg); s._about = 'Drumwork Radio theme. Put this file in the repo root as theme.json to publish it.'; return JSON.stringify(s, null, 2) + '\n'; },
    importJSON: function (text) { var o = JSON.parse(text); if (!o || typeof o !== 'object' || (!o.colors && !o.text && !o.fx && !o.fonts)) throw new Error('This file does not look like a Drumwork theme.json'); return sanitize(o); },
    c: colorOf, rgb: rgbOf,
    scaleFor: function (w) { var p = T.cfg.fx.pixel; return p === 'auto' ? (w >= 500 ? 3 : 2) : p; },
    text: function (k) { return T.cfg.text[k]; },
    displayFont: function () { var f = FONTS.display.filter(function (x) { return x.id === T.cfg.fonts.display; })[0]; return { family: f.family, px: f.px }; },
    version_: function () { return T.ver; },
    lib: { hex2rgb: hex2rgb, rgb2hex: rgb2hex, rgb2hsl: rgb2hsl, hsl2rgb: hsl2rgb }
  };

  /* ───────── preview channel (the Studio shows the real pages in an iframe) ───────── */
  window.addEventListener('message', function (e) {
    if (e.origin !== location.origin || !e.data || e.data.type !== 'dw-theme-preview') return;
    T.previewing = true; apply(sanitize(e.data.theme));
  });
  if (window.parent !== window) { try { window.parent.postMessage({ type: 'dw-theme-ready' }, location.origin); } catch (e) {} }
  window.addEventListener('storage', function (e) { if (e.key === KEY) { var l = readLS(KEY); apply(sanitize(l || state.published || DEFAULT)); state.source = l ? 'local' : (state.published ? 'published' : 'default'); badge(); } });

  /* ───────── published theme.json (fetched once per load, cached for the next flash-free paint) ───────── */
  function themeURL() {
    var cfg = window.DW_STATION && window.DW_STATION.THEME_URL; if (cfg) return cfg;
    return URLATTR ? new URL(URLATTR, location.href).href : new URL('../theme.json', SRC).href;
  }
  function fetchPublished() {
    if (!window.fetch) return;
    fetch(themeURL(), { cache: 'no-cache' }).then(function (r) { return r.ok ? r.json() : null; }).then(function (j) {
      if (!j) return; var s = sanitize(j); writeLS(PUBKEY, s); state.published = s;
      if (state.source !== 'local' && !T.previewing) { state.source = 'published'; if (!same(s, T.cfg)) apply(s); }
      badge(); window.dispatchEvent(new CustomEvent('dw-theme-published', { detail: s }));
    }).catch(function () {});
  }

  /* small chip on public pages while THIS browser shows a local theme that is not the published one */
  function badge() {
    var b = document.getElementById('dwThemeBadge'), show = API.isLocalDifferent() && !/\/studio\/?$/.test(location.pathname) && window.parent === window;
    if (!show) { if (b) b.remove(); return; }
    if (b) return;
    b = document.createElement('div'); b.id = 'dwThemeBadge'; b.setAttribute('role', 'status');
    b.innerHTML = '<span>LOCAL THEME · only this browser</span><button type="button">USE PUBLISHED</button>';
    b.querySelector('button').addEventListener('click', function () { API.clearLocal(); });
    document.body.appendChild(b);
  }
  function ready() { applyText(T.cfg); fetchPublished(); badge(); }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', ready); else ready();
})();
