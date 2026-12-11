"""Prepare an unexecuted human/device acceptance package. Never opens a camera."""
import html, json, shutil
from pathlib import Path
R=Path(__file__).resolve().parents[1]
O=R/'collaboration/device-acceptance-20261211';O.mkdir(exist_ok=True)
D=R/'docs/verification'
cases=[]
def case(id,title,steps,expected,record,area):
 cases.append(dict(id=id,title=title,priority='P1',area=area,required=True,steps=steps,expected=expected,record=record))
case('D01','測試環境與版本',[
 '使用測試裝置或測試用瀏覽器設定檔，從正式HTTPS網址開啟網站；已有資料請先備份並記下原偏好。鏡頭參考不包含在完整備份中，清除參考應留到最後。',
 '記錄頁尾網站版本（本包基準1.8.1）、手機型號、OS／瀏覽器版本、網路與螢幕方向。先以一般模式測試；私密模式需另開一份回報。',
 '在個人設定暫用體感一般、穿著不限、比例不特別指定；原設定另外記錄，以便測後恢復。'],
 '確認是在實體手機；尺寸模擬、遠端桌面或桌面瀏覽器不能算實機。記下實際版本，不假定版本等同本包基準。',
 '型號、OS、瀏覽器、網站版本、日期、一般／私密模式、網路、是否有協助者。','環境')
case('P01','拒絕鏡頭權限後恢復',[
 '尚未點擊前確認鏡頭沒有啟動；先按「開啟鏡頭預覽」。第一次權限詢問先拒絕；若已授權，從瀏覽器網站權限撤回後再測，不清除整個網站資料。',
 '讀取錯誤提示，再從網站權限允許，回到工具按開始。完成此案例後關閉鏡頭。'],
 '拒絕時明確顯示原因，可重試；不產生新比例參考或假成功。恢復權限後可以重新開始，不需重裝。',
 '拒絕／恢復時的文字、是否重試成功；不能只填「可用」。','權限')
case('C01','無人或全身不完整時不給比例',[
 '取得參與者同意後開始；先讓畫面無人，再讓參與者只露半身或頭／腳靠近邊緣。不要為測試邀未同意者入鏡。',
 '觀察提示、進度及結果區；記下測前已保存參考的時間，避免把舊參考誤認成新結果。'],
 '提示找不到人物、截斷或可見度不足，不能完成新比例；已有舊參考可以保留，但時間不應更新。',
 '場景、實際提示、是否出現可套用的新結果、舊參考時間是否改變。','辨識')
case('C02','衣物狀態自我確認',[
 '分別選「寬鬆／長裙」及「不確定」，按開始；再換選「合身衣褲」。',
 '只在確實可看清輪廓、本人願意參與時使用合身選項；不需脫衣。'],
 '寬鬆或不確定時阻擋分析並說明；合身選項才可繼續。這是使用者自我確認，不能回報成模型已自動辨識衣物鬆緊。',
 '三種選項的提示、是否開啟鏡頭或產生結果。','辨識')
case('C03','真人正向分析與重複觀察',[
 '只留一位已同意的參與者，穿輪廓清楚的合身衣褲。手機固定、鏡頭約腰高，正面站直，頭頂至鞋底入鏡，手臂稍離腰側，避免背光。',
 '按開始，依實際提示調整；等待連續穩定畫面完成，不用模擬影像、不手改儲存值。初次模型下載和推論時間分開記錄。',
 '記下畫面中的粗略輪廓描述、穿法與比例偏好；同位置同衣物可再試兩次，逐次記錄，不能只挑最好的一次。隨時可停止。'],
 '至少有一次真人成功結果，進度完成且有可理解的建議。重複結果如明顯不穩定則列待判定；一次成功不代表身材量測準確或可估計準確率。按指示仍無法完成且原因不明，列待判定並回報，不為通過而改門檻。',
 '每次成功／拒判、提示、耗時及結果標題；不需要身體尺寸、體重、性別或原始人像。','辨識')
case('C04','完成後鏡頭停止與結果可達',[
 '真人分析完成後觀察系統鏡頭使用指示與工具狀態。',
 '手機應收起空預覽並到達結果區；檢查套用、返回、下載可點。再按重新分析，確認預覽恢復，最後按關閉鏡頭。'],
 '完成後顯示鏡頭已關閉，系統指示應在合理延遲後消失；結果和套用操作可達。重新分析可恢復預覽，關閉後停止，不在背景繼續擷取。',
 '系統指示、結果位置、重新分析／關閉行為及是否有遮擋。','手機操作')
case('C05','前後鏡頭、指定裝置與預覽方向',[
 '先按「開啟鏡頭預覽」核對畫面，此時無點位或比例結果；按開始檢查等模型就緒後確認關節點跟隨人體、前後鏡頭疊圖對齊，關閉顯示再開啟，無人時不殘留舊點。切換前／後鏡頭或指定裝置後需重新開預覽；電腦若有USB鏡頭可另測指定裝置。用遮住對應鏡頭核對實際來源，不只看選單文字。',
 '觀察前鏡頭的鏡像、後鏡頭非鏡像，以及骨架是否跟隨同一人物。'],
 '切換確實生效，前鏡頭採鏡像、後鏡頭不鏡像，骨架與畫面對齊。裝置缺鏡頭或瀏覽器無法切換時列受阻，寫原因，不算通過。',
 '前／後實際鏡頭、選單、方向、骨架對齊，不能只填「選到後鏡頭」。','手機操作')
case('C06','切背景或鎖屏停止',[
 '在鏡頭分析中切到其他分頁／App，另測一次鎖屏後解鎖。',
 '回到工具，查看狀態與鏡頭使用指示；重新開始前不再按任何開啟操作。'],
 '離開後停止擷取；回來不自動重開鏡頭。能主動重新開始。若仍顯示使用中或自動重啟，記錄失敗與重現步驟。',
 '分頁／App／鎖屏各自的實際行為與系統指示。','手機操作')
case('A01','只有明確套用才保存新結果',[
 '完成一份新結果，先不按套用，回個人設定；原先沒有參考時應仍未完成，原先已有參考時應仍是舊時間。',
 '返回結果，按「套用比例與配色」，讀成功訊息，再回個人設定。'],
 '未按套用不把新結果保存；按下後才顯示已套用與新時間，粗略輪廓對應的穿法／色群合理一致，不保存人像或原始身體尺寸。',
 '套用前／後時間、畫面結果標題、成功或失敗提示；不能僅因看到「已套用」就省略前後比較。','比例套用')
case('A02','兩分頁及返回連結同步',[
 '由個人設定開啟工具，完成並套用後切回原本的個人設定分頁。',
 '另走一次工具內「返回個人設定」連結，比較兩個返回途徑；必要時重新整理確認。'],
 '兩條途徑都能讀到同一份新參考，不要求手動修改儲存或反覆重啟網站。若手機暫停背景分頁，回到前景後仍能更新。',
 '分頁開啟方式、切回／返回連結各自結果與時間。','比例套用')
case('S01','色系與比例偏好',[
 '個人設定依序選暖調大地、藍灰清爽、黑白灰，記錄上衣／下身／鞋或點綴色票。',
 '切換「想呈現的比例」，特別查看拉長比例，再切回自然。',
 '不要用個人膚色好壞評分；只檢查選項、說明與色票是否相符。'],
 '色系切換能保存，色票與說明同步；拉長比例採較連續色彩的規則方向。輪廓不同或腿身軸不同可能影響深淺配置，不要求每位參與者相同HEX，也不宣稱身形決定適合色相。',
 '各次色系、比例選項、色票／說明、重整後是否一致。','配色')
case('S02','明確暗黑優先，偏好不被覆寫',[
 '先把個人色系選藍灰。回搭配設定，探索模式、手動晴朗25°C、風格填「暗黑」並生成。',
 '查看兩套色票、說明與歷史，再回個人設定看長期色系；另用「不要暗黑但想簡約」試一次。'],
 '暗黑採黑灰深色層次，說明本次風格優先；長期個人色系仍為藍灰。否定暗黑不強制套深色。圖庫不足可缺圖，不能用其他色照片充當黑色款。',
 '輸入文字、兩套色群、優先序提示、個人色系是否保持。','配色')
case('I01','有圖時核對品項與近似顏色',[
 '用探索模式、手動晴朗25°C、風格「簡約」、藍灰色系生成，逐套查看照片與目標色。',
 '核對照片品項、近似色系與明度，點開至少一張原來源及授權連結，再返回。'],
 '至少核對一張實際顯示的照片；無破圖、無橫向裁切且可讀署名。不能把卡其當藍灰、深藍當黑灰，或把T恤當襯衫／裙。照片是近似色與品項參考，不證明版型、材質、尺寸或庫存；不要求逐像素等同HEX。若沒有任何照片可比對，此項列受阻，不能算照片核對通過。',
 '提案編號、品項、目標色、照片描述、來源連結及符合／不符理由。','參考照片')
case('I02','缺圖不勉強配對',[
 '用暗黑風格，或復古的裙款等目前圖庫不支援項目查看缺圖狀態。',
 '核對品項文字、缺圖原因、目標色與找款入口。'],
 '有明確缺圖原因，保留目標色和文字；不使用不同品項／色系湊圖。此項通過只代表缺圖處理正確，不等於圖庫完整。',
 '缺圖品項、提示、是否曾顯示錯誤替代照片。','參考照片')
case('H01','生成紀錄與重新整理',[
 '在一般模式生成兩套，記錄參考時間、色系、比例及兩套色票。',
 '重新整理生成頁，關閉再重新開啟網站，回看最新穿搭；核對當時設定。',
 '改目前個人色系後再看舊紀錄，確認舊色票沒有被改寫。'],
 '同一筆紀錄保留當時方向、色系與兩套結果，沒有刷新即遺失或被目前偏好取代。不能用私密分頁關閉後本就清除資料的行為判定一般模式失敗。',
 '紀錄時間／提案、重整前後差異、使用的瀏覽模式。','歷史保存')
case('R01','清除參考與探索門檻',[
 '此案例最後做：在個人設定清除此參考，回探索模式嘗試生成。',
 '回看舊穿搭，再切衣櫥模式。若已有測試衣物可檢查原流程，沒有衣物就只核對缺衣物提示，不要求額外上傳私人照片。'],
 '清除後顯示尚未完成，新的探索生成要求先做比例參考；舊紀錄仍可回看。衣櫥模式不因沒有鏡頭參考而被阻擋，既有偏好與衣物不被刪除。',
 '清除、探索阻擋、歷史保留及衣櫥模式的各別結果。','比例套用')
case('M01','直橫向與安全區',[
 '直向、橫向各走一次個人設定、鏡頭結果及穿搭頁；捲到最後一個操作。',
 '核對瀏海／挖孔、Home指示區、底部膠囊與瀏覽器工具列展開／收起時的遮擋。'],
 '沒有非必要橫向捲動；套用、返回、清除、生成與紀錄操作可點且不被固定導覽擋住。旋轉不意外產生新比例或丟掉已保存結果。',
 '方向、被遮住的控制項與重現位置；尺寸模擬不能替代此項。','手機操作')
case('M02','鍵盤開啟與收起',[
 '在活動、風格、手動溫度、身高欄位逐一輸入，開啟並收起實際手機鍵盤。',
 '嘗試捲動至套用／生成，使用系統完成鍵或返回鍵收鍵盤；不要只用自動填值。'],
 '焦點與目前輸入可見，能到達下一步，不被浮動導覽壓住；收鍵盤後版面恢復，數值和捲動不異常跳失。',
 '輸入欄位、鍵盤型態、遮擋與收起結果。','手機操作')
case('M03','大字與減少動態',[
 '使用系統文字放大與瀏覽器可用的放大設定，查看色系選單、色票、缺圖文字及套用按鈕。',
 '開啟系統減少動態，測比例切換及頁面切換，測後還原原設定。'],
 '文字可讀、可捲動、操作不裁切，不能只靠色彩辨識選項。減少動態不妨礙完成流程；不要求固定卡片高度。',
 '字級／縮放設定、減少動態狀態、裁切或動畫問題。','手機操作')
case('X01','VoiceOver／TalkBack',[
 'iOS開VoiceOver，Android開TalkBack；記錄版本或隨系統版本。',
 '以朗讀焦點操作衣物自我確認、開始、結果、套用、色系與清除，另檢查拒判／保存錯誤訊息可否聽到。可由已同意的同伴協助站位，需記錄協助。'],
 '控制項有可理解的名稱，焦點順序合理；結果和失敗原因可感知，關閉／返回後可繼續。只靠視覺點到按鈕不算朗讀測試通過。',
 '螢幕閱讀器、無法到達或未朗讀的元素、焦點移動及協助方式。','無障礙')
assert len(cases)==20 and len({x['id'] for x in cases})==20
guide='''# 真人鏡頭與 iOS／Android 實機驗收

狀態：**尚未執行**。本包基準網站1.8.1，衣物模型v7；不重訓、不改權重或姿態門檻。既有桌面自動化與WASM拒判測試不能替代真人正向流程或實體手機。

## 領取與準備

1. 在協作Issue留言領取`T07-IOS`（iPhone／Safari）或`T07-ANDROID`（Android／Chrome），寫負責人與裝置；每個裝置／瀏覽模式各交一份報告，不合併兩平台。
2. 正式網址：https://ericbobxd.github.io/school.clothing_ai_chose/ 。先做D01。需要網路下載模型與本人同意使用鏡頭；測試可隨時中止，不要求脫衣或測量身體。
3. 先跑環境／權限／拒判，再跑真人正向、明確套用、配色與照片、歷史；最後才清除參考。之後完成直橫向、鍵盤、大字及螢幕閱讀器。
4. 回報以文字為主。截圖先遮臉、背景、通知、帳號等個資；不要附人像原圖、衣櫥備份或醫療／身體測量資訊。這份回報只供功能驗收，不授權把照片加入訓練。

## 判定與交件

- `pending`未測、`pass`通過、`fail`可重現失敗、`blocked`受阻、`needs_review`待判定。不要以「未遇到」或模擬通過代替實測。
- 每列必填實際操作、觀察結果與日期／時間；失敗、受阻、待判定再填原因、重現步驟、預期／實際及重試結果。證據可以是具體文字，不強制錄下人像。
- I01有圖核對與I02缺圖處理分開；沒圖不能當成照片匹配通過。C03只有操作及穩定性觀察，不能據少數人或三次試驗宣稱身材辨識準確率。
- 每平台須有實體裝置、同意的真人鏡頭正向流程及20列實測結果；X01需真的使用VoiceOver／TalkBack。任何必測列未完成或待判定，都維持「未完成」。維護者核對證據後才可結案，不因上傳JSON自動通過。
- 問題優先級：P0＝非預期擷取／上傳、資料遺失；P1＝無法分析／套用／生成、錯配色或照片、手機或朗讀阻擋核心操作；P2＝不阻擋任務的外觀／文字問題。
- 使用report-template.md或report-template.json，檔名`T07-IOS-裝置代號-日期`或`T07-ANDROID-裝置代號-日期`，附回協作Issue，寫明測完哪些案例。維持三張來源暫隔離，不切分、不重訓。

## 操作案例
'''
for c in cases:
 guide+=f"\n### {c['id']} {c['title']}\n\n"+'\n'.join(f'{i}. {s}' for i,s in enumerate(c['steps'],1))+f"\n\n**通過條件：**{c['expected']}\n\n**記錄：**{c['record']}\n"
guide+='''

## 不在本包自動結案的項目

整站衣物加入、Modal焦點、備份／復原等仍見device-acceptance.md總表。此包不改動既有研究資料；遇問題先回報重現，不自行修標、調參或重訓。
'''
(D/'live-camera-device-acceptance.md').write_text(guide,encoding='utf-8')
template={'schemaVersion':1,'taskId':'T07','platformTaskId':'','baselineAppVersion':'1.8.1','executionType':'real-device-human','overallStatus':'not_executed','testerAlias':'','runDateTaipei':'','device':{'physicalDeviceConfirmed':False,'platform':'','model':'','osVersion':'','browser':'','browserVersion':'','mode':'regular','network':''},'appVersionObserved':'','realPersonCameraUsed':False,'participantConsentConfirmed':False,'assistiveTechnology':{'tested':False,'name':'','version':''},'cameraAttempts':[],'results':[{'caseId':c['id'],'status':'pending','testedAt':'','actualSteps':'','observed':'','evidence':[],'issuePriority':None,'blockerOrFailureReason':'','retestResult':''} for c in cases],'review':{'maintainerVerified':False,'verifiedBy':'','verifiedAt':''},'modelRetrainingPerformed':False}
write=lambda p,v:p.write_text(json.dumps(v,ensure_ascii=False,indent=2),encoding='utf-8')
write(D/'live-camera-report-template.json',template)
report='''# T07 實機驗收回報

任務：T07-IOS／T07-ANDROID（選一）
測試者代號：
日期／時區：Asia/Taipei
實體裝置確認：否（實測後改填）
型號／OS版本：
瀏覽器／版本／一般或私密模式：
網站版本（實際頁尾）：
網路／直橫向：
真人參與且同意鏡頭測試：否（實測後改填；不填姓名或身體尺寸）
VoiceOver／TalkBack與版本／協助方式：
總體狀態：未執行（必測未全完成不得填通過）

## 真人分析嘗試

| 次數 | 完成或拒判 | 實際提示／結果標題 | 下載與分析耗時 | 衣物或站位改動 |
|---|---|---|---|---|
| 1 | 未測 | | | |
| 2 | 未測 | | | |
| 3 | 未測 | | | |

## 案例結果

狀態：未測／通過／失敗／受阻／待判定。每列記錄實際操作、觀察與時間；不要只勾通過。敏感截圖需遮蔽，不交人像原圖。

| 案例 | 狀態 | 實際操作與觀察（含時間） | 證據位置／重現問題 |
|---|---|---|---|
'''
report+=''.join(f"| {c['id']} {c['title']} | 未測 | | |\n" for c in cases)
report+='''

## 每個問題複製一份

- 案例ID／優先級P0、P1或P2：
- 重現步驟：
- 預期結果：
- 實際結果：
- 發生次數／總嘗試次數：
- 鏡頭結果、套用時間、選擇的色系與比例（如相關）：
- 提案／品項／目標色／照片原來源（如相關）：
- 手機方向、鍵盤或朗讀設定（如相關）：
- 重試結果／暫時解法：
- 已遮蔽的證據連結（或具體文字）：

## 維護者欄（測試者勿代填）

證據核對：未完成
是否結案：否
真人及實機通過不等於身形準確率已建立。本回報不變更標註、切分或模型。
'''
(D/'live-camera-report-template.md').write_text(report,encoding='utf-8')
for name,src in [('README.md','live-camera-device-acceptance.md'),('report-template.md','live-camera-report-template.md'),('report-template.json','live-camera-report-template.json')]:shutil.copyfile(D/src,O/name)
write(O/'cases.json',{'schemaVersion':1,'baselineAppVersion':'1.8.1','cases':cases})
write(O/'status.json',{'status':'not_executed','physicalDevicesVerified':0,'humanCameraRunsVerified':0,'platforms':[{'taskId':'T07-IOS','priority':'P1','device':'實體iPhone','browser':'Safari','screenReader':'VoiceOver','status':'not_executed','passedCases':0,'requiredCases':20},{'taskId':'T07-ANDROID','priority':'P1','device':'實體Android手機','browser':'Chrome','screenReader':'TalkBack','status':'not_executed','passedCases':0,'requiredCases':20}],'automaticTestsAreNotDeviceAcceptance':True,'retrainingAuthorized':False})
esc=html.escape
cards=''.join(f'<details data-case="{c["id"]}"><summary>{esc(c["id"])} · {esc(c["title"])}</summary><ol>'+''.join(f'<li>{esc(s)}</li>' for s in c['steps'])+f'</ol><p><strong>通過條件：</strong>{esc(c["expected"])}</p><p><strong>記錄：</strong>{esc(c["record"])}</p></details>' for c in cases)
(O/'index.html').write_text(f'''<!doctype html><html lang="zh-Hant"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>真人鏡頭與實機驗收｜衣序</title><style>body{{font:16px system-ui;max-width:1050px;margin:24px auto;padding:0 18px;background:#f5f2ec;color:#302a23}}h1{{font-size:27px}}p,li{{line-height:1.75;overflow-wrap:anywhere}}a{{color:#72502d}}.actions{{display:flex;gap:10px;flex-wrap:wrap}}.actions a{{display:inline-block;padding:10px 14px;border:1px solid #c9bcaa;border-radius:8px;background:white}}section,details{{background:white;padding:16px;border:1px solid #ddd5c8;border-radius:12px;margin:12px 0}}summary{{cursor:pointer;min-height:28px;font-weight:600}}.pending{{background:#fff0d5;color:#774400;padding:5px 10px;border-radius:6px;display:inline-block}}small{{display:block}}@media(max-width:450px){{h1{{font-size:23px}}}}</style><h1>真人鏡頭與 iOS／Android 實機驗收</h1><p class="pending">P1 · 尚未實測 · iOS 0/20、Android 0/20</p><p>基準1.8.1。文件準備完成不代表實機通過。領取一個平台任務，每裝置各交一份報告；不重訓。</p><nav class="actions"><a href="README.md">完整操作指南</a><a href="report-template.md" download>下載Markdown回報表</a><a href="report-template.json" download>下載JSON回報表</a><a href="https://ericbobxd.github.io/school.clothing_ai_chose/#profile" target="_blank" rel="noopener noreferrer">開啟個人設定 ↗</a><a href="../index.html">返回emergency</a></nav><section><h2>先領取任務</h2><p><strong>T07-IOS：</strong>實體iPhone／Safari／VoiceOver。<br><strong>T07-ANDROID：</strong>實體Android／Chrome／TalkBack。</p><p>先記版本與環境 → 權限及拒判 → 真人正向 → 套用、色群、照片、歷史 → 最後清除參考 → 直橫向、鍵盤、大字、朗讀。下方每列均須實測；不能把桌面模擬勾成通過。</p><p>回報以具體文字為主，截圖先遮蔽人像與個資，不附原始人像或衣櫥備份。未測、受阻與待判定都保留，不自行改參數。</p></section><h2>20項操作案例</h2>{cards}<section><h2>如何交回</h2><p>使用回報模板，寫批號、測試者代號、裝置、實際版本、每案時間與觀察，附回協作Issue。失敗另列預期／實際、重現及重試。維護者核對後才結案；上傳報告不會自動通過。</p><p><a href="cases.json">案例清單JSON</a> · <a href="status.json">平台待測狀態</a></p></section></html>''',encoding='utf-8')
print(json.dumps({'cases':len(cases),'platforms':2,'verifiedDevices':0,'cameraOpened':False,'modelExecuted':False}))
