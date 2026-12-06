import collections
import json
import re
import statistics
import sys
import time
import urllib.error
import urllib.request
from pathlib import Path

import tiktoken

sys.path.insert(0, str(Path(__file__).resolve().parent))
import style

COMMIT = '4ec72a61d5c34e385b77d92a6b6d8e8a2e3ecd9d'
ROWS = 'https://datasets-server.huggingface.co/rows?dataset=EleutherAI/hendrycks_math&config=algebra&split=test&offset={}&length=100'
COMMAND = re.compile(r'\\[a-zA-Z]+')
PROSE = re.compile(r'[A-Za-z]{3,}\s+[A-Za-z]{3,}\s+[A-Za-z]{3,}')
RETRIES = 6


def fetch(offset):
    cached = style.CACHE / f'math-algebra-test-{offset}.json'
    if cached.exists():
        return json.loads(cached.read_text())
    for attempt in range(RETRIES):
        try:
            with urllib.request.urlopen(ROWS.format(offset)) as r:
                body = r.read().decode()
            break
        except urllib.error.HTTPError as e:
            if e.code != 429 or attempt == RETRIES - 1:
                raise
            time.sleep(2 ** attempt)
    style.CACHE.mkdir(parents=True, exist_ok=True)
    cached.write_text(body)
    return json.loads(body)


def problems():
    texts = []
    for offset in (0, 100):
        texts += [row['row']['problem'] for row in fetch(offset)['rows']]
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


def overlapping(command_span, spans):
    a, b = command_span
    return sum(1 for s, e in spans if s < b and a < e)


def main():
    repo = style.clone('ananta-oss', COMMIT)
    sys.path.insert(0, str(repo))
    from HMTT.preprocessing.math_tokenizer import MathTokenizer
    from HMTT.preprocessing.partitioner import TextPartitioner

    enc = tiktoken.get_encoding('gpt2')
    partitioner, math = TextPartitioner(), MathTokenizer()
    texts = problems()
    raw_commands = sum(len(COMMAND.findall(t)) for t in texts)
    points, pieces, commands, whole_hmtt = [], [], 0, 0
    prose_points = []
    for text in texts:
        gpt, hmtt, prose = 0, 0, False
        for region in partitioner.partition(text):
            if region.type != 'math':
                continue
            s = region.text
            tokens = math.tokenize(s)
            gpt += len(enc.encode(s))
            hmtt += len(tokens)
            prose = prose or bool(PROSE.search(s))
            if not s.isascii():
                continue
            hspans, bspans = spans_by_search(s, tokens), bpe_spans(enc, s)
            for m in COMMAND.finditer(s):
                commands += 1
                whole_hmtt += whole(m.span(), hspans)
                pieces.append(overlapping(m.span(), bspans))
        if gpt:
            points.append((gpt, hmtt))
            if prose:
                prose_points.append((gpt, hmtt))
    ratios = [h / g for g, h in points]
    result = {'commit': COMMIT, 'machine': style.machine(),
              'data': 'MATH (EleutherAI/hendrycks_math) config algebra, split test, first 200 problems; math regions from the HMTT TextPartitioner',
              'problems': len(texts), 'problems_with_math': len(points),
              'latex_commands_raw_problem_text': raw_commands, 'latex_commands_in_partitioner_math_regions': commands,
              'hmtt_commands_kept_whole': whole_hmtt,
              'mean_gpt2_tokens_per_command': statistics.fmean(pieces),
              'median_ratio_hmtt_over_gpt2': statistics.median(ratios), 'mean_ratio_hmtt_over_gpt2': statistics.fmean(ratios),
              'problems_hmtt_more_tokens': sum(h > g for g, h in points),
              'problems_hmtt_fewer_tokens': sum(h < g for g, h in points),
              'problems_equal': sum(h == g for g, h in points),
              'problems_with_prose_in_math_regions': len(prose_points),
              'prose_problem_points_gpt2_hmtt': prose_points,
              'points_gpt2_hmtt': points}
    out = style.ROOT / 'assets/figures/ananta-oss/results.json'
    out.parent.mkdir(parents=True, exist_ok=True)
    out.write_text(json.dumps(result, indent=2))

    def draw(ax, t):
        xs, ys = [p[0] for p in points], [p[1] for p in points]
        top = max(xs + ys) * 1.05
        ax.plot([0, top], [0, top], '--', color=t['muted'], linewidth=1, label='y = x')
        ax.scatter(xs, ys, s=18, color=t['accent'], alpha=0.75, linewidths=0, label='one problem')
        ax.set_xlim(0, top)
        ax.set_ylim(0, top)
        ax.set_xlabel('GPT-2 BPE tokens per problem (math regions)')
        ax.set_ylabel('HMTT tokens per problem (math regions)')
        legend = ax.legend(frameon=False, fontsize=9, loc='upper left')
        for text in legend.get_texts():
            text.set_color(t['muted'])

    style.render('ananta-oss', 'math-tokens', draw)
    print(json.dumps({k: v for k, v in result.items() if not k.endswith('_hmtt')}, indent=2))


if __name__ == '__main__':
    main()
