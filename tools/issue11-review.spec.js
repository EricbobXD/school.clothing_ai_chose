import {test,expect} from '@playwright/test';
import fs from 'node:fs';import path from 'node:path';import crypto from 'node:crypto';import {pathToFileURL} from 'node:url';
test('Issue11重評入口已被真實照片對照取代，原評分與24組未評不偽造完成',async({page})=>{
 const dir=path.resolve('public/emergency/issue11');const receipt=JSON.parse(fs.readFileSync(path.join(dir,'receipt.json'),'utf8'));const original=fs.readFileSync(path.join(dir,'original-human-ratings.json'));
 expect(crypto.createHash('sha256').update(original).digest('hex')).toBe(receipt.humanReturnSha256);expect(receipt.requiredFieldsVerified).toBe(54);expect(receipt.unratedCases).toBe(24);
 await page.goto(pathToFileURL(path.join(dir,'review.html')).href);await expect(page.locator('h1')).toContainText('已被取代');await expect(page.locator('input,select,textarea,button')).toHaveCount(0);await expect(page.getByRole('link',{name:'開啟真實衣櫥美感對照'})).toHaveAttribute('href','../../aesthetic-review.html');
 for(const width of [320,390,1280]){await page.setViewportSize({width,height:844});expect(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth)).toBe(false);}
});
