# Drumwork Radio site

Static site (GitHub Pages, branch `main`). No build step, no servers, $0.

- `index.html`, `css/style.css`, `js/player.js` — three-panel pixel player (blue dungeon skin, KNDRX brand)
- `js/config.js` — stream URL (`STREAM_URL`, `STATION_IS_LIVE`), presets, YouTube videos, socials
- `js/data.js` — **playlist** (rename the owner tracks here) and clearly-labelled EXAMPLE DATA (just-played seed) and the **Conway Instagram post list** (`conway.posts`)
- `audio/` — owner tracks + demo tracks. `assets/` — logo, favicons, pixel textures. `tools/gen-assets.py` regenerates the textures/logo variants.

## Custom domain later
All paths are relative, so nothing else needs to change. When the domain is bought, add a file named `CNAME`
containing just the hostname (e.g. `drumworkradio.com`) at the repo root, point DNS at GitHub Pages, and enable it under Settings → Pages.

## Honesty
There is no live stream yet: the player shows **OFF AIR · DEMO** and the ON AIR light stays dark until `STATION_IS_LIVE` is set to `true`.
Fonts (Silkscreen, VT323, Press Start 2P) are self-hosted under the SIL Open Font License.

## Studio (site designer)
`studio/` lets you restyle the whole site: 10 named color presets (Blue Dungeon, Crimson Crypt, Toxic Green, Royal Purple, Gold Vault, Ice, Ember Forge, Neon Vapor, Midnight Teal, Steel Slate), custom pickers for background / panel / accent / LCD / text / glow, self-hosted pixel fonts, sliders (glow, bevel, pixelation, corner roundness, CRT scanlines, texture brick/grid/dots/none, visualizer colors), and the station name, tagline, header note, footer and social links, with a live preview of the real player.
- The theme is one JSON file, **`theme.json`**, applied through CSS variables by `js/theme.js` on the main site, `stream/` and `studio/`.
- **Save** only stores a theme in *this browser* (localStorage `dw_theme_v1`) so you can preview it; visitors don't see it. **Export** downloads `theme.json`; **Import** loads one; **Reset** returns to the default.
- **Publishing is manual for now:** replace `theme.json` in the repo with the exported file (GitHub → Add file → Upload, or `git commit`). The Studio's PUBLISH panel spells this out and will get a one-click button when `API_BASE` and a `/theme` route exist (see `stream/API-CONTRACT.md`). The Studio never pretends to publish.
- Studio has **no login** and is `noindex`; it carries a not-secure-yet banner. No secrets are in any client file.
- `stream/` keeps its own copy of `css/style.css`, `js/theme.js` and the fonts so it can be moved to its own repo. After editing `css/style.css` or `js/theme.js` run `python3 tools/sync-stream.py`. `tools/themeify-css.py` was the one-off converter that turned the original CSS colors into theme variables.

## Station control page (demo)
`stream/` is the station control page. With no `API_BASE` it runs a clearly-labeled **DEMO ENGINE** (a client-side simulation: fake queue, fake health, a rules-based "Boss"); every simulated value is marked SIM and nothing is broadcast. Tabs: ON AIR (queue, triggers, history), GO LIVE, BOSS, SCHEDULE, CLOCKS, LIBRARY, HOSTS, ADS / IDS, LISTENERS, HEALTH, WIDGETS, SETTINGS. With `API_BASE` set the engine switches off and the same screens call the real API.
- `stream/PARITY.md` — feature-by-feature comparison with the Lowride station page: what is UI built, what needs a backend, what is not built.
- `stream/API-CONTRACT.md` — every route a real server must provide (untested against a real server).
- `stream/SERVER-PACKAGE.md` — a plan only for a deployable server bundle (Icecast, Liquidsoap, API, Caddy, timers).
- All backend URLs live in `stream/config.js`. See `DOMAIN-READY.md` for the domain/DNS steps.
- Files: `stream/js/seeds.js` (sample data), `engine.js` (demo engine), `app.js` (core), `pro-*.js` (panels), `css/dash.css` + `css/pro.css`.

## Conway carousel
The slow auto-swipe carousel uses Instagram's official post embeds (`https://www.instagram.com/p/<code>/embed/`). Nothing is downloaded or re-hosted, and there is no Instagram login. To change posts, edit the shortcode list `conway.posts` in `js/data.js` (the code is the part of a post link after `/p/`). The list is a snapshot, it does not update on its own.

## Stream control page (`stream/`)
- Laid out and **skinned like the Lowride control room** (metal plates, Rajdhani/Orbitron/Inter type, cap buttons, LCD readouts, 44px tap targets). The main site and `/studio/` keep the Drum Work dungeon-blue look. `theme.json` can recolor the stream accent (`--accent` / `--accent2`); LRL typography and contrast win if they disagree.
- To go back to the dungeon-blue stream skin: `git checkout backup-before-lrl-skin-2026-12-01` (then restore that tree on `main` if you want it live again).
- The Lowride control room's own front-end logic is ported into `stream/lr/` by `tools/port-lowride.py` (studio + GO LIVE, AI host card, voice FX, sound pads, group chat, manager + pixel room, videos, library table + uploads, world map). Skin: `stream/css/lrl-core.css` + `lrl-adapt.css`. See `stream/PARITY.md`.
- With no `API_BASE` everything runs as a labeled DEMO; nothing broadcasts. Routes: `stream/API-CONTRACT.md`. Server pieces: `stream/SERVER-PACKAGE.md`.
- Station identity is config-only (`theme.json` + `stream/config.js` → `IDENTITY`); to reuse for another station see `stream/REUSE-FOR-JLR.md`.

