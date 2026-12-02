## SearXNG

Privacy-respecting metasearch engine. Queries go to many search engines at once and nothing is tracked or profiled.

### What this build adds

- Pinned image tag (updated by Renovate, never `latest`)
- Valkey cache sidecar
- JSON output enabled, so n8n or AI tools can call `GET /search?q=<query>&format=json`

### Settings

On first install a minimal `settings.yml` is written to `app-data/<store>/searxng/data/config/`. It uses SearXNG's defaults plus JSON output. Edit that file to change engines or UI, then restart the app. It is never overwritten.
