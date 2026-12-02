## n8n (queue mode)

Workflow automation with the full stack in one app:

- `n8n`: editor, API and webhooks
- `n8n-worker`: runs executions from the queue (manual runs too)
- `n8n-db`: Postgres 18
- `n8n-redis`: Redis queue

Main and worker share `app-data/<store>/n8n/data/n8n` (mounted at `/home/node/.n8n`) and always use the same image tag.

### Settings kept for the v3 upgrade

| Variable | Value |
|---|---|
| `N8N_ENABLED_MODULES` | `chat-hub` |
| `N8N_UNVERIFIED_PACKAGES_ENABLED` | form field, default `true` |
| `N8N_RUNNERS_TASK_TIMEOUT` | form field, default `300` |
| `N8N_COMPRESSION_NODE_MAX_DECOMPRESSED_SIZE_BYTES` | `2147483648` |
| `N8N_COMPRESSION_NODE_MAX_ZIP_ENTRIES` | `5000` |

Binary data is stored on the filesystem inside the `.n8n` volume, so the v3 rename of `binaryData` to `storage` needs no mount change.

### Moving an existing instance

Paste the old instance's encryption key at install, then restore a `pg_dump` of the old database into `n8n-db` before first use.
