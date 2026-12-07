import { expect, test } from "@playwright/test";

test("the ONIX offer presents four demos and a public contact in all languages", async ({
  page,
}) => {
  await page.goto("/demo?lang=ru");
  await expect(page).toHaveTitle("Сайты и боты для перевозчиков · ONIX");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(
    "Сайты и боты для перевозчиков",
  );
  for (const [label, path] of [
    ["Посмотреть сайт", "/?lang=ru&demo=1"],
    ["Попробовать бота", "/bot?lang=ru&demo=1"],
    ["Открыть Mini App", "/miniapp?lang=ru&demo=1"],
    ["Открыть кабинет", "/driver?lang=ru&demo=1"],
  ]) {
    const link = page.getByRole("link", { name: label, exact: true });
    const target = new URL((await link.getAttribute("href")) ?? "", page.url());
    const expected = new URL(path, page.url());
    expect(target.pathname).toBe(expected.pathname);
    expect(target.searchParams.get("lang")).toBe("ru");
    expect(target.searchParams.get("demo")).toBe("1");
  }
  await page
    .getByRole("link", { name: "Обсудить проект", exact: true })
    .first()
    .click();
  await expect(page).toHaveURL(/#contact$/);
  for (const [label, href] of [
    ["WhatsApp +39 389 3131066", "https://wa.me/393893131066"],
    ["Telegram @Polina_Linaaa", "https://t.me/Polina_Linaaa"],
    ["Viber +39 389 3131066", "viber://chat?number=%2B393893131066"],
  ]) {
    const link = page.getByRole("link", { name: label, exact: true });
    await expect(link.first()).toHaveAttribute("href", href);
    await expect(link.last()).toHaveAttribute("href", href);
  }
  await expect(
    page.getByRole("link", { name: "Форма связи ONIX" }),
  ).toHaveAttribute("href", "https://onix-ai.it/contact");
  await expect(page.locator("main")).not.toContainText(/€|EUR/);

  await page.getByRole("combobox", { name: "Язык" }).selectOption("it");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(
    "Siti web e bot Telegram per trasportatori",
  );
  await page.getByRole("combobox", { name: "Lingua" }).selectOption("uk");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(
    "Сайти й боти для перевізників",
  );
  await expect(
    page.getByRole("button", { name: "Скинути демо" }),
  ).toBeVisible();
});

test("the first screen launches every demo and offers a one-tap return", async ({
  page,
}) => {
  await page.goto("/demo?lang=ru");
  for (const name of ["WhatsApp", "Telegram @Polina_Linaaa", "Viber"]) {
    await expect(
      page.getByRole("banner").getByRole("link", { name }),
    ).toBeInViewport();
  }
  const demos = page.getByRole("region", { name: "Попробовать демо" });
  const targets = [
    ["Демо сайта", "/"],
    ["Демо Telegram-бота", "/bot"],
    ["Демо Mini App", "/miniapp"],
    ["Демо кабинета", "/driver"],
  ];

  for (const [label, pathname] of targets) {
    await expect(
      demos.getByRole("link", { name: label, exact: true }),
    ).toBeInViewport();
    await demos.getByRole("link", { name: label, exact: true }).click();
    await expect(page).toHaveURL(
      (url) =>
        url.pathname === pathname &&
        url.searchParams.get("lang") === "ru" &&
        url.searchParams.get("demo") === "1",
    );
    const back = page.getByRole("link", {
      name: "К предложению ONIX",
      exact: true,
    });
    if (pathname === "/") {
      await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
      await expect(back).toBeInViewport();
    }
    await back.click();
    await expect(page).toHaveURL(
      (url) =>
        url.pathname === "/demo" && url.search === "?lang=ru" && !url.hash,
    );
  }

  for (const pathname of [
    "/calculator",
    "/passenger",
    "/parcel",
    "/track",
    "/driver/requests",
    "/miniapp/orders",
  ]) {
    await page.goto(pathname + "?lang=it");
    const back = page.getByRole("link", { name: "Torna all’offerta ONIX" });
    await expect(back).toBeInViewport();
    await back.click();
    await expect(page).toHaveURL(/\/demo\?lang=it$/);
  }

  await page.goto("/driver/trips?lang=ru");
  await page
    .getByRole("button", { name: "Объявление о рейсе", exact: true })
    .first()
    .click();
  await page
    .getByRole("dialog")
    .getByRole("link", { name: "К предложению ONIX" })
    .click();
  await expect(page).toHaveURL(/\/demo\?lang=ru$/);
});

test.describe("browser language preferences", () => {
  test.use({ locale: "ru-RU" });

  test("opens in the preferred language and keeps an explicit selection", async ({
    page,
    request,
  }) => {
    for (const [preferences, title] of [
      ["ru-RU,ru;q=0.9,uk;q=0.8", "Сайты и боты для перевозчиков"],
      ["it-IT,it;q=0.9,ru;q=0.7", "Siti web e bot Telegram per trasportatori"],
      ["en-US,en;q=0.9,ru;q=0.7", "Сайти й боти для перевізників"],
      [
        "en-GB;q=0.1,it;q=0,ru;q=0.2,uk-UA;q=0.9",
        "Сайти й боти для перевізників",
      ],
    ]) {
      const response = await request.get("/demo", {
        headers: { "Accept-Language": preferences },
      });
      expect(response.ok()).toBe(true);
      expect(await response.text()).toContain(`<title>${title} · ONIX</title>`);
    }

    await page.goto("/demo");
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(
      "Сайты и боты для перевозчиков",
    );
    await page.goto("/demo?lang=it");
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(
      "Siti web e bot Telegram per trasportatori",
    );
    await page.getByRole("combobox", { name: "Lingua" }).selectOption("uk");
    await expect(page).toHaveURL(/\/demo\?lang=uk$/);
    await page.getByRole("link", { name: "Демо сайту", exact: true }).click();
    await expect(
      page.getByRole("link", { name: "До пропозиції ONIX" }),
    ).toBeVisible();
    await page.getByRole("link", { name: "До пропозиції ONIX" }).click();
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(
      "Сайти й боти для перевізників",
    );
  });
});
