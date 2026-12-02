/* Ported from the Lowride Life Radio control room front end (owner's code) for Drum Work Radio by tools/port-lowride.py.
   API calls go through stream/lr/bridge.js: real station API when stream/config.js has API_BASE, otherwise the labeled DEMO (lr/demo-core.js + lr/mock.js). */
/* Station control Cloud dashboard — vanilla JS, talks to /api and /ws */
const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
const P = new URLSearchParams(location.search); const DEMO = false; /* Drum Work: the demo runs behind lr/bridge.js, so every control makes the same /api calls it would make on the real station */
const TYPES = {music:'Music',sfx:'Sound FX',jingle:'Jingle',promo:'Promo',id:'Station ID',news:'News',commercial:'Commercial',interview:'Interview'};
const fmt = s => { s = Math.max(0, s || 0); return `${Math.floor(s/60)}:${String(Math.floor(s%60)).padStart(2,'0')}`; };
const hhmm = m => `${String(Math.floor(m / 60) % 24).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
let NP = null, NP_T0 = 0, MODE = 'normal', LIVE = false, SEL = null, LIBF = {type:null, recent:null, playlist:null, q:'', hosts:false, library:false};

async function api(path, opt = {}) {
  const silent = !!opt.silent;
  const headers = Object.assign({'Content-Type':'application/json', 'X-ETB':'1'}, opt.headers || {});
  const rest = Object.assign({}, opt);
  delete rest.silent;
  delete rest.headers;
  const r = await fetch(path, Object.assign({credentials:'same-origin', headers}, rest));
  if (r.status === 401) { if (!silent) document.body.classList.add('need-login'); throw new Error('auth'); }
  if (!r.ok) throw new Error(await r.text());
  return r.json();
}
const post = (p, b, m = 'POST') => api(p, {method:m, body:JSON.stringify(b || {})});
window.ETB_API = api;

/* ---------------- header / now playing ---------------- */
const STATION_ART = 'assets/art-station.jpg';
let LIVE_ART_KEY = '';
function trackArtUrl(d) {
  const n = d?.now || {};
  if (n.art) {
    const b = n.art;
    return b + (b.includes('?') ? '&' : '?') + 'v=' + encodeURIComponent([n.title || '', n.artist || '', String(n.duration || '')].join('|'));
  }
  return STATION_ART;
}
function setLiveArt(d) {
  const url = trackArtUrl(d);
  if (url === LIVE_ART_KEY) return;
  const cur = $('#lvArt'); if (!cur) return;
  const frame = $('#lvArtFrame') || cur.parentNode;
  if (cur.getAttribute('src') === url || cur.dataset.art === url) { LIVE_ART_KEY = url; return; }
  LIVE_ART_KEY = url;
  const next = document.createElement('img');
  const n = d && d.now || {}; next.alt = [n.title, n.artist].filter(Boolean).join(' — ') || 'Now playing'; next.dataset.art = url; next.style.opacity = '0';
  const go = () => {
    next.style.opacity = '1';
    setTimeout(() => { [...frame.querySelectorAll('img')].forEach(i => { if (i !== next) i.remove(); }); next.id = 'lvArt'; }, 450);
  };
  next.onload = go;
  next.onerror = () => { if (next.dataset.art !== STATION_ART) { next.dataset.art = STATION_ART; next.src = STATION_ART; } };
  frame.appendChild(next);
  next.src = url;
  if (next.complete && next.naturalWidth) go();
}
function setNP(d) {
  NP = d; window.NP_STATE = d; NP_T0 = performance.now() / 1000 - (d.now?.elapsed || 0);
  MODE = d.mode; LIVE = d.live;
  $('#npT').textContent = d.now?.title || '—'; $('#npA').textContent = [d.now?.artist, TYPES[d.now?.type] || d.now?.type].filter(Boolean).join('  ·  ');
  $('#npShow').textContent = (d.show || 'AutoDJ').toUpperCase();
  setListeners(d.listeners, d.peak_today, d.peak_all_time);
  $('#lvT').textContent = d.now?.title || '—'; $('#lvA').textContent = d.now?.artist || '';
  const libT = $('#libNpT'), libA = $('#libNpA');
  if (libT) libT.textContent = d.now?.title || '—';
  if (libA) libA.textContent = [d.now?.artist, TYPES[d.now?.type] || d.now?.type].filter(Boolean).join('  ·  ');
  setLiveArt(d);
  applyMode(d.mode, d.live);
}
function applyMode(mode, live) {
  MODE = mode; document.body.classList.toggle('mode-off', mode === 'off');
  const oa = $('#onair'); oa.classList.toggle('off', mode === 'off');
  $('#onairTxt').textContent = mode === 'off' ? 'OFF AIR' : (window.DW_LR.demo ? 'SIM AIR' : 'ON AIR');
  $('#onairSrc').textContent = mode === 'off' ? 'OUTPUTS STOPPED' : mode === 'safe' ? 'KILL · AUTODJ SAFE' : live ? 'LIVE · DJ' : (window.DW_LR.demo ? 'AUTODJ · DEMO' : 'AUTODJ');
  const ks = $('#killState'); if (ks) {
    ks.textContent = {normal:'NORMAL', safe:'SAFE · LIVE CUT', off:'OFF AIR'}[mode];
    ks.className = 'digits ' + (mode === 'normal' ? 'glow-g' : mode === 'safe' ? 'glow-a' : 'glow-r');
    $('#killDesc').textContent = {normal: live ? 'DJ live on air · AutoDJ standby' : 'Live input armed · AutoDJ on air', safe:'Live input + mic gated off · AutoDJ on air, no dead air', off:'All outputs stopped · mounts down · listeners disconnected'}[mode];
  }
  const on = (id, v, cls) => { const e = $(id); if (e) { e.classList.toggle('active', v); } };
  on('#nLive', mode === 'normal' && live); on('#nAuto', mode !== 'off' && !(mode === 'normal' && live)); on('#nSafe', false);
  $('#lLive') && ($('#lLive').className = 'led ' + (live ? (mode === 'normal' ? 'on red' : 'on amber') : ''));
  $('#w1')?.classList.toggle('hot', mode === 'normal' && live); $('#w2')?.classList.toggle('hot', mode !== 'off');
  ['#w3', '#w4'].forEach(w => $(w)?.classList.toggle('hot', mode !== 'off'));
  $('#ledLive').className = 'led ' + (live ? 'on red' : '');
  const libBar = $('#libAir'), libSrc = $('#libAirSrc'), libLbl = $('#libAirLbl'), libLed = $('#libLiveLed');
  if (libBar) {
    libBar.classList.toggle('live', mode === 'normal' && live);
    libBar.classList.toggle('off', mode === 'off');
  }
  if (libLbl) libLbl.textContent = mode === 'off' ? 'OFF AIR' : (window.DW_LR.demo ? 'SIM AIR' : 'ON AIR');
  if (libSrc) {
    libSrc.textContent = mode === 'off' ? 'OUTPUTS STOPPED' : mode === 'safe' ? 'KILL · AUTODJ SAFE' : live ? 'LIVE · DJ' : (window.DW_LR.demo ? 'AUTODJ · DEMO' : 'AUTODJ');
    libSrc.className = 'digits ' + (mode === 'off' ? 'glow-r' : (mode === 'normal' && live) ? 'glow-r' : 'glow-g');
  }
  if (libLed) libLed.className = 'led ' + (live && mode === 'normal' ? 'on red' : mode === 'off' ? '' : 'on');
}
setInterval(() => {
  const tz = 'America/Chicago';
  $('#clock').textContent = new Date().toLocaleTimeString('en-GB', {timeZone:tz, hour12:false});
  if (NP && NP.now?.duration) { const rem = NP.now.duration - (performance.now()/1000 - NP_T0); const t = '-' + fmt(rem); if ($('#lvRem')) $('#lvRem').textContent = t; const lr = $('#libRem'); if (lr) lr.textContent = '· ' + t; } else { const lr = $('#libRem'); if (lr) lr.textContent = ''; }
  vu();
}, 100);
function vuBar(el, v) { if (!el) return; if (!el.children.length) el.innerHTML = '<i></i>'.repeat(32);
  [...el.children].forEach((c, i) => { const f = i / 31; c.className = f <= v ? (f < .65 ? 'g' : f < .85 ? 'a' : 'r') : ''; }); }
function vu() { const on = MODE !== 'off'; const t = performance.now() / 1000;
  vuBar($('#vuL'), on ? .55 + .25 * Math.abs(Math.sin(t * 6.3)) + .08 * Math.sin(t * 17) : 0);
  vuBar($('#vuR'), on ? .52 + .25 * Math.abs(Math.sin(t * 5.7 + .6)) + .08 * Math.sin(t * 15) : 0);
  vuBar($('#navL'), on ? .6 + .22 * Math.abs(Math.sin(t * 6.1)) : 0); vuBar($('#navR'), on ? .58 + .22 * Math.abs(Math.sin(t * 5.3 + 1)) : 0); }

/* ---------------- KILL switch (guarded, tap = safe, hold 2 s = off air) ---------------- */
function guard(el) {
  let timer = null, held = false;
  el.addEventListener('click', e => { if (!el.classList.contains('open')) { el.classList.add('open'); setTimeout(() => el.classList.remove('open'), 6000); e.stopPropagation(); } });
  el.addEventListener('pointerdown', e => { if (!el.classList.contains('open')) return; held = false; el.classList.add('armed');
    timer = setTimeout(() => { held = true; el.classList.remove('armed'); kill('off'); }, 2000); });
  const up = () => { if (!timer) return; clearTimeout(timer); timer = null; el.classList.remove('armed'); if (!held && el.classList.contains('open')) kill('safe'); };
  el.addEventListener('pointerup', up); el.addEventListener('pointerleave', () => { if (timer) { clearTimeout(timer); timer = null; el.classList.remove('armed'); } });
}
async function kill(stage) {
  if (stage === 'off' && !confirm('Take the station OFF AIR? All listeners will be disconnected.')) return;
  try { const st = await post('/api/kill', {stage, reason:'dashboard'}); applyMode(st.mode, st.live_connected); loadHist(); } catch (e) { alert('Kill failed: ' + e.message); }
}
$$('.kill').forEach(guard);
$$('.box.plate').forEach(b => b.insertAdjacentHTML('afterbegin', '<i class="screw tl"></i><i class="screw tr"></i><i class="screw bl"></i><i class="screw br"></i>'));
$('#kSafe').onclick = () => kill('safe'); $('#kOff').onclick = () => kill('off'); $('#kRestore').onclick = () => kill('restore');
async function skipTrack(ev) {
  const btn = ev && ev.currentTarget;
  if (btn && btn.dataset.busy) return;
  if (btn) btn.dataset.busy = '1';
  try { await post('/api/skip'); if (typeof toastCR === 'function') toastCR('Skipped'); }
  catch (e) { alert('Skip failed: ' + (e && e.message ? e.message : e)); }
  finally { if (btn) delete btn.dataset.busy; }
}
$('#toAuto').onclick = () => kill('safe');
$('#skip').onclick = skipTrack;
$('#libSkip') && ($('#libSkip').onclick = skipTrack);
addEventListener('keydown', e => { if ((e.metaKey || e.ctrlKey) && e.shiftKey && e.key.toLowerCase() === 'k') { e.preventDefault(); kill(e.altKey ? 'off' : 'safe'); } });

/* ---------------- navigation ---------------- */
function setNav(open) {
  document.body.classList.toggle('nav-open', !!open);
  const btn = $('#menuBtn'), back = $('#navBackdrop');
  if (btn) btn.setAttribute('aria-expanded', open ? 'true' : 'false');
  if (btn) btn.setAttribute('aria-label', open ? 'Close menu' : 'Open menu');
  if (back) back.hidden = !open;
}
$('#menuBtn') && ($('#menuBtn').onclick = () => setNav(!document.body.classList.contains('nav-open')));
$('#navBackdrop') && ($('#navBackdrop').onclick = () => setNav(false));
$('#navClose') && ($('#navClose').onclick = () => setNav(false));
$$('nav.side a').forEach(a => a.addEventListener('click', () => setNav(false)));
addEventListener('keydown', e => { if (e.key === 'Escape') setNav(false); });

function show(p) { setNav(false); $$('.page').forEach(s => s.classList.toggle('on', s.id === 'p-' + p)); $$('nav a').forEach(a => { a.classList.toggle('on', a.dataset.p === p); a.querySelector('.led').classList.toggle('on', a.dataset.p === p); });
  const fn = {library:loadLib, schedule:loadCal, live:loadGraph, health:loadHealth, listeners:loadGeo, playblocks:loadPB, rules:loadRules, events:loadEv, widgets:loadWidgets, settings:loadSettings}[p];
  Promise.resolve(fn ? fn() : undefined).catch(e => { if (String(e && e.message) !== 'auth') console.warn(e); }); }
addEventListener('hashchange', () => show(location.hash.slice(1) || 'library'));

/* ---------------- library ---------------- */
async function loadStorage(t) { t = t || await api('/api/library/tree');
  const pct = t.storage.used_bytes / t.storage.quota_bytes; const segs = 24;
  $('#sto').innerHTML = Array.from({length:segs}, (_, i) => `<i class="${i / segs < Math.max(pct, .02) ? 'on' + (i / segs > .75 ? ' w' : '') : ''}"></i>`).join('');
  $('#stoTxt').textContent = `${(t.storage.used_bytes / 1e9).toFixed(1)} / ${(t.storage.quota_bytes / 1e9).toFixed(0)} GB`; }
function paintLibTree(t) {
  if (!t) return;
  loadStorage(t);
  const row = (k, v, lbl, n, led = '') => `<div class="row ${JSON.stringify(LIBF[k]) === JSON.stringify(v) ? 'on' : ''}" data-k="${k}" data-v='${JSON.stringify(v)}'><i class="led ${led}"></i>${lbl}<span class="n">${n}</span></div>`;
  const hostN = (t.host_segments && t.host_segments.count) || 0;
  $('#tree').innerHTML = `<h3><i class="led on blue"></i>MEDIA</h3>` + row('type', null, 'All media', t.total, 'on') +
    `<div class="hd">Media types</div>` + t.media_types.map(m => row('type', m.type, `<span class="tag t-${m.type}" style="padding:1px 5px">${m.label}</span>`, m.count, m.count ? 'on' : '')).join('') +
    `<div class="hd">Recently added</div>` + [[1, 'Last 24 hours'], [7, 'Last 7 days'], [30, 'Last 30 days']].map(([d, l]) => row('recent', d, l, t.recent[d], 'amber on')).join('') +
    `<div class="hd">Host segments</div>` + row('hosts', true, 'Host One / Host Two', hostN, 'on') +
    `<div class="hd">Playlists</div>` + t.playlists.map(p => row('playlist', p.id, '♫ ' + esc(p.name), p.n, 'blue on')).join('') +
    `<div class="hd">Uploads</div><div class="row" onclick="document.getElementById('up').click()"><i class="led"></i>⬆ Upload media…</div>`;
  $$('#tree .row[data-k]').forEach(r => r.onclick = () => { const k = r.dataset.k; LIBF = {type:null, recent:null, playlist:null, q:LIBF.q, hosts:false, library:false}; LIBF[k] = JSON.parse(r.dataset.v); loadLib(); });
}

let _libGen = 0;
function libQueryString() {
  const q = (LIBF.q || '').trim();
  const qs = new URLSearchParams();
  if (LIBF.hosts) qs.set('host_segments', '1');
  /* The Library tab is an implicit type=music filter. Searching from that tab
     returned no hits for names that only appear on promos/jingles/interviews
     (e.g. "lowride life"). A typed search queries all media unless the owner
     picked a type, playlist, or Host One/Host Two from the tree. */
  const implicitMusic = !!LIBF.library && !LIBF.playlist && !LIBF.hosts;
  if (LIBF.type && !(q && implicitMusic)) qs.set('type', LIBF.type);
  if (LIBF.recent && !q) qs.set('recent_days', LIBF.recent);
  if (LIBF.playlist) qs.set('playlist_id', LIBF.playlist);
  if (q) qs.set('q', q);
  if (LIBF.library || q) qs.set('limit', '1000');
  return qs;
}
async function loadLib(opts) {
  opts = opts || {};
  const gen = ++_libGen;
  if ($('#q')) LIBF.q = $('#q').value;
  const q = (LIBF.q || '').trim();
  const qs = libQueryString();
  const treeP = (opts.fromSearch && window._LIBTREE)
    ? Promise.resolve(window._LIBTREE)
    : api('/api/library/tree').then(t => { window._LIBTREE = t; return t; });
  treeP.then(t => { if (gen === _libGen) paintLibTree(t); }).catch(e => { if (String(e && e.message) !== 'auth') console.warn(e); });
  const rows = await api('/api/library?' + qs);
  if (gen !== _libGen) return;
  const widened = !!(q && LIBF.library && !LIBF.hosts && !LIBF.playlist);
  $('#libCount').textContent = q
    ? (rows.length ? `${rows.length} RESULT${rows.length === 1 ? '' : 'S'} FOR “${q}”` + (widened ? ' · ALL MEDIA' : '') : `NO MATCHES FOR “${q}”`)
    : `${rows.length} ITEMS`;
  window._LIBROWS = rows;
  $$('#p-library .ph .seg .cap').forEach(x => x.classList.toggle('lit', LIBF.library ? x.dataset.v === 'library' : LIBF.hosts ? x.dataset.v === 'hosts' : (LIBF.recent ? x.dataset.v === String(LIBF.recent) : x.dataset.v === 'all')));
  const hostTh = LIBF.hosts ? '<th>Host</th>' : '';
  const emptyRow = !rows.length
    ? `<tr class="lib-empty"><td colspan="${LIBF.hosts ? 11 : 10}">${q
        ? `No tracks match “${esc(q)}”.${widened ? ' Searched the whole library (music, promos, jingles, interviews, IDs).' : ' Try a shorter word, or choose All.'}`
        : 'No tracks in this view.'}</td></tr>`
    : '';
  $('#tracks').innerHTML = `<tr><th><input type="checkbox" id="tagChkAll" title="Select all"></th><th></th><th>Title / Artist</th>${hostTh}<th class="lib-qacts">Queue</th><th>Type</th><th>Length</th><th>Loudness</th><th>BPM</th><th>Plays</th><th>Added</th></tr>` +
    rows.map((r, i) => `<tr data-id="${r.id}" class="${SEL === r.id ? 'sel' : ''}"><td><input type="checkbox" class="tag-chk" data-id="${r.id}" aria-label="Select ${esc(r.title)}"></td><td><img class="art" src="${r.art || window.DW_LR.art(r.id)}" alt="${esc(r.title || 'Album art')}" loading="lazy"></td><td><div class="ttl">${esc(r.title)}</div><div class="sub2">${esc(r.artist)}</div></td>${LIBF.hosts ? `<td><span class="tag" style="background:#0B1220;color:#7EC8E3;border:1px solid #7EC8E3">${esc(r.host || 'Host')}</span></td>` : ''}
      <td class="lib-qacts"><button type="button" class="lib-qbtn" data-act="next" data-id="${r.id}" title="Play next" aria-label="Play next: ${esc(r.title)}"><svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M5 5.5v13l9.5-6.5L5 5.5zm11 0h3v13h-3z"/></svg></button><button type="button" class="lib-qbtn" data-act="end" data-id="${r.id}" title="Add to queue" aria-label="Add to queue: ${esc(r.title)}"><svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M4 6h10v2H4V6zm0 5h10v2H4v-2zm0 5h7v2H4v-2zm11-1h3v-3h2v3h3v2h-3v3h-2v-3h-3v-2z"/></svg></button></td>
      <td><span class="tag t-${r.type}">${TYPES[r.type] || r.type || ''}</span></td><td class="num">${fmt(r.duration)}</td><td class="sub2">${r.lufs != null ? r.lufs.toFixed(1) + ' LUFS · ' + (r.gain_db >= 0 ? '+' : '') + r.gain_db.toFixed(1) + ' dB' : '—'}</td>
      <td class="sub2">${r.bpm ? r.bpm.toFixed(0) : '—'}</td><td class="sub2">${r.plays || 0}</td><td class="sub2">${new Date(r.added_at * 1000).toLocaleDateString()}</td></tr>`).join('') + emptyRow;
  $$('#tracks tr[data-id]').forEach(tr => {
    tr.onclick = e => { if (e.target.closest('input, .lib-qbtn')) return; SEL = +tr.dataset.id; $$('#tracks tr').forEach(x => x.classList.toggle('sel', x === tr)); };
    tr.ondblclick = e => { if (e.target.closest('.lib-qbtn')) return; qadd(0, +tr.dataset.id); };
    tr.querySelectorAll('.lib-qbtn').forEach(b => { b.onclick = e => { e.preventDefault(); e.stopPropagation(); SEL = +b.dataset.id; qadd(b.dataset.act === 'next' ? 0 : null, +b.dataset.id); }; });
  });
  const all = $('#tagChkAll'); if (all) all.onchange = () => $$('#tracks .tag-chk').forEach(c => c.checked = all.checked);
  loadQueue(); loadHist();
}
function scheduleLibSearch() {
  if ($('#q')) LIBF.q = $('#q').value;
  clearTimeout(window._qt);
  window._qt = setTimeout(() => loadLib({fromSearch: true}), 250);
}
if ($('#q')) {
  $('#q').oninput = scheduleLibSearch;
  $('#q').addEventListener('search', scheduleLibSearch);
  $('#q').addEventListener('keydown', e => {
    if (e.key === 'Enter') { e.preventDefault(); clearTimeout(window._qt); loadLib({fromSearch: true}); }
  });
}
$$('#p-library .ph .seg .cap').forEach(b => b.onclick = () => {
  $$('#p-library .ph .seg .cap').forEach(x => x.classList.toggle('lit', x === b));
  const v = b.dataset.v;
  LIBF.hosts = v === 'hosts';
  LIBF.library = v === 'library';
  LIBF.recent = (v === 'all' || v === 'hosts' || v === 'library') ? null : +v;
  if (LIBF.hosts) { LIBF.type = null; LIBF.playlist = null; LIBF.library = false; }
  if (LIBF.library) { LIBF.type = 'music'; LIBF.playlist = null; LIBF.hosts = false; }
  loadLib();
});
(function initLibQ() {
  const wrap = $('#libAirWrap'), btn = $('#libQToggle'), panel = $('#libQPanel');
  if (!wrap || !btn) return;
  const apply = on => { wrap.classList.toggle('collapsed', !on); btn.setAttribute('aria-expanded', on ? 'true' : 'false'); if (panel) panel.hidden = !on; };
  apply(localStorage.getItem('etb-libq') !== '0');
  btn.onclick = () => { const on = btn.getAttribute('aria-expanded') !== 'true'; localStorage.setItem('etb-libq', on ? '1' : '0'); apply(on); };
})();
async function qadd(position, trackId) {
  const id = trackId || SEL;
  if (!id) { alert('Select a track first.'); return; }
  try {
    await post('/api/queue', {track_id:id, position});
    await loadQueue();
    if (typeof toastCR === 'function') toastCR(position === 0 ? 'Queued next' : 'Added to queue');
  } catch (e) { alert('Queue failed: ' + (e && e.message ? e.message : e)); }
}

/* ---------------- track rename (Edit tags / Bulk rename) ---------------- */
function selectedTrackIds() {
  const checked = $$('#tracks .tag-chk:checked').map(c => +c.dataset.id);
  if (checked.length) return checked;
  return SEL ? [SEL] : [];
}
function trackById(id) { return (window._LIBROWS || []).find(r => r.id === id); }

function closeTagModal() { const m = $('#tagModal'); if (m) m.hidden = true; }
function openTagEditor(ids, bulk) {
  ids = ids && ids.length ? ids : selectedTrackIds();
  const err = $('#tagErr'); if (err) err.textContent = '';
  if (!ids.length) { alert('Select one or more tracks first (click a row, or use the checkboxes).'); return; }
  const modal = $('#tagModal'); if (!modal) return;
  modal.hidden = false;
  const many = bulk || ids.length > 1;
  $('#tagModalTitle').textContent = many ? `Rename ${ids.length} tracks` : 'Edit tags';
  $('#tagSingle').hidden = many;
  $('#tagBulk').hidden = !many;
  modal.dataset.ids = JSON.stringify(ids);
  if (!many) {
    const r = trackById(ids[0]) || {};
    $('#tagTitle').value = r.title || '';
    $('#tagArtist').value = r.artist || '';
    setTimeout(() => $('#tagTitle').focus(), 20);
  } else {
    $('#tagArtistAll').value = '';
    $('#tagBulkList').innerHTML = ids.map(id => {
      const r = trackById(id) || {id, title:'', artist:''};
      return `<div class="tag-bulk-row" data-id="${id}"><input class="input bt" value="${esc(r.title || '')}" aria-label="Title"><input class="input ba" value="${esc(r.artist || '')}" aria-label="Artist"></div>`;
    }).join('');
  }
}
$('#editTags') && ($('#editTags').onclick = () => openTagEditor(selectedTrackIds(), false));
$('#bulkEdit') && ($('#bulkEdit').onclick = () => openTagEditor(selectedTrackIds(), true));
$('#tagCancel') && ($('#tagCancel').onclick = closeTagModal);
$('#tagModal') && ($('#tagModal').onclick = e => { if (e.target.id === 'tagModal') closeTagModal(); });
addEventListener('keydown', e => { if (e.key === 'Escape' && $('#tagModal') && !$('#tagModal').hidden) closeTagModal(); });

$('#tagForm') && ($('#tagForm').onsubmit = async e => {
  e.preventDefault();
  const ids = JSON.parse($('#tagModal').dataset.ids || '[]');
  const err = $('#tagErr'); err.textContent = '';
  let updates;
  if (!$('#tagBulk').hidden) {
    const artistAll = $('#tagArtistAll').value.trim();
    updates = $$('#tagBulkList .tag-bulk-row').map(row => ({id: +row.dataset.id, title: row.querySelector('.bt').value.trim(), artist: artistAll || row.querySelector('.ba').value.trim()}));
  } else updates = [{id: ids[0], title: $('#tagTitle').value.trim(), artist: $('#tagArtist').value.trim()}];
  if (updates.some(u => !u.title)) { err.textContent = 'Every track needs a title.'; return; }
  // only send what actually changed
  updates = updates.filter(u => { const r = trackById(u.id) || {}; return u.title !== (r.title || '') || u.artist !== (r.artist || ''); });
  if (!updates.length) { closeTagModal(); return; }
  const btn = $('#tagSave'); btn.disabled = true; let done = 0; const failed = [];
  // The live server already has PATCH /api/library/:id (the /studio phone remote uses it), so bulk = one PATCH per track.
  for (const u of updates) {
    btn.textContent = updates.length > 1 ? `Saving ${done + 1}/${updates.length}…` : 'Saving…';
    try { await post('/api/library/' + u.id, {title: u.title, artist: u.artist}, 'PATCH'); done++; }
    catch (ex) { failed.push(`${u.title}: ${ex.message || ex}`); }
  }
  btn.disabled = false; btn.textContent = 'Save names';
  if (failed.length) { err.textContent = `Saved ${done} of ${updates.length}. Not saved — ${failed.join(' · ')}`; }
  else { closeTagModal(); toastCR(done === 1 ? 'Name saved' : `${done} names saved`); }
  loadLib();
  try { setNP(await api('/api/nowplaying')); } catch (x) {}
});
function toastCR(t) { let e = $('#crToast'); if (!e) { e = document.createElement('div'); e.id = 'crToast'; e.className = 'cr-toast'; document.body.appendChild(e); }
  e.textContent = t; e.classList.add('on'); clearTimeout(e._t); e._t = setTimeout(() => e.classList.remove('on'), 2600); }
$('#qAdd').onclick = () => qadd(0); $('#qEnd').onclick = () => qadd(null);

function setUpStatus(msg, cls) {
  const el = $('#upStatus'); if (!el) return;
  el.hidden = !msg; el.textContent = msg || ''; el.className = 'up-status silk' + (cls ? ' ' + cls : '');
}
function fmtBytes(n) { return n >= 1048576 ? (n / 1048576).toFixed(1) + ' MB' : Math.max(1, Math.round(n / 1024)) + ' KB'; }
(function ensureUpJobsUI() {
  if ($('#upJobsStyle')) return;
  const css = document.createElement('style'); css.id = 'upJobsStyle';
  css.textContent = `.up-jobs{list-style:none;margin:8px 0 12px;padding:0;display:flex;flex-direction:column;gap:6px}
    .up-job{padding:8px 10px;border:1px solid rgba(255,255,255,.08);border-radius:8px;background:rgba(0,0,0,.25)}
    .up-job .up-job-h{display:flex;justify-content:space-between;gap:10px;align-items:baseline}
    .up-job .up-job-n{font-size:12px;color:#e8f4ff;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;min-width:0}
    .up-job .up-job-s{font-size:11px;color:#9ec4dd;white-space:nowrap;flex:0 0 auto}
    .up-job .up-bar{margin-top:6px;height:3px;background:rgba(255,255,255,.08);border-radius:2px;overflow:hidden}
    .up-job .up-bar>i{display:block;height:100%;width:0;background:#2F6BFF;transition:width .15s linear}
    .up-job.ok .up-bar>i{background:#3ee08a} .up-job.ok .up-job-s{color:#b9ffc9}
    .up-job.bad .up-bar>i{background:#ff6b5a} .up-job.bad .up-job-s{color:#ffb0a8}
    .up-job.analyzing .up-bar>i{background:#8ad0ff;width:100%;opacity:.7}`;
  document.head.appendChild(css);
  const st = $('#upStatus');
  if (st && !$('#upJobs')) { const ul = document.createElement('ul'); ul.id = 'upJobs'; ul.className = 'up-jobs'; st.after(ul); }
})();
function upJobRow(file) {
  let list = $('#upJobs');
  if (!list) { const st = $('#upStatus'); list = document.createElement('ul'); list.id = 'upJobs'; list.className = 'up-jobs'; if (st) st.after(list); else return {update(){}}; }
  const li = document.createElement('li'); li.className = 'up-job';
  li.innerHTML = `<div class="up-job-h"><div class="up-job-n"></div><div class="up-job-s">starting…</div></div><div class="up-bar"><i></i></div>`;
  li.querySelector('.up-job-n').textContent = file.name;
  list.prepend(li);
  const bar = li.querySelector('i'), stl = li.querySelector('.up-job-s');
  return {
    update(off, total, text, cls) {
      if (total) bar.style.width = Math.min(100, off / total * 100).toFixed(1) + '%';
      if (text) stl.textContent = text;
      li.classList.remove('ok', 'bad', 'analyzing');
      if (cls) li.classList.add(cls);
    }
  };
}
/* upload-resilience (2026-12-01): the API can be restarted/slow under load; 502/503/504 and dropped connections are
   transient. Retry with exponential backoff + jitter, never fail a file because a status poll failed. */
const UP_TRANSIENT = new Set([502, 503, 504]);
const upSleep = ms => new Promise(r => setTimeout(r, ms));
async function upApi(path, opt = {}, tries = 40, onWait) {
  if (DEMO) return api(path, opt);
  for (let i = 0; ; i++) {
    let r = null;
    try {
      r = await fetch(path, {credentials: 'same-origin', method: opt.method || 'GET', body: opt.body,
        headers: {'Content-Type': 'application/json', 'X-ETB': '1'}});
    } catch (e) { r = null; }
    if (r && r.ok) return r.json();
    if (r && r.status === 401) { document.body.classList.add('need-login'); throw new Error('auth'); }
    if (r && !UP_TRANSIENT.has(r.status)) {
      const err = new Error(((await r.text()) || '').slice(0, 200) || ('HTTP ' + r.status)); err.status = r.status; throw err;
    }
    if (i >= tries) { const err = new Error('server not answering'); err.transient = true; throw err; }
    if (onWait) onWait(i + 1);
    await upSleep(Math.min(30000, 1000 * 2 ** Math.min(i, 5)) * (0.75 + Math.random() * 0.5));
  }
}
function patchChunk(id, offset, blob, onProg) {
  return new Promise((resolve, reject) => {
    const x = new XMLHttpRequest();
    x.open('PATCH', '/api/uploads/' + id);
    x.withCredentials = true;
    x.setRequestHeader('Upload-Offset', String(offset));
    x.setRequestHeader('Content-Type', 'application/offset+octet-stream');
    x.setRequestHeader('X-ETB', '1');
    x.upload.onprogress = e => { if (e.lengthComputable && onProg) onProg(offset + e.loaded, offset + blob.size); };
    x.onload = () => {
      if (x.status === 409) { const err = new Error('offset'); err.resume = true; reject(err); return; }
      if (UP_TRANSIENT.has(x.status) || x.status === 0) { const err = new Error('server busy (' + x.status + ')'); err.resume = true; reject(err); return; }
      if (x.status < 200 || x.status >= 300) { reject(new Error((x.responseText || '').slice(0, 200) || ('upload failed ' + x.status))); return; }
      try { resolve(JSON.parse(x.responseText)); } catch (e) { reject(e); }
    };
    x.onerror = () => { const err = new Error('network'); err.resume = true; reject(err); };
    x.ontimeout = x.onabort = () => { const err = new Error('network'); err.resume = true; reject(err); };
    x.send(blob);
  });
}
async function uploadBytes(file, type, row) {
  const key = `dw.up:${file.name}:${file.size}:${file.lastModified}`;
  const chunk = 8 * 1048576;
  let st = null, saved = localStorage.getItem(key), tries = 0;
  const wait = n => row.update(0, file.size, `Server busy — retrying (${n})…`);
  if (saved) { try { st = await upApi('/api/uploads/' + saved, {}, 8, wait); } catch (e) { if (e.message === 'auth') throw e; st = null; } }
  if (!st || (st.status !== 'receiving' && st.status !== 'processing' && st.status !== 'queued')) {
    st = await upApi('/api/uploads', {method: 'POST', body: JSON.stringify({name: file.name, size: file.size, type: type || 'music'})}, 40, wait);
  }
  localStorage.setItem(key, st.id);
  const t0 = Date.now();
  while (st.status === 'receiving' && st.offset < file.size) {
    const end = Math.min(file.size, st.offset + chunk);
    const blob = file.slice(st.offset, end);
    try {
      st = await patchChunk(st.id, st.offset, blob, (loaded, totalHint) => {
        const pct = Math.min(100, Math.round(loaded / file.size * 100));
        const sp = loaded / Math.max(0.2, (Date.now() - t0) / 1000);
        const left = Math.max(0, Math.round((file.size - loaded) / Math.max(sp, 1)));
        row.update(loaded, file.size, `Uploading ${pct}% · ${fmtBytes(loaded)} / ${fmtBytes(file.size)} · ${fmtBytes(sp)}/s · ${left}s left`);
      });
      tries = 0;
    } catch (err) {
      if (!err.resume || ++tries > 40) throw err;
      row.update(st.offset || 0, file.size, `Server busy or connection dropped — resuming (${tries})…`);
      await upSleep(Math.min(30000, 1000 * 2 ** Math.min(tries, 5)) * (0.75 + Math.random() * 0.5));
      try { st = await upApi('/api/uploads/' + st.id, {}, 3); } catch (e) { if (e.message === 'auth') throw e; }
    }
  }
  return st;
}
async function watchIngest(st, file, row) {
  const t0 = Date.now(); let notFound = 0;
  while (st.status === 'processing' || st.status === 'queued' || st.status === 'receiving') {
    const waited = Date.now() - t0;
    if (waited > 3 * 3600 * 1000) {      // long queue: stop polling, but this is NOT a failure
      row.update(file.size, file.size, '⏳ queued on server — it will appear in the Library by itself', 'analyzing');
      return Object.assign({}, st, {_pending: true});
    }
    const phase = st.phase && st.phase !== 'queued' ? st.phase : (st.status === 'queued' ? 'queued' : 'analyzing');
    row.update(file.size, file.size, waited > 5 * 60 * 1000 ? `Queued on server (${phase}) — safe to leave; it finishes by itself` : `Uploaded — ${phase}…`, 'analyzing');
    await upSleep(waited > 5 * 60 * 1000 ? 10000 : 800);
    try { st = await upApi('/api/uploads/' + st.id, {}, 6); notFound = 0; }
    catch (e) {                          // a failed poll never fails the file: the server may just be restarting
      if (e.message === 'auth') throw e;
      if (e.status === 404 && ++notFound >= 5) throw new Error('upload not found on server');
      await upSleep(5000);
    }
  }
  if (st.status === 'rejected' && /^duplicate/i.test(st.reason || '')) {
    row.update(file.size, file.size, '✓ already in the library — ' + (st.reason || '').slice(0, 90), 'ok');
    return st;
  }
  if (st.status === 'rejected') throw new Error(st.reason || 'rejected');
  if (st.status !== 'done') throw new Error(st.reason || ('upload ' + (st.status || 'failed')));
  const tr = st.track || {};
  const bits = [tr.lufs != null ? tr.lufs.toFixed(1) + ' LUFS' : null, tr.bpm ? Math.round(tr.bpm) + ' BPM' : null].filter(Boolean);
  row.update(file.size, file.size, '✓ in the library' + (bits.length ? ' · ' + bits.join(' · ') : ''), 'ok');
  return st;
}
async function uploadOne(file, type, row) {
  const st = await uploadBytes(file, type, row);
  localStorage.removeItem(`dw.up:${file.name}:${file.size}:${file.lastModified}`);
  return watchIngest(st, file, row);
}
async function runPool(items, limit, fn) {
  const pending = [...items], running = new Set();
  const launch = () => {
    if (!pending.length) return Promise.resolve();
    const item = pending.shift();
    const p = Promise.resolve().then(() => fn(item)).finally(() => running.delete(p));
    running.add(p);
    const wait = running.size >= limit ? Promise.race(running) : Promise.resolve();
    return wait.then(launch);
  };
  await launch();
  await Promise.all([...running]);
}
$('#up').onchange = async e => {
  const files = [...(e.target.files || [])]; e.target.value = '';
  if (!files.length) return;
  const type = LIBF.type || 'music';
  const ok = [], bad = [];
  setUpStatus(`Uploading ${files.length} file${files.length === 1 ? '' : 's'}…`);
  const jobs = files.map(f => ({f, row: upJobRow(f)}));
  // Transfer up to 2 files at once; analysis runs in the background so the next file doesn't wait.
  await runPool(jobs, 2, async job => {
    try {
      const st = await uploadBytes(job.f, type, job.row);
      job.row.update(job.f.size, job.f.size, 'Uploaded — analyzing in the background…', 'analyzing');
      watchIngest(st, job.f, job.row).then(s => {
        localStorage.removeItem(`dw.up:${job.f.name}:${job.f.size}:${job.f.lastModified}`);
        ok.push(job.f.name);
        loadLib().catch(() => {});
      }).catch(err => {
        job.row.update(job.f.size, job.f.size, '✕ ' + (err.message || err), 'bad');
        bad.push(job.f.name + ' — ' + (err.message || err));
      });
    } catch (err) {
      job.row.update(0, job.f.size, '✕ ' + (err.message || err), 'bad');
      bad.push(job.f.name + ' — ' + (err.message || err));
    }
  });
  const analyzing = jobs.length - ok.length - bad.length;
  if (bad.length && !ok.length && !analyzing) setUpStatus('Upload failed: ' + bad.join(' · '), 'err');
  else if (bad.length) setUpStatus(`Uploaded ${ok.length}, failed ${bad.length}` + (analyzing ? `, analyzing ${analyzing}` : '') + (bad.length ? ': ' + bad.join(' · ') : ''), bad.length && !analyzing && !ok.length ? 'err' : '');
  else setUpStatus(`Uploaded ${ok.length} file${ok.length === 1 ? '' : 's'}` + (analyzing ? ` · analyzing ${analyzing} in the background` : ''), analyzing ? '' : 'ok');
  const waitDone = async () => {
    const start = Date.now();
    while (ok.length + bad.length < jobs.length && Date.now() - start < 3.2 * 3600 * 1000) await new Promise(r => setTimeout(r, 500));
    if (bad.length && !ok.length) setUpStatus('Upload failed: ' + bad.join(' · '), 'err');
    else if (bad.length) setUpStatus(`Uploaded ${ok.length}, failed ${bad.length}: ${bad.join(' · ')}`, 'err');
    else setUpStatus(`Uploaded ${ok.length} file${ok.length === 1 ? '' : 's'}: ${ok.join(', ')}`, 'ok');
    try { await loadLib(); } catch (err) {}
  };
  waitDone();
};

function fmtEta(sec) {
  if (sec == null || sec < 0) return '';
  const m = Math.round(sec / 60);
  if (m < 1) return 'now';
  return m < 60 ? 'in ' + m + 'm' : 'in ' + Math.floor(m / 60) + 'h ' + (m % 60) + 'm';
}
function upnRow(r, kind) {
  const qid = r.qid ? String(r.qid) : '';
  const canAct = !!r.qid;
  const role = kind === 'now' ? 'NOW' : (r.role === 'next' ? 'NEXT' : (r.role === 'forecast' ? 'THEN' : ''));
  const acts = canAct ? `<span class="lib-qi-acts">
      <button type="button" class="lib-qbtn" data-qact="next" data-qid="${esc(qid)}" title="Play next" aria-label="Play next: ${esc(r.title || '')}"><svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M5 5.5v13l9.5-6.5L5 5.5zm11 0h3v13h-3z"/></svg></button>
      <button type="button" class="lib-qbtn" data-qact="up" data-qid="${esc(qid)}" title="Move up" aria-label="Move up: ${esc(r.title || '')}"><svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M12 5l7 8h-4v6H9v-6H5l7-8z"/></svg></button>
      <button type="button" class="lib-qbtn" data-qact="down" data-qid="${esc(qid)}" title="Move down" aria-label="Move down: ${esc(r.title || '')}"><svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M12 19l-7-8h4V5h6v6h4l-7 8z"/></svg></button>
      <button type="button" class="lib-qbtn danger" data-qact="del" data-qid="${esc(qid)}" title="Remove from queue" aria-label="Remove from queue: ${esc(r.title || '')}"><svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M7 7h10v2H7V7zm2 3h2v8H9v-8zm4 0h2v8h-2v-8zM9 4h6l1 2h4v2H4V6h4l1-2z"/></svg></button>
    </span>` : '';
  const cls = kind === 'now' ? 'upn-now' : (r.role === 'forecast' ? 'upn-fc' : 'upn-item' + (r.role === 'next' ? ' next' : '') + (r.in_liq ? ' liq' : ''));
  const drag = canAct ? ' draggable="true" data-qid="' + esc(qid) + '"' : '';
  const tag = r.source_kind ? `<span class="upn-tag ${esc(r.source_kind)}">${esc(r.source_label || '')}</span>` : '';
  const sub = [r.artist, r.duration ? fmt(r.duration) : '', r.in_liq ? 'loaded' : '', r.eta != null && kind !== 'now' ? fmtEta(r.eta - Date.now() / 1000) : ''].filter(Boolean).join(' · ');
  return `<div class="${cls}"${drag} data-tid="${r.track_id || ''}">
      <span class="upn-role">${role}</span>
      <div class="upn-body"><div class="ttl">${esc(r.title || '—')}</div><div class="sub2">${esc(sub)}</div></div>
      ${tag}${acts}</div>`;
}
function optQueue(qid, act) {
  document.querySelectorAll('.upn').forEach(root => {
    const el = root.querySelector('[data-qid="' + qid + '"]'); if (!el) return;
    if (act === 'del') { el.remove(); return; }
    const items = [...root.querySelectorAll('.upn-item[data-qid]')], i = items.indexOf(el);
    if (act === 'next' && items.length && items[0] !== el) items[0].parentNode.insertBefore(el, items[0]);
    else if (act === 'up' && i > 0) items[i - 1].parentNode.insertBefore(el, items[i - 1]);
    else if (act === 'down' && i >= 0 && i < items.length - 1) items[i + 1].parentNode.insertBefore(el, items[i + 1].nextSibling);
  });
}
function bindQueueDrag(root) {
  if (!root) return;
  let drag = null;
  root.querySelectorAll('[data-qid]').forEach(el => {
    if (!el.classList.contains('upn-item') && !el.classList.contains('qrow') && !el.classList.contains('lib-qi')) return;
    el.ondragstart = () => { drag = el; el.classList.add('drag'); };
    el.ondragend = async () => {
      el.classList.remove('drag');
      const ids = [...root.querySelectorAll('.upn-item[data-qid], .qrow[data-qid], .lib-qi[data-qid]')].map(x => +x.dataset.qid).filter(Boolean);
      if (!ids.length) return;
      try { await api('/api/queue/order', {method:'PUT', body:JSON.stringify({order:ids})}); }
      catch (err) { alert('Queue update failed: ' + (err && err.message ? err.message : err)); }
      loadQueue();
    };
    el.ondragover = e => { e.preventDefault(); if (drag && drag !== el) { const r = el.getBoundingClientRect(); el.parentNode.insertBefore(drag, e.clientY < r.top + r.height / 2 ? el : el.nextSibling); } };
  });
  root.querySelectorAll('[data-qact]').forEach(b => {
    b.onclick = async e => {
      e.preventDefault(); e.stopPropagation();
      const ids = [...root.querySelectorAll('.upn-item[data-qid], .qrow[data-qid], .lib-qi[data-qid]')].map(x => +x.dataset.qid).filter(Boolean);
      const qid = +b.dataset.qid, act = b.dataset.qact, i = ids.indexOf(qid);
      try {
        optQueue(qid, act);   // instant on-screen move/remove; the server call + refresh below confirm it
        if (act === 'del') await api('/api/queue/' + qid, {method:'DELETE'});
        else if (act === 'next') {
          if (i > 0) { ids.splice(i, 1); ids.unshift(qid); await api('/api/queue/order', {method:'PUT', body:JSON.stringify({order:ids})}); }
        } else if (act === 'up' || act === 'down') {
          const j = i + (act === 'up' ? -1 : 1);
          if (i < 0 || j < 0 || j >= ids.length) return;
          [ids[i], ids[j]] = [ids[j], ids[i]];
          await api('/api/queue/order', {method:'PUT', body:JSON.stringify({order:ids})});
        }
        await loadQueue();
      } catch (err) { alert('Queue update failed: ' + (err && err.message ? err.message : err)); loadQueue().catch(() => {}); }
    };
  });
}
let _UPN_LAST_TID = null, _UPN_ARMED = new Set();
function noteQueuedAir(air) {
  const tid = air && air.track_id;
  if (!tid) return;
  if (_UPN_ARMED.has(tid) && tid !== _UPN_LAST_TID) {
    const who = air.source_label || 'queue';
    if (typeof toastCR === 'function') toastCR('On air now: ' + (air.title || 'track') + ' · ' + who);
    const bar = $('#libAir'); if (bar) { bar.classList.add('just-queued'); setTimeout(() => bar.classList.remove('just-queued'), 2000); }
    document.querySelectorAll('.upn-now').forEach(el => { el.classList.add('flash'); setTimeout(() => el.classList.remove('flash'), 2000); });
    _UPN_ARMED.delete(tid);
  }
  _UPN_LAST_TID = tid;
}
let _qBusy = false, _qAgain = false;
async function loadQueue() {
  if (document.hidden) return;
  if (_qBusy) { _qAgain = true; return; }
  _qBusy = true;
  try {
  let data;
  try { data = await api('/api/air/upcoming'); }
  catch (e) {
    // fallback to the DB queue only if the new endpoint is not up yet
    const q = await api('/api/queue');
    data = {now: (NP && NP.now) || {}, upcoming: (q || []).map((r, i) => ({...r, qid: r.id, role: i ? 'queued' : 'next', source_kind: 'owner', source_label: 'Owner queue'})), forecast: []};
  }
  const upcoming = data.upcoming || [], forecast = data.forecast || [], now = data.now || {};
  upcoming.filter(r => r.source_kind === 'owner' || r.source_kind === 'request').forEach(r => { if (r.track_id) _UPN_ARMED.add(r.track_id); });
  noteQueuedAir(now);
  const nQ = upcoming.filter(r => r.qid || r.source_kind === 'owner' || r.source_kind === 'mimi-break' || r.source_kind === 'mimi-show' || r.source_kind === 'request').length;
  if ($('#qInfo')) $('#qInfo').textContent = nQ ? `${nQ} QUEUED` : 'AUTODJ AFTER THIS';
  const qc = $('#libQCount'); if (qc) qc.textContent = nQ;
  const body = [
    now.title ? upnRow(now, 'now') : '',
    upcoming.map(r => upnRow(r, 'up')).join(''),
    forecast.length ? `<div class="silk" style="margin:6px 2px 2px">Auto rotation after that</div>` + forecast.slice(0, 6).map(r => upnRow(r, 'fc')).join('') : '',
    (!now.title && !upcoming.length) ? '<div class="upn-empty sub2">Queue empty — AutoDJ rotation decides what plays next.</div>' : ''
  ].join('');
  if (document.querySelector('.upn .drag')) return;   // never repaint under a row that is being dragged
  const paint = (el) => { if (!el) return; el.classList.add('upn'); el.innerHTML = body; bindQueueDrag(el); };
  paint($('#queue'));
  paint($('#libQList'));
  } finally {
    _qBusy = false;
    if (_qAgain) { _qAgain = false; loadQueue().catch(() => {}); }
  }
}

async function loadHist() {
  const h = await api('/api/history?kind=all&limit=40');
  $('#hist').innerHTML = h.map(r => `<div style="display:flex;gap:8px;padding:5px 2px;border-bottom:1px solid rgba(255,255,255,.04);align-items:center">
    <span class="num" style="color:var(--accent2);width:56px">${new Date(r.ts * 1000).toLocaleTimeString('en-GB', {timeZone:'America/Chicago', hour12:false})}</span>
    ${r.kind === 'kill' ? '<span class="tag t-live">KILL</span>' : r.kind === 'live' ? '<span class="tag t-commercial">LIVE</span>' : ''}
    <span style="flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${esc(r.kind === 'track' ? `${r.artist} – ${r.title}` : r.title)}</span>
    <span class="sub2">${r.duration ? fmt(r.duration) : ''}</span><span class="num" title="listeners">${r.listeners ?? ''}</span></div>`).join('');
}

/* ---------------- schedule (Day / 4 Days / Week / Month) ---------------- */
let CALN = 7;
$$('#calView .cap').forEach(b => b.onclick = () => { $$('#calView .cap').forEach(x => x.classList.toggle('lit', x === b)); CALN = +b.dataset.v; loadCal(); });
async function loadCal() {
  const s = await api('/api/schedule'); const D = ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'];
  const now = new Date(new Date().toLocaleString('en-US', {timeZone:'America/Chicago'}));
  const today = (now.getDay() + 6) % 7; const cal = $('#cal');
  if (CALN === 30) { // month grid
    const first = new Date(now.getFullYear(), now.getMonth(), 1); const off = (first.getDay() + 6) % 7; const days = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate();
    cal.style.gridTemplateColumns = 'repeat(7,1fr)';
    cal.innerHTML = D.map(d => `<div class="dh">${d.toUpperCase()}</div>`).join('') + Array.from({length:off + days}, (_, i) => { const dd = i - off + 1; if (dd < 1) return '<div></div>';
      const wd = D[(off + dd - 1) % 7]; const sh = s.shows.filter(x => x.description !== 'Station mix' && x.days.split(',').includes(wd));
      return `<div style="min-height:86px;padding:6px;border:1px solid rgba(0,0,0,.7);${dd === now.getDate() ? 'box-shadow:inset 0 0 0 2px var(--accent)' : ''}"><div class="silk">${dd}</div>${sh.slice(0, 4).map(x => `<div style="font-size:10.5px;margin-top:2px;padding:1px 4px;border-radius:3px;background:${x.color}55;border-left:3px solid ${x.color}">${esc(x.name)}</div>`).join('')}</div>`; }).join('');
    return;
  }
  const cols = Array.from({length:CALN}, (_, i) => (today + i) % 7);
  cal.style.gridTemplateColumns = `56px repeat(${CALN},1fr)`;
  const H = 44, dates = cols.map((d, i) => { const x = new Date(now); x.setDate(now.getDate() + i); return x; });
  cal.innerHTML = `<div class="dh"></div>` + cols.map((d, i) => `<div class="dh ${i === 0 ? 'today' : ''}">${D[d].toUpperCase()} ${dates[i].getDate()}</div>`).join('') +
    `<div class="body" style="grid-template-columns:56px repeat(${CALN},1fr)"><div>${Array.from({length:24}, (_, h) => `<div class="hr">${String(h).padStart(2, '0')}:00</div>`).join('')}</div>` +
    cols.map((d, i) => `<div class="col" style="height:${24 * H}px">${s.shows.filter(x => x.description !== 'Station mix' && x.days.split(',').includes(D[d])).map(x => {
      const live = i === 0 && s.current && s.current.id === x.id;
      return `<div class="show ${live ? 'live' : ''}" data-sid="${x.id}" title="Tap to edit" style="--sc:${x.color};top:${x.start_min / 60 * H + 2}px;height:${(x.end_min - x.start_min) / 60 * H - 4}px"><b>${esc(x.name)}</b><small>${hhmm(x.start_min)}–${hhmm(x.end_min)} · ${esc(x.host || '')}</small><br><small style="opacity:.75">▸ ${esc(x.playblock || '')}</small></div>`; }).join('')}
      ${i === 0 ? `<div class="nowline" style="top:${(now.getHours() + now.getMinutes() / 60) * H}px"></div>` : ''}</div>`).join('') + `</div>`;
  const body = cal.querySelector('.body'); body.scrollTop = Math.max(0, (now.getHours() - 3) * H);
}

/* ---------------- graphs ---------------- */
function drawGraph(cv, samples) {
  const r = devicePixelRatio || 1, w = cv.clientWidth, h = cv.clientHeight; cv.width = w * r; cv.height = h * r; const c = cv.getContext('2d'); c.scale(r, r);
  c.strokeStyle = 'rgba(92,219,255,.08)'; c.lineWidth = 1; for (let i = 1; i < 6; i++) { c.beginPath(); c.moveTo(0, h * i / 6); c.lineTo(w, h * i / 6); c.stroke(); }
  for (let i = 1; i < 24; i++) { c.beginPath(); c.moveTo(w * i / 24, 0); c.lineTo(w * i / 24, h); c.stroke(); }
  if (!samples.length) return; const mx = Math.max(10, ...samples.map(s => s.listeners)) * 1.15; const t0 = samples[0].ts, t1 = samples[samples.length - 1].ts || t0 + 1;
  const pts = samples.map(s => [(s.ts - t0) / (t1 - t0 || 1) * w, h - s.listeners / mx * (h - 10)]);
  const g = c.createLinearGradient(0, 0, 0, h); g.addColorStop(0, 'rgba(92,219,255,.45)'); g.addColorStop(1, 'rgba(47,107,255,0)');
  c.beginPath(); c.moveTo(pts[0][0], h); pts.forEach(p => c.lineTo(...p)); c.lineTo(w, h); c.fillStyle = g; c.fill();
  c.shadowColor = '#5CDBFF'; c.shadowBlur = 12; c.strokeStyle = '#9ff0ff'; c.lineWidth = 2; c.beginPath(); pts.forEach((p, i) => i ? c.lineTo(...p) : c.moveTo(...p)); c.stroke();
  let pk = 0; samples.forEach((s, i) => { if (s.listeners > samples[pk].listeners) pk = i; }); c.shadowBlur = 14; c.shadowColor = '#FFB028'; c.fillStyle = '#ffd88a';
  c.beginPath(); c.arc(pts[pk][0], pts[pk][1], 4, 0, 7); c.fill(); c.font = '700 12px Rajdhani'; c.fillText(`PEAK ${samples[pk].listeners}`, Math.min(pts[pk][0] + 8, w - 70), pts[pk][1] - 6);
}
async function loadGraph() { await document.fonts.ready; const d = await api('/api/listeners?hours=24'); drawGraph($('#g1'), d.samples); $('#gInfo').textContent = `NOW ${d.current} · PEAK ${d.peak_today}`; }
async function loadHealth() { await document.fonts.ready;
  const h = await api('/api/health'); const l = await api('/api/listeners?hours=24'); drawGraph($('#g2'), l.samples);
  const led = v => `<span><i class="led ${v ? 'on' : 'on red'}"></i> ${v ? 'OK' : 'DOWN'}</span>`;
  $('#hStream').innerHTML = `<span>Icecast</span>${led(h.icecast)}<span>Air chain</span>${led(h.liquidsoap)}<span>Mode</span><span>${h.mode.toUpperCase()}</span><span>DJ input</span><span>${h.live_connected ? 'CONNECTED' : 'idle'}</span>` +
    Object.entries(h.mounts || {}).map(([m, v]) => `<span>/${m}</span><span>${v.listeners} listeners · ${v.bitrate || ''} kbps</span>`).join('');
  $('#hSrv').innerHTML = `<span>Load</span><span>${h.load.map(x => x.toFixed(2)).join(' / ')}</span><span>Listeners</span><span>${h.listeners} (peak ${h.peak_today})</span><span>Server time</span><span>${new Date(h.time * 1000).toLocaleString('en-US', {timeZone:'America/Chicago'})}</span>`;
  const a = await api('/api/audit'); $('#hAudit').innerHTML = a.map(r => `<div class="sub2">${new Date(r.ts * 1000).toLocaleString()} · ${esc(r.actor)} · ${esc(r.action)} ${esc(r.detail)}</div>`).join('');
}
async function loadPB() { const p = await api('/api/playblocks'); $('#pbs').innerHTML = p.map(b => `<div class="box plate"><h3><i class="led on blue"></i>${esc(b.name)}</h3>${b.slots.map((s, i) => `<div class="qrow"><span class="num">${i + 1}</span><span class="tag t-${s.type}">${TYPES[s.type]}</span></div>`).join('')}</div>`).join(''); }
async function loadRules() { const r = await api('/api/rules');
  $('#rules').innerHTML = `<span>Artist no-repeat</span><span><input class="input" id="rA" type="number" value="${r.artist_min}" style="width:90px"> min</span><span>Title no-repeat</span><span><input class="input" id="rT" type="number" value="${r.title_min}" style="width:90px"> min</span><span>Album no-repeat</span><span><input class="input" id="rB" type="number" value="${r.album_min}" style="width:90px"> min</span><span>Exempt types</span><span>${r.type_exempt.map(t => `<span class="tag t-${t}">${TYPES[t]}</span>`).join(' ')}</span>`;
  $('#saveRules').onclick = () => api('/api/rules', {method:'PUT', body:JSON.stringify({artist_min:+$('#rA').value, title_min:+$('#rT').value, album_min:+$('#rB').value})}); }
async function loadEv() { const e = await api('/api/events', {silent:true}); $('#evs').innerHTML = `<tr><th>Name</th><th>When</th><th>Inserts</th><th>Enabled</th></tr>` + e.map(x => `<tr><td class="ttl">${esc(x.name)}</td><td>${x.kind === 'hourly' ? `Every hour at :${String(x.minute).padStart(2, '0')}` : new Date(x.at * 1000).toLocaleString()}</td><td><span class="tag t-${x.type}">${TYPES[x.type] || x.type}</span></td><td><i class="led ${x.enabled ? 'on' : ''}"></i></td></tr>`).join(''); }
function loadWidgets() { const o = location.origin + location.pathname.replace(/\/[^/]*$/, '');
  $('#wCode1').textContent = `<iframe src="${o}/embed/player.html" style="border:0;width:100%;max-width:520px;height:150px" allow="autoplay"></iframe>`;
  $('#wCode2').textContent = `<iframe src="${o}/embed/nowplaying.html" style="border:0;width:100%;height:96px"></iframe>\n<iframe src="${o}/embed/request.html" style="border:0;width:100%;height:420px"></iframe>`;
  $('#wLinks').innerHTML = `<span>M3U</span><a class="glow-c" href="listen.m3u">${o}/listen.m3u</a><span>PLS</span><a class="glow-c" href="listen.pls">${o}/listen.pls</a><span>MP3</span><span>${NP?.streams?.mp3 || ''}</span><span>AAC</span><span>${NP?.streams?.aac || ''}</span><span>HLS</span><span>${NP?.streams?.hls || ''}</span><span>API</span><span>${o}/api/nowplaying · ${o.replace('http', 'ws')}/ws</span>`; }
function loadSettings() { $$('#themes .cap').forEach(b => { b.classList.toggle('lit', document.body.classList.contains('theme-' + b.dataset.t)); b.onclick = () => { document.body.className = document.body.className.replace(/theme-\S+/, 'theme-' + b.dataset.t); localStorage.etbTheme = b.dataset.t; loadSettings(); }; }); }
if (localStorage.etbTheme) document.body.className = document.body.className.replace(/theme-\S+/, 'theme-' + localStorage.etbTheme);
if (P.get('theme')) document.body.className = document.body.className.replace(/theme-\S+/, 'theme-' + P.get('theme'));
$('#logout').onclick = async () => { await post('/api/logout'); location.reload(); };
$('#loginF').onsubmit = async e => { e.preventDefault();
  try {
    let r;
    if (!$('#totp').hidden) r = await post('/api/auth/totp', {code:$('#totp').value.trim()});
    else r = await post('/api/auth/login', {username:$('#user').value.trim() || 'owner', password:$('#pw').value});
    if (r && r.next === '2fa') {
      if (r.methods.includes('totp')) { $('#totp').hidden = false; $('#totp').focus(); $('#loginErr').textContent = 'Enter the 6-digit code from your authenticator app'; }
      else $('#loginErr').innerHTML = 'This account uses a passkey — sign in at <a href="studio/">/studio</a>, then come back.';
      return; }
    document.body.classList.remove('need-login'); $('#totp').hidden = true; show(location.hash.slice(1) || 'library'); if (window.mgrAfterLogin) window.mgrAfterLogin();
  } catch (x) { $('#loginErr').textContent = /429|locked/i.test(x.message) ? 'Too many attempts — wait and try again' : 'Wrong account, password or code'; } };

/* ---------------- STREAM FIX (Live Control) ---------------- */
const OPN = {rebuffer:'Rebuffer', reconnect:'Reconnect source', restart_autodj:'Restart AutoDJ', restart_icecast:'Restart Icecast', skip:'Skip bad track', safety_on:'Safety loop ON', safety_off:'Safety loop OFF'};
const fixLog = t => { const p = $('#fixLog'); p.textContent = `${new Date().toLocaleTimeString()}  ${t}\n` + p.textContent; };
async function loadFixHealth() {
  if (!$('#p-live').classList.contains('on') && !DEMO) return;
  try { const h = await api('/api/ops/health'), m = h.system.mem || {}, l = h.liquidsoap || {}, k = h.encoder_kbps || {};
    const c = (lab, val, cls = '') => `<div class="lcd ${cls}" style="padding:6px 8px"><div class="silk">${lab}</div><div class="digits ${cls === 'green' ? 'glow-g' : cls === 'amber' ? 'glow-a' : ''}" style="font-size:14px">${val}</div></div>`;
    $('#fixHealth').innerHTML = c('BUFFER', `${h.buffer.level.toUpperCase()} · ${h.buffer.burst_seconds}s`) + c('ENCODER MP3', k.stream != null ? k.stream + ' kbps' : '—', k.stream > 100 ? 'green' : 'red')
      + c('UNDERRUNS', h.log.catchup, h.log.catchup ? 'amber' : 'green') + c('CPU', `${h.system.load[0].toFixed(2)}/${h.system.cpus}`) + c('RAM', m.total_mb ? `${m.used_mb}/${m.total_mb} MB` : '—')
      + c('LISTENERS', h.listeners) + c('AIR UPTIME', l.uptime ? `${Math.floor(l.uptime / 3600)}h ${Math.floor(l.uptime % 3600 / 60)}m` : '—', l.uptime ? 'green' : 'red') + c('SAFETY', l.forced_safety ? 'FORCED' : 'standby', l.forced_safety ? 'amber' : '');
  } catch (e) { $('#fixHealth').textContent = e.message; }
}
setInterval(loadFixHealth, 3000); loadFixHealth();
setInterval(() => { if ($('#p-library') && $('#p-library').classList.contains('on') && !document.hidden) loadQueue().catch(() => {}); }, 15000);
document.addEventListener('visibilitychange', () => { if (!document.hidden && $('#p-library') && $('#p-library').classList.contains('on')) loadQueue().catch(() => {}); });
$$('#fixOps [data-op]').forEach(b => b.onclick = async () => { const op = b.dataset.op, lvl = b.dataset.level;
  const warn = op === 'restart_icecast' ? 'LAST RESORT: every listener disconnects for a few seconds (players reconnect by themselves).' : op === 'restart_autodj' ? 'The safety loop covers the restart.' : 'This is logged.';
  if (!confirm(`${OPN[op]}${lvl ? ' · ' + lvl.toUpperCase() : ''}?\n\n${warn}`)) return;
  try { const r = await post('/api/ops/' + op, {confirm:true, level:lvl}); fixLog(`${OPN[op]} ✓ ${r.result}`); } catch (e) { fixLog(`${OPN[op]} ✕ ${e.message}`); } loadFixHealth(); });
$('#autoFix').onclick = async () => { if (!confirm('AUTO FIX: rebuffer → reconnect → restart AutoDJ, stopping when the stream is healthy?')) return;
  fixLog('AUTO FIX started…'); try { const r = await post('/api/ops/autofix', {confirm:true}); r.steps.forEach(s => fixLog(`  ${s.step}: ${s.ok ? '✓' : '✕'} ${s.result}`)); fixLog(r.fixed ? 'AUTO FIX: healthy ✓' : 'AUTO FIX: still unhealthy — consider Restart Icecast'); } catch (e) { fixLog('AUTO FIX failed: ' + e.message); } loadFixHealth(); };

/* ---------------- realtime ---------------- */
function connectWS() { const ws = window.DW_LR.socket('/ws');
  ws.onmessage = e => { const m = JSON.parse(e.data);
    if (m.type === 'nowplaying') { setNP(m.data); if ($('#p-library').classList.contains('on')) loadHist(); }
    if (m.type === 'listeners') setListeners(m.data.current, m.data.peak_today, m.data.peak_all_time);
    if (m.type === 'geo' && $('#p-listeners').classList.contains('on')) loadGeo();
    if (m.type === 'kill') applyMode(m.data.mode, m.data.live_connected);
    if (m.type === 'live') { LIVE = m.data.connected; applyMode(MODE, LIVE); }
    if (m.type === 'queue' && $('#p-library').classList.contains('on')) loadQueue(); };
  ws.onclose = () => setTimeout(connectWS, 2000); }
(async () => {
  let signed = false;
  try { const me = await fetch('/api/auth/me', {credentials:'same-origin', headers:{'X-ETB':'1'}}); signed = me.ok; } catch (e) {}
  try { setNP(await api('/api/nowplaying', {silent:true})); const h = await api('/api/health', {silent:true}); $('#ledIce').className = 'led ' + (h.icecast ? 'on' : 'on red'); $('#ledLiq').className = 'led ' + (h.liquidsoap ? 'on' : 'on red'); } catch (e) {}
  connectWS();
  const dest = location.hash.slice(1) || (signed ? 'library' : 'onair');
  show(dest);
  if (signed && !String(dest).includes('library')) loadStorage().catch(() => {});
  if (P.has('killopen')) $$('.bigkill .kill').forEach(k => k.classList.add('open'));
})();

/* ---------------- listeners: counter pulse + world map ---------------- */
let LAST_LIS = null, GEO = {now:[]}, GEO_DAYS = 1, MAP_RAF = 0;
const MAPB = {lat0:84, lat1:-58};
function setListeners(cur, peak, all) {
  const box = $('#lisBox'); $('#lis').textContent = cur.toLocaleString('en-US'); $('#peak').textContent = (peak ?? 0).toLocaleString('en-US');
  if (all != null) $('#peakAll').textContent = all.toLocaleString('en-US');
  if (LAST_LIS != null && cur !== LAST_LIS) { const up = cur > LAST_LIS; box.classList.remove('join', 'leave'); void box.offsetWidth;
    box.classList.add(up ? 'join' : 'leave'); $('#lisDelta').textContent = (up ? '+' : '−') + Math.abs(cur - LAST_LIS); }
  LAST_LIS = cur;
  if ($('#gNow')) { $('#gNow').textContent = cur.toLocaleString('en-US'); $('#gPeak').textContent = (peak ?? 0).toLocaleString('en-US'); if (all != null) $('#gAll').textContent = all.toLocaleString('en-US'); }
}
const segbar = (frac, n = 22, hot = .8) => `<div class="seg">${Array.from({length:n}, (_, i) => `<i class="${i < Math.max(1, Math.round(frac * n)) ? 'on' + (i / n >= hot ? ' hot' : '') : ''}"></i>`).join('')}</div>`;
async function loadGeo() {
  const g = await api(`/api/listeners/geo?days=${GEO_DAYS}`); GEO = g;
  const mxC = Math.max(1, ...g.top_countries.map(c => c.sessions)), mxT = Math.max(1, ...g.top_cities.map(c => c.sessions)), mxR = Math.max(1, ...g.regions.map(r => r.sessions));
  const cnt = g.now.filter(p => p.lat != null).length;
  $('#mapInfo').textContent = `${g.listeners_now.toLocaleString('en-US')} LISTENING · ${cnt} CITIES · ${new Set(g.now.map(p => p.country)).size} COUNTRIES`;
  $('#gCountries').innerHTML = g.top_countries.slice(0, 7).map(c => `<div class="bar"><span class="cc">${esc(c.country)}</span><span class="nm">${esc(c.country_name)}</span>${segbar(c.sessions / mxC)}<span class="v">${c.sessions.toLocaleString('en-US')}</span></div>`).join('');
  $('#gCities').innerHTML = g.top_cities.slice(0, 7).map(c => `<div class="bar"><span class="cc">${esc(c.country)}</span><span class="nm">${esc(c.city)}</span>${segbar(c.sessions / mxT)}<span class="v">${c.sessions.toLocaleString('en-US')}</span></div>`).join('');
  $('#gRegions').innerHTML = g.regions.slice(0, 6).map(r => `<div class="bar"><span class="cc">${esc(r.continent)}</span><span class="nm">${esc(r.name)}</span>${segbar(r.sessions / mxR, 16)}<span class="v">${r.sessions.toLocaleString('en-US')}</span></div>`).join('');
  const mxH = Math.max(1, ...g.sessions_histogram.map(b => b.n)), N = 14;
  $('#gHist').innerHTML = g.sessions_histogram.map(b => `<div class="col"><span class="n">${b.n.toLocaleString('en-US')}</span><div class="stack">${Array.from({length:N}, (_, i) => `<i class="${i < Math.round(b.n / mxH * N) ? 'on' : ''}"></i>`).join('')}</div><span class="l">${esc(b.bucket)}</span></div>`).join('');
  if (!MAP_RAF) MAP_RAF = requestAnimationFrame(drawMap);
}
function mapRect() { // the dot image is object-fit:contain inside .globe — find its box
  const el = $('#globe'), W = el.clientWidth, H = el.clientHeight, ar = 1600 / 631;
  const w = Math.min(W, H * ar), h = w / ar; return {W, H, x:(W - w) / 2, y:(H - h) / 2, w, h};
}
function project(lat, lon, r) { return [r.x + (lon + 180) / 360 * r.w, r.y + (MAPB.lat0 - lat) / (MAPB.lat0 - MAPB.lat1) * r.h]; }
function drawMap(ts) {
  MAP_RAF = 0; const page = $('#p-listeners'); if (!page.classList.contains('on')) return;
  const c = $('#mapc'), r = mapRect(), dpr = devicePixelRatio || 1;
  if (c.width !== r.W * dpr) { c.width = r.W * dpr; c.height = r.H * dpr; }
  const x = c.getContext('2d'); x.setTransform(dpr, 0, 0, dpr, 0, 0); x.clearRect(0, 0, r.W, r.H);
  const t = (ts || 0) / 1000;
  // slow scan beam
  const sx = r.x + ((t * 0.06) % 1) * r.w; const gr = x.createLinearGradient(sx - 80, 0, sx, 0);
  gr.addColorStop(0, 'rgba(92,219,255,0)'); gr.addColorStop(1, 'rgba(92,219,255,.045)'); x.fillStyle = gr; x.fillRect(sx - 80, r.y, 80, r.h);
  x.fillStyle = 'rgba(160,240,255,.14)'; x.fillRect(sx, r.y, 1, r.h);
  x.globalCompositeOperation = 'lighter';
  const pts = GEO.now.filter(p => p.lat != null);
  pts.forEach((p, i) => {
    const [px, py] = project(p.lat, p.lon, r); const s = 2.2 + Math.sqrt(p.listeners) * 1.15 * (r.w / 1100);
    const ph = (t * 0.55 + i * 0.137) % 1; // expanding ring
    x.strokeStyle = `rgba(255,190,80,${0.55 * (1 - ph)})`; x.lineWidth = 1.4; x.beginPath(); x.arc(px, py, s + ph * s * 3.2, 0, 7); x.stroke();
    const br = 0.82 + 0.18 * Math.sin(t * 3 + i);
    const g = x.createRadialGradient(px, py, 0, px, py, s * 3.4); g.addColorStop(0, `rgba(255,210,120,${0.55 * br})`); g.addColorStop(.35, `rgba(255,150,30,${0.28 * br})`); g.addColorStop(1, 'rgba(255,120,0,0)');
    x.fillStyle = g; x.beginPath(); x.arc(px, py, s * 3.4, 0, 7); x.fill();
    const core = x.createRadialGradient(px, py, 0, px, py, s); core.addColorStop(0, '#fff'); core.addColorStop(.45, '#ffe2a0'); core.addColorStop(1, 'rgba(255,170,40,.9)');
    x.fillStyle = core; x.beginPath(); x.arc(px, py, s, 0, 7); x.fill();
  });
  x.globalCompositeOperation = 'source-over';
  // labels for the biggest cities (greedy placement, skip any that would collide)
  x.font = '700 11px Rajdhani'; x.textBaseline = 'middle'; const placed = [];
  pts.slice().sort((a, b) => b.listeners - a.listeners).forEach(p => { if (placed.length >= 7) return;
    const [px, py] = project(p.lat, p.lon, r); const s = 2.2 + Math.sqrt(p.listeners) * 1.15 * (r.w / 1100);
    const tx = `${p.city.toUpperCase()} · ${p.listeners}`, w = x.measureText(tx).width + 12;
    for (const [dx, dy, al] of [[1, -1, 0], [1, 1, 0], [-1, -1, 1], [-1, 1, 1]]) {
      const lx = al ? px - s - 22 - w : px + s + 22, ly = py + dy * (s + 14) - 8;
      const box = [lx, ly, w, 17]; if (lx < r.x || lx + w > r.x + r.w || ly < r.y) continue;
      if (placed.some(b => !(box[0] > b[0] + b[2] + 4 || box[0] + box[2] + 4 < b[0] || box[1] > b[1] + b[3] + 3 || box[1] + box[3] + 3 < b[1]))) continue;
      if (pts.some(q => { const [qx, qy] = project(q.lat, q.lon, r); return qx > lx - 3 && qx < lx + w + 3 && qy > ly - 3 && qy < ly + 20; })) continue;
      placed.push(box);
      x.strokeStyle = 'rgba(255,200,110,.55)'; x.lineWidth = 1; x.beginPath(); x.moveTo(px + (al ? -s : s) * .8, py + dy * s * .8); x.lineTo(al ? lx + w : lx, ly + 8.5); x.stroke();
      x.fillStyle = 'rgba(6,8,12,.78)'; x.fillRect(lx, ly, w, 17); x.fillStyle = 'rgba(255,176,40,.9)'; x.fillRect(al ? lx + w - 2 : lx, ly, 2, 17);
      x.fillStyle = '#ffe2a0'; x.shadowColor = '#ffb028'; x.shadowBlur = 6; x.fillText(tx, lx + 7, ly + 9); x.shadowBlur = 0; return; } });
  MAP_RAF = requestAnimationFrame(drawMap);
}
$('#globe')?.addEventListener('mousemove', e => { const r = mapRect(), b = $('#globe').getBoundingClientRect(), mx = e.clientX - b.left, my = e.clientY - b.top;
  const hit = GEO.now.filter(p => p.lat != null).find(p => { const [px, py] = project(p.lat, p.lon, r); return Math.hypot(px - mx, py - my) < 10 + Math.sqrt(p.listeners); });
  const tip = $('#mapTip'); if (!hit) { tip.style.display = 'none'; return; }
  tip.innerHTML = `<b>${hit.listeners}</b> listening · ${esc(hit.city)}, ${esc(hit.country_name || hit.country)}${hit.avg_minutes ? ` · avg ${hit.avg_minutes} min` : ''}`; tip.style.display = 'block'; tip.style.left = (mx + 14) + 'px'; tip.style.top = (my - 10) + 'px'; });
$$('#geoDays button').forEach(b => b.onclick = () => { $$('#geoDays button').forEach(x => x.classList.toggle('lit', x === b)); GEO_DAYS = +b.dataset.v; loadGeo(); });
if (window.DW_LR.demo) document.body.classList.add('demo');

/* UI size toggle (Compact/Normal), remembered */
(function () { const b = document.getElementById('uiSize'); if (!b) return; const root = document.documentElement;
  const paint = () => { b.textContent = 'UI size: ' + (root.classList.contains('ui-compact') ? 'Compact' : 'Normal'); };
  b.onclick = () => { const on = root.classList.toggle('ui-compact'); try { localStorage.setItem('ui.size', on ? 'compact' : 'normal'); } catch (e) {} paint(); };
  paint(); })();
