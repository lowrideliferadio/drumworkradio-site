/* Drumwork Radio player — vanilla JS, iOS Safari friendly.
   Audio is a native <audio> element. Visuals use Web Audio AnalyserNode
   when CORS allows; otherwise a simulated motion that only runs while playing. */
(function () {
  const C = window.DW || {};
  const D = window.DW_DATA || {};
  const $ = (s, r) => (r || document).querySelector(s);
  const $$ = (s, r) => Array.from((r || document).querySelectorAll(s));

  const audio = $('#stream');
  const state = {
    wantPlay: false,
    muted: false,
    vol: 0.82,
    preset: 0,
    deck: 0,
    disp: 0,
    skin: 'chrome',
    power: true,
    viz: 'sim',
    srcIndex: 0,
    lastBins: 0,
    zeroSince: 0,
    source: 'rotation',
    trackQ: [],
    trackPos: 0,
    heldForVideo: false
  };
  let yt = null;

  let ctx, analyser, freq, srcNode, raf = 0;
  const SKINS = C.skins || ['chrome', 'dolphin', 'dungeon', 'pipes', 'candy', 'space'];
  const TYPES = ['type-a', 'type-b', 'type-c', 'type-d'];
  let typeI = 0;

  function toast(msg) {
    const t = $('#toast');
    if (!t) return;
    t.textContent = msg;
    t.classList.add('show');
    clearTimeout(toast._id);
    toast._id = setTimeout(() => t.classList.remove('show'), 2800);
  }
  window.DW_toast = toast;

  function cacheBust(url) {
    const join = url.indexOf('?') >= 0 ? '&' : '?';
    return url + join + 'r=' + Date.now();
  }

  function presetOf(i) { return (C.presets || [])[i] || {}; }
  function isRotation(i) {
    const p = presetOf(i == null ? state.preset : i);
    return (p.source || C.DEFAULT_SOURCE || 'rotation') !== 'stream';
  }
  function tracks() { return (C.tracks || []).filter((t) => t && t.src); }

  function shuffleBag(avoid) {
    const n = tracks().length;
    const q = [];
    for (let i = 0; i < n; i++) q.push(i);
    for (let i = q.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      const t = q[i]; q[i] = q[j]; q[j] = t;
    }
    if (n > 1 && avoid != null && q[0] === avoid) {
      const k = 1 + Math.floor(Math.random() * (n - 1));
      const t = q[0]; q[0] = q[k]; q[k] = t;
    }
    state.trackQ = q;
    state.trackPos = 0;
  }
  function currentTrack() {
    const list = tracks();
    if (!list.length) return null;
    if (!state.trackQ.length) shuffleBag();
    return list[state.trackQ[state.trackPos % state.trackQ.length]];
  }
  function applyRotationTrack() {
    const t = currentTrack();
    if (!t) return;
    applyTrack(t.title || 'Drumwork Track', t.artist || 'Drumwork', 'DRUMWORK ROTATION', 'assets/dw_logo_white.png');
  }

  function urlsFor(preset) {
    const p = presetOf(preset);
    const main = p.url || C.STREAM_URL;
    const fb = (C.STREAM_FALLBACKS || []).filter((u) => u !== main);
    return main ? [main].concat(fb) : [];
  }

  function loadSrc(bust) {
    state.source = isRotation() ? 'rotation' : 'stream';
    document.body.classList.toggle('is-rotation', state.source === 'rotation');
    updateBanner();
    if (state.source === 'rotation') {
      const t = currentTrack();
      if (!t) return;
      audio.removeAttribute('crossorigin');
      audio.crossOrigin = null;
      audio.src = bust ? cacheBust(t.src) : t.src;
      if (bust || state.wantPlay) audio.load();
      applyRotationTrack();
      return;
    }
    const list = urlsFor(state.preset);
    const url = list[state.srcIndex % Math.max(list.length, 1)];
    if (!url) return;
    audio.crossOrigin = 'anonymous';
    audio.src = bust ? cacheBust(url) : url;
    if (bust || state.wantPlay) audio.load();
  }

  function skip(dir) {
    if (state.source !== 'rotation') {
      setPreset(state.preset + (dir < 0 ? -1 : 1), { force: true, bust: true });
      return;
    }
    const n = tracks().length;
    if (!n) return;
    if (!state.trackQ.length) shuffleBag();
    state.trackPos += dir;
    if (state.trackPos < 0) {
      shuffleBag(state.trackQ[0]);
      state.trackPos = state.trackQ.length - 1;
    } else if (state.trackPos >= state.trackQ.length) {
      const last = state.trackQ[state.trackQ.length - 1];
      shuffleBag(last);
    }
    const was = state.wantPlay;
    loadSrc(false);
    if (was) play();
  }

  function setStatus(msg, err) {
    const el = $('#npStatus');
    if (!el) return;
    el.textContent = msg || '';
    el.classList.toggle('err', !!err);
    el.hidden = !msg;
  }

  function renderPlayUI() {
    const on = state.wantPlay && state.power && !audio.paused;
    document.body.classList.toggle('is-playing', on);
    $$('[data-act="play"]').forEach((b) => b.setAttribute('aria-pressed', on ? 'true' : 'false'));
    $$('.tkey[data-key="PLAY"]').forEach((g) => g.classList.toggle('pressed', on));
    $$('.tkey[data-key="PAUSE"], .tkey[data-key="STOP"]').forEach((g) =>
      g.classList.toggle('pressed', !on && g.getAttribute('data-key') !== 'REC')
    );
    const playBtn = $('[data-act="play"].big');
    if (playBtn) playBtn.setAttribute('aria-label', on ? 'Pause' : 'Play');
  }

  function renderVol() {
    const shown = state.muted ? 0 : Math.round(state.vol * 100);
    $$('#volReadout, #lcd-vol, .vol').forEach((el) => {
      if (el) el.textContent = state.muted ? 'MUTE' : ('VOL ' + shown + '%');
    });
    audio.volume = state.muted ? 0 : state.vol;
    audio.muted = state.muted;
    $$('[data-act="mute"]').forEach((b) => {
      b.classList.toggle('on', state.muted);
      b.setAttribute('aria-pressed', state.muted ? 'true' : 'false');
    });
    document.body.classList.toggle('is-muted', state.muted);
    const cap = $('#cap-volume');
    if (cap) {
      const rest = parseFloat(cap.getAttribute('data-rest') || '0.82');
      const y0 = parseFloat(cap.getAttribute('data-y0') || '0');
      const h = parseFloat(cap.getAttribute('data-h') || '96');
      const fromRest = (state.vol - rest) * -h;
      cap.style.transform = 'translate(0px,' + fromRest + 'px)';
    }
    try { localStorage.setItem('dw-vol', String(state.vol)); } catch (e) {}
  }

  function setNeedle(i) {
    const n = $('#needle');
    if (!n) return;
    const nPresets = (C.presets || []).length || 6;
    const dx = (i - (nPresets - 1) / 2) * 36;
    n.style.transform = 'translate(' + dx + 'px,0)';
  }

  function setPreset(i, opts) {
    const list = C.presets || [];
    if (!list.length) return;
    const n = (i + list.length) % list.length;
    const changed = n !== state.preset;
    state.preset = n;
    state.srcIndex = 0;
    state.source = isRotation(n) ? 'rotation' : 'stream';
    if (state.source === 'rotation' && !state.trackQ.length) shuffleBag();
    $$('.pre').forEach((b, idx) => b.classList.toggle('on', idx === n));
    setNeedle(n);
    if (changed || (opts && opts.force)) {
      const was = state.wantPlay;
      loadSrc(!!(opts && opts.bust));
      if (was) play();
    }
  }

  function setSkin(name) {
    state.skin = name;
    document.documentElement.setAttribute('data-skin', name);
    $$('.skin').forEach((b) => b.classList.toggle('on', b.getAttribute('data-skin') === name));
    try { localStorage.setItem('dw-skin', name); } catch (e) {}
  }

  function setDeck(i) {
    state.deck = i ? 1 : 0;
    const rig = $('.rig');
    if (rig) rig.classList.toggle('is-video', state.deck === 1);
    $$('.dots i').forEach((d, idx) => d.classList.toggle('on', idx === state.deck));
    const name = $('#deckName');
    if (name) name.textContent = state.deck ? 'DW-V1 VIDEO DECK' : 'DW-1984 SUPER BOOMBOX';
    if (state.deck === 1) startVideoDeck();
  }

  function setDisp(mode) {
    state.disp = ((mode % 3) + 3) % 3;
    const tuner = $('#disp-tuner');
    const viz = $('#disp-viz');
    const lcd = $('#disp-lcd');
    const needle = $('#needle');
    const show = (el, on) => { if (el) { if (on) el.removeAttribute('hidden'); else el.setAttribute('hidden', 'hidden'); } };
    /* mode 0 = tuner, 1 = spectrum, 2 = LCD now-playing */
    show(viz, state.disp === 1);
    show(lcd, state.disp === 2);
    if (needle) needle.style.opacity = state.disp === 0 ? '1' : '0';
    $$('[data-act="disp"]').forEach((b) => b.classList.toggle('on', state.disp !== 0));
  }

  function setPower(on) {
    state.power = on;
    document.body.classList.toggle('is-standby', !on);
    if (!on) pause(true);
    else setStatus('Power on');
  }

  function ensureGraph() {
    if (ctx || state.vizFailed) return;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) { state.viz = 'sim'; return; }
    try {
      ctx = new AC();
      analyser = ctx.createAnalyser();
      analyser.fftSize = 256;
      analyser.smoothingTimeConstant = 0.72;
      srcNode = ctx.createMediaElementSource(audio);
      srcNode.connect(analyser);
      analyser.connect(ctx.destination);
      freq = new Uint8Array(analyser.frequencyBinCount);
      state.viz = 'real';
    } catch (e) {
      state.viz = 'sim';
      state.vizFailed = true;
    }
  }

  async function resumeCtx() {
    ensureGraph();
    if (ctx && ctx.state === 'suspended') {
      try { await ctx.resume(); } catch (e) {}
    }
  }

  async function play() {
    if (!state.power) setPower(true);
    state.wantPlay = true;
    state.heldForVideo = false;
    try { if (yt && yt.pauseVideo && yt.getPlayerState && yt.getPlayerState() === 1) yt.pauseVideo(); } catch (e) {}
    await resumeCtx();
    if (!audio.src) loadSrc(false);
    try {
      await audio.play();
      setStatus('');
    } catch (err) {
      /* Retry once without CORS if the anonymous request failed. */
      if (audio.crossOrigin) {
        audio.crossOrigin = null;
        state.viz = 'sim';
        const keep = audio.src;
        audio.removeAttribute('crossorigin');
        audio.src = keep;
        audio.load();
        try {
          await audio.play();
          setStatus('Playing (visualizer simulated — stream blocked analyser CORS)');
          renderPlayUI();
          return;
        } catch (e2) {
          state.wantPlay = false;
          setStatus('Could not start the stream. Tap Reconnect.', true);
          toast('Stream blocked or unavailable');
        }
      } else {
        state.wantPlay = false;
        setStatus('Could not start the stream. Tap Reconnect.', true);
      }
    }
    renderPlayUI();
  }

  function pause(fromPower) {
    state.wantPlay = false;
    try { audio.pause(); } catch (e) {}
    renderPlayUI();
    if (!fromPower) setStatus('');
  }

  function togglePlay() {
    if (state.wantPlay && !audio.paused) pause();
    else play();
  }

  function reconnect() {
    setStatus('Reconnecting…');
    const was = state.wantPlay;
    try { audio.pause(); } catch (e) {}
    loadSrc(true);
    if (was) play();
    toast('Reconnecting stream');
  }

  function bumpVol(d) {
    state.vol = Math.max(0, Math.min(1, Math.round((state.vol + d) * 20) / 20));
    if (d > 0) state.muted = false;
    renderVol();
  }

  function toggleMute() {
    state.muted = !state.muted;
    renderVol();
  }

  /* ── now playing ── */
  function applyTrack(title, artist, show, art, listeners) {
    const t = title || D.placeholderTitle || C.station;
    const a = artist || D.placeholderArtist || C.tagline;
    const s = show || D.placeholderShow || 'AUTO DJ';
    $$('#npTitle, #miniTitle, #lcd-title').forEach((el) => { if (el) el.textContent = t; });
    $$('#npArtist, #miniArtist, #lcd-artist').forEach((el) => { if (el) el.textContent = a; });
    const showEl = $('#npShow');
    if (showEl) showEl.textContent = s;
    if (state.source === 'stream') {
      if (showEl && !/test/i.test(showEl.textContent)) showEl.textContent = 'TEST STREAM · ' + s;
      const lcdS = $('#lcd-station');
      if (lcdS) lcdS.textContent = 'TEST · ' + (C.station || 'DRUMWORK');
    } else {
      const lcdS = $('#lcd-station');
      if (lcdS) lcdS.textContent = (C.station || 'DRUMWORK RADIO').toUpperCase();
    }
    const fallbackArt = 'assets/dw_logo_white.png';
    $$('#npArt img, #miniArt img').forEach((img) => {
      if (art && /^https?:/i.test(art)) {
        img.onerror = () => { img.onerror = null; img.src = fallbackArt; };
        img.src = art;
      }
    });
    if (typeof listeners === 'number' && !C.TEST_STREAM) {
      $$('#npLis, #mapNow').forEach((el) => { if (el) el.textContent = String(listeners); });
    }
    try {
      if (navigator.mediaSession) {
        navigator.mediaSession.metadata = new MediaMetadata({
          title: t, artist: a, album: C.station || 'Drumwork Radio',
          artwork: [{ src: art || 'assets/dw_logo_white.png', sizes: '256x256', type: 'image/png' }]
        });
      }
    } catch (e) {}
  }

  function parseStatus(data) {
    if (!data) return null;
    /* KEXP api.kexp.org/v2/plays */
    if (Array.isArray(data.results) && data.results[0]) {
      const s = data.results[0];
      return {
        title: s.song || s.title || 'Unknown',
        artist: s.artist || '',
        art: s.image_uri || s.thumbnail_uri || '',
        show: C.TEST_STREAM ? 'KEXP 90.3 FM' : 'LIVE'
      };
    }
    /* SomaFM songs.json */
    if (Array.isArray(data.songs) && data.songs[0]) {
      const s = data.songs[0];
      return { title: s.title, artist: s.artist, art: s.albumArt || '', show: C.TEST_STREAM ? 'SomaFM' : 'AUTO DJ' };
    }
    /* Icecast status-json.xsl */
    const iceRoot = data.icestats || (data.source ? data : null);
    const src0 = iceRoot && iceRoot.source;
    const src = Array.isArray(src0) ? src0[0] : src0;
    if (src) {
      let title = src.title || src.yp_currently_playing || src.server_name || '';
      let artist = src.artist || src.server_description || '';
      if (title.indexOf(' - ') >= 0 && !artist) {
        const parts = title.split(' - ');
        artist = parts.shift();
        title = parts.join(' - ');
      }
      const listeners = parseInt(src.listeners, 10);
      return { title: title || C.station, artist: artist, listeners: isNaN(listeners) ? undefined : listeners, show: src.server_name || 'LIVE' };
    }
    if (data.title || data.artist) return data;
    return null;
  }

  async function pollNowPlaying() {
    if (state.source === 'rotation') { applyRotationTrack(); return; }
    if (!C.STATUS_URL) {
      applyTrack(D.placeholderTitle, D.placeholderArtist, D.placeholderShow);
      return;
    }
    try {
      const r = await fetch(C.STATUS_URL, { cache: 'no-store' });
      if (!r.ok) throw new Error('status ' + r.status);
      const data = await r.json();
      const np = parseStatus(data);
      if (np) applyTrack(np.title, np.artist, np.show, np.art, np.listeners);
      else applyTrack(D.placeholderTitle, D.placeholderArtist, D.placeholderShow);
    } catch (e) {
      applyTrack(D.placeholderTitle, D.placeholderArtist, D.placeholderShow);
    }
  }

  /* ── visualizer ── */
  function simLevels(t) {
    const playing = state.wantPlay && !audio.paused && state.power;
    if (!playing) return { l: 0, r: 0, bass: 0, bands: new Array(32).fill(0) };
    const bands = [];
    for (let i = 0; i < 32; i++) {
      const w = Math.sin(t * 0.004 + i * 0.45) * 0.5 + 0.5;
      const pulse = Math.sin(t * 0.012 + i * i * 0.01) * 0.5 + 0.5;
      bands.push(0.25 + 0.7 * w * pulse * (1 - i / 48));
    }
    return { l: 0.45 + 0.5 * bands[2], r: 0.4 + 0.55 * bands[3], bass: bands[1], bands: bands };
  }

  function realLevels() {
    if (!analyser || !freq) return null;
    analyser.getByteFrequencyData(freq);
    let sum = 0, bass = 0;
    for (let i = 0; i < freq.length; i++) sum += freq[i];
    for (let i = 0; i < 6; i++) bass += freq[i];
    const avg = sum / (freq.length * 255);
    if (avg < 0.002) return { silent: true };
    const bands = [];
    const step = Math.max(1, Math.floor(freq.length / 32));
    for (let i = 0; i < 32; i++) {
      let v = 0, c = 0;
      for (let j = 0; j < step; j++) { v += freq[Math.min(freq.length - 1, i * step + j)]; c++; }
      bands.push(Math.pow(v / (c * 255), 0.85));
    }
    const mid = freq.length >> 1;
    let l = 0, r = 0;
    for (let i = 0; i < mid; i++) l += freq[i];
    for (let i = mid; i < freq.length; i++) r += freq[i];
    return { l: l / (mid * 255), r: r / ((freq.length - mid) * 255), bass: bass / (6 * 255), bands: bands, silent: false };
  }

  function paintBoombox(lv) {
    const ledsL = $$('.ledL'), ledsR = $$('.ledR');
    const nL = Math.round(lv.l * ledsL.length);
    const nR = Math.round(lv.r * ledsR.length);
    ledsL.forEach((el, i) => el.classList.toggle('on', i < nL));
    ledsR.forEach((el, i) => el.classList.toggle('on', i < nR));
    const vuIdx = (el) => {
      const m = (el.getAttribute('class') || '').match(/s(\d+)/);
      return m ? parseInt(m[1], 10) : 0;
    };
    $$('.vu0').forEach((el) => el.classList.toggle('on', vuIdx(el) < Math.round(lv.l * 14)));
    $$('.vu1').forEach((el) => el.classList.toggle('on', vuIdx(el) < Math.round(lv.r * 14)));
    const scale = 1 + Math.max(0, lv.bass) * 0.06;
    $$('.woofer').forEach((w) => { w.style.transform = 'scale(' + scale + ')'; });
    $$('.eq-cap').forEach((cap, i) => {
      if (cap.id === 'cap-volume' || cap.id === 'cap-balance') return;
      const rest = parseFloat(cap.getAttribute('data-rest') || '0.5');
      const h = parseFloat(cap.getAttribute('data-h') || '96');
      const band = lv.bands[Math.min(lv.bands.length - 1, 2 + (i % 8))] || 0;
      const val = Math.max(0, Math.min(1, rest + (band - 0.4) * 0.45));
      const dy = (rest - val) * h;
      cap.style.transform = 'translate(0px,' + dy + 'px)';
    });
    if (state.disp === 1) {
      const specs = $$('.spec');
      specs.forEach((r, i) => {
        const v = lv.bands[i] || 0;
        const h = 4 + v * 86;
        const y = 198 - h;
        r.setAttribute('y', y.toFixed(1));
        r.setAttribute('height', h.toFixed(1));
        r.setAttribute('fill', v > 0.78 ? '#ff2a18' : v > 0.55 ? '#ffd21f' : '#22ff6a');
      });
    }
    paintVideoCanvas(lv);
  }

  function tick(t) {
    raf = requestAnimationFrame(tick);
    const playing = state.wantPlay && !audio.paused && state.power;
    let lv;
    if (playing && state.viz === 'real' && analyser) {
      const got = realLevels();
      if (!got || got.silent) {
        if (!state.zeroSince) state.zeroSince = t;
        /* iOS can report all-zero bins; fall back after ~600ms of silence while playing. */
        if (t - state.zeroSince > 600) lv = simLevels(t);
        else lv = { l: 0, r: 0, bass: 0, bands: new Array(32).fill(0) };
      } else {
        state.zeroSince = 0;
        lv = got;
      }
    } else if (playing) {
      lv = simLevels(t);
    } else {
      lv = { l: 0, r: 0, bass: 0, bands: new Array(32).fill(0) };
    }
    paintBoombox(lv);
  }

  /* ── video deck (muted visualizer / optional clips) ── */
  const video = $('#stationVideo');
  const vizCanvas = $('#vizCanvas');
  let vctx, vList = (C.videos || []).slice(), vIndex = 0, vWant = false;

  function startVideoDeck() {
    if (!vizCanvas) return;
    if (!vctx) vctx = vizCanvas.getContext('2d');
    sizeCanvas();
  }
  function sizeCanvas() {
    if (!vizCanvas) return;
    const r = vizCanvas.getBoundingClientRect();
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    vizCanvas.width = Math.max(320, Math.floor(r.width * dpr));
    vizCanvas.height = Math.max(180, Math.floor(r.height * dpr));
  }
  function paintVideoCanvas(lv) {
    if (!vctx || !vizCanvas || state.deck !== 1) return;
    const w = vizCanvas.width, h = vizCanvas.height;
    vctx.fillStyle = 'rgba(4,6,10,0.35)';
    vctx.fillRect(0, 0, w, h);
    const n = 48, bw = w / n;
    for (let i = 0; i < n; i++) {
      const v = lv.bands[i % lv.bands.length] || 0;
      const bh = v * h * 0.85;
      vctx.fillStyle = v > 0.78 ? '#ff2a18' : v > 0.55 ? '#ffd21f' : '#22ff6a';
      vctx.fillRect(i * bw + 1, h - bh, bw - 2, bh);
    }
  }
  function videoLabel() {
    const o = $('.vdeck-overlay');
    if (!o) return;
    if (!vList.length) o.textContent = 'DRUMWORK · VISUALIZER  ·  add clips in config.js';
    else o.textContent = 'DRUMWORK · ' + (vList[vIndex] && vList[vIndex].title || 'CLIP');
  }
  function loadVideo() {
    if (!video || !vList.length) return;
    video.src = vList[vIndex].src;
    video.muted = true;
    video.playsInline = true;
    if (vWant) video.play().catch(function () {});
    videoLabel();
  }

  /* ── data-act router ── */
  function act(name) {
    if (!name) return;
    if (name === 'play') return togglePlay();
    if (name === 'pause') return pause();
    if (name === 'stop') return pause();
    if (name === 'voldn') return bumpVol(-0.05);
    if (name === 'volup') return bumpVol(0.05);
    if (name === 'mute') return toggleMute();
    if (name === 'disp') return setDisp(state.disp + 1);
    if (name === 'reconnect') return reconnect();
    if (name === 'power') return setPower(!state.power);
    if (name === 'type') {
      typeI = (typeI + 1) % TYPES.length;
      document.documentElement.setAttribute('data-type', TYPES[typeI]);
      toast('Display type ' + TYPES[typeI].slice(-1).toUpperCase());
      return;
    }
    if (name.indexOf('toast:') === 0) return toast(name.slice(6));
    if (name.indexOf('goto:') === 0) {
      const el = document.getElementById(name.slice(5));
      if (el) el.scrollIntoView({ behavior: 'smooth' });
      return;
    }
    if (name.indexOf('deck:') === 0) return setDeck(parseInt(name.slice(5), 10));
    if (name === 'next' || name === 'ff' || name === 'skip') return skip(1);
    if (name === 'prev' || name === 'rew') return skip(-1);
    if (name.indexOf('preset:') === 0) {
      const d = parseInt(name.slice(7), 10);
      if (state.source === 'rotation') return skip(d < 0 ? -1 : 1);
      setPreset(state.preset + d, { force: false });
    }
  }

  function onClick(e) {
    const hit = e.target.closest('[data-act]');
    if (!hit) return;
    e.preventDefault();
    act(hit.getAttribute('data-act'));
  }

  /* volume slider drag on the boombox cap */
  function bindVolumeDrag() {
    const cap = $('#cap-volume');
    if (!cap) return;
    let dragging = false;
    const move = (clientY) => {
      const h = parseFloat(cap.getAttribute('data-h') || '96');
      const svg = $('#boombox');
      const pt = svg.createSVGPoint();
      pt.x = 0; pt.y = clientY;
      /* map via getBoundingClientRect vs viewBox */
      const box = svg.getBoundingClientRect();
      const vb = (svg.viewBox && svg.viewBox.baseVal && svg.viewBox.baseVal.height) || 660;
      const yView = (clientY - box.top) * (vb / box.height);
      const y0 = parseFloat(cap.getAttribute('data-y0') || '462');
      let val = 1 - (yView - y0) / h;
      state.vol = Math.max(0, Math.min(1, val));
      state.muted = false;
      renderVol();
    };
    const up = () => { dragging = false; window.removeEventListener('pointermove', onMove); };
    const onMove = (ev) => { if (dragging) move(ev.clientY); };
    cap.addEventListener('pointerdown', (ev) => {
      ev.preventDefault();
      ev.stopPropagation();
      dragging = true;
      move(ev.clientY);
      window.addEventListener('pointermove', onMove);
      window.addEventListener('pointerup', up, { once: true });
    });
  }

  /* ── render static sections ── */
  function buildPresets() {
    const grid = $('.pgrid');
    if (!grid) return;
    grid.innerHTML = (C.presets || []).map((p, i) =>
      '<button class="pre' + (i === 0 ? ' on' : '') + '" data-preset="' + i + '" type="button">' +
      '<small>' + p.id + '</small><b>' + p.name + '</b><span>' + p.sub + '</span></button>'
    ).join('');
    grid.addEventListener('click', (e) => {
      const b = e.target.closest('[data-preset]');
      if (b) setPreset(parseInt(b.getAttribute('data-preset'), 10), { force: true, bust: true });
    });
  }
  function buildSkins() {
    const row = $('.skins');
    if (!row) return;
    row.innerHTML = SKINS.map((s) =>
      '<button class="skin' + (s === 'chrome' ? ' on' : '') + '" data-skin="' + s + '" type="button">' + s.toUpperCase() + '</button>'
    ).join('');
    row.addEventListener('click', (e) => {
      const b = e.target.closest('[data-skin]');
      if (b) setSkin(b.getAttribute('data-skin'));
    });
  }
  function buildSchedule() {
    const ul = $('#shows');
    if (!ul) return;
    ul.innerHTML = (D.schedule || []).map((s) =>
      '<li class="' + (s.live ? 'live' : '') + '"><time>' + s.time + '</time><div><b>' + s.name + '</b><span>' + s.host +
      '</span></div><em>' + (s.live ? 'ON AIR' : s.range) + '</em></li>'
    ).join('');
  }
  function buildRecent() {
    const ol = $('#recentList');
    if (!ol) return;
    ol.innerHTML = (D.recent || []).map((s) =>
      '<li><time>' + s.time + '</time><div><b>' + s.title + '</b><span>' + s.artist + '</span></div><em>▶</em></li>'
    ).join('');
  }
  function buildGlobe() {
    const earth = $('.earth');
    if (!earth) return;
    earth.innerHTML = (D.globeDots || []).map((d) =>
      '<i style="left:' + d[0] + '%;top:' + d[1] + '%;--s:' + d[2] + 'px"></i>'
    ).join('');
    if ($('#mapNow')) $('#mapNow').textContent = String(D.exampleListeners || '—');
    if ($('#mapCountries')) $('#mapCountries').textContent = (D.exampleCountries || '—') + ' countries';
    if ($('#npLis')) $('#npLis').textContent = String(D.exampleListeners || '0');
  }
  function buildSocials() {
    const box = $('#socialLinks');
    if (!box) return;
    box.innerHTML = (C.socials || []).map((s) => {
      if (s.url) {
        return '<a href="' + s.url + '" target="_blank" rel="noopener noreferrer">' + s.label +
          (s.handle ? '<small>' + s.handle + '</small>' : '') + '</a>';
      }
      return '<a aria-disabled="true" tabindex="-1">' + s.label + '<small>handle TBD</small></a>';
    }).join('');
  }
  function updateBanner() {
    const b = $('#testBanner');
    if (!b) return;
    const show = state.source === 'stream';
    if (!show) { b.hidden = true; return; }
    const linkLabel = C.TEST_STREAM_LINK_LABEL || 'Source';
    const link = C.TEST_STREAM_LINK ? ' Listen at <a href="' + C.TEST_STREAM_LINK + '" target="_blank" rel="noopener">' + linkLabel + '</a>.' : '';
    if (b.querySelector('.msg')) {
      b.querySelector('.msg').innerHTML = (C.TEST_STREAM_CREDIT || 'Temporary test stream') + '.' + link + ' This preset is a stand-in until Drumwork Icecast is live.';
    }
    b.hidden = false;
  }
  function buildBanner() { updateBanner(); }

  function bindChrome() {
    document.addEventListener('click', onClick);
    const menu = $('#menuBtn');
    if (menu) menu.addEventListener('click', () => { const open=$('.top').classList.toggle('is-open'); menu.setAttribute('aria-expanded', open?'true':'false'); });
    $$('nav a').forEach((a) => a.addEventListener('click', () => $('.top').classList.remove('is-open')));
    $('#prevDeck') && $('#prevDeck').addEventListener('click', () => setDeck(state.deck ? 0 : 1));
    $('#nextDeck') && $('#nextDeck').addEventListener('click', () => setDeck(state.deck ? 0 : 1));
    $$('.dots i').forEach((d, i) => d.addEventListener('click', () => setDeck(i)));
    $('#dismissBanner') && $('#dismissBanner').addEventListener('click', () => { $('#testBanner').hidden = true; });

    /* video deck keys */
    $$('[data-vact]').forEach((b) => b.addEventListener('click', () => {
      const v = b.getAttribute('data-vact');
      if (v === 'play') {
        if (!vList.length) { toast('No clips yet — visualizer only'); return; }
        vWant = !vWant;
        if (vWant) { if (!video.src) loadVideo(); else video.play().catch(function () {}); }
        else video.pause();
      } else if (v === 'prev' && vList.length) { vIndex = (vIndex - 1 + vList.length) % vList.length; loadVideo(); }
      else if (v === 'next' && vList.length) { vIndex = (vIndex + 1) % vList.length; loadVideo(); }
      else if (v === 'mute') { if (video) video.muted = !video.muted; toast(video && !video.muted ? 'Video unmuted (radio still plays)' : 'Video muted'); }
      else toast('Video deck: clips can be added later in config.js');
    }));

    audio.addEventListener('playing', () => { renderPlayUI(); setStatus(''); });
    audio.addEventListener('pause', () => { renderPlayUI(); });
    audio.addEventListener('waiting', () => { if (state.wantPlay) setStatus('Buffering…'); });
    audio.addEventListener('error', () => {
      const list = urlsFor(state.preset);
      if (state.srcIndex < list.length - 1) {
        state.srcIndex += 1;
        setStatus('Trying a backup mount…');
        loadSrc(false);
        if (state.wantPlay) play();
      } else {
        state.wantPlay = false;
        renderPlayUI();
        setStatus('Stream error. Tap Reconnect.', true);
      }
    });

    audio.addEventListener('ended', () => {
      if (state.source === 'rotation' && state.wantPlay) skip(1);
    });
    if (navigator.mediaSession) {
      try {
        navigator.mediaSession.setActionHandler('play', play);
        navigator.mediaSession.setActionHandler('pause', pause);
        navigator.mediaSession.setActionHandler('stop', pause);
        navigator.mediaSession.setActionHandler('nexttrack', () => skip(1));
        navigator.mediaSession.setActionHandler('previoustrack', () => skip(-1));
      } catch (e) {}
    }
    initYouTube();

    /* sticky mini player after the hero scrolls away */
    const hero = $('.hero');
    if ('IntersectionObserver' in window && hero) {
      const io = new IntersectionObserver((ents) => {
        document.body.classList.toggle('is-mini', ents[0] && !ents[0].isIntersecting);
      }, { threshold: 0.15 });
      io.observe(hero);
    } else {
      window.addEventListener('scroll', () => {
        document.body.classList.toggle('is-mini', window.scrollY > 600);
      }, { passive: true });
    }

    window.addEventListener('resize', sizeCanvas);
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'visible' && state.wantPlay && audio.paused) play();
      if (ctx && ctx.state === 'suspended' && state.wantPlay) resumeCtx();
    });
  }

  function init() {
    try {
      const v = parseFloat(localStorage.getItem('dw-vol'));
      if (!isNaN(v)) state.vol = Math.max(0, Math.min(1, v));
      const sk = localStorage.getItem('dw-skin');
      if (sk && SKINS.indexOf(sk) >= 0) state.skin = sk;
    } catch (e) {}

    audio.setAttribute('playsinline', '');
    audio.setAttribute('webkit-playsinline', '');
    audio.preload = 'none';

    const def = C.DEFAULT_SOURCE || 'rotation';
    const pi = (C.presets || []).findIndex((x) => (x.source || def) === def);
    state.preset = pi >= 0 ? pi : 0;
    state.source = isRotation(state.preset) ? 'rotation' : 'stream';
    if (state.source === 'rotation') shuffleBag();

    buildBanner();
    buildPresets();
    buildSkins();
    buildSchedule();
    buildRecent();
    buildGlobe();
    buildSocials();
    const ytA = $('#ytLink');
    if (ytA && C.youtube && C.youtube.url) ytA.href = C.youtube.url;
    videoLabel();
    startVideoDeck();
    bindChrome();
    bindVolumeDrag();
    setSkin(state.skin);
    setDisp(0);
    setNeedle(state.preset);
    renderVol();
    loadSrc(false);
    pollNowPlaying();
    setInterval(pollNowPlaying, 20000);
    raf = requestAnimationFrame(tick);
  }

  function initYouTube() {
    const box = $('#ytplayer');
    const list = C.youtube && C.youtube.uploadsPlaylistId;
    if (!box || !list) return;
    function boot() {
      if (!window.YT || !YT.Player || yt) return;
      yt = new YT.Player('ytplayer', {
        host: 'https://www.youtube-nocookie.com',
        playerVars: {
          listType: 'playlist',
          list: list,
          rel: 0,
          modestbranding: 1,
          playsinline: 1,
          origin: location.origin
        },
        events: {
          onStateChange: function (e) {
            if (!window.YT) return;
            if (e.data === YT.PlayerState.PLAYING) {
              if (!audio.paused || state.wantPlay) {
                state.heldForVideo = state.heldForVideo || state.wantPlay || !audio.paused;
                try { audio.pause(); } catch (err) {}
                renderPlayUI();
              }
            } else if (e.data === YT.PlayerState.PAUSED || e.data === YT.PlayerState.ENDED) {
              if (state.heldForVideo) {
                state.heldForVideo = false;
                state.wantPlay = true;
                play();
              }
            }
          }
        }
      });
    }
    if (window.YT && YT.Player) boot();
    else {
      const prev = window.onYouTubeIframeAPIReady;
      window.onYouTubeIframeAPIReady = function () { if (prev) prev(); boot(); };
      if (!document.querySelector('script[src*="youtube.com/iframe_api"]')) {
        const sc = document.createElement('script');
        sc.src = 'https://www.youtube.com/iframe_api';
        sc.async = true;
        document.head.appendChild(sc);
      }
    }
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
