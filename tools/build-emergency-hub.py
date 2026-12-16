"""Publish a source-attributed handoff, without exposing private training photos."""
import json, shutil, hashlib, html
from pathlib import Path
R=Path(__file__).resolve().parents[1]; O=R/'public/emergency'; O.mkdir(parents=True,exist_ok=True)
def cp(src,dst):
 dst.parent.mkdir(parents=True,exist_ok=True);shutil.copy2(src,dst)
batch=R/'training/input-suitability-clear11-v1'
for p in batch.rglob('*'):
 if p.is_file():cp(p,O/'review-11'/p.relative_to(batch))
q=json.loads((R/'docs/verification/suitability-annotation-questions.json').read_text('utf-8'))
removed_tasks={1,8}
if q.get('status')=='resolved-single-garments':removed_tasks.add(2)
blind=json.loads((R/'training/blindset-human-v1-20261207/manifest.json').read_text('utf-8'))
byid={x['id']:x for x in blind['items']}; questions=[]
for x in q['questions']:
 row=byid[x['id']];cp(R/x['photo'],O/'questions'/Path(x['photo']).name)
 questions.append(dict(x,photo='questions/'+Path(x['photo']).name,source=row.get('source'),artist=row.get('artist'),license=row.get('license'),licenseUrl=row.get('licenseUrl')))
(O/'questions.json').write_text(json.dumps(questions,ensure_ascii=False,indent=2),'utf-8')
# Structured reports only: raw personal training photos and obsolete review pages stay local.
for p in (R/'training').rglob('*'):
 if p.is_file() and p.suffix in {'.json','.csv','.md','.txt'}:
  cp(p,O/'evidence'/p.relative_to(R))
for p in (R/'docs').rglob('*'):
 if p.is_file():cp(p,O/'evidence'/p.relative_to(R))
tasks=[
('P0','11 張前景多件照覆核','review-11/review-11.html','逐張核對兩個獨立主體；不清楚即排除。匯出 JSON，使用個人檔名交回，不覆蓋他人結果。'),
('P0','2 張封存標註疑義','questions.html','補第二件衣物的位置與外觀；可提出單件或排除建議，但不得直接覆寫封存答案或重算分數。'),
('P0','同款、作者與來源群組核對','evidence/docs/verification/blind-reserve-registry.json','核對候選是否同商品、連拍、作者別名或轉載；804 筆保留來源禁止回流訓練。列出相關 ID 與證據。'),
('P1','52 張確認資料與切分準備','evidence/training/input-suitability-labelled-5f5d01808ac2/catalogue.json','已有單件23／多件9／非衣物20，不重標。新覆核合併後檢查群組、來源與配額；尚未批准訓練。'),
('P1','補充清楚照片及獨立新盲測','evidence/docs/verification/input-suitability-next-20261207.md','優先無人單件商品照、清楚多件及非衣物；附作者、來源、授權與同款群組。已看過的191張只能作回歸，不是新盲測。'),
('P1','上衣／配件／外套錯誤與結構標註','evidence/docs/verification/top-confusion-audit-20261207.md','核對標註與來源分布；先修標註規則，再做僅修標與修標加補圖對照。不得依101張回歸反覆選參數。'),
('P1','真實 iOS／Android 驗收','evidence/docs/verification/device-acceptance.md','填機型、瀏覽器與版本；實測鍵盤、安全區、觸控、VoiceOver／TalkBack、彈窗焦點與橫向。'),
('P1','網站操作與畫面複查','evidence/docs/verification/compact-ui-acceptance.md','加入→改色仍待確認→確認→手動天氣→生成→替換→刷新→紀錄→套用；另測失敗、跨分頁、長文字及手機遮擋。問題附步驟與截圖。'),
('P2','推薦品質人工評分','evidence/docs/verification/pinned-outfits.md','分開記錄衣物辨識、搭配不合理與衣櫥缺件；評估場合、配色、厚薄、輪廓及兩套差異，固定單品不得被替換。'),
('P2','模型實驗與發布門檻','evidence/docs/verification/blind-evaluation-v7-v9-20261207.md','網站維持v7；先固定新實驗與群組切分，校準後鎖門檻，再評估全新盲測；回報精確率、召回率、拒判與覆蓋率。')]
tasks[0]=('完成','11 張覆核已驗證匯入（Issue #3）','evidence/docs/verification/issue-3-import-20261209.md','11張全數通過格式、SHA與主體證據驗證，不需重做；尚未核准訓練。')
tasks[3]=('P1','63 張確認資料與切分準備','evidence/training/input-suitability-labelled-78022c6a25bb/catalogue.json','單件23／多件20／非衣物20。核對作者別名、同款與近似照片後再切分，先不重訓。')
intake=R/'collaboration/intake-T05-20261209'
for p in intake.rglob('*'):
 if p.is_file() and p.suffix != '.mjs':cp(p,O/'T05'/p.relative_to(intake))
tasks[2]=('P0','三張來源暫隔離與63筆群組核清','group63/README.md','回交SHA、格式與63張原圖核對已通過，不再重做。三張與保留來源共用作者帳號，已建暫隔離清單；需確認歷史曝光處置。63筆群組仍待人工核清，未放行。')
tasks[4]=('P0','T05：首批10張覆核與盲測保管確認','T05/development-review/review.html','60張僅開發閱圖副本：先人工確認單件3／多件4／非衣物3，其他50張保持未確認。匯出完整60筆JSON。60原圖尚未獨立驗證；30盲測只收保管摘要，不開圖或答案。詳見核實清單。')
tasks[1]=('P1','2 張封存標註疑義待裁決','questions.html','Issue #4已交覆核意見，與先前多件判定不同；維護者需依第二主體證據裁決。不是新盲測，不直接覆寫封存答案；此裁決不阻擋T05先交10張。')
tasks[3]=('P1','63 張群組驗收與舊52張報告對齊','verification-queue.md','Issue #7針對舊52張交件，不能把多件缺11張的舊結論套到目前63張。保留報告，驗收附件並核對授權、群組代號及來源偏差；待T03來源裁決後再規劃切分。')
tasks[5]=('P1','結構規則草案與分析報告待驗收','verification-queue.md','Issue #8已提交T06分析與rules-v3草案，不需重做同一分析。待核對附件、數據與規則，補拍攝方式及前襟欄位；未批准新規則或實驗，不執行模型。')
task_states={1:'已完成',2:'待裁決',3:'驗收通過・群組待核清',4:'交件待驗收',5:'待人工覆核',6:'交件待驗收',7:'待實機驗收',8:'持續回歸',9:'待人工評分',10:'受前置條件阻擋'}
for p in (R/'collaboration/intake-group63-20261211').glob('*'):
 if p.is_file():cp(p,O/'group63'/p.name)
for dirname,dest in [('issues-7-8-acceptance-20261211','issues78'),('group-batches-63-20261211','group-batches'),('device-acceptance-20261211','device-acceptance'),('issues-9-10-acceptance-20261211','issues910'),('issue11-acceptance-20261211','issue11'),('t05-handoff-20261212','T05/handoff'),('issues-intake-20261213','updates-20261213')]:
 for p in (R/'collaboration'/dirname).rglob('*'):
  if p.is_file() and '__pycache__' not in p.parts and p.suffix!='.pyc':cp(p,O/dest/p.relative_to(R/'collaboration'/dirname))
tasks[2]=('P0','63筆群組小批任務 G01–G13','group-batches/index.html','三張依使用者確認維持暫隔離。G01補三張歷史／來源證據；G02–G13各5張，已知同源不拆。領取批號後只改本批，交回完整63筆；其餘資料不變，不切分、不跑模型。')
tasks[3]=('P1','授權欄位與群組代號修訂證據','issues78/README.md','Issue #7的數據核對已完成，不再重做。剩三張授權文字矛盾、兩張community查核方法及14張雙群代號的對應說明待補；不能用舊52張缺額當新任務。')
tasks[5]=('P1','規則草案裁決與拍攝欄位補證','issues78/README.md','Issue #8歷史數據核對完成。frontOpening與襯衫例外的優先序、配件不適用欄位、拍攝證據及實驗評估規則仍待裁決；v2維持現行，不啟用草案或實驗。')
task_states[3]='13批待接手';task_states[4]='稽核已驗收・修訂待補證';task_states[6]='數據已驗收・草案待裁決'
tasks[6]=('P1','真人鏡頭與 iOS／Android 實機驗收','device-acceptance/index.html','分領T07-IOS／T07-ANDROID，各20項（增測預覽不分析、指定鏡頭與關節點顯示）：真人結果、比例套用、配色、參考照片、保存、鍵盤與VoiceOver／TalkBack。操作與回報模板已備妥，兩平台均未執行；自動測試不算實機通過。')
task_states[7]='iOS未測・Android未測'
task_states[5]='Issue #9回交・待驗收'
task_states[8]='Issue #10畫面差異待核對'
task_states[9]='6組已交評分・24組待評'
tasks[4]=('P0','T05：首批10張回交待驗收','https://github.com/EricbobXD/school.clothing_ai_chose/issues/9','Issue #9已附完整60筆、其中10筆簽認的回交檔。先驗證SHA、配額與主體證據；不能直接視為已匯入。60原圖仍待維護者獨立驗證，30盲測僅收保管摘要。')
tasks[7]=('P1','網站操作與畫面差異複核','https://github.com/EricbobXD/school.clothing_ai_chose/issues/10','Issue #10交回31通過、7截圖差異、1跳過；差異補跑操作通過不等於畫面驗收。本批新布局另核對，舊7組證據與原基準保留，不自動結案。')
tasks[8]=('P2','推薦品質：6組已評、24組待評','https://github.com/EricbobXD/school.clothing_ai_chose/issues/11','Issue #11留言已交6組人工評分；3組僅換鞋且差異不足，另有場合與配色疑慮。先核對附件，再續評其他24組；無法判斷不計通過，不在UI批次改推薦規則。')
tasks[9]=('P2','模型實驗前置條件待裁決','https://github.com/EricbobXD/school.clothing_ai_chose/issues/12','Issue #12已交v7檔案與歷史指標核對，新的評測仍空白。先核清來源、群組、原圖與實驗門檻，網站保持v7，不切分、不跑模型。')

task_states[5]='10筆已驗收・50筆待簽認'
task_states[8]='7組差異已裁決'
tasks[4]=('P0','T05：續簽50筆、原圖與保管查核','T05/handoff/index.html','交件工具已接妥：10筆已驗收唯讀保留，預設續評50筆，匯出完整60筆JSON。原圖核實與30張盲測保管摘要各有獨立回報入口；可先交部分進度至Issue #9，不自動簽認、切分或訓練。')
task_states[9]='6組已驗收・新結果待重評'
tasks[8]=('P2','推薦評分：24組未評、新6組待重評','issue11/review.html','人工重評頁已備妥：先評修正後1、9、12、20、22、28六組，原版24組可切換續評。原54欄與缺件未知狀態保留；兩輪分開暫存、完整JSON匯出交回Issue #11，不自動簽認。分開記錄規則、偏好與衣櫥限制。')
tasks[0]=('—',*tasks[0][1:])
latest_intake=R/'collaboration/issues-intake-20261213/receipt.json'
continuation_intake=R/'collaboration/t05-continuation-20261214/receipt.json'
issue6_intake=R/'collaboration/t05-issue6-20261214/receipt.json'
if latest_intake.exists():
 latest=json.loads(latest_intake.read_text('utf-8'))
 if latest.get('T03',{}).get('batchesVerified')==13:
  task_states[3]='13批補證已驗收・0/63人工核清'
  tasks[2]=('P0','63筆補證已交齊：待人工群組核清','updates-20261213/index.html','G01–G13補證檔案驗收完成，不需重做13批交件。完整63筆候選補證已整理；人工簽認仍0/63，三張維持暫隔離，已知同源不拆。剩作者別名、轉載、同款及跨批關係待核清，不切分、不跑模型。')
 if latest.get('T05',{}).get('status')=='no-new-continuation-return':
  task_states[5]='10筆已驗收・50筆尚未回交'
  tasks[4]=('P0','T05：待交50筆續評、原圖與保管摘要','T05/handoff/index.html','2026-12-13檢查Issue #9：目前只有原10筆簽認附件，沒有新50筆回交；提及全60筆版本不算已交件。10筆唯讀保留，預設續評50筆，完整60筆匯出；原圖核實及盲測保管摘要分開交件。')
if continuation_intake.exists():
 continuation=json.loads(continuation_intake.read_text('utf-8'))
 assert continuation['acceptedReviewedCount']==10 and continuation['newReviewsAccepted']==0 and continuation['restoredEvidenceCount']==17
 for p in continuation_intake.parent.iterdir():
  if p.is_file():cp(p,O/'updates-20261214'/p.name)
 task_states[5]='10筆已驗收・50筆新回交待確認'
 tasks[4]=('P0','T05：50筆已回交，17筆補證待確認','T05/handoff/index.html','Issue #9新附件60筆全勾選；新增50筆已回交但尚未驗收。17筆單件證據已從可信manifest補回候選，待人工確認；原10筆唯讀保留。主文、SHA及簽認範圍待對齊；另有60原圖與30盲測保管摘要待核實。')
if issue6_intake.exists():
 issue6=json.loads(issue6_intake.read_text('utf-8'));assert issue6['newReviewsAccepted']==0 and issue6['acceptedReviewedCount']==10
 for p in issue6_intake.parent.iterdir():
  if p.is_file():cp(p,O/'T05-issue6'/p.name)
 tasks[4]=(*tasks[4][:3],tasks[4][3]+' 另Issue #6有3筆不同ID待驗收，與原10筆合計13個聲明ID；不要求重做整批。')
 tasks[2]=(*tasks[2][:3],tasks[2][3]+' 另補T05 commons-36869733與G10 commons-81691638的Artist同指User:Jmabel來源關聯待查；不直接裁定同商品。')
queue='''# 核實任務欄（2026-12-09）

## T05：先交10張進度

- [ ] 在 [60張覆核頁](T05/development-review/review.html) 人工確認單件3、多件4、非衣物3；其他50張保持 humanReviewed=false。不要直接接受預填答案；AI檢視不等於人工簽認。
- [ ] 多件須指出至少兩件獨立衣物的位置與外觀；吊牌、衣架、袖子不另算一件；同雙鞋視為同一品項。看不清即排除／待查。
- [ ] 匯出 T05-development-human-review.json，交回完整60筆，註明此次10筆ID與覆核者。先驗證格式，不自動匯入或核准訓練。
- [ ] 驗證purpose、manifest來源SHA、60個唯一ID、副本SHA及3／4／3配額；以originalSha256連回原圖清單，不用縮圖冒充原圖。
- [ ] 受控取得60原圖後核對SHA、重算pHash及作者／同款隔離。目前原圖獨立驗證0張，提交原圖合計155,505,487 bytes。

## 30張新盲測：只收保管摘要

- [ ] 保管者姓名／角色、受限保存位置、存取權與封存日期。
- [ ] 保管者獨立核對封存包SHA：a4979723d37cc52e3fa07359bc7d5ae62b43b8e1de6242562c258d7c1e52cb22（目前僅提交者聲明）。
- [ ] 回報與開發60張、舊63張、804保留來源及已曝光資料的作者／同物件／轉載群組隔離摘要。
- [ ] 評測計畫與門檻鎖定前，不向調參者提供圖片或答案。本頁未接收或開啟盲測包。

## T03／T04：新回交與舊來源衝突

- [ ] [Issue #3完整63筆回交](https://github.com/EricbobXD/school.clothing_ai_chose/issues/3#issuecomment-7529162309)：附件宣告SHA 01311a8dfdd49fc71898b3c00c214e138298bd58064a61ea8341ecfd5c609a1a，需在保有原圖的checkout驗收。留言自述無人工簽認，不能當作63筆群組全已核清。
- [ ] [三張暫隔離修訂案](https://github.com/EricbobXD/school.clothing_ai_chose/issues/3#issuecomment-7529352023)：三張ov照片與commons-148680043共用Flickr帳號54115831@N07；保留原63筆，等待維護者裁決，不擅自刪除或改標。
- [ ] 同三張已進入admitted-70的歷史曝光需追查；不得直接推論封存191張評分受污染。
- [ ] Issue #4兩張舊封存標註仍待裁決；作者別名、轉載、連拍及缺少原始維基檔案頁等疑義繼續保留。

## 邊界

新60張是獨立候選版本，不替換原63筆。未寫正式切分、不執行模型、不重訓，網站維持v7。Issues目前共6則，最新資源為#3新增兩則留言與#6開發覆核包。
'''
if 2 in removed_tasks:
 queue='\n'.join(line for line in queue.splitlines() if not line.startswith('- [ ] **P1 / T02**'))
 queue=queue.replace('Issue #4兩張舊封存標註仍待裁決；','Issue #4兩張已依使用者裁決為單件長袖襯衫，T02已撤下；')
 queue+='\n\nT02裁決紀錄：[兩張單件襯衫](evidence/docs/verification/T02-resolution-20261212.json)。封存答案與歷史分數不覆寫、不重算。\n'
(O/'verification-queue.md').write_text(queue,'utf-8')
queue=queue.replace('2026-12-09','2026-12-11').replace('- [ ]','- [ ] **P0**',10)
queue=queue.replace('Issues目前共6則，最新資源為#3新增兩則留言與#6開發覆核包。','Issues目前共8則；新增#7舊52張報告與#8結構分析及規則草案，皆為待裁決交件，不等於驗收完成。')
queue+='''

## P1：新增交件驗收與版本對齊

- [ ] **P1 / T04** [Issue #7](https://github.com/EricbobXD/school.clothing_ai_chose/issues/7)附件待下載、雜湊登錄及驗收。報告基於52張（單件23／多件9／非衣物20），目前63張已有多件20張；舊缺額11張不再作為現行補圖任務。
- [ ] **P1 / T04** 核對報告提出的授權欄位不一致、product／object群組代號及背景偏差。報告的14張歷史曝光與來源隔離建議待驗證，不直接指派訓練分區。
- [ ] **P1 / T06** [Issue #8](https://github.com/EricbobXD/school.clothing_ai_chose/issues/8)分析及rules-v3兩份附件待驗收；前襟全開、襯衫例外、厚襯衫待審、配件列舉等是草案，尚未取代現行規則。
- [ ] **P1 / T06** 核對拍攝方式、背景與資料來源分布，補驗證／校準欄位；預登記對照實驗留在T10，未批准訓練。
- [ ] **P1 / T02** 依Issue #4意見裁決兩張舊封存標註，保留原答案與裁決證據，不影響T05小批交件。

## 撤出待辦、保留封存

- [x] **T01 / 已完成** 11張覆核已完成格式、SHA及主體證據驗證並匯入，不再要求隊友重做。撤下任務卡不代表刪除證據或自動關閉Issue #3（其留言仍承載T03／T04工作）。
- [x] **舊版下一步已被取代** 52張版本的「再補11張多件」不再派工；目前採63張版本。來源／授權／群組疑義仍保留。

優先級：P0＝先解除資料來源與封存可信度阻塞；P1＝接著驗收，可並行的工作不必等待資料任務；P2＝品質評分與後續實驗。優先級不代表已批准執行模型。
'''
# Every queue checkbox carries a priority or an explicit completed status.
queue=queue.replace('- [ ] ','- [ ] **P0** ')
queue=queue.replace('**P0** **P0**','**P0**').replace('**P0** **P1','**P1')
queue=queue.replace('**P0** Issue #4兩張舊封存標註','**P1 / T02** Issue #4兩張舊封存標註')
start=queue.index('## T03／T04：新回交與舊來源衝突')
end=queue.index('## 邊界',start)
queue=queue[:start]+'''## T03：來源暫隔離與群組核清

回交附件SHA、63筆格式及63張本機原圖核對已通過；詳見[驗收報告](group63/README.md)，不再列為待辦。

- [ ] **P0 / T03** 確認[三張來源暫隔離清單](group63/source-holds.json)與歷史admitted-70曝光處置。覆蓋層已暫停三張開發使用，不刪除原63筆、不改封存標註；永久排除仍待裁決。
- [ ] **P0 / T03** 核清63筆群組疑義並補人工簽認，目前完整核清群組0；缺別名、轉載、連拍或同物件證據的繼續待查。
- [ ] **P0 / T03** 歷史來源追查不能直接推論封存191張分數受污染；已知同帳號保留照片不在191張內。

'''+queue[end:]
start=queue.index('## 撤出待辦、保留封存')
end=queue.index('優先級：',start)
queue=queue[:start]+queue[end:]
queue=queue.replace('確認[三張來源暫隔離清單](group63/source-holds.json)與歷史admitted-70曝光處置。覆蓋層已暫停三張開發使用，不刪除原63筆、不改封存標註；永久排除仍待裁決。','三張已由使用者確認維持暫隔離；只追查歷史admitted-70曝光與來源證據，不再重複請求確認暫隔離。')
queue=queue.replace('核清63筆群組疑義並補人工簽認，目前完整核清群組0；缺別名、轉載、連拍或同物件證據的繼續待查。','領取[小批覆核任務G01–G13](group-batches/index.html)，G01為暫隔離3張，其餘每批5張。核清群組並補人工簽認；缺別名、轉載、連拍或同物件證據繼續待查。只改本批，交回完整63筆。')
start=queue.index('## P1：新增交件驗收與版本對齊')
end=queue.index('優先級：',start)
queue=queue[:start]+'''## P1：驗收後剩餘工作

Issues #7／#8附件已登錄SHA，27項可重現數據檢查通過、1項文字分布另列觀測；詳見[驗收報告](issues78/README.md)。已完成數字核對不再派工。

- [ ] **P1 / T04** 補三張授權待審文字與已驗證旗標矛盾、兩張community方法誤稱Commons、14張product/object群代號的對應證據；不改封存資料。
- [ ] **P1 / T06** 裁決rules-v3前襟開口與襯衫例外的優先序、配件frontOpening不適用及待審邊界；現行仍為v2。
- [ ] **P1 / T06** 補拍攝方式與前襟證據，先確認欄位適用性；實驗計畫的checkpoint規則、同權重波動原因及配對統計標準需修訂後另行批准，不跑模型。
- [ ] **P1 / T02** 依Issue #4意見裁決兩張舊封存標註，保留原答案與裁決證據，不影響T05小批交件。

'''+queue[end:]
queue=queue.replace('新增#7舊52張報告與#8結構分析及規則草案，皆為待裁決交件，不等於驗收完成。','#7／#8數據稽核已驗收；授權修訂、規則與實驗草案仍待裁決，不等於放行資料或訓練。')
queue+='\n## T07：真人鏡頭與實機驗收（P1，尚未執行）\n\n- [ ] **P1 / T07-IOS** 實體iPhone＋Safari＋VoiceOver，完成[20項操作](device-acceptance/index.html)。\n- [ ] **P1 / T07-ANDROID** 實體Android＋Chrome＋TalkBack，完成相同20項操作。\n- [ ] **P1 / T07** 每台交回[Markdown](device-acceptance/report-template.md)或[JSON模板](device-acceptance/report-template.json)，填實際步驟、觀察、失敗／受阻原因；維護者核對後才結案。\n\n兩平台目前0/20；不以模擬鏡頭或桌面縮小代替真機。先測真人→明確套用→色群→照片→紀錄，清除參考最後做。不要上傳原始身材照片；不切分、不重訓。\n'
start=queue.index('## T05：先交10張進度')
end=queue.index('## 30張新盲測',start)
queue=queue[:start]+'''## T05：Issue #9首批10張回交待驗收

- [ ] **P0 / T05** 核對[Issue #9](https://github.com/EricbobXD/school.clothing_ai_chose/issues/9)附件，驗證完整60筆、僅10筆簽認與3／4／3配額、manifest SHA及主體證據；其餘50筆不視為簽認。不要求隊友重做已回交10筆。
- [ ] **P0 / T05** 60原圖仍待維護者獨立驗證SHA、pHash與作者／同款隔離；閱圖副本與交件者自查不能代替此項。

'''+queue[end:]
queue+='''
## 新增Issues資源（2026-12-11，尚未全數驗收）

- [ ] **P1 / T08** [#10](https://github.com/EricbobXD/school.clothing_ai_chose/issues/10)：保留7組原畫面差異附件與基準，操作補跑通過不等於視覺通過；新布局另做回歸。
- [ ] **P2 / T09** [#11](https://github.com/EricbobXD/school.clothing_ai_chose/issues/11)：[六組回交54欄已驗收](issue11/index.html)，原文字及矛盾保留。[開啟人工重評頁](issue11/review.html)：先評新版6組，再切換原版24組；填覆核者並匯出完整JSON附回Issue #11。原評分保留，未評不算通過。
- [ ] **P2 / T10** [#12](https://github.com/EricbobXD/school.clothing_ai_chose/issues/12)：v7檔案核對及舊指標已交，發布門檻、群組與新實驗仍待裁決；不開盲測、不切分、不跑模型。
'''
queue=queue.replace('Issues目前共8則','Issues目前共12則')
start=queue.index('## T05：Issue #9首批10張回交待驗收')
end=queue.index('## 30張新盲測',start)
queue=queue[:start]+'''## T05：10筆已驗收，剩餘50筆與原圖核實

[Issue #9驗收結果](issues910/index.html)：原回交SHA相符，135項檢查通過，10張閱圖副本核對完成。單件3／多件4／非衣物3，其他50筆仍未簽認；不覆寫正式清單、不放行訓練。舊匯出器清空20筆單件描述，原manifest仍保留，匯出器已修正，不要求重做已確認10筆。

- [ ] **P0 / T05** [續評50張](T05/handoff/review.html)：10筆已驗收唯讀保留，預設只看待評；可暫存、續接及匯出完整60筆JSON，附回Issue #9。不把AI描述當成人工簽認。
- [ ] **P0 / T05** [原圖核實回報](T05/handoff/report.html?kind=original)：回報60原圖實測SHA、pHash與作者／同款查核，未填保持待查，閱圖副本不能代替原圖。
- [ ] **P0 / T05** [盲測保管摘要](T05/handoff/report.html?kind=blind)：由保管者填受限保存、封存SHA、接觸狀態與隔離摘要。不提交圖片或答案，三份JSON分開交件。

'''+queue[end:]
queue=queue.replace('- [ ] **P1 / T08** [#10](https://github.com/EricbobXD/school.clothing_ai_chose/issues/10)：保留7組原畫面差異附件與基準，操作補跑通過不等於視覺通過；新布局另做回歸。','[#10七組歷史畫面差異已逐組裁決](issues910/index.html)，已從待辦撤下。原始ZIP、expected／actual／diff與SHA保留；新版操作回歸另行執行，真人與實機仍由T07驗收。')
if 2 in removed_tasks:queue='\n'.join(line for line in queue.splitlines() if not line.startswith('- [ ] **P1 / T02**'))+'\n'
if latest_intake.exists():
 queue=queue.replace('# 核實任務欄（2026-12-11）','# 核實任務欄（2026-12-13）')
 queue=queue.replace('- [ ] **P0 / T03** 領取[小批覆核任務G01–G13](group-batches/index.html)，G01為暫隔離3張，其餘每批5張。核清群組並補人工簽認；缺別名、轉載、連拍或同物件證據繼續待查。只改本批，交回完整63筆。','- [ ] **P0 / T03** 依[已整合63筆補證](updates-20261213/candidate-evidence-63.json)核對來源與群組，按ID回報剩餘疑義與人工裁決；不再重做G01–G13補證交件。三張維持暫隔離；別名、轉載、連拍及同物件未確認者保留待查。')
 queue+='\n## 2026-12-13 新回交驗收\n\n[本批結果](updates-20261213/index.html)：T05沒有新的50筆回交，維持10已驗收／50待交。T03的13批補證檔案驗收完成，不再要求重做交件；人工群組核清仍0/63，三張暫隔離與來源待查保留。Issue #4由擁有者重開，沒有新裁決；不自動關閉或恢復T02待辦。\n'
if continuation_intake.exists():
 queue=queue.replace('# 核實任務欄（2026-12-13）','# 核實任務欄（2026-12-14）').replace('## T05：10筆已驗收，剩餘50筆與原圖核實','## T05：50筆新回交待確認，17筆證據已補候選')
 queue='\n'.join('- [ ] **P0 / T05** 核對[新回交差異與候選60筆](updates-20261214/index.html)：新增50筆已回交；先確認主文與附件簽認範圍、新SHA、覆核者及17筆補回的manifest證據，不要求重做原10筆或整批50張。補回內容不是人工簽認。' if line.startswith('- [ ] **P0 / T05** [續評50張]') else line for line in queue.splitlines())+'\n'
 queue=queue.replace('## 2026-12-13 新回交驗收','## 2026-12-14 最新回交處理').replace('[本批結果](updates-20261213/index.html)：T05沒有新的50筆回交，維持10已驗收／50待交。','[T05本批結果](updates-20261214/index.html)：收到全60筆勾選版本，新增50筆待確認；17筆單件證據已從可信manifest補回待確認候選。原10筆維持已驗收，新增驗收0筆。')
if issue6_intake.exists():
 queue+='\n## T05：Issue #6補登，避免重做整批\n\n- [ ] **P0 / T05** [驗收3筆新增回交](T05-issue6/index.html)：commons-165857640、commons-76058116、commons-165470238。與#9原10筆重疊7筆，合計13個聲明ID；正式仍10筆，3筆為既有待確認50筆的子集，不另增加待辦數。\n- [ ] **P0 / T05** commons-61803092保留兩份原觀察與「右方衣物不清楚」備註；不互相覆寫。提交端60筆技術報告已登錄，不要求重交同一份；維護端原圖核實另計。\n- [ ] **P0 / T03** T05 commons-36869733與G10 commons-81691638的Artist同指User:Jmabel，列跨批來源待查；不改群組或永久排除。commons-30137107／commons-27326495僅搬運者Clusternote相同，原Flickr帳號不同，不據此合併。\n'
(O/'verification-queue.md').write_text(queue,'utf-8')
out=['# 緊急協作專區\n\n更新：2026-12-09。網站仍為 v7；本區是協作資料，不會自動回傳或訓練。\n\n## 接手方法\n\n1. 在 GitHub Issue 留言領取任務 ID，註明負責人，避免重複。\n2. T01已由Issue #3完成；接著核對群組與原圖，不寫正式切分。隊友各自匯出，不直接改已封存資料。\n3. 將結果 JSON 透過 PR 放到 `collaboration/submissions/<姓名>/`，或附在協作 Issue；疑義寫明 ID、位置、理由與來源。\n4. 分歧交由維護者裁決後再匯入，完成標記不等於准許訓練。\n\n## 當前狀態\n\n63張已確認（單件23／多件20／非衣物20）；Issue #3的11張已匯入，尚未核准訓練。2張舊盲測疑義獨立處理。舊排除資料不恢復。原始訓練私人照片不公開；本區提供最新公開候選圖片、來源授權與完整研究清單／報告。舊報告的「下一步」是當時狀態，以本清單為準。\n\n## 任務清單\n']
for i,(priority,title,link,desc) in enumerate(tasks,1):
 if i in removed_tasks:continue
 out.append(f'\n- [ ] **T{i:02} {priority} · {task_states[i]} · {title}** — [{title}]({link})。{desc}\n')
out.append('\nP0：來源與保管阻塞優先。P1：接著驗收或並行測試。P2：品質改善與後續研究。已完成或已被取代的任務直接撤下；證據保留於原路徑。\n\n[逐項核實清單](verification-queue.md) · [Issues #9／#10 驗收證據](issues910/index.html)\n')
out.append('\n## 提交格式\n\n任務ID／負責人／資料ID／建議分類／第一主體／第二主體／同款群組／排除原因／來源授權／裝置或重現步驟。每人使用獨立檔名；不要加入私人衣櫥備份或個資。\n\n## 封存規則\n\n已觀察盲測不得回流訓練；舊版候選與已排除資料僅作追溯。所有資料清單與報告在 evidence/，不是可直接拿來訓練的核准集。\n')
(O/'README.md').write_text(''.join(out).replace('更新：2026-12-09','更新：2026-12-14' if continuation_intake.exists() else '更新：2026-12-13' if latest_intake.exists() else '更新：2026-12-12').replace('2張舊盲測疑義獨立處理。','兩張舊盲測疑義已依使用者裁決為單件襯衫，T02撤下，歷史紀錄保留。' if 2 in removed_tasks else '2張舊盲測疑義獨立處理。'),'utf-8')
style='body{font:16px system-ui;max-width:1050px;margin:auto;padding:28px;background:#f5f2ec;color:#302a23}a{color:#72502d}article{padding:20px;margin:14px 0;background:white;border:1px solid #ddd5c8;border-radius:14px}p{line-height:1.7}img{max-width:100%;max-height:500px}small{display:block}h1{font-size:28px}'
style+='article[data-priority="P0"]{border-left:6px solid #a12632}article[data-priority="P1"]{border-left:6px solid #9a5b00}article[data-priority="P2"]{border-left:6px solid #245b9e}.priority{display:inline-block;padding:3px 9px;border-radius:6px;font-weight:700;margin:0 6px}[data-priority="P0"] .priority{background:#fbe7e9;color:#851b28}[data-priority="P1"] .priority{background:#fff0d5;color:#774400}[data-priority="P2"] .priority{background:#e6effc;color:#174779}.legend{display:flex;gap:12px;flex-wrap:wrap}.legend span{padding:5px 9px;border-radius:6px}.legend .p0{background:#fbe7e9;color:#851b28}.legend .p1{background:#fff0d5;color:#774400}.legend .p2{background:#e6effc;color:#174779}'
cards=f'<p>更新：2026-12-12 · {len(tasks)-len(removed_tasks)}項待辦。已完成項目直接撤下。</p><div class="legend" aria-label="優先級說明"><span class="p0">P0 紅色・先解除阻塞</span><span class="p1">P1 琥珀色・接著驗收</span><span class="p2">P2 藍色・後續改善</span></div>'
if latest_intake.exists():cards=cards.replace('更新：2026-12-12','更新：2026-12-13')
if continuation_intake.exists():cards=cards.replace('更新：2026-12-13','更新：2026-12-14')
cards+=''.join(f'<article data-task="T{i:02}" data-priority="{p}"><small>T{i:02} · <strong>{p}</strong> · {task_states[i]}</small><h2><a href="{l}">{t}</a></h2><p>{d}</p></article>' for i,(p,t,l,d) in sorted(enumerate(tasks,1),key=lambda x:(x[1][0],x[0])) if i not in removed_tasks)
cards=cards.replace('<strong>P0</strong>','<strong class="priority">P0</strong>').replace('<strong>P1</strong>','<strong class="priority">P1</strong>').replace('<strong>P2</strong>','<strong class="priority">P2</strong>')
cards='<aside><h2><a href="updates-20261213/index.html">最新回交驗收</a> · <a href="verification-queue.md">剩餘待辦與交件規則</a></h2><p>已驗收的13批補證不用重做；T05仍待50筆續評回交。補證、人工核清及原圖查核分開處理。</p></aside>'+cards
if continuation_intake.exists():
 cards=cards.replace('href="updates-20261213/index.html">最新回交驗收','href="updates-20261214/index.html">最新T05回交處理').replace('已驗收的13批補證不用重做；T05仍待50筆續評回交。補證、人工核清及原圖查核分開處理。','T05已收到新增50筆勾選；17筆證據補回待確認候選，尚未新增驗收。13批補證不重做，63筆人工群組核清、原圖與盲測保管仍待確認。')
if issue6_intake.exists():cards='<aside><h2><a href="T05-issue6/index.html">Issue #6補登：3筆與來源關聯</a></h2><p>保留原10筆，另3筆待驗收；原始備註及技術證據已登錄，不重做整批、不自動簽認。</p></aside>'+cards
(O/'index.html').write_text(f'<!doctype html><html lang="zh-Hant"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>緊急協作專區｜衣序</title><style>{style}</style><h1>緊急協作專區</h1><p>63筆回交格式與原圖核對通過；三張來源暫隔離，群組仍待核清。網站維持 v7。</p><p><a href="README.md">交接規則</a> · <a href="https://github.com/EricbobXD/school.clothing_ai_chose/issues">GitHub 領取／回報</a> · <a href="../">返回衣序</a></p><p>本批先完成來源衝突處置與群組核清，不切分、不跑模型。覆核結果匯出後請透過 PR 或 Issue 交回。</p>{cards}</html>','utf-8')
qc=''.join(f'<article><h2>{x["id"]}</h2><img src="{x["photo"]}" alt="待釐清衣物照片"><p>封存：MultiGarment；請描述第二件獨立衣物的位置與外觀，或提出不同意見及理由。禁止直接改封存標註。</p><p>作者：{html.escape(str(x["artist"]))} · <a href="{html.escape(str(x["source"]),quote=True)}">原來源</a> · <a href="{html.escape(str(x["licenseUrl"]),quote=True)}">{html.escape(str(x["license"]))}</a></p></article>' for x in questions)
(O/'questions.html').write_text(f'<!doctype html><html lang="zh-Hant"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>封存標註疑義</title><style>{style}</style><a href="index.html">返回協作區</a><h1>2 張標註疑義</h1><p>這是已觀察的盲測，僅補充證據，不回流訓練。請依 ID 在 GitHub 回報第二主體描述。</p>{qc}</html>','utf-8')
if 2 in removed_tasks:
 qc=''.join(f'<article><h2>{x["id"]}</h2><img src="{x["photo"]}" alt="已裁決的單件襯衫"><p>{html.escape(x["currentDecision"]["description"])}</p><p>目前裁決：SingleGarment / Top。封存歷史答案仍為MultiGarment，未覆寫，也未重算分數。</p></article>' for x in questions)
 (O/'questions.html').write_text(f'<!doctype html><html lang="zh-Hant"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>T02 已裁決</title><style>{style}</style><a href="index.html">返回協作區</a><h1>T02 已完成裁決</h1><p>2026-12-12依使用者明確指示，兩張均為單件長袖襯衫。任務已撤下，不再要求第二主體證據。</p><a href="evidence/docs/verification/T02-resolution-20261212.json">裁決JSON及封存SHA</a>{qc}</html>','utf-8')
inventory=[{'path':str(p.relative_to(O)).replace('\\','/'),'bytes':p.stat().st_size,'sha256':hashlib.sha256(p.read_bytes()).hexdigest()} for p in O.rglob('*') if p.is_file() and p.name!='inventory.json']
(O/'inventory.json').write_text(json.dumps(inventory,ensure_ascii=False,indent=2),'utf-8')
print(json.dumps({'files':len(inventory),'bytes':sum(x['bytes'] for x in inventory),'tasks':len(tasks)}))

# Owner completion is the final authority over historical generated task counts.
if (R/'collaboration/t05-completion-20261217/resolution.json').exists():
 exec(compile((R/'tools/complete-t05.py').read_text('utf-8'),str(R/'tools/complete-t05.py'),'exec'),{'__file__':str(R/'tools/complete-t05.py')})

# Current work curation supersedes historical task cards, without deleting evidence.
if (R/'collaboration/emergency-cleanup-20261217/queue.json').exists():
 exec(compile((R/'tools/curate-emergency.py').read_text('utf-8'),str(R/'tools/curate-emergency.py'),'exec'),{'__file__':str(R/'tools/curate-emergency.py')})
