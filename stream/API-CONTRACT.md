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
Shown exactly as given. The world map, regions, top cities and session length use `/api/listeners/geo` below.

## `/theme` (optional)
The Studio's `theme.json` (schema `version:1`: `colors`, `viz`, `fonts`, `fx`, `text`). If you want one-click publishing from the Studio, `PUT /theme` with that body and write it to the site's `theme.json`. Until then publishing is the manual repo step described in the Studio's PUBLISH panel.

## Public site hookup
In `stream/config.js` set `STREAM_URL` (public mp3), optionally `STATUS_URL` (Icecast `status-json.xsl`), then `STATION_IS_LIVE: true`. Otherwise the public site keeps playing the owner tracks.


---

# Control-room routes (ported Lowride front end)

The screens ported from the Lowride control room (`stream/lr/*`) keep **Lowride's own route names**, so a Lowride-compatible server can drive both stations. They are called as `/api/...` in the code; `stream/lr/bridge.js` rewrites them:

| In the code | Sent to | When |
|---|---|---|
| `/api/<path>` | `API_BASE + /<path>` (the `/api` prefix is replaced by `API_BASE`) | `API_BASE` set |
| `/manager-status.json` | `API_BASE + /manager/status` | `API_BASE` set |
| `/media/<path>` | origin of `API_BASE` + `/media/<path>` | `API_BASE` set |
| WebSocket `/ws/live-source?mime=` | `wss://<origin of API_BASE>/ws/live-source?mime=` | `API_BASE` set |
| any of the above | `stream/lr/mock.js` (labeled DEMO, nothing leaves the browser) | `API_BASE` empty |

Every request carries `X-ETB: 1`, and the session cookie (`AUTH: 'cookie'`, CORS with credentials) or `Authorization: Bearer` (`AUTH: 'bearer'`). A **401** on a non-silent call opens the sign-in dialog.

## Auth
| Route | Body → reply |
|---|---|
| `POST /auth/login` | `{username, password}` → `{ok}` or `{next:"2fa", methods:["totp"]}` |
| `POST /auth/totp` | `{code}` → `{ok}` |
| `GET /auth/me` | → `{user, role}` (401 if signed out) |
| `POST /logout` | → `{ok}` |

## Station basics
| Route | Reply |
|---|---|
| `GET /nowplaying` | `{mode:"auto|safe|off", live, now:{title, artist, elapsed, duration}}` |
| `GET /library?q=&recent_days=&host_segments=1&type=&limit=` | `[ {id, title, artist, type, duration, plays, added_at, art?, host?, lufs?, gain_db?, bpm?} ]` |
| `GET /art/{id}` | image |
| `POST /queue` | `{track_id, position: 0 (next) | null (end)}` |
| `POST /uploads` | `{name, size, type}` → `{id, offset, status:"receiving"}` |
| `PATCH /uploads/{id}` | raw bytes, header `Upload-Offset`, `Content-Type: application/offset+octet-stream` → upload state; **409** = wrong offset (client re-reads and resumes) |
| `GET /uploads/{id}` | `{id, offset, status:"receiving|queued|processing|done|rejected", phase, reason, track:{lufs,bpm}}` |
| `GET /listeners/geo?days=1|7|30` | `{listeners_now, peak_today?, now:[{city,country,country_name,continent,lat,lon,listeners,avg_minutes}], top_countries:[{country,country_name,sessions}], top_cities:[{city,country,sessions}], regions:[{continent,name,sessions}], sessions_histogram:[{bucket,n}]}` — city totals only, never IPs |
| `GET /remote/state` | `{studio:{connected, status:{live:{on, state}}}}` (Mac studio app link) |
| `POST /studio/cmd` | `{cmd:"golive.start|golive.stop"}` → `{ok, detail}` |
| WS `/ws/live-source?mime=` | browser sends MediaRecorder chunks; server replies `{"type":"status","state":"live"}` or `{"type":"error","detail"}` |

## AI host — `/sonia/*` (the station's host service, "etb-sonia" on Lowride)
| Route | Notes |
|---|---|
| `GET /sonia/state` | `{config, host:{id,name,voice}, busy, next_break, next_skit, history[], llm{available,label}, health{incidents[]}, notes[], setlists{lunch,rush,countdown,thug,morning}, favorites[], on_demand, tts{available,calls_today,daily_limit}, crew{roster[{id,name,on,voice}], duo_freq, group_auto, group_every, ideas_pending}}` |
| `PUT /sonia/config` | any subset of `config`: `enabled, host, min_gap, max_gap, break_every, show, shows_per_day, skits, skit_min_gap, skit_max_gap, explicit, humor_level, fx_intensity, skip_adapt, talk_bed, talk_bed_pct, talk_bed_file, talk_show*, lunch_*, rush*, countdown*, thug_*` (= late night loops), `morning_*, mimi_edition` (edition), `brain_model, voice_engine, tts_model, tts_voice, shift{}, duo_freq, lola_voice` (= Host Two voice), `group_auto, group_every, segments{time,weather,news,spurs(=sports),nba(=scores),picks,tracks,drops,jokes}` |
| `GET /sonia/models` | `{brain[], tts_models[], gemini_voices[], edge_voices[], crew_voices{lola[]}}` — **female voices only** |
| `GET/POST /sonia/hosts`, `PATCH/DELETE /sonia/hosts/{id}` | `{hosts, voices, styles}` |
| `GET /sonia/beds`, `POST /sonia/beds` (upload) | `{beds}` |
| `GET/POST/DELETE /sonia/chat` | `{messages, notes, llm}` / `{message}` |
| `POST /sonia/notes`, `DELETE /sonia/notes/{id}` | show notes |
| `POST /sonia/favorites` | `{id}` |
| `POST /sonia/setlists/{tab}/rebuild|lock|veto|swap` | `{id}` for veto/swap |
| `POST /sonia/preview`, `/sonia/preview-voice`, `/sonia/crew/preview`, `/sonia/imaging` | → `{host, script[], url}` (audio URL) |
| `POST /sonia/air` | `{kind:"break|skit|show|talk|lunch|rush|countdown|thug|morning"}` → `{duration, script[]}` |
| `POST /sonia/cue/cancel` | → `{on_demand:null}` |
| `POST /sonia/cohost`, `/sonia/cohost/arm`, `/sonia/cohost/off`, `GET /sonia/cohost/status` | live co-host |
| `GET/POST /sonia/research`, `DELETE /sonia/research/{id}`, `POST /sonia/research/{id}/priority|retry` | research topics → fact sheets with sources |
| `POST /sonia/quick-segment`, `GET /sonia/quick-segment/status` | on-the-spot bit |
| `POST /sonia/crew-segment`, `GET /sonia/crew-segment/status` | crew segment |
| `GET/DELETE /sonia/group`, `POST /sonia/group/message`, `POST /sonia/group/round`, `POST /sonia/group/ideas/{id}` `{action}` | group chat |

## Manager (the Boss) — `/manager/*`
| Route | Notes |
|---|---|
| `GET /manager/status` | `{updated, shows[{name,scheduled,aired,status,delta_min}], mimi{ready,next_slot,checks[]}` (= host readiness)`, rotation{shows[]}, diversity{score_3h,score_24h,status,…}, alerts[{time,text}], fixes[{time,text}], boss{chat[],thinking}}` |
| `GET/POST /manager/chat` | `{messages[{kind:"owner|boss",text,time}]}` / `{message}` → `{ok, reply, time}` |
| `GET/POST /manager/settings` | `{ok, advanced, avatar, src, options[], pending[]}` |
| `GET /manager/avatar` | public avatar info |
| `POST /manager/avatar-upload` | `{image: dataURL}` |
| `POST /manager/diagnose` | → `{summary}` |
| `POST /manager/approve` | `{id, deny}` → `{result}` |
| `GET /manager/audit` | `{audit[{time,action,auto,reason,result}]}` |

## Videos — `/videos*`
`GET /videos` → `{videos[{id,title,status,enabled,duration,width,height,size,src,poster}], usage}` · `POST /videos?title=` (multipart file) · `PATCH /videos/{id}` `{title|enabled}` · `PUT /videos/order` `{order[]}` · `DELETE /videos/{id}`. Clips are served from `/media/videos/`.
