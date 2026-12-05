import test from 'node:test';
import assert from 'node:assert/strict';
import {exportWardrobe,parseWardrobeBackup,planWardrobeImport} from './wardrobeBackup.js';
const image='iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jr1kAAAAASUVORK5CYII=';
const item={id:'sample',name:'白色上衣.png',color:'#ffffff',category:'上衣',fit:'寬鬆',thickness:'輕薄',occasion:'日常出門',notes:'測試備註',reviewed:true,colorSource:'crop',colorCrop:{x:10,y:10,width:70,height:70},colorAnalysis:{colors:[{color:'#ffffff',share:0.9,white:true}],reason:'user-crop'},blob:new Blob([Uint8Array.from(atob(image),c=>c.charCodeAt(0))],{type:'image/png'}),url:'blob:temporary'};
test('備份保留拆分細類與獨立連帽欄位，舊合併標籤不被猜測轉換',async()=>{
 for(const [subtype,hood] of [['帽T','有帽'],['大學T','無帽'],['帽T／大學T','未設定']]){
  const [restored]=parseWardrobeBackup(await exportWardrobe([{...item,subtype,hood}]));assert.equal(restored.subtype,subtype);assert.equal(restored.hood,hood);
 }
});
test('備份保留人工款式，舊備份預設未知而非猜測男、女款',async()=>{
 const [restored]=parseWardrobeBackup(await exportWardrobe([{...item,styleCategory:'中性'}]));assert.equal(restored.styleCategory,'中性');
 const legacy=JSON.parse(await exportWardrobe([item]));delete legacy.items[0].styleCategory;assert.equal(parseWardrobeBackup(JSON.stringify(legacy))[0].styleCategory,'未設定');
 legacy.items[0].styleCategory='猜測';assert.throws(()=>parseWardrobeBackup(JSON.stringify(legacy)),/標籤/);
});
test('備份可還原照片、中文標籤、主色、候選色與框選位置',async()=>{
  const text=await exportWardrobe([item]);
  assert.equal(text.includes('blob:temporary'),false);
  const [restored]=parseWardrobeBackup(text);
  for(const field of ['id','name','color','category','fit','thickness','occasion','notes','reviewed','colorSource'])assert.equal(restored[field],item[field]);
  assert.deepEqual(restored.colorCrop,item.colorCrop);
  assert.equal(restored.colorAnalysis.colors[0].share,0.9);
  assert.deepEqual(await restored.blob.arrayBuffer(),await item.blob.arrayBuffer());
});
test('匯入合併保留現有衣物，重複識別碼略過，不覆寫標籤',()=>{
  const plan=planWardrobeImport([item],[{...item,fit:'合身'},{...item,id:'new'}]);
  assert.equal(plan.skipped,1);assert.equal(plan.items.length,1);assert.equal(plan.items[0].id,'new');assert.equal(item.fit,'寬鬆');
});
test('拒絕格式錯誤、不支援版本、壞圖片與重複項目，避免部分匯入',async()=>{
  assert.throws(()=>parseWardrobeBackup('bad'),/無法讀取/);
  const data=JSON.parse(await exportWardrobe([item]));
  assert.throws(()=>parseWardrobeBackup(JSON.stringify({...data,version:999})),/版本/);
  const badImage=structuredClone(data);badImage.items[0].image.data=btoa('not-an-image');
  assert.throws(()=>parseWardrobeBackup(JSON.stringify(badImage)),/圖片格式/);
  assert.throws(()=>parseWardrobeBackup(JSON.stringify({...data,items:[...data.items,...data.items]})),/重複/);
  const badTag=structuredClone(data);badTag.items[0].category='invalid';
  assert.throws(()=>parseWardrobeBackup(JSON.stringify(badTag)),/標籤/);
});
test('空備份可讀取，不含衣物時不產生假資料',async()=>{
  assert.deepEqual(parseWardrobeBackup(await exportWardrobe([])),[]);
});
