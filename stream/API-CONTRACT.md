# Station API — what the control page expects

This is for whoever builds the real station server later. The control page (`stream/index.html`) already knows how to talk to it. **Nothing here exists yet**, and this contract has not been tested against a real server. Treat it as a starting point.

All URLs are set in `stream/config.js` (`API_BASE`, `ENDPOINTS`). JSON in, JSON out. Times are ISO‑8601 or `HH:MM` in `America/Chicago`.

## Rules
- **HTTPS only** (the page is served over https, so browsers block plain http).
- **Login required** on every route except the public listen stream. Use a cookie (`AUTH: 'cookie'`, needs CORS with `Access-Control-Allow-Credentials: true` and `Access-Control-Allow-Origin` set to the exact control page origin — never `*`) **or** a bearer token (`AUTH: 'bearer'`).
- No secrets in `stream/config.js`. It is a public file.
- Command routes must be `POST`, and must not run from a plain link (stops other sites from skipping tracks).

## Routes (all relative to `API_BASE`)
| Method | Path | Purpose |
|---|---|---|
| GET | `/health` | `200` if the API is up |
| GET | `/status` | live status (shape below), polled every 10 s |
| POST | `/control/start` | go on air (start the auto‑DJ) |
| POST | `/control/stop` | go off air |
| POST | `/control/skip` | skip the current track |
| GET / PUT | `/schedule` | array of shows |
| GET / PUT | `/library` | array of tracks |
| GET / PUT | `/playlists` | array of playlists |
| GET / PUT | `/hosts` | array of hosts/voices |
| GET / PUT | `/promos` | array of ads / promos / station IDs |
| GET | `/listeners` | listener stats (shape below) |
| GET / PUT | `/settings` | one settings object |

`PUT` replaces the whole list with the body (an array, or an object for settings). Any `2xx` is success.

## `/status`
```json
{
  "onAir": true,
  "source": "autodj",
  "mode": "scheduled",
  "nowPlaying": { "title": "…", "artist": "…", "elapsed": 83, "length": 259 },
  "next": { "title": "…", "artist": "…" },
  "health": { "icecast": "ok", "autodj": "ok", "live": "idle" }
}
```
Anything missing shows as "—". Use `"ok"` for healthy; anything else shows as a problem.

## `/listeners`
```json
{ "now": 0, "peak24h": 0, "countries": 0, "today": 0, "history": [ { "t": "2026-12-01T10:00:00-06:00", "n": 0 } ] }
```
The page shows exactly what the server says. If a field is missing it shows "—".

## Record shapes (what the page saves)
- **show**: `{ id, name, days:[0..6 Mon..Sun], start:"HH:MM", end:"HH:MM", host:hostId|"", list:playlistId }`
- **track**: `{ id, title, artist, type:"Music|Jingle|Show|…", len:seconds, on:boolean }` (audio files are uploaded by the server's own tooling, not by this page)
- **playlist**: `{ id, name, items:[trackId…] }`
- **host**: `{ id, name, voice, notes, on }`
- **promo**: `{ id, name, kind:"Station ID|Ad|Promo|…", sponsor, every:tracks, len:seconds, on }`
- **settings**: `{ name, tag, tz, br:"128", xf:crossfadeSeconds, lufs, duck:boolean, live:boolean }`

Records marked `"ex": true` in the demo are sample rows; the server can ignore that field.

## Public site hookup
In `stream/config.js` set `STREAM_URL` (public mp3 URL), optionally `STATUS_URL` (Icecast `status-json.xsl`), then `STATION_IS_LIVE: true`. The main site then plays the live stream; otherwise it keeps playing the owner tracks. The Icecast server must send `Access-Control-Allow-Origin` for the site so the equalizer and visualizers can read the audio.
