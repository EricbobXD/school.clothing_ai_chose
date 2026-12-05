"""Versioned visual revision: never rewrite frozen pilot models or old labels."""
import html,json
from pathlib import Path
from collections import Counter
ROOT=Path(__file__).resolve().parents[1];OUT=ROOT/'training/detail-expansion-1'
doc=json.loads((OUT/'annotations.json').read_text(encoding='utf8'));changed=[]
college={12,22,39,43,91};hoodies={131,134};unclear={44,52,69,106,122}
for r in doc['records']:
 old=r['fields']['subtype'];r['fields']['hood']='未設定';r['supervisionMask']['hood']=False
 if old!='帽T／大學T':
  r.update(humanConfirmed=True,reviewStatus='user-confirmed',confirmationEvidence='User reviewed expansion report: 看起來也沒問題');continue
 i=r['candidateIndex'];r['previousFields']=dict(r['fields']);r['previousFields']['subtype']=old
 if i in college:r['fields'].update(subtype='大學T',hood='無帽');reason='可見無連帽的套頭衛衣結構。'
 elif i in hoodies:r['fields'].update(subtype='帽T',hood='有帽');reason='可見連帽及套頭上衣結構。'
 elif i==83:r['fields'].update(category='外套',subtype='針織外套',hood='無帽');reason='前中鈕扣開襟延伸至下擺，應為針織外套，非套頭大學T。'
 elif i in unclear:
  r['fields'].update(subtype='未設定',hood='未設定' if i==122 else '無帽')
  reason='僅憑照片無法可靠區分Henley長袖T恤與衛衣，細分類不強填。' if i!=122 else '可見灰色帽子與內搭下擺，但不能確定帽子屬於黑色上衣或另一件內搭，連帽與細分類皆保留未知。'
 else:raise AssertionError(i)
 r['supervisionMask'].update(subtype=r['fields']['subtype']!='未設定',hood=r['fields']['hood']!='未設定')
 r['reviewStatus']='assistant-visual-revised-after-taxonomy-split';r['humanConfirmed']=False;r['revisionEvidence']=reason
 if not r['supervisionMask']['subtype']:r.setdefault('unknownReasons',{})['subtype']=reason
 if not r['supervisionMask']['hood']:r.setdefault('unknownReasons',{})['hood']=reason
 changed.append(r)
assert len(changed)==13 and not any(r['fields']['subtype']=='帽T／大學T' for r in doc['records'])
doc['schema']='yixu-detail-pilot-v2';doc['taxonomyVersion']='sweatshirt-hood-split-v1'
doc['summary'].update(userConfirmed=35,revisedAwaitingUserReview=13,subtypes=dict(Counter(r['fields']['subtype'] for r in doc['records'])),hoodRevisionCounts=dict(Counter(r['fields']['hood'] for r in changed)),trainingPerformed=False)
(OUT/'annotations-v2.json').write_text(json.dumps(doc,ensure_ascii=False,indent=2),encoding='utf8')
cards=[]
for r in changed:
 cards.append(f'<article><h2>#{r["candidateIndex"]} {html.escape(r["name"])}</h2><a href="../../{html.escape(r["image"])}"><img src="../../{html.escape(r["image"])}"></a><p><b>{r["fields"]["category"]}／{r["fields"]["subtype"]} · {r["fields"]["hood"]}</b></p><p>{html.escape(r["revisionEvidence"])}</p></article>')
summary={'revised':13,'subtypes':dict(Counter(r['fields']['subtype'] for r in changed)),'hood':dict(Counter(r['fields']['hood'] for r in changed)),'frozenPilotUnchanged':True,'trainingPerformed':False}
page=f'''<!doctype html><meta charset="utf-8"><title>13 件帽T與大學T拆分覆核</title><style>body{{font:16px/1.7 system-ui;background:#f6f1e8;color:#33291e;margin:24px}}main{{display:grid;grid-template-columns:repeat(auto-fit,minmax(300px,1fr));gap:20px}}article{{background:white;padding:16px;border:1px solid #dfd5c5;border-radius:10px}}h2{{font-size:15px;overflow-wrap:anywhere}}img{{width:100%;height:380px;object-fit:contain}}</style><h1>帽T／大學T逐張拆分</h1><p>13 件修訂：大學T 5、帽T 2、針織外套 1、細分類未設定 5。有帽 2、無帽 10、連帽未設定 1。這是拆分後的助理視覺修訂，尚未宣稱使用者逐張確認新標籤。</p><p>上衣與外套均新增獨立 hood 欄位；不根據舊合併標籤猜測有無帽。原版48件、凍結50件與既有模型保持不變，v2檔案保留修訂前資料。尚未重新訓練。<a href="annotations-v2.json">新版48件標註</a> · <a href="report.html">原48件覆核</a></p><main>{''.join(cards)}</main>'''
(OUT/'hood-split-report.html').write_text(page,encoding='utf8')
print(json.dumps(summary,ensure_ascii=True,indent=2))
