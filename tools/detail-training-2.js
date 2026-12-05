import * as tf from '@tensorflow/tfjs';
import {status,progress,write,digest,featureCache,extract,trainHead,inputTensor} from './training-runtime.js';
import {classificationMetrics,assertTrainingRecords} from './training-utils.js';
document.querySelector('#start').onclick=async()=>{
 document.querySelector('#start').disabled=true;let cache;
 try{
  await tf.ready();const text=await (await fetch('/training/detail-pilot-run-2/manifest.json')).text(),m=JSON.parse(text),manifestHash=await digest(new TextEncoder().encode(text));
  const source=await tf.loadLayersModel(m.baseModel),base=source.layers[0];base.trainable=false;
  try{cache=await featureCache();}catch{}
  const artifacts={},reports={};
  for(const [field,task] of Object.entries(m.tasks)){
   const rows=m.records.filter(r=>r.labels[field]).map(r=>({...r,label:r.labels[field],labelIndex:task.labels.indexOf(r.labels[field])}));
   const learning=rows.filter(r=>r.split!=='test');assertTrainingRecords(learning);
   const f=await extract(base,learning,m.preprocessing,cache,manifestHash+':detail-pilot-v1');
   const trained=await trainHead(f,{name:'detail-'+field,units:32,dropout:.1,l2:.0001,learningRate:.001,maxEpochs:40,patience:8,seed:m.seed},task.labels);
   const combined=tf.sequential({name:'detail_'+field});combined.add(base);combined.add(trained.head);
   const results=[];
   for(const r of rows.filter(r=>r.split==='test')){
    const input=await inputTensor(r.url,m.preprocessing),output=combined.predict(input),scores=Array.from(await output.data());input.dispose();output.dispose();results.push({id:r.id,name:r.name,expected:r.label,predicted:task.labels[scores.indexOf(Math.max(...scores))],scores});
   }
   const test=classificationMetrics(results,task.labels);reports[field]={training:trained.report,test,results,counts:Object.fromEntries(['train','validation','test'].map(split=>[split,rows.filter(r=>r.split===split).length])),excluded:task.excludedInsufficientSupport};
   let saved;await combined.save(tf.io.withSaveHandler(async a=>{saved=a;return {modelArtifactsInfo:{dateSaved:new Date(),modelTopologyType:'JSON'}};}));
   let binary='';const bytes=new Uint8Array(saved.weightData);for(let i=0;i<bytes.length;i+=32768)binary+=String.fromCharCode(...bytes.subarray(i,i+32768));
   artifacts[field]={model:{format:'layers-model',modelTopology:saved.modelTopology,weightsManifest:[{paths:['weights.bin'],weights:saved.weightSpecs}]},metadata:{modelName:'detail-pilot-'+field,task:field,labels:task.labels,preprocessing:m.preprocessing,imageSize:224,experimental:true,automaticUse:false},weightsBase64:btoa(binary)};
   write({field,counts:reports[field].counts,testCorrect:test.correct,testCount:test.count});
  }
  const report={manifestHash,reports,limitations:m.limitations,testUsedForSelection:false,siteModelChanged:false};
  const response=await fetch('/detail-pilot-result-2',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({artifacts,report})});if(!response.ok)throw Error('Unable to save pilot result');
  cache?.close();progress.value=1;status.textContent='兩個細項實驗模型訓練完成；網站仍使用 v7 大分類';
 }catch(e){cache?.close();status.textContent='失敗：'+e.message;write({error:e.stack});}
};
