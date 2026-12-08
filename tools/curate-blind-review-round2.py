"""Record visual decisions and conservative groups; no inference/evaluation."""
import json,hashlib,html,re,unicodedata,shutil
from collections import Counter,defaultdict
from pathlib import Path
ROOT=Path(__file__).resolve().parents[1];BASE=ROOT/'training/public-blindset-candidates-20261207';OUT=ROOT/'training/blind-review-round2-20261207'
raw=(BASE/'candidates.json').read_bytes();items=json.loads(raw)['items'];byid={r['id']:r for r in items}
screen={r['id']:r for r in json.loads((BASE/'screening.json').read_text(encoding='utf-8'))['decisions']}
# Explicit image review replaces search buckets and earlier plausible screening.
exclude={61576025,149291247,198017348,136612043,83012316,29738803,65719881,53693361,53800477,75057469,70039313,87019113,86758688,29476288,65142920,166735195,148395803,87979802,64036669,32729052}
exclude_ids={'ov-61c373e2','ov-be12573d'}
non=[99399002,61799257,47597470,61778248,184735752,99427195,148796159,9057627,68511267,91650229,201860533,95761796,148028698,116819540,113794896,4863811,202118637,204321818,156239452,16332929]
multi=[50319023,50318998,50319010,50319018,50319022,50318999,50319024,50318989,50319015,50319012,22024871,194795343,180456429,180399833,9891101,138406133,56077474,76242083,69146484,38734835]
manual={str(i):('NonGarment',['nonGarment','complexBackground'],0) for i in non}
manual.update({str(i):('MultiGarment',['multiGarment','complexBackground'],2) for i in multi})
for i in [136612043,148395803,87979802,64036669,70039313,87019113]:manual[str(i)]=('MultiGarment',['multiGarment','complexBackground'],2)
worn={'commons-48187369','commons-187225418','commons-202224190','ov-4730d1c3','ov-9b857c78','ov-adbaef8b','ov-fa4ae6e7','ov-8ce44773','ov-e4d628ec','ov-5f398d15','ov-46e9e095'}
hanging={'commons-104519015','ov-bcba2d9e','ov-20ebd9f3','ov-71d65d2f'}
decisions=[];accepted=[]
normalize=lambda s:re.sub(r'\s+',' ',unicodedata.normalize('NFKC',html.unescape(str(s)))).casefold().strip()
training=json.loads((ROOT/'training/single-product-supplement-20261207/admitted-70-manifest.json').read_text(encoding='utf-8'))['items']
blocked={normalize(r['artist']) for r in training}
near=json.loads((BASE/'similarity-review.json').read_text(encoding='utf-8'))
old_near={r['candidate'] for r in near['existingMatches']}
for r in items:
 label=screen[r['id']]['proposedExpected'];reason=None;conditions=None;count=1
 if str(r['pageId']) in manual:label,conditions,count=manual[str(r['pageId'])]
 elif label not in ['Top','Bottom','Outer','Shoes','Accessory']:continue
 elif r['pageId'] in exclude or r['id'] in exclude_ids:
  reason='Partial garment, multiple targets, or insufficiently clear main target; not a single-item test'
 if r['id'] in old_near:reason='Known near/exact image in legacy training or regression'
 if normalize(r['artist']) in blocked:reason='Known training-supplement author overlap'
 if reason:decisions.append({'id':r['id'],'decision':'exclude','reason':reason});continue
 if not conditions:conditions=['worn' if r['id'] in worn else 'hanging' if r['id'] in hanging else 'flat']
 if r['id'].startswith('ov-'):license_status='original-source-check-pending'
 else:license_status='first-party-Commons-file-metadata'
 author=normalize(r['artist'])
 if not author:decisions.append({'id':r['id'],'decision':'pending','reason':'Missing author/group provenance'});continue
 row={**r,'expected':label,'conditions':conditions,'targetCount':count,'targetCountMeaning':'lower-bound' if label=='MultiGarment' else 'exact-target-count; a footwear pair counts as one item',
  'reviewed':True,'labelReviewMethod':'assistant visual annotation; garment classifier predictions not used',
  'sourceGroup':'author-'+hashlib.sha256(author.encode()).hexdigest()[:16],
  'productGroups':['object-'+r['id']],'split':'holdout','licenseReviewStatus':license_status,
  'relativePath':'photos/'+Path(r['relativePath']).name}
 accepted.append(row);decisions.append({'id':r['id'],'decision':'label-reviewed','expected':label,'conditions':conditions})
# Broad author blocks already prevent known same-shoot images crossing partitions.
# Additional visual links preserve the object relationship independent of author aliases.
links=[['commons-61778248','commons-61799257'],['commons-83066978','commons-84426814'],['commons-50319018','commons-50319015'],['commons-180456429','commons-180399833'],['commons-43932695','commons-38076991']]
for i,ids in enumerate(links):
 for r in accepted:
  if r['id'] in ids:r['productGroups'].append('visual-object-set-'+str(i))
for pair in near['candidatePairs']:
 for r in accepted:
  if r['id'] in [pair['left'],pair['right']]:r['productGroups'].append('near-pair-'+hashlib.sha256('|'.join(sorted([pair['left'],pair['right']])).encode()).hexdigest()[:12])
photo_dir=OUT/'photos';photo_dir.mkdir(exist_ok=True)
for r in accepted:
 src=BASE/'photos'/Path(r['relativePath']).name;dst=OUT/r['relativePath']
 assert hashlib.sha256(src.read_bytes()).hexdigest()==r['sha256']
 if not dst.exists():shutil.copy2(src,dst)
manifest={'schemaVersion':2,'purpose':'independent-blindset','groupReviewComplete':False,'eligibleForBlindComparison':False,
 'note':'Draft labels and conservative source/object groups; quotas and original-source licenses still need review. No model scores inspected. Do not seal or evaluate yet.',
 'protectedCandidateManifestSha256':hashlib.sha256(raw).hexdigest(),'items':accepted}
(OUT/'reviewed-draft.json').write_text(json.dumps(manifest,ensure_ascii=False,indent=2),encoding='utf-8')
counts=Counter(r['expected'] for r in accepted);targets={k:30 for k in ['Top','Bottom','Outer','Shoes','Accessory']};targets.update(NonGarment=20,MultiGarment=20)
status={'labelReviewed':len(accepted),'counts':dict(counts),'quotaDeficits':{k:max(0,v-counts[k]) for k,v in targets.items()},'sourceGroups':len({r['sourceGroup'] for r in accepted}),'pendingOriginalLicenseChecks':sum(r['licenseReviewStatus']=='original-source-check-pending' for r in accepted),'eligibleForBlindComparison':False,'protectedPoolUnchanged':hashlib.sha256((BASE/'candidates.json').read_bytes()).hexdigest()==manifest['protectedCandidateManifestSha256']}
(OUT/'review-decisions.json').write_text(json.dumps(decisions,ensure_ascii=False,indent=2),encoding='utf-8')
(OUT/'status.json').write_text(json.dumps(status,ensure_ascii=False,indent=2),encoding='utf-8');print(json.dumps(status))
