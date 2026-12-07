import { createHash, randomUUID } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import {
  actionSchema,
  calculate,
  change,
  publicOrder,
  RuleError,
  type Order,
} from "../../../lib/domain";
import { languages } from "../../../lib/config";
import {
  database,
  directionPattern,
  lockedState,
  preferences,
  rateLimit,
  readState,
  saveState,
  setPreference,
  transaction,
  telegramStarted,
  viewState,
} from "../../../server/database";
import { drain, enqueue, queueChanges } from "../../../server/notifications";
import { receiveUpdate } from "../../../server/bot";
import {
  equal,
  HttpError,
  liveConfig,
  makeSession,
  opaqueToken,
  readSession,
  verifyInitData,
  type Session,
} from "../../../server/security";
import { t } from "../../../lib/i18n";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 30;
type Context = { params: Promise<{ operation: string }> };
const json = (value: unknown, status = 200) =>
  NextResponse.json(value, {
    status,
    headers: {
      "Cache-Control": "private, no-store",
      "Referrer-Policy": "no-referrer",
    },
  });
function fail(error: unknown) {
  if (error instanceof HttpError)
    return json({ error: error.message }, error.status);
  if (error instanceof RuleError) return json({ error: error.message }, 409);
  if (error instanceof z.ZodError || error instanceof SyntaxError)
    return json({ error: "invalid" }, 400);
  console.error("Transfer backend operation failed");
  return json({ error: "unavailable" }, 503);
}
function getSession(request: NextRequest, name = "transfer_customer") {
  return readSession(
    request.cookies.get(name)?.value,
    liveConfig().SESSION_SECRET,
  );
}
function cookie(
  response: NextResponse,
  name: string,
  value: Omit<Session, "expires">,
) {
  const env = liveConfig();
  response.cookies.set(name, makeSession(value, env.SESSION_SECRET), {
    httpOnly: true,
    secure: env.APP_URL.startsWith("https:"),
    sameSite: "lax",
    path: "/",
    maxAge: value.role === "admin" ? 28800 : 604800,
  });
}
function admin(request: NextRequest) {
  if (getSession(request, "transfer_admin")?.role !== "admin")
    throw new HttpError(401, "unauthorized");
}
function clientKey(request: NextRequest, purpose: string) {
  const direct =
    request.headers.get("x-vercel-forwarded-for") ??
    request.headers.get("x-forwarded-for") ??
    "local";
  return createHash("sha256")
    .update(
      liveConfig().SESSION_SECRET + purpose + ":" + direct.split(",")[0].trim(),
    )
    .digest("hex");
}
async function body(request: NextRequest) {
  if (
    !request.headers
      .get("content-type")
      ?.toLowerCase()
      .startsWith("application/json")
  )
    throw new HttpError(415, "invalid");
  const declared = Number(request.headers.get("content-length") ?? 0);
  if (declared > 32000) throw new HttpError(413, "invalid");
  const reader = request.body?.getReader();
  if (!reader) throw new HttpError(400, "invalid");
  let length = 0;
  const chunks: Uint8Array[] = [];
  while (true) {
    const { value, done } = await reader.read();
    if (done) break;
    length += value.byteLength;
    if (length > 32000) {
      await reader.cancel();
      throw new HttpError(413, "invalid");
    }
    chunks.push(value);
  }
  return JSON.parse(Buffer.concat(chunks).toString("utf8")) as unknown;
}
async function cron(request: NextRequest) {
  const env = liveConfig();
  if (
    !equal(
      request.headers.get("authorization") ?? "",
      `Bearer ${env.CRON_SECRET}`,
    )
  )
    throw new HttpError(401, "unauthorized");
  const delivered = await drain();
  const days = env.RETENTION_DAYS;
  await transaction(async (db) => {
    const state = await lockedState(db);
    const cutoff = Date.now() - days * 86400000;
    const final = [
      "COMPLETED",
      "DELIVERED",
      "REJECTED",
      "CANCELLED",
      "PENDING",
    ];
    const orders = state.orders.filter(
      (order) =>
        !final.includes(order.status) ||
        Date.parse(order.history.at(-1)?.at ?? "") >= cutoff,
    );
    if (orders.length !== state.orders.length)
      await saveState(db, { ...state, orders });
    await db.query(
      "DELETE FROM contact_inquiry WHERE created_at<now()-make_interval(days=>$1)",
      [days],
    );
    await db.query(
      "DELETE FROM processed_telegram_update WHERE created_at<now()-interval '30 days'",
    );
    await db.query("DELETE FROM web_rate_limit WHERE expires_at<now()");
    await db.query(
      "DELETE FROM notification_job WHERE due_at<now()-interval '30 days' AND state<>'queued'",
    );
    await db.query(
      "DELETE FROM telegram_session WHERE updated_at<now()-make_interval(days=>$1)",
      [days],
    );
  });
  return json({ processed: delivered });
}
const owner = (session: Session | null) =>
  session?.role === "customer"
    ? "tg:" + session.id
    : session?.role === "web"
      ? "web:" + session.id
      : undefined;
export async function GET(request: NextRequest, { params }: Context) {
  try {
    const { operation } = await params;
    if (operation === "health") {
      if (process.env.APP_MODE !== "live")
        return json({ status: "ok", mode: "demo" });
      await database().query("SELECT 1 FROM service_state LIMIT 1");
      return json({ status: "ok", mode: "live" });
    }
    if (operation === "cron") return await cron(request);
    liveConfig();
    if (operation === "state") {
      const source = await readState();
      const state = {
        ...source,
        settings: {
          ...source.settings,
          telegram:
            source.settings.telegram ||
            "https://t.me/" + liveConfig().TELEGRAM_BOT_USERNAME,
        },
      };
      const session = getSession(request);
      const authorized =
        getSession(request, "transfer_admin")?.role === "admin";
      const customer = session?.role === "customer";
      const userOwner = owner(session);
      const response = json({
        state: viewState(
          state,
          authorized && request.nextUrl.searchParams.get("driver") === "1",
        ),
        authorized,
        customer,
        orders: userOwner
          ? state.orders.filter((o) => o.owner === userOwner).map(publicOrder)
          : [],
        subscriptions: customer ? await preferences(session.id) : [],
      });
      if (!session)
        cookie(response, "transfer_customer", {
          id: randomUUID(),
          role: "web",
        });
      return response;
    }
    if (operation === "my-orders") {
      const session = getSession(request);
      if (session?.role !== "customer")
        throw new HttpError(401, "unauthorized");
      const state = await readState();
      return json(
        state.orders
          .filter((order) => order.owner === "tg:" + session.id)
          .map(({ id, token }) => ({ id, token })),
      );
    }
    if (operation === "track") {
      await rateLimit(clientKey(request, "track"), 60, 60);
      const token = request.nextUrl.searchParams.get("token") ?? "";
      if (!/^[a-f0-9]{64}$/.test(token)) throw new HttpError(404, "notFound");
      const state = await readState();
      const order = state.orders.find((item) => equal(item.token, token));
      if (!order) throw new HttpError(404, "notFound");
      return json(publicOrder(order));
    }
    throw new HttpError(404, "notFound");
  } catch (error) {
    return fail(error);
  }
}
export async function POST(request: NextRequest, { params }: Context) {
  try {
    const { operation } = await params,
      env = liveConfig();
    if (operation === "telegram") {
      if (
        !equal(
          request.headers.get("x-telegram-bot-api-secret-token") ?? "",
          env.TELEGRAM_WEBHOOK_SECRET,
        )
      )
        throw new HttpError(401, "unauthorized");
      await receiveUpdate(await body(request));
      return json({ ok: true });
    }
    if (request.headers.get("origin") !== env.APP_URL)
      throw new HttpError(403, "unauthorized");
    if (operation === "admin-auth") {
      await rateLimit(clientKey(request, "admin"), 8, 900);
      const { password } = z
        .object({ password: z.string().max(500) })
        .parse(await body(request));
      if (!equal(password, env.ADMIN_AUTH_SECRET))
        throw new HttpError(401, "unauthorized");
      const response = json({ ok: true });
      cookie(response, "transfer_admin", { id: "driver", role: "admin" });
      return response;
    }
    if (operation === "logout") {
      const response = json({ ok: true });
      response.cookies.delete("transfer_admin");
      return response;
    }
    if (operation === "mini-auth") {
      await rateLimit(clientKey(request, "mini"), 45, 60);
      const { data } = z
        .object({ data: z.string().max(8192) })
        .parse(await body(request));
      const user = verifyInitData(data, env.TELEGRAM_BOT_TOKEN);
      if (user.writeAccess)
        await database().query(
          "INSERT INTO telegram_session(user_id,data) VALUES($1,$2) ON CONFLICT DO NOTHING",
          [user.id, { lang: user.lang, flow: null }],
        );
      const response = json({ ok: true });
      cookie(response, "transfer_customer", {
        id: user.id,
        role: "customer",
        lang: user.lang,
      });
      return response;
    }
    if (operation === "quote") {
      await rateLimit(clientKey(request, "quote"), 120, 60);
      return json(calculate(await readState(), await body(request)));
    }
    if (operation === "subscription") {
      const session = getSession(request);
      if (session?.role !== "customer")
        throw new HttpError(401, "unauthorized");
      const { route, enabled, lang } = z
        .object({
          route: z.string().regex(directionPattern),
          enabled: z.boolean(),
          lang: z.enum(languages),
        })
        .parse(await body(request));
      if (enabled && !(await telegramStarted(database(), session.id)))
        throw new HttpError(403, "openTelegram");
      await setPreference(database(), session.id, route, lang, enabled);
      return json({ ok: true });
    }
    if (operation === "inquiry") {
      await rateLimit(clientKey(request, "inquiry"), 5, 900);
      const data = z
        .object({
          name: z.string().trim().min(2).max(85),
          phone: z
            .string()
            .regex(/^\+?[\d ().-]{7,25}$/)
            .refine((v) => v.replace(/\D/g, "").length >= 7),
          message: z.string().trim().min(2).max(500),
          website: z.literal(""),
          lang: z.enum(languages),
        })
        .parse(await body(request));
      const id = randomUUID();
      await transaction(async (db) => {
        await db.query(
          "INSERT INTO contact_inquiry(id,payload) VALUES($1,$2)",
          [id, data],
        );
        for (const user of env.TELEGRAM_ADMIN_IDS) {
          const entry = await db.query<{ data: { lang?: typeof data.lang } }>(
            "SELECT data FROM telegram_session WHERE user_id=$1",
            [user],
          );
          await enqueue(db, "inquiry:" + id + ":" + user, user, {
            text: `${t(entry.rows[0]?.data.lang ?? "uk", "contactForm")}\n${data.name} · ${data.phone}\n${data.message}`,
          });
        }
      });
      return json({ ok: true }, 201);
    }
    if (operation === "driver-action" || operation === "orders") {
      if (operation === "driver-action") admin(request);
      else await rateLimit(clientKey(request, "orders"), 12, 900);
      const action = actionSchema.parse(await body(request));
      if (
        (operation === "orders" && action.type !== "order") ||
        (operation === "driver-action" && action.type === "order")
      )
        throw new HttpError(401, "unauthorized");
      const session = getSession(request) ?? {
        id: randomUUID(),
        role: "web" as const,
        expires: 0,
      };
      const order = await transaction(async (db) => {
        const state = await lockedState(db);
        const updated = change(state, action, {
          owner: owner(session),
          token: opaqueToken,
        });
        if (updated !== state) {
          await saveState(db, updated);
          await queueChanges(db, state, updated, action);
        }
        return action.type === "order"
          ? updated.orders.find((item: Order) => item.id === action.id)
          : undefined;
      });
      const response = json(
        order
          ? { order: { ...publicOrder(order), token: order.token } }
          : { ok: true },
        order ? 201 : 200,
      );
      if (!session.expires) cookie(response, "transfer_customer", session);
      return response;
    }
    throw new HttpError(404, "notFound");
  } catch (error) {
    return fail(error);
  }
}
