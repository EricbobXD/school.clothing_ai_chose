import test from 'node:test';
import assert from 'node:assert/strict';
import {searchPlaces} from './weather.js';
import {placeQueries} from './placeQueries.js';
test('台／臺、繁簡中文城市名有國別限定別名，日韓英保留原文',()=>{
 for(const name of ['台北','臺北','臺北市'])assert.deepEqual(placeQueries(name).at(-1),{name:'Taipei',countryCode:'TW'});
 assert.deepEqual(placeQueries('东京').at(-1),{name:'Tokyo',countryCode:'JP'});
 for(const name of ['東京','서울','München','Tokyo'])assert.equal(placeQueries(name)[0].name,name);
 assert.equal(placeQueries('  Ｔｏｋｙｏ  ')[0].name,'Tokyo');
});
test('原文查無結果才補查別名，找到結果就停止',async()=>{
 const original=globalThis.fetch,calls=[];
 try{globalThis.fetch=async url=>{const query=new URL(url).searchParams;calls.push(query.get('name'));return {ok:true,json:async()=>query.get('name')==='Taipei'?{results:[{id:1,name:'臺北',latitude:25,longitude:121}]}:{}};};
 assert.equal((await searchPlaces('台北'))[0].name,'臺北');assert.deepEqual(calls,['台北','Taipei']);
 calls.length=0;await searchPlaces('Taipei');assert.deepEqual(calls,['Taipei']);
 }finally{globalThis.fetch=original;}
});
test('取消查詢不繼續補查別名',async()=>{
 const original=globalThis.fetch,controller=new AbortController();let calls=0;
 try{globalThis.fetch=async()=>{calls++;controller.abort();return {ok:true,json:async()=>({})};};await assert.rejects(()=>searchPlaces('台北',controller.signal),{name:'AbortError'});assert.equal(calls,1);}finally{globalThis.fetch=original;}
});
