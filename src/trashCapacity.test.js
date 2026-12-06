import test from 'node:test';
import assert from 'node:assert/strict';
import 'fake-indexeddb/auto';
import {saveItems,loadWardrobe,moveToTrash,loadTrash,deleteTrash,restoreTrash} from './wardrobeStore.js';
test('回收區 99/100/101 容量與超額批次原子性，永久刪除後可再移入',async()=>{
 const rows=Array.from({length:102},(_,i)=>({id:'capacity-'+i,name:'衣物'+i,category:'上衣'}));
 await saveItems(rows);await moveToTrash(rows.slice(0,99).map(x=>x.id));assert.equal((await loadTrash()).length,99);
 await assert.rejects(moveToTrash(rows.slice(99,101).map(x=>x.id)),{code:'TRASH_FULL'});assert.equal((await loadWardrobe()).length,3);assert.equal((await loadTrash()).length,99);
 await moveToTrash([rows[99].id]);assert.equal((await loadTrash()).length,100);
 await assert.rejects(moveToTrash(),{code:'TRASH_FULL'});assert.equal((await loadWardrobe()).length,2);
 await deleteTrash(rows[0].id);await moveToTrash([rows[100].id]);assert.equal((await loadTrash()).length,100);
 await restoreTrash(rows[1].id);assert.equal((await loadTrash()).length,99);assert.equal((await loadWardrobe()).length,2);
});

test('回收區交易故障與跨連線競爭不會留下部分刪除',async()=>{
 const existing=await loadTrash();for(const item of existing)await deleteTrash(item.id);
 const active=await loadWardrobe();await moveToTrash(active.map(x=>x.id));for(const item of await loadTrash())await deleteTrash(item.id);
 const rows=Array.from({length:101},(_,i)=>({id:'race-'+i,name:'競爭'+i,category:'上衣'}));await saveItems(rows);await moveToTrash(rows.slice(0,99).map(x=>x.id));
 const results=await Promise.allSettled([moveToTrash([rows[99].id]),moveToTrash([rows[100].id])]);assert.equal(results.filter(x=>x.status==='fulfilled').length,1);assert.equal((await loadTrash()).length,100);assert.equal((await loadWardrobe()).length,1);
 await deleteTrash(rows[0].id);const original=IDBObjectStore.prototype.put;IDBObjectStore.prototype.put=function(){if(this.name==='trash')throw new DOMException('quota','QuotaExceededError');return original.apply(this,arguments);};
 try{await assert.rejects(moveToTrash());}finally{IDBObjectStore.prototype.put=original;}
 assert.equal((await loadWardrobe()).length,1);assert.equal((await loadTrash()).length,99);
});
