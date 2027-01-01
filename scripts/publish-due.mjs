#!/usr/bin/env node
// Publishes scheduled articles whose time has come: compares content/ with the live sitemap,
// starts a Cloudflare Pages build if an article is missing, then waits until it is live.
// Runs from .github/workflows/publish-scheduled.yml. Safe to run twice: no build if nothing is due.
//
//   npm run schedule:check            compare only, never start a build
//   node scripts/publish-due.mjs      also start the build (needs CF_DEPLOY_HOOK_URL)

import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { isPublic, releaseTime } from '../lib/schedule.mjs';
import { readArticleFiles } from './article-files.mjs';

export const SITE_URL = 'https://ranmaul.com'; // same as lib/site.ts, a test compares them
// The same production build on its Cloudflare Pages address. ranmaul.com answers 403 to GitHub
// Actions (seen 2027-01-01), because its bot protection blocks data centers.
export const LIVE_SITEMAP = 'https://website-elabs.pages.dev/sitemap.xml';
const HOOK_HOST = 'api.cloudflare.com';
const FETCH_TIMEOUT_MS = 30_000;
const POLL_EVERY_MS = 20_000;
const MAX_POLLS = 45; // 15 minutes. A normal build takes a few minutes.

const pause = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

/** Compares the articles with the live URLs. */
export function compare(articles, liveUrls, now) {
  const url = (a) => `${SITE_URL}/${a.locale}/${a.domain}/${a.slug}`;
  const due = (a) => isPublic(a, { now, showScheduled: false });
  return {
    missing: articles.filter((a) => due(a) && !liveUrls.has(url(a))).map(url),
    early: articles.filter((a) => !due(a) && liveUrls.has(url(a))).map(url),
    waiting: articles
      .filter((a) => !a.draft && !due(a))
      .sort((a, b) => releaseTime(a.publishedAt) - releaseTime(b.publishedAt))
      .map((a) => `${a.publishedAt}  ${url(a)}`),
  };
}

async function readLiveUrls(fetchFn) {
  const res = await fetchFn(LIVE_SITEMAP, { signal: AbortSignal.timeout(FETCH_TIMEOUT_MS) });
  if (!res.ok) throw new Error(`${res.url || LIVE_SITEMAP} answered ${res.status}`);
  const urls = [...(await res.text()).matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]);
  if (urls.length === 0) throw new Error('the live sitemap has no pages');
  return new Set(urls);
}

// The hook URL is a secret: no message may contain it.
async function startBuild(hook, fetchFn) {
  let target;
  try {
    target = new URL(hook);
  } catch {
    throw new Error('CF_DEPLOY_HOOK_URL is not a URL');
  }
  if (target.protocol !== 'https:' || target.host !== HOOK_HOST) {
    throw new Error(`CF_DEPLOY_HOOK_URL must start with https://${HOOK_HOST}/`);
  }
  let res;
  try {
    res = await fetchFn(target, { method: 'POST', signal: AbortSignal.timeout(FETCH_TIMEOUT_MS) });
  } catch {
    throw new Error('the deploy hook did not answer. Run the workflow again.');
  }
  if (!res.ok) throw new Error(`the deploy hook answered ${res.status}. Check that it still exists in Cloudflare.`);
}

export async function publishDue({ articles, hook, checkOnly, fetchFn = fetch, wait = pause, clock = () => new Date(), log = console.log }) {
  const first = compare(articles, await readLiveUrls(fetchFn), clock());
  log(`schedule: ${first.waiting.length} waiting, ${first.missing.length} due but not live`);
  for (const row of first.waiting) log(`  waiting  ${row}`);
  for (const url of first.missing) log(`  due      ${url}`);
  if (first.early.length) throw new Error(`live before the publish date: ${first.early.join(', ')}`);
  if (first.missing.length === 0 || checkOnly) return first;

  if (!hook) throw new Error('articles are due, but the secret CF_DEPLOY_HOOK_URL is not set. See docs/agent/workflows/publish-mdx-article.md.');
  await startBuild(hook, fetchFn);
  log('schedule: build started');

  let missing = first.missing;
  let problem = '';
  for (let i = 0; i < MAX_POLLS; i++) {
    await wait(POLL_EVERY_MS);
    try {
      const live = await readLiveUrls(fetchFn);
      missing = first.missing.filter((url) => !live.has(url));
      problem = '';
    } catch (error) {
      problem = ` Last error: ${error.message}.`; // one failed read must not stop the wait
      continue;
    }
    if (missing.length === 0) {
      log(`schedule: live now: ${first.missing.join(', ')}`);
      return { ...first, missing };
    }
  }
  throw new Error(`still not live after the wait: ${missing.join(', ')}.${problem} Check the build log in Cloudflare Pages.`);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const args = process.argv.slice(2);
  try {
    if (args.some((a) => a !== '--check')) throw new Error(`unknown option: ${args.join(' ')}. Use --check or nothing.`);
    await publishDue({
      articles: readArticleFiles(path.resolve(import.meta.dirname, '../content')),
      hook: process.env.CF_DEPLOY_HOOK_URL,
      checkOnly: args.includes('--check'),
    });
  } catch (error) {
    console.error(`schedule: FAILED: ${error.message}`);
    process.exit(1);
  }
}
