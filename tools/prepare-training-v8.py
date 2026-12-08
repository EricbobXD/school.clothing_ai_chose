"""Freeze a single v8 candidate experiment on the existing v7 group partitions."""
import hashlib
import json
from pathlib import Path
from collections import defaultdict, Counter

ROOT=Path(__file__).resolve().parents[1]
OUT=ROOT/'training/garment-v8-20261207'
if OUT.exists():
    raise SystemExit('Run already exists; refusing to overwrite')
source=ROOT/'training/garment-v7-20261205/manifest.json'
m=json.loads(source.read_text(encoding='utf-8'))
frozen=json.loads((ROOT/'docs/verification/frozen-v7.json').read_text(encoding='utf-8'))
for row in frozen['files']:
    if row['source'].startswith('src/'):
        assert hashlib.sha256((ROOT/row['source']).read_bytes()).hexdigest()==row['sha256'], row['source']
ownership=defaultdict(set)
for row in m['records']:
    ownership[row['group']].add(row['split'])
    assert hashlib.sha256((ROOT/row['url'].lstrip('/')).read_bytes()).hexdigest()==row['sha256']
assert all(len(s)==1 for s in ownership.values())
assert not {r['sha256'] for r in m['records']}&{r['sha256'] for r in m['external']}
for row in m['external']:
    assert hashlib.sha256((ROOT/row['url'].lstrip('/')).read_bytes()).hexdigest()==row['sha256']
config={'name':'major-five-v8','units':100,'dropout':0.15,'l2':0.00005,
        'learningRate':0.0005,'maxEpochs':60,'patience':10,'seed':20261207}
run={**m,'name':'garment-v8-20261207', 'baseModel':'/training/frozen-garment-v7/model/model.json',
     'baselineMetadata':'/training/frozen-garment-v7/model/metadata.json',
     'sourceManifestSha256':hashlib.sha256(source.read_bytes()).hexdigest(),
     'frozenPipelineDigest':frozen['pipelineDigest'],'config':config,
     'newPublicCandidatesUsed':False,
     'policy':'Single predeclared regularized head; preserve v7 product-group splits. Validation selects checkpoint, calibration fits global temperature; reused 101 photos are regression only. No automatic deployment.',
     'limitations':m['limitations']+['Same previously inspected validation/calibration partitions; not a new independent experiment',
         'New public photos have incomplete labels and grouping and are excluded',
         'No new-source blind reliability or non-garment/multi-garment rejection claim']}
OUT.mkdir(parents=True)
(OUT/'manifest.json').write_text(json.dumps(run,ensure_ascii=False,indent=2),encoding='utf-8')
print(json.dumps({'run':run['name'],'partitions':dict(Counter(r['split'] for r in m['records'])),'regression':len(m['external']),'config':config}))
