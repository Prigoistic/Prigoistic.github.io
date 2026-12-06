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
