import test from 'node:test';
import assert from 'node:assert/strict';
import {packOutfit,readOutfitHistory,restoreOutfit,historyApplication,validHistoryEntry} from './outfitHistory.js';
import {buildRecommendation} from './recommendations.js';
const data={temperature:'25',weather:'晴朗',occasion:'日常出門',mood:'放鬆自在',environment:'一般情境',height:'170',thermal:'怕冷',wear:'不限',shape:'自然',styleRange:'不限'};
const wardrobe=[{id:'t',name:'上衣',category:'上衣',color:'#aaaaaa',url:'blob:old',blob:{}},{id:'b',name:'下身',category:'下身',color:'#bbbbbb',url:'blob:bottom'}];
const result=()=>({data,fixed:[],proposals:[0,1].map(v=>buildRecommendation(data,[],v,wardrobe))});
const entry=()=>packOutfit(result(),{weather:'晴朗',temperature:'25',location:'台北',time:'2026-12-05T12:00'});
test('版本化紀錄保存兩套結果及參數，去除 Blob 與暫存網址',()=>{
 const e=entry();assert.equal(e.version,2);assert.equal(e.result.proposals[0].items[0].url,undefined);assert.equal(e.result.proposals[0].items[0].blob,undefined);
 const list=readOutfitHistory({getItem:()=>JSON.stringify(Array(12).fill(e))});assert.equal(list.length,10);assert.deepEqual(list[0].result.data,data);
 const hydrated=restoreOutfit(e,wardrobe.map(i=>({...i,url:'blob:new'})));assert.equal(hydrated.proposals[0].items[0].url,'blob:new');
});
test('完整驗證阻擋結構、版本、欄位與設定損壞，略過壞紀錄',()=>{
 for(const mutate of [e=>e.version=99,e=>delete e.result.proposals[0].items,e=>e.result.proposals[0].pieces=null,e=>e.result.proposals[0].palette=['bad'],e=>e.result.data.height='bad',e=>e.context.temperature='0',e=>e.createdAt='bad',e=>e.result.proposals[0].items[0].category='bad']){
 const e=entry();mutate(e);assert.equal(validHistoryEntry(e),false);assert.deepEqual(readOutfitHistory({getItem:()=>JSON.stringify([e])}),[]);assert.equal(restoreOutfit(e,[]),null);
 }
 assert.deepEqual(readOutfitHistory({getItem:()=>'{'}),[]);assert.deepEqual(readOutfitHistory({getItem:()=>{throw Error();}}),[]);
 const old=entry();delete old.version;assert.equal(readOutfitHistory({getItem:()=>JSON.stringify([old])})[0].version,2);
});
test('歷史缺件保留其他衣物，標籤修改不改寫歷史快照',()=>{
 const e=entry(),loaded=restoreOutfit(e,[{...wardrobe[0],name:'新名稱',color:'#ffffff'}]);
 assert.equal(loaded.proposals[0].items[0].name,'上衣');assert.equal(loaded.proposals[0].items[0].changed,true);assert.equal(loaded.proposals[0].items[1].unavailable,true);
});
test('替換更新原紀錄識別碼與參數，不新增一筆；套用時天氣失效且偏好獨立',()=>{
 const e=entry(),updated=packOutfit(result(),e.context,e);assert.equal(updated.id,e.id);assert.equal(updated.createdAt,e.createdAt);assert.deepEqual(updated.result.data,e.result.data);
 const applied=historyApplication(updated);assert.equal(applied.context.temperature,'');assert.equal(applied.profile.thermal,'怕冷');applied.profile.thermal='一般';assert.equal(updated.result.data.thermal,'怕冷');
});

test('手動採用條件連同原文保存，回看套用保留選擇並拒絕非法值',()=>{
 const d={...data,customActivity:'聚餐，暗黑',customStyle:'',briefOccasion:'上學',briefTheme:'復古'};
 const e=packOutfit({data:d,fixed:[],proposals:[0,1].map(v=>buildRecommendation(d,[],v,wardrobe))},{weather:d.weather,temperature:d.temperature});
 const next=historyApplication(e);assert.equal(next.briefOccasion,'上學');assert.equal(next.briefTheme,'復古');assert.equal(next.customActivity,d.customActivity);
 assert.match(e.result.proposals[0].context,/復古/);assert.equal(validHistoryEntry(e),true);
 for(const key of ['briefOccasion','briefTheme']){const bad=structuredClone(e);bad.result.data[key]='不存在';assert.equal(validHistoryEntry(bad),false);}
 const old=entry();assert.equal(historyApplication(old).briefTheme,'');
});
