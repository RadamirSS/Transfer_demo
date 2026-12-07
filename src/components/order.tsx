"use client";
import { useState, type FormEvent } from "react";
import {
  ArrowLeft,
  ArrowRight,
  BusFront,
  Check,
  Package,
  Send,
} from "lucide-react";
import {
  cities,
  cityIds,
  cityName,
  countries,
  date,
  money,
  type City,
  type Lang,
} from "../lib/config";
import {
  calculate,
  fits,
  isBookable,
  orderSchema,
  quoteSchema,
  types,
  type Kind,
  type Quote,
  type State,
} from "../lib/domain";
import { t, errorText } from "../lib/i18n";
import { useStore } from "../lib/store";
import { botOrderUrl } from "../lib/web";
import { A, Field, Loader, type ViewProps } from "./ui";

type Values = {
  from: City;
  to: City;
  tripId: string;
  when: string;
  count: number;
  luggage: number;
  pet: boolean;
  pickup: boolean;
  dropoff: boolean;
  parcelType: (typeof types)[number];
  packages: number;
  weight: number;
  length: number;
  width: number;
  height: number;
  name: string;
  phone: string;
  method: "phone" | "telegram" | "viber" | "whatsapp";
  username: string;
  pickupAddress: string;
  dropoffAddress: string;
  recipient: string;
  recipientPhone: string;
  contents: string;
  comments: string;
  company: string;
};
const defaults: Values = {
  from: "Lviv",
  to: "Turin",
  tripId: "",
  when: "",
  count: 1,
  luggage: 0,
  pet: false,
  pickup: false,
  dropoff: false,
  parcelType: "standard",
  packages: 1,
  weight: 5,
  length: 0,
  width: 0,
  height: 0,
  name: "",
  phone: "",
  method: "phone",
  username: "",
  pickupAddress: "",
  dropoffAddress: "",
  recipient: "",
  recipientPhone: "",
  contents: "",
  comments: "",
  company: "",
};
function routeFromTrip(state: State, id: string | undefined) {
  const trip = state.trips.find((item) => item.id === id);
  return trip ? { from: trip.from, to: trip.to, tripId: trip.id } : {};
}
export function QuoteBreakdown({
  quote,
  lang,
  kind,
}: {
  quote: Quote;
  lang: Lang;
  kind: Kind;
}) {
  return (
    <div className="estimate" aria-live="polite">
      <dl>
        <div>
          <dt>{t(lang, "base")}</dt>
          <dd>{money(quote.base, lang)}</dd>
        </div>
        {(["pickup", "dropoff", "luggage"] as const)
          .filter((key) => quote[key])
          .map((key) => (
            <div key={key}>
              <dt>{t(lang, key)}</dt>
              <dd>{money(quote[key], lang)}</dd>
            </div>
          ))}
        {kind === "parcel" && (
          <>
            <div>
              <dt>{t(lang, "volumetric")}</dt>
              <dd>{quote.volumetric.toFixed(2)} kg</dd>
            </div>
            <div>
              <dt>{t(lang, "chargeable")}</dt>
              <dd>{quote.chargeable.toFixed(2)} kg</dd>
            </div>
          </>
        )}
        <div className="grand">
          <dt>{t(lang, "total")}</dt>
          <dd data-testid="quote-total">{money(quote.total, lang)}</dd>
        </div>
      </dl>
      <p>{t(lang, "confirmation")}</p>
      {quote.manual && <p className="pill">{t(lang, "manual")}</p>}
    </div>
  );
}
export function OrderFlow(
  props: ViewProps & { initialKind: Kind; mode: "quote" | "order" },
) {
  const { ready, state } = useStore();
  if (!ready) return <Loader lang={props.lang} />;
  return (
    <Form
      key={props.path + ":" + (props.params.trip ?? "")}
      {...props}
      initial={routeFromTrip(state, props.params.trip)}
    />
  );
}

function Form({
  lang,
  demo,
  path,
  params,
  initialKind,
  mode,
  initial,
}: ViewProps & {
  initialKind: Kind;
  mode: "quote" | "order";
  initial: Partial<Values>;
}) {
  const { state, apply, quote } = useStore();
  const mini = path.startsWith("/miniapp");
  const [values, setValues] = useState({ ...defaults, ...initial });
  const [kind, setKind] = useState<Kind>(initialKind),
    [flow, setFlow] = useState(mode),
    [step, setStep] = useState(0),
    [result, setResult] = useState<Quote | null>(null),
    [error, setError] = useState(""),
    [busy, setBusy] = useState(false),
    [accepted, setAccepted] = useState<{ id: string; token: string } | null>(
      null,
    ),
    [requestId] = useState(() => crypto.randomUUID());
  const set = <K extends keyof Values>(key: K, value: Values[K]) => {
    setValues((old) => ({ ...old, [key]: value }));
    setError("");
    setResult(null);
  };
  const source = (
    params.source ||
    params.utm_source ||
    (typeof window === "undefined"
      ? ""
      : sessionStorage.getItem("transfer-source")) ||
    (mini ? "miniapp" : "website")
  )
    .toLowerCase()
    .replace(/[^a-z0-9_-]/g, "")
    .slice(0, 40);
  const input = { ...values, kind, lang, source };
  const steps = ["route", "customer", "details", "summary"] as const;
  const bulkQuote = flow === "quote";
  const routeTrips = state.trips
    .filter(
      (trip) =>
        fits(trip, values.from, values.to) &&
        isBookable(trip) &&
        (kind === "passenger" || trip.parcels),
    )
    .sort((a, b) => a.depart.localeCompare(b.depart));
  const liveResult = (() => {
    try {
      return calculate(state, input);
    } catch {
      return null;
    }
  })();
  function selectCountry(field: "from" | "to", country: string) {
    const value = cityIds.find((id) => cities[id][3] === country);
    if (value) setValues((old) => ({ ...old, [field]: value, tripId: "" }));
    setError("");
    setResult(null);
  }
  function selectCity(field: "from" | "to", city: City) {
    setValues((old) => ({ ...old, [field]: city, tripId: "" }));
    setError("");
    setResult(null);
  }
  function number(
    key:
      | "count"
      | "luggage"
      | "packages"
      | "weight"
      | "length"
      | "width"
      | "height",
    min: number,
    max: number,
    increment = "1",
  ) {
    return (
      <Field label={t(lang, key)}>
        <input
          name={key}
          type="number"
          value={values[key] || (min === 0 ? "" : values[key])}
          onChange={(e) => set(key, Number(e.target.value))}
          min={min}
          max={max}
          step={increment}
          required={min > 0}
        />
      </Field>
    );
  }
  const toggle = (key: "pet" | "pickup" | "dropoff") => (
    <label className="check">
      <input
        type="checkbox"
        checked={values[key]}
        onChange={(e) => set(key, e.target.checked)}
      />
      {t(lang, key)}
    </label>
  );
  const text = (
    key:
      | "name"
      | "phone"
      | "username"
      | "pickupAddress"
      | "dropoffAddress"
      | "recipient"
      | "recipientPhone"
      | "contents"
      | "comments",
    required = false,
  ) => {
    const tel = key === "phone" || key === "recipientPhone";
    return (
      <Field label={t(lang, key)}>
        {key === "comments" ? (
          <textarea
            name={key}
            value={values[key]}
            onChange={(e) => set(key, e.target.value)}
            maxLength={500}
          />
        ) : (
          <input
            name={key}
            required={required}
            minLength={
              required ? (tel ? 7 : key.endsWith("Address") ? 3 : 2) : undefined
            }
            maxLength={
              tel ? 25 : key === "recipient" || key === "name" ? 85 : 500
            }
            type={tel ? "tel" : "text"}
            value={values[key]}
            onChange={(e) => set(key, e.target.value)}
          />
        )}
      </Field>
    );
  };
  function sample() {
    setValues((old) => ({
      ...old,
      name: "Demo 01",
      phone: "+0000000000",
      recipient: "Demo 02",
      recipientPhone: "+0000000001",
      contents: lang === "it" ? "Libri" : lang === "ru" ? "Книги" : "Книжки",
      pickupAddress: "Demo 1",
      dropoffAddress: "Demo 2",
    }));
    setError("");
  }
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    if (values.company) {
      setError(t(lang, "invalid"));
      return;
    }
    setBusy(true);
    try {
      if (bulkQuote) {
        setResult(await quote(quoteSchema.parse(input)));
      } else if (step === 0) {
        await quote(
          quoteSchema.parse({
            ...input,
            count: 1,
            packages: 1,
            weight: 1,
            length: 0,
            width: 0,
            height: 0,
          }),
        );
        setStep(1);
      } else if (step === 1) setStep(2);
      else if (step === 2) {
        const valid = orderSchema.parse(input);
        setResult(await quote(valid));
        setStep(3);
      } else {
        const data = orderSchema.parse(input);
        const order = await apply({ type: "order", id: requestId, data });
        if (!order) throw new Error("unavailable");
        setAccepted(order);
      }
    } catch (error) {
      setError(errorText(lang, error));
    } finally {
      setBusy(false);
    }
  }
  if (accepted)
    return (
      <section className="panel submitted">
        <div className="service-icon">
          <Check />
        </div>
        <h2>{t(lang, "sent")}</h2>
        <p>{t(lang, "pending")}</p>
        <p>
          {t(lang, "reference")}{" "}
          <strong>{accepted.id.slice(0, 8).toUpperCase()}</strong>
        </p>
        <div className="row">
          <A
            lang={lang}
            demo={demo}
            to="/track"
            extra={{ token: accepted.token }}
            className="btn dark"
          >
            {t(lang, "track")} <ArrowRight size={17} />
          </A>
          {demo ? (
            <A lang={lang} demo to="/bot" className="btn quiet">
              {t(lang, "bot")}
            </A>
          ) : (
            state.settings.telegram && (
              <a
                href={botOrderUrl(state.settings.telegram, accepted.token)}
                className="btn quiet"
              >
                {t(lang, "openTelegram")}
              </a>
            )
          )}
        </div>
      </section>
    );
  const route = (
    <div className="form-grid">
      {(["from", "to"] as const).map((field) => (
        <div className="city-pair" key={field}>
          <Field label={t(lang, field) + " · " + t(lang, "country")}>
            <select
              value={cities[values[field]][3]}
              onChange={(e) => selectCountry(field, e.target.value)}
            >
              {countries.map((country) => (
                <option key={country} value={country}>
                  {t(lang, country)}
                </option>
              ))}
            </select>
          </Field>
          <Field label={t(lang, field)}>
            <select
              value={values[field]}
              onChange={(e) => selectCity(field, e.target.value as City)}
            >
              {cityIds
                .filter((id) => cities[id][3] === cities[values[field]][3])
                .map((id) => (
                  <option value={id} key={id}>
                    {cityName(id, lang)}
                  </option>
                ))}
            </select>
          </Field>
        </div>
      ))}
      <Field label={t(lang, "trip")}>
        <select
          name="tripId"
          value={values.tripId}
          onChange={(e) => set("tripId", e.target.value)}
        >
          <option value="">{t(lang, "flexible")}</option>
          {routeTrips.map((trip) => (
            <option key={trip.id} value={trip.id}>
              {date(trip.depart, lang, trip.zone)} · {cityName(trip.from, lang)}{" "}
              → {cityName(trip.to, lang)}
            </option>
          ))}
        </select>
      </Field>
      <Field label={t(lang, "date")}>
        <input
          name="when"
          type="date"
          disabled={!!values.tripId}
          value={values.when}
          onChange={(e) => set("when", e.target.value)}
        />
      </Field>
    </div>
  );
  const cargo = (
    <>
      <div className="form-grid">
        {kind === "passenger" ? (
          <>
            {number("count", 1, 30)}
            {number("luggage", 0, 20)}
          </>
        ) : (
          <>
            <Field label={t(lang, "parcelType")}>
              <select
                name="parcelType"
                value={values.parcelType}
                onChange={(e) =>
                  set("parcelType", e.target.value as Values["parcelType"])
                }
              >
                {types.map((key) => (
                  <option key={key} value={key}>
                    {t(lang, key)}
                  </option>
                ))}
              </select>
            </Field>
            {number("packages", 1, 20)}
            {number("weight", 0.01, 1000, "0.01")}
            {number("length", 0, 300, "0.1")}
            {number("width", 0, 300, "0.1")}
            {number("height", 0, 300, "0.1")}
          </>
        )}
      </div>
      <div className="checks">
        {toggle("pickup")}
        {toggle("dropoff")}
        {kind === "passenger" && toggle("pet")}
      </div>
    </>
  );
  return (
    <div className="form-layout">
      <form className="panel order-form" onSubmit={submit}>
        {bulkQuote ? (
          <div className="tabs">
            <button
              className={kind === "passenger" ? "selected" : ""}
              type="button"
              onClick={() => {
                setKind("passenger");
                setResult(null);
              }}
            >
              <BusFront size={18} />
              {t(lang, "passenger")}
            </button>
            <button
              className={kind === "parcel" ? "selected" : ""}
              type="button"
              onClick={() => {
                setKind("parcel");
                setResult(null);
              }}
            >
              <Package size={18} />
              {t(lang, "parcel")}
            </button>
          </div>
        ) : (
          <ol className="steps">
            {steps.map((key, index) => (
              <li
                className={
                  index === step ? "active" : index < step ? "done" : ""
                }
                key={key}
                aria-current={index === step ? "step" : undefined}
              >
                <span>{index < step ? <Check size={14} /> : index + 1}</span>
                <b>{t(lang, key)}</b>
              </li>
            ))}
          </ol>
        )}
        {(bulkQuote || step === 0) && route}
        {bulkQuote && cargo}
        {!bulkQuote && step === 1 && (
          <>
            <div className="form-grid">
              {kind === "passenger" && number("count", 1, 30)}
              {text("name", true)}
              {text("phone", true)}
              <Field label={t(lang, "method")}>
                <select
                  name="method"
                  value={values.method}
                  onChange={(e) =>
                    set("method", e.target.value as Values["method"])
                  }
                >
                  {(["phone", "telegram", "viber", "whatsapp"] as const).map(
                    (key) => (
                      <option key={key} value={key}>
                        {t(lang, key)}
                      </option>
                    ),
                  )}
                </select>
              </Field>
              {values.method !== "phone" && text("username")}
              {kind === "parcel" && (
                <>
                  {text("recipient", true)}
                  {text("recipientPhone", true)}
                </>
              )}
            </div>
            {demo && (
              <button type="button" className="btn quiet" onClick={sample}>
                {t(lang, "example")}
              </button>
            )}
          </>
        )}
        {!bulkQuote && step === 2 && (
          <>
            {cargo}
            <div className="form-grid">
              {values.pickup && text("pickupAddress", true)}
              {values.dropoff && text("dropoffAddress", true)}
              {kind === "parcel" && text("contents", true)}
              {text("comments")}
            </div>
          </>
        )}
        {!bulkQuote && step === 3 && (
          <>
            <div className="confirmation">
              <h2>
                {cityName(values.from, lang)} → {cityName(values.to, lang)}
              </h2>
              <p>
                {values.name} · {values.phone}
              </p>
              <p>
                {t(lang, kind === "passenger" ? "count" : "packages")} ·{" "}
                {kind === "passenger" ? values.count : values.packages}
              </p>
              {values.tripId &&
                routeTrips.find((trip) => trip.id === values.tripId) && (
                  <p>
                    {date(
                      routeTrips.find((trip) => trip.id === values.tripId)!
                        .depart,
                      lang,
                    )}
                  </p>
                )}
              {values.when && !values.tripId && <p>{values.when}</p>}
              {kind === "parcel" && (
                <p>
                  {t(lang, values.parcelType)} · {values.weight} kg ·{" "}
                  {values.recipient} · {values.recipientPhone} ·{" "}
                  {values.contents}
                </p>
              )}
              {[values.pickupAddress, values.dropoffAddress, values.comments]
                .filter(Boolean)
                .map((value, index) => (
                  <p key={index}>{value}</p>
                ))}
            </div>
            <p className="small">{t(lang, "privacyCopy")}</p>
          </>
        )}
        <input
          className="honeypot"
          name="company"
          tabIndex={-1}
          autoComplete="off"
          aria-hidden="true"
          value={values.company}
          onChange={(e) => set("company", e.target.value)}
        />
        {error && (
          <p className="feedback error" role="alert">
            {error}
          </p>
        )}
        <div className="row form-actions">
          {!bulkQuote && step > 0 && (
            <button
              type="button"
              className="btn quiet"
              onClick={() => {
                setStep(step - 1);
                setError("");
              }}
            >
              <ArrowLeft size={17} /> {t(lang, "back")}
            </button>
          )}
          <button className="btn dark" disabled={busy}>
            {t(
              lang,
              busy
                ? "loading"
                : bulkQuote
                  ? "estimate"
                  : step === 3
                    ? "submit"
                    : "continue",
            )}{" "}
            {step === 3 ? <Send size={17} /> : <ArrowRight size={17} />}
          </button>
        </div>
      </form>
      <aside className="panel quote-panel">
        <h2>{t(lang, "total")}</h2>
        {result || liveResult ? (
          <QuoteBreakdown
            quote={(result || liveResult)!}
            lang={lang}
            kind={kind}
          />
        ) : (
          <p>{t(lang, "routeError")}</p>
        )}
        {bulkQuote && result && (
          <button
            type="button"
            className="btn dark"
            onClick={() => {
              setFlow("order");
              setStep(0);
            }}
          >
            {t(lang, kind === "parcel" ? "send" : "book")}{" "}
            <ArrowRight size={17} />
          </button>
        )}
      </aside>
    </div>
  );
}
