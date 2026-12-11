import {test,expect} from '@playwright/test';
test('鏡頭預覽直接使用裝置、不載入模型；停止與指定USB鏡頭',async({page})=>{
 const modelRequests=[];page.on('request',r=>{if(/pose-worker|\.wasm|\.task/.test(r.url()))modelRequests.push(r.url());});
 await page.addInitScript(()=>{window.calls=[];window.tracks=[];navigator.mediaDevices.enumerateDevices=async()=>[{kind:'videoinput',deviceId:'usb-test',label:'USB test camera'}];navigator.mediaDevices.getUserMedia=async constraints=>{window.calls.push(constraints);const c=document.createElement('canvas');c.width=480;c.height=640;c.getContext('2d').fillRect(0,0,480,640);const s=c.captureStream(8);window.tracks.push(...s.getTracks());return s;};});
 await page.goto('/body-camera/index.html');await page.getByRole('button',{name:'開啟鏡頭預覽',exact:true}).click();await expect(page.locator('#status-title')).toHaveText('鏡頭預覽中');expect(await page.evaluate(()=>window.calls.length)).toBe(1);await expect(page.locator('#result')).toBeHidden();expect(modelRequests).toEqual([]);
 await page.getByRole('combobox',{name:'指定裝置'}).selectOption('usb-test');expect(await page.evaluate(()=>window.tracks.every(t=>t.readyState==='ended'))).toBe(true);
 await page.getByRole('button',{name:'開啟鏡頭預覽',exact:true}).click();await expect(page.locator('#status-title')).toHaveText('鏡頭預覽中');expect(await page.evaluate(()=>window.calls[1].video.deviceId.exact)).toBe('usb-test');
 await page.getByRole('button',{name:'關閉鏡頭',exact:true}).click();expect(await page.evaluate(()=>window.tracks.every(t=>t.readyState==='ended'))).toBe(true);expect(modelRequests).toEqual([]);
});
test('預覽權限拒絕可重試；背景時停止預覽，不把預覽當分析結果',async({page})=>{
 await page.addInitScript(()=>{window.attempts=0;window.previewTracks=[];navigator.mediaDevices.getUserMedia=async()=>{if(++window.attempts===1)throw new DOMException('denied','NotAllowedError');const c=document.createElement('canvas');c.width=480;c.height=640;c.getContext('2d').fillRect(0,0,480,640);const s=c.captureStream(8);window.previewTracks=s.getTracks();return s;};});
 await page.goto('/body-camera/index.html');await page.locator('#preview').click();await expect(page.locator('#status-detail')).toContainText('權限被拒絕');await page.locator('#preview').click();await expect(page.locator('#status-title')).toHaveText('鏡頭預覽中');
 await page.evaluate(()=>{Object.defineProperty(document,'hidden',{configurable:true,value:true});document.dispatchEvent(new Event('visibilitychange'));});await expect(page.locator('#camera-state')).toHaveText('鏡頭已關閉');expect(await page.evaluate(()=>window.previewTracks.every(t=>t.readyState==='ended'))).toBe(true);expect(await page.evaluate(()=>localStorage.getItem('yixu-body-style-reference-v1'))).toBeNull();
});
test('等候鏡頭權限時可停止，稍後授權不會重開鏡頭或顯示成功',async({page})=>{
 await page.addInitScript(()=>{window.lateTracks=[];navigator.mediaDevices.getUserMedia=()=>new Promise(resolve=>{window.grantLater=()=>{const c=document.createElement('canvas');c.width=480;c.height=640;c.getContext('2d').fillRect(0,0,480,640);const s=c.captureStream(8);window.lateTracks=s.getTracks();resolve(s);};});});
 await page.goto('/body-camera/index.html');await page.locator('#preview').click();await expect(page.locator('#status-title')).toHaveText('正在開啟鏡頭');await page.locator('#stop').click();await page.evaluate(()=>window.grantLater());await expect.poll(()=>page.evaluate(()=>window.lateTracks.length>0&&window.lateTracks.every(t=>t.readyState==='ended'))).toBe(true);await expect(page.locator('#status-title')).toHaveText('已停止');await expect(page.locator('#result')).toBeHidden();
});
test('缺少分析功能仍可預覽，不能顯示可分析或假成功',async({page})=>{
 await page.addInitScript(()=>{window.OffscreenCanvas=undefined;navigator.mediaDevices.getUserMedia=async()=>{const c=document.createElement('canvas');c.width=480;c.height=640;c.getContext('2d').fillRect(0,0,480,640);return c.captureStream(8);};});
 await page.goto('/body-camera/index.html');await expect(page.locator('#start')).toBeDisabled();await page.locator('#preview').click();await expect(page.locator('#status-title')).toHaveText('鏡頭預覽中');await expect(page.locator('#start')).toBeDisabled();await page.locator('#stop').click();await expect(page.locator('#start')).toBeDisabled();await expect(page.locator('#result')).toBeHidden();
});
