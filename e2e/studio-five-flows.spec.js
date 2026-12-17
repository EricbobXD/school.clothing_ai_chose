import {test,expect} from '@playwright/test';
import fs from 'node:fs';
const runtime=new WeakMap();
test.beforeEach(async({page})=>{const evidence={errors:[],modelRequests:[],syntheticDataOnly:true};runtime.set(page,evidence);page.on('pageerror',e=>evidence.errors.push(e.message));page.on('request',r=>{if(/weights\.bin|\.task(?:\?|$)|\.wasm(?:\?|$)/.test(r.url()))evidence.modelRequests.push(r.url());});});
test.afterEach(async({page},info)=>{const evidence=runtime.get(page);await info.attach('runtime-evidence',{body:JSON.stringify(evidence),contentType:'application/json'});expect(evidence.errors).toEqual([]);expect(evidence.modelRequests).toEqual([]);});
const image=fs.readFileSync('e2e/fixtures/top.png').toString('base64');
async function open(page,width=1440){
 await page.setViewportSize({width,height:900});
 await page.route(/weights\.bin|\.task(?:\?|$)|\.wasm(?:\?|$)/,route=>route.abort());
 await page.goto('./#studio');await expect(page.locator('#brief-request')).toBeVisible();await expect(page.locator('.site-footer')).toContainText('1.10.0');
}
async function seed(page){
 await page.evaluate(async image=>{
  const blob=new Blob([Uint8Array.from(atob(image),c=>c.charCodeAt(0))],{type:'image/png'});
  await new Promise((resolve,reject)=>{const r=indexedDB.open('yixu-wardrobe');r.onerror=()=>reject(r.error);r.onsuccess=()=>{const db=r.result,tx=db.transaction('items','readwrite');[['s1','測試襯衫','上衣','襯衫','#f4eee2'],['s2','測試T恤','上衣','T恤','#343434'],['b1','測試長褲','下身','長褲','#777777'],['b2','測試裙子','下身','裙子','#785a42']].forEach(([id,name,category,subtype,color])=>tx.objectStore('items').put({id,name,category,subtype,color,reviewed:true,revision:0,fit:'自然',thickness:'輕薄',styleCategory:'中性',blob}));tx.oncomplete=()=>{db.close();resolve();};tx.onerror=()=>reject(tx.error);};});
 },image);await page.reload();await expect(page.locator('#brief-request')).toBeVisible();
}
async function weather(page){await page.getByRole('button',{name:'改用手動設定',exact:true}).click();await page.getByRole('spinbutton',{name:'氣溫 °C',exact:true}).fill('25');await page.getByRole('button',{name:'套用天氣',exact:true}).click();}
async function generate(page){await page.getByRole('button',{name:'生成穿搭',exact:true}).click();await expect(page).toHaveURL(/#outfits$/);await expect(page.locator('.outfit')).toHaveCount(2);}
async function review(page){await page.locator('.history-review > summary').click();await page.locator('.history-parameters > summary').click();}
async function measure(page,testInfo,label){
 await page.evaluate(()=>document.fonts.ready);
 const result=await page.evaluate(()=>{const panel=document.querySelector('.daily-panel'),button=[...document.querySelectorAll('button')].find(x=>x.textContent.trim()==='生成穿搭');return {viewport:{width:innerWidth,height:innerHeight},panelHeight:Math.round(panel.getBoundingClientRect().height),generateY:button?Math.round(button.getBoundingClientRect().top+scrollY):null,documentHeight:document.documentElement.scrollHeight,overflow:document.documentElement.scrollWidth>innerWidth};});
 expect(result.overflow).toBe(false);await testInfo.attach(label,{body:JSON.stringify(result),contentType:'application/json'});await page.screenshot({path:testInfo.outputPath(label+'.png'),fullPage:true});return result;
}
test('模擬1：桌面需求→天氣→兩套→替換→刷新→回看',async({page},info)=>{
 await open(page);await seed(page);await page.locator('#brief-request').fill('朋友聚會，復古風格');await weather(page);await measure(page,info,'desktop-default');await generate(page);
 const button=page.locator('.outfit').first().getByRole('button',{name:/^更換 /}).first();await button.click();await page.getByRole('button',{name:/^換成 /}).first().click();await expect(page.locator('.replacement-dialog')).toHaveCount(0);await page.reload();await review(page);
 await expect(page.locator('.history-parameters dl > div').filter({has:page.locator('dt',{hasText:'實際採用場合'})})).toContainText('朋友聚會');
 const data=await page.evaluate(()=>JSON.parse(localStorage.getItem('yixu-outfit-history-v1'))[0]);expect(data.revision).toBeGreaterThan(1);
});
test('模擬2：手機未知需求→備用修正→生成→套用且不帶舊天氣',async({page},info)=>{
 await open(page,390);await seed(page);await page.locator('#brief-request').fill('蒸汽龐克展覽');await expect(page.locator('.brief-preview')).toContainText('未辨識');await page.getByRole('button',{name:'修改備用場合',exact:true}).click();await page.locator('[name=occasion]').selectOption('上學');await page.locator('.brief-adjustments > summary').click();await weather(page);await measure(page,info,'mobile-repaired');await generate(page);await review(page);await page.getByRole('button',{name:'套用這次設定',exact:true}).click();await expect(page.locator('#brief-request')).toHaveValue('蒸汽龐克展覽');await expect(page.locator('[name=temperature]')).toHaveValue('');await expect(page.locator('[name=occasion]')).toHaveValue('上學');
});
test('模擬3：桌面套用範本保留天氣，收合後可直接生成',async({page},info)=>{
 await open(page);await seed(page);await weather(page);await page.locator('.occasion-templates > summary').click();await page.getByRole('button',{name:'朋友聚會',exact:true}).click();await measure(page,info,'desktop-template-expanded');await page.getByRole('button',{name:'套用這個範本',exact:true}).click();await expect(page.locator('.occasion-templates')).not.toHaveAttribute('open','');await expect(page.locator('[name=temperature]')).toHaveValue('25');await expect(page.locator('#brief-request')).toHaveValue(/朋友聚會.*復古/);await measure(page,info,'desktop-template-applied');await generate(page);
});
test('模擬4：手機探索擋住缺比例→合成參考套用→生成並刷新',async({page},info)=>{
 await open(page,390);await page.getByRole('radio',{name:'探索新風格 · 款式靈感',exact:true}).click();await expect(page.locator('[name=mode][value=wardrobe]')).toBeChecked();await expect(page.locator('.task-toast')).toContainText('比例參考');await page.locator('#brief-request').fill('簡約聚會');await weather(page);await expect(page).toHaveURL(/#studio$/);
 await page.evaluate(()=>{localStorage.setItem('yixu-body-style-reference-v1',JSON.stringify({version:1,source:'browser-pose-outline',confirmed:true,clothingSelfConfirmed:true,createdAt:new Date().toISOString(),outline:'balanced',axis:'neutral',colorFamily:'earth'}));window.dispatchEvent(new Event('storage'));});await page.getByRole('radio',{name:'探索新風格 · 款式靈感',exact:true}).check();await measure(page,info,'mobile-explore');await page.getByRole('button',{name:'產生風格靈感',exact:true}).click();await expect(page).toHaveURL(/#outfits$/);await page.reload();await expect(page.locator('.outfit')).toHaveCount(2);await expect(page.locator('.body-outfit-colors').first()).toBeVisible();
});
test('模擬5：手機長需求、多面板與缺衣物提示',async({page},info)=>{
 await open(page,390);await page.locator('#brief-request').fill(('戶外朋友聚會不要紅色，但想復古；').repeat(11).slice(0,200));await page.getByRole('button',{name:'修改風格描述',exact:true}).click();await page.locator('.occasion-templates > summary').click();await page.getByRole('button',{name:'演唱會',exact:true}).click();await expect(page.locator('.brief-adjustments')).not.toHaveAttribute('open','');await page.getByRole('button',{name:'關閉範本',exact:true}).click();await weather(page);await measure(page,info,'mobile-expanded-long');await page.getByRole('button',{name:'生成穿搭',exact:true}).click();await expect(page.locator('.task-toast[data-task="generation"]')).toContainText('缺少');await expect(page.locator('.task-toast[data-task="generation"] a[href="#closet"]')).toBeVisible();
});

test('修復1：歷史衣物已移除仍可替換該位置',async({page})=>{
 await open(page);await seed(page);await weather(page);await generate(page);
 const id=await page.evaluate(()=>JSON.parse(localStorage.getItem('yixu-outfit-history-v1'))[0].result.proposals[0].items.find(x=>x.category==='上衣').id);
 await page.evaluate(id=>new Promise(resolve=>{const r=indexedDB.open('yixu-wardrobe');r.onsuccess=()=>{const db=r.result,tx=db.transaction('items','readwrite');tx.objectStore('items').delete(id);tx.oncomplete=()=>{db.close();resolve();};};}),id);
 await page.reload();const figure=page.locator('.outfit').first().locator('figure').filter({has:page.locator('.missing-outfit-photo')});
 await expect(figure.getByRole('button')).toBeEnabled();await figure.getByRole('button').click();await page.getByRole('button',{name:/^換成 /}).first().click();
 await expect(page.locator('.replacement-dialog')).toHaveCount(0);await page.reload();await expect(page.locator('.outfit').first().locator('.missing-outfit-photo')).toHaveCount(0);
});

test('修復2：換一件不覆寫其他衣物當時標籤',async({page})=>{
 await open(page);await seed(page);await weather(page);await generate(page);
 const before=await page.evaluate(()=>JSON.parse(localStorage.getItem('yixu-outfit-history-v1'))[0]);const bottom=before.result.proposals[0].items.find(x=>x.category==='下身');
 await page.evaluate(id=>new Promise(resolve=>{const r=indexedDB.open('yixu-wardrobe');r.onsuccess=()=>{const db=r.result,tx=db.transaction('items','readwrite'),store=tx.objectStore('items'),get=store.get(id);get.onsuccess=()=>store.put({...get.result,name:'事後改名',color:'#ff0000'});tx.oncomplete=()=>{db.close();resolve();};};}),bottom.id);
 await page.reload();await page.locator('.outfit').first().getByRole('button',{name:/^更換 測試/}).first().click();await page.getByRole('button',{name:/^換成 /}).first().click();await expect(page.locator('.replacement-dialog')).toHaveCount(0);
 const after=await page.evaluate(()=>JSON.parse(localStorage.getItem('yixu-outfit-history-v1'))[0]);expect(after.result.proposals[0].items.find(x=>x.id===bottom.id)).toEqual(bottom);
});

test('修復3：保存失敗明確標示草稿且可重試',async({page})=>{
 await open(page,390);await seed(page);await weather(page);
 await page.evaluate(()=>{window.originalSet=Storage.prototype.setItem;Storage.prototype.setItem=function(k,v){if(k==='yixu-outfit-history-v1')throw new DOMException('test','QuotaExceededError');return window.originalSet.call(this,k,v);};});
 await generate(page);await expect(page.locator('.history-error')).toContainText('未儲存草稿');await expect(page.locator('.outfits-page-heading')).toContainText('尚未儲存');
 await page.evaluate(()=>{Storage.prototype.setItem=window.originalSet;});await page.getByRole('button',{name:'重試儲存目前紀錄'}).click();await expect(page.locator('.history-error')).toHaveCount(0);await page.reload();await expect(page.locator('.outfit')).toHaveCount(2);
});

test('品質：正式場合不以T恤短褲硬湊第二套，缺件時顯示原因',async({page})=>{
 await open(page,390);await seed(page);
 await expect(page.locator('#studio-generate')).toBeEnabled();
 await page.evaluate(()=>new Promise(resolve=>{const r=indexedDB.open('yixu-wardrobe');r.onsuccess=()=>{const db=r.result,tx=db.transaction('items','readwrite'),store=tx.objectStore('items');for(const [id,patch] of [['b2',{subtype:'短褲'}],['s1',{color:'#555555'}]]){const q=store.get(id);q.onsuccess=()=>store.put({...q.result,...patch});}tx.oncomplete=()=>{db.close();resolve();};};}));
 await page.reload();await page.locator('#brief-request').fill('正式會議');await weather(page);await generate(page);
 const first=await page.evaluate(()=>JSON.parse(localStorage.getItem('yixu-outfit-history-v1'))[0]);for(const p of first.result.proposals){expect(p.items.some(x=>x.subtype==='T恤'||x.subtype==='短褲')).toBe(false);expect(p.rulesVersion).toBe('rules-v5');}
 await expect(page.locator('.diversity-note')).toContainText('相同衣物');
 await page.evaluate(()=>new Promise(resolve=>{const r=indexedDB.open('yixu-wardrobe');r.onsuccess=()=>{const db=r.result,tx=db.transaction('items','readwrite'),store=tx.objectStore('items');store.delete('s1');store.delete('b1');tx.oncomplete=()=>{db.close();resolve();};};}));
 await page.reload();await review(page);await page.getByRole('button',{name:'套用這次設定',exact:true}).click();await weather(page);await generate(page);await page.locator('.outfit').first().locator('.outfit-information > summary').click();
 await expect(page.locator('.outfit').first().locator('.outfit-warning').filter({hasText:'衣櫥缺少已知合適'}).first()).toBeVisible();
});
