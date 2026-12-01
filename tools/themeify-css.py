#!/usr/bin/env python3
"""One-off helper: rewrites hard-coded blue-dungeon colours in a CSS file into theme-driven
hsl(var(--xh) ...) expressions so that js/theme.js can recolour the whole site.
Families: B background, P panel, A accent, T text, G glow. Neutrals / red / amber are left alone.
Usage: python3 tools/themeify-css.py css/style.css   (idempotent: already-converted colours are skipped)"""
import re, sys, colorsys
BASE = {'B': (4, 10, 22), 'P': (16, 35, 63), 'A': (53, 224, 255), 'T': (191, 243, 255), 'G': (53, 224, 255)}
def hls(c):
    h, l, s = colorsys.rgb_to_hls(*[x / 255 for x in c]); return h * 360, s * 100, l * 100
BH = {k: hls(v) for k, v in BASE.items()}
def parse(t):
    if t.startswith('#'):
        h = t[1:]
        if len(h) == 3: h = ''.join(c * 2 for c in h)
        return tuple(int(h[i:i + 2], 16) for i in (0, 2, 4)), 1.0
    m = re.match(r'rgba?\(([^)]*)\)', t); v = [x.strip() for x in m.group(1).split(',')]
    return tuple(int(float(x)) for x in v[:3]), (float(v[3]) if len(v) > 3 else 1.0)
def family(c, prop, val):
    h, s, l = hls(c)
    if s < 8 or not (170 <= h <= 265): return None
    if l < 9: fam = 'B'
    elif (175 <= h <= 200 and s >= 90 and l <= 82) or c == (232, 255, 255) or (195 <= h <= 225 and s >= 90 and 55 <= l <= 65): fam = 'A'
    elif l >= 60: fam = 'T'
    else: fam = 'P'
    if fam == 'A' and (prop in ('box-shadow', 'text-shadow', 'filter') or 'radial-gradient' in val or 'drop-shadow' in val): fam = 'G'
    return fam
def conv(tok, prop, val, ctx):
    c, a = parse(tok); fam = family(c, prop, val)
    h, s, l = hls(c)
    pre = {'B': 'b', 'P': 'p', 'A': 'a', 'T': 't', 'G': 'g'}
    if fam is None:
        # neutral: only bevel-scale translucent white / inset black
        if a < 0.6 and ((c == (255, 255, 255)) or (c == (0, 0, 0) and 'inset' in val)):
            return 'rgba(%d,%d,%d,calc(%s*var(--bevel)))' % (*c, ('%g' % a))
        return tok
    bh, bs, bl = BH[fam]; p = pre[fam]
    dh = round(h - bh); hue = 'var(--%sh)' % p + ((' + ' if dh >= 0 else ' - ') + str(abs(dh)) if dh else '')
    S = 'calc(%g%% * var(--%ss))' % (round(s, 1), p)
    L = 'calc(%g%% + var(--%sl))' % (round(l, 1), p)
    alpha = ''
    if a < 1:
        if fam == 'G': alpha = ' / calc(%g * var(--glow))' % a
        elif fam in ('T',) and a < 0.6 or (fam == 'P' and a < 0.4 and l > 45): alpha = ' / calc(%g * var(--bevel))' % a
        else: alpha = ' / %g' % a
    elif fam == 'G': alpha = ' / calc(1 * var(--glow))'
    return 'hsl(calc(%s) %s %s%s)' % (hue, S, L, alpha)
def process(css):
    out = []; pos = 0
    for m in re.finditer(r'#[0-9a-fA-F]{3,6}\b|rgba?\([^)]*\)', css):
        st = m.start()
        # skip colours inside @font-face / url()
        before = css[:st]
        if re.search(r'url\([^)]*$', before): continue
        pm = list(re.finditer(r'[;{]\s*([a-zA-Z-]+)\s*:', before))
        prop = pm[-1].group(1) if pm else ''
        vend = css.find(';', st); vend2 = css.find('}', st); vend = min(x for x in (vend, vend2) if x >= 0)
        vstart = pm[-1].end() if pm else 0
        val = css[vstart:vend]
        if prop.startswith('--') and False: pass
        out.append(css[pos:st]); out.append(conv(m.group(0), prop, val, None)); pos = m.end()
    out.append(css[pos:]); return ''.join(out)
if __name__ == '__main__':
    for f in sys.argv[1:]:
        s = open(f).read(); open(f, 'w').write(process(s)); print('converted', f)
