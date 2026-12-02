# runtipi-custom-apps

Private Runtipi app store. Needs Runtipi 4.7.0 or newer (uses `docker-compose.yml` with `x-runtipi`).

| App | Image | Port |
|---|---|---|
| `sharenote` | `ghcr.io/note-sx/server` (pinned tag) | 8742 |
| `searxng` | `searxng/searxng` (pinned tag) + `valkey/valkey` | 8127 |

## Layout

Based on [runtipi/example-appstore](https://github.com/runtipi/example-appstore).

```
apps/<id>/config.json              app info, install form, tipi_version
apps/<id>/docker-compose.yml       services + x-runtipi block
apps/<id>/metadata/logo.jpg        square logo
apps/<id>/metadata/description.md  store page text
__tests__/apps.test.ts             validates every app (bun test)
scripts/update-config.ts           bumps version + tipi_version after an image change
renovate.json                      watches image tags in docker-compose.yml
.github/workflows/renovate.yml     runs Renovate daily (02:00 UTC)
.github/workflows/test.yml         runs the tests on push and PR
```

## How updates flow

1. A new tag lands in `apps/<app>/docker-compose.yml` and `config.json` gets `tipi_version + 1`
   - Automatic: Renovate runs daily, bumps the image tag, runs `scripts/update-config.ts` and the tests, and for minor/patch releases merges straight to `main`. Major releases open a PR for you to review.
   - Manual (or to roll back): edit the tag in `docker-compose.yml`, then
     `bun ./scripts/update-config.ts apps/sharenote/docker-compose.yml 1.5.4 && bun test && git commit -am "sharenote 1.5.4" && git push`
   - Run Renovate now: Actions tab > Renovate > Run workflow
2. Runtipi pulls this repo every 15 minutes and shows "Update available"
3. Apply it: one click in Runtipi, or the optional cron below for hands-off updates

Never use `latest`: Runtipi only sees an update when `tipi_version` goes up. The tests fail on `latest` or when the image tag and `config.json` `version` disagree.

Local checks: `bun install && bun test`

## 1. Add the store to Runtipi (private repo)

Runtipi clones with isomorphic-git, which reads credentials from the URL.

1. GitHub > Settings > Developer settings > Fine-grained tokens > Generate
   - Repository access: only `runtipi-custom-apps`
   - Permissions: Contents = Read-only
   - Expiration: your call (when it expires, store pulls fail until you swap the token)
2. Runtipi > Settings > App Stores > Add App Store
   - Name: `custom-apps` (16 chars max; becomes the store slug)
   - URL: `https://x-access-token:<TOKEN>@github.com/spacec0de/runtipi-custom-apps`
3. Or from the shell: `sudo ./runtipi-cli appstore add custom-apps "https://x-access-token:<TOKEN>@github.com/spacec0de/runtipi-custom-apps"`

The token is stored in Runtipi's database in plain text. Keep it read-only and scoped to this one repo.

## 2. Install Share Note

1. Runtipi > App Store > `custom-apps` > Share Note > Install
2. Public URL: `https://i.flyt.site` (default)
3. Leave "Expose app" off if you use a Cloudflare Tunnel (below)
4. Check it locally: `curl http://<runtipi-host>:8742/v1/ping` returns `ok`

Install form fields:

| Field | Env var in container | Default |
|---|---|---|
| Public URL | `BASE_WEB_URL` | `https://i.flyt.site` |
| Allow new users | `ALLOW_NEW_USERS` | on |
| Maximum upload size (MB) | `MAXIMUM_UPLOAD_SIZE_MB` | 5 |
| Hash salt | `HASH_SALT` | random, generated once |

Data lives in `app-data/<store>/sharenote/data/{db,userfiles}` on the Runtipi host. Back that up.

## 3. Cloudflare: i.flyt.site

Recommended: Cloudflare Tunnel (no open ports, no cert setup on the box).

1. Zero Trust > Networks > Tunnels: use your existing tunnel or create one and run `cloudflared` on the Runtipi host
2. Public hostname: subdomain `i`, domain `flyt.site`, service `http://localhost:8742` (or `http://<runtipi-host-ip>:8742` if cloudflared runs elsewhere)
3. Cloudflare creates the proxied CNAME `i` -> `<tunnel-id>.cfargotunnel.com` for you

Alternative without a tunnel: proxied CNAME `i` to your home DDNS name, forward 80/443 to Runtipi, install with "Expose app" on and domain `i.flyt.site`. Set SSL/TLS mode to Full (strict).

Notes are encrypted in Obsidian before upload, so Cloudflare only proxies ciphertext.

## 4. Point Obsidian at it

1. Obsidian > Settings > Share Note > Server URL: `https://i.flyt.site`
   (same as `"server"` in `.obsidian/plugins/share-note/data.json`; it syncs to your other devices)
2. Reload the plugin, then connect (it registers a new key on your server)
3. Share a test note and open the link in a private window

## 5. Lock it down

After every device has connected: Runtipi > Share Note > Settings > Allow new users = off > Save. Existing devices keep working; strangers can't sign up.

## Optional: apply updates automatically

Runtipi only notifies; it does not apply app updates on its own. To apply nightly, add to root's crontab on the Runtipi host:

```
45 3 * * * cd /opt/runtipi && ./runtipi-cli app update sharenote:custom-apps >> /opt/runtipi/logs/sharenote-update.log 2>&1
```

Change `/opt/runtipi` to your install path and `custom-apps` to the slug from `./runtipi-cli appstore list`.

## SearXNG

Private metasearch engine with JSON output on, for n8n and AI tools.

1. Runtipi > App Store > `custom-apps` > SearXNG > Install
2. Public URL: `https://search.flyt.site/` (default; keep the trailing slash). Leave the limiter off.
3. Check it: `curl "http://<runtipi-host>:8127/search?q=test&format=json"` returns JSON

Install form fields:

| Field | Env var in container | Default |
|---|---|---|
| Public URL | `SEARXNG_BASE_URL` | `https://search.flyt.site/` |
| Enable bot limiter | `SEARXNG_LIMITER` | off |
| Secret key | `SEARXNG_SECRET` | random, generated once |

How it is built:

- `searxng-init` (busybox) writes `data/config/settings.yml` on first install only: SearXNG defaults plus `search.formats: [html, json]`. Edit that file for engines, UI, etc., then restart the app. It is never overwritten.
- `searxng-valkey` is the cache/limiter backend (`SEARXNG_VALKEY_URL`). Data in `data/valkey`.
- `GRANIAN_HOST=0.0.0.0` because the image's default IPv6 bind (`::`) crashes on hosts with IPv6 disabled.

Cloudflare: same tunnel as Share Note, public hostname `search.flyt.site` -> `http://localhost:8127`. An open SearXNG gets found and abused by scrapers, so put a Cloudflare Access policy (your email) in front of `search.flyt.site`, and have n8n call it on the LAN instead of through Cloudflare.

n8n: HTTP Request node, `GET http://<runtipi-host>:8127/search` with query `q=<query>`, `format=json` (optional `categories`, `language`, `pageno`, `time_range`). Results are in `results[]` (`title`, `url`, `content`). n8n's built-in SearXNG tool for AI Agents takes the same base URL.

## Adding another app

Copy `apps/sharenote` to `apps/<id>`, set `id` to the folder name and name the main service the same, pick a free `port`, start at `tipi_version: 1`, set `version` to the image tag, add `metadata/logo.jpg` (square) and `metadata/description.md`, then run `bun test`. Renovate picks up the new image automatically.
