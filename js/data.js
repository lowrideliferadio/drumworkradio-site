/* Example / placeholder data for Schedule, Recently played, and the listener
   globe. Clearly labeled in the UI as EXAMPLE DATA. Replace with the live
   station API once the Drumwork stream server exists. */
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
  exampleListeners: 214,
  exampleCountries: 31,
  schedule: [
    { time: 'NOW',  name: 'Boom Bap Breakfast', host: 'DJ Snare Drum', range: '6 AM – 10 AM', live: true },
    { time: '10 AM', name: 'Basement Tapes', host: 'Auto DJ', range: '10 AM – 2 PM', live: false },
    { time: '2 PM',  name: 'Dusty Fingers Hour', host: 'Live from the DW studio', range: '2 PM – 3 PM', live: false },
    { time: '3 PM',  name: "808 Ridin'", host: 'Auto DJ', range: '3 PM – 7 PM', live: false },
    { time: '7 PM',  name: 'Drumwork Cypher', host: 'Live call-ins', range: '7 PM – 10 PM', live: false },
    { time: '10 PM', name: 'Late Night Loops', host: 'Lo-fi + instrumentals', range: '10 PM – 6 AM', live: false }
  ],
  recent: [
    { time: '11:16', title: 'Cold Concrete', artist: 'Rasp Theory' },
    { time: '11:12', title: 'Block Ledger (DW Remix)', artist: 'Kilo Varga' },
    { time: '11:08', title: 'Ashes on the MPC', artist: 'Dusty Fingers' },
    { time: '11:03', title: 'Corner Store Psalms', artist: 'Nina Breaks' },
    { time: '10:59', title: 'Heavy Swing', artist: 'Drumwork All-Stars' }
  ],
  /* Approximate city dots on the globe graphic (percent positions). */
  globeDots: [
    [22, 38, 13], [26, 41, 8], [30, 36, 6], [47, 30, 10], [49, 33, 7],
    [51, 28, 5], [55, 52, 6], [73, 40, 7], [80, 36, 9], [84, 64, 5],
    [34, 70, 6], [16, 30, 5], [58, 26, 4], [62, 42, 8], [40, 48, 5]
  ]
};
