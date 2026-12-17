import {test,expect} from '@playwright/test';
test('整合需求：單一輸入、就地修正、天氣保留與表單內容一致',async({page})=>{
 await page.goto('/e2e/harness.html#studio');
 await expect(page.locator('.brief-adjustments')).not.toHaveAttribute('open','');
 const input=page.getByLabel('活動、風格與需求');
 await input.fill('週末戶外聚餐，想穿復古一點，不要太正式');
 const preview=page.locator('.brief-preview');
 await expect(preview.getByLabel('採用場合',{exact:true}).locator('option:checked')).toContainText('戶外走走');
 await preview.locator('.brief-unhandled>summary').click();await expect(preview).toContainText('限制未執行');
 await page.locator('.brief-adjustments>summary').click();await page.locator('[name=customStyle]').focus();
 await expect(page.locator('[name=customStyle]')).toBeFocused();
 await page.locator('[name=customStyle]').fill('復古');
 await expect(preview.getByLabel('採用風格',{exact:true}).locator('option:checked')).toContainText('復古');
 await page.getByRole('button',{name:'改用手動設定',exact:true}).click();
 await page.getByRole('spinbutton',{name:'氣溫 °C',exact:true}).fill('25');
 await page.getByRole('button',{name:'套用天氣',exact:true}).click();
 await input.fill('朋友聚會，暗黑風格');
 await expect(preview.getByLabel('採用場合',{exact:true}).locator('option:checked')).toContainText('朋友聚會');
 await expect(preview.getByLabel('採用風格',{exact:true}).locator('option:checked')).toContainText('暗黑');
 await expect(page.locator('[name=customStyle]')).toHaveValue('');
 await expect(page.locator('[name=temperature]')).toHaveValue('25');
 expect(await page.locator('#styling-form').evaluate(f=>Object.fromEntries(new FormData(f)))).toMatchObject({customActivity:'朋友聚會，暗黑風格',customStyle:'',temperature:'25'});
 await page.getByRole('radio',{name:'探索新風格 · 款式靈感',exact:true}).click();
 await expect(input).toHaveValue('朋友聚會，暗黑風格');
 for(const width of [390,900,1669]){
  await page.setViewportSize({width,height:900});
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
  await page.screenshot({path:'.tmp/studio-integrated-'+width+'.png',fullPage:true});
 }
});
