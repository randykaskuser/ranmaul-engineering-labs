# Workflow: article bank

The bank holds article ideas before they are written. The data is
`docs/planning/article-bank.json`. The site does not read it.

This repo is public, so **anyone can read the bank on GitHub**. Do not put private
facts, employer details or unpublished numbers in it.

## Commands

```bash
npm run bank -- next                     # the 3 next articles to write
npm run bank -- list --niche ikan        # filter: ikan, drone, tech, or a domain
npm run bank -- list --status planned
npm run bank -- show <id>                # angle, key points, sources, what Randy must supply
npm run bank -- add --niche drone --title-en "..." --title-id "..."
npm run bank -- date <id> 2027-01-20
npm run bank -- status <id> <status>
npm run bank -- check                    # also runs in init.sh and in CI
```

The two dashes after `bank` are required. Without them npm keeps the options for itself.

`tech` covers two domains, so it works in `list` only. For `add`, use `qa` or `notes`.

## From idea to article

1. **Add the idea.** `add` needs a niche and both titles. It rejects a title that is the
   same as, or close to, another idea or an existing article. If the angle is really
   different, repeat the command with `--allow-similar`. Write titles the way a reader talks,
   as in the published articles, and with one clear meaning (see `content-governance.md`).
2. **Plan it.** Open the JSON file and add `plannedDate`, `angle`, `reader`, `whyNow`,
   `keyPoints` and `sources`. Then run `status <id> planned`.
3. **Write it.** Run `show <id>`. Check each line under "Not verified", and supply the
   facts and photos under "Randy must supply". Write with the
   `technical-blogger` skill, in Notion as usual, and run
   `status <id> drafted --group <canonicalGroup>`.
4. **Publish it** with `publish-mdx-article.md`. When the article is in `content/`, run
   `status <id> published`, also if its `publishedAt` is in the future. This fails if the article does not exist or is a draft.

To stop an idea, run `status <id> dropped`. Keep the entry, so nobody adds it again.

## Fields

| Field | Meaning |
|---|---|
| `id` | Fixed name of the idea. It is not the article slug. |
| `domain` | `qa`, `fpv`, `fishkeeping` or `notes` |
| `titleEn`, `titleId` | Working titles |
| `status` | `idea`, `planned`, `drafted`, `published` or `dropped` |
| `plannedDate` | A suggestion. A late date shows `(LATE)` and never fails the check. |
| `angle`, `reader`, `whyNow` | The point, the reader with the search intent, and the evidence of interest |
| `keyPoints` | What the article must cover |
| `unverified` | Claims that need a check before they go in the article |
| `ownerInput` | Facts or photos that only Randy has. Never invent these. |
| `sources` | `url`, `title`, and `checked`: `read` (page read), `snippet` (search result only) or `not-read` |
| `canonicalGroup` | The group of the article, needed from `drafted` |

## When the check fails

- The message names the idea and the field. Correct the JSON file and run `check` again.
- `looks like the article ...` is a warning only. It often means that the article is
  published and the bank still says `planned`.
- `bank text is in the build output` means that a page or a file copies the bank. Remove that copy.
