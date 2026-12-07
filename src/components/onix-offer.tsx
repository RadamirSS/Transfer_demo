"use client";

import Image from "next/image";
import { useState } from "react";
import {
  ArrowRight,
  ArrowUpRight,
  BusFront,
  CalendarDays,
  Check,
  LayoutDashboard,
  MapPin,
  Monitor,
  Package,
  RotateCcw,
  Send,
  Smartphone,
} from "lucide-react";
import { brand } from "../lib/config";
import { t } from "../lib/i18n";
import { offerCopy, onixContact, onixMessengers } from "../lib/offer";
import { useStore } from "../lib/store";
import { A, Language, type ViewProps } from "./ui";
import styles from "./onix-offer.module.css";

const demos = [
  { path: "/", icon: Monitor },
  { path: "/bot", icon: Send },
  { path: "/miniapp", icon: Smartphone },
  { path: "/driver", icon: LayoutDashboard },
] as const;
const scenarios = [
  {
    start: "/passenger",
    finish: "/driver/requests",
    finishParams: { status: "PENDING" },
    icon: CalendarDays,
  },
  {
    start: "/bot",
    startParams: { mode: "parcel" },
    finish: "/driver/parcels",
    icon: Package,
  },
] as const;

function MessengerLinks() {
  return (
    <div className={styles.messengers}>
      {onixMessengers.map(({ name, label, href }) => (
        <a className={styles.messenger} href={href} key={name}>
          <strong>{name}</strong>
          <span>{label}</span>
        </a>
      ))}
    </div>
  );
}

export function OnixOffer(props: ViewProps) {
  const { lang } = props;
  const text = offerCopy[lang];
  const { reset } = useStore();
  const [resetDone, setResetDone] = useState(false);

  return (
    <div className={styles.offer} id="top">
      <header className={styles.header}>
        <div className={styles.wrap + " " + styles.headerRow}>
          <a className={styles.wordmark} href="#top" aria-label="ONIX">
            ONI<span>X</span>
          </a>
          <nav className={styles.nav}>
            <a href="#services">{text.navServices}</a>
            <a href="#demos">{text.navDemo}</a>
          </nav>
          <Language {...props} demo={false} />
          <a className={styles.headerCta} href="#contact">
            {text.discuss} <ArrowUpRight size={17} />
          </a>
        </div>
        <div className={styles.wrap + " " + styles.contactBar}>
          <MessengerLinks />
        </div>
      </header>

      <main>
        <section className={styles.hero} aria-labelledby="offer-title">
          <div className={styles.wrap + " " + styles.heroGrid}>
            <div className={styles.heroText}>
              <h1 id="offer-title">{text.title}</h1>
              <p>{text.lead}</p>
              <section
                id="demos"
                className={styles.demoLaunch}
                aria-labelledby="demo-launch-title"
              >
                <h2 id="demo-launch-title">{text.tryDemo}</h2>
                <p>{text.demoLaunchHint}</p>
                <div className={styles.demoLaunchGrid}>
                  {demos.map(({ path, icon: Icon }, index) => (
                    <A
                      to={path}
                      lang={lang}
                      demo
                      key={path}
                      className={styles.demoLaunchLink}
                    >
                      <Icon size={20} aria-hidden="true" />
                      <span>{text.demoLaunchLabels[index]}</span>
                      <ArrowRight size={17} aria-hidden="true" />
                    </A>
                  ))}
                </div>
              </section>
            </div>
            <div className={styles.heroVisual}>
              <Image
                src={brand.hero}
                alt={text.imageAlt}
                fill
                preload
                sizes="(max-width: 760px) calc(100vw - 32px), (max-width: 1180px) 50vw, 600px"
              />
              <div className={styles.heroTicket}>
                <div className={styles.ticketIcon}>
                  <BusFront size={22} />
                </div>
                <div>
                  <p>{text.previewTag}</p>
                  <strong>{text.previewRoute}</strong>
                </div>
                <span>{text.previewStatus}</span>
              </div>
            </div>
          </div>
        </section>

        <section
          id="services"
          className={styles.wrap + " " + styles.section}
          aria-labelledby="services-title"
        >
          <div className={styles.sectionIntro}>
            <h2 id="services-title">{text.servicesTitle}</h2>
            <p>{text.servicesLead}</p>
          </div>
          <div className={styles.modules}>
            {demos.map(({ path, icon: Icon }, index) => {
              const offering = text.modules[index];
              return (
                <article className={styles.module} key={path}>
                  <span className={styles.moduleIcon}>
                    <Icon size={24} />
                  </span>
                  <h3>{offering.title}</h3>
                  <p>{offering.body}</p>
                  <A to={path} lang={lang} demo className={styles.moduleLink}>
                    {offering.action} <ArrowUpRight size={18} />
                  </A>
                </article>
              );
            })}
          </div>
        </section>

        <section className={styles.demoSection} aria-labelledby="demos-title">
          <div className={styles.wrap + " " + styles.section}>
            <div className={styles.sectionIntro}>
              <h2 id="demos-title">{text.demoTitle}</h2>
              <p>{text.demoLead}</p>
            </div>
            <div className={styles.scenarios}>
              {scenarios.map((scenario, index) => {
                const description = text.scenarios[index];
                const Icon = scenario.icon;
                return (
                  <article className={styles.scenario} key={scenario.start}>
                    <span className={styles.scenarioIcon}>
                      <Icon size={25} />
                    </span>
                    <h3>{description.title}</h3>
                    <p>{description.body}</p>
                    <div className={styles.actions}>
                      <A
                        to={scenario.start}
                        lang={lang}
                        demo
                        extra={
                          "startParams" in scenario
                            ? scenario.startParams
                            : undefined
                        }
                        className={styles.lightButton}
                      >
                        {description.start} <ArrowRight size={18} />
                      </A>
                      <A
                        to={scenario.finish}
                        lang={lang}
                        demo
                        extra={
                          "finishParams" in scenario
                            ? scenario.finishParams
                            : undefined
                        }
                        className={styles.scenarioLink}
                      >
                        {description.finish} <ArrowRight size={18} />
                      </A>
                    </div>
                  </article>
                );
              })}
            </div>
            <div className={styles.demoTools}>
              <A
                to="/calculator"
                lang={lang}
                demo
                className={styles.scenarioLink}
              >
                {text.calculator} <ArrowUpRight size={17} />
              </A>
              <button
                type="button"
                className={styles.reset}
                onClick={() => {
                  reset();
                  localStorage.removeItem("transfer-demo-inquiries");
                  sessionStorage.removeItem("transfer-bot-chat");
                  setResetDone(true);
                }}
              >
                <RotateCcw size={16} /> {t(lang, "reset")}
              </button>
              {resetDone && (
                <span className={styles.resetStatus} role="status">
                  <Check size={17} /> {text.resetDone}
                </span>
              )}
            </div>
            <p className={styles.demoNote}>{text.demoNote}</p>
          </div>
        </section>

        <section
          className={styles.wrap + " " + styles.section}
          aria-labelledby="launch-title"
        >
          <div className={styles.sectionIntro}>
            <h2 id="launch-title">{text.launchTitle}</h2>
          </div>
          <ol className={styles.steps}>
            {text.steps.map((step) => (
              <li key={step.title}>
                <h3>{step.title}</h3>
                <p>{step.body}</p>
              </li>
            ))}
          </ol>
          <aside
            className={styles.contact}
            id="contact"
            aria-labelledby="contact-title"
          >
            <MapPin
              className={styles.contactMark}
              size={145}
              aria-hidden="true"
            />
            <div>
              <h2 id="contact-title">{text.contactTitle}</h2>
              <p>{text.contactBody}</p>
            </div>
            <div className={styles.actions}>
              <MessengerLinks />
              <a className={styles.contactLink} href={onixContact.form}>
                {text.form} <ArrowUpRight size={18} />
              </a>
            </div>
          </aside>
        </section>
      </main>

      <footer className={styles.footer}>
        <div className={styles.wrap + " " + styles.footerRow}>
          <a
            className={styles.wordmark}
            href={onixContact.site}
            aria-label="ONIX"
          >
            ONI<span>X</span>
          </a>
          <a href="#services">{text.navServices}</a>
          <a href="#demos">{text.navDemo}</a>
          <a href="#contact">{text.discuss}</a>
        </div>
      </footer>
    </div>
  );
}
