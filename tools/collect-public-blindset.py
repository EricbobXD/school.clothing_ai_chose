"""Collect licensed Commons candidates, never auto-approve blind labels or groups."""
import concurrent.futures
import hashlib
import html
import json
import re
import sys
import time
import urllib.parse
import urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / 'training/public-blindset-candidates-20261207'
OUT.mkdir(parents=True, exist_ok=True)
(OUT / 'photos').mkdir(exist_ok=True)
UA = 'YixuBlindsetResearch/1.0 (local educational evaluation; Wikimedia Commons)'
QUERIES = {
    'Top': (30, ['intitle:"T-shirt"', 'intitle:"sweater"', 'intitle:"blouse"', 'intitle:"shirt"']),
    'Bottom': (30, ['intitle:"trousers"', 'intitle:"shorts"', 'intitle:"skirt"', 'intitle:"jeans"']),
    'Outer': (30, ['intitle:"jacket"', 'intitle:"coat"', 'intitle:"overcoat"', 'intitle:"blazer"']),
    'Shoes': (30, ['intitle:"sneakers"', 'intitle:"sandals"', 'intitle:"shoes"', 'intitle:"boots"']),
    'Accessory': (30, ['intitle:"handbag"', 'intitle:"scarf"', 'intitle:"baseball cap"', 'intitle:"belt"']),
    'NonGarment': (20, ['intitle:"ceramic mug"', 'intitle:"office chair"', 'intitle:"bicycle"', 'intitle:"apple fruit"']),
    'MultiGarment': (20, ['intitle:"street style"', 'intitle:"clothing rack"', 'intitle:"clothes shop"', 'intitle:"outfit"']),
}
if '--category-pass' in sys.argv:
    categories = {
        'Top': ['T-shirts', 'Sweaters', 'Blouses', 'Polo shirts'],
        'Bottom': ['Trousers', 'Shorts', 'Skirts', 'Jeans'],
        'Outer': ['Jackets', 'Overcoats', 'Leather jackets', 'Blazers'],
        'Shoes': ['Sneakers', 'Sandals', 'Shoes', 'Boots'],
        'Accessory': ['Handbags', 'Scarves', 'Baseball caps', 'Belts (clothing)'],
        'NonGarment': ['Mugs', 'Office chairs', 'Bicycles', 'Apples'],
        'MultiGarment': ['Clothing racks', 'Clothes shops', 'Street fashion', 'Clothes lines'],
    }
    QUERIES = {bucket: (target+40, [f'incategory:"{category}"' for category in categories[bucket]])
               for bucket, (target, _) in QUERIES.items()}

def request(url):
    for attempt in range(3):
        try:
            with urllib.request.urlopen(urllib.request.Request(url, headers={'User-Agent': UA}), timeout=35) as response:
                return response.read()
        except Exception:
            if attempt == 2:
                raise
            time.sleep(2 * (attempt + 1))

def plain(value):
    return html.unescape(re.sub('<[^>]+>', '', str(value or ''))).strip()

known = set(json.loads((ROOT / 'docs/verification/known-exposure-hashes.json').read_text(encoding='utf-8'))['sha256'])
manifest_path = OUT / 'candidates.json'
items = json.loads(manifest_path.read_text(encoding='utf-8'))['items'] if manifest_path.exists() else []
seen_pages = {item['pageId'] for item in items}
seen_hashes = {item['sha256'] for item in items}
failures = []

def save():
    temporary = manifest_path.with_suffix('.json.tmp')
    temporary.write_text(json.dumps({'schemaVersion': 1, 'purpose': 'unreviewed-public-candidates',
        'eligibleForBlindComparison': False, 'groupReviewComplete': False,
        'note': 'Search buckets are NOT labels. Inspect images, conditions, same products, and old-data near duplicates before promotion.',
        'items': items, 'downloadFailures': failures}, ensure_ascii=False, indent=2), encoding='utf-8')
    temporary.replace(manifest_path)

def download(candidate):
    time.sleep(0.6)
    data = request(candidate['downloadUrl'])
    digest = hashlib.sha256(data).hexdigest()
    if digest in known:
        raise ValueError('Exact existing-data duplicate')
    from PIL import Image
    import io
    with Image.open(io.BytesIO(data)) as picture:
        picture.verify()
    candidate['sha256'] = digest
    candidate['bytes'] = len(data)
    path = OUT / candidate['relativePath']
    path.write_bytes(data)
    return candidate

for bucket, (target, queries) in QUERIES.items():
    for query in queries:
        count = sum(i['collectionBucket'] == bucket for i in items)
        if count >= target:
            break
        params = {'action': 'query', 'format': 'json', 'generator': 'search',
                  'gsrsearch': query + ' filetype:bitmap -intitle:painting -intitle:drawing -intitle:diagram',
                  'gsrnamespace': 6, 'gsrlimit': 20, 'prop': 'imageinfo',
                  'iiprop': 'url|extmetadata|size|mime', 'iiurlwidth': 960}
        try:
            result = json.loads(request('https://commons.wikimedia.org/w/api.php?' + urllib.parse.urlencode(params)))
        except Exception as error:
            failures.append({'query': query, 'error': str(error)})
            save()
            continue
        batch = []
        for page in sorted(result.get('query', {}).get('pages', {}).values(), key=lambda p: p.get('index', 0)):
            if page['pageid'] in seen_pages:
                continue
            info = page.get('imageinfo', [{}])[0]
            meta = {key: plain(value.get('value', '')) for key, value in info.get('extmetadata', {}).items()}
            license_name = meta.get('LicenseShortName', '')
            if not re.search(r'CC BY|CC0|Public domain', license_name, re.I):
                continue
            if not info.get('mime', '').startswith('image/') or min(info.get('width', 0), info.get('height', 0)) < 250:
                continue
            original = info['url']
            extension = '.png' if info.get('mime') == 'image/png' else '.jpg'
            name = f"commons-{page['pageid']}{extension}"
            candidate = {'id': f"commons-{page['pageid']}", 'pageId': page['pageid'],
                         'collectionBucket': bucket, 'searchQuery': query, 'title': page['title'],
                         'relativePath': 'photos/' + name, 'source': info['descriptionurl'],
                         'originalUrl': original, 'downloadUrl': info.get('thumburl', original),
                         'license': license_name, 'licenseUrl': meta.get('LicenseUrl', ''),
                         'artist': meta.get('Artist', ''), 'credit': meta.get('Credit', ''),
                         'description': meta.get('ImageDescription', ''), 'restrictions': meta.get('Restrictions', ''),
                         'reviewed': False, 'expected': None, 'conditions': [],
                         'sourceGroup': None, 'productGroups': [], 'split': None}
            batch.append(candidate)
            seen_pages.add(page['pageid'])
            if len(batch) >= min(10, target - count):
                break
        with concurrent.futures.ThreadPoolExecutor(max_workers=1) as pool:
            for future, candidate in [(pool.submit(download, candidate), candidate) for candidate in batch]:
                try:
                    downloaded = future.result()
                    if downloaded['sha256'] in seen_hashes:
                        continue
                    seen_hashes.add(downloaded['sha256'])
                    items.append(downloaded)
                except Exception as error:
                    failures.append({'pageId': candidate['pageId'], 'error': str(error)})
        save()
        print(bucket, sum(i['collectionBucket'] == bucket for i in items), '/', target, flush=True)

save()
from PIL import Image, ImageOps, ImageDraw
for bucket in QUERIES:
    subset = [item for item in items if item['collectionBucket'] == bucket]
    sheet = Image.new('RGB', (1000, max(1, (len(subset) + 4) // 5) * 160), 'white')
    draw = ImageDraw.Draw(sheet)
    for index, item in enumerate(subset):
        with Image.open(OUT / item['relativePath']) as picture:
            tile = ImageOps.contain(ImageOps.exif_transpose(picture).convert('RGB'), (192, 130))
            x, y = (index % 5) * 200, (index // 5) * 160
            sheet.paste(tile, (x + (192-tile.width)//2, y))
            draw.text((x + 3, y + 132), str(item['pageId']), fill='black')
    sheet.save(OUT / f'contact-{bucket}.jpg')
print(json.dumps({'total': len(items), 'byBucket': {b: sum(i['collectionBucket'] == b for i in items) for b in QUERIES}, 'failures': len(failures)}), flush=True)
