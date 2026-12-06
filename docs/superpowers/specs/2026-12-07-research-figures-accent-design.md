# Research page, project figures, yellow accent

## Goal

Make the portfolio read well for research labs and PIs (about 60%) and industry inference and systems roles (about 40%). Do this without changing the deployed layout, fonts, home page, or voice.

Done means all three are true. Check each on localhost at 1440px and 390px, in dark and light themes:

1. Every paper on `research.html` shows its year, venue, a one-line finding, PDF, BibTeX and First page, with the thumbnail beside the text.
2. Every project on `projects.html` has a figure. Each figure is a real output of running the project, or, for Oro, a thumbnail.
3. The link and accent colour is highlighter yellow in dark mode and a deep ochre in light mode. Both pass WCAG AA contrast against the page background.

## Out of scope

- `index.html`: no change.
- Fonts, nav, grid and page layouts: no change.
- Animated or interactive decoration: none. Every element must have a use.

## 1. Research page

Each `<article class="publication">` gets a new layout:

```
┌──────┬──────────────────────────────────────────┬────────┐
│ 2026 │ Title (link)                             │ thumb  │
│      │ Authors                                  │ 92px   │
│      │ Oral, 18th IEEE ICACI. Also selected …   │        │
│      │ One-line finding, in ink colour          │        │
│      │ PDF   BibTeX   First page                │        │
└──────┴──────────────────────────────────────────┴────────┘
```

- **Year column:** 48px wide, Geist Mono, muted. On phones (560px and below) the year moves inline above the title, and the thumbnail drops below the links.
- **Venue:** plain sentence text. "Oral" is shown in ink colour when it applies. The duplicated "Selected —" lines merge into one sentence.
- **Finding:** one sentence, 14.5px, ink colour. I draft it from the paper's own abstract, read from the first-page images in `assets/papers/*.png`. The user approves the wording before publishing.
- **PDF:** links to the existing ResearchGate URL.
- **BibTeX:** a button that copies an entry built from the visible title, authors, venue and year. It shows "Copied" for 2s, and it works with the keyboard. The entry goes in a `data-bibtex` attribute on the article. JS goes in a new `assets/research.js`, because `paper-preview.js` only handles the zoom dialog.
- **First page:** keeps the existing zoom dialog behaviour (`data-paper-preview`).
- **Keywords line:** removed. The finding replaces it.
- **Heading:** `PUBLICATIONS` becomes lowercase, like every other section heading.
- **Styles:** go in `assets/research.css`. Bump its `?v=`.

## 2. Accent colour

Change `--accent` in `assets/reading.css`:

| Theme | Now | New |
|---|---|---|
| dark | `#efa780` | `#e6d98a`, close to the highlighter tag `#ece3af` |
| light | `#a34424` | `#7a5c00`: 5.99:1 on `#fbfaf8`, 5.49:1 on `#f2f0eb` |

The coral appears hard-coded in a few places: `color-mix` in the timeline node, cover art, essay CSS. UI stylesheets (`reading.css`, `site.css`, `research.css`, `paper-preview.css`) carry no hard-coded accent hex outside the two token lines. `essay.css` keeps its illustration colours. Cover art and essay figures keep their own palettes, because they're artwork, not UI. Bump `reading.css` and `site.css` `?v=` on every page.

## 3. Project figures

Rule: a figure is a real output of running the project, measured on stated inputs, or it's openly a thumbnail. No synthetic results.

| Project | Figure | How |
|---|---|---|
| cheeger | Segmentation snapshot | Existing `assets/figures/cheeger/cheeger_snapshot.png` |
| engram | Recall@10 vs queries per second as `EF` varies. The caption gives p50/p99 latency at the chosen `EF` | Clone repo, build release, benchmark on 100k GloVe-100 vectors with exact brute-force ground truth, plot |
| poolgrad | Median matmul time vs matrix size for naive, tiled, packed+SIMD and mp kernels (log–log) | Clone repo at a pinned commit, `cargo run --release` with `POOLGRAD_BENCH_TRIALS=9`, parse the kernel benchmark table, plot. Memory bytes are identical with and without the pool, so they're not plotted |
| ananta-oss | Share of LaTeX commands kept as one token: HMTT `MathTokenizer` vs GPT-2 byte-level BPE (`tiktoken`) | 200 problems from the public MATH dataset (`EleutherAI/hendrycks_math`, algebra, test), fetched through the Hugging Face rows API, plot the distribution per problem |
| M2D2 | Figure from the published paper | Crop from the paper PDF with `pdftoppm` and credit it in the caption. If the PDF can't be downloaded, ask the user for it |
| Oro | Thumbnail | A static image in the style of the existing covers, not presented as a result |

- **Markup:** `<figure class="project-figure"><img …><figcaption>…</figcaption></figure>`, between `.project-desc` and the first `.project-meta`.
- **Images:** lazy-loaded, with explicit width and height, PNG or SVG, under `assets/figures/<project>/`.
- **Captions:** each states what was measured, on what data, on what machine. Example: "Recall@10 vs QPS on 100k GloVe-100 vectors, M2 laptop, single thread."
- **Scripts:** each generated figure has a script in `scripts/figures/<project>.(py|sh)` that clones at a pinned commit, runs, and writes the image. The commit hash and the hardware go in the caption or the script header.
- **Plot styling:** reads the site tokens (paper, ink, muted, rule, accent), with one chart per figure, labelled axes and no gridline clutter. Each generated figure is rendered twice, as `<name>-dark.png` and `<name>-light.png`. CSS shows the one that matches `[data-theme]`.
- **If a run fails** (build breaks, a dependency won't install), that project keeps no figure, and I report it. I don't substitute an illustration.

## Verification

- `npm run check` passes.
- Each page loads with no console errors.
- Screenshots of research and projects at 1440 and 390px, in both themes, reviewed before reporting.
- Contrast ratios measured for both accent values.
- The BibTeX copy works with mouse and keyboard.
- Each figure script reruns from a clean checkout and produces the same image.

## Commits

One per feature: research page, accent colour, then one per project figure.
