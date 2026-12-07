"use client";
import { useState } from "react";
import Image from "next/image";
import {
  ArrowDown,
  ArrowLeftRight,
  ArrowRight,
  BusFront,
  CalendarDays,
  Calculator,
  ChevronRight,
  Clock3,
  MapPin,
  Package,
  Phone,
  Send,
  ShieldCheck,
  Users,
} from "lucide-react";
import {
  brand,
  cities,
  cityIds,
  cityName,
  countries,
  date,
  languages,
  money,
  type Lang,
} from "../lib/config";
import { isBookable, seats, type Trip } from "../lib/domain";
import { t, testimonials, errorText, type Key } from "../lib/i18n";
import { api, useStore } from "../lib/store";
import { A, Field, Heading, Loader, type ViewProps } from "./ui";
import { OrderFlow } from "./order";

export function TripCard({
  trip,
  lang,
  demo,
  mini = false,
}: {
  trip: Trip;
  lang: Lang;
  demo: boolean;
  mini?: boolean;
}) {
  const { state } = useStore();
  const free = seats(state, trip);
  const open = isBookable(trip) && free > 0;
  return (
    <article className="trip-card" data-testid="trip-card">
      <div className="trip-meta">
        <span>
          <CalendarDays size={16} /> {date(trip.depart, lang, trip.zone)}
        </span>
        <span
          className={"pill " + (open ? "good" : "muted")}
          data-testid="seat-count"
        >
          {open ? (
            <>
              <Users size={14} /> {t(lang, "seats")} {free}
            </>
          ) : (
            t(lang, isBookable(trip) ? "noSeats" : trip.status)
          )}
        </span>
      </div>
      <div className="trip-cities">
        <strong>{cityName(trip.from, lang)}</strong>
        <ArrowRight size={20} />
        <strong>{cityName(trip.to, lang)}</strong>
      </div>
      <p className="stops">
        <MapPin size={15} />{" "}
        {[trip.from, ...trip.stops, trip.to]
          .map((city) => cityName(city, lang))
          .join(" · ")}
      </p>
      <div className="trip-foot">
        <div>
          <strong>{money(trip.price, lang)}</strong>
          <small>{t(lang, "perPerson")}</small>
        </div>
        {open && (
          <A
            to={mini ? "/miniapp/passenger" : "/passenger"}
            lang={lang}
            demo={demo}
            extra={{ trip: trip.id }}
            className="btn quiet"
          >
            {t(lang, "open")} <ChevronRight size={15} />
          </A>
        )}
      </div>
    </article>
  );
}
export function TripList({
  lang,
  demo,
  home = false,
  mini = false,
  selected,
}: {
  lang: Lang;
  demo: boolean;
  home?: boolean;
  mini?: boolean;
  selected?: string;
}) {
  const { state, ready } = useStore();
  const [filter, setFilter] = useState(""),
    [country, setCountry] = useState("");
  const [now] = useState(Date.now);
  const list = state.trips
    .filter((trip) =>
      selected
        ? trip.id === selected
        : (Date.parse(trip.depart) > now || trip.status === "IN_PROGRESS") &&
          (!home || isBookable(trip)) &&
          (!filter ||
            (cities[trip.from][3] === "UA" ? "outbound" : "inbound") ===
              filter) &&
          (!country ||
            cities[trip.from][3] === country ||
            cities[trip.to][3] === country),
    )
    .sort((a, b) => a.depart.localeCompare(b.depart));
  return (
    <>
      {!home && !selected && (
        <div className="filters">
          <Field label={t(lang, "country")}>
            <select
              value={country}
              onChange={(e) => setCountry(e.target.value)}
            >
              <option value="">{t(lang, "all")}</option>
              {countries.slice(1).map((key) => (
                <option key={key} value={key}>
                  {t(lang, key)}
                </option>
              ))}
            </select>
          </Field>
          <Field label={t(lang, "direction")}>
            <select value={filter} onChange={(e) => setFilter(e.target.value)}>
              <option value="">{t(lang, "all")}</option>
              <option value="outbound">{t(lang, "outbound")}</option>
              <option value="inbound">{t(lang, "inbound")}</option>
            </select>
          </Field>
        </div>
      )}
      <Loader lang={lang} />
      {ready &&
        (list.length ? (
          <div className="trips-grid">
            {(home ? list.slice(0, 3) : list).map((trip) => (
              <TripCard
                key={trip.id}
                trip={trip}
                lang={lang}
                demo={demo}
                mini={mini}
              />
            ))}
          </div>
        ) : (
          <p className="empty">{t(lang, "noTrips")}</p>
        ))}
    </>
  );
}
export function Home({ lang, demo }: ViewProps) {
  const { state } = useStore();
  return (
    <>
      <section className="hero">
        <Image
          src={brand.hero}
          fill
          alt=""
          preload
          sizes="100vw"
          className="hero-image"
        />
        <div className="shell hero-body">
          <p className="hero-route">
            <span className="flag ua" /> {t(lang, "UA")}{" "}
            <ArrowLeftRight size={15} /> <span className="flag it" />{" "}
            {t(lang, "IT")}
          </p>
          <h1>
            {state.settings.headline || t(lang, "travel")}
            {!state.settings.headline && (
              <>
                <br />
                <em>{t(lang, "door")}</em>
              </>
            )}
          </h1>
          <p className="hero-copy">{t(lang, "intro")}</p>
          <div className="hero-actions">
            <A to="/passenger" lang={lang} demo={demo} className="btn primary">
              <BusFront size={19} /> {t(lang, "book")}
            </A>
            <A to="/parcel" lang={lang} demo={demo} className="btn outline">
              <Package size={19} /> {t(lang, "send")}
            </A>
          </div>
          <A
            to="/calculator"
            lang={lang}
            demo={demo}
            className="hero-calculator"
          >
            <Calculator size={17} /> {t(lang, "estimate")}{" "}
            <ArrowRight size={16} />
          </A>
        </div>
      </section>
      <div className="benefit-row">
        <div className="shell benefits">
          <div>
            <MapPin />
            {t(lang, "door")}
          </div>
          <div>
            <Users />
            {brand.seats} · {t(lang, "capacity")}
          </div>
          <div>
            <ShieldCheck />
            {t(lang, "track")}
          </div>
        </div>
      </div>
      <section className="shell section" id="trips">
        <div className="section-head">
          <h2>{t(lang, "nextTrips")}</h2>
          <A to="/trips" lang={lang} demo={demo} className="textlink">
            {t(lang, "allTrips")} <ArrowRight size={17} />
          </A>
        </div>
        <TripList lang={lang} demo={demo} home />
      </section>
      <section className="section soft">
        <div className="shell">
          <h2>{t(lang, "services")}</h2>
          <div className="service-grid">
            <article className="service">
              <div className="service-icon">
                <BusFront />
              </div>
              <h3>{t(lang, "passenger")}</h3>
              <p>{t(lang, "rideDetail")}</p>
              <A to="/passenger" lang={lang} demo={demo} className="textlink">
                {t(lang, "book")} <ArrowRight size={16} />
              </A>
            </article>
            <article className="service">
              <div className="service-icon">
                <Package />
              </div>
              <h3>{t(lang, "parcel")}</h3>
              <p>{t(lang, "parcelDetail")}</p>
              <A to="/parcel" lang={lang} demo={demo} className="textlink">
                {t(lang, "send")} <ArrowRight size={16} />
              </A>
            </article>
          </div>
        </div>
      </section>
      <section className="shell section">
        <div className="section-head">
          <h2>{t(lang, "itineraries")}</h2>
          <A to="/trips" lang={lang} demo={demo} className="textlink">
            {t(lang, "trips")} <ArrowRight size={17} />
          </A>
        </div>
        <div className="countries">
          {countries
            .slice(1)
            .filter(
              (country) =>
                state.tariffs.passenger["UA-" + country] !== undefined,
            )
            .map((country) => (
              <span className="pill" key={country}>
                {t(lang, "UA")} ↔ {t(lang, country)}
              </span>
            ))}
        </div>
      </section>
      <section className="shell split section">
        <div className="vehicle-photo">
          <Image
            src="/interior.webp"
            alt={t(lang, "van")}
            fill
            sizes="(max-width: 720px) 100vw, 580px"
          />
        </div>
        <div>
          <h2>{t(lang, "van")}</h2>
          <p>{state.settings.vehicle || t(lang, "vanCopy")}</p>
          <A to="/trips" lang={lang} demo={demo} className="textlink">
            {t(lang, "allTrips")} <ArrowRight size={17} />
          </A>
        </div>
      </section>
      {demo && (
        <section className="section soft">
          <div className="shell">
            <h2>{t(lang, "reviews")}</h2>
            <div className="trips-grid">
              {testimonials.map((row, index) => (
                <figure className="review" key={row[0]}>
                  <span className="stars" aria-label="5/5">
                    ★★★★★
                  </span>
                  <blockquote>{row[languages.indexOf(lang)]}</blockquote>
                  <figcaption>
                    {t(lang, "demo")} {index + 1}
                  </figcaption>
                </figure>
              ))}
            </div>
          </div>
        </section>
      )}
      <section className="shell section narrow">
        <h2>{t(lang, "faq")}</h2>
        {(["faq1", "faq2", "faq3"] as const).map((key) => (
          <details key={key}>
            <summary>
              {t(lang, key)} <ArrowDown size={16} />
            </summary>
            <p>{t(lang, (key + "a") as Key)}</p>
          </details>
        ))}
      </section>
      <section className="section contact-band">
        <div className="shell section-head">
          <div>
            <h2>{t(lang, "support")}</h2>
            <p>{t(lang, "faq2a")}</p>
          </div>
          <A to="/contacts" lang={lang} demo={demo} className="btn primary">
            <Send size={18} />
            {t(lang, "contacts")}
          </A>
        </div>
      </section>
    </>
  );
}
export function Cities({ lang }: { lang: Lang }) {
  return (
    <div className="cities-panel">
      <h2>{t(lang, "supported")}</h2>
      {(["UA", "IT"] as const).map((country) => (
        <p key={country}>
          <strong>{t(lang, country)}</strong> ·{" "}
          {cityIds
            .filter((id) => cities[id][3] === country)
            .map((id) => cityName(id, lang))
            .join(" · ")}
        </p>
      ))}
    </div>
  );
}

export function PublicService(
  props: ViewProps & { kind: "passenger" | "parcel" },
) {
  const { lang, demo, params, kind } = props;
  return (
    <main className="shell section">
      <Heading
        description={t(
          lang,
          kind === "passenger" ? "rideDetail" : "parcelDetail",
        )}
      >
        {t(lang, kind === "passenger" ? "book" : "send")}
      </Heading>
      {params.trip && (
        <TripList
          lang={lang}
          demo={demo}
          selected={params.trip}
          mini={props.path.startsWith("/miniapp")}
        />
      )}
      <OrderFlow {...props} initialKind={kind} mode="order" />
      {kind === "parcel" && (
        <div className="service-note">
          <div>
            <h2>{t(lang, "parcel")}</h2>
            <p>{t(lang, "restrictions")}</p>
            <A to="/track" lang={lang} demo={demo} className="textlink">
              {t(lang, "track")} <ArrowRight size={16} />
            </A>
          </div>
          <div className="vehicle-photo">
            <Image
              src="/parcels.webp"
              alt=""
              fill
              sizes="(max-width: 720px) 100vw, 500px"
            />
          </div>
        </div>
      )}
      {!props.path.startsWith("/miniapp") && (
        <>
          <Cities lang={lang} />
          {kind === "passenger" && !params.trip && (
            <section className="section">
              <h2>{t(lang, "nextTrips")}</h2>
              <TripList lang={lang} demo={demo} home />
            </section>
          )}
        </>
      )}
    </main>
  );
}

export function Contacts({ lang, demo, path }: ViewProps) {
  const { state } = useStore();
  const [channel, setChannel] = useState<Key | null>(null),
    [result, setResult] = useState(""),
    [busy, setBusy] = useState(false);
  const channels = [
    ["telegram", Send],
    ["viber", Phone],
    ["whatsapp", Send],
    ["phone", Phone],
  ] as const;
  return (
    <main className="shell section">
      <Heading>{t(lang, "contacts")}</Heading>
      <div className="contact-grid">
        {channels.map(([key, Icon]) => {
          const link = state.settings[key];
          return link && !demo ? (
            <a
              key={key}
              className="btn quiet"
              href={key === "phone" ? "tel:" + link : link}
            >
              <Icon size={18} />
              {t(lang, key)}
            </a>
          ) : (
            <button
              key={key}
              className="btn quiet"
              onClick={() => setChannel(key)}
            >
              <Icon size={18} />
              {t(lang, key)}
            </button>
          );
        })}
      </div>
      {channel && (
        <div className="feedback" role="status">
          {t(lang, channel)} · {t(lang, demo ? "noContact" : "unavailable")}{" "}
          {channel === "telegram" && demo && (
            <A to="/bot" lang={lang} demo={demo} className="textlink">
              {t(lang, "bot")}
            </A>
          )}
        </div>
      )}
      <form
        className="panel narrow"
        onSubmit={async (e) => {
          e.preventDefault();
          setBusy(true);
          setResult("");
          const form = new FormData(e.currentTarget);
          try {
            const data = {
              name: form.get("name"),
              phone: form.get("phone"),
              message: form.get("message"),
              website: form.get("website"),
              lang,
            };
            if (demo) {
              const entries = JSON.parse(
                localStorage.getItem("transfer-demo-inquiries") ?? "[]",
              );
              localStorage.setItem(
                "transfer-demo-inquiries",
                JSON.stringify([
                  ...entries,
                  { ...data, at: new Date().toISOString() },
                ]),
              );
            } else await api("inquiry", data);
            setResult(t(lang, "sent"));
          } catch (error) {
            setResult(errorText(lang, error));
          } finally {
            setBusy(false);
          }
        }}
      >
        <h2>{t(lang, "contactForm")}</h2>
        <Field label={t(lang, "name")}>
          <input
            name="name"
            required
            minLength={2}
            maxLength={85}
            autoComplete="name"
          />
        </Field>
        <Field label={t(lang, "phone")}>
          <input
            name="phone"
            type="tel"
            required
            minLength={7}
            maxLength={25}
            autoComplete="tel"
          />
        </Field>
        <Field label={t(lang, "message")}>
          <textarea name="message" required minLength={2} maxLength={500} />
        </Field>
        <input
          className="honeypot"
          tabIndex={-1}
          autoComplete="off"
          name="website"
          aria-hidden="true"
        />
        <p className="small">{t(lang, "privacyCopy")}</p>
        <button className="btn dark" disabled={busy}>
          {t(lang, "submit")} <Send size={17} />
        </button>
        {result && (
          <p className="feedback" role="status">
            {result}
          </p>
        )}
      </form>
      <div className="row">
        <Clock3 size={17} />
        <A
          to={path.startsWith("/miniapp") ? "/miniapp/trips" : "/trips"}
          lang={lang}
          demo={demo}
        >
          {t(lang, "nextTrips")}
        </A>
      </div>
    </main>
  );
}
