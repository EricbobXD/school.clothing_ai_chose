import html,json
from pathlib import Path
from collections import Counter
ROOT=Path(__file__).resolve().parents[1];run=ROOT/'training/garment-v6-20261202'
r=json.loads((run/'training-report.json').read_text(encoding='utf8'))
m=json.loads((run/'manifest.json').read_text(encoding='utf8'))
names={'Pant.short':'短褲','Pant.default':'長褲','Pant.skirt':'裙子','Shose':'鞋子','Shirt.outside':'外套','Shirt.default':'上衣','Other.decoration':'配件'}
bysha={x['sha256']:x for x in m['external']}
e=r['external'];bad=[x for x in e['results'] if x['assessment']['accepted'] and x['expectedCategory']!=x['predictedCategory']]
cards=[]
for x in bad:
 src=(ROOT/bysha[x['sha256']]['url'].lstrip('/')).relative_to(ROOT)
 cards.append(f'<article><img src="../../{html.escape(src.as_posix())}"><p>{html.escape(x["name"])}</p><p>既有標註：{names[x["expected"]]} → 預測：{names[x["predicted"]]}</p></article>')
summary={'candidate':'garment-v6','activeModel':'garment-v3','addedTrainingImages':209,'quarantinedNewImages':147,'existingSkirtTotal':149,'existingSkirtTrain':105,'train':873,'validation':71,'calibration':73,'heldout':144,'external':101,'externalCategoryCorrect':e['categoryCorrect'],'externalFineLabelCorrect':e['correct'],'acceptedSuggestions':e['accepted'],'acceptedCategoryCorrect':e['acceptedCategoryCorrect'],'activeModelChanged':False,'independentNewTestSet':False}
(run/'result-summary.json').write_text(json.dumps(summary,ensure_ascii=False,indent=2),encoding='utf8')
table=''.join(f'<tr><td>{names[label]}</td><td>{counts.get("train",0)}</td><td>{counts.get("validation",0)}</td><td>{counts.get("calibration",0)}</td><td>{counts.get("test",0)}</td></tr>' for label,counts in m['counts'].items())
page=f'''<!doctype html><meta charset="utf-8"><title>衣序 v6 訓練報告</title><style>body{{max-width:1000px;margin:32px auto;padding:24px;background:#f4f0e8;color:#342a1e;font:16px/1.7 system-ui}}table{{border-collapse:collapse;background:white}}td,th{{border:1px solid #d7cbb7;padding:8px 16px}}.grid{{display:flex;flex-wrap:wrap;gap:16px}}article{{background:white;padding:12px;width:260px}}img{{width:100%;height:220px;object-fit:contain}}</style><h1>衣序 v6 候選模型訓練報告</h1><p>加入 209 張已初步確認的新照片：上衣 77、短褲 92、鞋子 40。147 張連同有疑義的同組照片暫時排除。裙子既有 149 張仍保留，其中 105 張訓練；新增裙子資料夾的 11 張其實是短褲，不代表既有裙子不可用。</p><h2>分區與分組</h2><p>保留原 952 張分區；新增照片依保守同款群組整組放入訓練區，不建立新的獨立測試集。含待審照片或接近保留測試的整組排除。來源與商品身分未完全確認，相似度與人工分組不能保證完全沒有同款遺漏。</p><table><tr><th>類別</th><th>訓練</th><th>驗證</th><th>校準</th><th>保留測試</th></tr>{table}</table><h2>訓練結果</h2><p>以驗證集宏 F1 選出七分類單階段模型；校準集只調整信心分數與門檻。873 張訓練、71 張驗證、73 張校準。模型與權重已輸出並驗證。</p><p>101 張既有回歸集：大分類 {e['categoryCorrect']}/101；細分類 {e['correct']}/101；校準後可提出建議 {e['accepted']} 次，其中大分類正確 {e['acceptedCategoryCorrect']} 次（{e['acceptedCategoryCorrect']/e['accepted']:.1%}）。144 張保留集大分類 {r['heldout']['categoryCorrect']}/144。</p><p>101 張已被多輪評估，屬回歸集；144 張來源保留集亦有 v3 歷史接觸，均不能宣稱為全新、來源獨立的泛化成績。既有標註為維持比較而保留，v2 規則的開襟上衣差異需另外追蹤。</p><h2>校準後仍錯誤的建議</h2><div class="grid">{''.join(cards)}</div><h2>目前狀態與下一步</h2><p>網站仍使用 v3；未自動部署或取代。v6 在既有回歸集大分類較 v3 的 76/101 增加 4 張，但仍有 5 次錯誤建議，鞋子與配件校準支援不足，暫不建議全面取代。</p><p>下一步補足各類獨立校準商品，優先處理上衣／外套混淆與褲長界線，再用新來源資料驗證。裙子照片可後續增加來源多樣性，不是本輪訓練的阻擋條件。</p><p><a href="../incoming-20261202/review.html">逐張初審紀錄</a> · <a href="manifest.json">凍結分組與排除名單</a> · <a href="verification.json">資料完整性檢查</a> · <a href="training-report.json">完整訓練指標</a></p>'''
(run/'report.html').write_text(page,encoding='utf8')
print(json.dumps(summary,ensure_ascii=True))
