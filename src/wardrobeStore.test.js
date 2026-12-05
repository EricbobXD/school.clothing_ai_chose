import {saveReviewedItems} from './wardrobeStore.js';
import 'fake-indexeddb/auto';
import test from 'node:test';
import assert from 'node:assert/strict';
import { loadWardrobe, saveItems, deleteItem, clearWardrobe, patchItem,moveToTrash,restoreTrash,loadTrash,mergeImportedItems,patchItemsBatch,cacheThumbnail } from './wardrobeStore.js';

test('衣櫥保存原圖與標籤，可重新讀取、修改、刪除與清空',async()=>{
  await clearWardrobe();
  const item={id:'sample',name:'衣物.png',blob:new Blob(['image'],{type:'image/png'}),category:'未分類',url:'blob:temporary'};
  await saveItems([item]);
  let records=await loadWardrobe();
  assert.equal(records.length,1);
  assert.equal(records[0].category,'未分類');
  assert.equal(await records[0].blob.text(),'image');
  assert.equal(records[0].url,undefined);
  await saveItems([{...records[0],category:'上衣',fit:'寬鬆'}]);
  records=await loadWardrobe();
  assert.equal(records[0].category,'上衣');
  assert.equal(records[0].fit,'寬鬆');
  await deleteItem('sample');
  assert.deepEqual(await loadWardrobe(),[]);
  await saveItems([item,{...item,id:'another'}]);
  await clearWardrobe();
  assert.deepEqual(await loadWardrobe(),[]);
});

test('原子欄位合併跨連線保留不同修改，只有明確確認才變更狀態',async()=>{
 await clearWardrobe();await saveItems([{id:'edit',category:'上衣',reviewed:false,notes:'',color:'#aaaaaa'}]);
 await Promise.all([patchItem('edit',{color:'#bbbbbb'}),patchItem('edit',{notes:'備註'})]);
 let [item]=await loadWardrobe();assert.equal(item.reviewed,false);assert.equal(item.color,'#bbbbbb');assert.equal(item.notes,'備註');assert.equal(item.revision,2);
 await patchItem('edit',{reviewed:true});await patchItem('edit',{fit:'寬鬆'});[item]=await loadWardrobe();assert.equal(item.reviewed,true);
 await patchItem('edit',{category:'下身'});[item]=await loadWardrobe();assert.equal(item.reviewed,false);
 await assert.rejects(patchItem('missing',{notes:'不能新增幽靈資料'}));
 await patchItem('edit',{category:'未分類'});await assert.rejects(patchItem('edit',{reviewed:true}));
});

test('儲存額度失敗不會部分修改，修復後可重試',async()=>{
 await clearWardrobe();await saveItems([{id:'quota',category:'上衣',reviewed:false,color:'#aaaaaa'}]);
 const original=IDBObjectStore.prototype.put;
 try{IDBObjectStore.prototype.put=function(){throw new DOMException('quota','QuotaExceededError');};await assert.rejects(patchItem('quota',{color:'#bbbbbb'}));}
 finally{IDBObjectStore.prototype.put=original;}
 const [old]=await loadWardrobe();assert.equal(old.color,'#aaaaaa');assert.equal(old.reviewed,false);
 await patchItem('quota',{color:'#bbbbbb'});assert.equal((await loadWardrobe())[0].color,'#bbbbbb');
});

test('快速勾選多個場合依資料庫最新清單合併',async()=>{
 await clearWardrobe();await saveItems([{id:'occasions',category:'上衣',reviewed:false,occasions:[]}]);
 await Promise.all([patchItem('occasions',{occasionToggle:{value:'日常出門',checked:true}}),patchItem('occasions',{occasionToggle:{value:'上班通勤',checked:true}})]);
 assert.deepEqual((await loadWardrobe())[0].occasions,['日常出門','上班通勤']);
});

test('移除與復原原子保存照片標籤，回收區可重讀且不覆寫同識別碼',async()=>{
 await clearWardrobe();const item={id:'recover',category:'上衣',reviewed:true,notes:'原備註',blob:new Blob(['photo'])};await saveItems([item]);
 await moveToTrash(['recover']);assert.deepEqual(await loadWardrobe(),[]);
 const deleted=(await loadTrash()).find(x=>x.id==='recover');assert.equal(deleted.notes,'原備註');assert.ok(deleted.deletedAt);assert.equal(await deleted.blob.text(),'photo');
 await saveItems([{...item,notes:'新衣櫥版本'}]);await assert.rejects(restoreTrash('recover'));assert.equal((await loadWardrobe())[0].notes,'新衣櫥版本');
 await deleteItem('recover');const restored=await restoreTrash('recover');assert.equal(restored.notes,'原備註');assert.equal(restored.deletedAt,undefined);assert.equal((await loadTrash()).some(x=>x.id==='recover'),false);
 await saveItems([{...item,id:'recover-two'}]);await moveToTrash();assert.equal((await loadWardrobe()).length,0);assert.equal((await loadTrash()).filter(x=>['recover','recover-two'].includes(x.id)).length,2);
});

test('同時匯入同識別碼只加入一次，不覆寫已存在衣物',async()=>{
 await clearWardrobe();const record={id:'import-race',category:'上衣',notes:'第一份'};
 const results=await Promise.all([mergeImportedItems([record]),mergeImportedItems([{...record,notes:'第二份'}])]);assert.equal(results[0].length+results[1].length,1);assert.equal((await loadWardrobe()).length,1);assert.equal((await loadWardrobe())[0].notes,'第一份');
});

test('批次套用是原子交易，改款式不確認分類且改分類會清除細項',async()=>{
 await clearWardrobe();await saveItems([{id:'batch-a',name:'上衣A',category:'上衣',subtype:'T恤',sleeveLength:'短袖',reviewed:false},{id:'batch-b',name:'上衣B',category:'上衣',reviewed:true}]);
 await patchItemsBatch([{id:'batch-a',revision:0},{id:'batch-b',revision:0}],{styleCategory:'中性'});let rows=await loadWardrobe();assert.equal(rows.find(x=>x.id==='batch-a').reviewed,false);assert.equal(rows.find(x=>x.id==='batch-b').reviewed,true);
 await patchItemsBatch(rows.map(x=>({id:x.id,revision:x.revision})),{category:'下身'});rows=await loadWardrobe();assert.ok(rows.every(x=>x.reviewed===false));assert.ok(rows.every(x=>x.sleeveLength==='未設定'));
});
test('批次遇到舊版本或已移除衣物時不部分寫入',async()=>{
 await clearWardrobe();await saveItems([{id:'race-a',name:'A',category:'上衣',revision:0},{id:'race-b',name:'B',category:'上衣',revision:0}]);await patchItem('race-b',{notes:'其他分頁修改'});
 await assert.rejects(patchItemsBatch([{id:'race-a',revision:0},{id:'race-b',revision:0}],{styleCategory:'中性'}),/已被修改/);assert.equal((await loadWardrobe()).find(x=>x.id==='race-a').styleCategory,undefined);
 await assert.rejects(patchItemsBatch([{id:'race-a',revision:0},{id:'deleted',revision:0}],{styleCategory:'中性'}));assert.equal((await loadWardrobe()).find(x=>x.id==='race-a').styleCategory,undefined);
});
test('重新命名不影響識別碼與確認狀態，空名稱不寫入',async()=>{
 await clearWardrobe();await saveItems([{id:'rename',name:'old.png',category:'上衣',reviewed:false}]);await patchItem('rename',{name:'  我的上衣  '});assert.equal((await loadWardrobe())[0].name,'我的上衣');assert.equal((await loadWardrobe())[0].reviewed,false);await assert.rejects(patchItem('rename',{name:' '}));assert.equal((await loadWardrobe())[0].name,'我的上衣');
});

test('批次儲存中途額度失敗會回復整批，不留下部分標籤',async()=>{
 await clearWardrobe();await saveItems([{id:'quota-a',name:'A',category:'上衣'},{id:'quota-b',name:'B',category:'上衣'}]);
 const original=IDBObjectStore.prototype.put;let writes=0;
 try{IDBObjectStore.prototype.put=function(...args){if(++writes===2)throw new DOMException('quota','QuotaExceededError');return original.apply(this,args);};await assert.rejects(patchItemsBatch([{id:'quota-a',revision:0},{id:'quota-b',revision:0}],{styleCategory:'中性'}));}
 finally{IDBObjectStore.prototype.put=original;}
 const rows=await loadWardrobe();assert.ok(rows.every(x=>x.styleCategory===undefined));assert.ok(rows.every(x=>x.revision===undefined));
});

test('縮圖快取合併最新資料，不改人工欄位、確認或編輯版本，已移除衣物不復活',async()=>{
 await clearWardrobe();await saveItems([{id:'cache',name:'上衣',category:'上衣',revision:3,reviewed:true,notes:'修改後',blob:new Blob(['original'])}]);
 const thumbnail=new Blob(['small'],{type:'image/webp'});assert.equal(await cacheThumbnail('cache',thumbnail),true);let [item]=await loadWardrobe();assert.equal(item.notes,'修改後');assert.equal(item.revision,3);assert.equal(item.reviewed,true);assert.equal(await item.blob.text(),'original');assert.equal(await item.thumbnail.text(),'small');assert.equal(await cacheThumbnail('cache',thumbnail),false);
 await deleteItem('cache');assert.equal(await cacheThumbnail('cache',thumbnail),false);assert.equal((await loadWardrobe()).length,0);
});

test('逐張加入的同步儲存錯誤會中止交易，後續重試仍可正常寫入',async()=>{
 await clearWardrobe();const original=IDBObjectStore.prototype.put;
 try{IDBObjectStore.prototype.put=function(){throw new DOMException('quota','QuotaExceededError');};await assert.rejects(saveItems([{id:'photo-retry',name:'a.png',blob:new Blob(['original'])}]));}
 finally{IDBObjectStore.prototype.put=original;}
 assert.equal((await loadWardrobe()).length,0);await saveItems([{id:'photo-retry',name:'a.png',blob:new Blob(['original'])}]);assert.equal((await loadWardrobe())[0].id,'photo-retry');
});

test('同欄位舊快照拒絕覆寫，不同欄位保留原子合併',async()=>{await clearWardrobe();await saveItems([{id:'conflict',name:'上衣',category:'上衣',notes:'',thickness:'未設定'}]);await patchItem('conflict',{notes:'第一頁'},{expected:{notes:''}});await assert.rejects(patchItem('conflict',{notes:'第二頁'},{expected:{notes:''}}),e=>e.code==='FIELD_CONFLICT'&&e.current.notes==='第一頁');await patchItem('conflict',{thickness:'輕薄'},{expected:{thickness:'未設定'}});const saved=(await loadWardrobe())[0];assert.equal(saved.notes,'第一頁');assert.equal(saved.thickness,'輕薄');});

test('分類確認遇到其他分頁變更時整批拒絕，不覆寫新資料',async()=>{
 await clearWardrobe();await saveItems([{id:'review-a',name:'A',category:'上衣',reviewed:false,notes:''},{id:'review-b',name:'B',category:'下身',reviewed:false,notes:''}]);const old=await loadWardrobe();await patchItem('review-a',{notes:'遠端新資料'});await assert.rejects(saveReviewedItems(old.map(x=>({...x,reviewed:true})),old),e=>e.code==='FIELD_CONFLICT');const current=await loadWardrobe();assert.equal(current.find(x=>x.id==='review-a').notes,'遠端新資料');assert.ok(current.every(x=>!x.reviewed));const saved=await saveReviewedItems(current.map(x=>({...x,reviewed:true})),current);assert.ok(saved.every(x=>x.reviewed));
});
