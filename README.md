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

## Station control page (demo)
`stream/` is the station control page (DEMO / NOT CONNECTED). All backend URLs live in `stream/config.js`. See `stream/API-CONTRACT.md` for what a real server must provide and `DOMAIN-READY.md` for the domain/DNS steps.

## Conway carousel
The slow auto-swipe carousel uses Instagram's official post embeds (`https://www.instagram.com/p/<code>/embed/`). Nothing is downloaded or re-hosted, and there is no Instagram login. To change posts, edit the shortcode list `conway.posts` in `js/data.js` (the code is the part of a post link after `/p/`). The list is a snapshot, it does not update on its own.
