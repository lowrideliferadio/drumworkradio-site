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
| GROUP CHAT · MANAGER (sub-pages of Scheduled Events) | yes | `/api/sonia/group*`, `/api/manager/*`, `/manager-status.json` |
| LISTENERS · HEALTH · WIDGETS · SETTINGS | yes | `/api/listeners*`, `/api/ops/health`, `/api/audit`, `/api/health`, `/api/auth/*` |

Honest limits: demo voices never speak (female voice names only); the demo AI host answers from rules; GO LIVE in demo only runs the mic/FX in the browser; uploads add a title only. The API contract has been tried only against these mocks.
