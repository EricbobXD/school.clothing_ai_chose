"""Check returned evidence only; never changes datasets, source holds or splits."""
import copy, hashlib, html, importlib.util, json, zipfile
from pathlib import Path
R=Path(__file__).resolve().parents[1];O=R/'collaboration/issues-intake-20261213';B=R/'collaboration/group-batches-63-20261211'
def read(p):return json.loads(p.read_text('utf-8-sig'))
def digest(raw):return hashlib.sha256(raw).hexdigest()
def write(name,data):(O/name).write_text(json.dumps(data,ensure_ascii=False,indent=2)+'\n','utf-8')
snapshot=read(O/'issues-snapshot.json');by={x['number']:x for x in snapshot['issues']}
base=read(B/'base-63.json');plan=read(B/'batches.json');base_sha=digest((B/'base-63.json').read_bytes());assert base_sha==plan['baseSha256']
spec=importlib.util.spec_from_file_location('trusted_validator',B/'validate-return.py');validator=importlib.util.module_from_spec(spec);spec.loader.exec_module(validator)
archive=O/'T03-G01-G13-verified.zip';merged=copy.deepcopy(base);merged_by={x['id']:x for x in merged['items']};records=[];all_ids=[]
with zipfile.ZipFile(archive) as z:
 names=z.namelist();assert len(names)==14 and len(set(names))==14
 assert all('/' not in n and '\\' not in n and n.endswith('.json') for n in names)
 assert sum(i.file_size for i in z.infolist())<10_000_000
 index_raw=z.read('index.json');index=json.loads(index_raw);assert index['baseSha256']==base_sha
 assert len(index['batches'])==13 and {b['batchId'] for b in index['batches']}=={t['id'] for t in plan['tasks']}
 allowed={'groupEvidence','confirmedSameProductGroup','pendingChecks','groupReviewComplete','reviewedBy','reviewedAt'}
 for task in plan['tasks']:
  entry=next(x for x in index['batches'] if x['batchId']==task['id']);name=entry['file'];assert name==task['deliverable'];raw=z.read(name);assert digest(raw)==entry['sha256']
  data=json.loads(raw);errors=validator.validate(base,plan,data);assert not errors,(task['id'],errors)
  updated=data['batchSubmission']['updatedIds'];assert set(updated)==set(entry['updatedIds'])==set(task['ids'])
  assert len(data['items'])==63;changed=[x['id'] for x,old in zip(data['items'],base['items']) if x!=old];assert set(changed)==set(updated)
  for row,old in zip(data['items'],base['items']):
   if row['id'] not in updated:continue
   assert set(old['pendingChecks'])<=set(row['pendingChecks']);assert row['groupReviewComplete'] is False
   assert row.get('confirmedSameProductGroup')==old.get('confirmedSameProductGroup')
   for key in allowed:merged_by[row['id']][key]=copy.deepcopy(row.get(key))
  all_ids.extend(updated);records.append({'batchId':task['id'],'file':name,'sha256':digest(raw),'updatedIds':updated,'records':63,'outsideBatchUnchanged':True,'protectedFieldsUnchanged':True,'unresolvedChecksRetained':True,'humanSignoff':False})
 assert len(all_ids)==63 and len(set(all_ids))==63 and set(all_ids)=={x['id'] for x in base['items']}
 holds=read(R/'collaboration/intake-group63-20261211/source-holds.json');holds_sha=digest((R/'collaboration/intake-group63-20261211/source-holds.json').read_bytes())
 assert set(index['sourceHolds'])==set(plan['tasks'][0]['ids'])
 merged['intake']={'status':'evidence-only-not-human-signed','sourceArchiveSha256':digest(archive.read_bytes()),'baseSha256':base_sha,'humanSignoffCount':0,'sourceHoldsSha256':holds_sha,'formalSplitsWritten':False,'approvedForTraining':False}
write('candidate-evidence-63.json',merged)
# T05: verify that the advertised existing return still is the accepted ten, not a new fifty.
old_return=R/'collaboration/issues-9-10-acceptance-20261211/issue9-human-return.json';old_receipt=read(R/'collaboration/issues-9-10-acceptance-20261211/issue9-receipt.json')
assert digest(old_return.read_bytes())==old_receipt['attachmentSha256'];prior=read(old_return);assert sum(x['humanReviewed'] for x in prior['decisions'])==10
known_url='https://github.com/user-attachments/files/36203264/T05-development-human-review.json.zip'
texts=[by[9]['body']]+[x['body'] for x in by[9]['comments']];import re
attachments=set(re.findall(r'https://github\.com/user-attachments/[^\s)]+','\n'.join(texts)))
other_t05=[x for x in snapshot['issues'] if x['number'] not in (6,9) and ('T05' in x['title'] or any('T05-development-human-review' in c['body'] for c in x['comments']))]
assert not other_t05,'New T05 references require inspection before reporting no new return'
assert attachments=={known_url},'New T05 attachment requires validation'
receipt={'checkedAt':snapshot['checkedAt'],'latestIssue':max(by),'newIssueNumbers':sorted(n for n in by if n>12),
 'T05':{'issue':9,'status':'no-new-continuation-return','acceptedReviewed':10,'pendingHumanReviews':50,'newReviewsAccepted':0,'currentAttachment':known_url,'currentReturnSha256':old_receipt['attachmentSha256'],'comments':len(by[9]['comments']),'originalsIndependentlyVerified':0,'blindCustodySummaryReceived':False,'note':'Issue #9 mentions an all-checked version but does not attach it; do not count it as received.'},
 'T03':{'issue':3,'status':'13-batch-evidence-structurally-accepted','sourceComment':'https://github.com/EricbobXD/school.clothing_ai_chose/issues/3#issuecomment-7647670022','sourceArchiveUrl':'https://github.com/user-attachments/files/36255296/T03-G01-G13-verified.zip','archiveSha256':digest(archive.read_bytes()),'indexSha256':digest(index_raw),'baseSha256':base_sha,'batchesVerified':13,'uniqueUpdatedIds':63,'records':records,'humanSignoffCount':0,'sourceHoldsCount':3,'sourceHoldsSha256':holds_sha,'canonicalBaseReplaced':False,'scope':'Hashes, batch scope, protected fields and pending checks only. Original web pages and source independence not re-audited.'},
 'T02':{'issue':4,'currentIssueState':by[4]['state'],'userAdjudicationUnchanged':True,'restoredToEmergency':False,'note':'Issue reopened by repository owner after completion; no new ruling or attachment. Do not close it again automatically.'},
 'remaining':['T05: receive actual fifty-review continuation JSON, original verification and custody report','T03: human group review and source decisions; AI evidence is not a signature','T04/T06: remaining license mapping and rule decisions','T07: real device/camera acceptance','T09: revised six and original 24 human ratings','T10: experiment prerequisites only'],
 'splitWritten':False,'modelExecuted':False,'modelRetrained':False,'approvedForTraining':False}
write('receipt.json',receipt)
sections=''.join(f'<tr><td>{x["batchId"]}</td><td>{len(x["updatedIds"])}</td><td>SHA、批外與保護欄位通過</td></tr>' for x in records)
page=f'''<!doctype html><html lang="zh-Hant"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>新回交驗收｜2026-12-13</title><style>*{{box-sizing:border-box}}body{{font:16px/1.7 system-ui;max-width:1100px;margin:auto;padding:20px;background:#f5f1e9;color:#382f26}}section{{background:white;padding:20px;border:1px solid #ded2bf;border-radius:14px;margin:16px 0}}h1{{font-size:26px}}h2{{font-size:20px}}a{{color:#725535}}td,th{{text-align:left;padding:8px;border-bottom:1px solid #e2d8ca}}table{{width:100%;font-size:14px}}code{{overflow-wrap:anywhere}}@media(max-width:500px){{body{{padding:12px}}}}</style><a href="../">← emergency</a><h1>新回交驗收 · 2026-12-13</h1><section><h2>T05：目前仍待交50筆</h2><p>Issue #9仍只有原10筆簽認附件，沒有新的續評JSON。已提到的「全60筆版本」尚未附上，不能視為完成。原10筆保留、50筆待評，原圖與保管回報亦尚未收到。</p><a href="../T05/handoff/index.html">開啟T05三份交件工具 →</a></section><section><h2>T03：13批補證交件已驗收，無須重做</h2><p>13份完整63筆JSON的SHA、基準、批外不變及保護欄位通過；63個目標ID各出現一次。只按本批ID整合成候選補證檔，不覆蓋正式基準。</p><p><strong>人工簽認仍為0/63，三張仍暫隔離。</strong>作者別名、轉載、同款與跨批關係仍待核清；本次未重查全部原始網頁，不能宣稱來源已獨立。</p><p><a href="candidate-evidence-63.json">完整63筆候選補證JSON</a> · <a href="T03-G01-G13-verified.zip">原回交ZIP</a> · <a href="receipt.json">驗收紀錄與SHA</a></p><table><thead><tr><th>批號</th><th>本批筆數</th><th>檔案驗收</th></tr></thead><tbody>{sections}</tbody></table></section><section><h2>其餘狀態</h2><p>沒有新Issue編號，最新仍#12。Issue #4由儲存庫擁有者重新開啟，但沒有新裁決或附件；不自動再次關閉，也不恢復已裁決的T02待辦。</p><p>其餘授權、群組、規則、實機與人工評分任務保留。未切分、未執行模型、未重訓；網站維持v7。</p></section></html>'''
(O/'index.html').write_text(page,'utf-8');print(json.dumps({'T05NewAccepted':0,'T05Pending':50,'T03BatchesAccepted':13,'T03EvidenceIds':63,'humanGroupSignoffs':0,'modelExecuted':False,'splitWritten':False}))
