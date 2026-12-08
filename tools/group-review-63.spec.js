import {test,expect} from '@playwright/test';
import fs from 'node:fs';import path from 'node:path';import {pathToFileURL} from 'node:url';
const root='collaboration/group-review-63-20261209';
test('63張群組與兩張待裁決完整展示，篩選已知來源且沒有模型請求',async({page})=>{
 const requests=[];page.on('request',r=>{if(/\.wasm|\.task|models\//.test(r.url()))requests.push(r.url());});
 await page.goto(pathToFileURL(path.resolve(root,'index.html')).href);
 await expect(page.locator('#items article')).toHaveCount(63);await expect(page.locator('article')).toHaveCount(65);
 const broken=await page.locator('img').evaluateAll(async rows=>(await Promise.all(rows.map(async im=>{im.loading='eager';try{await im.decode();return null;}catch{return im.src;}}))).filter(Boolean));expect(broken).toEqual([]);
 await page.locator('#search').fill('Hornet Driver');await expect(page.locator('#items article:visible')).toHaveCount(2);
 await page.locator('#search').fill('TheUglySweaterShop');await expect(page.locator('#items article:visible')).toHaveCount(3);
 await page.locator('#search').fill('');await expect(page.locator('#count')).toHaveText('顯示63／63張');
 await page.setViewportSize({width:390,height:844});expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
 await page.screenshot({path:'.tmp/group-review-63-mobile.png',fullPage:false});expect(requests).toEqual([]);
 const data=JSON.parse(fs.readFileSync(path.join(root,'groups-63.json'),'utf8'));
 expect(data.summary.knownSourceConstraintGroups).toBe(60);expect(data.items.every(r=>r.confirmedSameProductGroup===null&&r.proposedSplit===null&&!r.groupReviewComplete)).toBe(true);
 const decisions=JSON.parse(fs.readFileSync(path.join(root,'adjudication-2.json'),'utf8'));expect(decisions.items.every(r=>r.finalDecision===null&&!r.frozenLabelChanged&&!r.allowTraining)).toBe(true);
});
