"use client";
import { useState, type FormEvent, type ReactNode } from "react";
import {
  BadgeEuro,
  BusFront,
  ClipboardList,
  LayoutDashboard,
  Package,
  Settings,
} from "lucide-react";
import QRCode from "qrcode";
import Image from "next/image";
import {
  cityIds,
  cityName,
  date,
  money,
  type City,
  type Lang,
} from "../lib/config";
import {
  fits,
  isBookable,
  seats,
  transitions,
  type Order,
  type Status,
  type Tariffs,
  type Trip,
} from "../lib/domain";
import { t, errorText, type Key } from "../lib/i18n";
import { api, useStore } from "../lib/store";
import { dateInput, href, utcDate } from "../lib/web";
import { A, Field, Heading, Loader, OfferReturn, type ViewProps } from "./ui";

type Page =
  "dashboard" | "requests" | "parcels" | "trips" | "prices" | "settings";
const pages = [
  ["dashboard", "dashboard", LayoutDashboard],
  ["requests", "requests", ClipboardList],
  ["parcels", "parcel", Package],
  ["trips", "trips", BusFront],
  ["prices", "tariffs", BadgeEuro],
  ["settings", "settings", Settings],
] as const;
const driverPath = (page: Page) =>
  page === "dashboard" ? "/driver" : "/driver/" + page;
function Submit({
  lang,
  run,
  children,
  label = "save",
}: {
  lang: Lang;
  run: (data: FormData) => Promise<unknown>;
  children: ReactNode;
  label?: Key;
}) {
  const [message, setMessage] = useState(""),
    [error, setError] = useState(false),
    [busy, setBusy] = useState(false);
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setMessage("");
    try {
      await run(new FormData(event.currentTarget));
      setMessage(t(lang, "saved"));
      setError(false);
    } catch (err) {
      setMessage(errorText(lang, err));
      setError(true);
    } finally {
      setBusy(false);
    }
  }
  return (
    <form className="editor" onSubmit={submit}>
      {children}
      <button className="btn dark" disabled={busy}>
        {t(lang, busy ? "loading" : label)}
      </button>
      {message && (
        <p
          role={error ? "alert" : "status"}
          className={"feedback " + (error ? "error" : "")}
        >
          {message}
        </p>
      )}
    </form>
  );
}
export function Driver(props: ViewProps & { page: Page }) {
  const { lang, demo } = props;
  const { state, ready, authorized, reload, notices } = useStore();
  const [filter, setFilter] = useState(props.params.status ?? ""),
    [kind, setKind] = useState(""),
    [chosen, setChosen] = useState(""),
    [edit, setEdit] = useState<Trip | null | undefined>(
      props.params.new === "1" ? null : undefined,
    ),
    [duplicate, setDuplicate] = useState(false),
    [ad, setAd] = useState<Trip | null>(null),
    [manifest, setManifest] = useState<Trip | null>(null);
  const page = props.page;
  if (!ready)
    return (
      <main className="shell section">
        <Loader lang={lang} />
      </main>
    );
  if (!authorized)
    return (
      <main className="shell section narrow">
        <Heading>{t(lang, "driver")}</Heading>
        <div className="panel">
          <Submit
            lang={lang}
            label="login"
            run={async (data) => {
              await api("admin-auth", { password: data.get("password") });
              await reload();
            }}
          >
            <Field label={t(lang, "password")}>
              <input
                name="password"
                type="password"
                required
                autoComplete="current-password"
              />
            </Field>
          </Submit>
        </div>
      </main>
    );
  const orders = state.orders.filter(
    (order) =>
      (page !== "parcels" || order.data.kind === "parcel") &&
      (!filter || order.status === filter) &&
      (!kind || order.data.kind === kind),
  );
  const stats: [Key, number][] = [
    ["PENDING", state.orders.filter((o) => o.status === "PENDING").length],
    [
      "CONFIRMED",
      state.orders.reduce(
        (n, o) =>
          n +
          (o.data.kind === "passenger" && o.status === "CONFIRMED"
            ? o.data.count
            : 0),
        0,
      ),
    ],
    ["nextTrips", state.trips.filter((trip) => isBookable(trip)).length],
    [
      "seats",
      state.trips
        .filter((trip) => isBookable(trip))
        .reduce((n, trip) => n + seats(state, trip), 0),
    ],
    [
      "parcel",
      state.orders.filter(
        (o) =>
          o.data.kind === "parcel" &&
          ["CONFIRMED", "RECEIVED", "IN_TRANSIT", "ARRIVED"].includes(o.status),
      ).length,
    ],
    ["DELIVERED", state.orders.filter((o) => o.status === "DELIVERED").length],
  ];
  return (
    <main className="shell section driver">
      <div className="section-head">
        <Heading description={demo ? t(lang, "demoNotice") : undefined}>
          {t(lang, "driver")}
        </Heading>
        {!demo && (
          <button
            className="btn quiet"
            onClick={() => void api("logout", {}).then(reload)}
          >
            {t(lang, "logout")}
          </button>
        )}
      </div>
      <nav className="driver-nav">
        {pages.map(([id, label, Icon]) => (
          <A
            to={driverPath(id)}
            className={page === id ? "active" : ""}
            key={id}
            lang={lang}
            demo={demo}
          >
            <Icon size={18} />
            {t(lang, label)}
          </A>
        ))}
      </nav>
      {page === "dashboard" && (
        <>
          <div className="stats">
            {stats.map(([label, value]) => (
              <div className="panel" key={label}>
                <strong>{value}</strong>
                <span>{t(lang, label)}</span>
              </div>
            ))}
          </div>
          <div className="row">
            <A
              to="/driver/requests"
              lang={lang}
              demo={demo}
              extra={{ status: "PENDING" }}
              className="btn dark"
            >
              {t(lang, "requests")}
            </A>
            <A
              to="/driver/trips"
              lang={lang}
              demo={demo}
              extra={{ new: "1" }}
              className="btn quiet"
            >
              {t(lang, "newTrip")}
            </A>
          </div>
          <section className="panel">
            <h2>{t(lang, "notification")}</h2>
            {notices.length || state.orders.length ? (
              <ul className="activity">
                {(notices.length
                  ? notices
                  : state.orders.slice(0, 5).map((o) => o.status + ":" + o.id)
                )
                  .slice(0, 6)
                  .map((notice, index) => {
                    const [key, id] = notice.split(":");
                    return (
                      <li key={index}>
                        <span className="pill">{t(lang, key as Key)}</span>{" "}
                        {id.slice(0, 8).toUpperCase()}
                      </li>
                    );
                  })}
              </ul>
            ) : (
              <p>{t(lang, "noOrders")}</p>
            )}
          </section>
        </>
      )}
      {(page === "requests" || page === "parcels") && (
        <>
          <div className="filters">
            <Field label={t(lang, "status")}>
              <select
                value={filter}
                onChange={(event) => setFilter(event.target.value)}
              >
                <option value="">{t(lang, "all")}</option>
                {Object.keys({
                  ...transitions.passenger,
                  ...transitions.parcel,
                }).map((key) => (
                  <option key={key} value={key}>
                    {t(lang, key as Status)}
                  </option>
                ))}
              </select>
            </Field>
            {page === "requests" && (
              <Field label={t(lang, "requests")}>
                <select value={kind} onChange={(e) => setKind(e.target.value)}>
                  <option value="">{t(lang, "all")}</option>
                  <option value="passenger">{t(lang, "passenger")}</option>
                  <option value="parcel">{t(lang, "parcel")}</option>
                </select>
              </Field>
            )}
          </div>
          {orders.map((order) => (
            <article className="panel request" key={order.id}>
              <button
                className="request-head"
                onClick={() => setChosen(chosen === order.id ? "" : order.id)}
                aria-expanded={chosen === order.id}
              >
                <div>
                  <strong>
                    {order.data.name} · {cityName(order.data.from, lang)} →{" "}
                    {cityName(order.data.to, lang)}
                  </strong>
                  <small>
                    {order.id.slice(0, 8).toUpperCase()} ·{" "}
                    {t(lang, order.data.kind)} ·{" "}
                    {money(order.final ?? order.estimate.total, lang)}
                    {order.data.source && ` · ${order.data.source}`}
                  </small>
                </div>
                <span
                  className={
                    "pill " + (order.status === "PENDING" ? "" : "good")
                  }
                >
                  {t(lang, order.status)}
                </span>
              </button>
              {chosen === order.id && (
                <OrderEditor
                  key={order.id + ":" + order.status}
                  order={order}
                  lang={lang}
                  demo={demo}
                />
              )}
            </article>
          ))}
          {!orders.length && <p className="empty">{t(lang, "noOrders")}</p>}
        </>
      )}
      {page === "trips" && (
        <>
          <div className="row">
            <button
              className="btn dark"
              onClick={() => {
                setDuplicate(false);
                setEdit(null);
              }}
            >
              {t(lang, "newTrip")}
            </button>
          </div>
          {edit !== undefined && (
            <TripEditor
              key={(edit?.id ?? "new") + ":" + duplicate}
              trip={edit ?? null}
              duplicate={duplicate}
              lang={lang}
              close={() => setEdit(undefined)}
            />
          )}
          {state.trips
            .slice()
            .sort((a, b) => a.depart.localeCompare(b.depart))
            .map((trip) => (
              <article className="panel request" key={trip.id}>
                <div className="section-head">
                  <div>
                    <h3>
                      {cityName(trip.from, lang)} → {cityName(trip.to, lang)}
                    </h3>
                    <p>
                      {date(trip.depart, lang, trip.zone)} · {t(lang, "seats")}{" "}
                      {seats(state, trip)} / {trip.capacity} ·{" "}
                      {t(lang, trip.status)}
                    </p>
                  </div>
                  <strong>{money(trip.price, lang)}</strong>
                </div>
                <div className="row">
                  <button
                    className="btn quiet"
                    onClick={() => {
                      setDuplicate(false);
                      setEdit(trip);
                      window.scrollTo({ top: 0, behavior: "smooth" });
                    }}
                  >
                    {t(lang, "edit")}
                  </button>
                  <button
                    className="btn quiet"
                    onClick={() => {
                      setDuplicate(true);
                      setEdit(trip);
                      window.scrollTo({ top: 0, behavior: "smooth" });
                    }}
                  >
                    {t(lang, "duplicate")}
                  </button>
                  <button
                    className="btn quiet"
                    onClick={() => {
                      setAd(trip);
                      setManifest(null);
                    }}
                  >
                    {t(lang, "advertisement")}
                  </button>
                  <button
                    className="btn quiet"
                    onClick={() => {
                      setManifest(trip);
                      setAd(null);
                    }}
                  >
                    {t(lang, "print")}
                  </button>
                </div>
              </article>
            ))}
          <ShareModal
            key={ad?.id ?? "no-ad"}
            trip={ad}
            lang={lang}
            demo={demo}
            close={() => setAd(null)}
          />
          {manifest && (
            <dialog open className="modal">
              <div className="panel">
                <h2>{t(lang, "print")}</h2>
                <ul className="manifest">
                  {state.orders
                    .filter(
                      (o) =>
                        o.tripId === manifest.id &&
                        o.data.kind === "passenger" &&
                        ["CONFIRMED", "COMPLETED"].includes(o.status),
                    )
                    .map((o) => (
                      <li key={o.id}>
                        {o.data.name} · {o.data.phone} ·{" "}
                        {o.data.kind === "passenger" && o.data.count} ·{" "}
                        {o.data.pickupAddress} → {o.data.dropoffAddress} ·{" "}
                        {t(lang, "luggage")}{" "}
                        {o.data.kind === "passenger" && o.data.luggage} ·{" "}
                        {money(o.final ?? o.estimate.total, lang)} ·{" "}
                        {t(lang, o.status)}
                      </li>
                    ))}
                </ul>
                <div className="row">
                  {demo && <OfferReturn lang={lang} />}
                  {!demo && (
                    <button className="btn dark" onClick={() => window.print()}>
                      {t(lang, "print")}
                    </button>
                  )}
                  <button
                    className="btn quiet"
                    onClick={() => setManifest(null)}
                  >
                    {t(lang, "back")}
                  </button>
                </div>
              </div>
            </dialog>
          )}
        </>
      )}
      {page === "prices" && <Prices lang={lang} />}
      {page === "settings" && <SettingsEditor lang={lang} demo={demo} />}
    </main>
  );
}
function OrderEditor({
  order,
  lang,
  demo,
}: {
  order: Order;
  lang: Lang;
  demo: boolean;
}) {
  const { state, apply } = useStore();
  const data = order.data;
  const [status, setStatus] = useState(order.status);
  const graph = transitions[data.kind] as Record<string, readonly Status[]>;
  const compatible = state.trips.filter(
    (trip) =>
      trip.id === order.tripId ||
      (isBookable(trip) &&
        fits(trip, data.from, data.to) &&
        (data.kind === "passenger" || trip.parcels)),
  );
  const contact =
    data.method === "phone"
      ? "tel:" + data.phone
      : data.method === "whatsapp"
        ? "https://wa.me/" + data.phone.replace(/\D/g, "")
        : data.method === "telegram" &&
            /^@?[a-zA-Z0-9_]{5,32}$/.test(data.username)
          ? "https://t.me/" + data.username.replace("@", "")
          : data.method === "viber"
            ? "viber://chat?number=" + encodeURIComponent(data.phone)
            : "";
  return (
    <div className="request-details">
      <dl className="details-grid">
        {(
          [
            ["phone", data.phone],
            ["method", t(lang, data.method)],
            ["username", data.username],
            ["pickupAddress", data.pickupAddress],
            ["dropoffAddress", data.dropoffAddress],
            ["date", data.when],
            ["comments", data.comments],
            ...(data.kind === "passenger"
              ? [
                  ["count", data.count],
                  ["luggage", data.luggage],
                  ["pet", data.pet ? t(lang, "yes") : t(lang, "no")],
                ]
              : [
                  ["recipient", data.recipient],
                  ["recipientPhone", data.recipientPhone],
                  ["contents", data.contents],
                  ["parcelType", t(lang, data.parcelType)],
                  ["weight", data.weight + " kg"],
                  ["packages", data.packages],
                ]),
          ] as [Key, string | number][]
        )
          .filter(([, value]) => value !== "")
          .map(([label, value]) => (
            <div key={label}>
              <dt>{t(lang, label)}</dt>
              <dd>{value}</dd>
            </div>
          ))}
      </dl>
      <div className="row">
        {!demo && contact && (
          <a href={contact} className="btn quiet">
            {t(lang, data.method)}
          </a>
        )}
        <A
          to="/track"
          lang={lang}
          demo={demo}
          extra={{ token: order.token }}
          className="textlink"
        >
          {t(lang, "track")}
        </A>
      </div>
      <Submit
        lang={lang}
        run={(form) =>
          apply({
            type: "status",
            id: order.id,
            status,
            tripId: String(form.get("trip")),
            final:
              form.get("final") === ""
                ? null
                : Math.round(Number(form.get("final")) * 100),
            note: String(form.get("note")),
            eta: String(form.get("eta") ?? ""),
          })
        }
      >
        <div className="form-grid">
          <Field label={t(lang, "status")}>
            <select
              name="status"
              value={status}
              onChange={(e) => setStatus(e.target.value as Status)}
            >
              {[order.status, ...graph[order.status]].map((key) => (
                <option key={key} value={key}>
                  {t(lang, key)}
                </option>
              ))}
            </select>
          </Field>
          <Field label={t(lang, "assign")}>
            <select name="trip" defaultValue={order.tripId}>
              <option value="">{t(lang, "unassigned")}</option>
              {compatible.map((trip) => (
                <option key={trip.id} value={trip.id}>
                  {date(trip.depart, lang, trip.zone)} ·{" "}
                  {cityName(trip.from, lang)} → {cityName(trip.to, lang)}
                </option>
              ))}
            </select>
          </Field>
          <Field label={t(lang, "final") + " · EUR"}>
            <input
              type="number"
              step=".01"
              min="0"
              name="final"
              defaultValue={order.final === null ? "" : order.final / 100}
            />
          </Field>
          {data.kind === "parcel" && (
            <Field label={t(lang, "eta")}>
              <input type="date" name="eta" defaultValue={order.eta} />
            </Field>
          )}
          <Field label={t(lang, "note")}>
            <input name="note" maxLength={500} defaultValue={order.note} />
          </Field>
        </div>
      </Submit>
    </div>
  );
}
function TripEditor({
  trip,
  duplicate,
  lang,
  close,
}: {
  trip: Trip | null;
  duplicate: boolean;
  lang: Lang;
  close: () => void;
}) {
  const { apply } = useStore();
  const [id] = useState(() =>
    trip && !duplicate ? trip.id : crypto.randomUUID(),
  );
  const [zone, setZone] = useState(trip?.zone ?? "Europe/Kyiv");
  const [stops, setStops] = useState<City[]>(trip?.stops ?? []);
  const status = trip && !duplicate ? trip.status : "SCHEDULED";
  const [dateDefault] = useState(() =>
    trip && !duplicate
      ? trip.depart
      : new Date(Date.now() + 72 * 3600000).toISOString(),
  );
  return (
    <article className="panel">
      <h2>{t(lang, trip && !duplicate ? "edit" : "newTrip")}</h2>
      <Submit
        lang={lang}
        run={async (form) => {
          await apply({
            type: "trip",
            id,
            data: {
              from: form.get("from") as City,
              to: form.get("to") as City,
              stops,
              depart: utcDate(String(form.get("depart")), zone),
              zone,
              capacity: Number(form.get("capacity")),
              price: Math.round(Number(form.get("price")) * 100),
              parcels: form.get("parcels") === "on",
              status: form.get("status") as Trip["status"],
            },
          });
          close();
        }}
      >
        <div className="form-grid">
          {(["from", "to"] as const).map((field) => (
            <Field key={field} label={t(lang, field)}>
              <select
                name={field}
                defaultValue={
                  trip?.[field] ?? (field === "from" ? "Lviv" : "Turin")
                }
              >
                {cityIds.map((id) => (
                  <option value={id} key={id}>
                    {cityName(id, lang)}
                  </option>
                ))}
              </select>
            </Field>
          ))}
          <Field label={t(lang, "date")}>
            <input
              type="datetime-local"
              name="depart"
              defaultValue={dateInput(dateDefault, zone)}
              required
            />
          </Field>
          <Field label={t(lang, "zone")}>
            <select
              name="zone"
              value={zone}
              onChange={(e) => setZone(e.target.value)}
            >
              {[
                "Europe/Kyiv",
                "Europe/Rome",
                "Europe/Warsaw",
                "Europe/Berlin",
                "Europe/Paris",
                "Europe/Vienna",
                "Europe/Prague",
                "Europe/Madrid",
              ].map((key) => (
                <option key={key}>{key}</option>
              ))}
            </select>
          </Field>
          <Field label={t(lang, "capacity")}>
            <input
              type="number"
              min="1"
              max="30"
              name="capacity"
              defaultValue={trip?.capacity ?? 8}
              required
            />
          </Field>
          <Field label={t(lang, "price") + " · EUR"}>
            <input
              type="number"
              min="0"
              step=".01"
              name="price"
              defaultValue={(trip?.price ?? 15000) / 100}
              required
            />
          </Field>
          <Field label={t(lang, "status")}>
            <select name="status" defaultValue={status}>
              {[
                status,
                ...(trip && !duplicate ? transitions.trip[status] : []),
              ].map((key) => (
                <option key={key} value={key}>
                  {t(lang, key)}
                </option>
              ))}
            </select>
          </Field>
          <label className="check">
            <input
              type="checkbox"
              name="parcels"
              defaultChecked={trip?.parcels ?? true}
            />
            {t(lang, "parcel")}
          </label>
        </div>
        <div>
          <h3>{t(lang, "stops")}</h3>
          <div className="row">
            {stops.map((stop, index) => (
              <button
                type="button"
                className="btn quiet"
                key={index}
                onClick={() => setStops(stops.filter((_, i) => i !== index))}
              >
                {cityName(stop, lang)} ×
              </button>
            ))}
            <select
              aria-label={t(lang, "stops")}
              value=""
              onChange={(e) => {
                if (e.target.value)
                  setStops([...stops, e.target.value as City]);
              }}
            >
              <option value="">{t(lang, "stops")} ＋</option>
              {cityIds
                .filter((id) => !stops.includes(id))
                .map((id) => (
                  <option value={id} key={id}>
                    {cityName(id, lang)}
                  </option>
                ))}
            </select>
          </div>
        </div>
        <button type="button" className="btn quiet" onClick={close}>
          {t(lang, "cancel")}
        </button>
      </Submit>
    </article>
  );
}
function Prices({ lang }: { lang: Lang }) {
  const { state, apply } = useStore();
  const rates = state.tariffs;
  const extras = [
    "pickup",
    "dropoff",
    "luggage",
    "minimum",
    "documents",
    "divisor",
  ] as const;
  const directions = Object.keys(rates.passenger);
  const [cityPairs, setCityPairs] = useState(
    Object.entries(rates.city).map(([key, price]) => {
      const [from, to] = key.split(":") as [City, City];
      return { from, to, price: price / 100 };
    }),
  );
  return (
    <div className="panel">
      <h2>{t(lang, "tariffs")} · EUR</h2>
      <Submit
        lang={lang}
        run={(form) => {
          const data: Tariffs = {
            ...rates,
            passenger: {},
            parcel: {},
            city: {},
          };
          for (const direction of directions) {
            data.passenger[direction] = Math.round(
              Number(form.get("p" + direction)) * 100,
            );
            data.parcel[direction] = Math.round(
              Number(form.get("c" + direction)) * 100,
            );
          }
          for (const key of extras)
            data[key] = Math.round(
              Number(form.get(key)) * (key === "divisor" ? 1 : 100),
            );
          for (const row of cityPairs)
            data.city[row.from + ":" + row.to] = Math.round(row.price * 100);
          return apply({ type: "tariffs", data });
        }}
      >
        <div className="form-grid">
          {directions.map((key) => {
            const [from, to] = key.split("-") as [Key, Key];
            return (
              <div className="tariff-row" key={key}>
                <h3>
                  {t(lang, from)} → {t(lang, to)}
                </h3>
                <Field label={t(lang, "passenger")}>
                  <input
                    required
                    name={"p" + key}
                    type="number"
                    step=".01"
                    min="0"
                    defaultValue={rates.passenger[key] / 100}
                  />
                </Field>
                <Field label={t(lang, "parcel") + " · EUR/kg"}>
                  <input
                    required
                    name={"c" + key}
                    type="number"
                    step=".01"
                    min="0"
                    defaultValue={rates.parcel[key] / 100}
                  />
                </Field>
              </div>
            );
          })}
        </div>
        <div className="form-grid">
          {extras.map((key) => (
            <Field key={key} label={t(lang, key)}>
              <input
                required
                name={key}
                type="number"
                min={key === "divisor" ? 1 : 0}
                step={key === "divisor" ? 1 : ".01"}
                defaultValue={rates[key] / (key === "divisor" ? 1 : 100)}
              />
            </Field>
          ))}
        </div>
        <h3>{t(lang, "cityPrice")}</h3>
        {cityPairs.map((row, index) => (
          <div className="form-grid" key={index}>
            {(["from", "to"] as const).map((key) => (
              <Field key={key} label={t(lang, key)}>
                <select
                  value={row[key]}
                  onChange={(e) =>
                    setCityPairs((old) =>
                      old.map((item, i) =>
                        i === index
                          ? { ...item, [key]: e.target.value as City }
                          : item,
                      ),
                    )
                  }
                >
                  {cityIds.map((id) => (
                    <option key={id} value={id}>
                      {cityName(id, lang)}
                    </option>
                  ))}
                </select>
              </Field>
            ))}
            <Field label={t(lang, "price")}>
              <input
                value={row.price}
                type="number"
                step=".01"
                min="0"
                onChange={(e) =>
                  setCityPairs((old) =>
                    old.map((item, i) =>
                      i === index
                        ? { ...item, price: Number(e.target.value) }
                        : item,
                    ),
                  )
                }
              />
            </Field>
            <button
              type="button"
              className="btn quiet"
              onClick={() =>
                setCityPairs((old) => old.filter((_, i) => i !== index))
              }
            >
              {t(lang, "cancel")}
            </button>
          </div>
        ))}
        <button
          type="button"
          className="btn quiet"
          onClick={() =>
            setCityPairs([
              ...cityPairs,
              { from: "Lviv", to: "Turin", price: 150 },
            ])
          }
        >
          {t(lang, "cityPrice")} ＋
        </button>
      </Submit>
    </div>
  );
}
function SettingsEditor({ lang, demo }: { lang: Lang; demo: boolean }) {
  const { state, apply } = useStore();
  const [share, setShare] = useState(false);
  const fields = [
    "brand",
    "phone",
    "telegram",
    "viber",
    "whatsapp",
    "website",
    "vehicle",
    "headline",
    "social",
  ] as const;
  return (
    <div className="panel">
      <h2>{t(lang, "settings")}</h2>
      <Submit
        lang={lang}
        run={(form) =>
          apply({
            type: "settings",
            data: Object.fromEntries(
              fields.map((key) => [key, String(form.get(key))]),
            ) as typeof state.settings,
          })
        }
      >
        <div className="form-grid">
          {fields.map((key) => (
            <Field key={key} label={t(lang, key)}>
              <input name={key} defaultValue={state.settings[key]} />
            </Field>
          ))}
        </div>
      </Submit>
      <button className="btn quiet" onClick={() => setShare(true)}>
        {t(lang, "qr")} · Viber
      </button>
      {share && (
        <ShareModal
          website
          trip={null}
          lang={lang}
          demo={demo}
          close={() => setShare(false)}
        />
      )}
    </div>
  );
}
function ShareModal({
  trip,
  lang,
  demo,
  close,
  website = false,
}: {
  trip: Trip | null;
  lang: Lang;
  demo: boolean;
  close: () => void;
  website?: boolean;
}) {
  const { state } = useStore();
  const [qr, setQR] = useState(""),
    [message, setMessage] = useState("");
  if (!trip && !website) return null;
  const path = trip ? "/trip/" + trip.id : "/";
  const url = new URL(
    href(path, lang, demo, { source: "viber" }),
    window.location.origin,
  ).href;
  const route = trip
    ? [trip.from, ...trip.stops, trip.to]
        .map((id) => cityName(id, lang))
        .join(" — ")
    : state.settings.brand;
  const lines = trip
    ? [
        route,
        date(trip.depart, lang, trip.zone),
        `${t(lang, "price")} · ${money(trip.price, lang)}`,
        `${t(lang, "seats")} · ${seats(state, trip)}`,
        ...(trip.parcels ? [t(lang, "parcel")] : []),
      ]
    : [state.settings.brand, t(lang, "intro")];
  const text = [...lines, url].join("\n");
  async function create(download = false) {
    try {
      const data = await QRCode.toDataURL(url, { width: 250, margin: 2 });
      setQR(data);
      if (!download) return;
      const canvas = document.createElement("canvas");
      canvas.width = 1080;
      canvas.height = 1080;
      const ctx = canvas.getContext("2d");
      if (!ctx) throw new Error("unavailable");
      ctx.fillStyle = "#102B40";
      ctx.fillRect(0, 0, 1080, 1080);
      ctx.fillStyle = "#FFCC47";
      ctx.font = "bold 56px Arial";
      ctx.fillText(state.settings.brand, 60, 115, 960);
      ctx.fillStyle = "#fff";
      ctx.font = "37px Arial";
      const wrapped = lines.flatMap(
        (line) => line.match(/.{1,46}(\s|$)|.{1,46}/g) ?? [line],
      );
      wrapped
        .slice(0, 8)
        .forEach((line, i) => ctx.fillText(line, 60, 225 + i * 56, 960));
      const image = new window.Image();
      image.src = data;
      await image.decode();
      ctx.drawImage(image, 60, 670, 300, 300);
      ctx.font = "25px Arial";
      ctx.fillText(demo ? t(lang, "demo") : t(lang, "website"), 400, 830, 600);
      const link = document.createElement("a");
      link.download = "andrii-trans.png";
      link.href = canvas.toDataURL();
      link.click();
    } catch (error) {
      setMessage(errorText(lang, error));
    }
  }
  return (
    <dialog open className="modal">
      <article className="panel">
        <h2>{t(lang, website ? "website" : "advertisement")}</h2>
        <pre>{text}</pre>
        {qr && (
          <Image
            unoptimized
            src={qr}
            width={175}
            height={175}
            alt={t(lang, "qr")}
          />
        )}
        <div className="row">
          <button
            className="btn dark"
            onClick={async () => {
              try {
                await navigator.clipboard.writeText(text);
                setMessage(t(lang, "copied"));
              } catch {
                setMessage(t(lang, "unavailable"));
              }
            }}
          >
            {t(lang, "copy")}
          </button>
          <button className="btn quiet" onClick={() => void create()}>
            {t(lang, "qr")}
          </button>
          <button className="btn quiet" onClick={() => void create(true)}>
            {t(lang, "download")}
          </button>
          {typeof navigator.share === "function" && (
            <button
              className="btn quiet"
              onClick={() =>
                void navigator.share({ text }).catch(() => undefined)
              }
            >
              {t(lang, "share")}
            </button>
          )}
          {!demo && (
            <a
              className="btn quiet"
              href={
                "https://t.me/share/url?" +
                new URLSearchParams({ url, text: lines.join("\n") })
              }
              target="_blank"
              rel="noreferrer"
            >
              Telegram
            </a>
          )}
          <button className="btn quiet" onClick={close}>
            {t(lang, "back")}
          </button>
          {demo && <OfferReturn lang={lang} />}
        </div>
        {message && <p role="status">{message}</p>}
      </article>
    </dialog>
  );
}
