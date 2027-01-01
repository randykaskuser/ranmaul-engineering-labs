# Article content bank

Date: 2027-01-01. Feature 24. How to use it: `docs/agent/workflows/article-bank.md`.

## Problem

The last article is from 2026-11-23. Randy asked for a place to store article ideas and for
three planned articles in each niche: fish, drone and tech.

## Design

| Part | File |
|---|---|
| Data, the only source of truth | `docs/planning/article-bank.json` |
| Rules, without disk access | `scripts/article-bank-core.mjs` |
| Commands and file access | `scripts/article-bank.mjs` |
| Tests | `scripts/article-bank.test.mjs` |

`init.sh` and CI run the tests and `check`. There is no new dependency: the script uses Node
and `gray-matter`, which the site already has.

## Why this design

- **One JSON file** gives a diff per idea in git, works on both computers and needs no account.
- **A Notion database** would need a second sync, and CI could not check it without a secret.
- **A Markdown table** is easy to read, but a script cannot validate it safely.
- **One MDX draft per idea** would put ideas in `content/`, next to the code that builds public pages.
- **A web page or admin screen** is outside the scope in `roadmap-scope-guardrails.md`.

## Decisions

- The bank is outside `content/` and `public/`, and no site code imports it. `check` also searches
  `out/` for the angle of each idea. It does not search for titles, because a title becomes public
  when the article is published.
- A match with an existing article stops `add`, but is only a warning in `check`. The Notion sync can
  add an article before the bank is updated, and that must not break CI.
- An idea needs two titles only. The plan fields are required from the status `planned`.
- A late date never fails the check. Dates are suggestions.

## The first nine ideas

They were chosen after a look at current interest on 2027-01-01: Google Trends for Indonesia,
IntoFPV, Hacker News, and release pages. Each idea stores its evidence in `whyNow`.

- The signals for fish are weak. Search volume is low, and one news outlet wrote most of the
  Channa auranti articles that were found.
- Reddit and some forums could not be read, so they are not part of the evidence.
- Each topic also has a use that lasts longer than the trend.

## The seven-day plan (1 to 7 January 2027)

The first plan was 11 to 17 January. Randy moved it ten days earlier on 2027-01-01.

Randy wants three articles a day for seven days: one drone, one fish, one tech. Twelve ideas were
added on 2027-01-01, and all 21 ideas got a date in that week. `npm run bank -- list` shows the plan.

- **Trends evidence:** Google Trends for Indonesia, last 90 days, read on 2027-01-01. A percentage is
  the growth of a related query. It is not a search volume.
- **Weak signals:** white spot, analog video on DJI goggles, and Stryker have no search figure from
  Indonesia. Their `whyNow` says so.
- **Rules:** the key articles in PM 63/2021, UU 21/2025 and Permen KP 19/2020 were checked in the
  official PDF files.
- **Link order:** an article must not link to an article with a later date. The smoke check fails on that.

## Not included

Image upload, reminders, automatic publishing, and any page on the site.
