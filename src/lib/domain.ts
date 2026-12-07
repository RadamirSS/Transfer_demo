import { z } from "zod";
import {
  brand,
  cities,
  cityIds,
  defaultRates,
  languages,
  type City,
} from "./config";

export const types = [
  "standard",
  "documents",
  "suitcase",
  "belongings",
  "cargo",
  "oversize",
] as const;
export const tripStatuses = [
  "SCHEDULED",
  "BOOKING_CLOSED",
  "IN_PROGRESS",
  "COMPLETED",
  "CANCELLED",
] as const;
export const transitions = {
  passenger: {
    PENDING: ["CONFIRMED", "REJECTED", "CANCELLED"],
    CONFIRMED: ["COMPLETED", "CANCELLED"],
    COMPLETED: [],
    REJECTED: [],
    CANCELLED: [],
  },
  parcel: {
    PENDING: ["CONFIRMED", "REJECTED", "CANCELLED"],
    CONFIRMED: ["RECEIVED", "CANCELLED"],
    RECEIVED: ["IN_TRANSIT", "CANCELLED"],
    IN_TRANSIT: ["ARRIVED"],
    ARRIVED: ["DELIVERED"],
    DELIVERED: [],
    REJECTED: [],
    CANCELLED: [],
  },
  trip: {
    SCHEDULED: ["BOOKING_CLOSED", "IN_PROGRESS", "CANCELLED"],
    BOOKING_CLOSED: ["SCHEDULED", "IN_PROGRESS", "CANCELLED"],
    IN_PROGRESS: ["COMPLETED", "CANCELLED"],
    COMPLETED: [],
    CANCELLED: [],
  },
} as const;

const integer = (min: number, max: number) =>
  z.number().int().min(min).max(max);
const fee = integer(0, 10000000);
const city = z.enum(cityIds);
const note = z.string().trim().max(500);
const name = z.string().trim().min(2).max(85);
const phone = z
  .string()
  .trim()
  .regex(/^\+?[\d ().-]{7,25}$/)
  .refine((v) => v.replace(/\D/g, "").length >= 7);
const id = z.uuid();
const route = { from: city, to: city };
const timing = {
  when: z.union([z.iso.date(), z.literal("")]).default(""),
  tripId: z.union([id, z.literal("")]).default(""),
};
const extras = {
  pickup: z.boolean().default(false),
  dropoff: z.boolean().default(false),
};
const passenger = z.object({
  ...route,
  ...timing,
  ...extras,
  kind: z.literal("passenger"),
  count: integer(1, 30),
  luggage: integer(0, 20).default(0),
  pet: z.boolean().default(false),
});
const measure = z.number().min(0).max(300);
const parcel = z.object({
  ...route,
  ...timing,
  ...extras,
  kind: z.literal("parcel"),
  parcelType: z.enum(types),
  packages: integer(1, 20),
  weight: z.number().positive().max(1000),
  length: measure.default(0),
  width: measure.default(0),
  height: measure.default(0),
});
export const quoteSchema = z.discriminatedUnion("kind", [passenger, parcel]);
const contact = {
  name,
  phone,
  method: z.enum(["phone", "telegram", "viber", "whatsapp"]).default("phone"),
  username: note.default(""),
  pickupAddress: note.default(""),
  dropoffAddress: note.default(""),
  comments: note.default(""),
  lang: z.enum(languages),
  source: z
    .string()
    .regex(/^[a-z0-9_-]{0,40}$/)
    .default(""),
};
export const orderSchema = z.discriminatedUnion("kind", [
  passenger.extend(contact),
  parcel.extend({
    ...contact,
    recipient: name,
    recipientPhone: phone,
    contents: note.min(2),
  }),
]);
export type QuoteInput = z.infer<typeof quoteSchema>;
export type OrderInput = z.infer<typeof orderSchema>;
export type Kind = QuoteInput["kind"];
const timezone = z
  .string()
  .max(60)
  .refine((value) => {
    try {
      new Intl.DateTimeFormat("en", { timeZone: value });
      return true;
    } catch {
      return false;
    }
  });
export const tripSchema = z.object({
  ...route,
  depart: z.iso.datetime({ offset: true }),
  zone: timezone,
  capacity: integer(1, 30),
  price: fee,
  parcels: z.boolean(),
  stops: z.array(city).max(12),
  status: z.enum(tripStatuses),
});
type TripFields = z.infer<typeof tripSchema>;
export type Status =
  keyof typeof transitions.passenger | keyof typeof transitions.parcel;
export type Event<T = string> = { status: T; at: string };
export type Trip = TripFields & {
  id: string;
  history: Event<TripFields["status"]>[];
};
export type Order = {
  id: string;
  token: string;
  data: OrderInput;
  estimate: Quote;
  final: number | null;
  tripId: string;
  status: Status;
  history: Event<Status>[];
  owner?: string;
  note: string;
  eta: string;
};
export type Quote = {
  base: number;
  pickup: number;
  dropoff: number;
  luggage: number;
  total: number;
  manual: boolean;
  volumetric: number;
  chargeable: number;
};
export const tariffsSchema = z.object({
  passenger: z.record(
    z.string().regex(/^(UA-(IT|DE|PL|FR|AT|CZ|ES)|(IT|DE|PL|FR|AT|CZ|ES)-UA)$/),
    fee,
  ),
  parcel: z.record(
    z.string().regex(/^(UA-(IT|DE|PL|FR|AT|CZ|ES)|(IT|DE|PL|FR|AT|CZ|ES)-UA)$/),
    fee,
  ),
  city: z.record(z.string().regex(/^[A-Za-z]+:[A-Za-z]+$/), fee),
  pickup: fee,
  dropoff: fee,
  luggage: fee,
  minimum: fee,
  documents: fee,
  divisor: integer(1, 100000),
});
export type Tariffs = z.infer<typeof tariffsSchema>;
const secureUrl = z.union([
  z.literal(""),
  z
    .url()
    .refine((value) => ["https:", "viber:"].includes(new URL(value).protocol)),
]);
export const settingsSchema = z.object({
  brand: name,
  phone: z.union([z.literal(""), phone]),
  telegram: secureUrl,
  viber: secureUrl,
  whatsapp: secureUrl,
  website: secureUrl,
  social: secureUrl,
  vehicle: note,
  headline: note,
});
export type Settings = z.infer<typeof settingsSchema>;
export type State = {
  trips: Trip[];
  orders: Order[];
  tariffs: Tariffs;
  settings: Settings;
  seatUsage?: Record<string, number>;
};
export const actionSchema = z.discriminatedUnion("type", [
  z.object({ type: z.literal("order"), id, data: orderSchema }),
  z.object({
    type: z.literal("status"),
    id,
    status: z.enum([
      "PENDING",
      "CONFIRMED",
      "REJECTED",
      "CANCELLED",
      "COMPLETED",
      "RECEIVED",
      "IN_TRANSIT",
      "ARRIVED",
      "DELIVERED",
    ]),
    tripId: z.union([id, z.literal("")]).optional(),
    final: fee.nullable().optional(),
    note: note.optional(),
    eta: z.union([z.iso.date(), z.literal("")]).optional(),
  }),
  z.object({ type: z.literal("trip"), id, data: tripSchema }),
  z.object({ type: z.literal("tariffs"), data: tariffsSchema }),
  z.object({ type: z.literal("settings"), data: settingsSchema }),
]);
export type Action = z.infer<typeof actionSchema>;

export class RuleError extends Error {}
function check(condition: unknown, code: string): asserts condition {
  if (!condition) throw new RuleError(code);
}
export function routeKey(from: City, to: City) {
  const a = cities[from][3],
    b = cities[to][3];
  check((a === "UA") !== (b === "UA"), "routeError");
  return `${a}-${b}`;
}
export function fits(trip: Trip, from: City, to: City) {
  const stops = [trip.from, ...trip.stops, trip.to];
  return stops.includes(from) && stops.indexOf(to) > stops.indexOf(from);
}
export function reserved(state: State, id: string, exclude?: string) {
  if (state.seatUsage && !exclude) return state.seatUsage[id] ?? 0;
  return state.orders.reduce(
    (sum, o) =>
      sum +
      (o.id !== exclude &&
      o.tripId === id &&
      o.data.kind === "passenger" &&
      ["CONFIRMED", "COMPLETED"].includes(o.status)
        ? o.data.count
        : 0),
    0,
  );
}
export const seats = (state: State, trip: Trip) =>
  trip.capacity - reserved(state, trip.id);
export const isBookable = (trip: Trip, now = Date.now()) =>
  trip.status === "SCHEDULED" && Date.parse(trip.depart) > now;
export function calculate(
  state: Pick<State, "trips" | "tariffs">,
  raw: unknown,
): Quote {
  const input = quoteSchema.parse(raw);
  const t = state.tariffs;
  const key = routeKey(input.from, input.to);
  const pickup = input.pickup ? t.pickup : 0,
    dropoff = input.dropoff ? t.dropoff : 0;
  let base = 0,
    luggage = 0,
    volumetric = 0,
    chargeable = 0,
    manual = false;
  if (input.kind === "passenger") {
    const trip = state.trips.find((item) => item.id === input.tripId);
    check(
      !input.tripId || (trip && fits(trip, input.from, input.to)),
      "tripError",
    );
    const rate =
      trip?.price ?? t.city[`${input.from}:${input.to}`] ?? t.passenger[key];
    check(rate !== undefined, "routeError");
    base = rate * input.count;
    luggage = input.luggage * t.luggage;
    manual = input.pet;
  } else {
    check(
      [input.length, input.width, input.height].every((n) => n > 0) ||
        [input.length, input.width, input.height].every((n) => n === 0),
      "dimensionsError",
    );
    volumetric =
      (input.length * input.width * input.height * input.packages) / t.divisor;
    chargeable = Math.max(input.weight, volumetric);
    const rate = t.parcel[key];
    check(rate !== undefined, "routeError");
    manual = input.parcelType === "oversize" || input.weight > 100;
    base =
      input.parcelType === "documents"
        ? t.documents * input.packages
        : Math.max(t.minimum, Math.round(chargeable * rate));
  }
  return {
    base,
    pickup,
    dropoff,
    luggage,
    total: base + pickup + dropoff + luggage,
    manual,
    volumetric,
    chargeable,
  };
}

export function change(
  state: State,
  raw: unknown,
  options: { now?: Date; owner?: string; token?: () => string } = {},
): State {
  const action = actionSchema.parse(raw);
  const now = options.now ?? new Date();
  const at = now.toISOString();
  if (action.type === "tariffs") return { ...state, tariffs: action.data };
  if (action.type === "settings") return { ...state, settings: action.data };
  if (action.type === "order") {
    const existing = state.orders.find((o) => o.id === action.id);
    if (existing) {
      check(
        existing.owner === options.owner &&
          JSON.stringify(existing.data) === JSON.stringify(action.data),
        "duplicateError",
      );
      return state;
    }
    const data = action.data;
    if (data.tripId) {
      const trip = state.trips.find((t) => t.id === data.tripId);
      check(
        trip && isBookable(trip, +now) && fits(trip, data.from, data.to),
        "tripError",
      );
      check(
        data.kind === "passenger"
          ? seats(state, trip) >= data.count
          : trip.parcels,
        "seatsError",
      );
    }
    check(!data.pickup || data.pickupAddress.length >= 3, "addressError");
    check(!data.dropoff || data.dropoffAddress.length >= 3, "addressError");
    const estimate = calculate(state, data);
    const order: Order = {
      id: action.id,
      token: options.token?.() ?? crypto.randomUUID() + crypto.randomUUID(),
      data,
      estimate,
      final: null,
      tripId: data.tripId,
      status: "PENDING",
      history: [{ status: "PENDING", at }],
      owner: options.owner,
      note: "",
      eta: "",
    };
    return { ...state, orders: [order, ...state.orders] };
  }
  if (action.type === "trip") {
    const old = state.trips.find((t) => t.id === action.id),
      value = action.data;
    routeKey(value.from, value.to);
    check(
      new Set([value.from, ...value.stops, value.to]).size ===
        value.stops.length + 2,
      "routeError",
    );
    check(value.capacity >= reserved(state, action.id), "seatsError");
    check(
      old
        ? old.status === value.status ||
            (transitions.trip[old.status] as readonly string[]).includes(
              value.status,
            )
        : value.status === "SCHEDULED" && Date.parse(value.depart) > +now,
      "statusError",
    );
    if (old && value.status !== "CANCELLED") {
      const updated = { ...value, id: old.id, history: old.history };
      check(
        state.orders.every(
          (o) =>
            o.tripId !== old.id ||
            !["CONFIRMED", "RECEIVED", "IN_TRANSIT", "ARRIVED"].includes(
              o.status,
            ) ||
            (fits(updated, o.data.from, o.data.to) &&
              (o.data.kind === "passenger" || value.parcels)),
        ),
        "routeError",
      );
    }
    const trip = {
      ...value,
      id: action.id,
      history:
        old?.status === value.status
          ? old.history
          : [...(old?.history ?? []), { status: value.status, at }],
    };
    const orders =
      value.status === "CANCELLED"
        ? state.orders.map((o): Order => {
            if (o.tripId !== action.id) return o;
            if (
              o.data.kind === "passenger" &&
              ["PENDING", "CONFIRMED"].includes(o.status)
            )
              return {
                ...o,
                status: "CANCELLED",
                history: [...o.history, { status: "CANCELLED", at }],
              };
            return o.data.kind === "parcel" ? { ...o, tripId: "" } : o;
          })
        : state.orders;
    return {
      ...state,
      trips: old
        ? state.trips.map((t) => (t.id === trip.id ? trip : t))
        : [...state.trips, trip],
      orders,
    };
  }
  const old = state.orders.find((o) => o.id === action.id);
  check(old, "notFound");
  const graph = transitions[old.data.kind] as Record<string, readonly string[]>;
  check(
    action.status === old.status || graph[old.status]?.includes(action.status),
    "statusError",
  );
  const tripId = action.tripId ?? old.tripId;
  if (
    old.status !== "PENDING" &&
    old.data.kind === "passenger" &&
    action.status !== old.status &&
    action.status !== "CONFIRMED"
  )
    check(tripId === old.tripId, "tripError");
  if (
    (action.status === "CONFIRMED" && old.data.kind === "passenger") ||
    (tripId && tripId !== old.tripId)
  ) {
    const trip = state.trips.find((t) => t.id === tripId);
    check(trip && fits(trip, old.data.from, old.data.to), "tripError");
    if (old.data.kind === "passenger") {
      if (old.status !== "CONFIRMED" || old.tripId !== tripId)
        check(
          isBookable(trip, +now) &&
            trip.capacity - reserved(state, tripId, old.id) >= old.data.count,
          "seatsError",
        );
    } else check(trip.parcels && trip.status !== "CANCELLED", "tripError");
  }
  const order: Order = {
    ...old,
    status: action.status,
    tripId,
    final: action.final === undefined ? old.final : action.final,
    note: action.note ?? old.note,
    eta: action.eta ?? old.eta,
    history:
      action.status === old.status
        ? old.history
        : [...old.history, { status: action.status, at }],
  };
  return {
    ...state,
    orders: state.orders.map((o) => (o.id === order.id ? order : o)),
  };
}

export function publicOrder(order: Order) {
  return {
    id: order.id,
    reference: order.id.slice(0, 8).toUpperCase(),
    kind: order.data.kind,
    from: order.data.from,
    to: order.data.to,
    status: order.status,
    history: order.history,
    eta: order.eta,
    final: order.final,
  };
}
export function initialState(): State {
  const passenger: Tariffs["passenger"] = {},
    parcel: Tariffs["parcel"] = {};
  for (const [country, [p, c]] of Object.entries(defaultRates))
    for (const key of [`UA-${country}`, `${country}-UA`]) {
      passenger[key] = p;
      parcel[key] = c;
    }
  return {
    trips: [],
    orders: [],
    tariffs: {
      passenger,
      parcel,
      city: {},
      pickup: 1000,
      dropoff: 1500,
      luggage: 2000,
      minimum: 2000,
      documents: 2500,
      divisor: 5000,
    },
    settings: {
      brand: brand.name,
      phone: "",
      telegram: "",
      viber: "",
      whatsapp: "",
      website: "",
      social: "",
      vehicle: "",
      headline: "",
    },
  };
}
const demoId = (n: number) =>
  `a1234567-0000-4000-8000-${String(n).padStart(12, "0")}`;
export function demoState(now = new Date()): State {
  let state = initialState();
  const routes: [City, City, City[]][] = [
    ["Lviv", "Turin", ["Chernivtsi", "Milan"]],
    ["Turin", "Lviv", ["Milan", "Chernivtsi"]],
    ["Chernivtsi", "Milan", ["Lviv", "Verona"]],
    ["Milan", "Kyiv", ["Bergamo", "Lviv"]],
    ["Kyiv", "Rome", ["Lviv", "Bologna"]],
    ["Verona", "Chernivtsi", ["Venice", "Lviv"]],
  ];
  const day = 86400000;
  for (let i = 0; i < 9; i++) {
    const [from, to, stops] = routes[i % routes.length];
    const depart = new Date(+now + (i < 6 ? 2 + i * 3 : -7 * (i - 5)) * day);
    depart.setUTCHours(7 + (i % 3) * 2, 0, 0, 0);
    const status = i < 6 ? "SCHEDULED" : "COMPLETED";
    state.trips.push({
      id: demoId(i + 1),
      from,
      to,
      stops,
      depart: depart.toISOString(),
      zone: cities[from][3] === "UA" ? "Europe/Kyiv" : "Europe/Rome",
      capacity: 8,
      price: 15000 + (i % 3) * 500,
      parcels: true,
      status,
      history: [{ status, at: new Date(+now - (i + 22) * day).toISOString() }],
    });
  }
  for (let i = 0; i < 22; i++) {
    const trip = state.trips[i % 9],
      isPassenger = i < 10;
    const raw = {
      from: trip.from,
      to: trip.to,
      tripId: "",
      name: `Demo ${String(i + 1).padStart(2, "0")}`,
      phone: "+0000000000",
      lang: "uk",
      ...(isPassenger
        ? { kind: "passenger", count: i === 0 ? 3 : (i % 2) + 1 }
        : {
            kind: "parcel",
            weight: 3 + (i % 8),
            packages: 1,
            parcelType: types[i % types.length],
            recipient: "Demo",
            recipientPhone: "+0000000000",
            contents: "Demo",
          }),
    };
    const id = demoId(100 + i);
    state = change(
      state,
      { type: "order", id, data: raw },
      { now: new Date(+now - (i + 1) * 3600000), token: () => `example-${id}` },
    );
    const order = state.orders[0];
    const statuses: Status[] = isPassenger
      ? i < 3
        ? ["CONFIRMED"]
        : i === 7
          ? ["CONFIRMED", "COMPLETED"]
          : i === 8
            ? ["REJECTED"]
            : []
      : (
          [
            [],
            ["CONFIRMED"],
            ["CONFIRMED", "RECEIVED"],
            ["CONFIRMED", "RECEIVED", "IN_TRANSIT"],
            ["CONFIRMED", "RECEIVED", "IN_TRANSIT", "ARRIVED"],
            ["CONFIRMED", "RECEIVED", "IN_TRANSIT", "ARRIVED", "DELIVERED"],
            ["REJECTED"],
            ["CANCELLED"],
          ] as Status[][]
        )[(i - 10) % 8];
    order.tripId = trip.id;
    for (const [index, status] of statuses.entries()) {
      order.status = status;
      order.history.push({
        status,
        at: new Date(+now - (i + 1) * 3600000 + index * 60000).toISOString(),
      });
    }
  }
  return state;
}
