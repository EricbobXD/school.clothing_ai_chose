import * as tf from '@tensorflow/tfjs';
import {prepareImageCanvas} from '/src/imagePreprocessing.js';
import {assessPredictions,MODEL_LABELS} from '/src/teachablePolicy.js';
import {balancedExamples,shuffleSeeded,seededRandom,classificationMetrics,assertTrainingRecords} from './training-utils.js';
import {status,progress,write,digest,featureCache,extract,trainHead,evaluate} from './training-runtime.js';
const experiments=[
 {name:'center-baseline',preprocessing:'tm-center-crop',units:100,dropout:0,l2:0,learningRate:.001,maxEpochs:50,patience:8,seed:20261202},
 {name:'contain-regularized',preprocessing:'contain-white',units:64,dropout:.25,l2:.0001,learningRate:.0005,maxEpochs:50,patience:10,seed:20261202}
];
document.querySelector('#start').onclick=async()=>{document.querySelector('#start').disabled=true;let cache;try{
 await tf.ready();const manifestResponse=await fetch('/training/garment-v4-20261201/manifest.json');if(!manifestResponse.ok)throw new Error('無法讀取固定資料清單');const manifestText=await manifestResponse.text(),manifest=JSON.parse(manifestText),manifestHash=await digest(new TextEncoder().encode(manifestText));
 const trainingRows=manifest.records.filter(r=>r.split==='train'||r.split==='validation');assertTrainingRecords(trainingRows);write({backend:tf.getBackend(),manifestHash,counts:manifest.counts,selection:'validation macroF1, then validation loss; test scores unavailable until after selection'});
 const baseBytes=await (await fetch('/models/garment-v2/weights.bin')).arrayBuffer(),baseHash=await digest(baseBytes);const source=await tf.loadLayersModel(manifest.baseModel),base=source.layers[0];base.trainable=false;
 try{cache=await featureCache();}catch(e){write({cacheWarning:e.message});}
 const candidates=[];
 for(const c of experiments){const features=await extract(base,trainingRows,c.preprocessing,cache,manifestHash+':'+baseHash+':v1');candidates.push(await trainHead(features,c,manifest.labels));write({completed:c.name,validation:candidates.at(-1).report.validationMetrics});}
 candidates.sort((a,b)=>b.report.validationMetrics.macroF1-a.report.validationMetrics.macroF1||a.report.bestLoss-b.report.bestLoss);const winner=candidates[0];
 write({selected:winner.report.config.name,testHasNotBeenRead:true});const combined=tf.sequential({name:'garment_v4_selected'});combined.add(base);combined.add(winner.head);
 const heldout=await evaluate(combined,winner.report.config.preprocessing,manifest.records.filter(r=>r.split==='test'),manifest.labels,'固定保留測試');
 const external=await evaluate(combined,winner.report.config.preprocessing,manifest.external,manifest.labels,'外部測試 101 張');
 const previous=await tf.loadLayersModel('/models/garment-v3/model.json');const previousExternal=await evaluate(previous,'tm-center-crop',manifest.external,manifest.labels,'v3 同一外部測試');previous.dispose();
 let artifacts;await combined.save(tf.io.withSaveHandler(async a=>{artifacts=a;return {modelArtifactsInfo:{dateSaved:new Date(),modelTopologyType:'JSON'}};}));
 let binary='';const bytes=new Uint8Array(artifacts.weightData);for(let i=0;i<bytes.length;i+=32768)binary+=String.fromCharCode(...bytes.subarray(i,i+32768));
 const model={format:'layers-model',generatedBy:'TensorFlow.js '+tf.version.tfjs,modelTopology:artifacts.modelTopology,weightsManifest:[{paths:['weights.bin'],weights:artifacts.weightSpecs}]};
 const metadata={tfjsVersion:tf.version.tfjs,modelName:'yixu-garment-v4',timeStamp:new Date().toISOString(),imageSize:224,labels:manifest.labels,preprocessing:winner.report.config.preprocessing};
 const report={manifestHash,baseHash,backend:tf.getBackend(),selected:winner.report.config.name,selectionRule:'validation macroF1 descending, validation loss ascending',candidateReports:candidates.map(c=>c.report),heldout,external,previousExternal,testUsedForTrainingOrSelection:false,limitations:manifest.limitations};
 const a=document.querySelector('#download');a.href=URL.createObjectURL(new Blob([JSON.stringify({model,metadata,weightsBase64:btoa(binary),report})],{type:'application/json'}));a.download='yixu-trained-v4.json';a.hidden=false;progress.value=1;status.textContent=`完成：${report.selected} · 外部大分類 ${external.categoryCorrect}/${external.count} · 固定保留測試 ${heldout.correct}/${heldout.count}`;write({selected:report.selected,externalCategoryCorrect:external.categoryCorrect,externalCount:external.count,previousCategoryCorrect:previousExternal.categoryCorrect,heldoutFineCorrect:heldout.correct,heldoutCount:heldout.count});
 cache?.close();
}catch(e){status.textContent='訓練失敗：'+e.message;write({error:e.stack});cache?.close();document.querySelector('#start').disabled=false;}};
