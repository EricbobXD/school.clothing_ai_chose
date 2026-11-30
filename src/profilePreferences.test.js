import test from 'node:test';
import assert from 'node:assert/strict';
import {heightGuidance,preferenceSummary,preferenceStatus,matchesPreference} from './profilePreferences.js';
import {buildRecommendation} from './recommendations.js';
test('個人設定立即顯示符合標籤數及指定單品優先順序',()=>{
 const pants={id:'p',name:'高腰褲',category:'下身',fit:'高腰',color:'#ffffff'};
 assert.ok(!matchesPreference({...pants,category:'上衣'},'拉長比例'));
 assert.match(preferenceSummary('拉長比例',[pants]),/目前符合 1 件/);
 assert.match(preferenceSummary('拉長比例',[]),/目前符合 0 件/);
 assert.equal(preferenceStatus('拉長比例',[]),'已記錄偏好，待補充衣物標籤');
 assert.match(preferenceSummary('平衡肩線',[pants],[pants]),/保留你的指定/);
});
test('所有有效身高區間提供結果提醒，無效值不套用',()=>{
 for(const height of ['150','170','185'])assert.match(heightGuidance(height),new RegExp(height+' cm'));
 assert.match(heightGuidance(''),/填寫身高後/);assert.match(heightGuidance('900'),/請填寫/);
});
test('偏好會改變自動選衣；有符合標籤卻未選用時據實說明',()=>{
 const data={temperature:25,weather:'晴朗',occasion:'日常出門',mood:'放鬆自在',shape:'拉長比例',height:'170'};
 const pants=[{id:'a',name:'自然褲',category:'下身',fit:'自然',color:'#ffffff'},{id:'b',name:'高腰褲',category:'下身',fit:'高腰',color:'#ffffff'}];
 assert.equal(buildRecommendation(data,[],0,pants).items[0].id,'b');
 assert.match(buildRecommendation(data,[],1,pants).fit,/衣櫥有符合/);
 assert.match(buildRecommendation(data,[pants[0]],0,pants).fit,/保留你指定/);
 assert.match(buildRecommendation(data,[],0,pants).fit,/170 cm/);
});
