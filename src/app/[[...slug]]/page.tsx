import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { headers } from "next/headers";
import { Application } from "../../components/application";
import { brand } from "../../lib/config";
import { t, type Key } from "../../lib/i18n";
import { offerCopy } from "../../lib/offer";
import { requestLanguage, href } from "../../lib/web";

type Props = {
  params: Promise<{ slug?: string[] }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};
const routes: Record<string, Key> = {
  "/": "home",
  "/trips": "trips",
  "/passenger": "book",
  "/parcel": "send",
  "/calculator": "calculator",
  "/track": "track",
  "/contacts": "contacts",
  "/privacy": "privacy",
  "/demo": "center",
  "/bot": "bot",
  "/driver": "driver",
  "/driver/requests": "requests",
  "/driver/trips": "trips",
  "/driver/parcels": "parcel",
  "/driver/prices": "tariffs",
  "/driver/settings": "settings",
  "/miniapp": "mini",
  "/miniapp/trips": "trips",
  "/miniapp/passenger": "book",
  "/miniapp/parcel": "send",
  "/miniapp/calculator": "calculator",
  "/miniapp/track": "track",
  "/miniapp/orders": "orders",
  "/miniapp/profile": "profile",
  "/miniapp/contacts": "contacts",
};
export async function generateMetadata({
  params,
  searchParams,
}: Props): Promise<Metadata> {
  const path = "/" + ((await params).slug ?? []).join("/");
  const query = await searchParams;
  const lang = requestLanguage(
    query.lang,
    (await headers()).get("accept-language"),
  );
  const index =
    process.env.APP_MODE === "live" &&
    process.env.ALLOW_INDEXING === "1" &&
    !query.demo &&
    !/^\/(driver|track|miniapp|demo|bot)/.test(path);
  const offer = path === "/demo";
  const title = offer
    ? `${offerCopy[lang].title} · ONIX`
    : `${t(lang, routes[path] ?? "trip")} · ${brand.name}`;
  const description = offer ? offerCopy[lang].lead : t(lang, "intro");
  return {
    title,
    description,
    robots: { index, follow: index },
    alternates: {
      canonical: process.env.APP_URL
        ? new URL(href(path, lang), process.env.APP_URL).href
        : undefined,
    },
    openGraph: {
      title,
      description,
      images: process.env.APP_URL
        ? [new URL(brand.hero, process.env.APP_URL).href]
        : undefined,
    },
  };
}
export default async function Page({ params, searchParams }: Props) {
  const path = "/" + ((await params).slug ?? []).join("/");
  if (!(path in routes) && !/^\/trip\/[\da-f-]{36}$/i.test(path)) notFound();
  const raw = await searchParams;
  const query = Object.fromEntries(
    Object.entries(raw).filter(
      (entry): entry is [string, string] => typeof entry[1] === "string",
    ),
  );
  const demo =
    process.env.APP_MODE !== "live" ||
    query.demo === "1" ||
    path === "/demo" ||
    path === "/bot";
  const lang = requestLanguage(
    query.lang,
    (await headers()).get("accept-language"),
  );
  return (
    <div lang={lang}>
      <Application path={path} params={query} demo={demo} lang={lang} />
    </div>
  );
}
