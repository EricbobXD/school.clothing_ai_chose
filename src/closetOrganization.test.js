import test from 'node:test';
import assert from 'node:assert/strict';
import {searchGarments,garmentCompleteness,matchesOrganizationFilter,organizationPatch,renamePatch} from './closetOrganization.js';
const top={id:'t',name:'白色 T恤',category:'上衣',styleCategory:'中性',subtype:'T恤',fit:'寬鬆',thickness:'輕薄',sleeveLength:'短袖',topLength:'一般長度',hood:'無帽',color:'#ffffff',notes:'容易皺',reviewed:true,occasions:['日常出門']};
test('搜尋同時比對名稱標籤場合備註色碼並交集分類與缺漏篩選',()=>{
 const items=[top,{id:'b',name:'長褲',category:'下身',color:'#333333',reviewed:false}];
 for(const query of ['白色','Ｔ恤','中性 短袖','容易皺','#FFFFFF','日常出門'])assert.deepEqual(searchGarments(items,{query}).map(x=>x.id),['t']);
 assert.equal(searchGarments(items,{query:'白色',category:'下身'}).length,0);assert.equal(searchGarments(items,{filter:'pending'})[0].id,'b');assert.equal(searchGarments(items,{query:'白色',filter:'style'}).length,0);assert.equal(searchGarments(items,{query:'不存在'}).length,0);
});
test('完成度依品類計算，不把鞋子厚薄算缺漏，填齊不改確認狀態',()=>{
 const filled=garmentCompleteness({...top,reviewed:false});assert.equal(filled.missing.length,0);assert.equal(filled.filled,filled.total);
 const shoes={category:'鞋子',styleCategory:'中性',subtype:'運動鞋'};assert.equal(garmentCompleteness(shoes).missing.length,0);assert.equal(matchesOrganizationFilter(shoes,'thickness'),false);assert.equal(matchesOrganizationFilter(shoes,'length'),false);
 assert.ok(garmentCompleteness({category:'下身'}).missing.includes('腰位'));
});
test('改分類清除不相容細項並退回待確認，其他批次修改不冒充確認',()=>{
 const p=organizationPatch(top,{category:'下身',styleCategory:'女款'});assert.equal(p.category,'下身');assert.equal(p.reviewed,false);assert.equal(p.subtype,'未設定');assert.equal(p.sleeveLength,'未設定');assert.equal(p.styleCategory,'女款');
 assert.equal(organizationPatch(top,{styleCategory:'男款'}).reviewed,undefined);assert.deepEqual(organizationPatch(top,{category:'上衣'}),{});
 assert.throws(()=>organizationPatch({name:'鞋',category:'鞋子'},{fit:'寬鬆'}));assert.throws(()=>organizationPatch(top,{reviewed:true}));
});
test('場合新增保留原值，取代與清空需明確模式',()=>{
 assert.deepEqual(organizationPatch(top,{occasionMode:'append',occasions:['上班通勤']}).occasions,['日常出門','上班通勤']);
 assert.deepEqual(organizationPatch(top,{occasionMode:'replace',occasions:['上班通勤']}).occasions,['上班通勤']);assert.deepEqual(organizationPatch(top,{occasionMode:'clear',occasions:[]}).occasions,[]);
 assert.throws(()=>organizationPatch(top,{occasionMode:'append',occasions:[]}));assert.throws(()=>organizationPatch(top,{occasionMode:'replace',occasions:['錯誤']}));
});
test('名稱去除首尾空白，拒絕空白與過長內容',()=>{assert.deepEqual(renamePatch('  我的上衣  '),{name:'我的上衣'});for(const v of ['', '   ', '衣'.repeat(121),null])assert.throws(()=>renamePatch(v));});
