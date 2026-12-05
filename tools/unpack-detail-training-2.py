import base64,hashlib,html,json
from pathlib import Path
ROOT=Path(__file__).resolve().parents[1];run=ROOT/'training/detail-pilot-run-2';raw=(run/'manifest.json').read_bytes();m=json.loads(raw)
a=json.loads((run/'trained-artifacts.json').read_text(encoding='utf8'));report=a['report'];assert report['manifestHash']==hashlib.sha256(raw).hexdigest() and report['testUsedForSelection'] is False
old=json.loads((ROOT/'training/detail-pilot-run-1/summary.json').read_text(encoding='utf8'));summary={};sections=[]
for field,artifact in a['artifacts'].items():
 assert artifact['metadata']['labels']==m['tasks'][field]['labels'] and artifact['metadata']['automaticUse'] is False
 r=report['reports'][field];truth={x['id']:x for x in m['records'] if x['split']=='test' and x['labels'][field]}
 assert set(truth)=={x['id'] for x in r['results']} and len(truth)==r['test']['count']
 assert all(x['expected']==truth[x['id']]['labels'][field] for x in r['results'])
 for split in ['train','validation','test']:assert r['counts'][split]==sum(x['split']==split and bool(x['labels'][field]) for x in m['records'])
 dest=run/'models'/field;dest.mkdir(parents=True,exist_ok=True);weights=base64.b64decode(artifact['weightsBase64'],validate=True);assert len(weights)>1000000
 for key in ['model','metadata']:(dest/(key+'.json')).write_text(json.dumps(artifact[key],ensure_ascii=False,separators=(',',':')),encoding='utf8')
 (dest/'weights.bin').write_bytes(weights)
 legacy=[x for x in r['results'] if x['id'] in m['legacyTestIds'][field]];correct=sum(x['expected']==x['predicted'] for x in legacy)
 summary[field]={'counts':r['counts'],'testCorrect':r['test']['correct'],'testCount':r['test']['count'],'macroF1':r['test']['macroF1'],'sameLegacySubset':{'correct':correct,'count':len(legacy),'previousCorrect':old['tasks'][field]['testCorrect']},'excluded':r['excluded'],'weightsSha256':hashlib.sha256(weights).hexdigest()}
 name='細分類' if field=='subtype' else '袖長'
 table=''.join(f'<tr><td>{html.escape(p["label"])}</td><td>{p["correct"]}/{p["support"]}</td><td>{p["precision"]:.1%}</td><td>{p["recall"]:.1%}</td></tr>' for p in r['test']['perClass'])
 errors=[]
 for x in r['results']:
  if x['predicted']==x['expected']:continue
  src=truth[x['id']];errors.append(f'<article><img loading="lazy" src="../../{html.escape(src["image"])}"><p>{html.escape(src["name"])}</p><p>標註：{html.escape(x["expected"])}<br>預測：{html.escape(x["predicted"])}</p></article>')
 sections.append(f'<h2>{name}</h2><p>訓練／驗證／測試：{r["counts"]["train"]}／{r["counts"]["validation"]}／{r["counts"]["test"]}；最佳輪次 {r["training"]["bestEpoch"]}。完整測試答對 {r["test"]["correct"]}/{r["test"]["count"]}，宏 F1 {r["test"]["macroF1"]:.1%}。</p><p>相同舊測試子集：本輪 {correct}/{len(legacy)}，前輪 {old["tasks"][field]["testCorrect"]}/{old["tasks"][field]["testCount"]}。新模型輸出類別數較多；完整測試件數也不同，不直接比較前後完整正確率。</p><table><tr><th>標籤</th><th>答對／件數</th><th>精確率</th><th>召回率</th></tr>{table}</table><h3>錯誤圖片</h3><div class="grid">'+(''.join(errors) or '<p>本次小型測試無錯誤，仍不足以保證新來源表現。</p>')+'</div>')
(run/'training-report.json').write_text(json.dumps(report,ensure_ascii=False,indent=2),encoding='utf8')
(run/'summary.json').write_text(json.dumps({'tasks':summary,'reviewedPhotos':98,'siteModelChanged':False,'hoodTrained':False,'limitations':m['limitations']},ensure_ascii=False,indent=2),encoding='utf8')
page='''<!doctype html><meta charset="utf-8"><title>第二輪細項訓練報告</title><style>body{max-width:1100px;margin:32px auto;padding:24px;background:#f6f1e8;color:#33291e;font:16px/1.8 system-ui}td,th{border:1px solid #d8c9b2;padding:8px 16px}table{border-collapse:collapse}.grid{display:flex;flex-wrap:wrap;gap:16px}article{background:white;padding:12px;width:280px}img{width:100%;height:260px;object-fit:contain}</style><h1>第二輪細分類與袖長訓練</h1><p>使用98件已確認標註，未知欄位不參與訓練。帽T與大學T分開；舊50件分區及標註保留，新照片按同款／近似群組切出驗證與測試。只用驗證集選最佳輪次，沒有按測試結果再調參。</p><p>細分類現在涵蓋T恤、大學T、背心、針織衫、短褲、裙子、長褲、其他外套。袖長涵蓋無袖、短袖、長袖。</p>'''+''.join(sections)+'''<h2>未涵蓋與目前狀態</h2><p>帽T2件、針織外套1件、其他上衣2件沒有足夠分組覆蓋，不作為細分類輸出。獨立有無連帽欄位僅有2件有帽，這輪不訓練連帽模型。衣長、下身長度與腰位也未訓練。</p><p>這仍是小量、來源非獨立的試訓練，舊測試是重複使用的回歸子集；每類測試僅少量照片，不能宣稱可靠泛化。候選權重已保存，尚未自動接入網站，網站仍用v7大分類。</p><p><a href="manifest.json">分組與標籤</a> · <a href="verification.json">資料檢查</a> · <a href="summary.json">摘要</a> · <a href="training-report.json">完整訓練紀錄</a></p>'''
(run/'report.html').write_text(page,encoding='utf8');print(json.dumps(summary,ensure_ascii=True,indent=2))
