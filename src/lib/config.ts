export const brand = {
  name: "ANDRII TRANS",
  theme: { navy: "#102B40", blue: "#229ED9", yellow: "#FFCC47" },
  hero: "/route.webp",
  logo: "/icon.svg",
  seats: 8,
  zone: "Europe/Kyiv",
};
export const languages = ["uk", "ru", "it"] as const;
export type Lang = (typeof languages)[number];
export const languageNames = {
  uk: "Українська",
  ru: "Русский",
  it: "Italiano",
};
export const countries = [
  "UA",
  "IT",
  "DE",
  "PL",
  "FR",
  "AT",
  "CZ",
  "ES",
] as const;
export const cities = {
  Kyiv: ["Київ", "Киев", "Kyiv", "UA"],
  Lviv: ["Львів", "Львов", "Leopoli", "UA"],
  Chernivtsi: ["Чернівці", "Черновцы", "Černivci", "UA"],
  Ivano: ["Івано-Франківськ", "Ивано-Франковск", "Ivano-Frankivsk", "UA"],
  Ternopil: ["Тернопіль", "Тернополь", "Ternopil", "UA"],
  Uzhhorod: ["Ужгород", "Ужгород", "Užhorod", "UA"],
  Turin: ["Турин", "Турин", "Torino", "IT"],
  Milan: ["Мілан", "Милан", "Milano", "IT"],
  Verona: ["Верона", "Верона", "Verona", "IT"],
  Venice: ["Венеція", "Венеция", "Venezia", "IT"],
  Bologna: ["Болонья", "Болонья", "Bologna", "IT"],
  Florence: ["Флоренція", "Флоренция", "Firenze", "IT"],
  Rome: ["Рим", "Рим", "Roma", "IT"],
  Bergamo: ["Бергамо", "Бергамо", "Bergamo", "IT"],
  Berlin: ["Берлін", "Берлин", "Berlino", "DE"],
  Warsaw: ["Варшава", "Варшава", "Varsavia", "PL"],
  Paris: ["Париж", "Париж", "Parigi", "FR"],
  Vienna: ["Відень", "Вена", "Vienna", "AT"],
  Prague: ["Прага", "Прага", "Praga", "CZ"],
  Madrid: ["Мадрид", "Мадрид", "Madrid", "ES"],
} as const;
export type City = keyof typeof cities;
export const cityIds = Object.keys(cities) as [City, ...City[]];
export const cityName = (city: City, lang: Lang) =>
  cities[city][languages.indexOf(lang)];
export const defaultRates = {
  IT: [15000, 250],
  DE: [12000, 220],
  PL: [7000, 180],
  FR: [18000, 300],
  AT: [12000, 220],
  CZ: [10000, 200],
  ES: [22000, 350],
} as const;
export const locale = { uk: "uk-UA", ru: "ru-RU", it: "it-IT" };
export const money = (cents: number, lang: Lang) =>
  new Intl.NumberFormat(locale[lang], {
    style: "currency",
    currency: "EUR",
  }).format(cents / 100);
export const date = (value: string, lang: Lang, timeZone = brand.zone) =>
  new Intl.DateTimeFormat(locale[lang], {
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
    timeZone,
  }).format(new Date(value));
