import { z } from "zod";
import { type PoolClient } from "pg";
import {
  cityName,
  date,
  languages,
  languageNames,
  money,
  type Lang,
} from "../lib/config";
import {
  advance,
  botMenu,
  prompt,
  startFlow,
  type Flow,
  type Reply,
} from "../lib/conversation";
import {
  change,
  isBookable,
  routeKey,
  RuleError,
  seats,
  transitions,
  type Action,
  type Order,
  type State,
  type Status,
} from "../lib/domain";
import { errorText, t, type Key } from "../lib/i18n";
import { asLang, href } from "../lib/web";
import { lockedState, saveState, setPreference, transaction } from "./database";
import { drain, enqueue, queueChanges, telegram } from "./notifications";
import { HttpError, liveConfig, opaqueToken } from "./security";

const user = z.object({
  id: z.number().int().positive().max(Number.MAX_SAFE_INTEGER),
  language_code: z.string().optional(),
});
const message = z.object({
  from: user,
  chat: z.object({ id: z.number(), type: z.literal("private") }),
  text: z.string().max(4096).optional(),
  contact: z
    .object({
      phone_number: z.string().max(30),
      user_id: z.number().optional(),
    })
    .optional(),
});
const updateSchema = z.object({
  update_id: z.number().int().nonnegative(),
  message: message.optional().catch(undefined),
  callback_query: z
    .object({
      id: z.string(),
      from: user,
      message: z.object({
        chat: z.object({ id: z.number(), type: z.literal("private") }),
      }),
      data: z.string().max(64),
    })
    .optional()
    .catch(undefined),
});
type Session = { lang: Lang; flow: Flow | null; tracking?: boolean };
const link = (path: string, lang: Lang, params?: Record<string, string>) =>
  new URL(href(path, lang, false, params), liveConfig().APP_URL).href;
const tracking = (order: Order, lang: Lang) =>
  link("/track", lang, { token: order.token });
const adminAllowed = (id: string) =>
  liveConfig().TELEGRAM_ADMIN_IDS.includes(id);
const menu = (lang: Lang) => ({ key: "!menu", label: t(lang, "menu") });

async function administer(
  input: string,
  state: State,
  lang: Lang,
  userId: string,
  db: PoolClient,
): Promise<Reply> {
  if (!adminAllowed(userId))
    return { text: t(lang, "unauthorized"), choices: [menu(lang)] };
  if (input === "/admin" || input === "!admin")
    return {
      text: t(lang, "driver"),
      url: link("/driver", lang),
      choices: [
        { key: "!admin-pending", label: t(lang, "requests") },
        { key: "!admin-parcel", label: t(lang, "parcel") },
        menu(lang),
      ],
    };
  if (input === "!admin-pending" || input === "!admin-parcel") {
    const orders = state.orders
      .filter((order) =>
        input === "!admin-pending"
          ? order.status === "PENDING"
          : order.data.kind === "parcel" &&
            !["DELIVERED", "CANCELLED", "REJECTED"].includes(order.status),
      )
      .slice(0, 12);
    return {
      text: orders.length ? t(lang, "requests") : t(lang, "noOrders"),
      choices: [
        ...orders.map((order) => ({
          key: "!manage:" + order.id,
          label: `${order.id.slice(0, 8).toUpperCase()} · ${cityName(order.data.from, lang)} → ${cityName(order.data.to, lang)}`,
        })),
        menu(lang),
      ],
    };
  }
  const [, id, status] = input.split(":");
  const order = state.orders.find((item) => item.id === id);
  if (!order) return { text: t(lang, "notFound"), choices: [menu(lang)] };
  if (status) {
    const action: Action = { type: "status", id, status: status as Status };
    const updated = change(state, action);
    await saveState(db, updated);
    await queueChanges(db, state, updated, action);
    return {
      text: t(lang, "saved") + " · " + t(lang, status as Status),
      choices: [{ key: "!admin", label: t(lang, "driver") }, menu(lang)],
    };
  }
  const graph = transitions[order.data.kind] as Record<
    string,
    readonly Status[]
  >;
  const possible = graph[order.status].filter(
    (key) =>
      key !== "CONFIRMED" || order.data.kind === "parcel" || !!order.tripId,
  );
  return {
    text: [
      `${order.id.slice(0, 8).toUpperCase()} · ${t(lang, order.status)}`,
      `${order.data.name} · ${order.data.phone}`,
      `${cityName(order.data.from, lang)} → ${cityName(order.data.to, lang)}`,
      money(order.final ?? order.estimate.total, lang),
    ].join("\n"),
    url: link("/driver/requests", lang),
    choices: [
      ...possible.map((key) => ({
        key: `!set:${id}:${key}`,
        label: t(lang, key),
      })),
      { key: "!admin", label: t(lang, "driver") },
      menu(lang),
    ],
  };
}
export async function receiveUpdate(raw: unknown) {
  const update = updateSchema.parse(raw);
  const event = update.message,
    callback = update.callback_query;
  const from = event?.from ?? callback?.from;
  const chat = event?.chat ?? callback?.message.chat;
  if (!from || !chat || chat.id !== from.id) return;
  const id = String(from.id);
  const input = (
    callback?.data ??
    event?.text ??
    (event?.contact?.user_id === from.id ? event?.contact?.phone_number : "") ??
    ""
  ).trim();
  if (!input) return;
  await transaction(async (db) => {
    const inserted = await db.query(
      "INSERT INTO processed_telegram_update(update_id) VALUES($1) ON CONFLICT DO NOTHING RETURNING update_id",
      [update.update_id],
    );
    if (!inserted.rowCount) return;
    const state = await lockedState(db);
    const previous = await db.query<{ data: Session }>(
      "SELECT data FROM telegram_session WHERE user_id=$1",
      [id],
    );
    const session = previous.rows[0]?.data ?? {
      flow: null,
      lang: asLang(from.language_code),
    };
    let { lang } = session;
    let reply: Reply = botMenu(lang);
    let mini = false;
    try {
      if (input.startsWith("/start ") || input.startsWith("!trip:")) {
        const key = input.startsWith("!trip:")
          ? input.slice(6)
          : input.slice(7);
        const tripId = key.replace(/^trip_/, "");
        const trip = state.trips.find(
          (item) =>
            item.id === tripId && isBookable(item) && seats(state, item) > 0,
        );
        const privateToken = /^order_[A-Za-z0-9_-]{43}$/.test(key)
          ? Buffer.from(key.slice(6), "base64url").toString("hex")
          : "";
        const order = privateToken
          ? state.orders.find((item) => item.token === privateToken)
          : null;
        if (trip) {
          session.flow = startFlow("passenger", "order", {
            from: trip.from,
            to: trip.to,
            tripId: trip.id,
          });
          reply = prompt(session.flow, state, lang);
        } else if (order) {
          session.flow = null;
          session.tracking = false;
          if (!order.owner?.startsWith("tg:")) {
            await saveState(db, {
              ...state,
              orders: state.orders.map((item) =>
                item.id === order.id ? { ...item, owner: "tg:" + id } : item,
              ),
            });
          }
          reply = {
            ...botMenu(lang),
            text: t(lang, order.status),
            url: tracking(order, lang),
          };
        } else {
          session.flow = null;
          reply = { ...botMenu(lang), text: t(lang, "notFound") };
        }
      } else if (
        /^\/(start|menu|help)(@\w+)?$/.test(input) ||
        input === "!menu"
      ) {
        session.flow = null;
        session.tracking = false;
      } else if (input === "/admin" || /^!(admin|manage:|set:)/.test(input)) {
        session.flow = null;
        session.tracking = false;
        reply = await administer(input, state, lang, id, db);
      } else if (session.flow) {
        const result = advance(session.flow, input, state, lang);
        session.flow = result.flow;
        reply = result.reply;
        if (reply.action) {
          const updated = change(state, reply.action, {
            owner: "tg:" + id,
            token: opaqueToken,
          });
          await saveState(db, updated);
          await queueChanges(db, state, updated, reply.action);
          const action = reply.action;
          const order =
            "id" in action
              ? updated.orders.find((item) => item.id === action.id)
              : undefined;
          session.flow = null;
          reply = {
            ...botMenu(lang),
            text: t(lang, "sent") + "\n" + t(lang, "pending"),
            url: order ? tracking(order, lang) : undefined,
          };
        }
      } else if (session.tracking) {
        const token = input.includes("token=")
          ? input.split("token=")[1].split("&")[0]
          : input;
        const order = state.orders.find((item) => item.token === token);
        reply = {
          ...botMenu(lang),
          text: order ? t(lang, order.status) : t(lang, "notFound"),
          url: order ? tracking(order, lang) : undefined,
        };
        session.tracking = false;
      } else if (
        ["!parcel", "!passenger", "!qparcel", "!qpassenger"].includes(input)
      ) {
        session.flow = startFlow(
          input.endsWith("parcel") ? "parcel" : "passenger",
          input.startsWith("!q") ? "quote" : "order",
        );
        reply = prompt(session.flow, state, lang);
      } else if (input === "!quote") {
        reply = {
          text: t(lang, "estimate"),
          choices: [
            { key: "!qpassenger", label: t(lang, "passenger") },
            { key: "!qparcel", label: t(lang, "parcel") },
            menu(lang),
          ],
        };
      } else if (input === "!trips") {
        const trips = state.trips
          .filter((trip) => isBookable(trip))
          .sort((a, b) => a.depart.localeCompare(b.depart))
          .slice(0, 8);
        reply = {
          text:
            trips
              .map(
                (trip) =>
                  `${cityName(trip.from, lang)} → ${cityName(trip.to, lang)} · ${date(trip.depart, lang, trip.zone)} · ${money(trip.price, lang)} · ${t(lang, "seats")} ${seats(state, trip)}`,
              )
              .join("\n") || t(lang, "noTrips"),
          choices: [
            ...trips
              .filter((trip) => seats(state, trip) > 0)
              .map((trip) => ({
                key: "!trip:" + trip.id,
                label:
                  cityName(trip.from, lang) + " → " + cityName(trip.to, lang),
              })),
            menu(lang),
          ],
        };
      } else if (input === "!orders") {
        const orders = state.orders
          .filter((order) => order.owner === "tg:" + id)
          .slice(0, 12);
        reply = {
          text:
            orders
              .map(
                (order) =>
                  `${order.id.slice(0, 8).toUpperCase()} · ${t(lang, order.status)}\n${tracking(order, lang)}`,
              )
              .join("\n\n") || t(lang, "noOrders"),
          choices: [menu(lang)],
        };
      } else if (input === "!track") {
        session.tracking = true;
        reply = { text: t(lang, "trackingLink"), choices: [menu(lang)] };
      } else if (input === "!mini") {
        mini = true;
        reply = { text: t(lang, "openTelegram"), url: link("/miniapp", lang) };
      } else if (input === "!contact") {
        reply = {
          text: [t(lang, "support"), state.settings.phone]
            .filter(Boolean)
            .join("\n"),
          url: link("/contacts", lang),
          choices: [menu(lang)],
        };
      } else if (input === "!language") {
        reply = {
          text: t(lang, "language"),
          choices: [
            ...languages.map((language) => ({
              key: "!lang:" + language,
              label: languageNames[language],
            })),
            menu(lang),
          ],
        };
      } else if (input.startsWith("!lang:")) {
        lang = asLang(input.slice(6));
        session.lang = lang;
        reply = botMenu(lang);
      } else if (input === "!subscribe" || input === "!unsubscribe") {
        const routes = [
          ...new Set([
            "UA-IT",
            "IT-UA",
            ...state.trips.map((trip) => routeKey(trip.from, trip.to)),
          ]),
        ];
        reply = {
          text: t(lang, "direction"),
          choices: [
            ...routes.map((route) => ({
              key: `!notify:${input === "!subscribe" ? 1 : 0}:${route}`,
              label: route
                .split("-")
                .map((code) => t(lang, code as Key))
                .join(" → "),
            })),
            menu(lang),
          ],
        };
      } else if (input.startsWith("!notify:")) {
        const [, enabled, route] = input.split(":");
        await setPreference(db, id, route, lang, enabled === "1");
        reply = {
          ...botMenu(lang),
          text: t(lang, enabled === "1" ? "subscribed" : "unsubscribed"),
        };
      }
    } catch (error) {
      if (!(
        error instanceof RuleError ||
        error instanceof z.ZodError ||
        error instanceof HttpError
      ))
        throw error;
      reply = {
        ...(session.flow ? prompt(session.flow, state, lang) : botMenu(lang)),
        text: errorText(lang, error),
      };
    }
    await db.query(
      "INSERT INTO telegram_session(user_id,data) VALUES($1,$2) ON CONFLICT(user_id) DO UPDATE SET data=EXCLUDED.data,updated_at=now()",
      [id, session],
    );
    const keyboard = (reply.choices ?? []).map((choice) => [
      { text: choice.label, callback_data: choice.key },
    ]);
    if (session.flow && reply.text === t(lang, "phone")) {
      await enqueue(db, `update:${update.update_id}:contact`, id, {
        text: t(lang, "phone"),
        reply_markup: {
          keyboard: [[{ text: t(lang, "phone"), request_contact: true }]],
          one_time_keyboard: true,
          resize_keyboard: true,
        },
      });
    }
    const url = reply.url;
    await enqueue(db, `update:${update.update_id}`, id, {
      text: (reply.text + (url && !mini ? "\n" + url : "")).slice(0, 4096),
      reply_markup:
        mini && url
          ? { inline_keyboard: [[{ text: t(lang, "mini"), web_app: { url } }]] }
          : keyboard.length
            ? { inline_keyboard: keyboard }
            : { remove_keyboard: true },
    });
  });
  const result = await Promise.allSettled([
    drain(8),
    callback
      ? telegram("answerCallbackQuery", { callback_query_id: callback.id })
      : Promise.resolve(true),
  ]);
  for (const entry of result)
    if (entry.status === "rejected")
      console.warn("Telegram response delivery requires inspection");
}
