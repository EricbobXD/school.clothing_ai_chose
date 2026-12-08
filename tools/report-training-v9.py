"""Attach measured results and verification evidence to the v9 report."""
import json
from pathlib import Path
ROOT=Path(__file__).resolve().parents[1];RUN=ROOT/'training/garment-v9-20261207'
r=json.loads((RUN/'training-report.json').read_text(encoding='utf-8'))
verify=json.loads((RUN/'roundtrip-verification.json').read_text(encoding='utf-8'))
assert not r['deploymentApproved'] and not r['testUsedForSelection']
assert all(not m['changedPredictions'] and m['maxScoreDelta']<1e-5 for m in verify['models'].values())
fmt=lambda n:f'{n*100:.1f}%'
v7=r['baselineValidation'];v9=r['training']['validationMetrics'];b=r['baselineRegression'];c=r['candidateRegression']
lines=['## 結果','', '| 同一流程比較 | v7 | v9 |','| --- | ---: | ---: |',
 f"| 修訂標註驗證集（256 張） | {v7['correct']}/256 · {fmt(v7['accuracy'])} | {v9['correct']}/256 · {fmt(v9['accuracy'])} |",
 f"| 驗證 macro F1 | {v7['macroF1']:.4f} | {v9['macroF1']:.4f} |",
 f"| 既有回歸集（101 張） | {b['correct']}/101 · {fmt(b['accuracy'])} | {c['correct']}/101 · {fmt(c['accuracy'])} |",
 '', '| 回歸類別 | v7 精確率／召回率 | v9 精確率／召回率 |','| --- | ---: | ---: |']
for old,new in zip(b['perClass'],c['perClass']):
 assert old['label']==new['label']
 lines.append(f"| {old['label']}（{old['support']}） | {fmt(old['precision'])}／{fmt(old['recall'])} | {fmt(new['precision'])}／{fmt(new['recall'])} |")
lines += ['',f"最佳 checkpoint 為第 {r['training']['bestEpoch']} 輪；實際訓練 {len(r['training']['epochs'])} 輪。",'',
 '匯出後以全新瀏覽器載入 v7、v9，再跑 101 張：兩者預測均與訓練時一致，分數最大差異皆小於 1e-5。189 項既有單元測試通過；網站 v7 凍結檔案與盲測候選雜湊核對未變。', '',
 '各類完整計數、precision、recall、F1、混淆矩陣與逐張分數：`training/garment-v9-20261207/training-report.json`。可部署前仍須完成新來源保留盲測與拒判評估；本次沒有將候選接入網站。']
doc=ROOT/'docs/verification/garment-v9-20261207.md';text=doc.read_text(encoding='utf-8').split('## 結果')[0];doc.write_text(text+'\n'.join(lines)+'\n',encoding='utf-8')
print(json.dumps({'validation':{'v7':v7['accuracy'],'v9':v9['accuracy']},'regression':{'v7':b['correct'],'v9':c['correct']},'roundtrip':verify['models'],'deploymentApproved':False},ensure_ascii=False))
