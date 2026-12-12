// The team's trophies (shared PRD, section 26). Source of truth: docs/Clipescu-Trofee.xlsx,
// read into the database by scripts/import-achievements.ts. This table is its fallback, and the
// icons and tier names come from here so that they need no query.

export const CATEGORIES = {
  creativitate: "Creativitate", competitie: "Competiție", public: "Public",
  loialitate: "Loialitate", speciale: "Speciale",
} as const;
export type Category = keyof typeof CATEGORIES;

/** Index 0 to 5, as in `clipper_achievements.tier`. From Epic up the icons move. */
export const TIERS = [
  { key: "comun", name: "Comun", color: "var(--color-tier-comun)" },
  { key: "neobisnuit", name: "Neobișnuit", color: "var(--color-tier-neobisnuit)" },
  { key: "rar", name: "Rar", color: "var(--color-tier-rar)" },
  { key: "epic", name: "Epic", color: "var(--color-tier-epic)" },
  { key: "legendar", name: "Legendar", color: "var(--color-tier-legendar)" },
  { key: "exclusiv", name: "Exclusiv", color: "var(--color-tier-exclusiv)" },
] as const;
export const EPIC = 3;

type Entry = {
  category: Category; title: string; indicator: string; metric: string; thresholds: number[];
  symbol: string; entry?: string;
};

export const CATALOGUE = {
  "primul-cut": { category: "creativitate", title: "Primul Cut", metric: "approved_clips",
    indicator: "Clipuri aprobate în total", thresholds: [1, 3, 5, 10, 25, 50], symbol: "Foarfecă și peliculă" },
  "din-prima": { category: "creativitate", title: "Din Prima", metric: "first_pass_clips",
    indicator: "Clipuri aprobate din prima încercare, în total", thresholds: [5, 10, 20, 40, 75, 150], symbol: "Țintă cu săgeată" },
  "mana-lui-midas": { category: "creativitate", title: "Mâna lui Midas", metric: "sets_of_5_clips_100k",
    indicator: "Seturi de câte 5 clipuri cu minimum 100.000 de vizualizări fiecare. Fiecare clip intră într-un singur set.",
    thresholds: [1, 2, 3, 5, 8, 12], symbol: "Mână cu simbol Play" },
  "top-10": { category: "competitie", title: "Top 10", metric: "campaigns_top_10",
    indicator: "Campanii încheiate pe unul dintre primele 10 locuri", thresholds: [1, 3, 5, 10, 25, 50], symbol: "Medalie" },
  podium: { category: "competitie", title: "Podium", metric: "campaigns_top_3",
    indicator: "Campanii încheiate pe unul dintre primele 3 locuri", thresholds: [1, 2, 4, 8, 15, 30], symbol: "Cupă de cristal" },
  campion: { category: "competitie", title: "Campion", metric: "campaigns_won",
    indicator: "Campanii câștigate în total", thresholds: [1, 2, 3, 5, 7, 10], symbol: "Cupă cu aripi" },
  "da-mai-departe": { category: "public", title: "Dă mai departe", metric: "max_clip_shares",
    indicator: "Distribuiri ale unui singur clip", thresholds: [100, 250, 500, 1000, 5000, 10000], symbol: "Avion de hârtie" },
  "multi-artist": { category: "loialitate", title: "Multi-Artist", metric: "artists_count",
    indicator: "Artiști diferiți cu cel puțin un clip aprobat pentru fiecare", thresholds: [3, 5, 7, 10, 15, 20], symbol: "Trei microfoane" },
  "fan-adevarat": { category: "loialitate", title: "Fan Adevărat", metric: "max_artist_clips",
    indicator: "Clipuri aprobate pentru același artist", thresholds: [5, 10, 25, 50, 75, 100], symbol: "Inimă cu căști" },
  veteran: { category: "loialitate", title: "Veteran", metric: "active_months",
    indicator: "Luni calendaristice distincte cu cel puțin o zi activă", thresholds: [12, 15, 18, 24, 30, 36], symbol: "Medalie cu lauri" },
  "og-clipper": { category: "speciale", title: "OG Clipper", metric: "approved_clips",
    indicator: "Doar primii 100 de clipperi cu un clip aprobat. Se numără toate clipurile aprobate, inclusiv primul.",
    thresholds: [1, 5, 10, 25, 50, 100], symbol: "Casetă VHS", entry: "Fii printre primii 100 de clipperi cu un clip aprobat." },
  "founding-member": { category: "speciale", title: "Founding Member", metric: "months_since_launch",
    indicator: "Cel puțin un clip aprobat în perioada de lansare. Se numără lunile active începând cu prima lună eligibilă.",
    thresholds: [1, 2, 3, 6, 9, 12], symbol: "Sigiliu Clipescu", entry: "Ai un clip aprobat în perioada de lansare." },
  jackpot: { category: "speciale", title: "Jackpot", metric: "clips_since_jackpot",
    indicator: "O citire verificată arată exact 777.777 de vizualizări pe un clip. Se numără clipurile aprobate începând cu acel clip.",
    thresholds: [1, 7, 17, 27, 47, 77], symbol: "Cifrele 777", entry: "Prinde exact 777.777 de vizualizări pe un clip." },
  "dark-horse": { category: "speciale", title: "Dark Horse", metric: "campaigns_won",
    indicator: "Clipperul câștigă prima campanie la care s-a înscris. Se numără toate victoriile, inclusiv prima.",
    thresholds: [1, 2, 3, 5, 7, 10], symbol: "Cal negru", entry: "Câștigă prima campanie la care te-ai înscris." },
} satisfies Record<string, Entry>;

export type TrophyCode = keyof typeof CATALOGUE;
export const TROPHY_CODES = Object.keys(CATALOGUE) as TrophyCode[];
export const isTrophy = (code: string): code is TrophyCode => Object.hasOwn(CATALOGUE, code);

/** Jackpot has only its Exclusiv drawing. Lower tiers show it in a frame with the tier colour. */
export const needsFrame = (code: string, tier: number) => code === "jackpot" && tier >= 0 && tier < 5;

/** 512 px, or 128 px with `small`. Written by scripts/build-icons.ts. */
export function iconPath(code: TrophyCode, tier: number, small = false) {
  const shown = code === "jackpot" ? 5 : Math.max(0, tier);
  return `/achievements/${CATALOGUE[code].category}-${code}-${TIERS[shown].key}${small ? "-sm" : ""}.webp`;
}

/** The highest tier whose threshold is reached, -1 for none. The database uses the same rule. */
export const tierFor = (value: number, thresholds: number[]) =>
  thresholds.filter((threshold) => value >= threshold).length - 1;
