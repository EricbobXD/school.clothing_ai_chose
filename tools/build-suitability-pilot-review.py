"""Build a three-way annotation pilot, never promote drafts into training."""
import collections,copy,hashlib,html,json,re,shutil,unicodedata
from pathlib import Path
ROOT=Path(__file__).resolve().parents[1];RAW=ROOT/'training/input-suitability-candidates-v1';OUT=ROOT/'training/input-suitability-pilot-v1'
OUT.mkdir(exist_ok=True);(OUT/'photos').mkdir(exist_ok=True)
data=json.loads((RAW/'candidates.json').read_text(encoding='utf-8'))['items'];chosen=[]
normalize=lambda s:re.sub(r'\s+',' ',unicodedata.normalize('NFKC',html.unescape(str(s)))).strip().casefold()
def add(row,base,label,evidence=None,origin='new-public',conditions=None):
 r=copy.deepcopy(row);src=base/r['relativePath'];assert hashlib.sha256(src.read_bytes()).hexdigest()==r['sha256']
 r.update(expected=label,humanReviewed=False,reviewed=False,author=r['artist'],
  sourceGroup='author-'+hashlib.sha256(normalize(r['artist']).encode()).hexdigest()[:16],
  productGroups=['object-'+r['id']],split=None,intakeOrigin=origin,
  conditions=conditions or ['flat'],targetCount=0 if label=='NonGarment' else 2 if label=='MultiGarment' else 1,
  targetEvidence=[{'kind':'garment','description':x} for x in (evidence or [])])
 r['relativePath']='photos/'+src.name;dst=OUT/r['relativePath']
 if not dst.exists():shutil.copy2(src,dst)
 else:assert hashlib.sha256(dst.read_bytes()).hexdigest()==r['sha256']
 chosen.append(r)
singles=[r for r in data if r['collectionBucket']=='SingleGarment']
for i in [3,13,22,23,33,35]:add(singles[i],RAW,'SingleGarment')
# Reuse allowed major-classifier training products, not any blind candidates.
# They still require a new, independent human suitability label before training.
supp_base=ROOT/'training/single-product-supplement-20261207'
supp=json.loads((supp_base/'admitted-70-manifest.json').read_text(encoding='utf-8'))['items']
for r in supp[:14]:add(r,supp_base,'SingleGarment',origin='existing-major-training',conditions=['flat'])
multi_single={1:['左側紅色T恤','右側橘色上衣'],8:['左側紅色上衣','右側藍色印花上衣'],14:['前方紅色運動背心','左後方藍色運動背心'],18:['上排白色背心','下排黑色背心'],36:['前方紫色外套','後方左側藍色上衣']}
for i,e in multi_single.items():add(singles[i],RAW,'MultiGarment',e,conditions=['multiGarment','complexBackground'])
multi=[r for r in data if r['collectionBucket']=='MultiGarment']
evidence={6:['街道左上方白色上衣','街道右上方深色上衣'],7:['前方白色禮服','左後方藍色長裙'],8:['衣架左側灰色外套','衣架右側黃色外套'],10:['左側白色上衣','中央黑色上衣'],11:['左側人物上衣','右側人物上衣'],12:['前方酒紅色衣物','前方黑色衣物'],13:['前方紫紅色上衣','後方淺色上衣'],14:['左側白色上衣','中央紅色上衣'],15:['前方人物黑色T恤','右後方衣架上的上衣'],22:['門廊左側淺色上衣','門廊右側深色長褲'],23:['左側紫色上衣','中央紅色上衣'],26:['左上方白色上衣','中央灰色上衣'],29:['左側迷彩長褲','右側淺色上衣'],30:['中央藍色長褲','右側灰色上衣'],32:['左側人物酒紅色上衣','右側人物藍色短袖上衣']}
for i,e in evidence.items():add(multi[i],RAW,'MultiGarment',e,conditions=['multiGarment','complexBackground'])
non=[r for r in data if r['collectionBucket']=='NonGarment']
for i in [0,1,2,3,4,5,6,8,10,13,15,16,17,18,19,21,22,27,28,29]:add(non[i],RAW,'NonGarment',conditions=['nonGarment'])
assert len(chosen)==60 and len({r['id'] for r in chosen})==60
assert collections.Counter(r['expected'] for r in chosen)==collections.Counter(SingleGarment=20,MultiGarment=20,NonGarment=20)
reserve=json.loads((ROOT/'docs/verification/blind-reserve-registry.json').read_text(encoding='utf-8'))['items']
assert not {r['sha256'] for r in chosen}&{r['sha256'] for r in reserve}
assert not {normalize(r['author']) for r in chosen}&{normalize(r['artist']) for r in reserve}
for r in chosen:assert not any((int(r['phash'])^int(p['phash'])).bit_count()<=8 for p in reserve)
manifest={'schemaVersion':1,'purpose':'input-suitability-review','approvedForTraining':False,'independentHumanReviewComplete':False,
 'rulesSha256':hashlib.sha256((ROOT/'docs/annotation-rules-input-suitability-v1.json').read_bytes()).hexdigest(),
 'note':'Pilot annotations only. 46 fresh public photos and 14 reused allowed major-training products; 0 reserved blind photos. No training or threshold calibration.',
 'items':chosen}
file=OUT/'suitability-review-manifest.json'
if file.exists():raise ValueError('Pilot already exists; use a new version')
file.write_text(json.dumps(manifest,ensure_ascii=False,indent=2),encoding='utf-8')
payload={'items':chosen,'manifestSha256':hashlib.sha256(file.read_bytes()).hexdigest()}
template=(ROOT/'tools/suitability-review.template.html').read_text(encoding='utf-8')
(OUT/'review-60.html').write_text(template.replace('__PAYLOAD__',json.dumps(payload,ensure_ascii=False).replace('<','\\u003c')),encoding='utf-8')
summary={'candidates':len(data),'pilot':60,'classCounts':dict(collections.Counter(r['expected'] for r in chosen)),'origins':dict(collections.Counter(r['intakeOrigin'] for r in chosen)),
 'authorGroups':len({r['sourceGroup'] for r in chosen}),'confirmedSuitabilityTrainingPhotos':0,'approvedForTraining':False,'reservedExactAuthorNearOverlap':0}
(OUT/'summary.json').write_text(json.dumps(summary,indent=2),encoding='utf-8');print(json.dumps(summary))
