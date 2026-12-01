/* Drumwork Radio — the only place with stream URLs, tracks, and social links.
   Domain-agnostic: no production hostname is hardcoded. When the station
   Icecast is up, add STREAM_URL / STATUS_URL and flip DEFAULT_SOURCE if needed.
   Do not commit secrets here. */
window.DW = {
  station: 'Drumwork Radio',
  tagline: 'Underground hip hop internet radio · live 24/7',
  brand: 'Drumwork Music Group',

  /* Default on-site source until Icecast exists: shuffle/loop local tracks. */
  DEFAULT_SOURCE: 'rotation',

  /* Placeholder titles — easy to rename when Ernie sends metadata. */
  tracks: [
    { id: 't1', title: 'Drumwork Track 1', artist: 'Drumwork', src: 'audio/track01.mp3', kbps: 148, khz: 44.1, channels: 2 },
    { id: 't2', title: 'Drumwork Track 2', artist: 'Drumwork', src: 'audio/track02.mp3', kbps: 140, khz: 44.1, channels: 2 }
  ],

  /* Flip to true ONLY when STREAM_URL points at the real Drumwork station.
     While false, the player shows OFF AIR / DEMO and the ON AIR light stays dark. */
  STATION_IS_LIVE: false,

  /* Optional live stream (not the default). Used by the KEXP test preset. */
  STREAM_URL: 'https://kexp-mp3-128.streamguys1.com/kexp128.mp3',
  STREAM_FALLBACKS: [],
  STATUS_URL: 'https://api.kexp.org/v2/plays/?format=json&limit=1',
  LISTENERS_URL: '',
  STATUS_CHANNEL_ID: '',

  TEST_STREAM_CREDIT: 'Temporary off-site test stream: KEXP 90.3 FM (not Drumwork programming)',
  TEST_STREAM_LINK: 'https://www.kexp.org/',
  TEST_STREAM_LINK_LABEL: 'KEXP.org',

  /* P1 is Drumwork Rotation (default). P6 is a secondary off-site test stream. */
  presets: [
    { id: 'P1', name: 'DRUMWORK',    sub: 'Rotation', source: 'rotation' },
    { id: 'P2', name: 'BOOM BAP',    sub: '24/7',     source: 'rotation' },
    { id: 'P3', name: 'DIRTY SOUTH', sub: 'Chopped',  source: 'rotation' },
    { id: 'P4', name: 'LIVE',        sub: 'Studio',   source: 'rotation' },
    { id: 'P5', name: 'BEAT TAPES',  sub: 'Instr.',   source: 'rotation' },
    { id: 'P6', name: 'KEXP',        sub: 'Test',     source: 'stream',
      url: 'https://kexp-mp3-128.streamguys1.com/kexp128.mp3', kbps: 128, khz: 44.1, channels: 2 }
  ],

  /* Channel resolved from https://www.youtube.com/@drumworkmusicgroup
     (og:url / channelId = UCRVyEtUX5kE7Wy-DasynERg). Uploads playlist = UU + channelId[2:]. */
  youtube: {
    url: 'https://www.youtube.com/@drumworkmusicgroup',
    handle: '@drumworkmusicgroup',
    channelId: 'UCRVyEtUX5kE7Wy-DasynERg',
    uploadsPlaylistId: 'UURVyEtUX5kE7Wy-DasynERg'
  },

  socials: [
    { label: 'Instagram', url: 'https://www.instagram.com/drumworkmusic/', handle: '@drumworkmusic' },
    { label: 'YouTube', url: 'https://www.youtube.com/@drumworkmusicgroup', handle: '@drumworkmusicgroup' },
    { label: 'SoundCloud', url: '', handle: 'TBD' },
    { label: 'Submit a beat', url: '', handle: 'TBD' }
  ],

  /* Latest uploads from the channel feed (snapshot, 2026-12-01). If this list is
     empty the player falls back to the channel's uploads playlist. */
  videos: [
    { id: "MX0mAG9nMT0", title: "Shots Almigh - (Documentary)" },
    { id: "uQsh-CpkQBk", title: "Conway The Machine, Goosebytheway, 7xvethegenius, SK Da King, Lucky Seven & KNDRX - Hov Numbers" },
    { id: "xyEhxMVHKIw", title: "Goosebytheway, SK Da King, 7xvethegenius & Lucky Seven - Take It Back (Official Visualizer)" },
    { id: "qEkF1HyIvXs", title: "7xvethegenius & Kota Savia - Crown For Queens (Official Visualizer)" },
    { id: "rAE1nMh-vvw", title: "Conway The Machine, Shots Almigh & Goosebytheway - Sudan (Official Visualizer) (feat. Lo Profile)" },
    { id: "gacd1Ryrbkc", title: "Jae Skeese, Goosebytheway, Kota Savia, Lucky Seven & SK Da King - This Is War (Official Visualizer)" },
    { id: "bT2Y158VDgE", title: "Conway The Machine, D Smoke & 7xvethegenius - Andre 3000 (Official Visualizer) (feat. Bangladesh)" },
    { id: "c8LOVyYDotw", title: "Conway The Machine, Elcamino & Shaun 2x - Far Away (Official Visualizer)" },
    { id: "eYD1WcUoIIw", title: "Jae Skeese, 7xvethegenius & Goosebytheway - City Grill (Official Visualizer)" },
    { id: "ITU2isKKt1I", title: "Jae Skeese, 7xvethegenius, SK Da King & Lucky Seven - Lonely (Official Visualizer)" },
    { id: "R4QeJlI32pY", title: "Jae Skeese, 7xvethegenius & Rory - Rory Joint (Official Visualizer)" },
    { id: "3WidWvBItlk", title: "Jae Skeese, Goosebytheway & Shots Almigh - Blue Glass (Official Visualizer)" },
    { id: "MKpmIAUDDIE", title: "Conway the Machine & Benny The Butcher - LALO (Official Visualizer) (feat. 38 Spesh)" },
    { id: "3V12ykdhR04", title: "SK Da King - (Documentary)" },
    { id: "7svf_QEFUjg", title: "Conway the Machine, Goosebytheway & SK Da King - Elephant Man (Official Visualizer)" }
  ]
};
