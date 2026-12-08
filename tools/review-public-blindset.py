"""Build local review sheets and flag similarities; never infer ground truth."""
import hashlib
import html
import json
import math
import csv
from pathlib import Path
import numpy as np
from PIL import Image, ImageDraw, ImageOps

ROOT = Path(__file__).resolve().parents[1]
BASE = ROOT / 'training/public-blindset-candidates-20261207'
data = json.loads((BASE / 'candidates.json').read_text(encoding='utf-8'))
screening_path = BASE / 'screening.json'
screening = {row['id']:row for row in json.loads(screening_path.read_text(encoding='utf-8'))['decisions']} if screening_path.exists() else {}
u = np.arange(8)[:, None]
x = np.arange(32)[None, :]
dct = np.cos(math.pi * (2*x+1)*u/64)

def phash(path):
    with Image.open(path) as original:
        im = ImageOps.exif_transpose(original).convert('L').resize((32, 32))
        values = dct @ np.asarray(im) @ dct.T
        return int(''.join('1' if bit else '0' for bit in (values > np.median(values.ravel()[1:])).ravel()), 2)

audit = ROOT / 'training/review-20261205/audit.json'
old = json.loads(audit.read_text(encoding='utf-8'))['records'] if audit.exists() else []
old = [r for r in old if 'phash' in r]
comparisons = []
for item in data['items']:
    item['phash'] = str(phash(BASE / item['relativePath']))
    matches = [{'path': row['path'], 'distance': (int(item['phash']) ^ int(row['phash'])).bit_count()}
               for row in old if (int(item['phash']) ^ int(row['phash'])).bit_count() <= 8]
    if matches:
        comparisons.append({'candidate': item['id'], 'existingNearMatches': matches})
candidate_pairs = []
for index, left in enumerate(data['items']):
    for right in data['items'][index+1:]:
        distance = (int(left['phash']) ^ int(right['phash'])).bit_count()
        if distance <= 8:
            candidate_pairs.append({'left': left['id'], 'right': right['id'], 'distance': distance})
(BASE / 'similarity-review.json').write_text(json.dumps({'existingRecordsCompared': len(old),
    'candidatesCompared': len(data['items']), 'existingMatches': comparisons,
    'candidatePairs': candidate_pairs,
    'note': 'Heuristic flags only. Absence of a match does not establish different products or sources.'}, ensure_ascii=False, indent=2), encoding='utf-8')

cards = []
sheet_groups = [(bucket, [item for item in data['items'] if item['collectionBucket'] == bucket])
                for bucket in sorted({item['collectionBucket'] for item in data['items']})]
sheet_groups += [('openverse-'+bucket, [item for item in data['items'] if item['collectionBucket']==bucket and item.get('provider')=='openverse'])
                 for bucket in sorted({item['collectionBucket'] for item in data['items'] if item.get('provider')=='openverse'})]
for bucket, subset in sheet_groups:
    sheet = Image.new('RGB', (1200, max(1, (len(subset)+4)//5)*190), 'white')
    draw = ImageDraw.Draw(sheet)
    for index, item in enumerate(subset):
        with Image.open(BASE / item['relativePath']) as picture:
            tile = ImageOps.contain(ImageOps.exif_transpose(picture).convert('RGB'), (232, 160))
            x, y = (index % 5)*240, (index//5)*190
            sheet.paste(tile, (x+(232-tile.width)//2, y))
            draw.text((x+3, y+162), str(item['pageId']), fill='black')
    sheet.save(BASE / f'contact-{bucket}.jpg')
for item in data['items']:
    escape = lambda value: html.escape(str(value))
    review = screening.get(item['id'], {})
    status = {'visually-plausible-needs-group-review':'初篩保留，待同款與標註細審',
              'exclude-existing-near-duplicate':'排除：既有資料同圖',
              'exclude-or-recheck':'不納入首選：誤命中、局部、拼圖或目標不明',
              'awaiting-visual-review':'待初篩'}.get(review.get('screeningDecision'), '待初篩')
    cards.append(f'<article><img loading="lazy" src="{escape(item["relativePath"])}" alt=""><h2>{escape(item["id"])}</h2>'
        f'<p>搜尋分桶：{escape(item["collectionBucket"])}；初篩建議：{escape(review.get("proposedExpected") or "未標註")}</p>'
        f'<p>{escape(status)}</p><p>{escape(item["title"])}</p>'
        f'<p>{escape(item["description"])}</p><p>{escape(item["artist"])} · '
        f'<a href="{escape(item["licenseUrl"])}">{escape(item["license"])}</a></p>'
        f'<a href="{escape(item["source"])}">來源頁</a></article>')
(BASE / 'review.html').write_text('<!doctype html><html lang="zh-Hant"><meta charset="utf-8">'
    '<meta name="viewport" content="width=device-width, initial-scale=1"><title>公開照片候選審查</title>'
    '<style>body{font:16px system-ui;background:#f5f2ec;color:#302a23;margin:24px}main{display:grid;grid-template-columns:repeat(auto-fit,minmax(240px,1fr));gap:16px}article{padding:16px;background:white;border-radius:12px;overflow-wrap:anywhere}img{width:100%;height:230px;object-fit:contain}h2{font-size:16px}p{font-size:14px}</style>'
    '<h1>公開照片候選審查</h1><p>來源搜尋分桶並非正確標籤；尚未通過同款與情境核對，不可用於模型評分。</p><main>'
    + ''.join(cards) + '</main></html>', encoding='utf-8')
with (BASE / 'ATTRIBUTION.csv').open('w', encoding='utf-8-sig', newline='') as stream:
    fields = ['id','title','artist','credit','license','licenseUrl','source','originalUrl','downloadUrl','sha256']
    writer = csv.DictWriter(stream, fieldnames=fields, extrasaction='ignore')
    writer.writeheader()
    writer.writerows(data['items'])
print(json.dumps({'candidates': len(data['items']), 'existingRecordsCompared': len(old),
    'existingNearMatchCandidates': len(comparisons), 'candidateNearPairs': len(candidate_pairs)}))
