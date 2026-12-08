import test from 'node:test';
import assert from 'node:assert/strict';
import {evaluateDecisions,validateBlindItems,compareReports} from '../tools/blind-metrics.js';
const row=(expected='Top',accepted=true)=>({id:'a',sha256:'a'.repeat(64),sourceGroup:'source-a',expected,accepted,scores:[.02,.02,.02,.92,.02]});
const item=(id,split='holdout')=>({id,sha256:id.repeat(64),source:'new source',sourceGroup:id,expected:'Top',targetCount:1,reviewed:true,conditions:['flat'],split});
test('OOD false acceptance reduces precision and accepted accuracy',()=>{const m=evaluateDecisions([row(),{...row('NonGarment'),id:'b'}]);assert.equal(m.acceptedAccuracy,.5);assert.equal(m.perClass.find(x=>x.label==='Top').precision,.5);assert.equal(m.ood[0].falseAcceptanceRate,1);assert.equal(m.confusion.NonGarment.Top,1);});
test('rejection improves accepted accuracy while lowering coverage and recall',()=>{const m=evaluateDecisions([row(),{...row('Top',false),id:'b'},{...row('MultiGarment',false),id:'c'}]);assert.equal(m.acceptedAccuracy,1);assert.equal(m.coverage,1/3);assert.equal(m.perClass.find(x=>x.label==='Top').recall,.5);assert.equal(m.ood[1].rejectionRate,1);});
test('empty denominators remain unknown',()=>{const m=evaluateDecisions([]);assert.equal(m.acceptedAccuracy,null);assert.equal(m.coverage,null);assert.equal(m.missingClasses.length,5);});
test('invalid predictions and thresholds fail closed',()=>{assert.throws(()=>evaluateDecisions([{...row(),scores:[1]}]));assert.throws(()=>evaluateDecisions([row()],{minScore:2,minMargin:0}));});
test('explicit thresholds can reject high score candidate',()=>{assert.equal(evaluateDecisions([row()],{minScore:.95,minMargin:.1}).acceptedCount,0);});
test('known hashes and duplicates are rejected',()=>{assert.equal(validateBlindItems([item('a')],new Set(['a'.repeat(64)])).ready,false);assert.equal(validateBlindItems([item('a'),{...item('b'),sha256:'a'.repeat(64)}]).ready,false);});
test('product groups cannot cross calibration and holdout',()=>{const items=[{...item('a','calibration'),productGroups:['same-product']},{...item('b'),productGroups:['same-product']}];assert.match(validateBlindItems(items).errors.join(),/crosses/);});
test('valid reviewed independent groups pass; malformed provenance fails',()=>{assert.equal(validateBlindItems([item('a')]).ready,true);assert.equal(validateBlindItems([{...item('a'),source:42}]).ready,false);});
const report=()=>({eligibleForBlindComparison:true,split:'holdout',datasetDigest:'data',pipelineDigest:'pipeline',predictions:[row()]});
test('paired comparison rejects smoke, mismatched data and calibration leakage',()=>{assert.equal(compareReports(report(),report()).wrongToRight,0);assert.throws(()=>compareReports(report(),{...report(),eligibleForBlindComparison:false}));assert.throws(()=>compareReports(report(),{...report(),datasetDigest:'other'}));assert.throws(()=>compareReports(report(),{...report(),policy:{minScore:.5,minMargin:.1,calibrationGroups:['source-a']}}));assert.throws(()=>compareReports({...report(),predictions:[]},{...report(),predictions:[]}));});

test('非衣物與多件照的情境標籤需與答案一致',()=>{
 assert.equal(validateBlindItems([{...item('a'),expected:'NonGarment',targetCount:0}]).ready,false);
 assert.equal(validateBlindItems([{...item('a'),expected:'NonGarment',targetCount:0,conditions:['nonGarment','complexBackground']}]).ready,true);
 assert.equal(validateBlindItems([{...item('a'),conditions:['multiGarment']}]).ready,false);
});
