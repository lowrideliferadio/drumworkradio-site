/* Drumwork Radio — STATION CONNECTION SETTINGS (the ONLY place backend URLs live).
   Used by BOTH the stream control page (stream/) and the public site player (../js/player.js).

   Today there is no station server, so everything is left empty and the control page runs
   in DEMO / NOT CONNECTED mode, and the public site keeps playing the owner tracks.

   To connect the real station later (see DOMAIN-READY.md):
     1) fill in STREAM_URL (public listen URL) and API_BASE (control API),
     2) set STATION_IS_LIVE to true.
   Never put passwords or API keys in this file — it is public. */
window.DW_STATION = {
  /* Control API root, no trailing slash. Example: 'https://stream.drumworkradio.com/api' */
  API_BASE: '',

  /* Public MP3 listen URL. Example: 'https://stream.drumworkradio.com/stream' */
  STREAM_URL: '',
  /* Optional AAC mount. */
  STREAM_AAC_URL: '',

  /* Icecast status JSON for now-playing on the public site.
     Example: 'https://stream.drumworkradio.com/status-json.xsl' */
  STATUS_URL: '',

  /* Flip to true ONLY when STREAM_URL is a real, running Drumwork stream.
     While false the public site shows OFF AIR · DEMO and plays the owner tracks. */
  STATION_IS_LIVE: false,

  /* 'cookie' = the browser sends the login cookie set by the station (CORS with credentials);
     'bearer' = the owner pastes a token in Settings (kept for this browser tab only). */
  AUTH: 'cookie',

  /* Paths under API_BASE. Change only if the backend uses different routes. See API-CONTRACT.md. */
  ENDPOINTS: {
    health: '/health', status: '/status',
    start: '/control/start', stop: '/control/stop', skip: '/control/skip',
    schedule: '/schedule', library: '/library', playlists: '/playlists',
    hosts: '/hosts', promos: '/promos', listeners: '/listeners', settings: '/settings', theme: '/theme'
  },

  TIMEZONE: 'America/Chicago',

  /* STATION IDENTITY — everything that makes this control room "Drumwork" lives here and in ../theme.json
     (theme.json = name, tagline, socials, colors, fonts; edit it in the Studio). To reuse the control room
     for another station, change these values only. See stream/REUSE-FOR-JLR.md. */
  IDENTITY: {
    NAME: '',                       /* blank = use theme.json text.stationName */
    SUBLINE: 'BROADCASTER · CLOUD', /* small line under the name in the header */
    LOGO: 'assets/kndrx-logo-white.png', LOGO_ALT: 'KNDRX',
    LOGO_MINI: 'assets/kndrx-pixel-mini.png',   /* window title bars */
    PUBLIC_SITE: '../',             /* the station's public player page (relative or full URL) */
    DOMAIN: '',                     /* e.g. 'drumworkradio.com' once it exists */
    /* AI host names shown in the studio, crew chat and demo. Produced voices are women-only. */
    HOSTS: [{ id: 'h1', name: 'Host One' }, { id: 'h2', name: 'Host Two' }],
    STORAGE_PREFIX: 'dw'            /* browser storage prefix so two stations on one domain never mix drafts */
  }
};
