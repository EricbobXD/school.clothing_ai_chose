"""Materialize reviewed structure labels separately; never mutate old folds/images."""
import copy
import hashlib
import json
from collections import Counter,defaultdict
from pathlib import Path

ROOT=Path(__file__).resolve().parents[1]
OUT=ROOT/'training/structure-labels-v3-20261207'
source=ROOT/'training/garment-v8-20261207/manifest.json'
raw=source.read_bytes();original=json.loads(raw)
review=json.loads((ROOT/'training/top-confusion-review-20261207/label-review-proposals.json').read_text(encoding='utf-8'))
assert hashlib.sha256(raw).hexdigest()==review['protection']['trainingManifestSha256']
if OUT.exists():raise SystemExit('Version exists; refusing overwrite')
by_hash={row['sha256']:row for row in original['records']}
kept_henley='fa05cc2a048e12ea'
decisions=[];quarantine={};corrections={}
for proposal in review['decisions']:
    row=by_hash[proposal['sha256']]
    assert row['split']==proposal['split'] and row['label']==proposal['originalLabel']
    if row['sha256'].startswith(kept_henley):
        decisions.append({**proposal,'resolution':'retain-Top','newLabel':'Top',
            'evidence':'Full-resolution review: Henley placket ends at upper chest; not full-front opening. Cuff buttons are not an Outer criterion.'})
    elif proposal['action']=='label-correction-proposal':
        corrections[row['sha256']]='Outer'
        decisions.append({**proposal,'resolution':'correct-in-new-version','newLabel':'Outer',
            'evidence':'Reviewed visible full-opening knit/cardigan or full-zip knit outer structure under annotation-rules-v2.'})
    else:
        quarantine[row['sha256']]=proposal
        decisions.append({**proposal,'resolution':'hold-for-target-review','newLabel':None})
assert len(corrections)==17 and len(quarantine)==11
records=[];pending=[]
for previous in original['records']:
    row=copy.deepcopy(previous)
    if row['sha256'] in quarantine:
        pending.append({**row,'reviewReason':quarantine[row['sha256']]['reason'],
            'originalPartition':row['split'],'eligibleForTraining':False})
        continue
    if row['sha256'] in corrections:
        row['previousLabel']=row['label'];row['label']='Outer';row['labelIndex']=original['labels'].index('Outer')
        row['annotationVersion']='structure-v3-20261207';row['annotationEvidence']='assistant full-resolution structure review; annotation-rules-v2'
    records.append(row)
owners=defaultdict(set)
for row in records:owners[row['group']].add(row['split'])
assert all(len(s)==1 for s in owners.values())
assert not {r['sha256'] for r in records}&{r['sha256'] for r in original['external']}
manifest={**original,'name':'structure-labels-v3-20261207','purpose':'structure-corrected-data-version',
    'records':records,'reviewQuarantine':pending,'annotationVersion':'structure-v3-20261207',
    'sourceManifestSha256':hashlib.sha256(raw).hexdigest(),'externalLabelsChanged':False,
    'publicBlindCandidatesIncluded':False,'approvedForTraining':False,
    'readinessNote':'Top-focused structure review applied; remaining target-review items and other-category review/source provenance are not certified. Not a new model or a new blind benchmark.',
    'counts':{label:dict(Counter(r['split'] for r in records if r['label']==label)) for label in original['labels']}}
OUT.mkdir()
(OUT/'manifest.json').write_text(json.dumps(manifest,ensure_ascii=False,indent=2),encoding='utf-8')
(OUT/'decisions.json').write_text(json.dumps({'changes':decisions,'originalsModified':False},ensure_ascii=False,indent=2),encoding='utf-8')
summary={'activeRecords':len(records),'partitionCounts':dict(Counter(r['split'] for r in records)),
    'correctedLabels':len(corrections),'correctedByPartition':dict(Counter(by_hash[h]['split'] for h in corrections)),
    'retainedHenley':1,'pendingTargetReview':len(pending),'oldManifestPreserved':hashlib.sha256(source.read_bytes()).hexdigest()==hashlib.sha256(raw).hexdigest(),
    'approvedForTraining':False,'newModelTrained':False}
(OUT/'summary.json').write_text(json.dumps(summary,indent=2),encoding='utf-8')
print(json.dumps(summary))
