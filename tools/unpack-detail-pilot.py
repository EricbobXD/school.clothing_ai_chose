import base64,hashlib,html,json
from pathlib import Path
ROOT=Path(__file__).resolve().parents[1];run=ROOT/'training/detail-pilot-run-1'
manifestBytes=(run/'manifest.json').read_bytes();m=json.loads(manifestBytes);a=json.loads((run/'trained-artifacts.json').read_text(encoding='utf8'));report=a['report']
assert report['manifestHash']==hashlib.sha256(manifestBytes).hexdigest() and report['testUsedForSelection'] is False
summary={};sections=[]
for field,artifact in a['artifacts'].items():
 assert artifact['metadata']['labels']==m['tasks'][field]['labels'] and artifact['metadata']['automaticUse'] is False
 r=report['reports'][field];expected={x['id']:x for x in m['records'] if x['split']=='test' and x['labels'][field]}
 assert {x['id'] for x in r['results']}==set(expected)
 assert r['test']['count']==len(expected)
 assert all(x['expected']==expected[x['id']]['labels'][field] for x in r['results'])
 out=run/'models'/field;out.mkdir(parents=True,exist_ok=True)
 weights=base64.b64decode(artifact['weightsBase64'],validate=True);assert len(weights)>1000000
 for key in ['model','metadata']:(out/(key+'.json')).write_text(json.dumps(artifact[key],ensure_ascii=False,separators=(',',':')),encoding='utf8')
 (out/'weights.bin').write_bytes(weights)
 summary[field]={'counts':r['counts'],'testCorrect':r['test']['correct'],'testCount':r['test']['count'],'macroF1':r['test']['macroF1'],'excludedLabels':r['excluded'],'modelWeightsSha256':hashlib.sha256(weights).hexdigest()}
 rows=''.join(f'<tr><td>{html.escape(x["label"])}</td><td>{x["correct"]}/{x["support"]}</td><td>{x["recall"]:.1%}</td></tr>' for x in r['test']['perClass'])
 errors=[]
 for x in r['results']:
  if x['expected']==x['predicted']:continue
  source=expected[x['id']];errors.append(f'<article><img src="../../{html.escape(source["image"])}"><p>#{source["index"]} {html.escape(source["name"])}</p><p>標註：{html.escape(x["expected"])}<br>預測：{html.escape(x["predicted"])}</p></article>')
 name='細分類' if field=='subtype' else '袖長'
 sections.append(f'<h2>{name}</h2><p>訓練 {r["counts"]["train"]}、驗證 {r["counts"]["validation"]}、內部測試 {r["counts"]["test"]}；最佳輪次 {r["training"]["bestEpoch"]}。測試答對 {r["test"]["correct"]}/{r["test"]["count"]}，宏 F1 {r["test"]["macroF1"]:.1%}。</p><table><tr><th>標籤</th><th>答對／件數</th><th>召回率</th></tr>{rows}</table><h3>測試錯誤</h3><div class="grid">'+(''.join(errors) or '<p>本次小型測試沒有錯誤；不代表對新來源可靠。</p>')+'</div>')
(run/'training-report.json').write_text(json.dumps(report,ensure_ascii=False,indent=2),encoding='utf8')
(run/'summary.json').write_text(json.dumps({'tasks':summary,'siteModelChanged':False,'sampleCount':50,'limitations':m['limitations']},ensure_ascii=False,indent=2),encoding='utf8')
page='''<!doctype html><meta charset="utf-8"><title>細分類與袖長試訓練報告</title><style>body{max-width:1100px;margin:32px auto;padding:24px;background:#f6f1e8;color:#33291e;font:16px/1.8 system-ui}table{border-collapse:collapse}td,th{border:1px solid #d8c9b2;padding:8px 16px}.grid{display:flex;flex-wrap:wrap;gap:16px}article{width:280px;background:white;padding:12px}img{width:100%;height:250px;object-fit:contain}</style><h1>50 件細項試訓練結果</h1><p>使用者已確認標註。全體同款群組固定切為30件訓練、10件驗證、10件內部測試，兩個任務共用分區。未知值及少於3件的標籤不當作負例。任務實際件數因已知標籤不同而異。</p><p>固定既有影像骨幹、完整圖片縮放至224×224，再分別訓練小型分類頭。只用驗證集選輪次，測試在固定最佳權重後評估一次；沒有依測試再調門檻。</p>'''+''.join(sections)+'''<h2>限制與下一步</h2><p>細分類僅涵蓋T恤、背心、短褲、裙子、長褲、其他外套。外套樣本只有「其他外套」，不能辨識針織／西裝／風衣等細項。袖長僅涵蓋無袖／長袖，短袖2件未訓練；帽T2件、其他上衣2件、針織衫1件也未訓練。</p><p>每類內部測試僅1至數件，不能作可靠泛化精度；先前同款分組不保證完全正確。候選模型只保存在本機訓練資料夾，沒有接入網站。網站仍以v7自動大分類，細項人工確認。</p><p>下一輪優先補短袖、帽T、針織衫與不同外套細項；衣長、下身長度補量，腰位暫不訓練。<a href="manifest.json">凍結分組與標籤</a> · <a href="verification.json">分區驗證</a> · <a href="training-report.json">完整訓練紀錄</a></p>'''
(run/'report.html').write_text(page,encoding='utf8')
print(json.dumps(summary,ensure_ascii=True,indent=2))
