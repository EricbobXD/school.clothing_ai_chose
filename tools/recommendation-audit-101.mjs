import fs from 'node:fs';import assert from 'node:assert/strict';
import {parseWardrobeBackup,exportWardrobe} from '../src/wardrobeBackup.js';
import {normalizeGarment,canCombine} from '../src/garmentSchema.js';
import {buildRecommendation,replaceRecommendationItem} from '../src/recommendations.js';
import {outfitEligibility} from '../src/outfitEligibility.js';
const path='.tmp/wardrobe-101-review/after.json',wardrobe=parseWardrobeBackup(fs.readFileSync(path,'utf8')).map(normalizeGarment);
assert.equal(wardrobe.length,101);assert.equal(wardrobe.filter(r=>r.category==='鞋子').length,38);assert.ok(wardrobe.every(r=>r.category!=='未分類'));
const contexts=[['炎熱',32,'晴朗','一般情境'],['溫暖',25,'晴朗','一般情境'],['寒冷',10,'寒冷','戶外活動'],['下雨',22,'下雨','一般情境'],['冷氣',27,'晴朗','室內冷氣'],['戶外',22,'陰天','戶外活動']];
const rows=[];let replacements=0,fixedChecks=0;
for(const [label,temperature,weather,environment] of contexts)for(const thermal of ['怕冷','一般','怕熱'])for(const wear of ['偏合身','不限','偏寬鬆'])for(const shape of ['自然','平衡肩線','凸顯腰線','拉長比例'])for(const occasion of ['日常出門','上班通勤','朋友聚會','約會時光','戶外走走'])for(const variant of [0,1]){
 const data={temperature,weather,environment,thermal,wear,shape,occasion,mood:'放鬆自在',height:'170'};
 assert.ok(outfitEligibility(wardrobe,data,[]).canGenerate);const result=buildRecommendation(data,[],variant,wardrobe);
 assert.ok(canCombine(result.items));assert.equal(result.missing.length,0);assert.equal(new Set(result.items.map(r=>r.id)).size,result.items.length);
 for(const c of ['上衣','下身','鞋子'])assert.ok(result.items.some(r=>r.category===c));
 if(weather==='下雨'||temperature<18||environment==='室內冷氣')assert.ok(result.items.some(r=>r.category==='外套'));
 if(temperature<18)assert.ok(!result.items.some(r=>['上衣','外套'].includes(r.category)&&r.thickness==='輕薄'));
 const shoe=result.items.find(r=>r.category==='鞋子'),fixed=buildRecommendation(data,[shoe],variant,wardrobe);assert.ok(fixed.items.some(r=>r.id===shoe.id));fixedChecks++;
 const target=fixed.items.find(r=>r.category==='上衣');const candidate=wardrobe.find(r=>r.category===target.category&&!fixed.items.some(other=>other.id===r.id)&&canCombine(fixed.items.map(other=>other.id===target.id?r:other)));
 if(candidate){const changed=replaceRecommendationItem(data,fixed.items,target.id,candidate.id,wardrobe,[shoe.id]);assert.equal(changed.items.length,fixed.items.length);assert.ok(changed.items.some(r=>r.id===shoe.id));assert.equal(changed.items.filter(r=>!fixed.items.some(other=>other.id===r.id)).length,1);assert.ok(changed.items.filter(r=>r.id!==candidate.id).every(r=>fixed.items.some(other=>other.id===r.id)));replacements++;}
 rows.push({context:label,thermal,wear,shape,occasion,variant,shoe:shoe.name,shoeSubtype:shoe.subtype});
}
const restored=parseWardrobeBackup(await exportWardrobe(wardrobe));assert.equal(restored.length,101);for(let i=0;i<101;i++)assert.deepEqual(await restored[i].blob.arrayBuffer(),await wardrobe[i].blob.arrayBuffer());
const report={wardrobeCount:101,scenarios:rows.length,fixedChecks,replacements,backupRoundTrip:true,originalDataChanged:false,contexts:contexts.map(r=>r[0]),results:rows};fs.writeFileSync('.tmp/wardrobe-101-review/recommendation-audit.json',JSON.stringify(report,null,2));console.log(JSON.stringify({...report,results:undefined}));
