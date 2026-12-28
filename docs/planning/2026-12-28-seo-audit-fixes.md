# SEO audit fixes

Date: 2026-12-28
Source: full site audit of ranmaul.com (71/100). Randy asked to fix the findings in parallel.
Status: merged in PR #108 and live on 2026-12-28, on Randy's command.

## Work and file owners

Each file has one owner. An owner edits and lints only its own files. The build and
smoke check run once, after all owners finish.

| Owner | Files | Work |
|---|---|---|
| Article | `lib/content.ts`, `app/[locale]/[domain]/[slug]/page.tsx` | Related links stay in one language. Breadcrumb JSON-LD. Visible byline. No scroll animation on the title, lede and cover. Light cover image. |
| Home | `app/page.tsx`, `components/layout/background-video-playlist.tsx` | Hero button opens the drone page. "Browse all notes" opens the notes page. Video loads only near the viewport, never on small screens or with Save-Data. Instagram frames load lazily and have titles. |
| Drone | `app/[locale]/drone-portfolio/page.tsx`, `components/portfolio/hero-slideshow.tsx`, `components/portfolio/photo-gallery.tsx` | Localized H1 with service and area. Start price and WhatsApp button on the first screen. Counter on one line. Filter state for screen readers. |
| Metadata | `lib/page-metadata.ts`, `app/about/page.tsx`, `app/(static)/create/page.tsx`, `app/[locale]/[domain]/page.tsx`, `public/_headers` | No site-name suffix on article titles. `noindex` on `/about` and `/create`. Indonesian titles on section pages. Long cache for hashed files. HSTS one year. |
| Content | Playwright 1.65 checklist pair, DJI O4 comparison pair, FPV articles that get a drone page link | 11 breaking changes, not eight. Relative links, no `www`. |
| Lead | `lib/cover-image.ts`, `scripts/optimize-covers.mjs`, `package.json`, `package-lock.json`, `.gitignore`, `components/layout/reveal.tsx`, `components/layout/stagger.tsx`, `components/layout/site-header.tsx`, `scripts/smoke.mjs`, docs | Cover images, animation that keeps content in the accessibility tree, menu state, new smoke checks. |

## Decisions

- **Covers:** `prebuild` writes a `.cover.webp` copy next to each local cover. Git ignores the
  copies, so new daily posts need no extra step. Pages show the WebP copy.
  `og:image` and JSON-LD keep the PNG or JPG, because some social sites reject WebP.
- **`www` redirect (Randy, 2026-12-28):** `www.ranmaul.com` redirects to `ranmaul.com` with a 301.
  The rule is in Cloudflare, not in this repo. See `docs/architecture.md`.
- **Video:** code change only. No new encoding and no upload to R2.
- **Titles:** frontmatter `title` is also the visible H1, so headlines do not change.

## Not in this branch, and why

- **Cloudy-eye dates:** Notion is the source of both articles, and the sync overwrites
  the repo. Randy must correct the date in Notion.
- **Facts only Randy knows** (About text and certificate: done, see `2026-12-28-about-page.md`): Li-ion figures, site name,
  featured stubs.
- **Settings outside the repo:** `pages.dev` redirect, R2 custom domain, GitHub profile,
  Search Console, Google Business Profile.
- **Left for a later decision:** lower-case tags (changes URLs), CSP enforcement (AdSense is not
  approved yet), CV rule in `robots.txt`, click-to-load Instagram (needs thumbnails), mapping page
  (routing is locked).

## Verification

- `CI=1 ./init.sh` exits 0.
- Built pages: 0 related links to the other language, `noindex` on both pages, breadcrumbs on every
  article, article titles without the suffix.
- Playwright at 390px and 1440px on `/`, `/id`, both drone pages and one article per language:
  no page errors, no sideways scroll, WhatsApp button on the first screen, no `.mp4` request
  before scroll.
