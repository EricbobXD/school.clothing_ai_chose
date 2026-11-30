"""Validate a frozen-split training run and keep the resulting candidate separate."""
import base64,hashlib,json,sys
from pathlib import Path
root=Path(__file__).resolve().parents[1];run=root/'training/garment-v4-20261201'
data=json.loads(Path(sys.argv[1]).read_text(encoding='utf8'));raw=(run/'manifest.json').read_bytes();manifest=json.loads(raw)
assert data['metadata']['labels']==manifest['labels']
assert data['metadata']['preprocessing'] in ['tm-center-crop','contain-white']
assert data['report']['manifestHash']==hashlib.sha256(raw).hexdigest()
assert data['report']['testUsedForTrainingOrSelection'] is False
assert data['report']['external']['count']==len(manifest['external'])==101
assert data['report']['heldout']['count']==sum(r['split']=='test' for r in manifest['records'])
candidates=data['report']['candidateReports'];expected=sorted(candidates,key=lambda c:(-c['validationMetrics']['macroF1'],c['bestLoss']))[0]
assert expected['config']['name']==data['report']['selected']
assert data['metadata']['preprocessing']==expected['config']['preprocessing']
out=root/'public/models/garment-v4'
if out.exists():raise SystemExit('Candidate exists; refusing to overwrite')
weights=base64.b64decode(data['weightsBase64'],validate=True);assert len(weights)>1000000
assert data['model']['weightsManifest'][0]['paths']==['weights.bin']
out.mkdir(parents=True)
for name in ['model','metadata']:(out/(name+'.json')).write_text(json.dumps(data[name],ensure_ascii=False,separators=(',',':')),encoding='utf8')
(out/'weights.bin').write_bytes(weights)
report={**data['report'],'modelFilesSha256':{n:hashlib.sha256((out/n).read_bytes()).hexdigest() for n in ['model.json','metadata.json','weights.bin']}}
(run/'training-report.json').write_text(json.dumps(report,ensure_ascii=False,indent=2),encoding='utf8')
summary={k:v for k,v in report.items() if k not in ['external','previousExternal','heldout','candidateReports']}
for key in ['external','previousExternal','heldout']:summary[key]={k:v for k,v in report[key].items() if k!='results'}
summary['candidateReports']=[{k:v for k,v in c.items() if k not in ['epochs','validationResults']} for c in candidates]
summary['datasetSummary']=json.loads((run/'dataset-summary.json').read_text(encoding='utf8'))
(root/'docs/model-v4-training-report.json').write_text(json.dumps(summary,ensure_ascii=False,indent=2),encoding='utf8')
print(json.dumps({'selected':report['selected'],'preprocessing':data['metadata']['preprocessing'],'holdoutCorrect':report['heldout']['correct'],'holdoutCount':report['heldout']['count'],'externalCategoryCorrect':report['external']['categoryCorrect'],'previousCategoryCorrect':report['previousExternal']['categoryCorrect'],'externalCount':101,'newShoes':report['external']['cohorts']['new-shoes-38']['correct']},ensure_ascii=True))
