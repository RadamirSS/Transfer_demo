import { Pool, type PoolClient } from "pg";
import { brand, type Lang } from "../lib/config";
import { initialState, reserved, type State } from "../lib/domain";
import { HttpError, liveConfig } from "./security";
let pool: Pool | undefined;
export function database() {
  const env = liveConfig();
  pool ??= new Pool({
    connectionString: env.DATABASE_URL,
    max: 4,
    connectionTimeoutMillis: 5000,
    idleTimeoutMillis: 15000,
  });
  return pool;
}
export async function transaction<T>(work: (db: PoolClient) => Promise<T>) {
  const db = await database().connect();
  try {
    await db.query("BEGIN");
    const value = await work(db);
    await db.query("COMMIT");
    return value;
  } catch (error) {
    await db.query("ROLLBACK");
    throw error;
  } finally {
    db.release();
  }
}
export async function readState() {
  const result = await database().query<{ data: State }>(
    "SELECT data FROM service_state WHERE singleton",
  );
  return result.rows[0]?.data ?? initialState();
}
export async function lockedState(db: PoolClient) {
  await db.query(
    "INSERT INTO service_state(singleton,data) VALUES(true,$1) ON CONFLICT DO NOTHING",
    [initialState()],
  );
  const result = await db.query<{ data: State }>(
    "SELECT data FROM service_state WHERE singleton FOR UPDATE",
  );
  return result.rows[0].data;
}
export async function saveState(db: PoolClient, state: State) {
  await db.query(
    "UPDATE service_state SET data=$1, updated_at=now() WHERE singleton",
    [state],
  );
}
export function viewState(state: State, admin = false): State {
  return admin
    ? state
    : {
        ...state,
        orders: [],
        seatUsage: Object.fromEntries(
          state.trips.map((trip) => [trip.id, reserved(state, trip.id)]),
        ),
      };
}
export async function rateLimit(key: string, limit: number, seconds: number) {
  const result = await database().query<{ hits: number }>(
    `INSERT INTO web_rate_limit(key,hits,expires_at) VALUES($1,1,now()+make_interval(secs=>$2))
    ON CONFLICT(key) DO UPDATE SET hits=CASE WHEN web_rate_limit.expires_at<=now() THEN 1 ELSE web_rate_limit.hits+1 END,
    expires_at=CASE WHEN web_rate_limit.expires_at<=now() THEN EXCLUDED.expires_at ELSE web_rate_limit.expires_at END RETURNING hits`,
    [key, seconds],
  );
  if (result.rows[0].hits > limit) throw new HttpError(429, "tooMany");
}
export async function telegramStarted(
  db: Pick<Pool, "query"> | PoolClient,
  user: string,
) {
  const found = await db.query(
    "SELECT 1 FROM telegram_session WHERE user_id=$1",
    [user],
  );
  return Boolean(found.rowCount);
}
export async function preferences(user: string) {
  const result = await database().query<{ route: string }>(
    "SELECT route FROM notification_preference WHERE user_id=$1 ORDER BY route",
    [user],
  );
  return result.rows.map((row) => row.route);
}
export const directionPattern =
  /^(UA-(IT|DE|PL|FR|AT|CZ|ES)|(IT|DE|PL|FR|AT|CZ|ES)-UA)$/;
export async function setPreference(
  db: Pick<Pool, "query"> | PoolClient,
  user: string,
  route: string,
  lang: Lang,
  enabled: boolean,
) {
  if (!directionPattern.test(route)) throw new HttpError(400, "routeError");
  if (enabled)
    await db.query(
      "INSERT INTO notification_preference(user_id,route,lang) VALUES($1,$2,$3) ON CONFLICT(user_id,route) DO UPDATE SET lang=EXCLUDED.lang",
      [user, route, lang],
    );
  else
    await db.query(
      "DELETE FROM notification_preference WHERE user_id=$1 AND route=$2",
      [user, route],
    );
}
export const timeZone = brand.zone;
