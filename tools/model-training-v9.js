import * as tf from '@tensorflow/tfjs';
import {status,progress,write,digest,featureCache,extract,trainHead,inputTensor} from './training-runtime.js';
import {classificationMetrics,assertTrainingRecords} from './training-utils.js';
import {fitTemperature,temperatureScale} from '/src/confidenceCalibration.js';

document.querySelector('#start').onclick=async()=>{
 document.querySelector('#start').disabled=true;let cache;
 try {
  await tf.ready();
  const manifestText=await(await fetch('/training/garment-v9-20261207/manifest.json')).text(),m=JSON.parse(manifestText);
  assertTrainingRecords(m.records.filter(r=>r.split!=='calibration'));
  const baseline=await tf.loadLayersModel(m.baseModel),base=baseline.layers[0];base.trainable=false;
  const baselineMetadata=await(await fetch(m.baselineMetadata)).json();
  const baseHash=await digest(await(await fetch('/training/frozen-garment-v7/model/weights.bin')).arrayBuffer());
  try {cache=await featureCache();} catch(error){write({cacheWarning:error.message});}
  const features=await extract(base,m.records.map(r=>({...r,partition:r.split,split:r.split==='calibration'?'validation':r.split})),
      'tm-center-crop',cache,m.sourceManifestSha256+':'+baseHash+':v9');
  const validation=features.validation.filter(r=>r.partition==='validation');
  const calibration=features.validation.filter(r=>r.partition==='calibration');
  const trained=await trainHead({train:features.train,validation,cacheHits:features.cacheHits},m.config,m.labels);
  const x=tf.tensor2d(calibration.map(r=>Array.from(r.feature))),y=trained.head.predict(x),scores=await y.array();x.dispose();y.dispose();
  const temperatureFit=fitTemperature(calibration.map((r,i)=>({scores:scores[i],expectedIndex:r.labelIndex})));
  const combined=tf.sequential({name:'yixu_major_five_v9'});combined.add(base);combined.add(trained.head);
  async function featureMetrics(head,rows){
   const x=tf.tensor2d(rows.map(r=>Array.from(r.feature))),y=head.predict(x),scores=await y.array();x.dispose();y.dispose();
   const results=rows.map((r,i)=>({sha256:r.sha256,expected:r.label,predicted:m.labels[scores[i].indexOf(Math.max(...scores[i]))],scores:scores[i]}));
   return {...classificationMetrics(results,m.labels),results};
  }
  const baselineValidation=await featureMetrics(baseline.layers[1],validation);
  // All fitting and checkpoint choice is complete before regression evaluation.
  async function regression(model,temperature,title){
   const results=[];
   for(let i=0;i<m.external.length;i++){
    const row=m.external[i],x=await inputTensor(row.url,'tm-center-crop'),y=model.predict(x);
    const rawScores=Array.from(await y.data());x.dispose();y.dispose();
    const scores=temperatureScale(rawScores,temperature);
    results.push({name:row.name,sha256:row.sha256,expected:row.label,predicted:m.labels[scores.indexOf(Math.max(...scores))],rawScores,scores});
    status.textContent=`${title} ${i+1}/${m.external.length}`;if(i%8===0)await tf.nextFrame();
   }
   return {...classificationMetrics(results,m.labels),results};
  }
  const candidateRegression=await regression(combined,temperatureFit.temperature,'v9 回歸');
  const baselineRegression=await regression(baseline,baselineMetadata.temperature||1,'v7 回歸');
  let artifacts;await combined.save(tf.io.withSaveHandler(async a=>{artifacts=a;return{modelArtifactsInfo:{dateSaved:new Date(),modelTopologyType:'JSON'}};}));
  const bytes=new Uint8Array(artifacts.weightData);let binary='';for(let i=0;i<bytes.length;i+=32768)binary+=String.fromCharCode(...bytes.subarray(i,i+32768));
  const model={format:'layers-model',generatedBy:'TensorFlow.js '+tf.version.tfjs,modelTopology:artifacts.modelTopology,weightsManifest:[{paths:['weights.bin'],weights:artifacts.weightSpecs}]};
  const metadata={modelName:'yixu-garment-v9-candidate',labels:m.labels,imageSize:224,preprocessing:'tm-center-crop',task:'major-category',temperature:temperatureFit.temperature,suggestionMode:'user-confirmation',deploymentApproved:false};
  const report={manifestHash:await digest(new TextEncoder().encode(manifestText)),baseHash,tfjsVersion:tf.version.tfjs,backend:tf.getBackend(),training:trained.report,
      temperatureFit,baselineValidation,candidateRegression,baselineRegression,config:m.config,limitations:m.limitations,
      newPublicCandidatesUsed:false,publicTrainingSupplementUsed:true,newTrainingPhotoCount:70,testUsedForSelection:false,deploymentApproved:false};
  const response=await fetch('/training-result-v9',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({model,metadata,weightsBase64:btoa(binary),report})});
  if(!response.ok)throw Error(await response.text());
  cache?.close();progress.value=1;status.textContent='完成';window.trainingResult={validation:trained.report.validationMetrics,baselineValidation,candidateRegression,baselineRegression};
 } catch(error){cache?.close();window.trainingError=error.stack;status.textContent='失敗：'+error.message;write({error:error.stack});}
};
