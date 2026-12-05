import test from 'node:test';
import assert from 'node:assert/strict';
import {matchesStyleRange,recommendationLimitations} from './stylePreferences.js';
import {normalizeGarment} from './garmentSchema.js';
import {buildRecommendation,replaceRecommendationItem} from './recommendations.js';
import {outfitEligibility} from './outfitEligibility.js';
import {normalizeProfile,PROFILE_DEFAULTS} from './profileStore.js';
const base={temperature:'25',weather:'晴朗',occasion:'日常出門',mood:'放鬆自在',shape:'自然',styleRange:'偏男款'};
const item=(id,category,styleCategory)=>({id,name:id,category,styleCategory,color:'#cccccc',thickness:'適中',fit:'自然',reviewed:true});
test('款式由標籤判斷，中性相容，未設定不能假裝符合限制',()=>{
 assert.equal(matchesStyleRange(item('a','上衣','男款'),'偏男款'),true);
 assert.equal(matchesStyleRange(item('a','上衣','中性'),'偏男款'),true);
 assert.equal(matchesStyleRange(item('a','上衣','女款'),'偏男款'),false);
 assert.equal(matchesStyleRange({},'偏女款'),false);assert.equal(matchesStyleRange({},'不限'),true);
 assert.equal(matchesStyleRange(item('a','上衣','男款'),'中性'),false);
 assert.equal(normalizeGarment({category:'上衣'}).styleCategory,'未設定');
 assert.equal(normalizeProfile({styleRange:'偏女款'}).styleRange,'偏女款');assert.equal(PROFILE_DEFAULTS.styleRange,'不限');
});
test('選衣、資格、指定與單件替換皆遵守穿著範圍',()=>{
 const wardrobe=[item('male','上衣','男款'),item('female','上衣','女款'),item('neutral','下身','中性'),item('unknown','下身','未設定')];
 const p=buildRecommendation(base,[],0,wardrobe);assert.deepEqual(p.items.map(x=>x.id),['male','neutral']);
 assert.equal(outfitEligibility(wardrobe,base,[]).canGenerate,true);
 assert.deepEqual(outfitEligibility(wardrobe.filter(x=>x.id!=='neutral'),base,[]).missing,['下身']);
 assert.equal(outfitEligibility(wardrobe,base,['female']).anchorInvalid,true);
 assert.throws(()=>buildRecommendation(base,[wardrobe[1]],0,wardrobe),/穿著範圍/);
 assert.throws(()=>replaceRecommendationItem(base,p.items,'male','female',wardrobe),/穿著範圍/);
});
test('結果揭示模型限制與缺少標籤；不宣稱能辨識男、女款',()=>{
 const notes=recommendationLimitations([{category:'上衣',reviewed:false}],[] ,{styleRange:'不限'}).join(' ');
 assert.match(notes,/模型辨識誤差.*衣櫥選擇有限.*定位未設定/);assert.match(notes,/尚未人工確認/);assert.match(notes,/未標記男款/);assert.match(notes,/厚薄未設定/);
});
