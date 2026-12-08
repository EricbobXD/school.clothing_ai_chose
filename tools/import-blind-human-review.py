"""Apply explicit human decisions as data; preserve originals and never seal."""
import argparse,copy,hashlib,json
from pathlib import Path
from collections import Counter

ROOT=Path(__file__).resolve().parents[1]
BASE=ROOT/'training/blind-review-round2-20261207'
LABELS={'Top','Bottom','Outer','Shoes','Accessory','NonGarment','MultiGarment','Exclude'}

def apply_review(manifest,review):
 if review.get('purpose')!='human-blind-label-review' or review.get('source')!='combined-proposed-split.json':raise ValueError('Unknown review source or purpose')
 if review.get('independentHumanReviewComplete') is not True:raise ValueError('Human review is incomplete')
 original={r['id']:r for r in manifest['items']};decisions=review.get('decisions')
 if not isinstance(decisions,list) or len(decisions)!=len(original):raise ValueError('Incomplete review set')
 ids=[r.get('id') for r in decisions]
 if len(set(ids))!=len(ids) or set(ids)!=set(original):raise ValueError('Duplicate, missing or unknown image IDs')
 accepted=[];excluded=[];changes=[]
 for decision in decisions:
  row=copy.deepcopy(original[decision['id']])
  if decision.get('sha256')!=row['sha256']:raise ValueError('Image hash mismatch: '+row['id'])
  if decision.get('humanReviewed') is not True:raise ValueError('Unreviewed image: '+row['id'])
  label=decision.get('expected');notes=decision.get('notes','')
  if label not in LABELS or not isinstance(notes,str):raise ValueError('Invalid decision: '+row['id'])
  if label!=row['expected'] or notes:
   changes.append({'id':row['id'],'sha256':row['sha256'],'previous':row['expected'],'humanDecision':label,'notes':notes})
  row['humanReview']={'reviewed':True,'decision':label,'notes':notes,'previousLabel':row['expected']}
  if label=='Exclude':excluded.append(row);continue
  row['expected']=label;row['reviewed']=True
  row['labelReviewMethod']='User-supplied per-image human review; garment classifier predictions not used'
  # Class semantics were explicitly confirmed by the user in this chat.
  row['conditions']=[c for c in row['conditions'] if c not in ['nonGarment','multiGarment']]
  if label=='MultiGarment':
   row['targetCount']=2;row['targetCountMeaning']='lower-bound: at least two independent garment targets, confirmed class definition'
   row['conditions'].append('multiGarment')
  elif label=='NonGarment':
   row['targetCount']=0;row['targetCountMeaning']='no garment target';row['conditions'].append('nonGarment')
  else:
   row['targetCount']=1;row['targetCountMeaning']='one designated garment target; footwear pair counts as one item'
  if not row['conditions']:raise ValueError('Capture condition requires review: '+row['id'])
  accepted.append(row)
 result=copy.deepcopy(manifest);result['items']=accepted
 result.pop('splitPlan',None)
 result.update(groupReviewComplete=False,independentHumanReviewComplete=True,eligibleForBlindComparison=False,
  note='Human labels applied; retain original split provisionally. Quotas and changed multi-target product groups require recheck. Do not seal or evaluate.',
  humanReviewSemantics='MultiGarment means multiple independent garment targets, explicitly confirmed in chat')
 targets={k:30 for k in ['Top','Bottom','Outer','Shoes','Accessory']};targets.update(NonGarment=20,MultiGarment=20)
 counts=Counter(r['expected'] for r in accepted)
 summary={'input':len(original),'retained':len(accepted),'excluded':len(excluded),'relabelled':sum(c['humanDecision']!='Exclude' and c['humanDecision']!=c['previous'] for c in changes),
  'counts':dict(counts),'deficits':{k:max(0,v-counts[k]) for k,v in targets.items()},'surplus':{k:max(0,counts[k]-v) for k,v in targets.items()},
  'provisionalSplitCounts':{s:dict(Counter(r['expected'] for r in accepted if r['split']==s)) for s in ['calibration','holdout']},
  'independentHumanReviewComplete':True,'groupReviewComplete':False,'eligibleForBlindComparison':False,
  'modelInferencePerformed':False,'limitations':['No NonGarment examples remain; cannot measure non-garment false acceptance or rejection.',
   'Do not automatically reintroduce excluded photos or promote unreviewed replacements.',
   'Human reclassification of single/multiple targets requires product-group recheck before resealing.']}
 return result,excluded,changes,summary

def main():
 parser=argparse.ArgumentParser();parser.add_argument('review');parser.add_argument('--dry-run',action='store_true');args=parser.parse_args()
 raw=Path(args.review).read_bytes();review=json.loads(raw.decode('utf-8-sig'))
 source=(BASE/'combined-proposed-split.json').read_bytes();manifest=json.loads(source)
 result,excluded,changes,summary=apply_review(manifest,review)
 for row in manifest['items']:
  if hashlib.sha256((BASE/row['relativePath']).read_bytes()).hexdigest()!=row['sha256']:raise ValueError('Photo changed: '+row['id'])
 summary.update(reviewSha256=hashlib.sha256(raw).hexdigest(),sourceManifestSha256=hashlib.sha256(source).hexdigest())
 if not args.dry_run:
  out=BASE/('human-review-'+summary['reviewSha256'][:12])
  if out.exists():raise ValueError('Import already exists; refusing overwrite')
  out.mkdir();(out/'original-review.json').write_bytes(raw)
  # Paths are relative to the new version folder; original photos stay intact.
  for row in result['items']:row['relativePath']='../'+row['relativePath']
  # auditDataset confines paths to the dataset folder: use copies instead.
  import shutil
  (out/'photos').mkdir()
  for row in result['items']:
   name=Path(row['relativePath']).name;shutil.copy2(BASE/'photos'/name,out/'photos'/name);row['relativePath']='photos/'+name
  result['humanReviewEvidence']={k:summary[k] for k in ['reviewSha256','sourceManifestSha256']}
  for name,value in [('reviewed-manifest.json',result),('excluded.json',excluded),('changes.json',changes),('summary.json',summary)]:
   (out/name).write_text(json.dumps(value,ensure_ascii=False,indent=2),encoding='utf-8')
  summary['outputDirectory']=str(out)
 print(json.dumps(summary,ensure_ascii=True,indent=2))

if __name__=='__main__':main()
