import * as tf from '@tensorflow/tfjs';
import {MODEL_LABELS,assessPredictions} from '/src/teachablePolicy.js';
import {CATEGORY_ORDER,fitCalibration,calibratedScores} from '/src/confidenceCalibration.js';
import {classificationMetrics,assertTrainingRecords} from './training-utils.js';
import {status,progress,write,digest,featureCache,extract,trainHead,evaluate} from './training-runtime.js';
const seed=20261203;
const config=name=>({name,preprocessing:'tm-center-crop',units:100,dropout:0,l2:0,learningRate:.001,maxEpochs:40,patience:8,seed});
function modelFromHead(base,head,name){const m=tf.sequential({name});m.add(base);m.add(head);return m;}
function hierarchicalModel(base,categoryHead,bottomHead){
 const input=tf.input({shape:[224,224,3]}),features=base.apply(input),category=categoryHead.apply(features),bottom=bottomHead.apply(features);
 const repeat=tf.layers.dense({units:3,useBias:false,trainable:false,kernelInitializer:'zeros',name:'repeat_bottom_probability'}),others=tf.layers.dense({units:4,useBias:false,trainable:false,kernelInitializer:'zeros',name:'other_categories'});
 const joint=tf.layers.multiply().apply([repeat.apply(category),bottom]);const output=tf.layers.concatenate().apply([joint,others.apply(category)]);
 const a=tf.tensor2d(CATEGORY_ORDER.map((_,i)=>[0,1,2].map(()=>i===0?1:0))),b=tf.tensor2d(CATEGORY_ORDER.map((_,i)=>[1,2,3,4].map(j=>i===j?1:0)));
 repeat.setWeights([a]);others.setWeights([b]);a.dispose();b.dispose();return tf.model({inputs:input,outputs:output,name:'two_stage_garment'});
}
async function headResults(head,rows,labels){const x=tf.tensor2d(rows.map(r=>Array.from(r.feature))),y=head.predict(x);try{const scores=await y.array();return rows.map((r,i)=>({name:r.name,sha256:r.sha256,expected:r.label,predicted:labels[scores[i].indexOf(Math.max(...scores[i]))],scores:scores[i]}));}finally{x.dispose();y.dispose();}}
async function jointResults(categoryHead,bottomHead,rows,labels){
 const mapped=rows.map(r=>({...r,label:MODEL_LABELS[r.label]})),cat=await headResults(categoryHead,mapped,CATEGORY_ORDER),bottom=await headResults(bottomHead,rows,labels.slice(0,3));
 return rows.map((r,i)=>{const p=cat[i].scores,q=bottom[i].scores,scores=[...q.map(s=>s*p[0]),...p.slice(1)];return {name:r.name,sha256:r.sha256,expected:r.label,predicted:labels[scores.indexOf(Math.max(...scores))],scores};});
}
function ece(results){
 const bins=Array.from({length:10},()=>[]);for(const r of results){const p=r.assessment||assessPredictions(Object.keys(MODEL_LABELS).map((className,i)=>({className,probability:r.scores[i]})),'raw').assessment;const correct=MODEL_LABELS[r.expected]===p.suggestedCategory;bins[Math.min(9,Math.floor(p.score*10))].push({confidence:p.score,correct});}
 return bins.reduce((sum,b)=>b.length?sum+b.length/results.length*Math.abs(b.reduce((a,r)=>a+r.confidence,0)/b.length-b.filter(r=>r.correct).length/b.length):sum,0);
}
function calibratedReport(raw,calibration){
 const results=raw.results.map(r=>{const scores=calibratedScores(r.scores,calibration),assessment=assessPredictions(Object.keys(MODEL_LABELS).map((className,i)=>({className,probability:scores[i]})),'calibrated',calibration.suggestionPolicy).assessment;return {...r,scores,predicted:Object.keys(MODEL_LABELS)[scores.indexOf(Math.max(...scores))],assessment,predictedCategory:assessment.suggestedCategory};});
 const accepted=results.filter(r=>r.assessment.accepted);return {...classificationMetrics(results,Object.keys(MODEL_LABELS)),categoryCorrect:results.filter(r=>MODEL_LABELS[r.expected]===r.predictedCategory).length,accepted:accepted.length,acceptedCategoryCorrect:accepted.filter(r=>MODEL_LABELS[r.expected]===r.predictedCategory).length,ece:ece(results),results};
}
document.querySelector('#start').onclick=async()=>{document.querySelector('#start').disabled=true;let cache;try{
 await tf.ready();const manifestText=await (await fetch('/training/garment-v6-20261202/manifest.json')).text(),manifest=JSON.parse(manifestText),manifestHash=await digest(new TextEncoder().encode(manifestText));
 assertTrainingRecords(manifest.records.filter(r=>['train','validation'].includes(r.split)));
 write({manifestHash,counts:manifest.counts,policy:manifest.testPolicy});
 const baseHash=await digest(await (await fetch('/models/garment-v2/weights.bin')).arrayBuffer()),source=await tf.loadLayersModel(manifest.baseModel),base=source.layers[0];base.trainable=false;
 try{cache=await featureCache();}catch(e){write({cacheWarning:e.message});}
 const featureRows=manifest.records.filter(r=>['train','validation','calibration'].includes(r.split)).map(r=>({...r,partition:r.split,split:r.split==='calibration'?'validation':r.split}));
 const f=await extract(base,featureRows,'tm-center-crop',cache,manifest.featureCacheManifestHash+':'+baseHash+':v1');
 const validation=f.validation.filter(r=>r.partition==='validation'),calibrationRows=f.validation.filter(r=>r.partition==='calibration'),training={train:f.train,validation};
 if(new Set(validation.map(r=>r.group)).size&&calibrationRows.some(r=>validation.some(v=>v.group===r.group)))throw new Error('校準與選模群組重疊');
 const flat=await trainHead(training,config('flat-seven-class'),manifest.labels);
 const categoryFeatures={train:f.train.map(r=>({...r,label:MODEL_LABELS[r.label],labelIndex:CATEGORY_ORDER.indexOf(MODEL_LABELS[r.label])})),validation:validation.map(r=>({...r,label:MODEL_LABELS[r.label],labelIndex:CATEGORY_ORDER.indexOf(MODEL_LABELS[r.label])}))};
 const category=await trainHead(categoryFeatures,config('stage-one-category'),CATEGORY_ORDER);
 const bottomFeatures={train:f.train.filter(r=>r.label.startsWith('Pant.')),validation:validation.filter(r=>r.label.startsWith('Pant.'))};
 const bottom=await trainHead(bottomFeatures,config('stage-two-bottom'),manifest.labels.slice(0,3));
 const hierarchicalValidation=await jointResults(category.head,bottom.head,validation,manifest.labels),hierarchicalMetrics=classificationMetrics(hierarchicalValidation,manifest.labels),flatMetrics=flat.report.validationMetrics;
 const useHierarchy=hierarchicalMetrics.macroF1>flatMetrics.macroF1;const selected=useHierarchy?'two-stage':'flat-seven-class';
 write({selected,flatValidation:flatMetrics,hierarchicalValidation:hierarchicalMetrics,calibrationAndTestsNotUsedForSelection:true});
 const combined=useHierarchy?hierarchicalModel(base,category.head,bottom.head):modelFromHead(base,flat.head,'flat_selected');
 const calibrationResults=useHierarchy?await jointResults(category.head,bottom.head,calibrationRows,manifest.labels):await headResults(flat.head,calibrationRows,manifest.labels);
 const calibration=fitCalibration(calibrationResults);write({calibration});
 const rawHeldout=await evaluate(combined,'tm-center-crop',manifest.records.filter(r=>r.split==='test'),manifest.labels,'144 張保留測試');
 const rawExternal=await evaluate(combined,'tm-center-crop',manifest.external,manifest.labels,'101 張外部測試');
 const heldout=calibratedReport(rawHeldout,calibration),external=calibratedReport(rawExternal,calibration);
 let artifacts;await combined.save(tf.io.withSaveHandler(async a=>{artifacts=a;return {modelArtifactsInfo:{dateSaved:new Date(),modelTopologyType:'JSON'}};}));
 let binary='';const bytes=new Uint8Array(artifacts.weightData);for(let i=0;i<bytes.length;i+=32768)binary+=String.fromCharCode(...bytes.subarray(i,i+32768));
 const model={format:'layers-model',generatedBy:'TensorFlow.js '+tf.version.tfjs,modelTopology:artifacts.modelTopology,weightsManifest:[{paths:['weights.bin'],weights:artifacts.weightSpecs}]};
 const metadata={tfjsVersion:tf.version.tfjs,modelName:'yixu-garment-v6',timeStamp:new Date().toISOString(),labels:manifest.labels,imageSize:224,preprocessing:'tm-center-crop',architecture:selected,calibration};
 const report={manifestHash,baseHash,selected,featureCacheHits:f.cacheHits,trainCount:manifest.records.filter(r=>r.split==='train').length,validationCount:validation.length,calibrationCount:calibrationRows.length,flat:flat.report,categoryStage:category.report,bottomStage:bottom.report,hierarchicalValidation:hierarchicalMetrics,calibration,calibrationResults,rawHeldout,heldout,rawExternal,external,rawExternalEce:ece(rawExternal.results),rawHeldoutEce:ece(rawHeldout.results),testUsedForSelectionOrCalibration:false,annotationStatus:manifest.annotationStatus,limitations:manifest.limitations};
 const a=document.querySelector('#download');a.href=URL.createObjectURL(new Blob([JSON.stringify({model,metadata,weightsBase64:btoa(binary),report})],{type:'application/json'}));a.download='yixu-trained-v6.json';const saved=await fetch('/training-result-v6',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({model,metadata,weightsBase64:btoa(binary),report})});if(!saved.ok)throw new Error('Artifact save failed');a.hidden=false;progress.value=1;status.textContent=`完成：${selected} · 外部大分類 ${external.categoryCorrect}/101 · 建議正確 ${external.acceptedCategoryCorrect}/${external.accepted}`;write({selected,externalCategoryCorrect:external.categoryCorrect,accepted:external.accepted,acceptedCorrect:external.acceptedCategoryCorrect,rawEce:report.rawExternalEce,calibratedEce:external.ece});cache?.close();
}catch(e){status.textContent='訓練失敗：'+e.message;write({error:e.stack});cache?.close();document.querySelector('#start').disabled=false;}};
