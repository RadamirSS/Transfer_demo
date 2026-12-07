# ANDRII TRANS · ONIX Transfer Demo

A single-driver transportation website, Telegram bot, and Mini App for passengers and parcels between Ukraine and Europe. Ukrainian is the default language. Russian and Italian are available throughout the service.

| Entry point | Purpose |
| --- | --- |
| `/` | Customer website and upcoming trips |
| `/demo` | Commercial demo center and session reset |
| `/calculator` | Passenger and parcel estimates |
| `/passenger` and `/parcel` | Step-by-step requests |
| `/track` | Private order tracking |
| `/bot` | Browser Telegram conversation simulator |
| `/miniapp` | Telegram Mini App or browser demo |
| `/driver` | Driver dashboard, requests, trips, tariffs, and sharing |
| `/api/health` | Deployment and database check |

[Public demo center](https://transfer-demo-one.vercel.app/demo)

## Local demo

Use Node.js 24 and pnpm 11.25.0.

```sh
pnpm install --frozen-lockfile
pnpm dev
```

Open [the demo center](http://localhost:3000/demo). Demo data stays in browser storage. Use the same browser session when moving between customer, bot, and driver views. Use fictional information. Reset from the demo center before a presentation. Live API endpoints are disabled in demo mode.

## Architecture

Next.js App Router, React, strict TypeScript, PostgreSQL, and a direct Telegram Bot API adapter. The domain reducer and pricing functions in `src/lib/domain.ts` are shared by the website, bot, and Mini App. The browser demo uses a local repository. Live changes lock the PostgreSQL service row inside a transaction, including acceptance, capacity validation, and queued notifications. Telegram sessions, preferences, deduplication, and delivery jobs have separate indexed tables.

## Commands

| Command | Purpose |
| --- | --- |
| `pnpm lint` and `pnpm typecheck` | Static validation |
| `pnpm test` | Domain and conversation tests |
| `TEST_DATABASE_URL=… pnpm test:integration` | Dedicated disposable PostgreSQL integration tests |
| `pnpm build` and `pnpm start` | Production build and serving |
| `pnpm exec playwright install chromium` | Install the E2E browser |
| `pnpm e2e` | Commercial demo scenarios at desktop and mobile sizes |
| `pnpm migrate` | Apply the live schema to the selected database |
| `pnpm telegram setup` | Register commands, Mini App menu, and webhook |
| `pnpm telegram health` | Inspect configured bot and webhook |

See [deployment](docs/DEPLOYMENT.md), [Telegram setup](docs/TELEGRAM_SETUP.md), [new-driver setup](docs/NEW_DRIVER_SETUP.md), and [the sales script](docs/DEMO_SCRIPT.md).
