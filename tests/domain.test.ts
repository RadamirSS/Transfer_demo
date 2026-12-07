import { describe, expect, it } from "vitest";
import {
  calculate,
  change,
  demoState,
  initialState,
  publicOrder,
  seats,
} from "../src/lib/domain";
import { advance, prompt, startFlow } from "../src/lib/conversation";
import { dateInput, utcDate } from "../src/lib/web";
import { t } from "../src/lib/i18n";

const now = new Date("2031-02-01T10:00:00Z");
const route = { from: "Lviv", to: "Turin" } as const;
const person = {
  ...route,
  kind: "passenger",
  count: 1,
  name: "Demo Example",
  phone: "+0000000000",
  lang: "uk",
} as const;
const parcel = {
  ...route,
  kind: "parcel",
  weight: 5,
  packages: 1,
  parcelType: "standard",
  name: "Demo Example",
  phone: "+0000000000",
  recipient: "Demo Recipient",
  recipientPhone: "+0000000001",
  contents: "Books",
  lang: "uk",
} as const;
const order = (data: unknown, id = crypto.randomUUID()) => ({
  type: "order",
  id,
  data,
});
describe("authoritative pricing and validated mutations", () => {
  it("uses integer cents, directional rates, city overrides and surcharges", () => {
    const s = initialState();
    s.tariffs.passenger["IT-UA"] = 11000;
    expect(
      calculate(s, {
        ...person,
        count: 2,
        pickup: true,
        dropoff: true,
        luggage: 1,
      }).total,
    ).toBe(34500);
    expect(calculate(s, { ...person, from: "Turin", to: "Lviv" }).total).toBe(
      11000,
    );
    s.tariffs.city["Lviv:Turin"] = 9999;
    expect(calculate(s, { ...person, pet: true })).toMatchObject({
      total: 9999,
      manual: true,
    });
  });
  it("uses rated volumetric weight per package, minimums and documents", () => {
    const s = initialState();
    expect(calculate(s, parcel).total).toBe(2000);
    expect(
      calculate(s, {
        ...parcel,
        weight: 30,
        length: 50,
        width: 50,
        height: 50,
        packages: 2,
        dropoff: true,
      }),
    ).toMatchObject({ volumetric: 50, chargeable: 50, total: 14000 });
    expect(
      calculate(s, { ...parcel, parcelType: "documents", packages: 2 }).total,
    ).toBe(5000);
    expect(calculate(s, { ...parcel, parcelType: "oversize" }).manual).toBe(
      true,
    );
    expect(() => calculate(s, { ...parcel, weight: -1 })).toThrow();
    expect(() => calculate(s, { ...parcel, length: 2 })).toThrow(
      "dimensionsError",
    );
    expect(() => calculate(s, { ...person, to: "Kyiv" })).toThrow("routeError");
  });
  it("persists immutable price snapshots and treats exact retries idempotently", () => {
    const req = order(person);
    const s = change(initialState(), req);
    const next = change(s, {
      type: "tariffs",
      data: {
        ...s.tariffs,
        passenger: { ...s.tariffs.passenger, "UA-IT": 12000 },
      },
    });
    expect(next.orders[0].estimate.total).toBe(15000);
    expect(change(next, req)).toBe(next);
    expect(() =>
      change(next, { ...req, data: { ...person, count: 2 } }),
    ).toThrow("duplicateError");
    const parcelState = change(next, order(parcel));
    expect(new Set(parcelState.orders.map((o) => o.token)).size).toBe(2);
  });
  it("reserves and releases seats and guards capacity and transitions", () => {
    const state = demoState(now);
    const [trip] = state.trips;
    const free = seats(state, trip);
    const req = order({ ...person, tripId: trip.id, count: free });
    const pending = change(state, req, { now });
    expect(seats(pending, trip)).toBe(free);
    const second = order({ ...person, tripId: trip.id });
    const two = change(pending, second, { now });
    const confirmed = change(
      two,
      { type: "status", id: req.id, status: "CONFIRMED" },
      { now },
    );
    expect(seats(confirmed, trip)).toBe(0);
    expect(() =>
      change(
        confirmed,
        { type: "status", id: second.id, status: "CONFIRMED" },
        { now },
      ),
    ).toThrow("seatsError");
    expect(() =>
      change(
        confirmed,
        { type: "trip", id: trip.id, data: { ...trip, capacity: 7 } },
        { now },
      ),
    ).toThrow("seatsError");
    const cancelled = change(
      confirmed,
      { type: "status", id: req.id, status: "CANCELLED" },
      { now },
    );
    expect(seats(cancelled, trip)).toBe(free);
    const closed = change(
      cancelled,
      { type: "trip", id: trip.id, data: { ...trip, status: "CANCELLED" } },
      { now },
    );
    expect(closed.orders.find((o) => o.id === second.id)?.status).toBe(
      "CANCELLED",
    );
    expect(() =>
      change(
        closed,
        { type: "status", id: second.id, status: "CONFIRMED" },
        { now },
      ),
    ).toThrow("statusError");
  });
  it("supports new trips, parcel lifecycle and private tracking projection", () => {
    const state = demoState(now);
    const id = crypto.randomUUID();
    let next = change(
      state,
      { type: "trip", id, data: { ...state.trips[0], capacity: 3 } },
      { now },
    );
    expect(next.trips.some((trip) => trip.id === id)).toBe(true);
    const req = order(parcel);
    next = change(next, req, { now });
    expect(() =>
      change(next, { type: "status", id: req.id, status: "RECEIVED" }, { now }),
    ).toThrow("statusError");
    for (const status of [
      "CONFIRMED",
      "RECEIVED",
      "IN_TRANSIT",
      "ARRIVED",
      "DELIVERED",
    ]) {
      next = change(
        next,
        {
          type: "status",
          id: req.id,
          status,
          tripId: id,
          eta: "2031-02-12",
          note: "private",
        },
        { now },
      );
    }
    const result = publicOrder(next.orders[0]);
    expect(result.history).toHaveLength(6);
    expect(result).toMatchObject({ status: "DELIVERED", eta: "2031-02-12" });
    expect(JSON.stringify(result)).not.toMatch(
      /Demo Example|Demo Recipient|private|000000000/,
    );
  });
});
describe("conversation and localization", () => {
  it("walks an Italian parcel flow with inline options, validation, and confirmation", () => {
    const state = initialState();
    let flow = startFlow("parcel");
    expect(prompt(flow, state, "it").text).toBe("Da");
    for (const input of [
      "Lviv",
      "Turin",
      "!skip",
      "standard",
      "2",
      "wrong",
      "2",
      "!skip",
      "!skip",
      "!skip",
      "no",
      "no",
      "Mario Demo",
      "+0000000000",
      "phone",
      "Anna Demo",
      "+0000000001",
      "Libri",
      "!skip",
    ]) {
      const result = advance(flow, input, state, "it");
      if (input === "wrong") expect(result.flow.step).toBe(flow.step);
      flow = result.flow;
    }
    expect(advance(flow, "!confirm", state, "it").reply.action).toMatchObject({
      type: "order",
      data: { kind: "parcel", lang: "it", packages: 2 },
    });
    expect(advance(flow, "!back", state, "it").flow.step).toBe(flow.step - 1);
  });
  it("changes languages and converts daylight-saving-aware local timestamps", () => {
    expect(t("ru", "book")).toBe("Забронировать поездку");
    expect(t("it", "track")).toBe("Segui l’ordine");
    expect(utcDate("2031-07-12T10:00", "Europe/Rome")).toBe(
      "2031-07-12T08:00:00.000Z",
    );
    expect(dateInput("2031-07-12T08:00:00.000Z", "Europe/Rome")).toBe(
      "2031-07-12T10:00",
    );
    expect(() => utcDate("2026-03-29T02:30", "Europe/Rome")).toThrow("invalid");
  });
});
