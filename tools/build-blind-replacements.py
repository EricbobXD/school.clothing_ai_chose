"""Prepare exactly 37 unused replacement candidates, without model inference."""
import copy,hashlib,html,json,math,re,shutil,unicodedata
from collections import Counter,defaultdict
from pathlib import Path
import numpy as np
from PIL import Image,ImageOps
ROOT=Path(__file__).resolve().parents[1];OLD=ROOT/'training/blind-review-round2-20261207';OUT=ROOT/'training/blind-replacements-20261207'
human=OLD/'human-review-c0ce17c46aac';existing=json.loads((human/'proposed-split.json').read_text(encoding='utf-8'))['items']
decisions=json.loads((human/'original-review.json').read_text(encoding='utf-8-sig'))['decisions']
used_ids={r['id'] for r in decisions};used_hashes={r['sha256'] for r in decisions}
reserves=json.loads((OLD/'reserves.json').read_text(encoding='utf-8'))
normalize=lambda s:re.sub(r'\s+',' ',unicodedata.normalize('NFKC',html.unescape(str(s)))).strip().casefold()
records=[]
def add(r,base,label,conditions):
 assert r['id'] not in used_ids and r['sha256'] not in used_hashes,r['id']
 row=copy.deepcopy(r);src=base/r['relativePath'];name=src.name
 assert hashlib.sha256(src.read_bytes()).hexdigest()==r['sha256']
 row.update(expected=label,conditions=conditions,reviewed=False,humanReviewed=False,split=None,
  sourceGroup='author-'+hashlib.sha256(normalize(r['artist']).encode()).hexdigest()[:16],
  productGroups=['object-'+r['id']],targetCount=0 if label=='NonGarment' else 2 if label=='MultiGarment' else 1,
  targetCountMeaning='lower-bound' if label=='MultiGarment' else 'designated target count; footwear pair counts as one',
  cohort=r.get('cohort','untrained-contributor' if r.get('provider')=='clothing-community' else 'external-public'),
  labelReviewMethod='Assistant visual draft only; independent human confirmation required',relativePath='photos/'+name)
 (OUT/'photos').mkdir(parents=True,exist_ok=True)
 dst=OUT/row['relativePath']
 if dst.exists():assert hashlib.sha256(dst.read_bytes()).hexdigest()==row['sha256']
 else:shutil.copy2(src,dst)
 records.append(row)
for i,label,conditions in [(37,'Top',['flat']),(38,'Top',['hanging']),
 (24,'Bottom',['flat']),(26,'Bottom',['flat']),(28,'Bottom',['flat']),
 (15,'Outer',['flat']),(20,'Outer',['hanging'])]:add(reserves[i],OLD,label,conditions)
for i in [1,2,3,4,5]:add(reserves[i],OLD,'MultiGarment',['multiGarment','complexBackground'])
multi={61001660,70476595,136189184,108126041,149685642}
non={17665271,63014698,144025039,50742891,70751657,159845178,151472903,67420054,31281241,141240214,86021379,84832953,23128708,149529218,149412466,149700647,86010253,31128724,148028910,198017345}
for folder in ['public-blindset-candidates-20261207','blind-gap-candidates-20261207']:
 base=ROOT/'training'/folder
 for r in json.loads((base/'candidates.json').read_text(encoding='utf-8'))['items']:
  if r['pageId'] in multi:add(r,base,'MultiGarment',['hanging','multiGarment','complexBackground'] if r['pageId'] in [61001660,70476595] else ['multiGarment','complexBackground'])
  if r['pageId'] in non:add(r,base,'NonGarment',['nonGarment'])
assert len(records)==37 and len({r['id'] for r in records})==37
assert Counter(r['expected'] for r in records)==Counter(Top=2,Bottom=3,Outer=2,MultiGarment=10,NonGarment=20)
registry=json.loads((ROOT/'docs/verification/blind-reserve-registry.json').read_text(encoding='utf-8'))['items'];registered={r['sha256'] for r in registry}
assert all(r['sha256'] in registered for r in records)
# Same apple cluster photographed at different angles: preserve a visual link
# even though the whole-author block already keeps the photos together.
for r in records:
 if r['id'] in ['commons-149412466','commons-149700647']:r['productGroups'].append('visual-apple-cluster-round3')
u=np.arange(8)[:,None];x=np.arange(32)[None,:];dct=np.cos(math.pi*(2*x+1)*u/64)
def phash(path):
 with Image.open(path) as im:v=dct@np.asarray(ImageOps.exif_transpose(im).convert('L').resize((32,32)))@dct.T
 return int(''.join('1' if b else '0' for b in (v>np.median(v.ravel()[1:])).ravel()),2)
training=json.loads((ROOT/'training/review-20261205/audit.json').read_text(encoding='utf-8'))['records']
supp=json.loads((ROOT/'training/single-product-supplement-20261207/admitted-70-manifest.json').read_text(encoding='utf-8'))['items']
blocked={r['sha256'] for r in training+supp};authors={normalize(r['artist']) for r in supp}
protected=[int(r['phash']) for r in training+supp if r.get('phash')]
excluded=json.loads((human/'excluded.json').read_text(encoding='utf-8'))
excluded_phashes=[(r['id'],phash(OLD/'photos'/Path(r['relativePath']).name)) for r in excluded]
flags=[];exclusion_flags=[]
for r in records:
 assert r['sha256'] not in blocked and normalize(r['artist']) not in authors
 fingerprint=phash(OUT/r['relativePath']);r['phash']=str(fingerprint)
 if min((fingerprint^p).bit_count() for p in protected)<=8:flags.append(r['id'])
 for ident,p in excluded_phashes:
  if (fingerprint^p).bit_count()<=8:exclusion_flags.append({'replacement':r['id'],'previouslyExcluded':ident})
pair_flags=[]
all_rows=existing+records
for i,a in enumerate(all_rows):
 pa=int(a['phash']) if a.get('phash') else phash(human/a['relativePath'])
 for b in all_rows[i+1:]:
  if a['id'] not in {r['id'] for r in records} and b['id'] not in {r['id'] for r in records}:continue
  pb=int(b['phash']) if b.get('phash') else phash(human/b['relativePath'])
  distance=(pa^pb).bit_count()
  if distance<=8:
   group='replacement-near-'+hashlib.sha256('|'.join(sorted([a['id'],b['id']])).encode()).hexdigest()[:12]
   pair_flags.append({'left':a['id'],'right':b['id'],'distance':distance,'group':group})
   for r in records:
    if r['id'] in [a['id'],b['id']]:r['productGroups'].append(group)
assert not flags,flags
assert not exclusion_flags,exclusion_flags
manifest={'schemaVersion':2,'purpose':'replacement-label-review','groupReviewComplete':False,'independentHumanReviewComplete':False,
 'baseReviewedManifestSha256':hashlib.sha256((human/'proposed-split.json').read_bytes()).hexdigest(),
 'note':'37 unused replacement candidates only. Do not infer, seal, or treat as human-approved. Existing 154 records unchanged.',
 'items':records}
file=OUT/'replacement-manifest.json'
if file.exists():raise ValueError('Replacement draft already exists; use a new version')
file.write_text(json.dumps(manifest,ensure_ascii=False,indent=2),encoding='utf-8')
source_groups=defaultdict(list)
for r in all_rows:source_groups[r['sourceGroup']].append(r['id'])
group_report={'sourceBlocks':[{'sourceGroup':g,'ids':ids} for g,ids in source_groups.items() if any(r['id'] in ids for r in records)],
 'visualLinks':[{'ids':['commons-149412466','commons-149700647'],'reason':'Same visible apple cluster; retain as one object group'}],
 'nearPairs':pair_flags,'note':'Apply shared source and near/object links to the entire merged dataset before recalculating splits. No fixed split is assigned to replacements.'}
(OUT/'group-review.json').write_text(json.dumps(group_report,ensure_ascii=False,indent=2),encoding='utf-8')
summary={'replacementCount':37,'counts':dict(Counter(r['expected'] for r in records)),
 'existingReviewed':154,'ifAllAccepted':191,'sourceBlocks':len({r['sourceGroup'] for r in records}),
 'trainingNearFlags':flags,'previousExclusionNearFlags':exclusion_flags,'allReservedFromTraining':True,
 'humanReviewed':False,'modelInferencePerformed':False,'sealed':False,'websiteModel':'v7'}
(OUT/'summary.json').write_text(json.dumps(summary,indent=2),encoding='utf-8');print(json.dumps(summary))
