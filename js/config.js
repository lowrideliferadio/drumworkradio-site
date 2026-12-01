/* Drumwork Radio — the only place with stream URLs and social links.
   Domain-agnostic: no production hostname is hardcoded. When the station
   Icecast is up, change STREAM_URL / STATUS_URL and set TEST_STREAM to false.
   Do not commit secrets here. */
window.DW = {
  station: 'Drumwork Radio',
  tagline: 'Underground hip hop internet radio · live 24/7',
  brand: 'Drumwork Music Group',

  /* ── TEMPORARY TEST STREAM ─────────────────────────────────────────────
     Drumwork does not have its own Icecast yet. This is a legal, public,
     CORS-enabled SomaFM Icecast mount used only so the player can be built
     and tested. It is NOT Drumwork programming and must be replaced before
     going live. SomaFM streams are for personal listening; do not present
     them as the station's own broadcast.
     Channel: SomaFM Fluid (instrumental hip-hop / future soul / liquid trap)
     Direct mounts (HTTPS, Access-Control-Allow-Origin: *):              */
  TEST_STREAM: true,
  TEST_STREAM_CREDIT: 'Temporary test stream: KEXP 90.3 FM (not Drumwork programming)',
  TEST_STREAM_LINK: 'https://www.kexp.org/',
  TEST_STREAM_LINK_LABEL: 'KEXP.org',

  /* Public MP3 mount with CORS that plays in desktop Chrome / iOS Safari.
     SomaFM mounts were tried first; Chromium rejected them as sources
     (CORS/credentials headers / no supported source), so KEXP is the stand-in. */
  STREAM_URL: 'https://kexp-mp3-128.streamguys1.com/kexp128.mp3',
  STREAM_FALLBACKS: [],

  /* Now-playing. Auto-detects KEXP plays JSON, SomaFM songs JSON, or Icecast
     /status-json.xsl. When Drumwork Icecast is live, point this at yours, e.g.
     https://stream.YOURDOMAIN/status-json.xsl                            */
  STATUS_URL: 'https://api.kexp.org/v2/plays/?format=json&limit=1',
  LISTENERS_URL: '',
  STATUS_CHANNEL_ID: '',

  /* Presets switch STREAM_URL. Until Drumwork has its own mounts, every
     preset reuses the same temporary KEXP test stream.                   */
  presets: [
    { id: 'P1', name: 'DRUMWORK',  sub: 'Main',     url: 'https://kexp-mp3-128.streamguys1.com/kexp128.mp3' },
    { id: 'P2', name: 'BOOM BAP',  sub: '24/7',     url: 'https://kexp-mp3-128.streamguys1.com/kexp128.mp3' },
    { id: 'P3', name: 'DIRTY SOUTH', sub: 'Chopped', url: 'https://kexp-mp3-128.streamguys1.com/kexp128.mp3' },
    { id: 'P4', name: 'LIVE',      sub: 'Studio',   url: 'https://kexp-mp3-128.streamguys1.com/kexp128.mp3' },
    { id: 'P5', name: 'BEAT TAPES', sub: 'Instr.',  url: 'https://kexp-mp3-128.streamguys1.com/kexp128.mp3' },
    { id: 'P6', name: 'REQUESTS',  sub: 'Line',     url: 'https://kexp-mp3-128.streamguys1.com/kexp128.mp3' }
  ],

  /* Faceplate finishes (boombox skins), named after Lowride's deck skins. */
  skins: ['chrome', 'dolphin', 'dungeon', 'pipes', 'candy', 'space'],

  /* Follow — Drumwork Music Group. Instagram is live; others TBD. */
  socials: [
    { label: 'Instagram', url: 'https://www.instagram.com/drumworkmusic/', handle: '@drumworkmusic' },
    { label: 'YouTube', url: '', handle: 'TBD' },
    { label: 'SoundCloud', url: '', handle: 'TBD' },
    { label: 'Submit a beat', url: '', handle: 'TBD' }
  ],

  /* Video deck playlist. Empty = visualizer-only (muted; never fights the radio).
     Add { src: 'assets/clips/id.mp4', title: 'Station ID' } later. */
  videos: []
};
