/* Drumwork Radio — STUDIO (site designer). Edits a theme object (see ../theme.json), previews it live in the real pages,
   saves it to THIS browser (localStorage), and exports / imports theme.json. It cannot publish to the live site by itself:
   publishing = putting theme.json in the repo (steps shown on the page) or, later, one tap through the station API. */
(function () {
  'use strict';
  const TH = window.DW_THEME, ST = window.DW_STATION || {};
  const $ = (s, r) => (r || document).querySelector(s), $$ = (s, r) => Array.from((r || document).querySelectorAll(s));
  const clone = (o) => JSON.parse(JSON.stringify(o));
  const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  let toastT; function toast(m) { const t = $('#toast'); t.textContent = m; t.classList.add('show'); clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('show'), 3200); }

  let draft = clone(TH.get()), base = clone(TH.source() === 'local' ? TH.get() : TH.get());   // base = what is stored right now
  const dirty = () => !same(draft, base);

  /* ───────── status + publish text ───────── */
  function renderStatus() {
    const pill = $('#saveState'), pub = TH.published(), src = TH.source();
    const txt = dirty() ? 'UNSAVED CHANGES' : src === 'local' ? 'SAVED ON THIS DEVICE' : src === 'published' ? 'SHOWING PUBLISHED' : 'DEFAULT THEME';
    $('#saveText').textContent = txt; pill.classList.toggle('dirty', dirty()); pill.classList.toggle('live', false);
    $('#saveNote').textContent = src === 'local' && !dirty()
      ? 'Saved in this browser only. Other phones and visitors still see the published theme until you publish.'
      : dirty() ? 'You have changes that are not saved yet. Press SAVE ON THIS DEVICE to keep them on this phone or computer.' : 'No local save yet. Everything you see is the ' + (src === 'published' ? 'published theme.json' : 'built-in default') + '.';
    const matches = pub && same(draft, pub);
    const badge = $('#pubBadge'); badge.textContent = matches ? 'MATCHES PUBLISHED FILE' : 'NOT PUBLISHED'; badge.className = 'badge ' + (matches ? 'ok' : 'demo');
    $('#pubStatus').textContent = (ST.API_BASE ? 'Station API is set, but publishing through it is untested. ' : 'No station API is connected, so this page cannot publish by itself. ') +
      (pub ? 'The published theme.json is “' + pub.name + '”. ' : 'No published theme.json has been loaded yet. ') + (matches ? 'Your current design is the same as the published file.' : 'Your current design is NOT live for visitors.');
    const b = $('#bPublish'); b.disabled = !ST.API_BASE; $('.lbl', b).textContent = ST.API_BASE ? 'PUBLISH TO STATION (API)' : 'PUBLISH · NEEDS STATION API';
  }

  /* ───────── preview plumbing ───────── */
  const pv = $('#pv'); let pvReady = false;
  function push() { try { if (pv.contentWindow) pv.contentWindow.postMessage({ type: 'dw-theme-preview', theme: draft }, location.origin); } catch (e) {} }
  window.addEventListener('message', (e) => { if (e.origin === location.origin && e.data && e.data.type === 'dw-theme-ready' && e.source === pv.contentWindow) { pvReady = true; push(); } });
  pv.addEventListener('load', () => { push(); setTimeout(push, 400); });
  function setPage(p) { pv.src = p === 'stream' ? '../stream/' : '../'; $$('#pvPage .chip').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.v === p))); }
  function setSize(v) { $('#pvFrame').classList.toggle('phone', v === 'phone'); $$('#pvSize .chip').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.v === v))); }

  /* ───────── apply a change ───────── */
  function changed(skipRender) {
    draft = TH.sanitize(draft); TH.preview(draft); push(); renderStatus(); if (!skipRender) syncControls(); else syncOutputs();
  }

  /* ───────── presets ───────── */
  function renderPresets() {
    $('#presets').innerHTML = TH.PRESETS.map((p) => {
      const sw = ['bg', 'panel', 'accent', 'lcd', 'text', 'glow'].map((k) => '<i style="background:' + p.colors[k] + '"></i>').join('');
      return '<button type="button" class="preset" role="listitem" data-id="' + p.id + '" aria-pressed="false"><b>' + esc(p.name) + '</b><span class="sw">' + sw + '</span></button>';
    }).join('');
    $$('#presets .preset').forEach((b) => b.addEventListener('click', () => {
      const p = TH.PRESETS.filter((x) => x.id === b.dataset.id)[0];
      draft.colors = clone(p.colors); draft.viz = clone(p.viz || TH.DEFAULT.viz); draft.fx.texture = (p.fx && p.fx.texture) || 'brick'; draft.name = p.name; draft.preset = p.id; changed();
    }));
  }

  /* ───────── colour pickers ───────── */
  const COLS = [['bg', 'BACKGROUND', 'page + dungeon'], ['panel', 'PANEL', 'windows + buttons'], ['accent', 'ACCENT', 'highlights, active'], ['lcd', 'LCD', 'screen + readouts'], ['text', 'TEXT', 'main text'], ['glow', 'GLOW', 'halos + light']];
  function pickers(host, list, getter, setter) {
    host.innerHTML = list.map(([k, l, h]) => '<div class="cpick"><span>' + l + '</span><input type="color" data-k="' + k + '" aria-label="' + l + ' color"><input type="text" data-h="' + k + '" maxlength="7" autocomplete="off" spellcheck="false" aria-label="' + l + ' hex"><small>' + (h || '') + '</small></div>').join('');
    $$('input[type=color]', host).forEach((i) => i.addEventListener('input', () => { setter(i.dataset.k, i.value); draft.preset = 'custom'; draft.name = 'Custom'; changed(true); syncColor(host, getter); }));
    $$('input[type=text]', host).forEach((i) => i.addEventListener('input', () => { let v = i.value.trim(); if (v && v[0] !== '#') v = '#' + v; if (/^#[0-9a-fA-F]{6}$/.test(v)) { setter(i.dataset.h, v.toLowerCase()); draft.preset = 'custom'; draft.name = 'Custom'; changed(true); syncColor(host, getter, i); } }));
  }
  function syncColor(host, getter, skip) { $$('input[type=color]', host).forEach((i) => { i.value = getter(i.dataset.k); }); $$('input[type=text]', host).forEach((i) => { if (i !== skip) i.value = getter(i.dataset.h); }); }

  /* ───────── fonts ───────── */
  function renderFonts() {
    ['display', 'body'].forEach((g) => {
      $(g === 'display' ? '#fontsDisplay' : '#fontsBody').innerHTML = TH.FONTS[g].map((f) => '<button type="button" class="fcard" role="radio" aria-checked="false" data-g="' + g + '" data-id="' + f.id + '"><span class="s" style="font-family:' + (f.stack || "'" + f.family + "'") + (g === 'display' ? ';font-size:' + Math.max(9, f.px + 1) + 'px;letter-spacing:1px' : ';font-size:19px') + '">' + (g === 'display' ? 'DRUMWORK 0123' : 'Drumwork 0123 abc') + '</span><small>' + esc(f.label) + ' · ' + esc(f.note || '') + '</small></button>').join('');
    });
    $$('.fcard').forEach((b) => b.addEventListener('click', () => { draft.fonts[b.dataset.g] = b.dataset.id; changed(); }));
  }

  /* ───────── effects ───────── */
  function seg(host, onPick) { $$('.chip', $(host)).forEach((b) => b.addEventListener('click', () => onPick(b.dataset.v))); }
  function wireFx() {
    const rng = (id, key, out, fmt) => $(id).addEventListener('input', (e) => { draft.fx[key] = parseFloat(e.target.value); changed(true); });
    rng('#fGlow', 'glow'); rng('#fBevel', 'bevel'); rng('#fRadius', 'radius'); rng('#fCrtS', 'crtStrength');
    seg('#fPixel', (v) => { draft.fx.pixel = v === 'auto' ? 'auto' : +v; changed(); });
    seg('#fTex', (v) => { draft.fx.texture = v; changed(); });
    seg('#fCrt', (v) => { draft.fx.crt = v === 'on'; changed(); });
    seg('#vizMode', (v) => { draft.viz.mode = v; changed(); });
    seg('#pvPage', setPage); seg('#pvSize', setSize);
  }

  /* ───────── text ───────── */
  function renderSocials() {
    $('#socials').innerHTML = draft.text.socials.map((s, i) => '<div class="soc" data-i="' + i + '"><input type="text" data-f="label" value="' + esc(s.label) + '" placeholder="Label" maxlength="40" aria-label="Link ' + (i + 1) + ' label"><input type="text" data-f="handle" value="' + esc(s.handle) + '" placeholder="@handle" maxlength="60" aria-label="Link ' + (i + 1) + ' handle"><button type="button" class="chip" data-del="' + i + '" aria-label="Remove link ' + (i + 1) + '">✕</button><input class="url" type="text" inputmode="url" data-f="url" value="' + esc(s.url) + '" placeholder="https://…" maxlength="300" aria-label="Link ' + (i + 1) + ' address"></div>').join('') || '<p class="fine">No links.</p>';
    $$('#socials input').forEach((inp) => inp.addEventListener('input', () => { const i = +inp.closest('.soc').dataset.i; draft.text.socials[i][inp.dataset.f] = inp.value; TH.preview(draft); push(); renderStatus(); }));
    $$('#socials [data-del]').forEach((b) => b.addEventListener('click', () => { draft.text.socials.splice(+b.dataset.del, 1); changed(); renderSocials(); }));
  }
  function wireText() {
    [['#tName', 'stationName'], ['#tTag', 'tagline'], ['#tHead', 'headerText'], ['#tFoot', 'footer']].forEach(([id, k]) => $(id).addEventListener('input', (e) => { draft.text[k] = e.target.value; TH.preview(draft); push(); renderStatus(); }));
    $('#socAdd').addEventListener('click', () => { if (draft.text.socials.length >= 8) return toast('Up to 8 links.'); draft.text.socials.push({ label: 'New link', url: '', handle: '' }); changed(); renderSocials(); });
  }

  /* ───────── reflect `draft` into the controls ───────── */
  function syncOutputs() {
    const f = draft.fx; $('#oGlow').textContent = Math.round(f.glow * 100) + '%'; $('#oBevel').textContent = Math.round(f.bevel * 100) + '%';
    $('#oRadius').textContent = f.radius ? f.radius + ' px' : 'square'; $('#oCrt').textContent = Math.round(f.crtStrength * 100) + '%'; $('#oCrt').parentElement.hidden = false;
    const fp = $('#fontPreview'); fp.querySelector('.fp-d').textContent = draft.text.stationName.toUpperCase();
  }
  function syncControls() {
    syncOutputs();
    $$('#presets .preset').forEach((b) => { const p = TH.PRESETS.filter((x) => x.id === b.dataset.id)[0]; b.setAttribute('aria-pressed', String(same(p.colors, draft.colors))); });
    syncColor($('#colors'), (k) => draft.colors[k]); syncColor($('#vizColors'), (k) => draft.viz[k]);
    $$('#vizMode .chip').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.v === draft.viz.mode)));
    $('#vizColors').style.opacity = draft.viz.mode === 'custom' ? 1 : .45;
    $$('.fcard').forEach((b) => b.setAttribute('aria-checked', String(draft.fonts[b.dataset.g] === b.dataset.id)));
    const f = draft.fx; $('#fGlow').value = f.glow; $('#fBevel').value = f.bevel; $('#fRadius').value = f.radius; $('#fCrtS').value = f.crtStrength;
    $$('#fPixel .chip').forEach((b) => b.setAttribute('aria-pressed', String(String(f.pixel) === b.dataset.v)));
    $$('#fTex .chip').forEach((b) => b.setAttribute('aria-pressed', String(f.texture === b.dataset.v)));
    $$('#fCrt .chip').forEach((b) => b.setAttribute('aria-pressed', String((f.crt ? 'on' : 'off') === b.dataset.v)));
    $('#tName').value = draft.text.stationName; $('#tTag').value = draft.text.tagline; $('#tHead').value = draft.text.headerText; $('#tFoot').value = draft.text.footer;
  }

  /* ───────── save / export / import / reset / publish ───────── */
  function download(name, text) { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([text], { type: 'application/json' })); a.download = name; document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 500); }
  function wireSave() {
    $('#bSave').addEventListener('click', () => { const ok = TH.save(draft); base = clone(TH.get()); draft = clone(base); renderStatus(); toast(ok ? 'Saved on this device. Open the player or the station page to see it.' : 'Could not save (browser storage is blocked).'); });
    $('#bReset').addEventListener('click', () => { if (!confirm('Reset to the built-in Blue Dungeon theme? This clears the theme saved on this device.')) return; TH.reset(); draft = clone(TH.get()); base = clone(draft); push(); changed(); toast('Reset to default.'); });
    $('#bPub').addEventListener('click', () => { TH.clearLocal(); draft = clone(TH.get()); base = clone(draft); push(); changed(); toast(TH.published() ? 'Showing the published theme.json.' : 'No published theme loaded; showing the default.'); });
    $('#bExport').addEventListener('click', () => { download('theme.json', TH.exportJSON(draft)); toast('theme.json downloaded. Follow the PUBLISH steps to put it on the site.'); });
    $('#bCopy').addEventListener('click', async () => { const t = TH.exportJSON(draft); try { await navigator.clipboard.writeText(t); toast('theme.json copied.'); } catch (e) { const ta = document.createElement('textarea'); ta.value = t; document.body.appendChild(ta); ta.select(); try { document.execCommand('copy'); toast('theme.json copied.'); } catch (x) { toast('Copy failed — use EXPORT instead.'); } ta.remove(); } });
    $('#fImport').addEventListener('change', async (e) => {
      const f = e.target.files[0]; e.target.value = ''; if (!f) return; if (f.size > 100000) return toast('That file is too big to be a theme.');
      try { draft = TH.importJSON(await f.text()); changed(); renderSocials(); toast('Imported “' + draft.name + '”. Press SAVE to keep it on this device.'); } catch (err) { toast('Import failed: ' + err.message); }
    });
    $('#bPublish').addEventListener('click', async () => {
      if (!ST.API_BASE) return; const ep = ((ST.ENDPOINTS || {}).theme) || '/theme';
      try { const r = await fetch(ST.API_BASE.replace(/\/+$/, '') + ep, { method: 'PUT', headers: { 'Content-Type': 'application/json' }, credentials: ST.AUTH === 'cookie' ? 'include' : 'omit', body: JSON.stringify(JSON.parse(TH.exportJSON(draft))) }); if (!r.ok) throw new Error('HTTP ' + r.status); toast('The station accepted the theme. Refresh the site to check it.'); } catch (e) { toast('Publish failed: ' + e.message); }
    });
    window.addEventListener('beforeunload', (e) => { if (dirty()) { e.preventDefault(); e.returnValue = ''; } });
    window.addEventListener('dw-theme-published', renderStatus);
  }

  /* ───────── tabs (phone) ───────── */
  function wireTabs() {
    const sh = $('#shell'), te = $('#tabEdit'), tv = $('#tabView');
    function pane(p) { sh.dataset.pane = p; te.setAttribute('aria-selected', String(p === 'edit')); tv.setAttribute('aria-selected', String(p === 'view')); if (p === 'view') { push(); } }
    te.addEventListener('click', () => pane('edit')); tv.addEventListener('click', () => pane('view'));
  }

  function init() {
    renderPresets(); pickers($('#colors'), COLS, (k) => draft.colors[k], (k, v) => { draft.colors[k] = v; });
    pickers($('#vizColors'), [['low', 'VIZ LOW', 'quiet'], ['mid', 'VIZ MID', 'body'], ['high', 'VIZ HIGH', 'peaks']], (k) => draft.viz[k], (k, v) => { draft.viz[k] = v; draft.viz.mode = 'custom'; });
    renderFonts(); wireFx(); wireText(); renderSocials(); wireSave(); wireTabs(); setPage('player'); setSize('phone'); syncControls(); renderStatus();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
  window.__dwStudio = { get draft() { return draft; } };
})();
