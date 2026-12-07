"use client";
import Link from "next/link";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { type ReactNode, useEffect, useState } from "react";
import {
  ArrowUpRight,
  BusFront,
  CalendarDays,
  ChevronDown,
  Globe2,
  Menu,
  Package,
  PanelTop,
  Send,
  Smartphone,
  X,
} from "lucide-react";
import { brand, type Lang, languages, languageNames } from "../lib/config";
import { t } from "../lib/i18n";
import { href } from "../lib/web";
import { useStore } from "../lib/store";

export type ViewProps = {
  lang: Lang;
  demo: boolean;
  path: string;
  params: Record<string, string>;
};
export function A({
  to,
  lang,
  demo = false,
  extra,
  children,
  className,
}: {
  to: string;
  lang: Lang;
  demo?: boolean;
  extra?: Record<string, string>;
  children: ReactNode;
  className?: string;
}) {
  return (
    <Link href={href(to, lang, demo, extra)} className={className}>
      {children}
    </Link>
  );
}
export function Brand({ lang, demo }: { lang: Lang; demo: boolean }) {
  const { state } = useStore();
  return (
    <A to="/" lang={lang} demo={demo} className="brand">
      <span className="logo" aria-hidden="true">
        <Image src={brand.logo} width={32} height={32} alt="" />
      </span>
      <span>{state.settings.brand || brand.name}</span>
    </A>
  );
}
export const navItems = [
  ["/trips", "trips", CalendarDays],
  ["/passenger", "passenger", BusFront],
  ["/parcel", "parcel", Package],
  ["/contacts", "contacts", Send],
] as const;
export function Language({ lang, demo, path, params }: ViewProps) {
  return (
    <label className="language">
      <Globe2 size={17} aria-hidden="true" />
      <span className="language-current" aria-hidden="true">
        {lang.toUpperCase()}
      </span>
      <select
        aria-label={t(lang, "language")}
        value={lang}
        onChange={(event) => {
          const extra = { ...params };
          delete extra.lang;
          window.location.assign(
            href(path, event.target.value as Lang, demo, extra),
          );
        }}
      >
        {languages.map((l) => (
          <option key={l} value={l}>
            {l.toUpperCase()} · {languageNames[l]}
          </option>
        ))}
      </select>
      <ChevronDown size={13} />
    </label>
  );
}
export function Header(props: ViewProps) {
  const { lang, demo, path } = props;
  const [menu, setMenu] = useState(false);
  return (
    <>
      <header className="nav">
        <div className="shell nav-inner">
          <Brand lang={lang} demo={demo} />
          <nav className={menu ? "nav-links expanded" : "nav-links"}>
            {navItems.map(([url, label]) => (
              <A
                key={url}
                to={url}
                lang={lang}
                demo={demo}
                className={path === url ? "current" : undefined}
              >
                {t(lang, label)}
              </A>
            ))}
          </nav>
          <div className="nav-actions">
            <Language {...props} />
            {demo && (
              <A to="/demo" lang={lang} className="btn quiet desktop-demo">
                {t(lang, "demo")} <ArrowUpRight size={15} />
              </A>
            )}
            <button
              type="button"
              className="iconbtn mobile-menu"
              aria-label={t(lang, "menu")}
              aria-expanded={menu}
              onClick={() => setMenu(!menu)}
            >
              {menu ? <X /> : <Menu />}
            </button>
          </div>
        </div>
      </header>
      {demo && <div className="banner">{t(lang, "demoNotice")}</div>}
    </>
  );
}
export function Footer({ lang, demo }: Pick<ViewProps, "lang" | "demo">) {
  return (
    <footer>
      <div className="shell footer-inner">
        <Brand lang={lang} demo={demo} />
        <nav>
          {(demo
            ? ([
                ["/demo", "center"],
                ["/bot", "bot"],
                ["/miniapp", "mini"],
                ["/driver", "driver"],
                ["/privacy", "privacy"],
              ] as const)
            : ([
                ["/privacy", "privacy"],
                ["/driver", "driver"],
              ] as const)
          ).map(([url, key]) => (
            <A key={url} to={url} lang={lang} demo={demo}>
              {t(lang, key)}
            </A>
          ))}
        </nav>
      </div>
    </footer>
  );
}
export function BottomNav({ lang, demo }: Pick<ViewProps, "lang" | "demo">) {
  return (
    <nav className="bottom-nav">
      <A to="/passenger" lang={lang} demo={demo}>
        <BusFront size={18} />
        {t(lang, "passenger")}
      </A>
      <A to="/parcel" lang={lang} demo={demo}>
        <Package size={18} />
        {t(lang, "parcel")}
      </A>
      <A to="/trips" lang={lang} demo={demo}>
        <CalendarDays size={18} />
        {t(lang, "trips")}
      </A>
      <A to={demo ? "/demo" : "/contacts"} lang={lang} demo={demo}>
        {demo ? <PanelTop size={18} /> : <Send size={18} />}{" "}
        {t(lang, demo ? "demo" : "contacts")}
      </A>
    </nav>
  );
}
export function Loader({ lang }: { lang: Lang }) {
  const { ready, loadError, reload } = useStore();
  if (loadError)
    return (
      <div className="feedback error" role="alert">
        {t(lang, loadError === "unauthorized" ? "unauthorized" : "unavailable")}{" "}
        <button className="btn quiet" onClick={() => void reload()}>
          {t(lang, "retry")}
        </button>
      </div>
    );
  if (!ready)
    return (
      <p role="status" className="loading">
        {t(lang, "loading")}
      </p>
    );
  return null;
}
export function Heading({
  children,
  description,
}: {
  children: ReactNode;
  description?: ReactNode;
}) {
  return (
    <div className="page-heading">
      <h1>{children}</h1>
      {description && <p>{description}</p>}
    </div>
  );
}
export function Field({
  label,
  children,
}: {
  label: string;
  children: ReactNode;
}) {
  return (
    <label className="field">
      <span>{label}</span>
      {children}
    </label>
  );
}
export const demoCards = [
  ["/", "website", PanelTop],
  ["/bot", "bot", Send],
  ["/miniapp", "mini", Smartphone],
  ["/driver", "driver", BusFront],
] as const;
export function TopBack({ path }: { path: string }) {
  const router = useRouter();
  useEffect(() => {
    const back = window.Telegram?.WebApp?.BackButton;
    if (path === "/miniapp") {
      back?.hide();
      return;
    }
    const listener = () => {
      router.push("/miniapp" + window.location.search);
    };
    back?.show();
    back?.onClick(listener);
    return () => {
      back?.offClick(listener);
      back?.hide();
    };
  }, [path, router]);
  return null;
}
