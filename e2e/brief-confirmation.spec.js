import {test,expect} from '@playwright/test';
test('需求整理：命中與未處理可查、就地修正真正進入生成與歷史，回到自動不改原文',async({page})=>{
 await page.emulateMedia({reducedMotion:'reduce'});await page.goto('/e2e/harness.html#studio');
 await page.evaluate(async()=>{const m=await import('/src/wardrobeStore.js');for(const [id,category]of[['brief-t','上衣'],['brief-b','下身']]){const blob=await fetch('/e2e/fixtures/top.png').then(r=>r.blob());await m.saveItems([{id,name:id,category,color:'#999999',reviewed:true,blob}]);}});
 await page.reload();const request=page.locator('#brief-request'),preview=page.locator('.brief-confirmation');
 const text='復古加銀河元素，戶外聚餐，不要紅色';await request.fill(text);
 await expect(preview).toContainText('辨識到「戶外」');await expect(preview).toContainText('辨識到「復古」');
 const pending=preview.locator('.brief-unhandled');await expect(pending).not.toHaveAttribute('open','');await pending.locator('summary').click();await expect(pending).toContainText('復古加銀河元素');await expect(pending).toContainText('限制未執行');await expect(pending).toContainText('未採用場合');await pending.locator('summary').click();
 await page.getByLabel('採用場合',{exact:true}).selectOption('上學');await page.getByLabel('採用風格',{exact:true}).selectOption('街頭');await expect(preview.getByText('手動指定',{exact:true})).toHaveCount(2);await expect(request).toHaveValue(text);
 await page.getByRole('button',{name:'回到自動',exact:true}).click();await expect(page.getByLabel('採用場合',{exact:true})).toHaveValue('');await expect(request).toHaveValue(text);
 await page.getByLabel('採用場合',{exact:true}).selectOption('旅行');await page.getByLabel('採用風格',{exact:true}).selectOption('柔和簡約');
 await page.getByRole('button',{name:'改用手動設定',exact:true}).click();await page.getByRole('spinbutton',{name:'氣溫 °C',exact:true}).fill('25');await page.getByRole('button',{name:'套用天氣',exact:true}).click();
 await page.getByRole('button',{name:'生成穿搭',exact:true}).click();await expect(page).toHaveURL(/#outfits$/);
 const data=await page.evaluate(()=>JSON.parse(localStorage.getItem('yixu-outfit-history-v1'))[0].result.data);expect(data).toMatchObject({briefOccasion:'旅行',briefTheme:'柔和簡約',customActivity:text,temperature:'25'});
 await page.reload();await page.locator('.history-review>summary').click();await page.locator('.history-parameters>summary').click();await expect(page.locator('.history-parameters')).toContainText('旅行');await page.getByRole('button',{name:'套用這次設定',exact:true}).click();await expect(page.getByLabel('採用風格',{exact:true})).toHaveValue('柔和簡約');await expect(request).toHaveValue(text);await expect(page.locator('[name=temperature]')).toHaveValue('');
 await request.fill('朋友聚會，暗黑風格');await expect(page.getByLabel('採用場合',{exact:true})).toHaveValue('');await expect(page.getByLabel('採用風格',{exact:true})).toHaveValue('');await expect(preview).toContainText('辨識到「暗黑」');await page.getByLabel('採用風格',{exact:true}).selectOption('復古');await page.locator('.occasion-templates>summary').click();await page.getByRole('button',{name:'上班通勤',exact:true}).click();await page.getByRole('button',{name:'套用這個範本',exact:true}).click();await expect(page.getByLabel('採用風格',{exact:true})).toHaveValue('');await expect(page.getByLabel('採用場合',{exact:true})).toHaveValue('');await expect(preview).toContainText('辨識到「正式」');
});
test('需求整理：未知、否定、長內容及手機保持精簡，鍵盤可以直接修正',async({page})=>{
 await page.emulateMedia({reducedMotion:'reduce'});const errors=[];page.on('pageerror',e=>errors.push(e.message));
 for(const width of [1734,900,390,320]){await page.setViewportSize({width,height:900});await page.goto('/e2e/harness.html#studio');await page.reload();const preview=page.locator('.brief-confirmation'),request=page.locator('#brief-request');
 await request.fill('蒸汽龐克展覽，銀河舞會');await expect(preview).toContainText('未辨識，使用備用');await expect(preview.locator('.brief-unhandled')).toBeVisible();const before=await preview.boundingBox();
 await request.fill(('復古加銀河元素，不要紅色；').repeat(12).slice(0,200));const after=await preview.boundingBox();expect(after.height-before.height).toBeLessThan(45);expect(after.height).toBeLessThan(240);await expect(preview.locator('.brief-unhandled')).not.toHaveAttribute('open','');
 await preview.getByLabel('採用場合',{exact:true}).focus();await page.keyboard.press('ArrowDown');await page.keyboard.press('Enter');await expect(preview.getByLabel('採用場合',{exact:true})).not.toHaveValue('');await expect(page.locator('.brief-adjustments')).not.toHaveAttribute('open','');
 await expect(page.locator('.studio-card-bottom #studio-generate')).toBeVisible();expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);await page.evaluate(()=>scrollTo(0,0));await page.screenshot({path:'.tmp/brief-confirmation-'+width+'.png',fullPage:true});}
 expect(errors).toEqual([]);
});
