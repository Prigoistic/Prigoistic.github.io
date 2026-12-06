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
            ax.annotate(f"EF {r['ef']}", (r['qps'], r['recall']), textcoords='offset points', xytext=(7, 6), fontsize=8, color=t['muted'])
        ax.set_xlabel('queries per second')
        ax.set_ylabel('recall@10')
        ax.set_ylim(min(ys) - 0.05, 1.0)

    style.render('engram', 'recall-qps', draw)
    print(json.dumps(meta, indent=2))


if __name__ == '__main__':
    main()
