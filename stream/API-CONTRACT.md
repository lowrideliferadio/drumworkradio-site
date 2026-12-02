# Station API — what the control page expects (v3: Lowride route names)

For whoever builds the Drum Work station server. **The control page now speaks the Lowride station API ("etb-api") route names exactly**, read from the Lowride server source on Dec 1, 2026 (FastAPI `app.py`, the manager service and the AI-host service). DW's earlier invented routes (`/status`, `/control/*`, `/health/full`, `/boss/*`) are gone. A server built from the Lowride package (see `SERVER-PACKAGE.md`) answers these routes; nothing here has been tested against a real Drum Work server yet, only against mocks in a browser test.

`API_BASE` in `stream/config.js` is the API root **including `/api`**, e.g. `https://stream.example.com/api`. Every path below is written as the server sees it (`/api/...`); the page sends `API_BASE + path-after-/api`.

## Rules
- **HTTPS only.** The page is on https, so browsers block plain http.
- **Sign-in required** on every owner route. Cookie session (`AUTH:'cookie'`; CORS `Access-Control-Allow-Credentials: true`, `Access-Control-Allow-Origin` = exactly the control page's origin, never `*`) or `Authorization: Bearer` (`AUTH:'bearer'`, token pasted in Settings, kept for the tab only).
- Every request carries **`X-ETB: 1`** (Lowride's CSRF check on writes). A **401** opens the sign-in dialog.
- No password, token or key in `stream/config.js` or anywhere in this repo. Server-side env files only, generated fresh on the new server (never reuse Lowride's).
- Commands are `POST`/`PUT`/`DELETE`, never a GET or a plain link. `/api/ops/*` refuses without `{confirm:true}` (428).
- Errors: `4xx/5xx` with `{ "detail": "message" }` (FastAPI). The page logs `HTTP <code>` as FAILED.

## Demo vs real
`API_BASE` empty → **DEMO** (`stream/lr/demo-core.js` + `stream/lr/mock.js`, every number labeled SIM/DEMO, never a red ON AIR, nothing leaves the browser). `API_BASE` set → the demo is off and the page calls the routes below. The page never mixes the two.

## Buttons → routes (the page is Lowride's own front end, so it sends these directly; `lr/bridge.js` only swaps the host)
| Button | Route sent | Body |
|---|---|---|
| START (on air) · KILL: RESTORE | `POST /api/kill` | `{stage:"restore", reason}` |
| STOP · KILL: OFF AIR | `POST /api/kill` | `{stage:"off", reason}` |
| KILL: CUT LIVE | `POST /api/kill` | `{stage:"safe", reason}` (live + mic cut, AutoDJ stays on air) |
| SKIP · SKIP BAD TRACK · on-air card SKIP TRACK | `POST /api/skip` | – |
| RECONNECT SOURCE | `POST /api/ops/reconnect` | `{confirm:true}` |
| RESTART AUTODJ | `POST /api/ops/restart_autodj` | `{confirm:true}` (safety loop on first, then Liquidsoap restarts) |
| RESTART ICECAST (armed confirm) | `POST /api/ops/restart_icecast` | `{confirm:true}` |
| SAFETY LOOP on/off | `POST /api/ops/safety_on` · `/api/ops/safety_off` | `{confirm:true}` |
| MODE (normal/safe/max) | `POST /api/ops/rebuffer` | `{confirm:true, level}` |
| AUTOFIX | `POST /api/ops/autofix` | `{confirm:true}` |
| QUEUE ADD next / end | `POST /api/queue` | `{track_id, position: 0 \| null}` |
| QUEUE REMOVE | `DELETE /api/queue/{qid}` | – |
| QUEUE ▲▼ | `PUT /api/queue/order` | `{order:[qid…]}` |
| PUBLISH rules | `PUT /api/rules` | `{artist_min, title_min, album_min}` |
| PUBLISH settings | `PUT /api/settings/station` | `{value:{name, tz}}` |
| Boss chat (DW panel) | `POST /api/manager/chat` | `{message}` → `{reply}` |
| TRIGGER break/skit/…, QUEUE REFILL, GO LIVE/HAND BACK (DW live panel), BACKUP NOW, CLEAR ALERT, Boss quick actions, PUBLISH schedule/library/hosts/promos/… | **not sent** — no Lowride route; the page says why. Use the ported screens (AI host ON AIR, GO LIVE in ON AIR STUDIO, MANAGER chat) instead. Drafts stay in the browser. |

## Core station routes (Lowride `etb-api`)
| Route | Reply / notes |
|---|---|
| `GET /api/health` | `{ok, liquidsoap, icecast, mode, live_connected, listeners, peak_today, mounts, air, load, time}` — the TEST CONNECTION button |
| `GET /api/nowplaying` (public) | `{station, on_air, mode:"normal\|safe\|off", source, live, now:{title, artist, album, type, duration, art, elapsed}, listeners, peak_today, peak_all_time, streams:{mp3, aac, hls}, show}` — polled every 10 s, mapped to the header and LIVE CONTROL |
| `GET /api/air/upcoming` | `{now, upcoming:[{qid, track_id, title, artist, type, duration, source, source_label, role:"next\|queued"}], forecast:[… + eta], liq_ok, mode, live}` — UP NEXT |
| `GET /api/history?limit=&kind=track` | `[{ts (epoch s), kind, title, artist, type, duration, listeners, source, detail}]` |
| `GET /api/listeners?hours=24\|168\|720` (public) | `{current, peak_today, peak_all_time, samples:[{ts, listeners}]}` |
| `GET /api/ops/health` | `{buffer, encoder_kbps, mounts, liquidsoap, log, live_ice, mix:{live, cohost}, listeners, system:{load, cpus, mem:{total_mb, used_mb}, uptime_s}, icecast_ok, liquidsoap_ok, time}` — HEALTH |
| `GET /api/audit` | `[{ts, actor, action, detail}]` (last 200) |
| `GET /api/kill` | air-chain state |
| `GET /api/queue` | `[{id, pos, source, note, track_id, title, artist, type, duration}]` |
| `GET /api/schedule` (public) | `{shows, current, tz}`; edit with `POST /api/shows`, `PATCH/DELETE /api/shows/{sid}` |
| `GET/POST /api/playblocks`, `PUT /api/playblocks/{bid}` | hour clocks |
| `GET/PUT /api/rules` | separation `{artist_min:60, title_min:180, album_min:30, type_exempt:[…]}` |
| `GET/POST /api/events` | `{name, kind:"hourly", minute, days, at, type:"id", track_id}` |
| `GET /api/settings`, `PUT /api/settings/{station\|requests\|theme}` | `{value}` |
| `GET/POST /api/playlists`, `/api/playlists/{pid}…` | playlists |
| `GET /api/requestable?q=` (public), `POST /api/requests` (public, rate-limited), `GET /api/requests` | listener requests (server only; no screen yet) |
| `POST /api/remote/playnow` `{track_id \| qid}` | play now |
| `WS /ws`, `WS /ws/admin` | live pushes (the ported screens poll instead; not needed) |
| `GET /api/public/map`, `/api/public/videos`, `/api/public/site` | public website feeds |

AutoDJ internals the server must keep (`/api/internal/next|track|live` are Liquidsoap-only, never called by the page): pick order queue → due event → countdown → playblock slot → music fallback; separation stamped at pick, relaxed album → artist → title; explicit filter 19:00–06:00 America/Chicago.

## Public site hookup
In `stream/config.js` set `STREAM_URL` (public mp3), optionally `STATUS_URL` (Icecast `status-json.xsl`), then `STATION_IS_LIVE: true`. Otherwise the public site keeps playing the owner tracks.


---

# Routes the ported control-room screens call (`stream/lr/*`)

The screens ported from the Lowride control room (`stream/lr/*`) keep **Lowride's own route names**, so a Lowride-compatible server can drive both stations. They are called as `/api/...` in the code; `stream/lr/bridge.js` rewrites them:

| In the code | Sent to | When |
|---|---|---|
| `/api/<path>` | `API_BASE + /<path>` (the `/api` prefix is replaced by `API_BASE`) | `API_BASE` set |
| `/manager-status.json` | origin of `API_BASE` + `/manager-status.json` (a static file the manager writes; Caddy serves it) | `API_BASE` set |
| `/media/<path>` | origin of `API_BASE` + `/media/<path>` | `API_BASE` set |
| WebSocket `/ws/live-source?mime=` | `wss://<origin of API_BASE>/ws/live-source?mime=` | `API_BASE` set |
| any of the above | `stream/lr/mock.js` (labeled DEMO, nothing leaves the browser) | `API_BASE` empty |

Every request carries `X-ETB: 1`, and the session cookie (`AUTH: 'cookie'`, CORS with credentials) or `Authorization: Bearer` (`AUTH: 'bearer'`). A **401** on a non-silent call opens the sign-in dialog.

## Auth (more in the Lowride server: `/auth/totp/setup|enable`, passkeys)
| Route | Body → reply |
|---|---|
| `POST /auth/login` | `{username, password}` → `{ok}` or `{next:"2fa", methods:["totp"]}` |
| `POST /auth/totp` | `{code}` → `{ok}` |
| `GET /auth/me` | → `{user, role}` (401 if signed out) |
| `POST /logout` | → `{ok}` |

## Station basics
| Route | Reply |
|---|---|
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
| `GET /manager-status.json` (site root, not under `/api`) | `{updated, shows[{name,scheduled,aired,status,delta_min}], mimi{ready,next_slot,checks[]}` (= host readiness)`, rotation{shows[]}, diversity{score_3h,score_24h,status,…}, alerts[{time,text}], fixes[{time,text}], boss{chat[],thinking}}` |
| `GET/POST /manager/chat` | `{messages[{kind:"owner|boss",text,time}]}` / `{message}` → `{ok, reply, time}` |
| `GET/POST /manager/settings` | `{ok, advanced, avatar, src, options[], pending[]}` |
| `GET /manager/avatar` | public avatar info |
| `POST /manager/avatar-upload` | `{image: dataURL}` |
| `POST /manager/diagnose` | → `{summary}` |
| `POST /manager/approve` | `{id, deny}` → `{result}` |
| `GET /manager/audit` | `{audit[{time,action,auto,reason,result}]}` |

## Videos — `/videos*`
`GET /videos` → `{videos[{id,title,status,enabled,duration,width,height,size,src,poster}], usage}` · `POST /videos?title=` (multipart file) · `PATCH /videos/{id}` `{title|enabled}` · `PUT /videos/order` `{order[]}` · `DELETE /videos/{id}`. Clips are served from `/media/videos/`.

## Studio remote routes (`stream/studio/`)
Same as Lowride's `etb-api`: `GET /api/remote/state` (now, remaining, queue, upcoming, history, listeners, air, rotation, show, studio), `POST /api/remote/playnow {qid|track_id}`, `POST /api/remote/jingle {type, track_id?, now}`, `PUT /api/rotation {playblock_id|playlist_id, hours?}`, `GET/POST /api/playlists`, `GET/PATCH/DELETE /api/playlists/{id}`, `PUT /api/playlists/{id}/order`, `POST/DELETE /api/playlists/{id}/tracks/{tid}`, `GET/PUT /api/site`, `POST /api/site/undo`, `POST /api/site/asset`, `GET /api/studio`, `POST /api/studio/cmd {cmd, deck}`, `POST /api/studio/link`, `POST /api/studio/ack`; WebSocket `/ws/admin` (messages `listeners`, `studio`, `ops`, `videos`, `nowplaying|queue|kill|live`). The Mac app side uses `/ws/studio`.
