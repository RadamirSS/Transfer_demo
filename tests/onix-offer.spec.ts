import { expect, test } from "@playwright/test";

test("the ONIX offer presents four demos and a public contact in all languages", async ({
  page,
}) => {
  await page.goto("/demo?lang=ru");
  await expect(page).toHaveTitle(
    "Сайты и Telegram-боты для перевозчиков · ONIX",
  );
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(
    "Сайты и Telegram-боты для перевозчиков",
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
    .getByRole("link", { name: "Попробовать демо", exact: true })
    .click();
  await expect(page).toHaveURL(/#demos$/);
  await page
    .getByRole("link", { name: "Обсудить проект", exact: true })
    .first()
    .click();
  await expect(page).toHaveURL(/#contact$/);
  await expect(
    page.getByRole("link", { name: "Написать в Telegram" }),
  ).toHaveAttribute("href", "https://t.me/onixaiit");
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
    "Сайти й Telegram-боти для перевізників",
  );
  await expect(
    page.getByRole("button", { name: "Скинути демо" }),
  ).toBeVisible();
});
