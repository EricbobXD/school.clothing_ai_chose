"""Prepare 11 foreground-focused candidates with original-source licenses."""
import copy,csv,hashlib,html,json,re,shutil,unicodedata
from pathlib import Path
ROOT=Path(__file__).resolve().parents[1];BASE=ROOT/'training/input-suitability-clear-multi-v1';OUT=ROOT/'training/input-suitability-clear11-v1'
PARENT=ROOT/'training/input-suitability-labelled-5f5d01808ac2';parent_raw=(PARENT/'catalogue.json').read_bytes();parent=json.loads(parent_raw)
assert len(parent['items'])==52
rows=json.loads((BASE/'candidates.json').read_text(encoding='utf-8'))['items'];byid={r['id']:r for r in rows}
choices=json.loads((BASE/'visual-selection.json').read_text(encoding='utf-8'))
licenses={r['id']:r for r in json.loads((BASE/'selected-source-licenses.json').read_text(encoding='utf-8'))}
evidence={8:['外層深灰色西裝外套','內層白色襯衫'],14:['外層深色西裝外套','內層淺色襯衫'],
 16:['外層淺藍色牛仔外套','內層黑白橫條紋上衣'],21:['左側藍色Google字樣上衣','中央粉紅色上衣'],
 23:['外層灰色格紋西裝外套','內層藍色襯衫'],29:['左側人物穿著的淺棕色上衣','右側人物穿著的紅色背心'],
 32:['左側人物的白色長袖襯衫','右側人物的白色短袖上衣'],34:['頭部白色毛帽','頸部白色圍巾'],
 53:['前方人物穿著的白色服裝','後方人物穿著的深色西裝外套'],54:['左側黑色連身裙上半部','右側紅色連身裙上半部'],
 57:['左側淺藍色花紋禮服','右側白色西裝外套']}
assert len(choices)==len(evidence)==11
normal=lambda s:re.sub(r'\s+',' ',unicodedata.normalize('NFKC',html.unescape(str(s)))).strip().casefold()
reserved=json.loads((ROOT/'docs/verification/blind-reserve-registry.json').read_text(encoding='utf-8'))['items']
prior=json.loads((ROOT/'training/input-suitability-candidates-v1/candidates.json').read_text(encoding='utf-8'))['items']
supp=json.loads((ROOT/'training/single-product-supplement-20261207/admitted-70-manifest.json').read_text(encoding='utf-8'))['items']
blocked=reserved+prior+supp
hashes={r['sha256'] for r in blocked};authors={normal(r['artist']) for r in blocked}
fingerprints=[int(r['phash']) for r in blocked if r.get('phash')]
OUT.mkdir(exist_ok=True);(OUT/'photos').mkdir(exist_ok=True);selected=[]
for c in choices:
 r=copy.deepcopy(byid[c['id']]);assert rows[c['index']]['id']==c['id'] and r['sha256']==c['sha256']
 assert licenses[r['id']]['verifiedAtSource'] is True
 assert r['sha256'] not in hashes and normal(r['artist']) not in authors
 assert not any((int(r['phash'])^p).bit_count()<=8 for p in fingerprints)
 raw=(BASE/r['relativePath']).read_bytes();assert hashlib.sha256(raw).hexdigest()==r['sha256']
 name=Path(r['relativePath']).name;dst=OUT/'photos'/name
 if not dst.exists():dst.write_bytes(raw)
 else:assert hashlib.sha256(dst.read_bytes()).hexdigest()==r['sha256']
 r.update(expected='MultiGarment',targetCount=2,targetEvidence=[{'kind':'garment','description':v} for v in evidence[c['index']]],
  humanReviewed=False,reviewed=False,split=None,author=r['artist'],productGroups=['object-'+r['id']],
  sourceGroup='author-'+hashlib.sha256(normal(r['artist']).encode()).hexdigest()[:16],intakeOrigin='new-public',
  conditions=['flat','multiGarment'] if c['index']==21 else ['worn','multiGarment'],
  relativePath='photos/'+name,licenseReview=licenses[r['id']],selectionRationale='At least two foreground wardrobe items can be independently located; proposed descriptions require human review')
 selected.append(r)
assert len({r['sha256'] for r in selected})==11
manifest={'schemaVersion':1,'purpose':'input-suitability-review','approvedForTraining':False,'independentHumanReviewComplete':False,
 'parentCatalogue':'training/input-suitability-labelled-5f5d01808ac2/catalogue.json','parentCatalogueSha256':hashlib.sha256(parent_raw).hexdigest(),
 'selectionPolicy':'Foreground-focused; avoid distant scenes, dense racks and unclear small background garments. No prior rejected photo or author reused.',
 'note':'11 proposed replacements. Existing 52 confirmed labels and exclusion decisions remain unchanged. Accessories count as independent wardrobe items.', 'items':selected}
file=OUT/'suitability-review-manifest.json'
if file.exists():raise ValueError('Draft already exists; use a new version')
raw=json.dumps(manifest,ensure_ascii=False,indent=2).encode();file.write_bytes(raw)
payload={'items':selected,'manifestSha256':hashlib.sha256(raw).hexdigest()};template=(ROOT/'tools/suitability-review.template.html').read_text(encoding='utf-8')
page=template.replace('__PAYLOAD__',json.dumps(payload,ensure_ascii=False).replace('<','\\u003c'))
page=page.replace('輸入適用性訓練標註試做：60 張','前景清楚的多件照：11 張覆核')
page=page.replace('單件、多件、非衣物各 20 張。這是訓練開發候選，與盲測保留資料分開；尚未拿去訓練。部分單件圖沿用原本允許訓練的補圖，會逐張標明。','只核對本批 11 張。請確認兩個描述都對應清楚的前景衣物；衣物配件（毛帽、圍巾等）也算獨立衣物。若你認為主體仍不清，請選待釐清／排除；只有一個主體則改為單件。原 52 張不需重做。')
page=page.replace("a.download='input-suitability-human-review.json'","a.download='input-suitability-clear11-human-review.json'")
(OUT/'review-11.html').write_text(page,encoding='utf-8')
with (OUT/'ATTRIBUTION.csv').open('w',encoding='utf-8-sig',newline='') as stream:
 fields=['id','artist','license','licenseUrl','source','originalUrl','sha256'];writer=csv.DictWriter(stream,fieldnames=fields,extrasaction='ignore');writer.writeheader();writer.writerows(selected)
summary={'reviewCount':11,'confirmedBefore':52,'ifAllAccepted':{'total':63,'SingleGarment':23,'MultiGarment':20,'NonGarment':20},
 'knownAuthorGroups':len({r['sourceGroup'] for r in selected}),'originalSourceLicensesVerified':11,'knownReservedPriorExactAuthorNearOverlap':0,'trained':False,'humanReviewed':False}
(OUT/'summary.json').write_text(json.dumps(summary,indent=2),encoding='utf-8');print(json.dumps(summary))
