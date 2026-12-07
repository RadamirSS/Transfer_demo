# Telegram setup

1. Open [BotFather](https://t.me/BotFather), run `/newbot`, choose a name and a username, and save the token in the hosting provider's environment settings.
2. Launch the bot from the driver's Telegram account so it can send that chat a message. Retrieve the numeric Telegram user ID from a verified operator tool or from the driver’s private `/start` update before setting the webhook. For multiple drivers, use a comma-separated allowlist in `TELEGRAM_ADMIN_IDS`.
3. Configure the live environment in [DEPLOYMENT.md](DEPLOYMENT.md) with the public HTTPS origin. Apply the migration and confirm `/api/health` returns the live status.
4. Run `pnpm telegram setup` with the same server-side token, origin, and webhook secret. The script sets the localized commands, Mini App menu URL, and webhook. To enable the bot profile's Main Mini App entry, also configure the same `/miniapp` URL in BotFather.
5. Run `pnpm telegram health`. The app accepts updates at `/api/telegram` with the Telegram secret header. Use a URL publicly accessible to Telegram.
6. From a customer account send `/start`, complete passenger and parcel requests, open the Mini App inside Telegram, and verify `My orders`. From the driver's allowed account send `/admin`, check the order, and confirm or reject it. Check the customer's chat and status link.
7. Test opt-in, unsubscribe, remapped trip details, and one reminder before rollout.

The Mini App checks signed `initData` and its age. It asks for the contact number in the booking flow. A customer who submits on the website can keep the private tracking link. Linking a website booking to Telegram requires user action and the bearer link; a phone number alone cannot enable Telegram notifications.

Trip deep links use `https://t.me/<bot_username>?start=trip_<trip_uuid>`. Order deep links use `start=order_<compact_tracking_token>` when the payload fits the Telegram limit. The confirmation page provides a compact Telegram deep link that can associate a website booking with the Telegram account that opens it. Never copy a token or secret into a commit or support log.
