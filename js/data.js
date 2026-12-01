/* Example / placeholder data for the Just Played seed rows (clearly labelled EXAMPLE DATA in the UI),
   the owner-track playlist, and the Conway Instagram carousel list. */
window.DW_DATA = {
  example: true,

  /* ── PLAYLIST (first track = default / now playing) ──────────────────────
     To rename the owner's tracks, edit title/artist on the first two entries below.
     The two demo tracks from js/config.js follow it. */
  tracks: [
    { id: 'owner01', title: 'Owner Track 01', artist: 'Drumwork', src: 'audio/owner-track-01.mp3',
      kbps: 192, khz: 44.1, channels: 2 },
    { id: 'owner02', title: 'Owner Track 02', artist: 'Drumwork', src: 'audio/owner-track-02.mp3',
      kbps: 192, khz: 44.1, channels: 1 }
  ].concat(window.DW.tracks),

  placeholderTitle: 'Drumwork Radio',
  placeholderArtist: 'Underground hip hop · live 24/7',
  placeholderShow: 'AUTO DJ',
  recent: [
    { time: '11:16', title: 'Cold Concrete', artist: 'Rasp Theory' },
    { time: '11:12', title: 'Block Ledger (DW Remix)', artist: 'Kilo Varga' },
    { time: '11:08', title: 'Ashes on the MPC', artist: 'Dusty Fingers' },
    { time: '11:03', title: 'Corner Store Psalms', artist: 'Nina Breaks' },
    { time: '10:59', title: 'Heavy Swing', artist: 'Drumwork All-Stars' }
  ],

  /* ── CONWAY INSTAGRAM CAROUSEL ───────────────────────────────────────────
     Official Instagram post embeds only (nothing is downloaded or re-hosted).
     To update: add/remove post shortcodes below. The shortcode is the part of a post
     link after /p/ or /reel/, e.g. https://www.instagram.com/p/DgVAoVQBiyQ/ -> 'DgVAoVQBiyQ'.
     Newest first. List last refreshed 2026-12-01 from the public profile embed
     https://www.instagram.com/whoisconway/embed/ (no login used). */
  conway: {
    handle: 'whoisconway',
    profile: 'https://www.instagram.com/whoisconway/',
    slideSeconds: 7,
    posts: [
      'DgVAoVQBiyQ', 'DgS_6oRMo1Y', 'DgQyWfYgHQX', 'DgZsfJZsNUx',
      'DgQwXITAP6p', 'DgQwXWAAAeR', 'DgQwXMzAH2C', 'DgQwXTnAMoI', 'DgQwXcHgILI', 'DgQwXzogJ6y'
    ]
  }
};