// Builds a self-contained human review page from frozen outputs; no inference.
import fs from 'node:fs';import crypto from 'node:crypto';import path from 'node:path';import assert from 'node:assert/strict';import {fileURLToPath} from 'node:url';
const root=path.dirname(path.dirname(fileURLToPath(import.meta.url))),dir=path.join(root,'collaboration/issue11-acceptance-20261211');
const load=file=>JSON.parse(fs.readFileSync(path.join(dir,file),'utf8').replace(/^\uFEFF/,''));
const names=['original-results.json','original-human-ratings.json','new-rule-results.json'];
const hashes=Object.fromEntries(names.map(file=>[file,crypto.createHash('sha256').update(fs.readFileSync(path.join(dir,file))).digest('hex')]));
const payload={original:load(names[0]),originalHuman:load(names[1]),revised:load(names[2]),hashes,ids:[1,9,12,20,22,28]};
assert.equal(payload.original.rows.length,30);assert.equal(payload.revised.rows.length,30);assert.equal(payload.revised.humanRatings,null);assert.equal(payload.revised.rulesVersion,'rules-v4');assert.equal(payload.original.rows.filter(x=>!payload.ids.includes(Number(x.id))).length,24);assert.deepEqual(Object.keys(payload.originalHuman.humanRatings).map(Number),payload.ids);
const template=fs.readFileSync(path.join(root,'tools/issue11-review.template.html'),'utf8');
fs.writeFileSync(path.join(dir,'review.html'),template.replace('/*REVIEW_DATA*/',JSON.stringify(payload).replace(/</g,'\\u003c')));
const handoff={schemaVersion:1,task:'T09-issue11-review',sourceHashes:hashes,revisedSix:payload.ids,originalUnrated:payload.original.rows.map(x=>x.id).filter(id=>!payload.ids.includes(Number(id))),humanReviewComplete:false,modelExecuted:false,splitWritten:false,steps:['先填覆核者，重評新版6組，不能沿用原分數','可分批交件；未完成維持待評，匯出完整JSON','原版24組另分頁續評，與新版評分分開保存','缺件、規則與個人偏好分開描述；無實照無法判斷可明選','將T09-issue11-human-review.json附回Issue #11，由維護者驗收，不自動匯入']};
fs.writeFileSync(path.join(dir,'review-handoff.json'),JSON.stringify(handoff,null,2)+'\n');
const index=path.join(dir,'index.html');let html=fs.readFileSync(index,'utf8');const marker='<section id="rereview-entry"><h2>隊友接手：新版6組重評／原版24組續評</h2><p>原評分保持不變。兩輪使用獨立評分區，不互相套用；未填項維持待評，沒有實照可選無法判斷。</p><a href="review.html">開啟人工重評頁 →</a> · <a href="review-handoff.json">交接清單與來源SHA</a> · <a href="README.md">接手步驟</a> · <a href="issues-check.json">最新Issues查核</a> · <a href="handoff-validation.json">1.8.1自動驗證範圍</a><p>填寫覆核者，分批匯出完整JSON附回Issue #11。頁面會嘗試暫存草稿，請以匯出檔作交件依據；沒有送出或自動簽認。</p></section>';
html=html.replace(/<section id="rereview-entry">[\s\S]*?<\/section>/,'');html=html.replace('<section>',marker+'<section>').replace('<h2>本批發布驗證</h2>','<h2>1.8.0既有發布驗證</h2>');fs.writeFileSync(index,html);
console.log(JSON.stringify({revised:6,originalPending:24,hashes,modelExecuted:false}));
