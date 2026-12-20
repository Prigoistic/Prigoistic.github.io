#!/usr/bin/env python3
"""Check accent contrast, research entries, and project figures."""
from html.parser import HTMLParser
from pathlib import Path
import json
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


FIGURES = {'cheeger': None, 'engram': 'scripts/figures/engram.py', 'poolgrad': 'scripts/figures/poolgrad.py',
           'ananta-oss': 'scripts/figures/ananta.py', 'open hierarchical memory': None,
           'oro': 'scripts/figures/oro.py'}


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
    for name in projects:
        check(any(name.lower().startswith(prefix) for prefix in FIGURES), f'projects: {name} has no entry in FIGURES; every project needs a figure')


def check_navigation():
    sections = ['projects', 'experience', 'research', 'blog', 'contact']
    links = [f'/{key}.html' for key in sections]
    articles = json.loads((ROOT / 'scripts/writing.json').read_text())
    pages = {f'{key}.html': key for key in ['index', *sections]}
    pages.update({item['path']: 'blog' for item in articles})
    for file, section in pages.items():
        root = page(file)
        headers = root.find(has_class('masthead'))
        check(len(headers) == 1, f'{file}: expected one masthead')
        if not headers:
            continue
        anchors = headers[0].find(lambda n: n.tag == 'a')
        destinations = [a.attrs.get('href') for a in anchors]
        check([url for url in destinations if url != '/index.html'] == links, f'{file}: inconsistent navigation')
        if section != 'index':
            check('/index.html' in destinations, f'{file}: missing home link')
            current = [a.attrs.get('href') for a in anchors if a.attrs.get('aria-current') == 'page']
            check(current == [f'/{section}.html'], f'{file}: wrong active section')
        check(len(root.find(lambda n: 'data-theme-toggle' in n.attrs)) == 1, f'{file}: expected one theme switch')
        if file == f'{section}.html' and section in sections:
            prints = root.find(has_class('margin-print'))
            check([n.attrs.get('data-print') for n in prints] == [section], f'{file}: wrong margin print')


CHECKS = [check_accent, check_research, check_projects, check_navigation]

if __name__ == '__main__':
    for fn in CHECKS:
        fn()
    if failures:
        print('FAIL:\n  ' + '\n  '.join(failures))
        sys.exit(1)
    print(f'PASS: {", ".join(fn.__name__ for fn in CHECKS)}')
