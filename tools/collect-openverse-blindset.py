"""Supplement unreviewed public candidates; Openverse license claims stay auditable."""
import concurrent.futures
import hashlib
import io
import json
import time
import urllib.parse
import urllib.request
from pathlib import Path
from PIL import Image

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / 'training/public-blindset-candidates-20261207'
path = OUT / 'candidates.json'
data = json.loads(path.read_text(encoding='utf-8'))
known = set(json.loads((ROOT / 'docs/verification/known-exposure-hashes.json').read_text(encoding='utf-8'))['sha256'])
seen = {item['sha256'] for item in data['items']}
seen_urls = {item['originalUrl'] for item in data['items']}
UA = 'YixuBlindsetResearch/1.0 (local educational evaluation)'

def request(url, limit=12000000):
    with urllib.request.urlopen(urllib.request.Request(url, headers={'User-Agent': UA}), timeout=25) as response:
        raw = response.read(limit+1)
        if len(raw) > limit:
            raise ValueError('Download size limit exceeded')
        return raw

def save():
    temporary = path.with_suffix('.json.tmp')
    temporary.write_text(json.dumps(data, ensure_ascii=False, indent=2), encoding='utf-8')
    temporary.replace(path)

def download(row):
    time.sleep(0.5)
    raw = request(row['originalUrl'])
    digest = hashlib.sha256(raw).hexdigest()
    if digest in known:
        raise ValueError('Exact existing-data duplicate')
    with Image.open(io.BytesIO(raw)) as im:
        if min(im.size) < 250:
            raise ValueError('Image too small')
        im.verify()
    row['sha256'] = digest
    row['bytes'] = len(raw)
    (OUT / row['relativePath']).write_bytes(raw)
    return row

for bucket, query in [('Top','tshirt'),('Top','blouse shirt'),('Bottom','jeans pants'),('Outer','leather jacket'),('Outer','denim jacket'),('Shoes','sneakers shoes'),('Accessory','handbag')]:
    params = urllib.parse.urlencode({'q':query, 'page_size':20, 'license':'by,by-sa,cc0,pdm', 'mature':'false', 'source':'flickr'})
    try:
        result = json.loads(request('https://api.openverse.org/v1/images/?'+params))
    except Exception as error:
        data['downloadFailures'].append({'provider':'openverse','query':query,'error':str(error)})
        save()
        continue
    batch = []
    for record in result.get('results', []):
        if record.get('mature') or record.get('license') not in ['by','by-sa','cc0','pdm'] or record['url'] in seen_urls:
            continue
        seen_urls.add(record['url'])
        item_id = 'ov-'+record['id'][:8]
        row = {'id':item_id, 'pageId':item_id, 'collectionBucket':bucket, 'searchQuery':'openverse:'+query,
               'title':record.get('title',''), 'relativePath':'photos/'+item_id+'.jpg',
               'source':record['foreign_landing_url'], 'originalUrl':record['url'], 'downloadUrl':record['url'],
               'license':record['license']+' '+record.get('license_version',''), 'licenseUrl':record['license_url'],
               'artist':record.get('creator',''), 'creatorUrl':record.get('creator_url',''),
               'credit':record.get('attribution',''), 'description':'', 'restrictions':'',
               'provider':'openverse', 'providerRecord':record['detail_url'], 'providerSource':record['source'],
               'licenseVerification':'Openverse metadata; confirm original source before final admission',
               'reviewed':False, 'expected':None, 'conditions':[], 'sourceGroup':None, 'productGroups':[], 'split':None}
        batch.append(row)
    added = 0
    with concurrent.futures.ThreadPoolExecutor(max_workers=2) as pool:
        for future, row in [(pool.submit(download,row),row) for row in batch]:
            try:
                item = future.result()
                if item['sha256'] not in seen:
                    seen.add(item['sha256'])
                    data['items'].append(item)
                    added += 1
            except Exception as error:
                data['downloadFailures'].append({'provider':'openverse','id':row['id'],'error':str(error)})
    save()
    print(bucket, query, 'added', added, 'total', len(data['items']), flush=True)
    time.sleep(1)
