"""Record image-reviewed pilot attributes, with explicit unknowns and supervision masks."""
import hashlib,html,json
from pathlib import Path
from collections import Counter
ROOT=Path(__file__).resolve().parents[1];OUT=ROOT/'training/detail-pilot-50'
rows=json.loads((OUT/'selection.json').read_text(encoding='utf8'));replacements=json.loads((OUT/'replacement-candidates.json').read_text(encoding='utf8'))
rejected=[]
for index,candidate,reason in [(11,1,'Multiple-shirt collage'),(16,2,'Two distinct tops in one image'),(41,9,'Partial zip pullover; inconsistent outer folder'),(44,10,'Partial zip pullover; inconsistent outer folder')]:
 rejected.append({**rows[index-1],'reason':reason});rows[index-1]={**replacements[candidate-1],'pilotIndex':index}
# (subtype, sleeveLength, topLength) for upper garments. Unknown is deliberate.
tops={1:('T恤','短袖','未設定'),2:('帽T／大學T','長袖','未設定'),3:('T恤','長袖','未設定'),4:('背心','無袖','未設定'),5:('T恤','長袖','未設定'),6:('T恤','長袖','未設定'),7:('背心','無袖','一般長度'),8:('T恤','短袖','一般長度'),9:('背心','無袖','一般長度'),10:('帽T／大學T','長袖','一般長度'),11:('背心','無袖','短版'),12:('其他上衣','長袖','未設定'),13:('針織衫','長袖','未設定'),14:('背心','無袖','短版'),15:('背心','無袖','短版'),17:('背心','無袖','未設定'),18:('背心','無袖','未設定'),19:('其他上衣','長袖','一般長度'),20:('背心','無袖','未設定'),16:('T恤','長袖','一般長度')}
bottoms={21:('長褲','全長','直筒'),22:('未設定','未設定','未設定'),23:('未設定','未設定','直筒'),24:('長褲','未設定','未設定'),25:('裙子','短款','A字'),26:('未設定','未設定','未設定'),27:('短褲','未設定','未設定'),28:('短褲','未設定','直筒'),29:('裙子','短款','A字'),30:('長褲','全長','直筒'),31:('長褲','全長','直筒'),32:('裙子','中長','直筒'),33:('短褲','短款','未設定'),34:('長褲','全長','直筒'),35:('未設定','未設定','未設定'),36:('短褲','及膝','直筒'),37:('長褲','全長','直筒'),38:('長褲','全長','直筒'),39:('未設定','未設定','未設定'),40:('短褲','及膝','直筒')}
notes={4:'以黑色外搭背心為主體，白色內搭袖長不套用到背心。',12:'露肩長袖上衣；材質與結構不足以可靠細分。',13:'下擺未入鏡，衣長未知。',19:'半開扣長袖上衣，不能僅因前方有扣子歸外套。',22:'寬版及膝附近下身，膝部界線不清楚。',23:'褲腳接近膝部，短褲／長褲細類待確認。',24:'平拍可見兩個褲管，沒有穿著參照，實際褲長未知。',25:'以紅色格紋半身裙為主體，黑色外套不作標註。',26:'寬版褲腳接近膝部，暫不強分短褲／長褲。',28:'平拍牛仔短褲，無膝部參照，長度欄保留未知。',32:'直裙至小腿，腰部被上衣遮住。',35:'走動姿勢下褲腳與膝部界線不清。',39:'寬版牛仔下身，膝部位置不清楚，細類待確認。'}
annotations=[]
for r in rows:
 i=r['pilotIndex'];category='上衣' if i<=20 else '下身' if i<=40 else '外套'
 fields={'category':category,'subtype':'未設定','fit':'未設定','thickness':'未設定','waist':'未設定','silhouette':'未設定','topLength':'未設定','sleeveLength':'未設定','bottomLength':'未設定','layering':'不可套疊','occasions':[]}
 applicable=['subtype']
 if i<=20:
  fields['subtype'],fields['sleeveLength'],fields['topLength']=tops[i];applicable+=['sleeveLength','topLength']
 elif i<=40:
  fields['subtype'],fields['bottomLength'],fields['silhouette']=bottoms[i];applicable+=['bottomLength','silhouette','waist']
 else:
  fields.update(subtype='其他外套',sleeveLength='長袖',topLength='一般長度');applicable+=['sleeveLength','topLength']
  if i in [42,50]:fields['topLength']='未設定'
 # Only inspected, applicable, non-unknown fields are training targets.
 mask={field:fields[field]!='未設定' for field in applicable}
 reasons={field:notes.get(i,'無完整身體比例或腰部參照，不能由平拍／遮擋圖可靠確認。') for field,known in mask.items() if not known}
 path=ROOT/r['url'].lstrip('/');assert hashlib.sha256(path.read_bytes()).hexdigest()==r['sha256']
 annotations.append({'id':f'pilot-{i:02d}','index':i,'name':r['name'],'image':r['url'].lstrip('/'),'sourcePath':r['path'],'sha256':r['sha256'],'productGroup':r['group'],'sourceSplit':'train','fields':fields,'supervisionMask':mask,'unknownReasons':reasons,'evidence':notes.get(i,'接觸表視覺覆核：只標示可見的服裝結構；不從背景或檔名推斷屬性。'),'reviewStatus':'assistant-visual-reviewed-awaiting-user-confirmation','humanConfirmed':False})
assert len(annotations)==50 and len({a['sha256'] for a in annotations})==50 and len({a['productGroup'] for a in annotations})==50
test=json.loads((ROOT/'training/garment-v7-20261205/manifest.json').read_text(encoding='utf8'))['external'];assert not {a['sha256'] for a in annotations}&{a['sha256'] for a in test}
summary={'count':50,'categories':dict(Counter(a['fields']['category'] for a in annotations)),'knownTargets':{field:sum(a['supervisionMask'].get(field,False) for a in annotations) for field in ['subtype','sleeveLength','topLength','bottomLength','silhouette','waist']},'replacedCandidates':4,'userConfirmed':0,'originalImagesModified':False,'testImagesUsed':0,'trainingPerformed':False}
document={'schema':'yixu-detail-pilot-v1','summary':summary,'policy':'Unknowns are masked, not negative labels. Assistant visual annotations are provisional, not human-confirmed. Do not infer thickness, fit, thermal performance or occasions from appearance alone.','records':annotations,'excludedInitialSelections':rejected}
(OUT/'annotations.json').write_text(json.dumps(document,ensure_ascii=False,indent=2),encoding='utf8')
cards=[];names={'category':'大分類','subtype':'細分類','sleeveLength':'袖長','topLength':'衣長','bottomLength':'褲／裙長','silhouette':'輪廓','waist':'腰位'}
for a in annotations:
 path=Path('../..')/a['image'];details=''.join(f'<dt>{names[field]}</dt><dd>{html.escape(a["fields"][field])}</dd>' for field in ['category',*a['supervisionMask']])
 cards.append(f'<article><h2>#{a["index"]} {html.escape(a["name"])}</h2><a href="{path.as_posix()}"><img loading="lazy" src="{path.as_posix()}"></a><dl>{details}</dl><p>{html.escape(a["evidence"])}</p></article>')
page='''<!doctype html><meta charset="utf-8"><title>50 件衣物細項試標註</title><style>body{font:16px/1.6 system-ui;background:#f6f1e8;color:#33291e;margin:24px}main{display:grid;grid-template-columns:repeat(auto-fit,minmax(290px,1fr));gap:20px}article{background:white;padding:16px;border:1px solid #dfd5c5;border-radius:10px}h2{font-size:15px;overflow-wrap:anywhere}img{width:100%;height:320px;object-fit:contain}dl{display:grid;grid-template-columns:90px 1fr}dt,dd{margin:0;border-bottom:1px solid #eee;padding:4px}p{font-size:14px}</style><h1>50 件細項試標註</h1><p>上衣 20、下身 20、外套 10；全部來自 train 的不同偵測群組，未使用 test。這是助理視覺試標註，尚未經使用者逐件確認，不宣稱全部可直接訓練。</p><p>腰位、厚薄、鬆緊與場合無足夠證據時保留未知。套疊欄位的結構預設值不作訓練標籤；只有 supervisionMask=true 的欄位可作監督目標。點擊圖片可檢查原圖。<a href="annotations.json">完整標註 JSON 與未知原因</a></p><main>'''+''.join(cards)+'</main>'
(OUT/'report.html').write_text(page,encoding='utf8')
print(json.dumps(summary,ensure_ascii=True,indent=2))
