"use client";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  useSyncExternalStore,
  type ReactNode,
} from "react";
import {
  change,
  demoState,
  initialState,
  type Action,
  type State,
  type Order,
  type QuoteInput,
  type Quote,
  calculate,
  publicOrder,
} from "./domain";
import type { Lang } from "./config";

const storageKey = "transfer-demo-v1";
const empty = initialState();
type Session = {
  state: State;
  ids: string[];
  notices: string[];
  subscriptions: string[];
};
let stored: string | null | undefined;
let snapshot: Session;
const listeners = new Set<() => void>();
function subscribe(listener: () => void) {
  listeners.add(listener);
  window.addEventListener("storage", listener);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", listener);
  };
}
function getSession() {
  const raw = localStorage.getItem(storageKey);
  if (raw !== stored) {
    try {
      snapshot = raw
        ? JSON.parse(raw)
        : { state: demoState(), ids: [], notices: [], subscriptions: [] };
    } catch {
      snapshot = {
        state: demoState(),
        ids: [],
        notices: [],
        subscriptions: [],
      };
    }
    stored = raw;
  }
  return snapshot;
}
function persist(value: Session) {
  localStorage.setItem(storageKey, JSON.stringify(value));
  listeners.forEach((listener) => listener());
}
function reset() {
  localStorage.removeItem(storageKey);
  stored = undefined;
  listeners.forEach((listener) => listener());
}
type PublicOrder = ReturnType<typeof publicOrder>;
export async function api<T>(path: string, body?: unknown): Promise<T> {
  const response = await fetch("/api/" + path, {
    method: body === undefined ? "GET" : "POST",
    headers:
      body === undefined ? undefined : { "Content-Type": "application/json" },
    body: body === undefined ? undefined : JSON.stringify(body),
    cache: "no-store",
  });
  const data = await response.json();
  if (!response.ok) throw new Error(data.error ?? "unavailable");
  return data;
}
type Store = {
  state: State;
  demo: boolean;
  ready: boolean;
  loadError: string;
  authorized: boolean;
  customer: boolean;
  reload: () => Promise<void>;
  apply: (action: Action) => Promise<Pick<Order, "id" | "token"> | undefined>;
  quote: (input: QuoteInput) => Promise<Quote>;
  orders: PublicOrder[];
  notices: string[];
  reset: () => void;
  subscription: (route: string, enabled: boolean) => Promise<void>;
  subscriptions: string[];
};
const Context = createContext<Store | null>(null);
export const useStore = () => useContext(Context)!;
declare global {
  interface Window {
    Telegram?: {
      WebApp?: {
        initData: string;
        ready: () => void;
        expand: () => void;
        themeParams?: Record<string, string>;
        BackButton?: {
          show: () => void;
          hide: () => void;
          onClick: (fn: () => void) => void;
          offClick: (fn: () => void) => void;
        };
      };
    };
  }
}
type Remote = {
  state: State;
  authorized: boolean;
  customer: boolean;
  orders: PublicOrder[];
  subscriptions: string[];
};
export function StoreProvider({
  demo,
  driver,
  mini,
  lang,
  source,
  children,
}: {
  demo: boolean;
  driver: boolean;
  mini: boolean;
  lang: Lang;
  source?: string;
  children: ReactNode;
}) {
  const session = useSyncExternalStore(subscribe, getSession, () => null);
  const [remote, setRemote] = useState<Remote | null>(null);
  const [loadError, setLoadError] = useState("");
  useEffect(() => {
    if (source && /^[a-z0-9_-]{1,40}$/i.test(source))
      sessionStorage.setItem("transfer-source", source.toLowerCase());
  }, [source]);
  const reload = useCallback(async () => {
    if (demo) return;
    try {
      setRemote(await api<Remote>("state" + (driver ? "?driver=1" : "")));
      setLoadError("");
    } catch (error) {
      setLoadError(error instanceof Error ? error.message : "unavailable");
    }
  }, [demo, driver]);
  useEffect(() => {
    let mounted = true;
    async function init() {
      if (mini) {
        if (!demo && !window.Telegram?.WebApp) {
          try {
            await new Promise<void>((resolve, reject) => {
              const script = document.createElement("script");
              script.src = "https://telegram.org/js/telegram-web-app.js";
              script.onload = () => resolve();
              script.onerror = () => reject(new Error("unavailable"));
              document.head.append(script);
            });
          } catch {
            /* Browser preview remains available. */
          }
        }
        if (!mounted) return;
        const tg = window.Telegram?.WebApp;
        if (!demo && !tg?.initData) {
          const url = new URL(window.location.href);
          url.searchParams.set("demo", "1");
          window.location.replace(url.href);
          return;
        }
        tg?.ready();
        tg?.expand();
        for (const [key, value] of Object.entries(tg?.themeParams ?? {}))
          if (/^#[a-f\d]{6}$/i.test(value))
            document.documentElement.style.setProperty(
              "--tg-" + key.replaceAll("_", "-"),
              value,
            );
        if (tg?.initData && !demo)
          try {
            await api("mini-auth", { data: tg.initData });
          } catch {
            setLoadError("unauthorized");
            return;
          }
      }
      await reload();
    }
    void init();
    const refresh = () => void reload();
    window.addEventListener("focus", refresh);
    const timer = demo ? undefined : window.setInterval(refresh, 20000);
    return () => {
      mounted = false;
      window.removeEventListener("focus", refresh);
      window.clearInterval(timer);
    };
  }, [demo, mini, reload]);
  const state = (demo ? session?.state : remote?.state) ?? empty;
  const apply = async (action: Action) => {
    if (!demo) {
      const result = await api<{ order?: Pick<Order, "id" | "token"> }>(
        action.type === "order" ? "orders" : "driver-action",
        action,
      );
      await reload();
      return result.order;
    }
    const current = getSession();
    const next = change(current.state, action);
    const ids =
      action.type === "order" && !current.ids.includes(action.id)
        ? [action.id, ...current.ids]
        : current.ids;
    const notices =
      action.type === "status" || action.type === "trip"
        ? [
            (action.type === "status" ? action.status : action.data.status) +
              ":" +
              action.id,
            ...current.notices,
          ].slice(0, 20)
        : current.notices;
    persist({ ...current, state: next, ids, notices });
    return "id" in action
      ? next.orders.find((order) => order.id === action.id)
      : undefined;
  };
  const subscription = async (route: string, enabled: boolean) => {
    if (!demo) {
      await api("subscription", { route, enabled, lang });
      await reload();
      return;
    }
    const current = getSession();
    const values = new Set(current.subscriptions);
    if (enabled) values.add(route);
    else values.delete(route);
    persist({ ...current, subscriptions: [...values] });
  };
  const value: Store = {
    state,
    demo,
    ready: demo ? !!session : !!remote,
    loadError,
    authorized: demo || !!remote?.authorized,
    customer: demo || !!remote?.customer,
    reload,
    apply,
    quote: async (input) =>
      demo ? calculate(getSession().state, input) : api<Quote>("quote", input),
    orders: demo
      ? state.orders
          .filter((order) => session?.ids.includes(order.id))
          .map(publicOrder)
      : (remote?.orders ?? []),
    notices: demo ? (session?.notices ?? []) : [],
    reset,
    subscription,
    subscriptions: demo
      ? (session?.subscriptions ?? [])
      : (remote?.subscriptions ?? []),
  };
  return <Context.Provider value={value}>{children}</Context.Provider>;
}
