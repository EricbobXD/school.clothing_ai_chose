import {test,expect} from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

test('個人設定鏡頭入口與手機排版，靜態站顯示本機啟動說明',async({page})=>{
 await page.goto('/e2e/harness.html#profile');
 const entry=page.locator('.profile-camera-entry');await expect(entry).toBeVisible();
 await expect(entry.getByRole('link')).toHaveAttribute('href','./body-camera/index.html');
 for(const width of [1280,390]){
  await page.setViewportSize({width,height:844});
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
  await page.screenshot({path:`.tmp/body-profile-${width}.png`,fullPage:true});
 }
 await page.route('**/api/health',route=>route.fulfill({status:404,body:'{}'}));
 await page.goto('/body-camera/index.html');await expect(page.locator('#setup')).toBeVisible();
 await expect(page.locator('#start')).toBeDisabled();
 expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
 const results=await new AxeBuilder({page}).analyze();
 expect(results.violations.filter(x=>['serious','critical'].includes(x.impact))).toEqual([]);
 await page.screenshot({path:'.tmp/body-camera-mobile.png',fullPage:true});
});

test('鏡頭先確認衣物，拒判後可完成建議且關閉串流',async({page})=>{
 let count=0;
 await page.route('**/api/health',r=>r.fulfill({json:{ready:true,token:'test-token'}}));
 await page.route('**/api/reset',r=>r.fulfill({json:{ok:true}}));
 await page.route('**/api/frame',r=>{
  count++;
  return r.fulfill({json:count===1?{status:'adjust',message:'全身未入鏡，請後退。'}:count<4?{status:'sample',progress:count-1,message:'保持不動。'}:{status:'complete',title:'可見上下輪廓較接近',suggestedPreference:'自然',tips:['依場合自由搭配。'],basis:'可見輪廓參考'}});
 });
 await page.addInitScript(()=>{
  window.cameraCalls=0;window.cameraTracks=[];
  navigator.mediaDevices.getUserMedia=async()=>{
   window.cameraCalls++;const canvas=document.createElement('canvas');canvas.width=480;canvas.height=640;
   const ctx=canvas.getContext('2d');ctx.fillStyle='#bb9977';ctx.fillRect(0,0,480,640);
   const stream=canvas.captureStream(10);window.cameraTracks=stream.getTracks();return stream;
  };
 });
 await page.goto('/body-camera/index.html');await expect(page.locator('#start')).toBeEnabled();
 expect(await page.evaluate(()=>window.cameraCalls)).toBe(0);
 await page.locator('#start').click();await expect(page.locator('#status-title')).toHaveText('請先確認衣物輪廓');
 expect(await page.evaluate(()=>window.cameraCalls)).toBe(0);
 await page.locator('input[value=close]').check();await page.locator('#start').click();
 await expect(page.locator('#status-detail')).toContainText('全身未入鏡');
 await expect(page.locator('#result')).toBeVisible({timeout:10000});
 await expect(page.locator('#camera-state')).toHaveText('鏡頭已關閉');
 expect(await page.evaluate(()=>window.cameraTracks.every(t=>t.readyState==='ended'))).toBe(true);
 const promise=page.waitForEvent('download');await page.locator('#download').click();
 expect((await promise).suggestedFilename()).toBe('yixu-proportion-advice.json');
});
