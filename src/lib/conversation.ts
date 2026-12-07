import {
  cities,
  cityIds,
  cityName,
  money,
  type City,
  type Lang,
} from "./config";
import {
  calculate,
  orderSchema,
  types,
  type Action,
  type Kind,
  type OrderInput,
  type State,
} from "./domain";
import { t, errorText, type Key } from "./i18n";

type Field =
  | keyof Omit<OrderInput, "kind" | "lang" | "source" | "tripId">
  | "recipient"
  | "recipientPhone"
  | "contents"
  | "weight"
  | "length"
  | "width"
  | "height"
  | "packages"
  | "parcelType"
  | "count"
  | "luggage"
  | "pet";
type Choice = { key: string; label: string };
export type Flow = {
  kind: Kind;
  mode: "order" | "quote";
  step: number;
  data: Record<string, unknown>;
  id: string;
};
export type Reply = {
  text: string;
  choices?: Choice[];
  url?: string;
  action?: Action;
};
const fields: Record<Kind, Field[]> = {
  passenger: [
    "from",
    "to",
    "when",
    "count",
    "pickup",
    "dropoff",
    "luggage",
    "pet",
    "name",
    "phone",
    "method",
    "username",
    "pickupAddress",
    "dropoffAddress",
    "comments",
  ],
  parcel: [
    "from",
    "to",
    "when",
    "parcelType",
    "packages",
    "weight",
    "length",
    "width",
    "height",
    "pickup",
    "dropoff",
    "name",
    "phone",
    "method",
    "username",
    "recipient",
    "recipientPhone",
    "pickupAddress",
    "dropoffAddress",
    "contents",
    "comments",
  ],
};
const customerFields: Field[] = [
  "name",
  "phone",
  "method",
  "username",
  "recipient",
  "recipientPhone",
  "pickupAddress",
  "dropoffAddress",
  "contents",
  "comments",
];
const bools = new Set<Field>(["pickup", "dropoff", "pet"]);
export const startFlow = (
  kind: Kind,
  mode: Flow["mode"] = "order",
  data: Flow["data"] = {},
): Flow => ({
  kind,
  mode,
  step: 0,
  data: { ...data },
  id: crypto.randomUUID(),
});
function steps(flow: Flow) {
  return fields[flow.kind].filter(
    (field) =>
      (flow.mode === "order" || !customerFields.includes(field)) &&
      !(["from", "to", "when"].includes(field) && flow.data.tripId) &&
      (field !== "pickupAddress" || flow.data.pickup === true) &&
      (field !== "dropoffAddress" || flow.data.dropoff === true) &&
      (field !== "username" ||
        (flow.data.method && flow.data.method !== "phone")),
  );
}
const optional = new Set<Field>([
  "when",
  "comments",
  "username",
  "length",
  "width",
  "height",
]);
const nav = (lang: Lang): Choice[] => [
  { key: "!back", label: t(lang, "back") },
  { key: "!menu", label: t(lang, "cancel") },
];
export function prompt(flow: Flow, state: State, lang: Lang): Reply {
  const field = steps(flow)[flow.step];
  if (!field) {
    try {
      const data = { ...flow.data, kind: flow.kind, lang, source: "telegram" };
      const quote = calculate(state, data);
      const route = `${cityName(dataField(flow, "from") as City, lang)} → ${cityName(dataField(flow, "to") as City, lang)}`;
      const summary = Object.entries(flow.data)
        .filter(
          ([key, value]) =>
            !["from", "to", "tripId"].includes(key) &&
            value !== "" &&
            value !== 0 &&
            value !== false,
        )
        .map(
          ([key, value]) =>
            `${t(lang, (key === "when" ? "date" : key) as Key)} · ${value === true ? t(lang, "yes") : key === "parcelType" || key === "method" ? t(lang, value as Key) : String(value)}`,
        );
      return {
        text: [
          route,
          ...summary,
          `${t(lang, "total")} · ${money(quote.total, lang)}`,
          t(lang, "confirmation"),
          ...(flow.mode === "order" ? [t(lang, "privacyCopy")] : []),
          ...(quote.manual ? [t(lang, "manual")] : []),
        ].join("\n"),
        choices: [
          {
            key: flow.mode === "order" ? "!confirm" : "!convert",
            label: t(
              lang,
              flow.mode === "order"
                ? "submit"
                : flow.kind === "parcel"
                  ? "send"
                  : "book",
            ),
          },
          ...nav(lang),
        ],
      };
    } catch (error) {
      return { text: errorText(lang, error), choices: nav(lang) };
    }
  }
  let choices: Choice[] = [];
  if (field === "from" || field === "to")
    choices = cityIds
      .filter(
        (id) =>
          field === "from" ||
          (cities[id][3] === "UA") !==
            (cities[dataField(flow, "from") as City]?.[3] === "UA"),
      )
      .map((id) => ({ key: id, label: cityName(id, lang) }));
  if (bools.has(field))
    choices = [
      { key: "yes", label: t(lang, "yes") },
      { key: "no", label: t(lang, "no") },
    ];
  if (field === "parcelType")
    choices = types.map((key) => ({ key, label: t(lang, key) }));
  if (field === "method")
    choices = (["phone", "telegram", "viber", "whatsapp"] as const).map(
      (key) => ({ key, label: t(lang, key) }),
    );
  if (optional.has(field))
    choices.push({ key: "!skip", label: t(lang, "skip") });
  return {
    text: t(lang, field === "when" ? "date" : field),
    choices: [...choices, ...nav(lang)],
  };
}
function dataField(flow: Flow, field: string) {
  return flow.data[field];
}
function parse(field: Field, value: string, choices: Choice[] | undefined) {
  if (value === "!skip" && optional.has(field))
    return ["length", "width", "height"].includes(field) ? 0 : "";
  if (value.startsWith("!") || value.length > 500 || !value.trim())
    throw new Error("invalid");
  if (bools.has(field)) {
    if (!["yes", "no"].includes(value)) throw new Error("invalid");
    return value === "yes";
  }
  if (["from", "to", "parcelType", "method"].includes(field)) {
    if (!choices?.some((c) => c.key === value)) throw new Error("invalid");
    return value;
  }
  if (
    [
      "count",
      "weight",
      "packages",
      "luggage",
      "length",
      "width",
      "height",
    ].includes(field)
  ) {
    const n = Number(value.replace(",", "."));
    const max: Record<string, number> = {
      count: 30,
      weight: 1000,
      packages: 20,
      luggage: 20,
      length: 300,
      width: 300,
      height: 300,
    };
    if (
      !Number.isFinite(n) ||
      n > max[field] ||
      n < (["weight", "count", "packages"].includes(field) ? 1 : 0) ||
      (field !== "weight" && !Number.isInteger(n))
    )
      throw new Error("invalid");
    return n;
  }
  if (
    field === "when" &&
    (!/^\d{4}-\d{2}-\d{2}$/.test(value) ||
      !Number.isFinite(Date.parse(value)) ||
      new Date(value).toISOString().slice(0, 10) !== value)
  )
    throw new Error("invalid");
  if (
    ["phone", "recipientPhone"].includes(field) &&
    (!/^\+?[\d ().-]{7,25}$/.test(value) || value.replace(/\D/g, "").length < 7)
  )
    throw new Error("invalid");
  if (
    ["name", "recipient", "contents"].includes(field) &&
    value.trim().length < 2
  )
    throw new Error("invalid");
  if (["name", "recipient"].includes(field) && value.trim().length > 85)
    throw new Error("invalid");
  if (
    ["pickupAddress", "dropoffAddress"].includes(field) &&
    value.trim().length < 3
  )
    throw new Error("invalid");
  return value.trim();
}
export function advance(
  flow: Flow,
  input: string,
  state: State,
  lang: Lang,
): { flow: Flow; reply: Reply } {
  const field = steps(flow)[flow.step];
  const current = prompt(flow, state, lang);
  try {
    if (input === "!back") {
      const updated = { ...flow, step: Math.max(0, flow.step - 1) };
      return { flow: updated, reply: prompt(updated, state, lang) };
    }
    if (!field && input === "!convert" && flow.mode === "quote") {
      const updated = { ...flow, mode: "order" as const };
      return { flow: updated, reply: prompt(updated, state, lang) };
    }
    if (!field && input === "!confirm" && flow.mode === "order") {
      const data = orderSchema.parse({
        ...flow.data,
        kind: flow.kind,
        lang,
        source: "telegram",
      });
      return {
        flow,
        reply: {
          text: t(lang, "sent"),
          action: { type: "order", id: flow.id, data },
        },
      };
    }
    if (!field) throw new Error("invalid");
    const data = {
      ...flow.data,
      [field]: parse(field, input, current.choices),
    };
    const updated = { ...flow, data, step: flow.step + 1 };
    return { flow: updated, reply: prompt(updated, state, lang) };
  } catch (error) {
    return {
      flow,
      reply: { ...current, text: `${errorText(lang, error)}\n${current.text}` },
    };
  }
}
export const botMenu = (lang: Lang): Reply => ({
  text: t(lang, "hello"),
  choices: (
    [
      ["book", "passenger"],
      ["send", "parcel"],
      ["estimate", "quote"],
      ["nextTrips", "trips"],
      ["orders", "orders"],
      ["track", "track"],
      ["subscribe", "subscribe"],
      ["unsubscribe", "unsubscribe"],
      ["support", "contact"],
      ["language", "language"],
      ["mini", "mini"],
    ] as [Key, string][]
  ).map(([label, key]) => ({ key: "!" + key, label: t(lang, label) })),
});
