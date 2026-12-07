import { expect, test, type Page } from "@playwright/test";

async function continueRequest(page: Page) {
  await page.getByRole("button", { name: "Продовжити", exact: true }).click();
  await page.getByRole("button", { name: "Заповнити прикладом" }).click();
  await page.getByRole("button", { name: "Продовжити", exact: true }).click();
  await page.getByRole("button", { name: "Продовжити", exact: true }).click();
  await page.getByRole("button", { name: "Надіслати заявку" }).click();
  await expect(
    page.getByRole("heading", { name: "Заявку надіслано" }),
  ).toBeVisible();
}

test("website booking → driver acceptance → public capacity, tracking, and reload", async ({
  page,
  browser,
}) => {
  await page.goto("/?source=viber");
  const first = page.getByTestId("trip-card").first();
  await expect(first.getByTestId("seat-count")).toContainText("5");
  await first.getByRole("link", { name: "Вибрати рейс" }).click();
  await continueRequest(page);
  const track = await page
    .getByRole("link", { name: "Відстежити замовлення" })
    .getAttribute("href");
  expect(track).toBeTruthy();
  await page.goto("/driver/requests");
  const order = page.locator(".request").first();
  await expect(order).toContainText("Demo 01");
  await expect(order).toContainText("viber");
  await order.getByRole("button").first().click();
  await order.locator("select[name=status]").selectOption("CONFIRMED");
  await order.getByRole("button", { name: "Зберегти" }).click();
  await expect(order.locator(".request-head")).toContainText("Підтверджено");
  await page.goto(track!);
  await expect(page.getByTestId("tracking-status")).toHaveText("Підтверджено");
  await expect(page.locator(".tracking")).not.toContainText("Demo 01");
  await page.reload();
  await expect(page.getByTestId("tracking-status")).toHaveText("Підтверджено");
  await page.goto("/trips");
  await expect(
    page.getByTestId("trip-card").first().getByTestId("seat-count"),
  ).toContainText("4");
  const separate = await browser.newContext();
  const visitor = await separate.newPage();
  await visitor.goto(new URL(track!, page.url()).href);
  await expect(visitor.getByRole("status")).toContainText(
    "Замовлення не знайдено",
  );
  await separate.close();
  await page.goto("/demo");
  await page.getByRole("button", { name: "Скинути демо" }).click();
  await page.goto(track!);
  await expect(page.getByRole("status")).toContainText(
    "Замовлення не знайдено",
  );
});

test("bot parcel → driver handling → tracking timeline and Mini App order list", async ({
  page,
}) => {
  await page.goto("/bot?mode=parcel");
  const key = (name: string) =>
    page
      .locator(".chat-keys")
      .getByRole("button", { name, exact: true })
      .click();
  const send = async (value: string) => {
    const field = page.getByRole("textbox", { name: "Повідомлення" });
    await field.fill(value);
    await field.press("Enter");
  };
  await key("Львів");
  await key("Турин");
  await key("Пропустити");
  await key("Стандартна посилка");
  await send("1");
  await send("3");
  for (let i = 0; i < 3; i++) await key("Пропустити");
  await key("Ні");
  await key("Ні");
  await send("Demo Sender");
  await send("+0000000000");
  await key("Телефон");
  await send("Demo Recipient");
  await send("+0000000001");
  await send("Книжки");
  await key("Пропустити");
  await key("Надіслати заявку");
  const tracking = page
    .locator(".chat-messages")
    .getByRole("link", { name: "Відстежити замовлення" });
  await expect(tracking).toBeVisible();
  const url = await tracking.getAttribute("href");
  await page.goto("/driver/parcels");
  const order = page.locator(".request").first();
  await expect(order).toContainText("Demo Sender");
  for (const [status, label] of [
    ["CONFIRMED", "Підтверджено"],
    ["RECEIVED", "Прийнято водієм"],
    ["IN_TRANSIT", "У дорозі"],
  ]) {
    if (!(await order.locator("select[name=status]").count()))
      await order.getByRole("button").first().click();
    await order.locator("select[name=status]").selectOption(status);
    await order.getByRole("button", { name: "Зберегти" }).click();
    await expect(order.locator(".request-head")).toContainText(label);
  }
  await page.goto(url!);
  await expect(page.getByTestId("tracking-status")).toHaveText("У дорозі");
  await expect(page.locator(".timeline li")).toHaveCount(4);
  await page.goto("/miniapp/orders");
  await expect(page.locator(".mini-order")).toContainText("У дорозі");
});

test("create and advertise a trip, change locale, and verify mobile navigation", async ({
  page,
}, info) => {
  await page.goto("/driver/trips?new=1");
  const form = page.locator("form").first();
  await form.locator("select[name=from]").selectOption("Uzhhorod");
  await form.locator("select[name=to]").selectOption("Venice");
  await form.locator("input[name=price]").fill("142");
  await form.getByRole("button", { name: "Зберегти" }).click();
  const card = page
    .locator(".request")
    .filter({ hasText: "Ужгород → Венеція" });
  await expect(card).toBeVisible();
  await card.getByRole("button", { name: "Оголошення про рейс" }).click();
  const modal = page.getByRole("dialog");
  await expect(modal).toContainText("Ужгород — Венеція");
  await modal.getByRole("button", { name: "QR-код" }).click();
  await expect(modal.getByRole("img", { name: "QR-код" })).toBeVisible();
  const download = page.waitForEvent("download");
  await modal.getByRole("button", { name: "Завантажити зображення" }).click();
  expect((await download).suggestedFilename()).toBe("andrii-trans.png");
  await page.goto("/trips?lang=it");
  await expect(
    page.getByTestId("trip-card").filter({ hasText: "UžhorodVenezia" }),
  ).toBeVisible();
  await page.getByLabel("Lingua").selectOption("ru");
  await expect(
    page.getByRole("heading", { name: "Ближайшие рейсы" }),
  ).toBeVisible();
  await page.goto("/calculator");
  await page
    .getByRole("button", { name: "Розрахувати вартість", exact: true })
    .click();
  await expect(page.getByTestId("quote-total")).toContainText("150");
  if (info.project.name === "mobile")
    await expect(page.locator(".bottom-nav")).toBeVisible();
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth),
  ).toBeLessThanOrEqual(page.viewportSize()!.width);
  if (info.project.name === "mobile") {
    await page.setViewportSize({ width: 375, height: 815 });
    for (const path of [
      "/",
      "/demo",
      "/driver",
      "/miniapp",
      "/passenger",
      "/parcel",
    ]) {
      await page.goto(path, { waitUntil: "networkidle" });
      expect(
        await page.evaluate(() => document.documentElement.scrollWidth),
        path,
      ).toBeLessThanOrEqual(375);
    }
  }
});
