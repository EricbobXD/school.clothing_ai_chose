import {APP_VERSION} from '../src/version.js';
import {test,expect} from '@playwright/test';import path from 'node:path';
test('GitHub Pages 子路徑的免安裝姿態模型可真實推論',async({page,baseURL})=>{
 const failures=[];page.on('response',r=>{if(r.status()>=400)failures.push(r.url());});
 await page.goto(baseURL+'body-camera/index.html');await expect(page.locator('#start')).toBeEnabled();
 const result=await page.evaluate(async()=>{
  const worker=new Worker(new URL('./pose-worker.js',location.href));
  const call=(id,type,extra={},transfer=[])=>new Promise((resolve,reject)=>{const timer=setTimeout(()=>reject(new Error('worker timeout')),60000);worker.onmessage=e=>{clearTimeout(timer);e.data.error?reject(new Error(e.data.error)):resolve(e.data.result);};worker.onerror=e=>reject(new Error(e.message));worker.postMessage({id,type,...extra},transfer);});
  try{await call(1,'init');const c=document.createElement('canvas');c.width=480;c.height=640;c.getContext('2d').fillRect(0,0,480,640);const bitmap=await createImageBitmap(c);return await call(2,'frame',{bitmap,clothing:'close'},[bitmap]);}finally{worker.terminate();}
 });
 expect(result.code).toBe('no_person');expect(failures).toEqual([]);
});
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
