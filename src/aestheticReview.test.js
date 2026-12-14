import test from 'node:test';
import assert from 'node:assert/strict';
import {criteria,completeRating,validatePackage,validateRatings} from './aestheticReview.js';
const bundle=()=>({schemaVersion:1,purpose:'yixu-aesthetic-comparison',id:'test',wardrobe:[{id:'t',name:'shirt',photo:''}],cases:Array.from({length:6},(_,i)=>({id:String(i+1),title:'case',data:{occasion:'日常出門',mood:'放鬆自在',weather:'晴朗',temperature:'25'},fixedIds:[],before:[0,1].map(()=>({items:[{id:'t',name:'shirt'}],warnings:[]})),after:[0,1].map(()=>({items:[{id:'t',name:'shirt'}],warnings:[]}))}))});
test('美感表：未填維持待評，明確無法判斷視為填齊而非通過',()=>{
 assert.equal(completeRating({}),false);const r={scores:{},preference:'unknown',causes:['無法判斷']};for(const v of ['before','after'])for(const i of [0,1])for(const k of criteria)r.scores[`${v}-${i}-${k}`]='unknown';assert.equal(completeRating(r),true);
});
test('對照包拒絕外部圖片、重複情境與可使介面崩潰的內容',()=>{
 assert.equal(validatePackage(bundle()).id,'test');const bad=bundle();bad.wardrobe[0].photo='https://example.com/photo.jpg';assert.throws(()=>validatePackage(bad));const malformed=bundle();malformed.cases[0].before[0].warnings=[{}];assert.throws(()=>validatePackage(malformed));const duplicate=bundle();duplicate.cases[0].id='2';assert.throws(()=>validatePackage(duplicate));
});
test('評分續交對齊包ID，部分評分可保留但拒絕異常值',()=>{
 const p={schemaVersion:1,purpose:'yixu-aesthetic-ratings',packageId:'test',reviewer:'A',ratings:{'1':{scores:{'before-0-配色':'4'},causes:[],notes:'',preference:''}}};assert.equal(validateRatings(p,bundle()),p);assert.throws(()=>validateRatings({...p,packageId:'other'},bundle()));p.ratings['1'].scores['before-0-配色']='6';assert.throws(()=>validateRatings(p,bundle()));
});
