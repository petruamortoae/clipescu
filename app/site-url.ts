/**
 * The public address of the site, without a trailing slash. One source for the metadata base,
 * robots.txt and the sitemap, so a staging host never lists production addresses.
 */
export const siteUrl = (process.env.NEXT_PUBLIC_APP_URL || "https://clipescu.ro").replace(/\/+$/, "");
