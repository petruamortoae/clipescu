// Cities on the fan map (shared PRD, section 24.4). Pure.
// The outline is public/geo/romania.json (Natural Earth 1:50m, public domain).

export type City = { name: string; lat: number; lng: number };

export const CITIES: City[] = [
  { name: "București", lat: 44.43, lng: 26.1 },
  { name: "Cluj-Napoca", lat: 46.77, lng: 23.6 },
  { name: "Iași", lat: 47.16, lng: 27.59 },
  { name: "Timișoara", lat: 45.76, lng: 21.23 },
  { name: "Constanța", lat: 44.18, lng: 28.63 },
  { name: "Craiova", lat: 44.32, lng: 23.8 },
  { name: "Brașov", lat: 45.65, lng: 25.61 },
  { name: "Galați", lat: 45.44, lng: 28.05 },
  { name: "Ploiești", lat: 44.94, lng: 26.02 },
  { name: "Oradea", lat: 47.05, lng: 21.92 },
  { name: "Sibiu", lat: 45.8, lng: 24.15 },
  { name: "Arad", lat: 46.19, lng: 21.31 },
  { name: "Pitești", lat: 44.86, lng: 24.87 },
  { name: "Bacău", lat: 46.57, lng: 26.91 },
  { name: "Târgu Mureș", lat: 46.54, lng: 24.56 },
  { name: "Baia Mare", lat: 47.66, lng: 23.58 },
  { name: "Suceava", lat: 47.65, lng: 26.26 },
  { name: "Buzău", lat: 45.15, lng: 26.82 },
];

const plain = (name: string) =>
  name.normalize("NFD").replace(/\p{M}/gu, "").trim().toLowerCase();
const NAMES = new Map(CITIES.map(({ name }) => [plain(name), name]));

/** "Bucuresti" and "București" are one city. Unknown cities keep their name. */
export const cityName = (name: string) => NAMES.get(plain(name)) ?? name.trim();

const list = new Intl.ListFormat("ro-RO", { type: "conjunction" });

/** "București, Cluj-Napoca și Iași" */
export const joinCities = (names: string[]) => list.format(names);
