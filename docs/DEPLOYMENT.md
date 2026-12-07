# Deployment

## Vercel demo

Import this repository into a Vercel project using the Next.js preset and Node.js 24. Build with `pnpm build` and use the committed lockfile. Demo is the default mode. No database or token is needed. Verify the homepage and `/demo`, then run Playwright with `BASE_URL` set to the deployment origin. Production and preview must be treated as separate environments if enabling live mode.

## Live environment

Set these as server-side environment variables and redeploy.

| Variable | Value |
| --- | --- |
| `APP_MODE` | `live` |
| `APP_URL` | Exact public HTTPS origin, without a path |
| `DATABASE_URL` | Dedicated PostgreSQL DSN, using TLS as required by the provider |
| `TELEGRAM_BOT_TOKEN` | BotFather token |
| `TELEGRAM_BOT_USERNAME` | Username without @ |
| `TELEGRAM_WEBHOOK_SECRET` | 24–256 ASCII letters, digits, underscores, or hyphens |
| `TELEGRAM_ADMIN_IDS` | Numeric Telegram user IDs, comma-separated |
| `SESSION_SECRET`, `ADMIN_AUTH_SECRET`, `CRON_SECRET` | Three distinct, randomly generated values of at least 32 characters |
| `RETENTION_DAYS` | 90 by default |
| `ALLOW_INDEXING` | Off by default. Enable with `1` once the content represents an actual service |

Run `pnpm migrate` against the dedicated database. Sign in at `/driver` using the configured access secret. Complete branding, rates, contacts, and trips. See [Telegram setup](TELEGRAM_SETUP.md).

Set up a persistent scheduler to call `GET /api/cron` with `Authorization: Bearer <CRON_SECRET>`. For Vercel Cron use the `CRON_SECRET` project setting and choose an interval supported by the active plan. A live operator can also use an authenticated external scheduler. It polls the durable job table. Order and status notifications are queued in the same transaction. The scheduler also removes aged inquiry payloads, stale sessions and terminal or expired pending orders. The demo does not need a scheduler.

Use encrypted provider backups, validate a restore into staging, and keep administrator and Telegram credentials separate from database backups. On a verified individual deletion request a database operator removes the matching record from the aggregate and the associated jobs after reconciling active inventory, while keeping access to backups restricted according to the agreed retention policy. The application stores no payment or passport data.

Inspect `/api/health`, check `pnpm telegram health`, and monitor failed or stale claimed jobs. Telegram does not expose a send-message idempotency key. A job that may have reached Telegram is not sent again automatically. The operator should reconcile failed or stale claimed deliveries before repeating any send.
