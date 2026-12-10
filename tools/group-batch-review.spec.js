import {test,expect} from '@playwright/test';
import fs from 'node:fs';import path from 'node:path';import {pathToFileURL} from 'node:url';
const root=path.resolve('public/emergency/group-batches');
test('群組小批完整覆蓋63筆且已知同源不拆批',async({page})=>{
 const base=JSON.parse(fs.readFileSync(path.join(root,'base-63.json'),'utf8')),plan=JSON.parse(fs.readFileSync(path.join(root,'batches.json'),'utf8'));
 expect(plan.tasks).toHaveLength(13);expect(plan.tasks.map(x=>x.count)).toEqual([3,...Array(12).fill(5)]);
 const ids=plan.tasks.flatMap(x=>x.ids);expect(new Set(ids).size).toBe(63);expect(ids.sort()).toEqual(base.items.map(x=>x.id).sort());
 const groups=new Map();for(const r of base.items){const task=plan.tasks.find(x=>x.ids.includes(r.id)).id;if(groups.has(r.sourceConstraintGroup))expect(task).toBe(groups.get(r.sourceConstraintGroup));groups.set(r.sourceConstraintGroup,task);}
 const errors=[];page.on('pageerror',e=>errors.push(e.message));await page.goto(pathToFileURL(path.join(root,'index.html')).href);
 await expect(page.locator('main article')).toHaveCount(3);await expect(page.locator('.hold')).toHaveCount(3);
 for(const task of plan.tasks){await page.locator('#batch').selectOption(task.id);await expect(page.locator('main article')).toHaveCount(task.count);expect(await page.locator('main img').evaluateAll(async xs=>(await Promise.all(xs.map(async im=>{try{await im.decode();return false}catch{return true}}))).some(Boolean))).toBe(false);}
 await page.setViewportSize({width:390,height:844});expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);expect(errors).toEqual([]);
});
test('群組小批匯出完整63筆只改本批一筆，保留待查及暫隔離',async({page})=>{
 const base=JSON.parse(fs.readFileSync(path.join(root,'base-63.json'),'utf8'));await page.goto(pathToFileURL(path.join(root,'index.html')).href);
 await page.locator('#reviewer').fill('自動化測試用資料，非人工簽認');const first=page.locator('main article').first(),id=await first.getAttribute('data-id');
 await first.locator('.evidence').fill('測試來源證據：仍需核對作者別名與連拍，保留待查。');await first.locator('.include').check();await first.locator('.complete').check();await page.locator('#export').click();await expect(page.locator('#message')).toContainText('仍有待查');await first.locator('.complete').uncheck();
 await page.locator('#batch').selectOption('G02');await page.locator('#batch').selectOption('G01');await expect(page.locator('main article').first().locator('.include')).toBeChecked();
 const wait=page.waitForEvent('download');await page.locator('#export').click();const download=await wait;expect(download.suggestedFilename()).toBe('group-review-G01-full63.json');const d=JSON.parse(fs.readFileSync(await download.path(),'utf8'));
 expect(d.items).toHaveLength(63);expect(d.batchSubmission.updatedIds).toEqual([id]);
 for(let i=0;i<63;i++){if(d.items[i].id!==id)expect(d.items[i]).toEqual(base.items[i]);else{expect(d.items[i].groupReviewComplete).toBe(false);expect(d.items[i].pendingChecks).toEqual(base.items[i].pendingChecks);expect(d.items[i].imageSha256).toBe(base.items[i].imageSha256);expect(d.items[i].proposedSplit).toBeNull();}}
 expect(d.summary).toEqual(base.summary);expect(d.batchSubmission.sourceHoldsUnchanged).toBe(true);
});
