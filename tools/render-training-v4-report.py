import csv,html,json
from pathlib import Path
ROOT=Path(__file__).resolve().parents[1];run=ROOT/'training/garment-v4-20261201'
r=json.loads((run/'training-report.json').read_text(encoding='utf8'));m=json.loads((run/'manifest.json').read_text(encoding='utf8'));s=json.loads((run/'dataset-summary.json').read_text(encoding='utf8'))
names={'Pant.short':'短褲','Pant.default':'長褲','Pant.skirt':'裙子','Shose':'鞋子','Shirt.outside':'外套','Shirt.default':'上衣','Other.decoration':'配件'}
(run/'label-map.json').write_text(json.dumps(names,ensure_ascii=False,indent=2),encoding='utf8')
with (run/'labels.csv').open('w',encoding='utf-8-sig',newline='') as f:
 w=csv.writer(f);w.writerow(['split','cohort','label','中文分類','group','sha256','original_path','copy_url'])
 for x in m['records']+m['external']:w.writerow([x['split'],x.get('cohort','source-pool'),x['label'],names[x['label']],x.get('group',''),x['sha256'],x['path'],x['url']])
e=html.escape
p=['<!doctype html><html lang="zh-Hant"><meta charset="utf-8"><title>更新測試集與訓練流程比較</title><style>body{max-width:1120px;margin:32px auto;padding:24px;font:16px system-ui;line-height:1.7;background:#faf8f4;color:#392f24}table{border-collapse:collapse;width:100%}td,th{border:1px solid #d9cebc;padding:9px;text-align:left}.gallery{display:grid;grid-template-columns:repeat(auto-fit,minmax(220px,1fr));gap:16px}.item{background:white;padding:14px;border:1px solid #d9cebc;border-radius:10px}.item img{width:100%;height:200px;object-fit:contain}code{overflow-wrap:anywhere}h2{margin-top:36px}</style><h1>更新測試集與訓練流程比較</h1><p>2026-12-01 · 網站仍使用 v3；v4 只保留為候選。原始 Downloads 圖片未刪除、移動、改名或改標。</p><h2>固定資料切分</h2><p>外部 101 張包含原 63 張回歸測資與新增 38 張鞋子，沒有發現完全重複、解碼像素相同或達到 pHash≤6 門檻的訓練重疊。未識別的同商品其他角度仍可能存在。毛衣資料夾內兩張鋪棉外套沿用先前人工外套標籤，不依資料夾名稱覆蓋。</p><table><tr><th>分類</th><th>訓練</th><th>驗證</th><th>保留測試</th></tr>']
for label,c in m['counts'].items():p.append(f'<tr><td>{names[label]} ({label})</td><td>{c.get("train",0)}</td><td>{c.get("validation",0)}</td><td>{c.get("test",0)}</td></tr>')
p+=['</table><p><b>共 664 張訓練、144 張驗證、144 張來源保留測試。</b>額外隔離 2 張跨標籤近似圖。SHA256 與已識別近似群組在三個集合間沒有交集。來源保留測試曾被 v3 訓練或驗證看過，只能評估這次重新切分後的模型；不能用來證明 v3 泛化能力。101 張外部圖完全不參與本輪訓練或模型選擇。</p><h2>流程比較</h2><table><tr><th>方案</th><th>前處理／分類層</th><th>最佳輪次</th><th>驗證七分類</th><th>宏平均 F1</th></tr>']
for c in r['candidateReports']:
 cfg=c['config'];v=c['validationMetrics'];p.append(f'<tr><td>{e(cfg["name"])}</td><td>{e(cfg["preprocessing"])} · Dense {cfg["units"]} · Dropout {cfg["dropout"]} · L2 {cfg["l2"]}</td><td>{c["bestEpoch"]}</td><td>{v["correct"]}/{v["count"]}</td><td>{v["macroF1"]:.1%}</td></tr>')
p.append(f'</table><p>只依驗證宏平均 F1、再依驗證損失，選出 <b>{e(r["selected"])}</b>；保留完整衣物與正則化方案並未在這次驗證勝出。選定前沒有評估測試分數。</p><p>新增 Fisher–Yates 固定種子取樣、逐輪可重現洗牌、每類平衡、訓練照片才做水平翻轉、最佳權重與提前停止、依模型及資料指紋保存的 IndexedDB 特徵快取。前處理隨模型 metadata 保存，推論沿用同一規則；不假設修改設定一定改善結果。</p><h2>外部測試結果</h2><table><tr><th>項目</th><th>目前 v3</th><th>候選 v4</th></tr>')
for title,a,b in [('大分類',f'{r["previousExternal"]["categoryCorrect"]}/101',f'{r["external"]["categoryCorrect"]}/101'),('七分類',f'{r["previousExternal"]["correct"]}/101',f'{r["external"]["correct"]}/101'),('原 63 張大分類',f'{r["previousExternal"]["cohorts"]["legacy-63"]["categoryCorrect"]}/63',f'{r["external"]["cohorts"]["legacy-63"]["categoryCorrect"]}/63'),('新增鞋子',f'{r["previousExternal"]["cohorts"]["new-shoes-38"]["correct"]}/38',f'{r["external"]["cohorts"]["new-shoes-38"]["correct"]}/38'),('七分類宏平均 F1',f'{r["previousExternal"]["macroF1"]:.1%}',f'{r["external"]["macroF1"]:.1%}')]:p.append(f'<tr><td>{title}</td><td>{a}</td><td>{b}</td></tr>')
p.append(f'</table><p>v4 來源保留測試七分類 {r["heldout"]["correct"]}/{r["heldout"]["count"]}；但外部大分類少答對 3 張，因此未替換目前模型。宏平均有所改善，代表結果存在取捨，不能只宣稱整體更準。下一輪應補充不同來源與拍攝方式的單件衣物，尤其短褲、裙子、短袖及背心；目前較高的來源保留分數與較低的外部分數，顯示資料來源差異可能是重要因素。</p><h2>v4 外部錯誤圖片（供診斷，不再回頭調整本次模型）</h2><div class="gallery">')
byhash={x['sha256']:x for x in m['external']}
for x in r['external']['results']:
 if x['expected']==x['predicted']:continue
 source=byhash[x['sha256']];relative=source['url'].split('/training/garment-v4-20261201/',1)[1]
 p.append(f'<div class="item"><img src="{e(relative,quote=True)}" alt="{e(x["name"],quote=True)}"><p>{e(x["name"])}</p><b>標籤：{names[x["expected"]]}</b><br>預測：{names[x["predicted"]]}<br>{e(x.get("cohort",""))}</div>')
p.append('</div><h2>後續使用</h2><p>train/、validation/、test/ 與 external/ 已按七類建立副本；labels.csv 提供原檔、雜湊、群組與用途對照。manifest.json 與 dataset-summary.json 是固定切分依據。不要把 external/ 或 test/ 圖片加回同一輪訓練，也不要根據這份測試結果反覆挑參數。</p><p>參考：<a href="https://www.tensorflow.org/tutorials/structured_data/imbalanced_data">TensorFlow：資料切分與不平衡分類評估</a>、<a href="https://www.tensorflow.org/tutorials/images/data_augmentation">僅增強訓練資料</a>。</p></html>')
(run/'report.html').write_text(''.join(p),encoding='utf8')
summary=json.loads((ROOT/'docs/model-v4-training-report.json').read_text(encoding='utf8'));summary['activationDecision']={'activeModel':'garment-v3','candidate':'garment-v4','promoted':False,'reason':'External category accuracy 73/101 versus v3 76/101; candidate improves some macro metrics but is not an overall replacement'}
(ROOT/'docs/model-v4-training-report.json').write_text(json.dumps(summary,ensure_ascii=False,indent=2),encoding='utf8')
print('Saved report.html, label-map.json, labels.csv and activation decision')
