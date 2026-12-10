"""Validate a full63 partial return against this package. No image/model imports."""
import argparse, hashlib, json
from pathlib import Path
def validate(base,plan,data):
 errors=[];submission=data.get('batchSubmission',{});task=next((x for x in plan['tasks'] if x['id']==submission.get('batchId')),None)
 if not task:return ['unknown-batch']
 if submission.get('baseSha256')!=plan['baseSha256']:errors.append('base-sha-mismatch')
 if data.get('summary')!=base['summary']:errors.append('summary-changed')
 if {k:v for k,v in data.items() if k not in ['items','batchSubmission']}!={k:v for k,v in base.items() if k!='items'}:errors.append('top-level-evidence-changed')
 rows=data.get('items');originals=base['items']
 if not isinstance(rows,list) or len(rows)!=63 or [x.get('id') for x in rows]!=[x['id'] for x in originals]:return errors+['ids-count-or-order-changed']
 updated=submission.get('updatedIds',[])
 if not isinstance(updated,list) or not updated or len(updated)!=len(set(updated)) or not set(updated)<=set(task['ids']):return errors+['updated-ids-out-of-scope']
 allowed={'groupEvidence','confirmedSameProductGroup','pendingChecks','groupReviewComplete','reviewedBy','reviewedAt'}
 for row,old in zip(rows,originals):
  item_id=row['id']
  if item_id not in updated:
   if row!=old:errors.append('outside-scope-change:'+item_id)
   continue
  if {k:v for k,v in row.items() if k not in allowed}!={k:v for k,v in old.items() if k not in allowed}:errors.append('protected-record-changed:'+item_id)
  pending=row.get('pendingChecks');evidence=row.get('groupEvidence')
  if not isinstance(pending,list) or any(not isinstance(x,str) for x in pending):errors.append('invalid-pending:'+item_id)
  if not isinstance(evidence,str) or len(evidence.strip())<12:errors.append('missing-evidence:'+item_id)
  if not row.get('reviewedBy') or not row.get('reviewedAt'):errors.append('missing-reviewer-time:'+item_id)
  if not isinstance(row.get('groupReviewComplete'),bool):errors.append('invalid-complete:'+item_id)
  if row.get('groupReviewComplete') and (pending or not row.get('confirmedSameProductGroup')):errors.append('premature-signoff:'+item_id)
 if submission.get('sourceHoldsUnchanged') is not True or submission.get('formalSplitsWritten') is not False:errors.append('invalid-scope-flags')
 return errors
if __name__=='__main__':
 p=argparse.ArgumentParser();p.add_argument('review',type=Path);a=p.parse_args();root=Path(__file__).parent
 raw=(root/'base-63.json').read_bytes();plan=json.loads((root/'batches.json').read_text('utf-8'))
 assert hashlib.sha256(raw).hexdigest()==plan['baseSha256'],'Package base SHA mismatch'
 errors=validate(json.loads(raw),plan,json.loads(a.review.read_text('utf-8-sig')))
 print(json.dumps({'errors':errors,'validPartialReturn':not errors,'trainingApproved':False,'modelsExecuted':False},ensure_ascii=True));raise SystemExit(bool(errors))
