import test from 'node:test';
import assert from 'node:assert/strict';
import {exportApplication,parseApplication,restoreApplicationSettings} from './applicationBackup.js';
import {exportWardrobe} from './wardrobeBackup.js';
import {PROFILE_DEFAULTS} from './profileStore.js';
import {HISTORY_KEY,packOutfit} from './outfitHistory.js';
import {buildRecommendation} from './recommendations.js';
const image='iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jr1kAAAAASUVORK5CYII=';
const item={id:'top',name:'上衣',category:'上衣',color:'#ffffff',blob:new Blob([Uint8Array.from(atob(image),c=>c.charCodeAt(0))],{type:'image/png'}),reviewed:true};
const data={...PROFILE_DEFAULTS,weather:'晴朗',temperature:'25',occasion:'日常出門',mood:'放鬆自在',environment:'一般情境'};
const makeHistory=()=>packOutfit({data,fixed:[],proposals:[0,1].map(v=>buildRecommendation(data,[],v,[item,{...item,id:'bottom',category:'下身'}]))},{weather:'晴朗',temperature:'25'});
function storage(){const values=new Map();return {getItem:k=>values.get(k)??null,setItem:(k,v)=>values.set(k,v),removeItem:k=>values.delete(k)};}
const profile={...PROFILE_DEFAULTS,height:'173',thermal:'怕冷'};
test('完整備份含照片、偏好與最近紀錄，可在另一儲存區選擇性還原',async()=>{
 const source=storage(),entry=makeHistory();source.setItem('yixu-personal-settings-v1',JSON.stringify(profile));source.setItem(HISTORY_KEY,JSON.stringify([entry]));
 const text=await exportApplication([item],source),parsed=parseApplication(text);assert.equal(JSON.parse(text).version,3);assert.equal(parsed.items[0].name,item.name);assert.deepEqual(await parsed.items[0].blob.arrayBuffer(),await item.blob.arrayBuffer());assert.equal(parsed.application.profile.height,'173');assert.equal(parsed.application.history[0].id,entry.id);
 const target=storage();let result=restoreApplicationSettings(parsed.application,{},target);assert.equal(result.profile.height,'');assert.equal(result.history.length,0);
 result=restoreApplicationSettings(parsed.application,{profile:true,history:true},target);assert.equal(result.profile.height,'173');assert.equal(result.history.length,1);
 assert.equal(parseApplication(await exportWardrobe([item])).application,null);
});
test('完整備份整包驗證拒絕壞設定、壞紀錄與不支援版本',async()=>{
 const text=await exportApplication([item],storage());for(const mutate of [b=>b.application.profile.height='bad',b=>b.application.history=[{}],b=>b.version=99]){const b=JSON.parse(text);mutate(b);assert.throws(()=>parseApplication(JSON.stringify(b)));}
});
test('選擇還原紀錄會去重合併並保留最近十次；偏好不勾選不變',()=>{
 const target=storage();target.setItem('yixu-personal-settings-v1',JSON.stringify(PROFILE_DEFAULTS));const history=Array.from({length:10},makeHistory);target.setItem(HISTORY_KEY,JSON.stringify(history));
 const application={profile,history:[history[0],makeHistory()]};const result=restoreApplicationSettings(application,{history:true},target);assert.equal(result.history.length,10);assert.equal(new Set(result.history.map(x=>x.id)).size,10);assert.equal(result.profile.height,'');
});
test('設定儲存失敗會回復已寫入的鍵值，不假裝完整成功',()=>{
 const target=storage(),initial=JSON.stringify(PROFILE_DEFAULTS);target.setItem('yixu-personal-settings-v1',initial);const set=target.setItem;let fail=true;target.setItem=(k,v)=>{if(k===HISTORY_KEY&&fail){fail=false;throw Error('quota');}set(k,v);};
 assert.throws(()=>restoreApplicationSettings({profile,history:[makeHistory()]},{profile:true,history:true},target),/原設定已保留/);assert.equal(target.getItem('yixu-personal-settings-v1'),initial);assert.equal(target.getItem(HISTORY_KEY),null);
});
