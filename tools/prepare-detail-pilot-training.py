"""Freeze user-confirmed pilot and group-disjoint internal train/validation/test."""
import hashlib,json,random
from pathlib import Path
from collections import Counter
ROOT=Path(__file__).resolve().parents[1];OUT=ROOT/'training/detail-pilot-run-1'
if OUT.exists():raise SystemExit('Frozen pilot run already exists')
source=ROOT/'training/detail-pilot-50/annotations.json';doc=json.loads(source.read_text(encoding='utf8'))
for r in doc['records']:
 r.update(humanConfirmed=True,reviewStatus='user-confirmed',confirmationEvidence='User reviewed pilot report and replied: 看起來沒問題')
doc['summary']['userConfirmed']=50
source.write_text(json.dumps(doc,ensure_ascii=False,indent=2),encoding='utf8')
rows=doc['records'];assert len({r['productGroup'] for r in rows})==50
tasks={}
for field in ['subtype','sleeveLength']:
 count=Counter((r['fields']['category']+'::' if field=='subtype' else '')+r['fields'][field] for r in rows if r['supervisionMask'].get(field))
 labels=sorted(k for k,n in count.items() if n>=3)
 tasks[field]={'labels':labels,'counts':dict(count),'excludedInsufficientSupport':{k:n for k,n in count.items() if n<3}}
def label(r,field):return (r['fields']['category']+'::' if field=='subtype' else '')+r['fields'][field] if r['supervisionMask'].get(field) else None
rng=random.Random(20261206)
for attempt in range(100000):
 shuffled=rows[:];rng.shuffle(shuffled);splits={r['id']:('test' if i<10 else 'validation' if i<20 else 'train') for i,r in enumerate(shuffled)}
 if all(all(any(label(r,field)==name and splits[r['id']]==split for r in rows) for split in ['train','validation','test']) for field,t in tasks.items() for name in t['labels']):break
else:raise RuntimeError('Unable to satisfy pilot group split')
records=[]
for r in rows:
 assert hashlib.sha256((ROOT/r['image']).read_bytes()).hexdigest()==r['sha256']
 records.append({**r,'split':splits[r['id']],'group':r['productGroup'],'url':'/'+r['image'],'labels':{field:label(r,field) if label(r,field) in t['labels'] else None for field,t in tasks.items()}})
OUT.mkdir(parents=True)
manifest={'name':'detail-pilot-run-1','baseModel':'/models/garment-v2/model.json','preprocessing':'contain-white','tasks':tasks,'records':records,'sourceAnnotationsHash':hashlib.sha256(source.read_bytes()).hexdigest(),'seed':20261206,'policy':'Same group stays in one split across both heads; unknowns and classes below three distinct samples masked. Validation selects checkpoint; internal test evaluated once after checkpoint fixed. No calibration or automatic site activation.','limitations':['Only 50 user-confirmed pilot images, one random split; no robust accuracy estimate','Global subtype vocabulary covers only six observed composite labels; other outerwear is not a learned fine taxonomy','Short sleeves have only two examples and are excluded, not converted to long sleeves','Pilot samples come from existing major-category training pool; not new-source evaluation','Product identity inferred from earlier conservative groups, not independently verified']}
(OUT/'manifest.json').write_text(json.dumps(manifest,ensure_ascii=False,indent=2),encoding='utf8')
summary={field:{'labels':t['labels'],'splitCounts':{split:sum(r['split']==split and r['labels'][field] is not None for r in records) for split in ['train','validation','test']},'excluded':t['excludedInsufficientSupport']} for field,t in tasks.items()}
print(json.dumps(summary,ensure_ascii=True,indent=2))
