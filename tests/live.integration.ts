import { readFile } from "node:fs/promises";
import { createHmac, randomUUID } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";
import { demoState, seats } from "../src/lib/domain";
import { verifyInitData } from "../src/server/security";
import { GET, POST } from "../src/app/api/[operation]/route";
import {
  database,
  lockedState,
  saveState,
  transaction,
} from "../src/server/database";
import { receiveUpdate } from "../src/server/bot";

const databaseUrl = process.env.TEST_DATABASE_URL;
const base = "http://localhost:3000";
const fixture = {
  APP_MODE: "live",
  APP_URL: base,
  DATABASE_URL: databaseUrl ?? "",
  TELEGRAM_BOT_TOKEN: "123456:example-fixture-bot-token-00000000",
  TELEGRAM_BOT_USERNAME: "TransferFixtureBot",
  TELEGRAM_WEBHOOK_SECRET: "fixture-webhook-secret-00000",
  TELEGRAM_ADMIN_IDS: "1001",
  SESSION_SECRET: "fixture-session-secret-0000000000000",
  ADMIN_AUTH_SECRET: "fixture-admin-auth-secret-0000000000",
  CRON_SECRET: "fixture-cron-secret-000000000000000",
};
const ctx = (operation: string) => ({ params: Promise.resolve({ operation }) });
const request = (
  path: string,
  data?: unknown,
  headers: Record<string, string> = {},
) =>
  new NextRequest(
    base + "/api/" + path,
    data === undefined
      ? { headers }
      : {
          method: "POST",
          headers: {
            origin: base,
            "content-type": "application/json",
            ...headers,
          },
          body: JSON.stringify(data),
        },
  );
function initData(id: number, when = Date.now()) {
  const data = new URLSearchParams({
    auth_date: String(Math.floor(when / 1000)),
    query_id: "fixture",
    user: JSON.stringify({ id, language_code: "it" }),
  });
  data.sort();
  const secret = createHmac("sha256", "WebAppData")
    .update(fixture.TELEGRAM_BOT_TOKEN)
    .digest();
  data.set(
    "hash",
    createHmac("sha256", secret)
      .update([...data].map(([key, value]) => key + "=" + value).join("\n"))
      .digest("hex"),
  );
  return data.toString();
}
describe("Telegram signature validation", () => {
  it("accepts a corresponding digest and rejects tampering, age, or duplicate keys", () => {
    const raw = initData(11111);
    expect(verifyInitData(raw, fixture.TELEGRAM_BOT_TOKEN)).toEqual({
      id: "11111",
      lang: "it",
      writeAccess: false,
    });
    expect(() =>
      verifyInitData(raw.replace("11111", "99999"), fixture.TELEGRAM_BOT_TOKEN),
    ).toThrow("unauthorized");
    expect(() =>
      verifyInitData(
        initData(1, Date.now() - 620000),
        fixture.TELEGRAM_BOT_TOKEN,
      ),
    ).toThrow("unauthorized");
    expect(() =>
      verifyInitData(raw + "&auth_date=3", fixture.TELEGRAM_BOT_TOKEN),
    ).toThrow("unauthorized");
  });
});
describe.skipIf(!databaseUrl)(
  "Live PostgreSQL and HTTP integration with a stub Telegram API",
  () => {
    beforeAll(async () => {
      Object.assign(process.env, fixture);
      await database().query(await readFile("db/001-initial.sql", "utf8"));
      await database().query(
        "TRUNCATE service_state, telegram_session, processed_telegram_update, notification_preference, notification_job, web_rate_limit, contact_inquiry",
      );
      await transaction(async (db) => {
        await lockedState(db);
        await saveState(db, demoState());
      });
    });
    afterAll(async () => {
      await database().end();
    });
    it("authenticates admins, atomically accepts a single concurrent request, and isolates private tracking", async () => {
      const state = demoState(),
        trip = state.trips[0],
        free = seats(state, trip);
      const denied = await POST(
        request("driver-action", { type: "status" }),
        ctx("driver-action"),
      );
      expect(denied.status).toBe(401);
      const unauth = await GET(request("state?driver=1"), ctx("state"));
      const publicState = await unauth.json();
      expect(publicState.state.orders).toEqual([]);
      const admin = await POST(
        request("admin-auth", { password: fixture.ADMIN_AUTH_SECRET }),
        ctx("admin-auth"),
      );
      expect(admin.status).toBe(200);
      const cookie = admin.headers.get("set-cookie")!.split(";")[0];
      const mini = await POST(
        request("mini-auth", { data: initData(998) }),
        ctx("mini-auth"),
      );
      const other = await POST(
        request("mini-auth", { data: initData(997) }),
        ctx("mini-auth"),
      );
      const customerCookie = mini.headers.get("set-cookie")!.split(";")[0];
      const otherCookie = other.headers.get("set-cookie")!.split(";")[0];
      const action = {
        type: "order",
        id: randomUUID(),
        data: {
          kind: "passenger",
          from: trip.from,
          to: trip.to,
          tripId: trip.id,
          count: free,
          name: "Private Customer",
          phone: "+0000000000",
          lang: "uk",
        },
      };
      const created = await POST(
        request("orders", action, { cookie: customerCookie }),
        ctx("orders"),
      );
      expect(created.status).toBe(201);
      const { order } = await created.json();
      const wrong = await GET(
        request("my-orders", undefined, { cookie: otherCookie }),
        ctx("my-orders"),
      );
      expect(await wrong.json()).toEqual([]);
      const own = await GET(
        request("my-orders", undefined, { cookie: customerCookie }),
        ctx("my-orders"),
      );
      expect(await own.json()).toEqual([{ id: action.id, token: order.token }]);
      const second = { ...action, id: randomUUID() };
      expect(
        (
          await POST(
            request("orders", second, { cookie: otherCookie }),
            ctx("orders"),
          )
        ).status,
      ).toBe(201);
      const results = await Promise.all(
        [action, second].map((a) =>
          POST(
            request(
              "driver-action",
              { type: "status", id: a.id, status: "CONFIRMED" },
              { cookie },
            ),
            ctx("driver-action"),
          ),
        ),
      );
      expect(results.map((x) => x.status).sort()).toEqual([200, 409]);
      const track = await GET(
        request("track?token=" + order.token),
        ctx("track"),
      );
      expect(track.status).toBe(200);
      expect(JSON.stringify(await track.json())).not.toContain(
        "Private Customer",
      );
      expect(
        (await GET(request("track?token=" + randomUUID()), ctx("track")))
          .status,
      ).toBe(404);
    });
    it("requires the webhook header and handles duplicate concurrent updates once", async () => {
      const denied = await POST(
        request("telegram", { update_id: 41 }),
        ctx("telegram"),
      );
      expect(denied.status).toBe(401);
      const sent: string[] = [];
      const stub = vi
        .spyOn(globalThis, "fetch")
        .mockImplementation(async (_url, options) => {
          const payload = JSON.parse(String(options?.body));
          if (payload.chat_id === "1234") sent.push(payload.text);
          return new Response('{"ok":true}');
        });
      try {
        const payload = {
          update_id: 41,
          message: {
            from: { id: 1234, language_code: "it" },
            chat: { id: 1234, type: "private" },
            text: "/start",
          },
        };
        const response = await POST(
          request("telegram", payload, {
            "x-telegram-bot-api-secret-token": fixture.TELEGRAM_WEBHOOK_SECRET,
          }),
          ctx("telegram"),
        );
        expect(response.status).toBe(200);
        await Promise.all([receiveUpdate(payload), receiveUpdate(payload)]);
        expect(sent).toEqual(["Ciao! Scegli cosa fare."]);
        expect(
          (
            await database().query(
              "SELECT * FROM processed_telegram_update WHERE update_id=41",
            )
          ).rowCount,
        ).toBe(1);
      } finally {
        stub.mockRestore();
      }
    });
  },
);
