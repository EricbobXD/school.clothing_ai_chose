"""Read-only return acceptance and source-hold overlay; no splits or ML imports."""
import hashlib, importlib.util, json, re
from collections import Counter
from pathlib import Path

ROOT=Path(__file__).resolve().parents[1]
OUT=ROOT/'collaboration/intake-group63-20261211'
def read(p): return json.loads(p.read_text(encoding='utf-8-sig'))
def sha(p): return hashlib.sha256(p.read_bytes()).hexdigest()
def write(name,value): (OUT/name).write_text(json.dumps(value,ensure_ascii=False,indent=2),encoding='utf-8')
spec=importlib.util.spec_from_file_location('source_links',ROOT/'tools/crosscheck-source-links.py')
links=importlib.util.module_from_spec(spec);spec.loader.exec_module(links)
source=OUT/'requested-review-63.json'
assert sha(source)=='01311a8dfdd49fc71898b3c00c214e138298bd58064a61ea8341ecfd5c609a1a'
catalogue_file=ROOT/'training/input-suitability-labelled-78022c6a25bb/catalogue.json'
registry_file=ROOT/'docs/verification/blind-reserve-registry.json'
protected=read(ROOT/'collaboration/group-review-63-20261209/protected-hashes.json')
protected[str(source.relative_to(ROOT))]=sha(source)
before={p:sha(ROOT/p) for p in protected}
assert all(before[p]==v for p,v in protected.items())
rows=read(source)['items'];catalogue=read(catalogue_file)['items'];registry=read(registry_file)['items']
assert len(rows)==len(catalogue)==63 and len(registry)==804
audit=read(ROOT/'collaboration/group-audit-63-20261209-01311a8dfdd4/audit.json')
assert audit['counts']['structuralConflicts']==0 and audit['counts']['pendingItems']==63
metadata=read(OUT/'commons-148680043-metadata.json')['query']['pages']['148680043']
ext=metadata['imageinfo'][0]['extmetadata']
artist=ext['Artist']['value'];credit=ext.get('Credit',{}).get('value','')
urls=re.findall(r'https?://[^\s<>"\x27]+',artist+' '+credit)
assert any('flickr.com/people/54115831@N07' in x for x in urls)
evidence={'artistLinks':urls,'artist':artist}
reserve={r['id']:r for r in registry}
reserved_features={r['id']:links.features(r,evidence if r['id']=='commons-148680043' else None) for r in registry}
matches=[]
for row in rows:
 feature=links.features(row)
 for other in registry:
  reasons=links.compare(feature,reserved_features[other['id']])
  if reasons:matches.append({'id':row['id'],'reservedId':other['id'],'reasons':reasons})
strong=[m for m in matches if any(r['kind']=='same-account-or-author-profile' for r in m['reasons'])]
expected={'ov-1652ca5d-b29e-4414-bd55-039fd4f97950','ov-6405362e-6289-43f1-b6d1-ea6d88e6e0c7','ov-ad3d567e-aec0-4373-903e-6dbaa12bb2c5'}
held={m['id'] for m in strong}
assert held==expected
admitted=read(ROOT/'training/single-product-supplement-20261207/admitted-70-manifest.json')['items']
admitted_hashes={r['sha256'] for r in admitted}
by_id={r['id']:r for r in catalogue}
assert all(by_id[i]['sha256'] in admitted_hashes for i in held)
remaining=Counter(r['expected'] for r in catalogue if r['id'] not in held)
write('source-relations.json',{'comparedPairs':63*804,'matches':matches,'metadataSha256':sha(OUT/'commons-148680043-metadata.json'),'artist':artist,'artistAndCreditUrls':urls,'limitations':'僅核對現有作者、帳號、網址與既有雜湊；未全面反向搜圖，未重新計算所有pHash。沒有命中不等於來源獨立。'})
write('source-holds.json',{'schemaVersion':1,'status':'conservative-source-hold-not-label-change','catalogueSha256':sha(catalogue_file),'sourceReviewSha256':sha(source),'heldIds':sorted(held),'reason':'與804保留來源共用Flickr作者帳號54115831@N07；暫停開發使用，待維護者確認與歷史曝光追查。','sameAccountIsNotSameProduct':True,'historicalAdmitted70ExposureIds':sorted(held),'originalRecordsRemoved':False,'formalSplitsWritten':False,'approvedForTraining':False,'remainingCandidateCountsNotApproved':dict(remaining)})
receipt={'dateTaipei':'2026-12-11','submissionSha256':sha(source),'records':63,'structuralConflicts':0,'originalImagesVerified':63,'pendingGroupReviews':63,'fullyReviewedGroups':0,'sourcePairComparisons':63*804,'strongSourceConflictIds':sorted(held),'sourceHoldCount':len(held),'remainingCandidatesNotApproved':sum(remaining.values()),'remainingCandidateCounts':dict(remaining),'noNewIssues':True,'latestIssues':[7,8],'modelExecuted':False,'formalSplitsWritten':False,'humanSignoffAdded':False}
write('acceptance.json',receipt)
after={p:sha(ROOT/p) for p in protected};assert before==after
write('integrity-check.json',{'protectedFilesChecked':len(before),'allUnchanged':True,'modelsImportedOrExecuted':False,'formalSplitsWritten':False})
(OUT/'README.md').write_text('''# 63筆回交驗收與來源暫隔離（2026-12-11）

附件SHA與Issue #3宣告一致，63筆格式零衝突；本機63張原圖SHA全數符合。原圖／格式驗收已完成，不再重派。

63筆都仍有群組待查，完整人工核清群組0。交件屬AI輔助補證，沒有新增人工簽認；不能把格式通過解讀為資料可用於訓練。

## 來源衝突

本輪63×804共50,652次已知欄位比對，重新取得commons-148680043作者中繼資料，確認三張候選與保留來源同屬Flickr帳號54115831@N07。依保守原則建立source-holds.json暫隔離覆蓋層，不刪原63筆、不改標籤或封存資料；同帳號不等於同一商品。

暫隔離3張後其餘候選為60張，三類各20張，仍未批准開發／訓練使用。三張亦已存在歷史admitted-70補圖，須追查來源審查與既有實驗限制。已知保留照片不在封存191張內，不能據此宣稱191張分數已受污染。

## 剩餘P0

1. 維護者確認三張來源暫隔離與歷史曝光處置；永久排除或更改歷史報告另行裁決。
2. 逐筆處理63筆作者別名、轉載、同物件／同場景與連拍疑義，填具體證據與人工簽認；不再重做格式及原圖SHA驗收。
3. T05的10張人工覆核與30張盲測保管確認另列，不受本報告放行。

## Issues

最新仍為8則，沒有新增Issue或留言。#7針對舊52張的報告、#8結構分析與規則草案仍待獨立驗收；不沿用舊缺額或自動啟用草案。

本輪未切分、未推論、未重訓。驗收器輸出位於collaboration/group-audit-63-20261209-01311a8dfdd4；本目錄保留原交件、來源中繼資料、結果與完整性紀錄。
''',encoding='utf-8')
print(json.dumps(receipt,ensure_ascii=True))
