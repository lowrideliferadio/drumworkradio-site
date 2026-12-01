# SERVER-PACKAGE — plan for a deployable Drumwork station server

**This is a PLAN only.** Nothing described here exists, nothing was installed, no server or account was created, and no one's server was touched. It is the checklist to build against when the friend creates his own Oracle Cloud account and a free VM. Every size below is an **estimate** to verify on the real machine.

The goal: a bundle that makes `stream/` real — `API_BASE` set, the demo off, the same screens driving a real stream.

## 1. The pieces
| Component | Job | Why this one | Est. RAM | Notes |
|---|---|---|---|---|
| **Icecast 2** | Public stream mounts `/stream` (MP3 128k) and optional `/stream.aac`; hidden `/live` mount for DJs; `status-json.xsl` | Standard, tiny | 20–50 MB | Source password in env, not in repo |
| **Liquidsoap** | AutoDJ: reads the queue, crossfades, loudness, ducks under live/host audio, safety fallback, harbor for live | What Lowride uses; scriptable | 150–350 MB | The heaviest always-on process. Keep scripts small |
| **Control API** (Python FastAPI or Flask + SQLite) | Implements `API-CONTRACT.md` with **Lowride's `/api/*` route names** (nowplaying, air/upcoming, kill, skip, ops, queue, library, uploads, rules, events, schedule/shows, playblocks, settings, health, audit) | One small process, no external DB | 60–120 MB | SQLite file for library/queue/events/history |
| **Picker** (inside the API) | The real version of the old demo picker (`engine.js`, history only): clocks → dayparts → pools, separation, caps, explicit window, T-10 show queueing | Mirror the demo's logic, then tune | – | Feeds Liquidsoap through its telnet/request interface |
| **Hosts service** | AI voice breaks (persona + rules → script → TTS → audio request) | Optional, can start disabled | 150 MB (light TTS) to 1–2 GB (heavy local TTS) | **Don't run heavy TTS on a 1 GB box.** Render elsewhere or use a cloud voice with a key held server-side |
| **Boss** | The LLM manager: chat + allowlisted actions | A thin API client | ~30 MB | Cheap/free LLM tiers with fallbacks; keys in env; real `User-Agent` header (some CDNs 403 empty ones) |
| **Caddy** | HTTPS (Let's Encrypt) for `stream.drumworkradio.com`, reverse-proxy to Icecast + API | Automatic certs | 20–40 MB | CORS and cookie settings live here or in the API |
| **Watchdog** (systemd timer, every 20 s) | Checks Icecast, the `/stream` mount, stream rate, dead air, the public HTTPS path and the API; **auto-restarts Drum Work's own services with backoff** (owner decision Dec 1 2026, same as Lowride's `etb-watchdog`; see §8) | Matches the HEALTH page | ~0 | Logs every action on the server; HEALTH shows `/api/ops/health` + `/api/audit` |
| **Backup** (systemd timer, nightly) | Config, SQLite, personas, schedule, library index (not audio); keep last 14 | Matches HEALTH › Backup | ~0 | Off-box copy later |
| **Weekly loader** (timer 00:03 + 04:05 re-check) | Flips which weekday's ad set is enabled | Matches BOSS › Weekly ad set | ~0 | |
| **GeoIP** (optional) | Country/city for listener stats | Only if you want the map | small | Not built in the page yet |

## 2. How much machine
- **Oracle Always Free AMD micro (1 OCPU, ~1 GB RAM)** — the precedent: Lowride runs its whole stack on one of these. It works but is tight: Icecast + Liquidsoap + API + Caddy ≈ 300–600 MB, so **add a 1–2 GB swap file**, keep hosts disabled or cloud-based, and expect restarts to be slow.
- **Oracle Ampere A1 (up to 4 OCPU / 24 GB free)** — far roomier, but capacity is often unavailable in popular regions; sometimes you wait or retry. Prefer it if you can get it.
- **Disk.** Always Free block storage is shared across instances (about 200 GB total; each boot volume uses ≥ ~47 GB). 128 kbps MP3 is ≈ 1 MB per minute, ≈ 60 MB per hour, so **500 tracks ≈ 2–3 GB**. A friend-sized library fits easily; large archives need extra storage elsewhere.
- **Bandwidth.** 128 kbps × N listeners. 20 listeners ≈ 2.5 Mbps. Oracle's free egress allowance (about 10 TB/month) is far above that, but check the current terms.
- **Cost.** $0 within Always Free limits. Oracle asks for a payment card at sign-up for identity; check current terms. Domain names cost money (not part of this plan). Idle Always Free instances can be reclaimed by Oracle if they sit nearly idle for a week, so a live stream (steady CPU) is the safe state. Verify the current policy.

## 3. Install order (do each step, test, then the next)
1. **Account + VM** (friend does this himself): Ubuntu 22.04/24.04, a reserved public IP, SSH key login only (no passwords), his own key. Open ports only for 22, 80, 443 and (if DJs connect directly) the Icecast source port.
2. **Base hardening:** `unattended-upgrades`, `ufw`, a non-root sudo user, swap file on the micro shape.
3. **Icecast 2** with its own source/admin/relay passwords generated on the box, stored in a root-only env file (never in git).
4. **Caddy** + DNS for `stream.drumworkradio.com` (A record to the VM). Confirm HTTPS and that the stream URL answers.
5. **Liquidsoap** with a tiny script: play a folder, crossfade, loudness, harbor `/live`, safety fallback. Listen to it on the real URL before adding anything else.
6. **Control API** reading/writing SQLite; implement `/api/health`, `/api/nowplaying`, `/api/air/upcoming`, `/api/kill`, `/api/skip`, `/api/ops/*`, `/api/queue*`, then the rest of `API-CONTRACT.md` one at a time (Lowride's own `etb-api` is the reference). Put it behind Caddy with login (session cookie, rate limits, strict CORS to the control page origin).
7. **Picker** (clocks, dayparts, rules, caps) writing the queue Liquidsoap pulls from. The old demo picker (`stream/js/engine.js`) is in git history at commit `4f92e51` / tag `backup-before-live-rebuild-2026-12-01`.
8. **Watchdog, backup, weekly-loader timers.** The watchdog may auto-restart (§8). HEALTH reads `/api/ops/health` and `/api/audit`.
9. **Boss** (LLM client with fallbacks) and its allowlist. Refuse unknown actions server-side.
10. **Hosts** last (needs a voice engine decision).
11. **Point the pages at it:** edit `stream/config.js` (`API_BASE`, `STREAM_URL`, `STATION_IS_LIVE:true`), commit, done. See `DOMAIN-READY.md`.

## 4. Security must-haves (before anyone but the owner sees the control page)
- Real login on the API; no secret in this repo or in `config.js`.
- `Access-Control-Allow-Origin` = exact control-page origin, credentials on; never `*`.
- Command routes are POST-only and need the session.
- Source/admin passwords generated on the server, root-only env files, never pasted in chat or commits.
- The Boss and hosts can't touch Icecast, Caddy or the API process.
- Back up before the first real deploy; test restore once.

## 5. What a "bundle" would contain (to be written later, not now)
`install.sh` (idempotent, prints what it will do and asks first), `icecast.xml.template`, `radio.liq`, `api/` (the service), `systemd/*.service|*.timer`, `Caddyfile.template`, `env.example` (names only), `README` with the rollback for each step. Written and reviewed on a scratch VM or container before it ever touches the real one.

## 6. Open questions for the owner/friend
- Which VM shape can he actually get (micro vs A1)? That decides whether hosts run locally.
- Hosts at launch, or music-only first? (Music-only is the safe start.)
- Which LLM/voice services is he willing to hold keys for?
- Where do the first tracks come from, and what are the rights to air them?


## 7. Server-side pieces the ported control room expects (cannot run on GitHub Pages)
The Lowride screens now in `stream/lr/` are only the front end. These parts live on the station server (on Lowride they are separate services). None of their code, keys or addresses are in this repo.

| Piece | What it does | Routes it answers |
|---|---|---|
| **AI host service** (Lowride: `etb-sonia`) | Writes breaks, skits, shows, talk shows and mixes with an LLM; voices them with TTS (**women-only voices**, E.T. never speaks); keeps setlists, notes, research fact sheets, group chat, crew segments; queues audio into Liquidsoap. Keys stay in a root-only env file on the server. | `/sonia/*` |
| **Live relay** (Lowride: `etb-live-relay`) | Takes the browser GO LIVE WebSocket, pipes it through ffmpeg into the Icecast live mount, reports `status: live`. | WS `/ws/live-source` |
| **Manager** (the Boss) | Status checks + Boss chat; writes `manager-status.json` (served as a static file at the site root) that the Manager page and Pixel Room read; allowlisted fixes only, approval queue for the rest, audit log, off-switch. The Boss itself never restarts Icecast, Caddy or the API (that is the watchdog's job, §8). Run it as an unprivileged user (Lowride runs it as root: don't copy that). | `/api/manager/*` (proxied by the API), `/manager-status.json` |
| **Upload ingest** | Resumable chunked uploads, decode, loudness (LUFS) + BPM analysis, add to library. | `/uploads*` |
| **GeoIP aggregator** | Turns Icecast listener IPs into city/country totals, then drops the IPs. | `/listeners/geo` |
| **Video converter** | Converts clips to H.264 + poster for the public video deck. | `/videos*`, `/media/videos/` |
| **Auth** | Session login with optional 6-digit code. | `/auth/*`, `/logout` |
| **Mac studio app link** (optional) | Lets the page tell a desktop studio app to go live. | `/remote/state`, `/studio/cmd` |

Until these exist the page runs the labeled demo for all of them.


## 8. Watchdog policy (owner decision, Dec 1 2026): AUTO-RESTART ON
Drum Work's watchdog **may restart Drum Work's own services by itself**, like Lowride's `etb-watchdog`. It runs every 20 s (systemd timer, `OnBootSec=60`), on top of `Restart=always` on every unit. It fixes only the failing piece, softest fix first, and logs every action:

| Check (consecutive failures) | Action |
|---|---|
| Icecast not answering (2) | restart Icecast |
| `/stream` mount missing (2) | restart Liquidsoap (listeners ride the safety mount meanwhile) |
| `/stream` lagging under 60 % of the chosen bitrate, or frozen | 2: soft reconnect of the outputs · 4: restart Liquidsoap |
| Dead air on `/stream` while AutoDJ is on air (decode 3 s, max volume below −50 dB) | 2: skip track · 4: restart Liquidsoap |
| Public HTTPS stream path failing (2) | restart Caddy |
| Control API not answering (3) | restart the API |

- **Backoff:** a service restarted *n* times in the last hour waits 60 s × 2^(n−1) (max 15 min) before the next restart; a blocked restart is logged as BACKOFF.
- Never judge Liquidsoap in its first 120 s after start (it needs time to load its script on a small VM).
- **Re-key the lag threshold to Drum Work's bitrate** (Lowride's script still assumes 128 kbps = 16000 B/s, threshold 9600 B/s, while Lowride now airs 320 kbps).
- Restarts only Drum Work units on Drum Work's own server; it never touches anything else and never needs a password in the repo (it reads the server's root-only env file).
- The page shows the policy on HEALTH › Watchdog and SETTINGS.

## 9. Lowride server source to start from (read-only reference, nothing copied into this repo)
A read-only copy of the Lowride server code was studied on Dec 1 2026. Recommended order for Drum Work (rename `etb` → `dw`, fresh secrets generated on the new box, never reuse a Lowride credential, domain, passkey RP ID or Icecast password):
1. **Music station first** (no LLM): installer (`install.sh`, idempotent; Icecast + Liquidsoap 2.3 + Caddy + Python venv + fail2ban + systemd), `radio.liq` (kill modes, safety loop, crossfade; use 128/96 kbps or lean mode on a 1 GB VM), the `etb-api` core (`db.py`, `autodj.py`, `clock.py`, `timeplay.py`, `library.py`, `ingest.py`, owner auth) and the watchdog (§8). Defer royalty reports, videos, the site editor, studio WS, geo map and passkeys.
2. **The Boss** (`station-manager`): keep the safety design (forbidden set, operational allowlist, approval queue, audit, off-switch, queue inserts only at a song boundary); strip Lowride-only checks; run unprivileged. LLM chain on free tiers = $0 but needs free keys on the DW server.
3. **AI host** last (`etb-sonia`, heaviest): replace the Lowride personas with Drum Work's own hosts; produced voices women-only and E.T. never speaks (Drum Work owner rule).
Gotchas: the VM clock is UTC but all schedule logic uses America/Chicago; any queue change must requeue Liquidsoap's prefetch once (the API does it); Caddy must pass `/ws/live-source*` to the live relay.
