import assert from 'node:assert/strict';
import fs from 'node:fs';
import { test } from 'node:test';
import { isPublic, releaseSettings, releaseTime } from '../lib/schedule.mjs';
import { LIVE_SITEMAP, SITE_URL, compare, publishDue } from './publish-due.mjs';

const at = (iso) => ({ now: new Date(iso), showScheduled: false });
const article = (slug, publishedAt, draft = false) => ({ locale: 'id', domain: 'fpv', slug, publishedAt, draft });
const urlOf = (slug) => `${SITE_URL}/id/fpv/${slug}`;

test('a date starts at midnight in Jakarta', () => {
  const a = article('a', '2027-01-11');
  assert.equal(isPublic(a, at('2027-01-10T16:59:59Z')), false);
  assert.equal(isPublic(a, at('2027-01-10T17:00:00Z')), true);
});

test('a date with a time uses that time', () => {
  const a = article('a', '2027-01-11T09:00:00+07:00');
  assert.equal(isPublic(a, at('2027-01-11T01:59:59Z')), false);
  assert.equal(isPublic(a, at('2027-01-11T02:00:00Z')), true);
});

test('unclear dates are rejected', () => {
  for (const bad of ['', '2027/01/11', '11-01-2027', '2027-02-30', '2027-13-01', '2027-01-11T09:00', 'besok']) {
    assert.throws(() => releaseTime(bad), /is not a date/, bad);
  }
});

test('a draft is never public', () => {
  const draft = article('a', '2020-01-01', true);
  assert.equal(isPublic(draft, at('2027-01-01T00:00:00Z')), false);
  assert.equal(isPublic(draft, { ...at('2027-01-01T00:00:00Z'), showScheduled: true }), false);
});

test('only previews and SHOW_SCHEDULED=1 show scheduled articles', () => {
  const shows = (env) => releaseSettings(env).showScheduled;
  assert.equal(shows({}), false);
  assert.equal(shows({ SHOW_SCHEDULED: '1' }), true);
  assert.equal(shows({ CF_PAGES_BRANCH: 'feat/x' }), true);
  assert.equal(shows({ CF_PAGES_BRANCH: 'main' }), false);
  assert.equal(shows({ CF_PAGES_BRANCH: 'main', SHOW_SCHEDULED: '1' }), false);
  assert.throws(() => releaseSettings({ SITE_NOW: 'soon' }), /not a date/);
});

test('the script and the site use the same address', () => {
  const site = fs.readFileSync(new URL('../lib/site.ts', import.meta.url), 'utf8');
  assert.equal(site.match(/SITE_URL\s*=\s*["']([^"']+)["']/)?.[1], SITE_URL);
});

test('compare finds missing, early and waiting articles', () => {
  const list = [article('old', '2026-12-01'), article('due', '2027-01-11'), article('later', '2027-01-12'), article('leak', '2027-01-13'), article('draft', '2026-01-01', true)];
  const result = compare(list, new Set([urlOf('old'), urlOf('leak')]), new Date('2027-01-11T00:00:00Z'));
  assert.deepEqual(result.missing, [urlOf('due')]);
  assert.deepEqual(result.early, [urlOf('leak')]);
  assert.equal(result.waiting.length, 2);
});

// A fake site: the article goes live `after` sitemap reads once the hook is called.
function fakeSite({ live, adds = [], after = 1, hookStatus = 200, failReads = [] }) {
  const calls = { hook: 0, reads: 0 };
  let sinceHook = 0;
  const fetchFn = async (url, options) => {
    if (options?.method === 'POST') {
      calls.hook++;
      return new Response('', { status: hookStatus });
    }
    assert.equal(String(url), LIVE_SITEMAP); // ranmaul.com blocks GitHub Actions
    calls.reads++;
    if (calls.hook) sinceHook++;
    if (failReads.includes(calls.reads)) return new Response('', { status: 503 });
    const urls = [...live, ...(calls.hook && sinceHook >= after ? adds : [])];
    return new Response(urls.map((u) => `<loc>${u}</loc>`).join(''));
  };
  return { calls, fetchFn };
}
const HOOK = 'https://api.cloudflare.com/client/v4/pages/webhooks/deploy_hooks/secret-id';
const run = (site, options = {}) => publishDue({
  articles: [article('old', '2026-12-01'), article('due', '2027-01-11')],
  hook: HOOK,
  checkOnly: false,
  fetchFn: site.fetchFn,
  wait: async () => {},
  clock: () => new Date('2027-01-11T00:00:00Z'),
  log: () => {},
  ...options,
});

test('a due article starts one build and the run waits until it is live', async () => {
  const site = fakeSite({ live: [urlOf('old')], adds: [urlOf('due')], after: 3, failReads: [2] });
  assert.deepEqual((await run(site)).missing, []);
  assert.equal(site.calls.hook, 1);
  assert.equal(site.calls.reads, 4);
});

test('no build when nothing is due, and none with --check', async () => {
  const done = fakeSite({ live: [urlOf('old'), urlOf('due')] });
  await run(done, { hook: undefined });
  const check = fakeSite({ live: [urlOf('old')] });
  assert.equal((await run(check, { checkOnly: true })).missing.length, 1);
  assert.equal(done.calls.hook + check.calls.hook, 0);
});

test('problems fail with a clear message that never shows the hook', async () => {
  const live = [urlOf('old')];
  const cases = [
    [fakeSite({ live }), { hook: undefined }, /CF_DEPLOY_HOOK_URL is not set/],
    [fakeSite({ live }), { hook: 'https://example.com/secret-id' }, /must start with/],
    [fakeSite({ live }), { hook: 'secret-id' }, /is not a URL/],
    [fakeSite({ live, hookStatus: 404 }), {}, /answered 404/],
    [fakeSite({ live }), {}, /still not live/],
    [fakeSite({ live: [] }), {}, /has no pages/],
    [fakeSite({ live: [...live, urlOf('due')] }), { clock: () => new Date('2027-01-01T00:00:00Z') }, /before the publish date/],
  ];
  for (const [site, options, message] of cases) {
    await assert.rejects(run(site, options), (error) => {
      assert.match(error.message, message);
      assert.doesNotMatch(error.message, /secret-id/);
      return true;
    });
  }
});
