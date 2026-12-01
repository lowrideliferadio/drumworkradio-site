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
    { id: 't1', title: 'Drumwork Track 1', artist: 'Drumwork', src: 'audio/track01.mp3' },
    { id: 't2', title: 'Drumwork Track 2', artist: 'Drumwork', src: 'audio/track02.mp3' }
  ],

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
      url: 'https://kexp-mp3-128.streamguys1.com/kexp128.mp3' }
  ],

  skins: ['chrome', 'dolphin', 'dungeon', 'pipes', 'candy', 'space'],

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

  videos: []
};
