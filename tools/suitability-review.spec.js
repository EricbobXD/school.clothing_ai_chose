import {test,expect} from '@playwright/test';
import fs from 'node:fs';import path from 'node:path';import {pathToFileURL} from 'node:url';import crypto from 'node:crypto';
test('公開緊急協作區只列兩項P1，已完成撤下、P2資料工作暫緩',async({page})=>{
 await page.goto(pathToFileURL(path.resolve('public/emergency/index.html')).href);
 await expect(page.locator('article[data-task]')).toHaveCount(2);
 expect(await page.locator('article[data-task]').evaluateAll(xs=>xs.map(x=>[x.dataset.task,x.dataset.priority]))).toEqual([['T07','P1'],['T09','P1']]);
 await expect(page.locator('article[data-task=T09] a')).toHaveAttribute('href','T09/index.html');
 await expect(page.locator('body')).not.toContainText('T05');
 const q=JSON.parse(fs.readFileSync('public/emergency/audit-20261217/queue.json','utf8'));expect(q.activeCount).toBe(2);expect(q.deferred.map(x=>x.id)).toEqual(['T03','T04','T06','T10']);expect(q.deferred.every(x=>x.priority==='P2')).toBe(true);expect(q.removed.map(x=>x.id)).toContain('T05');expect(q.modelExecuted).toBe(false);expect(q.splitWritten).toBe(false);
 expect(crypto.createHash('sha256').update(fs.readFileSync('public/emergency/audit-20261217/issues-snapshot.json')).digest('hex')).toBe(q.issuesSnapshotSha256);
 for(const width of [320,390,1280]){await page.setViewportSize({width,height:844});expect(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth)).toBe(false);}
 const hrefs=await page.locator('article a').evaluateAll(xs=>xs.map(x=>x.getAttribute('href')));
 for(const href of hrefs){if(href.startsWith('https:'))expect(href).toMatch(/^https:\/\/github\.com\/EricbobXD\/school\.clothing_ai_chose\/issues\/\d+$/);else expect(fs.existsSync(href==='../aesthetic-review.html'?path.resolve('aesthetic-review.html'):path.resolve('public/emergency',href))).toBe(true);}
 await expect(page.locator('article[data-task="T05"]')).toHaveCount(0);
 await expect(page.locator('article[data-task="T09"]')).toContainText('真實衣櫥');
 await page.goto(pathToFileURL(path.resolve('public/emergency/review-11/review-11.html')).href);
 await expect(page.locator('main article')).toHaveCount(11);
 expect(await page.locator('main img').evaluateAll(async xs=>(await Promise.all(xs.map(async x=>{x.loading='eager';try{await x.decode();return false}catch{return true}}))).some(Boolean))).toBe(false);
 await page.goto(pathToFileURL(path.resolve('public/emergency/questions.html')).href);
 await expect(page.locator('article')).toHaveCount(2);
 await expect(page.getByRole('heading',{name:'T02 已完成裁決',exact:true})).toBeVisible();
 await expect(page.locator('article').first()).toContainText('紫色長袖襯衫，平放');
 await expect(page.locator('article').last()).toContainText('白色長袖襯衫，掛起');
 const resolution=JSON.parse(fs.readFileSync('public/emergency/evidence/docs/verification/T02-resolution-20261212.json','utf8'));expect(resolution.decisions.map(x=>x.currentLabel)).toEqual(['SingleGarment','SingleGarment']);expect(resolution.frozenLabelsOverwritten).toBe(false);expect(resolution.scoresRecomputed).toBe(false);for(const [file,sha]of Object.entries(resolution.protectedFileSha256))expect(crypto.createHash('sha256').update(fs.readFileSync(path.join('public/emergency/evidence',file))).digest('hex')).toBe(sha);
 expect(await page.locator('img').evaluateAll(async xs=>(await Promise.all(xs.map(async x=>{try{await x.decode();return false}catch{return true}}))).some(Boolean))).toBe(false);
});
test('11張前景清楚候選可顯示並保留人工確認要求',async({page})=>{
 await page.goto(pathToFileURL(path.resolve('training/input-suitability-clear11-v1/review-11.html')).href);
 await expect(page.locator('main article')).toHaveCount(11);
 await expect(page.locator('#progress')).toHaveText('已完成 0 / 11');
 const broken=await page.locator('main img').evaluateAll(async images=>(await Promise.all(images.map(async im=>{im.loading='eager';try{await im.decode();return null}catch{return im.src}}))).filter(Boolean));expect(broken).toEqual([]);
 const card=page.locator('main article').first();await card.locator('input[type=checkbox]').check();
 await expect(page.locator('#progress')).toHaveText('已完成 1 / 11');
 await card.locator('input[type=text]').nth(1).fill('---');await card.locator('input[type=checkbox]').check();
 await expect(page.locator('#progress')).toHaveText('已完成 0 / 11');
 const promise=page.waitForEvent('download');await page.locator('#export').click();const download=await promise;
 expect(download.suggestedFilename()).toBe('input-suitability-clear11-human-review.json');
 const data=JSON.parse(fs.readFileSync(await download.path(),'utf8'));expect(data.decisions).toHaveLength(11);expect(data.independentHumanReviewComplete).toBe(false);
 await page.setViewportSize({width:390,height:844});expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
});
test('60張適用性覆核要求兩個衣物主體並保留未完成狀態',async({page})=>{
 const errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.goto(pathToFileURL(path.resolve('training/input-suitability-pilot-v1/review-60.html')).href);
 await expect(page.locator('main article')).toHaveCount(60);
 await expect(page.locator('#progress')).toHaveText('已完成 0 / 60');
 const broken=await page.locator('main img').evaluateAll(async rows=>(await Promise.all(rows.map(async im=>{im.loading='eager';try{await im.decode();return null}catch{return im.src}}))).filter(Boolean));expect(broken).toEqual([]);
 await page.locator('#filter').selectOption('MultiGarment');await expect(page.locator('main article')).toHaveCount(20);
 const card=page.locator('main article').first();const evidence=card.locator('input[type=text]');
 await evidence.nth(1).fill('');await card.locator('input[type=checkbox]').check();
 await expect(page.locator('#progress')).toHaveText('已完成 0 / 60');
 await expect(card.locator('.error')).toContainText('兩個不同衣物主體');
 await evidence.nth(1).fill('---');await card.locator('input[type=checkbox]').check();
 await expect(page.locator('#progress')).toHaveText('已完成 0 / 60');
 await evidence.nth(1).fill('右側橘色上衣');await card.locator('input[type=checkbox]').check();
 await expect(page.locator('#progress')).toHaveText('已完成 1 / 60');
 await page.locator('#filter').selectOption('NonGarment');await expect(page.locator('main article')).toHaveCount(20);
 await expect(page.locator('main article select').first()).toHaveValue('NonGarment');
 const downloading=page.waitForEvent('download');await page.locator('#export').click();const download=await downloading;const data=JSON.parse(fs.readFileSync(await download.path(),'utf8'));
 expect(data.purpose).toBe('human-input-suitability-review');expect(data.decisions).toHaveLength(60);expect(data.independentHumanReviewComplete).toBe(false);
 expect(data.decisions.filter(r=>r.humanReviewed)).toHaveLength(1);
 expect(data.decisions.find(r=>r.humanReviewed).targetEvidence).toHaveLength(2);
 await page.setViewportSize({width:390,height:844});expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);expect(errors).toEqual([]);
});
test('三張補充頁不繼承確認，第二主體為空時不能完成',async({page})=>{
 await page.goto(pathToFileURL(path.resolve('training/input-suitability-evidence-repair-v1/review-3.html')).href);
 await expect(page.locator('main article')).toHaveCount(3);await expect(page.locator('#progress')).toHaveText('已完成 0 / 3');
 const card=page.locator('main article').first();await expect(card.locator('input[type=text]').nth(1)).toHaveValue('');
 await card.locator('input[type=checkbox]').check();await expect(page.locator('#progress')).toHaveText('已完成 0 / 3');
 const downloading=page.waitForEvent('download');await page.locator('#export').click();const download=await downloading;
 expect(download.suggestedFilename()).toBe('input-suitability-evidence-repair.json');
 const data=JSON.parse(fs.readFileSync(await download.path(),'utf8'));expect(data.decisions).toHaveLength(3);expect(data.independentHumanReviewComplete).toBe(false);
});
test('14張多件補量頁保持未確認並匯出獨立來源版本',async({page})=>{
 await page.goto(pathToFileURL(path.resolve('training/input-suitability-multi14-v1/review-14.html')).href);
 await expect(page.locator('main article')).toHaveCount(14);await expect(page.locator('#progress')).toHaveText('已完成 0 / 14');
 const broken=await page.locator('main img').evaluateAll(async images=>(await Promise.all(images.map(async im=>{im.loading='eager';try{await im.decode();return null}catch{return im.src}}))).filter(Boolean));expect(broken).toEqual([]);
 const card=page.locator('main article').first();await card.locator('input[type=checkbox]').check();
 await expect(page.locator('#progress')).toHaveText('已完成 1 / 14');
 await card.locator('input[type=text]').nth(1).fill('---');await card.locator('input[type=checkbox]').check();
 await expect(page.locator('#progress')).toHaveText('已完成 0 / 14');
 const promise=page.waitForEvent('download');await page.locator('#export').click();const download=await promise;
 expect(download.suggestedFilename()).toBe('input-suitability-multi14-human-review.json');const data=JSON.parse(fs.readFileSync(await download.path(),'utf8'));
 expect(data.decisions).toHaveLength(14);expect(data.independentHumanReviewComplete).toBe(false);
});
test('實機驗收包提供20項操作與未執行回報模板',async({page})=>{
 const base=path.resolve('public/emergency/device-acceptance');
 const cases=JSON.parse(fs.readFileSync(path.join(base,'cases.json'),'utf8')).cases;
 const report=JSON.parse(fs.readFileSync(path.join(base,'report-template.json'),'utf8'));
 const status=JSON.parse(fs.readFileSync(path.join(base,'status.json'),'utf8'));
 expect(cases).toHaveLength(20);
 expect(report.results.map(x=>x.caseId)).toEqual(cases.map(x=>x.id));
 expect(report.results.every(x=>x.status==='pending')).toBe(true);
 expect(report.overallStatus).toBe('not_executed');
 expect(report.device.physicalDeviceConfirmed).toBe(false);
 expect(report.realPersonCameraUsed).toBe(false);
 expect(report.review.maintainerVerified).toBe(false);
 expect(status.platforms).toHaveLength(2);
 expect(status.platforms.every(x=>x.passedCases===0&&x.requiredCases===20&&x.status==='not_executed')).toBe(true);
 const errors=[];page.on('pageerror',e=>errors.push(e.message));
 const modelRequests=[];page.on('request',r=>{if(/\.wasm|\.task|weights\.bin/.test(r.url()))modelRequests.push(r.url())});
 await page.setViewportSize({width:390,height:844});
 await page.goto(pathToFileURL(path.join(base,'index.html')).href);
 await expect(page.locator('details[data-case]')).toHaveCount(20);
 for(const href of await page.locator('a').evaluateAll(xs=>xs.map(x=>x.getAttribute('href')))){
  if(href&&!/^(https?:|#)/.test(href))expect(fs.existsSync(path.resolve(base,href))).toBe(true);
 }
 expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
 expect(errors).toEqual([]);expect(modelRequests).toEqual([]);
});

test('Issues9/10驗收保留原始證據、10筆簽認與7組差異',async({page})=>{
 const base=path.resolve('public/emergency/issues910'),nine=JSON.parse(fs.readFileSync(path.join(base,'issue9-receipt.json'),'utf8')),ten=JSON.parse(fs.readFileSync(path.join(base,'issue10-receipt.json'),'utf8'));
 expect(nine.checks.every(x=>x.pass)).toBe(true);expect(nine.acceptedReviewedCount).toBe(10);expect(nine.unsignedCount).toBe(50);expect(nine.exporterOmittedSingleEvidenceIds).toHaveLength(20);expect(nine.originalsIndependentlyVerified).toBe(0);expect(nine.approvedForTraining).toBe(false);expect(nine.splitWritten).toBe(false);
 expect(ten.comparisons).toHaveLength(7);expect(ten.comparisons.every(x=>x.historicalExpectedMatches19b8e03&&x.sameDimensions)).toBe(true);expect(ten.modelExecuted).toBe(false);
 await page.goto(pathToFileURL(path.join(base,'index.html')).href);await expect(page.locator('.comparison')).toHaveCount(7);
 expect(await page.locator('img').evaluateAll(async xs=>(await Promise.all(xs.map(async x=>{x.loading='eager';try{await x.decode();return true}catch{return false}}))).every(Boolean))).toBe(true);
 await page.setViewportSize({width:390,height:844});expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
 await page.goto(pathToFileURL(path.resolve('public/emergency/index.html')).href);await expect(page.locator('[data-task="T08"]')).toHaveCount(0);
});

test('Issues9/10驗收：原60張副本與manifest保留，交件頁已退役',async({page})=>{
 const root=path.resolve('public/emergency/T05/development-review');const manifest=JSON.parse(fs.readFileSync(path.join(root,'manifest.json'),'utf8'));expect(manifest.items).toHaveLength(60);
 for(const item of manifest.items){expect(crypto.createHash('sha256').update(fs.readFileSync(path.join(root,item.relativePath))).digest('hex')).toBe(item.sha256);}
 await page.goto(pathToFileURL(path.join(root,'review.html')).href);await expect(page.locator('h1')).toContainText('60件已完成');await expect(page.locator('input,select,textarea,button')).toHaveCount(0);await expect(page.getByRole('link',{name:'完整60件套用版 JSON'})).toHaveAttribute('href','../completion/applied-development-60.json');
});

test('Issue11驗收保留6組原始評分、24組未評，新結果不冒用舊評分',async({page})=>{
 const base=path.resolve('public/emergency/issue11'),receipt=JSON.parse(fs.readFileSync(path.join(base,'receipt.json'),'utf8')),original=JSON.parse(fs.readFileSync(path.join(base,'original-results.json'),'utf8')),human=JSON.parse(fs.readFileSync(path.join(base,'original-human-ratings.json'),'utf8')),next=JSON.parse(fs.readFileSync(path.join(base,'new-rule-results.json'),'utf8'));
 const {humanRatings,...rest}=human,{humanRatings:unused,...before}=original;expect(rest).toEqual(before);
 expect(receipt.acceptedCaseIds).toEqual([1,9,12,20,22,28]);expect(receipt.requiredFieldsVerified).toBe(54);expect(receipt.unratedCases).toBe(24);expect(receipt.shortageAnswersUnknown).toBe(6);expect(receipt.modelExecuted).toBe(false);expect(receipt.splitWritten).toBe(false);
 expect(next.humanRatings).toBeNull();expect(next.rows).toHaveLength(30);expect(next.rows.every(x=>x.newHumanRating===null)).toBe(true);expect(receipt.comparison.afterShoeOnlyCases).toHaveLength(0);expect(receipt.comparison.afterIdenticalCases).toEqual([11,12,13,14,15]);
 await page.goto(pathToFileURL(path.join(base,'index.html')).href);await expect(page.getByRole('heading',{name:/情境 \d/})).toHaveCount(6);await page.setViewportSize({width:390,height:844});expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
});

test('最新回交驗收：保留12/13歷史證據，T03人工仍0且T05顯示最新回交',async({page})=>{
 const root=path.resolve('public/emergency/updates-20261213'),receipt=JSON.parse(fs.readFileSync(path.join(root,'receipt.json'),'utf8')),candidate=JSON.parse(fs.readFileSync(path.join(root,'candidate-evidence-63.json'),'utf8')),base=JSON.parse(fs.readFileSync('public/emergency/group-batches/base-63.json','utf8'));
 expect(receipt.T05.acceptedReviewed).toBe(10);expect(receipt.T05.pendingHumanReviews).toBe(50);expect(receipt.T05.newReviewsAccepted).toBe(0);expect(receipt.T03.batchesVerified).toBe(13);expect(receipt.T03.uniqueUpdatedIds).toBe(63);expect(receipt.T03.humanSignoffCount).toBe(0);expect(receipt.T03.sourceHoldsCount).toBe(3);expect(receipt.splitWritten).toBe(false);expect(receipt.modelExecuted).toBe(false);
 expect(crypto.createHash('sha256').update(fs.readFileSync(path.join(root,'T03-G01-G13-verified.zip'))).digest('hex')).toBe(receipt.T03.archiveSha256);expect(candidate.items).toHaveLength(63);expect(candidate.items.every(x=>x.groupReviewComplete===false)).toBe(true);const allowed=new Set(['groupEvidence','confirmedSameProductGroup','pendingChecks','groupReviewComplete','reviewedBy','reviewedAt']);for(let i=0;i<63;i++){const filtered=x=>Object.fromEntries(Object.entries(x).filter(([k])=>!allowed.has(k)));expect(filtered(candidate.items[i])).toEqual(filtered(base.items[i]));for(const check of base.items[i].pendingChecks)expect(candidate.items[i].pendingChecks).toContain(check);}
 await page.goto(pathToFileURL(path.join(root,'index.html')).href);await expect(page.locator('tbody tr')).toHaveCount(13);await expect(page.getByRole('heading',{name:'T05：目前仍待交50筆',exact:true})).toBeVisible();await page.setViewportSize({width:390,height:844});await expect.poll(()=>page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
 await page.goto(pathToFileURL(path.resolve('public/emergency/index.html')).href);await expect(page.locator('[data-task=T03]')).toHaveCount(0);await expect(page.locator('[data-task=T05]')).toHaveCount(0);await expect(page.locator('[data-task=T02]')).toHaveCount(0);
});

test('最新回交驗收：Issue13未回交不得將自動測試當實機通過',async({page})=>{
 const r=JSON.parse(fs.readFileSync('public/emergency/audit-20261217/issue13-retest-check.json','utf8'));
 expect(r.commentCount).toBe(0);expect(r.newRetestAttachments).toBe(0);expect(r.humanAcceptanceComplete).toBe(false);expect(Object.keys(r.checks)).toEqual(['manualEntry','cameraTimeout','cameraRetry']);for(const x of Object.values(r.checks)){expect(x.status).toBe('awaiting-retest');expect(x.passed).toBe(null);}
 await page.goto(pathToFileURL(path.resolve('public/emergency/index.html')).href);await expect(page.locator('[data-task=T07]')).toContainText('尚無修正後實機複測回交');await expect(page.locator('[data-task=T07]')).toContainText('台灣時間');
});
