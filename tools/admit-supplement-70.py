"""Admit visually checked single-garment photos and prepare a versioned dataset."""
import copy,csv,hashlib,html,io,json,math,re,unicodedata
from collections import Counter,defaultdict
from pathlib import Path
import numpy as np
from PIL import Image,ImageOps

ROOT=Path(__file__).resolve().parents[1]
OUT=ROOT/'training/single-product-supplement-20261207'
source=json.loads((OUT/'candidates.json').read_text(encoding='utf-8'))
protected_path=ROOT/'training/public-blindset-candidates-20261207/candidates.json'
protected_raw=protected_path.read_bytes();blind=json.loads(protected_raw)['items']
assert hashlib.sha256(protected_raw).hexdigest()==source['protectedBlindManifestSha256']
licenses={r['id']:r for r in json.loads((OUT/'source-license-review.json').read_text(encoding='utf-8'))}
# Full contact-sheet review, followed by file/source inspection of chosen products.
selected={11: ('Top', 'sweatshirt'), 18: ('Top', 'sweatshirt'), 23: ('Top', 'pullover-knit'), 24: ('Top', 'pullover-knit'), 53: ('Outer', 'full-opening-knit'), 76: ('Top', 'T-shirt'), 82: ('Top', 'T-shirt'), 85: ('Top', 'sports-jersey'), 92: ('Top', 'sweatshirt'), 112: ('Top', 'pullover-knit'), 115: ('Top', 'pullover-knit'), 142: ('Top', 'pullover-knit'), 442: ('Top', 'pullover-knit'), 453: ('Top', 'pullover-knit'), 457: ('Top', 'pullover-knit'), 460: ('Top', 'pullover-knit'), 461: ('Top', 'pullover-knit'), 466: ('Top', 'pullover-knit'), 467: ('Top', 'pullover-knit'), 468: ('Top', 'pullover-knit'), 474: ('Top', 'pullover-knit'), 478: ('Top', 'pullover-knit'), 482: ('Top', 'pullover-knit'), 483: ('Top', 'pullover-knit'), 492: ('Top', 'pullover-knit'), 495: ('Top', 'pullover-knit'), 506: ('Top', 'pullover-knit'), 458: ('Outer', 'full-opening-knit'), 459: ('Outer', 'full-opening-knit'), 473: ('Outer', 'full-opening-knit'), 484: ('Outer', 'full-opening-knit'), 486: ('Outer', 'full-opening-knit'), 493: ('Outer', 'full-opening-knit'), 502: ('Outer', 'full-opening-knit'), 512: ('Outer', 'full-opening-knit'), 513: ('Outer', 'full-opening-knit'), 585: ('Top', 'T-shirt'), 587: ('Top', 'T-shirt'), 592: ('Top', 'T-shirt'), 606: ('Top', 'T-shirt'), 607: ('Top', 'T-shirt'), 612: ('Top', 'T-shirt'), 623: ('Top', 'T-shirt'), 556: ('Accessory', 'hat'), 557: ('Accessory', 'hat'), 558: ('Accessory', 'hat'), 559: ('Accessory', 'hat'), 561: ('Accessory', 'hat'), 563: ('Accessory', 'hat'), 566: ('Accessory', 'hat'), 569: ('Accessory', 'hat'), 575: ('Accessory', 'hat'), 579: ('Accessory', 'hat'), 627: ('Top', 'pullover-hoodie'), 629: ('Top', 'pullover-hoodie'), 630: ('Top', 'pullover-hoodie'), 634: ('Top', 'pullover-hoodie'), 635: ('Top', 'pullover-hoodie'), 636: ('Top', 'pullover-hoodie'), 638: ('Top', 'pullover-hoodie'), 640: ('Top', 'pullover-hoodie'), 643: ('Top', 'pullover-hoodie'), 644: ('Top', 'pullover-hoodie'), 645: ('Top', 'pullover-hoodie'), 654: ('Top', 'pullover-hoodie'), 658: ('Top', 'pullover-hoodie'), 661: ('Top', 'pullover-hoodie'), 664: ('Top', 'pullover-hoodie'), 666: ('Top', 'pullover-hoodie'), 667: ('Top', 'pullover-hoodie')}

def normalized(s):return re.sub(r'\s+',' ',unicodedata.normalize('NFKC',html.unescape(str(s or '')))).casefold().strip()
blind_authors={normalized(r.get('artist')) for r in blind if r.get('artist')}
blind_urls={r[k].split('?')[0].rstrip('/') for r in blind for k in ['source','originalUrl','downloadUrl'] if r.get(k)}
old=json.loads((ROOT/'training/review-20261205/audit.json').read_text(encoding='utf-8'))['records']
blocked_hashes=set(json.loads((ROOT/'docs/verification/known-exposure-hashes.json').read_text())['sha256'])|{r['sha256'] for r in blind}
u=np.arange(8)[:,None];x=np.arange(32)[None,:];dct=np.cos(math.pi*(2*x+1)*u/64)
def phash(raw):
 with Image.open(io.BytesIO(raw)) as im:
  values=dct@np.asarray(ImageOps.exif_transpose(im).convert('L').resize((32,32)))@dct.T
  return int(''.join('1' if bit else '0' for bit in (values>np.median(values.ravel()[1:])).ravel()),2)
protected_phashes=[int(r['phash']) for r in old if 'phash' in r]
protected_phashes += [phash((protected_path.parent/r['relativePath']).read_bytes()) for r in blind]
registry_path=ROOT/'docs/verification/blind-reserve-registry.json'
if registry_path.exists():
 reserved=json.loads(registry_path.read_text(encoding='utf-8'))['items']
 blocked_hashes.update(r['sha256'] for r in reserved)
 blind_authors.update(normalized(r['artist']) for r in reserved if r.get('artist'))
 blind_urls.update(r[k].split('?')[0].rstrip('/') for r in reserved for k in ['source','originalUrl','downloadUrl'] if r.get(k))
 protected_phashes.extend(int(r['phash']) for r in reserved if r.get('phash'))
admitted=[]
for index,(label,subtype) in selected.items():
 row=copy.deepcopy(source['items'][index-1]);raw=(OUT/row['relativePath']).read_bytes()
 assert hashlib.sha256(raw).hexdigest()==row['sha256']
 assert row['sha256'] not in blocked_hashes
 assert normalized(row['artist']) not in blind_authors
 assert not any(row[k].split('?')[0].rstrip('/') in blind_urls for k in ['source','originalUrl','downloadUrl'])
 assert not any((int(row['phash'])^other).bit_count()<=8 for other in protected_phashes)
 if row['provider']=='clothing-community':
  assert row['license'].lower().startswith('cc0')
 if row['provider']=='openverse':assert licenses[row['id']]['verifiedAtSource'] is True
 row.update(expected=label,reviewed=True,eligibleForTraining=True,reviewMethod='assistant visual single-garment structure review',
   subtypeForCollection=subtype,captureMode='unworn-single-product',targetCount=1,
   productGroup='product-'+row['id'],partition='train',
   licenseReview=licenses.get(row['id'],{'verifiedAtSource':True,'method':('Pinned clothing-dataset CC0 LICENSE and contributor CSV' if row['provider']=='clothing-community' else 'Current first-party Commons file metadata')}))
 admitted.append(row)
assert len({r['sha256'] for r in admitted})==len(admitted)==70
result={'purpose':'training-supplement','schemaVersion':1,'approvedForTraining':True,
 'protectedBlindManifestSha256':source['protectedBlindManifestSha256'],
 'sourcePolicy':'Known blind author/URL/exact/near-image exclusions applied. Whole-author grouping is conservative; legacy author provenance and possible aliases remain unknown.',
 'limitations':['70 photos; author groups are conservative, not verified independent products','Accessory additions are hats only; bags and scarves remain underrepresented',
   'No generalization or accuracy improvement measured','Do not move any existing/new blind holdout back to training'],
 'items':admitted,'counts':dict(Counter(r['expected'] for r in admitted))}
(OUT/'admitted-70-manifest.json').write_text(json.dumps(result,ensure_ascii=False,indent=2),encoding='utf-8')
with (OUT/'ATTRIBUTION-70.csv').open('w',encoding='utf-8-sig',newline='') as stream:
 fields=['id','title','artist','credit','license','licenseUrl','source','originalUrl','sha256','sourceGroup']
 writer=csv.DictWriter(stream,fieldnames=fields,extrasaction='ignore');writer.writeheader();writer.writerows(admitted)
cards=[]
for row in admitted:
 esc=lambda value:html.escape(str(value))
 cards.append(f'<article><a href="{esc(row["relativePath"])}"><img src="{esc(row["relativePath"])}" alt=""></a>'
  f'<h2>{esc(row["expected"])} · {esc(row["subtypeForCollection"])}</h2><p>{esc(row["title"])}</p>'
  f'<p>{esc(row["artist"])}</p><a href="{esc(row["source"])}">來源</a> · '
  f'<a href="{esc(row["licenseUrl"] or row["source"])}">{esc(row["license"])}</a></article>')
(OUT/'admitted-70.html').write_text('<!doctype html><html lang="zh-Hant"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">'
 '<title>已接納的單件訓練補圖</title><style>body{font:16px system-ui;margin:24px;background:#f5f2ec}main{display:grid;grid-template-columns:repeat(auto-fit,minmax(250px,1fr));gap:16px}article{padding:16px;background:white;overflow-wrap:anywhere}img{width:100%;height:280px;object-fit:contain}h2{font-size:17px}</style>'
 '<h1>兩批合計：70 張無人單件訓練照片</h1><p>用於訓練補量，與現有盲測候選分開。張數不等於獨立商品或來源數；同作者照片整組處理。</p><main>'+''.join(cards)+'</main></html>',encoding='utf-8')

base_path=ROOT/'training/structure-labels-v3-20261207/manifest.json'
dataset=json.loads(base_path.read_text(encoding='utf-8'))
dataset['name']='structure-v3-plus-supplement-20261207'
dataset['structureBaseManifestSha256']=hashlib.sha256(base_path.read_bytes()).hexdigest()
dataset['supplementManifestSha256']=hashlib.sha256((OUT/'admitted-70-manifest.json').read_bytes()).hexdigest()
dataset['approvedForTraining']=True
dataset['approvedForWebsiteDeployment']=False
dataset['readinessNote']='Controlled candidate training dataset: reviewed Top structure corrections and selected single-product supplement, unresolved targets excluded. Other legacy labels/provenance retain original limitations. Not a newly blind-validated model.'
dataset['newTrainingPhotoCount']=len(admitted)
dataset.pop('newPublicCandidatesUsed',None)
dataset['blindPublicCandidatesUsedForTraining']=False
dataset['publicTrainingSupplementUsed']=True
dataset['limitations']=[note for note in dataset['limitations'] if note!='New public photos have incomplete labels and grouping and are excluded']
dataset['limitations'] += result['limitations']+['All 528 existing public blind candidates remain protected and excluded; 70 separately sourced training photos are included.']
dataset['config']=None
dataset['policy']='Use manifest labels instead of original directory names. Predeclare the next experiment separately. Retain original group partitions and place new whole-author groups only in train; reevaluate both baseline and candidate under this same label revision. No blind photos used.'
for row in admitted:
 dataset['records'].append({'name':row['id']+'.jpg','sha256':row['sha256'],'label':row['expected'],
   'labelIndex':dataset['labels'].index(row['expected']),'split':'train','group':row['sourceGroup'],
   'sourceGroup':row['sourceGroup'],'productGroup':row['productGroup'],
   'url':'/'+(OUT/row['relativePath']).relative_to(ROOT).as_posix(),'path':str(OUT/row['relativePath']),
   'annotationVersion':'structure-v3-20261207','annotationSource':'admitted training supplement',
   'sourceUrl':row['source'],'license':row['license'],'licenseUrl':row['licenseUrl'],'artist':row['artist'],
   'phash':row['phash'],'captureMode':row['captureMode']})
owners=defaultdict(set)
for row in dataset['records']:owners[row['group']].add(row['split'])
assert all(len(s)==1 for s in owners.values())
assert len({r['sha256'] for r in dataset['records']})==len(dataset['records'])
assert not {r['sha256'] for r in dataset['records']}&{r['sha256'] for r in dataset['external']}
dataset['counts']={label:dict(Counter(r['split'] for r in dataset['records'] if r['label']==label)) for label in dataset['labels']}
(base_path.parent/'manifest-supplement-70.json').write_text(json.dumps(dataset,ensure_ascii=False,indent=2),encoding='utf-8')
print(json.dumps({'admitted':len(admitted),'labels':result['counts'],'newConservativeAuthorGroups':len({r['sourceGroup'] for r in admitted}),
 'combinedRecords':len(dataset['records']),'partitions':dict(Counter(r['split'] for r in dataset['records'])),
 'blindPoolUnchanged':hashlib.sha256(protected_path.read_bytes()).hexdigest()==source['protectedBlindManifestSha256']}))
