"""Render the current work queue separately from completed and paused evidence."""
import datetime,hashlib,html,json,shutil
from pathlib import Path
R=Path(__file__).resolve().parents[1];P=R/'public/emergency';D=R/'collaboration/emergency-cleanup-20261217';D.mkdir(exist_ok=True)
snapshot=R/'collaboration/issues-check-20261214-followup/issues-snapshot.json'
saved=D/'issues-snapshot.json'
if snapshot.exists() and not saved.exists():shutil.copy2(snapshot,saved)
issues=json.loads(saved.read_text('utf-8'))
active=[
 {'id':'T07','priority':'P1','title':'真人鏡頭與 iOS／Android 實機驗收','link':'device-acceptance/index.html','status':'Issue #13：iPhone回報已核對，修正待實機複測','action':'先複測Issue #13：手動新增可跳過模型；鏡頭60秒未完成顯示最近原因並停止，可重新檢查。自動測試不代表iPhone已通過。領取 iOS 或 Android，依20項清單走真人鏡頭→明確套用→配色與參考照片→保存回看；測鍵盤、直橫向及 VoiceOver／TalkBack。回報實際部署版本、裝置及失敗步驟。','doneWhen':'每平台交回實際觀察與結果，維護者核對；模擬測試不代替真人與實機。'},
 {'id':'T09','priority':'P1','title':'真實衣櫥的穿搭美感評分','link':'../aesthetic-review.html','status':'工具已完成，真人評分待回交','action':'用同一衣櫥建立六組固定對照，交給隊友各自評整體好看、比例、配色、風格符合與願不願意穿；標記規則、資料不足、缺件或個人偏好。','doneWhen':'交回同一對照包ID的評分JSON；未填維持待評，無法判斷可明選，不沿用舊版合成評分。'}]
deferred=[
 {'id':'T03','priority':'P2','status':'暫緩，未宣稱完成','title':'來源與同款群組的未決關聯','link':'updates-20261213/index.html','remaining':'63筆人工群組核清仍未完成，三張維持暫隔離；Jmabel共同署名僅是來源關聯，搬運者相同不等於同款。13批補證與原圖格式核對已完成，不重做。','resumeWhen':'重新啟動資料使用或模型評測前。'},
 {'id':'T04','priority':'P2','status':'暫緩，未宣稱完成','title':'授權欄位、群組代號與盲測保管','link':'issues78/README.md','remaining':'歷史數據稽核已完成；三張授權文字、兩張community來源方法、14張群代號對應與30張盲測保管仍未驗收。','resumeWhen':'需要使用相關資料或獨立盲測前。'},
 {'id':'T06','priority':'P2','status':'草案暫緩','title':'結構標註及實驗規則草案','link':'issues78/README.md','remaining':'歷史分析已驗收；前襟開口／襯衫例外、配件欄位與拍攝證據、實驗方法仍未裁決。','resumeWhen':'明確決定更新標註規則或規劃新實驗時。'},
 {'id':'T10','priority':'P2','status':'實驗暫緩','title':'模型實驗前置條件','link':'https://github.com/EricbobXD/school.clothing_ai_chose/issues/12','remaining':'v7檔案與歷史指標核對已完成；新實驗與門檻沒有放行，不把受阻研究列成當前網站任務。','resumeWhen':'另行授權模型迭代並滿足資料前置條件時。'}]
removed=[{'id':'T01','reason':'11張回交已匯入，不重複派工。'},{'id':'T02','reason':'兩張已依擁有者裁決為單件襯衫，不重開照片覆核；Issue #4仍開啟不代表新工作已授權。'},{'id':'T05','reason':'60件已依擁有者裁決完成並套用，Issues #6／#9已關閉。'},{'id':'T08','reason':'七組歷史畫面差異已逐組裁決；文件與回歸準備工作不再列待辦。'},{'id':'T09-old','reason':'舊無實照30組與新版6組重評要求已被真實衣櫥對照取代；原評分保留，不要求補做舊24組。'}]
ready_path=R/'collaboration/t09-ready-20261217/status.json'
t09_ready=json.loads(ready_path.read_text('utf-8')) if ready_path.exists() else None
if t09_ready:
 assert t09_ready['packagePrepared'] and t09_ready['distribution']['privateOnly'] and not t09_ready['distribution']['publicPackageAvailable']
 active[1].update(link='T09/index.html',status='六組對照包已備妥，等待隊友評分回交',action='向負責人私下索取已備妥的101件衣櫥對照包；解壓後開「先讀我.html」→「開始評分」，不要各自重新建立。依五項評分與問題原因填寫，可分批回交。',doneWhen='交回 T09-ratings-代號-包ID.json；包ID需為 '+t09_ready['packageId']+'。包已準備不等於真人評分通過，照片包勿公開。')
if t09_ready and t09_ready.get('latestIssueReviewCheck',{}).get('status')=='no-current-rating-return':
 active[1]['status']='六組對照包已備妥，Issue #11尚無新版評分回交'
demand_path=R/'collaboration/t09-ready-20261217/demand-five-status.json'
demand_ready=json.loads(demand_path.read_text('utf-8')) if demand_path.exists() else None
if demand_ready:
 assert demand_ready['caseCount']==5 and demand_ready['distribution']['privateOnly'] and not demand_ready['distribution']['publicPackageAvailable']
 active[1].update(title='真實衣櫥五組需求美感評分',link='T09/index.html',status='五組對照包已備妥，等待隊友評分回交',action='向專案負責人私下索取五組私人ZIP，核對包ID；解壓後開index.html，另有101件候選頁。自動採用與手動指定各兩套，依各邊條件評六項美感與兩套差異，可先交一組。',doneWhen='只私下交回 '+demand_ready['returnFormat']+'；包ID為 '+demand_ready['packageId']+'。未填維持待評，舊六組評分不能當本批回交，照片包勿公開。')

retest_path=D/'issue13-retest-check.json'
retest=json.loads(retest_path.read_text('utf-8')) if retest_path.exists() else None
if retest:
 checked=datetime.datetime.fromisoformat(retest['checkedAt'].replace('Z','+00:00')).astimezone(datetime.timezone(datetime.timedelta(hours=8))).strftime('%Y-%m-%d %H:%M')
 active[0]['status']='Issue #13：尚無修正後實機複測回交'
 active[0]['action']=f'最近查核（台灣時間）：{checked}。Issue #13仍只有原始受阻回報，沒有新留言或複測附件；手動新增、60秒逾時提示與重新檢查三項均待實機確認。請於修正後網站重測並記錄裝置、時間、提示原文與結果；原始失敗紀錄不當作複測。'
 active[0]['latestRetestCheck']=retest
data={'date':'2026-12-18' if demand_ready else '2026-12-17','status':'current-web-work-first','issuesSnapshotSha256':hashlib.sha256(saved.read_bytes()).hexdigest(),'issuesCheckedAt':issues['checkedAt'],'issueCount':len(issues['issues']),'newIssues':[13],'newHumanReturns':True,'active':active,'deferred':deferred,'removed':removed,'activeCount':2,'p0ActiveCount':0,'modelVersion':'garment-v7','modelExecuted':False,'splitWritten':False,'trainingStarted':False,'notes':['暫緩不等於驗收通過。','不自動關閉其他仍開啟的Issues。','來源、授權及盲測限制保留，不因撤下急件而解除。']}
(D/'queue.json').write_text(json.dumps(data,ensure_ascii=False,indent=2)+'\n','utf-8')
dest=P/'audit-20261217';dest.mkdir(exist_ok=True)
for f in D.iterdir():
 if f.is_file():shutil.copy2(f,dest/f.name)
style='*{box-sizing:border-box}body{font:16px/1.7 system-ui;max-width:1100px;margin:auto;padding:24px;background:#f5f2ec;color:#382f26}h1{font-size:27px}h2{font-size:21px}a{color:#725535}article,section,details{background:white;border:1px solid #ded4c4;border-radius:12px;padding:18px;margin:16px 0;overflow-wrap:anywhere}article[data-priority=P1]{border-left:6px solid #9a5b00}.priority{display:inline-block;background:#fff0d5;color:#774400;padding:3px 9px;border-radius:6px}.p2{background:#e6effc;color:#174779}.legend{display:flex;flex-wrap:wrap;gap:10px}.legend span{padding:4px 9px;border-radius:6px}.p0{background:#fbe7e9;color:#851b28}.p1{background:#fff0d5;color:#774400}nav{display:flex;flex-wrap:wrap;gap:16px}summary{cursor:pointer;min-height:44px}small{display:block}table{width:100%;border-collapse:collapse}td,th{text-align:left;vertical-align:top;border-bottom:1px solid #ddd;padding:10px}button,a:focus-visible{outline-offset:3px}@media(max-width:600px){body{padding:14px}article,section,details{padding:14px}table,tbody,tr,td,th{display:block}th{border:0}}'
if t09_ready:
 t09_out=P/'T09';t09_out.mkdir(exist_ok=True)
 shutil.copy2(ready_path,t09_out/'status.json')
 pid=html.escape(t09_ready['packageId'])
 latest=t09_ready.get('latestIssueReviewCheck')
 latest_html='';latest_text=''
 if latest:
  checked=datetime.datetime.fromisoformat(latest['checkedAt'].replace('Z','+00:00')).astimezone(datetime.timezone(datetime.timedelta(hours=8))).strftime('%Y-%m-%d %H:%M')
  latest_text=f'最近查核（台灣時間）：{checked}。Issue #11尚無新版評分回交；目前只有舊模擬評分與維護者交件通知。沒有新版JSON可核對完整度與問題歸因，不計算缺失分數。'
  latest_html='<p class="t09-latest-check" role="status">'+html.escape(latest_text)+'</p>'
 guide=f'''# T09 六組美感評分：包已備妥，等待回交

本批使用12月5日備份的同一批101件衣物，六組共24套展示；不固定單品。包ID：{t09_ready['packageId']}。

1. 私下向專案負責人索取已備妥的對照包。解壓後開「先讀我.html」，再按「開始評分」；不用安裝環境，可離線評分。不要每人重建一份。
2. 填自己的代號，依序評日常輕鬆、朋友聚會、正式會議、戶外活動、寒冷通勤、亮眼派對。每組修改前後各兩套，分別評整體好看、比例、配色、風格符合、願不願意穿：1很不符合、3普通、5很符合；看不出來選「無法判斷」。
3. 選整組較喜歡的版本，勾問題原因（規則選錯／衣物資料不足／衣櫥缺件／個人偏好／沒有明顯問題／無法判斷），簡述哪件需要怎麼改。
4. 按「匯出評分JSON」，把 T09-ratings-代號-包ID.json 交回專案負責人。可先交部分，未填仍待評；每人各交一份。後續載入同包及自己的評分JSON可續填。

只有正式會議的前後選用衣物不同，其餘五組相同，可選差不多。不要因標成修改後就提高分數；照片拼排不是試穿，比例看不出來可選無法判斷。

若手機預覽器不能執行HTML，可到衣序的美感對照頁，匯入私下取得的 T09-six-case-package.json。沒有公開照片包下載。

只回交評分JSON；不要把照片包放到公開Issue或GitHub。包已準備不等於真人評分已完成。沒有調整推薦規則、不切分、不重訓。
'''
 (t09_out/'評分與回交說明.md').write_text(guide+'\n'+latest_text+'\n','utf-8')
 (t09_out/'index.html').write_text(f'''<!doctype html><html lang="zh-Hant"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>T09 對照包已備妥</title><style>{style}</style><a href="../index.html">← 當前待辦</a><h1>T09：對照包已備妥</h1>{latest_html}<p><strong class="priority">P1</strong> 等待隊友評分回交，尚未完成人工美感驗收。</p><p>12月5日備份 · 同一批101件衣物 · 六組情境 · 修改前後共24套展示 · 不固定單品。</p><p>包ID：<code>{pid}</code></p><section><h2>取得與評分</h2><ol><li>私下向專案負責人索取既有對照包。解壓後開「先讀我.html」→「開始評分」，可離線使用，不要各自重建。</li><li>填自己的代號，評六組：日常輕鬆、朋友聚會、正式會議、戶外活動、寒冷通勤、亮眼派對。</li><li>每套評五項：整體好看、比例、配色、風格符合、願不願意穿。1很不符合／3普通／5很符合；看不出來選無法判斷。</li><li>選較喜歡的版本，標記規則選錯、資料不足、缺件、個人偏好或無法判斷，說明哪件想怎麼改。</li></ol><p>只有正式會議的前後選用衣物不同，其餘五組相同，可選差不多，不要因標成修改後就提高分數。照片拼排不是試穿。</p></section><section id="return"><h2>回交方式</h2><p>按「匯出評分JSON」，將 <code>T09-ratings-代號-包ID.json</code> 交回專案負責人。每人各交一份，可先交部分，未填維持待評；載入同包與自己的JSON可續填。</p><p><strong>照片包不公開。</strong>此頁不提供照片包下載，勿將照片包附到公開Issue或GitHub；只需回交評分JSON。</p></section><nav><a href="評分與回交說明.md" download>下載簡短評分說明</a><a href="../../aesthetic-review.html">開啟線上評分工具</a><a href="https://github.com/EricbobXD/school.clothing_ai_chose/issues/11">新版Issue #11交件指示</a><a href="status.json">不含照片的準備狀態</a></nav><p>離線展示、匯出續填與手機尺寸格式檢查已完成；尚無本批人工評分驗收。推薦規則未調整，模型維持v7，不切分、不重訓。</p></html>''','utf-8')
if demand_ready:
 # Only the metadata above may be public. No private package paths or photos are read here.
 t09_out=P/'T09';t09_out.mkdir(exist_ok=True)
 previous_html=t09_out/'previous-six-case.html'
 if not previous_html.exists():
  old=(t09_out/'index.html').read_text('utf-8').replace('href="status.json"','href="previous-six-case-status.json"').replace('href="評分與回交說明.md"','href="previous-six-case-guide.md"')
  old=old.replace('<h1>T09：對照包已備妥</h1>','<h1>T09 舊六組歷史說明</h1><p>此為歷史入口，當前改評五組需求；請返回當前待辦核對新包ID。</p>')
  previous_html.write_text(old,'utf-8')
 shutil.copy2(ready_path,t09_out/'previous-six-case-status.json')
 if not (t09_out/'previous-six-case-guide.md').exists():shutil.copy2(t09_out/'評分與回交說明.md',t09_out/'previous-six-case-guide.md')
 shutil.copy2(demand_path,t09_out/'status.json')
 pid=html.escape(demand_ready['packageId']);filename=html.escape(demand_ready['returnFormat']);zipname=html.escape(demand_ready['distribution']['privatePackageName']);digest=html.escape(demand_ready['distribution']['privatePackageSha256'])
 case_rows=''.join(f'<li>{html.escape(c["id"]+" · "+c["title"])}</li>' for c in demand_ready['cases'])
 criteria='、'.join(demand_ready['criteria'])
 guide=f'''# T09 五組需求美感評分：等待私人回交

包 ID：{demand_ready['packageId']}。版本 1.11.1；同一批101件備份衣物、五組共20套展示。

1. 透過既有隊內私訊向專案負責人索取 {demand_ready['distribution']['privatePackageName']}，核對包ID後解壓，開啟 index.html；不需安裝環境，可離線操作。公開網站沒有照片包下載。
2. 自動採用與手動指定的場合／風格不同，請各依該邊條件評分。不是演算法修改前後的改善比較。
3. 每套評 {criteria}：1很不符合／3普通／5很符合；比例或材質看不出來選無法判斷。另評每邊兩套差異：1幾乎相同／3有些差異／5明顯不同，差異不等於更好看。
4. 標記推薦規則待查、標籤不足、衣櫥缺件、個人偏好、沒有明顯問題或無法判斷。說明哪邊、哪套、哪件；可開 catalog.html 查101件候選。不能只因沒標籤就判缺件。
5. 填自己的代號，按匯出評分JSON，私下交回 {demand_ready['returnFormat']}。每人獨立回交；可先交一組，其餘維持待評。匯入同包自己的JSON可續填。

照片包、index.html、catalog.html及含照片的資料都不要放公開Issue或GitHub。只回交不含照片的評分JSON。本包purpose為 yixu-demand-aesthetic-ratings，舊六組JSON不可混用。

舊六組包 T09-7f0647c895b23c7f7ca031a7 已轉歷史參考，原證據保留。本批尚未完成人工驗收，沒有預填分數。未調整推薦規則、未加語言模型、不切分、不重訓。
'''
 (t09_out/'評分與回交說明.md').write_text(guide,'utf-8')
 (t09_out/'index.html').write_text(f'''<!doctype html><html lang="zh-Hant"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>T09 五組對照包已備妥</title><style>{style}code{{overflow-wrap:anywhere}} .private{{border-left:5px solid #9a5b00}}</style><a href="../index.html">← 當前待辦</a><h1>T09：五組對照包已備妥</h1><p><strong class="priority">P1</strong> 等待隊友評分回交；尚未完成人工美感驗收。</p><p>包ID：<code>{pid}</code></p><p>同一批101件備份衣物 · 五組需求 · 共20套展示 · 版本1.11.1。</p><section id="get" class="private"><h2>如何取得私人照片包</h2><ol><li>透過既有隊內私訊，向<strong>專案負責人</strong>索取 <code>{zipname}</code>。</li><li>核對上方包ID，解壓後開 <code>index.html</code>，不需安裝環境，可離線評分。</li><li><code>catalog.html</code> 提供完整101件候選，用來核對替代衣物及是否缺件。</li></ol><p>本頁只公開說明，沒有照片包下載；不要把照片包上傳公開Issue或GitHub。</p><details><summary>私下取得ZIP後的SHA256核對值</summary><code>{digest}</code></details></section><section id="rating"><h2>評什麼</h2><p><strong>自動採用與手動指定的條件不同，請各依該邊的場合與風格評分；不是演算法修改前後比較。</strong></p><ul>{case_rows}</ul><p>每套六項：{html.escape(criteria)}。1很不符合／3普通／5很符合；看不出比例或材質請選「無法判斷」。</p><p>每邊再評兩套差異：1幾乎相同／3有些差異／5明顯不同。差異大不代表比較好看。</p><p>問題分為推薦規則待查、標籤不足、衣櫥缺件及個人偏好；說明哪邊、哪套、哪件，必要時指出候選。未填仍待評，不自動補分。</p></section><section id="return"><h2>如何回交</h2><ol><li>填評分者代號，按「匯出評分 JSON（不含照片）」。</li><li>將 <code>{filename}</code> <strong>私下交回專案負責人</strong>，每人各一份。</li><li>可先交一組，其餘維持待評；後續匯入同包自己的評分JSON續填。</li></ol><p>只交JSON，不交照片包。包ID與purpose需符合本五組包，舊六組回交不能混用；填齊不代表搭配通過。</p></section><nav><a href="評分與回交說明.md" download>下載簡短評分說明</a><a href="status.json">不含照片的準備狀態</a></nav><details><summary>舊六組歷史參考，不是本次交件</summary><p>舊包ID：T09-7f0647c895b23c7f7ca031a7。原始評分與Issue查核保留，但不能當成本五組驗收。</p><a href="previous-six-case.html">查看舊六組說明與歷史查核</a></details><p>本批只更新協作說明；未調整推薦規則、未加語言模型、不切分、不重訓。離線、手機與回交格式自動檢查不等於人工美感評分通過。</p></html>''','utf-8')

cards=''.join(f'<article data-task="{x["id"]}" data-priority="{x["priority"]}"><small>{x["id"]} · <strong class="priority">{x["priority"]}</strong> · {x["status"]}</small><h2><a href="{x["link"]}">{x["title"]}</a></h2><p>{x["action"]}</p><p><strong>交件標準：</strong>{x["doneWhen"]}</p></article>' for x in active)
page=f'<!doctype html><html lang="zh-Hant"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>緊急協作專區｜衣序</title><style>{style}</style><h1>緊急協作專區</h1><p>更新：{data["date"]} · 2項當前待辦。已完成與被取代的工作撤下；資料研究暫緩。</p><nav><a href="../">返回衣序</a><a href="verification-queue.md">交件步驟</a><a href="audit-20261217/index.html">整理依據與暫緩事項</a></nav><div class="legend" aria-label="優先級說明"><span class="p0">P0：網站阻斷／資料遺失（目前未列）</span><span class="p1">P1：目前可接手的實測</span><span class="p2">P2：研究前置，暫緩</span></div>{cards}<p>Issue #13已收到iPhone實機觀察：鏡頭3次未完成、新增辨識2次失敗；本批修正後仍待同裝置複測，尚未通過驗收。網站維持v7；不切分、不跑模型、不重訓。</p></html>'
(P/'index.html').write_text(page,'utf-8')
(P/'issue11/review.html').write_text('<!doctype html><html lang="zh-Hant"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>舊評分入口已被取代</title><style>'+style+'</style><a href="../index.html">← 當前待辦</a><h1>舊無實照評分入口已被取代</h1><p>不再要求補做原24組或沿用舊6組評分。原始結果、54欄評分與驗收紀錄仍保留。</p><p><a href="../../aesthetic-review.html">開啟真實衣櫥美感對照</a> · <a href="original-human-ratings.json">原始人工評分</a> · <a href="index.html">歷史驗收紀錄</a></p></html>','utf-8')
rows=''.join(f'<tr><td>{x["id"]} · {x["priority"]}</td><td>{x["title"]}：{x["remaining"]}</td><td>{x["resumeWhen"]}</td></tr>' for x in deferred)
audit=f'<!doctype html><html lang="zh-Hant"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>協作區整理依據</title><style>{style}</style><a href="../index.html">← 當前待辦</a><h1>協作區整理 · 2026-12-17</h1><p>當前僅T07、T09兩項P1。暫緩工作沒有被標成完成，也不解除來源或盲測限制。</p><section><h2>撤下的已完成／被取代工作</h2><ul>'+''.join(f'<li>{x["id"]}：{x["reason"]}</li>' for x in removed)+f'</ul><p><a href="../T05/completion/index.html">60件完成決議與套用版</a></p></section><section><h2>P2 暫緩事項（不列當前派工）</h2><table><thead><tr><th>任務</th><th>仍未完成</th><th>恢復條件</th></tr></thead><tbody>{rows}</tbody></table></section><p>Issues核對時間：{html.escape(issues["checkedAt"])}。共12則，#6／#9已關閉，沒有新增人工回交；其他仍開啟的Issue本次不自動關閉。</p><nav><a href="queue.json">完整狀態JSON</a><a href="issues-snapshot.json">本次Issues快照</a></nav></html>'
(dest/'index.html').write_text(audit,'utf-8')
readme=f'# 緊急協作專區\n\n更新：{data["date"]}。首頁只列目前可接手的網站實測，已完成／被取代工作撤下；資料前置研究暫緩。\n\n'
queue=f'# 當前待辦與交件步驟 · {data["date"]}\n\n目前2項P1，沒有列為P0的網站阻塞。資料來源與模型研究列P2暫緩，不等於驗收完成。\n\n'
for x in active:
 readme+=f'- **{x["id"]} · {x["priority"]} · [{x["title"]}]({x["link"]})**：{x["status"]}。{x["action"]}\n\n'
 queue+=f'## {x["id"]} · {x["priority"]} · {x["title"]}\n\n- [ ] {x["action"]}\n- [ ] {x["doneWhen"]}\n\n'
queue+='T07請每平台交回一份實機報告，不上傳身材原照；T09每人交回獨立評分JSON，照片對照包只交給已同意的隊友。\n\n'
tail='[整理依據與P2暫緩事項](audit-20261217/index.html) · [完整任務狀態JSON](audit-20261217/queue.json)\n\n不切分、不跑模型、不重訓。原始回交與驗收證據保留，不因撤下派工而解除資料限制。\n'
(P/'README.md').write_text(readme+tail,'utf-8');(P/'verification-queue.md').write_text(queue+tail,'utf-8')
inventory=[{'path':str(p.relative_to(P)).replace('\\','/'),'bytes':p.stat().st_size,'sha256':hashlib.sha256(p.read_bytes()).hexdigest()} for p in P.rglob('*') if p.is_file() and p.name!='inventory.json']
(P/'inventory.json').write_text(json.dumps(inventory,ensure_ascii=False,indent=2),'utf-8')
print(json.dumps({'active':[x['id'] for x in active],'deferred':[x['id'] for x in deferred],'removed':[x['id'] for x in removed],'modelExecuted':False,'splitWritten':False}))
