"""Validate both human review versions and create an unsealed merged dataset."""
import argparse,copy,hashlib,json,shutil
from collections import Counter
from pathlib import Path
ROOT=Path(__file__).resolve().parents[1]
BASE=ROOT/'training/blind-review-round2-20261207/human-review-c0ce17c46aac'
REPL=ROOT/'training/blind-replacements-20261207'
OUT=ROOT/'training/blindset-human-v1-20261207'
CONDITIONS={'flat','hanging','worn','complexBackground','nonGarment','multiGarment'}
LABELS={'Top','Bottom','Outer','Shoes','Accessory','NonGarment','MultiGarment','Exclude'}
sha=lambda b:hashlib.sha256(b).hexdigest()

def validate_review(review,manifest,manifest_bytes,base_bytes):
 if review.get('purpose')!='human-blind-label-review' or review.get('source')!='replacement-manifest.json':raise ValueError('Invalid review source')
 if review.get('sourceManifestSha256')!=sha(manifest_bytes) or review.get('baseReviewedManifestSha256')!=sha(base_bytes):raise ValueError('Review belongs to another dataset version')
 if review.get('independentHumanReviewComplete') is not True:raise ValueError('Human review incomplete')
 original={r['id']:r for r in manifest['items']};decisions=review.get('decisions',[])
 ids=[d.get('id') for d in decisions]
 if len(ids)!=len(original) or len(set(ids))!=len(ids) or set(ids)!=set(original):raise ValueError('Duplicate, missing or unknown reviewed IDs')
 for d in decisions:
  if d.get('humanReviewed') is not True or d.get('sha256')!=original[d['id']]['sha256']:raise ValueError('Unreviewed or changed image: '+d['id'])
  if d.get('expected') not in LABELS or not isinstance(d.get('notes',''),str):raise ValueError('Invalid decision')
  if not isinstance(d.get('conditions'),list) or any(c not in CONDITIONS for c in d['conditions']):raise ValueError('Invalid conditions')
  if not isinstance(d.get('relatedIds',[]),list) or any(not isinstance(x,str) for x in d.get('relatedIds',[])):raise ValueError('Invalid relationship IDs')
 return {d['id']:d for d in decisions}

def main():
 parser=argparse.ArgumentParser();parser.add_argument('review');args=parser.parse_args()
 review_bytes=Path(args.review).read_bytes();review=json.loads(review_bytes.decode('utf-8-sig'))
 manifest_bytes=(REPL/'replacement-manifest.json').read_bytes();manifest=json.loads(manifest_bytes)
 base_bytes=(BASE/'proposed-split.json').read_bytes();base=json.loads(base_bytes)
 decisions=validate_review(review,manifest,manifest_bytes,base_bytes)
 if OUT.exists():raise ValueError('Merged version already exists; refusing overwrite')
 rows=copy.deepcopy(base['items']);origins={r['id']:BASE for r in rows};excluded=[]
 original_exclusions={r['id'] for r in json.loads((BASE/'excluded.json').read_text(encoding='utf-8'))}
 for r in manifest['items']:
  d=decisions[r['id']]
  if d['expected']=='Exclude':excluded.append(d);continue
  assert r['id'] not in original_exclusions
  row=copy.deepcopy(r);label=d['expected']
  row.update(expected=label,reviewed=True,humanReviewed=True,split='holdout',
   conditions=[c for c in d['conditions'] if c not in ['nonGarment','multiGarment']],
   humanReview={'reviewed':True,'decision':label,'notes':d.get('notes',''),'previousLabel':r['expected']})
  if label=='NonGarment':row['targetCount']=0;row['conditions'].append('nonGarment')
  elif label=='MultiGarment':row['targetCount']=2;row['conditions'].append('multiGarment')
  else:row['targetCount']=1
  if not row['conditions']:raise ValueError('Missing reviewed capture conditions: '+row['id'])
  rows.append(row);origins[row['id']]=REPL
 byid={r['id']:r for r in rows}
 assert len(byid)==len(rows) and len({r['sha256'] for r in rows})==len(rows)
 for d in decisions.values():
  for ident in d.get('relatedIds',[]):
   if ident not in byid or d['id'] not in byid:raise ValueError('Relationship refers to excluded/unknown image: '+ident)
   group='human-related-'+'-'.join(sorted([d['id'],ident]))
   for key in [d['id'],ident]:byid[key]['productGroups'].append(group)
 groups=json.loads((REPL/'group-review.json').read_text(encoding='utf-8'))
 for pair in groups['nearPairs']:
  for key in [pair['left'],pair['right']]:
   if key in byid:byid[key]['productGroups'].append(pair['group'])
 training=json.loads((ROOT/'docs/verification/known-exposure-hashes.json').read_text())['sha256']
 supp=json.loads((ROOT/'training/single-product-supplement-20261207/admitted-70-manifest.json').read_text(encoding='utf-8'))['items']
 blocked=set(training)|{r['sha256'] for r in supp}
 if any(r['sha256'] in blocked for r in rows):raise ValueError('Training/regression image leakage')
 targets={k:30 for k in ['Top','Bottom','Outer','Shoes','Accessory']};targets.update(NonGarment=20,MultiGarment=20)
 counts=Counter(r['expected'] for r in rows);deficits={k:max(0,v-counts[k]) for k,v in targets.items()}
 if any(deficits.values()):raise ValueError('Quotas not complete: '+str(deficits))
 # Validate every source file before creating the new immutable version.
 for r in rows:
  if sha((origins[r['id']]/r['relativePath']).read_bytes())!=r['sha256']:raise ValueError('Photo changed: '+r['id'])
 OUT.mkdir();(OUT/'photos').mkdir()
 for r in rows:
  name=r['id']+Path(r['relativePath']).suffix;shutil.copy2(origins[r['id']]/r['relativePath'],OUT/'photos'/name)
  r['relativePath']='photos/'+name;r['split']='holdout';r['productGroups']=sorted(set(r['productGroups']))
 result={'schemaVersion':2,'purpose':'independent-blindset','groupReviewComplete':True,'independentHumanReviewComplete':True,
  'humanReviewEvidence':{'initialReviewSha256':sha((BASE/'original-review.json').read_bytes()),'replacementReviewSha256':sha(review_bytes),'replacementManifestSha256':sha(manifest_bytes),'baseManifestSha256':sha(base_bytes)},
  'sourceReviewMethod':'Human per-image labels plus conservative whole-author, visually linked object and near-image grouping. Legacy author aliases remain unknown.',
  'limitations':['External-public and contributor cohorts must be reported separately; shared CC0 dataset is not cross-dataset validation.',
   'Small source-correlated sample; known-source grouping is not a proof of complete legacy product independence.',
   'No model scores inspected during labelling, grouping or splitting; holdout must not be used for threshold fitting.'],
  'items':rows}
 (OUT/'reviewed-manifest.json').write_text(json.dumps(result,ensure_ascii=False,indent=2),encoding='utf-8')
 (OUT/'replacement-human-review.json').write_bytes(review_bytes)
 (OUT/'initial-human-review.json').write_bytes((BASE/'original-review.json').read_bytes())
 summary={'images':len(rows),'counts':dict(counts),'deficits':deficits,'replacementsAccepted':len(rows)-len(base['items']),'replacementExclusions':excluded,'cohorts':dict(Counter(r['cohort'] for r in rows)),'modelInferencePerformed':False,'sealed':False}
 (OUT/'merge-summary.json').write_text(json.dumps(summary,ensure_ascii=False,indent=2),encoding='utf-8');print(json.dumps(summary))

if __name__=='__main__':main()
