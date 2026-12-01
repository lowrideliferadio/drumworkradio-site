# Station API — what the control page expects (v2)

For whoever builds the real station server. The control page (`stream/index.html`) already speaks this. **Nothing here exists yet, and the contract has never been tested against a real server** — it was only exercised against a mock in a browser test. Expect to adjust field names on first contact. Anything marked *(demo-only)* is simulated by `stream/js/engine.js` and has no real counterpart until this API exists.

All URLs come from `stream/config.js` (`API_BASE`, `ENDPOINTS`). JSON in, JSON out. Times are ISO‑8601 (UTC `Z` or offset) or `HH:MM` in `America/Chicago`. Day index `0..6` = Mon..Sun.

## Rules
- **HTTPS only.** The page is on https, so browsers block plain http.
- **Login required on every route** except the public listen stream. Cookie session (`AUTH:'cookie'`, CORS `Access-Control-Allow-Credentials: true`, `Access-Control-Allow-Origin` = exactly the control page's origin, never `*`) or `Authorization: Bearer` (`AUTH:'bearer'`).
- Passwords are checked on the server. **No password, token or key in `stream/config.js`** or anywhere in this repo. Server-side env files only.
- Commands are `POST`. Never run a command from a GET or a plain link.
- Rate-limit logins and commands. Log every command with who/when (feeds `/health/full` → `audit`).
- Respond `4xx` with `{ "error": "message" }`. The page shows `HTTP <code>` and logs it as FAILED.

## Demo engine vs real API
`API_BASE` empty → **DEMO ENGINE** (simulation in the browser, every number labeled SIM, never red ON AIR). `API_BASE` set → the engine is switched off and the page makes the calls below. The page never mixes the two.

## Read routes
| Method | Path | Notes |
|---|---|---|
| GET | `/health` | `200` if the API is up |
| GET | `/status` | live status (below), polled every 10 s |
| GET | `/health/full` | services, server, watchdog, backup, alerts, audit (below) |
| GET | `/listeners?range=today\|7d\|30d` | listener stats (below) |
| GET | `/history` | `[ { t, title, artist, type } ]` newest first |
| GET | `/theme` | optional: the published theme.json (same schema the Studio exports) |

## Draft/record routes (`GET` loads, `PUT` replaces the whole thing; `2xx` = success)
| Path | Body | Record shape |
|---|---|---|
| `/schedule` | array | `{ id, name, days:[0..6], start:"HH:MM", end:"HH:MM", host:hostId\|"", list:playlistId\|"", t10:bool, cut:bool }` — `t10`: queue the show 10 min ahead; `cut`: cut the playing track at show start |
| `/library` | array | `{ id, title, artist, type:"Music\|Jingle\|Promo\|Station ID\|Commercial\|Skit\|Interview\|SFX\|News", folder, len:sec, tags:[str], explicit:bool, on:bool }` |
| `/folders` | array | `{ id, name, type, capDay:int(0=no cap), capShare:0..1, on:bool }` — folder-level per-day play cap |
| `/playlists` | array | `{ id, name, items:[trackId] }` |
| `/clocks` | array | `{ id, name, pool:"clean\|night", slots:["Music","Music","Jingle","Commercial","Station ID","Skit","Promo","Host break"] }` |
| `/dayparts` | array | `{ id, name, days:[…], start:"HH:MM", end:"HH:MM" (or "24:00"), clock:clockId }` |
| `/rules` | object | `{ sepArtist, sepTitle, sepAlbum (min), capArtist24, capTitle24, maxNonMusicRun, songsBetween, explicitStart:"HH:MM", explicitEnd:"HH:MM", t10, cutOnStart, targetLufs, tpDb }` |
| `/events` | array | `{ id, name, at:"MM" or "show-start -7", days, kind, pool:folderName, on }` |
| `/hosts` | array | `{ id, name, role, persona, rules, voiceEngine:"local\|cloud", voice, brain, explicit:bool, on }` |
| `/cohost` | object | `{ enabled, afterSilenceSec, mode:"manual\|auto", bed:bool, bedLevel:0..1 }` |
| `/plans` | array | `{ id, showId, segs:[{ kind:"Show intro\|Music block\|Host break\|Commercial\|Interview\|Skit\|Show outro", min }] }` |
| `/promos` | array | `{ id, name, kind, pool, sponsor, every, len, day:"shared"\|0..6, on }` |
| `/weekly` | object | `{ lock:0..6\|null, autoSwitch, switchAt:"HH:MM", recheckAt:"HH:MM" }` |
| `/liveCfg` | object | `{ allowed, duckDown, duckUp, hold(ms), handback, djHost, djPort, djMount, djUser }` — **never the source password** |
| `/boss` | object | `{ advanced, name, persona, auto:bool, allow:{queue_fill,restart_hosts,adjust_separation,recheck_status,clear_stale_alerts,retry_render,refresh_metadata:bool} }` |
| `/settings` | object | `{ name, tag, tz, br, xf, lufs, duck, live }` |

Records marked `"ex": true` are demo samples; the server may ignore that field. Audio itself is **not** uploaded by this page: use `POST /library/upload` (multipart) from the server's own tooling when it exists *(not in the page yet — see PARITY.md)*.

## Command routes (all `POST`, body JSON, `2xx` = ok)
| Path | Body | Does |
|---|---|---|
| `/control/start` · `/control/stop` | – | go on / off air |
| `/control/skip` | `{ bad?:true }` | skip current track (`bad` also flags it) |
| `/control/queue` | `{ action:"add", trackId, position:"next\|end" }` · `{ action:"remove", qid }` · `{ action:"move", qid, delta:±1 }` · `{ action:"fill" }` | queue edits; `fill` = refill from the clock |
| `/control/trigger` | `{ kind:"break\|skit\|promo\|id\|jingle\|show", showId? }` | put one item (or a whole show) next. Rules still apply; reply `409 { error }` if the pool is empty |
| `/control/mode` | `{ mode:"normal\|safe\|max" }` | rotation mode |
| `/control/live` | `{ action:"go\|handback" }` | live-DJ mode on/off (the DJ's audio arrives on the Icecast `/live` mount, not through this API) |
| `/control/killswitch` | `{ level:"cut-live\|off-air\|restore" }` | emergency levels |
| `/control/safety-loop` | `{ on:bool }` | play a safe loop when the source drops |
| `/control/autofix` | – | run the Boss's allowlisted repairs |
| `/control/reconnect` | – | re-connect the source |
| `/control/restart-autodj` | – | restart Liquidsoap (queue should survive) |
| `/control/restart-icecast` | `{ confirm:true }` | drops all listeners; **refuse without `confirm`** |
| `/control/backup` | – | run a backup now |
| `/health/ack` | `{ id }` | clear an alert |
| `/boss/chat` | `{ message }` → `{ reply, proposals?:[…] }` | Boss conversation (real LLM chain lives on the server; keys never reach the page) |
| `/boss/action` | `{ action, value? }` → `{ ok, message }` | run one allowlisted action (`restart_hosts`, `queue_fill`, `sepA`, `sepT`, `backup`, …). **Must refuse anything not on the allowlist, and must never restart Icecast/Caddy/the API itself** |

## `/status`
```json
{
  "onAir": true, "source": "autodj|live|safety", "mode": "normal", "killSwitch": "off|offair",
  "nowPlaying": { "id": "t12", "title": "…", "artist": "…", "type": "Music", "elapsed": 83, "length": 259 },
  "next": { "title": "…", "artist": "…", "type": "Music" },
  "queue": [ { "qid": "q1", "id": "t13", "title": "…", "artist": "…", "type": "Music", "len": 201, "why": "slot 5 · Daytime · daypart: Daytime" } ],
  "liveDj": { "connected": false, "name": "" }, "safetyLoop": false,
  "health": { "icecast": { "s": "ok", "ms": 12 }, "autodj": { "s": "ok" }, "api": "ok", "live": { "s": "idle" }, "hosts": { "s": "warn", "note": "slow" } },
  "clock": { "name": "Daytime", "why": "daypart: Daytime" },
  "nextShow": { "name": "5 O'Clock Rush", "inMin": 104 }
}
```
Health values: a string or `{ s, ms?, note? }` where `s` is `ok | idle | warn | down`. Only `ok` shows a green light. Missing = "—". `queue[].qid` is required for the ▲▼✕ buttons to appear.

## `/health/full`
```json
{
  "services": { "icecast": { "s": "ok", "ms": 12 }, "autodj": {…}, "api": {…}, "live": {…}, "hosts": {…}, "manager": {…}, "watchdog": {…}, "backup": {…}, "weekly": {…}, "tls": {…} },
  "server": { "cpu": 18, "ramUsedMb": 512, "ramTotalMb": 2048, "diskUsedGb": 14.2, "diskTotalGb": 45, "load": 0.3, "uptimeSec": 86400 },
  "watchdog": [ { "t": 1764600000000, "what": "checked icecast, autodj, api · all ok" } ],
  "backup": { "last": "ISO|null", "next": "ISO", "sizeMb": 38 },
  "alerts": [ { "id": "a1", "sev": "warn|crit|info", "title": "…", "detail": "…", "t": 1764600000000 } ],
  "audit": [ { "t": 1764600000000, "who": "owner|boss|watchdog", "what": "…", "result": "ok" } ]
}
```
`t` in the arrays is epoch milliseconds.

## `/listeners`
```json
{ "now": 0, "peak24h": 0, "countries": 0, "today": 0, "history": [ { "t": "2026-12-01T10:00:00-06:00", "n": 0 } ] }
```
Shown exactly as given. (Regions, top cities, session length and a world map are *not* in the page yet — they need GeoIP on the server; see PARITY.md.)

## `/theme` (optional)
The Studio's `theme.json` (schema `version:1`: `colors`, `viz`, `fonts`, `fx`, `text`). If you want one-click publishing from the Studio, `PUT /theme` with that body and write it to the site's `theme.json`. Until then publishing is the manual repo step described in the Studio's PUBLISH panel.

## Public site hookup
In `stream/config.js` set `STREAM_URL` (public mp3), optionally `STATUS_URL` (Icecast `status-json.xsl`), then `STATION_IS_LIVE: true`. Otherwise the public site keeps playing the owner tracks.
