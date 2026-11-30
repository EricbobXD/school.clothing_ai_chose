import argparse,base64,hashlib,json
from pathlib import Path
p=argparse.ArgumentParser();p.add_argument('artifact');p.add_argument('--verify-only',action='store_true');args=p.parse_args()
root=Path(__file__).resolve().parents[1];run=root/'training/garment-v5-20261201';raw=(run/'manifest.json').read_bytes();manifest=json.loads(raw);data=json.loads(Path(args.artifact).read_text(encoding='utf8'));report=data['report'];metadata=data['metadata']
assert report['manifestHash']==hashlib.sha256(raw).hexdigest()
assert metadata['labels']==manifest['labels'] and metadata['imageSize']==224
assert report['testUsedForSelectionOrCalibration'] is False
for field,split in [('trainCount','train'),('validationCount','validation'),('calibrationCount','calibration')]:assert report[field]==sum(r['split']==split for r in manifest['records'])
assert report['external']['count']==len(manifest['external'])==101
assert report['heldout']['count']==sum(r['split']=='test' for r in manifest['records'])
assert (report['selected']=='two-stage')==(report['hierarchicalValidation']['macroF1']>report['flat']['validationMetrics']['macroF1'])
assert metadata['calibration']==report['calibration']
assert metadata['calibration']['source']=='held-out-calibration-only'
assert all(.2<=metadata['calibration'][key]<=10 for key in ['categoryTemperature','bottomTemperature'])
assert data['model']['weightsManifest'][0]['paths']==['weights.bin']
weights=base64.b64decode(data['weightsBase64'],validate=True);assert len(weights)>1000000
if not args.verify_only:
 out=root/'public/models/garment-v5'
 if out.exists():raise SystemExit('Candidate exists; refusing to overwrite')
 out.mkdir(parents=True)
 for name in ['model','metadata']:(out/(name+'.json')).write_text(json.dumps(data[name],ensure_ascii=False,separators=(',',':')),encoding='utf8')
 (out/'weights.bin').write_bytes(weights)
 (run/'training-report.json').write_text(json.dumps(report,ensure_ascii=False,indent=2),encoding='utf8')
print(json.dumps({'verified':True,'architecture':report['selected'],'train':report['trainCount'],'validation':report['validationCount'],'calibration':report['calibrationCount'],'externalCategoryCorrect':report['external']['categoryCorrect'],'accepted':report['external']['accepted'],'acceptedCorrect':report['external']['acceptedCategoryCorrect'],'modelActivation':'No activation is performed'},ensure_ascii=True))
