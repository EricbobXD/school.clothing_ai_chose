import {test,expect} from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import path from 'node:path';
const HISTORY='yixu-outfit-history-v1';
const componentShot={animations:'disabled',style:'.command-header,.mobile-tab-bar{visibility:hidden!important}'};
const start='/e2e/harness.html#closet';
async function settleMotion(page){await page.evaluate(()=>Promise.all(document.getAnimations().filter(a=>Number.isFinite(a.effect?.getTiming().iterations)).map(a=>a.finished.catch(()=>{}))));}
async function reviewHistory(page){for(const selector of ['.history-review','.history-parameters']){const details=page.locator(selector);if(!await details.evaluate(e=>e.open))await details.locator(':scope > summary').click();}}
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
 await reviewHistory(page);await page.getByRole('button',{name:'套用這次設定',exact:true}).click();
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
 await expect(page.locator('.garment-detail')).toBeVisible();await settleMotion(page);await expect(page.locator('.garment-detail')).toHaveScreenshot('garment-detail-desktop.png',{animations:'disabled',style:'.app-header,.mobile-tab-bar{visibility:hidden!important}'});for(let i=0;i<20;i++){await page.keyboard.press('Tab');expect(await page.evaluate(()=>!!document.activeElement.closest('dialog[open]'))).toBe(true);}
 await page.keyboard.press('Escape');await expect(page.locator('.garment-detail')).toHaveCount(0);await expect(opener).toBeFocused();
 const results=await new AxeBuilder({page}).withTags(['wcag2a','wcag2aa','wcag21aa']).analyze();expect(results.violations.map(x=>({id:x.id,nodes:x.nodes.map(n=>n.target)}))).toEqual([]);
});
for(const viewport of [{width:390,height:844},{width:844,height:390},{width:657,height:1102}])test('手機布局與縮小可視區 '+viewport.width,async({page})=>{
 await page.setViewportSize(viewport);await page.emulateMedia({reducedMotion:'reduce'});await page.goto(start);await upload(page);
 await settleMotion(page);await expect(page.locator('.wardrobe-card').first()).toHaveScreenshot('wardrobe-'+viewport.width+'.png',{...componentShot,maxDiffPixels:16});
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
 await target.goto(new URL('/e2e/harness.html#outfits',page.url()).href);await expect(target.locator('.outfit').first()).toContainText('top.png');await reviewHistory(target);await target.getByRole('button',{name:'套用這次設定',exact:true}).click();await expect(target.locator('[name="height"]')).toHaveValue('175');await expect(target.locator('[name="customActivity"]')).toHaveValue('復古主題聚會');await expect(target.locator('[name="temperature"]')).toHaveValue('');
 }finally{await isolated.close();}
});

test('情境範本先預覽、可改寫，保留天氣與個人偏好並完整存回歷史',async({page})=>{
 await page.setViewportSize({width:390,height:844});await page.goto('/e2e/harness.html#studio');
 await page.locator('[name="mode"]').selectOption('explore');await page.locator('[name="height"]').fill('175');await page.locator('[name="customActivity"]').fill('我的原活動');
 await page.getByRole('button',{name:'改用手動設定',exact:true}).click();await page.getByRole('spinbutton',{name:'氣溫 °C',exact:true}).fill('25');await page.getByRole('button',{name:'套用天氣',exact:true}).click();
 const before=await page.evaluate(()=>localStorage.getItem('yixu-personal-settings-v1'));
 await page.locator('.occasion-templates > summary').click();await page.getByRole('button',{name:'戶外散步',exact:true}).click();await expect(page.locator('[name="customActivity"]')).toHaveValue('我的原活動');
 await expect(page.locator('.occasion-template-preview')).toContainText('防曬');await settleMotion(page);await expect(page.locator('.occasion-templates')).toHaveScreenshot('occasion-template-mobile.png',{animations:'disabled',style:'.app-header,.mobile-tab-bar{visibility:hidden!important}'});await page.getByRole('button',{name:'套用這個範本',exact:true}).click();
 await expect(page.locator('[name="occasion"]')).toHaveValue('戶外走走');await expect(page.locator('[name="environment"]:checked')).toHaveValue('戶外活動');await expect(page.locator('[name="height"]')).toHaveValue('175');await expect(page.locator('[name="temperature"]')).toHaveValue('25');expect(await page.evaluate(()=>localStorage.getItem('yixu-personal-settings-v1'))).toBe(before);
 const result=await new AxeBuilder({page}).withTags(['wcag2a','wcag2aa','wcag21aa']).analyze();expect(result.violations.map(x=>x.id)).toEqual([]);expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
 await page.getByRole('button',{name:/^產生風格靈感/}).click();await expect(page.locator('.outfit').first()).toContainText('情境小練習');const saved=(await history(page))[0];await page.reload();await reviewHistory(page);await page.getByRole('button',{name:'套用這次設定',exact:true}).click();for(const key of ['occasion','mood','customActivity','customStyle'])await expect(page.locator('[name="'+key+'"]')).toHaveValue(saved.result.data[key]);await expect(page.locator('[name="temperature"]')).toHaveValue('');
 await page.locator('[name="customActivity"]').fill('自訂活動');await expect(page.locator('[name="customActivity"]')).toHaveValue('自訂活動');
});

for(const width of [1280,390])test('回饋頁預覽、修改、長內容與無障礙 '+width,async({page})=>{
 await page.setViewportSize({width,height:900});await page.goto('/e2e/harness.html#feedback');
 await settleMotion(page);await expect(page.locator('.feedback-page')).toHaveScreenshot('feedback-'+width+'.png',{animations:'disabled',style:'.app-header,.mobile-tab-bar{visibility:hidden!important}'});
 await page.getByLabel('主旨 必填',{exact:true}).fill('   ');await page.getByLabel('回饋內容 必填',{exact:true}).fill('內容');await page.getByRole('button',{name:'預覽回饋',exact:false}).click();await expect(page.getByRole('alert')).toContainText('不能只有空白');await expect(page.locator('#feedback-subject')).toBeFocused();
 await page.getByRole('radio',{name:'功能建議',exact:true}).check();await page.locator('#feedback-subject').fill('旅行範本');await page.locator('#feedback-body').fill('希望能依天數安排衣物。');await page.getByRole('button',{name:'預覽回饋',exact:false}).click();await expect(page.locator('#feedback-preview-title')).toBeFocused();
 const link=page.getByRole('link',{name:'前往 GitHub 確認送出 ↗',exact:true});const url=new URL(await link.getAttribute('href'));expect(url.searchParams.get('title')).toBe('[功能建議] 旅行範本');expect(url.searchParams.get('body')).toContain('希望能依天數安排衣物。');
 const result=await new AxeBuilder({page}).withTags(['wcag2a','wcag2aa','wcag21aa']).analyze();expect(result.violations.map(x=>({id:x.id,nodes:x.nodes.map(n=>n.target)}))).toEqual([]);
 await page.locator('#feedback-body').fill('衣'.repeat(4000));await expect(page.locator('.feedback-preview')).toHaveCount(0);await page.getByRole('button',{name:'預覽回饋',exact:false}).click();await expect(page.locator('.feedback-long-note')).toBeVisible();const longUrl=new URL(await page.getByRole('link',{name:'開啟 GitHub 並貼上內容 ↗',exact:true}).getAttribute('href'));expect(longUrl.searchParams.has('body')).toBe(false);await expect(page.locator('.feedback-preview pre')).toContainText('衣'.repeat(4000));await page.evaluate(()=>Object.defineProperty(navigator,'clipboard',{configurable:true,value:{writeText:async()=>{throw Error('denied');}}}));await page.getByRole('button',{name:'複製回饋內容',exact:true}).click();await expect(page.locator('.feedback-preview [role="status"]')).toContainText('手動複製');expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
});

test('意圖解析與上學範本對齊，新的場合可以保存回看',async({page})=>{
 await page.goto('/e2e/harness.html#studio');await page.locator('[name="mode"]').selectOption('explore');
 await page.locator('[name="customStyle"]').fill('非正式休閒');await expect(page.locator('.brief-preview [role=status]')).toContainText('柔和簡約');
 await page.locator('[name="customStyle"]').fill('不要暗黑但想復古');await expect(page.locator('.brief-preview [role=status]')).toContainText('文字規則參考：復古');
 await page.locator('.occasion-templates > summary').click();await page.getByRole('button',{name:'日常上課',exact:true}).click();await page.getByRole('button',{name:'套用這個範本',exact:true}).click();await expect(page.locator('[name="occasion"]')).toHaveValue('上學');
 await page.getByRole('button',{name:'改用手動設定',exact:true}).click();await page.getByRole('spinbutton',{name:'氣溫 °C',exact:true}).fill('25');await page.getByRole('button',{name:'套用天氣',exact:true}).click();await page.getByRole('button',{name:/^產生風格靈感/}).click();await expect(page).toHaveURL(/#outfits$/);await page.reload();await reviewHistory(page);await expect(page.locator('.history-parameters dd').filter({hasText:'上學'})).toHaveCount(1);await page.getByRole('button',{name:'套用這次設定',exact:true}).click();await expect(page.locator('[name="occasion"]')).toHaveValue('上學');
});
test('比例偏好跨範圍、刪衣與刷新保留；中性探索保留裙款',async({page})=>{
 await page.goto(start);await upload(page);await page.getByRole('button',{name:'編輯衣物 bottom.png',exact:true}).click();
 await page.locator('.garment-fields label').filter({hasText:'腰位'}).locator('select').selectOption('高腰');await page.locator('.garment-fields label').filter({hasText:'衣物款式'}).locator('select').selectOption('女款');await page.getByRole('button',{name:'確認衣物資料',exact:true}).click();
 await page.goto('/e2e/harness.html#studio');const flip=page.getByRole('button',{name:/^切換比例/});await flip.click();await flip.click();await expect(page.locator('[name="shape"]')).toHaveValue('凸顯腰線');await expect(page.locator('.proportion-availability')).toContainText('1');
 await page.locator('[name="styleRange"]').selectOption('中性');await expect(page.locator('.proportion-availability')).toContainText('偏好已保留');await expect.poll(()=>page.evaluate(()=>JSON.parse(localStorage.getItem('yixu-personal-settings-v1')).shape)).toBe('凸顯腰線');
 await page.goto(start);await page.getByRole('button',{name:'編輯衣物 bottom.png',exact:true}).click();await page.getByRole('button',{name:'移除此衣物',exact:true}).click();await page.goto('/e2e/harness.html#studio');await page.reload();await expect(page.locator('[name="shape"]')).toHaveValue('凸顯腰線');await expect(page.locator('.proportion-availability')).toContainText('偏好已保留');
 await page.locator('[name="mode"]').selectOption('explore');await expect(page.locator('.proportion-availability')).toContainText('不要求已有衣物');await page.locator('[name="customStyle"]').fill('復古');
 await page.getByRole('button',{name:'改用手動設定',exact:true}).click();await page.getByRole('spinbutton',{name:'氣溫 °C',exact:true}).fill('25');await page.getByRole('button',{name:'套用天氣',exact:true}).click();await page.getByRole('button',{name:/^產生風格靈感/}).click();await expect(page.locator('.outfit').nth(1).locator('.inspiration-pieces')).toContainText('A 字裙');const saved=(await history(page))[0];expect(saved.result.data.shape).toBe('凸顯腰線');expect(saved.result.data.styleRange).toBe('中性');
});

test('同欄位跨分頁衝突不覆寫，保留文字草稿並可明確載入最新版本',async({page,context})=>{
 await page.goto(start);await upload(page);const second=await context.newPage();await second.goto(page.url());await page.getByRole('button',{name:'編輯衣物 top.png',exact:true}).click();await second.getByRole('button',{name:'編輯衣物 top.png',exact:true}).click();
 await page.getByLabel('備註',{exact:true}).fill('第一頁新內容');await page.getByLabel('備註',{exact:true}).blur();await expect.poll(async()=>(await records(page)).find(x=>x.name==='top.png').notes).toBe('第一頁新內容');
 await second.getByLabel('備註',{exact:true}).fill('第二頁草稿');await second.getByLabel('備註',{exact:true}).blur();await expect(second.locator('.field-conflict')).toContainText('其他分頁');expect((await records(page)).find(x=>x.name==='top.png').notes).toBe('第一頁新內容');await expect(second.getByLabel('備註',{exact:true})).toHaveValue('第二頁草稿');await second.getByRole('button',{name:'載入其他分頁版本（捨棄本次草稿）',exact:true}).click();await expect(second.getByLabel('備註',{exact:true})).toHaveValue('第一頁新內容');await second.close();
});
test('兩頁同時生成歷史不遺失；同筆替換拒絕過期版本',async({page,context})=>{
 await page.goto(start);await upload(page,['top','bottom','top-alt']);const second=await context.newPage();await Promise.all([generate(page),generate(second)]);await expect.poll(async()=>(await history(page)).length).toBe(2);expect(new Set((await history(page)).map(x=>x.id)).size).toBe(2);
 await page.reload();await second.goto(page.url());await second.reload();const entry=(await history(page))[0],top=entry.result.proposals[0].items.find(x=>x.category==='上衣'),replacement=top.name==='top.png'?'top-alt.png':'top.png';for(const p of [page,second]){await expect(p.locator('.outfit-history-page')).toHaveAttribute('data-entry-id',entry.id);}for(const p of [page,second])await p.locator('.outfit').first().getByRole('button',{name:'更換 '+top.name,exact:true}).click();
 await page.getByRole('button',{name:'換成 '+replacement,exact:true}).click();await expect.poll(async()=>(await history(page))[0].revision).toBe(2);await second.getByRole('button',{name:'換成 '+replacement,exact:true}).click();await expect(second.locator('.replacement-dialog')).toContainText('其他分頁更新');expect((await history(page))[0].revision).toBe(2);await second.close();
});
test('展示優先、十筆回顧、固定 Header、搜尋與獨立個人設定',async({page})=>{
 await page.emulateMedia({reducedMotion:'reduce'});
 await page.goto(start);await upload(page);await generate(page);await expect(page.locator('.proposal-grid .outfit')).toHaveCount(2);await expect(page.locator('.history-review')).toHaveJSProperty('open',false);const a=await page.locator('.outfit').nth(0).boundingBox(),b=await page.locator('.outfit').nth(1).boundingBox();expect(Math.abs(a.y-b.y)).toBeLessThan(2);expect(b.x).toBeGreaterThan(a.x+a.width-2);
 await settleMotion(page);await expect(page.locator('.two-outfits')).toHaveScreenshot('two-outfits-desktop.png',componentShot);const heading=await page.locator('.command-header').boundingBox();await page.getByRole('button',{name:/^搜尋頁面與衣物/}).click();await page.getByRole('searchbox',{name:'搜尋頁面或衣物',exact:true}).fill('個人設定');await page.locator('.global-search-dialog').getByRole('link',{name:/個人設定/}).click();await expect(page).toHaveURL(/#profile$/);await expect(page.locator('.profile-settings')).toBeVisible();await expect(page.locator('.daily-panel')).toBeHidden();await page.locator('[name="height"]').fill('181');await expect.poll(()=>page.evaluate(()=>JSON.parse(localStorage.getItem('yixu-personal-settings-v1')).height)).toBe('181');const profileHeading=await page.locator('.command-header').boundingBox();expect(profileHeading.width).toBe(heading.width);expect(profileHeading.y).toBe(heading.y);
 await page.getByRole('button',{name:'衣序，開啟側邊選單',exact:true}).click();await settleMotion(page);await expect(page.locator('.navigation-drawer')).toHaveScreenshot('navigation-drawer.png',{animations:'disabled'});const result=await new AxeBuilder({page}).withTags(['wcag2a','wcag2aa','wcag21aa']).analyze();expect(result.violations.map(x=>({id:x.id,nodes:x.nodes.map(n=>n.target)}))).toEqual([]);await page.keyboard.press('Escape');
 const e=(await history(page))[0];await page.evaluate(({key,e})=>localStorage.setItem(key,JSON.stringify(Array.from({length:12},(_,i)=>({...e,id:'review-'+i,createdAt:new Date(Date.UTC(2026,11,6,0,12-i)).toISOString()})))),{key:HISTORY,e});await page.goto('/e2e/harness.html#outfits');await page.reload();await page.locator('.history-review > summary').click();await expect(page.locator('.outfit-history-list button')).toHaveCount(10);await expect(page.locator('.outfit-history-list strong')).toHaveCount(1);
 await page.setViewportSize({width:390,height:844});await settleMotion(page);await expect(page.locator('.two-outfits')).toHaveScreenshot('two-outfits-mobile.png',componentShot);expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);await page.locator('.proposal-navigation button').nth(1).click();await expect.poll(()=>page.locator('.proposal-grid').evaluate(e=>e.scrollLeft)).toBeGreaterThan(0);
});
