// Romanian names and formats for the analytics pages. Pure, also used in the browser.

export const MOMENTS: Record<string, string> = {
  funny: "Amuzant",
  emotional: "Emoționant",
  quote: "Replică",
  performance: "Cântat live",
  behind_scenes: "Din culise",
  story: "Poveste",
};
export const HOOKS: Record<string, string> = {
  question: "Întrebare",
  bold_claim: "Afirmație tare",
  cold_open: "Direct în acțiune",
  text_teaser: "Text pe ecran",
  reaction: "Reacție",
};
export const LENGTHS = ["15-20", "21-30", "31-45", "46-60"] as const;
export const PLATFORMS: Record<string, string> = {
  tiktok: "TikTok",
  instagram: "Instagram",
  youtube: "YouTube Shorts",
};
export const HOUR_BLOCKS = ["06-12", "12-18", "18-22", "22-02"] as const;
export const TRAFFIC: Record<string, string> = {
  for_you: "Pentru tine",
  following: "Urmăriți",
  search: "Căutare",
  profile: "Profil",
  other: "Altele",
};

/** "ascultari" in the database, "ascultări" on the screen. */
const RESULTS: Record<string, string> = {
  ascultari: "ascultări",
  bilete: "bilete",
  "vizionari trailer": "vizionări de trailer",
};
export const resultLabel = (label: string) => RESULTS[label] ?? label;

/** The start of a caption, without hashtags. Empty when there is nothing else. */
export const clipTitle = (caption: string | null) =>
  caption?.replace(/#\S+/g, "").replace(/\s+/g, " ").trim().slice(0, 70) ?? "";

export const NOT_ENOUGH = "Date insuficiente";

export const count = (value: number, decimals = 0) =>
  value.toLocaleString("ro-RO", {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  });
export const percent = (value: number, decimals = 0) => `${count(value * 100, decimals)}%`;
export const ron = (value: number, decimals = 0) => `${count(value, decimals)} lei`;
/** "+38%" */
export const signed = (value: number) => `${value > 0 ? "+" : ""}${percent(value)}`;
/** "12 clipuri", "40 de clipuri" */
export const countOf = (value: number, plural: string) => {
  const rest = value % 100;
  return `${count(value)} ${value === 0 || (rest > 0 && rest < 20) ? plural : `de ${plural}`}`;
};
export const clipCount = (value: number) => (value === 1 ? "1 clip" : countOf(value, "clipuri"));
