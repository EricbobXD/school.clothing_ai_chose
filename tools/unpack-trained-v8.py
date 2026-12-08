"""Validate and unpack the candidate locally, preserving the deployed v7."""
import base64
import hashlib
import json
import math
from pathlib import Path

ROOT=Path(__file__).resolve().parents[1]
RUN=ROOT/'training/garment-v8-20261207'
manifest_bytes=(RUN/'manifest.json').read_bytes()
m=json.loads(manifest_bytes)
a=json.loads((RUN/'trained-artifact.json').read_text(encoding='utf-8'))
r=a['report']
assert a['metadata']['labels']==m['labels']
assert a['metadata']['preprocessing']=='tm-center-crop'
assert a['metadata']['deploymentApproved'] is False
assert r['manifestHash']==hashlib.sha256(manifest_bytes).hexdigest()
assert r['newPublicCandidatesUsed'] is False and r['testUsedForSelection'] is False
assert r['training']['config']==m['config']
assert r['training']['validationMetrics']['count']==sum(x['split']=='validation' for x in m['records'])
assert r['candidateRegression']['count']==r['baselineRegression']['count']==len(m['external'])
assert a['model']['weightsManifest'][0]['paths']==['weights.bin']
weights=base64.b64decode(a['weightsBase64'],validate=True)
specs=a['model']['weightsManifest'][0]['weights']
expected_bytes=sum(math.prod(w['shape'])*{'float32':4,'int32':4,'bool':1}[w['dtype']] for w in specs)
assert len(weights)==expected_bytes, (len(weights),expected_bytes)
out=RUN/'model'
if out.exists():
    raise SystemExit('Candidate model already unpacked; refusing overwrite')
out.mkdir()
for name in ['model','metadata']:
    (out/(name+'.json')).write_text(json.dumps(a[name],ensure_ascii=False,separators=(',',':')),encoding='utf-8')
(out/'weights.bin').write_bytes(weights)
def confusion(rows):
    return {'labels':m['labels'],'rowsExpectedColumnsPredicted':[
        [sum(row['expected']==left and row['predicted']==right for row in rows) for right in m['labels']] for left in m['labels']]}
r['training']['validationMetrics']['confusionMatrix']=confusion(r['training']['validationResults'])
for key in ['baselineValidation','candidateRegression','baselineRegression']:
    r[key]['confusionMatrix']=confusion(r[key]['results'])
r['filesSha256']={name:hashlib.sha256((out/name).read_bytes()).hexdigest() for name in ['model.json','metadata.json','weights.bin']}
(RUN/'training-report.json').write_text(json.dumps(r,ensure_ascii=False,indent=2),encoding='utf-8')
candidate=r['candidateRegression'];baseline=r['baselineRegression']
summary={'candidate':'garment-v8-20261207','deploymentApproved':False,
    'validation':{'v7':r['baselineValidation']['accuracy'],'v8':r['training']['validationMetrics']['accuracy']},
    'validationMacroF1':{'v7':r['baselineValidation']['macroF1'],'v8':r['training']['validationMetrics']['macroF1']},
    'reusedRegression':{'count':candidate['count'],'v7Correct':baseline['correct'],'v8Correct':candidate['correct']},
    'candidateDirectory':str(out),'newBlindResultsAvailable':False}
(RUN/'summary.json').write_text(json.dumps(summary,ensure_ascii=False,indent=2),encoding='utf-8')
print(json.dumps(summary,ensure_ascii=True))
