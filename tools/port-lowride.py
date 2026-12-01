#!/usr/bin/env python3
"""Port the Lowride control-room FRONT END logic into the Drumwork stream page.

Source: the public front-end files served by stream.lowrideliferadio.com (same code as the owner's
lowride-control-room repo, site/ folder), saved on the box in /workspace/port-src/live/.
Only browser code is ported. No server code, no secrets, no private hosts/IPs.

What it does
  1. Copies onair.js, sonia.js, videos.js, boss-super.js, boss-room.js into stream/lr/ with
     Drum Work rebranding + small, listed patches (hash names, demo-safe GO LIVE, no Lowride assets).
  2. Pulls the matching HTML sections out of the Lowride index.html, rebrands them, and injects them
     into stream/index.html between <!-- LR:name --> ... <!-- /LR:name --> markers.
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
    (r'car decks', 'video deck'),
]
def brand(s):
    for a, b in NAMES: s = re.sub(a, b, s)
    return s

def patch(s, pairs, name):
    for a, b in pairs:
        if a not in s: sys.exit(f'[{name}] patch target not found: {a[:80]!r}')
        s = s.replace(a, b)
    return s

HEAD = '/* Ported from the Lowride Life Radio control room front end (owner\'s code) for Drum Work Radio by tools/port-lowride.py.\n   API calls go through stream/lr/bridge.js: real station API when stream/config.js has API_BASE, otherwise the labeled DEMO mock (stream/lr/mock.js). */\n'

JS = {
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
   ("""    if ($('#evPaneEvents')) $('#evPaneEvents').hidden = t !== 'events';
    if ($('#evPaneGroup')) $('#evPaneGroup').hidden = t !== 'group';
    if ($('#evPaneManager')) $('#evPaneManager').hidden = t !== 'manager';""", "    /* Drum Work: panes live in their own tabs (CREW, BOSS); nothing to hide here. */"),
   ("location.hash === '#events' && GTAB === 'group'", "location.hash === '#group'"),
   ("GTAB === 'group' && location.hash === '#events'", "location.hash === '#group'"),
   ("if (location.hash !== '#events') location.hash = 'events';\n    document.body", "if (location.hash !== '#manager') location.hash = 'manager';\n    document.body"),
   ("if (location.hash !== '#events') location.hash = 'events';\n    showEvTab", "if (location.hash !== '#manager') location.hash = 'manager';\n    showEvTab"),
   ("  $$('[data-evtab]').forEach(b => b.onclick = () => showEvTab(b.dataset.evtab));", "  window.snShowEvTab = showEvTab;\n  $$('[data-evtab]').forEach(b => b.onclick = () => showEvTab(b.dataset.evtab));"),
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
        s = brand(s)
        (OUT / name).write_text(HEAD + s)
        print('ported', name, len(s))

def section(html, sid):
    m = re.search(r'<section[^>]*id="%s"[^>]*>' % sid, html)
    a = m.end(); b = html.find('</section>', a)
    return html[a:b]

def build_html():
    html = (SRC / 'index.html').read_text()
    on = section(html, 'p-onair')
    on = patch(on, [
        ('<div class="ph"><h1>ON AIR STUDIO</h1>', '<div class="ph"><h1>ON AIR STUDIO</h1><span class="simtag" data-lr-demo>DEMO · SIMULATED</span>'),
    ], 'p-onair')
    on = re.sub(r'<label[^>]*>\s*E\.T\. VOICE.*?</label>', '', on, flags=re.S)
    on = on.replace('E.T. VOICE', '').replace('or all three', 'or both')
    ev = section(html, 'p-events')
    mgr = ev[ev.find('<div id="evPaneManager"'):ev.find('<div id="evPaneGroup"')]
    grp = ev[ev.find('<div id="evPaneGroup"'):]
    grp = grp[:grp.rfind('</div>')]  # drop the section's own closing wrapper
    mgr = mgr.replace('<div id="evPaneManager" hidden>', '<div id="evPaneManager">')
    grp = grp.replace('<div id="evPaneGroup" hidden>', '<div id="evPaneGroup">')
    # Drum Work has no Boss video: default to the Pixel Room, keep the toggle markup but drop Lowride media
    mgr = re.sub(r'<video class="mgr-avatar-video".*?</video>', '<video class="mgr-avatar-video" id="mgrAvatarVideo" muted playsinline hidden></video>', mgr, flags=re.S)
    mgr = mgr.replace('src="manager-boss-poster.jpg?v=mgr6"', 'src="assets/boss-face.png"')
    mgr = mgr.replace('<button type="button" class="mgr-view-btn" data-view="video" aria-pressed="true">Video</button>', '<button type="button" class="mgr-view-btn" data-view="video" aria-pressed="false">Portrait</button>')
    mgr = mgr.replace('data-view="pixel" aria-pressed="false">Pixel Room', 'data-view="pixel" aria-pressed="true">Pixel Room')
    mgr = mgr.replace('id="mgrAvatar" data-state="idle" data-view="video"', 'id="mgrAvatar" data-state="idle" data-view="pixel"')
    grp = grp.replace('HOST ONE · HOST TWO · E.T.', 'HOST ONE · HOST TWO')
    vid = section(html, 'p-videos').replace('href="https://lowrideliferadio.com/#video"', 'href="../#video"')
    parts = {
        'studio': '<div class="lr" id="p-onair">' + on + '</div>',
        'manager': '<div class="lr lr-mgr" id="p-mgr">' + mgr + '</div>',
        'crew': '<div class="lr" id="p-events"><div class="ph"><h1>GROUP CHAT</h1><span class="simtag" data-lr-demo>DEMO · SIMULATED</span></div>' + grp + '</div>',
        'videos': '<div class="lr" id="p-videos">' + vid + '</div>',
    }
    idx = IDX.read_text()
    for k, v in parts.items():
        v = brand(v).replace('E.T.', '').replace('HOST ONE · HOST TWO · ', 'HOST ONE · HOST TWO').replace('Host Two and/or  on shift', 'Host Two on shift')
        a, b = f'<!-- LR:{k} -->', f'<!-- /LR:{k} -->'
        if a not in idx: sys.exit('missing marker ' + a)
        i, j = idx.index(a) + len(a), idx.index(b)
        idx = idx[:i] + '\n' + v + '\n' + idx[j:]
    IDX.write_text(idx); print('injected', ', '.join(parts))


KEEP = re.compile(r'^(display|grid(-[a-z-]+)?|flex(-[a-z-]+)?|gap|row-gap|column-gap|align-[a-z]+|justify-[a-z]+|place-[a-z]+|order|(min-|max-)?(width|height)|margin(-[a-z]+)?|padding(-[a-z]+)?|position|top|left|right|bottom|inset|overflow(-[xy])?|white-space|text-overflow|z-index|aspect-ratio|object-fit|object-position|box-sizing|cursor|resize|word-break|overflow-wrap|text-align|vertical-align|visibility|pointer-events|line-height|scroll-behavior|-webkit-overflow-scrolling|touch-action|user-select|list-style(-[a-z]+)?|table-layout|border-collapse|transform|transform-origin)$')
CSSPFX = re.compile(r'\.(sn|oa|mgr|bx|vid|up|lib|upn|lib-q|geo|globe|maptip|mapbox|bars|bar|hist|counters|bigc|ph|cols|seg|pad|pads|meter|fx|chk)[-a-z0-9_]*\b|#(sonia|mgr|bx|oa|sn|vid|globe|mapc|libAir)[A-Za-z]*')
def css_rules(src):
    out, i, n = [], 0, len(src)
    src = re.sub(r'/\*.*?\*/', '', src, flags=re.S)
    while i < n:
        j = src.find('{', i)
        if j < 0: break
        sel = src[i:j].strip()
        if sel.startswith('@media'):
            depth, k = 1, j + 1
            while depth and k < n:
                if src[k] == '{': depth += 1
                elif src[k] == '}': depth -= 1
                k += 1
            inner = css_rules(src[j + 1:k - 1])
            if inner: out.append(sel + '{' + ''.join(inner) + '}')
            i = k; continue
        if sel.startswith('@'):
            depth, k = 1, j + 1
            while depth and k < n:
                if src[k] == '{': depth += 1
                elif src[k] == '}': depth -= 1
                k += 1
            i = k; continue
        k = src.find('}', j); body = src[j + 1:k]; i = k + 1
        sels = [x.strip() for x in sel.split(',') if CSSPFX.search(x) and not re.search(r'theme-|:root|^body|^html|\.rig\b', x.strip())]
        if not sels: continue
        props = []
        for decl in body.split(';'):
            if ':' not in decl: continue
            k2, v = decl.split(':', 1); k2 = k2.strip().lower(); v = v.strip()
            if KEEP.match(k2) and 'url(' not in v: props.append(k2 + ':' + v)
        if props: out.append(','.join('.lr ' + x for x in sels) + '{' + ';'.join(props) + '}')
    return out
def build_css():
    rules = css_rules((SRC / 'style.css').read_text())
    (ROOT / 'stream' / 'css' / 'lr-layout.css').write_text('/* GENERATED by tools/port-lowride.py from the Lowride control-room style.css: LAYOUT ONLY (sizes, grids, flex, spacing).\n   Colors, fonts, textures and shadows are dropped on purpose; the Drum Work look comes from css/lr-skin.css + theme.json. */\n' + '\n'.join(rules) + '\n')
    print('css rules', len(rules))

def scan():
    bad = re.compile(r'\b(?:\d{1,3}\.){3}\d{1,3}\b|lowrideliferadio\.com|api[_-]?key\s*[:=]|password\s*[:=]\s*["\'][^"\']+|BEGIN [A-Z ]*PRIVATE KEY|gsk_|AIza|sk-[A-Za-z0-9]{20}|E\.T\.TATTOO')
    for p in list(OUT.glob('*.js')) + [IDX]:
        for n, line in enumerate(p.read_text().splitlines(), 1):
            m = bad.search(line)
            if m and not re.search(r'\b(?:0|1|2)\.\d+\.\d+\.\d+\b', m.group(0)):
                sys.exit(f'SCAN FAIL {p.name}:{n}: {m.group(0)}')
    print('scan ok')

if __name__ == '__main__':
    OUT.mkdir(parents=True, exist_ok=True)
    build_js(); build_html(); build_css(); scan()
