# Scheduled publishing

Status: built on 2027-01-01. Decision: Randy, 2027-01-01.

## Goal

Merge articles early, as on YouTube. Each article goes live on its own date. Until then, the
title, text, cover and date can still change.

## How it works

1. `publishedAt` is the release date. A date without a time means 00:00 in Jakarta (WIB).
2. The build leaves out drafts and articles with a future `publishedAt` (`lib/schedule.mjs`,
   used by `lib/content.ts`). They are in no page, list, feed or sitemap.
3. `.github/workflows/publish-scheduled.yml` runs twice each night. `scripts/publish-due.mjs`
   compares `content/` with the live sitemap. If an article is due, it starts a Cloudflare
   Pages build through a deploy hook and waits until the article is live.

## Choices

- **GitHub Actions starts the build, not a Cloudflare Worker.** It needs one secret and no new
  service. GitHub starts scheduled runs hours late: the Notion sync, planned for 04:00 WIB, ran
  between 07:28 and 10:22 WIB from 28 December to 1 January. So the first run is planned for
  00:10 WIB. An article can be late, never early. If an exact hour matters later, call the same
  hook from a Worker.
- **The script reads the sitemap from `website-elabs.pages.dev`.** It is the same production build.
  `ranmaul.com` answers 403 to GitHub Actions. If `pages.dev` ever redirects to `ranmaul.com`, allow
  the script in Cloudflare first.
- **No build when nothing is due.** The script is safe to run many times.
- **Cloudflare previews show scheduled articles,** so a pull request shows the real page.
  Anyone with the preview address can open it. Production never shows them.
- **Off by default.** Without the secret `CF_DEPLOY_HOOK_URL` no build starts. The run then
  fails as soon as an article is due.

## Limits

- The repo is public. Anyone can read a scheduled article on GitHub before its date.
- Any other production build on or after the date also publishes the article.
- GitHub turns off scheduled workflows in a public repo after 60 days without activity.
