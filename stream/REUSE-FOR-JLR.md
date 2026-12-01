# Reusing this control room for another station (e.g. Jet Life Radio)

The stream control page is one shared build. A station's identity lives in **config only**; everything else (pages, logic, demo, ported Lowride screens) is shared.

## What is station-specific (change these)
| What | Where |
|---|---|
| Station name, tagline, social links, footer, colors, fonts, glow, corner style | `theme.json` in the site root (edit it visually in `/studio/`, then save the file) |
| API_BASE, STREAM_URL, STATUS_URL, STATION_IS_LIVE, AUTH, TIMEZONE | `stream/config.js` |
| Header subline, logos, public site link, domain, AI host names, storage prefix | `stream/config.js` → `IDENTITY` |
| Logo images | `stream/assets/` (keep the file names in `IDENTITY` in sync) |
| Sample demo rows (track names, sample shows) | `stream/js/seeds.js` (demo only, all marked "sample") |

Leave `IDENTITY.NAME` blank to use `theme.json` → `text.stationName`. `IDENTITY.HOSTS` renames Host One / Host Two everywhere on the page (studio, crew chat, manager, demo). Produced voices stay women-only.

## Clone steps (do not start until the owner says so)
1. Copy the site repo (or just `stream/`, `studio/`, `js/theme.js`, `theme.json`, `tools/`) into the new station's repo.
2. In `/studio/` pick colors and fonts, set the station name, tagline and socials; save `theme.json`.
3. In `stream/config.js`: set `IDENTITY` (logos, subline, `PUBLIC_SITE`, `DOMAIN`, host names, `STORAGE_PREFIX: 'jlr'` so drafts never mix with Drum Work on the same browser). Leave `API_BASE` empty until that station's server exists — the page then runs the labeled demo.
4. Replace the logo files in `stream/assets/` and update `stream/js/seeds.js` sample names if wanted.
5. Run `python3 tools/sync-stream.py` (theme engine copy) and open `stream/` at phone and desktop size.
6. When the station server exists, set `API_BASE` / `STREAM_URL`, then `STATION_IS_LIVE: true`. The server must answer the routes in `API-CONTRACT.md` (the same contract for every station).

## Shared code (do not fork per station)
`stream/js/*` (DW engine, Boss, pages), `stream/lr/*` (ported control-room screens: studio, AI host, voice FX, pads, group chat, manager, pixel room, videos, library table, uploads, world map), `stream/css/*`, `tools/port-lowride.py`. Fix bugs once and copy the files to each station.

## Never put in config or the repo
Passwords, API keys, tokens, private server addresses. `config.js` is public.
