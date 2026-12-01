/* Ported from the Lowride Life Radio control room front end (owner's code) for Drum Work Radio by tools/port-lowride.py.
   API calls go through stream/lr/bridge.js: real station API when stream/config.js has API_BASE, otherwise the labeled DEMO (lr/demo-core.js + lr/mock.js). */
/* AI HOST — ON AIR STUDIO card. Talks to etb-sonia via /api/sonia/* (same session cookie + X-ETB header as the rest). */
(function () {
  const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const api = (p, o) => window.ETB_API(p, o);
  const send = (p, b, m = 'POST') => api(p, {method: m, body: JSON.stringify(b || {})});
  const say = t => (window.toastCR ? window.toastCR(t) : alert(t));
  if (!$('#sonia')) return;
  let ST = null, HOSTS = [], VOICES = [], STYLES = [], BEDS = [], NOTES = [], CHAT = [], MODELS = null, busyUI = false, saveT = 0, SETTAB = 'lunch';

  const mins = ts => ts ? Math.max(0, Math.round((ts * 1000 - Date.now()) / 60000)) : null;
  function render() {
    if (!ST) return; const c = ST.config, on = !!c.enabled;
    const sw = $('#snSwitch'); sw.classList.toggle('on', on); sw.setAttribute('aria-checked', on); sw.classList.toggle('busy', !!ST.busy || busyUI);
    $('#snLed').className = 'led' + (on ? ' on red' : '');
    const st = $('#snState'); st.textContent = ST.busy ? 'RENDERING' : on ? (window.DW_LR.demo ? 'SIM ON' : 'ON AIR') : 'OFF'; st.className = 'digits ' + (ST.busy ? 'glow-a' : on ? 'glow-g' : 'glow-r');
    const nb = mins(ST.next_break), nk = mins(ST.next_skit);
    $('#snStateSub').textContent = on ? [nb != null ? `Next break in ~${nb} min` : 'Scheduling…', c.skits && nk != null ? `skit in ~${nk} min` : '', c.show && ST.show_times?.length ? `${ST.show_times.length} show${ST.show_times.length > 1 ? 's' : ''} left today` : ''].filter(Boolean).join(' · ')
      : 'Off. Flip the switch to let the host run breaks between songs.';
    const h = ST.host || {}; $('#snHostName').textContent = (h.name || 'HOST ONE').toUpperCase();
    if ($('#snChatName')) $('#snChatName').textContent = (h.name || 'HOST ONE').toUpperCase();
    $('#snPicks').textContent = `PICKS ${ST.picks.w}-${ST.picks.l}`;
    if (HOSTS.length) {
      $('#snHost').value = c.host;
      const sel = HOSTS.find(x => x.id === c.host);
      const voice = sel ? (sel.engine === 'xtts' ? (sel.voice || 'Cloned voice') : (sel.voice || '').replace('Neural', '')) : '';
      $('#snHostBio').textContent = sel ? `${voice} · ${sel.bio || ''}` : '';
      $('#snHostDel').hidden = !(sel && sel.custom);
      $('#snHostRen').hidden = !(sel && (sel.custom || sel.renameable));
    }
    $('#snMin').value = c.min_gap; $('#snMax').value = c.max_gap; $('#snGapV').textContent = `${c.min_gap}–${c.max_gap}`;
    $('#snShows').value = c.shows_per_day; $('#snShowsV').textContent = c.shows_per_day;
    $('#snSkitGap').value = c.skit_min_gap; $('#snSkitV').textContent = `${c.skit_min_gap}–${c.skit_max_gap}`;
    $('#snShow').classList.toggle('on-sw', !!c.show); $('#snSkits').classList.toggle('on-sw', !!c.skits); $('#snExplicit').classList.toggle('on-sw', !!c.explicit);
    $('#snExplicitNote').textContent = c.explicit ? 'Cussing on (no slurs, no hate).' : 'Clean versions.';
    const hv = (c.humor_level == null ? 2 : +c.humor_level);
    $$('#snHumor [data-humor]').forEach(b => b.classList.toggle('on-sw', +b.dataset.humor === hv));
    if ($('#snHumorNote')) $('#snHumorNote').textContent = ({1:'Straight with you, bits stay mild.',2:'Dark humor on air; straight with you.',3:'More bite on air; still follows your calls.'}[hv] || '');

    $$('#snSegs input').forEach(i => { i.checked = !!c.segments[i.dataset.seg]; });
    const fx = c.fx_intensity || 'heavy';
    $$('#snFx [data-fx]').forEach(b => b.classList.toggle('on-sw', b.dataset.fx === fx));
    if ($('#snSkipAdapt')) $('#snSkipAdapt').classList.toggle('on-sw', c.skip_adapt !== false);
    if ($('#snBed')) {
      $('#snBed').classList.toggle('on-sw', !!c.talk_bed);
      $('#snBedPct').value = c.talk_bed_pct ?? 45;
      $('#snBedV').textContent = `${c.talk_bed_pct ?? 45}%`;
      const sel = $('#snBedFile');
      if (sel && BEDS.length) {
        const cur = c.talk_bed_file || '';
        if (![...sel.options].some(o => o.value === cur)) sel.value = '';
        else sel.value = cur;
      }
      const n = BEDS.length;
      $('#snBedNote').textContent = n
        ? `${n} bed${n>1?'s':''} in rotation, faint under the whole break or skit (~−20 dB) when the roll says so. The Talk bed % mixes it up — about half at the default, and she won't do the same on or off twice in a row.`
        : 'Upload a track to play faintly under a break or skit.';
    }
    renderNotes();
    try { renderCrew(); } catch (e) {}
    const llm = ST.llm || {};
    if ($('#snChatLlm')) {
      $('#snChatLlm').textContent = llm.available
        ? (llm.label || (`Gemini brain · ${llm.model || llm.provider}`))
        : (llm.last_error ? 'Rules fallback (brain hiccup)' : 'Rule-based agent (no LLM key on this server)');
    }
    const op = ST.opinions || {};
    if ($('#snOpinions')) $('#snOpinions').textContent = `${op.w||0}–${op.l||0}`;
    if ($('#snHealth')) {
      const inc = ((ST.health || {}).incidents || []).slice(-3).reverse();
      $('#snHealth').textContent = inc.length
        ? inc.map(i => {
            const ago = Math.max(0, Math.round((Date.now()/1000 - (i.ts||0))/60));
            return `${ago}m: ${i.kind} → ${i.action}`;
          }).join(' · ')
        : 'Self-check is quiet.';
    }
    renderPrograms();
    renderOnDemand();
  }

  function renderDays(id, arr) {
    const box = $(id); if (!box) return;
    const set = new Set(arr || []);
    box.querySelectorAll('[data-d]').forEach(b => b.classList.toggle('on-sw', set.has(+b.dataset.d)));
  }
  function fmtDur(s) {
    s = Math.round(+s || 0);
    if (s >= 3600) return `${Math.floor(s/3600)}h ${Math.round((s%3600)/60)}m`;
    return `${Math.floor(s/60)}:${String(s%60).padStart(2,'0')}`;
  }
  function renderPrograms() {
    if (!ST) return; const c = ST.config || {};
    if ($('#snTalk')) {
      $('#snTalk').classList.toggle('on-sw', !!c.talk_show);
      $('#snTalkCallers') && $('#snTalkCallers').classList.toggle('on-sw', c.talk_show_callers !== false);
      if ($('#snTalkN')) { $('#snTalkN').value = c.talk_shows_per_day ?? 2; $('#snTalkNV').textContent = c.talk_shows_per_day ?? 2; }
      if ($('#snTalkMin')) $('#snTalkMin').value = c.talk_show_min ?? 5;
      if ($('#snTalkMax')) $('#snTalkMax').value = c.talk_show_max ?? 12;
      if ($('#snTalkLenV')) $('#snTalkLenV').textContent = `${c.talk_show_min ?? 5}–${c.talk_show_max ?? 12}`;
    }
    if ($('#snLunch')) {
      $('#snLunch').classList.toggle('on-sw', c.lunch_mix !== false);
      if ($('#snLunchStart')) $('#snLunchStart').value = c.lunch_start || '12:00';
      if ($('#snLunchEnd')) $('#snLunchEnd').value = c.lunch_end || '13:00';
      renderDays('#snLunchDays', c.lunch_days);
    }
    if ($('#snRush')) {
      $('#snRush').classList.toggle('on-sw', c.rush !== false);
      if ($('#snRushStart')) $('#snRushStart').value = c.rush_start || '17:00';
      if ($('#snRushEnd')) $('#snRushEnd').value = c.rush_end || '18:00';
      renderDays('#snRushDays', c.rush_days);
    }
    if ($('#snCd')) {
      $('#snCd').classList.toggle('on-sw', c.countdown !== false);
      if ($('#snCdTime')) $('#snCdTime').value = c.countdown_time || '19:00';
      $$('[data-cdsize]').forEach(b => b.classList.toggle('on-sw', +b.dataset.cdsize === +(c.countdown_size || 10)));
      renderDays('#snCdDays', c.countdown_days);
    }
    if ($('#snThug')) {
      $('#snThug').classList.toggle('on-sw', c.thug_mix !== false);
      if ($('#snThugTime')) $('#snThugTime').value = c.thug_time || '22:00';
      renderDays('#snThugDays', c.thug_days || [0,1,2,3,4,5,6]);
    }
    if ($('#snMorning')) {
      $('#snMorning').classList.toggle('on-sw', c.morning_mix !== false);
      if ($('#snMorningTime')) $('#snMorningTime').value = c.morning_time || '08:00';
      renderDays('#snMorningDays', c.morning_days || [0,1,2,3,4,5,6]);
    }
    renderEdition();
    renderBreakLog();
    const ev = String(c.break_every || 'random');
    $$('#snEvery [data-every]').forEach(b => b.classList.toggle('on-sw', b.dataset.every === ev));
    if ($('#snEveryNote')) $('#snEveryNote').textContent = ev === 'random'
      ? 'Random uses the min–max minutes above. 1–3 songs come after your queued tracks.'
      : `She comes on after every ${ev} song${ev==='1'?'':'s'}, after anything you queued. Short breaks when it’s every song.`;
    $$('[data-settab]').forEach(b => b.classList.toggle('on-sw', b.dataset.settab === SETTAB));
    const sl = (ST.setlists || {})[SETTAB];
    const box = $('#snSetlist'), note = $('#snSetNote');
    if (note) {
      if (!sl) note.textContent = 'Flip a show on and she will curate a set from the library.';
      else note.textContent = [sl.note, sl.mode === 'mix' ? 'Library is mostly long mixes, so she picked a program that fits the window.' : '', sl.locked ? 'Locked — she will not auto-rebuild this set.' : '', sl.status && sl.status !== 'planned' ? `Status: ${sl.status}.` : ''].filter(Boolean).join(' ');
    }
    if ($('#snSetLock')) $('#snSetLock').classList.toggle('on-sw', !!(sl && sl.locked));
    if (!box) return;
    if (!sl || !(sl.tracks || []).length) { box.innerHTML = '<span class="sub2">No setlist yet.</span>'; return; }
    const favs = new Set(ST.favorites || []);
    box.innerHTML = sl.tracks.map((t, i) => {
      const rank = t.rank ? `#${t.rank} ` : `${i+1}. `;
      const meta = [t.bpm ? `${t.bpm} BPM` : '', t.energy != null ? `energy ${Math.round(t.energy*100)}` : '', t.plays ? `${t.plays} spins` : '', fmtDur(t.duration)].filter(Boolean).join(' · ');
      const star = favs.has(t.id) || t.favorite;
      return `<div class="sn-set-row" data-tid="${t.id}">
        <div class="sn-set-main"><b>${rank}${esc(t.title)}</b><span>${esc(t.artist || '')} · ${esc(meta)}</span><span class="sn-why">${esc(t.reason || '')}</span></div>
        <div class="sn-set-ops">
          <button class="cap" type="button" data-fav="${t.id}" title="Favorite">${star ? '★' : '☆'}</button>
          <button class="cap" type="button" data-veto="${t.id}">Veto</button>
          <button class="cap" type="button" data-swap="${t.id}">Swap</button>
        </div></div>`;
    }).join('');
  }

  function renderOnDemand() {
    const od = ST && ST.on_demand;
    const card = $('#snOnDemand'), bar = $('#libQMimi');
    const html = (!od) ? '' : `<span class="upn-role">HOST ONE</span><div class="upn-body"><div class="ttl">${esc(od.label || 'Host One after this song')}</div><div class="sub2">${esc((od.status || 'pending') + (od.topic ? ' · ' + od.topic : ''))}</div></div><button class="cap" type="button" id="snCueCancel">Cancel</button>`;
    if (card) {
      card.hidden = !od;
      card.innerHTML = od ? `<span class="silk">UP NEXT</span>${html}` : '';
      const cbtn = card.querySelector('#snCueCancel');
      if (cbtn) cbtn.onclick = cancelCue;
    }
    if (bar) {
      bar.hidden = !od;
      bar.innerHTML = html;
      const bbtn = bar.querySelector('#snCueCancel');
      if (bbtn) bbtn.onclick = cancelCue;
    }
  }
  async function cancelCue() {
    try {
      const r = await send('/api/sonia/cue/cancel', {});
      if (ST) ST.on_demand = r.on_demand || null;
      renderOnDemand();
      say('Cancelled. She will not come on.');
    } catch (e) { say(e.message); }
  }
  function renderNotes() {
    const box = $('#snNotes'); if (!box) return;
    if (!NOTES.length) { box.innerHTML = '<span class="sub2">Tell her a shout-out, a topic, or something to avoid in the chat. Notes land here and go into the next break.</span>'; return; }
    box.innerHTML = NOTES.map(n => `<div class="sn-note" data-id="${esc(n.id)}"><b>${esc(n.kind)}</b><span>${esc(n.text)}</span><button class="cap" type="button" data-delnote="${esc(n.id)}">✕</button></div>`).join('');
  }
  function renderChat() {
    const log = $('#snChatLog'); if (!log) return;
    const host = (ST?.host?.name || 'Host One');
    log.innerHTML = (CHAT || []).map(m => {
      const tag = (m.provider && m.model) ? (m.provider + ' · ' + m.model) : (m.model || m.provider || '');
      return `<div class="sn-bubble ${m.role === 'user' ? 'user' : 'assistant'}"><span class="who">${m.role === 'user' ? 'YOU' : esc(m.speaker || host)}</span>${m.role !== 'user' && tag && !m.fallback ? `<span class="sn-model">${esc(tag)}</span>` : ''}${m.fallback ? '<span class="sn-fb">rules fallback</span>' : ''}${esc(m.text)}</div>`;
    }).join('')
      || `<div class="sub2">Private studio chat — nothing here goes on air unless you save a show note. Ask what's playing, or tell her what to talk about.</div>`;
    log.scrollTop = log.scrollHeight;
  }
  function fillSelect(sel, opts, cur) {
    if (!sel) return;
    const v = cur || sel.value || '';
    sel.innerHTML = opts.map(o => `<option value="${esc(o.id)}">${esc(o.label || o.id)}</option>`).join('');
    if (v && [...sel.options].some(o => o.value === v)) sel.value = v;
  }
  function renderEdition() {
    if (!ST) return;
    const c = ST.config || {};
    const ed = c.mimi_edition || ST.edition || '1.0';
    if ($('#snEd10')) $('#snEd10').classList.toggle('on-sw', ed === '1.0');
    if ($('#snEd20')) $('#snEd20').classList.toggle('on-sw', ed === '2.0');
    if ($('#snEdNote')) $('#snEdNote').textContent = ed === '2.0'
      ? 'Host One 2.0 is on — same personality, more natural voice and looser talk. Current Host One is one click away.'
      : 'Current Host One is on — she stays exactly as you like her. Flip to Host One 2.0 for the natural voice and looser updates.';
    const cat = MODELS || {};
    const brain = cat.brain || [{id:'rules', label:'Rules only'}, {id:'gemini-3.5-flash', label:'gemini-3.5-flash'}];
    fillSelect($('#snBrain'), brain, c.brain_model || (cat.selected && cat.selected.brain_model) || 'gemini-3.5-flash');
    const ttsModels = cat.tts_models || ['gemini-3.8-flash-tts'];
    const engOpts = [{id:'edge', label:'Edge classic'}].concat(ttsModels.map(m => ({id:'gemini:'+m, label:'Gemini natural · ' + m.replace('gemini-','').replace('-preview','')})));
    const engVal = (c.voice_engine === 'gemini') ? ('gemini:' + (c.tts_model || ttsModels[0] || 'gemini-3.8-flash-tts')) : 'edge';
    fillSelect($('#snVoiceEng'), engOpts, engVal);
    const gvoices = cat.gemini_voices || [{id:'Aoede', label:'Aoede'}];
    const evs = (cat.edge_voices || VOICES || []).map(v => ({id:v, label:'Edge · ' + String(v).replace('Neural','')}));
    if (c.voice_engine === 'gemini') fillSelect($('#snTtsVoice'), gvoices, c.tts_voice || 'Aoede');
    else fillSelect($('#snTtsVoice'), evs, (ST.host && ST.host.voice) || evs[0] && evs[0].id);
    const tts = ST.tts || cat.tts || {};
    if ($('#snModelNote')) {
      const used = (ST.llm && ST.llm.model) || c.brain_model || 'default';
      const voice = c.voice_engine === 'gemini' ? (`Gemini ${c.tts_model || ''} · ${c.tts_voice || 'Aoede'}`) : 'Edge classic';
      const q = tts.available ? `TTS today ${tts.calls_today||0}/${tts.daily_limit||40}.` + ((tts.cooling && tts.cooling.length) ? ` Resting (quota): ${tts.cooling.map(x => String(x).replace('gemini-','')).join(', ')}.` : '') + (tts.groq_tts === 'terms' ? ' Groq voice waiting on terms.' : '') : 'Gemini TTS not available — Edge will fill in.';
      $('#snModelNote').textContent = `Brain: ${used}. Voice: ${voice}. ${q}`;
    }
  }
  function renderBreakLog() {
    const box = $('#snBreakLog'); if (!box) return;
    const rows = (ST && ST.history) || [];
    if (!rows.length) { box.innerHTML = '<span class="sub2">Break log will show which brain and voice actually answered.</span>'; return; }
    box.innerHTML = rows.slice().reverse().slice(0, 6).map(r => {
      const when = r.ts ? new Date(r.ts * 1000).toLocaleTimeString([], {hour:'numeric', minute:'2-digit'}) : '';
      const model = r.model || (r.edition === '2.0' ? 'mimi 2.0' : 'rules');
      const voice = (r.tts_used && r.tts_used.label && r.tts_used.label !== 'none') ? ('voiced by ' + r.tts_used.label) : (r.voice_engine === 'gemini' ? (r.tts_voice || 'gemini') : (r.voice_engine || ''));
      return `<div class="sn-blog"><span class="digits">${esc(when)}</span> <b>${esc(r.kind || 'break')}</b> · ${esc(model)}${voice ? ' · ' + esc(voice) : ''}${r.edition ? ' · ' + esc(r.edition) : ''}</div>`;
    }).join('');
  }
  async function loadModels() {
    try { MODELS = await api('/api/sonia/models', {silent:true}); } catch (e) { MODELS = MODELS || {brain:[], tts_models:[]}; }
  }
  async function load() {
    try { ST = await api('/api/sonia/state', {silent:true}); if (ST.notes) NOTES = ST.notes; if (!MODELS) await loadModels(); render(); } catch (e) { if (String(e.message) !== 'auth') { $('#snStateSub').textContent = 'AI host service not reachable.'; } }
  }
  async function loadHosts() {
    try { const r = await api('/api/sonia/hosts', {silent:true}); HOSTS = r.hosts; VOICES = r.voices; STYLES = r.styles;
      $('#snHost').innerHTML = HOSTS.map(h => `<option value="${esc(h.id)}">${esc(h.name)}${h.custom ? ' (custom)' : ''}${h.engine === 'xtts' ? ' (clone)' : ''}</option>`).join(''); render(); } catch (e) {}
  }
  async function loadBeds() {
    try {
      const r = await api('/api/sonia/beds', {silent:true}); BEDS = r.beds || [];
      const sel = $('#snBedFile'); if (!sel) return;
      const cur = ST?.config?.talk_bed_file || '';
      sel.innerHTML = `<option value="">Random (all beds)</option>` + BEDS.map(b => `<option value="${esc(b.file)}">${esc(b.file)} · ${Math.round(b.duration)}s</option>`).join('');
      sel.value = cur;
      render();
    } catch (e) {}
  }
  async function loadChat() {
    try { const r = await api('/api/sonia/chat', {silent:true}); CHAT = r.messages || []; NOTES = r.notes || NOTES; if (ST) ST.llm = r.llm || ST.llm; renderChat(); renderNotes(); render(); } catch (e) {}
  }
  async function put(patch, msg) {
    try { const c = await send('/api/sonia/config', patch, 'PUT'); ST.config = c; await load(); if (msg) say(msg); } catch (e) { say('Could not save: ' + e.message); }
  }
  const debounce = (patch) => { clearTimeout(saveT); saveT = setTimeout(() => put(patch), 350); };

  $('#snSwitch').onclick = () => { const on = !ST?.config.enabled; put({enabled: on}, on ? `${ST?.host?.name || 'Host One'} is ON. First break in ${ST?.config.min_gap}–${ST?.config.max_gap} min.` : 'AI host is OFF.'); };
  $('#snHost').onchange = e => put({host: e.target.value}, 'Host switched.');
  $('#snMin').oninput = e => { const v = +e.target.value; ST.config.min_gap = v; if (ST.config.max_gap < v) ST.config.max_gap = v; render(); debounce({min_gap: v, max_gap: ST.config.max_gap}); };
  $('#snMax').oninput = e => { const v = +e.target.value; ST.config.max_gap = Math.max(v, ST.config.min_gap); render(); debounce({max_gap: ST.config.max_gap}); };
  $('#snShows').oninput = e => { ST.config.shows_per_day = +e.target.value; render(); debounce({shows_per_day: +e.target.value}); };
  $('#snSkitGap').oninput = e => { const v = +e.target.value; ST.config.skit_min_gap = v; ST.config.skit_max_gap = v * 2; render(); debounce({skit_min_gap: v, skit_max_gap: v * 2}); };
  $('#snShow').onclick = () => put({show: !ST.config.show});
  $('#snSkits').onclick = () => put({skits: !ST.config.skits});
  $('#snExplicit').onclick = () => put({explicit: !ST.config.explicit}, ST.config.explicit ? 'Clean mode.' : 'Explicit mode on.');
  $$('#snHumor [data-humor]').forEach(b => b.onclick = () => put({humor_level: +b.dataset.humor}, 'Humor set to ' + b.dataset.humor + '.'));

  $('#snSegs').addEventListener('change', e => { const i = e.target.closest('input[data-seg]'); if (i) put({segments: {[i.dataset.seg]: i.checked}}); });
  $$('#snFx [data-fx]').forEach(b => b.onclick = () => put({fx_intensity: b.dataset.fx}, `FX ${b.dataset.fx}.`));
  $('#snSkipAdapt') && ($('#snSkipAdapt').onclick = () => put({skip_adapt: !ST.config.skip_adapt}, ST.config.skip_adapt ? 'Follow-skips off.' : 'Follow-skips on. She’ll keep up when you skip.'));
  $('#snBed') && ($('#snBed').onclick = () => put({talk_bed: !ST.config.talk_bed}, ST.config.talk_bed ? 'Talk bed off.' : 'Talk bed on.'));
  $('#snBedPct') && ($('#snBedPct').oninput = e => { ST.config.talk_bed_pct = +e.target.value; render(); debounce({talk_bed_pct: +e.target.value}); });
  $('#snTalk') && ($('#snTalk').onclick = () => put({talk_show: !ST.config.talk_show}));
  $('#snTalkCallers') && ($('#snTalkCallers').onclick = () => put({talk_show_callers: !ST.config.talk_show_callers}));
  $('#snTalkN') && ($('#snTalkN').oninput = e => { ST.config.talk_shows_per_day = +e.target.value; render(); debounce({talk_shows_per_day: +e.target.value}); });
  $('#snTalkMin') && ($('#snTalkMin').oninput = e => { const v = +e.target.value; ST.config.talk_show_min = v; if ((ST.config.talk_show_max||12) < v) ST.config.talk_show_max = v; render(); debounce({talk_show_min: v, talk_show_max: ST.config.talk_show_max}); });
  $('#snTalkMax') && ($('#snTalkMax').oninput = e => { const vv = +e.target.value; ST.config.talk_show_max = Math.max(vv, ST.config.talk_show_min||3); render(); debounce({talk_show_max: ST.config.talk_show_max}); });
  $('#snLunch') && ($('#snLunch').onclick = () => put({lunch_mix: !ST.config.lunch_mix}));
  $('#snRush') && ($('#snRush').onclick = () => put({rush: !ST.config.rush}));
  $('#snCd') && ($('#snCd').onclick = () => put({countdown: !ST.config.countdown}));
  $('#snThug') && ($('#snThug').onclick = () => put({thug_mix: !ST.config.thug_mix}));
  $('#snMorning') && ($('#snMorning').onclick = () => put({morning_mix: !ST.config.morning_mix}));
  $$('#snEvery [data-every]').forEach(b => b.onclick = () => put({break_every: b.dataset.every}, b.dataset.every === 'random' ? 'Breaks back on the random timer.' : `She’ll come on after every ${b.dataset.every} song${b.dataset.every==='1'?'':'s'}.`));
  const bindTime = (id, key) => { const el = $(id); if (!el) return; el.onchange = () => put({[key]: el.value}); };
  bindTime('#snLunchStart', 'lunch_start'); bindTime('#snLunchEnd', 'lunch_end');
  bindTime('#snRushStart', 'rush_start'); bindTime('#snRushEnd', 'rush_end');
  bindTime('#snCdTime', 'countdown_time');
  bindTime('#snThugTime', 'thug_time');
  bindTime('#snMorningTime', 'morning_time');
  $('#snEd10') && ($('#snEd10').onclick = () => put({mimi_edition: '1.0'}, 'Current Host One is on.'));
  $('#snEd20') && ($('#snEd20').onclick = () => put({mimi_edition: '2.0'}, 'Host One 2.0 is on.'));
  $('#snBrain') && ($('#snBrain').onchange = e => put({brain_model: e.target.value}, e.target.value === 'rules' ? 'Rules only — no Gemini brain.' : ('Brain set to ' + e.target.value + '.')));
  $('#snVoiceEng') && ($('#snVoiceEng').onchange = e => {
    const v = e.target.value || 'edge';
    if (v === 'edge') put({voice_engine: 'edge'}, 'Edge classic voice.');
    else {
      const model = v.startsWith('gemini:') ? v.slice(7) : v;
      put({voice_engine: 'gemini', tts_model: model}, 'Gemini voice: ' + model + '.');
    }
  });
  $('#snTtsVoice') && ($('#snTtsVoice').onchange = e => {
    const v = e.target.value;
    if (!v) return;
    if (String(v).includes('Neural')) put({tts_voice: v, voice_engine: 'edge'});
    else put({tts_voice: v});
  });
  $('#snVoicePrev') && ($('#snVoicePrev').onclick = async () => {
    try {
      const eng = ($('#snVoiceEng') && $('#snVoiceEng').value) || 'edge';
      const body = {edition: (ST.config && ST.config.mimi_edition) || '1.0', tts_voice: ($('#snTtsVoice') && $('#snTtsVoice').value) || undefined};
      if (eng === 'edge') body.engine = 'edge';
      else { body.engine = 'gemini'; body.tts_model = eng.startsWith('gemini:') ? eng.slice(7) : eng; }
      const r = await send('/api/sonia/preview-voice', body);
      const a = $('#snAudio'); if (a && r.url) { a.src = r.url; a.play(); }
      if ($('#snScript') && r.script) $('#snScript').textContent = (r.script || []).join(' ');
      say(r.fallback ? 'Played the backup Edge voice (Gemini TTS was busy).' : 'Playing a voice preview.');
    } catch (e) { say(e.message); }
  });
  $$('[data-cdsize]').forEach(b => b.onclick = () => put({countdown_size: +b.dataset.cdsize}));
  $$('.sn-days').forEach(box => {
    box.addEventListener('click', ev => {
      const b = ev.target.closest('[data-d]'); if (!b) return;
      const key = box.dataset.key; const d = +b.dataset.d;
      const cur = [...(ST.config[key] || [])];
      const next = cur.includes(d) ? cur.filter(x => x !== d) : cur.concat(d);
      if (!next.length) return;
      put({[key]: next});
    });
  });
  $$('[data-settab]').forEach(b => b.onclick = () => { SETTAB = b.dataset.settab; render(); });
  $('#snSetRebuild') && ($('#snSetRebuild').onclick = async () => {
    try { const r = await send('/api/sonia/setlists/' + SETTAB + '/rebuild', {}); ST.setlists = r.setlists || ST.setlists; render(); say('Rebuilt the ' + SETTAB + ' set.'); }
    catch (e) { say(e.message); }
  });
  $('#snSetLock') && ($('#snSetLock').onclick = async () => {
    const sl = (ST.setlists || {})[SETTAB];
    try { const r = await send('/api/sonia/setlists/' + SETTAB + '/lock', {locked: !(sl && sl.locked)}); ST.setlists = r.setlists || ST.setlists; render(); say(r.setlist && r.setlist.locked ? 'Set locked.' : 'Set unlocked.'); }
    catch (e) { say(e.message); }
  });
  $('#snSetlist') && $('#snSetlist').addEventListener('click', async ev => {
    const veto = ev.target.dataset.veto, swap = ev.target.dataset.swap, fav = ev.target.dataset.fav;
    try {
      if (veto) { const r = await send('/api/sonia/setlists/' + SETTAB + '/veto', {track_id: +veto}); ST.setlists = r.setlists || ST.setlists; render(); say('Vetoed. She picked a replacement.'); }
      else if (swap) { const r = await send('/api/sonia/setlists/' + SETTAB + '/swap', {track_id: +swap}); ST.setlists = r.setlists || ST.setlists; render(); say('Swapped.'); }
      else if (fav) { const r = await send('/api/sonia/favorites', {track_id: +fav}); ST.favorites = r.favorites; if (r.setlists) ST.setlists = r.setlists; render(); }
    } catch (e) { say(e.message); }
  });
  $('#snBedFile') && ($('#snBedFile').onchange = e => put({talk_bed_file: e.target.value}, e.target.value ? `Bed locked to ${e.target.value}.` : 'Beds will rotate at random.'));
  $('#snBedUp') && ($('#snBedUp').onclick = () => $('#snBedFileIn').click());
  $('#snBedFileIn') && ($('#snBedFileIn').onchange = async ev => {
    const f = ev.target.files && ev.target.files[0]; ev.target.value = '';
    if (!f) return;
    try {
      const fd = new FormData(); fd.append('file', f, f.name);
      const x = await new Promise((resolve, reject) => {
        const xhr = new XMLHttpRequest();
        xhr.open('POST', '/api/sonia/beds');
        xhr.setRequestHeader('X-ETB', '1');
        xhr.withCredentials = true;
        xhr.onload = () => { try { resolve(JSON.parse(xhr.responseText)); } catch (e) { reject(new Error(xhr.responseText || xhr.status)); } };
        xhr.onerror = () => reject(new Error('upload failed'));
        xhr.send(fd);
      });
      say(`Uploaded ${x.file || f.name}.`);
      await loadBeds();
    } catch (e) { say('Upload failed: ' + e.message); }
  });

  $('#snNoteAdd') && ($('#snNoteAdd').onsubmit = async ev => {
    ev.preventDefault();
    const text = $('#snNoteText').value.trim(), kind = $('#snNoteKind').value;
    if (!text) return;
    try { const n = await send('/api/sonia/notes', {kind, text}); NOTES = NOTES.concat(n); $('#snNoteText').value = ''; renderNotes(); say('Saved to show notes.'); }
    catch (e) { say(e.message); }
  });
  $('#snNotes') && $('#snNotes').addEventListener('click', async ev => {
    const id = ev.target.dataset.delnote; if (!id) return;
    try { const r = await api('/api/sonia/notes/' + encodeURIComponent(id), {method: 'DELETE'}); NOTES = r.notes || []; renderNotes(); }
    catch (e) { say(e.message); }
  });

  async function preview(kind, host) {
    if (busyUI) return; busyUI = true; render();
    const btns = $$('[data-snprev],#snHostPrev'); btns.forEach(b => b.disabled = true);
    $('#snScript').innerHTML = '<span class="silk">Rendering… (10–40 s)</span>';
    try { const r = await send('/api/sonia/preview', {kind, host: host || ST.config.host});
      $('#snScript').textContent = `${r.host}:\n` + r.script.join('\n');
      const a = $('#snAudio'); a.src = r.url; a.play().catch(() => {});
    } catch (e) { $('#snScript').textContent = 'Preview failed: ' + e.message; }
    busyUI = false; btns.forEach(b => b.disabled = false); render();
  }
  $$('[data-snprev]').forEach(b => b.onclick = () => preview(b.dataset.snprev));
  $('#snHostPrev').onclick = () => preview('break', $('#snHost').value);
  $$('[data-snair]').forEach(b => b.onclick = async () => {
    const k = b.dataset.snair; const label = {break: 'a break', skit: 'a skit', show: "Host Show (3–5 breaks across the next songs)"}[k];
    if (!confirm(`Put ${label} on air after the songs already lined up?`)) return;
    b.disabled = true; say('Rendering… it will play between songs.');
    try { const r = await send('/api/sonia/air', {kind: k}); say(k === 'show' ? `Show queued: ${r.breaks} breaks.` : `Queued (${Math.round(r.duration)} s). Plays after the songs already lined up.`); if (r.script) $('#snScript').textContent = r.script.join('\n'); }
    catch (e) { say('Not aired: ' + e.message); }
    b.disabled = false; load();
  });

  $('#snHostAdd').onclick = () => {
    let d = $('#snDlg'); if (d) d.remove();
    d = document.createElement('dialog'); d.id = 'snDlg'; d.className = 'plate box'; d.style.cssText = 'max-width:460px;width:92vw;color:#e8ecf3;border:0;border-radius:10px;padding:16px';
    d.innerHTML = `<h3 style="margin:0 0 12px">NEW HOST</h3><form method="dialog" class="sn-form">
      <span class="silk">Name</span><input class="input" name="name" maxlength="32" required placeholder="DJ name">
      <span class="silk">Voice</span><select class="input" name="voice">${VOICES.map(v => `<option>${esc(v)}</option>`).join('')}</select>
      <span class="silk">Rate</span><input class="input" name="rate" type="range" min="-30" max="30" value="0">
      <span class="silk">Pitch</span><input class="input" name="pitch" type="range" min="-20" max="20" value="0">
      <span class="silk">Style</span><select class="input" name="style">${STYLES.map(v => `<option>${esc(v)}</option>`).join('')}</select>
      <span class="silk">Catchphrase</span><input class="input" name="catch" maxlength="80" placeholder="Keep it low and slow.">
      <span></span><div class="sn-row"><button class="cap green lit" value="ok">Save host</button><button class="cap" value="cancel" formnovalidate>Cancel</button></div></form>`;
    document.body.appendChild(d); d.showModal();
    d.addEventListener('close', async () => {
      if (d.returnValue !== 'ok') return d.remove(); const f = d.querySelector('form'), v = n => f.elements[n].value;
      try { const r = await send('/api/sonia/hosts', {name: v('name'), voice: v('voice'), rate: `${+v('rate') >= 0 ? '+' : ''}${v('rate')}%`, pitch: `${+v('pitch') >= 0 ? '+' : ''}${v('pitch')}Hz`, style: v('style'), catch: v('catch') ? [v('catch')] : []});
        await loadHosts(); await put({host: r.id}, `${r.name} added. Tap Preview to hear them.`); } catch (e) { say('Could not add host: ' + e.message); }
      d.remove();
    });
  };
  $('#snHostRen') && ($('#snHostRen').onclick = async () => {
    const id = $('#snHost').value; const cur = (HOSTS.find(h => h.id === id) || {}).name || '';
    const name = prompt('Rename this host', cur);
    if (!name || name.trim() === cur) return;
    try { await api('/api/sonia/hosts/' + encodeURIComponent(id), {method: 'PATCH', body: JSON.stringify({name: name.trim()})}); await loadHosts(); await load(); say('Renamed.'); }
    catch (e) { say(e.message); }
  });
  $('#snHostDel').onclick = async () => { const id = $('#snHost').value; if (!confirm('Delete this custom host?')) return;
    try { await api('/api/sonia/hosts/' + encodeURIComponent(id), {method: 'DELETE'}); await loadHosts(); await load(); } catch (e) { say(e.message); } };

  $('#snChatForm') && ($('#snChatForm').onsubmit = async ev => {
    ev.preventDefault();
    const input = $('#snChatText'); const text = input.value.trim(); if (!text) return;
    input.value = '';
    CHAT = CHAT.concat({role: 'user', text}); renderChat();
    try {
      const r = await send('/api/sonia/chat', {message: text});
      CHAT = r.messages || CHAT.concat({role: 'assistant', text: r.reply, fallback: r.fallback, model: r.model, provider: r.provider});
      if (r.notes) NOTES = r.notes;
      if (ST) ST.on_demand = r.on_demand || null;
      renderChat(); renderNotes(); renderOnDemand();
    } catch (e) {
      CHAT = CHAT.concat({role: 'assistant', text: 'Could not reach me: ' + e.message}); renderChat();
    }
  });
  $('#snChatClear') && ($('#snChatClear').onclick = async () => {
    if (!confirm('Clear the chat history? Show notes stay.')) return;
    try { await api('/api/sonia/chat', {method: 'DELETE'}); CHAT = []; renderChat(); } catch (e) { say(e.message); }
  });


  /* ---- live co-host (Web Speech in the studio, reply into the air bus) ---- */
  const CO = {on: false, auto: false, sil: 3, rec: null, held: '', interim: '', speaking: false, log: [], timer: null, busy: false};
  try { const s = JSON.parse(localStorage.getItem('sn.cohost') || 'null'); if (s) Object.assign(CO, {on:!!s.on, auto:!!s.auto, sil: +(s.sil||3)}); } catch (e) {}
  const saveCO = () => { try { localStorage.setItem('sn.cohost', JSON.stringify({on:CO.on, auto:CO.auto, sil:CO.sil})); } catch (e) {} };
  const SpeechRec = window.SpeechRecognition || window.webkitSpeechRecognition;
  function liveBrowser() { try { return !!(window.OA && window.OA.S && window.OA.S.mode === 'live' && window.OA.S.src === 'browser'); } catch (e) { return false; } }
  function liveMac() { try { return !!(window.OA && window.OA.S && window.OA.S.mode === 'live' && window.OA.S.src === 'mac'); } catch (e) { return false; } }
  function renderCohost() {
    try { paintLight(); } catch (e) {}
    const onb = $('#snCohostOn'), autob = $('#snCohostAuto'), toss = $('#snToss'), note = $('#snCohostNote'), heard = $('#snCohostHeard'), silv = $('#snCohostSilV'), sil = $('#snCohostSil');
    if (onb) onb.classList.toggle('on-sw', CO.on);
    if (autob) autob.classList.toggle('on-sw', CO.auto);
    if (sil) sil.value = CO.sil;
    if (silv) silv.textContent = CO.sil + 's';
    if (toss) {
      toss.disabled = !CO.on || CO.busy || CO.speaking || !(CO.held || '').trim();
      toss.classList.toggle('busy', CO.busy);
      toss.classList.toggle('ready', !!(CO.on && (CO.held || '').trim() && !CO.busy));
      const sub = $('#snTossSub');
      if (sub) sub.textContent = CO.busy ? 'She’s writing her comeback…' : (CO.speaking ? 'She’s on the mic…' : ((CO.held || '').trim() ? 'She’s got that — toss when you’re ready.' : 'Flip Co-host on, then talk. Hit this so she doesn’t talk over you.'));
    }
    if (heard) heard.textContent = !CO.on ? 'Listening is off.' : (CO.interim ? ('Hearing: “' + CO.interim + '”') : (CO.held ? ('Last up: “' + CO.held.slice(-240) + '”') : 'Listening… say something, then toss it to her.'));
    if (note) {
      if (!SpeechRec) note.textContent = 'This browser cannot transcribe speech (Web Speech API missing). Try Chrome or Edge on the laptop.';
      else if (liveBrowser()) note.textContent = 'You are LIVE from this browser. Her reply will play into the mix over your bed, usually in a few seconds.';
      else if (liveMac()) note.textContent = 'You are live from the Mac app. Toss to Host One and listeners will hear her in the live mix, usually in a few seconds.';
      else note.textContent = 'Rehearse here anytime. When you GO LIVE from this browser, the same toss plays into the live mix over your bed.';
    }
    const log = $('#snCohostLog');
    if (log) {
      const host = (ST && ST.host && ST.host.name) || 'Host One';
      log.innerHTML = (CO.log || []).map(m => `<div class="sn-bubble ${m.role}"><span class="who">${m.role === 'user' ? 'YOU' : esc(host)}</span>${esc(m.text)}</div>`).join('');
      log.scrollTop = log.scrollHeight;
    }
  }
  function stopRec() {
    try { if (CO.rec) { CO.rec.onend = null; CO.rec.stop(); } } catch (e) {}
    CO.rec = null;
  }
  function startRec() {
    if (!SpeechRec || !CO.on || CO.speaking || CO.busy) return;
    stopRec();
    try {
      const r = new SpeechRec();
      r.continuous = true; r.interimResults = true; r.lang = 'en-US';
      r.onresult = ev => {
        let inter = '', fin = '';
        for (let i = ev.resultIndex; i < ev.results.length; i++) {
          const t = ev.results[i][0].transcript || '';
          if (ev.results[i].isFinal) fin += (fin ? ' ' : '') + t;
          else inter += t;
        }
        if (fin) {
          CO.held = (CO.held ? CO.held + ' ' : '') + fin.trim();
          CO.interim = '';
          armAuto();
        } else {
          CO.interim = inter;
          clearTimeout(CO.timer);
        }
        renderCohost();
      };
      r.onerror = ev => { if (ev.error === 'not-allowed') { CO.on = false; saveCO(); const n = $('#snCohostNote'); if (n) n.textContent = 'Mic permission was blocked, so she cannot hear you in this browser.'; } renderCohost(); };
      r.onend = () => { CO.rec = null; if (CO.on && !CO.speaking && !CO.busy) setTimeout(startRec, 250); };
      r.start(); CO.rec = r;
    } catch (e) {
      const n = $('#snCohostNote'); if (n) n.textContent = 'Could not start listening: ' + (e.message || e);
    }
  }
  function armAuto() {
    clearTimeout(CO.timer);
    if (!CO.auto || !CO.on || CO.busy || CO.speaking) return;
    CO.timer = setTimeout(() => { if (CO.auto && (CO.held || '').trim()) tossToMimi(); }, CO.sil * 1000);
  }
  async function playOnAir(url) {
    const res = await fetch(url, {credentials: 'same-origin'});
    if (!res.ok) throw new Error('audio ' + res.status);
    const buf = await res.arrayBuffer();
    if (window.OA && typeof window.OA.playOnAir === 'function') {
      return window.OA.playOnAir(buf);
    }
    // fallback: local playback only
    const ctx = new (window.AudioContext || window.webkitAudioContext)();
    const decoded = await ctx.decodeAudioData(buf.slice(0));
    const src = ctx.createBufferSource(); src.buffer = decoded; src.connect(ctx.destination); src.start();
    return decoded.duration;
  }
  async function tossToMimi() {
    const text = (CO.held || '').trim();
    if (!text || CO.busy || CO.speaking) return;
    CO.busy = true; clearTimeout(CO.timer); stopRec(); renderCohost();
    CO.log = (CO.log || []).concat({role: 'user', text}).slice(-20);
    CO.held = ''; CO.interim = '';
    const hist = CO.log.slice(-8).map(m => ({role: m.role, text: m.text}));
    try {
      const src = liveMac() ? 'mac' : (liveBrowser() ? 'browser' : 'studio');
      const r = await send('/api/sonia/cohost', {transcript: text, history: hist, source: src, overlay: liveMac()});
      const reply = (r && r.reply) || '…';
      CO.log = CO.log.concat({role: 'assistant', text: reply, ms: r.ms, model: r.model}).slice(-20);
      renderCohost();
      if (r && r.url) {
        CO.speaking = true; renderCohost();
        const dur = await playOnAir(r.url);
        await new Promise(res => setTimeout(res, Math.max(400, (dur || 2) * 1000)));
      }
    } catch (e) {
      CO.log = CO.log.concat({role: 'assistant', text: 'Could not jump in: ' + (e.message || e)}).slice(-20);
    } finally {
      CO.busy = false; CO.speaking = false; renderCohost();
      if (CO.on) startRec();
    }
  }
  // readiness light: only READY after the server really warmed her brain + voice
  const LT = {state: 'idle', reason: '', ms: 0};
  function paintLight() {
    const el = $('#snCohostLight'); if (!el) return;
    let cls = 'idle', txt = 'OFF', title = '';
    if (CO.on) {
      if (CO.speaking) { cls = 'talk'; txt = 'Host One talking'; }
      else if (CO.busy) { cls = 'prep'; txt = 'Host One thinking'; }
      else if (LT.state === 'preparing') { cls = 'prep'; txt = 'Getting ready…'; }
      else if (LT.state === 'ready') { cls = 'ready'; txt = 'READY TO CHAT'; title = 'Brain + voice checked' + (LT.ms ? ' in ' + (LT.ms / 1000).toFixed(1) + 's' : ''); }
      else if (LT.state === 'error') { cls = 'err'; txt = 'Not ready: ' + (LT.reason || 'unknown'); title = 'Tap Co-host twice to retry'; }
      else { cls = 'prep'; txt = 'Checking…'; }
    }
    el.className = 'sn-light ' + cls; el.title = title; el.querySelector('b').textContent = txt;
  }
  async function armCohost() {
    LT.state = 'preparing'; LT.reason = ''; paintLight();
    try {
      const r = await send('/api/sonia/cohost/arm', {});
      LT.state = r.state; LT.reason = r.error || ''; LT.ms = r.total_ms || 0;
      if (r.state === 'ready' && r.ctx && r.ctx.length) { const n = $('#snCohostNote'); if (n) n.textContent = 'She knows: ' + r.ctx.join(' · ').slice(0, 260); }
    } catch (e) { LT.state = 'error'; LT.reason = (e.message || 'server unreachable').slice(0, 80); }
    paintLight();
  }
  setInterval(async () => { if (!CO.on || LT.state === 'preparing') return;
    try { const r = await api('/api/sonia/cohost/status'); if (r.state !== 'ready' && LT.state === 'ready') armCohost(); } catch (e) {} paintLight(); }, 20000);
  $('#snCohostOn') && ($('#snCohostOn').onclick = () => {
    CO.on = !CO.on; saveCO();
    if (CO.on) { startRec(); armCohost(); } else { clearTimeout(CO.timer); stopRec(); CO.held = ''; CO.interim = ''; LT.state = 'idle'; send('/api/sonia/cohost/off', {}).catch(() => {}); }
    renderCohost(); paintLight();
  });
  if (CO.on) armCohost();
  $('#snCohostAuto') && ($('#snCohostAuto').onclick = () => { CO.auto = !CO.auto; saveCO(); if (CO.auto) armAuto(); else clearTimeout(CO.timer); renderCohost(); });
  $('#snCohostSil') && ($('#snCohostSil').oninput = e => { CO.sil = +e.target.value || 3; saveCO(); renderCohost(); });
  $('#snToss') && ($('#snToss').onclick = () => tossToMimi());
  renderCohost();
  setInterval(() => { if ($('#snCohost') && !document.hidden) renderCohost(); }, 4000);

  if (window.visualViewport && $('#snChatForm')) {
    const form = $('#snChatForm');
    const pin = () => {
      const vv = visualViewport;
      const gap = Math.max(0, window.innerHeight - vv.height - vv.offsetTop);
      form.style.paddingBottom = gap ? (gap + 'px') : '';
    };
    visualViewport.addEventListener('resize', pin);
    visualViewport.addEventListener('scroll', pin);
    pin();
  }



  /* ---- crew: on-shift toggles, duo slider, voices, preview, jingle ---- */
  function renderCrew() {
    const cr = ST && ST.crew; if (!cr || !$('#snCrewBtns')) return;
    $('#snCrewBtns').innerHTML = cr.roster.map(h => `<button class="cap sn-crewbtn ${h.on ? 'on-sw lit' : ''}" role="switch" aria-checked="${h.on}" type="button" data-crew="${esc(h.id)}">${esc(h.name)} · ${h.on ? 'ON SHIFT' : 'off'}</button>`).join('');
    const names = cr.roster.filter(h => h.on).map(h => h.name);
    $('#snCrewNote').textContent = names.length > 1 ? `— ${names.join(' + ')} host together` : `— ${names[0] || 'Host One'} solo`;
    const f = (ST.config && ST.config.duo_freq != null) ? ST.config.duo_freq : 85;
    if ($('#snDuoPct')) { $('#snDuoPct').value = f; $('#snDuoV').textContent = f + '%'; }
    const cv = (MODELS && MODELS.crew_voices) || {};
    const fill = (sel, opts, cur) => { if (!sel || !opts) return; if (sel.dataset.filled !== '1') { sel.innerHTML = opts.map(o => `<option value="${esc(o.id)}">${esc(o.label || o.id)}</option>`).join(''); sel.dataset.filled = '1'; } if (cur) sel.value = cur; };
    fill($('#snLolaVoice'), cv.lola, ST.config.lola_voice || 'Kore');
    fill($('#snEtVoice'), cv.et, ST.config.et_voice || 'Algenib');
    const gm = $('#snGroupAuto'); if (gm) gm.classList.toggle('on-sw', !!ST.config.group_auto);
  }
  $('#snCrewBtns') && ($('#snCrewBtns').onclick = ev => {
    const b = ev.target.closest('[data-crew]'); if (!b || !ST) return;
    const on = {}; ST.crew.roster.forEach(h => on[h.id] = h.on); on[b.dataset.crew] = !on[b.dataset.crew];
    if (!Object.values(on).some(Boolean)) { say('At least one host has to be on shift.'); return; }
    put({shift: on}, 'On shift: ' + ST.crew.roster.filter(h => on[h.id]).map(h => h.name).join(' + '));
  });
  $('#snDuoPct') && ($('#snDuoPct').oninput = e => { ST.config.duo_freq = +e.target.value; renderCrew(); debounce({duo_freq: +e.target.value}); });
  $('#snLolaVoice') && ($('#snLolaVoice').onchange = e => put({lola_voice: e.target.value}, 'Host Two\u2019s voice saved.'));
  $('#snEtVoice') && ($('#snEtVoice').onchange = e => put({et_voice: e.target.value}, 'Voice saved.'));
  async function crewAudio(path, body, label) {
    $('#snScript').innerHTML = `<span class="silk">${label} Rendering… (20–60 s)</span>`;
    try {
      const r = await send(path, body);
      $('#snScript').textContent = (r.hosts ? r.hosts.join(' + ') + ':\n' : '') + (r.script || []).join('\n') + (r.engine ? `\n[voices: ${r.engine}]` : '');
      const a = $('#snAudio'); a.src = r.url; a.play().catch(() => {});
    } catch (e) { $('#snScript').textContent = 'Failed: ' + e.message; }
  }
  $('#snCrewPrev') && ($('#snCrewPrev').onclick = () => {
    const ids = ST.crew.roster.filter(h => h.on).map(h => h.id);
    if (ids.length < 2) { say('Turn on at least two hosts to preview a duo.'); return; }
    crewAudio('/api/sonia/crew/preview', {hosts: ids}, 'Crew preview.');
  });
  $('#snCrewJingle') && ($('#snCrewJingle').onclick = () => crewAudio('/api/sonia/imaging', {}, 'Crew jingle.'));

  /* ---- research topics ---- */
  let RES = {topics: [], counts: {}}, RESOPEN = {};
  function renderResearch() {
    const box = $('#snResList'); if (!box) return;
    const ts = RES.topics || [];
    const c = RES.counts || {};
    if ($('#snResCount')) $('#snResCount').textContent = ts.length ? `· ${c.ready || 0} ready · ${c.queued || 0} queued${c.researching ? ' · researching…' : ''}${c.used ? ' · ' + c.used + ' used' : ''}` : '';
    if (!ts.length) { box.innerHTML = '<span class="sub2">No topics yet.</span>'; return; }
    box.innerHTML = ts.map(t => {
      const sh = t.sheet;
      const sheet = (sh && RESOPEN[t.id]) ? `<div class="sn-sheet"><div>${esc(sh.summary || '')}</div><ul>${(sh.facts || []).map(f => `<li>${esc(f.text)} <span class="sub2">[${esc(f.source)}]</span></li>`).join('')}</ul>
        <div class="sub2">Sources: ${(sh.sources || []).map(s => `<a href="${esc(s.url)}" target="_blank" rel="noopener noreferrer">${esc(s.id)} ${esc(s.title)}</a>`).join(' · ')}</div>
        <div class="sub2">${sh.how === 'llm' ? 'Summarized from the sources' + (sh.model ? ' by ' + esc(sh.model) : '') : 'Quoted directly from sources (no model)'} · researched ${new Date((sh.at || 0) * 1000).toLocaleString()}</div></div>` : '';
      return `<div class="sn-res" data-rid="${esc(t.id)}"><div class="sn-res-h"><b>${esc(t.title)}</b><span class="sn-chip ${esc(t.status)}">${esc(t.status)}${t.status === 'used' && t.used_count ? ' ×' + t.used_count : ''}</span>
        <span class="sn-chip queued" title="Priority">${esc(t.priority || 'normal')}</span>
        ${t.by === 'crew' ? '<span class="sn-chip queued">asked by crew</span>' : ''}
        <button class="cap" type="button" data-resprio="up" title="Higher priority">▲</button><button class="cap" type="button" data-resprio="down" title="Lower priority">▼</button>
        ${sh ? `<button class="cap" type="button" data-resopen="1">${RESOPEN[t.id] ? 'Hide' : 'Facts'}</button>` : ''}
        ${(t.status === 'failed' || t.status === 'ready' || t.status === 'used') ? '<button class="cap" type="button" data-resretry="1" title="Research again">↻</button>' : ''}
        <button class="cap" type="button" data-resdel="1">✕</button></div>
        ${t.status === 'failed' ? `<div class="sub2">Couldn't finish: ${esc(t.error || 'no sources')}</div>` : ''}${sheet}</div>`;
    }).join('');
  }
  let RESPOLL = null;
  async function loadResearch() {
    try { RES = await api('/api/sonia/research', {silent:true}); renderResearch(); } catch (e) {}
    clearTimeout(RESPOLL);
    const busy = (RES.counts && ((RES.counts.queued || 0) + (RES.counts.researching || 0)) > 0);
    RESPOLL = setTimeout(() => { if (!document.hidden && location.hash === '#onair') loadResearch(); else if (busy) loadResearch(); }, busy ? 6000 : 30000);
  }
  $('#snResAdd') && ($('#snResAdd').onsubmit = async ev => {
    ev.preventDefault(); const text = $('#snResText').value.trim(); if (!text) return;
    try { RES = await send('/api/sonia/research', {title: text, priority: $('#snResPrio').value}); $('#snResText').value = ''; renderResearch(); say(RES.result === 'queued' ? 'Queued. The crew will research it.' : RES.result); loadResearch(); }
    catch (e) { say('Could not add: ' + e.message); }
  });
  $('#snResList') && ($('#snResList').onclick = async ev => {
    const row = ev.target.closest('[data-rid]'); if (!row) return; const id = row.dataset.rid; const b = ev.target.closest('button'); if (!b) return;
    try {
      if (b.dataset.resdel) { if (!confirm('Delete this topic and its fact sheet?')) return; RES = await api('/api/sonia/research/' + encodeURIComponent(id), {method: 'DELETE'}); }
      else if (b.dataset.resprio) RES = await send('/api/sonia/research/' + encodeURIComponent(id) + '/priority', {priority: b.dataset.resprio});
      else if (b.dataset.resopen) { RESOPEN[id] = !RESOPEN[id]; }
      else if (b.dataset.resretry) { await send('/api/sonia/research/' + encodeURIComponent(id) + '/retry', {}); RES = await api('/api/sonia/research', {silent:true}); }
      renderResearch(); loadResearch();
    } catch (e) { say('Failed: ' + e.message); }
  });

  /* ---- Group Chat tab ---- */
  let GRP = {messages: [], ideas: [], hosts: []}, GTAB = 'events';
  $('#snCrewAir') && ($('#snCrewAir').onclick = async () => {
    const b = $('#snCrewAir'), n = $('#snCrewAirNote'); b.disabled = true; n.textContent = 'Building the segment with the crew… (1–3 minutes)';
    try { await send('/api/sonia/crew-segment', {format: $('#snCrewFmt').value || null});
      for (let i = 0; i < 90; i++) { await new Promise(r => setTimeout(r, 4000));
        const s = await api('/api/sonia/crew-segment/status');
        if (s.state === 'done') { n.textContent = 'Queued: ' + s.result.label + ' · ' + s.result.chunks + ' parts. It airs after the current song.'; break; }
        if (s.state === 'failed') { n.textContent = 'Could not build it: ' + ((s.result && s.result.why) || 'try again in a minute'); break; } } }
    catch (e) { n.textContent = 'Could not build it: ' + (e.message || e); }
    b.disabled = false;
  });
  const QLBL = {
    starting: 'Starting…',
    researching: 'Looking it up…',
    huddling: 'Crew is gathering…',
    writing: 'Writing the bit…',
    voicing: 'Voicing the lines…',
    holding: 'Ready, holding for the next track ending…',
    queued: 'Queued'
  };
  let QPOLL = false;
  function fmtLeft(s) {
    s = Math.max(0, Math.round(Number(s) || 0));
    const m = Math.floor(s / 60);
    return m ? (m + ':' + String(s % 60).padStart(2, '0')) : (s + 's');
  }
  async function pollQuick() {
    if (QPOLL) return; QPOLL = true;
    const n = $('#snQuickNote'), b = $('#snQuickAir');
    try {
      for (let i = 0; i < 200; i++) {
        const s = await api('/api/sonia/quick-segment/status');
        const host = s.host || 'Host One';
        if (s.state === 'building' && n) {
          const stage = QLBL[s.stage] || s.note || 'Working…';
          const left = (s.remaining != null) ? ' · on air in ' + fmtLeft(s.remaining) : '';
          n.textContent = host + ': ' + stage + ' ' + Math.round(s.elapsed || 0) + 's' + left;
        }
        if (s.state === 'done') {
          const r = s.result || {};
          const when = (r.airs_in != null) ? ('Airs in ' + fmtLeft(r.airs_in) + '.') :
                       (r.held ? 'Held for the next track ending.' : 'Airs at the end of this track.');
          const warn = r.warning ? (' ' + r.warning) : '';
          if (n) n.textContent = 'Queued in ' + s.secs + 's: "' + (r.title || 'the bit') + '" (' + Math.round(r.duration || 0) + 's). ' + when + warn;
          loadGroup();
          // Keep counting down for a while so the owner can see the real remaining time.
          if (r.airs_in != null && r.airs_in > 1 && i < 180) { await new Promise(res => setTimeout(res, 1500)); continue; }
          break;
        }
        if (s.state === 'failed') { if (n) n.textContent = 'Could not build it: ' + ((s.result && s.result.why) || 'try again'); loadGroup(); break; }
        if (s.state === 'idle') break;
        if (i % 3 === 2) loadGroup();
        await new Promise(r => setTimeout(r, 1500));
      }
    } catch (e) { if (n) n.textContent = 'Status check failed: ' + (e.message || e); }
    QPOLL = false; if (b) b.disabled = false;
  }
  window.snPollQuick = pollQuick;
  $('#snQuickAir') && ($('#snQuickAir').onclick = async () => {
    const b = $('#snQuickAir'), n = $('#snQuickNote'), t = $('#snQuickText'); b.disabled = true; n.textContent = 'Starting…';
    try { await send('/api/sonia/quick-segment', {topic: (t.value || '').trim()}); t.value = ''; pollQuick(); }
    catch (e) { n.textContent = 'Could not start: ' + (e.message || e); b.disabled = false; }
  });
  function showEvTab(t) {
    GTAB = t;
    $$('[data-evtab]').forEach(b => { const on = b.dataset.evtab === t; b.classList.toggle('on-sw', on); b.setAttribute('aria-selected', on); });
    if ($('#evPaneEvents')) $('#evPaneEvents').hidden = t !== 'events';
    if ($('#evPaneGroup')) $('#evPaneGroup').hidden = t !== 'group';
    if ($('#evPaneManager')) $('#evPaneManager').hidden = t !== 'manager';
    try { localStorage.setItem('sn.evtab', t); } catch (e) {}
    if (t === 'group') loadGroup();
    if (t === 'manager') startMgr(); else stopMgr();
  }
  $$('[data-evtab]').forEach(b => b.onclick = () => showEvTab(b.dataset.evtab));
  try { const ev0 = localStorage.getItem('sn.evtab'); if (ev0 === 'group' || ev0 === 'manager') showEvTab(ev0); } catch (e) {}
  $$('[data-evgo]').forEach(a => a.addEventListener('click', () => setTimeout(() => showEvTab(a.dataset.evgo || 'group'), 30)));

  let MGR_T = null;
  function stopMgr() { if (MGR_T) { clearInterval(MGR_T); MGR_T = null; } if (window.mgrPixel && window.mgrPixel.pause) window.mgrPixel.pause(); }

  let MGR_OWNER = false;
  window._mgrOwner = false;
  window._mgrConvo = null;
  window._mgrSending = false;
  window._mgrQueue = [];
  window._mgrPending = [];
  window._mgrDraining = false;
  window._mgrAuthChecked = false;

  async function mgrCheckAuth() {
    try {
      // Do not use api(): a 401 there would pop the full dashboard login over listeners.
      const r = await fetch('/api/auth/me', {credentials: 'same-origin', headers: {'X-ETB': '1'}});
      if (!r.ok) { window._mgrOwner = false; return null; }
      const me = await r.json();
      window._mgrOwner = !!(me && (me.role === 'owner' || me.user));
      if (window._mgrOwner) document.body.classList.remove('need-login');
      return me;
    } catch (e) {
      window._mgrOwner = false;
      return null;
    }
  }

  function mgrSetErr(msg) {
    window._mgrChatError = msg || null;
    const err = document.getElementById('mgrChatErr');
    const st = document.getElementById('mgrChatStatus');
    if (err) {
      err.hidden = !msg;
      err.textContent = msg || '';
    }
    if (st && msg) st.textContent = msg;
  }

  function mgrOpenLogin() {
    try { localStorage.setItem('sn.evtab', 'manager'); } catch (e) {}
    if (location.hash !== '#events') location.hash = 'events';
    document.body.classList.add('need-login');
    const u = document.getElementById('user');
    if (u) setTimeout(function () { try { u.focus(); } catch (e) {} }, 50);
  }

  function mgrSyncAuth() {
    const form = document.getElementById('mgrChatForm');
    const note = document.getElementById('mgrChatNote');
    const sign = document.getElementById('mgrSignIn');
    const on = !!window._mgrOwner;
    if (form) form.hidden = !on;
    if (sign) sign.hidden = on;
    if (note) {
      note.textContent = on
        ? 'Signed in as owner. Tell her what to do — new pieces still preview first unless you say to put them on air.'
        : 'Read-only for listeners. Sign in to command the Boss with the same owner password you use for the dashboard.';
    }
  }

  function mgrScrollLog() {
    const log = document.getElementById('mgrChatLog');
    if (!log) return;
    const go = function () { try { log.scrollTop = log.scrollHeight; } catch (e) {} };
    go();
    requestAnimationFrame(function () { go(); setTimeout(go, 80); });
  }

  function mgrPaintChat(thinking) {
    const av = document.getElementById('mgrAvatar');
    const log = document.getElementById('mgrChatLog');
    const st = document.getElementById('mgrChatStatus');
    const busy = !!thinking || !!window._mgrDraining || (window._mgrQueue && window._mgrQueue.length);
    const think = busy;
    if (av) av.classList.toggle('is-thinking', think);
    if (st && !window._mgrChatError) st.textContent = think ? 'Thinking…' : 'On watch';
    if (!log) return;
    const face = window._bossFace || 'assets/boss-face.png';
    const signed = !!window._mgrOwner;
    let msgs;
    if (signed && Array.isArray(window._mgrConvo) && window._mgrConvo.length) {
      msgs = window._mgrConvo.slice();
    } else if (signed) {
      msgs = [];
    } else {
      msgs = (window._mgrPublicChat || []);
    }
    if (signed && Array.isArray(window._mgrPending)) {
      window._mgrPending.forEach(function (p) {
        msgs.push({kind: 'owner', text: p.text, time: p.time || ''});
      });
    }
    const rows = msgs.map(function (m) {
      const mine = m.kind === 'owner' || m.role === 'user';
      const when = m.time ? '<span class="when">' + mgrEsc(m.time) + '</span>' : '';
      if (mine) {
        return '<div class="mgr-msg user"><div class="sn-bubble user" data-who="owner"><div class="sn-msg-h"><span class="who">YOU</span>' + when + '</div>' + mgrEsc(m.text || '') + '</div></div>';
      }
      return '<div class="mgr-msg"><img class="mgr-msg-face" src="' + face + '" alt="">' +
        '<div class="sn-bubble assistant" data-who="boss"><div class="sn-msg-h"><span class="who">THE BOSS</span>' + when +
        '</div>' + mgrEsc(m.text || '') + '</div></div>';
    });
    if (think) {
      rows.push(
        '<div class="mgr-msg typing"><img class="mgr-msg-face" src="' + face + '" alt="">' +
        '<div class="sn-bubble assistant" data-who="boss" aria-label="The Boss is typing"><span class="mgr-dot"></span><span class="mgr-dot"></span><span class="mgr-dot"></span></div></div>'
      );
    }
    if (!rows.length) {
      log.innerHTML = signed
        ? '<span class="sub2">No messages yet. Tell her what you need.</span>'
        : '<span class="sub2">The Boss hasn\'t posted a note yet.</span>';
    } else {
      log.innerHTML = rows.join('');
      mgrScrollLog();
    }
  }

  async function mgrLoadConvo() {
    if (!window._mgrOwner) { window._mgrConvo = null; return; }
    try {
      const r = await fetch('/api/manager/chat', {credentials: 'same-origin', headers: {'X-ETB': '1'}});
      if (r.status === 401 || r.status === 403) { window._mgrOwner = false; window._mgrConvo = null; mgrSyncAuth(); return; }
      if (!r.ok) return;
      const d = await r.json();
      if (d && Array.isArray(d.messages)) window._mgrConvo = d.messages;
    } catch (e) {}
  }

  function mgrBusy() {
    return !!window._mgrDraining || (window._mgrQueue && window._mgrQueue.length);
  }

  async function mgrDrainChat() {
    if (window._mgrDraining) return;
    window._mgrDraining = true;
    const st = document.getElementById('mgrChatStatus');
    const form = document.getElementById('mgrChatForm');
    let okAny = false;
    try {
      while (window._mgrQueue && window._mgrQueue.length) {
        const item = window._mgrQueue.shift();
        const text = item && item.text;
        if (!text) {
          if (window._mgrPending && window._mgrPending.length) window._mgrPending.shift();
          continue;
        }
        mgrSetErr(null);
        if (st && !window._mgrChatError) st.textContent = 'Thinking…';
        if (window.mgrPixel && window.mgrPixel.chatWaiting) window.mgrPixel.chatWaiting();
        mgrPaintChat(true);
        try {
          const r = await fetch('/api/manager/chat', {
            method: 'POST',
            credentials: 'same-origin',
            headers: {'Content-Type': 'application/json', 'X-ETB': '1'},
            body: JSON.stringify({text: text, message: text})
          });
          const d = await r.json().catch(() => ({}));
          if (r.status === 401 || r.status === 403) {
            window._mgrOwner = false;
            window._mgrConvo = null;
            window._mgrQueue = [];
            window._mgrPending = [];
            mgrSyncAuth();
            mgrSetErr((d && d.error) ? String(d.error) : 'Sign in to command the Boss');
            if (window.mgrPixel && window.mgrPixel.chatReply) window.mgrPixel.chatReply('');
            break;
          }
          if (!r.ok || (d && d.ok === false)) {
            const msg = (d && d.error) ? String(d.error) : 'Could not reach the Boss';
            mgrSetErr(msg);
            // Keep the remaining queue; drop only this failed pending bubble if the server rejected it.
            if (window._mgrPending && window._mgrPending.length && window._mgrPending[0].text === text) {
              window._mgrPending.shift();
            }
            if (window.mgrPixel && window.mgrPixel.chatReply) window.mgrPixel.chatReply('');
            continue;
          }
          if (d && Array.isArray(d.messages) && d.messages.length) window._mgrConvo = d.messages;
          else if (d && d.reply) {
            window._mgrConvo = (window._mgrConvo || []).concat(
              {kind: 'owner', text: text, time: d.time || ''},
              {kind: 'boss', text: d.reply, time: d.time || ''}
            );
          } else {
            mgrSetErr('The Boss did not return a reply. Try again in a moment.');
            continue;
          }
          if (window._mgrPending && window._mgrPending.length && window._mgrPending[0].text === text) {
            window._mgrPending.shift();
          }
          var replyTxt = d && d.reply;
          if (!replyTxt && Array.isArray(window._mgrConvo) && window._mgrConvo.length) {
            var last = window._mgrConvo[window._mgrConvo.length - 1];
            if (last && last.kind !== 'owner') replyTxt = last.text;
          }
          if (window.mgrPixel && window.mgrPixel.chatReply) window.mgrPixel.chatReply(replyTxt || '');
          okAny = true;
          if (form && form.scrollIntoView) {
            try { form.scrollIntoView({block: 'nearest', behavior: 'smooth'}); } catch (e) {}
          }
        } catch (e) {
          mgrSetErr('Could not reach the Boss');
          if (window.mgrPixel && window.mgrPixel.chatReply) window.mgrPixel.chatReply('');
        }
        mgrPaintChat(mgrBusy());
      }
    } finally {
      window._mgrDraining = false;
      mgrPaintChat(false);
      if (okAny && typeof loadMgr === 'function') loadMgr();
    }
  }

  function mgrSendChat(ev) {
    if (ev) { ev.preventDefault(); ev.stopPropagation(); }
    const input = document.getElementById('mgrChatInput');
    const text = (input && input.value || '').trim();
    if (!window._mgrOwner) {
      mgrSetErr('Sign in to command the Boss');
      mgrSyncAuth();
      return false;
    }
    if (!text) return false;
    mgrSetErr(null);
    if (input) input.value = '';
    window._mgrPending = window._mgrPending || [];
    window._mgrQueue = window._mgrQueue || [];
    window._mgrPending.push({text: text, time: ''});
    window._mgrQueue.push({text: text});
    mgrPaintChat(true);
    mgrDrainChat();
    return false;
  }

  function mgrBindChat() {
    const form = document.getElementById('mgrChatForm');
    const btn = document.getElementById('mgrChatSend');
    const signBtn = document.getElementById('mgrSignInBtn');
    if (signBtn && !signBtn.dataset.bound) {
      signBtn.dataset.bound = '1';
      signBtn.addEventListener('click', function (e) { e.preventDefault(); mgrOpenLogin(); });
    }
    if (!form || form.dataset.bound) return;
    form.dataset.bound = '1';
    form.addEventListener('submit', mgrSendChat);
    if (btn) btn.addEventListener('click', function (e) {
      // iOS: button tap should send even if submit is flaky
      if (form.requestSubmit) return; // let submit fire
      e.preventDefault();
      mgrSendChat(e);
    });
  }

  window.mgrAfterLogin = function () {
    try { localStorage.setItem('sn.evtab', 'manager'); } catch (e) {}
    if (location.hash !== '#events') location.hash = 'events';
    showEvTab('manager');
    mgrCheckAuth().then(function () { mgrSyncAuth(); return mgrLoadConvo(); }).then(function () { loadMgr(); });
  };


  function mgrAvatarSetup() {
    const root = document.getElementById('mgrAvatar');
    const vid = document.getElementById('mgrAvatarVideo');
    const fallback = document.getElementById('mgrAvatarFallback');
    if (!root || !vid) return;
    const showPoster = () => {
      root.classList.add('is-fallback');
      try { vid.pause(); } catch (e) {}
      vid.removeAttribute('autoplay');
      if (fallback) fallback.hidden = false;
    };
    const reduced = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduced) { showPoster(); return; }
    if (fallback) fallback.hidden = false; // sits under the video as a poster layer
    vid.addEventListener('error', showPoster);
    vid.querySelectorAll('source').forEach(s => s.addEventListener('error', () => {
      // only fall back if the video has no usable source left
      if (!vid.currentSrc) showPoster();
    }));
    const tryPlay = () => { const p = vid.play(); if (p && p.catch) p.catch(function(){}); };
    if (vid.readyState >= 2) tryPlay();
    else vid.addEventListener('canplay', tryPlay, {once: true});
  }

  function startMgr() {
    mgrAvatarSetup();
    if (window.mgrPixel && window.mgrPixel.init) window.mgrPixel.init();
    mgrBindChat();
    mgrCheckAuth().then(() => { mgrSyncAuth(); return mgrLoadConvo(); }).then(() => loadMgr());
    if (!MGR_T) MGR_T = setInterval(loadMgr, 20000);
  }
  function mgrEsc(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c])); }
  function mgrBadge(st) {
    const ok = String(st || '').toLowerCase();
    const cls = ok === 'on-time' ? 'ok' : (ok === 'early' || ok === 'late' ? 'warn' : (ok === 'missed' ? 'bad' : 'idle'));
    return '<span class="mgr-badge ' + cls + '">' + mgrEsc(st || '—') + '</span>';
  }
  async function loadMgr() {
    const u = $('#mgrUpdated'), t = $('#mgrShows'), r = $('#mgrReady'), a = $('#mgrAlerts'), f = $('#mgrFixes');
    try {
      const res = await fetch('/manager-status.json?t=' + Date.now(), { cache: 'no-store' });
      if (!res.ok) throw new Error('status ' + res.status);
      const d = await res.json();
      if (window.mgrPixel && window.mgrPixel.setStatus) window.mgrPixel.setStatus(d);
      if (u) u.textContent = d.updated ? ('Updated ' + d.updated) : '';
      if (t) {
        const rows = (d.shows || []).map(s => {
          const delta = (s.status === 'early' || s.status === 'late') && s.delta_min != null ? ' (' + (s.delta_min > 0 ? '+' : '') + s.delta_min + ' min)' : '';
          return '<tr><td class="ttl">' + mgrEsc(s.name) + '</td><td>' + mgrEsc(s.scheduled || '—') + '</td><td>' + mgrEsc(s.aired || '—') + '</td><td>' + mgrBadge(s.status) + delta + '</td></tr>';
        }).join('') || '<tr><td class="sub2">No programmed shows on the clock for today.</td></tr>';
        t.innerHTML = '<thead><tr><th>Show</th><th>Scheduled</th><th>Aired</th><th>Status</th></tr></thead><tbody>' + rows + '</tbody>';
      }
      if (r) {
        const m = d.mimi || {};
        const led = '<i class="led ' + (m.ready ? 'on' : '') + '"></i> ' + (m.ready ? 'Ready' : 'Not ready');
        const next = m.next_slot ? '<div class="sub2">Next: ' + mgrEsc(m.next_slot) + '</div>' : '';
        const checks = (m.checks || []).map(c => '<div class="mgr-check"><i class="led ' + (c.ok ? 'on' : '') + '"></i><span>' + mgrEsc(c.label) + (c.detail ? ' <span class="sub2">· ' + mgrEsc(c.detail) + '</span>' : '') + '</span></div>').join('');
        r.innerHTML = '<div class="mgr-readyline">' + led + '</div>' + next + checks;
      }
      const rotBox = document.getElementById('mgrRotation');
      if (rotBox) {
        const shows = (d.rotation && d.rotation.shows) || [];
        if (!shows.length) {
          rotBox.innerHTML = '<span class="sub2">No countdown show is on the clock today.</span>';
        } else {
          rotBox.innerHTML = shows.map(s => {
            const st = s.status === 'ok' ? 'ok' : (s.status === 'upcoming' ? 'idle' : 'warn');
            const bits = [
              (s.skits || 0) + ' skits',
              (s.ads || 0) + ' ads',
              (s.back_announces || 0) + ' back-announces',
              (s.gap_count || 0) + ' bare gaps'
            ].join(' · ');
            const reps = (s.repeats || []).length ? '<div class="sub2">Repeated: ' + mgrEsc(s.repeats.join(', ')) + '</div>' : '';
            return '<div class="mgr-rotrow"><div><b>' + mgrEsc(s.name) + '</b> ' + mgrBadge(s.status === 'ok' ? 'on-time' : s.status) + '</div><div class="sub2">' + mgrEsc(bits) + '</div>' + reps + '</div>';
          }).join('');
        }
      }
      const divBox = document.getElementById('mgrDiversity');
      if (divBox) {
        const dv = d.diversity || {};
        if (!dv.score_3h && dv.score_3h !== 0) {
          divBox.innerHTML = '<span class="sub2">Waiting for the first diversity check…</span>';
        } else {
          const st = dv.status === 'ok' ? 'ok' : (dv.status === 'watch' ? 'idle' : 'warn');
          const label = dv.status === 'ok' ? 'healthy' : (dv.status === 'watch' ? 'watch' : 'repeating');
          const bits = [];
          bits.push('<div class="mgr-divstat">' + mgrBadge(label) + ' 3h ' + mgrEsc(String(dv.score_3h)) + '% · 24h ' + mgrEsc(String(dv.score_24h)) + '%</div>');
          bits.push('<div class="mgr-divrow sub2">Last 3 hours: ' + mgrEsc(String(dv.unique_titles_3h || 0)) + ' unique titles in ' + mgrEsc(String(dv.plays_3h || 0)) + ' songs.</div>');
          bits.push('<div class="mgr-divrow sub2">Last 24 hours: ' + mgrEsc(String(dv.unique_titles_24h || 0)) + ' unique titles in ' + mgrEsc(String(dv.plays_24h || 0)) + ' songs.</div>');
          if (dv.top_artist) bits.push('<div class="mgr-divrow sub2">Most played artist: ' + mgrEsc(dv.top_artist) + ' (' + mgrEsc(String(dv.top_share)) + '%).</div>');
          const reps = [].concat(dv.title_repeats_3h || [], dv.title_repeats_24h || []);
          if (reps.length) bits.push('<div class="mgr-divrow sub2">Repeats: ' + mgrEsc(reps.join(', ')) + '</div>');
          if (dv.needs_api_restart) bits.push('<div class="mgr-divrow sub2">Tighter 24-hour caps are on disk and will load on the next API restart.</div>');
          divBox.innerHTML = bits.join('');
        }
      }
      const boss = d.boss || {};
      window._mgrPublicChat = boss.chat || [];
      if (!window._mgrChatError && !mgrBusy()) {
        /* leave a send-error visible until the next send */
      }
      mgrPaintChat(!!boss.thinking || mgrBusy());
      mgrSyncAuth();
      if (a) {
        const items = d.alerts || [];
        a.innerHTML = items.length ? ('<ul class="mgr-list">' + items.map(x => '<li><span class="sub2">' + mgrEsc(x.time || '') + '</span> ' + mgrEsc(x.text || '') + '</li>').join('') + '</ul>') : '<span class="sub2">None right now.</span>';
      }
      if (f) {
        const items = d.fixes || [];
        f.innerHTML = items.length ? ('<ul class="mgr-list">' + items.map(x => '<li><span class="sub2">' + mgrEsc(x.time || '') + '</span> ' + mgrEsc(x.text || '') + '</li>').join('') + '</ul>') : '<span class="sub2">None yet.</span>';
      }
    } catch (e) {
      if (u) u.textContent = 'Waiting for the first status update…';
    }
  }
  addEventListener('hashchange', () => { if (location.hash === '#events' && GTAB === 'group') loadGroup(); });
  const IDEA_LBL = {talk_show: 'talk show', segment: 'segment', mix: 'mix', skit: 'skit', jingle: 'jingle', contest: 'contest', other: 'idea', setlist_swap: 'set swap', bit: 'bit'};

  function fmtChatTs(ts) {
    const n = Number(ts);
    if (!Number.isFinite(n) || n <= 0) return '';
    const ms = n > 1e12 ? n : n * 1000;
    const d = new Date(ms);
    if (Number.isNaN(d.getTime())) return '';
    const partsOf = (date) => {
      const o = {};
      for (const p of new Intl.DateTimeFormat('en-US', {
        timeZone: 'America/Chicago', weekday: 'short', month: 'numeric', day: 'numeric',
        year: 'numeric', hour: 'numeric', minute: '2-digit', hour12: true
      }).formatToParts(date)) { if (p.type !== 'literal') o[p.type] = p.value; }
      return o;
    };
    const p = partsOf(d);
    if (!p.hour || !p.minute || !p.dayPeriod) return '';
    const time = p.hour + ':' + p.minute + ' ' + p.dayPeriod;
    const now = partsOf(new Date());
    if (p.year === now.year && p.month === now.month && p.day === now.day) return time;
    return p.weekday + ' ' + p.month + '/' + p.day + ', ' + time;
  }
  try { window.snFmtChatTs = fmtChatTs; } catch (e) {}

  function renderGroup() {
    const log = $('#snGroupLog'); if (!log) return;
    log.innerHTML = (GRP.messages || []).map(m => {
      const when = fmtChatTs(m.ts);
      const whenHtml = when ? `<span class="when">${esc(when)}</span>` : '';
      if (m.kind === 'owner') return `<div class="sn-bubble user"><div class="sn-msg-h"><span class="who">YOU</span>${whenHtml}</div>${esc(m.text)}</div>`;
      const tag = (m.provider && m.model) ? (m.provider + ' · ' + m.model) : '';
      return `<div class="sn-bubble assistant" data-who="${esc(m.who)}"><div class="sn-msg-h"><span class="who">${esc(m.name || m.who)}</span>${whenHtml}</div>${tag && m.provider !== 'rules' ? `<span class="sn-model">${esc(tag)}</span>` : ''}${esc(m.text)}</div>`;
    }).join('') || '<div class="sub2">Quiet in here. Say something, or hit “Let them riff” and they\u2019ll talk it out.</div>';
    log.scrollTop = log.scrollHeight;
    const showIdeasOn = document.documentElement.getAttribute('data-show-ideas') === 'on';
    const pend = (GRP.ideas || []).filter(i => i.status === 'proposed');
    const pendBadge = showIdeasOn ? pend : pend.filter(i => i.format === 'bit' || i.type === 'bit');
    if ($('#snGroupBadge')) $('#snGroupBadge').textContent = pendBadge.length ? pendBadge.length : '';
    if ($('#snNavBadge')) $('#snNavBadge').textContent = pendBadge.length ? pendBadge.length : '';
    if ($('#snIdeaCount')) $('#snIdeaCount').textContent = pend.length ? `· ${pend.length} waiting` : '';
    const pendShows = (GRP.ideas || []).filter(i => i.status === 'proposed' && i.format !== 'bit' && i.type !== 'bit');
    if ($('#snApproveAll')) $('#snApproveAll').disabled = !pendShows.length;
    const names = {}; (GRP.hosts || []).forEach(h => names[h.id] = h.name);
    const ideasOnly = (GRP.ideas || []).slice().reverse().filter(i => i.status !== 'rejected' && i.format !== 'bit' && i.type !== 'bit').slice(0, 24);
    const bitIdeas = (GRP.ideas || []).slice().reverse().filter(i => i.status !== 'rejected' && (i.format === 'bit' || i.type === 'bit')).slice(0, 16);
    if ($('#snIdeas')) $('#snIdeas').innerHTML = ideasOnly.length ? ideasOnly.map(i => ideaRow(i, names)).join('') : '<span class="sub2">No ideas yet.</span>';
    const bank = (GRP.bank || []).slice().reverse().slice(0, 16);
    if ($('#snBankCount')) $('#snBankCount').textContent = (GRP.bank_count ? '· ' + GRP.bank_count + ' saved' : '') + (bitIdeas.filter(i => i.status === 'proposed').length ? ' · ' + bitIdeas.filter(i => i.status === 'proposed').length + ' need OK' : '');
    const bankRows = bitIdeas.length ? bitIdeas.map(i => ideaRow(i, names)).join('') : '';
    if ($('#snBank')) $('#snBank').innerHTML = bankRows || '<span class="sub2">Bits they write for after upcoming tracks land here. Off-air until you approve one.</span>';
    if ($('#snGroupAuto')) $('#snGroupAuto').classList.toggle('on-sw', GRP.auto !== false);
    const ev = GRP.every || 10;
    if ($('#snGroupEvery')) {
      const sel = $('#snGroupEvery');
      if (![...sel.options].some(o => o.value === String(ev))) {
        const opt = document.createElement('option'); opt.value = String(ev); opt.textContent = ev + ' min'; sel.appendChild(opt);
      }
      sel.value = String(ev);
    }
    if ($('#snGroupMeta')) $('#snGroupMeta').textContent = `Nothing airs until you approve it · auto-chat ${GRP.auto === false ? 'off' : 'every ~' + ev + ' min'}`;
  }
  function ideaRow(i, names) {
    const airLbl = i.format === 'bit' || i.type === 'bit' ? 'Approve + air after this track' : 'Approve + air as talk show';
    const after = i.after_track ? ' · after ' + i.after_track : '';
    return `<div class="sn-idea" data-iid="${esc(i.id)}"><div class="row"><b>${esc(i.title)}</b><span class="sn-chip ${i.status === 'proposed' ? 'queued' : i.status === 'failed' ? 'failed' : 'ready'}">${esc(i.status === 'proposed' ? 'needs OK' : i.status)}</span><span class="sn-chip queued">${esc(IDEA_LBL[i.format] || i.format)}${i.minutes ? ' · ' + i.minutes + ' min' : ''}${esc(after)}</span><span class="sub2">lead: ${esc(names[i.lead] || i.lead)}</span></div>
      <div class="sub2">${esc(i.pitch || '')}${i.result ? ' — ' + esc(i.result) : ''}</div>
      <div class="row">${i.status === 'proposed' ? `<button class="cap green" data-iact="approve" type="button">${i.type === 'swap' ? 'Apply swap' : 'Approve (add to notes)'}</button>${i.type === 'swap' ? '' : '<button class="cap amber" data-iact="air" type="button">' + airLbl + '</button>'}<button class="cap" data-iact="reject" type="button">Reject</button>` : ''}<button class="cap" data-iact="delete" type="button">✕</button></div></div>`;
  }
  async function loadGroup() { try { GRP = await api('/api/sonia/group', {silent:true}); renderGroup(); } catch (e) {} }
  const grpBusy = on => { ['#snGroupRiff', '#snGroupForm button'].forEach(s => { const e = $(s); if (e) e.disabled = on; }); };
  $('#snGroupForm') && ($('#snGroupForm').onsubmit = async ev => {
    ev.preventDefault(); const i = $('#snGroupText'); const text = i.value.trim(); if (!text) return; i.value = '';
    GRP.messages = (GRP.messages || []).concat({kind: 'owner', who: 'owner', name: 'You', text, ts: Date.now() / 1000}); renderGroup(); grpBusy(true);
    try { GRP = await send('/api/sonia/group/message', {message: text}); renderGroup(); if (GRP && GRP.quick) pollQuick(); } catch (e) { say('Group chat: ' + e.message); loadGroup(); }
    grpBusy(false);
  });
  $('#snGroupRiff') && ($('#snGroupRiff').onclick = async () => { grpBusy(true); try { GRP = await send('/api/sonia/group/round', {}); renderGroup(); } catch (e) { say('Group chat: ' + e.message); } grpBusy(false); });
  $('#snGroupClear') && ($('#snGroupClear').onclick = async () => { if (!confirm('Clear the Group Chat messages? This only clears the chat.')) return; try { GRP = await api('/api/sonia/group', {method: 'DELETE'}); renderGroup(); } catch (e) { say(e.message); } });
  $('#snGroupAuto') && ($('#snGroupAuto').onclick = () => { const on = !(ST && ST.config && ST.config.group_auto); put({group_auto: on}, on ? 'Auto-chat on.' : 'Auto-chat off.').then(loadGroup); });
  $('#snGroupEvery') && ($('#snGroupEvery').onchange = () => {
    const n = parseInt($('#snGroupEvery').value, 10);
    if (!n) return;
    put({group_every: n}, 'Auto-chat every ' + n + ' min.').then(() => { if (ST && ST.config) ST.config.group_every = n; return loadGroup(); });
  });
  const onIdeaClick = async ev => {
    const b = ev.target.closest('[data-iact]'); const row = ev.target.closest('[data-iid]'); if (!b || !row) return;
    try { GRP = await send('/api/sonia/group/ideas/' + encodeURIComponent(row.dataset.iid), {action: b.dataset.iact}); renderGroup(); if (GRP.result) say(GRP.result); if (b.dataset.iact !== 'reject' && b.dataset.iact !== 'delete') load(); }
    catch (e) { say('Failed: ' + e.message); }
  };
  $('#snIdeas') && ($('#snIdeas').onclick = onIdeaClick);
  $('#snBank') && ($('#snBank').onclick = onIdeaClick);
  $('#snApproveAll') && ($('#snApproveAll').onclick = async () => {
    const pendShows = (GRP.ideas || []).filter(i => i.status === 'proposed' && i.format !== 'bit' && i.type !== 'bit');
    if (!pendShows.length) { say('No pending show ideas.'); return; }
    if (!confirm('Approve all ' + pendShows.length + ' pending show idea' + (pendShows.length === 1 ? '' : 's') + '? They go into the show notes. Nothing is queued to air.')) return;
    const btn = $('#snApproveAll'); if (btn) btn.disabled = true;
    let last = GRP, n = 0, err = null;
    for (const idea of pendShows) {
      try { last = await send('/api/sonia/group/ideas/' + encodeURIComponent(idea.id), {action: 'approve'}); n += 1; }
      catch (e) { err = e; break; }
    }
    GRP = last; renderGroup();
    if (n) load();
    say(err ? ('Approved ' + n + ', then failed: ' + err.message) : (n + ' show idea' + (n === 1 ? '' : 's') + ' approved.' + (last && last.result ? ' ' + last.result : '')));
  });
  setInterval(() => { if (!document.hidden && GTAB === 'group' && location.hash === '#events') loadGroup(); }, 15000);

  loadHosts(); loadBeds(); load(); loadChat(); loadResearch(); loadGroup();
  setInterval(() => { if (!document.hidden && location.hash === '#onair') load(); }, 20000);
  addEventListener('hashchange', () => { if (location.hash === '#onair') { load(); loadChat(); } });
})();
