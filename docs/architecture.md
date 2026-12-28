# Architecture

## Stack

Frontend:
- Next.js
- TypeScript
- TailwindCSS

Deployment:
- Vercel

Content:
- MDX (future phase)

Comments:
- Giscus (future phase)

Analytics:
- Plausible or Umami (future phase)

---

# Core Sections

/app
/components
/content
/lib
/styles
/docs

---

# Content Structure

/content
    /qa
    /fpv
    /fishkeeping

---

# Route Structure

/                               (English home)
    /create, /cv-randy-maulana   (English only)
    /{locale}                       (en | id home)
    /{locale}/{domain}              (qa | fpv | fishkeeping | notes)
    /{locale}/{domain}/{slug}
    /{locale}/tags, /{locale}/tags/{tag}
    /{locale}/drone-portfolio, /{locale}/tools, /{locale}/projects, /{locale}/contact, /{locale}/privacy, /{locale}/about
    /{locale}/feed.xml              (RSS 2.0, published articles of that locale)
    /sitemap.xml, /robots.txt, /ads.txt

Drone portfolio Flight Map (`components/portfolio/flight-map.tsx`):
- Vanilla Leaflet 1.9.4, imported in the browser only after the section nears the
  viewport. Esri World Imagery (no place-name overlay, see spec), authenticated with the public,
  referrer-restricted `NEXT_PUBLIC_ESRI_API_KEY` (see README). No key: no section.
- Data: portfolio frontmatter `coordinates` / `flightType` (`lib/portfolio.ts`).

Locale handling (static export, no middleware):
- Links to locale-only sections go through `localizeHref()` in `lib/site.ts`.
- Bilingual page copy uses `Localized` + `pick()` from `lib/site.ts`.
- The EN/ID toggle uses `getLocaleSwitchHref()` plus an article translation map
  built in `app/layout.tsx` at build time. It never links to a missing page.
- `<html lang>`: `scripts/set-html-lang.mjs` (npm `postbuild`) sets `lang="id"`
  on `out/id/**`; `HtmlLang` in `translation-context.tsx` updates it on client
  navigation.
- Legacy URLs (`/qa-lab`, `/fpv-lab`, `/fishkeeping`, `/drone-portfolio`, `/qa`,
  `/fpv`, `/notes`, `/tools`, `/projects`, `/contact`, `/privacy`, `/about`) are 301s in `public/_redirects` (Cloudflare Pages).
- `www.ranmaul.com` redirects to `ranmaul.com` (301, path and query kept). This is a Cloudflare redirect
  rule on the zone, "Redirect www to the main address". It is not in this repo.

RSS: `app/[locale]/feed.xml/route.ts` is a force-static Route Handler, so the
build writes `out/{locale}/feed.xml`. Items are summary-only (frontmatter
`description`). `createPageMetadata` adds the feed autodiscovery `<link>` for the
page's locale; the footer links to it.

Article covers: `scripts/optimize-covers.mjs` (npm `prebuild`) writes a `.cover.webp` copy
(1600px wide at most) next to each local PNG or JPG cover. Git ignores the copies.
Pages show the copy through `displayCover()` in `lib/cover-image.ts`. `og:image` and
JSON-LD keep the original, because some social sites reject WebP. Covers on R2 are
not converted.

Homepage background video: only the poster loads at first. A clip loads when the
section nears the viewport, and never below 768px, with Save-Data, or with reduced
motion.

---

# Design Direction

References:
- Vercel
- Linear
- technical engineering blogs

Style:
- minimal
- readable
- technical
- content-first

---

# Future Features

Planned later:
- MDX blog engine
- tagging system
- search
- SEO enhancements
- utilities/tools
- article recommendations
- YouTube integration

These are NOT part of MVP Phase 1.