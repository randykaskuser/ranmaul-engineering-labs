import fs from "node:fs";
import path from "node:path";

/**
 * Lighter copy of a local cover image, for display on a page.
 * scripts/optimize-covers.mjs writes the .cover.webp copies before each build. Without
 * one (remote image, or `next dev` before the first build) the original is used.
 * Do not use this for og:image or JSON-LD: some social sites reject WebP.
 */
export function displayCover(src: string): string {
  if (!/^\/(?!\/).+\.(?:png|jpe?g)$/i.test(src)) return src;
  const webp = src.replace(/\.[^.]+$/, ".cover.webp");
  return fs.existsSync(path.join(process.cwd(), "public", webp)) ? webp : src;
}
