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
