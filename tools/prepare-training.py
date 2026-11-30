"""Create an auditable non-destructive training copy from the reviewed inventory."""
import hashlib,json,math,random,shutil
from pathlib import Path
from collections import Counter,defaultdict
import numpy as np
from PIL import Image,ImageOps

ROOT=Path(__file__).resolve().parents[1]
audit=ROOT/'.tmp/training-audit'
out=ROOT/'training/garment-v3-20261201'
if out.exists():raise SystemExit('Output already exists; refusing to overwrite a previous training dataset')
inventory=json.loads((audit/'inventory.json').read_text(encoding='utf8'))['items']
issues=json.loads((audit/'issues.json').read_text(encoding='utf8'))
labels=['Pant.short','Pant.default','Pant.skirt','Shose','Shirt.outside','Shirt.default','Other.decoration']
mapping=dict(zip(['短褲','褲子','裙子','鞋子','外套','上衣','服飾配件'],labels))
excluded={x['sha256']:x for x in issues if x['category']!='短褲'}
seen={};records=[];log=[];hashes=[]
test=json.loads((ROOT/'.tmp/wardrobe-review/after.json').read_text(encoding='utf8'))['items']
import base64
testhashes={hashlib.sha256(base64.b64decode(x['image']['data'])).hexdigest() for x in test}
# DCT perceptual hashes group close visual variants for splitting, never delete them.
u=np.arange(8)[:,None];x=np.arange(32)[None,:];dct=np.cos(math.pi*(2*x+1)*u/64)
for row in inventory:
 p=Path(row['path']);digest=hashlib.sha256(p.read_bytes()).hexdigest()
 if digest!=row['sha256']:raise ValueError('Source changed since review: '+str(p))
 decision='keep';reason='reviewed folder label'
 if digest in testhashes:decision='quarantine';reason='exact independent-test overlap'
 elif digest in excluded:decision='quarantine';reason=excluded[digest]['reason']
 elif digest in seen:decision='duplicate';reason='byte-identical to '+seen[digest]
 seen.setdefault(digest,str(p))
 entry={**row,'decision':decision,'reason':reason};log.append(entry)
 if decision=='duplicate':continue
 label=mapping[row['category']];dest=out/('clean' if decision=='keep' else 'quarantine')/label/(digest[:16]+'__'+p.name)
 dest.parent.mkdir(parents=True,exist_ok=True);shutil.copy2(p,dest)
 entry['copy']=str(dest.relative_to(ROOT)).replace('\\','/')
 if decision!='keep':continue
 im=ImageOps.exif_transpose(Image.open(p)).convert('L').resize((32,32));coeff=dct@np.asarray(im)@dct.T
 bits=(coeff>np.median(coeff.ravel()[1:])).ravel();ph=int(''.join('1' if b else '0' for b in bits),2)
 records.append({**entry,'label':label,'labelIndex':labels.index(label),'url':'/'+entry['copy']});hashes.append(ph)
parent=list(range(len(records)))
def find(i):
 while parent[i]!=i:parent[i]=parent[parent[i]];i=parent[i]
 return i
for i,a in enumerate(records):
 for j in range(i):
  if a['label']==records[j]['label'] and (hashes[i]^hashes[j]).bit_count()<=6:parent[find(i)]=find(j)
groups=defaultdict(list)
for i,r in enumerate(records):groups[(r['label'],find(i))].append(i)
rng=random.Random(20261201)
for label in labels:
 gs=[v for (c,g),v in groups.items() if c==label];rng.shuffle(gs);target=round(sum(len(g) for g in gs)*.2);count=0
 for g in gs:
  split='validation' if count<target else 'train'
  if split=='validation':count+=len(g)
  for i in g:records[i]['split']=split;records[i]['group']=records[min(g)]['sha256'][:16]
summary={label:dict(Counter(r['split'] for r in records if r['label']==label)) for label in labels}
cleaningSummary={'originalFiles':len(log),'exactDuplicateExtras':len(log)-len({x['sha256'] for x in log}),'quarantineUnique':len({x['sha256'] for x in log if x['decision']=='quarantine'}),'clean':len(records)}
for field in ['sha256','group']:
 trainValues={r[field] for r in records if r['split']=='train'}
 assert not any(r[field] in trainValues for r in records if r['split']=='validation'), 'Split leakage: '+field
assert len({r['sha256'] for r in records})==len(records)
manifest={'version':1,'seed':20261201,'labels':labels,'baseModel':'/models/garment-v2/model.json','preprocessing':'TM center crop 224; pixels /127 -1','splitMethod':'class-stratified SHA256 dedup + within-class pHash distance <=6 connected groups; same-product variants may remain undetected','counts':summary,'auditCounts':dict(Counter(x['decision'] for x in log)),'cleaningSummary':cleaningSummary,'records':records}
out.mkdir(parents=True,exist_ok=True)
(out/'manifest.json').write_text(json.dumps(manifest,ensure_ascii=False,indent=2),encoding='utf8')
(out/'cleaning-log.json').write_text(json.dumps(log,ensure_ascii=False,indent=2),encoding='utf8')
print(json.dumps({'counts':summary,'audit':manifest['auditCounts'],'output':str(out)},ensure_ascii=True,indent=2))
