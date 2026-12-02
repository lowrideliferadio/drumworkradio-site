# Parity: Lowride control room → Drum Work station control

**Dec 1, 2026 rebuild (owner: "exactly identical to mine").** The Drum Work stream page is now **the Lowride control room page itself**, not a look-alike. `tools/port-lowride.py` takes the publicly served browser files of stream.lowrideliferadio.com (`index.html`, `style.css`, `app.js`, `schedule-edit.js`, `onair.js`, `sonia.js`, `videos.js`, `boss-super.js`, `boss-room.js`; no login, no server code) and writes them into `stream/` with a short, listed set of patches. Same header, slide-out menu, 13 pages, markup, ids, CSS (`css/lrl-core.css` is Lowride's own stylesheet) and behavior. Re-run the tool after the Lowride front end changes.

**What differs (on purpose):**
1. **Identity only** — name, logo, subline, host names, public-site link and accent colors come from `stream/config.js` → `IDENTITY` and `../theme.json` (`lr/identity.js`). The wide KNDRX logo replaces the square mascot (`css/dw-skin.css`: logo size only).
2. **Labeled DEMO instead of a live station.** With no `API_BASE`, every `/api/*` call is answered in the browser by `lr/demo-core.js` (simulated station: now playing, kill switch, ops, queue, library, schedule, rules, events, listeners, health) and `lr/mock.js` (AI host, Boss, videos, uploads, world map). Header shows `SIM AIR` / `AUTODJ · DEMO`, a DEMO note sits above the pages, ON AIR STUDIO says `SIM LIVE`. Nothing is broadcast; numbers are samples.
3. **Brand sanitizing** — Mimi → Host One, Lola → Host Two, DJ E.T. removed (E.T. never speaks; the E.T. voice picker is gone), Thug mix → Late night loops, Austin/Spurs/NBA → Local/Sports/Scores, no Lowride media (Boss portrait is the Drum Work pixel art; the Boss defaults to the Pixel Room because there is no Boss video). Women-only produced voices stay enforced in the demo.
4. **Routing** — `app.js` calls `window.DW_LR.socket('/ws')` (demo feed or the real WebSocket) instead of `location.origin`; `onair.js` uses the same helper for `/ws/live-source`. Widgets links are relative to this folder; `embed/player.html` is a tiny placeholder player (plays `STREAM_URL` only when `STATION_IS_LIVE`).
5. **Removed from the stream page** (were Drum Work additions, not in Lowride's page): the old window UI (now-playing monitor, DW air-chain/kill/stream-fix windows), hosts planner, promo drafts, weekly set, Boss allowlist/persona panels, DW demo engine, `js/lrl-routes.js`. They stay in git history (tag `backup-before-live-rebuild-2026-12-01`).
6. **Not copied:** the SERVER-SIDE watchdog policy note on HEALTH/SETTINGS (Lowride's page has none). The policy itself (auto-restart ON, owner decision Dec 1, 2026) is in `SERVER-PACKAGE.md` §8.

**Status.** Every screen is **UI built**; each needs a station server (`API-CONTRACT.md`) to be real. Nothing is live, nothing broadcasts, no number is real until a server exists. Server-side brains (host LLM + TTS, live relay, GeoIP, video converter, upload ingest) cannot run on GitHub Pages — see `SERVER-PACKAGE.md`.

| Menu page | Same as Lowride | Routes it calls |
|---|---|---|
| ON AIR STUDIO | yes (GO LIVE, AI host, crew, voice FX, pads, co-host) | `/api/sonia/*`, `/api/remote/state`, `/api/studio/cmd`, `/ws/live-source` |
| LIBRARY | yes (on-air bar, up next, search, table, upload) | `/api/library*`, `/api/uploads*`, `/api/queue*`, `/api/air/upcoming`, `/api/skip` |
| LIVE CONTROL | yes (air chain, kill switch, on air now, stream fix, 24 h graph) | `/api/nowplaying`, `/api/kill`, `/api/ops/*`, `/api/listeners` |
| SCHEDULE | yes (calendar + show editor) | `/api/schedule`, `/api/shows*`, `/api/playblocks` |
| VIDEOS | yes | `/api/videos*` |
| PLAYBLOCKS · SEPARATION RULES · SCHEDULED EVENTS | yes | `/api/playblocks`, `/api/rules`, `/api/events` |
| MANAGER (sub-page of Scheduled Events) | yes (Group Chat tab removed 2026-12-01, same as Lowride `sonia.js?v=nogrp1`) | `/api/manager/*`, `/manager-status.json`. Crew segments / on-the-spot live under Events. `/api/sonia/group*` still exists on the server but has no tab. |
| LISTENERS · HEALTH · WIDGETS · SETTINGS | yes | `/api/listeners*`, `/api/ops/health`, `/api/audit`, `/api/health`, `/api/auth/*` |

Honest limits: demo voices never speak (female voice names only); the demo AI host answers from rules; GO LIVE in demo only runs the mic/FX in the browser; uploads add a title only. The API contract has been tried only against these mocks.

## Studio remote (`stream/studio/`, Dec 1, 2026)
Copy of Lowride's public phone console at `/studio/` (the "studio remote": ON AIR, SET LIST, LIBRARY, PLAYLISTS, VIDEO, FIX, SETTINGS + the Mac-studio card, kill button, upload, homepage-look editor). Built by `tools/port-lowride.py` (`build_studio`) from the public files (`index.html`, `css/remote.css`, `js/remote.js`, `js/vfd.js`, fonts); no login, no server code. Drum Work additions only: `studio/js/identity.js` (name/logo/colors from `config.js` + `theme.json`), `studio/css/dw-studio.css` (logo size + DEMO bar).
- **URL.** `stream/studio/` → with `stream.drumworkradio.com` pointed at `stream/`, `/studio/` works, and GitHub Pages also redirects `/studio` to `/studio/` (Lowride's server 404s without the slash). The theme designer at the repo-root `/studio/` is a different page and is untouched.
- **Demo.** With no `API_BASE` it uses the same `lr/demo-core.js` + `lr/mock.js` + `lr/bridge.js` as the stream page: simulated now playing, queue, playlists, rotation override, jingles, library, uploads (title only), videos, health/ops, homepage settings (kept in this browser, nothing published), and a **simulated Mac studio app** (decks A/B, GO LIVE, mic; `SIM LIVE`, nothing is sent). `/ws/admin` is a local feed. A DEMO bar shows at the top.
- **Routes (real station).** `/api/auth/*`, `/api/remote/{state,playnow,jingle}`, `/api/rotation`, `/api/playlists*`, `/api/playblocks`, `/api/queue*`, `/api/library*`, `/api/uploads*`, `/api/videos*`, `/api/ops/*`, `/api/kill`, `/api/skip`, `/api/site{,/undo,/asset}`, `/api/studio{,/cmd,/link,/ack}` and WebSocket `/ws/admin` (Mac app side: `/ws/studio`). Same contract as Lowride's server.
- **Differences.** Branding only, plus: the SETTINGS tab edits the *homepage look* through Lowride's `/api/site` schema (scheme names keep Lowride's keys, "lowrider-red" is labelled "ember red"); its preview frame shows the Drum Work public site and background-preset thumbnails are blank (the Lowride art is not copied). Drum Work's own public site is themed from `theme.json` / the root `/studio/` designer; wiring `/api/site` to it needs the station server.

## Lowride dashboard updates mirrored 2026-12-01 (evening)
Diff of the public Lowride files against the versions this port was based on, then `python3 tools/port-lowride.py`. Cache-bust `?v=lrl3` (studio remote `?v=std2`).

1. **Library search covers all media** (`app.js?v=search1`, plus `style.css?v=search1` sticky search bar / empty state). Typing in the Library tab no longer implies `type=music`, so a promo/jingle/interview name hits. Demo `/api/library` accepts `playlist_id` / `recent_days` and returns every type when `type` is omitted.
2. **Play Next / queue list lag** (`app.js?v=queue1`): the row moves or disappears immediately (`optQueue`); the list is not repainted while a row is being dragged; a failed server call refreshes the real order.
3. **Group Chat tab removed** (`sonia.js?v=nogrp1`, `index.html`, `style.css`): no nav item, no Events tab, no `#evPaneGroup`. On-the-spot / crew segment / show ideas moved under the Events pane. `sonia.js` still contains leftover group-chat helpers so missing nodes do not throw.
4. **Upload retry** (`app.js?v=up2`): 502/503/504 and dropped connections are retried with backoff; a failed status poll never fails the file; after a long wait the row says "queued on server"; a duplicate rejection is shown as already in the library.

**Studio remote (`stream/studio/`).** Lowride's public `/studio/` files were unchanged (`remote.js?v=20261130-poll1`), so (1)–(3) were not in that tree: its library search already queries all types unless a type is picked, it has no Group Chat tab, and it has no dashboard-style Play Next list. Item (4) was still mirrored into `stream/studio/js/remote.js` (same 502 retry rules) so both Drum Work pages are safe when a real station exists.
