/* Drumwork Radio — three-panel pixel player.
   Panel 1: radio player + LCD · Video deck · Panel 2: beat visualizer + 10-band EQ · Panel 3: just played.
   Web Audio chain (built only on the first tap): <audio> → preamp → 10× BiquadFilter → AnalyserNode → master gain → out.
   No fake data: spectrum/scope/beat all come from the AnalyserNode; demo rows are labelled EXAMPLE DATA. */
(function () {
  'use strict';
  const C = window.DW || {};
  const D = window.DW_DATA || {};
  const ST = window.DW_STATION || {};
  /* Theme colours (js/theme.js). K = LCD colour family, V = visualizer family; both return CSS colour strings. */
  const TH = window.DW_THEME;
  const K = (n, a) => TH.c(n, 'lcd', a), V = (n, a) => TH.c(n, 'viz', a), KR = (n, f) => TH.rgb(n, f || 'lcd');
  const DF = () => { const f = TH.displayFont(); return f.px + 'px "' + f.family + '"'; };
  /* Live mode: only when stream/config.js has a STREAM_URL AND STATION_IS_LIVE === true.
     Otherwise the player keeps playing the owner tracks (OFF AIR · DEMO). */
  const LIVE_READY = !!(ST.STATION_IS_LIVE && ST.STREAM_URL);
  if (LIVE_READY && C.presets) {
    C.presets = C.presets.map((p) => p.id === 'P1' ? { id: 'P1', name: 'LIVE', sub: 'Drumwork', source: 'stream', url: ST.STREAM_URL, statusUrl: ST.STATUS_URL, live: true, kbps: 128, khz: 44.1, channels: 2 } : p);
  }
  const TRACKS = (D.tracks && D.tracks.length ? D.tracks : (C.tracks || [])).slice();
  const $ = (s, r) => (r || document).querySelector(s);
  const $$ = (s, r) => Array.from((r || document).querySelectorAll(s));
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const LS = {
    get(k, d) { try { const v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } },
    set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }
  };
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const fmt = (s) => { if (!isFinite(s) || s < 0) return '--:--'; s = Math.floor(s); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); };

  /* ───────────────────────── pixel icons (SVG rects, crispEdges) ───────────────────────── */
  const ICONS = {
    play: ['#.....', '###...', '#####.', '#######', '#####.', '###...', '#.....'],
    pause: ['###.###', '###.###', '###.###', '###.###', '###.###', '###.###', '###.###'],
    stop: ['#######', '#######', '#######', '#######', '#######', '#######', '#######'],
    prev: ['#....#.', '#...##.', '#..###.', '#.####.', '#..###.', '#...##.', '#....#.'],
    next: ['.#....#', '.##...#', '.###..#', '.####.#', '.###..#', '.##...#', '.#....#'],
    shuf: ['.....##.', '##..##.#', '..##.#.#', '...##..#', '..##.#.#', '##..##.#', '.....##.'],
    rep: ['.######.', '#......#', '#....#.#', '#...##.#', '#......#', '#.##...#', '.######.'],
    vol: ['...#....', '..##.#..', '###..#.#', '###..#.#', '###..#.#', '..##.#..', '...#....'],
    mute: ['...#....', '..##.#.#', '###...#.', '###..#.#', '###.....', '..##....', '...#....'],
    min: ['........', '........', '........', '........', '#######.', '#######.', '........'],
    caret: ['#####', '.###.', '..#..'],
    max: ['#######', '#.....#', '#.....#', '#.....#', '#######']
  };
  function pxSvg(name, scale) {
    const g = ICONS[name]; if (!g) return '';
    const w = g[0].length, h = g.length; let r = '';
    g.forEach((row, y) => { for (let x = 0; x < w; x++) if (row[x] === '#') r += '<rect x="' + x + '" y="' + y + '" width="1" height="1"/>'; });
    return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ' + w + ' ' + h + '" width="' + w * scale + '" height="' + h * scale + '" aria-hidden="true" focusable="false">' + r + '</svg>';
  }
  function hydrateIcons(root) {
    $$('[data-px]', root).forEach((el) => {
      if (el.firstElementChild) return;
      const big = el.closest('.kb') && !el.closest('.kb-sm') && !el.closest('.kb-tog');
      el.innerHTML = pxSvg(el.dataset.px, el.dataset.px === 'caret' || el.dataset.px === 'min' ? 2 : (big ? 3 : 2));
    });
  }

  /* ───────────────────────── state ───────────────────────── */
  const prefs = Object.assign({ vol: 80, muted: false, shuffle: false, repeat: true, viz: 'bars' }, LS.get('dw_prefs_v1', {}));
  const S = {
    source: 'rotation', presetId: 'P1', idx: 0,
    playing: false, wantPlay: false, buffering: false, error: '',
    heldForVideo: false, loggedKey: null, playKey: 0,
    streamStart: 0, streamNP: null
  };
  const audio = $('#audio');
  let G = null; // audio graph

  /* ───────────────────────── audio graph ───────────────────────── */
  const FREQS = [31, 62, 125, 250, 500, 1000, 2000, 4000, 8000, 16000];
  const FLABEL = ['31', '62', '125', '250', '500', '1K', '2K', '4K', '8K', '16K'];
  const eq = Object.assign({ on: true, pre: 0, bands: new Array(10).fill(0), preset: 'FLAT' }, LS.get('dw_eq_v1', {}));
  if (!Array.isArray(eq.bands) || eq.bands.length !== 10) eq.bands = new Array(10).fill(0);
  const dbToLin = (db) => Math.pow(10, db / 20);

  function ensureGraph() {
    if (G) return G;
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      const ctx = new AC();
      const src = ctx.createMediaElementSource(audio);
      const pre = ctx.createGain();
      const bands = FREQS.map((f, i) => {
        const b = ctx.createBiquadFilter();
        b.type = i === 0 ? 'lowshelf' : i === 9 ? 'highshelf' : 'peaking';
        b.frequency.value = f; b.Q.value = 1.1; b.gain.value = 0; return b;
      });
      const an = ctx.createAnalyser();
      an.fftSize = 1024; an.smoothingTimeConstant = 0.55; an.minDecibels = -90; an.maxDecibels = -22;
      const master = ctx.createGain();
      let node = src; node.connect(pre); node = pre;
      bands.forEach((b) => { node.connect(b); node = b; });
      node.connect(an); an.connect(master); master.connect(ctx.destination);
      G = { ctx, src, pre, bands, an, master };
      applyEQ(true); applyVolume();
    } catch (e) { G = null; console.warn('Web Audio unavailable, falling back to plain audio', e); }
    return G;
  }
  function applyEQ(now) {
    if (!G) return;
    const t = G.ctx.currentTime, tc = now ? 0.001 : 0.03;
    G.pre.gain.setTargetAtTime(eq.on ? dbToLin(eq.pre) : 1, t, tc);
    G.bands.forEach((b, i) => b.gain.setTargetAtTime(eq.on ? eq.bands[i] : 0, t, tc));
  }
  function applyVolume() {
    const v = prefs.muted ? 0 : Math.pow(prefs.vol / 100, 1.6);
    if (G) G.master.gain.setTargetAtTime(v, G.ctx.currentTime, 0.02);
    else { audio.volume = v; }
  }

  /* ───────────────────────── toast ───────────────────────── */
  let toastT;
  function toast(msg) {
    const t = $('#toast'); if (!t) return; t.textContent = msg; t.classList.add('show');
    clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('show'), 2600);
  }

  /* ───────────────────────── transport ───────────────────────── */
  const curTrack = () => TRACKS[S.idx] || { title: C.station || 'Drumwork Radio', artist: '', src: '' };
  const curPreset = () => (C.presets || []).find((p) => p.id === S.presetId) || {};
  const absUrl = (u) => { try { return new URL(u, location.href).href; } catch (e) { return u; } };

  function loadTrack(i, keepTime) {
    S.idx = ((i % TRACKS.length) + TRACKS.length) % TRACKS.length;
    const t = curTrack();
    if (audio.src !== absUrl(t.src)) { audio.src = t.src; }
    if (!keepTime) { try { audio.currentTime = 0; } catch (e) {} }
    S.playKey++; S.loggedKey = null; S.error = '';
    renderMeta();
  }
  function loadStream() {
    const p = curPreset();
    S.source = 'stream'; S.streamNP = null; S.error = '';
    audio.src = p.url || ST.STREAM_URL; S.playKey++; S.loggedKey = null; renderMeta();
  }
  async function play() {
    ensureGraph();
    if (G && G.ctx.state !== 'running') { try { G.ctx.resume(); } catch (e) {} }
    S.wantPlay = true;
    if (S.source === 'rotation' && audio.src !== absUrl(curTrack().src)) loadTrack(S.idx);
    if (S.source === 'stream' && !audio.src) loadStream();
    try { await audio.play(); } catch (e) { if (e && e.name !== 'AbortError') { S.error = 'PLAYBACK BLOCKED'; toast('Playback failed: ' + (e.message || e.name)); } }
    renderPlayUI();
  }
  function pause() { S.wantPlay = false; S.heldForVideo = false; audio.pause(); renderPlayUI(); }
  function stop() {
    S.wantPlay = false; S.heldForVideo = false; audio.pause(); S.loggedKey = null;
    if (S.source === 'rotation') { try { audio.currentTime = 0; } catch (e) {} }
    else { audio.removeAttribute('src'); audio.load(); S.streamStart = 0; }
    renderPlayUI();
  }
  function togglePlay() { if (S.playing || (S.wantPlay && !audio.paused)) pause(); else play(); }
  function pickNext() {
    if (TRACKS.length < 2) return S.idx;
    if (prefs.shuffle) { let n; do { n = Math.floor(Math.random() * TRACKS.length); } while (n === S.idx); return n; }
    return (S.idx + 1) % TRACKS.length;
  }
  function next(auto) {
    if (S.source === 'stream') { cyclePreset(1); return; }
    const last = !prefs.shuffle && S.idx === TRACKS.length - 1;
    if (auto && last && !prefs.repeat) { stop(); return; }
    const was = S.wantPlay || auto; loadTrack(pickNext()); if (was) play();
  }
  function prev() {
    if (S.source === 'stream') { cyclePreset(-1); return; }
    if (audio.currentTime > 3) { audio.currentTime = 0; return; }
    const was = S.wantPlay; loadTrack(S.idx - 1); if (was) play();
  }
  function cyclePreset(d) {
    const ps = C.presets || []; if (!ps.length) return;
    const i = ps.findIndex((p) => p.id === S.presetId);
    selectPreset(ps[(i + d + ps.length) % ps.length].id, true);
  }
  function selectPreset(id, autoplay) {
    const p = (C.presets || []).find((x) => x.id === id); if (!p) return;
    const wasStream = S.source === 'stream';
    S.presetId = id;
    if (p.source === 'stream') { loadStream(); }
    else { S.source = 'rotation'; S.streamNP = null; if (wasStream) { audio.removeAttribute('src'); loadTrack(S.idx); } }
    renderPresets(); updateBanner(); renderMeta();
    if (autoplay !== false) play(); else renderPlayUI();
  }

  audio.addEventListener('playing', () => {
    S.playing = true; S.buffering = false; S.error = '';
    if (S.source === 'stream' && !S.streamStart) S.streamStart = performance.now();
    logCurrent(); renderPlayUI();
  });
  audio.addEventListener('pause', () => { S.playing = false; renderPlayUI(); });
  audio.addEventListener('waiting', () => { S.buffering = true; renderPlayUI(); });
  audio.addEventListener('canplay', () => { S.buffering = false; });
  audio.addEventListener('loadedmetadata', renderDuration);
  audio.addEventListener('durationchange', renderDuration);
  audio.addEventListener('ended', () => { S.playing = false; if (S.source === 'rotation') next(true); else renderPlayUI(); });
  audio.addEventListener('error', () => {
    if (!audio.getAttribute('src')) return;
    S.error = S.source === 'stream' ? 'STREAM UNAVAILABLE' : 'CAN\u2019T LOAD TRACK'; S.playing = false; S.wantPlay = false;
    toast(S.source === 'stream' ? 'That stream could not be reached.' : 'Could not load this track.'); renderPlayUI();
  });

  /* ───────────────────────── meta / UI ───────────────────────── */
  function nowInfo() {
    if (S.source === 'stream') {
      const p = curPreset(); const np = S.streamNP;
      return { title: np ? np.title : (p.live ? 'DRUMWORK RADIO LIVE' : p.name + ' TEST STREAM'), artist: np ? np.artist : (p.live ? 'ON AIR' : 'OFF-SITE TEST'), kbps: p.kbps, khz: p.khz, ch: p.channels || 2, stream: true, live: !!p.live };
    }
    const t = curTrack();
    return { title: t.title, artist: t.artist, kbps: t.kbps, khz: t.khz, ch: t.channels || 2, stream: false };
  }
  const isLive = () => LIVE_READY && S.source === 'stream' && !!curPreset().live;
  function airLabel() {
    if (isLive()) return 'ON AIR';
    return S.source === 'stream' ? 'TEST STREAM · OFF-SITE' : 'OFF AIR · DEMO';
  }
  function renderMeta() {
    const i = nowInfo();
    const air = $('#airPill'); if (air) { air.classList.toggle('live', isLive()); $('#airText').textContent = airLabel(); }
    const sn = $('#srcNote');
    if (sn) sn.textContent = isLive() ? 'Live Drumwork stream. Seek is unavailable on a live stream; prev/next switch channels.' : S.source === 'stream'
      ? 'Off-site test stream (not Drumwork programming). Seek is unavailable on streams; prev/next switch channels.'
      : 'Demo rotation: owner tracks + two demo tracks. No live stream yet. Channels 2–5 are placeholders that play the same rotation.';
    lcd.marquee = null; renderDuration();
    const t = $('#lcdText'); if (t) t.textContent = 'Now playing ' + i.title + (i.artist ? ' by ' + i.artist : '') + '. ' + airLabel() + '.';
    renderPlayUI();
  }
  function renderDuration() {
    const seek = $('#seek'), d = audio.duration;
    const ok = S.source === 'rotation' && isFinite(d) && d > 0;
    seek.disabled = !ok; $('#tDur').textContent = ok ? fmt(d) : (S.source === 'stream' ? 'LIVE' : '--:--');
  }
  function renderPlayUI() {
    const playing = S.playing && !audio.paused;
    const b = $('#bPlay'); b.classList.toggle('is-playing', playing); b.setAttribute('aria-label', playing ? 'Pause' : 'Play');
  }
  function renderPresets() {
    const box = $('#presets'); if (!box) return;
    if (!box.children.length) {
      box.innerHTML = (C.presets || []).map((p) => '<button type="button" class="pre" data-id="' + p.id + '" aria-pressed="false" aria-label="Channel ' + p.id.slice(1) + ': ' + esc(p.name) + ' ' + esc(p.sub) + '"><i class="led"></i><b>' + esc(p.name) + '</b><small>' + p.id + ' · ' + esc(p.sub) + '</small></button>').join('');
      box.addEventListener('click', (e) => { const b = e.target.closest('.pre'); if (b) selectPreset(b.dataset.id); });
    }
    $$('.pre', box).forEach((b) => b.setAttribute('aria-pressed', b.dataset.id === S.presetId ? 'true' : 'false'));
  }
  function updateBanner() {
    const b = $('#testBanner'); if (!b) return;
    if (S.source !== 'stream' || curPreset().live) { b.hidden = true; return; }
    const link = C.TEST_STREAM_LINK ? ' Listen at <a href="' + esc(C.TEST_STREAM_LINK) + '" target="_blank" rel="noopener">' + esc(C.TEST_STREAM_LINK_LABEL || 'source') + '</a>.' : '';
    b.querySelector('.msg').innerHTML = esc(C.TEST_STREAM_CREDIT || 'Temporary test stream') + '.' + link + ' This channel is a stand-in until the Drumwork stream is live.';
    b.hidden = false;
  }

  /* ───────────────────────── Just Played (panel 3) ───────────────────────── */
  const JP_KEY = 'dw_justplayed_v1';
  let jp = LS.get(JP_KEY, []); if (!Array.isArray(jp)) jp = [];
  function logCurrent() {
    const key = S.source + ':' + S.idx + ':' + S.presetId + ':' + S.playKey;
    if (S.loggedKey === key) return;
    S.loggedKey = key;
    const i = nowInfo();
    pushPlay(i.title, i.artist, i.live ? 'live' : (i.stream ? 'stream' : 'demo'));
  }
  function pushPlay(title, artist, kind) {
    if (jp[0] && jp[0].title === title && Date.now() - jp[0].t < 4000) return;
    jp.unshift({ t: Date.now(), title: title, artist: artist || '', kind: kind });
    jp = jp.slice(0, 60); LS.set(JP_KEY, jp); renderJP();
  }
  function renderJP() {
    const ol = $('#plList'), ex = $('#plExample');
    let rows;
    if (jp.length) {
      rows = jp.map((r) => ({ time: new Date(r.t).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }), title: r.title, artist: r.artist, kind: r.kind, ex: false }));
    } else {
      rows = (D.recent || []).map((r) => ({ time: r.time, title: r.title, artist: r.artist, ex: true }));
    }
    ex.hidden = !!jp.length;
    $('#plCount').textContent = jp.length ? jp.length + (jp.length === 1 ? ' PLAY' : ' PLAYS') + ' · THIS DEVICE' : 'EXAMPLE DATA';
    ol.innerHTML = rows.length ? rows.map((r, i) => '<li class="' + (r.ex ? 'ex' : '') + (i === 0 && !r.ex ? ' now' : '') + '"><span class="n">' + (i + 1) + '</span><span class="tt"><b>' + esc(r.title) + '</b><span>' + esc(r.artist) + (r.kind === 'stream' ? ' · test stream' : r.kind === 'live' ? ' · live' : '') + '</span></span><time>' + esc(r.time) + '</time></li>').join('')
      : '<li class="empty">Nothing played yet.</li>';
  }

  /* ───────────────────────── analysis + beat detection (real AnalyserNode data) ───────────────────────── */
  const AN = { freq: new Uint8Array(512), time: new Uint8Array(1024).fill(128), bass: 0, mid: 0, hi: 0, level: 0, pulse: 0, beats: 0, lastBeat: 0, hist: [], active: false, avg: 0, log: [] };
  function analyse(now, dt) {
    const on = G && S.playing && !audio.paused && G.ctx.state === 'running';
    AN.active = !!on;
    if (on) {
      G.an.getByteFrequencyData(AN.freq); G.an.getByteTimeDomainData(AN.time);
    } else {
      for (let i = 0; i < AN.freq.length; i++) AN.freq[i] = AN.freq[i] * Math.pow(0.02, dt);
      for (let i = 0; i < AN.time.length; i++) AN.time[i] = 128 + (AN.time[i] - 128) * Math.pow(0.02, dt);
    }
    const f = AN.freq; let b = 0, m = 0, h = 0;
    for (let i = 1; i <= 5; i++) b += f[i]; b /= 5 * 255;           // ≈43–215 Hz: kick / bass
    for (let i = 6; i < 40; i++) m += f[i]; m /= 34 * 255;
    for (let i = 40; i < 200; i++) h += f[i]; h /= 160 * 255;
    AN.bass = b; AN.mid = m; AN.hi = h; AN.level = Math.min(1, b * .5 + m * .35 + h * .15 + .0);
    AN.hist.push({ t: now, v: b }); while (AN.hist.length && now - AN.hist[0].t > 900) AN.hist.shift();
    let beat = false;
    if (on && AN.hist.length > 12) {
      let mean = 0; AN.hist.forEach((x) => mean += x.v); mean /= AN.hist.length;
      let vr = 0; AN.hist.forEach((x) => vr += (x.v - mean) * (x.v - mean)); const sd = Math.sqrt(vr / AN.hist.length);
      const prev = AN.hist[AN.hist.length - 4] ? AN.hist[AN.hist.length - 4].v : 0;
      if (b > 0.28 && b - mean > Math.max(0.05, 1.2 * sd) && b > prev && now - AN.lastBeat > 230) { beat = true; AN.lastBeat = now; AN.beats++; AN.log.push(audio.currentTime); if (AN.log.length > 400) AN.log.shift(); }
    }
    if (beat) AN.pulse = 1; else AN.pulse = Math.max(0, AN.pulse - dt * 3.2);
    return beat;
  }

  /* ───────────────────────── canvas helpers ───────────────────────── */
  const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map((v) => (v + .5) / 16);
  const maskCache = new Map();
  function textMask(text, font, color) {
    const key = font + '|' + color + '|' + text; let m = maskCache.get(key); if (m) return m;
    const c = document.createElement('canvas'), x = c.getContext('2d', { willReadFrequently: true });
    x.font = font; const w = Math.max(1, Math.ceil(x.measureText(text).width) + 1), h = 12;
    c.width = w; c.height = h; x.font = font; x.textBaseline = 'alphabetic'; x.fillStyle = '#fff'; x.fillText(text, 0, 8);
    const id = x.getImageData(0, 0, w, h), d = id.data;
    const rgb = color.match(/\d+/g).map(Number);
    for (let i = 0; i < d.length; i += 4) { const on = d[i + 3] > 120; d[i] = rgb[0]; d[i + 1] = rgb[1]; d[i + 2] = rgb[2]; d[i + 3] = on ? 255 : 0; }
    x.putImageData(id, 0, 0); m = { c, w, h }; maskCache.set(key, m); if (maskCache.size > 300) maskCache.clear(); return m;
  }
  function txt(ctx, text, x, y, color, font) { const m = textMask(text, font || DF(), color || K('cy')); ctx.drawImage(m.c, Math.round(x), Math.round(y)); return m.w; }
  function fitCanvas(canvas, wrap, h) {
    const cw = wrap.clientWidth || 300, scale = TH.scaleFor(cw), W = Math.max(60, Math.floor(cw / scale));
    if (canvas.width !== W || canvas.height !== h) { canvas.width = W; canvas.height = h; }
    canvas.style.width = W * scale + 'px'; canvas.style.height = h * scale + 'px';
    const sc = wrap.querySelector('.lcd-scan'); if (sc) sc.style.setProperty('--s', scale);
    return { W, H: h, scale };
  }
  function makeBg(W, H, c1, c2, levels) { // vertical gradient with ordered dither → pixel-art "gradient"
    const c = document.createElement('canvas'); c.width = W; c.height = H; const x = c.getContext('2d'), id = x.createImageData(W, H), d = id.data;
    for (let y = 0; y < H; y++) for (let xx = 0; xx < W; xx++) {
      let t = y / (H - 1) * (levels - 1); const lo = Math.floor(t), fr = t - lo; const q = (fr > BAYER[(y & 3) * 4 + (xx & 3)] ? lo + 1 : lo) / (levels - 1);
      const i = (y * W + xx) * 4; d[i] = c1[0] + (c2[0] - c1[0]) * q; d[i + 1] = c1[1] + (c2[1] - c1[1]) * q; d[i + 2] = c1[2] + (c2[2] - c1[2]) * q; d[i + 3] = 255;
    }
    x.putImageData(id, 0, 0); return c;
  }
  const logoImg = new Image(); logoImg.src = 'assets/kndrx-pixel-cyan.png';
  let logoTint = null, logoVer = -1;
  function tintedLogo() {   // the pixel logo recoloured to the LCD colour
    const lg = logoImg; if (!(lg.complete && lg.naturalWidth)) return null;
    if (logoTint && logoVer === TH.version_()) return logoTint;
    const c = document.createElement('canvas'); c.width = lg.naturalWidth; c.height = lg.naturalHeight; const x = c.getContext('2d');
    x.drawImage(lg, 0, 0); x.globalCompositeOperation = 'source-in'; x.fillStyle = K('cy'); x.fillRect(0, 0, c.width, c.height);
    logoTint = c; logoVer = TH.version_(); return c;
  }

  /* spectrum bin mapping: log-spaced bars 40 Hz–16 kHz */
  function specBars(n, out) {
    const sr = G ? G.ctx.sampleRate : 44100, binHz = sr / 1024, f = AN.freq;
    for (let i = 0; i < n; i++) {
      const f0 = 40 * Math.pow(16000 / 40, i / n), f1 = 40 * Math.pow(16000 / 40, (i + 1) / n);
      let lo = Math.max(1, Math.floor(f0 / binHz)), hi = Math.max(lo, Math.min(511, Math.floor(f1 / binHz)));
      let mx = 0; for (let k = lo; k <= hi; k++) if (f[k] > mx) mx = f[k];
      let v = mx / 255; v = Math.pow(Math.max(0, v - 0.04) / 0.96, 1.25) * (0.9 + 0.55 * (i / n)); out[i] = Math.min(1, v);
    }
    return out;
  }

  /* ───────────────────────── LCD (panel 1) ───────────────────────── */
  const lcdCanvas = $('#lcd'), lcdCtx = lcdCanvas.getContext('2d');
  const lcd = { W: 192, H: 88, scale: 2, bg: null, bars: [], peaks: [], pk: [], marquee: null, scroll: 0 };
  const SEG = { 0: 'abcdef', 1: 'bc', 2: 'abdeg', 3: 'abcdg', 4: 'bcfg', 5: 'acdfg', 6: 'acdefg', 7: 'abc', 8: 'abcdefg', 9: 'abcdfg' };
  function segs(x, y, w, h, t) {
    const hf = (h - t) / 2;
    return { a: [x + 1, y, w - 2, t], d: [x + 1, y + h - t, w - 2, t], g: [x + 1, y + hf, w - 2, t], f: [x, y + 1, t, hf + t - 2], b: [x + w - t, y + 1, t, hf + t - 2], e: [x, y + hf + 1, t, hf + t - 2], c: [x + w - t, y + hf + 1, t, hf + t - 2] };
  }
  function drawDigit(ctx, ch, x, y) {
    const s = segs(x, y, 11, 21, 3), on = ch == null ? '' : SEG[ch];
    for (const k in s) {
      const r = s[k], lit = on.indexOf(k) >= 0;
      ctx.fillStyle = lit ? K('mid') : K('cy', .08); ctx.fillRect(r[0], r[1], r[2], r[3]);
      if (lit) { ctx.fillStyle = K('hi'); if (r[2] > r[3]) ctx.fillRect(r[0], r[1], r[2], 1); else ctx.fillRect(r[0], r[1], 1, r[3]); ctx.fillStyle = K('d2'); if (r[2] > r[3]) ctx.fillRect(r[0], r[1] + r[3] - 1, r[2], 1); else ctx.fillRect(r[0] + r[2] - 1, r[1], 1, r[3]); }
    }
  }
  function elapsed() {
    if (S.source === 'stream') return S.streamStart && S.playing ? (performance.now() - S.streamStart) / 1000 : 0;
    return audio.currentTime || 0;
  }
  function drawLCD(now) {
    const { W, H } = lcd, ctx = lcdCtx; ctx.imageSmoothingEnabled = false;
    if (!lcd.bg || lcd.bg.width !== W) lcd.bg = makeBg(W, H, KR('bg1'), KR('bg2'), 6);
    ctx.drawImage(lcd.bg, 0, 0);
    const info = nowInfo(), playing = S.playing && !audio.paused, pu = AN.pulse;
    // time
    const sec = Math.floor(elapsed()), mm = Math.min(99, Math.floor(sec / 60)), ss = sec % 60;
    const ds = [Math.floor(mm / 10), mm % 10, Math.floor(ss / 10), ss % 10];
    let x = 5; const y = 4;
    drawDigit(ctx, ds[0], x, y); drawDigit(ctx, ds[1], x + 14, y);
    const colon = playing ? (Math.floor(now / 500) % 2 === 0) : true;
    ctx.fillStyle = colon ? K('hi') : K('cy', .1); ctx.fillRect(x + 28, y + 6, 3, 3); ctx.fillRect(x + 28, y + 13, 3, 3);
    drawDigit(ctx, ds[2], x + 34, y); drawDigit(ctx, ds[3], x + 48, y);
    // info column
    const ix = 71;
    txt(ctx, TH.text('stationName').toUpperCase().slice(0, 22), ix, y - 1, K('hi'));
    const kb = info.kbps ? Math.round(info.kbps) + ' KBPS' : '--- KBPS', kh = info.khz ? (info.khz % 1 ? info.khz.toFixed(1) : info.khz) + ' KHZ' : '-- KHZ';
    txt(ctx, kb + ' ' + kh, ix, y + 8, K('mid'));
    const stereo = info.ch === 2;
    flag(ctx, 'STEREO', ix, y + 17, stereo); flag(ctx, 'MONO', ix + 40, y + 17, !stereo);
    const live = isLive(); flag(ctx, 'ON AIR', ix + 76, y + 17, live, live ? 'rgb(255,80,80)' : null, true);
    // transport glyph
    drawGlyph(ctx, playing ? 'play' : (S.wantPlay && !S.error ? 'pause' : (elapsed() > 0.5 ? 'pause' : 'stop')), W - 10, y);
    // marquee strip
    ctx.fillStyle = 'rgba(0,0,0,.45)'; ctx.fillRect(3, 29, W - 6, 11); ctx.fillStyle = K('cy', .18); ctx.fillRect(3, 29, W - 6, 1); ctx.fillRect(3, 39, W - 6, 1);
    let line = S.error ? S.error : (info.title + (info.artist ? ' - ' + info.artist : '')).toUpperCase() + '  ***  ' + (S.source === 'stream' ? (isLive() ? 'ON AIR - LIVE' : 'OFF-SITE TEST STREAM') : 'OFF AIR - DEMO ROTATION') + '  ***  ';
    if (S.buffering && playing) line = 'BUFFERING...  ' + line;
    if (S.heldForVideo) line = 'VIDEO PLAYING - RADIO HELD  ***  ' + line;
    if (!lcd.marquee || lcd.marquee.line !== line) lcd.marquee = { line, m: textMask(line, DF(), K('tx')) };
    const mw = lcd.marquee.m.w, area = W - 10;
    ctx.save(); ctx.beginPath(); ctx.rect(5, 29, area, 11); ctx.clip();
    if (mw <= area) ctx.drawImage(lcd.marquee.m.c, 5, 30);
    else { lcd.scroll = (lcd.scroll + 0.5) % mw; const off = Math.floor(lcd.scroll); ctx.drawImage(lcd.marquee.m.c, 5 - off, 30); ctx.drawImage(lcd.marquee.m.c, 5 - off + mw, 30); }
    ctx.restore();
    // analyzer
    const ay = 45, ah = 39, n = Math.floor((W - 8) / 4), segH = 3, nseg = 12;
    if (lcd.bars.length !== n) { lcd.bars = new Array(n).fill(0); lcd.pk = new Array(n).fill(0); lcd.peaks = new Array(n).fill(0); }
    const raw = specBars(n, new Array(n));
    const lg = tintedLogo();
    if (lg) {
      ctx.globalAlpha = playing ? 0.1 : 0.42; ctx.drawImage(lg, Math.round((W - lg.width) / 2), ay + Math.round((ah - lg.height) / 2)); ctx.globalAlpha = 1;
    }
    for (let i = 0; i < n; i++) {
      const v = raw[i]; lcd.bars[i] = v > lcd.bars[i] ? v : Math.max(v, lcd.bars[i] - 0.045);
      if (lcd.bars[i] >= lcd.pk[i]) { lcd.pk[i] = lcd.bars[i]; lcd.peaks[i] = 0; } else { lcd.peaks[i]++; if (lcd.peaks[i] > 14) lcd.pk[i] = Math.max(0, lcd.pk[i] - 0.02); }
      const lit = Math.round(lcd.bars[i] * nseg), px = 4 + i * 4;
      for (let s = 0; s < nseg; s++) {
        const sy = ay + ah - (s + 1) * segH + 0, on = s < lit;
        const f = s / (nseg - 1);
        let col = f > 0.84 ? K('top') : f > 0.62 ? K('hi') : f > 0.3 ? K('cy') : K('d1');
        if (on) { ctx.fillStyle = col; ctx.fillRect(px, sy, 3, 2); ctx.fillStyle = 'rgba(255,255,255,.55)'; ctx.fillRect(px, sy, 3, 1); if (pu > 0.5 && s < 3) { ctx.fillStyle = 'rgba(255,255,255,.35)'; ctx.fillRect(px, sy, 3, 2); } }
        else { ctx.fillStyle = K('cy', .07); ctx.fillRect(px, sy, 3, 2); }
      }
      const pk = Math.round(lcd.pk[i] * nseg) - 1;
      if (pk >= 0 && pk >= lit) { ctx.fillStyle = '#ffffff'; ctx.fillRect(px, ay + ah - (pk + 1) * segH, 3, 2); }
    }
    if (!playing && !S.error) { const t = (Math.floor(now / 600) % 2) ? '' : (S.wantPlay ? 'LOADING' : 'PRESS PLAY'); if (t) { const m = textMask(t, DF(), K('hi')); ctx.fillStyle = K('bg2', .7); ctx.fillRect(Math.round((W - m.w) / 2) - 3, ay + 14, m.w + 6, 11); ctx.drawImage(m.c, Math.round((W - m.w) / 2), ay + 15); } }
  }
  function flag(ctx, label, x, y, lit, color, led) {
    const m = textMask(label, DF(), lit ? (color || K('hi')) : K('dim'));
    if (led) { ctx.fillStyle = lit ? 'rgb(255,60,60)' : 'rgba(255,60,60,.14)'; ctx.fillRect(x - 5, y + 1, 3, 3); if (lit) { ctx.fillStyle = 'rgba(255,255,255,.7)'; ctx.fillRect(x - 5, y + 1, 1, 1); } }
    ctx.drawImage(m.c, x, y - 1);
  }
  function drawGlyph(ctx, name, x, y) {
    const g = { play: ['#..', '##.', '###', '##.', '#..'], pause: ['#.#', '#.#', '#.#', '#.#', '#.#'], stop: ['###', '###', '###', '###', '###'] }[name];
    ctx.fillStyle = K('hi'); g.forEach((r, j) => { for (let i = 0; i < 3; i++) if (r[i] === '#') ctx.fillRect(x + i, y + j + 1, 1, 1); });
  }

  /* ───────────────────────── visualizer (panel 2) ───────────────────────── */
  const vzCanvas = $('#vz'), vzCtx = vzCanvas.getContext('2d');
  const vz = { W: 192, H: 72, mode: prefs.viz || 'bars', bg: null, bars: [], hist: [], rings: [], z: 0, rot: 0, t: 0, id: null };
  const VZ_NAMES = { bars: 'PIXEL BARS', scope: 'PIXEL SCOPE', ring: 'KICK RING', tunnel: 'KICK TUNNEL', grid: 'DITHER REACTOR' };
  function px(ctx, x, y, w, h, col) { ctx.fillStyle = col; ctx.fillRect(Math.round(x), Math.round(y), w, h); }
  function pixCircle(ctx, cx, cy, r, col, step) {
    ctx.fillStyle = col; const n = Math.max(12, Math.floor(r * 6.3)); let lx = -1, ly = -1;
    for (let i = 0; i < n; i++) { const a = i / n * 6.2832, x = Math.round(cx + Math.cos(a) * r), y = Math.round(cy + Math.sin(a) * r * (step || 1)); if (x !== lx || y !== ly) ctx.fillRect(x, y, 1, 1); lx = x; ly = y; }
  }
  function drawVZ(now, dt) {
    const { W, H } = vz, ctx = vzCtx; ctx.imageSmoothingEnabled = false; vz.t += dt;
    if (!vz.bg || vz.bg.width !== W || vz.bg.height !== H) vz.bg = makeBg(W, H, KR('vb1', 'viz'), KR('vb2', 'viz'), 6);
    ctx.drawImage(vz.bg, 0, 0);
    const pu = AN.pulse, playing = AN.active;
    // pixel grid dots backdrop
    ctx.fillStyle = V('cy', (0.07 + pu * 0.1)); for (let y = 6; y < H; y += 8) for (let x = 4; x < W; x += 8) ctx.fillRect(x, y, 1, 1);
    const m = vz.mode;
    if (m === 'bars') vzBars(ctx, W, H, pu); else if (m === 'scope') vzScope(ctx, W, H, pu);
    else if (m === 'ring') vzRing(ctx, W, H, pu, dt); else if (m === 'tunnel') vzTunnel(ctx, W, H, pu, dt); else vzGrid(ctx, W, H, pu);
    if (!playing) { const t = Math.floor(now / 600) % 2 ? '' : (S.wantPlay ? 'LOADING' : 'PRESS PLAY'); if (t) { const mk = textMask(t, DF(), V('hi')); ctx.fillStyle = V('bg2', .75); ctx.fillRect(Math.round((W - mk.w) / 2) - 3, Math.round(H / 2) - 5, mk.w + 6, 11); ctx.drawImage(mk.c, Math.round((W - mk.w) / 2), Math.round(H / 2) - 4); } }
  }
  function vzBars(ctx, W, H, pu) {
    const n = Math.floor(W / 5), base = Math.round(H * 0.62), up = base - 10, dn = H - base - 3;
    const raw = specBars(n, new Array(n)); if (vz.bars.length !== n) vz.bars = new Array(n).fill(0);
    for (let i = 0; i < n; i++) {
      const v = raw[i]; vz.bars[i] = v > vz.bars[i] ? v : Math.max(v, vz.bars[i] - 0.05);
      const h = Math.round(Math.min(1, vz.bars[i] * 1.15) * up), x = 1 + i * 5;
      for (let y = 0; y < h; y += 2) {
        const f = y / up; ctx.fillStyle = f > .8 ? V('top') : f > .55 ? V('hi') : f > .25 ? V('cy') : V('d1');
        ctx.fillRect(x, base - y - 2, 4, 2); ctx.fillStyle = 'rgba(255,255,255,.45)'; ctx.fillRect(x, base - y - 2, 4, 1);
      }
      if (h) { ctx.fillStyle = '#fff'; ctx.fillRect(x, base - h - 3, 4, 1); }
      const rh = Math.min(dn, Math.round(h * 0.45));      // dithered floor reflection
      for (let y = 0; y < rh; y++) for (let xx = 0; xx < 4; xx++) if (((x + xx + y) & 1) === 0 && y / rh < BAYER[((y & 3) * 4 + (xx & 3))] + 0.55) { ctx.fillStyle = V('cy', (0.45 * (1 - y / rh))); ctx.fillRect(x + xx, base + 2 + y, 1, 1); }
    }
    px(ctx, 0, base + 1, W, 1, V('hi', (0.25 + pu * 0.5)));
  }
  function vzScope(ctx, W, H, pu) {
    const t = AN.time, mid = H / 2, amp = (H / 2 - 4) * (1 + pu * 0.35);
    px(ctx, 0, mid, W, 1, V('cy', .18));
    const ys = new Array(W);
    for (let x = 0; x < W; x++) { const a = Math.floor(x / W * 1000), b = Math.floor((x + 1) / W * 1000); let s = 0, c = 0; for (let k = a; k <= b; k++) { s += t[k] - 128; c++; } ys[x] = Math.round(mid + (s / c) / 128 * amp * 1.5); }
    vz.hist.unshift(ys); vz.hist = vz.hist.slice(0, 4);
    const cols = ['rgba(255,255,255,1)', V('cy', .55), V('cy', .28), V('cy', .12)];
    for (let h = vz.hist.length - 1; h >= 0; h--) {
      const a = vz.hist[h]; ctx.fillStyle = h === 0 ? (pu > 0.5 ? '#ffffff' : V('hi')) : cols[h];
      for (let x = 0; x < W; x++) { const y0 = a[x], y1 = x ? a[x - 1] : y0, top = Math.min(y0, y1), len = Math.abs(y0 - y1) + 1; ctx.fillRect(x, clamp(top, 0, H - 1), 1, len); if (h === 0) { ctx.fillStyle = V('cy', .45); ctx.fillRect(x, clamp(top + 1, 0, H - 1), 1, len); ctx.fillStyle = pu > 0.5 ? '#ffffff' : V('hi'); ctx.fillRect(x, clamp(top, 0, H - 1), 1, Math.min(len, 2)); } }
    }
  }
  function vzRing(ctx, W, H, pu, dt) {
    const cx = Math.round(W / 2), cy = Math.round(H / 2), R = Math.min(H / 2 - 3, 30), r0 = 9 + AN.bass * 9 + pu * 5;
    if (AN.pulse > 0.98) vz.rings.push({ r: r0, a: 1 });
    vz.rings.forEach((o) => { o.r += dt * 70; o.a -= dt * 1.4; }); vz.rings = vz.rings.filter((o) => o.a > 0 && o.r < W);
    vz.rings.forEach((o) => pixCircle(ctx, cx, cy, o.r, V('hi', o.a.toFixed(2)), 1));
    const n = 56, sp = specBars(n, new Array(n)); vz.rot += dt * 0.25;
    for (let i = 0; i < n; i++) {
      const a = i / n * 6.2832 + vz.rot, len = 2 + sp[i] * (R - r0 + 6), c = Math.cos(a), s = Math.sin(a);
      for (let d = 0; d < len; d++) { const f = d / (len + 1); ctx.fillStyle = f > 0.8 ? V('top') : f > 0.45 ? V('hi') : V('cy'); ctx.fillRect(Math.round(cx + c * (r0 + 2 + d)), Math.round(cy + s * (r0 + 2 + d)), 2, 2); }
    }
    pixCircle(ctx, cx, cy, r0, pu > 0.4 ? '#ffffff' : V('hi'), 1); pixCircle(ctx, cx, cy, r0 - 1, V('cy', .6), 1);
    const cr = Math.round(r0 * 0.55 + pu * 4);
    for (let y = -cr; y <= cr; y++) for (let x = -cr; x <= cr; x++) if (x * x + y * y <= cr * cr && (x + y + 64) % 2 === 0 && Math.sqrt(x * x + y * y) / cr < BAYER[((y & 3) * 4 + (x & 3) + 16) % 16] + 0.35 + pu * 0.4) { ctx.fillStyle = pu > 0.4 ? V('top') : V('cy', .8); ctx.fillRect(cx + x, cy + y, 1, 1); }
  }
  function vzTunnel(ctx, W, H, pu, dt) {
    vz.z = (vz.z + dt * (AN.active ? 0.12 + AN.bass * 0.9 + pu * 0.9 : 0.03)) % 1;
    const cx = W / 2 + Math.sin(vz.t * 0.9) * 6 * (0.3 + AN.mid), cy = H / 2, K = 9;
    for (let k = K - 1; k >= 0; k--) {
      const t = ((k / K) + vz.z) % 1, s = t * t * 1.15, w = s * W, h = s * H;
      if (w < 3) continue; const x = Math.round(cx - w / 2 + (W / 2 - cx) * s * 0.0), y = Math.round(cy - h / 2), th = t > 0.7 ? 2 : 1;
      const a = 0.2 + t * 0.8, col = pu > 0.6 && t > 0.3 ? 'rgba(255,255,255,' + a + ')' : (t > 0.6 ? V('hi', a) : V('cy', a));
      ctx.fillStyle = col; const rw = Math.round(w), rh = Math.round(h);
      ctx.fillRect(x, y, rw, th); ctx.fillRect(x, y + rh - th, rw, th); ctx.fillRect(x, y, th, rh); ctx.fillRect(x + rw - th, y, th, rh);
      // brick ticks on the walls
      ctx.fillStyle = V('bl', a * 0.6); for (let q = 0; q < rw; q += 8) { ctx.fillRect(x + q, y + th, 1, 2); ctx.fillRect(x + q + 4, y + rh - th - 2, 1, 2); }
    }
    for (let c = 0; c < 4; c++) { const ex = c % 2 ? W : 0, ey = c < 2 ? 0 : H; for (let d = 6; d < 60; d += 4) { const f = d / 60; ctx.fillStyle = V('cy', (0.1 + f * 0.25)); ctx.fillRect(Math.round(cx + (ex - cx) * f), Math.round(cy + (ey - cy) * f), 1, 1); } }
    if (pu > 0.1) { ctx.fillStyle = 'rgba(255,255,255,' + (pu * 0.18) + ')'; ctx.fillRect(0, 0, W, H); }
  }
  function vzGrid(ctx, W, H, pu) {
    const B = 3, gw = Math.ceil(W / B), gh = Math.ceil(H / B), sp = specBars(gw, new Array(gw)), t = vz.t;
    if (AN.pulse > 0.98) vz.rings.push({ r: 0, a: 1 }); vz.rings.forEach((o) => { o.r += 0.9; o.a -= 0.025; }); vz.rings = vz.rings.filter((o) => o.a > 0);
    for (let gy = 0; gy < gh; gy++) for (let gx = 0; gx < gw; gx++) {
      const y01 = 1 - gy / gh, dx = (gx - gw / 2) / (gw / 2), dy = (gy - gh / 2) / (gh / 2) * (H / W) * 2.2, d = Math.sqrt(dx * dx + dy * dy);
      let f = (sp[gx] - y01) * 2.2 + 0.35 * (sp[gx] > y01 ? 1 : 0);
      let rp = 0; vz.rings.forEach((o) => { const dd = Math.abs(d * (gw / 2) - o.r); if (dd < 2.2) rp += o.a * (1 - dd / 2.2); });
      f += rp * 0.8 + AN.bass * 0.22 * (1 - d) + pu * 0.15;
      if (f <= BAYER[(gy & 3) * 4 + (gx & 3)]) continue;
      ctx.fillStyle = f > 1.15 ? '#ffffff' : f > 0.85 ? V('tx') : f > 0.55 ? V('cy') : f > 0.3 ? V('d1') : V('d3');
      ctx.fillRect(gx * B, gy * B, B - 1, B - 1);
    }
  }
  function setVizMode(m) {
    vz.mode = m; prefs.viz = m; LS.set('dw_prefs_v1', prefs); vz.hist = []; vz.rings = [];
    $$('#vzModes [data-vz]').forEach((b) => b.setAttribute('aria-pressed', b.dataset.vz === m ? 'true' : 'false'));
    $('#vzTag').textContent = VZ_NAMES[m] || m.toUpperCase();
  }

  /* ───────────────────────── EQ UI ───────────────────────── */
  const PRESETS = {
    'FLAT': { pre: 0, b: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0] },
    'BASS BOOST': { pre: -4, b: [8, 7, 5, 3, 1, 0, 0, 0, 0, 0] },
    'BOOM BAP': { pre: -3, b: [6, 6, 3, 1, -1, 0, 1, 3, 2, 1] },
    'HIP HOP': { pre: -3, b: [6, 5, 2, 3, -1, -1, 2, 1, 3, 3] },
    'VOCAL': { pre: 0, b: [-2, -2, -1, 1, 3, 4, 3, 1, 0, -1] },
    'TREBLE BOOST': { pre: -4, b: [0, 0, 0, 0, 0, 2, 4, 6, 7, 8] },
    'LOUDNESS': { pre: -4, b: [7, 5, 2, 0, -2, -2, 0, 3, 5, 7] },
    'ROCK': { pre: -4, b: [5, 3, 1, -3, -4, -1, 2, 4, 5, 6] },
    'CLUB': { pre: -2, b: [0, 0, 5, 4, 4, 3, 2, 0, 0, 0] },
    'LIVE': { pre: 0, b: [-2, 0, 2, 3, 3, 3, 2, 1, 1, 1] },
    'LOW CUT': { pre: 0, b: [-12, -9, -5, -2, 0, 0, 0, 0, 0, 0] }
  };
  const sliders = [];
  function VSlider(el, opt) {
    el.innerHTML = '<span class="vs-fill"></span><span class="vs-thumb"></span>';
    const fill = el.firstChild, thumb = el.lastChild; let val = opt.value, down = false;
    el.setAttribute('role', 'slider'); el.tabIndex = 0; el.setAttribute('aria-orientation', 'vertical'); el.setAttribute('aria-label', opt.label);
    el.setAttribute('aria-valuemin', -12); el.setAttribute('aria-valuemax', 12);
    function paint() {
      const h = el.clientHeight || 128, usable = h - 14, y = 7 + (12 - val) / 24 * usable, mid = h / 2;
      thumb.style.top = y + 'px'; fill.style.top = Math.min(y, mid) + 'px'; fill.style.height = Math.abs(y - mid) + 'px';
      el.setAttribute('aria-valuenow', val); el.setAttribute('aria-valuetext', (val > 0 ? '+' : '') + val + ' dB');
    }
    function set(v, fire) { v = clamp(Math.round(v * 2) / 2, -12, 12); if (v === val && !fire) return; val = v; paint(); if (opt.onInput) opt.onInput(val); }
    function fromY(cy) { const r = el.getBoundingClientRect(), usable = r.height - 14; return 12 - clamp((cy - r.top - 7) / usable, 0, 1) * 24; }
    el.addEventListener('pointerdown', (e) => { down = true; el.setPointerCapture(e.pointerId); el.focus({ preventScroll: true }); set(fromY(e.clientY), true); e.preventDefault(); });
    el.addEventListener('pointermove', (e) => { if (down) set(fromY(e.clientY)); });
    const up = () => { down = false; }; el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up);
    el.addEventListener('dblclick', () => set(0, true));
    el.addEventListener('keydown', (e) => {
      const k = e.key; let d = 0;
      if (k === 'ArrowUp' || k === 'ArrowRight') d = 1; else if (k === 'ArrowDown' || k === 'ArrowLeft') d = -1; else if (k === 'PageUp') d = 3; else if (k === 'PageDown') d = -3;
      else if (k === 'Home') { set(12, true); e.preventDefault(); return; } else if (k === 'End') { set(-12, true); e.preventDefault(); return; } else if (k === '0') { set(0, true); return; }
      if (d) { set(val + d, true); e.preventDefault(); }
    });
    const api = { el, get: () => val, setSilent: (v) => { val = clamp(v, -12, 12); paint(); }, paint };
    paint(); return api;
  }
  function buildEQ() {
    const g = $('#eqGrid');
    g.innerHTML = '<div class="eq-col preamp"><span class="lab">PRE</span><div class="vs" id="vsPre"></div><span class="db" id="dbPre"></span></div>' +
      '<div class="eq-scale" aria-hidden="true"><span>+12</span><span>0</span><span>-12</span></div><div class="eq-sep" aria-hidden="true"></div>' +
      FREQS.map((f, i) => '<div class="eq-col"><span class="lab">' + FLABEL[i] + '</span><div class="vs" id="vsB' + i + '"></div><span class="db" id="dbB' + i + '"></span></div>').join('');
    sliders.push(VSlider($('#vsPre'), { value: eq.pre, label: 'Preamp', onInput: (v) => { eq.pre = v; eqEdited(-1); } }));
    FREQS.forEach((f, i) => sliders.push(VSlider($('#vsB' + i), { value: eq.bands[i], label: FLABEL[i] + ' Hz band', onInput: (v) => { eq.bands[i] = v; eqEdited(i); } })));
    const menu = $('#eqMenu');
    menu.innerHTML = Object.keys(PRESETS).map((n) => '<li role="none"><button type="button" role="menuitemradio" aria-checked="false" data-p="' + n + '">' + n + '</button></li>').join('');
    menu.addEventListener('click', (e) => { const b = e.target.closest('[data-p]'); if (!b) return; applyPreset(b.dataset.p); closeMenu(); $('#eqPresetBtn').focus(); });
    const btn = $('#eqPresetBtn');
    btn.addEventListener('click', () => { const open = menu.hidden; menu.hidden = !open; btn.setAttribute('aria-expanded', open ? 'true' : 'false'); if (open) { const c = menu.querySelector('[aria-checked="true"]') || menu.querySelector('button'); c && c.focus(); } });
    menu.addEventListener('keydown', (e) => {
      const items = $$('button', menu), i = items.indexOf(document.activeElement);
      if (e.key === 'ArrowDown') { items[(i + 1) % items.length].focus(); e.preventDefault(); } else if (e.key === 'ArrowUp') { items[(i - 1 + items.length) % items.length].focus(); e.preventDefault(); } else if (e.key === 'Escape') { closeMenu(); btn.focus(); }
    });
    document.addEventListener('pointerdown', (e) => { if (!menu.hidden && !e.target.closest('.menuwrap')) closeMenu(); });
    $('#eqOn').addEventListener('click', () => { eq.on = !eq.on; saveEQ(); applyEQ(); renderEQ(); });
    $('#eqReset').addEventListener('click', () => applyPreset('FLAT'));
    renderEQ(); computeResponse();
  }
  function closeMenu() { const m = $('#eqMenu'); m.hidden = true; $('#eqPresetBtn').setAttribute('aria-expanded', 'false'); }
  function applyPreset(name) {
    const p = PRESETS[name]; if (!p) return; eq.preset = name; eq.pre = p.pre; eq.bands = p.b.slice(); eq.on = true;
    sliders[0].setSilent(eq.pre); eq.bands.forEach((v, i) => sliders[i + 1].setSilent(v)); saveEQ(); applyEQ(); renderEQ(); computeResponse();
  }
  function eqEdited(i) { eq.preset = 'CUSTOM'; saveEQ(); applyEQ(); renderEQ(i); computeResponse(); }
  function saveEQ() { LS.set('dw_eq_v1', eq); }
  const dbTxt = (v) => (v > 0 ? '+' : '') + (Number.isInteger(v) ? v : v.toFixed(1));
  function renderEQ(focusBand) {
    $('#pEq').classList.toggle('eq-off', !eq.on);
    $('#eqOn').setAttribute('aria-pressed', eq.on ? 'true' : 'false');
    $('#eqPresetName').textContent = eq.preset === 'CUSTOM' ? 'CUSTOM' : eq.preset;
    $$('#eqMenu [data-p]').forEach((b) => b.setAttribute('aria-checked', b.dataset.p === eq.preset ? 'true' : 'false'));
    $('#dbPre').textContent = dbTxt(eq.pre); FREQS.forEach((f, i) => { $('#dbB' + i).textContent = dbTxt(eq.bands[i]); });
    let ro = eq.on ? (eq.preset + ' · PRE ' + dbTxt(eq.pre) + 'DB') : 'EQ OFF · BYPASS';
    if (typeof focusBand === 'number' && focusBand >= 0) ro = FLABEL[focusBand] + ' HZ  ' + dbTxt(eq.bands[focusBand]) + ' DB';
    $('#eqReadout').textContent = ro;
  }
  /* response curve from real BiquadFilter math (offline context, no audio started) */
  let resp = new Float32Array(120).fill(0), respFreqs = null;
  function computeResponse() {
    const N = 120; respFreqs = respFreqs || Float32Array.from({ length: N }, (_, i) => 20 * Math.pow(1000, i / (N - 1)));
    const out = new Float32Array(N);
    try {
      const OC = window.OfflineAudioContext || window.webkitOfflineAudioContext, oc = new OC(1, 1, 44100), mag = new Float32Array(N), ph = new Float32Array(N);
      FREQS.forEach((f, i) => {
        const b = oc.createBiquadFilter(); b.type = i === 0 ? 'lowshelf' : i === 9 ? 'highshelf' : 'peaking'; b.frequency.value = f; b.Q.value = 1.1; b.gain.value = eq.on ? eq.bands[i] : 0;
        b.getFrequencyResponse(respFreqs, mag, ph); for (let k = 0; k < N; k++) out[k] += 20 * Math.log10(Math.max(mag[k], 1e-6));
      });
      const pre = eq.on ? eq.pre : 0; for (let k = 0; k < N; k++) out[k] += pre;
    } catch (e) { for (let k = 0; k < N; k++) { const x = k / (N - 1) * 9; out[k] = eq.on ? (eq.bands[Math.min(9, Math.round(x))] || 0) : 0; } }
    resp = out;
  }
  const curveCanvas = $('#eqCurve'), curveCtx = curveCanvas.getContext('2d'); let curveBg = null;
  function drawCurve() {
    const W = curveCanvas.width, H = curveCanvas.height, ctx = curveCtx; ctx.imageSmoothingEnabled = false;
    if (!curveBg || curveBg.width !== W) curveBg = makeBg(W, H, KR('cb1'), KR('bg2'), 5);
    ctx.drawImage(curveBg, 0, 0);
    const y12 = (db) => Math.round(H / 2 - clamp(db, -14, 14) / 14 * (H / 2 - 2));
    [-12, -6, 6, 12].forEach((d) => { ctx.fillStyle = K('cy', .12); for (let x = 0; x < W; x += 3) ctx.fillRect(x, y12(d), 1, 1); });
    ctx.fillStyle = K('hi', .35); for (let x = 0; x < W; x += 2) ctx.fillRect(x, y12(0), 1, 1);
    [100, 1000, 10000].forEach((f) => { const x = Math.round(Math.log(f / 20) / Math.log(1000) * (W - 1)); ctx.fillStyle = K('cy', .12); for (let y = 0; y < H; y += 3) ctx.fillRect(x, y, 1, 1); });
    if (AN.active) { // live spectrum behind the curve
      const sr = G ? G.ctx.sampleRate : 44100, binHz = sr / 1024;
      for (let x = 0; x < W; x++) { const f = 20 * Math.pow(1000, x / (W - 1)), k = Math.min(511, Math.round(f / binHz)), v = AN.freq[k] / 255, h = Math.round(v * (H - 2)); ctx.fillStyle = K('cy', .2); ctx.fillRect(x, H - h, 1, h); }
    }
    const zero = y12(0); let prev = null;
    for (let x = 0; x < W; x++) {
      const k = x / (W - 1) * (resp.length - 1), a = Math.floor(k), b = Math.min(resp.length - 1, a + 1), v = resp[a] + (resp[b] - resp[a]) * (k - a), y = y12(v);
      const lo = Math.min(y, zero), hi = Math.max(y, zero);
      if (eq.on) { ctx.fillStyle = K('cy', .38); for (let yy = lo; yy <= hi; yy++) if (((x + yy) & 1) === 0) ctx.fillRect(x, yy, 1, 1); }
      const t = prev == null ? y : Math.min(y, prev), len = prev == null ? 1 : Math.abs(y - prev) + 1;
      ctx.fillStyle = eq.on ? K('hi') : K('off'); ctx.fillRect(x, t, 1, len); if (eq.on) { ctx.fillStyle = '#ffffff'; ctx.fillRect(x, t, 1, 1); }
      prev = y;
    }
    txt(ctx, eq.on ? '+12' : 'OFF', 2, 1, K('ax')); txt(ctx, '-12', 2, H - 8, K('ax'));
  }
  function fitCurve() { const w = curveCanvas.parentElement.clientWidth - 10, sc = TH.scaleFor(w), W = Math.max(60, Math.floor(w / sc)), H = 30; if (curveCanvas.width !== W) { curveCanvas.width = W; curveCanvas.height = H; } curveCanvas.style.width = W * sc + 'px'; curveCanvas.style.height = H * sc + 'px'; }

  /* ───────────────────────── video deck ───────────────────────── */
  let yt = null, vIdx = 0, vReady = false;
  const VIDEOS = (C.videos || []).slice();
  function renderVideoList() {
    const ul = $('#vList');
    if (!VIDEOS.length) { ul.innerHTML = '<li style="padding:8px;color:var(--steel)">Showing the channel’s uploads playlist.</li>'; $('#vTitle').textContent = 'DRUMWORK MUSIC GROUP · UPLOADS'; return; }
    ul.innerHTML = VIDEOS.map((v, i) => '<li><button type="button" data-i="' + i + '"><i>' + String(i + 1).padStart(2, '0') + '</i><span>' + esc(v.title) + '</span></button></li>').join('');
    ul.addEventListener('click', (e) => { const b = e.target.closest('[data-i]'); if (b) playVideo(+b.dataset.i); });
    markVideo();
  }
  function markVideo() {
    if (!VIDEOS.length) return;
    $$('#vList button').forEach((b) => b.setAttribute('aria-current', +b.dataset.i === vIdx ? 'true' : 'false'));
    $('#vTitle').textContent = VIDEOS[vIdx].title; $('#vIdx').textContent = 'VIDEO ' + (vIdx + 1) + ' / ' + VIDEOS.length;
  }
  function playVideo(i, cueOnly) {
    if (!VIDEOS.length) return; vIdx = ((i % VIDEOS.length) + VIDEOS.length) % VIDEOS.length; markVideo();
    if (!yt || !vReady) return;
    try { if (cueOnly) yt.cueVideoById(VIDEOS[vIdx].id); else yt.loadVideoById(VIDEOS[vIdx].id); } catch (e) {}
  }
  function noSignal(msg) { const s = $('.vscreen'); s.classList.remove('ready'); s.classList.add('nosig'); $('#vNoSigMsg').innerHTML = msg; }
  function initYouTube() {
    const y = C.youtube || {};
    const a = $('#ytLink'); if (a && y.url) a.href = y.url;
    renderVideoList();
    $('#vPrev').addEventListener('click', () => playVideo(vIdx - 1));
    $('#vNext').addEventListener('click', () => playVideo(vIdx + 1));
    let to = setTimeout(() => { if (!vReady) noSignal('Video deck could not load. <a href="' + esc(y.url || 'https://www.youtube.com') + '" target="_blank" rel="noopener">Open on YouTube</a>'); }, 12000);
    function boot() {
      if (!window.YT || !YT.Player || yt) return;
      const vars = { rel: 0, modestbranding: 1, playsinline: 1, origin: location.origin };
      const opts = { host: 'https://www.youtube-nocookie.com', playerVars: vars, width: '100%', height: '100%', events: {
        onReady: () => { vReady = true; clearTimeout(to); const s = $('.vscreen'); s.classList.add('ready'); s.classList.remove('nosig'); },
        onError: (e) => { noSignal('This video can’t be played here (code ' + e.data + '). <a href="https://www.youtube.com/watch?v=' + (VIDEOS[vIdx] ? VIDEOS[vIdx].id : '') + '" target="_blank" rel="noopener">Watch on YouTube</a>'); },
        onStateChange: (e) => {
          const st = e.data;
          if (st === 1) { $('.vscreen').classList.add('ready'); if (S.playing || S.wantPlay) { S.heldForVideo = true; audio.pause(); S.wantPlay = false; renderPlayUI(); } }
          else if ((st === 2 || st === 0) && S.heldForVideo) { S.heldForVideo = false; play(); }
          if (st === 0 && VIDEOS.length) playVideo(vIdx + 1);
        } } };
      if (VIDEOS.length) opts.videoId = VIDEOS[0].id; else { vars.listType = 'playlist'; vars.list = y.uploadsPlaylistId; }
      yt = new YT.Player('ytplayer', opts);
    }
    if (window.YT && YT.Player) boot();
    else {
      window.onYouTubeIframeAPIReady = boot;
      const sc = document.createElement('script'); sc.src = 'https://www.youtube.com/iframe_api'; sc.async = true; sc.onerror = () => noSignal('Video deck blocked or offline.'); document.head.appendChild(sc);
    }
  }

  /* ───────────────────────── stream metadata (test stream only) ───────────────────────── */
  function parseNP(d) {
    const s = d && d.results && d.results[0];                    // KEXP plays API
    if (s && (s.song || s.title)) return { title: s.song || s.title, artist: s.artist || '' };
    const root = d && d.icestats; let src = root && root.source; if (Array.isArray(src)) src = src[0]; // Icecast status-json.xsl
    if (src && (src.title || src.yp_currently_playing)) {
      let t = src.title || src.yp_currently_playing, a = src.artist || '';
      if (!a && t.indexOf(' - ') > 0) { const p = t.split(' - '); a = p.shift(); t = p.join(' - '); }
      return { title: t, artist: a };
    }
    return null;
  }
  async function pollNP() {
    const url = S.source === 'stream' && curPreset().statusUrl; if (!url) return;
    try {
      const r = await fetch(url, { cache: 'no-store' }); if (!r.ok) return;
      const np = parseNP(await r.json());
      if (np && (!S.streamNP || S.streamNP.title !== np.title)) { S.streamNP = np; lcd.marquee = null; if (S.playing) pushPlay(np.title, np.artist, curPreset().live ? 'live' : 'stream'); }
    } catch (e) {}
  }

  /* ───────────────────────── schedule + socials ───────────────────────── */
  function renderStatic() {
    $('#socialLinks').innerHTML = ((TH.get().text.socials) || C.socials || []).map((s) => s.url
      ? '<a href="' + esc(s.url) + '" target="_blank" rel="noopener noreferrer">' + esc(s.label) + '<small>' + esc(s.handle) + '</small></a>'
      : '<a aria-disabled="true" tabindex="-1">' + esc(s.label) + '<small>coming soon</small></a>').join('');
  }

  /* ───────────────────────── wiring ───────────────────────── */
  function setRange(el) { el.style.setProperty('--pct', (el.value - el.min) / (el.max - el.min) * 100 + '%'); }
  function wire() {
    $('#bPlay').addEventListener('click', togglePlay);
    $('#bPause').addEventListener('click', pause);
    $('#bStop').addEventListener('click', stop);
    $('#bNext').addEventListener('click', () => next(false));
    $('#bPrev').addEventListener('click', prev);
    const sh = $('#bShuf'), rp = $('#bRep');
    sh.setAttribute('aria-pressed', prefs.shuffle ? 'true' : 'false'); rp.setAttribute('aria-pressed', prefs.repeat ? 'true' : 'false');
    sh.addEventListener('click', () => { prefs.shuffle = !prefs.shuffle; sh.setAttribute('aria-pressed', prefs.shuffle); LS.set('dw_prefs_v1', prefs); toast('Shuffle ' + (prefs.shuffle ? 'on' : 'off')); });
    rp.addEventListener('click', () => { prefs.repeat = !prefs.repeat; rp.setAttribute('aria-pressed', prefs.repeat); LS.set('dw_prefs_v1', prefs); toast('Repeat ' + (prefs.repeat ? 'on' : 'off')); });
    const vol = $('#vol'), mute = $('#bMute'); vol.value = prefs.vol; setRange(vol); $('#volOut').textContent = prefs.vol; mute.setAttribute('aria-pressed', prefs.muted ? 'true' : 'false');
    vol.addEventListener('input', () => { prefs.vol = +vol.value; if (prefs.muted && prefs.vol > 0) { prefs.muted = false; mute.setAttribute('aria-pressed', 'false'); } setRange(vol); $('#volOut').textContent = prefs.vol; applyVolume(); LS.set('dw_prefs_v1', prefs); });
    mute.addEventListener('click', () => { prefs.muted = !prefs.muted; mute.setAttribute('aria-pressed', prefs.muted ? 'true' : 'false'); applyVolume(); LS.set('dw_prefs_v1', prefs); });
    const seek = $('#seek'); let seeking = false;
    seek.addEventListener('pointerdown', () => { seeking = true; }); seek.addEventListener('pointerup', () => { seeking = false; }); seek.addEventListener('change', () => { seeking = false; });
    seek.addEventListener('input', () => { const d = audio.duration; if (isFinite(d) && d > 0) { try { audio.currentTime = seek.value / 1000 * d; } catch (e) {} } setRange(seek); $('#tCur').textContent = fmt(audio.currentTime); });
    wire.seeking = () => seeking;
    document.addEventListener('keydown', (e) => {
      if (e.target.closest('input,textarea,[role=slider],[role=menu]')) return;
      if (e.code === 'Space' && !e.target.closest('button,a')) { e.preventDefault(); togglePlay(); }
    });
    // collapse / show panels
    $$('[data-shade]').forEach((b) => b.addEventListener('click', () => { const w = $('#' + b.dataset.shade), s = w.classList.toggle('is-shaded'); b.setAttribute('aria-expanded', s ? 'false' : 'true'); setTimeout(onResize, 30); }));
    $$('[data-toggle]').forEach((b) => b.addEventListener('click', () => { const w = $('#' + b.dataset.toggle), on = b.getAttribute('aria-pressed') !== 'true'; b.setAttribute('aria-pressed', on ? 'true' : 'false'); w.hidden = !on; setTimeout(onResize, 30); }));
    $$('#vzModes [data-vz]').forEach((b) => b.addEventListener('click', () => setVizMode(b.dataset.vz)));
    $('#plClear').addEventListener('click', () => { jp = []; LS.set(JP_KEY, jp); renderJP(); toast('History cleared'); });
    $('#dismissBanner').addEventListener('click', () => { $('#testBanner').hidden = true; });
    const lc = $('#lcdWrap'); lc.style.cursor = 'pointer'; lc.addEventListener('click', () => { if (!S.playing) togglePlay(); });
  }

  /* ───────────────────────── main loop ───────────────────────── */
  let last = performance.now();
  function frame(now) {
    const dt = Math.min(0.1, (now - last) / 1000); last = now;
    if (!document.hidden) {
      analyse(now, dt);
      drawLCD(now); drawVZ(now, dt); drawCurve();
      const seek = $('#seek');
      if (!seek.disabled && !(wire.seeking && wire.seeking()) && audio.duration > 0) { seek.value = Math.round(audio.currentTime / audio.duration * 1000); setRange(seek); }
      $('#tCur').textContent = S.source === 'stream' ? fmt(elapsed()) : fmt(audio.currentTime);
      const root = document.documentElement.style; root.setProperty('--beat', AN.pulse.toFixed(3));
      $('#vzFlash').style.opacity = (AN.pulse * 0.5).toFixed(3);
      $('#vzBeat').classList.toggle('hit', AN.pulse > 0.55);
    }
    requestAnimationFrame(frame);
  }
  function onResize() {
    const a = fitCanvas(lcdCanvas, $('#lcdWrap'), lcd.H); lcd.W = a.W; lcd.scale = a.scale; lcd.bg = null;
    const b = fitCanvas(vzCanvas, $('#vzWrap'), vz.H); vz.W = b.W; vz.bg = null;
    fitCurve(); sliders.forEach((s) => s.paint());
  }
  /* theme changed (Studio preview, saved theme, imported file): drop caches that hold old colours / fonts and relayout */
  let themeT = 0;
  function onTheme() {
    clearTimeout(themeT);
    themeT = setTimeout(() => {
      const load = document.fonts && document.fonts.load ? document.fonts.load(DF()).catch(() => {}) : Promise.resolve();
      load.then(() => { maskCache.clear(); lcd.bg = null; vz.bg = null; curveBg = null; lcd.marquee = null; renderStatic(); onResize(); });
    }, 30);
  }
  window.addEventListener('dw-theme', onTheme);
  function init() {
    hydrateIcons(document); renderStatic(); renderPresets(); renderJP(); buildEQ(); wire(); setVizMode(vz.mode); initYouTube();
    if (LIVE_READY) { S.source = 'stream'; S.presetId = 'P1'; audio.preload = 'none'; }
    else if (TRACKS.length) { audio.src = TRACKS[0].src; S.idx = 0; audio.preload = 'metadata'; }
    renderMeta(); updateBanner();
    const go = () => { onResize(); requestAnimationFrame(frame); };
    const fontsReady = document.fonts && document.fonts.load ? Promise.all([document.fonts.load(DF()), document.fonts.load('16px ' + (getComputedStyle(document.documentElement).getPropertyValue('--mono').split(',')[0] || 'VT323'))]).catch(() => {}) : Promise.resolve();
    fontsReady.then(go);
    if (window.ResizeObserver) { const ro = new ResizeObserver(() => onResize()); ro.observe($('#lcdWrap').parentElement); ro.observe($('#vzWrap').parentElement); }
    window.addEventListener('resize', onResize); window.addEventListener('orientationchange', () => setTimeout(onResize, 200));
    setInterval(pollNP, 20000);
    window.__dw = { S: S, AN: AN, eq: eq, get graph() { return G; }, audio: audio, get yt() { return yt; }, jp: () => jp };
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
