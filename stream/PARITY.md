# Parity: Lowride station control → Drumwork station control

**How this was made.** Read-only: the field journal (`SYSTEMS.md`, `reference/boss.md`, `reference/station-clock.md`) and the public HTML of stream.lowrideliferadio.com (its sign-in-gated parts were not opened). Nothing on the Lowride server was touched, logged into or SSH'd to. Lowride's secrets folder was not opened.

**Status words.**
- **UI built** — the screen exists and works in the browser. With no `API_BASE` it runs on the clearly-labeled **DEMO ENGINE** (a simulation, marked SIM). With `API_BASE` set it calls the routes in `API-CONTRACT.md`.
- **needs backend** — nothing real happens until a server exists. "UI built / needs backend" means: you can use the screen today, but only the demo engine answers.
- **not built** — no screen yet.

Nothing is live. No number on these pages is real until a station server exists.

| # | Lowride feature | Drumwork page · status | What the backend must do |
|---|---|---|---|
| 1 | ON AIR sign, START/STOP/SKIP, now-playing LCD | ON AIR · **UI built / needs backend** | `/status`, `/control/start|stop|skip`; elapsed/length from Liquidsoap (`out_mp3.remaining`) |
| 2 | UP NEXT queue (add to end, air it next, reorder) | ON AIR › Up Next · **UI built / needs backend** | `/status.queue` with `qid`; `/control/queue` add/remove/move/fill |
| 3 | "Air a break now / Air a skit / Air after this track" | ON AIR › Triggers · **UI built / needs backend** | `/control/trigger`; respects rules; 409 if the pool is empty |
| 4 | Start-show buttons (Morning Mix, Lunch, Rush, Thug Mix…) | Triggers › Queue whole show · **UI built / needs backend** | `/control/trigger {kind:"show"}`; load show's playlist + plan |
| 5 | HISTORY | ON AIR › History · **UI built / needs backend** | `GET /history` from the play log |
| 6 | GO LIVE (browser/app), hand back to AutoDJ | GO LIVE · **UI built / needs backend** | Icecast `/live` mount + Liquidsoap harbor; `/control/live`; duck down ~1.5 s / up ~3 s, hold ~650 ms |
| 7 | AIR CHAIN lights | GO LIVE › Air chain · **UI built / needs backend** | `/status.health` per link |
| 8 | KILL SWITCH (cut live + mic / off air / restore) | GO LIVE · **UI built / needs backend** | `/control/killswitch`; audited; off-air must be reversible |
| 9 | Safety loop ON/OFF, mode Normal/Safe/Max | GO LIVE › Safety & Autofix · **UI built / needs backend** | Liquidsoap fallback source; `/control/safety-loop|mode` |
| 10 | ⚡ AUTO FIX, Skip bad track, Reconnect source | GO LIVE · **UI built / needs backend** | `/control/autofix|skip|reconnect` |
| 11 | Restart AutoDJ / Restart Icecast ⚠ (confirm) | GO LIVE + HEALTH · **UI built / needs backend** | `/control/restart-autodj|restart-icecast`; Icecast needs `confirm:true`; warn that listeners drop |
| 12 | Live settings (duck, hold, hand-back, DJ mount) | GO LIVE › Live settings · **UI built / needs backend** | `/liveCfg` (never the source password) |
| 13 | Boss / Manager tab: chat, findings, "fix it" | BOSS · **UI built / needs backend** | `/boss/chat` (LLM chain with server-held keys), `/boss/action` allowlist |
| 14 | Boss allowlist (queue_fill, restart host, adjust separation, recheck, clear alerts, retry render, refresh metadata) | BOSS › Settings · **UI built / needs backend** | Enforce allowlist server-side; never restart Icecast/Caddy/API |
| 15 | Boss persona editor, "Advanced Intelligence" toggle | BOSS › Settings · **UI built / needs backend** | Persist `/boss`; pass persona to the LLM |
| 16 | Boss ACTION LOG ("what she did and why") | BOSS › Action log + HEALTH › Audit · **UI built / needs backend** | `/health/full.audit` |
| 17 | "Run full check now" | BOSS › Check now · **UI built** (rules run in-page) / needs backend for real checks | Server-side checks on the real library, queue and logs |
| 18 | Boss "Pixel Room" (animated manager, chat bubbles) | — · **not built** | Art only; cosmetic. Can be added later |
| 19 | Weekly loader: Lock set, auto-switch 00:03, re-check 04:05 | BOSS › Weekly ad set · **UI built / needs backend** | `/weekly`; timer flips `enabled` on the day's folder |
| 20 | SCHEDULE calendar + show editor | SCHEDULE · **UI built / needs backend** | `/schedule` |
| 21 | PLAYBLOCKS (hour clocks) | CLOCKS · **UI built / needs backend** | `/clocks`; AutoDJ walks slots, picks from pools |
| 22 | Day-parts (which clock when) | CLOCKS › Dayparts, with gap check · **UI built / needs backend** | `/dayparts` |
| 23 | SEPARATION RULES (artist/title/album, caps, non-music run, explicit window, loudness) | CLOCKS › Rotation rules + "Check the rules" · **UI built / needs backend** | `/rules`; enforced at pick time; look-ahead layer |
| 24 | SCHEDULED EVENTS (top-of-hour ID, show intro 7 min early) | CLOCKS › Scheduled events · **UI built / needs backend** | `/events`; ETA-timed firing |
| 25 | LIBRARY: folders, tags, filters, bulk edit, add to playlist | LIBRARY · **UI built / needs backend** | `/library`, `/folders`, `/playlists`; ingest + LUFS measuring |
| 26 | Per-folder caps (jingles 40/day etc.) | LIBRARY › Folders & caps · **UI built / needs backend** | `/folders.capDay` enforced at pick time |
| 27 | Edit tags dialog, explicit flag | LIBRARY › bulk +TAG / EXPLICIT · **UI built / needs backend** | Persist tags/explicit; gate by window |
| 28 | Upload audio, bulk rename, make crew jingle, rebuild | — · **not built** | Upload endpoint, transcoding, loudness normalize, TTS for jingles |
| 29 | Hosts (Mimi / Lola): persona, voice, brain, rules | HOSTS · **UI built / needs backend** | `/hosts`; voice engine (local TTS or cloud) + LLM on the server |
| 30 | Co-host: "after silence", auto/manual, bed level | HOSTS › Co-host · **UI built / needs backend** | `/cohost`; Liquidsoap cohost queue, duck |
| 31 | Show planner: intro / music blocks / host breaks / outro | HOSTS › Show segment planner · **UI built / needs backend** | `/plans`; feed the running order to the host |
| 32 | ADS / imaging rotation, weekly sets by weekday | ADS / IDS · **UI built / needs backend** | `/promos`; gap analysis is done in-page |
| 33 | LISTENERS · last 24 h graph (range today/7d/30d) | LISTENERS · **UI built / needs backend** | `/listeners?range=` from Icecast stats + log |
| 34 | LIVE WORLD MAP, regions, top countries/cities, session length | — · **not built** | GeoIP (e.g. GeoLite2 `etb-geoip` style) + log aggregation |
| 35 | HEALTH: stream, server (CPU/RAM/disk), audit log | HEALTH · **UI built / needs backend** | `/health/full` |
| 36 | Watchdog (keeps stream up) | HEALTH › Watchdog · **UI built / needs backend** | systemd timer + script; report its last runs |
| 37 | Nightly backup status + run now | HEALTH › Backup · **UI built / needs backend** | systemd timer 04:10 UTC; `/control/backup` |
| 38 | WIDGETS: embeddable player, listen links, now-playing JSON | WIDGETS · **UI built / needs backend** | Public mounts + `STATUS_URL` |
| 39 | Now-playing + **request form** | — · **not built** | Request endpoint, moderation, rate limit |
| 40 | THEME (ET Blue, FL Night, Live Gold, Neon Vapor, SP Black…) | **Studio** (`/studio/`) + SETTINGS › Theme · **UI built** (better: any colors/fonts) | None, until you want one-click publish (`PUT /theme`) |
| 41 | Sign in / Log out | SETTINGS › Access · **not built** (honest not-secure-yet note instead) | Real auth on the API (session cookie or token over HTTPS) |
| 42 | Mimi AI host: "toss to Mimi", AI host ON/OFF, Mimi picks | — · **not built** | Voice + LLM service |
| 43 | Group Chat (hosts riff, "let them riff", planned bits) | — · **not built** | Multi-host LLM loop + TTS; moderation |
| 44 | Voice FX (Chipmunk, Deep, Demon, Echo, Robot…), Mic On / Lock Mic / press-to-talk, EQ, Cue / headphones | — · **not built** | Browser audio chain / relay (`etb-live-relay` style) |
| 45 | Sound FX pads (paged) | — · **not built** | SFX folder + Liquidsoap request |
| 46 | Videos (upload clips, player order) | — · **not built** | Media storage; belongs to the public site more than to control |
| 47 | Callers, Countdown shows, Show Ideas / Planned Bits | — · **not built** | Product decisions first; countdown needs numbered segue assets |
| 48 | ET Broadcaster **Mac app** (live DJ) | — · **not built** | Separate native app; Icecast-source from any DJ software works meanwhile |
| 49 | Telegram archive / recycle | — · **not built** | Optional; needs bot token on the server |

## Where the cleverness lives
- **Rules-based Boss (demo).** `stream/js/pro-boss.js` reads the real drafts and the simulated station and proposes fixes with plain if/then code (separation can't be met with N artists; empty pool for a clock slot; overlapping shows; disabled host; short queue; tight caps; no backup). It is labeled DEMO RULES and uses no AI. The real Boss is an LLM on the server (see `API-CONTRACT.md`).
- **Demo picker.** `stream/js/engine.js` walks your clocks and dayparts, honors artist/title separation, per-folder caps, the explicit window and the show's playlist, and relaxes rules in order (separation, then caps) when nothing qualifies, recording that so the Boss can flag it. It is a stand-in so the controls have something to act on; the real picker is Liquidsoap + the API.
- **Scripted event.** About 40 seconds after the demo station is started, the engine marks the hosts service as slow so you can watch the Boss propose and apply a fix. That's labeled as a scripted demo event.

## Honest limits
- The demo engine produces no audio.
- Listener numbers in demo are made up and labeled SIM.
- The API contract has been tried only against a mock.
- The rules and clock structures mirror Lowride's design (`station-clock.md`) with **placeholder** content; none of Lowride's songs, hosts, ads or personas were copied.
