import 'fake-indexeddb/auto';
import test from 'node:test';
import assert from 'node:assert/strict';
import {saveItems,moveToTrash,restoreTrashBatch,deleteTrashBatch,loadTrash,loadWardrobe,deleteItem,deleteTrash} from './wardrobeStore.js';
const snap=rows=>rows.map(({id,deletedAt})=>({id,deletedAt}));
async function seed(prefix){const rows=['a','b'].map(x=>({id:prefix+x,name:x,category:'上衣',notes:'原標籤',reviewed:true,blob:new Blob(['photo'])}));await saveItems(rows);await moveToTrash(rows.map(x=>x.id));return (await loadTrash()).filter(x=>x.id.startsWith(prefix));}
test('批次還原保留照片標籤；衝突時整批不覆寫',async()=>{
 const rows=await seed('batch-restore-');await saveItems([{id:rows[1].id,notes:'其他分頁新版'}]);
 await assert.rejects(restoreTrashBatch(snap(rows)),/未復原任何/);
 assert.equal((await loadTrash()).length,2);assert.equal((await loadWardrobe())[0].notes,'其他分頁新版');
 await deleteItem(rows[1].id);await restoreTrashBatch(snap(rows));
 assert.equal((await loadTrash()).length,0);const restored=await loadWardrobe();assert.equal(restored.length,2);assert.ok(restored.every(x=>x.notes==='原標籤'&&x.reviewed&&x.revision===1));assert.equal(await restored[0].blob.text(),'photo');
});
test('批次遇到其他分頁移除或重新入桶，拒絕整批清除',async()=>{
 const rows=await seed('batch-stale-');await deleteTrash(rows[1].id);
 await assert.rejects(deleteTrashBatch(snap(rows)),/未處理任何/);assert.ok((await loadTrash()).some(x=>x.id===rows[0].id));
 await assert.rejects(deleteTrashBatch([{id:rows[0].id,deletedAt:'舊時間'}]),/未處理任何/);
 await deleteTrashBatch(snap([rows[0]]));assert.ok(!(await loadTrash()).some(x=>x.id===rows[0].id));
});
test('寫入或刪除中途失敗均回復整批，可重試成功',async()=>{
 const rows=await seed('batch-quota-'),selection=snap(rows),originalAdd=IDBObjectStore.prototype.add,originalDelete=IDBObjectStore.prototype.delete;let count=0;
 try{IDBObjectStore.prototype.add=function(...args){if(this.name==='items'&&++count===2)throw new DOMException('quota','QuotaExceededError');return originalAdd.apply(this,args);};await assert.rejects(restoreTrashBatch(selection));}finally{IDBObjectStore.prototype.add=originalAdd;}
 assert.equal((await loadTrash()).filter(x=>x.id.startsWith('batch-quota-')).length,2);assert.ok(!(await loadWardrobe()).some(x=>x.id.startsWith('batch-quota-')));
 count=0;try{IDBObjectStore.prototype.delete=function(...args){if(this.name==='trash'&&++count===2)throw new DOMException('quota','QuotaExceededError');return originalDelete.apply(this,args);};await assert.rejects(deleteTrashBatch(selection));}finally{IDBObjectStore.prototype.delete=originalDelete;}
 assert.equal((await loadTrash()).filter(x=>x.id.startsWith('batch-quota-')).length,2);await deleteTrashBatch(selection);assert.equal((await loadTrash()).filter(x=>x.id.startsWith('batch-quota-')).length,0);
});
