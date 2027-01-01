#!/usr/bin/env node
// Smoke check for the static export in out/. Run after `npm run build`.
// Checks: key routes exist, internal links resolve, /id pages have lang="id",
// each locale's RSS feed lists its articles with resolvable links,
// MDX filenames match their frontmatter slugs, every published article has a
// real output page, no article page is a Next.js error fallback, related links
// stay in the article's language, the authoring guide is noindex and About is not, no page links to
// the www host, share images are not WebP, and ads.txt
// and the AdSense tag on every page use the same publisher ID.
// Drafts and scheduled articles (future publishedAt) must not appear anywhere in out/.
// SITE_NOW and SHOW_SCHEDULED must have the same values as in the build (lib/schedule.mjs).
// Exits 1 and lists every failure. No dependencies.

import fs from 'node:fs';
import path from 'node:path';
import { isPublic, releaseSettings, releaseTime } from '../lib/schedule.mjs';
import { DOMAINS, LOCALES, readArticleFiles } from './article-files.mjs';

const OUT = path.resolve(process.cwd(), 'out');
const CONTENT_ROOT = path.resolve(process.cwd(), 'content');

if (!fs.existsSync(OUT)) {
  console.error('smoke: out/ not found. Run `npm run build` first.');
  process.exit(1);
}

function walk(dir) {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    const p = path.join(dir, e.name);
    return e.isDirectory() ? walk(p) : [p];
  });
}

// Maps a URL path to a file the static host would serve, or null.
function resolveUrl(urlPath) {
  const clean = urlPath.replace(/\/+$/, '') || '/';
  const rel = decodeURIComponent(clean).replace(/^\//, '');
  const candidates = clean === '/'
    ? ['index.html']
    : [rel, `${rel}.html`, path.join(rel, 'index.html')];
  return candidates.find((c) => {
    const f = path.join(OUT, c);
    return fs.existsSync(f) && fs.statSync(f).isFile();
  }) ?? null;
}

// Sources of Cloudflare Pages redirects count as valid link targets.
const redirectSources = new Set(
  fs.readFileSync(path.join(OUT, '_redirects'), 'utf8')
    .split('\n')
    .map((l) => l.trim())
    .filter((l) => l && !l.startsWith('#'))
    .map((l) => l.split(/\s+/)[0]),
);

const failures = [];
const htmlFiles = walk(OUT).filter((f) => f.endsWith('.html'));

// 1. Key routes exist.
const required = ['/', '/en', '/id', '/sitemap.xml', '/robots.txt', '/ads.txt'];
for (const locale of LOCALES) {
  required.push(`/${locale}/drone-portfolio`, `/${locale}/feed.xml`, `/${locale}/privacy`, `/${locale}/about`);
  for (const domain of DOMAINS) required.push(`/${locale}/${domain}`);
}
for (const route of required) {
  if (!resolveUrl(route)) failures.push(`missing route: ${route}`);
}

// AdSense: ads.txt authorizes a publisher, and every page loads that publisher's tag.
const adsTxt = resolveUrl('/ads.txt') ? fs.readFileSync(path.join(OUT, 'ads.txt'), 'utf8') : '';
const publisherId = adsTxt.match(/^google\.com, (pub-\d{16}), DIRECT, f08c47fec0942fa0$/m)?.[1];
if (!publisherId) failures.push('ads.txt has no valid google.com line');

// 1b. Article source guard. Incident 2026-10-23: PR #54 shipped MDX files named
// `en-…`/`id-…` while the page renderer resolves `${slug}.mdx`, so both article
// pages prerendered as Next.js 404 fallbacks while the build exited 0. The
// filename must always match the frontmatter slug exactly.
const articleMeta = new Map(); // public articles: "locale/domain/slug" -> { file, title }
const hidden = []; // drafts and scheduled articles
const release = releaseSettings(process.env);
const sources = new Map();
for (const article of readArticleFiles(CONTENT_ROOT)) {
  const { file, name, locale, domain, slug } = article;
  if (!slug) {
    failures.push(`mdx missing slug frontmatter: ${file}`);
    continue;
  }
  if (name !== `${slug}.mdx`) {
    failures.push(`mdx filename does not match slug "${slug}": ${file} (rename to ${locale}/${domain}/${slug}.mdx)`);
  }
  const key = `${locale}/${domain}/${slug}`;
  try {
    if (isPublic(article, release)) articleMeta.set(key, { file, title: article.title });
    else hidden.push({ key, article });
    sources.set(key, article);
  } catch (error) {
    failures.push(`${file}: ${error.message}`);
  }
}

// A link to an article that goes live later is broken until that day.
for (const [key, article] of sources) {
  if (article.draft) continue;
  for (const [, target] of article.body.matchAll(/\/((?:en|id)\/[a-z]+\/[a-z0-9-]+)/g)) {
    const other = sources.get(target);
    if (other && !other.draft && releaseTime(other.publishedAt) > releaseTime(article.publishedAt) && releaseTime(other.publishedAt) > release.now.getTime()) {
      failures.push(`${key} links to ${target}, which goes live later (${other.publishedAt})`);
    }
  }
}

// Hidden articles leave no trace: no page, and no address in any page, feed, sitemap or script.
if (hidden.length > 0) {
  const texts = walk(OUT).filter((f) => /\.(?:html|txt|xml|js|json)$/.test(f));
  for (const file of texts) {
    const text = fs.readFileSync(file, 'utf8');
    for (const { key } of hidden) {
      if (text.includes(key)) failures.push(`hidden article ${key} appears in ${path.relative(OUT, file)}`);
    }
  }
  for (const { key } of hidden) {
    if (resolveUrl(`/${key}`)) failures.push(`hidden article has a page: ${key}`);
  }
}

// Every published article must have a real output page. Catches the mismatch
// between route enumeration (which reads slugs from frontmatter) and the page
// renderer's `${slug}.mdx` lookup.
for (const key of articleMeta.keys()) {
  if (!resolveUrl(`/${key}`)) failures.push(`article page missing from out/: ${key}`);
}

// At least one article per locale (/{locale}/{domain}/{slug}).
for (const locale of LOCALES) {
  const articles = htmlFiles.filter((f) => {
    const parts = path.relative(OUT, f).split(path.sep);
    return parts.length === 3 && parts[0] === locale && DOMAINS.includes(parts[1]);
  });
  if (articles.length === 0) failures.push(`no articles found for locale: ${locale}`);
}

// RSS feeds: one item per published article of the locale, links resolve.
for (const locale of LOCALES) {
  const feedFile = path.join(OUT, locale, 'feed.xml');
  if (!fs.existsSync(feedFile)) continue; // already reported as a missing route
  const xml = fs.readFileSync(feedFile, 'utf8');
  if (!/^<\?xml[^>]*\?>\s*<rss version="2\.0"/.test(xml)) failures.push(`feed is not RSS 2.0: ${locale}/feed.xml`);
  if (!xml.includes(`<language>${locale}</language>`)) failures.push(`feed language is not ${locale}: ${locale}/feed.xml`);
  const links = [...xml.matchAll(/<item>[\s\S]*?<link>([^<]+)<\/link>/g)].map((m) => new URL(m[1]).pathname);
  const pages = htmlFiles.filter((f) => {
    const parts = path.relative(OUT, f).split(path.sep);
    return parts.length === 3 && parts[0] === locale && DOMAINS.includes(parts[1]);
  });
  if (links.length !== pages.length) {
    failures.push(`feed ${locale}/feed.xml has ${links.length} items, expected ${pages.length} articles`);
  }
  for (const link of links) {
    if (!link.startsWith(`/${locale}/`) || !resolveUrl(link)) failures.push(`feed ${locale}/feed.xml links to missing page: ${link}`);
  }
}

// 2. Internal links resolve. 3. /id pages have lang="id".
const ATTR = /\s(?:href|src)="([^"]*)"/g;
const EXTERNAL = /^(?:[a-z][a-z0-9+.-]*:|\/\/|#)/i;
const broken = new Map(); // target -> first page that links to it
let linkCount = 0;

for (const file of htmlFiles) {
  const html = fs.readFileSync(file, 'utf8');
  const relPage = path.relative(OUT, file);
  const pageUrl = '/' + relPage.replace(/(?:index)?\.html$/, '');
  const parts = relPage.split(path.sep);
  const isArticle = parts.length === 3 && LOCALES.includes(parts[0]) && DOMAINS.includes(parts[1]);

  for (const [, raw] of html.matchAll(ATTR)) {
    const value = raw.replace(/&amp;/g, '&').trim();
    if (!value || EXTERNAL.test(value)) continue;
    const target = new URL(value, `https://smoke.local${pageUrl}`).pathname;
    linkCount++;
    if (resolveUrl(target) || redirectSources.has(target.replace(/\/+$/, ''))) continue;
    if (!broken.has(target)) broken.set(target, relPage);
  }

  const head = html.slice(0, html.indexOf('</head>'));
  if (publisherId && !head.includes(`<script async="" src="https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=ca-${publisherId}"`)) {
    failures.push(`AdSense tag missing from head: ${relPage}`);
  }

  if (relPage.startsWith(`id${path.sep}`) && !/<html[^>]*\slang="id"/.test(html)) {
    failures.push(`lang is not "id": ${relPage}`);
  }

  // 4. No article page may be a silent Next.js error fallback. next build
  // exits 0 when a static page renders notFound(), emitting a 404 fallback
  // page at the article path; the lang check alone is not enough to catch it.
  if (isArticle) {
    if (/<html[^>]*\sid="__next_error__"/.test(html) || html.includes('NEXT_HTTP_ERROR_FALLBACK')) {
      failures.push(`error fallback page instead of article: ${relPage}`);
    } else {
      const meta = articleMeta.get(relPage.replace(/\.html$/, ''));
      const pageTitle = (html.match(/<title>([^<]*)<\/title>/)?.[1] ?? '')
        .replace(/&#x([0-9a-f]+);/gi, (_, h) => String.fromCodePoint(parseInt(h, 16)))
        .replace(/&#(\d+);/g, (_, d) => String.fromCodePoint(Number(d)))
        .replace(/&quot;/g, '"')
        .replace(/&lt;/g, '<')
        .replace(/&gt;/g, '>')
        .replace(/&amp;/g, '&');
      if (meta?.title && !pageTitle.includes(meta.title)) {
        failures.push(`article title mismatch: ${relPage} (expected "${meta.title}")`);
      }
    }
  }
}

// 5. SEO guards (audit 2026-12-28).
const readPage = (route) => {
  const file = resolveUrl(route);
  return file ? fs.readFileSync(path.join(OUT, file), 'utf8') : '';
};
const ROBOTS_NOINDEX = /<meta name="robots" content="noindex/;
// /create is an authoring guide. The About pages have real text since 2026-12-28.
if (!ROBOTS_NOINDEX.test(readPage('/create'))) failures.push('page must be noindex: /create');
for (const locale of ['en', 'id']) {
  if (ROBOTS_NOINDEX.test(readPage(`/${locale}/about`))) failures.push(`page must be indexable: /${locale}/about`);
}
for (const file of htmlFiles) {
  const html = fs.readFileSync(file, 'utf8');
  const relPage = path.relative(OUT, file);
  if (/href="https?:\/\/www\.ranmaul\.com/.test(html)) failures.push(`link to the www host: ${relPage}`);
  if (/<meta property="og:image" content="[^"]+\.webp"/.test(html)) failures.push(`share image is WebP: ${relPage}`);
  const key = relPage.replace(/\.html$/, '').split(path.sep).join('/');
  if (!articleMeta.has(key)) continue;
  if (!html.includes('"@type":"BreadcrumbList"')) failures.push(`article has no breadcrumbs: ${relPage}`);
  const related = html.match(/>Related<\/h2>[\s\S]*?<\/ul>/)?.[0];
  if (!related) failures.push(`article has no Related block: ${relPage}`);
  for (const [, href] of (related ?? '').matchAll(/href="([^"]*)"/g)) {
    if (!href.startsWith(`/${key.split('/')[0]}/`)) failures.push(`related link in the other language: ${href} in ${relPage}`);
  }
}

for (const [target, page] of broken) {
  failures.push(`broken link: ${target} (first seen in ${page})`);
}

console.log(
  `smoke: ${htmlFiles.length} pages, ${linkCount} internal links, ${required.length} key routes checked`,
);
if (failures.length) {
  console.error(`smoke: FAILED (${failures.length})`);
  for (const f of failures) console.error(`  - ${f}`);
  process.exit(1);
}
console.log(`smoke: OK (${articleMeta.size} public articles, ${hidden.length} drafts or scheduled)`);
