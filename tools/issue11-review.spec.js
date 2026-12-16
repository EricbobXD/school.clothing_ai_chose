import {test,expect} from '@playwright/test';
import fs from 'node:fs';import path from 'node:path';import crypto from 'node:crypto';import {pathToFileURL} from 'node:url';
test('最新回交驗收：T09包已備妥但未完成人工評分，公開僅狀態與回交說明',async({page})=>{
 const dir=path.resolve('public/emergency/T09'),status=JSON.parse(fs.readFileSync(path.join(dir,'status.json'),'utf8'));
 expect(status.packageId).toBe('T09-7f0647c895b23c7f7ca031a7');expect(status.status).toBe('package-ready-awaiting-human-ratings');expect(status.wardrobeCount).toBe(101);expect(status.caseCount).toBe(6);expect(status.proposalCount).toBe(24);expect(status.distribution.privateOnly).toBe(true);expect(status.distribution.publicPackageAvailable).toBe(false);expect(status.humanScoresPrefilled).toBe(false);expect(status.humanAcceptanceComplete).toBe(false);expect(status.recommendationRulesModified).toBe(false);expect(status.trainingStarted).toBe(false);
 expect(fs.readdirSync(dir).sort()).toEqual(['index.html','status.json','評分與回交說明.md'].sort());for(const name of fs.readdirSync(dir)){const text=fs.readFileSync(path.join(dir,name),'utf8');expect(text).not.toMatch(/data:image|"wardrobe"\s*:|"photo"\s*:|file:\/\/|[CD]:\\/);expect(fs.statSync(path.join(dir,name)).size).toBeLessThan(30000);}
 await page.goto(pathToFileURL(path.resolve('public/emergency/index.html')).href);await expect(page.locator('[data-task=T09]')).toContainText('對照包已備妥');await page.locator('[data-task=T09] a').click();await expect(page.locator('h1')).toContainText('對照包已備妥');await expect(page.locator('body')).toContainText('等待隊友評分回交');await expect(page.locator('#return')).toContainText('T09-ratings-代號-包ID.json');await expect(page.locator('img,a[href$=".zip"],a[href$="T09-six-case-package.json"]')).toHaveCount(0);await expect(page.getByRole('link',{name:'開啟線上評分工具'})).toHaveAttribute('href','../../aesthetic-review.html');
 for(const width of [320,390,1280]){await page.setViewportSize({width,height:844});expect(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth)).toBe(false);}
});
test('Issue11重評入口已被真實照片對照取代，原評分與24組未評不偽造完成',async({page})=>{
 const dir=path.resolve('public/emergency/issue11');const receipt=JSON.parse(fs.readFileSync(path.join(dir,'receipt.json'),'utf8'));const original=fs.readFileSync(path.join(dir,'original-human-ratings.json'));
 expect(crypto.createHash('sha256').update(original).digest('hex')).toBe(receipt.humanReturnSha256);expect(receipt.requiredFieldsVerified).toBe(54);expect(receipt.unratedCases).toBe(24);
 await page.goto(pathToFileURL(path.join(dir,'review.html')).href);await expect(page.locator('h1')).toContainText('已被取代');await expect(page.locator('input,select,textarea,button')).toHaveCount(0);await expect(page.getByRole('link',{name:'開啟真實衣櫥美感對照'})).toHaveAttribute('href','../../aesthetic-review.html');
 for(const width of [320,390,1280]){await page.setViewportSize({width,height:844});expect(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth)).toBe(false);}
});
