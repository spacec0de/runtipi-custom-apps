# Share Note

Self-hosted backend for the [Share Note](https://github.com/alangrainger/share-note) Obsidian plugin.

Share a note from Obsidian with one click and get a link that renders it with your theme. Notes are encrypted in Obsidian before upload, so the server (and any proxy in front of it) only stores ciphertext.

## Setup

1. Install with **Public URL** set to the address readers will use (for example `https://i.flyt.site`).
2. Put it behind a Cloudflare Tunnel or enable "Expose app" with that domain.
3. In Obsidian: Settings > Share Note > Server URL = your public URL, then reload the plugin and connect.
4. Once every device has connected, turn **Allow new users** off in this app's settings.

Health check: `GET /v1/ping` returns `ok`.

Source: [note-sx/server](https://github.com/note-sx/server)
