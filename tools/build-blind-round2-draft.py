"""Assemble visually reviewed draft cohorts; preserve holdout until seal."""
import json,hashlib,html,re,unicodedata,shutil,math
from collections import Counter,defaultdict
from pathlib import Path
import numpy as np
from PIL import Image,ImageOps
ROOT=Path(__file__).resolve().parents[1];OUT=ROOT/'training/blind-review-round2-20261207'
old=json.loads((OUT/'reviewed-draft.json').read_text(encoding='utf-8'))['items']
rows=[{**r,'cohort':'external-public'} for r in old if r['licenseReviewStatus']!='original-source-check-pending']
gap=ROOT/'training/blind-gap-candidates-20261207';author=ROOT/'training/blind-author-candidates-20261207'
gaprows=json.loads((gap/'candidates.json').read_text(encoding='utf-8'))['items']
authorrows=json.loads((author/'candidates.json').read_text(encoding='utf-8'))['items']
normalize=lambda s:re.sub(r'\s+',' ',unicodedata.normalize('NFKC',html.unescape(str(s)))).casefold().strip()
additions=[]
def add(r,label,base,cohort,conditions):
 row={**r,'expected':label,'reviewed':True,'conditions':conditions,'targetCount':1,
  'sourceGroup':'author-'+hashlib.sha256(normalize(r['artist']).encode()).hexdigest()[:16],
  'productGroups':['object-'+r['id']],'split':'holdout','cohort':cohort,
  'licenseReviewStatus':'pinned-repository-CC0' if cohort=='untrained-contributor' else 'first-party-Commons-file-metadata',
  'labelReviewMethod':'assistant visual structure review; original dataset labels not inherited'}
 src=base/r['relativePath'];dst=OUT/'photos'/src.name
 assert hashlib.sha256(src.read_bytes()).hexdigest()==r['sha256']
 if not dst.exists():shutil.copy2(src,dst)
 row['relativePath']='photos/'+src.name;rows.append(row);additions.append({'id':r['id'],'expected':label,'cohort':cohort,'sha256':r['sha256']})
choices={'Top':[77220181,88256796,203502638,146246564,38289086,88276079,117454726],
 'Bottom':[23355730,75066929,118273636,82484337,75055031,26254570,203742568],
 'Outer':[58796934,86534718,80506678,137906187,5311360,2384877,3584306,20129237,121928726,108345892,3235608,24635943],
 'Accessory':[29008810,88732233,43932688,203746551]}
for label,ids in choices.items():
 for ident in ids:
  matches=[r for r in gaprows if r['pageId']==ident];assert len(matches)==1,ident
  add(matches[0],label,gap,'external-public',['worn'] if ident in [117454726,121928726,24635943] else ['hanging'] if ident in [146246564,203502638,5311360,58796934] else ['flat'])
# Bucket-relative indices are frozen to IDs below; rows append in collection order.
selections={('Longsleeve','Top'):[0,2,3,4,6,8,10,11,13,14,15,16,17,19,20,21,22,23,24,25,26],
 ('Longsleeve','Outer'):[1,5,9,12,18],
 ('Outwear','Outer'):[0,1,2,3,4,5,6,9,10,11,12,13,14,15,16,17,18,20],
 ('Pants','Bottom'):[0,1,2,3,4,5,6,7,8,9,10,11,12,13,14,15,16,18,19,20,21,22,23,24,25,26,27,28],
 ('Shoes','Shoes'):[0,1,2,3,5,6,7,8,9,10,11,12,13,14,16],
 ('Shoes','Bottom'):[4],('Hat','Accessory'):list(range(16)),('T-Shirt','Top'):[0,1,2,3,4]}
for (bucket,label),indices in selections.items():
 candidates=[r for r in authorrows if r['datasetLabel']==bucket]
 for index in indices:
  assert index<len(candidates),(bucket,index)
  add(candidates[index],label,author,'untrained-contributor',['hanging'] if bucket=='Longsleeve' and index in [0,1,20,26] else ['flat'])
# Select to predeclared quotas without looking at scores. Prioritize external
# source photos, then deterministic contributor order; keep extras as reserves.
targets={k:30 for k in ['Top','Bottom','Outer','Shoes','Accessory']};targets.update(NonGarment=20,MultiGarment=20)
selected=[];reserves=[];counts=Counter();seen=set()
for r in rows:
 assert r['id'] not in seen,r['id'];seen.add(r['id'])
 if counts[r['expected']]<targets[r['expected']]:selected.append(r);counts[r['expected']]+=1
 else:reserves.append(r)
training=json.loads((ROOT/'training/single-product-supplement-20261207/admitted-70-manifest.json').read_text(encoding='utf-8'))['items']
blocked_authors={normalize(r['artist']) for r in training}
known=set(json.loads((ROOT/'docs/verification/known-exposure-hashes.json').read_text())['sha256'])|{r['sha256'] for r in training}
assert not any(r['sha256'] in known or normalize(r['artist']) in blocked_authors for r in selected)
u=np.arange(8)[:,None];x=np.arange(32)[None,:];dct=np.cos(math.pi*(2*x+1)*u/64)
def phash(r):
 with Image.open(OUT/r['relativePath']) as im:values=dct@np.asarray(ImageOps.exif_transpose(im).convert('L').resize((32,32)))@dct.T
 return int(''.join('1' if b else '0' for b in (values>np.median(values.ravel()[1:])).ravel()),2)
legacy=json.loads((ROOT/'training/review-20261205/audit.json').read_text(encoding='utf-8'))['records']
protected=[int(r['phash']) for r in legacy if 'phash' in r]+[int(r['phash']) for r in training]
flags=[]
for r in selected:
 r['phash']=str(phash(r))
 distances=[(int(r['phash'])^p).bit_count() for p in protected]
 if min(distances)<=8:flags.append({'id':r['id'],'nearestTrainingDistance':min(distances)})
for i,a in enumerate(selected):
 for b in selected[i+1:]:
  distance=(int(a['phash'])^int(b['phash'])).bit_count()
  if distance<=8:
   key='conservative-near-pair-'+hashlib.sha256('|'.join(sorted([a['id'],b['id']])).encode()).hexdigest()[:12]
   a['productGroups'].append(key);b['productGroups'].append(key)
manifest={'schemaVersion':2,'purpose':'independent-blindset','groupReviewComplete':False,'independentHumanReviewComplete':False,'items':selected,
 'note':'Draft; no scores inspected. Source/author grouping is conservative; legacy authors unknown. Contributor cohort shares the CC0 dataset with training, so report separately from external sources.',
 'sourceManifests':[str(gap/'candidates.json'),str(author/'candidates.json')],'trainingNearMatchFlags':flags}
(OUT/'combined-draft.json').write_text(json.dumps(manifest,ensure_ascii=False,indent=2),encoding='utf-8')
(OUT/'addition-decisions.json').write_text(json.dumps(additions,indent=2),encoding='utf-8')
(OUT/'reserves.json').write_text(json.dumps(reserves,ensure_ascii=False,indent=2),encoding='utf-8')
status={'selected':len(selected),'counts':dict(counts),'deficits':{k:max(0,v-counts[k]) for k,v in targets.items()},'reserves':len(reserves),'cohorts':dict(Counter(r['cohort'] for r in selected)),'trainingNearMatchFlags':flags,'eligibleForBlindComparison':False}
(OUT/'combined-status.json').write_text(json.dumps(status,indent=2),encoding='utf-8');print(json.dumps(status))
