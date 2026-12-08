"""Select 14 unused multi-garment drafts; never train or restore exclusions."""
import copy,hashlib,html,json,re,shutil,unicodedata
from pathlib import Path
from collections import Counter
ROOT=Path(__file__).resolve().parents[1];RAW=ROOT/'training/input-suitability-candidates-v1';OUT=ROOT/'training/input-suitability-multi14-v1'
PARENT=ROOT/'training/input-suitability-labelled-9f15e96c9d2f'
data=json.loads((RAW/'candidates.json').read_text(encoding='utf-8'))['items']
first=json.loads((ROOT/'training/input-suitability-labelled-c7719d9f3c1d/original-review.json').read_text(encoding='utf-8-sig'))['decisions']
used={r['id'] for r in first}
parent_bytes=(PARENT/'catalogue.json').read_bytes();parent=json.loads(parent_bytes)
assert len(parent['items'])==49
selections={
 'commons-118281867':['外層黑色開襟上衣','內層紫色CC圖案T恤'],
 'commons-116222780':['前方手持的白色印花T恤','右側人物穿著的深藍色上衣'],
 'commons-58173075':['畫面中央女子穿著的白色背心','右側女子穿著的白色背心'],
 'commons-177140885':['外層黑色上衣','內層白色背心'],
 'commons-47652990':['左側人物穿著的白色運動上衣','中央人物穿著的白色運動上衣'],
 'commons-74732294':['左側晾曬的黑色上衣','中央晾曬的深藍色上衣'],
 'commons-61732227':['衣架左側淺灰色上衣','衣架右側深色上衣'],
 'commons-29879327':['左側人物穿著的迷彩上衣','中央人物穿著的紫紅色上衣'],
 'commons-200015500':['左上方黑色運動上衣','右上方酒紅色運動上衣'],
 'commons-73629000':['左側白色長袖服裝','中央紅色圍巾'],
 'commons-116820653':['前方衣架上的淺色衣物','右後方衣架上的深色衣物'],
 'commons-96179437':['左側紫色長袍','右側藍色長袍'],
 'commons-44052660':['左側灰色上衣','右側淺色服裝'],
 'commons-26693779':['左側深色長外套','中央紅黑色外套']}
assert len(selections)==14
rows=[];normalize=lambda s:re.sub(r'\s+',' ',unicodedata.normalize('NFKC',html.unescape(str(s)))).strip().casefold()
OUT.mkdir(exist_ok=True);(OUT/'photos').mkdir(exist_ok=True)
for ident,evidence in selections.items():
 assert ident not in used,ident
 matches=[r for r in data if r['id']==ident];assert len(matches)==1,ident
 r=copy.deepcopy(matches[0]);src=RAW/r['relativePath'];assert hashlib.sha256(src.read_bytes()).hexdigest()==r['sha256']
 r.update(expected='MultiGarment',targetCount=2,targetCountMeaning='at least two distinct independent wardrobe items, including accessories',
  targetEvidence=[{'kind':'garment','description':t} for t in evidence],humanReviewed=False,reviewed=False,split=None,
  author=r['artist'],sourceGroup='author-'+hashlib.sha256(normalize(r['artist']).encode()).hexdigest()[:16],
  productGroups=['object-'+ident],intakeOrigin='new-public',conditions=['multiGarment','complexBackground'])
 name=Path(r['relativePath']).name;dst=OUT/'photos'/name
 if not dst.exists():shutil.copy2(src,dst)
 else:assert hashlib.sha256(dst.read_bytes()).hexdigest()==r['sha256']
 r['relativePath']='photos/'+name;rows.append(r)
reserved=json.loads((ROOT/'docs/verification/blind-reserve-registry.json').read_text(encoding='utf-8'))['items']
assert not {r['sha256'] for r in rows}&{r['sha256'] for r in reserved}
assert not {normalize(r['author']) for r in rows}&{normalize(r['artist']) for r in reserved}
assert all(not any((int(r['phash'])^int(p['phash'])).bit_count()<=8 for p in reserved) for r in rows)
assert not {r['sha256'] for r in rows}&{r['sha256'] for r in parent['items']}
parent_near=[{'new':r['id'],'existing':p['id'],'distance':(int(r['phash'])^int(p['phash'])).bit_count()} for r in rows for p in parent['items'] if (int(r['phash'])^int(p['phash'])).bit_count()<=8]
manifest={'schemaVersion':1,'purpose':'input-suitability-review','approvedForTraining':False,'independentHumanReviewComplete':False,
 'parentCatalogue':'training/input-suitability-labelled-9f15e96c9d2f/catalogue.json','parentCatalogueSha256':hashlib.sha256(parent_bytes).hexdigest(),
 'note':'14 multi-garment drafts only. Existing 49 confirmed labels and all prior exclusions remain unchanged.',
 'nearExisting':parent_near,'items':rows}
file=OUT/'suitability-review-manifest.json'
if file.exists():raise ValueError('Review batch already exists; create a new version')
raw=json.dumps(manifest,ensure_ascii=False,indent=2).encode();file.write_bytes(raw)
payload={'items':rows,'manifestSha256':hashlib.sha256(raw).hexdigest()}
template=(ROOT/'tools/suitability-review.template.html').read_text(encoding='utf-8')
page=template.replace('__PAYLOAD__',json.dumps(payload,ensure_ascii=False).replace('<','\\u003c'))
page=page.replace('輸入適用性訓練標註試做：60 張','多件衣物補量：14 張覆核')
page=page.replace('單件、多件、非衣物各 20 張。這是訓練開發候選，與盲測保留資料分開；尚未拿去訓練。部分單件圖沿用原本允許訓練的補圖，會逐張標明。','只核對本批 14 張多件衣物候選，原先 49 張不需重做。每張附兩個主體的草案描述，請依照片更正後再確認。圍巾等衣物配件可算獨立衣物主體；衣架、吊牌及模特兒不算。')
page=page.replace("a.download='input-suitability-human-review.json'","a.download='input-suitability-multi14-human-review.json'")
(OUT/'review-14.html').write_text(page,encoding='utf-8')
summary={'reviewCount':14,'confirmedBefore':49,'multiBefore':6,'ifAllAccepted':{'total':63,'SingleGarment':23,'MultiGarment':20,'NonGarment':20},
 'sourceGroups':len({r['sourceGroup'] for r in rows}),'existingNearFlags':parent_near,'blindReservedOverlap':0,'priorReviewOverlap':0,'humanReviewed':False,'trained':False}
(OUT/'summary.json').write_text(json.dumps(summary,indent=2),encoding='utf-8');print(json.dumps(summary))
