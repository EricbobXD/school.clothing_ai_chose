"""Verify locked experiment provenance and report measured results without tuning."""
import hashlib,json
from pathlib import Path
ROOT=Path(__file__).resolve().parents[1];BASE=ROOT/'training/blindset-human-v1-20261207';OUT=BASE/'evaluation-v7-v9'
read=lambda p:json.loads(p.read_text(encoding='utf-8'))
sha=lambda p:hashlib.sha256(p.read_bytes()).hexdigest()
plan=read(OUT/'predeclared-plan.json');lock=read(OUT/'policies-locked-before-holdout.json');summary=read(OUT/'summary.json');sealed=read(BASE/'sealed-digest.json')
assert sha(OUT/'predeclared-plan.json')==lock['planSha256']
assert sha(BASE/'manifest.json')==plan['manifestSha256']
assert sealed['datasetDigest']==plan['datasetDigest']==lock['datasetDigest']==summary['datasetDigest']
for name,digest in lock['files'].items():assert sha(OUT/name)==digest
for key,folder in [('v7','training/frozen-garment-v7/model'),('v9','training/garment-v9-20261207/model')]:
 for name,digest in plan['models'][key].items():assert sha(ROOT/folder/name)==digest
 raw=read(OUT/(key+'-holdout-raw.json'));pol=read(OUT/(key+'-holdout-policy.json'));cal=read(OUT/(key+'-calibration.json'))
 assert cal['split']=='calibration' and raw['split']=='holdout' and len(raw['predictions'])==110
 assert raw['createdAt']>lock['createdAt'] and cal['createdAt']<lock['createdAt']
 assert cal['modelDigest']==pol['policy']['modelDigest']==raw['modelDigest']
 assert raw['pipelineDigest']==plan['pipelineDigest']
 holdout_groups={g for r in raw['predictions'] for g in [r['sourceGroup'],*r.get('productGroups',[])]}
 assert not holdout_groups&set(pol['policy']['calibrationGroups'])
 assert {r['id'] for r in cal['predictions']}.isdisjoint(r['id'] for r in raw['predictions'])
 assert pol['predictions']==raw['predictions']
frozen=read(ROOT/'docs/verification/frozen-v7.json')
assert all(sha(ROOT/r['source'])==r['sha256'] for r in frozen['files'])
percent=lambda x:'—' if x is None else f'{x*100:.1f}%'
lines=['# v7／v9 校準與保留區評測（2026-12-07）','',
 '**已完成先校準、鎖定門檻，再評測保留區。v9 有有限改善，但可靠度與覆蓋率不足，網站仍保留 v7，兩份新門檻均未部署。**','',
 '## 執行與隔離','',
 '使用封存 191 張版本，81 張 calibration、110 張 holdout（其中單品 85、非衣物 12、多件照 13）。v7 與 v9 各只對 holdout 推論一次；原始分數保存後，再由相同分數套用各自政策，沒有重跑推論來挑結果。','',
 '校準前固定：precision 目標 90%、每類至少 10 個校準正例、至少接受 6 張、score 網格 0.75／0.8／0.85／0.9／0.925／0.95／0.975／0.99，margin 網格 0.1／0.15／0.2／0.3／0.4。僅使用模型既有溫度設定，未另擬合溫度或訓練權重。','',
 '兩個模型的校準報告與政策均在第一次 holdout 推論之前鎖定 SHA。事後驗證模型、前處理、清單、政策均未變；校準與保留區沒有共用照片或已知來源／商品群組。','',
 '## 整體結果','',
 '| 指標 | v7 | v9 |','| --- | ---: | ---: |']
models=summary['models']
for title,mode,field in [('單品 top-1 正確率（85 張）','raw','top1Accuracy'),('未拒判時整體建議正確率（110 張含負例）','raw','acceptedAccuracy'),('拒判後已接受建議的正確率','policy','acceptedAccuracy'),('全部輸入的接受比例 coverage','policy','coverage'),('真實單品的接受比例 garmentCoverage','policy','garmentCoverage')]:
 lines.append('| '+title+' | '+' | '.join(percent(models[k][mode][field]) for k in ['v7','v9'])+' |')
lines+=['| 接受／全部輸入 | 12/110 | 31/110 |','| 正確／已接受 | 8/12 | 22/31 |','',
 '「單品 top-1」只計 85 張有正確衣物類別的照片；「建議正確率」把非衣物與多件照被錯收也計為錯誤，兩者分母不同。提高拒判後正確率不代表涵蓋更多使用者輸入。','',
 '## 來源分開看','',
 '| 保留區來源 | v7 單品 top-1 | v9 單品 top-1 | v7 政策正確／接受 | v9 政策正確／接受 | v7／v9 coverage |','| --- | ---: | ---: | ---: | ---: | ---: |']
for cohort,label in [('external-public','外部公開來源（69 張；單品 45）'),('untrained-contributor','CC0 未訓練投稿者（41 張；單品 40）')]:
 a=models['v7']['cohorts'][cohort];b=models['v9']['cohorts'][cohort]
 correct=lambda r:round(r['acceptedAccuracy']*r['acceptedCount']) if r['acceptedAccuracy'] is not None else 0
 lines.append(f"| {label} | {percent(a['raw']['top1Accuracy'])} | {percent(b['raw']['top1Accuracy'])} | {correct(a['policy'])}/{a['policy']['acceptedCount']}（{percent(a['policy']['acceptedAccuracy'])}） | {correct(b['policy'])}/{b['policy']['acceptedCount']}（{percent(b['policy']['acceptedAccuracy'])}） | {percent(a['policy']['coverage'])}／{percent(b['policy']['coverage'])} |")
lines+=['','v9 在外部來源的已接受建議僅 8/16 正確；同資料集投稿者則為 14/15。後者與訓練補圖共用 CC0 資料集，不能把這個較高比例當成跨資料集可靠度，且樣本很少。','',
 '## 單品各類：原始分類（未拒判）','',
 '| 類別（真實張數） | v7 精確率／召回率 | v9 精確率／召回率 |','| --- | ---: | ---: |']
for a,b in zip(models['v7']['raw']['perClass'],models['v9']['raw']['perClass']):
 lines.append(f"| {a['label']}（{a['support']}） | {percent(a['precision'])}／{percent(a['recall'])} | {percent(b['precision'])}／{percent(b['recall'])} |")
lines+=['','精確率包含非衣物／多件照被誤判成該類造成的錯誤。v9 上衣召回率提高，但下身與配件召回率下降。原始成對分類為 10 張由錯變對、6 張由對變錯，淨增加 4 張；這是小樣本差異，不能宣稱穩定全面優勝。','',
 '## 固定政策與拒判','',
 '| 類別 | v7 校準政策 | v9 校準政策 |','| --- | --- | --- |']
for label in ['Bottom','Shoes','Outer','Top','Accessory']:
 cells=[]
 for key in ['v7','v9']:
  rule=models[key]['policyRules'][label]
  cells.append('manualOnly：未找到達標門檻' if rule['manualOnly'] else f"score ≥ {rule['minScore']}、margin ≥ {rule['minMargin']}；校準 {rule['correct']}/{rule['accepted']}")
 lines.append('| '+label+' | '+' | '.join(cells)+' |')
lines+=['','manualOnly 在這次模擬政策中表示不自動提供分類建議、交由人工選擇，並未修改網站實際行為。校準達標不是保留區準確率保證：兩模型的下身政策在保留區均為 8/12 正確；v9 上衣為 14/19 正確。','',
 '| 拒判後負例 | v7 錯收／總數 | v9 錯收／總數 |','| --- | ---: | ---: |']
for a,b in zip(models['v7']['policy']['ood'],models['v9']['policy']['ood']):
 lines.append(f"| {a['label']} | {a['falseAccepted']}/{a['count']}（{percent(a['falseAcceptanceRate'])}） | {b['falseAccepted']}/{b['count']}（{percent(b['falseAcceptanceRate'])}） |")
lines+=['','未加拒判政策時，兩個模型都接受全部負例。v7 政策對 12 張非衣物零錯收，不能理解為已證明任何非衣物都能拒判；它同時只接受全部輸入的 10.9%。','',
 '## 決策與下一步','',
 '- 不部署 v9 或這批政策。v9 有小幅分類改善，但政策總正確率只有 71.0%、外部來源只有 50.0%，且鞋子、外套、配件仍需 manualOnly。','- 優先處理單一衣物目標／多件／非衣物的前置判定與來源差異，再評估分類頭；不要只調低門檻增加覆蓋率。','- 後續研究「僅修訂標註」與「修訂＋補圖」時，先固定對照設定，使用新的獨立盲測；本輪不能拆解標註與補圖各自效果。','- 此 holdout 現已看過結果，後續可作回歸，不能再當未見盲測反覆選參數；照片仍維持訓練禁用。','',
 '## 證據檔案','',
 '本機 `training/blindset-human-v1-20261207/evaluation-v7-v9/` 保存預先計畫、校準報告、各自政策、推論前政策鎖定雜湊、兩模型各一份原始 holdout 報告、由相同分數衍生的政策報告、成對比較及摘要。完整 7×6 混淆矩陣（含 Reject）、各類 precision／recall、情境與來源分組均在報告 JSON 中。','',
 '驗證：189 項既有測試通過；鎖定檔案與模型、清單、前處理雜湊核對通過；兩政策的校準群組與 holdout 無交集；政策報告使用與原始報告完全相同的逐張預測分數；凍結 v7 網站來源檔未變。']
if (ROOT/'training/input-suitability-audit-20261207/audit.json').exists():
 lines[1:1]=['','後續診斷發現部分單件／多件標註疑義，且來源比較包含類別與負例比例差異。原分數與封存答案保持不變；限制及改善入口見 [輸入適用性診斷](input-suitability-next-20261207.md)。多件錯收數據應解讀為相對於該版答案，不能忽略標註疑義。']
(ROOT/'docs/verification/blind-evaluation-v7-v9-20261207.md').write_text('\n'.join(lines)+'\n',encoding='utf-8')
observation={'datasetDigest':sealed['datasetDigest'],'status':'holdout-observed-once-per-model','models':['v7','v9'],'futureUse':'regression only after further development; never training','deploymentApproved':False,'websiteModel':'v7'}
(BASE/'holdout-observation-status.json').write_text(json.dumps(observation,indent=2),encoding='utf-8')
print(json.dumps({'verified':True,'report':'docs/verification/blind-evaluation-v7-v9-20261207.md','holdoutObserved':True,'deploymentApproved':False}))
