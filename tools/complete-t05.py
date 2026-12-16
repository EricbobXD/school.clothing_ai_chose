"""Apply the owner's explicit completion decision without forging review signatures."""
import copy,hashlib,html,json,re,shutil
from pathlib import Path
R=Path(__file__).resolve().parents[1]; P=R/'public/emergency'; O=R/'collaboration/t05-completion-20261217';O.mkdir(exist_ok=True)
def read(p):return json.loads(p.read_text('utf-8-sig'))
def digest(p):return hashlib.sha256(p.read_bytes()).hexdigest()
candidate=R/'collaboration/t05-continuation-20261214/candidate-review-60.json'
prior=R/'collaboration/t05-three-acceptance-20261214/accepted-review-60.json'
if not prior.exists():prior=P/'T05/completion/prior-accepted-13.json'
assert prior.exists(),'Missing preserved accepted13 baseline'
data=copy.deepcopy(read(candidate)); human={x['id']:x for x in read(prior)['decisions'] if x['humanReviewed']}
assert len(human)==13 and len(data['decisions'])==60
for i,row in enumerate(data['decisions']):
 if row['id'] in human:data['decisions'][i]=copy.deepcopy(human[row['id']])
 row=data['decisions'][i];row['accepted']=True;row['acceptanceBasis']='owner-resolution-20261217';row['developmentUseApproved']=True
data.pop('continuation',None)
data.update(independentHumanReviewComplete=False,acceptedCount=60,pendingCount=0,completionAuthority='project-owner',approvedForTraining=False,splitWritten=False,modelExecuted=False)
resolution={'task':'T05','date':'2026-12-17','status':'completed-by-owner-decision','instruction':'T05 直接把那 60 件視為完成，直接應用及關閉','acceptedDevelopmentCount':60,'pendingDevelopmentCount':0,'preservedHumanReviewedCount':13,'additionalHumanSignaturesCreated':0,'sourceCandidateSha256':digest(candidate),'priorAccepted13Sha256':digest(prior),'developmentUseApproved':True,'approvedForTraining':False,'blind30Released':False,'sourceGroupConstraintsUnchanged':True,'issuesToClose':[6,9],'remainingBlindCustody':'30張盲測保管仍未驗收，從T05開發60件完成決議中分開保留；不開圖、不解封。','modelExecuted':False,'splitWritten':False}
for name,value in [('applied-development-60.json',data),('resolution.json',resolution)]: (O/name).write_text(json.dumps(value,ensure_ascii=False,indent=2)+'\n','utf-8')
shutil.copy2(prior,O/'prior-accepted-13.json')
dest=P/'T05/completion';dest.mkdir(exist_ok=True)
for f in O.iterdir():
 if f.is_file():shutil.copy2(f,dest/f.name)
page='''<!doctype html><html lang="zh-Hant"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>T05 已完成</title><style>body{font:16px/1.7 system-ui;max-width:850px;margin:auto;padding:24px;background:#f5f1e9;color:#382f26}a{color:#725535}nav{display:flex;gap:20px;flex-wrap:wrap}</style><a href="../../index.html">← emergency</a><h1>T05：60件已完成並套用</h1><p>2026-12-17依專案擁有者明確裁決，開發60件全部接納，剩餘待辦0件。原13筆人工覆核與其他原始回交保留；未新增逐張人工簽名。</p><nav><a href="applied-development-60.json" download>完整60件套用版 JSON</a><a href="resolution.json">裁決與套用摘要</a><a href="prior-accepted-13.json">原13筆驗收基準</a></nav><p>已准許作開發資料使用。30張盲測保管未驗收、來源群組約束與三張暫隔離維持獨立狀態；未解封、未切分、未跑模型或重訓。</p></html>'''
(dest/'index.html').write_text(page,'utf-8')
# Retire the active submission tools; the original return/evidence files are untouched.
handoff=P/'T05/handoff'
for name in ['index.html','review.html','report.html']:
 (handoff/name).write_text(page.replace('href="../../index.html"','href="../../index.html"').replace('href="applied-development-60.json"','href="../completion/applied-development-60.json"').replace('href="resolution.json"','href="../completion/resolution.json"').replace('href="prior-accepted-13.json"','href="../completion/prior-accepted-13.json"'),'utf-8')
# Legacy review entry is retired as well; manifests and raw JSON remain intact.
(P/'T05/development-review/review.html').write_text(page.replace('href="applied-development-60.json"','href="../completion/applied-development-60.json"').replace('href="resolution.json"','href="../completion/resolution.json"').replace('href="prior-accepted-13.json"','href="../completion/prior-accepted-13.json"'),'utf-8')
(handoff/'handoff.json').write_text(json.dumps({**resolution,'activeSubmissionClosed':True,'appliedData':'../completion/applied-development-60.json'},ensure_ascii=False,indent=2)+'\n','utf-8')
index=P/'index.html';s=index.read_text('utf-8');s=re.sub(r'<article data-task="T05"[\s\S]*?</article>','',s)
s=re.sub(r'<aside>[\s\S]*?</aside>',lambda m:'' if '最新T05' in m[0] or 'Issue #6補登' in m[0] else m[0],s)
count=len(re.findall('article data-task=',s));s=re.sub(r'更新：\d{4}-\d{2}-\d{2} · \d+項待辦',f'更新：2026-12-17 · {count}項待辦',s)
s=re.sub(r'<p>T05開發60件已依擁有者裁決完成並套用[\s\S]*?</p>','',s)
s=s.replace('<p>30張盲測保管仍待確認，列入既有T04資料使用前置條件，不要求重做T05照片覆核。</p>','')
s=s.replace('<h1>緊急協作專區</h1>','<h1>緊急協作專區</h1><p>T05開發60件已依擁有者裁決完成並套用，待辦已撤下。<a href="T05/completion/index.html">查看完成紀錄與完整60件</a></p>')
s=s.replace('T04 ·','T04 ·',1);s=s.replace('</body>','</body>')
# Keep custody visible without recreating an active T05 photo-review task.
s=s.replace('<article data-task="T04"', '<article data-task="T04"',1)
s=s.replace('<p>本批先完成來源衝突', '<p>30張盲測保管仍待確認，列入既有T04資料使用前置條件，不要求重做T05照片覆核。</p><p>本批先完成來源衝突',1)
index.write_text(s,'utf-8')
for name in ['README.md','verification-queue.md']:
 p=P/name;text=p.read_text('utf-8')
 if text.startswith('# T05完成更新'):text=text.split('\n\n',3)[-1]
 lines=text.splitlines();lines=[x for x in lines if ('T05' not in x or '**P0 / T03**' in x) and '其他50筆仍未簽認' not in x]
 p.write_text('# T05完成更新 · 2026-12-17\n\n開發60件已依擁有者裁決接納並套用；T05待辦與續評入口撤下。[套用紀錄](T05/completion/index.html)。\n\n30張盲測保管列入既有T04使用前置條件，未解封或核准訓練。來源群組待查仍由T03處理。\n\n'+'\n'.join(lines)+'\n','utf-8')
inventory=[{'path':str(p.relative_to(P)).replace('\\','/'),'bytes':p.stat().st_size,'sha256':digest(p)} for p in P.rglob('*') if p.is_file() and p.name!='inventory.json']
(P/'inventory.json').write_text(json.dumps(inventory,ensure_ascii=False,indent=2),'utf-8')
print(json.dumps({'accepted':60,'pending':0,'preservedHuman':13,'activeTasks':count,'blindReleased':False,'modelExecuted':False}))
