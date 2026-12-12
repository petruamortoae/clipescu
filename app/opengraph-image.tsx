import { ImageResponse } from "next/og";

export const alt = "Clipescu. Fă clipuri cu artiști. Câștigă din vizualizări.";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

const lime = "#c6ff3d";
const pink = "#ff6fff";
const ink = "#0b0b0f";
const white = "#f5f5f7";

async function outfit(subset: "latin" | "latin-ext") {
  // ImageResponse needs a WOFF/TTF font, not the WOFF2 served by next/font.
  try {
    const response = await fetch("https://cdn.jsdelivr.net/npm/@fontsource/outfit@5/files/outfit-" + subset + "-800-normal.woff", {
      signal: AbortSignal.timeout(3000), cache: "force-cache",
    });
    if (!response.ok) return;
    const data = await response.arrayBuffer();
    if (new DataView(data).getUint32(0) === 0x774f4646) return data;
  } catch {
    // Offline builds can still render the image with the bundled font.
  }
}

export default async function OpenGraphImage() {
  const [base, extended] = await Promise.all([outfit("latin"), outfit("latin-ext")]);
  const fonts = base && extended ? [
    { name: "Outfit", data: base, weight: 800 as const, style: "normal" as const },
    { name: "OutfitExt", data: extended, weight: 800 as const, style: "normal" as const },
  ] : undefined;
  return new ImageResponse(
    <div style={{
      width: "100%", height: "100%", display: "flex", flexDirection: "column", background: ink,
      color: white, padding: "60px 72px", overflow: "hidden", ...(fonts && { fontFamily: "Outfit, OutfitExt" }), fontWeight: 800,
    }}>
      <svg width="560" height="630" viewBox="0 0 560 630" style={{ position: "absolute", right: 0, top: 0 }}>
        <g transform="rotate(15 330 315)">
          <rect x="106" y="-120" width="428" height="880" fill={pink} />
          <rect x="124" y="-120" width="392" height="880" fill={ink} />
          {[0, 1, 2].map((n) => (
            <rect key={n} x="152" y={n * 396 - 268} width="336" height="374" rx="14"
              fill={n === 1 ? lime : pink} />
          ))}
          <path d="M280 234 L280 396 L408 315 Z" fill={ink} />
          {Array.from({ length: 22 }, (_, i) => (
            <g key={i}>
              <rect x="113" y={i * 40 - 100} width="21" height="14" rx="3" fill={white} />
              <rect x="507" y={i * 40 - 100} width="21" height="14" rx="3" fill={white} />
            </g>
          ))}
        </g>
      </svg>
      <div style={{ display: "flex", alignItems: "center", fontSize: 44, letterSpacing: "-2px" }}>
        <svg width="62" height="42" viewBox="0 0 62 42">
          <path fill={lime} d="M0 42 L15 0 H29 L14 42 Z M21 42 L36 0 H50 L35 42 Z" />
        </svg>
        Clipescu
      </div>
      <div style={{ display: "flex", flexDirection: "column", marginTop: 56, fontSize: 88, lineHeight: 1.03, letterSpacing: "-5px" }}>
        <span>Fă clipuri</span>
        <span>cu artiști.</span>
        <span style={{ color: lime }}>Câștigă din</span>
        <span style={{ color: lime }}>vizualizări.</span>
      </div>
      <div style={{ display: "flex", marginTop: 36, fontSize: 30, letterSpacing: "-1px" }}>
        Pe TikTok, Reels și Shorts.
      </div>
    </div>,
    {
      ...size,
      // Without the web font, the key must be absent: `fonts: undefined` replaces the bundled font and the render fails.
      ...(fonts && { fonts }),
    },
  );
}
