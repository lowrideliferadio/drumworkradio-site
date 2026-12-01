# Drumwork Radio site

Static site (GitHub Pages, branch `main`). No build step, no servers, $0.

- `index.html`, `css/style.css`, `js/player.js` — three-panel pixel player (blue dungeon skin, KNDRX brand)
- `js/config.js` — stream URL (`STREAM_URL`, `STATION_IS_LIVE`), presets, YouTube videos, socials
- `js/data.js` — **playlist** (rename the owner tracks here) and clearly-labelled EXAMPLE DATA (schedule, just-played seed)
- `audio/` — owner tracks + demo tracks. `assets/` — logo, favicons, pixel textures. `tools/gen-assets.py` regenerates the textures/logo variants.

## Custom domain later
All paths are relative, so nothing else needs to change. When the domain is bought, add a file named `CNAME`
containing just the hostname (e.g. `drumworkradio.com`) at the repo root, point DNS at GitHub Pages, and enable it under Settings → Pages.

## Honesty
There is no live stream yet: the player shows **OFF AIR · DEMO** and the ON AIR light stays dark until `STATION_IS_LIVE` is set to `true`.
Fonts (Silkscreen, VT323, Press Start 2P) are self-hosted under the SIL Open Font License.
