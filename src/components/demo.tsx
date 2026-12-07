"use client";
import { useEffect, useState } from "react";
import {
  ArrowRight,
  ArrowUpRight,
  BusFront,
  Calculator,
  Clock3,
  Home,
  Package,
  Send,
  User,
  ClipboardList,
  RotateCcw,
  Check,
} from "lucide-react";
import {
  brand,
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
import { isBookable, publicOrder } from "../lib/domain";
import { errorText, t, type Key } from "../lib/i18n";
import { api, useStore } from "../lib/store";
import {
  A,
  demoCards,
  Field,
  Heading,
  Loader,
  TopBack,
  type ViewProps,
} from "./ui";
import { href } from "../lib/web";
import { TripList } from "./public";

export function DemoCenter({ lang }: ViewProps) {
  const { reset } = useStore();
  const [resetDone, setResetDone] = useState(false);
  const scenarios = [
    ["book", "/passenger", {}],
    ["send", "/bot", { mode: "parcel" }],
    ["estimate", "/calculator", {}],
    ["accept", "/driver/requests", { status: "PENDING" }],
    ["newTrip", "/driver/trips", { new: "1" }],
    ["update", "/driver/parcels", {}],
    ["advertisement", "/driver/trips", {}],
  ] as const;
  return (
    <main className="shell section">
      <Heading description={t(lang, "centerIntro")}>
        {t(lang, "center")}
      </Heading>
      <div className="demo-grid">
        {demoCards.map(([path, label, Icon]) => (
          <A to={path} lang={lang} demo key={path} className="panel demo-card">
            <span className="service-icon">
              <Icon />
            </span>
            <strong>{t(lang, label)}</strong>
            <ArrowUpRight size={20} />
          </A>
        ))}
      </div>
      <section className="panel scenarios">
        <h2>{t(lang, "scenarios")}</h2>
        {scenarios.map(([key, path, extra]) => (
          <A
            to={path}
            lang={lang}
            demo
            extra={extra}
            className="scenario"
            key={key}
          >
            {t(lang, key)} <ArrowRight size={18} />
          </A>
        ))}
      </section>
      <button
        className="btn quiet"
        onClick={() => {
          reset();
          localStorage.removeItem("transfer-demo-inquiries");
          sessionStorage.removeItem("transfer-bot-chat");
          setResetDone(true);
        }}
      >
        <RotateCcw size={17} />
        {t(lang, "reset")}
      </button>
      {resetDone && (
        <span className="pill good" role="status">
          <Check size={15} />
          {t(lang, "saved")}
        </span>
      )}
    </main>
  );
}

type TrackingData = ReturnType<typeof publicOrder>;
export function Tracking({ lang, demo, params, path }: ViewProps) {
  const { state, ready } = useStore();
  const [remote, setRemote] = useState<TrackingData | null>(null),
    [error, setError] = useState(""),
    [entered, setEntered] = useState("");
  const token = params.token ?? "";
  useEffect(() => {
    if (demo || !token) return;
    const controller = new AbortController();
    async function refresh() {
      try {
        const response = await fetch(
          "/api/track?" + new URLSearchParams({ token }),
          { cache: "no-store", signal: controller.signal },
        );
        if (!response.ok) throw new Error("notFound");
        setRemote(await response.json());
        setError("");
      } catch (err) {
        if (!controller.signal.aborted) setError(errorText(lang, err));
      }
    }
    void refresh();
    const timer = setInterval(refresh, 20000);
    return () => {
      clearInterval(timer);
      controller.abort();
    };
  }, [token, demo, lang]);
  const local = demo
    ? state.orders.find((order) => order.token === token)
    : undefined;
  const order = local ? publicOrder(local) : remote;
  const [posted, setPosted] = useState(false);
  const mini = path.startsWith("/miniapp");
  return (
    <main className="shell section narrow">
      <Heading>{t(lang, "track")}</Heading>
      {!token && (
        <form
          className="panel editor"
          onSubmit={(event) => {
            event.preventDefault();
            let value = entered.trim();
            try {
              value = new URL(value).searchParams.get("token") ?? "";
            } catch {
              /* Raw token */
            }
            if (!value) {
              setPosted(true);
              return;
            }
            window.location.assign(href(path, lang, demo, { token: value }));
          }}
        >
          <Field label={t(lang, "trackingLink")}>
            <input
              value={entered}
              onChange={(event) => setEntered(event.target.value)}
              required
            />
          </Field>
          <button className="btn dark">{t(lang, "track")}</button>
          {posted && <p role="alert">{t(lang, "notFound")}</p>}
        </form>
      )}
      {token && !order && (
        <p
          className={error || (ready && demo) ? "feedback error" : "loading"}
          role="status"
        >
          {error || (ready && demo ? t(lang, "notFound") : t(lang, "loading"))}
        </p>
      )}
      {order && (
        <article className="panel tracking">
          <div className="section-head">
            <div>
              <p>
                {t(lang, "reference")} · {order.reference}
              </p>
              <h2>
                {cityName(order.from, lang)} → {cityName(order.to, lang)}
              </h2>
            </div>
            <span className="pill good" data-testid="tracking-status">
              {t(lang, order.status)}
            </span>
          </div>
          {order.final !== null && (
            <p>
              {t(lang, "final")} · {money(order.final, lang)}
            </p>
          )}
          {order.eta && (
            <p>
              {t(lang, "eta")} · {order.eta}
            </p>
          )}
          <h3>{t(lang, "history")}</h3>
          <ol className="timeline">
            {[...order.history].reverse().map((entry, index) => (
              <li key={index}>
                <span className="timeline-dot" />
                <strong>{t(lang, entry.status)}</strong>
                <time dateTime={entry.at}>{date(entry.at, lang)}</time>
              </li>
            ))}
          </ol>
          <A
            to={mini ? "/miniapp/contacts" : "/contacts"}
            lang={lang}
            demo={demo}
            className="btn quiet"
          >
            {t(lang, "support")}
          </A>
        </article>
      )}
    </main>
  );
}

type Message = { mine: boolean; text: string; url?: string };
type Chat = {
  messages: Message[];
  flow: Flow | null;
  reply: Reply;
  tracking: boolean;
};
const starter = (lang: Lang, mode?: string): Chat => ({
  messages: [{ mine: false, text: t(lang, "hello") }],
  flow: mode === "parcel" || mode === "passenger" ? startFlow(mode) : null,
  reply: botMenu(lang),
  tracking: false,
});
export function BotPreview(props: ViewProps) {
  const store = useStore();
  if (!store.ready)
    return (
      <main className="shell section narrow">
        <Loader lang={props.lang} />
      </main>
    );
  return <BotChat {...props} />;
}
function BotChat({ lang, demo, params }: ViewProps) {
  const { state, apply, subscription, subscriptions, orders } = useStore();
  const [chat, setChat] = useState<Chat>(() => {
    if (params.mode) {
      const next = starter(lang, params.mode);
      if (next.flow) {
        next.reply = prompt(next.flow, state, lang);
        next.messages.push({ mine: false, text: next.reply.text });
      }
      return next;
    }
    try {
      const raw = sessionStorage.getItem("transfer-bot-chat");
      if (raw) {
        const old = JSON.parse(raw);
        if (old.lang === lang) return old.chat;
      }
    } catch {
      /* Initial render */
    }
    return starter(lang);
  });
  const [input, setInput] = useState(""),
    [busy, setBusy] = useState(false);
  function persist(next: Chat) {
    setChat(next);
    sessionStorage.setItem(
      "transfer-bot-chat",
      JSON.stringify({ chat: next, lang }),
    );
  }
  async function respond(key: string, label = key) {
    if (busy) return;
    setBusy(true);
    let { flow, tracking } = chat;
    let reply: Reply = botMenu(lang);
    const menu = { key: "!menu", label: t(lang, "menu") };
    try {
      if (["!menu", "/start", "/help", "/menu"].includes(key)) {
        flow = null;
        tracking = false;
      } else if (flow) {
        const result = advance(flow, key, state, lang);
        flow = result.flow;
        reply = result.reply;
        if (reply.action) {
          const order = await apply(reply.action);
          if (!order) throw new Error("unavailable");
          reply = {
            ...botMenu(lang),
            text: t(lang, "sent") + "\n" + t(lang, "pending"),
            url: href("/track", lang, demo, { token: order.token }),
          };
          flow = null;
        }
      } else if (tracking) {
        const token = key.includes("token=")
          ? key.split("token=")[1].split("&")[0]
          : key;
        const order = state.orders.find((o) => o.token === token);
        reply = {
          ...botMenu(lang),
          text: order ? t(lang, order.status) : t(lang, "notFound"),
          url: order ? href("/track", lang, demo, { token }) : undefined,
        };
        tracking = false;
      } else if (
        ["!parcel", "!passenger", "!qparcel", "!qpassenger"].includes(key)
      ) {
        flow = startFlow(
          key.endsWith("parcel") ? "parcel" : "passenger",
          key.startsWith("!q") ? "quote" : "order",
        );
        reply = prompt(flow, state, lang);
      } else if (key === "!quote") {
        reply = {
          text: t(lang, "estimate"),
          choices: [
            { key: "!qpassenger", label: t(lang, "passenger") },
            { key: "!qparcel", label: t(lang, "parcel") },
            menu,
          ],
        };
      } else if (key === "!trips") {
        reply = {
          text:
            state.trips
              .filter((trip) => isBookable(trip))
              .slice(0, 6)
              .map(
                (trip) =>
                  `${cityName(trip.from, lang)} → ${cityName(trip.to, lang)} · ${date(trip.depart, lang, trip.zone)}`,
              )
              .join("\n") || t(lang, "noTrips"),
          url: href("/trips", lang, demo),
          choices: [menu],
        };
      } else if (key === "!orders") {
        reply = {
          text:
            orders
              .map((order) => `${order.reference} · ${t(lang, order.status)}`)
              .join("\n") || t(lang, "noOrders"),
          url: href("/miniapp/orders", lang, demo),
          choices: [menu],
        };
      } else if (key === "!track") {
        tracking = true;
        reply = { text: t(lang, "trackingLink"), choices: [menu] };
      } else if (key === "!mini" || key === "!contact") {
        reply = {
          text: t(lang, key === "!mini" ? "mini" : "support"),
          url: href(key === "!mini" ? "/miniapp" : "/contacts", lang, demo),
          choices: [menu],
        };
      } else if (key === "!language") {
        reply = {
          text: t(lang, "language"),
          choices: [
            ...languages.map((language) => ({
              key: "!lang:" + language,
              label: languageNames[language],
            })),
            menu,
          ],
        };
      } else if (key.startsWith("!lang:")) {
        sessionStorage.removeItem("transfer-bot-chat");
        window.location.assign(href("/bot", key.split(":")[1] as Lang, demo));
        return;
      } else if (key === "!subscribe" || key === "!unsubscribe") {
        reply = {
          text: t(lang, "direction"),
          choices: [
            ...["UA-IT", "IT-UA"].map((route) => ({
              key: `!notify:${key === "!subscribe" ? 1 : 0}:${route}`,
              label:
                route
                  .split("-")
                  .map((code) => t(lang, code as Key))
                  .join(" → ") + (subscriptions.includes(route) ? " ✓" : ""),
            })),
            menu,
          ],
        };
      } else if (key.startsWith("!notify:")) {
        const [, enabled, route] = key.split(":");
        await subscription(route, enabled === "1");
        reply = {
          ...botMenu(lang),
          text: t(lang, enabled === "1" ? "subscribed" : "unsubscribed"),
        };
      }
    } catch (error) {
      reply = {
        ...(flow ? prompt(flow, state, lang) : botMenu(lang)),
        text: errorText(lang, error),
      };
    } finally {
      setBusy(false);
    }
    persist({
      flow,
      tracking,
      reply,
      messages: [
        ...chat.messages.slice(-120),
        { mine: true, text: label },
        { mine: false, text: reply.text, url: reply.url },
      ],
    });
    setInput("");
  }
  useEffect(() => {
    const box = document.querySelector(".chat-messages");
    if (box) box.scrollTop = box.scrollHeight;
  }, [chat.messages.length]);
  return (
    <main className="shell section narrow">
      <Heading description={t(lang, "simulator")}>{t(lang, "bot")}</Heading>
      <section className="chat">
        <div className="chat-head">
          <span className="service-icon">
            <Send size={20} />
          </span>
          <strong>{brand.name}</strong>
          <span className="pill">{t(lang, "demo")}</span>
        </div>
        <div className="chat-messages" role="log" aria-live="polite">
          {chat.messages.map((msg, index) => (
            <div className={"bubble " + (msg.mine ? "mine" : "")} key={index}>
              {msg.text}
              {msg.url && (
                <a href={msg.url}>
                  {t(lang, msg.url.includes("track") ? "track" : "open")}{" "}
                  <ArrowRight size={16} />
                </a>
              )}
            </div>
          ))}
        </div>
        <div className="chat-keys">
          {chat.reply.choices?.map((choice) => (
            <button
              type="button"
              className="btn quiet"
              disabled={busy}
              key={choice.key}
              onClick={() => void respond(choice.key, choice.label)}
            >
              {choice.label}
            </button>
          ))}
        </div>
        <form
          className="chat-input"
          onSubmit={(event) => {
            event.preventDefault();
            if (input.trim()) void respond(input.trim());
          }}
        >
          <input
            aria-label={t(lang, "message")}
            value={input}
            onChange={(event) => setInput(event.target.value)}
            placeholder={t(lang, "message")}
            maxLength={500}
          />
          <button
            type="submit"
            className="btn dark"
            aria-label={t(lang, "submit")}
            disabled={busy}
          >
            <Send size={18} />
          </button>
        </form>
      </section>
    </main>
  );
}

const miniNav = [
  ["/miniapp", "home", Home],
  ["/miniapp/trips", "trips", BusFront],
  ["/miniapp/calculator", "calculator", Calculator],
  ["/miniapp/orders", "orders", ClipboardList],
  ["/miniapp/profile", "profile", User],
] as const;
export function MiniShell({
  children,
  ...props
}: ViewProps & { children: React.ReactNode }) {
  const { lang, demo, path } = props;
  return (
    <div className="mini">
      <TopBack path={path} />
      <header className="mini-head">
        <span className="logo">
          <BusFront size={21} />
        </span>
        <strong>{brand.name}</strong>
        {demo && <span className="pill">{t(lang, "mini")}</span>}
      </header>
      {children}
      <nav className="mini-nav">
        {miniNav.map(([url, label, Icon]) => (
          <A
            to={url}
            lang={lang}
            demo={demo}
            key={url}
            className={path === url ? "active" : ""}
          >
            <Icon size={20} />
            <span>{t(lang, label)}</span>
          </A>
        ))}
      </nav>
    </div>
  );
}
export function MiniHome({ lang, demo }: ViewProps) {
  return (
    <main className="shell section">
      <Heading description={demo ? t(lang, "demoNotice") : undefined}>
        {t(lang, "travel")}
      </Heading>
      <div className="service-grid">
        <A to="/miniapp/passenger" lang={lang} demo={demo} className="btn dark">
          <BusFront />
          {t(lang, "book")}
        </A>
        <A to="/miniapp/parcel" lang={lang} demo={demo} className="btn quiet">
          <Package />
          {t(lang, "send")}
        </A>
      </div>
      <section className="section">
        <h2>{t(lang, "nextTrips")}</h2>
        <TripList lang={lang} demo={demo} mini home />
      </section>
    </main>
  );
}
export function MiniOrders({ lang, demo }: ViewProps) {
  const { orders, customer, state, ready } = useStore();
  const [links, setLinks] = useState<Record<string, string>>({});
  useEffect(() => {
    if (!demo && customer)
      void api<{ id: string; token: string }[]>("my-orders")
        .then((entries) =>
          setLinks(
            Object.fromEntries(entries.map((order) => [order.id, order.token])),
          ),
        )
        .catch(() => undefined);
  }, [customer, demo, orders.length]);
  return (
    <main className="shell section">
      <Heading>{t(lang, "orders")}</Heading>
      <Loader lang={lang} />
      {ready && !customer ? (
        <p>{t(lang, "openTelegram")}</p>
      ) : ready && !orders.length ? (
        <p className="empty">{t(lang, "noOrders")}</p>
      ) : null}
      {orders.map((order) => {
        const token = demo
          ? state.orders.find((o) => o.id === order.id)?.token
          : links[order.id];
        return (
          <div className="panel mini-order" key={order.id}>
            <div>
              <strong>
                {cityName(order.from, lang)} → {cityName(order.to, lang)}
              </strong>
              <p>
                {order.reference} · {t(lang, order.status)}
              </p>
            </div>
            {token && (
              <A
                to="/miniapp/track"
                lang={lang}
                demo={demo}
                extra={{ token }}
                className="btn quiet"
              >
                {t(lang, "track")}
              </A>
            )}
          </div>
        );
      })}
      <A to="/miniapp/track" lang={lang} demo={demo} className="textlink">
        {t(lang, "trackingLink")} <ArrowRight size={16} />
      </A>
    </main>
  );
}
export function MiniProfile({ lang, demo }: ViewProps) {
  const { customer, subscription, subscriptions } = useStore();
  const [feedback, setFeedback] = useState("");
  return (
    <main className="shell section">
      <Heading>{t(lang, "profile")}</Heading>
      <div className="panel">
        <h2>{t(lang, "language")}</h2>
        <div className="row">
          {languages.map((code) => (
            <A
              className={"btn " + (code === lang ? "dark" : "quiet")}
              to="/miniapp/profile"
              key={code}
              lang={code}
              demo={demo}
            >
              {languageNames[code]}
            </A>
          ))}
        </div>
      </div>
      <div className="panel">
        <h2>{t(lang, "subscribe")}</h2>
        {!customer && <p>{t(lang, "openTelegram")}</p>}
        {["UA-IT", "IT-UA"].map((route) => (
          <div className="row" key={route}>
            <Clock3 size={16} />
            <span>
              {route
                .split("-")
                .map((code) => t(lang, code as Key))
                .join(" → ")}
            </span>
            <button
              className="btn quiet"
              disabled={!customer}
              onClick={async () => {
                try {
                  const enabled = !subscriptions.includes(route);
                  await subscription(route, enabled);
                  setFeedback(t(lang, enabled ? "subscribed" : "unsubscribed"));
                } catch (error) {
                  setFeedback(errorText(lang, error));
                }
              }}
            >
              {t(
                lang,
                subscriptions.includes(route) ? "unsubscribe" : "subscribe",
              )}
            </button>
          </div>
        ))}
        {feedback && <p role="status">{feedback}</p>}
      </div>
      <A to="/miniapp/contacts" lang={lang} demo={demo} className="btn quiet">
        {t(lang, "support")}
      </A>
    </main>
  );
}
