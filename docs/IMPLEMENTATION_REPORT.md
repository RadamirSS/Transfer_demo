# Implementation report

- Single-driver website, two calculators, two request flows, schedule, private tracking, driver tools, trip advertising and QR images, and UK/RU/IT translations.
- Integrated browser demo with visitor-local persistent state. Driver updates feed the public schedule and tracking, with simulated notices. Shared links for browser-created records are local to the demo session.
- PostgreSQL live repository with a transaction-locked service record, indexed preferences, Telegram sessions, processed updates, durable notifications, rate limits, and contact inquiries.
- Actual Telegram Bot API transport and webhook, allowlisted driver commands, Mini App signature verification, web driver authentication, and a scheduled notification endpoint.
- Tests are run through the repository's Transfer checks workflow. See the Actions tab for named checks and results on the relevant commit.
- The deployment is demo-only until a real per-driver database, bot credentials, and scheduler are configured. The Telegram API transport uses a stub in automated integration tests. A real device and webhook smoke test are required before live operation.
- Scope considerations: an order’s tracking link is a bearer credential. Live website customer contact is manual when Telegram was not granted. Advanced driver edits are handled in the web dashboard. Live operations are sized for a single driver instance. Website trip times use the route's configured IANA timezone.

## Local verification

Production build, frozen dependency installation, ESLint, and strict TypeScript passed. Seven domain and conversation tests, three HTTP/PostgreSQL integration tests, and six Playwright cases across desktop (1440px) and mobile (390px) passed. The PostgreSQL suite exercised concurrent acceptance, private order data, administrator and webhook authentication, Telegram signature validation, and deduplication.

The verified public demo is served from [transfer-demo-one.vercel.app](https://transfer-demo-one.vercel.app). The public robots file disallows crawling in demo mode.
