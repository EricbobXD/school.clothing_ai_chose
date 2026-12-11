import test from 'node:test';import assert from 'node:assert/strict';
import {assess,summarize} from '../public/body-camera/rules.mjs';
function fixture(){
 const p=Array.from({length:33},()=>({x:.5,screen_x:.5,y:.12,z:0,visibility:.99,presence:.99}));
 for(const [i,x,y] of [[11,.38,.23],[12,.62,.23],[13,.3,.37],[14,.7,.37],[15,.25,.52],[16,.75,.52],[23,.42,.49],[24,.58,.49],[25,.425,.69],[26,.575,.69],[27,.43,.88],[28,.57,.88],[29,.43,.9],[30,.57,.9],[31,.42,.92],[32,.58,.92]])Object.assign(p[i],{x,screen_x:x,y});
 return {p,s:{left:.2,right:.8,top:.07,bottom:.94,upper:.26,hip:.27}};
}
test('瀏覽器姿態對無人、多人、截斷、低可見度及寬鬆輪廓拒判',()=>{
 const {p,s}=fixture();assert.equal(assess([],s).code,'no_person');assert.equal(assess([p,p],s).code,'multiple_people');assert.equal(assess([p],{...s,bottom:.99}).code,'cropped');
 const hidden=structuredClone(p);hidden[28].visibility=.1;assert.equal(assess([hidden],s).code,'occluded');
 assert.equal(assess([p],s).code,'clothing');assert.equal(assess([p],{...s,hip:.45},{clothing:'close'}).code,'clothing_outline');
});
test('瀏覽器建議需六張穩定畫面，不以不足或變動輪廓給結論',()=>{
 const {p,s}=fixture(),sample=assess([p],s,{clothing:'close'});assert.equal(sample.status,'sample');assert.equal(summarize([sample]).code,'insufficient');
 const changed={...sample,metrics:{...sample.metrics,outlineRatio:1.5}};assert.equal(summarize([...Array(5).fill(sample),changed]).code,'unstable');
 const result=summarize(Array(6).fill(sample));assert.equal(result.title,'可見上下輪廓較接近');assert.match(result.basis,/非體脂/);
});
test('不完整或非有限資料不會繞過鏡頭判定',()=>{
 const {p,s}=fixture();assert.equal(assess(null,s).code,'invalid_pose');assert.equal(assess([null],s).code,'invalid_pose');const incomplete=structuredClone(p);incomplete[7]=null;assert.equal(assess([incomplete],s).code,'invalid_pose');
 assert.equal(assess([p],s,{clothing:'close',brightness:NaN}).code,'image_quality');assert.equal(assess([p],s,{clothing:'close',sharpness:Infinity}).code,'image_quality');
 assert.equal(assess([p],{...s,left:.8,right:.2},{clothing:'close'}).code,'silhouette_missing');
 const off=structuredClone(p);off[0].screen_x=-.1;assert.equal(assess([off],s,{clothing:'close'}).code,'cropped');
 assert.equal(summarize(Array(6).fill({status:'sample'})).code,'insufficient');
});
