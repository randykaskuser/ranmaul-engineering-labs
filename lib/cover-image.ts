import fs from "node:fs";
import path from "node:path";
import imageHost from "./image-host.json";

const HOSTED_PREFIX = `${imageHost.baseUrl}/${imageHost.articlePrefix}/`;

/**
 * Lighter WebP copy of a cover image, for display on a page.
 * - Hosted cover (img.ranmaul.com): scripts/upload-article-images.mjs uploads the copy with
 *   the original, and `npm run images:check` proves that both exist.
 * - Local cover: scripts/optimize-covers.mjs writes the copy before each build. Without one
 *   (`next dev` before the first build) the original is used.
 * Do not use this for og:image or JSON-LD: some social sites reject WebP.
 */
export function displayCover(src: string): string {
  if (!/\.(?:png|jpe?g)$/i.test(src)) return src;
  const webp = src.replace(/\.[^.]+$/, ".cover.webp");
  if (src.startsWith(HOSTED_PREFIX)) return webp;
  if (!/^\/(?!\/)/.test(src)) return src;
  return fs.existsSync(path.join(process.cwd(), "public", webp)) ? webp : src;
}
