// An address that refers to the presenter’s machine will point to the phone
// itself after a scan. Keep LAN origins available for a shared hotspot.
export function joinUrlFor(code: string, origin?: string | null): string | null {
  if (!origin || !/^https?:\/\//i.test(origin) || !URL.canParse(origin)) return null;
  const url = new URL(origin);
  const host = url.hostname.replace(/\.$/, "");
  if (url.username || url.password || host === "localhost" || host.endsWith(".localhost") ||
      host.startsWith("127.") && /^\d+(\.\d+){3}$/.test(host) ||
      ["0.0.0.0", "[::]", "[::1]"].includes(host)) return null;

  return new URL("/join/" + encodeURIComponent(code), url.origin).href;
}
