import test from 'node:test';
import assert from 'node:assert/strict';
import {PROFILE_DEFAULTS,readProfile,writeProfile,normalizeProfile,profileCaption,profileImpact} from './profileStore.js';
test('記住並還原個人設定，不包含當天情境',()=>{
 const values=new Map(),storage={getItem:key=>values.get(key),setItem:(key,value)=>values.set(key,value)};
 const profile={height:'170',thermal:'怕冷',wear:'偏寬鬆',shape:'拉長比例',environment:'室內冷氣'};
 assert.ok(writeProfile(storage,profile));assert.deepEqual(readProfile(storage),normalizeProfile(profile));assert.equal(readProfile(storage).environment,undefined);
 writeProfile(storage,PROFILE_DEFAULTS);assert.deepEqual(readProfile(storage),PROFILE_DEFAULTS);
});
test('損壞或無法存取的儲存不影響使用，欄位值驗證',()=>{
 assert.deepEqual(readProfile({getItem:()=>'{'}),PROFILE_DEFAULTS);
 assert.deepEqual(readProfile({getItem:()=>{throw Error();}}),PROFILE_DEFAULTS);
 assert.equal(writeProfile({setItem:()=>{throw Error();}},PROFILE_DEFAULTS),false);
 assert.deepEqual(normalizeProfile({height:999,wear:'錯誤',thermal:'錯誤',shape:'錯誤'}),PROFILE_DEFAULTS);
});
test('預設不顯示影響提示，摘要省略未填身高',()=>{
 assert.equal(profileImpact(PROFILE_DEFAULTS,'室內冷氣'),'');
 assert.equal(profileCaption(PROFILE_DEFAULTS),'依預設搭配');
 const profile={...PROFILE_DEFAULTS,thermal:'怕冷',wear:'偏寬鬆',shape:'拉長比例'};
 assert.equal(profileCaption(profile),'怕冷 · 偏寬鬆 · 拉長比例');
 assert.match(profileImpact(profile,'室內冷氣'),/優先寬鬆版型.*冷氣房加可穿脫外層/);
});
