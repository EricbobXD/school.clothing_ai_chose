"""Visual annotation expansion from existing train, preserving pilot holdouts."""
import hashlib,html,json
from pathlib import Path
from collections import Counter
ROOT=Path(__file__).resolve().parents[1];OUT=ROOT/'training/detail-expansion-1'
rows=json.loads((OUT/'candidates.json').read_text(encoding='utf8'));v7=json.loads((ROOT/'training/garment-v7-20261205/manifest.json').read_text(encoding='utf8'));pilot=json.loads((ROOT/'training/detail-pilot-run-1/manifest.json').read_text(encoding='utf8'));oldByHash={r['sha256']:r for r in v7['records']};old=[oldByHash[r['sha256']] for r in pilot['records']]
sets={('T恤','短袖'):[13,32,36,46,56,58,65,70,77,98,99,101,104,105,113,117,136,139,141],('帽T／大學T','長袖'):[12,22,39,43,44,52,69,83,91,106,122,131,134],('針織衫','長袖'):[9,15,27,33,35,47,79,80,85,86,90,102,108,119,126,150]}
annotations=[];near=[]
for (subtype,sleeve),indices in sets.items():
 for index in indices:
  r=rows[index-1];assert r['candidateIndex']==index and r['split']=='train'
  matches=[{'pilotId':p['id'],'distance':(int(r['phash'])^int(oldByHash[p['sha256']]['phash'])).bit_count()} for p in pilot['records'] if (int(r['phash'])^int(oldByHash[p['sha256']]['phash'])).bit_count()<=6]
  if matches:near.append({'candidateIndex':index,'sha256':r['sha256'],'matches':matches,'reason':'Possible pilot-product view; not accepted into expansion'});continue
  assert hashlib.sha256((ROOT/r['url'].lstrip('/')).read_bytes()).hexdigest()==r['sha256']
  evidence='可見短袖、T恤式上衣結構。' if sleeve=='短袖' else '可見長袖與套頭衛衣／帽T結構。' if subtype=='帽T／大學T' else '可見針織紋理與長袖；屬套頭上衣，非全開襟外套。'
  if index==141:evidence+=' 有翻領，按Polo式T恤標註。'
  if index in [27,80,119]:evidence+=' 有疊穿，以畫面主要套頭針織衫為目標，不標內搭或披肩。'
  if index==126:evidence+=' 為背面視角。'
  annotations.append({'id':f'expansion-1-{index:03d}','candidateIndex':index,'name':r['name'],'image':r['url'].lstrip('/'),'sourcePath':r['path'],'sha256':r['sha256'],'productGroup':r['group'],'sourceSplit':'train','fields':{'category':'上衣','subtype':subtype,'sleeveLength':sleeve,'topLength':'未設定','fit':'未設定','thickness':'未設定','waist':'未設定','silhouette':'未設定','bottomLength':'未設定','layering':'不可套疊','occasions':[]},'supervisionMask':{'subtype':True,'sleeveLength':True,'topLength':False},'unknownReasons':{'topLength':'本批優先核對細分類與袖長，未獨立標註衣長。'},'evidence':evidence,'reviewStatus':'assistant-visual-reviewed-awaiting-user-confirmation','humanConfirmed':False,'plannedUse':'augmentation-candidate-only; original pilot validation/test unchanged'})
assert len({r['sha256'] for r in annotations})==len(annotations)
assert not {r['productGroup'] for r in annotations}&{r['productGroup'] for r in pilot['records']}
testHashes={r['sha256'] for r in v7['external']};assert not {r['sha256'] for r in annotations}&testHashes
summary={'newCount':len(annotations),'subtypes':dict(Counter(r['fields']['subtype'] for r in annotations)),'sleeves':dict(Counter(r['fields']['sleeveLength'] for r in annotations)),'nearPilotHeldForReview':len(near),'userConfirmed':0,'originalPilotPartitionsChanged':False,'testImagesUsed':0,'trainingPerformed':False,'siteModelChanged':False}
(OUT/'annotations.json').write_text(json.dumps({'schema':'yixu-detail-pilot-v1','summary':summary,'records':annotations,'similarToPilotExcluded':near},ensure_ascii=False,indent=2),encoding='utf8')
cards=[]
for r in annotations:
 cards.append(f'<article><h2>#{r["candidateIndex"]} {html.escape(r["name"])}</h2><a href="../../{html.escape(r["image"])}"><img loading="lazy" src="../../{html.escape(r["image"])}"></a><p><b>{r["fields"]["subtype"]} · {r["fields"]["sleeveLength"]}</b></p><p>{html.escape(r["evidence"])}</p></article>')
counts='、'.join(f'{k} {v} 件' for k,v in summary['subtypes'].items())
page=f'''<!doctype html><meta charset="utf-8"><title>細項補標第一批</title><style>body{{font:16px/1.7 system-ui;background:#f6f1e8;color:#33291e;margin:24px}}main{{display:grid;grid-template-columns:repeat(auto-fit,minmax(290px,1fr));gap:20px}}article{{background:white;padding:16px;border:1px solid #dfd5c5;border-radius:10px}}h2{{font-size:15px;overflow-wrap:anywhere}}img{{width:100%;height:320px;object-fit:contain}}p{{font-size:14px}}</style><h1>現有 train 圖片補標</h1><p>新增 {len(annotations)} 件：{counts}。全部來自 train 的不同偵測群組，避開前50件群組與近似圖；不代表已證明來源或商品完全獨立。</p><p>本批為助理視覺初標，尚待使用者確認；未訓練或接入網站。沿用上一輪凍結驗證／測試分區，之後新增細項類別若在舊測試缺席，必須另建立該類驗證，不宣稱已有完整測試覆蓋。</p><p>厚薄、鬆緊、場合仍未知；衣長、下身長度與腰位不在本批訓練目標。<a href="annotations.json">完整標註資料</a></p><main>{''.join(cards)}</main>'''
(OUT/'report.html').write_text(page,encoding='utf8')
print(json.dumps(summary,ensure_ascii=True,indent=2))
