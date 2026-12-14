"""Prepare a pending T05 continuation from reviewed evidence; no dataset writes or inference."""
import copy,hashlib,html,json,zipfile
from pathlib import Path
R=Path(__file__).resolve().parents[1]
O=R/'collaboration/t05-continuation-20261214'
MIRRORS={"collaboration/issues-9-10-acceptance-20261211/issue9-human-return.json":"public/emergency/issues910/issue9-human-return.json","collaboration/issues-9-10-acceptance-20261211/issue9-receipt.json":"public/emergency/issues910/issue9-receipt.json","collaboration/intake-T05-20261209/development-review/manifest.json":"public/emergency/T05/development-review/manifest.json","collaboration/intake-T05-20261209/development-review/source-manifest.json":"public/emergency/T05/development-review/source-manifest.json","collaboration/group-batches-63-20261211/base-63.json":"public/emergency/group-batches/base-63.json","collaboration/intake-group63-20261211/source-holds.json":"public/emergency/group63/source-holds.json"}

def sha(raw):return hashlib.sha256(raw).hexdigest()
def read(path):return json.loads(path.read_text('utf-8-sig'))
def write(name,data):(O/name).write_text(json.dumps(data,ensure_ascii=False,indent=2)+'\n','utf-8')
baseline_path=R/'collaboration/issues-9-10-acceptance-20261211/issue9-human-return.json'
receipt_path=baseline_path.with_name('issue9-receipt.json')
manifest_path=R/'collaboration/intake-T05-20261209/development-review/manifest.json'
source_manifest=manifest_path.with_name('source-manifest.json')
protected=[baseline_path,receipt_path,manifest_path,source_manifest,R/'collaboration/group-batches-63-20261211/base-63.json',R/'collaboration/intake-group63-20261211/source-holds.json']
before={p.relative_to(R).as_posix():sha(p.read_bytes()) for p in protected}
assert all(sha((R/mirror).read_bytes())==before[original] for original,mirror in MIRRORS.items())
baseline=read(baseline_path);accepted_receipt=read(receipt_path);manifest=read(manifest_path)
assert sha(baseline_path.read_bytes())==accepted_receipt['attachmentSha256']=='7f566ebf7ae800810abed79f1fcc7f244c06a95fa38823de81c60650ca10e1d6'
manifest_sha=sha(manifest_path.read_bytes());assert manifest_sha==baseline['sourceManifestSha256']=='cb057db2e4c822ee66b8ce273571a97221b9573910831dc10309e52f3f25d011'
assert (R/'public/emergency/T05/development-review/manifest.json').read_bytes()==manifest_path.read_bytes()
archive=O/'received-review.zip'
with zipfile.ZipFile(archive) as z:
 assert len(z.infolist())<100 and sum(x.file_size for x in z.infolist())<5_000_000
 names=[n for n in z.namelist() if n.endswith('.json') and not n.startswith('__MACOSX/')];assert len(names)==1
 raw=z.read(names[0])
assert sha(raw)=='8e3bc8e81b56faa0b8937461bf21074cea717f451575252147ad9851cdae4474'
received=json.loads(raw.decode('utf-8-sig'));assert received['purpose']==baseline['purpose'] and received['sourceManifestSha256']==manifest_sha
assert len(received['decisions'])==60 and len({x['id'] for x in received['decisions']})==60
accepted_ids=[x['id'] for x in baseline['decisions'] if x['humanReviewed'] is True];assert len(accepted_ids)==10
candidate=copy.deepcopy(received);repaired=[];pending=[];new_checked=[]
for index,(row,old,source) in enumerate(zip(candidate['decisions'],baseline['decisions'],manifest['items'])):
 assert row['id']==old['id']==source['id'] and row['sha256']==source['sha256'] and row['expected']==source['expected']
 assert type(row['humanReviewed']) is bool
 if old['humanReviewed']:
  assert row==old,'Accepted original decision changed'
  candidate['decisions'][index]=copy.deepcopy(old)
  continue
 pending.append(row['id'])
 if row['humanReviewed']:new_checked.append(row['id'])
 row['humanReviewed']=False
 if row['expected']=='SingleGarment' and not row['targetEvidence']:
  evidence=copy.deepcopy(source['targetEvidence'])
  assert len(evidence)==1 and evidence[0]['kind']=='garment' and len(evidence[0]['description'].strip())>1
  row['targetEvidence']=evidence
  repaired.append({'id':row['id'],'manifestIndex':index,'sourcePointer':f'/items/{index}/targetEvidence','sourceManifestSha256':manifest_sha,'reviewCopySha256':source['sha256'],'evidence':copy.deepcopy(evidence),'origin':'trusted manifest prefill; not independent human confirmation','humanConfirmed':False})
assert len(repaired)==17 and len(pending)==50 and len(new_checked)==50
candidate.update({'baselineReturnSha256':accepted_receipt['attachmentSha256'],'reviewer':'','independentHumanReviewComplete':False,'continuation':{'acceptedIds':accepted_ids,'newReviewedIds':[],'pendingIds':pending},'repair':{'status':'pending-human-confirmation','receivedReturnSha256':sha(raw),'recoveredEvidenceIds':[x['id'] for x in repaired],'submittedNewReviewedIds':new_checked,'note':'Original ten retained. Submitted checks are archived, not accepted. Restored descriptions are manifest prefills.'},'approvedForTraining':False,'modelExecuted':False,'splitWritten':False})
O.mkdir(parents=True,exist_ok=True)
(O/'received-review.json').write_bytes(raw);
snapshot=read(O/'issue-9-snapshot.json');issue=next(x for x in snapshot['issues'] if x['number']==9)
(O/'issue-9-description.md').write_text(issue['body'],'utf-8')
write('candidate-review-60.json',candidate);write('repaired-evidence-17.json',repaired)
receipt={'task':'T05','status':'received-pending-confirmation','issue':issue['url'],'issueUpdatedAt':issue['updated'],'checkedAt':snapshot['checkedAt'],'attachmentUrl':'https://github.com/user-attachments/files/36289619/T05-development-human-review.json.zip','receivedReturnSha256':sha(raw),'receivedArchiveSha256':sha(archive.read_bytes()),'baselineReturnSha256':accepted_receipt['attachmentSha256'],'sourceManifestSha256':manifest_sha,'candidateSha256':sha((O/'candidate-review-60.json').read_bytes()),'receivedCheckedCount':60,'submittedNewCheckedCount':50,'acceptedReviewedCount':10,'newReviewsAccepted':0,'pendingConfirmationCount':50,'restoredEvidenceCount':17,'acceptedIds':accepted_ids,'restoredEvidenceIds':[x['id'] for x in repaired],'bodyAttachmentDifferences':{'bodyReviewedCount':10,'attachmentReviewedCount':60,'bodyReturnSha256':accepted_receipt['attachmentSha256'],'attachmentReturnSha256':sha(raw),'new50ChangedFields':['humanReviewed'],'attachmentReviewerMissing':True,'attachmentContinuationMissing':True},'remaining':['Confirm the author intended to sign all 60 and update the issue description/hash.','Human-check the 17 recovered manifest descriptions; do not treat prefills as human evidence.','Supply reviewer and continuation metadata using the current tool; do not redo the accepted ten.','Independently verify 60 original files, hashes, pHash and author/product isolation.','Custodian supplies the 30-blind-set custody/isolation summary without images or answers.'],'originalsIndependentlyVerified':0,'blindCustodySummaryReceived':False,'protectedFileSha256':before,'protectedFileMirrors':MIRRORS,'approvedForTraining':False,'formalDataModified':False,'splitWritten':False,'modelExecuted':False}
supplement=R/'collaboration/t05-issue6-20261214/receipt.json'
if supplement.exists():
 extra=read(supplement);assert set(extra['newClaimedIds'])<=set(pending) and extra['newReviewsAccepted']==0
 receipt['issue6Supplement']={'receipt':'../T05-issue6/receipt.json','newPendingClaimIds':extra['newClaimedIds'],'uniqueDeclaredIdsAcrossTwoReturns':13,'acceptedReviewedCount':10,'newReviewsAccepted':0}
write('receipt.json',receipt)
rows=''.join(f'<tr><td>{html.escape(x["id"])}</td><td>{html.escape(x["evidence"][0]["description"])}</td><td>manifest預填・待人工確認</td></tr>' for x in repaired)
page=f'''<!doctype html><html lang="zh-Hant"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>T05 新回交待確認</title><style>*{{box-sizing:border-box}}body{{font:16px/1.7 system-ui;max-width:1050px;margin:auto;padding:20px;background:#f5f1e9;color:#382f26}}section{{background:white;border:1px solid #ded2bf;border-radius:14px;padding:18px;margin:18px 0}}h1{{font-size:26px}}a{{color:#725535}}table{{width:100%;table-layout:fixed;border-collapse:collapse}}td,th{{border:1px solid #ddd;padding:10px;text-align:left;overflow-wrap:anywhere}}code{{overflow-wrap:anywhere}}.priority{{background:#fbe7e9;color:#851b28;padding:4px 8px;border-radius:6px}}nav{{display:flex;gap:16px;flex-wrap:wrap}}@media(max-width:550px){{body{{padding:12px}}td,th{{padding:6px;font-size:13px}}}}</style><a href="../index.html">← emergency</a><h1><span class="priority">P0</span> T05：50筆新回交待確認</h1><p>2026-12-14：原10筆已驗收保留；附件60筆勾選不等於已驗收60筆。本次新增驗收0筆。</p><section><h2>主文與附件差異</h2><ul><li>Issue #9主文仍說只簽認10筆；新附件實際勾選60筆，新增50筆只變更勾選欄位。</li><li>主文SHA：<code>{accepted_receipt['attachmentSha256']}</code></li><li>新檔SHA：<code>{sha(raw)}</code></li><li>17筆單件證據由可信manifest補回候選；原始回交及已驗收10筆不修改。</li><li>新檔沒有覆核者及續評資訊，需要對齊簽認範圍。</li></ul></section><section><h2>接手三步</h2><ol><li>確認作者本次是否要簽認全部60筆，更新Issue主文與新SHA。</li><li>只核對下列17筆補回的描述；它們是manifest預填，仍須確認，不要求重做整批50張。</li><li>下載候選，至續評工具「續接草稿」載入，填覆核者後完成確認並交回完整60筆。原圖核實與盲測保管摘要分開回報。</li></ol><nav><a href="candidate-review-60.json" download>下載待確認候選60筆</a><a href="../T05/handoff/review.html">開啟續評工具</a><a href="received-review.json">原始回交JSON</a><a href="received-review.zip">原始ZIP</a><a href="receipt.json">驗證與SHA</a><a href="issue-9-description.md">主文快照</a></nav><p>候選只有原10筆保留簽認；其餘50筆為待確認。原附件的60筆勾選另行保存，沒有自動接納或丟失回交。</p></section><section><h2>17筆補回證據</h2><table><thead><tr><th>ID</th><th>可信manifest描述</th><th>狀態</th></tr></thead><tbody>{rows}</tbody></table><a href="repaired-evidence-17.json">逐筆來源指標與雜湊</a></section><section><h2>其他仍待辦</h2><p>60原圖獨立核實目前0筆；30張盲測保管摘要尚未收到。來源群組、授權與保管工作沒有因勾選而完成。</p><nav><a href="../T05/handoff/report.html?kind=original">原圖核實回報</a><a href="../T05/handoff/report.html?kind=blind">盲測保管摘要</a></nav><p>未切分、未執行模型、未重訓，三張來源暫隔離及63筆群組待查不變。</p></section></html>'''
if supplement.exists():page=page.replace('</h1>','</h1><p><a href="../T05-issue6/index.html">Issue #6另有3筆待驗收與來源關聯</a>；保留原10筆，本次不自動增加已驗收數。</p>')
(O/'index.html').write_text(page,'utf-8')
assert before=={p.relative_to(R).as_posix():sha(p.read_bytes()) for p in protected}
print(json.dumps({'receivedChecked':60,'accepted':10,'pendingConfirmation':50,'restoredEvidence':17,'newAccepted':0,'protectedFilesUnchanged':True,'modelExecuted':False,'splitWritten':False}))
