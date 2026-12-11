import {test,expect} from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
async function seed(page){
 await page.goto('/e2e/harness.html#closet');
 await page.evaluate(async()=>{const m=await import('/src/wardrobeStore.js'),blob=await fetch('/e2e/fixtures/top.png').then(r=>r.blob());await m.saveItems(['甲','乙','丙'].map((name,i)=>({id:'trash-'+i,name:name+'.png',category:'上衣',blob,notes:'原始備註',reviewed:true})));await m.moveToTrash(['trash-0','trash-1','trash-2']);});
 await page.goto('/e2e/harness.html#trash');await expect(page.locator('.trash-grid > li')).toHaveCount(3);
}
test('垃圾桶獨立頁：多選還原、單件還原與永久清除確認',async({page})=>{
 await page.emulateMedia({reducedMotion:'reduce'});await seed(page);
 await page.getByRole('checkbox',{name:'選取 甲.png',exact:true}).check();await page.getByRole('checkbox',{name:'選取 乙.png',exact:true}).check();
 await page.getByRole('button',{name:'還原所選',exact:true}).click();await expect(page.locator('.trash-grid > li')).toHaveCount(1);await expect(page.locator('.trash-notice')).toContainText('已還原 2 件');
 const restored=await page.evaluate(async()=>(await (await import('/src/wardrobeStore.js')).loadWardrobe()).map(({id,notes,reviewed})=>({id,notes,reviewed})));expect(restored).toHaveLength(2);expect(restored.every(x=>x.notes==='原始備註'&&x.reviewed)).toBe(true);
 await page.getByRole('button',{name:'還原 丙.png',exact:true}).click();await expect(page.locator('.trash-empty')).toBeVisible();
 await page.evaluate(async()=>{const m=await import('/src/wardrobeStore.js');await m.moveToTrash(['trash-0','trash-1','trash-2']);});await page.getByRole('button',{name:'重新讀取',exact:true}).click();await expect(page.locator('.trash-grid > li')).toHaveCount(3);
 await page.getByRole('button',{name:'清除 甲.png',exact:true}).click();await expect(page.getByRole('dialog')).toContainText('永久清除 1 件');await page.keyboard.press('Escape');await expect(page.getByRole('button',{name:'清除 甲.png',exact:true})).toBeFocused();await expect(page.locator('.trash-grid > li')).toHaveCount(3);
 await page.getByRole('button',{name:'清除 甲.png',exact:true}).click();await page.getByRole('button',{name:'確認永久清除',exact:true}).click();await expect(page.locator('.trash-grid > li')).toHaveCount(2);
 await page.getByRole('checkbox',{name:'全選回收衣物',exact:true}).check();await page.getByRole('button',{name:'清除所選',exact:true}).click();await expect(page.getByRole('dialog')).toContainText('永久清除 2 件');await page.getByRole('button',{name:'確認永久清除',exact:true}).click();await expect(page.locator('.trash-empty')).toBeVisible();
 await page.goto('/e2e/harness.html#closet');await expect(page.locator('.trash-trigger,.trash-dialog')).toHaveCount(0);
});
test('垃圾桶儲存失敗整批保留，錯誤可見並能重試',async({page})=>{
 await seed(page);await page.getByRole('checkbox',{name:'全選回收衣物',exact:true}).check();
 await page.evaluate(()=>{window.originalTrashAdd=IDBObjectStore.prototype.add;let n=0;IDBObjectStore.prototype.add=function(...args){if(this.name==='items'&&++n===2)throw new DOMException('quota','QuotaExceededError');return window.originalTrashAdd.apply(this,args);};});
 await page.getByRole('button',{name:'還原所選',exact:true}).click();await expect(page.locator('.trash-error')).toContainText('儲存空間不足');await expect(page.locator('.trash-grid > li')).toHaveCount(3);expect(await page.evaluate(async()=>(await (await import('/src/wardrobeStore.js')).loadWardrobe()).length)).toBe(0);
 await page.evaluate(()=>{IDBObjectStore.prototype.add=window.originalTrashAdd;});
 await page.getByRole('button',{name:'清除所選',exact:true}).click();await page.evaluate(()=>{window.originalTrashDelete=IDBObjectStore.prototype.delete;let n=0;IDBObjectStore.prototype.delete=function(...args){if(this.name==='trash'&&++n===2)throw new DOMException('quota','QuotaExceededError');return window.originalTrashDelete.apply(this,args);};});
 await page.getByRole('button',{name:'確認永久清除',exact:true}).click();await expect(page.getByRole('dialog').getByRole('alert')).toContainText('儲存空間不足');await expect(page.locator('.trash-grid > li')).toHaveCount(3);
 await page.evaluate(()=>{IDBObjectStore.prototype.delete=window.originalTrashDelete;});await page.getByRole('button',{name:'確認永久清除',exact:true}).click();await expect(page.locator('.trash-empty')).toBeVisible();
});
test('垃圾桶跨分頁同步、手機版與無障礙',async({page,context})=>{
 await page.emulateMedia({reducedMotion:'reduce'});await seed(page);const other=await context.newPage();await other.goto('/e2e/harness.html#trash');await expect(other.locator('.trash-grid > li')).toHaveCount(3);
 await page.getByRole('checkbox',{name:'選取 甲.png',exact:true}).check();await page.getByRole('checkbox',{name:'選取 乙.png',exact:true}).check();
 await other.getByRole('button',{name:'還原 甲.png',exact:true}).click();await expect(page.locator('.trash-grid > li')).toHaveCount(2);await expect(page.locator('.trash-selection')).toContainText('已選 1 件');
 for(const width of [390,657,844,1669]){await page.setViewportSize({width,height:844});await expect.poll(()=>page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);if(width===390)await expect(page.getByRole('navigation',{name:'手機主要導覽'})).toBeVisible();await page.screenshot({path:'.tmp/trash-page-'+width+'.png',fullPage:true});}
 const audit=await new AxeBuilder({page}).withTags(['wcag2a','wcag2aa','wcag21aa']).analyze();expect(audit.violations.map(x=>({id:x.id,nodes:x.nodes.map(n=>n.target)}))).toEqual([]);
 await page.getByRole('button',{name:'還原所選',exact:true}).click();await expect(other.locator('.trash-grid > li')).toHaveCount(1);await page.reload();await expect(page.locator('.trash-grid > li')).toHaveCount(1);
});
