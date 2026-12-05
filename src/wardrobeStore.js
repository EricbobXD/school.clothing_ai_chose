import {organizationPatch,renamePatch} from './closetOrganization.js';
import {occasionsOf,occasions} from './garmentSchema.js';
const DB_NAME = 'yixu-wardrobe';
function openDatabase() {
  return new Promise((resolve,reject) => {
    let blocked=false;
    const request = indexedDB.open(DB_NAME,2);
    request.onupgradeneeded = () => {for(const name of ['items','trash'])if(!request.result.objectStoreNames.contains(name))request.result.createObjectStore(name,{keyPath:'id'});};
    request.onsuccess = () => {if(blocked){request.result.close();return;}request.result.onversionchange=()=>request.result.close();resolve(request.result);};
    request.onerror = () => reject(request.error);
    request.onblocked = () => {blocked=true;reject(new Error('請關閉其他衣序分頁後再試。'));};
  });
}
async function transaction(mode,operation) {
  const db = await openDatabase();
  return new Promise((resolve,reject) => {
    const tx = db.transaction('items',mode);let request,error;
    tx.oncomplete = () => { db.close(); resolve(request?.result); };
    tx.onabort = tx.onerror = () => { db.close(); reject(error||tx.error || new Error('衣櫥儲存失敗')); };
    try{request=operation(tx.objectStore('items'));}catch(cause){error=cause;tx.abort();}
  });
}
export const loadWardrobe = () => transaction('readonly',store=>store.getAll());
export const saveItems = items => transaction('readwrite',store=>{ for(const {url,thumbnailUrl,...item} of items) store.put(item); });
export const deleteItem = id => transaction('readwrite',store=>store.delete(id));
export const clearWardrobe = () => transaction('readwrite',store=>store.clear());

// Read and merge inside one transaction, including across browser tabs.
export async function patchItem(id,patch,{expected}={}){
  const db=await openDatabase();
  return new Promise((resolve,reject)=>{
    const tx=db.transaction('items','readwrite'),store=tx.objectStore('items');
    let next,error;
    const request=store.get(id);
    request.onsuccess=()=>{
      const current=request.result;
      if(!current){error=new Error('衣物已在其他分頁移除。');tx.abort();return;}
      if(expected){const changed=Object.keys(expected).filter(key=>JSON.stringify(current[key])!==JSON.stringify(expected[key]));if(changed.length){error=Error('其他分頁已修改相同欄位，這次修改尚未保存。');error.code='FIELD_CONFLICT';error.fields=changed;error.current=current;tx.abort();return;}}
      if(patch.reviewed===true&&(patch.category??current.category)==='未分類'){error=new Error('請先選擇分類。');tx.abort();return;}
      const {url,thumbnailUrl,blob,id:ignored,occasionToggle,...fields}=patch;
      if('name' in fields){try{fields.name=renamePatch(fields.name).name;}catch(cause){error=cause;tx.abort();return;}}
      if(occasionToggle){
        if(!occasions.includes(occasionToggle.value)||typeof occasionToggle.checked!=='boolean'){error=new Error('適用場合無效');tx.abort();return;}
        const values=occasionsOf(current);fields.occasions=occasionToggle.checked?[...new Set([...values,occasionToggle.value])]:values.filter(x=>x!==occasionToggle.value);fields.occasion='不限';
      }
      next={...current,...fields,reviewed:patch.reviewed===true?true:patch.category&&patch.category!==current.category?false:Boolean(current.reviewed),revision:(current.revision||0)+1,updatedAt:new Date().toISOString()};
      try{store.put(next);}catch(cause){error=cause;tx.abort();}
    };
    tx.oncomplete=()=>{db.close();resolve(next);};
    tx.onabort=tx.onerror=()=>{db.close();reject(error||tx.error||new Error('衣物未儲存'));};
  });
}

export async function loadTrash(){const db=await openDatabase();return new Promise((resolve,reject)=>{const tx=db.transaction('trash','readonly'),r=tx.objectStore('trash').getAll();tx.oncomplete=()=>{db.close();resolve(r.result);};tx.onabort=tx.onerror=()=>{db.close();reject(tx.error);};});}
export async function moveToTrash(ids){
 const db=await openDatabase();return new Promise((resolve,reject)=>{
  const tx=db.transaction(['items','trash'],'readwrite'),items=tx.objectStore('items'),trash=tx.objectStore('trash');let moved=[];
  const r=items.getAll();r.onsuccess=()=>{for(const item of r.result){if(ids&&!ids.includes(item.id))continue;const record={...item,deletedAt:new Date().toISOString()};trash.put(record);items.delete(item.id);moved.push(record);}};
  tx.oncomplete=()=>{db.close();resolve(moved);};tx.onabort=tx.onerror=()=>{db.close();reject(tx.error||Error('移至回收區失敗'));};
 });
}
export async function restoreTrash(id){
 const db=await openDatabase();return new Promise((resolve,reject)=>{
  const tx=db.transaction(['items','trash'],'readwrite'),items=tx.objectStore('items'),trash=tx.objectStore('trash');let restored,error;
  const r=trash.get(id);r.onsuccess=()=>{if(!r.result){error=Error('這件衣物已在其他分頁復原。');tx.abort();return;}const record=r.result,existing=items.get(id);existing.onsuccess=()=>{if(existing.result){error=Error('衣櫥已有相同識別碼，未覆寫現有衣物。');tx.abort();return;}const {deletedAt,...item}=record;restored={...item,revision:(item.revision||0)+1,updatedAt:new Date().toISOString()};items.add(restored);trash.delete(id);};};
  tx.oncomplete=()=>{db.close();resolve(restored);};tx.onabort=tx.onerror=()=>{db.close();reject(error||tx.error||Error('復原失敗'));};
 });
}

export async function mergeImportedItems(records){
 const db=await openDatabase();return new Promise((resolve,reject)=>{
  const tx=db.transaction('items','readwrite'),store=tx.objectStore('items'),added=[];
  for(const record of records){const r=store.get(record.id);r.onsuccess=()=>{if(!r.result){const {url,thumbnailUrl,...item}=record;store.add(item);added.push(item);}};}
  tx.oncomplete=()=>{db.close();resolve(added);};tx.onabort=tx.onerror=()=>{db.close();reject(tx.error||Error('匯入失敗'));};
 });
}

export async function patchItemsBatch(expected,draft){
 if(!Array.isArray(expected)||!expected.length||new Set(expected.map(x=>x.id)).size!==expected.length)throw Error('請選擇衣物，且不要重複選取。');
 const db=await openDatabase();return new Promise((resolve,reject)=>{
  const tx=db.transaction('items','readwrite'),store=tx.objectStore('items'),updated=[];let error;
  for(const snapshot of expected){const r=store.get(snapshot.id);r.onsuccess=()=>{try{const current=r.result;if(!current||(current.revision||0)!==snapshot.revision)throw Error('部分衣物已被修改或移除，這次未套用。請關閉預覽後重新選擇。');const patch=organizationPatch(current,draft);if(!Object.keys(patch).length)throw Error('請至少選擇一個修改欄位。');const next={...current,...patch,revision:(current.revision||0)+1,updatedAt:new Date().toISOString()};store.put(next);updated.push(next);}catch(cause){error=cause;tx.abort();}};}
  tx.oncomplete=()=>{db.close();resolve(updated);};tx.onabort=tx.onerror=()=>{db.close();reject(error||tx.error||Error('批次修改失敗，這次未套用。'));};
 });
}

// Thumbnail caching is derived data: merge against the latest item without changing edit revisions.
export async function cacheThumbnail(id,thumbnail){
 const db=await openDatabase();return new Promise((resolve,reject)=>{const tx=db.transaction('items','readwrite'),store=tx.objectStore('items');let cached=false;const r=store.get(id);r.onsuccess=()=>{if(r.result&&!r.result.thumbnail){try{store.put({...r.result,thumbnail});cached=true;}catch{tx.abort();}}};tx.oncomplete=()=>{db.close();resolve(cached);};tx.onabort=tx.onerror=()=>{db.close();reject(tx.error);};});
}

// Review is an all-or-nothing write against the versions displayed in the review dialog.
export async function saveReviewedItems(records,expected){
 if(!records.length||new Set(records.map(x=>x.id)).size!==records.length)throw Error('請選擇不重複的衣物。');
 const snapshots=new Map(expected.map(x=>[x.id,x.revision||0])),db=await openDatabase();
 return new Promise((resolve,reject)=>{const tx=db.transaction('items','readwrite'),store=tx.objectStore('items'),saved=[];let error;
 for(const record of records){const request=store.get(record.id);request.onsuccess=()=>{try{const current=request.result;if(!current||!snapshots.has(record.id)||(current.revision||0)!==snapshots.get(record.id)){error=Error('衣物已在其他分頁修改，請關閉確認畫面後重新檢查。');error.code='FIELD_CONFLICT';tx.abort();return;}
 const {url,thumbnailUrl,blob,thumbnail,...fields}=record;const next={...current,...fields,revision:(current.revision||0)+1,updatedAt:new Date().toISOString()};store.put(next);saved.push(next);
 }catch(cause){error=cause;tx.abort();}};}
 tx.oncomplete=()=>{db.close();resolve(saved);};tx.onabort=tx.onerror=()=>{db.close();reject(error||tx.error||Error('分類確認未儲存'));};});
}
