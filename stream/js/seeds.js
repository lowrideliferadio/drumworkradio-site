/* Drumwork station control — DEMO seed data (sample rows, all marked ex:true or "(sample)").
   These are only starting drafts saved in this browser. They are NOT real station content and no audio is attached.
   The structure mirrors the Lowride Life Radio design (clocks, dayparts, pools, separation rules, hosts, Boss) so a backend can match it. */
(function () {
  'use strict';
  const uid = () => Math.random().toString(36).slice(2, 9);
  const S = ['Music'], J = 'Jingle', C = 'Commercial', I = 'Station ID', K = 'Skit', P = 'Promo', T = 'Host break';
  const clock = (id, name, pool, slots) => ({ id, name, pool, slots });
  window.DW_SEEDS = {
    schedule: () => [
      { id: 'sh1', name: 'Morning Mix (sample)', days: [0, 1, 2, 3, 4, 5, 6], start: '08:00', end: '09:00', host: 'h1', list: 'pl1', t10: true, cut: true, ex: true },
      { id: 'sh2', name: 'Lunch Hour (sample)', days: [0, 1, 2, 3, 4, 5, 6], start: '12:00', end: '13:00', host: 'h1', list: 'pl1', t10: true, cut: true, ex: true },
      { id: 'sh3', name: '5 O’Clock Rush (sample)', days: [0, 1, 2, 3, 4], start: '17:00', end: '18:00', host: 'h2', list: 'pl1', t10: true, cut: true, ex: true },
      { id: 'sh4', name: 'Late Night Loops (sample)', days: [0, 1, 2, 3, 4, 5, 6], start: '22:00', end: '23:00', host: '', list: 'pl1', t10: true, cut: false, ex: true }
    ],
    library: () => [
      { id: 'l1', title: 'Owner Track 01', artist: 'Drumwork', type: 'Music', folder: 'music', len: 259, tags: ['owner'], explicit: false, on: true },
      { id: 'l2', title: 'Owner Track 02', artist: 'Drumwork', type: 'Music', folder: 'music', len: 189, tags: ['owner'], explicit: false, on: true },
      { id: 'l3', title: 'Drumwork Track 1', artist: 'Drumwork', type: 'Music', folder: 'music', len: 215, tags: ['demo'], explicit: false, on: true },
      { id: 'l4', title: 'Drumwork Track 2', artist: 'Drumwork', type: 'Music', folder: 'music', len: 101, tags: ['demo'], explicit: false, on: true },
      { id: 'l5', title: 'Sample Song A', artist: 'Sample Artist A', type: 'Music', folder: 'music', len: 201, tags: ['sample'], explicit: false, on: true, ex: true },
      { id: 'l6', title: 'Sample Song B', artist: 'Sample Artist B', type: 'Music', folder: 'music', len: 233, tags: ['sample', 'late'], explicit: true, on: true, ex: true },
      { id: 'l7', title: 'Sample Song C', artist: 'Sample Artist A', type: 'Music', folder: 'music', len: 187, tags: ['sample'], explicit: false, on: true, ex: true },
      { id: 'l8', title: 'Sample Song D', artist: 'Sample Artist C', type: 'Music', folder: 'music', len: 246, tags: ['sample'], explicit: false, on: true, ex: true },
      { id: 'l9', title: 'Drumwork Sweeper (sample)', artist: 'Drumwork', type: 'Jingle', folder: 'jingles', len: 6, tags: ['sample'], explicit: false, on: true, ex: true },
      { id: 'l10', title: 'KNDRX Station ID (sample)', artist: 'Drumwork', type: 'Station ID', folder: 'ids', len: 8, tags: ['sample'], explicit: false, on: true, ex: true },
      { id: 'l11', title: 'Sponsor Spot (sample)', artist: 'Sponsor', type: 'Commercial', folder: 'commercials', len: 28, tags: ['sample', 'clean'], explicit: false, on: true, ex: true },
      { id: 'l12', title: 'Skit (sample)', artist: 'Drumwork', type: 'Skit', folder: 'interviews', len: 45, tags: ['sample'], explicit: false, on: true, ex: true },
      { id: 'l13', title: 'Show Promo (sample)', artist: 'Drumwork', type: 'Promo', folder: 'promos', len: 20, tags: ['sample'], explicit: false, on: true, ex: true }
    ],
    folders: () => [
      { id: 'f1', name: 'music', type: 'Music', capDay: 0, capShare: 0, on: true },
      { id: 'f2', name: 'jingles', type: 'Jingle', capDay: 40, capShare: 0, on: true },
      { id: 'f3', name: 'promos', type: 'Promo', capDay: 20, capShare: 0, on: true },
      { id: 'f4', name: 'ids', type: 'Station ID', capDay: 48, capShare: 0, on: true },
      { id: 'f5', name: 'commercials', type: 'Commercial', capDay: 30, capShare: 0, on: true },
      { id: 'f6', name: 'interviews', type: 'Skit', capDay: 20, capShare: 0, on: true },
      { id: 'f7', name: 'sfx', type: 'SFX', capDay: 0, capShare: 0, on: true },
      { id: 'f8', name: 'news', type: 'News', capDay: 0, capShare: 0, on: true }
    ],
    playlists: () => [{ id: 'pl1', name: 'Main rotation (demo)', items: ['l1', 'l2', 'l3', 'l4', 'l5', 'l7', 'l8'] }],
    hosts: () => [
      { id: 'h1', name: 'Host One (sample)', role: 'On-air host', persona: 'Warm, quick, loves the underground. Short breaks. (Sample persona — write your own.)', voiceEngine: 'local', voice: '', brain: 'primary-llm, backup-llm', rules: 'Never invent song titles, artists, times or stats.\nNo reading show notes on air.\nKeep breaks under 20 seconds.', explicit: false, on: false, ex: true },
      { id: 'h2', name: 'Host Two (sample)', role: 'On-air host', persona: 'Dry humor, late-night energy. (Sample persona.)', voiceEngine: 'local', voice: '', brain: 'primary-llm, backup-llm', rules: 'Keep it clean unless the explicit window is open.\nNever make up facts.', explicit: true, on: false, ex: true }
    ],
    cohost: () => ({ enabled: false, afterSilenceSec: 8, mode: 'manual', bed: true, bedLevel: 0.25 }),
    plans: () => [{ id: 'pn1', showId: 'sh1', ex: true, segs: [{ kind: 'Show intro', min: 1 }, { kind: 'Music block', min: 18 }, { kind: 'Host break', min: 1 }, { kind: 'Commercial', min: 1 }, { kind: 'Music block', min: 18 }, { kind: 'Show outro', min: 1 }] }],
    promos: () => [
      { id: 'p1', name: 'Station ID (sample)', kind: 'Station ID', pool: 'clean', sponsor: '', every: 4, len: 8, day: 'shared', on: true, ex: true },
      { id: 'p2', name: 'Sponsor spot (sample)', kind: 'Commercial', pool: 'clean', sponsor: 'Your sponsor here', every: 8, len: 28, day: 'shared', on: true, ex: true },
      { id: 'p3', name: 'Night ad (sample)', kind: 'Commercial', pool: 'night', sponsor: 'Your sponsor here', every: 10, len: 28, day: 1, on: true, ex: true },
      { id: 'p4', name: 'Show promo (sample)', kind: 'Promo', pool: 'clean', sponsor: '', every: 8, len: 20, day: 'shared', on: true, ex: true },
      { id: 'p5', name: 'Sweeper (sample)', kind: 'Jingle', pool: 'clean', sponsor: '', every: 6, len: 6, day: 'shared', on: true, ex: true },
      { id: 'p6', name: 'Skit (sample)', kind: 'Skit', pool: 'clean', sponsor: '', every: 12, len: 45, day: 0, on: true, ex: true }
    ],
    clocks: () => [
      clock('c1', 'Daytime', 'clean', [S, S, J, S, S, C, S, S, I, S, S, K, S, S, J, S, S, C, S, S, P].flat()),
      clock('c2', 'Evening', 'night', [S, S, J, S, S, C, S, S, K, S, S, I, S, S, C, S, S, K, S, S, P].flat()),
      clock('c3', 'Overnight', 'clean', [S, S, S, J, S, S, S, C, S, S, S, I, S, S, S, K, S, S, S, P].flat()),
      clock('c4', 'Show hour', 'clean', [S, S, J, S, S, P, S, S, I, S, S, C, S, S, J].flat())
    ],
    dayparts: () => [
      { id: 'd1', name: 'Overnight', days: [0, 1, 2, 3, 4, 5, 6], start: '00:00', end: '06:00', clock: 'c3' },
      { id: 'd2', name: 'Daytime', days: [0, 1, 2, 3, 4, 5, 6], start: '06:00', end: '19:00', clock: 'c1' },
      { id: 'd3', name: 'Evening', days: [0, 1, 2, 3, 4, 5, 6], start: '19:00', end: '24:00', clock: 'c2' }
    ],
    rules: () => ({ sepArtist: 70, sepTitle: 180, sepAlbum: 30, capArtist24: 8, capTitle24: 2, maxNonMusicRun: 2, songsBetween: 2, explicitStart: '19:00', explicitEnd: '06:00', t10: true, cutOnStart: true, targetLufs: -14, tpDb: -1.5 }),
    events: () => [
      { id: 'e1', name: 'Top-of-hour station ID', at: '00', days: [0, 1, 2, 3, 4, 5, 6], kind: 'Station ID', pool: 'ids', on: true, ex: true },
      { id: 'e2', name: 'Show intro (7 min early)', at: 'show-start -7', days: [0, 1, 2, 3, 4, 5, 6], kind: 'Show intro', pool: 'promos', on: true, ex: true }
    ],
    weekly: () => ({ lock: null, autoSwitch: true, switchAt: '00:03', recheckAt: '04:05' }),
    liveCfg: () => ({ allowed: true, duckDown: 1.5, duckUp: 3, hold: 650, handback: true, djHost: '', djPort: 8000, djMount: '/live', djUser: 'source' }),
    boss: () => ({ advanced: true, name: 'The Boss', persona: 'Station manager. Direct, warm, short answers. Never invents numbers, titles or times. Asks before touching the stream chain. (Edit this to taste.)', allow: { queue_fill: true, restart_hosts: true, adjust_separation: true, recheck_status: true, clear_stale_alerts: true, retry_render: true, refresh_metadata: true } }),
    settings: () => ({ name: 'Drumwork Radio', tag: 'Underground hip hop internet radio', tz: (window.DW_STATION || {}).TIMEZONE || 'America/Chicago', br: '128', xf: 3, lufs: -14, duck: true, live: true })
  };
})();
