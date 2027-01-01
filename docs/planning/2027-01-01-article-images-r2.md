# Article images on Cloudflare R2

Date: 2027-01-01
Decision: Randy asked to move all article images out of the repo, and chose `img.ranmaul.com` as the address.

- **Scope:** 70 images in 68 articles, about 102 MB. `public/assets/profile.png` stays, because the CV page uses it.
- **Place:** bucket `elabs-images`, key `articles/<folder>/<file>`. The folder and file names did not change.
- **Address:** `img.ranmaul.com` is a custom domain of the bucket. It is set in Cloudflare, not in this repo.
  The `r2.dev` address was not used, because Randy's network blocked it on 2026-09-28.
- **WebP:** each cover has a `.cover.webp` copy on R2, so pages stay as light as before (102.4 MB to 5.4 MB in total).
- **Safety:** `scripts/upload-article-images.mjs` changes links and deletes local files only after every
  hosted file has the same bytes as the local file. It never replaces a hosted file.
- **Old addresses:** `/assets/<folder>/*` returns a 301 to R2, for shared links and image search.
- **Repo size:** the old images stay in Git history. New clones are not smaller until history is rewritten,
  and that is not planned.

## Open

- The daily post job still writes covers to `public/assets/`. Its instructions are not in this repo.
  Those covers work, but they stay in the repo until someone runs `npm run images:upload -- --write`.
- `npm run images:check` is a manual check. CI does not run it.
- Eight older articles and the portfolio still use the `r2.dev` address of the same bucket.

## Way back

Revert the commit. The images return to `public/assets/` and the links point to them again.
