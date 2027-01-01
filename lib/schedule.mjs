// Decides when an article is public. Pure functions: no disk, network or clock.
// Used by the site (lib/content.ts), scripts/smoke.mjs and scripts/publish-due.mjs.

// A date without a time means the start of that day in Jakarta (WIB).
const SITE_UTC_OFFSET = "+07:00";
const PRODUCTION_BRANCH = "main";

const DATE = /^\d{4}-\d{2}-\d{2}$/;
const DATE_TIME = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(?::\d{2}(?:\.\d+)?)?(?:Z|[+-]\d{2}:\d{2})$/;

/**
 * The moment an article becomes public, in milliseconds.
 * Throws on any other format, so a typing error can never publish an article early.
 * @param {string} publishedAt
 * @returns {number}
 */
export function releaseTime(publishedAt) {
  const value = String(publishedAt).trim();
  const day = value.slice(0, 10);
  const iso = DATE.test(value) ? `${value}T00:00:00${SITE_UTC_OFFSET}` : value;
  const time = DATE_TIME.test(iso) ? Date.parse(iso) : NaN;
  // Date.parse turns 2027-02-30 into 2 March, so check the calendar day too.
  const midnight = new Date(`${day}T00:00:00Z`);
  const realDay = !Number.isNaN(midnight.getTime()) && midnight.toISOString().startsWith(day);
  if (Number.isNaN(time) || !realDay) {
    throw new Error(`publishedAt "${value}" is not a date such as 2027-01-11 or 2027-01-11T09:00:00+07:00`);
  }
  return time;
}

/**
 * @param {{ draft: boolean, publishedAt: string }} article
 * @param {{ now: Date, showScheduled: boolean }} settings
 * @returns {boolean}
 */
export function isPublic(article, settings) {
  const time = releaseTime(article.publishedAt);
  if (article.draft) return false;
  return settings.showScheduled || time <= settings.now.getTime();
}

/**
 * Build settings from the environment.
 * - SITE_NOW: build as if it is this moment (tests only). Default: the real time.
 * - SHOW_SCHEDULED=1: also build scheduled articles. Cloudflare previews do this on their own,
 *   so a pull request shows them. Production never does.
 * @param {Record<string, string | undefined>} env
 * @returns {{ now: Date, showScheduled: boolean }}
 */
export function releaseSettings(env) {
  const now = env.SITE_NOW ? new Date(env.SITE_NOW) : new Date();
  if (Number.isNaN(now.getTime())) throw new Error(`SITE_NOW "${env.SITE_NOW}" is not a date`);
  const branch = env.CF_PAGES_BRANCH;
  if (branch === PRODUCTION_BRANCH) return { now, showScheduled: false };
  return { now, showScheduled: env.SHOW_SCHEDULED === "1" || Boolean(branch) };
}
