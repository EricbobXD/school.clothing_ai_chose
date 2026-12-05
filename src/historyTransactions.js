import {HISTORY_KEY,readOutfitHistory,validHistoryEntry,HISTORY_LIMIT} from './outfitHistory.js';
// All read-modify-write operations share one origin-wide lock. Storage remains
// one atomic localStorage value, preserving old backups and storage events.
function databaseLock(operation){return new Promise((resolve,reject)=>{
 let blocked=false;const open=indexedDB.open('yixu-coordination',1);
 open.onupgradeneeded=()=>{if(!open.result.objectStoreNames.contains('locks'))open.result.createObjectStore('locks');};
 open.onerror=()=>reject(open.error);open.onblocked=()=>{blocked=true;reject(Error('請關閉舊版分頁後重試保存。'));};
 open.onsuccess=()=>{const db=open.result;if(blocked){db.close();return;}db.onversionchange=()=>db.close();
 const tx=db.transaction('locks','readwrite');let result,error;
 tx.objectStore('locks').get('history').onsuccess=()=>{try{result=operation();}catch(cause){error=cause;tx.abort();}};
 tx.oncomplete=()=>{db.close();resolve(result);};tx.onabort=tx.onerror=()=>{db.close();reject(error||tx.error);};};
});}

export function mutateHistory(operation,{storage=globalThis.localStorage}={}){
 const apply=()=>{if(!operation||!['insert','merge','replace'].includes(operation.kind))throw Error('不支援的紀錄操作。');const latest=readOutfitHistory(storage);let next;
 if(operation.kind==='replace'){const old=latest.find(x=>x.id===operation.entry.id);if(!old||(old.revision||0)!==operation.expectedRevision||(old.updatedAt||old.createdAt)!==operation.expectedUpdatedAt){const error=Error('這次穿搭已在其他分頁更新，請載入最新紀錄後再更換。');error.code='HISTORY_CONFLICT';throw error;}if(!validHistoryEntry(operation.entry))throw Error('穿搭紀錄格式不完整。');next=latest.map(x=>x.id===old.id?operation.entry:x);}
 else{const entries=operation.kind==='insert'?[operation.entry]:operation.entries;if(!Array.isArray(entries)||!entries.every(validHistoryEntry))throw Error('穿搭紀錄格式不完整。');const merged=new Map(latest.map(x=>[x.id,x]));for(const entry of entries){const old=merged.get(entry.id);if(!old||(entry.revision||0)>(old.revision||0)||(entry.revision||0)===(old.revision||0)&&Date.parse(entry.updatedAt||entry.createdAt)>Date.parse(old.updatedAt||old.createdAt))merged.set(entry.id,entry);}next=[...merged.values()].sort((a,b)=>Date.parse(b.createdAt)-Date.parse(a.createdAt)||a.id.localeCompare(b.id));}
 next=next.slice(0,HISTORY_LIMIT);storage.setItem(HISTORY_KEY,JSON.stringify(next));return next;};
 // One coordination mechanism for every new tab; never mix Web Locks and a different fallback lock.
 return databaseLock(apply);
}
