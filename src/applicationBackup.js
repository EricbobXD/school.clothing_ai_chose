import {exportWardrobe,parseWardrobeBackup,MAX_BACKUP_BYTES} from './wardrobeBackup.js';
import {normalizeProfile,readProfile} from './profileStore.js';
import {validHistoryEntry,HISTORY_KEY,HISTORY_LIMIT,readOutfitHistory} from './outfitHistory.js';
const PROFILE_KEY='yixu-personal-settings-v1';
function validProfile(value){return value&&typeof value==='object'&&!Array.isArray(value)&&Object.entries(normalizeProfile(value)).every(([k,v])=>value[k]===v);}
export async function exportApplication(items,storage=globalThis.localStorage){
 storage.getItem(PROFILE_KEY);storage.getItem(HISTORY_KEY);
 const backup=JSON.parse(await exportWardrobe(items));
 const profile=readProfile(storage),history=readOutfitHistory(storage);
 return JSON.stringify({...backup,version:3,application:{profile,history}});
}
export function parseApplication(text){
 if(new Blob([text]).size>MAX_BACKUP_BYTES)throw Error('備份檔最大 200 MB。');
 let value;try{value=JSON.parse(text);}catch{throw Error('無法讀取備份檔。');}
 if(value?.version!==3)return {items:parseWardrobeBackup(text),application:null};
 if(value.format!=='yixu-wardrobe'||!Array.isArray(value.items)||!validProfile(value.application?.profile)||!Array.isArray(value.application?.history)||value.application.history.length>HISTORY_LIMIT||!value.application.history.every(validHistoryEntry)||new Set(value.application.history.map(x=>x.id)).size!==value.application.history.length)throw Error('完整備份的個人設定或穿搭紀錄無效，未匯入任何資料。');
 const items=parseWardrobeBackup(JSON.stringify({...value,version:2}));
 return {items,application:{profile:normalizeProfile(value.application.profile),history:value.application.history.map(x=>({...x,version:2}))}};
}
export function restoreApplicationSettings(application,{profile=false,history=false}={},storage=globalThis.localStorage){
 const changes=[];
 if(profile){if(!validProfile(application?.profile))throw Error('個人設定無效');changes.push([PROFILE_KEY,JSON.stringify(normalizeProfile(application.profile))]);}
 if(history){if(!Array.isArray(application?.history)||!application.history.every(validHistoryEntry))throw Error('穿搭紀錄無效');const byId=new Map(readOutfitHistory(storage).map(x=>[x.id,x]));for(const entry of application.history){const old=byId.get(entry.id);if(!old||Date.parse(entry.updatedAt||entry.createdAt)>Date.parse(old.updatedAt||old.createdAt))byId.set(entry.id,entry);}changes.push([HISTORY_KEY,JSON.stringify([...byId.values()].sort((a,b)=>Date.parse(b.createdAt)-Date.parse(a.createdAt)).slice(0,HISTORY_LIMIT))]);}
 const before=changes.map(([key])=>[key,storage.getItem(key)]);
 try{for(const [key,value] of changes)storage.setItem(key,value);}
 catch(error){let rollbackFailed=false;for(const [key,value] of before){try{if(value===null)storage.removeItem(key);else storage.setItem(key,value);}catch{rollbackFailed=true;}}throw Error(rollbackFailed?'偏好或紀錄儲存失敗，回復也未完整成功，請檢查目前設定。':'偏好與紀錄未還原，原設定已保留；請確認瀏覽器儲存空間後重試。');}
 return {profile:readProfile(storage),history:readOutfitHistory(storage)};
}
