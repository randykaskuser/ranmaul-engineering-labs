// Reads the frontmatter of every article in content/{locale}/{domain}/. No dependencies.

import fs from 'node:fs';
import path from 'node:path';

export const LOCALES = ['en', 'id'];
export const DOMAINS = ['qa', 'fpv', 'fishkeeping', 'notes'];

/** @returns {{ file: string, name: string, locale: string, domain: string, slug?: string, title?: string, publishedAt?: string, draft: boolean, body: string }[]} */
export function readArticleFiles(contentRoot) {
  const articles = [];
  for (const locale of LOCALES) {
    for (const domain of DOMAINS) {
      const dir = path.join(contentRoot, locale, domain);
      if (!fs.existsSync(dir)) continue;
      for (const name of fs.readdirSync(dir).filter((f) => f.endsWith('.mdx'))) {
        const source = fs.readFileSync(path.join(dir, name), 'utf8');
        const head = source.match(/^---\r?\n([\s\S]*?)\r?\n---/);
        const field = (key) => head?.[1].match(new RegExp(`^${key}:\\s*["']?(.+?)["']?\\s*$`, 'm'))?.[1];
        articles.push({
          file: path.join(locale, domain, name),
          name,
          locale,
          domain,
          slug: field('slug'),
          title: field('title'),
          publishedAt: field('publishedAt'),
          draft: field('draft') === 'true',
          body: head ? source.slice(head[0].length) : source,
        });
      }
    }
  }
  return articles;
}
