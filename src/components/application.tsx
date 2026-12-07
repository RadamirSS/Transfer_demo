"use client";
import { StoreProvider } from "../lib/store";
import { t } from "../lib/i18n";
import { A, BottomNav, Footer, Header, Heading, type ViewProps } from "./ui";
import { Contacts, Home, PublicService, TripList } from "./public";
import { OrderFlow } from "./order";
import { Driver } from "./driver";
import {
  BotPreview,
  MiniHome,
  MiniOrders,
  MiniProfile,
  MiniShell,
  Tracking,
} from "./demo";
import { OnixOffer } from "./onix-offer";

export function Application(props: ViewProps) {
  const { path, demo, lang, params } = props;
  const mini = path.startsWith("/miniapp");
  const driver = path.startsWith("/driver");
  const base = mini ? path.slice(8) || "/" : path;
  const offer = path === "/demo";
  let content;
  if (driver) {
    const slug = path.split("/")[2];
    content = (
      <Driver
        {...props}
        key={path + ":" + JSON.stringify(params)}
        page={
          slug === "requests" ||
          slug === "parcels" ||
          slug === "trips" ||
          slug === "prices" ||
          slug === "settings"
            ? slug
            : "dashboard"
        }
      />
    );
  } else if (offer) content = <OnixOffer {...props} />;
  else if (path === "/bot") content = <BotPreview {...props} />;
  else if (base === "/trips" || base.startsWith("/trip/"))
    content = (
      <main className="shell section">
        <Heading>{t(lang, "nextTrips")}</Heading>
        <TripList
          lang={lang}
          demo={demo}
          mini={mini}
          selected={base.split("/")[2]}
        />
      </main>
    );
  else if (base === "/passenger" || base === "/parcel")
    content = (
      <PublicService
        {...props}
        kind={base === "/parcel" ? "parcel" : "passenger"}
      />
    );
  else if (base === "/calculator")
    content = (
      <main className="shell section">
        <Heading>{t(lang, "calculator")}</Heading>
        <OrderFlow
          {...props}
          initialKind={params.kind === "parcel" ? "parcel" : "passenger"}
          mode="quote"
        />
      </main>
    );
  else if (base === "/track") content = <Tracking {...props} />;
  else if (base === "/contacts") content = <Contacts {...props} />;
  else if (base === "/privacy")
    content = (
      <main className="shell section narrow">
        <Heading>{t(lang, "privacy")}</Heading>
        <p>{t(lang, "privacyCopy")}</p>
        {demo && <p>{t(lang, "demoNotice")}</p>}
        <A to="/contacts" lang={lang} demo={demo} className="textlink">
          {t(lang, "contacts")}
        </A>
      </main>
    );
  else if (mini && base === "/orders") content = <MiniOrders {...props} />;
  else if (mini && base === "/profile") content = <MiniProfile {...props} />;
  else if (mini) content = <MiniHome {...props} />;
  else
    content = (
      <main>
        <Home {...props} />
      </main>
    );
  return (
    <StoreProvider
      demo={demo}
      driver={driver}
      mini={mini}
      lang={lang}
      source={params.source ?? params.utm_source}
    >
      {offer ? (
        content
      ) : mini ? (
        <MiniShell {...props}>{content}</MiniShell>
      ) : (
        <>
          <Header {...props} />
          {content}
          <Footer {...props} />
          <BottomNav {...props} />
        </>
      )}
    </StoreProvider>
  );
}
