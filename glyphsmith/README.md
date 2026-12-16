# Glyphsmith family kit

**Vendored copy.** Edit only in `glyphsmith/docs/family-kit/`, then copy it again into every site. Never fork these files per site. Each site overrides from its own stylesheet. The spec is `docs/family-redesign.md`, section 1 (kit) and section 8 (verification).

## Files

| File | What it is |
|---|---|
| `glyphsmith-family.css` | Tokens (§1.2) and shared components (§1.3): heat marker and pill, stamp, lockup and chapter mark, plate, buttons, link, chapter handoff, hallmark footer and story map. Prefixed `gs-`, no framework assumptions. `@font-face` points to `./fonts/`. The site's temper comes from `data-gs-site="ann\|blog\|ami\|dev\|uber\|academic"` on `<html>`, or on `<body>` where the framework owns `<html>`. About 4.3 KB gzipped, under the 8 KB budget. |
| `fonts/` | Self-hosted woff2: Chakra Petch 600/700, Inter 400/500/600, JetBrains Mono 400/500 (132 KB total). Preload only `chakra-petch-600` and `inter-400`. |
| `glyph.svg` | The S mark, `viewBox 0 0 413.5 258`, `fill="currentColor"`. |
| `glyph-gold.svg` | The S in hub gold `#E2A33A`, for dark surfaces and favicons. |
| `glyph-gold-dark.svg` | The S in darker gold `#B07A1E`, for paper (light) surfaces. |
| `family.json` | The canonical family list (§1.5 and the narrative in §N): chapter, numeral, title, domain, url, mirrors, site key, role, accent, opening line. All shared markup is generated from it. |
| `family-markup.mjs` | Reference markup builders (`lockup`, `opening`, `handoff`, `storyMap`, `footer`, `heatOf`, `glyph`). Node 18+, no dependencies. Run it to regenerate `snippets/`, or import it from a build script. |
| `snippets/<site>.html` | Generated reference markup per site: `uber`, `academic`, `ann`, `ami`, `dev`, `blog`, `forge` (glyphsmith.dev), and `uber-iscool` (the ubermensch.is-cool.dev mirror). Port it to your framework with the same class names, `rel="me"` and aria. Do not hand-edit these files. |
| `snippets/glyph-path.txt` | The S path data (`GLYPH_PATH`), used by `family-markup.mjs`. |
| `crawl-diff.mjs` | The re-crawl diff from §8. It checks that a site still has every page and outbound link in the baseline. |
| `README.md` | This file. |

## Vendoring into a site

1. Copy the kit into the folder your site section names (for example `public/glyphsmith/` for Next.js static assets):
   ```sh
   mkdir -p <repo>/public/glyphsmith
   cp -r glyphsmith-family.css fonts glyph.svg glyph-gold.svg glyph-gold-dark.svg family.json README.md <repo>/public/glyphsmith/
   ```
   `snippets/`, `family-markup.mjs` and `crawl-diff.mjs` are tools. Vendor them only if the site's build uses them.
2. Keep `glyphsmith-family.css` byte-identical to this copy. Put the site's own tweaks in the site's stylesheet.
3. Set `data-gs-site` on `<html>` (or `<body>`) and link the CSS. Preload the two fonts:
   ```html
   <link rel="preload" href="/glyphsmith/fonts/chakra-petch-600.woff2" as="font" type="font/woff2" crossorigin>
   <link rel="preload" href="/glyphsmith/fonts/inter-400.woff2" as="font" type="font/woff2" crossorigin>
   <link rel="stylesheet" href="/glyphsmith/glyphsmith-family.css">
   ```
4. Port the markup from `snippets/<site>.html`. Replace the lockup name with the site's own wordmark and the footer legal line with the site's own text, verbatim.
5. To update later, edit here, regenerate, and copy again into every repo. Check that the copies match with `cmp`.

## Framework notes (from the first vendoring round)

- **Cascade.** The kit's rules are unlayered and use single-class selectors. A site's own CSS wins only by loading later or by being more specific. Tailwind 4 puts its utilities in `@layer utilities`, so unlayered kit rules beat them (for example `.gs-plate { display: block }` beats `flex` or `hidden` on the same element). Override with a compound selector (`.gs-plate.my-card`) or a wrapper element instead of a utility. Where the kit link loads after the framework's CSS bundle (Next.js), kit rules win equal-specificity ties.
- **Tailwind preflight.** If the site uses a Tailwind base reset from a plain stylesheet, load it before the kit.
- **Formatters.** Prettier and lint-staged hooks will reformat the vendored CSS on commit. Add the vendored folder to `.prettierignore` (or the formatter's ignore list) so the copy stays byte-identical.
- **Sites that already serve the same fonts** (glyphsmith.dev) may import the kit without its `@font-face` block (`sed "/^@font-face/d"`), so each face downloads once. Keep the rest byte-identical.
- **Pills** are capped at 18em with an ellipsis. Put longer free text (a hero badge) in a site class, not in a pill.
- **Hover contrast.** `--gs-steel` on `--gs-night-3` is 4.43:1, so a hovered link plate lifts its secondary text (`--gs-fg-3`) to `--gs-fg-2`. Don't set steel text directly inside a link plate; use `var(--gs-fg-3)`.
- **Legal line.** The footer's legal line is each site's own text. A site that had none uses `© 2026 Ann Naser Nabil`, as in the snippets.

## Regenerating the snippets

Edit `family.json` (or the builders in `family-markup.mjs`), then run:

```sh
cd docs/family-kit
node family-markup.mjs        # rewrites snippets/*.html and lists each file it wrote
```

The output depends only on `family.json` and `snippets/glyph-path.txt`, so a run with no edits reproduces the committed snippets exactly. Commit the regenerated snippets together with the data change.

## Running crawl-diff

Node 18+. It uses Playwright from `/home/magus/.local/lib/node_modules/@playwright/mcp/node_modules/playwright`, with no new dependency. It tries Playwright's bundled Chromium first and falls back to `/usr/bin/chromium`. On this machine the bundled headless shell (revision 1226) is not installed, so it uses `/usr/bin/chromium`. You can also pass `--chromium <path>` or set `CHROMIUM_PATH`.

```sh
node docs/family-kit/crawl-diff.mjs <crawlOrigin> <productionOrigin> [--baseline path] [--out json] [--report json]
       [--max 400] [--wait 1500] [--stable 2500] [--settle-max 15000] [--concurrency 4] [--allow-known-404] [--bookmarks] [--no-sitemap] [--chromium path] [--quiet]
```

- `crawlOrigin`: what to crawl. Use a local preview (`http://localhost:4173`) or production.
- `productionOrigin`: the site this crawl stands for. Every same-origin URL is rewritten to it before the comparison.
- `--baseline`: defaults to `docs/portfolio-url-baseline.json`. It is keyed by `"<productionOrigin>/"` with `{ pages: { url: { status, title } }, outbound: [...] }`. For ubermensch.is-cool.dev, pass `--baseline docs/portfolio-url-baseline-iscool.json`.
- `--out`: writes this crawl in the same baseline format, so you can record a new baseline.
- `--report`: writes the diff as JSON.
- `--allow-known-404`: tolerates baseline pages that were already 404 in the baseline (the 32 nabil.iam.bd tag/privacy/terms pages). Without it they must be 200, as §3.4 and §8 require. Only use it for checking production before the blog fix.

What it does:
- Same-origin BFS from `/` plus every `<loc>` in `/sitemap.xml`, rendered in Chromium at 1440x900, up to 400 pages, 4 in parallel.
- Each page settles before its links are read: networkidle, then `--wait` ms, then one scroll to the bottom to wake lazy sections. After that it waits until the link count holds still for `--stable` ms. A page with 3 or fewer links waits up to `--settle-max` ms, because ubermensch.* renders its links about 5 s after load. Links are collected as a union over the whole wait.
- A page is keyed origin + pathname, with the query and hash dropped. Its status is the final document status after redirects.
- Any baseline page that no link reaches anymore is probed directly. If it returns 200, it is reported as orphaned.
- Outbound links are every other `a[href]` as the browser resolves it, `mailto:` as written, and same-origin files (pdf, xml, images, zip, mp4) as full production URLs. This matches the baseline's conventions. A different scheme counts as a different origin.
- For ann.iam.bd (or with `--bookmarks`) it also loads `/?skip-boot=1`, finds the `web` window's bookmarks panel and records every bookmark target. It reads `href`/`title`/`data-url` and clicks each bookmark to capture where it opens. The bookmark targets count as outbound links.

Output:
- **LOST PAGES**: a baseline 200 page that is not 200 now.
- **BASELINE NON-200 STILL NOT 200**: a baseline 404 that is still broken.
- **LOST LINKS**: a baseline outbound link found nowhere now. A near match (scheme, `www.`, trailing slash, case) is shown as a hint, but it still counts as lost.
- New pages, new links and orphans are informational.
- Exit codes: `0` means no loss, `1` means any loss, `2` means a usage or crawl failure.

Typical local run (see §8 for how each site previews):

```sh
npx serve@14 out -l 4173 &
node ../glyphsmith/docs/family-kit/crawl-diff.mjs http://localhost:4173 https://nabil.dev.bd --report crawl-diff.json
```

Paste the printed diff into the site's PR. After deploy, run it again against production (`https://nabil.dev.bd https://nabil.dev.bd`).
