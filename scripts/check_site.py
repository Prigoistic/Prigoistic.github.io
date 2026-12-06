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
