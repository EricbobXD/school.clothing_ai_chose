"""Freeze user train/test for a five-category, group-aware experiment."""
import hashlib,json,random,shutil
from pathlib import Path
from collections import defaultdict,Counter
ROOT=Path(__file__).resolve().parents[1];OUT=ROOT/'training/garment-v7-20261205'
if OUT.exists():raise SystemExit('Frozen run exists')
audit=json.loads((ROOT/'training/review-20261205/audit.json').read_text(encoding='utf8'))
plan=json.loads((ROOT/'training/review-20261205/experiment-plan.json').read_text(encoding='utf8'))
old=json.loads((ROOT/'training/garment-v6-20261202/manifest.json').read_text(encoding='utf8'))
labels=['Bottom','Shoes','Outer','Top','Accessory'];mapping=dict(zip(['下身','鞋子','外套','上衣','配件'],labels))
fp={r['pixelHash']:r for r in audit['records'] if r['split']=='train'}
rows=[]
for c in plan['trainingCandidates']:
 r=fp[c['pixelHash']];rows.append({**r,'label':mapping[c['category']],'labelIndex':labels.index(mapping[c['category']])})
parent=list(range(len(rows)))
def find(i):
 while parent[i]!=i:parent[i]=parent[parent[i]];i=parent[i]
 return i
def union(a,b):parent[find(a)]=find(b)
for i,r in enumerate(rows):
 for j,s in enumerate(rows[:i]):
  if (int(r['phash'])^int(s['phash'])).bit_count()<=6:union(i,j)
# Reuse manually conservative same-product constraints, without reusing fine-label exclusions.
review=json.loads((ROOT/'training/incoming-20261202/review-manifest.json').read_text(encoding='utf8'))
bysha={r['sha256']:i for i,r in enumerate(rows)};manual=defaultdict(list)
for r in review['records']:
 if r['sha256'] in bysha:manual[r['productGroup']].append(bysha[r['sha256']])
for members in manual.values():
 for i in members[1:]:union(members[0],i)
groups=defaultdict(list)
for i,r in enumerate(rows):groups[find(i)].append(r)
rng=random.Random(20261205);buckets=defaultdict(list);quarantine=[]
for g in groups.values():
 if len({r['label'] for r in g})>1:quarantine.extend({**r,'reason':'near-image group contains major-category conflict'} for r in g)
 else:buckets[g[0]['label']].append(g)
OUT.mkdir(parents=True);records=[]
for label in labels:
 gs=sorted(buckets[label],key=lambda g:min(r['sha256'] for r in g));rng.shuffle(gs);target=round(sum(map(len,gs))*.15);counts=Counter()
 for g in gs:
  split='validation' if counts['validation']<target else 'calibration' if counts['calibration']<target else 'train'
  group=min(r['sha256'] for r in g)[:16]
  for r in g:
   src=Path(r['path']);assert hashlib.sha256(src.read_bytes()).hexdigest()==r['sha256']
   dest=OUT/split/label/(r['sha256'][:16]+src.suffix.lower());dest.parent.mkdir(parents=True,exist_ok=True);shutil.copy2(src,dest)
   records.append({**r,'split':split,'group':group,'url':'/'+dest.relative_to(ROOT).as_posix()});counts[split]+=1
# Preserve previous human ground truth, with three pre-existing documented rule-v2 overrides.
truth={r['sha256']:r for r in old['external']};external=[]
for r in audit['records']:
 if r['split']!='test':continue
 t=truth[r['sha256']];cat=t['category']
 if r['name'] in ['衣服6.png','衣服8.png','下載 (11).jfif']:cat='外套'
 label=mapping[cat];src=Path(r['path']);dest=OUT/'external'/label/(r['sha256'][:16]+src.suffix.lower());dest.parent.mkdir(parents=True,exist_ok=True);shutil.copy2(src,dest)
 external.append({**r,'label':label,'labelIndex':labels.index(label),'category':cat,'url':'/'+dest.relative_to(ROOT).as_posix(),'annotationSource':'previous human labels plus documented rule-v2 cardigan overrides'})
for key in ['sha256','group']:
 ownership=defaultdict(set)
 for r in records:ownership[r[key]].add(r['split'])
 assert all(len(s)==1 for s in ownership.values())
assert not {r['pixelHash'] for r in records}&{r['pixelHash'] for r in external}
manifest={'name':'garment-v7-20261205','labels':labels,'baseModel':'/models/garment-v2/model.json','records':records,'external':external,'quarantine':quarantine,'counts':{l:dict(Counter(r['split'] for r in records if r['label']==l)) for l in labels},'featureCacheManifestHash':hashlib.sha256((ROOT/'training/garment-v4-20261201/manifest.json').read_bytes()).hexdigest(),'limitations':['Folder-derived major labels, not all new files manually confirmed','Perceptual/manual groups reduce leakage but cannot prove product/source independence','101-image test is previously reused regression set','Three documented cardigan labels migrated before any new predictions'],'policy':'Validation selects checkpoint; calibration fits one global temperature; test only evaluated after model and calibration choice frozen'}
(OUT/'manifest.json').write_text(json.dumps(manifest,ensure_ascii=False,indent=2),encoding='utf8')
print(json.dumps({'counts':manifest['counts'],'total':len(records),'quarantine':len(quarantine),'test':len(external)},ensure_ascii=True))
