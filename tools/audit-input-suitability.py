"""Describe observed failures; protected images are diagnostic-only, never train."""
import collections,hashlib,html,json,math
from pathlib import Path
from PIL import Image,ImageOps
ROOT=Path(__file__).resolve().parents[1];BASE=ROOT/'training/blindset-human-v1-20261207';EVAL=BASE/'evaluation-v7-v9';OUT=ROOT/'training/input-suitability-audit-20261207'
OUT.mkdir(exist_ok=True);(OUT/'previews').mkdir(exist_ok=True)
read=lambda p:json.loads(p.read_text(encoding='utf-8'))
models={k:read(EVAL/(k+'-holdout-policy.json')) for k in ['v7','v9']}
manifest=read(BASE/'manifest.json');byid={r['id']:r for r in manifest['items']}
labels=['Bottom','Shoes','Outer','Top','Accessory'];analyses={};score_rows={}
annotation_questions={
 'commons-38289086':'Visual review shows one purple button-front shirt with tags; second independent garment target is unclear.',
 'commons-146246564':'Visual review shows one white shirt on a hanger; second independent garment target is unclear.'}
for key,report in models.items():
 scored={r['id']:r for r in report['metrics']['rows']};score_rows[key]=scored
 analyses[key]={'ood':{},'sourceCategoryRecall':{},'highConfidenceOOD':[]}
 for label in ['NonGarment','MultiGarment']:
  rows=[r for r in scored.values() if r['expected']==label]
  analyses[key]['ood'][label]={'count':len(rows),'policyFalseAccepted':sum(r['accepted'] for r in rows),
   'top1Distribution':dict(collections.Counter(r['top1'] for r in rows)),
   'rawScoreAtLeast90':sum(max(r['scores'])>=.9 for r in rows)}
  analyses[key]['highConfidenceOOD'] += [{'id':r['id'],'expected':label,'top1':r['top1'],'score':max(r['scores']),'accepted':r['accepted'],'cohort':r['cohort']} for r in rows if max(r['scores'])>=.9]
 for cohort in ['external-public','untrained-contributor']:
  analyses[key]['sourceCategoryRecall'][cohort]={}
  for label in labels:
   rows=[r for r in scored.values() if r['cohort']==cohort and r['expected']==label]
   analyses[key]['sourceCategoryRecall'][cohort][label]={'support':len(rows),'top1Correct':sum(r['top1']==label for r in rows)}
cards=[];geometry=[]
for r in models['v9']['predictions']:
 original=byid[r['id']];path=BASE/original['relativePath']
 assert hashlib.sha256(path.read_bytes()).hexdigest()==r['sha256']
 with Image.open(path) as raw:
  im=ImageOps.exif_transpose(raw).convert('RGB');w,h=im.size
  # Geometry matches the current canvas implementation; PIL interpolation is
  # an illustrative preview, not a bit-for-bit browser inference comparison.
  scale=224/min(w,h);rw=math.ceil(w*scale);rh=math.ceil(h*scale);x=-int((rw-224)/2);y=-int((rh-224)/2)
  canvas=Image.new('RGB',(224,224));canvas.paste(im.resize((rw,rh)),(x,y))
  name=r['id']+'.jpg';canvas.save(OUT/'previews'/name)
  ratio=224*224/(rw*rh)
 geometry.append({'id':r['id'],'expected':r['expected'],'width':w,'height':h,'visibleAreaFraction':ratio,'v9Top1':score_rows['v9'][r['id']]['top1'],'v9PolicyAccepted':score_rows['v9'][r['id']]['accepted']})
 if r['expected'] in ['NonGarment','MultiGarment'] or any(score_rows[k][r['id']]['top1']!=r['expected'] for k in models):
  esc=lambda x:html.escape(str(x),quote=True)
  original_url='../blindset-human-v1-20261207/'+original['relativePath']
  decisions=[]
  for key in models:
   s=score_rows[key][r['id']];decisions.append(f"{key}: {s['top1']} {max(s['scores']):.1%} · "+('接受' if s['accepted'] else '拒判'))
  question='<p><b>標註疑義，需另行覆核：</b>'+esc(annotation_questions[r['id']])+'</p>' if r['id'] in annotation_questions else ''
  cards.append(f'<article><h2>{esc(r["id"])}</h2><p>人工標籤：{esc(r["expected"])} · {esc(r["cohort"])}</p>{question}<div><figure><img loading="lazy" src="{esc(original_url)}"><figcaption>原圖</figcaption></figure><figure><img loading="lazy" src="previews/{esc(name)}"><figcaption>目前中心裁切示意</figcaption></figure></div><p>{esc("；".join(decisions))}</p><small>裁切可見面積約 {ratio:.1%}；面積小不等於已證實造成錯誤。</small></article>')
result={'purpose':'observed-holdout-diagnostics-only','datasetDigest':models['v9']['datasetDigest'],'eligibleForTraining':False,
 'models':analyses,'geometry':geometry,'annotationQuestions':annotation_questions,'note':'Post-holdout diagnosis. Preserve frozen answers and metrics; annotation questions require a separately documented version, not retrospective performance claims.'}
(OUT/'audit.json').write_text(json.dumps(result,ensure_ascii=False,indent=2),encoding='utf-8')
(OUT/'error-gallery.html').write_text('<!doctype html><html lang="zh-Hant"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>輸入適用性錯誤檢視</title><style>body{font:16px system-ui;margin:24px;background:#f5f2ec}main{display:grid;grid-template-columns:repeat(auto-fit,minmax(420px,1fr));gap:16px}article{padding:16px;background:white;overflow-wrap:anywhere}h2{font-size:15px}article div{display:flex}figure{margin:4px;width:50%}img{width:100%;height:220px;object-fit:contain}small{display:block}</style><h1>已觀察保留區：錯誤與中心裁切示意</h1><p>只用於問題分析，不能回流訓練或再次宣稱為新盲測。裁切圖為幾何示意，未更改模型或重新推論。</p><main>'+''.join(cards)+'</main></html>',encoding='utf-8')
print(json.dumps({'models':analyses,'galleryCases':len(cards)},ensure_ascii=True))
