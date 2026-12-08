"""Versioned visual findings; leave all original labels, folds and models intact."""
import json
import hashlib
import html
import os
from pathlib import Path
from collections import Counter

ROOT=Path(__file__).resolve().parents[1]
OUT=ROOT/'training/top-confusion-review-20261207'
spec={
 'train':{'count':174,'product':[8,9,10,13,18,22,24,25,29,42,43,45,46,49,51,53,54,62,68,72,75,83,88,89,91,97,112,118,119,125,127,128,133,134,139,156,157,159,160,171,173],
          'multi':[4,5,27,35],'scene':[21],'detail':[144]},
 'validation':{'count':37,'product':[1,15,17,23,24,28],'multi':[27],'scene':[],'detail':[]},
 'calibration':{'count':37,'product':[2,7,11,13,20,21,22,26],'multi':[8],'scene':[36],'detail':[]},
 'regression':{'count':22,'product':list(range(1,23)),'multi':[],'scene':[],'detail':[]},
}
annotations=[];files={}
for split,definition in spec.items():
    rows=json.loads((OUT/f'{split}-top-cases.json').read_text(encoding='utf-8'))
    assert len(rows)==definition['count']
    seen=[index for kind in ['product','multi','scene','detail'] for index in definition[kind]]
    assert len(seen)==len(set(seen)) and all(1<=index<=len(rows) for index in seen)
    files[split]=rows
    for index,row in enumerate(rows,1):
        kind=next((kind for kind in ['product','multi','scene','detail'] if index in definition[kind]),'worn')
        annotations.append({'split':split,'index':index,'sha256':row['sha256'],'name':row['name'],
            'captureComposition':kind,'method':'assistant visual review of contact sheets',
            'originalSourceUrl':None,'author':None,'sourceIdentityVerified':False,
            'note':'Filename cohort is not a verified original source. Composition does not infer fit, thickness or gender.'})

decisions=[]
def decision(split,indices,action,proposed,reason):
    for index in indices:
        row=files[split][index-1]
        decisions.append({'split':split,'index':index,'sha256':row['sha256'],'name':row['name'],
            'originalLabel':'Top','action':action,'proposedLabel':proposed,'reason':reason,
            'reviewStatus':'assistant-visual-review','appliedToOriginal':False})
decision('train',[53,62,106,129,130,131,134,137,173],'label-correction-proposal','Outer',
         'Visible full-front-opening knit; annotation-rules-v2 assigns full-opening knit cardigans to Outer. Check item identity/structure in final annotation review.')
decision('validation',[4,8,15,16,17,21,26],'label-correction-proposal','Outer',
         'Front-opening knit or zip outer layer appears inconsistent with Top; verify structure before next versioned labels. Historical metrics must not be silently rewritten.')
decision('calibration',[12,21],'label-correction-proposal','Outer',
         'Full-opening knit cardigan/zip knit appears inconsistent with annotation-rules-v2; final structural review required.')
decision('train',[21],'quarantine-proposal',None,'Clothesline scene with many different targets and no single Top target.')
decision('calibration',[36],'quarantine-proposal',None,'Market clothing scene; no unambiguous single target.')
decision('train',[4,5,27,35],'target-review',None,'Multiple product variants in one image; separate same-item grouping from single-target eligibility; do not infer a different major category.')
decision('validation',[27],'target-review',None,'Multiple top variants in one product image.')
decision('calibration',[3,8,32,34],'target-review',None,'Layered or multiple garments; identify primary target before admission, retain worn photos with an otherwise clear target.')

protection={
    'trainingManifestSha256':hashlib.sha256((ROOT/'training/garment-v8-20261207/manifest.json').read_bytes()).hexdigest(),
    'originalsModified':False,'newPublicCandidatesUsedForTraining':False,
    'publicCandidatePolicy':'All 528 current public candidates remain outside training; reserve holdout groups before any evaluation; no holdout-to-training feedback.',
    'metricsPolicy':'These are label proposals after error inspection, not revised benchmark scores. A future label version must reevaluate both baseline and candidate with the same revised truth.',
}
(OUT/'capture-review.json').write_text(json.dumps({'protection':protection,'annotations':annotations,
    'counts':{split:dict(Counter(r['captureComposition'] for r in annotations if r['split']==split)) for split in spec}},ensure_ascii=False,indent=2),encoding='utf-8')
(OUT/'label-review-proposals.json').write_text(json.dumps({'protection':protection,'decisions':decisions},ensure_ascii=False,indent=2),encoding='utf-8')
cards=[]
for item in decisions:
    row=files[item['split']][item['index']-1]
    image_path=Path(os.path.relpath(ROOT/row['url'].lstrip('/'),OUT)).as_posix()
    esc=lambda value:html.escape(str(value))
    cards.append(f'<article><a href="{esc(image_path)}"><img loading="lazy" src="{esc(image_path)}" alt=""></a>'
        f'<h2>{esc(item["split"])} #{item["index"]}</h2><p>{esc(item["name"])}</p>'
        f'<p>{esc(item["originalLabel"])} → {esc(item["proposedLabel"] or item["action"])}</p>'
        f'<p>{esc(item["reason"])}</p></article>')
(OUT/'review.html').write_text('<!doctype html><html lang="zh-Hant"><meta charset="utf-8">'
    '<meta name="viewport" content="width=device-width,initial-scale=1"><title>上衣標註複查</title>'
    '<style>body{font:16px system-ui;margin:24px;background:#f5f2ec;color:#302a23}main{display:grid;grid-template-columns:repeat(auto-fit,minmax(250px,1fr));gap:16px}article{background:white;padding:16px;border-radius:12px;overflow-wrap:anywhere}img{width:100%;height:260px;object-fit:contain}h2{font-size:17px}p{font-size:14px}</style>'
    '<h1>上衣標註複查</h1><p>以下是版本化修正與覆核清單；原圖、舊標註、既有分區及網站模型保持不變。點照片可查看原尺寸。</p><main>'
    +''.join(cards)+'</main></html>',encoding='utf-8')
print(json.dumps({'composition':{split:dict(Counter(r['captureComposition'] for r in annotations if r['split']==split)) for split in spec},
    'actions':dict(Counter(r['action'] for r in decisions)), 'trainLabelProposals':sum(r['split']=='train' and r['action']=='label-correction-proposal' for r in decisions)}))
