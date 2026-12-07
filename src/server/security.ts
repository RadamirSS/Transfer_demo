import { createHmac, randomUUID, timingSafeEqual } from "node:crypto";
import { z } from "zod";
import { languages } from "../lib/config";
import { asLang } from "../lib/web";

const envSchema = z.object({
  APP_URL: z
    .url()
    .refine(
      (value) =>
        new URL(value).protocol === "https:" ||
        ["localhost", "127.0.0.1"].includes(new URL(value).hostname),
    )
    .transform((value) => new URL(value).origin),
  DATABASE_URL: z.string().regex(/^postgres(?:ql)?:\/\//),
  TELEGRAM_BOT_TOKEN: z.string().regex(/^\d+:[\w-]{25,}$/),
  TELEGRAM_WEBHOOK_SECRET: z.string().regex(/^[A-Za-z0-9_-]{24,256}$/),
  TELEGRAM_ADMIN_IDS: z
    .string()
    .regex(/^\d+(,\s*\d+)*$/)
    .transform((value) => value.split(",").map((id) => id.trim())),
  SESSION_SECRET: z.string().min(32),
  ADMIN_AUTH_SECRET: z.string().min(32),
  CRON_SECRET: z.string().min(32),
  TELEGRAM_BOT_USERNAME: z.string().regex(/^[a-zA-Z0-9_]{5,32}$/),
  RETENTION_DAYS: z.coerce.number().int().min(7).max(730).default(90),
});
let config: z.infer<typeof envSchema> | undefined;
export function liveConfig() {
  if (process.env.APP_MODE !== "live") throw new HttpError(503, "unavailable");
  if (config) return config;
  const parsed = envSchema.safeParse(process.env);
  if (!parsed.success) throw new HttpError(503, "unavailable");
  config = parsed.data;
  return config;
}
export class HttpError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
  }
}
export function equal(a: string, b: string) {
  const one = Buffer.from(a),
    two = Buffer.from(b);
  return one.length === two.length && timingSafeEqual(one, two);
}
export function verifyInitData(data: string, token: string, now = Date.now()) {
  const params = new URLSearchParams(data);
  const hash = params.get("hash") ?? "";
  if (
    !/^[a-f0-9]{64}$/.test(hash) ||
    new Set(params.keys()).size !== params.size
  )
    throw new HttpError(401, "unauthorized");
  params.delete("hash");
  const message = [...params]
    .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))
    .map(([key, value]) => `${key}=${value}`)
    .join("\n");
  const secret = createHmac("sha256", "WebAppData").update(token).digest();
  const expected = createHmac("sha256", secret).update(message).digest("hex");
  const authDate = Number(params.get("auth_date")) * 1000;
  if (
    !equal(hash, expected) ||
    !Number.isInteger(authDate) ||
    authDate < now - 600000 ||
    authDate > now + 30000
  )
    throw new HttpError(401, "unauthorized");
  try {
    const user = z
      .object({
        id: z.number().int().positive().max(Number.MAX_SAFE_INTEGER),
        language_code: z.string().optional(),
        allows_write_to_pm: z.boolean().optional(),
      })
      .parse(JSON.parse(params.get("user") ?? ""));
    return {
      id: String(user.id),
      lang: asLang(user.language_code),
      writeAccess: user.allows_write_to_pm === true,
    };
  } catch {
    throw new HttpError(401, "unauthorized");
  }
}
const sessionSchema = z.object({
  id: z.string(),
  role: z.enum(["admin", "customer", "web"]),
  lang: z.enum(languages).optional(),
  expires: z.number(),
});
export type Session = z.infer<typeof sessionSchema>;
const signature = (body: string, secret: string) =>
  createHmac("sha256", secret).update(body).digest("base64url");
export function makeSession(
  data: Omit<Session, "expires">,
  secret: string,
  now = Date.now(),
) {
  const expires = now + (data.role === "admin" ? 8 * 3600000 : 7 * 86400000);
  const body = Buffer.from(JSON.stringify({ ...data, expires })).toString(
    "base64url",
  );
  return `${body}.${signature(body, secret)}`;
}
export function readSession(
  token: string | undefined,
  secret: string,
  now = Date.now(),
): Session | null {
  if (!token || token.length > 600) return null;
  try {
    const [body, mac, ...rest] = token.split(".");
    if (!mac || rest.length || !equal(mac, signature(body, secret)))
      return null;
    const value = sessionSchema.parse(
      JSON.parse(Buffer.from(body, "base64url").toString("utf8")),
    );
    return value.expires > now ? value : null;
  } catch {
    return null;
  }
}
export const opaqueToken = () =>
  randomUUID().replaceAll("-", "") + randomUUID().replaceAll("-", "");
