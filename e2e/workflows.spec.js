import {test,expect} from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import path from 'node:path';
const HISTORY='yixu-outfit-history-v1';
const start='/e2e/harness.html#closet';
async function records(page){return page.evaluate(async()=>{const m=await import('/src/wardrobeStore.js');return (await m.loadWardrobe()).map(({blob,thumbnail,...x})=>x);});}
async function upload(page,names=['top','bottom']){
 await page.getByRole('button',{name:/＋ (新增衣物|加入第一件衣物)/}).click();
 await page.locator('.add-dialog input[multiple]').setInputFiles(names.map(x=>path.resolve('e2e/fixtures/'+x+'.png')));
 await expect(page.locator('.classification-review-dialog')).toBeVisible();
 await page.getByRole('button',{name:'稍後確認',exact:true}).click();
 await expect(page.locator('.wardrobe-card')).toHaveCount((await records(page)).length);
}
async function confirm(page,name){await page.getByRole('button',{name:'編輯衣物 '+name,exact:true}).click();await page.getByRole('button',{name:'確認衣物資料',exact:true}).click();await expect(page.locator('.garment-detail')).toHaveCount(0);}
async function generate(page){
 await page.goto('/e2e/harness.html#studio');
 await page.getByRole('button',{name:'改用手動設定',exact:true}).click();
 await page.getByRole('spinbutton',{name:'氣溫 °C',exact:true}).fill('25');
 await page.getByRole('button',{name:'套用天氣',exact:true}).click();
 await page.locator('[name="customActivity"]').fill('復古主題聚會');
 await page.locator('[name="customStyle"]').fill('復古');
 await page.getByRole('button',{name:/^產生穿搭/}).click();
 await expect(page).toHaveURL(/#outfits$/);await expect(page.locator('.outfit').first()).toBeVisible();
}
async function history(page){return page.evaluate(key=>JSON.parse(localStorage.getItem(key)||'[]'),HISTORY);}
test('完整閉環：改色不確認、明確確認、生成替換、重新整理、套用所有參數',async({page})=>{
 const errors=[];page.on('pageerror',e=>errors.push(e.message));await page.goto(start);await upload(page);
 await page.getByRole('button',{name:'修改主輔色 top.png',exact:true}).click();
 await page.getByLabel('修改主色',{exact:true}).fill('#aabbcc');await page.getByRole('button',{name:'儲存顏色',exact:true}).click();
 await expect.poll(async()=>(await records(page)).find(x=>x.name==='top.png').color).toBe('#aabbcc');
 expect((await records(page)).find(x=>x.name==='top.png').reviewed).toBe(false);
 await confirm(page,'top.png');await confirm(page,'bottom.png');
 await upload(page,['top-alt']);await confirm(page,'top-alt.png');await generate(page);
 const old=(await history(page))[0],target=old.result.proposals[0].items.find(x=>x.category==='上衣');
 await page.locator('.outfit').first().getByRole('button',{name:'更換 '+target.name,exact:true}).click();
 const other=target.name==='top.png'?'top-alt.png':'top.png';await page.getByRole('button',{name:'換成 '+other,exact:true}).click();
 await expect.poll(async()=>(await history(page))[0].result.proposals[0].items.some(x=>x.name===other)).toBe(true);
 const updated=(await history(page))[0];expect(updated.id).toBe(old.id);await page.reload();
 await expect(page.locator('.outfit').first()).toContainText(other);
 await page.getByRole('button',{name:'套用這次設定',exact:true}).click();
 for(const [key,value] of Object.entries(updated.result.data)){if(['location','weatherTime','temperature'].includes(key))continue;const field=page.locator('[name="'+key+'"]');if(['thermal','wear','environment'].includes(key))expect(await page.locator('[name="'+key+'"]:checked').inputValue()).toBe(value);else await expect(field).toHaveValue(value);}
 await expect(page.locator('[name="temperature"]')).toHaveValue('');expect(errors).toEqual([]);
});
test('儲存失敗不確認分類，解除後重試成功',async({page})=>{
 await page.goto(start);await upload(page);await page.getByRole('button',{name:'編輯衣物 top.png',exact:true}).click();
 await page.evaluate(()=>{window.nativePut=IDBObjectStore.prototype.put;IDBObjectStore.prototype.put=function(){throw new DOMException('test','QuotaExceededError');};});
 await page.getByRole('button',{name:'確認衣物資料',exact:true}).click();await expect(page.locator('.garment-detail-status')).toContainText('失敗');
 expect((await records(page)).find(x=>x.name==='top.png').reviewed).toBe(false);
 await page.evaluate(()=>IDBObjectStore.prototype.put=window.nativePut);await page.getByRole('button',{name:'確認衣物資料',exact:true}).click();
 expect((await records(page)).find(x=>x.name==='top.png').reviewed).toBe(true);
});
test('壞紀錄略過；歷史保留改標籤快照與已刪除占位',async({page})=>{
 await page.goto(start);await upload(page);await generate(page);
 const e=(await history(page))[0];await page.evaluate(({key,e})=>localStorage.setItem(key,JSON.stringify([{id:'broken'},e])),{key:HISTORY,e});await page.reload();await expect(page.locator('.outfit-history-list button')).toHaveCount(1);
 const top=e.result.proposals[0].items.find(x=>x.category==='上衣');
 await page.goto(start);await page.getByRole('button',{name:'編輯衣物 '+top.name,exact:true}).click();
 await page.getByLabel('衣物名稱',{exact:true}).fill('新名稱');await page.getByRole('button',{name:'返回衣櫥',exact:true}).click();
 await page.goto('/e2e/harness.html#outfits');await expect(page.locator('.outfit').first()).toContainText('標籤已變更');
 await page.goto(start);await page.getByRole('button',{name:'編輯衣物 新名稱',exact:true}).click();await page.getByRole('button',{name:'移除此衣物',exact:true}).click();
 await page.goto('/e2e/harness.html#outfits');await expect(page.locator('.outfit').first()).toContainText('衣物已移除');await expect(page.locator('.outfit').first()).toContainText('bottom.png');
});
test('兩個分頁連續修改不同欄位，不覆蓋彼此資料',async({page,context})=>{
 await page.goto(start);await upload(page);const second=await context.newPage();await second.goto(page.url());
 await page.getByRole('button',{name:'編輯衣物 top.png',exact:true}).click();await second.getByRole('button',{name:'編輯衣物 top.png',exact:true}).click();
 await page.getByLabel('備註',{exact:true}).fill('第一頁備註');await page.getByLabel('備註',{exact:true}).blur();
 await expect.poll(async()=>(await records(page)).find(x=>x.name==='top.png').notes).toBe('第一頁備註');
 await second.locator('.garment-fields label').filter({hasText:'厚薄'}).locator('select').selectOption('輕薄');
 await expect.poll(async()=>(await records(page)).find(x=>x.name==='top.png').thickness).toBe('輕薄');
 expect((await records(page)).find(x=>x.name==='top.png').notes).toBe('第一頁備註');await second.close();
});
test('Modal 限制焦點、Escape 返回原入口；主要頁面無嚴重 axe 違規',async({page})=>{
 await page.goto(start);await upload(page);const opener=page.getByRole('button',{name:'編輯衣物 top.png',exact:true});await opener.click();
 await expect(page.locator('.garment-detail')).toBeVisible();await expect(page.locator('.garment-detail')).toHaveScreenshot('garment-detail-desktop.png',{animations:'disabled'});for(let i=0;i<20;i++){await page.keyboard.press('Tab');expect(await page.evaluate(()=>!!document.activeElement.closest('dialog[open]'))).toBe(true);}
 await page.keyboard.press('Escape');await expect(page.locator('.garment-detail')).toHaveCount(0);await expect(opener).toBeFocused();
 const results=await new AxeBuilder({page}).withTags(['wcag2a','wcag2aa','wcag21aa']).analyze();expect(results.violations.map(x=>({id:x.id,nodes:x.nodes.map(n=>n.target)}))).toEqual([]);
});
for(const viewport of [{width:390,height:844},{width:844,height:390},{width:657,height:1102}])test('手機布局與縮小可視區 '+viewport.width,async({page})=>{
 await page.setViewportSize(viewport);await page.emulateMedia({reducedMotion:'reduce'});await page.goto(start);await upload(page);
 await expect(page.locator('.wardrobe-card').first()).toHaveScreenshot('wardrobe-'+viewport.width+'.png',{animations:'disabled'});
 await page.getByRole('button',{name:'編輯衣物 top.png',exact:true}).click();await page.getByLabel('備註',{exact:true}).fill('鍵盤情境文字');
 await page.setViewportSize({width:viewport.width,height:Math.max(280,viewport.height-280)});
 await page.getByLabel('備註',{exact:true}).scrollIntoViewIfNeeded();expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
 await expect(page.locator('.garment-detail-header')).toBeVisible();
 await page.setViewportSize(viewport);await page.keyboard.press('Escape');await page.goto('/e2e/harness.html#studio');
 await page.evaluate(()=>{const sizes=[...document.querySelectorAll('main *')].map(e=>[e,parseFloat(getComputedStyle(e).fontSize)]);for(const [e,size]of sizes)e.style.fontSize=(size*2)+'px';});expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
 const duration=await page.locator('.primary').first().evaluate(e=>getComputedStyle(e).transitionDuration);expect(duration.split(',').every(x=>parseFloat(x)<=.01)).toBe(true);
});

test('紀錄寫入失敗保留畫面可重試，重試後重新整理仍存在',async({page})=>{
 await page.goto(start);await upload(page);await page.evaluate(()=>{window.nativeSet=Storage.prototype.setItem;Storage.prototype.setItem=function(key,value){if(key==='yixu-outfit-history-v1')throw new DOMException('test','QuotaExceededError');return window.nativeSet.call(this,key,value);};});
 await generate(page);await expect(page.getByRole('button',{name:'重試儲存目前紀錄',exact:true})).toBeVisible();expect(await history(page)).toEqual([]);
 await page.evaluate(()=>Storage.prototype.setItem=window.nativeSet);await page.getByRole('button',{name:'重試儲存目前紀錄',exact:true}).click();await expect.poll(async()=>(await history(page)).length).toBe(1);await page.reload();await expect(page.locator('.outfit-history-list button')).toHaveCount(1);
});

test('設定與生成頁面 axe 檢查及手機底部操作不被導覽覆蓋',async({page})=>{
 await page.setViewportSize({width:390,height:844});await page.goto(start);await upload(page);await generate(page);
 for(const hash of ['#outfits','#studio']){await page.goto('/e2e/harness.html'+hash);const result=await new AxeBuilder({page}).withTags(['wcag2a','wcag2aa','wcag21aa']).analyze();expect(result.violations.map(x=>({id:x.id,nodes:x.nodes.map(n=>n.target)}))).toEqual([]);}
 const action=page.locator('.preparation-primary');await action.scrollIntoViewIfNeeded();const a=await action.boundingBox(),bar=await page.locator('.mobile-tab-bar').boundingBox();expect(a.y+a.height).toBeLessThanOrEqual(bar.y);
});

test('完整備份跨全新儲存區還原衣物、偏好與紀錄',async({page,browser})=>{
 await page.goto(start);await upload(page);await page.goto('/e2e/harness.html#studio');await page.locator('[name="height"]').fill('175');
 await expect.poll(()=>page.evaluate(()=>JSON.parse(localStorage.getItem('yixu-personal-settings-v1')).height)).toBe('175');await generate(page);const source=(await history(page))[0];await page.goto(start);
 const event=page.waitForEvent('download');await page.getByRole('button',{name:/匯出完整備份/}).click();const file=await event,stream=await file.createReadStream(),chunks=[];for await(const chunk of stream)chunks.push(chunk);
 const isolated=await browser.newContext();try{const target=await isolated.newPage();await target.goto(new URL(start,page.url()).href);await expect(target.locator('.wardrobe-card')).toHaveCount(0);
 await target.locator('.backup-controls input[type=file]').setInputFiles({name:'roundtrip.json',mimeType:'application/json',buffer:Buffer.concat(chunks)});
 await target.getByRole('checkbox',{name:/個人偏好/}).check();await target.getByRole('checkbox',{name:/穿搭紀錄/}).check();await target.getByRole('button',{name:'確認還原',exact:true}).click();
 await expect(target.locator('.wardrobe-card')).toHaveCount(2);await expect.poll(async()=>(await history(target)).length).toBe(1);expect((await history(target))[0].id).toBe(source.id);
 await target.goto(new URL('/e2e/harness.html#outfits',page.url()).href);await expect(target.locator('.outfit').first()).toContainText('top.png');await target.getByRole('button',{name:'套用這次設定',exact:true}).click();await expect(target.locator('[name="height"]')).toHaveValue('175');await expect(target.locator('[name="customActivity"]')).toHaveValue('復古主題聚會');await expect(target.locator('[name="temperature"]')).toHaveValue('');
 }finally{await isolated.close();}
});
