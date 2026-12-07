import { type PoolClient } from "pg";
import { cityName, date, type Lang } from "../lib/config";
import {
  routeKey,
  isBookable,
  type Action,
  type Order,
  type State,
} from "../lib/domain";
import { t } from "../lib/i18n";
import { href, asLang } from "../lib/web";
import { database, telegramStarted } from "./database";
import { liveConfig } from "./security";

type Payload = {
  text: string;
  reply_markup?: {
    inline_keyboard?: {
      text: string;
      callback_data?: string;
      url?: string;
      web_app?: { url: string };
    }[][];
    keyboard?: { text: string; request_contact?: boolean }[][];
    one_time_keyboard?: boolean;
    resize_keyboard?: boolean;
    remove_keyboard?: boolean;
  };
};
export async function telegram(method: string, payload: unknown) {
  const { TELEGRAM_BOT_TOKEN } = liveConfig();
  const response = await fetch(
    `https://api.telegram.org/bot${TELEGRAM_BOT_TOKEN}/${method}`,
    {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(payload),
      signal: AbortSignal.timeout(7000),
    },
  );
  return response.ok;
}
export async function enqueue(
  db: PoolClient,
  id: string,
  chatId: string,
  payload: Payload,
  options: { due?: string; route?: string } = {},
) {
  await db.query(
    "INSERT INTO notification_job(id,chat_id,payload,due_at,route) VALUES($1,$2,$3,coalesce($4,now()),$5) ON CONFLICT DO NOTHING",
    [id, chatId, payload, options.due ?? null, options.route ?? null],
  );
}
const tracking = (order: Order, lang: Lang) =>
  new URL(
    href("/track", lang, false, { token: order.token }),
    liveConfig().APP_URL,
  ).href;
const ownerId = (order: Order) =>
  order.owner?.startsWith("tg:") ? order.owner.slice(3) : null;
export async function queueChanges(
  db: PoolClient,
  before: State,
  after: State,
  action: Action,
) {
  const env = liveConfig();
  if (action.type === "order" && before !== after) {
    const order = after.orders.find((item) => item.id === action.id)!;
    for (const user of env.TELEGRAM_ADMIN_IDS) {
      const session = await db.query<{ data: { lang?: Lang } }>(
        "SELECT data FROM telegram_session WHERE user_id=$1",
        [user],
      );
      const lang = asLang(session.rows[0]?.data.lang);
      const url = new URL(href("/driver/requests", lang), env.APP_URL).href;
      await enqueue(db, `new:${order.id}:${user}`, user, {
        text: `${t(lang, "requests")} · ${t(lang, order.data.kind)} · ${order.id.slice(0, 8).toUpperCase()}\n${url}`,
      });
    }
  }
  for (const order of after.orders) {
    const old = before.orders.find((item) => item.id === order.id);
    const user = ownerId(order);
    if (!old || !user) continue;
    const lang = order.data.lang;
    const statusChanged = order.status !== old.status;
    const trip = after.trips.find((item) => item.id === order.tripId);
    const tripChanged =
      action.type === "trip" &&
      action.id === old.tripId &&
      before.trips.find((item) => item.id === action.id) !== trip;
    if (
      (statusChanged || tripChanged || order.tripId !== old.tripId) &&
      (await telegramStarted(db, user))
    ) {
      const key = statusChanged ? order.status : "tripChanged";
      await enqueue(db, `order:${order.id}:${key}:${Date.now()}`, user, {
        text: `${t(lang, key)} · ${order.id.slice(0, 8).toUpperCase()}\n${tracking(order, lang)}`,
      });
      await db.query(
        "UPDATE notification_job SET state='skipped' WHERE id LIKE $1 AND state='queued'",
        [`reminder:${order.id}:%`],
      );
      if (
        order.status === "CONFIRMED" &&
        order.data.kind === "passenger" &&
        trip &&
        isBookable(trip) &&
        Date.parse(trip.depart) > Date.now() + 3600000
      ) {
        const due = new Date(
          Math.max(Date.now() + 60000, Date.parse(trip.depart) - 24 * 3600000),
        ).toISOString();
        await enqueue(
          db,
          `reminder:${order.id}:${trip.id}:${Date.now()}`,
          user,
          {
            text: `${t(lang, "reminder")} · ${date(trip.depart, lang, trip.zone)}\n${tracking(order, lang)}`,
          },
          { due },
        );
      }
    }
  }
  if (
    action.type === "trip" &&
    !before.trips.some(
      (trip) => trip.id === action.id && trip.status === "SCHEDULED",
    )
  ) {
    const trip = after.trips.find((item) => item.id === action.id)!;
    if (!isBookable(trip)) return;
    const route = routeKey(trip.from, trip.to);
    const entries = await db.query<{ user_id: string; lang: Lang }>(
      "SELECT user_id, lang FROM notification_preference WHERE route=$1",
      [route],
    );
    for (const { user_id, lang } of entries.rows) {
      const url = new URL(href("/trip/" + trip.id, lang), env.APP_URL).href;
      await enqueue(
        db,
        `trip:${trip.id}:${user_id}`,
        user_id,
        {
          text: `${t(lang, "nextTrips")} · ${cityName(trip.from, lang)} → ${cityName(trip.to, lang)} · ${date(trip.depart, lang, trip.zone)}\n${url}`,
        },
        { route },
      );
    }
  }
}

export async function drain(limit = 20) {
  const db = database();
  await db.query(`UPDATE notification_job job SET state='skipped' WHERE job.state='queued' AND job.route IS NOT NULL AND NOT EXISTS
    (SELECT 1 FROM notification_preference pref WHERE pref.user_id=job.chat_id AND pref.route=job.route)`);
  const result = await db.query<{
    id: string;
    chat_id: string;
    payload: Payload;
  }>(
    `WITH next AS (
    SELECT id FROM notification_job WHERE state='queued' AND due_at<=now() ORDER BY due_at,id LIMIT $1 FOR UPDATE SKIP LOCKED)
    UPDATE notification_job j SET state='claimed',claimed_at=now() FROM next WHERE j.id=next.id RETURNING j.id,j.chat_id,j.payload`,
    [limit],
  );
  await Promise.all(
    result.rows.map(async (job) => {
      let sent = false;
      try {
        sent = await telegram("sendMessage", {
          chat_id: job.chat_id,
          ...job.payload,
        });
      } catch {
        /* Transport outcome may be ambiguous. */
      }
      await db.query("UPDATE notification_job SET state=$2 WHERE id=$1", [
        job.id,
        sent ? "sent" : "failed",
      ]);
    }),
  );
  return result.rows.length;
}
