import {test,expect} from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
async function fakeModel(page,fail=false){
 await page.route('**/pose-worker.js*',r=>r.fulfill({contentType:'application/javascript',body:`let count=0;onmessage=({data:d})=>{if(d.type==='init'){postMessage({id:d.id,${fail?"error:'模型下載失敗'":"result:{ready:true}"}});return;}d.bitmap.close();count++;postMessage({id:d.id,result:count===1?{status:'adjust',message:'全身未入鏡，請後退。'}:{status:'sample',message:'保持不動。',points:[],metrics:{outlineRatio:.98,legTorsoRatio:1.5}}});};`}));
 await page.addInitScript(()=>{
  window.cameraCalls=0;window.cameraTracks=[];
  navigator.mediaDevices.getUserMedia=async()=>{window.cameraCalls++;const c=document.createElement('canvas');c.width=480;c.height=640;c.getContext('2d').fillRect(0,0,480,640);const s=c.captureStream(10);window.cameraTracks=s.getTracks();return s;};
 });
}
test('個人設定免安裝鏡頭入口與手機排版，不預先下載模型或使用鏡頭',async({page})=>{
 let downloads=0;page.on('request',r=>{if(/\.wasm|\.task/.test(r.url()))downloads++;});
 await page.goto('/e2e/harness.html#profile');const entry=page.locator('.profile-camera-entry');await expect(entry).toBeVisible();
 await expect(entry.getByRole('link')).toHaveAttribute('href','./body-camera/index.html');await expect(entry).toContainText('免安裝');
 for(const width of [1280,390]){await page.setViewportSize({width,height:844});expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);await page.screenshot({path:`.tmp/body-profile-${width}.png`,fullPage:true});}
 await page.goto('/body-camera/index.html');await expect(page.locator('#start')).toBeEnabled();await expect(page.locator('#setup')).toHaveCount(0);expect(downloads).toBe(0);
 expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
 const a=await new AxeBuilder({page}).analyze();expect(a.violations.filter(x=>['serious','critical'].includes(x.impact))).toEqual([]);
 await page.screenshot({path:'.tmp/body-camera-mobile.png',fullPage:true});
});
test('瀏覽器鏡頭先確認衣物，拒判後連續六張完成，沒有影像上傳',async({page})=>{
 const uploads=[];page.on('request',r=>{if(r.method()==='POST')uploads.push(r.url());});await fakeModel(page);
 await page.goto('/body-camera/index.html');await page.locator('#start').click();await expect(page.locator('#status-title')).toHaveText('請先確認衣物輪廓');expect(await page.evaluate(()=>window.cameraCalls)).toBe(0);
 await page.locator('input[value=close]').check();await page.locator('#start').click();await expect(page.locator('#status-detail')).toContainText('全身未入鏡');
 await expect(page.locator('#result')).toBeVisible({timeout:15000});await expect(page.locator('#camera-state')).toHaveText('鏡頭已關閉');
 expect(await page.evaluate(()=>window.cameraTracks.every(t=>t.readyState==='ended'))).toBe(true);expect(uploads).toEqual([]);
 const promise=page.waitForEvent('download');await page.locator('#download').click();expect((await promise).suggestedFilename()).toBe('yixu-proportion-advice.json');
});
test('模型載入失敗不開鏡頭，提示可重試',async({page})=>{
 await fakeModel(page,true);await page.goto('/body-camera/index.html');await page.locator('input[value=close]').check();await page.locator('#start').click();
 await expect(page.locator('#status-detail')).toContainText('模型下載失敗');await expect(page.locator('#start')).toBeEnabled();expect(await page.evaluate(()=>window.cameraCalls)).toBe(0);
});
test('真實瀏覽器 WASM 模型在 worker 拒判空白影像，正式子路徑相對資源完整',async({page})=>{
 test.setTimeout(90000);await page.goto('/body-camera/index.html');
 const result=await page.evaluate(async()=>{
  const worker=new Worker(new URL('./pose-worker.js',location.href));
  const call=(id,type,extra={},transfer=[])=>new Promise((resolve,reject)=>{const timer=setTimeout(()=>reject(new Error('worker timeout')),60000);worker.onmessage=e=>{clearTimeout(timer);e.data.error?reject(new Error(e.data.error)):resolve(e.data.result);};worker.onerror=e=>reject(new Error(e.message));worker.postMessage({id,type,...extra},transfer);});
  try{await call(1,'init');const c=document.createElement('canvas');c.width=480;c.height=640;c.getContext('2d').fillRect(0,0,480,640);const bitmap=await createImageBitmap(c);return await call(2,'frame',{bitmap,clothing:'close'},[bitmap]);}finally{worker.terminate();}
 });
 expect(result.status).toBe('adjust');expect(result.code).toBe('no_person');
});
