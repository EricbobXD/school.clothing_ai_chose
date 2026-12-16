"""Render the current work queue separately from completed and paused evidence."""
import hashlib,html,json,shutil
from pathlib import Path
R=Path(__file__).resolve().parents[1];P=R/'public/emergency';D=R/'collaboration/emergency-cleanup-20261217';D.mkdir(exist_ok=True)
snapshot=R/'collaboration/issues-check-20261214-followup/issues-snapshot.json'
saved=D/'issues-snapshot.json'
if snapshot.exists() and not saved.exists():shutil.copy2(snapshot,saved)
issues=json.loads(saved.read_text('utf-8'))
active=[
 {'id':'T07','priority':'P1','title':'真人鏡頭與 iOS／Android 實機驗收','link':'device-acceptance/index.html','status':'兩平台仍未驗收','action':'領取 iOS 或 Android，依20項清單走真人鏡頭→明確套用→配色與參考照片→保存回看；測鍵盤、直橫向及 VoiceOver／TalkBack。回報實際部署版本、裝置及失敗步驟。','doneWhen':'每平台交回實際觀察與結果，維護者核對；模擬測試不代替真人與實機。'},
 {'id':'T09','priority':'P1','title':'真實衣櫥的穿搭美感評分','link':'../aesthetic-review.html','status':'工具已完成，真人評分待回交','action':'用同一衣櫥建立六組固定對照，交給隊友各自評整體好看、比例、配色、風格符合與願不願意穿；標記規則、資料不足、缺件或個人偏好。','doneWhen':'交回同一對照包ID的評分JSON；未填維持待評，無法判斷可明選，不沿用舊版合成評分。'}]
deferred=[
 {'id':'T03','priority':'P2','status':'暫緩，未宣稱完成','title':'來源與同款群組的未決關聯','link':'updates-20261213/index.html','remaining':'63筆人工群組核清仍未完成，三張維持暫隔離；Jmabel共同署名僅是來源關聯，搬運者相同不等於同款。13批補證與原圖格式核對已完成，不重做。','resumeWhen':'重新啟動資料使用或模型評測前。'},
 {'id':'T04','priority':'P2','status':'暫緩，未宣稱完成','title':'授權欄位、群組代號與盲測保管','link':'issues78/README.md','remaining':'歷史數據稽核已完成；三張授權文字、兩張community來源方法、14張群代號對應與30張盲測保管仍未驗收。','resumeWhen':'需要使用相關資料或獨立盲測前。'},
 {'id':'T06','priority':'P2','status':'草案暫緩','title':'結構標註及實驗規則草案','link':'issues78/README.md','remaining':'歷史分析已驗收；前襟開口／襯衫例外、配件欄位與拍攝證據、實驗方法仍未裁決。','resumeWhen':'明確決定更新標註規則或規劃新實驗時。'},
 {'id':'T10','priority':'P2','status':'實驗暫緩','title':'模型實驗前置條件','link':'https://github.com/EricbobXD/school.clothing_ai_chose/issues/12','remaining':'v7檔案與歷史指標核對已完成；新實驗與門檻沒有放行，不把受阻研究列成當前網站任務。','resumeWhen':'另行授權模型迭代並滿足資料前置條件時。'}]
removed=[{'id':'T01','reason':'11張回交已匯入，不重複派工。'},{'id':'T02','reason':'兩張已依擁有者裁決為單件襯衫，不重開照片覆核；Issue #4仍開啟不代表新工作已授權。'},{'id':'T05','reason':'60件已依擁有者裁決完成並套用，Issues #6／#9已關閉。'},{'id':'T08','reason':'七組歷史畫面差異已逐組裁決；文件與回歸準備工作不再列待辦。'},{'id':'T09-old','reason':'舊無實照30組與新版6組重評要求已被真實衣櫥對照取代；原評分保留，不要求補做舊24組。'}]
data={'date':'2026-12-17','status':'current-web-work-first','issuesSnapshotSha256':hashlib.sha256(saved.read_bytes()).hexdigest(),'issuesCheckedAt':issues['checkedAt'],'issueCount':len(issues['issues']),'newIssues':[],'newHumanReturns':False,'active':active,'deferred':deferred,'removed':removed,'activeCount':2,'p0ActiveCount':0,'modelVersion':'garment-v7','modelExecuted':False,'splitWritten':False,'trainingStarted':False,'notes':['暫緩不等於驗收通過。','不自動關閉其他仍開啟的Issues。','來源、授權及盲測限制保留，不因撤下急件而解除。']}
(D/'queue.json').write_text(json.dumps(data,ensure_ascii=False,indent=2)+'\n','utf-8')
dest=P/'audit-20261217';dest.mkdir(exist_ok=True)
for f in D.iterdir():
 if f.is_file():shutil.copy2(f,dest/f.name)
style='*{box-sizing:border-box}body{font:16px/1.7 system-ui;max-width:1100px;margin:auto;padding:24px;background:#f5f2ec;color:#382f26}h1{font-size:27px}h2{font-size:21px}a{color:#725535}article,section,details{background:white;border:1px solid #ded4c4;border-radius:12px;padding:18px;margin:16px 0;overflow-wrap:anywhere}article[data-priority=P1]{border-left:6px solid #9a5b00}.priority{display:inline-block;background:#fff0d5;color:#774400;padding:3px 9px;border-radius:6px}.p2{background:#e6effc;color:#174779}.legend{display:flex;flex-wrap:wrap;gap:10px}.legend span{padding:4px 9px;border-radius:6px}.p0{background:#fbe7e9;color:#851b28}.p1{background:#fff0d5;color:#774400}nav{display:flex;flex-wrap:wrap;gap:16px}summary{cursor:pointer;min-height:44px}small{display:block}table{width:100%;border-collapse:collapse}td,th{text-align:left;vertical-align:top;border-bottom:1px solid #ddd;padding:10px}button,a:focus-visible{outline-offset:3px}@media(max-width:600px){body{padding:14px}article,section,details{padding:14px}table,tbody,tr,td,th{display:block}th{border:0}}'
cards=''.join(f'<article data-task="{x["id"]}" data-priority="{x["priority"]}"><small>{x["id"]} · <strong class="priority">{x["priority"]}</strong> · {x["status"]}</small><h2><a href="{x["link"]}">{x["title"]}</a></h2><p>{x["action"]}</p><p><strong>交件標準：</strong>{x["doneWhen"]}</p></article>' for x in active)
page=f'<!doctype html><html lang="zh-Hant"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>緊急協作專區｜衣序</title><style>{style}</style><h1>緊急協作專區</h1><p>更新：2026-12-17 · 2項當前待辦。已完成與被取代的工作撤下；資料研究暫緩。</p><nav><a href="../">返回衣序</a><a href="verification-queue.md">交件步驟</a><a href="audit-20261217/index.html">整理依據與暫緩事項</a></nav><div class="legend" aria-label="優先級說明"><span class="p0">P0：網站阻斷／資料遺失（目前未列）</span><span class="p1">P1：目前可接手的實測</span><span class="p2">P2：研究前置，暫緩</span></div>{cards}<p>新Issues與回交已核對，沒有新增的人工驗收結果。網站維持v7；不切分、不跑模型、不重訓。</p></html>'
(P/'index.html').write_text(page,'utf-8')
(P/'issue11/review.html').write_text('<!doctype html><html lang="zh-Hant"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>舊評分入口已被取代</title><style>'+style+'</style><a href="../index.html">← 當前待辦</a><h1>舊無實照評分入口已被取代</h1><p>不再要求補做原24組或沿用舊6組評分。原始結果、54欄評分與驗收紀錄仍保留。</p><p><a href="../../aesthetic-review.html">開啟真實衣櫥美感對照</a> · <a href="original-human-ratings.json">原始人工評分</a> · <a href="index.html">歷史驗收紀錄</a></p></html>','utf-8')
rows=''.join(f'<tr><td>{x["id"]} · {x["priority"]}</td><td>{x["title"]}：{x["remaining"]}</td><td>{x["resumeWhen"]}</td></tr>' for x in deferred)
audit=f'<!doctype html><html lang="zh-Hant"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>協作區整理依據</title><style>{style}</style><a href="../index.html">← 當前待辦</a><h1>協作區整理 · 2026-12-17</h1><p>當前僅T07、T09兩項P1。暫緩工作沒有被標成完成，也不解除來源或盲測限制。</p><section><h2>撤下的已完成／被取代工作</h2><ul>'+''.join(f'<li>{x["id"]}：{x["reason"]}</li>' for x in removed)+f'</ul><p><a href="../T05/completion/index.html">60件完成決議與套用版</a></p></section><section><h2>P2 暫緩事項（不列當前派工）</h2><table><thead><tr><th>任務</th><th>仍未完成</th><th>恢復條件</th></tr></thead><tbody>{rows}</tbody></table></section><p>Issues核對時間：{html.escape(issues["checkedAt"])}。共12則，#6／#9已關閉，沒有新增人工回交；其他仍開啟的Issue本次不自動關閉。</p><nav><a href="queue.json">完整狀態JSON</a><a href="issues-snapshot.json">本次Issues快照</a></nav></html>'
(dest/'index.html').write_text(audit,'utf-8')
readme='# 緊急協作專區\n\n更新：2026-12-17。首頁只列目前可接手的網站實測，已完成／被取代工作撤下；資料前置研究暫緩。\n\n'
queue='# 當前待辦與交件步驟 · 2026-12-17\n\n目前2項P1，沒有列為P0的網站阻塞。資料來源與模型研究列P2暫緩，不等於驗收完成。\n\n'
for x in active:
 readme+=f'- **{x["id"]} · {x["priority"]} · [{x["title"]}]({x["link"]})**：{x["status"]}。{x["action"]}\n\n'
 queue+=f'## {x["id"]} · {x["priority"]} · {x["title"]}\n\n- [ ] {x["action"]}\n- [ ] {x["doneWhen"]}\n\n'
queue+='T07請每平台交回一份實機報告，不上傳身材原照；T09每人交回獨立評分JSON，照片對照包只交給已同意的隊友。\n\n'
tail='[整理依據與P2暫緩事項](audit-20261217/index.html) · [完整任務狀態JSON](audit-20261217/queue.json)\n\n不切分、不跑模型、不重訓。原始回交與驗收證據保留，不因撤下派工而解除資料限制。\n'
(P/'README.md').write_text(readme+tail,'utf-8');(P/'verification-queue.md').write_text(queue+tail,'utf-8')
inventory=[{'path':str(p.relative_to(P)).replace('\\','/'),'bytes':p.stat().st_size,'sha256':hashlib.sha256(p.read_bytes()).hexdigest()} for p in P.rglob('*') if p.is_file() and p.name!='inventory.json']
(P/'inventory.json').write_text(json.dumps(inventory,ensure_ascii=False,indent=2),'utf-8')
print(json.dumps({'active':[x['id'] for x in active],'deferred':[x['id'] for x in deferred],'removed':[x['id'] for x in removed],'modelExecuted':False,'splitWritten':False}))
