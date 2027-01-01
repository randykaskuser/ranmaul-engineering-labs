# Publish an MDX article (Workspace Workflow)

This workflow is the repeatable procedure for publishing content in this repo.

## Preconditions

- You understand and will follow:
  - `docs/agent/rules/routing-and-taxonomy-contract.md`
  - `docs/agent/rules/frontmatter-and-slug-contract.md`
  - `docs/agent/rules/content-governance.md`

## Steps

### 1) Draft

- Pick `locale` and `domain`.
- Choose a localized `slug` according to locale keyword intent.
- Assign `canonicalGroup`.
- Write a structured draft with evidence and reasoning.

### 2) Technical review

- Verify claims, configs, and reproducibility.
- Ensure troubleshooting/decision trail is explicit.

### 3) Editorial review

- Check title clarity, metadata quality, readability.
- Validate tags and taxonomy consistency.
- Confirm the “no fluff” writing rule.

### 4) Move the images to R2

Article images do not stay in the repo (Randy, 2027-01-01).

1. Save the images in `public/assets/<article>/` and link them as `/assets/<article>/<file>`.
2. Run `npm run images:upload` to see the list. Add `-- --write` to move them. This needs `npx wrangler login`.
3. Run `npm run images:check`.
4. Commit the MDX files. Do not commit the image files.

To change an image that is already on R2, use a new file name. Browsers keep the old one for a year.

### 5) Publish

- Set `draft: false`.
- Set `publishedAt`. Today or earlier: the article goes live after the merge. A future date: it
  goes live on that date (see "Schedule an article").
- Confirm internal links and related content references.
- Ensure the published URL matches `/{locale}/{domain}/{slug}`.

#### Schedule an article

1. Set `publishedAt` to the release date, for example `"2027-01-11"`. This means 00:00 WIB.
   For a later hour use `"2027-01-11T09:00:00+07:00"`.
2. Merge the article. It stays hidden until that date. The Cloudflare preview of a pull request
   shows it. Locally, use `SHOW_SCHEDULED=1 npm run dev`.
3. Change the title, text, cover or date with a normal pull request before the date.
4. Run `npm run schedule:check` to see what waits.

Do not link to an article with a later date. The smoke check fails on such a link.

The night run is `.github/workflows/publish-scheduled.yml`. It often starts hours late. To publish
at once, open Actions, "Publish scheduled articles", Run workflow.

One-time setup (Randy):

1. In Cloudflare, open Workers & Pages, `website-elabs`, Settings, and add a deploy hook for the
   branch `main`.
2. In GitHub, open the repo Settings, Secrets and variables, Actions, and add the address as
   `CF_DEPLOY_HOOK_URL`. Keep it secret: anyone who has it can start builds.

### 6) Post-publish maintenance

- Update article when tools/workflows change.
- Keep `updatedAt` accurate.
- Preserve slug permanence (avoid URL churn).
