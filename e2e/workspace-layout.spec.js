import {openBriefAdjustments} from './brief-helpers.js';
import {test,expect} from '@playwright/test';

test('主要頁面：固定桌面導覽、並排分組與手機操作',async({page})=>{
 await page.emulateMedia({reducedMotion:"reduce"});
 const errors=[],models=[];
 page.on('pageerror',e=>errors.push(e.message));
 page.on('request',r=>{if(/weights\.bin|\.task|\.wasm/.test(r.url()))models.push(r.url());});
 for(const width of [390,767,1024,1280,1669]){
  await page.setViewportSize({width,height:900});
  for(const route of ['studio','closet','outfits','profile','trash','support']){
   await page.goto('/e2e/harness.html#'+route);
   await expect(page.locator('main')).toBeVisible();
   await expect(page.locator({'studio':'.daily-panel','closet':'.closet-page','outfits':'.outfit-history-page','profile':'.profile-route','support':'.support-layout','trash':'.trash-page'}[route])).toBeVisible();
   await page.evaluate(()=>Promise.all(document.getAnimations().filter(a=>Number.isFinite(a.effect?.getTiming().iterations)).map(a=>a.finished.catch(()=>{}))));
   if([390,1669].includes(width))await page.screenshot({path:'.tmp/workspace-'+route+'-'+width+'.png',fullPage:true});
   expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
   if(route==='support'){
    const main=await page.locator('main').boundingBox(),form=await page.locator('.feedback-page').boundingBox();
    expect(Math.abs(form.x+form.width/2-(main.x+main.width/2))).toBeLessThan(2);await expect(page.locator('.about-toast')).toBeVisible();await expect(page.locator('.support-intro')).toHaveCount(0);expect(form.width).toBeLessThanOrEqual(960);
   }
   const rail=page.getByRole('navigation',{name:'工作區導覽',exact:true});
   if(width>=1200){
    await expect(rail).toBeVisible();
    await expect(rail.locator('[aria-current=page]')).toHaveAttribute('href','#'+route);
    const main=await page.locator('main').boundingBox(),nav=await rail.boundingBox();
    expect(main.x).toBeGreaterThanOrEqual(nav.x+nav.width);
    if(route==='studio'){
     const a=await page.locator('.studio-brief').boundingBox(),b=await page.locator('.studio-columns > .daily-layout').boundingBox();
     expect(b.x).toBeGreaterThan(a.x+a.width);
    }
    if(route==='profile'){
     const a=await page.locator('.comfort-segments').boundingBox(),b=await page.locator('.profile-effects').boundingBox(),c=await page.locator('.body-style-panel').boundingBox();
     expect(b.x).toBeGreaterThan(a.x);expect(c.x).toBeGreaterThan(b.x);
    }
   }else await expect(rail).toBeHidden();
   if(width===390)await expect(page.getByRole('navigation',{name:'手機主要導覽'})).toBeVisible();
  }
 }
 await page.setViewportSize({width:1669,height:900});
 await page.goto('/e2e/harness.html#studio');
 await page.getByRole('navigation',{name:'工作區導覽',exact:true}).getByRole('link',{name:'個人設定'}).click();
 await expect(page).toHaveURL(/#profile$/);
 const before=await page.locator('.command-header').boundingBox();
 await page.evaluate(()=>window.scrollTo(0,document.body.scrollHeight));
 expect((await page.locator('.command-header').boundingBox()).y).toBe(before.y);
 expect(errors).toEqual([]);expect(models).toEqual([]);
});

test('回饋提示只作placeholder；來源切換可用鍵盤且保留輸入與天氣',async({page})=>{
 await page.goto('/e2e/harness.html#support');const body=page.locator('#feedback-body');await expect(body).toHaveValue('');await expect(body).toHaveAttribute('placeholder',/原本預期與實際看到的結果/);await expect(page.locator('.feedback-guide')).toHaveCount(0);await body.fill('我自己的回饋');await page.getByRole('radio',{name:'功能建議',exact:true}).check();await expect(body).toHaveValue('我自己的回饋');await expect(body).toHaveAttribute('placeholder',/想使用的情境/);
 await page.goto('/e2e/harness.html#studio');await page.evaluate(()=>{localStorage.setItem('yixu-body-style-reference-v1',JSON.stringify({version:1,source:'browser-pose-outline',confirmed:true,clothingSelfConfirmed:true,createdAt:new Date().toISOString(),outline:'balanced',axis:'neutral',colorFamily:'earth'}));window.dispatchEvent(new Event('storage'));});const wardrobe=page.getByRole('radio',{name:'我的衣櫥 · 實物搭配',exact:true}),explore=page.getByRole('radio',{name:'探索新風格 · 款式靈感',exact:true});await expect(wardrobe).toBeChecked();await openBriefAdjustments(page);await page.locator('[name=customActivity]').fill('聚會');await openBriefAdjustments(page);await page.locator('[name=customStyle]').fill('復古');await page.getByRole('button',{name:'改用手動設定',exact:true}).click();await page.getByRole('spinbutton',{name:'氣溫 °C',exact:true}).fill('25');await page.getByRole('button',{name:'套用天氣',exact:true}).click();
 await wardrobe.focus();await page.keyboard.press('ArrowRight');await expect(explore).toBeChecked();await expect(page.locator('[name=customActivity]')).toHaveValue('聚會');await expect(page.locator('[name=customStyle]')).toHaveValue('復古');await expect(page.locator('[name=temperature]')).toHaveValue('25');await wardrobe.check();await expect(wardrobe).toBeChecked();expect(await page.locator('#styling-form').evaluate(form=>new FormData(form).get('mode'))).toBe('wardrobe');
});
