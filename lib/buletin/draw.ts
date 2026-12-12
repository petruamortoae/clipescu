/**
 * "Buletinul Clipperului": the share images of a profile, drawn on a canvas in the browser.
 * Three styles in two formats, after the designs in docs/Buletinul-Clipperului.
 * All coordinates are for a width of 1080 px.
 */

export const STYLES = [
  { id: "id", name: "Clipper ID" },
  { id: "spotlight", name: "Spotlight" },
  { id: "sticker", name: "Sticker Edition" },
] as const;
export const FORMATS = [
  { id: "post", name: "Postare 4:5", width: 1080, height: 1350 },
  { id: "story", name: "Story 9:16", width: 1080, height: 1920 },
] as const;
export type BuletinStyle = (typeof STYLES)[number]["id"];
export type BuletinFormat = (typeof FORMATS)[number]["id"];

export type BuletinData = {
  /** With the @. */
  handle: string;
  initials: string;
  /** Already formatted: "32.815". */
  points: string;
  /** Place in the general ranking, or null without points. */
  rank: number | null;
  /** 0 to 100, the way to the next level. */
  percent: number;
};

export type BuletinAssets = {
  avatar: CanvasImageSource | null;
  /** Up to three, in the order shown. */
  trophies: HTMLImageElement[];
  /** The CSS font family of the app. */
  font: string;
  colors: { lime: string; pink: string; light: string; ink: string };
};

type Ctx = CanvasRenderingContext2D;
type TextOptions = { size: number; color: string; align?: CanvasTextAlign; max?: number; spacing?: number; skew?: number };

const TITLE = ["BULETINUL", "CLIPPERULUI"];
const WHITE = "#ffffff";
const BLACK = "#000000";

export function drawBuletin(canvas: HTMLCanvasElement, style: BuletinStyle, format: BuletinFormat, data: BuletinData, assets: BuletinAssets) {
  const { width, height } = FORMATS.find((one) => one.id === format)!;
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d")!;
  ctx.textBaseline = "alphabetic";
  const story = format === "story";
  if (style === "id") clipperId(ctx, story, data, assets);
  else if (style === "spotlight") spotlight(ctx, story, data, assets);
  else sticker(ctx, story, data, assets);
}

/** Text that shrinks until it fits `max`. Returns the size used. */
function write(ctx: Ctx, font: string, value: string, x: number, y: number, options: TextOptions) {
  const { color, align = "center", max, spacing = 0, skew = 0 } = options;
  let { size } = options;
  const measure = () => {
    ctx.font = `900 ${size}px ${font}`;
    return [...value].reduce((sum, char) => sum + ctx.measureText(char).width + spacing, -spacing);
  };
  let width = spacing ? measure() : (ctx.font = `900 ${size}px ${font}`, ctx.measureText(value).width);
  if (max && width > max) {
    size = Math.floor(size * max / width);
    width = spacing ? measure() : (ctx.font = `900 ${size}px ${font}`, ctx.measureText(value).width);
  }
  ctx.save();
  ctx.translate(x, y);
  // Outfit has no italic: the slant is drawn.
  if (skew) ctx.transform(1, 0, -skew, 1, 0, 0);
  ctx.fillStyle = color;
  if (!spacing) {
    ctx.textAlign = align;
    ctx.fillText(value, 0, 0);
  } else {
    ctx.textAlign = "left";
    let at = align === "center" ? -width / 2 : align === "right" ? -width : 0;
    for (const char of value) {
      ctx.fillText(char, at, 0);
      at += ctx.measureText(char).width + spacing;
    }
  }
  ctx.restore();
  return size;
}

/** The word and the frame with the play sign. `x` is the left edge, or the middle with `center`. */
function logo(ctx: Ctx, font: string, x: number, baseline: number, size: number, color: string, center = false) {
  ctx.font = `900 ${size}px ${font}`;
  const word = "clipescu";
  const tight = -size * 0.035;
  const wordWidth = [...word].reduce((sum, char) => sum + ctx.measureText(char).width + tight, -tight);
  const side = size * 0.72, gap = size * 0.2;
  const left = center ? x - (wordWidth + gap + side) / 2 : x;
  write(ctx, font, word, left, baseline, { size, color, align: "left", spacing: tight });
  const ix = left + wordWidth + gap, iy = baseline - side * 0.98;
  const arm = side * 0.3, thick = side * 0.15;
  ctx.fillStyle = color;
  for (const [cx, cy] of [[0, 0], [1, 0], [0, 1], [1, 1]]) {
    const px = ix + cx * (side - arm), py = iy + cy * (side - arm);
    ctx.fillRect(px, cy ? py + arm - thick : py, arm, thick);
    ctx.fillRect(cx ? px + arm - thick : px, py, thick, arm);
  }
  ctx.beginPath();
  ctx.moveTo(ix + side * 0.34, iy + side * 0.2);
  ctx.lineTo(ix + side * 0.34, iy + side * 0.8);
  ctx.lineTo(ix + side * 0.86, iy + side * 0.5);
  ctx.closePath();
  ctx.fill();
}

function portrait(ctx: Ctx, assets: BuletinAssets, data: BuletinData, cx: number, cy: number, r: number) {
  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.clip();
  const image = assets.avatar as (CanvasImageSource & { width: number; height: number }) | null;
  if (image && image.width && image.height) {
    const scale = Math.max(2 * r / image.width, 2 * r / image.height);
    const w = image.width * scale, h = image.height * scale;
    ctx.drawImage(image, cx - w / 2, cy - h / 2, w, h);
  } else {
    ctx.fillStyle = assets.colors.ink;
    ctx.fillRect(cx - r, cy - r, 2 * r, 2 * r);
    write(ctx, assets.font, data.initials, cx, cy + r * 0.3, { size: r * 0.85, color: assets.colors.lime, max: r * 1.4 });
  }
  ctx.restore();
}

type StatsLayout = { left: number; right: number; divider: number; number: number; label: number; numberSize: number; labelSize: number };

function stats(ctx: Ctx, assets: BuletinAssets, data: BuletinData, at: StatsLayout, numbers: string, labels: string, line: string) {
  const { font } = assets;
  // Each side keeps clear of the line in the middle and of the edge.
  const room = (x: number) => 2 * (Math.min(Math.abs(x - at.divider), x, 1080 - x) - 26);
  write(ctx, font, data.points, at.left, at.number, { size: at.numberSize, color: numbers, max: room(at.left) });
  write(ctx, font, "PUNCTE", at.left, at.label, { size: at.labelSize, color: labels, max: room(at.left) });
  write(ctx, font, data.rank === null ? "–" : "#" + data.rank, at.right, at.number, { size: at.numberSize, color: numbers, max: room(at.right) });
  write(ctx, font, "CLASAMENT GENERAL", at.right, at.label, { size: at.labelSize, color: labels, max: room(at.right) });
  ctx.fillStyle = line;
  ctx.fillRect(at.divider - 2, at.number - at.numberSize * 0.86, 4, at.label - at.number + at.numberSize * 0.95);
}

/** The white edge of a sticker: the shape of the picture, stamped around it. */
function outlined(image: HTMLImageElement, size: number, edge: number) {
  const side = size + edge * 2;
  const shape = document.createElement("canvas");
  shape.width = shape.height = side;
  const mask = shape.getContext("2d")!;
  mask.drawImage(image, edge, edge, size, size);
  mask.globalCompositeOperation = "source-in";
  mask.fillStyle = WHITE;
  mask.fillRect(0, 0, side, side);
  const out = document.createElement("canvas");
  out.width = out.height = side;
  const ctx = out.getContext("2d")!;
  for (let step = 0; step < 24; step++) {
    const angle = step / 24 * Math.PI * 2;
    ctx.drawImage(shape, Math.cos(angle) * edge, Math.sin(angle) * edge);
  }
  ctx.drawImage(image, edge, edge, size, size);
  return out;
}

function trophies(ctx: Ctx, assets: BuletinAssets, centers: number[], cy: number, size: number, sticker = false) {
  const list = assets.trophies.slice(0, 3);
  // One or two trophies sit in the middle, not in the places of three.
  const places = list.length === 3 ? centers : list.length === 2 ? [(centers[0] + centers[1]) / 2, (centers[1] + centers[2]) / 2]
    : [centers[1]];
  list.forEach((image, index) => {
    const x = places[index];
    if (!sticker) { ctx.drawImage(image, x - size / 2, cy - size / 2, size, size); return; }
    const edge = Math.round(size * 0.05);
    ctx.save();
    ctx.shadowColor = "rgb(0 0 0 / 0.22)";
    ctx.shadowBlur = 14;
    ctx.shadowOffsetY = 6;
    ctx.drawImage(outlined(image, size, edge), x - size / 2 - edge, cy - size / 2 - edge);
    ctx.restore();
  });
  return list.length;
}

/** Without a trophy yet, the place says so instead of staying empty. */
function noTrophy(ctx: Ctx, assets: BuletinAssets, cy: number, color: string) {
  write(ctx, assets.font, "PRIMUL TROFEU E PE DRUM", 540, cy + 16, { size: 46, color, max: 900 });
}

function clipperId(ctx: Ctx, story: boolean, data: BuletinData, assets: BuletinAssets) {
  const { font, colors: { lime, pink } } = assets;
  const h = story ? 1920 : 1350;
  const L = story ? {
    logo: 118, logoSize: 92, logoX: 70, title: [76, 134], titleSize: 54, titleX: 1030, rule: 190, ruleX: [55, 1025],
    cx: 540, cy: 630, r: 350, box: [93, 262, 987, 998], arm: 78, thick: 20,
    handle: 1213, handleSize: 250, handleMax: 950,
    stats: { left: 299, right: 832, divider: 573, number: 1398, label: 1464, numberSize: 128, labelSize: 42 },
    band: [27, 1524, 1026, 258], centers: [185, 540, 895], trophy: 200, ruler: 1872, rulerX: [80, 1000],
  } : {
    logo: 90, logoSize: 76, logoX: 100, title: [64, 114], titleSize: 50, titleX: 980, rule: 133, ruleX: [78, 1002],
    cx: 540, cy: 394, r: 218, box: [246, 173, 834, 617], arm: 58, thick: 16,
    handle: 771, handleSize: 205, handleMax: 800,
    stats: { left: 330, right: 762, divider: 541, number: 895, label: 950, numberSize: 108, labelSize: 35 },
    band: [55, 985, 970, 208], centers: [231, 540, 858], trophy: 172, ruler: 1280, rulerX: [89, 993],
  };
  ctx.fillStyle = lime;
  ctx.fillRect(0, 0, 1080, h);

  logo(ctx, font, L.logoX, L.logo, L.logoSize, BLACK);
  TITLE.forEach((line, index) => write(ctx, font, line, L.titleX, L.title[index], { size: L.titleSize, color: BLACK, align: "right" }));
  ctx.fillStyle = BLACK;
  ctx.fillRect(L.ruleX[0], L.rule - 2, L.ruleX[1] - L.ruleX[0], 4);

  // Pink dots that get smaller away from the portrait.
  ctx.fillStyle = pink;
  const step = L.r / 15, reach = L.r * 1.45;
  // Nothing above the line under the title.
  for (let y = Math.max(L.cy - reach, L.rule + step); y <= L.cy + reach; y += step) {
    for (let x = L.cx - reach; x <= L.cx + reach; x += step) {
      const distance = Math.hypot(x - L.cx, y - L.cy);
      if (distance < L.r || distance > reach) continue;
      ctx.beginPath();
      ctx.arc(x, y, step * 0.36 * (1 - (distance - L.r) / (reach - L.r)) + 0.6, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  const [x0, y0, x1, y1] = L.box;
  ctx.fillStyle = BLACK;
  for (const [x, y, dx, dy] of [[x0, y0, 1, 1], [x1, y0, -1, 1], [x0, y1, 1, -1], [x1, y1, -1, -1]]) {
    ctx.fillRect(dx > 0 ? x : x - L.arm, dy > 0 ? y : y - L.thick, L.arm, L.thick);
    ctx.fillRect(dx > 0 ? x : x - L.thick, dy > 0 ? y : y - L.arm, L.thick, L.arm);
  }
  // The pink disc shows as a crescent under the portrait.
  ctx.fillStyle = pink;
  ctx.beginPath();
  ctx.arc(L.cx + L.r * 0.07, L.cy + L.r * 0.07, L.r * 1.02, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = BLACK;
  ctx.beginPath();
  ctx.arc(L.cx, L.cy, L.r + 6, 0, Math.PI * 2);
  ctx.fill();
  portrait(ctx, assets, data, L.cx, L.cy, L.r);

  write(ctx, font, data.handle, 540, L.handle, { size: L.handleSize, color: BLACK, max: L.handleMax });
  stats(ctx, assets, data, L.stats, BLACK, BLACK, BLACK);

  const [bx, by, bw, bh] = L.band;
  ctx.fillStyle = BLACK;
  ctx.fillRect(bx, by, bw, bh);
  if (!trophies(ctx, assets, L.centers, by + bh / 2, L.trophy)) noTrophy(ctx, assets, by + bh / 2, lime);

  // The ruler: the way to the next level.
  const [rx0, rx1] = L.rulerX;
  ctx.fillStyle = BLACK;
  ctx.fillRect(rx0, L.ruler - 2, rx1 - rx0, 4);
  for (let tick = 0; tick <= 10; tick++) ctx.fillRect(rx0 + (rx1 - rx0) * tick / 10 - 2, L.ruler - 17, 4, 34);
  const mark = rx0 + (rx1 - rx0) * Math.min(100, Math.max(0, data.percent)) / 100;
  ctx.fillStyle = pink;
  ctx.fillRect(mark - 4, L.ruler - 26, 8, 46);
  ctx.beginPath();
  ctx.moveTo(mark - 16, L.ruler - 70);
  ctx.lineTo(mark - 16, L.ruler - 30);
  ctx.lineTo(mark + 22, L.ruler - 50);
  ctx.closePath();
  ctx.fill();
}

function spotlight(ctx: Ctx, story: boolean, data: BuletinData, assets: BuletinAssets) {
  const { font, colors: { lime, pink } } = assets;
  const h = story ? 1920 : 1350;
  const L = story ? {
    inset: 34, corner: 75, logo: 118, logoSize: 96, cx: 540, cy: 590, r: 385, beam: [0.33, 130],
    glow: [900, 700, 900], title: 1048, titleSize: 42, handle: 1213, handleSize: 250, handleMax: 960,
    stats: { left: 295, right: 826, divider: 567, number: 1409, label: 1473, numberSize: 128, labelSize: 42 },
    centers: [196, 540, 888], trophies: 1660, trophy: 200,
  } : {
    inset: 31, corner: 63, logo: 98, logoSize: 84, cx: 540, cy: 372, r: 244, beam: [0.225, 92],
    glow: [880, 330, 700], title: 672, titleSize: 35, handle: 803, handleSize: 212, handleMax: 800,
    stats: { left: 330, right: 768, divider: 550, number: 952, label: 1005, numberSize: 108, labelSize: 35 },
    centers: [249, 540, 836], trophies: 1152, trophy: 182,
  };
  ctx.fillStyle = BLACK;
  ctx.fillRect(0, 0, 1080, h);
  const [gx, gy, gr] = L.glow;
  const glow = ctx.createRadialGradient(gx, gy, 0, gx, gy, gr);
  glow.addColorStop(0, "rgb(255 0 190 / 0.5)");
  glow.addColorStop(0.5, "rgb(200 0 160 / 0.16)");
  glow.addColorStop(1, "rgb(0 0 0 / 0)");
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, 1080, h);

  // The lime beam behind the portrait.
  const [slope, thick] = L.beam;
  ctx.save();
  ctx.translate(L.cx, L.cy + thick * 0.35);
  ctx.rotate(-Math.atan(slope));
  ctx.shadowColor = lime;
  ctx.shadowBlur = 60;
  ctx.fillStyle = lime;
  ctx.fillRect(-1200, -thick / 2, 2400, thick);
  ctx.restore();

  ctx.fillStyle = lime;
  for (const [x, y, dx, dy] of [[L.inset, L.inset, 1, 1], [1080 - L.inset, L.inset, -1, 1], [L.inset, h - L.inset, 1, -1], [1080 - L.inset, h - L.inset, -1, -1]]) {
    ctx.fillRect(dx > 0 ? x : x - L.corner, dy > 0 ? y : y - 4, L.corner, 4);
    ctx.fillRect(dx > 0 ? x : x - 4, dy > 0 ? y : y - L.corner, 4, L.corner);
  }
  logo(ctx, font, 540, L.logo, L.logoSize, lime, true);

  const ring = ctx.createLinearGradient(L.cx - L.r, L.cy - L.r, L.cx + L.r, L.cy + L.r);
  ring.addColorStop(0.1, lime);
  ring.addColorStop(0.55, "#ffb06a");
  ring.addColorStop(0.9, pink);
  for (const blur of [70, 22]) {
    ctx.save();
    ctx.shadowColor = pink;
    ctx.shadowBlur = blur;
    ctx.fillStyle = ring;
    ctx.beginPath();
    ctx.arc(L.cx, L.cy, L.r + 9, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
  portrait(ctx, assets, data, L.cx, L.cy, L.r);

  write(ctx, font, TITLE.join(" "), 540, L.title, { size: L.titleSize, color: lime, spacing: L.titleSize * 0.36, skew: 0.2 });
  write(ctx, font, data.handle, 540, L.handle, { size: L.handleSize, color: lime, max: L.handleMax, skew: 0.2 });
  stats(ctx, assets, data, L.stats, WHITE, lime, WHITE);
  if (!trophies(ctx, assets, L.centers, L.trophies, L.trophy)) noTrophy(ctx, assets, L.trophies, lime);
}

/** A strip with torn sides. The same strip every time: the teeth come from the index. */
function torn(ctx: Ctx, w: number, h: number, grow: number, color: string) {
  const tooth = (index: number) => (Math.sin(index * 12.9898) * 43758.5453 % 1) * 9;
  ctx.fillStyle = color;
  ctx.beginPath();
  const xs = 26, ys = 7;
  for (let i = 0; i <= xs; i++) ctx.lineTo(-w / 2 - grow + (w + 2 * grow) * i / xs, -h / 2 - grow + tooth(i));
  for (let i = 0; i <= ys; i++) ctx.lineTo(w / 2 + grow + tooth(i + 40), -h / 2 - grow + (h + 2 * grow) * i / ys);
  for (let i = xs; i >= 0; i--) ctx.lineTo(-w / 2 - grow + (w + 2 * grow) * i / xs, h / 2 + grow + tooth(i + 80));
  for (let i = ys; i >= 0; i--) ctx.lineTo(-w / 2 - grow + tooth(i + 120), -h / 2 - grow + (h + 2 * grow) * i / ys);
  ctx.closePath();
  ctx.fill();
}

function sticker(ctx: Ctx, story: boolean, data: BuletinData, assets: BuletinAssets) {
  const { font, colors: { lime, pink, light } } = assets;
  const h = story ? 1920 : 1350;
  const L = story ? {
    logoX: 52, logo: 122, logoSize: 88, tag: [829, 124, 452, 168], tagSize: 56, cx: 520, cy: 590, r: 345,
    burst: [505, 392], orbit: [548, 730, 530, 150], dashes: [120, 300, 1.35], spark: [976, 300, 62],
    strip: [540, 1124, 1010, 262], handleSize: 215, handleMax: 900,
    stats: { left: 290, right: 826, divider: 565, number: 1440, label: 1508, numberSize: 128, labelSize: 42 },
    centers: [192, 537, 891], trophies: 1680, trophy: 205,
  } : {
    logoX: 58, logo: 94, logoSize: 70, tag: [822, 104, 416, 132], tagSize: 50, cx: 525, cy: 396, r: 217,
    burst: [333, 250], orbit: [554, 487, 352, 92], dashes: [268, 204, 1], spark: [858, 227, 46],
    strip: [533, 748, 760, 184], handleSize: 168, handleMax: 680,
    stats: { left: 330, right: 770, divider: 552, number: 958, label: 1012, numberSize: 108, labelSize: 35 },
    centers: [231, 538, 848], trophies: 1176, trophy: 183,
  };
  ctx.fillStyle = light;
  ctx.fillRect(0, 0, 1080, h);
  logo(ctx, font, L.logoX, L.logo, L.logoSize, BLACK);

  // The pink burst, with spikes of unequal length.
  const [outer, inner] = L.burst;
  ctx.fillStyle = pink;
  ctx.beginPath();
  const spikes = 22;
  for (let i = 0; i < spikes * 2; i++) {
    const angle = i / (spikes * 2) * Math.PI * 2 - 0.2;
    const radius = i % 2 ? inner : outer * (0.9 + 0.1 * Math.abs(Math.sin(i * 1.7)));
    ctx.lineTo(L.cx + Math.cos(angle) * radius, L.cy + Math.sin(angle) * radius);
  }
  ctx.closePath();
  ctx.fill();

  ctx.strokeStyle = BLACK;
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  const [ox, oy, orx, ory] = L.orbit;
  ctx.lineWidth = story ? 9 : 7;
  ctx.beginPath();
  ctx.ellipse(ox, oy, orx, ory, -0.4, 0, Math.PI * 2);
  ctx.stroke();

  const [dx, dy, scale] = L.dashes;
  ctx.lineWidth = 8 * scale;
  for (const [ax, ay, bx, by] of [[-38, -8, 22, 14], [8, -62, 48, -8], [62, -78, 84, -30]]) {
    ctx.beginPath();
    ctx.moveTo(dx + ax * scale, dy + ay * scale);
    ctx.lineTo(dx + bx * scale, dy + by * scale);
    ctx.stroke();
  }
  const [sx, sy, sr] = L.spark;
  ctx.lineWidth = story ? 8 : 6;
  ctx.beginPath();
  for (let i = 0; i < 8; i++) {
    const angle = i / 8 * Math.PI * 2 - Math.PI / 2;
    const radius = i % 2 ? sr * 0.3 : sr;
    ctx.lineTo(sx + Math.cos(angle) * radius, sy + Math.sin(angle) * radius);
  }
  ctx.closePath();
  ctx.stroke();

  ctx.save();
  ctx.shadowColor = "rgb(0 0 0 / 0.18)";
  ctx.shadowBlur = 18;
  ctx.shadowOffsetY = 6;
  ctx.fillStyle = WHITE;
  ctx.beginPath();
  ctx.arc(L.cx, L.cy, L.r + (story ? 20 : 14), 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  portrait(ctx, assets, data, L.cx, L.cy, L.r);

  const [tx, ty, tw, th] = L.tag;
  ctx.save();
  ctx.translate(tx, ty);
  ctx.rotate(-0.085);
  ctx.fillStyle = pink;
  ctx.fillRect(-tw / 2, -th / 2, tw, th);
  TITLE.forEach((line, index) => write(ctx, font, line, 0, (index - 0.5) * L.tagSize * 1.02 + L.tagSize * 0.36,
    { size: L.tagSize, color: BLACK, max: tw - 36 }));
  ctx.restore();

  const [px, py, pw, ph] = L.strip;
  ctx.save();
  ctx.translate(px, py);
  ctx.rotate(-0.05);
  ctx.save();
  ctx.shadowColor = "rgb(0 0 0 / 0.2)";
  ctx.shadowBlur = 16;
  ctx.shadowOffsetY = 6;
  torn(ctx, pw, ph, 7, WHITE);
  ctx.restore();
  torn(ctx, pw, ph, 0, lime);
  write(ctx, font, data.handle, 0, L.handleSize * 0.31, { size: L.handleSize, color: BLACK, max: L.handleMax });
  ctx.restore();

  stats(ctx, assets, data, L.stats, BLACK, BLACK, BLACK);
  if (!trophies(ctx, assets, L.centers, L.trophies, L.trophy, true)) noTrophy(ctx, assets, L.trophies, BLACK);
}
