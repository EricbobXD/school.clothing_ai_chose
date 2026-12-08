"""Publish local review artifact and reserve all intake photos from training."""
import json,hashlib,html,math
from pathlib import Path
from collections import Counter
import numpy as np
from PIL import Image,ImageOps
ROOT=Path(__file__).resolve().parents[1];OUT=ROOT/'training/blind-review-round2-20261207'
m=json.loads((OUT/'combined-proposed-split.json').read_text(encoding='utf-8'))
assert len(m['items'])==190 and not m['groupReviewComplete']
groups={}
for r in m['items']:
 assert hashlib.sha256((OUT/r['relativePath']).read_bytes()).hexdigest()==r['sha256']
 for g in [r['sourceGroup'],*r['productGroups']]:
  assert g not in groups or groups[g]==r['split'],g
  groups[g]=r['split']
summary={'images':190,'independentComponents':m['splitPlan']['independentComponents'],
 'splitCounts':{s:dict(Counter(r['expected'] for r in m['items'] if r['split']==s)) for s in ['calibration','holdout']},
 'cohorts':dict(Counter(r['cohort'] for r in m['items'])),
 'labelReview':'assistant visual draft; independent human review pending','groupCrossings':0,
 'modelInferencePerformed':False,'sealed':False,'websiteModel':'v7','eligibleForBlindComparison':False}
assert all(summary['splitCounts']['calibration'][c]>=10 for c in ['Top','Bottom','Outer','Shoes','Accessory'])
(OUT/'readiness.json').write_text(json.dumps(summary,ensure_ascii=False,indent=2),encoding='utf-8')
u=np.arange(8)[:,None];x=np.arange(32)[None,:];dct=np.cos(math.pi*(2*x+1)*u/64)
reserved=[]
for folder in ['public-blindset-candidates-20261207','blind-gap-candidates-20261207','blind-author-candidates-20261207']:
 base=ROOT/'training'/folder
 for r in json.loads((base/'candidates.json').read_text(encoding='utf-8'))['items']:
  with Image.open(base/r['relativePath']) as im:v=dct@np.asarray(ImageOps.exif_transpose(im).convert('L').resize((32,32)))@dct.T
  p=int(''.join('1' if b else '0' for b in (v>np.median(v.ravel()[1:])).ravel()),2)
  reserved.append({k:r[k] for k in ['id','sha256','artist','source','originalUrl','downloadUrl']}|{'phash':str(p),'reservedReason':'blind evaluation intake; never train or tune on holdout'})
assert len({r['sha256'] for r in reserved})==len(reserved)
training=json.loads((ROOT/'training/single-product-supplement-20261207/admitted-70-manifest.json').read_text(encoding='utf-8'))['items']
assert not {r['sha256'] for r in training}&{r['sha256'] for r in reserved}
registry={'schemaVersion':1,'policy':'All evaluation intake candidates, including reserves, excluded from future training intake by known author, URL, exact and near hash. Legacy aliases remain unknown.','items':reserved}
(ROOT/'docs/verification/blind-reserve-registry.json').write_text(json.dumps(registry,ensure_ascii=False,indent=2),encoding='utf-8')
payload=json.dumps(m['items'],ensure_ascii=False).replace('<','\\u003c')
page='''<!doctype html><html lang="zh-Hant"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>190 張盲測標註草案覆核</title>
<style>body{font:16px system-ui;background:#f5f2ec;color:#29251f;margin:20px}header{position:sticky;top:0;background:#f5f2ec;padding:12px;z-index:1}main{display:grid;grid-template-columns:repeat(auto-fit,minmax(300px,1fr));gap:16px}article{background:white;padding:16px;border:1px solid #ddd;border-radius:12px}img{width:100%;height:270px;object-fit:contain}input,select,button{font:inherit;max-width:100%;margin:6px 0;padding:8px}small{display:block;overflow-wrap:anywhere}textarea{width:95%;height:55px}label{display:block}h1{font-size:22px}</style>
<header><h1>盲測標註草案：逐張核對後才封存</h1><p>標註由助理視覺整理，尚未經獨立人工確認；沒有執行模型評分。檢查主體、開襟結構、情境與可能同款；不確定請選排除。鞋子一雙計一個主體，多件照 targetCount 為至少兩件。</p><select id="filter"><option value="">全部</option></select> <button id="export">匯出覆核決議 JSON</button><strong id="progress"></strong></header><main></main>
<script>const rows=PAYLOAD;const labels=['Top','Bottom','Outer','Shoes','Accessory','NonGarment','MultiGarment','Exclude'];const key='yixu-blind-round2-human-review';let decisions={};try{decisions=JSON.parse(localStorage.getItem(key)||'{}')}catch{};const main=document.querySelector('main');const escape=x=>String(x).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('"','&quot;');for(const label of labels)document.querySelector('#filter').insertAdjacentHTML('beforeend','<option>'+label+'</option>');function save(){try{localStorage.setItem(key,JSON.stringify(decisions))}catch{}document.querySelector('#progress').textContent='已覆核 '+Object.values(decisions).filter(x=>x.humanReviewed).length+' / '+rows.length}function render(){main.innerHTML='';for(const r of rows){const d=decisions[r.id]||{expected:r.expected,humanReviewed:false,notes:''};if(document.querySelector('#filter').value&&document.querySelector('#filter').value!==d.expected)continue;const article=document.createElement('article');article.innerHTML='<a target="_blank" href="'+escape(r.relativePath)+'"><img loading="lazy" src="'+escape(r.relativePath)+'"></a><small>'+escape(r.id)+' · '+escape(r.cohort)+' · '+escape(r.split)+'</small><small>情境：'+escape(r.conditions.join(', '))+'</small><small>來源群組：'+escape(r.sourceGroup)+'</small><a target="_blank" href="'+escape(r.source)+'">原始來源與授權</a><label>正確類別 <select>'+labels.map(x=>'<option '+(x===d.expected?'selected':'')+'>'+x+'</option>').join('')+'</select></label><label><input type="checkbox" '+(d.humanReviewed?'checked':'')+'> 我已核對此張</label><textarea placeholder="同款關聯、情境修正或排除原因">'+escape(d.notes)+'</textarea>';article.onchange=()=>{decisions[r.id]={id:r.id,sha256:r.sha256,expected:article.querySelector('select').value,humanReviewed:article.querySelector('input').checked,notes:article.querySelector('textarea').value};save()};main.append(article)}save()}document.querySelector('#filter').onchange=render;document.querySelector('#export').onclick=()=>{const blob=new Blob([JSON.stringify({purpose:'human-blind-label-review',source:'combined-proposed-split.json',independentHumanReviewComplete:rows.every(r=>decisions[r.id]?.humanReviewed),decisions:rows.map(r=>decisions[r.id]||{id:r.id,sha256:r.sha256,humanReviewed:false})},null,2)],{type:'application/json'});const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download='blind-round2-human-review.json';a.click();URL.revokeObjectURL(a.href)};render();</script>'''.replace('PAYLOAD',payload)
(OUT/'review-190.html').write_text(page,encoding='utf-8')
print(json.dumps({**summary,'reservedCandidates':len(reserved)},ensure_ascii=False))
