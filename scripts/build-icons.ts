// Trophy icons for the web (shared PRD, section 26.4): 512 px and 128 px WebP.
//   npx tsx scripts/build-icons.ts
import { mkdir, readdir, stat } from "node:fs/promises";
import path from "node:path";
import sharp from "sharp";

const SOURCE = "docs/Iconite trofee/Iconite";
const TARGET = "public/achievements";

async function main() {
  await mkdir(TARGET, { recursive: true });
  const files = (await readdir(SOURCE)).filter((file) => file.endsWith(".png"));
  let bytes = 0;
  for (const file of files) {
    const name = path.join(TARGET, path.basename(file, ".png"));
    for (const [suffix, size] of [["", 512], ["-sm", 128]] as const) {
      const output = `${name}${suffix}.webp`;
      await sharp(path.join(SOURCE, file)).resize(size, size, { fit: "contain", background: "#0000" })
        .webp({ quality: 82, alphaQuality: 90, effort: 6 }).toFile(output);
      bytes += (await stat(output)).size;
    }
  }
  console.log(`${files.length} icons, ${(bytes / 1024 / 1024).toFixed(1)} MB in ${TARGET}`);
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
