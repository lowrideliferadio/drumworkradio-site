# Parity: Lowride control room → Drum Work station control

**How this was made (Dec 1, 2026 port).** The Lowride control room's **own front-end code** was ported, not rebuilt: `tools/port-lowride.py` copies the publicly served browser files of stream.lowrideliferadio.com (`onair.js`, `sonia.js`, `boss-super.js`, `assets/boss-room/boss-room.js`, `videos.js`, plus the matching HTML sections and the layout part of `style.css`) into `stream/lr/`, renames people and brands, and patches only what had to change (page names, demo-safe GO LIVE, no Lowride media). `stream/lr/extras.js` carries the Library and Listener-map code from Lowride's `app.js`. Nothing on the Lowride server was logged into or SSH'd to, no secrets folder was opened, and no server code, keys or private addresses were copied.

**Layout.** Same structure as the Lowride page: header bar (menu button, logo + name + BROADCASTER · CLOUD, ON AIR light with source, NOW PLAYING strip, LISTENERS counter), slide-out menu **STATION** (On Air Studio, Library, Live Control, Schedule, Videos, Playblocks, Separation Rules, Scheduled Events → Group Chat, Manager) and **SYSTEM** (Listeners, Health, Widgets, Settings). The look stays Drum Work (dungeon blue, pixel fonts, Studio theme variables).

**Status words.**
- **UI built** — the screen exists and works. With no `API_BASE` it runs on the labeled **DEMO** (demo engine + `stream/lr/mock.js`). With `API_BASE` set it calls the routes in `API-CONTRACT.md`.
- **needs backend** — the screen works, but only the demo answers until a station server exists.
- **not built** — no screen yet.

**Routes.** Every row uses the Lowride station API's real route names (`/api/*`, read from the Lowride server source on Dec 1, 2026). DW's earlier invented `/status` and `/control/*` routes are gone; `js/lrl-routes.js` maps the DW buttons onto the Lowride routes, and buttons with no Lowride route say "not sent".

Nothing is live. Nothing broadcasts. No number on these pages is real until a station server exists.

| # | Lowride feature | Drum Work page · status | What the backend must do |
|---|---|---|---|
| 1 | Header: ON AIR light + source, NOW PLAYING strip, LISTENERS counter | Header · **UI built / needs backend** | `GET /api/nowplaying` (+ `GET /api/air/upcoming` when signed in) |
| 2 | On-air card: ON AIR · AUTODJ, now playing + time left, SKIP TRACK · GO LIVE · UP NEXT n | LIBRARY (top) · **UI built / needs backend** (ported from Lowride) | `GET /api/nowplaying`, `POST /api/skip`, `GET /api/air/upcoming` |
| 3 | UP NEXT queue (add to end, air next, reorder) | LIBRARY › Up Next panel + LIVE CONTROL › Up Next · **UI built / needs backend** | `GET /api/air/upcoming`; `POST /api/queue {track_id, position}`, `PUT /api/queue/order`, `DELETE /api/queue/{qid}` |
| 4 | "Air a break / skit / show now" | ON AIR STUDIO › AI host › On air + LIVE CONTROL › Triggers · **UI built / needs backend** (demo says nothing airs) | `/api/sonia/air` (LRL has no generic trigger route; DW trigger buttons say "not sent" when connected) |
| 5 | Start-show buttons (Morning mix, Lunch, Rush, Countdown, Late night loops) | ON AIR STUDIO › AI host · **UI built / needs backend** (ported) | `/api/sonia/air {kind}` |
| 6 | HISTORY | LIVE CONTROL › History · **UI built / needs backend** | `GET /api/history?limit=` |
| 7 | GO LIVE from this browser (mic → stream) | ON AIR STUDIO › Go Live · **UI built** (ported). Demo = SIM LIVE, audio stays in the browser, nothing is sent · needs backend | WebSocket `/ws/live-source?mime=` → live relay → Icecast (SERVER-PACKAGE.md) |
| 8 | GO LIVE via Mac studio app | ON AIR STUDIO › Go Live › Mac app · **UI built / needs backend** (ported) | `/api/remote/state`, `/api/studio/cmd` |
| 9 | Music bed under live talk | ON AIR STUDIO › Music bed · **UI built** (ported, runs in the browser) | none (goes out with GO LIVE) |
| 10 | AIR CHAIN lights, KILL SWITCH, safety loop, AUTO FIX, restarts | LIVE CONTROL · **UI built / needs backend** | `POST /api/kill {stage: safe\|off\|restore}`, `POST /api/ops/{reconnect\|restart_autodj\|restart_icecast\|safety_on\|safety_off\|rebuffer\|autofix}` `{confirm:true}`, `GET /api/ops/health` |
| 11 | Live settings (duck, hold, hand-back) | LIVE CONTROL › Live settings · **UI built / needs backend** | no LRL route (Liquidsoap config on the server); draft stays in the browser |
| 12 | Manager (the Boss): chat, status cards (shows, host ready, rotation, diversity, alerts, fixes) | SCHEDULED EVENTS › MANAGER · **UI built / needs backend** (ported). Demo answers from rules over your drafts | `/api/manager/chat`, `/manager-status.json` |
| 13 | Boss Advanced Intelligence toggle, pending approvals, action audit, "Run full check now" | MANAGER › Boss controls · **UI built / needs backend** (ported) | `/api/manager/settings|diagnose|approve|audit` |
| 14 | Boss avatar picker + photo upload | MANAGER · **UI built / needs backend** (ported; demo keeps up to 3 small pictures in this browser) | `/api/manager/avatar`, `/api/manager/avatar-upload` |
| 15 | Boss **Pixel Room** (animated room, walking characters, speech bubble) | MANAGER (default view) · **UI built** (ported with its pixel art) | `/manager-status.json` for the bubble facts |
| 16 | Boss allowlist, persona, proposals, weekly ad set | MANAGER (DW Boss panels below) · **UI built / needs backend** | `/api/manager/chat`, `/api/manager/approve`; DW allowlist/persona/weekly drafts have no LRL route (stay in the browser) |
| 17 | SCHEDULE calendar + show editor | SCHEDULE · **UI built / needs backend** | `GET /api/schedule`, `POST/PATCH/DELETE /api/shows` |
| 18 | PLAYBLOCKS (hour clocks) + day-parts | PLAYBLOCKS · **UI built / needs backend** | `GET/POST /api/playblocks`, `PUT /api/playblocks/{bid}` |
| 19 | SEPARATION RULES | SEPARATION RULES · **UI built / needs backend** | `GET/PUT /api/rules` (`artist_min`, `title_min`, `album_min`); enforced at pick time |
| 20 | SCHEDULED EVENTS (top-of-hour ID, show intro early) | SCHEDULED EVENTS · **UI built / needs backend** | `GET/POST /api/events` |
| 21 | Ads / imaging rotation, weekly sets | SCHEDULED EVENTS › Ads · IDs · Sweepers · Promos · **UI built / needs backend** | `/api/events` (type id/promo/commercial) — DW promo drafts are not bulk-sent |
| 22 | LIBRARY: search, ALL / 7 DAYS / 30 DAYS / HOST ONE · TWO / LIBRARY, table with select boxes, art, queue buttons | LIBRARY · **UI built / needs backend** (ported) | `GET /api/library?q=&recent_days=&host_segments=&type=`, `/api/art/{id}` |
| 23 | **Upload** audio (resumable, chunked, analysis) | LIBRARY › UPLOAD · **UI built / needs backend** (ported). Demo adds the title only; the audio is not stored or sent | `POST /api/uploads`, `PATCH /api/uploads/{id}` (Upload-Offset), `GET /api/uploads/{id}`; ingest + LUFS |
| 24 | Folders, caps, tags, explicit, bulk edit, playlists | LIBRARY (DW panels below the table) · **UI built / needs backend** | `GET /api/library`, `PATCH/DELETE /api/library/{tid}`, `/api/playlists*` (folders/caps have no LRL route) |
| 25 | AI host card: ON/OFF, host pick, custom host, edition, brain, voice engine, voice preview, break log | ON AIR STUDIO › AI host · **UI built / needs backend** (ported). Demo: rules only, no voice (a chime plays) | `/api/sonia/state|config|hosts|models|preview|preview-voice` |
| 26 | Breaks every N min / after N songs, shows per day, skits, explicit, humor, radio FX, follow skips, talk bed | ON AIR STUDIO › AI host · **UI built / needs backend** (ported) | `PUT /api/sonia/config` |
| 27 | Show notes, research topics (facts with sources) | ON AIR STUDIO › AI host · **UI built / needs backend** (ported). Demo never researches the web | `/api/sonia/notes`, `/api/sonia/research*` |
| 28 | The crew: who is on shift, duo %, Host Two voice, crew preview, crew jingle | ON AIR STUDIO › AI host · **UI built / needs backend** (ported; E.T. removed: E.T. never speaks) | `PUT /api/sonia/config {shift, duo_freq, lola_voice}`, `/api/sonia/crew/preview`, `/api/sonia/imaging` |
| 29 | Talk shows, Lunch mix, 5 o'clock rush, Countdown, Morning mix, Late night loops + setlists (rebuild, lock, veto, swap, favorite) | ON AIR STUDIO › AI host · **UI built / needs backend** (ported) | `/api/sonia/setlists/{tab}/*`, `/api/sonia/favorites` |
| 30 | Chat with the host | ON AIR STUDIO › AI host chat · **UI built / needs backend** (ported). Demo = rules, labeled | `/api/sonia/chat` |
| 31 | Live co-host ("toss to host", auto after silence, headphones/speaker) | ON AIR STUDIO › Live co-host · **UI built / needs backend** (ported; uses the browser's speech recognition) | `/api/sonia/cohost*` |
| 32 | Voice FX (Normal, Deep, Demon, Chipmunk, Robot, Alien, Radio, Phone, Echo, Stadium), pitch, EQ, press-to-talk, lock mic, Air / Cue, meters | ON AIR STUDIO › Voice FX · **UI built** (ported; runs in the browser with Web Audio) | none (goes out with GO LIVE) |
| 33 | Sound FX pads (paged, load your own drops, rename, menu) | ON AIR STUDIO › Sound FX · **UI built** (ported; your drops stay in this browser) | none |
| 34 | Hosts personas / show segment planner (DW drafts) | ON AIR STUDIO (below the studio) · **UI built / needs backend** | `/api/sonia/hosts`, `/api/sonia/cohost*` (DW plan drafts stay in the browser) |
| 35 | **Group Chat** (hosts riff, you jump in, "let them riff", auto-chat) | SCHEDULED EVENTS › GROUP CHAT · **UI built / needs backend** (ported). Demo replies are rules, labeled | `/api/sonia/group*` |
| 36 | On-the-spot bit, crew segment | GROUP CHAT · **UI built / needs backend** (ported). Demo shows the build steps then says nothing was built | `/api/sonia/quick-segment*`, `/api/sonia/crew-segment*` |
| 37 | Show ideas (approve / reject / approve all), planned bits bank | GROUP CHAT · **UI built / needs backend** (ported). Approve = show note only | `/api/sonia/group/ideas/{id}` |
| 38 | **Videos**: upload clips, titles, player order, show/hide | VIDEOS · **UI built / needs backend** (ported). Demo keeps the title only and marks it "(demo)", hidden | `/api/videos*` + H.264 converter |
| 39 | LISTENERS graph (today / 7 / 30 days) | LISTENERS · **UI built / needs backend** | `GET /api/listeners?hours=24\|168\|720` |
| 40 | **LIVE WORLD MAP**, audience, regions, top countries / cities, session length | LISTENERS · **UI built / needs backend** (ported from Lowride app.js). Demo map follows the small simulated count | `/api/listeners/geo?days=` (GeoIP, city totals only) |
| 41 | HEALTH, watchdog, backup, audit | HEALTH · **UI built / needs backend** | `GET /api/ops/health`, `GET /api/audit`; watchdog + backups run on server timers (watchdog **may auto-restart Drum Work's own services with backoff**, owner decision Dec 1 2026) |
| 42 | WIDGETS: embeddable player, listen links, now-playing JSON | WIDGETS · **UI built / needs backend** | public mounts + `STATUS_URL` |
| 43 | THEME | Studio (`/studio/`) + SETTINGS › Theme · **UI built** | `PUT /api/settings/theme` (optional) |
| 44 | **Sign in / 2-step code / sign out** | Shown when `API_BASE` is set: SETTINGS › Sign in, and any 401 from a non-silent call · **UI built / needs backend** (ported flow) | `/api/auth/login`, `/api/auth/totp`, `/api/auth/me`, `/api/logout` |
| 45 | Listener **request form** | — · **not built** (the Lowride server has the request routes, but its control room and the public files fetched have no request screen) | `GET /api/requestable`, `POST /api/requests` (exists in the Lowride **server**, rate-limited per listener; no front-end screen in the Lowride control room) |
| 46 | ET Broadcaster **Mac app** itself | — · **not built** (separate native app; the page can drive one through `/api/studio/cmd`) | the app |
| 47 | Telegram archive / recycle | — · **not built** | optional; bot token on the server |
| 48 | Kill switch in the header (hold 2 s = off air) | LIVE CONTROL › Kill switch only · **UI built / needs backend** | `POST /api/kill` |
| 49 | Server-side brains: host LLM + TTS (etb-sonia), live relay, GeoIP, video converter, upload ingest | — · **cannot run on GitHub Pages** | see SERVER-PACKAGE.md |

## Where the cleverness lives
- **Ported Lowride logic** in `stream/lr/` (AI host card, studio mixer, voice FX, pads, group chat, manager, pixel room, videos, library table, uploads, world map). Regenerate with `python3 tools/port-lowride.py`.
- **Rules-based Boss (demo).** `stream/js/pro-boss.js` reads the real drafts and the simulated station and proposes fixes with plain if/then code (separation can't be met with N artists; empty pool for a clock slot; overlapping shows; disabled host; short queue; tight caps; no backup). It is labeled DEMO RULES and uses no AI. The real Boss is an LLM on the server (see `API-CONTRACT.md`).
- **Demo picker.** `stream/js/engine.js` walks your clocks and dayparts, honors artist/title separation, per-folder caps, the explicit window and the show's playlist, and relaxes rules in order (separation, then caps) when nothing qualifies, recording that so the Boss can flag it. It is a stand-in so the controls have something to act on; the real picker is Liquidsoap + the API.
- **Scripted event.** About 40 seconds after the demo station is started, the engine marks the hosts service as slow so you can watch the Boss propose and apply a fix. That's labeled as a scripted demo event.

## Honest limits
- The demo engine produces no audio.
- Listener numbers in demo are made up and labeled SIM.
- The API contract has been tried only against a mock.
- The rules and clock structures mirror Lowride's design (`station-clock.md`) with **placeholder** content; none of Lowride's songs, hosts, ads or personas were copied.
- The ported Lowride code was renamed: Mimi → Host One, Lola → Host Two, E.T. removed (E.T. never speaks), Thug mix → Late night loops, Austin / Spurs / NBA → Local / Sports / Scores. Internal API keys (`mimi_edition`, `lola_voice`, `thug_mix`, `spurs`) keep their Lowride names so one server can serve both pages.
- Demo voices list only female voices (women-only produced voices). The demo never produces speech.
- The Boss avatar video of Lowride was not copied (brand media); the Pixel Room art (generic, unbranded) was.
