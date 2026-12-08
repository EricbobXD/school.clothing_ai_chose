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
out=['# 緊急協作專區\n\n更新：2026-12-09。網站仍為 v7；本區是協作資料，不會自動回傳或訓練。\n\n## 接手方法\n\n1. 在 GitHub Issue 留言領取任務 ID，註明負責人，避免重複。\n2. T01已由Issue #3完成；接著核對群組與切分。隊友各自匯出，不直接改已封存資料。\n3. 將結果 JSON 透過 PR 放到 `collaboration/submissions/<姓名>/`，或附在協作 Issue；疑義寫明 ID、位置、理由與來源。\n4. 分歧交由維護者裁決後再匯入，完成標記不等於准許訓練。\n\n## 當前狀態\n\n63張已確認（單件23／多件20／非衣物20）；Issue #3的11張已匯入，尚未核准訓練。2張舊盲測疑義獨立處理。舊排除資料不恢復。原始訓練私人照片不公開；本區提供最新公開候選圖片、來源授權與完整研究清單／報告。舊報告的「下一步」是當時狀態，以本清單為準。\n\n## 任務清單\n']
for i,(priority,title,link,desc) in enumerate(tasks,1):
 checked='x' if i==1 else ' '
 out.append(f'\n- [{checked}] **T{i:02} {priority} {title}** — [{title}]({link})。{desc}\n')
out.append('\n## 提交格式\n\n任務ID／負責人／資料ID／建議分類／第一主體／第二主體／同款群組／排除原因／來源授權／裝置或重現步驟。每人使用獨立檔名；不要加入私人衣櫥備份或個資。\n\n## 封存規則\n\n已觀察盲測不得回流訓練；舊版候選與已排除資料僅作追溯。所有資料清單與報告在 evidence/，不是可直接拿來訓練的核准集。\n')
(O/'README.md').write_text(''.join(out),'utf-8')
style='body{font:16px system-ui;max-width:1050px;margin:auto;padding:28px;background:#f5f2ec;color:#302a23}a{color:#72502d}article{padding:20px;margin:14px 0;background:white;border:1px solid #ddd5c8;border-radius:14px}p{line-height:1.7}img{max-width:100%;max-height:500px}small{display:block}h1{font-size:28px}'
cards=''.join(f'<article><small>T{i:02} · {p}</small><h2><a href="{l}">{t}</a></h2><p>{d}</p></article>' for i,(p,t,l,d) in enumerate(tasks,1))
(O/'index.html').write_text(f'<!doctype html><html lang="zh-Hant"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>緊急協作專區｜衣序</title><style>{style}</style><h1>緊急協作專區</h1><p>先領取任務，再各自覆核並交回結果。63 張已確認、2 張舊標註疑義。11張覆核已依Issue #3匯入，尚未核准訓練。網站維持 v7。</p><p><a href="README.md">完整交接與提交規則</a> · <a href="https://github.com/EricbobXD/school.clothing_ai_chose/issues">GitHub 領取／回報</a> · <a href="../">返回衣序</a></p><p>T01已完成；接著做T03群組核對。公開候選與封存資料分開；此頁不會自動上傳結果，匯出後請透過 PR 或 Issue 交回。</p>{cards}</html>','utf-8')
qc=''.join(f'<article><h2>{x["id"]}</h2><img src="{x["photo"]}" alt="待釐清衣物照片"><p>封存：MultiGarment；請描述第二件獨立衣物的位置與外觀，或提出不同意見及理由。禁止直接改封存標註。</p><p>作者：{html.escape(str(x["artist"]))} · <a href="{html.escape(str(x["source"]),quote=True)}">原來源</a> · <a href="{html.escape(str(x["licenseUrl"]),quote=True)}">{html.escape(str(x["license"]))}</a></p></article>' for x in questions)
(O/'questions.html').write_text(f'<!doctype html><html lang="zh-Hant"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>封存標註疑義</title><style>{style}</style><a href="index.html">返回協作區</a><h1>2 張標註疑義</h1><p>這是已觀察的盲測，僅補充證據，不回流訓練。請依 ID 在 GitHub 回報第二主體描述。</p>{qc}</html>','utf-8')
inventory=[{'path':str(p.relative_to(O)).replace('\\','/'),'bytes':p.stat().st_size,'sha256':hashlib.sha256(p.read_bytes()).hexdigest()} for p in O.rglob('*') if p.is_file() and p.name!='inventory.json']
(O/'inventory.json').write_text(json.dumps(inventory,ensure_ascii=False,indent=2),'utf-8')
print(json.dumps({'files':len(inventory),'bytes':sum(x['bytes'] for x in inventory),'tasks':len(tasks)}))
