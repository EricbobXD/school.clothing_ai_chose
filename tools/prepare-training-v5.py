import csv,hashlib,json,random
from collections import Counter,defaultdict
from pathlib import Path
ROOT=Path(__file__).resolve().parents[1];out=ROOT/'training/garment-v5-20261201'
if out.exists():raise SystemExit('Frozen run already exists')
v4raw=(ROOT/'training/garment-v4-20261201/manifest.json').read_bytes();v4=json.loads(v4raw);records=[dict(r) for r in v4['records']]
rng=random.Random(20261203)
for label in v4['labels']:
 groups=defaultdict(list)
 for r in records:
  if r['label']==label and r['split']=='validation':groups[r['group']].append(r)
 gs=sorted(groups.values(),key=lambda g:g[0]['group']);rng.shuffle(gs);target=round(sum(map(len,gs))/2);count=0
 for g in gs:
  if count>=target:break
  for r in g:r['split']='calibration'
  count+=len(g)
for key in ['sha256','group']:
 owners=defaultdict(set)
 for r in records:owners[r[key]].add(r['split'])
 assert all(len(s)==1 for s in owners.values())
manifest={**v4,'name':'garment-v5-20261201','seed':20261203,'featureCacheManifestHash':hashlib.sha256(v4raw).hexdigest(),'records':records,'counts':{l:dict(Counter(r['split'] for r in records if r['label']==l)) for l in v4['labels']},'testPolicy':'Architecture/checkpoints use validation only; probability scaling and class thresholds use calibration only; test and external are evaluation only','annotationRulesVersion':'2.0.0','annotationStatus':'Existing frozen benchmark labels kept for comparability; rule-v2 conflicts tracked separately, not silently relabeled'}
out.mkdir(parents=True);(out/'manifest.json').write_text(json.dumps(manifest,ensure_ascii=False,indent=2),encoding='utf8')
with (out/'capture-review.csv').open('w',newline='',encoding='utf-8-sig') as f:
 w=csv.writer(f);w.writerow(['sha256','path','split','existing_label','source','source_product_group','capture_mode','background','target_count','occlusion','rule_v2_review_status','confirmed_label'])
 for r in records:w.writerow([r['sha256'],r['path'],r['split'],r['label'],'','','unknown','unknown','','','pending',''])
summary={'counts':dict(Counter(r['split'] for r in records)),'perClass':manifest['counts'],'captureAnnotationsPending':len(records),'newPhotosCollected':0,'external':len(manifest['external']),'rulesVersion':'2.0.0'}
(out/'dataset-summary.json').write_text(json.dumps(summary,ensure_ascii=False,indent=2),encoding='utf8');print(json.dumps(summary,ensure_ascii=True))
