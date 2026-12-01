# DOMAIN-READY — what to do when you buy drumworkradio.com

Written for someone who doesn't use Terminal. Everything below is clicking in websites. **Nothing in this file has been done for you** — no domain bought, no server made, no DNS changed, nothing moved.

Today the site is live at https://lowrideliferadio.github.io/drumworkradio-site/ and the control page is at https://lowrideliferadio.github.io/drumworkradio-site/stream/ (demo only, not connected to anything).

---
## Part 1 — Put the main site on drumworkradio.com (free)

### 1. Buy the domain
Buy **drumworkradio.com** at any registrar (Namecheap, Cloudflare, Porkbun, Google/Squarespace…). Domains cost money (roughly $10–15 a year, check the registrar). Everything after this is free.

### 2. Add these DNS records
In the registrar's **DNS** page, add exactly these. (Delete any "parking page" records the registrar added for `@` or `www` first.)

| Type | Host / Name | Value |
|---|---|---|
| A | `@` | `185.199.108.153` |
| A | `@` | `185.199.109.153` |
| A | `@` | `185.199.110.153` |
| A | `@` | `185.199.111.153` |
| AAAA | `@` | `2606:50c0:8000::153` |
| AAAA | `@` | `2606:50c0:8001::153` |
| AAAA | `@` | `2606:50c0:8002::153` |
| AAAA | `@` | `2606:50c0:8003::153` |
| CNAME | `www` | `lowrideliferadio.github.io` |

(`@` means "the bare domain". Some registrars want the box left empty or the full `drumworkradio.com` instead of `@`.) These are GitHub's published Pages addresses; double‑check them on GitHub's page "Managing a custom domain for your GitHub Pages site" before you save, in case they changed.

### 3. Tell GitHub the domain
1. Open https://github.com/lowrideliferadio/drumworkradio-site → **Settings** → **Pages**.
2. Under **Custom domain** type `drumworkradio.com` → **Save**. GitHub adds a file called `CNAME` to the site by itself.
3. Wait a few minutes (up to a day) until a green "DNS check successful" shows.
4. Tick **Enforce HTTPS** (this gives you the padlock for free). If it's greyed out, wait and refresh.

The site uses relative links, so it works on the new address with no changes. `www.drumworkradio.com` will forward to `drumworkradio.com` automatically.

---
## Part 2 — stream.drumworkradio.com

**GitHub Pages allows only one custom domain per repository**, so `stream.` can't be a second domain on the same repo. There are two stages:

### Stage A — right now, before there's a real station (free): the demo control page
The control page lives in the `stream/` folder. To give it its own address you make a **second small repo** that contains only that folder:
1. On GitHub create a new **public** repo named `drumworkradio-stream` (ask me and I'll do it — I won't without your OK).
2. Put the contents of `stream/` at the top of that repo, plus a file named `CNAME` containing one line: `stream.drumworkradio.com` (an example is in `stream/CNAME.example`).
3. Repo **Settings → Pages** → deploy from branch `main` → custom domain `stream.drumworkradio.com` → **Enforce HTTPS**.
4. Add this DNS record at the registrar:

| Type | Host / Name | Value |
|---|---|---|
| CNAME | `stream` | `lowrideliferadio.github.io` |

**Theme in the second repo:** the control page reads the site theme from `../theme.json`. Once it lives in its own repo that path doesn't exist, so in that repo's `index.html` change `data-theme-url="../theme.json"` to `data-theme-url="https://drumworkradio.com/theme.json"` (GitHub Pages allows that cross-site read). Also note the Studio link, the WIDGETS embed code and the "Station control" link on the main site use relative paths; adjust them if the pages end up on different hosts. `stream/` carries its own copy of the style, theme script and fonts (kept in sync by `tools/sync-stream.py`) so it works on its own.

Until then the control page also shows at `drumworkradio.com/stream/` once Part 1 is done. It carries a "do not index" tag so Google won't list it. It is a **demo with no login** — never type a real password or token into it while it isn't connected to your station.

### Stage B — the real station (this is NOT free right now)
Pages can only show web pages. A real radio stream needs **its own always‑on server** running:
- **Icecast** — the thing listeners connect to (the stream URL),
- **Liquidsoap** — the auto‑DJ that plays the playlists, schedule, ads and handles skip/start/stop,
- a small **control API** with a login — what the control page talks to. What it must offer is written in `stream/API-CONTRACT.md`.

Then `stream.drumworkradio.com` should point at **that server** instead of GitHub (an `A` record to the server's IP, with HTTPS from the server). The Stage‑A repo is retired at that point, and the control page is served by the server next to the API (which also avoids cross‑site login problems).

Finally, edit `stream/config.js`: fill in `STREAM_URL` and `API_BASE`, set `STATION_IS_LIVE: true`. The main site then plays the live stream; until then it keeps playing your owner tracks and says OFF AIR · DEMO.

---
## Cost note (please read before agreeing to anything)
- Your Oracle Always Free account is at about **197 of 200 GB** of its free storage, and there is no free second VM shape left. **A second always‑on radio server cannot be created for $0 on that account right now.** This is why Stage B is not done.
- Icecast + Liquidsoap themselves are small. The space problem is the music library and the VM's own disk.
- Listener bandwidth is not the issue: one 128 kbps listener is about 58 MB an hour.

### Options (I will do none of these without your yes)
1. **Free space on the existing Oracle machine** and run Icecast + Liquidsoap there next to the Lowride radio. Free, but it shares one machine (a busy night on one station can hurt the other) and the music has to be small. Needs your OK because it touches the live Lowride server.
2. **A small paid server** for Drumwork only — typically around $4–6 a month at budget hosts (check current prices). Cleanest and most reliable.
3. **A different Oracle region or a new Oracle account.** Always Free resources normally live only in your account's home region, and Oracle doesn't allow running extra free accounts to get around limits, so I don't recommend it.
4. **Keep the demo** until you decide: the public site keeps playing the owner tracks for $0.

## Checklist
- [ ] Buy drumworkradio.com
- [ ] Add the DNS records in Part 1 step 2
- [ ] GitHub Settings → Pages → custom domain `drumworkradio.com` → Enforce HTTPS
- [ ] (Optional, free) Part 2 Stage A for the demo control page at stream.drumworkradio.com
- [ ] Decide on a server option above (and read `stream/SERVER-PACKAGE.md`)
- [ ] If the control page moves to its own repo: change `data-theme-url` (see Stage A)
- [ ] After the server exists: fill in `stream/config.js`, set `STATION_IS_LIVE: true`
