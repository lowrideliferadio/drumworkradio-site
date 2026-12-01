/* GO LIVE (air chain, kill switch, safety/autofix, live settings) and CLOCKS & RULES (dayparts, clock slots, rules, scheduled events). */
(function () {
  'use strict';
  const W = window.DWS; if (!W) return;
  const { $, $$, esc, D, toast, uid } = W, P = W.P;
  const cmd = (n, k, fb, b) => W.command(n, k, fb, b);
  const SLOT_TYPES = ['Music', 'Jingle', 'Promo', 'Station ID', 'Commercial', 'Skit', 'Host break'];
  const field = (id, label, type, extra) => '<label>' + label + '<input id="' + id + '" type="' + (type || 'text') + '" ' + (extra || '') + '></label>';
  const chk = (id, label) => '<label class="chk"><input id="' + id + '" type="checkbox"> ' + label + '</label>';

  W.modules.push(function () {
    /* ═════════ GO LIVE ═════════ */
    P.view('live', 'Live DJ controls', '<div class="grid2 wide-first"><div class="stack" id="lvL"></div><div class="stack" id="lvR"></div></div>');
    $('#lvL').innerHTML = P.win('GO LIVE', '<div class="sign" id="lvSign"><i class="led"></i><b id="lvText">AUTODJ</b><small id="lvSub"></small></div><div class="rowbtn"><button class="chip" type="button" id="lvGo">GO LIVE</button><button class="chip" type="button" id="lvBack">HAND BACK TO AUTODJ</button></div><h3 class="sub">AIR CHAIN</h3><div class="chain" id="lvChain" aria-label="Air chain"></div><p class="fine" id="lvChainNote"></p><dl class="kv" id="lvConn"></dl><p class="fine">The DJ’s source password lives on the server. It is never typed, stored or shown on this page.</p>')
      + P.win('KILL SWITCH', '<p class="fine">For emergencies. Each step is logged in the audit trail.</p><div class="rowbtn"><button class="chip" type="button" id="ksCut">CUT LIVE / MIC</button><button class="chip" type="button" id="ksOff">OFF AIR</button><button class="chip" type="button" id="ksRestore">RESTORE</button></div>');
    $('#lvR').innerHTML = P.win('SAFETY &amp; AUTOFIX', '<label class="chk"><input id="lvSafe" type="checkbox"> SAFETY LOOP — play a safe loop if the source drops</label><div class="two"><label>MODE<select id="lvMode"><option value="normal">NORMAL</option><option value="safe">SAFE (clean only)</option><option value="max">MAX (everything)</option></select></label><span></span></div><div class="rowbtn"><button class="chip" type="button" id="lvFix">AUTOFIX</button><button class="chip" type="button" id="lvBad">SKIP BAD TRACK</button><button class="chip" type="button" id="lvRec">RECONNECT SOURCE</button></div><div class="rowbtn"><button class="chip" type="button" id="lvRAuto">RESTART AUTODJ</button><button class="chip" type="button" id="lvRIce">RESTART ICECAST</button></div><p class="fine">AUTOFIX asks the Boss to run the safe repairs on its allowlist. It never restarts Icecast by itself.</p>')
      + P.win('LIVE SETTINGS', '<form class="form" id="lvForm" autocomplete="off">' + chk('lcAllow', 'ALLOW LIVE DJ INPUT') + '<div class="two">' + field('lcDown', 'DUCK DOWN (sec)', 'number', 'step="0.1" min="0" max="10"') + field('lcUp', 'DUCK UP (sec)', 'number', 'step="0.1" min="0" max="10"') + '</div><div class="two">' + field('lcHold', 'HOLD (ms)', 'number', 'step="50" min="0" max="5000"') + chk('lcBack', 'AUTO HAND-BACK') + '</div><div class="two">' + field('lcHost', 'DJ HOST', 'text', 'placeholder="set when server exists"') + field('lcPort', 'PORT', 'number') + '</div><div class="two">' + field('lcMount', 'MOUNT', 'text') + field('lcUser', 'USERNAME', 'text') + '</div><div class="rowbtn"><button class="chip" type="submit">SAVE DRAFT</button><button class="chip" type="button" id="lcPub">PUBLISH TO STATION</button></div></form>' + P.hint() + '<p class="fine">Not built yet (needs the audio server): mic effects, SFX pads and group chat between hosts. See PARITY.md.</p>');

    const stt = () => P.cur();
    const renderLive = () => {
      const s = stt(), live = !!(s && s.liveDj && s.liveDj.connected), H = (s && s.health) || {};
      $('#lvSign').classList.toggle('sim', live && P.sim()); $('#lvSign').classList.toggle('live', live && !P.sim());
      $('#lvText').textContent = !s ? 'NOT CONNECTED' : live ? (P.sim() ? 'SIM · LIVE DJ' : 'LIVE DJ') : 'AUTODJ';
      $('#lvSub').textContent = !s ? 'no station connected' : live ? (s.liveDj.name || 'a DJ is on the air') : 'the automatic playlist is on air';
      const node = (name, st) => '<span class="node ' + (st === 'ok' ? 'ok' : st ? 'bad' : '') + '"><i class="led"></i>' + name + '</span>';
      const hs = (k) => (H[k] && typeof H[k] === 'object' ? H[k].s : H[k]);
      $('#lvChain').innerHTML = node('DJ SOFTWARE', s ? (live ? 'ok' : 'idle') : null) + '<b>→</b>' + node('LIVE INPUT', hs('live') === 'idle' ? 'idle' : hs('live')) + '<b>→</b>' + node('AUTODJ + DUCK', hs('autodj')) + '<b>→</b>' + node('ICECAST', hs('icecast')) + '<b>→</b>' + node('LISTENERS', s ? (hs('icecast') === 'ok' ? 'ok' : 'down') : null);
      $('#lvChainNote').textContent = s ? (P.sim() ? 'SIM: lights come from the demo engine.' : 'Lights come from the station’s own report.') : 'NOT CONNECTED — every light is off because nothing reports.';
      const c = D.liveCfg; $('#lvConn').innerHTML = [['SERVER', c.djHost || 'not set'], ['PORT', c.djPort], ['MOUNT', c.djMount], ['USER', c.djUser]].map(([k, v]) => '<div><dt>' + k + '</dt><dd class="' + (v === 'not set' ? 'empty' : '') + '">' + esc(String(v)) + '</dd></div>').join('');
      $('#lvSafe').checked = !!(s && s.safetyLoop); $('#lvMode').value = (s && s.mode) || 'normal';
    };
    const lc = D.liveCfg;
    const fillCfg = () => { const c = D.liveCfg; $('#lcAllow').checked = !!c.allowed; $('#lcDown').value = c.duckDown; $('#lcUp').value = c.duckUp; $('#lcHold').value = c.hold; $('#lcBack').checked = !!c.handback; $('#lcHost').value = c.djHost; $('#lcPort').value = c.djPort; $('#lcMount').value = c.djMount; $('#lcUser').value = c.djUser; };
    fillCfg();
    $('#lvForm').addEventListener('submit', (e) => { e.preventDefault(); Object.assign(D.liveCfg, { allowed: $('#lcAllow').checked, duckDown: +$('#lcDown').value, duckUp: +$('#lcUp').value, hold: +$('#lcHold').value, handback: $('#lcBack').checked, djHost: $('#lcHost').value.trim(), djPort: +$('#lcPort').value, djMount: $('#lcMount').value.trim(), djUser: $('#lcUser').value.trim() }); P.saved('liveCfg'); renderLive(); });
    $('#lcPub').addEventListener('click', () => W.publish('liveCfg'));
    $('#lvGo').addEventListener('click', () => { if (!D.liveCfg.allowed) return toast('Live DJ input is switched off in LIVE SETTINGS.'); cmd('GO LIVE', 'live-go', '/control/live', { action: 'go' }); });
    $('#lvBack').addEventListener('click', () => cmd('HAND BACK', 'live-handback', '/control/live', { action: 'handback' }));
    $('#ksCut').addEventListener('click', () => cmd('KILL: CUT LIVE', 'killswitch', '/control/killswitch', { level: 'cut-live' }));
    P.arm($('#ksOff'), 'CONFIRM: GO OFF AIR', () => cmd('KILL: OFF AIR', 'killswitch', '/control/killswitch', { level: 'off-air' }));
    $('#ksRestore').addEventListener('click', () => cmd('KILL: RESTORE', 'killswitch', '/control/killswitch', { level: 'restore' }));
    $('#lvSafe').addEventListener('change', (e) => cmd('SAFETY LOOP', 'safety-loop', '/control/safety-loop', { on: e.target.checked }));
    $('#lvMode').addEventListener('change', (e) => cmd('MODE', 'mode', '/control/mode', { mode: e.target.value }));
    $('#lvFix').addEventListener('click', () => cmd('AUTOFIX', 'autofix', '/control/autofix', {}));
    $('#lvBad').addEventListener('click', () => cmd('SKIP BAD TRACK', 'skip-bad', '/control/skip', { bad: true }));
    $('#lvRec').addEventListener('click', () => cmd('RECONNECT SOURCE', 'reconnect', '/control/reconnect', {}));
    $('#lvRAuto').addEventListener('click', () => cmd('RESTART AUTODJ', 'restart-autodj', '/control/restart-autodj', {}));
    P.arm($('#lvRIce'), 'CONFIRM: DROP LISTENERS', () => cmd('RESTART ICECAST', 'restart-icecast', '/control/restart-icecast', { confirm: true }));
    P.live(() => { const s = stt(); return s ? JSON.stringify([s.liveDj, s.safetyLoop, s.mode, s.health && Object.keys(s.health).map((k) => (s.health[k].s || s.health[k]))]) + P.sim() : 'x' + P.sim(); }, renderLive);

    /* ═════════ CLOCKS & RULES ═════════ */
    P.view('clocks', 'Clocks, dayparts and rules', '<div class="grid2 wide-first"><div class="stack" id="ckL"></div><div class="stack" id="ckR"></div></div>');
    $('#ckL').innerHTML = P.win('CLOCKS (WHAT PLAYS, IN ORDER)', '<div class="rowbtn"><select id="ckSel" aria-label="Clock"></select><button class="chip" type="button" id="ckNew">NEW CLOCK</button></div><div id="ckName"></div><div class="slots" id="ckSlots" aria-label="Clock slots"></div><p class="fine" id="ckSum"></p><div class="rowbtn" id="ckAdd"></div><div class="rowbtn"><button class="chip" type="button" id="ckPop">REMOVE LAST</button><button class="chip" type="button" id="ckDup">DUPLICATE</button><button class="chip" type="button" id="ckDel">DELETE CLOCK</button></div><p class="fine">A clock is a repeating pattern. “Music, Music, Sweeper, …” The station walks it slot by slot and picks a track for each, honoring the rules on the right. A “Host break” slot lets a host talk.</p>')
      + P.win('DAYPARTS (WHICH CLOCK WHEN)', '<ul class="items" id="dpList"></ul><form class="form" id="dpForm" autocomplete="off"><div class="two">' + field('dpName', 'NAME', 'text', 'maxlength="24" required placeholder="e.g. Drive time"') + '<label>CLOCK<select id="dpClock"></select></label></div><fieldset class="days"><legend>DAYS</legend><div id="dpDays"></div></fieldset><div class="two">' + field('dpStart', 'START', 'time', 'value="06:00" required') + field('dpEnd', 'END (24:00 ok)', 'text', 'value="19:00" required pattern="\\d{1,2}:\\d\\d"') + '</div><div class="rowbtn"><button class="chip" type="submit">ADD DAYPART</button><button class="chip" type="button" id="dpPub">PUBLISH</button></div></form><p class="fine" id="dpWarn" role="status"></p>' + P.hint());
    $('#ckR').innerHTML = P.win('ROTATION RULES', '<form class="form" id="ruForm" autocomplete="off"><div class="two">' + field('ruSA', 'ARTIST SEPARATION (min)', 'number', 'min="0" max="600"') + field('ruST', 'TITLE SEPARATION (min)', 'number', 'min="0" max="1440"') + '</div><div class="two">' + field('ruSB', 'ALBUM SEPARATION (min)', 'number', 'min="0" max="600"') + field('ruCA', 'MAX / ARTIST / 24 H', 'number', 'min="0" max="99"') + '</div><div class="two">' + field('ruCT', 'MAX / TITLE / 24 H', 'number', 'min="0" max="99"') + field('ruNM', 'MAX NON-MUSIC IN A ROW', 'number', 'min="0" max="9"') + '</div><div class="two">' + field('ruSG', 'SONGS BETWEEN BREAKS', 'number', 'min="0" max="9"') + field('ruLU', 'TARGET LOUDNESS (LUFS)', 'number', 'step="0.5" min="-24" max="-8"') + '</div><div class="two">' + field('ruXS', 'EXPLICIT OK FROM', 'time') + field('ruXE', 'EXPLICIT OK UNTIL', 'time') + '</div>' + chk('ruT10', 'QUEUE SHOWS 10 MIN AHEAD (T-10)') + chk('ruCut', 'CUT TO SHOW AT ITS START TIME') + '<div class="rowbtn"><button class="chip" type="submit">SAVE DRAFT</button><button class="chip" type="button" id="ruPub">PUBLISH</button><button class="chip" type="button" id="ruChk">CHECK THE RULES</button></div></form><ul class="items" id="ruWarn"></ul>')
      + P.win('SCHEDULED EVENTS', '<ul class="items" id="evList"></ul><form class="form" id="evForm" autocomplete="off">' + field('evName', 'NAME', 'text', 'maxlength="40" required placeholder="e.g. Top-of-hour ID"') + '<div class="two">' + field('evAt', 'AT (minute “00”, or “show-start -7”)', 'text', 'maxlength="20" required value="00"') + '<label>KIND<select id="evKind"><option>Station ID</option><option>Show intro</option><option>Promo</option><option>Jingle</option><option>Commercial</option><option>Skit</option></select></label></div><label>POOL (FOLDER)<select id="evPool"></select></label><div class="rowbtn"><button class="chip" type="submit">ADD EVENT</button><button class="chip" type="button" id="evPub">PUBLISH</button></div></form>');

    let selClock = D.clocks[0] && D.clocks[0].id;
    const clk = () => D.clocks.find((c) => c.id === selClock) || D.clocks[0];
    const typeCls = (t) => 't' + SLOT_TYPES.indexOf(t);
    function renderClocks() {
      const cs = D.clocks; if (!cs.find((c) => c.id === selClock)) selClock = cs[0] && cs[0].id;
      $('#ckSel').innerHTML = cs.map((c) => '<option value="' + esc(c.id) + '"' + (c.id === selClock ? ' selected' : '') + '>' + esc(c.name) + ' (' + c.slots.length + ' slots)</option>').join('') || '<option>(none)</option>';
      const c = clk(); if (!c) { $('#ckSlots').innerHTML = ''; $('#ckName').innerHTML = ''; return; }
      $('#ckName').innerHTML = '<label class="form-one">CLOCK NAME<input id="ckNameIn" maxlength="24" value="' + esc(c.name) + '"></label>';
      $('#ckNameIn').addEventListener('change', (e) => { c.name = e.target.value.trim() || c.name; P.saved('clocks', 'Clock renamed (draft).'); renderClocks(); renderDaypartsList(); });
      $('#ckSlots').innerHTML = c.slots.map((t, i) => '<button type="button" class="slot ' + typeCls(t) + '" data-i="' + i + '" title="Click to remove this slot" aria-label="Slot ' + (i + 1) + ': ' + esc(t) + '. Click to remove."><small>' + (i + 1) + '</small>' + esc(t === 'Station ID' ? 'ID' : t === 'Commercial' ? 'AD' : t === 'Host break' ? 'HOST' : t.slice(0, 5).toUpperCase()) + '</button>').join('');
      const cnt = {}; c.slots.forEach((t) => { cnt[t] = (cnt[t] || 0) + 1; });
      const music = cnt.Music || 0, tot = c.slots.length || 1;
      $('#ckSum').textContent = c.slots.length + ' slots · ' + Object.keys(cnt).map((k) => cnt[k] + ' ' + k).join(', ') + ' · ' + Math.round(music / tot * 100) + '% music';
      $('#ckAdd').innerHTML = SLOT_TYPES.map((t) => '<button class="chip" type="button" data-add="' + esc(t) + '">+ ' + esc(t.toUpperCase()) + '</button>').join('');
    }
    $('#ckSel').addEventListener('change', (e) => { selClock = e.target.value; renderClocks(); });
    P.on($('#ckSlots'), 'click', '[data-i]', (b) => { const c = clk(); c.slots.splice(+b.dataset.i, 1); P.saved('clocks', 'Slot removed (draft).'); renderClocks(); });
    P.on($('#ckAdd'), 'click', '[data-add]', (b) => { const c = clk(); if (!c) return; if (c.slots.length >= 60) return toast('A clock can hold up to 60 slots.'); c.slots.push(b.dataset.add); P.saved('clocks', 'Slot added (draft).'); renderClocks(); });
    $('#ckPop').addEventListener('click', () => { const c = clk(); if (c) { c.slots.pop(); P.saved('clocks'); renderClocks(); } });
    $('#ckNew').addEventListener('click', () => { const c = { id: uid(), name: 'New clock', pool: 'clean', slots: ['Music', 'Music', 'Jingle', 'Music', 'Music', 'Station ID'] }; D.clocks.push(c); selClock = c.id; P.saved('clocks', 'New clock added (draft).'); renderClocks(); renderDaypartsList(); });
    $('#ckDup').addEventListener('click', () => { const c = clk(); if (!c) return; const n = JSON.parse(JSON.stringify(c)); n.id = uid(); n.name = c.name + ' copy'; D.clocks.push(n); selClock = n.id; P.saved('clocks'); renderClocks(); renderDaypartsList(); });
    P.arm($('#ckDel'), 'CONFIRM DELETE', () => { const c = clk(); if (!c) return; if (D.dayparts.some((d) => d.clock === c.id)) return toast('A daypart still uses this clock. Point it at another clock first.'); if (D.clocks.length < 2) return toast('Keep at least one clock.'); D.clocks = D.clocks.filter((x) => x.id !== c.id); selClock = D.clocks[0].id; P.saved('clocks', 'Clock deleted (draft).'); renderClocks(); renderDaypartsList(); });

    /* dayparts */
    const dayBox = $('#dpDays'); dayBox.className = 'daychips'; dayBox.innerHTML = W.DAYS.map((d, i) => '<button type="button" class="chip" data-day="' + i + '" aria-pressed="true" aria-label="' + d + '">' + W.DL[i] + '</button>').join('');
    P.on(dayBox, 'click', '[data-day]', (b) => b.setAttribute('aria-pressed', String(b.getAttribute('aria-pressed') !== 'true')));
    function renderDaypartsList() {
      const dcl = $('#dpClock'), keep = dcl.value; dcl.innerHTML = D.clocks.map((c) => '<option value="' + esc(c.id) + '">' + esc(c.name) + '</option>').join(''); if (keep) dcl.value = keep;
      $('#dpList').innerHTML = D.dayparts.length ? D.dayparts.map((d) => '<li><span class="t"><b>' + esc(d.name) + ' → ' + esc((D.clocks.find((c) => c.id === d.clock) || {}).name || '?') + '</b><span>' + (d.days.length === 7 ? 'Every day' : d.days.map((x) => W.DAYS[x]).join(' ')) + ' · ' + esc(d.start) + '–' + esc(d.end) + '</span></span><span class="act"><button class="chip" type="button" data-dpdel="' + esc(d.id) + '" aria-label="Delete daypart">✕</button></span></li>').join('') : '<li class="empty">No dayparts — every hour will use the first clock.</li>';
      const tm = (t) => { const [h, m] = String(t).split(':').map(Number); return h * 60 + (m || 0); };
      const gaps = []; for (let day = 0; day < 7; day++) { let all = true; for (let h = 0; h < 48; h++) { const m = h * 30; const hit = D.dayparts.some((d) => { if (!d.days.includes(day)) return false; const st = tm(d.start), en = d.end === '24:00' ? 1440 : tm(d.end); return st <= en ? m >= st && m < en : m >= st || m < en; }); if (!hit) { all = false; break; } } if (!all) gaps.push(W.DAYS[day]); }
      $('#dpWarn').textContent = gaps.length ? 'Gap: nothing covers part of ' + gaps.join(', ') + ' — those hours fall back to the first clock.' : D.dayparts.length ? 'Every half-hour of the week is covered.' : '';
    }
    P.on($('#dpList'), 'click', '[data-dpdel]', (b) => { D.dayparts = D.dayparts.filter((d) => d.id !== b.dataset.dpdel); P.saved('dayparts'); renderDaypartsList(); });
    $('#dpForm').addEventListener('submit', (e) => { e.preventDefault(); const days = $$('#dpDays [aria-pressed=true]').map((i) => +i.dataset.day); if (!days.length) return toast('Pick at least one day.'); D.dayparts.push({ id: uid(), name: $('#dpName').value.trim(), days, start: $('#dpStart').value, end: $('#dpEnd').value, clock: $('#dpClock').value }); $('#dpName').value = ''; P.saved('dayparts', 'Daypart added (draft).'); renderDaypartsList(); });
    $('#dpPub').addEventListener('click', () => { W.publish('dayparts'); W.publish('clocks'); });

    /* rules */
    const fillRules = () => { const r = D.rules; $('#ruSA').value = r.sepArtist; $('#ruST').value = r.sepTitle; $('#ruSB').value = r.sepAlbum; $('#ruCA').value = r.capArtist24; $('#ruCT').value = r.capTitle24; $('#ruNM').value = r.maxNonMusicRun; $('#ruSG').value = r.songsBetween; $('#ruLU').value = r.targetLufs; $('#ruXS').value = r.explicitStart; $('#ruXE').value = r.explicitEnd; $('#ruT10').checked = !!r.t10; $('#ruCut').checked = !!r.cutOnStart; };
    $('#ruForm').addEventListener('submit', (e) => { e.preventDefault(); Object.assign(D.rules, { sepArtist: +$('#ruSA').value, sepTitle: +$('#ruST').value, sepAlbum: +$('#ruSB').value, capArtist24: +$('#ruCA').value, capTitle24: +$('#ruCT').value, maxNonMusicRun: +$('#ruNM').value, songsBetween: +$('#ruSG').value, targetLufs: +$('#ruLU').value, explicitStart: $('#ruXS').value, explicitEnd: $('#ruXE').value, t10: $('#ruT10').checked, cutOnStart: $('#ruCut').checked }); P.saved('rules', 'Rules saved (draft). The demo engine uses them from the next pick.'); W.emit('draft'); });
    $('#ruPub').addEventListener('click', () => W.publish('rules'));
    $('#ruChk').addEventListener('click', () => { const out = W.boss ? W.boss.checkRules() : []; $('#ruWarn').innerHTML = out.length ? out.map((o) => '<li><span class="t"><b>' + esc(o.title) + '</b><span>' + esc(o.detail) + '</span></span></li>').join('') : '<li class="empty">No problems found with the current library and rules.</li>'; });

    /* events */
    function renderEvents() {
      $('#evPool').innerHTML = D.folders.map((f) => '<option>' + esc(f.name) + '</option>').join('');
      $('#evList').innerHTML = D.events.length ? D.events.map((e) => '<li' + (e.on ? '' : ' class="off"') + '><span class="t"><b>' + esc(e.name) + '</b><span>' + esc(e.kind) + ' · at ' + esc(e.at) + ' · pool ' + esc(e.pool) + (e.ex ? ' · sample' : '') + '</span></span><span class="act"><button class="chip" type="button" data-evon="' + esc(e.id) + '">' + (e.on ? 'ON' : 'OFF') + '</button><button class="chip" type="button" data-evdel="' + esc(e.id) + '" aria-label="Delete">✕</button></span></li>').join('') : '<li class="empty">No scheduled events.</li>';
    }
    P.on($('#evList'), 'click', '[data-evon],[data-evdel]', (b) => { if (b.dataset.evdel) D.events = D.events.filter((e) => e.id !== b.dataset.evdel); else { const e = D.events.find((x) => x.id === b.dataset.evon); e.on = !e.on; } P.saved('events'); renderEvents(); });
    $('#evForm').addEventListener('submit', (e) => { e.preventDefault(); D.events.push({ id: uid(), name: $('#evName').value.trim(), at: $('#evAt').value.trim(), days: [0, 1, 2, 3, 4, 5, 6], kind: $('#evKind').value, pool: $('#evPool').value, on: true }); $('#evName').value = ''; P.saved('events', 'Event added (draft).'); renderEvents(); });
    $('#evPub').addEventListener('click', () => W.publish('events'));
    P.hint = P.hint;
    const renderAllOps = () => { renderClocks(); renderDaypartsList(); fillRules(); renderEvents(); };
    renderAllOps();
    W.on('draft', () => { renderClocks(); renderDaypartsList(); renderEvents(); });
  });
})();
