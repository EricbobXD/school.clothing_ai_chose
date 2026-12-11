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
