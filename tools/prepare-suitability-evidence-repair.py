"""Build a focused three-image repair page; accepted/excluded records untouched."""
import copy,hashlib,json,shutil
from pathlib import Path
ROOT=Path(__file__).resolve().parents[1];PILOT=ROOT/'training/input-suitability-pilot-v1'
LABELLED=ROOT/'training/input-suitability-labelled-c7719d9f3c1d';OUT=ROOT/'training/input-suitability-evidence-repair-v1'
OUT.mkdir(exist_ok=True);(OUT/'photos').mkdir(exist_ok=True)
pending=json.loads((LABELLED/'pending-evidence.json').read_text(encoding='utf-8'));rows=[]
for item in pending:
 r=copy.deepcopy(item['original']);d=item['decision'];r.update(expected=d['expected'],humanReviewed=False,reviewed=False,notes=d.get('notes',''),targetEvidence=[{**t,'description':t['description'] if any(c.isalnum() for c in t['description']) else ''} for t in d['targetEvidence']])
 src=PILOT/r['relativePath'];dest=OUT/'photos'/src.name
 assert hashlib.sha256(src.read_bytes()).hexdigest()==r['sha256']
 if not dest.exists():shutil.copy2(src,dest)
 r['relativePath']='photos/'+src.name;rows.append(r)
manifest={'schemaVersion':1,'purpose':'input-suitability-review','approvedForTraining':False,'independentHumanReviewComplete':False,
 'parentCatalogue':'training/input-suitability-labelled-c7719d9f3c1d/catalogue.json',
 'parentCatalogueSha256':hashlib.sha256((LABELLED/'catalogue.json').read_bytes()).hexdigest(),
 'note':'Evidence repair only for three pending records. Keep the 48 accepted and 9 excluded records unchanged.', 'items':rows}
raw=json.dumps(manifest,ensure_ascii=False,indent=2).encode();file=OUT/'suitability-review-manifest.json'
if file.exists():raise ValueError('Repair version already exists')
file.write_bytes(raw)
template=(ROOT/'tools/suitability-review.template.html').read_text(encoding='utf-8')
payload={'items':rows,'manifestSha256':hashlib.sha256(raw).hexdigest()}
page=template.replace('__PAYLOAD__',json.dumps(payload,ensure_ascii=False).replace('<','\\u003c'))
page=page.replace('輸入適用性訓練標註試做：60 張','補充第二主體：3 張待釐清照片')
page=page.replace('單件、多件、非衣物各 20 張。這是訓練開發候選，與盲測保留資料分開；尚未拿去訓練。部分單件圖沿用原本允許訓練的補圖，會逐張標明。','只處理第二主體描述為 --- 的 3 張照片。請補出第二件衣物的位置與外觀；若你認為只有一個主體，可改為單件或排除。原先 48 張已通過資料與 9 張排除項目不需重做。')
page=page.replace("a.download='input-suitability-human-review.json'","a.download='input-suitability-evidence-repair.json'")
(OUT/'review-3.html').write_text(page,encoding='utf-8')
# Update the original viewer's validation while retaining its exact data/hash
# and browser-local key; no user decisions are changed by this operation.
original=(PILOT/'suitability-review-manifest.json').read_bytes()
oldpayload={'items':json.loads(original)['items'],'manifestSha256':hashlib.sha256(original).hexdigest()}
(PILOT/'review-60.html').write_text(template.replace('__PAYLOAD__',json.dumps(oldpayload,ensure_ascii=False).replace('<','\\u003c')),encoding='utf-8')
print(json.dumps({'pending':len(rows),'repairPage':str(OUT/'review-3.html'),'approvedRecordsUnchanged':True}))
