"""Freeze a three-way dataset and updated external tests without changing source images."""
import hashlib,json,random,shutil
from pathlib import Path
from collections import defaultdict,Counter
ROOT=Path(__file__).resolve().parents[1]
OUT=ROOT/'training/garment-v4-20261201'
if OUT.exists():raise SystemExit('Dataset exists; refusing to change the frozen split')
old=json.loads((ROOT/'training/garment-v3-20261201/manifest.json').read_text(encoding='utf8'))
audit=json.loads((ROOT/'.tmp/test-update/audit.json').read_text(encoding='utf8'))
fps=json.loads((ROOT/'.tmp/test-update/training-fingerprints.json').read_text(encoding='utf8'))
labels=old['labels'];external=[];log=[]
for r in audit['records']:
 if r['oldLabel']:
  category=r['oldLabel']['category'];subtype=r['oldLabel']['subtype'];cohort='legacy-63'
 else:
  assert r['folder']=='鞋子','Unreviewed new test category'
  category='鞋子';subtype='未設定';cohort='new-shoes-38'
 label={'上衣':'Shirt.default','外套':'Shirt.outside','配件':'Other.decoration','鞋子':'Shose'}.get(category)
 if category=='下身':label={'短褲':'Pant.short','長褲':'Pant.default','裙子':'Pant.skirt'}[subtype]
 assert label in labels
 p=Path(r['path']);assert hashlib.sha256(p.read_bytes()).hexdigest()==r['sha256']
 dest=OUT/'external'/label/(r['sha256'][:16]+'__'+p.name);dest.parent.mkdir(parents=True,exist_ok=True);shutil.copy2(p,dest)
 external.append({**r,'category':category,'subtype':subtype,'label':label,'labelIndex':labels.index(label),'cohort':cohort,'url':'/'+str(dest.relative_to(ROOT)).replace('\\','/'),'split':'external'})
# Global, cross-label perceptual graph: all detected similar images share one split.
records=[dict(r) for r in old['records']];ph=[int(x['phash']) for x in fps];assert [r['sha256'] for r in records]==[r['sha256'] for r in fps]
parent=list(range(len(records)))
def find(i):
 while parent[i]!=i:parent[i]=parent[parent[i]];i=parent[i]
 return i
for i in range(len(records)):
 for j in range(i):
  if (ph[i]^ph[j]).bit_count()<=6:parent[find(i)]=find(j)
groups=defaultdict(list)
for i in range(len(records)):groups[find(i)].append(i)
usable=defaultdict(list)
externalHashes={r['sha256'] for r in external};externalPixels={r['pixelHash'] for r in external};externalPh=[int(r['phash']) for r in external]
for indices in groups.values():
 reason=None
 if len({records[i]['label'] for i in indices})>1:reason='cross-label perceptual conflict; review required'
 if any(records[i]['sha256'] in externalHashes or fps[i]['pixelHash'] in externalPixels or any((ph[i]^q).bit_count()<=6 for q in externalPh) for i in indices):reason='external-test exact or detected near-image overlap'
 if reason:
  log.extend({'source':records[i]['path'],'sha256':records[i]['sha256'],'reason':reason} for i in indices);continue
 usable[records[indices[0]]['label']].append(indices)
rng=random.Random(20261202);kept=[]
for label in labels:
 gs=sorted(usable[label],key=lambda g:min(records[i]['sha256'] for i in g));rng.shuffle(gs)
 total=sum(len(g) for g in gs);target=max(8,round(total*.15));testCount=valCount=0
 for g in gs:
  if testCount<target:split='test';testCount+=len(g)
  elif valCount<target:split='validation';valCount+=len(g)
  else:split='train'
  group=min(records[i]['sha256'] for i in g)[:16]
  for i in g:
   r=records[i];p=Path(r['path']);assert hashlib.sha256(p.read_bytes()).hexdigest()==r['sha256']
   dest=OUT/split/label/(r['sha256'][:16]+'__'+p.name);dest.parent.mkdir(parents=True,exist_ok=True);shutil.copy2(p,dest)
   kept.append({**r,'split':split,'group':group,'url':'/'+str(dest.relative_to(ROOT)).replace('\\','/'),'historicalExposure':'Used by v3 train/validation; not an unseen benchmark for v3'})
for key in ['sha256','group']:
 owners=defaultdict(set)
 for r in kept:owners[r[key]].add(r['split'])
 assert all(len(v)==1 for v in owners.values()),'Split leakage: '+key
assert len({r['sha256'] for r in kept})==len(kept)
counts={label:dict(Counter(r['split'] for r in kept if r['label']==label)) for label in labels}
manifest={'version':2,'name':'garment-v4-20261201','seed':20261202,'labels':labels,'baseModel':'/models/garment-v2/model.json','counts':counts,'splitMethod':'fixed class-stratified approx 70/15/15; global pHash <=6 connected components kept together; near-image cross-label conflicts quarantined','limitations':['Unidentified same-product views can remain','Supplemental source holdout has historical exposure to v3; compare new models on this split only','Only new external cohort is 38 shoes; original 63 are a repeatedly used regression set'],'records':kept,'external':external,'quarantine':log,'testPolicy':'Never use test/external images, labels or scores in feature training, checkpoint choice or candidate selection; evaluate selected candidate once'}
OUT.mkdir(parents=True,exist_ok=True)
(OUT/'manifest.json').write_text(json.dumps(manifest,ensure_ascii=False,indent=2),encoding='utf8')
digest=hashlib.sha256((OUT/'manifest.json').read_bytes()).hexdigest()
summary={'manifestSha256':digest,'counts':counts,'splitCounts':dict(Counter(r['split'] for r in kept)),'externalCounts':dict(Counter(r['cohort'] for r in external)),'quarantined':len(log),'originalsUnchanged':True,'externalExactOrNearOverlap':0,'detectedGroupOverlap':0,'testPolicy':manifest['testPolicy'],'limitations':manifest['limitations']}
(OUT/'dataset-summary.json').write_text(json.dumps(summary,ensure_ascii=False,indent=2),encoding='utf8')
print(json.dumps(summary,ensure_ascii=True,indent=2))
