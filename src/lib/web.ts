import { languages, type Lang } from "./config";

export function href(
  path: string,
  lang: Lang,
  demo = false,
  extra?: Record<string, string>,
) {
  const params = new URLSearchParams(extra);
  params.set("lang", lang);
  if (demo) params.set("demo", "1");
  return `${path}?${params}`;
}
export const asLang = (value: unknown): Lang =>
  languages.includes(value as Lang) ? (value as Lang) : "uk";

export function requestLanguage(
  explicit: unknown,
  acceptLanguage: string | null,
): Lang {
  const selected = languages.find((lang) => lang === explicit);
  if (selected) return selected;

  let preferred: Lang = "uk";
  let bestQuality = 0;
  for (const entry of (acceptLanguage ?? "").split(",")) {
    const [range, ...parameters] = entry.trim().toLowerCase().split(";");
    const code = range.split("-")[0];
    if (!code) continue;

    const weight = parameters
      .map((parameter) => parameter.trim())
      .find((parameter) => parameter.startsWith("q="));
    const quality = weight === undefined ? 1 : Number(weight.slice(2));
    if (quality > bestQuality && quality <= 1) {
      preferred = asLang(code);
      bestQuality = quality;
    }
  }
  return preferred;
}

export function dateInput(value: string, zone: string) {
  const parts = new Intl.DateTimeFormat("sv-SE", {
    timeZone: zone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(new Date(value));
  const get = (type: string) => parts.find((part) => part.type === type)?.value;
  return `${get("year")}-${get("month")}-${get("day")}T${get("hour")}:${get("minute")}`;
}
export function utcDate(value: string, zone: string) {
  const target = Date.parse(value + "Z");
  if (!Number.isFinite(target)) throw new Error("invalid");
  let guess = target;
  for (let i = 0; i < 4; i++) {
    const wallTime = Date.parse(
      dateInput(new Date(guess).toISOString(), zone) + "Z",
    );
    if (wallTime === target) return new Date(guess).toISOString();
    guess += target - wallTime;
  }
  throw new Error("invalid");
}

export function botOrderUrl(bot: string, token: string) {
  const bytes =
    token
      .match(/.{2}/g)
      ?.map((pair) => String.fromCharCode(Number.parseInt(pair, 16)))
      .join("") ?? "";
  const compact = btoa(bytes)
    .replaceAll("+", "-")
    .replaceAll("/", "_")
    .replace(/=+$/, "");
  const url = new URL(bot);
  if (url.hostname === "t.me")
    url.searchParams.set("start", "order_" + compact);
  return url.href;
}
