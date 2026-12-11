"""Read-only acceptance of public returns. No split, label import, or model execution."""
import hashlib,json,shutil,subprocess,html
from collections import Counter
from pathlib import Path
from PIL import Image,ImageChops
R=Path(__file__).resolve().parents[1]; O=R/'collaboration/issues-9-10-acceptance-20261211'
O.mkdir(exist_ok=True)
def sha(p):return hashlib.sha256(p.read_bytes()).hexdigest()
def read(p):return json.loads(p.read_text(encoding='utf-8-sig'))
def write(name,value):(O/name).write_text(json.dumps(value,ensure_ascii=False,indent=2),encoding='utf-8')
source=R/'collaboration/intake-T05-20261209/development-review'
if not (source/'manifest.json').exists():source=R/'public/emergency/T05/development-review'
manifest=read(source/'manifest.json')
review_path=R/'.tmp/issue9-return/T05-development-human-review.json'
if not review_path.exists():review_path=O/'issue9-human-return.json'
review=read(review_path); rows=review['decisions']; originals=manifest['items']
intake10=R/'.tmp/issue10-return'
if not (intake10/'T08.json').exists():intake10=O
def copy(source,destination):
 if source.resolve()!=destination.resolve():shutil.copyfile(source,destination)
checks=[]
def check(name,result):checks.append({'check':name,'pass':bool(result)})
check('attachment JSON SHA matches Issue #9',sha(review_path)=='7f566ebf7ae800810abed79f1fcc7f244c06a95fa38823de81c60650ca10e1d6')
check('purpose/source',review['purpose']=='human-input-suitability-review' and review['source']=='manifest.json')
check('source manifest SHA',review['sourceManifestSha256']==sha(source/'manifest.json'))
check('60 unique IDs, original order',len(rows)==60 and len({x['id'] for x in rows})==60 and [x['id'] for x in rows]==[x['id'] for x in originals])
check('partial review remains incomplete',review['independentHumanReviewComplete'] is False)
signed=[x for x in rows if x['humanReviewed']];counts=Counter(x['expected'] for x in signed)
check('10 signed, quota 3/4/3',len(signed)==10 and counts=={'SingleGarment':3,'MultiGarment':4,'NonGarment':3})
check('other 50 explicitly unsigned',sum(x['humanReviewed'] is False for x in rows)==50)
check('no extra decision fields',all(set(x)=={'id','sha256','expected','humanReviewed','notes','targetCount','targetEvidence'} for x in rows))
changed=[]
for row,original in zip(rows,originals):
 check(row['id']+' review SHA/category/targetCount',row['sha256']==original['sha256'] and row['expected']==original['expected'] and row['targetCount']==original['targetCount'])
 check(row['id']+' copy SHA',sha(source/original['relativePath'])==row['sha256'])
 if row['expected']=='MultiGarment' and row['targetEvidence']!=original['targetEvidence']:changed.append(row['id'])
 if row['expected']=='MultiGarment' and row['humanReviewed']:
  evidence=row['targetEvidence']; descriptions=[x['description'].strip() for x in evidence]
  check(row['id']+' independent garment evidence',len(evidence)>=2 and all(x['kind']=='garment' and len(x['description'].strip())>=4 and '\ufffd' not in x['description'] for x in evidence) and len(set(descriptions))==len(descriptions))
check('only 3 signed multi descriptions changed',set(changed)=={'commons-30465107','commons-51158255','commons-109495941'} and all(x['notes']=='' for x in rows))
omitted=[row['id'] for row,original in zip(rows,originals) if row['expected']=='SingleGarment' and not row['targetEvidence'] and original['targetEvidence']]
check('20 single evidence omissions explained by original exporter',len(omitted)==20)
check('no formal split or admission',manifest['approvedForTraining'] is False and all(x.get('split') is None for x in originals))
if not all(x['pass'] for x in checks):raise ValueError([x for x in checks if not x['pass']])
validation=read(O/'release-validation.json') if (O/'release-validation.json').exists() else None
validated=bool(validation and validation.get('passed') and validation.get('sourceSha256') and all(hashlib.sha256((R/file).read_bytes().replace(b'\r\n',b'\n')).hexdigest()==value for file,value in validation['sourceSha256'].items()))
copy(review_path,O/'issue9-human-return.json')
receipt={'issue':9,'status':'partial_return_accepted','reviewerAsDeclared':'王奐詠','attachmentSha256':sha(review_path),'attachmentZipSha256':sha(O/'issue9-original.zip'),'manifestSha256':sha(source/'manifest.json'),'checks':checks,'acceptedReviewedCount':10,'reviewedCounts':dict(counts),'unsignedCount':50,'signedIds':[x['id'] for x in signed],'changedEvidenceIds':changed,'exporterOmittedSingleEvidenceIds':omitted,'exporterFinding':'舊覆核頁update把非MultiGarment的targetEvidence設為空陣列，因此20筆單件來源描述未輸出；不是人工刪標。原manifest證據保留，原回交不修改，新版匯出已修正。','visualCrosscheck':'10閱圖副本已檢視；四張多件可見至少兩件獨立衣物，單雙鞋為一件。三張非衣物為滑板、滑板場及喇叭。','originalsIndependentlyVerified':0,'approvedForTraining':False,'formalLabelsModified':False,'splitWritten':False,'modelExecuted':False,'remaining':['其餘50筆人工簽認','60原圖獨立SHA/pHash與作者同款隔離','30盲測保管者、位置、封存SHA及隔離摘要；不開圖或答案']}
write('issue9-receipt.json',receipt)
copy(intake10/'T08.json' if (intake10/'T08.json').exists() else O/'issue10-original-report.json',O/'issue10-original-report.json')
names=['wardrobe-390','wardrobe-657','wardrobe-844','occasion-template-mobile','feedback-390','feedback-1280','two-outfits-desktop']; comparisons=[]
for name in names:
 for variant in ['expected','actual','diff']:copy(intake10/f'{name}-{variant}.png',O/f'{name}-{variant}.png')
 expected=Image.open(O/f'{name}-expected.png').convert('RGB'); actual=Image.open(O/f'{name}-actual.png').convert('RGB')
 diff=ImageChops.difference(expected,actual);
 pixels=sum(1 for pixel in diff.get_flattened_data() if pixel!=(0,0,0))
 prior=subprocess.run(['git','-C',str(R/'.tmp/github-publish' if (R/'.tmp/github-publish/.git').exists() else R),'show',f'19b8e03:e2e/workflows.spec.js-snapshots/{name}-chromium-win32.png'],capture_output=True,check=True).stdout
 baselineMatches=hashlib.sha256(prior).hexdigest()==sha(O/f'{name}-expected.png')
 if not baselineMatches:raise ValueError('unexpected historical baseline '+name)
 note='字形／字重及抗鋸齒細節不同；照片輪廓、欄位與操作位置未見實質改動。PNG本身不能證明使用了哪個字型。'
 if name=='occasion-template-mobile':note='actual呈現戶外散步已選中的卡其底，符合已點選的操作；expected未顯示選中。1.7.0已以明確選中畫面更新基準。'
 if name in ['feedback-1280','two-outfits-desktop']:note+=' 1.7.0桌面側欄已改變可用寬度，現以新版布局基準及操作測試驗證，舊附件保留。'
 comparisons.append({'case':name,'size':list(expected.size),'sameDimensions':expected.size==actual.size,'differentPixels':pixels,'diffBoundingBox':diff.getbbox(),'historicalExpectedMatches19b8e03':baselineMatches,'expectedSha256':sha(O/f'{name}-expected.png'),'actualSha256':sha(O/f'{name}-actual.png'),'decision':'accepted_nonblocking_historical_visual_difference','observation':note})
write('issue10-receipt.json',{'issue':10,'status':'seven_historical_comparisons_reviewed','originalCommit':'19b8e03','attachmentSha256':sha(O/'issue10-original.zip'),'comparisons':comparisons,'freshRegressionRequired':not validated,'freshRegression':validation if validated else None,'physicalDeviceAcceptance':False,'modelExecuted':False,'remaining':(['本批垃圾桶頁面變更後重跑操作與相關畫面驗收'] if not validated else [])+['真人鏡頭與iOS/Android實機仍未執行，轉T07'],'notes':'裁決只針對提供的7組圖片；不重播舊報告中的模型測試，不把未正常收尾的程序或跳過案例計為通過。'})
parts=['<!doctype html><html lang="zh-Hant"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Issues #9／#10 驗收</title><style>body{font:16px system-ui;max-width:1240px;margin:auto;padding:24px;background:#f5f1e9;color:#3b3025}section{padding:18px;background:white;border:1px solid #ddd0bd;border-radius:12px;margin:16px 0}a{color:#72532d}.comparison{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:12px}img{width:100%;object-fit:contain}figure{margin:0}p{line-height:1.7}@media(max-width:650px){.comparison{grid-template-columns:1fr}}</style><h1>Issues #9／#10 驗收</h1><p>2026-12-11 · 不切分、不改封存標註、不執行模型。附件原檔與SHA保留。</p><section><h2>#9：10筆回交驗收通過</h2><p>完整60筆中簽認10筆：單件3／多件4／非衣物3；其他50筆未簽認。60張閱圖副本SHA相符，4張多件有兩個主體證據，3筆文字修正符合閱圖內容。</p><p>這不是訓練放行：60原圖獨立驗證仍0張，作者／同款隔離與30盲測保管摘要待補。未覆寫正式清單。另發現舊匯出器會清空20筆單件主體描述；原manifest仍保留，回交原檔不改寫，匯出器已修正。</p><a href="issue9-receipt.json">完整驗收紀錄</a> · <a href="issue9-human-return.json">原始完整60筆回交</a></section><section><h2>#10：7組歷史畫面差異已裁決</h2><p>原expected均與19b8e03基準相符。未見照片裁切或操作遮擋；文字呈現差異不直接歸因於特定字型，範本的選中狀態以actual為正確方向。新版布局另外回歸，不直接套用舊分數。</p><a href="issue10-receipt.json">逐組SHA、尺寸與裁決</a> · <a href="issue10-original-report.json">原始報告</a></section>']
for row in comparisons:
 name=row['case'];parts.append(f'<section><h2>{name}</h2><p>{html.escape(row["observation"])}</p><div class="comparison">'+''.join(f'<figure><figcaption>{variant}</figcaption><a href="{name}-{variant}.png"><img src="{name}-{variant}.png" alt="{name} {variant}" loading="lazy"></a></figure>' for variant in ['expected','actual','diff'])+'</div></section>')
parts.append(('<section><h2>本批新版回歸</h2><p>1.7.1：207項單元、28項操作、10項無模型介面及1項正式子路徑通過。六頁尺寸檢查與垃圾桶失敗回復、跨分頁同步已驗證；不是實機簽認。</p><a href="release-validation.json">結果與程式SHA</a></section>' if validated else '')+'<p><a href="../index.html">返回emergency</a></p></html>');(O/'index.html').write_text(''.join(parts),encoding='utf-8')
print(json.dumps({'issue9Checks':len(checks),'issue9Accepted':10,'issue9Pending':50,'issue10Comparisons':7,'splitWritten':False,'modelExecuted':False}))
