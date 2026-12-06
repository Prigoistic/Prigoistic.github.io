# Research page, project figures, yellow accent: implementation plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Upgrade the research page and give every project a real figure. Switch the site accent from coral to highlighter yellow. Keep the deployed layout, home page, fonts and voice.

**Architecture:** This is a static HTML/CSS site served by GitHub Pages. A new deterministic checker, `scripts/check_site.py`, joins `npm run check`. Each feature first registers a check that fails, then makes it pass. Figures come from scripts in `scripts/figures/` that clone each project at a pinned commit, run it, and render a dark and a light PNG.

**Tech Stack:** HTML, CSS, vanilla JS, Python 3 (stdlib for checks; numpy, matplotlib, tiktoken, regex, tokenizers and pillow in a venv for figures), Rust/cargo for engram and poolgrad, poppler `pdftoppm`.

Spec: `docs/superpowers/specs/2026-12-07-research-figures-accent-design.md`

## Global constraints

- `index.html` does not change. Fonts, nav and page layouts don't change.
- No animated or decorative interactivity.
- Accent: dark `#e6d98a`, light `#7a5c00`. Both must reach 4.5:1 or better against `--paper` and `--wash`.
- UI stylesheets (`assets/reading.css`, `assets/site.css`, `assets/research.css`, `assets/paper-preview.css`) contain no accent hex outside the two token lines in `reading.css`. `assets/essay.css` keeps its illustration colours.
- Every generated figure is a real run: pinned commit, stated data and stated machine. If a run fails, there's no figure and I report it. I never substitute an illustration. Oro is the only thumbnail.
- One commit per feature. No `Co-Authored-By` line (user rule). Never commit `.DS_Store`.
- Local server: `python3 -m http.server 8765 --bind 127.0.0.1` from the repo root.
- Pinned commits: engram `fe352729ec823cc65ab9a13c11ac5a2e532a81bc`, poolgrad `66f043305602acdf9e6fa5f15a683d70ac0376dc`, ananta-oss `4ec72a61d5c34e385b77d92a6b6d8e8a2e3ecd9d`.

---

### Task 0: Land the pending content edits

These were made earlier in the session and are still uncommitted: experience, skills, timeline, logos, and the projects-page removals. They go in first, so each later commit contains only its own feature.

**Files:** `experience.html`, `projects.html`, `images/mpg.svg`, `images/unige.svg`, `assets/site.css`, and every `*.html` that had `site.css?v=1` changed to `?v=2`.

- [ ] **Step 1: Confirm with the user** that these may be committed, since they asked to commit only on request.
- [ ] **Step 2: Commit in two feature commits**

```bash
git add experience.html images/mpg.svg images/unige.svg assets/site.css $(git diff --name-only | grep -E '\.html$' | grep -v -E '^(experience|projects)\.html$')
git commit -m "Update experience: Max Planck and Geneva roles, skills, leadership, timeline rail"
git add projects.html
git commit -m "Update projects: rename ananta-oss, remove Whisp and Anti-Shuffle"
```

- [ ] **Step 3: Verify** that `git status --short` shows only `.DS_Store` and `docs/superpowers/`.

---

### Task 1: Site checker and yellow accent

**Files:**
- Create: `scripts/check_site.py`
- Modify: `package.json` (the `check` script)
- Modify: `assets/reading.css` (lines 1–2, the token blocks)
- Modify: every `*.html` (`reading.css?v=4` → `?v=5`)

**Interfaces:**
- Produces: `scripts/check_site.py` with `Tree(src)`, `Node.find(pred)`, `Node.classes()`, `Node.all_text()`, `check(ok, msg)`, a `CHECKS` list of zero-argument functions, and `tokens(block_selector) -> dict`. Later tasks append functions to `CHECKS`.

- [ ] **Step 1: Write the checker, with only the accent check registered**

```python
#!/usr/bin/env python3
"""Check accent contrast, research entries, and project figures."""
from html.parser import HTMLParser
from pathlib import Path
import re
import sys

ROOT = Path(__file__).resolve().parent.parent
failures = []


def check(ok, message):
    if not ok:
        failures.append(message)


class Node:
    def __init__(self, tag, attrs, parent):
        self.tag, self.attrs, self.parent = tag, dict(attrs), parent
        self.children, self.text = [], ''

    def classes(self):
        return (self.attrs.get('class') or '').split()

    def walk(self):
        yield self
        for child in self.children:
            yield from child.walk()

    def find(self, pred):
        return [n for n in self.walk() if pred(n)]

    def all_text(self):
        return self.text + ''.join(c.all_text() for c in self.children)


VOID = {'meta', 'link', 'img', 'br', 'hr', 'input', 'source'}


class Tree(HTMLParser):
    def __init__(self, src):
        super().__init__()
        self.root = Node('root', [], None)
        self.cur = self.root
        self.feed(src)

    def handle_starttag(self, tag, attrs):
        node = Node(tag, attrs, self.cur)
        self.cur.children.append(node)
        if tag not in VOID:
            self.cur = node

    def handle_endtag(self, tag):
        node = self.cur
        while node is not self.root and node.tag != tag:
            node = node.parent
        if node is not self.root:
            self.cur = node.parent

    def handle_data(self, data):
        self.cur.text += data


def has_class(name):
    return lambda n: name in n.classes()


def page(name):
    return Tree((ROOT / name).read_text()).root


def luminance(hex_colour):
    channels = [int(hex_colour.lstrip('#')[i:i + 2], 16) / 255 for i in (0, 2, 4)]
    linear = [c / 12.92 if c <= 0.03928 else ((c + 0.055) / 1.055) ** 2.4 for c in channels]
    return 0.2126 * linear[0] + 0.7152 * linear[1] + 0.0722 * linear[2]


def contrast(a, b):
    high, low = sorted([luminance(a), luminance(b)], reverse=True)
    return (high + 0.05) / (low + 0.05)


READING_CSS = (ROOT / 'assets/reading.css').read_text()
TOKEN_BLOCKS = {
    'light': re.search(r':root\{([^}]*)\}', READING_CSS),
    'dark': re.search(r'\[data-theme=dark\]\{([^}]*)\}', READING_CSS),
}


def tokens(theme):
    return dict(re.findall(r'--([a-z]+):(#[0-9a-fA-F]{6})', TOKEN_BLOCKS[theme].group(1)))


def check_accent():
    accents = set()
    for theme in ('light', 'dark'):
        t = tokens(theme)
        accents.add(t['accent'].lower())
        for surface in ('paper', 'wash'):
            ratio = contrast(t['accent'], t[surface])
            check(ratio >= 4.5, f'accent: {theme} --accent {t["accent"]} on --{surface} is {ratio:.2f}:1; needs 4.5:1. Pick a darker/lighter accent in assets/reading.css')
    banned = accents | {'#efa780', '#a34424'}
    for name in ('assets/reading.css', 'assets/site.css', 'assets/research.css', 'assets/paper-preview.css'):
        css = (ROOT / name).read_text()
        if name == 'assets/reading.css':
            for block in TOKEN_BLOCKS.values():
                css = css.replace(block.group(0), '')
        for colour in banned:
            check(colour not in css.lower(), f'accent: {name} hard-codes {colour}; use var(--accent)')


CHECKS = [check_accent]

if __name__ == '__main__':
    for fn in CHECKS:
        fn()
    if failures:
        print('FAIL:\n  ' + '\n  '.join(failures))
        sys.exit(1)
    print(f'PASS: {", ".join(fn.__name__ for fn in CHECKS)}')
```

- [ ] **Step 2: Wire it into `npm run check`**

In `package.json`, set `"check": "python3 scripts/check_writing.py && node scripts/check_essay.mjs && python3 scripts/check_site.py"`.

- [ ] **Step 3: Prove the check catches a real defect.** Temporarily set the light accent to `#d9c96a` (pale yellow on white), then run `python3 scripts/check_site.py`.
Expected: `FAIL` with `light --accent #d9c96a on --paper is 1.6…:1`. Then revert to `#a34424`.

- [ ] **Step 4: Switch the tokens**

In `assets/reading.css`, replace `--accent:#a34424` with `--accent:#7a5c00`, and `--accent:#efa780` with `--accent:#e6d98a`.

- [ ] **Step 5: Bump the stylesheet version everywhere**

```bash
grep -rl 'reading.css?v=4' . --exclude-dir=node_modules --exclude-dir=.git --exclude-dir=.superpowers | xargs sed -i '' 's/reading\.css?v=4/reading.css?v=5/g'
grep -rl 'reading.css?v=4' . --exclude-dir=node_modules --exclude-dir=.git --exclude-dir=.superpowers | wc -l
```

Expected: `0`.

- [ ] **Step 6: Run all checks.** `npm run check` should end with `PASS: check_accent`.
- [ ] **Step 7: Look at it.** With the local server running, screenshot `index.html` and `experience.html` in both themes. The links, the theme-toggle hover and the timeline's current node should be yellow in dark mode and ochre in light mode.
- [ ] **Step 8: Commit**

```bash
git add scripts/check_site.py package.json assets/reading.css $(git diff --name-only | grep '\.html$')
git commit -m "Switch accent to highlighter yellow; add site checker"
```

---

### Task 2: Research page

**Files:**
- Modify: `research.html` (heading line 10, and each `<article class="publication">`)
- Modify: `assets/research.css` (append rules), then bump `research.css?v=2` → `?v=3`
- Create: `assets/research.js`, loaded with `<script defer src="/assets/research.js?v=1"></script>` next to `paper-preview.js`
- Modify: `scripts/check_site.py` (add `check_research` to `CHECKS`)

**Interfaces:**
- Consumes: `Tree`, `page`, `has_class` and `check` from Task 1.
- Produces: the article attributes `data-year` and `data-bibtex`; the classes `.publication-year`, `.publication-finding`, `.publication-oral`, `.publication-links`, `.publication-paper` and `.bibtex-copy`.

- [ ] **Step 1: Add the failing check**

```python
def check_research():
    root = page('research.html')
    heading = root.find(lambda n: n.attrs.get('id') == 'publications-heading')
    check(heading and heading[0].all_text().strip() == heading[0].all_text().strip().lower(), 'research: publications heading must be lowercase')
    articles = root.find(has_class('publication'))
    check(len(articles) == 9, f'research: expected 9 publications, found {len(articles)}')
    for art in articles:
        title = ' '.join(art.find(lambda n: n.tag == 'h3')[0].all_text().split())
        check(re.fullmatch(r'\d{4}', art.attrs.get('data-year', '')), f'research: {title}: data-year must be a 4-digit year')
        bib = art.attrs.get('data-bibtex', '')
        check(bib.startswith('@') and title in ' '.join(bib.split()), f'research: {title}: data-bibtex must be an entry containing the title')
        finding = art.find(has_class('publication-finding'))
        check(finding and len(finding[0].all_text().split()) >= 8, f'research: {title}: needs a one-line finding (8+ words)')
        check(art.find(has_class('publication-paper')), f'research: {title}: needs a PDF/paper link (.publication-paper)')
        check(art.find(has_class('bibtex-copy')), f'research: {title}: needs a BibTeX copy button (.bibtex-copy)')
        check(len(art.find(lambda n: 'data-paper-preview' in n.attrs)) >= 1, f'research: {title}: needs a First page preview link')
        check(not art.find(has_class('publication-keywords')), f'research: {title}: keyword line is replaced by the finding; remove it')
```

Append `check_research` to `CHECKS`. Run `python3 scripts/check_site.py`.
Expected: `FAIL` with `heading must be lowercase`, and a `data-year` failure for each paper.

- [ ] **Step 2: Read each paper's first page** in `assets/papers/<slug>.png` (full resolution). For each of the 9 papers, record:
  - the year: printed on the page, or from the venue (ICACI 2026, ICLR WS 2026, CVPRW 2024, Earth Prize 2022)
  - the author list exactly as printed
  - the abstract

  Draft one finding sentence of 12–25 words from the abstract. Say what the paper shows or proposes, in plain words. A finding states no number that isn't in the abstract.

  Known so far:

| # | slug | year | venue sentence |
|---|---|---|---|
| 1 | precision-controlled | from page | MetaCognition preprint. |
| 2 | memory-dynamics | 2026 | `<span class="publication-oral">Oral</span>`, 18th IEEE ICACI. Also selected for the 7th International Conference of Mathematics for Neuroscience and AI, Rome. |
| 3 | memory-decay | 2026 | ICLR 2026 workshop submission. |
| 4 | energy-self-learning | 2026 | ICLR 2026 workshop submission. |
| 5 | recursive-logic | from page | ResearchGate preprint. |
| 6 | math-text-tokenizer | from page | ResearchGate preprint. |
| 7 | ananta | from page | ResearchGate preprint. |
| 8 | temporal-attention | 2024 | CVPR 2024 workshops. |
| 9 | m2d2 | 2022 | Earth Prize 2022 and Global Talent Week 2022. |

  If a year isn't printed and the venue doesn't give it, ask the user. Don't guess.

- [ ] **Step 3: Approval gate.** Show the user all 9 findings and years together. Apply their edits. Don't continue until they approve.

- [ ] **Step 4: Rewrite the markup.** Each article becomes:

```html
<article class="publication" data-year="2026" data-bibtex="@inproceedings{ghosh2026dynamics,&#10;  title = {The Dynamics of Memory: Replay, Diffusion, and Attractor Formation},&#10;  author = {Ghosh, Priyam and Jaiswal, Krish and Gupta, Sauhard},&#10;  booktitle = {18th IEEE International Conference on Advanced Computational Intelligence (ICACI)},&#10;  year = {2026},&#10;  url = {https://ieeexplore.ieee.org/document/11677899}&#10;}">
<div class="publication-year">2026</div>
<div class="publication-details">
<h3><a href="https://ieeexplore.ieee.org/document/11677899" target="_blank" rel="noopener">The Dynamics of Memory: Replay, Diffusion, and Attractor Formation</a></h3>
<p class="publication-authors">Priyam Ghosh, Krish Jaiswal, Sauhard Gupta</p>
<p class="publication-venue"><span class="publication-oral">Oral</span>, 18th IEEE ICACI. Also selected for the 7th International Conference of Mathematics for Neuroscience and AI, Rome.</p>
<p class="publication-finding">APPROVED FINDING TEXT</p>
<div class="publication-links"><a class="publication-paper" href="https://ieeexplore.ieee.org/document/11677899" target="_blank" rel="noopener">IEEE Xplore</a><button type="button" class="bibtex-copy" aria-live="polite">BibTeX</button><a href="/assets/papers/memory-dynamics.png" data-paper-preview data-paper-title="The Dynamics of Memory: Replay, Diffusion, and Attractor Formation">First page</a></div>
</div>
<a class="paper-preview" href="/assets/papers/memory-dynamics.png" data-paper-preview data-paper-title="The Dynamics of Memory: Replay, Diffusion, and Attractor Formation" aria-label="Preview first page: The Dynamics of Memory: Replay, Diffusion, and Attractor Formation"><img src="/assets/papers/memory-dynamics-thumb.png" alt="First page of The Dynamics of Memory: Replay, Diffusion, and Attractor Formation" width="320" height="414" loading="lazy" decoding="async"></a>
</article>
```

Rules for all 9:
- The paper link is labelled `PDF` for ResearchGate URLs and `IEEE Xplore` for the IEEE URL.
- BibTeX uses `@inproceedings` with `booktitle` for ICACI and CVPRW. Everything else uses `@misc` with `note` set to the venue sentence without its trailing full stop.
- The key is `ghosh<year><first content word of title, lowercase>`.
- Newlines inside the attribute are encoded as `&#10;`, and `&` as `&amp;`.
- Keep each article's existing thumbnail `width` and `height`.
- Remove the old `<span>First page ↗</span>` inside `.paper-preview`, because the text link replaces it.
- Change `<h2 id="publications-heading">Publications</h2>` to `publications`.

- [ ] **Step 5: Add the copy behaviour** in `assets/research.js`:

```js
(() => {
  document.querySelectorAll('.bibtex-copy').forEach(button => {
    const label = button.textContent;
    button.addEventListener('click', async () => {
      const entry = button.closest('[data-bibtex]').dataset.bibtex;
      try {
        await navigator.clipboard.writeText(entry);
        button.textContent = 'Copied';
      } catch {
        button.textContent = 'Copy failed';
      }
      setTimeout(() => { button.textContent = label; }, 2000);
    });
  });
})();
```

- [ ] **Step 6: Add the styles** to the end of `assets/research.css`:

```css
.publication{grid-template-columns:48px minmax(0,1fr) 92px;gap:20px;align-items:start}
.publication-year{font:12px/1.9 'Geist Mono',monospace;color:var(--muted)}
.publication .publication-oral{color:var(--ink)}
.publication p.publication-finding{font-size:14.5px;line-height:1.6;color:var(--ink);margin:10px 0}
.publication-links{display:flex;gap:16px;flex-wrap:wrap;align-items:baseline;font-size:12.5px;margin-top:8px}
.bibtex-copy{font:inherit;color:var(--accent);background:none;border:0;padding:0;text-decoration:underline;text-underline-offset:3px;cursor:pointer}
.bibtex-copy:focus-visible{outline:2px solid var(--accent);outline-offset:3px}
.publication .paper-preview{width:92px}
@media(max-width:560px){.publication{grid-template-columns:1fr;gap:6px}.publication .paper-preview{justify-self:start;width:120px;margin-top:8px}}
```

Bump `research.css?v=2` to `?v=3` in `research.html`.

- [ ] **Step 7: Run the checks.** `npm run check` should end with `PASS: check_accent, check_research`.
- [ ] **Step 8: Verify in the browser.** Screenshot `research.html` at 1440 and 390, in both themes. Then:
  - Click BibTeX, paste into a scratch file, and confirm it's the full entry.
  - Tab to the BibTeX button, press Enter, and confirm it shows "Copied".
  - Click "First page" and the thumbnail, and confirm both open the zoom dialog.
  - Confirm no console errors.
- [ ] **Step 9: Commit**

```bash
git add research.html assets/research.css assets/research.js scripts/check_site.py
git commit -m "Research page: year column, findings, PDF and BibTeX links"
```

---

### Task 3: Figure tooling and cheeger

**Files:**
- Create: `scripts/figures/requirements.txt`, `scripts/figures/style.py`, `scripts/figures/README.md`
- Modify: `.gitignore` (add `scripts/figures/.cache/` and `scripts/figures/.venv/`)
- Modify: `assets/site.css` (append figure rules), then bump `site.css?v=2` → `?v=3` everywhere
- Modify: `projects.html` (cheeger entry)
- Modify: `scripts/check_site.py` (add `check_projects` and the `FIGURES` registry)

**Interfaces:**
- Produces:
  - `style.render(slug: str, name: str, draw: Callable[[Axes, dict], None], size=(8, 4.2), axes=True) -> list[Path]`, which writes `assets/figures/<slug>/<name>-dark.png` and `-light.png` at 1200×630.
  - `style.THEMES[theme]` with keys `paper, ink, muted, rule, accent, series`.
  - `style.ROOT`, `style.CACHE` (`scripts/figures/.cache`), `style.clone(repo: str, commit: str) -> Path`, `style.machine() -> str`.
  - The markup class `.project-figure`, with `img.fig-dark` and `img.fig-light`, or a single `img` for non-generated images.
  - `FIGURES: dict[str, str | None]` in `check_site.py`. It maps project-name prefix to the generating script, or `None` for non-generated images.

- [ ] **Step 1: Add the failing check**

```python
FIGURES = {'cheeger': None}


def check_projects():
    root = page('projects.html')
    projects = {' '.join(p.find(has_class('project-name'))[0].all_text().split()): p for p in root.find(has_class('project'))}
    for prefix, script in FIGURES.items():
        match = [p for name, p in projects.items() if name.lower().startswith(prefix)]
        check(match, f'projects: no project named {prefix}')
        if not match:
            continue
        fig = match[0].find(has_class('project-figure'))
        check(fig, f'projects: {prefix} needs <figure class="project-figure">')
        if not fig:
            continue
        imgs = fig[0].find(lambda n: n.tag == 'img')
        check(imgs, f'projects: {prefix} figure has no image')
        for img in imgs:
            src = img.attrs.get('src', '')
            check((ROOT / src.lstrip('/')).exists(), f'projects: {prefix} image missing on disk: {src}')
            check(img.attrs.get('width') and img.attrs.get('height'), f'projects: {prefix} image needs width and height')
        if script:
            check({'fig-dark', 'fig-light'} == {c for i in imgs for c in i.classes()}, f'projects: {prefix} generated figure needs a fig-dark and a fig-light image')
            check((ROOT / script).exists(), f'projects: {prefix} figure script missing: {script}')
        caption = fig[0].find(lambda n: n.tag == 'figcaption')
        check(caption and len(caption[0].all_text().split()) >= 5, f'projects: {prefix} needs a caption saying what was measured')
```

Append `check_projects` to `CHECKS`. Run it.
Expected: `FAIL` with `cheeger needs <figure class="project-figure">`.

- [ ] **Step 2: Write `scripts/figures/requirements.txt`**

```
numpy==2.1.3
matplotlib==3.9.2
tiktoken==0.8.0
regex==2024.11.6
tokenizers==0.20.3
pillow==11.0.0
```

- [ ] **Step 3: Write `scripts/figures/style.py`**

```python
import platform
import subprocess
from pathlib import Path

import matplotlib
matplotlib.use('Agg')
import matplotlib.pyplot as plt

ROOT = Path(__file__).resolve().parents[2]
CACHE = Path(__file__).resolve().parent / '.cache'
THEMES = {
    'dark': {'paper': '#1b1c1c', 'ink': '#ecece6', 'muted': '#b1b2a8', 'rule': '#42443e', 'accent': '#e6d98a',
             'series': ['#e6d98a', '#9fb39a', '#b1b2a8', '#d08c6a']},
    'light': {'paper': '#fbfaf8', 'ink': '#252521', 'muted': '#65655d', 'rule': '#dcdcd3', 'accent': '#7a5c00',
              'series': ['#7a5c00', '#4f6b4a', '#65655d', '#9c3b1b']},
}
plt.rcParams['font.family'] = ['Inter', 'Helvetica Neue', 'Arial', 'DejaVu Sans']


def clone(repo, commit):
    dest = CACHE / repo
    if not dest.exists():
        CACHE.mkdir(parents=True, exist_ok=True)
        subprocess.run(['git', 'clone', '-q', f'https://github.com/Prigoistic/{repo}.git', str(dest)], check=True)
    subprocess.run(['git', '-C', str(dest), 'checkout', '-q', commit], check=True)
    return dest


def machine():
    chip = subprocess.run(['sysctl', '-n', 'machdep.cpu.brand_string'], capture_output=True, text=True).stdout.strip()
    return f'{chip or platform.processor()}, {platform.system()} {platform.release()}'


def render(slug, name, draw, size=(8, 4.2), axes=True):
    out_dir = ROOT / 'assets/figures' / slug
    out_dir.mkdir(parents=True, exist_ok=True)
    paths = []
    for theme, t in THEMES.items():
        fig, ax = plt.subplots(figsize=size, dpi=150)
        fig.patch.set_facecolor(t['paper'])
        ax.set_facecolor(t['paper'])
        if axes:
            for side in ('top', 'right'):
                ax.spines[side].set_visible(False)
            for side in ('left', 'bottom'):
                ax.spines[side].set_color(t['rule'])
            ax.tick_params(colors=t['muted'], labelsize=9)
            ax.xaxis.label.set_color(t['muted'])
            ax.yaxis.label.set_color(t['muted'])
        else:
            ax.axis('off')
        draw(ax, t)
        fig.tight_layout()
        path = out_dir / f'{name}-{theme}.png'
        fig.savefig(path, facecolor=t['paper'])
        plt.close(fig)
        paths.append(path)
    return paths
```

`scripts/figures/README.md`:

```markdown
Figures on projects.html. Each script clones its project at a pinned commit, runs it, and writes dark and light PNGs to assets/figures/<project>/.

python3 -m venv scripts/figures/.venv
scripts/figures/.venv/bin/pip install -r scripts/figures/requirements.txt
scripts/figures/.venv/bin/python scripts/figures/<project>.py
```

- [ ] **Step 4: Create the venv and smoke-test the tooling**

```bash
python3 -m venv scripts/figures/.venv && scripts/figures/.venv/bin/pip install -q -r scripts/figures/requirements.txt
scripts/figures/.venv/bin/python -c "import sys;sys.path.insert(0,'scripts/figures');import style;print(style.machine())"
```

Expected: one line naming the chip, such as `Apple M4, Darwin 27.2.0`.

- [ ] **Step 5: Add the figure CSS** to the end of `assets/site.css`:

```css
.project-figure{margin:14px 0 12px;max-width:860px}
.project-figure img{display:block;width:100%;height:auto;border:1px solid var(--rule)}
.project-figure figcaption{font-size:12px;line-height:1.6;color:var(--muted);margin-top:6px}
[data-theme=dark] .project-figure .fig-light,[data-theme=light] .project-figure .fig-dark{display:none}
```

Bump `site.css?v=2` to `?v=3` in every HTML file, using the same grep and sed as Task 1, Step 5.

- [ ] **Step 6: Add the cheeger figure.** In `projects.html`, between cheeger's `.project-desc` and its first `.project-meta`:

```html
    <figure class="project-figure">
      <img src="/assets/figures/cheeger/cheeger_snapshot.png" alt="Cheeger segmentation snapshot on a Cityscapes image" width="WIDTH" height="HEIGHT" loading="lazy" decoding="async">
      <figcaption>Segmentation from the learned spectral embedding, from the Cheeger write-up.</figcaption>
    </figure>
```

Get WIDTH and HEIGHT from `scripts/figures/.venv/bin/python -c "from PIL import Image;print(Image.open('assets/figures/cheeger/cheeger_snapshot.png').size)"`.

- [ ] **Step 7: Run the checks.** Expected: `PASS: check_accent, check_research, check_projects`.
- [ ] **Step 8: Commit**

```bash
git add scripts/figures/requirements.txt scripts/figures/style.py scripts/figures/README.md .gitignore assets/site.css projects.html scripts/check_site.py $(git diff --name-only | grep '\.html$')
git commit -m "Add project figure tooling and cheeger figure"
```

---

### Task 4: engram benchmark figure

**Files:**
- Create: `scripts/figures/engram.py`, `assets/figures/engram/recall-qps-{dark,light}.png`, `assets/figures/engram/results.json`
- Modify: `projects.html` (engram entry), `scripts/check_site.py` (`FIGURES['engram'] = 'scripts/figures/engram.py'`)

**Interfaces:**
- Consumes: `style.clone`, `style.render`, `style.machine`, `style.CACHE`.

- [ ] **Step 1: Register `engram` in `FIGURES`.** Run the checks.
Expected: `FAIL` with `engram needs <figure class="project-figure">`.

- [ ] **Step 2: Write `scripts/figures/engram.py`**

```python
import json
import socket
import subprocess
import sys
import time
import urllib.request
from pathlib import Path

import numpy as np

sys.path.insert(0, str(Path(__file__).resolve().parent))
import style

COMMIT = 'fe352729ec823cc65ab9a13c11ac5a2e532a81bc'
DATA_URL = 'https://huggingface.co/fse/glove-wiki-gigaword-100/resolve/main/glove-wiki-gigaword-100.model.vectors.npy'
N_BASE, N_QUERY, K, PORT = 100_000, 1_000, 10, 6391
EFS = [10, 20, 40, 80, 160, 320]


def encode(*parts):
    out = [b'*%d\r\n' % len(parts)]
    for p in parts:
        p = p if isinstance(p, bytes) else str(p).encode()
        out.append(b'$%d\r\n%s\r\n' % (len(p), p))
    return b''.join(out)


def read(f):
    line = f.readline()
    kind, body = line[:1], line[1:-2]
    if kind in (b'+', b':'):
        return body
    if kind == b'-':
        raise RuntimeError(body.decode())
    if kind == b'$':
        n = int(body)
        return None if n < 0 else f.read(n + 2)[:-2]
    if kind == b'*':
        return [read(f) for _ in range(int(body))]
    raise RuntimeError(f'unexpected reply {line!r}')


def load_vectors():
    path = style.CACHE / 'glove-100.npy'
    if not path.exists():
        style.CACHE.mkdir(parents=True, exist_ok=True)
        urllib.request.urlretrieve(DATA_URL, path)
    vecs = np.load(path, mmap_mode='r')[: N_BASE + N_QUERY].astype(np.float32)
    vecs /= np.linalg.norm(vecs, axis=1, keepdims=True)
    return vecs[:N_BASE], vecs[N_BASE:]


def ground_truth(base, queries):
    truth = []
    for i in range(0, len(queries), 100):
        sims = queries[i:i + 100] @ base.T
        top = np.argpartition(-sims, K, axis=1)[:, :K]
        truth.extend(set(row) for row in top)
    return truth


def main():
    repo = style.clone('engram', COMMIT)
    subprocess.run(['cargo', 'build', '--release', '-q'], cwd=repo, check=True)
    server = subprocess.Popen([str(repo / 'target/release/engram'), '--port', str(PORT)], stdout=subprocess.DEVNULL)
    try:
        for _ in range(50):
            try:
                sock = socket.create_connection(('127.0.0.1', PORT))
                break
            except OSError:
                time.sleep(0.1)
        f = sock.makefile('rb')
        base, queries = load_vectors()
        truth = ground_truth(base, queries)
        sock.sendall(encode('VNEW', 'glove', 100, 'METRIC', 'cosine'))
        read(f)
        for i in range(0, N_BASE, 1000):
            sock.sendall(b''.join(encode('VADD', 'glove', j, base[j].astype('<f4').tobytes()) for j in range(i, min(i + 1000, N_BASE))))
            for _ in range(i, min(i + 1000, N_BASE)):
                read(f)
        results = []
        for ef in EFS:
            latencies, hits = [], 0
            for qi, q in enumerate(queries):
                start = time.perf_counter()
                sock.sendall(encode('VSEARCH', 'glove', q.astype('<f4').tobytes(), K, 'EF', ef))
                reply = read(f)
                latencies.append(time.perf_counter() - start)
                hits += len({int(k) for k in reply[0::2]} & truth[qi])
            lat = np.array(latencies) * 1000
            results.append({'ef': ef, 'recall': hits / (N_QUERY * K), 'qps': N_QUERY / sum(latencies),
                            'p50_ms': float(np.percentile(lat, 50)), 'p99_ms': float(np.percentile(lat, 99))})
    finally:
        server.terminate()
    meta = {'commit': COMMIT, 'machine': style.machine(), 'base': N_BASE, 'queries': N_QUERY, 'k': K,
            'data': 'GloVe 100d (glove-wiki-gigaword-100), first 100k vectors as base, next 1k as queries, cosine',
            'client': 'Python RESP client, one connection, loopback, sequential queries', 'results': results}
    out = style.ROOT / 'assets/figures/engram/results.json'
    out.parent.mkdir(parents=True, exist_ok=True)
    out.write_text(json.dumps(meta, indent=2))

    def draw(ax, t):
        xs, ys = [r['qps'] for r in results], [r['recall'] for r in results]
        ax.plot(xs, ys, color=t['accent'], marker='o', linewidth=1.6)
        for r in results:
            ax.annotate(f"EF {r['ef']}", (r['qps'], r['recall']), textcoords='offset points', xytext=(6, -12), fontsize=8, color=t['muted'])
        ax.set_xlabel('queries per second')
        ax.set_ylabel('recall@10')
        ax.set_ylim(min(ys) - 0.05, 1.0)

    style.render('engram', 'recall-qps', draw)
    print(json.dumps(meta, indent=2))


if __name__ == '__main__':
    main()
```

- [ ] **Step 3: Run it.** `scripts/figures/.venv/bin/python scripts/figures/engram.py`
Expected: JSON with 6 results, where recall rises as EF rises. If the download, build or server fails, stop and report the error. Don't make up a figure.
- [ ] **Step 4: Run it a second time** and compare. Recall should be identical (HNSW construction is deterministic for a fixed insert order). QPS may vary; note the spread in the caption if it's over 10%.
- [ ] **Step 5: Look at both PNGs** with the Read tool. Check that the axes are legible, the EF labels don't overlap the line, and the colours fit each theme.
- [ ] **Step 6: Add the markup** between engram's `.project-desc` and first `.project-meta`. Fill the caption from `results.json`, at the EF closest to recall 0.95:

```html
    <figure class="project-figure">
      <img class="fig-dark" src="/assets/figures/engram/recall-qps-dark.png" alt="Recall@10 against queries per second for engram as EF varies" width="1200" height="630" loading="lazy" decoding="async">
      <img class="fig-light" src="/assets/figures/engram/recall-qps-light.png" alt="Recall@10 against queries per second for engram as EF varies" width="1200" height="630" loading="lazy" decoding="async">
      <figcaption>Recall@10 vs queries per second on 100k GloVe-100 vectors (cosine), 1k held-out queries, exact ground truth. At EF {ef}: recall {recall}, p50 {p50} ms, p99 {p99} ms, measured end to end from a Python client over loopback on {machine}.</figcaption>
    </figure>
```

- [ ] **Step 7: Run the checks.** Expected: PASS.
- [ ] **Step 8: Commit**

```bash
git add scripts/figures/engram.py assets/figures/engram projects.html scripts/check_site.py
git commit -m "Add engram recall vs QPS figure from a real benchmark run"
```

---

### Task 5: poolgrad kernel figure

**Files:**
- Create: `scripts/figures/poolgrad.py`, `assets/figures/poolgrad/kernels-{dark,light}.png`, `assets/figures/poolgrad/results.txt`
- Modify: `projects.html` (Poolgrad entry), `scripts/check_site.py` (`FIGURES['poolgrad'] = 'scripts/figures/poolgrad.py'`)

- [ ] **Step 1: Register `poolgrad`.** Run the checks. Expected: `FAIL` for poolgrad.
- [ ] **Step 2: Write `scripts/figures/poolgrad.py`**

```python
import os
import subprocess
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import style

COMMIT = '66f043305602acdf9e6fa5f15a683d70ac0376dc'
ENV = {'POOLGRAD_BENCH_WARMUP': '2', 'POOLGRAD_BENCH_TRIALS': '9', 'POOLGRAD_MP_MAX_SIZE': '512'}
SERIES = [('Naive_med', 'naive'), ('Tiled_med', 'tiled'), ('TPk_med', 'packed + SIMD'), ('TiledMP_med', 'mp (Strassen-form)')]


def parse(output):
    lines = output.splitlines()
    start = next(i for i, l in enumerate(lines) if l.startswith('Kernel benchmark'))
    header = [h.strip() for h in lines[start + 1].split('|')]
    rows = []
    for line in lines[start + 3:]:
        if not line.strip():
            break
        cells = [c.strip() for c in line.split('|')]
        rows.append(dict(zip(header, cells)))
    return rows


def main():
    repo = style.clone('poolgrad', COMMIT)
    run = subprocess.run(['cargo', 'run', '--release', '-q'], cwd=repo, env={**os.environ, **ENV}, capture_output=True, text=True, check=True)
    out = style.ROOT / 'assets/figures/poolgrad/results.txt'
    out.parent.mkdir(parents=True, exist_ok=True)
    out.write_text(f'commit {COMMIT}\nmachine {style.machine()}\nenv {ENV}\n\n{run.stdout}')
    rows = parse(run.stdout)
    sizes = [int(r['Size']) for r in rows]

    def draw(ax, t):
        for (col, label), colour in zip(SERIES, t['series']):
            ax.plot(sizes, [float(r[col]) for r in rows], marker='o', linewidth=1.6, color=colour, label=label)
        ax.set_xscale('log', base=2)
        ax.set_yscale('log')
        ax.set_xticks(sizes, [str(s) for s in sizes])
        ax.set_xlabel('matrix size n (square GEMM)')
        ax.set_ylabel('median time (ms)')
        legend = ax.legend(frameon=False, fontsize=9)
        for text in legend.get_texts():
            text.set_color(t['muted'])

    style.render('poolgrad', 'kernels', draw)
    print(out.read_text())


if __name__ == '__main__':
    main()
```

- [ ] **Step 3: Run it twice**, with nothing else heavy running. Compare medians at n=512. If the two runs differ by more than 15%, run a third time and use the median run. Record the spread in the caption.
- [ ] **Step 4: Look at both PNGs.** Packed + SIMD should be fastest at the larger sizes, matching the README's own observations.
- [ ] **Step 5: Add the markup** with this caption: "Median time of square matrix multiply for four kernels, 9 trials after 2 warmups, on {machine}. Packed + SIMD uses NEON on arm64." Use `class="fig-dark"` and `class="fig-light"` images at 1200×630, as in Task 4.
- [ ] **Step 6: Run the checks** (expected PASS), then commit:

```bash
git add scripts/figures/poolgrad.py assets/figures/poolgrad projects.html scripts/check_site.py
git commit -m "Add poolgrad kernel benchmark figure from a real run"
```

---

### Task 6: ananta-oss tokenizer figure

**Files:**
- Create: `scripts/figures/ananta.py`, `assets/figures/ananta-oss/latex-atoms-{dark,light}.png`, `assets/figures/ananta-oss/results.json`
- Modify: `projects.html` (ananta-oss entry), `scripts/check_site.py` (`FIGURES['ananta-oss'] = 'scripts/figures/ananta.py'`)

- [ ] **Step 1: Register `ananta-oss`.** Run the checks. Expected: `FAIL` for ananta-oss.
- [ ] **Step 2: Write `scripts/figures/ananta.py`**

```python
import collections
import json
import re
import sys
import urllib.request
from pathlib import Path

import tiktoken

sys.path.insert(0, str(Path(__file__).resolve().parent))
import style

COMMIT = '4ec72a61d5c34e385b77d92a6b6d8e8a2e3ecd9d'
ROWS = 'https://datasets-server.huggingface.co/rows?dataset=EleutherAI/hendrycks_math&config=algebra&split=test&offset={}&length=100'
COMMAND = re.compile(r'\\[a-zA-Z]+')


def problems():
    texts = []
    for offset in (0, 100):
        with urllib.request.urlopen(ROWS.format(offset)) as r:
            texts += [row['row']['problem'] for row in json.load(r)['rows']]
    return texts


def spans_by_search(text, tokens):
    spans, pos = [], 0
    for tok in tokens:
        k = text.find(tok, pos)
        if k >= 0:
            spans.append((k, k + len(tok)))
            pos = k + len(tok)
    return spans


def bpe_spans(enc, text):
    spans, pos = [], 0
    for tid in enc.encode(text):
        n = len(enc.decode_single_token_bytes(tid))
        spans.append((pos, pos + n))
        pos += n
    return spans


def whole(command_span, spans):
    a, b = command_span
    return any(s <= a and b <= e for s, e in spans)


def main():
    repo = style.clone('ananta-oss', COMMIT)
    sys.path.insert(0, str(repo))
    from HMTT.preprocessing.math_tokenizer import MathTokenizer
    from HMTT.preprocessing.partitioner import TextPartitioner

    enc = tiktoken.get_encoding('gpt2')
    partitioner, math = TextPartitioner(), MathTokenizer()
    kept = {'HMTT': collections.Counter(), 'GPT-2 BPE': collections.Counter()}
    seen = collections.Counter()
    for text in problems():
        for region in partitioner.partition(text):
            if region.type != 'math':
                continue
            s = region.text
            ascii_only = s.isascii()
            hmtt = spans_by_search(s, math.tokenize(s))
            bpe = bpe_spans(enc, s) if ascii_only else []
            for m in COMMAND.finditer(s):
                if not ascii_only:
                    continue
                seen[m.group()] += 1
                kept['HMTT'][m.group()] += whole(m.span(), hmtt)
                kept['GPT-2 BPE'][m.group()] += whole(m.span(), bpe)
    top = [c for c, _ in seen.most_common(10)]
    total = sum(seen.values())
    summary = {name: sum(k.values()) / total for name, k in kept.items()}
    result = {'commit': COMMIT, 'data': 'MATH (EleutherAI/hendrycks_math) algebra test, first 200 problems, math regions only',
              'commands': total, 'overall_kept_whole': summary,
              'per_command': {c: {'count': seen[c], **{n: kept[n][c] / seen[c] for n in kept}} for c in top}}
    out = style.ROOT / 'assets/figures/ananta-oss/results.json'
    out.parent.mkdir(parents=True, exist_ok=True)
    out.write_text(json.dumps(result, indent=2))

    def draw(ax, t):
        width = 0.38
        xs = range(len(top))
        for i, (name, colour) in enumerate(zip(kept, [t['accent'], t['muted']])):
            ax.bar([x + (i - 0.5) * width for x in xs], [kept[name][c] / seen[c] * 100 for c in top], width, color=colour, label=name)
        ax.set_xticks(list(xs), top, fontsize=9, color=t['muted'])
        ax.set_ylabel('% kept as one token')
        ax.set_ylim(0, 100)
        legend = ax.legend(frameon=False, fontsize=9)
        for text in legend.get_texts():
            text.set_color(t['muted'])

    style.render('ananta-oss', 'latex-atoms', draw)
    print(json.dumps(result, indent=2))


if __name__ == '__main__':
    main()
```

- [ ] **Step 3: Run it.** Expected: JSON with a command count over 0 and `overall_kept_whole` for both tokenizers. If an HMTT import fails, read the traceback and add only the missing pinned package to `requirements.txt`. If the partitioner's region field isn't named `type`/`text`, read `HMTT/preprocessing/partitioner.py` in the clone and use its real field names. Don't change the measurement.
- [ ] **Step 4: Sanity-check by hand.** Take one problem with `\frac`, print both tokenizers' tokens around it, and confirm that `whole()` agrees with what you see.
- [ ] **Step 5: Look at both PNGs.**
- [ ] **Step 6: Add the markup** with this caption: "Share of LaTeX commands kept as a single token, HMTT vs GPT-2 byte-level BPE, on {commands} commands from 200 MATH algebra problems. Overall: HMTT {x}%, GPT-2 {y}%." Use `fig-dark`/`fig-light` images at 1200×630.
- [ ] **Step 7: Run the checks** (expected PASS), then commit:

```bash
git add scripts/figures/ananta.py scripts/figures/requirements.txt assets/figures/ananta-oss projects.html scripts/check_site.py
git commit -m "Add ananta-oss tokenizer atomicity figure from a real run"
```

---

### Task 7: M2D2 paper figure

**Files:**
- Create: `assets/figures/m2d2/figure.png`
- Modify: `projects.html` (M2D2 entry), `scripts/check_site.py` (`FIGURES['m2d2'] = None`)

- [ ] **Step 1: Register `m2d2`.** Run the checks. Expected: `FAIL` for m2d2.
- [ ] **Step 2: Get the PDF.** Try:

```bash
mkdir -p /private/tmp/claude-501/s/672755189587/scratchpad/m2d2 && cd $_ && curl -sL -o m2d2.pdf -A "Mozilla/5.0" "https://www.researchgate.net/publication/391628259_Developing_an_Autonomous_System_for_Identification_and_Removal_of_Microplastic_from_Water_Bodies_M2D2" && file m2d2.pdf
```

If `file` doesn't report `PDF document`, ask the user for the PDF and stop this task until they provide it.
- [ ] **Step 3: Render the pages** with `pdftoppm -r 200 -png m2d2.pdf page`. Look at each page and choose the figure that best shows the system: the device schematic or the detection pipeline. Note its page and figure number.
- [ ] **Step 4: Crop it** with Pillow to the figure's bounding box, plus 16px padding, and save it as `assets/figures/m2d2/figure.png`. Look at the result.
- [ ] **Step 5: Add the markup**, using a single `img` with real width and height, and this caption: "Fig. {n} from the M2D2 paper: {what it shows}. Ghosh and Shivam, 2022."
- [ ] **Step 6: Run the checks** (expected PASS), then commit:

```bash
git add assets/figures/m2d2 projects.html scripts/check_site.py
git commit -m "Add M2D2 figure from the published paper"
```

---

### Task 8: Oro thumbnail, and every project covered

**Files:**
- Create: `scripts/figures/oro.py`, `assets/figures/oro/thumb-{dark,light}.png`
- Modify: `projects.html` (Oro entry), `scripts/check_site.py` (`FIGURES['oro'] = 'scripts/figures/oro.py'`, plus a coverage assertion)

- [ ] **Step 1: Register `oro`, and add the coverage check** at the end of `check_projects`:

```python
    for name in projects:
        check(any(name.lower().startswith(prefix) for prefix in FIGURES), f'projects: {name} has no entry in FIGURES; every project needs a figure')
```

Run the checks. Expected: `FAIL` for oro only.

- [ ] **Step 2: Write `scripts/figures/oro.py`.** It draws a deterministic grid world with walls and three agent trails. There's no text, because it's a thumbnail, not a result.

```python
import sys
from pathlib import Path

import numpy as np
from matplotlib.patches import Rectangle

sys.path.insert(0, str(Path(__file__).resolve().parent))
import style

W, H = 32, 17


def main():
    rng = np.random.default_rng(7)
    walls = rng.random((H, W)) < 0.14
    walls[0, :] = walls[-1, :] = walls[:, 0] = walls[:, -1] = True
    trails = []
    for start in [(2, 2), (14, 5), (8, 28)]:
        y, x = start
        path = [(x, y)]
        for _ in range(60):
            dy, dx = [(0, 1), (1, 0), (0, -1), (-1, 0)][rng.integers(4)]
            if not walls[y + dy, x + dx]:
                y, x = y + dy, x + dx
                path.append((x, y))
        trails.append(path)

    def draw(ax, t):
        for y in range(H):
            for x in range(W):
                if walls[y, x]:
                    ax.add_patch(Rectangle((x, y), 1, 1, color=t['rule']))
        for path, colour in zip(trails, t['series']):
            xs, ys = zip(*[(px + 0.5, py + 0.5) for px, py in path])
            ax.plot(xs, ys, color=colour, linewidth=1.4, alpha=0.9)
            ax.plot(xs[-1], ys[-1], 'o', color=colour, markersize=6)
        ax.set_xlim(0, W)
        ax.set_ylim(0, H)
        ax.set_aspect('equal')

    style.render('oro', 'thumb', draw, axes=False)


if __name__ == '__main__':
    main()
```

- [ ] **Step 3: Run it and look at both PNGs.** It should read as a grid environment with paths, in the site palette.
- [ ] **Step 4: Add the markup** with the caption "Illustration of a grid environment with three agent trajectories." The word "Illustration" makes clear it isn't a result. Use `fig-dark`/`fig-light` at 1200×630.
- [ ] **Step 5: Run the checks** (expected PASS), then commit:

```bash
git add scripts/figures/oro.py assets/figures/oro projects.html scripts/check_site.py
git commit -m "Add Oro thumbnail; require a figure for every project"
```

---

### Task 9: Final verification

- [ ] **Step 1:** Run `npm run check`. Expected: all three writing/essay/site checks print PASS.
- [ ] **Step 2:** Screenshot `research.html`, `projects.html`, `experience.html` and `index.html` at 1440×1000 and 390 wide, in both themes. Set the theme by loading each page with `localStorage.theme` set, or by toggling. Review every screenshot.
- [ ] **Step 3:** Load each page in headless Brave with logging enabled, and confirm there are no console errors or 404s.
- [ ] **Step 4:** Rerun one figure script from a clean cache (`rm -rf scripts/figures/.cache/poolgrad`) and confirm the plot matches within the recorded spread.
- [ ] **Step 5:** Report back. List what changed and each figure's measured headline numbers. Show the screenshots. Say what's left: anything skipped, inconclusive, or waiting on the user, such as the M2D2 PDF.
