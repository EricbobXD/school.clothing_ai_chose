"""Verify submitted JSON against existing records and prepare bounded human tasks."""
import hashlib, html, itertools, json, shutil
from collections import Counter, defaultdict
from pathlib import Path
R=Path(__file__).resolve().parents[1]
O=R/'collaboration/issues-7-8-acceptance-20261211'
B=R/'collaboration/group-batches-63-20261211';B.mkdir(exist_ok=True)
def read(p):return json.loads((R/p).read_text('utf-8-sig'))
def sha(p):return hashlib.sha256((R/p).read_bytes()).hexdigest()
def write(p,v):p.write_text(json.dumps(v,ensure_ascii=False,indent=2),encoding='utf-8')
protected=read('collaboration/group-review-63-20261209/protected-hashes.json')
protected['collaboration/intake-group63-20261211/source-holds.json']=sha('collaboration/intake-group63-20261211/source-holds.json')
before={p:sha(p) for p in protected};assert before==protected
checks=[]
def check(issue,claim,actual,expected):
 checks.append({'issue':issue,'claim':claim,'actual':actual,'submitted':expected,'status':'verified' if actual==expected else 'correction-needed'})
old=read('training/input-suitability-labelled-5f5d01808ac2/catalogue.json');parent=read(old['parentCatalogue'])
rows=old['items'];oldby={x['id']:x for x in rows};parentby={x['id']:x for x in parent['items']}
check(7,'52張分類數',dict(Counter(x['expected'] for x in rows)),{'SingleGarment':23,'MultiGarment':9,'NonGarment':20})
check(7,'父版本SHA',sha(old['parentCatalogue']),old['parentCatalogueSha256'])
check(7,'新增3張',sorted(set(oldby)-set(parentby)),sorted(['commons-118281867','commons-29879327','commons-96179437']))
check(7,'未刪父版本',len(set(parentby)-set(oldby)),0)
check(7,'舊標籤未變',sum(oldby[i]['expected']!=x['expected'] for i,x in parentby.items()),0)
check(7,'52張皆人工確認且split空白',all(x.get('humanReviewed') and x.get('split') is None for x in rows),True)
check(7,'SHA重複',len(rows)-len({x['sha256'] for x in rows}),0)
check(7,'既有pHash距離≤14候選',sum((int(a['phash'])^int(b['phash'])).bit_count()<=14 for a,b in itertools.combinations(rows,2)),0)
source_groups=defaultdict(list)
for x in rows:source_groups[x['sourceGroup']].append(x['id'])
check(7,'各類已知來源群數',{label:len({x['sourceGroup'] for x in rows if x['expected']==label}) for label in ['SingleGarment','MultiGarment','NonGarment']},{'SingleGarment':20,'MultiGarment':9,'NonGarment':20})
check(7,'歷史已曝光來源數',sum(x.get('intakeOrigin')=='existing-major-training' for x in rows),14)
check(7,'授權待審文字與已驗證旗標並存',sum('review pending' in x.get('licenseEvidence','') and x.get('licenseReview',{}).get('verifiedAtSource') is True for x in rows),3)
check(7,'community授權查核方法誤稱Commons',sum(x['id'].startswith('community-') and 'Commons' in x.get('licenseReview',{}).get('method','') for x in rows),2)
check(7,'兩套商品群代號並存',sum(bool(x.get('productGroup')) and bool(x.get('productGroups')) for x in rows),14)
check(7,'拍攝條件分布',{label:dict(Counter(c for x in rows if x['expected']==label for c in x.get('conditions',[]))) for label in ['SingleGarment','MultiGarment','NonGarment']},read('collaboration/issues-7-8-acceptance-20261211/issue7.json').get('conditionCountsNotProvided'))
# The report gives prose, not a machine-counted condition table; retain actual counts without calling it a mismatch.
checks[-1]['status']='observed-not-directly-comparable';checks[-1]['submitted']='文字敘述，見原交件'
manifest=read('training/structure-labels-v3-20261207/manifest-supplement-70.json')
base=read('training/structure-labels-v3-20261207/manifest.json')
decisions=read('training/structure-labels-v3-20261207/decisions.json')['changes']
capture={x['sha256']:x for x in read('training/top-confusion-review-20261207/capture-review.json')['annotations']}
report=read('training/garment-v9-20261207/training-report.json')
check(8,'基底／補圖後筆數',[len(base['records']),len(manifest['records'])],[1702,1772])
corrected=[x for x in decisions if x.get('resolution')=='correct-in-new-version']
check(8,'決議總數與改標數',[len(decisions),len(corrected)],[29,17])
check(8,'改標分區',dict(Counter(x['split'] for x in corrected)),{'train':8,'validation':7,'calibration':2})
mapped={x['sha256']:x for x in manifest['records']}
check(8,'17筆改標均落在新manifest',all(mapped[x['sha256']]['label']==x['newLabel'] for x in corrected),True)
groups=defaultdict(set)
for x in manifest['records']:groups[x.get('group',x['sha256'])].add(x['split'])
check(8,'已知群跨分區',sum(len(x)>1 for x in groups.values()),0)
train=[x for x in manifest['records'] if x['split']=='train'];other=[x for x in manifest['records'] if x['split']!='train']
check(8,'既有pHash train對validation/calibration距離≤4',sum((int(a['phash'])^int(b['phash'])).bit_count()<=4 for a in train for b in other),0)
check(8,'既有pHash train對101回歸距離≤6',sum((int(a['phash'])^int(b['phash'])).bit_count()<=6 for a in train for b in manifest['external']),0)
check(8,'基底LINE_ALBUM檔名前綴',sum(x['name'].startswith('LINE_ALBUM') for x in base['records']),1702)
basehash={x['sha256'] for x in base['records']};supp=[x for x in manifest['records'] if x['sha256'] not in basehash]
check(8,'70補圖類別',dict(Counter(x['label'] for x in supp)),{'Top':50,'Outer':10,'Accessory':10})
check(8,'補圖皆在train',all(x['split']=='train' for x in supp),True)
top_capture={split:dict(Counter(capture[x['sha256']]['captureComposition'] if x['sha256'] in capture else 'unrecorded' for x in base['records'] if x['label']=='Top' and x['split']==split)) for split in ['train','validation','calibration']}
check(8,'上衣構圖紀錄',top_capture,{'train':{'worn':123,'product':37,'detail':1},'validation':{'worn':25,'product':4},'calibration':{'worn':23,'product':7}})
check(8,'回歸Top→Accessory既有結果',[sum(x['expected']=='Top' and x['predicted']=='Accessory' for x in report[k]['results']) for k in ['baselineRegression','candidateRegression']],[7,6])
check(8,'舊資料缺captureMode/background',sum('captureMode' not in x and 'background' not in x for x in base['records']),1702)
cv=[x for x in corrected if x['split']=='validation'];oldres={x['sha256']:x for x in report['baselineValidation']['results']};newres={x['sha256']:x for x in report['training']['validationResults']}
check(8,'7筆改標validation舊結果',[sum(results[x['sha256']]['predicted']=='Outer' for x in cv) for results in [oldres,newres]],[0,2])
write(O/'checks.json',checks)
write(O/'acceptance.json',{'status':'accepted-as-audit-with-corrections-not-rule-approval','checksVerified':sum(x['status']=='verified' for x in checks),'corrections':[x for x in checks if x['status']=='correction-needed'],'rulesApproved':False,'experimentsApproved':False,'modelExecuted':False,'splitAssigned':False,'limitations':['既有pHash與歷史預測只讀核對，未重算影像或推論。','來源獨立與照片內容未因無雜湊命中而自動確認。','只驗收可重現數據；報告中的因果解釋及同權重波動原因未獲證明。']})
(O/'README.md').write_text('''# Issues #7／#8 驗收

三份ZIP與JSON已登錄SHA（attachments.json），僅解讀JSON，忽略macOS資源檔，沒有執行附件或模型。checks.json逐項列出實際值與交件值。

## #7：接受為舊52張版本的稽核報告

可核對的分類數、父版本、增量、SHA／既有pHash及已知來源群已重查。其多件缺11張結論已過期：目前63張多件20張，不再補這11張。三張同保留來源照片依使用者確認維持暫隔離。14張下游已見資料不能因此自動指定train；本輪不填分區。

授權欄位矛盾、product/object對應及背景／來源偏差仍須個別證據。52張humanReviewed只表示當時分類覆核，不代表63筆群組已核清。既有pHash無近似候選不等於同款或作者隔離已證明。

## #8：接受為可追溯分析；規則與實驗不自動批准

已重查1702／1772筆、29筆決議與17筆改標、已知跨分區群、既有pHash候選、上衣構圖及歷史混淆結果。這些僅為歷史檔案核對，沒有跑模型。

以下須修正／裁決：

1. 「驗證macro F1挑checkpoint」不能當既有v9流程的事實；歷史training報告記錄bestLoss，未證明所有舊實驗都用macro F1挑選。新計畫應明確固定單一選取規則。
2. 同權重重跑差3張，不能直接歸因訓練種子雜訊；需先查前處理、運算後端、答案版本與流程一致性，暫不重跑。
3. rules-v3的「full才是Outer」與襯衫例外需明示判斷優先序；缺完整前襟但款式可辨的外套是否一律待審需裁決。配件frontOpening應允許不適用，不能把不適用當缺漏。
4. 五種子與「全部同方向且平均差大於範圍」屬待審計畫，不是已批准的統計標準；先定主指標、配對比較及不確定性呈現。舊validation/calibration已多次查看，不是新盲測。
5. 非LINE_ALBUM不等於獨立來源；檔名前綴不是作者或網站證據。照片內容結論沿用已有構圖標註，不新增人工簽認。

現行規則維持v2。未採用rules-v3、未建立structure-v4、未切分、未推論、未訓練。完整附件留存，不要求隊友重做已通過的數字核對。
''',encoding='utf-8')
# Keep every known source component in a single small task. Held records stay visible but unavailable.
full=read('collaboration/intake-group63-20261211/requested-review-63.json')
holds=read('collaboration/intake-group63-20261211/source-holds.json');held=set(holds['heldIds'])
write(O/'hold-confirmation.json',{'dateTaipei':'2026-12-11','decision':'user-confirmed-maintain-temporary-source-hold','heldIds':sorted(held),'originalHoldSha256':sha('collaboration/intake-group63-20261211/source-holds.json'),'permanentExclusionApproved':False,'sourceRecordsModified':False,'splitAssigned':False,'modelExecuted':False})
components=defaultdict(list)
for row in full['items']:components[row['sourceConstraintGroup']].append(row['id'])
bundles=[sorted(held)];current=[]
for members in sorted(components.values(),key=lambda x:(-len(x),min(x))):
 if set(members)&held:assert set(members)<=held;continue
 if len(current)+len(members)>5:bundles.append(current);current=[]
 current+=members
if current:bundles.append(current)
assert len(bundles)==13 and len([i for b in bundles for i in b])==len(set(i for b in bundles for i in b))==63
mapping={i:n for n,b in enumerate(bundles) for i in b}
assert all(len({mapping[i] for i in members})==1 for members in components.values())
tasks=[{'id':f'G{n:02}','priority':'P0','ids':ids,'count':len(ids),'sourceHold':bool(set(ids)&held),'status':'待接手','deliverable':f'group-review-G{n:02}-full63.json'} for n,ids in enumerate(bundles,1)]
write(B/'batches.json',{'baseSha256':sha('collaboration/intake-group63-20261211/requested-review-63.json'),'tasks':tasks,'total':63,'splitAssigned':False})
(B/'data.js').write_text('const GROUP_REVIEW_DATA='+json.dumps({'base':full,'plan':read('collaboration/group-batches-63-20261211/batches.json'),'holds':holds},ensure_ascii=False).replace('</','<\\/')+';\n',encoding='utf-8')
shutil.copyfile(R/'collaboration/intake-group63-20261211/requested-review-63.json',B/'base-63.json');shutil.copyfile(R/'collaboration/intake-group63-20261211/source-holds.json',B/'source-holds.json')
(B/'photos').mkdir(exist_ok=True)
for row in full['items']:
 src=R/'collaboration/group-review-63-20261209'/row['photo'];shutil.copyfile(src,B/'photos'/src.name)
(B/'README.md').write_text('''# 63筆群組小批任務

G01為暫隔離3張：只補來源／歷史關聯證據，不解除隔離。G02–G13各5張；已知同來源群整組不拆。先於Issue #3留言領取批號、負責人與日期，避免重複。

開啟index.html選批次，只修改該批欄位。逐筆核對原作者／帳號、同物件、其他角度、轉載與連拍；附來源URL、查核範圍及無法確認的原因。畫面照片是覆核縮圖，不能代替原圖或作為來源獨立的唯一證據。

匯出完整63筆JSON，只更新本批；其他筆與基準一致。交回Issue #3，註明批號及修改ID。不確定就保留pendingChecks與groupReviewComplete=false，不為通過檢查而清空疑義。沒有找到相同照片不等於已確認獨立。

分類、原圖SHA、已知來源約束及暫隔離狀態不能修改；不填split，不跑模型。人工簽認需具名、時間、來源／關係證據、同物件群代號及清空疑義的理由；AI補證不算人工簽認。關係跨批時填明對方ID，交維護者合併約束，不能自行拆散。
''',encoding='utf-8')
write(B/'integrity-check.json',{'records':63,'batches':13,'allIdsExactlyOnce':True,'knownGroupsKeptTogether':True,'heldCount':3,'modelsExecuted':False,'splitsAssigned':False})
assert before=={p:sha(p) for p in protected}
write(O/'integrity-check.json',{'protectedFilesChecked':len(before),'allUnchanged':True,'modelsImportedOrExecuted':False,'formalSplitsWritten':False})
print(json.dumps({'checks':len(checks),'corrections':[x for x in checks if x['status']=='correction-needed'],'batches':len(tasks),'sizes':[len(b) for b in bundles]},ensure_ascii=True))
