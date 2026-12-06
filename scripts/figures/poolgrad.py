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
