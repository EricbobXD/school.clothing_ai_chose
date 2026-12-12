import {test,expect} from '@playwright/test';
test('衣物詳情在桌面與手機均置中，欄位與底部操作可達',async({page})=>{
 await page.emulateMedia({reducedMotion:'reduce'});await page.goto('/e2e/harness.html#closet');
 await page.evaluate(async()=>{const m=await import('/src/wardrobeStore.js'),blob=await fetch('/e2e/fixtures/top.png').then(r=>r.blob());await m.saveItems([{id:'modal-test',name:'置中測試.png',category:'上衣',blob,reviewed:false}]);});await page.reload();
 for(const width of [390,657,1280,1669]){
  await page.setViewportSize({width,height:900});await page.getByRole('button',{name:'編輯衣物 置中測試.png',exact:true}).click();const dialog=page.locator('.garment-detail');await expect(dialog).toBeVisible();
  const box=await dialog.boundingBox();expect(Math.abs(box.x+box.width/2-width/2)).toBeLessThan(2);expect(Math.abs(box.y+box.height/2-450)).toBeLessThan(2);expect(box.width).toBeLessThan(width);expect(box.height).toBeLessThan(900);
  await page.getByRole('textbox',{name:'備註',exact:true}).fill('置中編輯仍保留自動儲存');await page.locator('.garment-detail-body').evaluate(e=>e.scrollTop=e.scrollHeight);await expect(page.getByRole('button',{name:'確認衣物資料',exact:true})).toBeInViewport();
  await page.screenshot({path:'.tmp/garment-centered-'+width+'.png'});await page.keyboard.press('Escape');await expect(dialog).toHaveCount(0);await expect(page.getByRole('button',{name:'編輯衣物 置中測試.png',exact:true})).toBeFocused();
 }
});

test('衣物詳情：外側點擊先儲存，內側或拖出不關閉，失敗保留草稿',async({page})=>{
 await page.emulateMedia({reducedMotion:'reduce'});await page.goto('/e2e/harness.html#closet');
 await page.evaluate(async()=>{const m=await import('/src/wardrobeStore.js'),blob=await fetch('/e2e/fixtures/top.png').then(r=>r.blob());await m.saveItems([{id:'outside-test',name:'外側關閉.png',category:'上衣',blob,reviewed:false}]);});await page.reload();
 for(const width of [390,1280]){
  await page.setViewportSize({width,height:900});const open=page.getByRole('button',{name:'編輯衣物 外側關閉.png',exact:true});await open.click();const dialog=page.locator('.garment-detail');await expect(dialog).toBeVisible();await dialog.getByRole('heading',{name:'衣物詳情',exact:true}).click();await expect(dialog).toBeVisible();
  const box=await dialog.boundingBox();await page.mouse.move(box.x+20,box.y+20);await page.mouse.down();await page.mouse.move(5,5);await page.mouse.up();await expect(dialog).toBeVisible();
  await page.getByRole('textbox',{name:'備註',exact:true}).fill('外側關閉保存 '+width);await page.mouse.click(5,5);await expect(dialog).toHaveCount(0);await expect(open).toBeFocused();
  const stored=await page.evaluate(async()=>{const m=await import('/src/wardrobeStore.js');return(await m.loadWardrobe()).find(x=>x.id==='outside-test');});expect(stored.notes).toBe('外側關閉保存 '+width);expect(stored.reviewed).toBe(false);
 }
 await page.getByRole('button',{name:'編輯衣物 外側關閉.png',exact:true}).click();await page.evaluate(()=>{window.modalNativePut=IDBObjectStore.prototype.put;IDBObjectStore.prototype.put=function(){throw new DOMException('test','QuotaExceededError');};});
 await page.getByRole('textbox',{name:'備註',exact:true}).fill('儲存失敗時保留');await page.mouse.click(5,5);await expect(page.locator('.garment-detail')).toBeVisible();await expect(page.locator('.garment-detail-status')).toContainText('失敗');await expect(page.getByRole('textbox',{name:'備註',exact:true})).toHaveValue('儲存失敗時保留');
 await page.evaluate(()=>IDBObjectStore.prototype.put=window.modalNativePut);await page.mouse.click(5,5);await expect(page.locator('.garment-detail')).toHaveCount(0);await page.reload();await page.getByRole('button',{name:'編輯衣物 外側關閉.png',exact:true}).click();await expect(page.getByRole('textbox',{name:'備註',exact:true})).toHaveValue('儲存失敗時保留');
});
