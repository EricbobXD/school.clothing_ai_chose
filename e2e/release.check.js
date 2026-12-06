import {APP_VERSION} from '../src/version.js';
import {test,expect} from '@playwright/test';import path from 'node:path';
test('GitHub Pages 子路徑載入實際模型、完整備份與版本',async({page,baseURL})=>{
 const errors=[];page.on('pageerror',e=>errors.push(e.message));const failures=[];page.on('response',r=>{if(r.status()>=400)failures.push(r.url());});
 await page.goto(baseURL+'#closet');await expect(page.locator('footer').last()).toContainText(APP_VERSION);
 const modelLoaded=page.waitForResponse(r=>r.url().endsWith('/models/garment-v7/model.json')&&r.status()===200);
 await page.getByRole('button',{name:/＋ (新增衣物|加入第一件衣物)/}).click();await page.locator('.add-dialog input[multiple]').setInputFiles(path.resolve('e2e/fixtures/top.png'));
 await modelLoaded;await expect(page.locator('.classification-review-dialog')).toBeVisible({timeout:90000});await page.getByRole('button',{name:'稍後確認',exact:true}).click();
 const saved=await page.evaluate(()=>new Promise((resolve,reject)=>{const open=indexedDB.open('yixu-wardrobe',2);open.onsuccess=()=>{const db=open.result,tx=db.transaction('items','readonly'),r=tx.objectStore('items').getAll();tx.oncomplete=()=>{db.close();resolve(r.result);};tx.onerror=()=>reject(tx.error);};}));expect(saved[0].modelAssessment.modelVersion).toBe('yixu-garment-v7');expect(saved[0].modelAssessment.candidates).toHaveLength(5);expect(saved[0].reviewed).toBe(false);
 await page.locator('.closet-management > summary').click();const downloadEvent=page.waitForEvent('download');await page.getByRole('button',{name:/匯出完整備份/}).click();const download=await downloadEvent;
 const stream=await download.createReadStream();const chunks=[];for await(const chunk of stream)chunks.push(chunk);const backup=JSON.parse(Buffer.concat(chunks).toString());expect(backup.application).toBeTruthy();expect(backup.items).toHaveLength(1);
 await page.locator('.backup-controls input[type=file]').setInputFiles({name:'backup.json',mimeType:'application/json',buffer:Buffer.concat(chunks)});await page.getByRole('button',{name:'確認還原',exact:true}).click();
 await expect(page.locator('.wardrobe-card')).toHaveCount(1);expect(failures).toEqual([]);expect(errors).toEqual([]);
});
