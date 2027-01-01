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
- Confirm internal links and related content references.
- Ensure the published URL matches `/{locale}/{domain}/{slug}`.

### 6) Post-publish maintenance

- Update article when tools/workflows change.
- Keep `updatedAt` accurate.
- Preserve slug permanence (avoid URL churn).
