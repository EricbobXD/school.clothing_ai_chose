"""Prepare one fixed v9 experiment; preserve v8 artifacts and the deployed v7."""
import json,hashlib
from pathlib import Path
ROOT=Path(__file__).resolve().parents[1]
for name in ['prepare-training-v8.py','model-training-v8.js','model-training-v8.html','training-v8-vite.config.js','run-training-v8.mjs','unpack-trained-v8.py','verify-training-v8.js','verify-training-v8.html','verify-training-v8.mjs']:
 text=(ROOT/'tools'/name).read_text(encoding='utf-8').replace('v8','v9').replace('4196','4198').replace('4197','4199')
 if name=='prepare-training-v8.py':
  text=text.replace("training/garment-v7-20261205/manifest.json","training/structure-labels-v3-20261207/manifest-supplement-70.json")
  text=text.replace("'New public photos have incomplete labels and grouping and are excluded',", "'70 reviewed training-only photos added; accessory additions are hats only',")
  text=text.replace("'newPublicCandidatesUsed':False", "'newPublicCandidatesUsed':False,'publicTrainingSupplementUsed':True,'newTrainingPhotoCount':70")
  text=text.replace('preserve v7 product-group splits','preserve existing product-group splits and place all new author groups only in train')
  exec(compile(text,str(ROOT/'tools'/name), 'exec'),{'__file__':str(ROOT/'tools'/name),'__name__':'__main__'})
 else:
  if name=='model-training-v8.js':
   text=text.replace('newPublicCandidatesUsed:false,testUsedForSelection', 'newPublicCandidatesUsed:false,publicTrainingSupplementUsed:true,newTrainingPhotoCount:70,testUsedForSelection')
  (ROOT/'tools'/name.replace('v8','v9')).write_text(text,encoding='utf-8')
