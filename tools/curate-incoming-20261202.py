"""Persist conservative visual review; never modify source photos or frozen tests."""
import hashlib, html, json
from collections import Counter
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / 'training/incoming-20261202'
data = json.loads((OUT / 'inventory.json').read_text(encoding='utf-8'))
rows = data['novel']
parent = {r['index']: r['index'] for r in rows}
def find(i):
    while parent[i] != i:
        parent[i] = parent[parent[i]]
        i = parent[i]
    return i
def union(a, b):
    parent[find(a)] = find(b)
# Similarity is a conservative grouping constraint, not evidence of independence.
for pair in data['nearPairs']:
    union(pair['a'], pair['b'])
for group in [[94,95,96,101,102,103,104,305], list(range(97,101)),
              list(range(105,109)), list(range(109,124)), list(range(126,130)),
              list(range(130,141)), [187,188], list(range(281,285)),
              [169,170,286], [166,167,287], [298,299,300], [301,302,303,304],
              [348,349]]:
    for i in group[1:]: union(group[0], i)
multiple = {38,183,185,200,202,203,220,247}
layered = {53,59}
for r in rows:
    i = r['index']
    r['originalLabel'] = r['label']
    r['reviewStatus'] = 'provisional-category-reviewed'
    r['reason'] = 'Contact-sheet review; source and product identity remain unconfirmed.'
    if 306 <= i <= 316:
        r['label'] = 'Pant.short'
        r['reason'] = 'Visible separate trouser legs; supplied skirt folder is incorrect. Length boundary still requires confirmation for 316.'
    if 142 <= i <= 278 or i == 316:
        r['reviewStatus'] = 'quarantine-fine-label'
        r['reason'] = 'Confirm knee/hem boundary and two-leg structure before assigning fine label.'
    if i in layered:
        r['reviewStatus'] = 'quarantine-primary-target'
        r['suggestedLabel'] = 'Shirt.outside'
        r['reason'] = 'Open-front knit outer layer over another top; confirm intended primary garment.'
    if i in multiple:
        r['reviewStatus'] = 'quarantine-multiple-targets'
        r['reason'] = 'Multiple garments, people, collage, or layered bottoms; requires single-target review/crop.'
    if any(m['distance'] <= 6 for m in r['nearest']):
        r['reviewStatus'] = 'quarantine-prior-similarity'
        r['reason'] = 'Similar to existing data; confirm product linkage before splitting.'
    r['productGroup'] = 'conservative-%03d' % find(i)
    r['productIdentityConfirmed'] = False
    r['sourceIdentityConfirmed'] = False
    r['split'] = 'unassigned'
    r['trainingReady'] = False
    r['sourceFolders'] = sorted({x['folder'] for x in data['records'] if x['sha256'] == r['sha256']})
    assert hashlib.sha256((ROOT / r['copy']).read_bytes()).hexdigest() == r['sha256']
assert len({r['sha256'] for r in rows}) == len(rows) == 356
test = json.loads((ROOT / 'training/garment-v4-20261201/manifest.json').read_text(encoding='utf-8'))['external']
assert not {r['sha256'] for r in rows} & {r['sha256'] for r in test}
summary = dict(data['summary'])
summary['reviewStatuses'] = dict(Counter(r['reviewStatus'] for r in rows))
summary['correctedSkirtFolderImages'] = 11
summary['confirmedNewSkirts'] = 0
summary['readyForTraining'] = 0
summary['verification'] = '356 copy hashes verified; no frozen external-test SHA overlaps; no splits assigned.'
(OUT / 'review-manifest.json').write_text(json.dumps({'summary': summary, 'records': rows}, ensure_ascii=False, indent=2), encoding='utf-8')
cards = []
for r in rows:
    path = (ROOT / r['copy']).relative_to(OUT).as_posix()
    cards.append(f'<article><a href="{html.escape(path)}"><img loading="lazy" src="{html.escape(path)}"></a><b>#{r["index"]} {html.escape(r["name"])}</b><p>{r["originalLabel"]} → {r["label"]}</p><p>{r["reviewStatus"]}</p><p>{html.escape(r["reason"])}</p><small>{r["productGroup"]}</small></article>')
(OUT / 'review.html').write_text('''<!doctype html><meta charset="utf-8"><title>新增資料檢查</title><style>body{font:14px system-ui;background:#f4f0e8;padding:24px;color:#342a1e}.grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(240px,1fr));gap:16px}article{background:white;padding:12px;overflow-wrap:anywhere}img{width:100%;height:240px;object-fit:contain}p{margin:8px 0}</style><h1>新增資料人工檢查紀錄</h1><p>356 個不同檔案，不等於 356 個不同商品。來源與同款分組待確認；全部尚未分配訓練／驗證／測試。下載原檔與既有 101 張測試集未修改。</p><p>裙子資料夾新增 11 張為短褲；目前沒有確認的新增裙子。寬版及及膝下身先隔離細分類；分組採保守合併，不代表已確認同款。</p><div class="grid">''' + ''.join(cards) + '</div>', encoding='utf-8')
print(json.dumps(summary, ensure_ascii=False, indent=2))
