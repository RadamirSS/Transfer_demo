# Deploy a new driver instance

- Duplicate the Git repository into a new driver-specific repository and create a separate hosting project.
- Update `src/lib/config.ts`, the design tokens in `src/app/style.css`, `public/icon.svg`, and local vehicle imagery. The existing vehicle photos are original generated illustrations used for the demo. Use genuine customer-authorized imagery for a live service.
- Edit the city list and initial route tariffs in `src/lib/config.ts`. Adjust the centralized initial values in `src/lib/domain.ts` or manage prices in the driver dashboard after launch.
- Set up a new bot and a separate PostgreSQL database. Follow the [deployment](DEPLOYMENT.md) and [Telegram](TELEGRAM_SETUP.md) steps with distinct secrets.
- Enter the driver's own contacts, terms, vehicle details, and departure dates. Replace sample business copy and review live privacy wording for the actual operator. Demo reviews are rendered only in demo mode.
- Set a verified custom domain and update `APP_URL` and the Telegram menu URL if they change. Test each link.
- In the driver settings use the site QR and Viber share message. Add the website URL to the Website field if the driver's Viber business profile supports that field. Otherwise share the site URL in the profile description or send it in an existing conversation. Keep `source=viber` in links for attribution. There is no Viber bot.
- Launch a real test request, confirm it as the driver, and check tracking from a different device before handing over the instance.
