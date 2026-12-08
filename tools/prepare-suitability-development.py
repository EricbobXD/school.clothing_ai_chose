"""Create an explicitly empty independent gate-development intake, not fake data."""
import json
from pathlib import Path
ROOT=Path(__file__).resolve().parents[1];OUT=ROOT/'training/input-suitability-dev-v1'
OUT.mkdir(exist_ok=True);(OUT/'photos').mkdir(exist_ok=True)
manifest={'schemaVersion':1,'purpose':'input-suitability-development','approvedForTraining':False,
 'annotationRules':'docs/annotation-rules-input-suitability-v1.json',
 'note':'No human-labelled independent suitability training data supplied. Existing five-way labels do not establish single/multiple/non-garment labels. Reserved 804 candidates never enter development.',
 'items':[]}
file=OUT/'manifest.json'
if file.exists():raise ValueError('Development intake already exists; refusing overwrite')
file.write_text(json.dumps(manifest,indent=2),encoding='utf-8')
print(json.dumps({'independentSuitabilityTrainingPhotos':0,'trained':False,'websiteChanged':False}))
