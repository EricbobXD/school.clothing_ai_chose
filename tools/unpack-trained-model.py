"""Validate and unpack the locally exported training artifact without overwriting models."""
import base64,hashlib,json,sys
from pathlib import Path
root=Path(__file__).resolve().parents[1]
source=Path(sys.argv[1]);data=json.loads(source.read_text(encoding='utf8'))
out=root/'public/models/garment-v3'
if out.exists():raise SystemExit('Candidate model already exists; refusing to overwrite')
manifest=json.loads((root/'training/garment-v3-20261201/manifest.json').read_text(encoding='utf8'))
assert data['metadata']['labels']==manifest['labels']
assert data['metadata']['imageSize']==224
assert data['model']['weightsManifest'][0]['paths']==['weights.bin']
assert data['report']['independent63UsedForTraining'] is False
assert data['report']['validationCount']==sum(r['split']=='validation' for r in manifest['records'])
weights=base64.b64decode(data['weightsBase64'],validate=True)
assert len(weights)>1000000
out.mkdir(parents=True)
for name in ['model','metadata']:(out/(name+'.json')).write_text(json.dumps(data[name],ensure_ascii=False,separators=(',',':')),encoding='utf8')
(out/'weights.bin').write_bytes(weights)
report={**data['report'],'sourceArtifact':str(source),'trainingManifestSha256':hashlib.sha256((root/'training/garment-v3-20261201/manifest.json').read_bytes()).hexdigest(),'filesSha256':{n:hashlib.sha256((out/n).read_bytes()).hexdigest() for n in ['model.json','metadata.json','weights.bin']}}
(root/'training/garment-v3-20261201/training-report.json').write_text(json.dumps(report,ensure_ascii=False,indent=2),encoding='utf8')
print(json.dumps({'model':str(out),'bytes':len(weights),'bestEpoch':report['bestEpoch'],'validationCorrect':report['validationCorrect'],'validationCount':report['validationCount']},ensure_ascii=True))
