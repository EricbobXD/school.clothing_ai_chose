import {openBriefAdjustments} from './brief-helpers.js';
import {test,expect} from '@playwright/test';
import fs from 'node:fs';
test('正式子路徑：新聞頁與快照載入正常，保留來源與更新狀態',async({page,baseURL})=>{
 const models=[];page.on('request',r=>{if(/weights\.bin|\.task(?:\?|$)|\.wasm/.test(r.url()))models.push(r.url());});
 await page.goto('./#news');await expect(page.getByRole('heading',{name:'穿搭與生活消息',exact:true})).toBeVisible();await expect(page.locator('.news-updated')).toBeVisible();await expect(page.locator('.news-page [role=alert]')).toHaveCount(0);const response=await page.request.get(new URL('news/data.json',baseURL).href);expect(response.status()).toBe(200);const data=await response.json();expect(data.sources).toHaveLength(3);await page.locator('.news-sources > summary').click();await expect(page.locator('.news-sources li')).toHaveCount(3);expect(models).toEqual([]);
});
test('正式子路徑：比例參考與授權照片可用，沒有模型請求或推論',async({page})=>{
 const models=[];page.on('request',r=>{if(/\.task(?:\?|$)|\.wasm(?:\?|$)|weights\.bin|\/models\/.*model\.json/.test(r.url()))models.push(r.url());});await page.route(/\.task(?:\?|$)|\.wasm(?:\?|$)|weights\.bin/,r=>r.abort());
 await page.addInitScript(()=>localStorage.setItem('yixu-body-style-reference-v1',JSON.stringify({version:1,source:'browser-pose-outline',confirmed:true,clothingSelfConfirmed:true,createdAt:'2026-12-11T00:00:00Z',outline:'lower',axis:'neutral',colorFamily:'earth'})));
 await page.goto('./#studio');await page.locator('[name=mode][value=explore]').check();await page.getByRole('button',{name:'改用手動設定',exact:true}).click();await page.getByRole('spinbutton',{name:'氣溫 °C',exact:true}).fill('25');await page.getByRole('button',{name:'套用天氣',exact:true}).click();await openBriefAdjustments(page);await page.locator('[name=customStyle]').fill('簡約');await page.getByRole('button',{name:'產生風格靈感',exact:true}).click();await expect(page).toHaveURL(/#outfits$/);await expect(page.locator('.body-outfit-colors').first()).toContainText('淺色上衣');
 const images=page.locator('.reference-photo-grid img');expect(await images.count()).toBeGreaterThan(0);expect(await images.evaluateAll(async xs=>(await Promise.all(xs.map(async im=>{im.loading='eager';try{await im.decode();return false}catch{return true}}))).some(Boolean))).toBe(false);expect(await images.first().getAttribute('src')).toMatch(/^\/school\.clothing_ai_chose\/style-references\//);
 await page.goto('./#profile');await expect(page.getByRole('link',{name:/重新分析/})).toHaveAttribute('href','./body-camera/index.html');await page.getByRole('link',{name:/重新分析/}).evaluate(a=>a.removeAttribute('target'));await page.getByRole('link',{name:/重新分析/}).click();await expect(page).toHaveURL(/\/school\.clothing_ai_chose\/body-camera\/index.html$/);await expect(page.locator('#start')).toBeEnabled();expect(models).toEqual([]);
});

test('正式子路徑：美感對照獨立頁與照片包可載入，不需模型',async({page})=>{
 const errors=[],models=[];page.on('pageerror',e=>errors.push(e.message));page.on('request',r=>{if(/weights\.bin|\.wasm|\.task(?:\?|$)/.test(r.url()))models.push(r.url());});
 await page.goto('./aesthetic-review.html');await expect(page.getByRole('heading',{name:'穿搭美感對照',exact:true})).toBeVisible();
 const image='data:image/png;base64,'+fs.readFileSync('e2e/fixtures/top.png').toString('base64');const outfit={items:[{id:'t',name:'測試上衣'}],warnings:[]};
 const bundle={schemaVersion:1,purpose:'yixu-aesthetic-comparison',id:'production-smoke',wardrobe:[{id:'t',name:'測試上衣',photo:image}],cases:Array.from({length:6},(_,i)=>({id:String(i+1),title:'測試情境'+i,data:{occasion:'日常出門',temperature:'25',mood:'放鬆自在',weather:'晴朗'},fixedIds:[],before:[outfit,outfit],after:[outfit,outfit]}))};
 await page.locator('input[type=file]').setInputFiles({name:'package.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(bundle))});await expect(page.locator('.comparison article')).toHaveCount(4);expect(await page.locator('.comparison img').evaluateAll(async xs=>(await Promise.all(xs.map(async x=>{try{await x.decode();return true;}catch{return false;}}))).every(Boolean))).toBe(true);expect(errors).toEqual([]);expect(models).toEqual([]);
});
