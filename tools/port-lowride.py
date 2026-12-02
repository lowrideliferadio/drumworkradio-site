#!/usr/bin/env python3
"""Port the Lowride control-room FRONT END logic into the Drumwork stream page.

Source: the public front-end files served by stream.lowrideliferadio.com (same code as the owner's
lowride-control-room repo, site/ folder), saved on the box in /workspace/port-src/live/.
Only browser code is ported. No server code, no secrets, no private hosts/IPs.

What it does
  1. Copies app.js, schedule-edit.js, onair.js, sonia.js, videos.js, boss-super.js, boss-room.js into
     stream/lr/ with Drum Work rebranding + small, listed patches (demo behind the bridge, SIM labels,
     hash names, no Lowride assets). The control room is NOT re-implemented: it is Lowride's own code.
  2. Builds stream/index.html from the Lowride index.html body (header, menu, every page, login card),
     rebranded; head, scripts and the DEMO note are Drum Work's.
  3. Fails loudly if a patch target is missing or if anything that looks like a secret/IP/private host
     ends up in the output.
Re-run after the Lowride front end changes:  python3 tools/port-lowride.py
"""
import re, sys, pathlib
SRC = pathlib.Path('/workspace/port-src/live')
ROOT = pathlib.Path(__file__).resolve().parent.parent
OUT = ROOT / 'stream' / 'lr'
IDX = ROOT / 'stream' / 'index.html'

NAMES = [  # brand words (regex, replacement) — applied to JS strings and HTML text
    (r'Lowride Life Radio', 'Drum Work Radio'), (r'lowrideliferadio\.com', 'the public site'),
    (r'\bMIMI AI HOST\b', 'AI HOST'), (r'TOSS TO MIMI', 'TOSS TO HOST'), (r'Co-host Mimi', 'Co-host'),
    (r"\bMimi's Show\b", "Host Show"), (r"MIMI'S SHOW", 'HOST SHOW'), (r'Start Mimi\'s Show', 'Start host show'),
    (r'\bMimi\b', 'Host One'), (r'\bMIMI\b', 'HOST ONE'), (r'\bLola\b', 'Host Two'), (r'\bLOLA\b', 'HOST TWO'),
    (r'\bThug Mix\b', 'Late Night Loops'), (r'\bThug mix\b', 'Late night loops'), (r'\bTHUG MIX\b', 'LATE NIGHT LOOPS'), (r'\bthug mix\b', 'late night loops'),
    (r'Austin weather', 'Local weather'), (r'Austin news', 'Local news'), (r'\bSpurs \+ picks\b', 'Sports + picks'), (r'\bSpurs\b', 'Sports'), (r'\bNBA\b', 'Scores'),
    (r'ET Broadcaster Mac app', 'Mac studio app'), (r' or ask \w+ to finish the server step', ' (see SERVER-PACKAGE.md: live relay)'),
    (r'car decks', 'video deck'), (r'ET Broadcaster', 'Station control'), (r'LOWRIDE LIFE RADIO', 'DRUM WORK RADIO'), (r'ET-9000 STUDIO REMOTE', 'STUDIO REMOTE'), (r'LOWRIDE LIFE', 'DRUM WORK'), (r'etb\.siteUrl', 'dw.siteUrl'), (r'etb\.up:', 'dw.up:'), (r'ET Blue', 'Default blue'), (r'history of lowrider hydraulics', 'history of the drum machine'), (r'E\.T\.TATTOO', 'DRUM WORK RADIO'),
]
def brand(s):
    for a, b in NAMES: s = re.sub(a, b, s)
    return s

def patch(s, pairs, name):
    for a, b in pairs:
        if a not in s: sys.exit(f'[{name}] patch target not found: {a[:80]!r}')
        s = s.replace(a, b)
    return s

HEAD = "/* Ported from the Lowride Life Radio control room front end (owner's code) for Drum Work Radio by tools/port-lowride.py.\n   API calls go through stream/lr/bridge.js: real station API when stream/config.js has API_BASE, otherwise the labeled DEMO (lr/demo-core.js + lr/mock.js). */\n"

def cut(s, a, b=''):
    if a not in s: sys.exit('patch target not found: ' + a[:80])
    return s.replace(a, b)

JS = {
 'app.js': [
   ("const P = new URLSearchParams(location.search); const DEMO = P.has('demo');",
    "const P = new URLSearchParams(location.search); const DEMO = false; /* Drum Work: the demo runs behind lr/bridge.js, so every control makes the same /api calls it would make on the real station */"),
   ("  if (DEMO) return demo(path, opt);\n", ""),
   ("function connectWS() { if (DEMO) return; const ws = new WebSocket(location.origin.replace('http', 'ws') + '/ws');", "function connectWS() { const ws = window.DW_LR.socket('/ws');"),
   ("$('#onairTxt').textContent = mode === 'off' ? 'OFF AIR' : 'ON AIR';", "$('#onairTxt').textContent = mode === 'off' ? 'OFF AIR' : (window.DW_LR.demo ? 'SIM AIR' : 'ON AIR');"),
   ("live ? 'LIVE · DJ E.T.' : 'AUTODJ'", "live ? 'LIVE · DJ' : (window.DW_LR.demo ? 'AUTODJ · DEMO' : 'AUTODJ')"),
   ("libLbl.textContent = mode === 'off' ? 'OFF AIR' : 'ON AIR';", "libLbl.textContent = mode === 'off' ? 'OFF AIR' : (window.DW_LR.demo ? 'SIM AIR' : 'ON AIR');"),
   ("${r.art || '/api/art/' + r.id}", "${r.art || window.DW_LR.art(r.id)}"),
   ("function loadWidgets() { const o = location.origin;", "function loadWidgets() { const o = location.origin + location.pathname.replace(/\\/[^/]*$/, '');"),
   ('href="/listen.m3u"', 'href="listen.m3u"'), ('href="/listen.pls"', 'href="listen.pls"'),
   ('sign in at <a href="/studio/">/studio</a>', 'sign in at <a href="studio/">/studio</a>'),
   ("if (DEMO) document.body.classList.add('demo');", "if (window.DW_LR.demo) document.body.classList.add('demo');"),
 ],
 'schedule-edit.js': [('placeholder="DJ E.T. · AutoDJ · Guest"', 'placeholder="Host name · AutoDJ · Guest"')],
 'onair.js': [
   ("indexedDB.open('lowride-onair', 1)", "indexedDB.open('drumwork-onair', 1)"),
   ("const ws = new WebSocket(location.origin.replace(/^http/, 'ws') + '/ws/live-source?mime=' + encodeURIComponent(mime));",
    "const ws = window.DW_LR.socket('/ws/live-source?mime=' + encodeURIComponent(mime));"),
   ("if (!confirm('GO LIVE from this browser? AutoDJ steps aside and listeners hear your mic, drops and music bed.')) return;",
    "if (!confirm(window.DW_LR.demo ? 'DEMO GO LIVE: nothing is sent anywhere. This only runs your mic, voice FX, pads and bed in this browser so you can try them. Continue?' : 'GO LIVE from this browser? AutoDJ steps aside and listeners hear your mic, drops and music bed.')) return;"),
   ("setMode('live', 'Live from this browser');", "setMode('live', window.DW_LR.demo ? 'SIM LIVE — nothing is broadcasting' : 'Live from this browser');"),
   ("toast('You are LIVE');", "toast(window.DW_LR.demo ? 'SIM LIVE (demo) — nothing is sent' : 'You are LIVE');"),
   ("`Live from this browser · ${(L.bytes / 1024 / 1024).toFixed(1)} MB sent`", "(window.DW_LR.demo ? `SIM LIVE · ${(L.bytes / 1024 / 1024).toFixed(1)} MB encoded locally, nothing sent` : `Live from this browser · ${(L.bytes / 1024 / 1024).toFixed(1)} MB sent`)"),
   ("st.textContent = m === 'live' ? 'ON AIR'", "st.textContent = m === 'live' ? (window.DW_LR.demo ? 'SIM LIVE' : 'ON AIR')"),
 ],
 'sonia.js': [
   ("'manager-boss-poster.jpg?v=mgr6'", "'assets/boss-face.png'"),
   ("st.textContent = ST.busy ? 'RENDERING' : on ? 'ON AIR' : 'OFF';", "st.textContent = ST.busy ? 'RENDERING' : on ? (window.DW_LR.demo ? 'SIM ON' : 'ON AIR') : 'OFF';"),
   ("put({et_voice: e.target.value}, 'E.T.\\u2019s voice saved.')", "put({et_voice: e.target.value}, 'Voice saved.')"),
 ],
 'boss-super.js': [("var DEF = 'manager-boss-poster.jpg?v=mgr6';", "var DEF = 'assets/boss-face.png';")],
 'videos.js': [],
 'boss-room.js': [("var STORAGE = 'llr-boss-view';", "var STORAGE = 'dw-boss-view';"), ("    return 'video';\n  }", "    return 'pixel';\n  }")],
}
SRCFILE = {'boss-room.js': 'assets/boss-room/boss-room.js'}

def build_js():
    for name, pairs in JS.items():
        s = (SRC / SRCFILE.get(name, name)).read_text()
        s = patch(s, pairs, name)
        if name == 'app.js':  # drop the demo-only listener drift line
            s = '\n'.join(l for l in s.split('\n') if not l.startswith('if (DEMO) setInterval'))
        s = brand(s)
        (OUT / name).write_text(HEAD + s)
        print('ported', name, len(s))

HEADTPL = """<!doctype html>
<html lang="en" data-show-ideas="off">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<meta name="robots" content="noindex,nofollow">
<title>Station Control — Drum Work Radio (DEMO · NOT CONNECTED)</title>
<meta name="theme-color" content="#0b0d12">
<link rel="icon" href="assets/favicon-32.png" sizes="32x32">
<link rel="icon" href="assets/favicon-48.png" sizes="48x48">
<link rel="apple-touch-icon" href="assets/apple-touch-icon.png">
<script>try{var u=localStorage.getItem("ui.size");if(u==="compact"||(!u&&innerWidth>900&&innerWidth<1900&&/Macintosh|Windows|Linux/.test(navigator.userAgent)&&!/Mobile/.test(navigator.userAgent)))document.documentElement.classList.add("ui-compact")}catch(e){}</script>
<link rel="stylesheet" href="css/lrl-core.css?v=lrl3">
%(bx)s
<link rel="stylesheet" href="css/dw-skin.css?v=lrl3">
<script src="js/theme.js" data-theme-url="../theme.json"></script>
</head>
"""
SCRIPTS = ['config.js', 'lr/demo-core.js', 'lr/mock.js', 'lr/bridge.js', 'lr/app.js', 'lr/onair.js', 'lr/schedule-edit.js', 'lr/videos.js', 'lr/boss-room.js', 'lr/sonia.js', 'lr/boss-super.js', 'lr/identity.js']

def build_html():
    html = (SRC / 'index.html').read_text()
    bx = re.search(r'<style id="bx-css">.*?</style>', html, re.S).group(0)
    body = html[html.index('<body'):html.index('<script src="demo.js')]
    body = re.sub(r'<body[^>]*>', '<body class="theme-et">', body, 1)
    body = re.sub(r'<img src="assets/logo-512.png"[^>]*><img class="eyes"[^>]*>', '<img src="assets/kndrx-logo-white.png" alt="Drum Work Radio">', body)
    body = cut(body, 'assets/knob.png', 'assets/lrl/knob.png')
    body = cut(body, '<main class="plate dark">', '<main class="plate dark">\n<div class="demo-note" data-lr-demo role="note"><b>DEMO · SIMULATED STATION</b> — not connected to any server. Nothing is broadcast, no audio goes out, listeners and tracks are samples. Every control works on a practice copy kept in this browser. Real station: set <code>API_BASE</code> in <code>stream/config.js</code>.</div>')
    body = cut(body, '<div class="ph"><h1>ON AIR STUDIO</h1>', '<div class="ph"><h1>ON AIR STUDIO</h1><span class="simtag" data-lr-demo>DEMO · SIMULATED</span>')
    body = re.sub(r'<label[^>]*>\s*E\.T\. VOICE.*?</label>', '', body, flags=re.S)
    body = body.replace('or all three', 'or both')
    # Drum Work has no Boss video: default to the Pixel Room, keep the toggle markup but drop Lowride media
    body = re.sub(r'<video class="mgr-avatar-video".*?</video>', '<video class="mgr-avatar-video" id="mgrAvatarVideo" muted playsinline hidden></video>', body, flags=re.S)
    body = body.replace('src="manager-boss-poster.jpg?v=mgr6"', 'src="assets/boss-face.png"')
    body = cut(body, '<button type="button" class="mgr-view-btn" data-view="video" aria-pressed="true">Video</button>', '<button type="button" class="mgr-view-btn" data-view="video" aria-pressed="false">Portrait</button>')
    body = cut(body, 'data-view="pixel" aria-pressed="false">Pixel Room', 'data-view="pixel" aria-pressed="true">Pixel Room')
    body = cut(body, 'id="mgrAvatar" data-state="idle" data-view="video"', 'id="mgrAvatar" data-state="idle" data-view="pixel"')
    body = body.replace('href="https://lowrideliferadio.com/#video"', 'href="../#video"')
    body = brand(body).replace('E.T.', '').replace('HOST ONE · HOST TWO · ', 'HOST ONE · HOST TWO').replace('Host Two and/or  on shift', 'Host Two on shift')
    scripts = '\n'.join('<script src="%s?v=lrl3"></script>' % x if x != 'config.js' else '<script src="config.js"></script>' for x in SCRIPTS)
    out = HEADTPL % {'bx': bx} + body.rstrip() + '\n' + scripts + '\n</body></html>\n'
    IDX.write_text(out); print('built index.html', len(out))


# ---------- /stream/studio/ : the Lowride phone "studio remote" console ----------
SRC_STUDIO = pathlib.Path('/workspace/port-src/studio')
OUT_STUDIO = ROOT / 'stream' / 'studio'
SJS = {
 'remote.js': [
   ("|| 'https://lowrideliferadio.com';", "|| new URL(((window.DW_STATION || {}).IDENTITY || {}).PUBLIC_SITE || '../', new URL('../', location.href)).href; /* Drum Work: this station's public site */"),
   ("const ws = new WebSocket(location.origin.replace(/^http/, 'ws') + '/ws/admin');", "const ws = window.DW_LR.socket('/ws/admin');"),
   ("seg(lv, scroll('E.T.TATTOO STUDIO · SECURE ACCESS', 20, t)", "seg(lv, scroll((window.DW_NAME || 'DRUM WORK RADIO').toUpperCase() + ' STUDIO · SECURE ACCESS', 20, t)"),
   ("lv.label('LOWRIDE LIFE RADIO', 16, 100", "lv.label((window.DW_NAME || 'DRUM WORK RADIO').toUpperCase(), 16, 100"),
   ("n.title || 'LOWRIDE LIFE RADIO'", "n.title || (window.DW_NAME || 'DRUM WORK RADIO')"),
   ("'ON AIR from the Mac' : 'Off'", "(window.DW_LR.demo ? 'SIM LIVE from the demo Mac: nothing is sent' : 'ON AIR from the Mac') : 'Off'"),
   ("${live.on ? 'LIVE' : 'READY'}", "${live.on ? (window.DW_LR.demo ? 'SIM LIVE' : 'LIVE') : 'READY'}"),
   ("toast(r.ok ? 'Done on the Mac' :", "toast(r.ok ? (window.DW_LR.demo ? 'Done (simulated Mac, demo)' : 'Done on the Mac') :"),
   ("url(/api/art/${t.id})", "url(${window.DW_LR.art(t.id)})"),
   ("url(/media/videos/${v.poster})", "url(${window.DW_LR.remote('/media/videos/' + v.poster)})"),
   ("<i style=\"background-image:url('${SITE_URL.replace(/\\/$/, '')}/assets/bg/thumbs/${k}.webp')\"></i>", "<i></i>"),
   ("SITE_URL.replace(/\\/$/, '') + '/assets/brand/llr-full.webp'", "new URL('assets/kndrx-logo-white.png', new URL('../', location.href)).href"),
   ("SITE_URL.replace(/\\/$/, '') + '/assets/icon-512.png?v=20261129'", "new URL('assets/kndrx-logo-white.png', new URL('../', location.href)).href"),
   ("SITE_URL.replace(/\\/$/, '') + '/assets/mini-logo.png?v=20261128b'", "new URL('assets/kndrx-pixel-mini.png', new URL('../', location.href)).href"),
   ("Using the original LOWRIDE LIFE logo + blue car.", "Using the original Drum Work logo."),
   ("Using the original LOWRIDE LIFE skull on the lock screen and the mini player.", "Using the original Drum Work logo on the lock screen and the mini player."),
   ("toast('Published — the homepage updates instantly')", "toast(window.DW_LR.demo ? 'DEMO: saved in this browser only, nothing was published' : 'Published — the homepage updates instantly')"),
   ("k.replace('-', ' ')", "k.replace('lowrider', 'ember').replace('-', ' ')"),
 ],
}
def patch_studio_uploads(path):
    """Mirror dashboard upload resilience (502/503/504 + dropped connections retryable; a failed poll never fails a file)."""
    s = path.read_text()
    old = """  // resumable uploads: 4 MB chunks, fsync'd server side; on a drop we ask the server for its offset and continue
  const CHUNK = 4 * 1048576;
  async function uploadFile(file, kind) {
    const key = `etb.up:${file.name}:${file.size}:${file.lastModified}`, list = kind === 'video' ? $('#vuploads') : $('#uploads');"""
    # after brand() the key is dw.up:
    old = old.replace('etb.up:', 'dw.up:')
    if old not in s:
        # maybe brand didn't change it if we run before brand... we write HEAD+r after brand, so dw.up
        sys.exit('[studio/remote.js] upload block not found for retry patch')
    ins = """  /* upload-resilience (2026-12-01, mirrored from the dashboard app.js?v=up2): 502/503/504 and dropped connections are transient. */
  const UP_TRANSIENT = new Set([502, 503, 504]);
  const upSleep = ms => new Promise(r => setTimeout(r, ms));
  async function upApi(path, opt = {}, tries = 40, onWait) {
    for (let i = 0; ; i++) {
      let r = null;
      try {
        const o = {method: opt.method || 'GET', credentials: 'same-origin', headers: {'X-ETB': '1', ...(opt.headers || {})}};
        if (opt.json !== undefined) { o.body = JSON.stringify(opt.json); o.headers['Content-Type'] = 'application/json'; }
        else if (opt.body !== undefined) o.body = opt.body;
        r = await fetch(path, o);
      } catch (e) { r = null; }
      if (r && r.ok) return r.headers.get('content-type')?.includes('json') ? r.json() : r.text();
      if (r && r.status === 401) { showLogin(); throw new Error('signed out'); }
      if (r && !UP_TRANSIENT.has(r.status)) {
        const t = r.headers.get('content-type')?.includes('json') ? await r.json() : await r.text();
        const err = new Error((t && t.detail) || t || ('HTTP ' + r.status)); err.status = r.status; throw err;
      }
      if (i >= tries) { const err = new Error('server not answering'); err.transient = true; throw err; }
      if (onWait) onWait(i + 1);
      await upSleep(Math.min(30000, 1000 * 2 ** Math.min(i, 5)) * (0.75 + Math.random() * 0.5));
    }
  }
""" + old
    s = s.replace(old, ins, 1)
    a = "    try { m = saved ? await api('/api/uploads/' + saved) : null; } catch (e) { m = null; }\n    if (!m || m.status !== 'receiving') m = await api('/api/uploads', {method: 'POST', json: {name: file.name, size: file.size, type: $('#upType').value, category: $('#upCat').value || null}});\n    localStorage.setItem(key, m.id); let tries = 0;\n    while (m.offset < m.size) {\n      try { const end = Math.min(m.size, m.offset + CHUNK);\n        m = await api('/api/uploads/' + m.id, {method: 'PATCH', headers: {'Upload-Offset': String(m.offset), 'Content-Type': 'application/offset+octet-stream'}, body: file.slice(m.offset, end)});\n        tries = 0; bar.style.width = (m.offset / m.size * 100) + '%'; stl.textContent = `${fmtB(m.offset)} / ${fmtB(m.size)}`;\n      } catch (e) { tries++; stl.textContent = `connection dropped — resuming (${tries})…`; await new Promise(r => setTimeout(r, Math.min(15000, 1000 * 2 ** tries)));\n        try { m = await api('/api/uploads/' + m.id); } catch (_) {} if (tries > 12) { stl.textContent = 'paused — reopen this page to resume'; return; } }\n    }\n    stl.textContent = 'checking audio (decode, loudness, BPM, duplicates)…';\n    for (let i = 0; i < 600 && m.status === 'processing'; i++) { await new Promise(r => setTimeout(r, 1000)); m = await api('/api/uploads/' + m.id); }\n    localStorage.removeItem(key);\n    if (m.status === 'done') { row.classList.add('ok'); stl.textContent = `✓ in the library · ${m.track.lufs != null ? m.track.lufs.toFixed(1) + ' LUFS' : ''}${m.track.bpm ? ' · ' + Math.round(m.track.bpm) + ' BPM' : ''}${m.track.has_art ? ' · artwork' : ''}`; loadLib(); }\n    else { row.classList.add('bad'); stl.textContent = '✕ rejected: ' + (m.reason || m.status); }"
    b = """    const wait = n => { stl.textContent = `Server busy — retrying (${n})…`; };
    try { m = saved ? await upApi('/api/uploads/' + saved, {}, 8, wait) : null; } catch (e) { if (String(e.message) === 'signed out') throw e; m = null; }
    if (!m || (m.status !== 'receiving' && m.status !== 'processing' && m.status !== 'queued')) m = await upApi('/api/uploads', {method: 'POST', json: {name: file.name, size: file.size, type: $('#upType').value, category: $('#upCat').value || null}}, 40, wait);
    localStorage.setItem(key, m.id); let tries = 0;
    while (m.status === 'receiving' && m.offset < m.size) {
      try { const end = Math.min(m.size, m.offset + CHUNK);
        m = await upApi('/api/uploads/' + m.id, {method: 'PATCH', headers: {'Upload-Offset': String(m.offset), 'Content-Type': 'application/offset+octet-stream'}, body: file.slice(m.offset, end)}, 1);
        tries = 0; bar.style.width = (m.offset / m.size * 100) + '%'; stl.textContent = `${fmtB(m.offset)} / ${fmtB(m.size)}`;
      } catch (e) { if (String(e.message) === 'signed out') throw e; tries++; stl.textContent = `Server busy or connection dropped — resuming (${tries})…`; await upSleep(Math.min(30000, 1000 * 2 ** Math.min(tries, 5)) * (0.75 + Math.random() * 0.5));
        try { m = await upApi('/api/uploads/' + m.id, {}, 3); } catch (_) { if (String(_.message) === 'signed out') throw _; } if (tries > 40) { stl.textContent = 'paused — reopen this page to resume'; return; } }
    }
    stl.textContent = 'checking audio (decode, loudness, BPM, duplicates)…';
    const t0 = Date.now(); let notFound = 0;
    while (m.status === 'processing' || m.status === 'queued' || m.status === 'receiving') {
      if (Date.now() - t0 > 3 * 3600 * 1000) { row.classList.add('ok'); stl.textContent = '⏳ queued on server — it will appear in the Library by itself'; return; }
      await upSleep(Date.now() - t0 > 5 * 60 * 1000 ? 10000 : 800);
      try { m = await upApi('/api/uploads/' + m.id, {}, 6); notFound = 0; }
      catch (e) { if (String(e.message) === 'signed out') throw e; if (e.status === 404 && ++notFound >= 5) throw new Error('upload not found on server'); }
    }
    localStorage.removeItem(key);
    if (m.status === 'rejected' && /^duplicate/i.test(m.reason || '')) { row.classList.add('ok'); stl.textContent = '✓ already in the library — ' + (m.reason || '').slice(0, 90); loadLib(); }
    else if (m.status === 'done') { row.classList.add('ok'); stl.textContent = `✓ in the library · ${m.track.lufs != null ? m.track.lufs.toFixed(1) + ' LUFS' : ''}${m.track.bpm ? ' · ' + Math.round(m.track.bpm) + ' BPM' : ''}${m.track.has_art ? ' · artwork' : ''}`; loadLib(); }
    else { row.classList.add('bad'); stl.textContent = '✕ rejected: ' + (m.reason || m.status); }"""
    if a not in s:
        sys.exit('[studio/remote.js] upload loop not found for retry patch')
    s = s.replace(a, b, 1)
    path.write_text(s)
    print('studio upload retry patched')

def build_studio():
    for sub in ('js', 'css', 'assets'): (OUT_STUDIO / sub).mkdir(parents=True, exist_ok=True)
    import shutil
    for f in ('Orbitron.woff2', 'Rajdhani-SemiBold.woff2', 'Rajdhani-Bold.woff2'): shutil.copyfile(SRC_STUDIO / 'assets' / f, OUT_STUDIO / 'assets' / f)
    (OUT_STUDIO / 'css' / 'remote.css').write_text(brand((SRC_STUDIO / 'css' / 'remote.css').read_text()))
    (OUT_STUDIO / 'js' / 'vfd.js').write_text(HEAD + brand((SRC_STUDIO / 'js' / 'vfd.js').read_text()))
    r = brand(patch((SRC_STUDIO / 'js' / 'remote.js').read_text(), SJS['remote.js'], 'studio/remote.js'))
    (OUT_STUDIO / 'js' / 'remote.js').write_text(HEAD + r)
    patch_studio_uploads(OUT_STUDIO / 'js' / 'remote.js')
    h = (SRC_STUDIO / 'index.html').read_text()
    h = cut(h, '<title>Studio · Lowride Life Radio</title>', '<title>Studio · Drum Work Radio (DEMO · NOT CONNECTED)</title>')
    h = cut(h, '<link rel="icon" href="assets/favicon-32.png"><link rel="apple-touch-icon" href="assets/apple-touch-icon.png">', '<link rel="icon" href="../assets/favicon-32.png"><link rel="apple-touch-icon" href="../assets/apple-touch-icon.png">')
    h = cut(h, '<link rel="stylesheet" href="css/remote.css?v=20261130-editor1">', '<link rel="stylesheet" href="css/remote.css?v=std2"><link rel="stylesheet" href="css/dw-studio.css?v=std2">\n<script src="../js/theme.js" data-theme-url="../../theme.json"></script>')
    h = cut(h, '<body>', '<body>\n<div class="demo-note" data-lr-demo role="note"><b>DEMO · SIMULATED STUDIO</b> — not connected to any server. Nothing is broadcast; the Mac studio app, decks and GO LIVE are simulated; listeners and tracks are samples. Real station: set API_BASE in stream/config.js.</div>')
    h = cut(h, '<img src="assets/logo-96.webp" alt="" width="40" height="40">', '<img src="../assets/kndrx-logo-white.png" alt="Drum Work Radio">')
    h = cut(h, '<script src="js/vfd.js"></script><script src="js/remote.js?v=20261130-poll1"></script>',
      '<script src="../config.js"></script><script src="../lr/demo-core.js?v=lrl3"></script><script src="../lr/mock.js?v=lrl3"></script><script src="../lr/bridge.js?v=lrl3"></script>\n<script src="js/identity.js?v=std2"></script><script src="js/vfd.js?v=std2"></script><script src="js/remote.js?v=std2"></script>')
    h = brand(h).replace('E.T.', '')
    (OUT_STUDIO / 'index.html').write_text(h)
    print('built studio', len(h))

def build_css():
    src = (SRC / 'style.css').read_text()
    if src.startswith('/*'):
        src = src[src.find('*/')+2:].lstrip()
    head = ('/* Drum Work stream page: Lowride control-room skin (public front-end stylesheet).\n'
            '   Asset paths point at stream/assets/lrl/. No station logos or mascot art are included.\n'
            '   Visual default is this skin; theme.json may recolor --accent / --accent2 only. */\n')
    (ROOT / 'stream' / 'css' / 'lrl-core.css').write_text(head + src.replace('url(assets/', 'url(../assets/lrl/'))
    print('lrl-core.css', len(src))

def scan():
    bad = re.compile(r'\b(?:\d{1,3}\.){3}\d{1,3}\b|lowrideliferadio\.com|api[_-]?key\s*[:=]|password\s*[:=]\s*["\'][^"\']+|BEGIN [A-Z ]*PRIVATE KEY|gsk_|AIza|sk-[A-Za-z0-9]{20}|E\.T\.TATTOO|\bMimi\b|\bLola\b')
    for p in list(OUT.glob('*.js')) + [IDX, OUT_STUDIO / 'index.html'] + list((OUT_STUDIO / 'js').glob('*.js')):
        for n, line in enumerate(p.read_text().splitlines(), 1):
            m = bad.search(line)
            if m and not re.search(r'\b(?:0|1|2)\.\d+\.\d+\.\d+\b', m.group(0)):
                sys.exit(f'SCAN FAIL {p.name}:{n}: {m.group(0)}')
    print('scan ok')

if __name__ == '__main__':
    OUT.mkdir(parents=True, exist_ok=True)
    build_js(); build_html(); build_css(); build_studio(); scan()
