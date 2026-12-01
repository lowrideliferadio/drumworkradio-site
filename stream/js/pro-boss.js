/* BOSS — the station manager panel.
   NOT CONNECTED / DEMO ENGINE: a rules-based checker (plain if/then code in this file, NO AI) reads your local drafts and the simulated station,
   proposes fixes and answers a few kinds of question from that data. Every reply is labeled DEMO RULES.
   CONNECTED: chat goes to POST /boss/chat and actions to POST /boss/action on the real server (see API-CONTRACT.md). */
(function () {
  'use strict';
  const W = window.DWS; if (!W) return;
  const { $, $$, esc, D, toast, uid, LS } = W, P = W.P;
  const sev = { crit: 3, warn: 2, info: 1 };
  const avg = (type) => { const a = D.library.filter((x) => x.on && x.type === type); return a.length ? a.reduce((s, x) => s + x.len, 0) / a.length : (type === 'Music' ? 210 : 15); };

  /* ───────── analysis ───────── */
  function analyze() {
    const out = [], add = (o) => out.push(o), R = D.rules, st = P.cur(), H = (st && st.health) || {};
    const hs = (k) => (H[k] && typeof H[k] === 'object' ? H[k].s : H[k]);
    const music = D.library.filter((x) => x.on && x.type === 'Music' && (D.folders.find((f) => f.name === x.folder) || { on: true }).on !== false);
    const artists = [...new Set(music.map((x) => x.artist))];
    /* health */
    if (st) {
      if (hs('hosts') && hs('hosts') !== 'ok' && hs('hosts') !== 'idle') add({ id: 'hosts', scope: 'health', sev: 'warn', title: 'Host voice service is ' + hs('hosts'), detail: (H.hosts && H.hosts.note) || 'The hosts service is not answering normally.', fix: { allow: 'restart_hosts', label: 'Restart the hosts service', run: 'restart_hosts' } });
      ['icecast', 'autodj', 'api'].forEach((k) => { if (H[k] && hs(k) !== 'ok') add({ id: 'svc-' + k, scope: 'health', sev: 'crit', title: k.toUpperCase() + ' is ' + hs(k), detail: 'This is part of the air chain. ' + (k === 'icecast' ? 'Restarting Icecast drops listeners, so the Boss will not do it on its own — use HEALTH › Restart Icecast.' : 'Try AutoDJ restart from GO LIVE.'), fix: null }); });
      if (st.killSwitch === 'offair') add({ id: 'kill', scope: 'health', sev: 'warn', title: 'Kill switch is holding the station OFF AIR', detail: 'Press RESTORE on GO LIVE when you are ready.', fix: null });
      if (st.queue && st.queue.length < 3 && st.onAir) add({ id: 'q', scope: 'health', sev: 'warn', title: 'Queue is short (' + st.queue.length + ')', detail: 'Fewer than 3 items are queued.', fix: { allow: 'queue_fill', label: 'Refill the queue from the clock', run: 'queue_fill' } });
    }
    const bk = W.engine && W.isSim() ? W.engine.backup() : null;
    if (bk && !bk.last) add({ id: 'backup', scope: 'health', sev: 'info', title: 'No backup has run yet', detail: 'The nightly backup timer has no successful run on record (demo).', fix: { allow: 'backup', label: 'Run a backup now', run: 'backup' } });
    /* library / rules */
    if (!music.length) add({ id: 'nomusic', scope: 'library', sev: 'crit', title: 'No playable music in the library', detail: 'Every music slot will be empty. Add tracks or enable a folder.', fix: null });
    else {
      const needArt = Math.ceil(R.sepArtist / 3.7);
      if (R.sepArtist > 0 && artists.length * 3.7 < R.sepArtist) add({ id: 'sepA', scope: 'rules', sev: 'warn', title: 'Artist separation can’t be met', detail: R.sepArtist + ' min of separation needs about ' + needArt + ' different artists; the library has ' + artists.length + '. The station will relax the rule to keep playing.', fix: { allow: 'adjust_separation', label: 'Lower artist separation to ' + Math.max(0, Math.floor(artists.length * 3.7 * 0.8)) + ' min', run: 'sepA', val: Math.max(0, Math.floor(artists.length * 3.7 * 0.8)) } });
      if (R.sepTitle > 0 && music.length * 3.7 < R.sepTitle) add({ id: 'sepT', scope: 'rules', sev: 'warn', title: 'Title separation is longer than the whole rotation', detail: R.sepTitle + ' min of title separation but only about ' + Math.floor(music.length * 3.7) + ' min of music. Songs will repeat sooner than the rule says.', fix: { allow: 'adjust_separation', label: 'Lower title separation to ' + Math.floor(music.length * 3.7 * 0.7) + ' min', run: 'sepT', val: Math.floor(music.length * 3.7 * 0.7) } });
      if (R.capTitle24 > 0 && music.length * R.capTitle24 < 24 * 60 / 3.7 * 0.5) add({ id: 'capT', scope: 'rules', sev: 'info', title: 'Daily title cap may run the library dry', detail: music.length + ' songs × ' + R.capTitle24 + ' plays per day is less than half a day of airtime.', fix: null });
    }
    if (R.targetLufs < -16 || R.targetLufs > -12) add({ id: 'lufs', scope: 'rules', sev: 'info', title: 'Loudness target is unusual', detail: 'Most streams aim near -14 LUFS. You have ' + R.targetLufs + '.', fix: null });
    /* clocks need pools */
    const used = {}; D.clocks.forEach((c) => c.slots.forEach((t) => { used[t] = (used[t] || 0) + 1; }));
    const thin = [];
    Object.keys(used).forEach((t) => {
      if (t === 'Host break') { if (!D.hosts.some((h) => h.on)) add({ id: 'nohost', scope: 'library', sev: 'info', title: 'Clocks have host breaks but no host is enabled', detail: 'Host-break slots are skipped. Enable a host on HOSTS (needs a voice engine on the server to be real).', fix: null }); return; }
      const n = D.library.filter((x) => x.on && x.type === t).length;
      if (!n) add({ id: 'gap-' + t, scope: 'library', sev: 'warn', title: 'No “' + t + '” items for the clocks', detail: 'A clock asks for ' + t + ' ' + used[t] + ' times per round of each clock, but nothing of that type is enabled.', fix: null });
      else if (t !== 'Music' && n < 3) thin.push(t + ' (' + n + ')');
    });
    if (thin.length) add({ id: 'thin', scope: 'library', sev: 'info', title: 'Thin pools: ' + thin.join(', '), detail: 'With so few items they will repeat often. Add a few more of each.', fix: null });
    /* folder caps vs demand */
    const slotsPerDay = (() => { const c = D.clocks[0]; if (!c || !c.slots.length) return 0; const secs = c.slots.reduce((a, t) => a + avg(t === 'Host break' ? 'Skit' : t), 0); return 86400 / (secs / c.slots.length); })();
    const tight = []; D.folders.forEach((f) => { if (!f.capDay || f.type === 'Music') return; const c = D.clocks[0]; const frac = c ? c.slots.filter((t) => t === f.type).length / (c.slots.length || 1) : 0; const need = Math.round(slotsPerDay * frac); if (frac && f.capDay < need * 0.7) tight.push(f.name + ' ' + f.capDay + '/day vs ~' + need); });
    if (tight.length) add({ id: 'caps', scope: 'rules', sev: 'info', title: 'Folder caps are below what the clock asks for', detail: tight.join(' · ') + '. Once a cap is reached those slots are skipped.', fix: null });
    /* schedule */
    const dh = D.schedule.filter((s) => { const h = s.host && D.hosts.find((x) => x.id === s.host); return h && !h.on; });
    if (dh.length) add({ id: 'showhost', scope: 'sched', sev: 'info', title: dh.length + ' show(s) use a disabled host', detail: dh.map((s) => s.name).join(', ') + ' will run music-only until a host is enabled.', fix: null });
    const toM = (t) => { const [h, m] = t.split(':').map(Number); return h * 60 + m; };
    for (let i = 0; i < D.schedule.length; i++) for (let j = i + 1; j < D.schedule.length; j++) { const a = D.schedule[i], b = D.schedule[j]; if (!a.days.some((d) => b.days.includes(d))) continue; if (toM(a.start) < toM(b.end) && toM(b.start) < toM(a.end)) add({ id: 'ov-' + a.id + b.id, scope: 'sched', sev: 'warn', title: 'Shows overlap: ' + a.name + ' / ' + b.name, detail: 'Two shows claim the same hour on at least one day. Fix times on SCHEDULE.', fix: null }); }
    /* engine facts */
    const E = W.isSim() && W.engine && W.engine.state;
    if (E) { if (E.relaxed.sep) add({ id: 'relaxed', scope: 'rules', sev: 'warn', title: 'Separation was relaxed ' + E.relaxed.sep + '×', detail: 'The picker could not find an eligible song under the separation rules and had to bend them (simulation).', fix: null }); (E.alerts || []).filter((a) => !a.cleared && a.key !== 'hosts-lag').forEach((a) => add({ id: 'al-' + a.id, scope: 'health', sev: a.sev, title: a.title, detail: a.detail, fix: null })); }
    out.sort((a, b) => sev[b.sev] - sev[a.sev]); return out;
  }
  function gaps() { return analyze().filter((o) => o.scope === 'library' || /pool|night/.test(o.title)).concat((() => { const r = []; if (D.clocks.some((c) => c.pool === 'night') && !D.promos.some((p) => p.pool === 'night' && p.on)) r.push({ title: 'The evening clock uses the NIGHT pool but no night spots exist', detail: 'Add a spot with pool = NIGHT.' }); const spec = D.promos.filter((p) => p.day !== 'shared' && p.on); if (spec.length) { const miss = W.DAYS.filter((d, i) => !spec.some((p) => p.day === i)); if (miss.length) r.push({ title: 'Weekly set has no day-specific spot on ' + miss.join(', '), detail: 'Those days will only get shared spots.' }); } const com = D.promos.filter((p) => p.kind === 'Commercial' && p.on).length; if (com && com < 3) r.push({ title: 'Only ' + com + ' commercial spot(s) in rotation', detail: 'They will repeat a lot. Add more or lower how often they run.' }); return r; })()); }
  function checkRules() { return analyze().filter((o) => o.scope === 'rules'); }

  /* ───────── actions ───────── */
  async function run(f, who) {
    const allow = D.boss.allow || {};
    let msg = '';
    const connected = W.connected;
    if (connected) { try { await W.api('POST', W.EP.bossAction || '/boss/action', { action: f.run, value: f.val }); msg = 'sent to the station'; } catch (e) { msg = 'FAILED (' + e.message + ')'; } }
    else if (f.run === 'restart_hosts') { W.engine.resetHosts(); (W.engine.state.alerts || []).forEach((a) => { if (a.key === 'hosts-lag') W.engine.ack(a.id, 'fixed'); }); msg = 'hosts service restarted (simulated)'; }
    else if (f.run === 'queue_fill') { W.engine.command('queue-fill', {}); msg = 'queue refilled'; }
    else if (f.run === 'sepA') { D.rules.sepArtist = f.val; W.save('rules'); msg = 'artist separation set to ' + f.val + ' min (draft rule)'; }
    else if (f.run === 'sepT') { D.rules.sepTitle = f.val; W.save('rules'); msg = 'title separation set to ' + f.val + ' min (draft rule)'; }
    else if (f.run === 'backup') { W.engine.state.backupLast = new Date().toISOString(); msg = 'backup “ran” (simulated, no file)'; }
    else msg = 'nothing to do';
    if (W.engine) W.engine.audit(who || 'boss', 'fix: ' + f.label, msg);
    W.logCmd('BOSS: ' + f.label, (W.isSim() ? 'SIM: ' : '') + msg, /FAILED/.test(msg)); W.emit('draft'); render();
    return msg;
  }
  function autofix() {
    const al = D.boss.allow || {}, list = analyze().filter((o) => o.fix && al[o.fix.allow]);
    if (!list.length) return 'nothing on the allowlist needed fixing';
    list.forEach((o) => run(o.fix, 'boss'));
    return 'applied ' + list.length + ' allowlisted fix(es): ' + list.map((o) => o.fix.label).join('; ');
  }
  W.boss = { analyze, autofix, checkRules, gaps };

  /* ───────── chat (rules-based) ───────── */
  function reply(q) {
    const t = q.toLowerCase(), st = P.cur(), np = st && st.nowPlaying;
    const has = (...w) => w.some((x) => t.includes(x));
    if (!st) return 'I can’t see a station right now (' + (W.connected ? 'it is not answering' : 'nothing is connected and the demo engine is off') + '). I can still check your drafts: ask “what’s wrong?”.';
    if (has('help', 'what can you')) return 'I can answer from what I can see: “what’s playing”, “what’s next”, “status”, “what’s wrong”, “fix it”, “next show”, “library”, “listeners”. I don’t invent anything and I don’t talk to a real AI here.';
    if (has('playing', 'on now', 'now playing')) return np ? 'Now playing: “' + np.title + '”' + (np.artist ? ' by ' + np.artist : '') + ' (' + np.type + ', ' + P.mmss(np.elapsed) + ' of ' + P.mmss(np.length) + ').' : 'Nothing is playing. The station is ' + (st.onAir ? 'on air but idle' : 'off air') + '.';
    if (has('next', 'queue', 'up next')) return st.queue && st.queue.length ? 'Up next: ' + st.queue.slice(0, 4).map((x) => '“' + x.title + '”').join(', then ') + '.' : 'The queue is empty.';
    if (has('fix', 'repair')) { const r = autofix(); return 'Autofix: ' + r + '.'; }
    if (has('wrong', 'problem', 'issue', 'broken', 'check')) { const a = analyze(); return a.length ? 'I found ' + a.length + ': ' + a.slice(0, 3).map((o) => o.title).join(' · ') + (a.length > 3 ? ' · …' : '') + '. See PROPOSALS on this page.' : 'Nothing wrong that I can detect.'; }
    if (has('status', 'health', 'how are we')) { const H = st.health || {}; return 'Station is ' + (st.onAir ? 'ON AIR' : 'off air') + ' on ' + st.source + ' (mode ' + st.mode + '). ' + Object.keys(H).map((k) => k + ' ' + (H[k].s || H[k])).join(', ') + '.'; }
    if (has('show', 'schedule')) { return st.nextShow ? 'Next show: “' + st.nextShow.name + '” in ' + Math.floor(st.nextShow.inMin / 60) + 'h ' + (st.nextShow.inMin % 60) + 'm.' : 'No shows are scheduled.'; }
    if (has('library', 'tracks', 'songs')) return 'Library: ' + D.library.length + ' items (' + D.library.filter((x) => x.type === 'Music').length + ' music), ' + D.folders.length + ' folders, ' + D.playlists.length + ' playlists.' + (D.library.some((x) => x.ex) ? ' Some are sample rows.' : '');
    if (has('listener')) return W.isSim() ? 'Listener numbers here are simulated, so I won’t quote them as real.' : 'Check the LISTENERS tab for what the station reports.';
    return 'I only answer from station data. Try “status”, “what’s playing”, “what’s wrong” or “help”.';
  }
  W.boss.reply = reply;

  const chatLog = LS.get('bosschat', []);
  function pushChat(who, text) { chatLog.push({ who, text, t: Date.now(), sim: W.isSim() || !W.connected }); while (chatLog.length > 40) chatLog.shift(); LS.set('bosschat', chatLog); renderChat(); }
  function renderChat() { const el = $('#bsChat'); if (!el) return; el.innerHTML = chatLog.length ? chatLog.map((m) => '<div class="msg ' + (m.who === 'you' ? 'you' : 'bot') + '"><b>' + (m.who === 'you' ? 'YOU' : esc(D.boss.name || 'BOSS').toUpperCase() + (m.sim ? ' · DEMO RULES' : '')) + '</b><span>' + esc(m.text) + '</span></div>').join('') : '<div class="msg bot"><b>' + esc(D.boss.name || 'BOSS').toUpperCase() + ' · DEMO RULES</b><span>Ask me something. I read the station data on this page and answer with plain rules, not AI. Say “help”.</span></div>'; el.scrollTop = el.scrollHeight; }
  async function send(text) {
    pushChat('you', text);
    if (W.connected) { try { const r = await W.api('POST', W.EP.bossChat || '/boss/chat', { message: text }); pushChat('boss', (r && r.reply) || '(no reply)'); } catch (e) { pushChat('boss', 'The station did not answer (' + e.message + ').'); } return; }
    const r = reply(text); setTimeout(() => { pushChat('boss', r); if (W.engine) W.engine.audit('boss', 'chat: ' + text.slice(0, 40), 'answered'); }, 250);
  }

  /* ───────── view ───────── */
  let render = () => {}, autoBusy = false;
  W.modules.push(function () {
    P.view('boss', 'The Boss — station manager', '<div class="grid2 wide-first"><div class="stack" id="bsL"></div><div class="stack" id="bsR"></div></div>');
    const al = ['queue_fill', 'restart_hosts', 'adjust_separation', 'recheck_status', 'clear_stale_alerts', 'retry_render', 'refresh_metadata'];
    $('#bsL').innerHTML = P.win('PROPOSALS', '<p class="fine" id="bsMode"></p><div class="rowbtn"><button class="chip" type="button" id="bsCheck">CHECK NOW</button><button class="chip" type="button" id="bsFix">AUTOFIX (ALLOWLIST ONLY)</button></div><ul class="items" id="bsProps" aria-label="Boss proposals"></ul>')
      + P.win('CHAT WITH THE BOSS', '<div class="chat" id="bsChat" role="log" aria-live="polite"></div><form class="chatform" id="bsForm"><input id="bsIn" maxlength="200" placeholder="e.g. what’s wrong?" aria-label="Message to the Boss" autocomplete="off"><button class="chip" type="submit">SEND</button></form><div class="rowbtn quick"><button class="chip" type="button" data-q="status">STATUS</button><button class="chip" type="button" data-q="what is playing">PLAYING</button><button class="chip" type="button" data-q="what is next">NEXT</button><button class="chip" type="button" data-q="what is wrong">WHAT’S WRONG</button><button class="chip" type="button" data-q="help">HELP</button></div><p class="fine" id="bsChatNote"></p>');
    $('#bsR').innerHTML = P.win('BOSS SETTINGS', '<form class="form" id="bsSet" autocomplete="off"><label>NAME<input id="bsName" maxlength="24"></label><label>PERSONA (used by the real AI on the server; ignored by the demo rules)<textarea id="bsPers" rows="4" maxlength="800"></textarea></label><h3 class="sub">ALLOWLIST — what it may fix without asking</h3><div id="bsAllow" class="allow"></div><label class="chk"><input id="bsAuto" type="checkbox"> AUTO-APPLY allowlisted fixes as soon as they are found</label><label class="chk"><input id="bsAdv" type="checkbox"> ADVANCED MODE (may propose rule changes)</label><div class="rowbtn"><button class="chip" type="submit">SAVE DRAFT</button><button class="chip" type="button" id="bsPub">PUBLISH</button></div></form><p class="fine">The Boss never restarts Icecast, never deletes anything, and never touches the live chain without you. Those aren’t on the list and can’t be added here.</p>')
      + P.win('BOSS ACTION LOG', '<ol class="log" id="bsLog"></ol>')
      + P.win('WEEKLY AD SET', '<form class="form" id="wkForm"><label>LOCK TO ONE WEEKDAY<select id="wkLock"><option value="">NO LOCK (follow the calendar)</option>' + W.DAYS.map((d, i) => '<option value="' + i + '">' + d + '</option>').join('') + '</select></label><label class="chk"><input id="wkAuto" type="checkbox"> AUTO-SWITCH THE SET AT MIDNIGHT</label><div class="two"><label>SWITCH AT<input id="wkAt" type="time"></label><label>RE-CHECK AT<input id="wkRe" type="time"></label></div><div class="rowbtn"><button class="chip" type="submit">SAVE DRAFT</button><button class="chip" type="button" id="wkPub">PUBLISH</button></div></form><p class="fine">The loader picks which weekday’s spots are active. “Re-check” repairs the set if the first switch missed.</p>');
    $('#bsAllow').innerHTML = al.map((k) => '<label class="chk"><input type="checkbox" data-al="' + k + '"> ' + k.replace(/_/g, ' ').toUpperCase() + '</label>').join('');
    const fillSet = () => { const b = D.boss; $('#bsName').value = b.name; $('#bsPers').value = b.persona; $('#bsAuto').checked = !!b.auto; $('#bsAdv').checked = !!b.advanced; $$('#bsAllow [data-al]').forEach((i) => { i.checked = !!(b.allow || {})[i.dataset.al]; }); const w = D.weekly; $('#wkLock').value = w.lock == null ? '' : String(w.lock); $('#wkAuto').checked = !!w.autoSwitch; $('#wkAt').value = w.switchAt; $('#wkRe').value = w.recheckAt; };
    fillSet();
    $('#bsSet').addEventListener('submit', (e) => { e.preventDefault(); const b = D.boss; b.name = $('#bsName').value.trim() || 'The Boss'; b.persona = $('#bsPers').value; b.auto = $('#bsAuto').checked; b.advanced = $('#bsAdv').checked; b.allow = {}; $$('#bsAllow [data-al]').forEach((i) => { b.allow[i.dataset.al] = i.checked; }); P.saved('boss'); render(); renderChat(); });
    $('#bsPub').addEventListener('click', () => W.publish('boss'));
    $('#wkForm').addEventListener('submit', (e) => { e.preventDefault(); Object.assign(D.weekly, { lock: $('#wkLock').value === '' ? null : +$('#wkLock').value, autoSwitch: $('#wkAuto').checked, switchAt: $('#wkAt').value, recheckAt: $('#wkRe').value }); P.saved('weekly'); });
    $('#wkPub').addEventListener('click', () => W.publish('weekly'));
    $('#bsCheck').addEventListener('click', () => { render(); const n = analyze().length; toast(n ? n + ' thing(s) found.' : 'All clear.'); });
    $('#bsFix').addEventListener('click', () => toast('Autofix: ' + autofix()));
    $('#bsForm').addEventListener('submit', (e) => { e.preventDefault(); const v = $('#bsIn').value.trim(); if (!v) return; $('#bsIn').value = ''; send(v); });
    P.on($('#bsL'), 'click', '[data-q]', (b) => send(b.dataset.q));
    P.on($('#bsProps'), 'click', '[data-apply]', (b) => { const o = analyze().find((x) => x.id === b.dataset.apply); if (o && o.fix) run(o.fix, 'owner'); });
    render = function () {
      const a = analyze(), alw = D.boss.allow || {};
      $('#bsMode').innerHTML = (W.connected ? 'CONNECTED: proposals are computed here from your drafts and the station’s report; actions go to the station.' : '<span class="simtag">DEMO RULES</span> Plain if/then checks on your local data and the simulated station. No AI is running.');
      $('#bsProps').innerHTML = a.length ? a.map((o) => '<li><span class="t"><b>' + esc(o.title) + '</b><span>' + esc(o.detail) + '</span><em>' + o.sev.toUpperCase() + ' · ' + o.scope.toUpperCase() + (o.fix ? (alw[o.fix.allow] ? ' · ON ALLOWLIST' : ' · NEEDS YOUR OK') : '') + '</em></span>' + (o.fix ? '<span class="act"><button class="chip" type="button" data-apply="' + esc(o.id) + '">' + esc(o.fix.label.length > 28 ? 'APPLY' : o.fix.label.toUpperCase()) + '</button></span>' : '') + '</li>').join('') : '<li class="empty">' + (P.cur() ? 'No problems found.' : 'Nothing to check: no station and no demo engine. Your drafts look fine.') + '</li>';
      $('#bsLog').innerHTML = (W.engine && W.engine.state.audit.filter((x) => x.who === 'boss' || x.who === 'engine').slice(0, 10).map((x) => '<li><b>' + new Date(x.t).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit', second: '2-digit' }) + '</b> ' + esc(x.what) + ' — ' + esc(x.result) + '</li>').join('')) || '<li>nothing yet</li>';
      $('#bsChatNote').textContent = W.connected ? 'Replies come from the station’s Boss.' : 'DEMO RULES: answers are canned logic over the data above. A real AI manager needs the server.';
      if (D.boss.auto && !W.connected && !autoBusy) { autoBusy = true; try { const list = a.filter((o) => o.fix && alw[o.fix.allow]); if (list.length) { list.forEach((o) => run(o.fix, 'boss')); } } finally { autoBusy = false; } }
    };
    render(); renderChat();
    P.live(() => JSON.stringify(analyze().map((o) => o.id)) + JSON.stringify(D.boss.allow) + W.isSim(), render);
    W.on('tab', (t) => { if (t === 'boss') { render(); renderChat(); } });
    setInterval(() => { if (!$('#v-boss').hidden) render(); }, 4000);
  });
})();
