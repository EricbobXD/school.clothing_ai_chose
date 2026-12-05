import hashlib,json,random
from pathlib import Path
from collections import Counter,defaultdict
ROOT=Path(__file__).resolve().parents[1];OUT=ROOT/'training/detail-pilot-run-2'
if OUT.exists():raise SystemExit('Frozen run already exists')
old=json.loads((ROOT/'training/detail-pilot-run-1/manifest.json').read_text(encoding='utf8'))
path=ROOT/'training/detail-expansion-1/annotations-v2.json';new=json.loads(path.read_text(encoding='utf8'))
for r in new['records']:r.update(humanConfirmed=True,reviewStatus='user-confirmed',confirmationEvidence='User reviewed hood split report: 看起來沒問題')
new['summary'].update(userConfirmed=48,revisedAwaitingUserReview=0)
path.write_text(json.dumps(new,ensure_ascii=False,indent=2),encoding='utf8')
v7=json.loads((ROOT/'training/garment-v7-20261205/manifest.json').read_text(encoding='utf8'));fps={r['sha256']:int(r['phash']) for r in v7['records']}
additional=[dict(r) for r in new['records']];parent=list(range(len(additional)))
def find(i):
 while parent[i]!=i:parent[i]=parent[parent[i]];i=parent[i]
 return i
for i,r in enumerate(additional):
 for j,s in enumerate(additional[:i]):
  if r['productGroup']==s['productGroup'] or (fps[r['sha256']]^fps[s['sha256']]).bit_count()<=6:parent[find(i)]=find(j)
groups=defaultdict(list)
for i,r in enumerate(additional):groups[find(i)].append(r)
buckets=defaultdict(list)
for g in groups.values():
 targets={r['fields']['subtype'] for r in g};key=next(iter(targets)) if len(targets)==1 else 'mixed';buckets[key].append(g)
rng=random.Random(20261206);records=[dict(r) for r in old['records']]
for key,gs in buckets.items():
 rng.shuffle(gs);n=max(1,round(len(gs)*.2)) if len(gs)>=3 else 0
 for index,g in enumerate(gs):
  split='validation' if index<n else 'test' if index<2*n else 'train';group='expansion-'+min(r['sha256'] for r in g)[:16]
  for r in g:records.append({**r,'split':split,'group':group,'url':'/'+r['image']})
def target(r,field):
 if not r['supervisionMask'].get(field):return None
 value=r['fields'][field]
 if value in ['未設定','帽T／大學T']:return None
 return r['fields']['category']+'::'+value if field=='subtype' else value
tasks={}
for field in ['subtype','sleeveLength']:
 counts=Counter(target(r,field) for r in records if target(r,field))
 labels=sorted(label for label,count in counts.items() if all(any(target(r,field)==label and r['split']==split for r in records) for split in ['train','validation','test']))
 tasks[field]={'labels':labels,'counts':dict(counts),'excludedInsufficientSupport':{label:n for label,n in counts.items() if label not in labels}}
for r in records:
 assert hashlib.sha256((ROOT/r['image']).read_bytes()).hexdigest()==r['sha256']
 r['labels']={field:target(r,field) if target(r,field) in task['labels'] else None for field,task in tasks.items()}
for key in ['sha256','group']:
 owners=defaultdict(set)
 for r in records:owners[r[key]].add(r['split'])
 assert all(len(v)==1 for v in owners.values())
assert len(records)==98
assert all(next(r for r in records if r['id']==o['id'])['split']==o['split'] for o in old['records'])
manifest={**old,'name':'detail-pilot-run-2','records':records,'tasks':tasks,'annotationExpansionHash':hashlib.sha256(path.read_bytes()).hexdigest(),'legacyTestIds':{field:[r['id'] for r in old['records'] if r['split']=='test' and r['labels'][field]] for field in tasks},'policy':'Original 50 partitions retained; new near-image groups stratified by reviewed subtype, new classes receive frozen validation/test. Unsupported classes masked. No test tuning or site activation.','limitations':['98 reviewed photos remain a small pilot; class support is very uneven','Legacy pilot test is a reused regression subset; expanded test adds first-evaluated groups but source identity is not independent','Hoodies (2), knitted outerwear (1), other tops (2) lack train/validation/test coverage and are excluded from subtype outputs','Hood field has only two positive examples; no hood classifier is trained','Original combined sweatshirt labels in frozen 50 are not silently converted','Other-outerwear remains one generic class, not a full outerwear subtype taxonomy']}
OUT.mkdir(parents=True);(OUT/'manifest.json').write_text(json.dumps(manifest,ensure_ascii=False,indent=2),encoding='utf8')
summary={field:{'labels':task['labels'],'counts':{s:sum(r['split']==s and r['labels'][field] is not None for r in records) for s in ['train','validation','test']},'excluded':task['excludedInsufficientSupport']} for field,task in tasks.items()}
(OUT/'verification.json').write_text(json.dumps({'records':98,'groupOverlap':0,'hashOverlap':0,'original50PartitionsRetained':True,'allUsedLabelsUserConfirmed':all(r['humanConfirmed'] for r in records),'hoodModelTrained':False},indent=2),encoding='utf8')
print(json.dumps(summary,ensure_ascii=True,indent=2))
