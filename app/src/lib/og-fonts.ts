import { readFile } from "node:fs/promises";
import { join } from "node:path";

const FONT_DIR = join(process.cwd(), "src/assets/fonts");
const WEIGHTS = [400, 700, 900] as const;

/**
 * Loads Barlow Condensed for next/og's ImageResponse. The files are TTF because
 * Satori can't read woff2, and are bundled so that link previews don't depend
 * on Google Fonts being reachable.
 */
export async function loadOgFonts() {
  return Promise.all(
    WEIGHTS.map(async (weight) => ({
      name: "Barlow Condensed",
      data: await readFile(join(FONT_DIR, `BarlowCondensed-${weight}.ttf`)),
      weight,
      style: "normal" as const,
    }))
  );
}
