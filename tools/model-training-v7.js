import * as tf from '@tensorflow/tfjs';
import {status,progress,write,digest,featureCache,extract,trainHead,inputTensor} from './training-runtime.js';
import {classificationMetrics,assertTrainingRecords} from './training-utils.js';
import {fitTemperature,temperatureScale} from '/src/confidenceCalibration.js';
import {MODEL_LABELS} from '/src/teachablePolicy.js';
document.querySelector('#start').onclick=async()=>{
 document.querySelector('#start').disabled=true;let cache;
 try{
  await tf.ready();const manifestText=await (await fetch('/training/garment-v7-20261205/manifest.json')).text(),m=JSON.parse(manifestText),manifestHash=await digest(new TextEncoder().encode(manifestText));
  assertTrainingRecords(m.records.filter(r=>r.split!=='calibration'));write({counts:m.counts,policy:m.policy});
  const source=await tf.loadLayersModel(m.baseModel),base=source.layers[0];base.trainable=false;
  const baseHash=await digest(await (await fetch('/models/garment-v2/weights.bin')).arrayBuffer());
  try{cache=await featureCache();}catch(e){write({cacheWarning:e.message});}
  const f=await extract(base,m.records.map(r=>({...r,partition:r.split,split:r.split==='calibration'?'validation':r.split})),'tm-center-crop',cache,m.featureCacheManifestHash+':'+baseHash+':v1');
  const calibrationRows=f.validation.filter(r=>r.partition==='calibration');
  const trained=await trainHead({train:f.train,validation:f.validation.filter(r=>r.partition==='validation')},{name:'major-five-v7',units:100,dropout:0,l2:0,learningRate:.001,maxEpochs:40,patience:8,seed:20261205},m.labels);
  const x=tf.tensor2d(calibrationRows.map(r=>Array.from(r.feature))),y=trained.head.predict(x);const scores=await y.array();x.dispose();y.dispose();
  const temperatureFit=fitTemperature(calibrationRows.map((r,i)=>({scores:scores[i],expectedIndex:r.labelIndex})));
  const temperature=temperatureFit.temperature;
  const combined=tf.sequential({name:'yixu_major_five'});combined.add(base);combined.add(trained.head);
  const categories=['下身','鞋子','外套','上衣','配件'];
  async function evaluate(model,rows,legacy=false){
   const results=[];
   for(let i=0;i<rows.length;i++){
    const r=rows[i],input=await inputTensor(r.url,'tm-center-crop'),out=model.predict(input);const raw=Array.from(await out.data());input.dispose();out.dispose();
    let p=raw;
    if(legacy){p=categories.map(cat=>Object.keys(MODEL_LABELS).reduce((s,k,j)=>s+(MODEL_LABELS[k]===cat?raw[j]:0),0));}
    const calibrated=legacy?p:temperatureScale(p,temperature),arg=a=>a.indexOf(Math.max(...a));
    results.push({name:r.name,sha256:r.sha256,expected:r.label,predicted:m.labels[arg(calibrated)],rawPredicted:m.labels[arg(p)],rawScores:p,scores:calibrated});
    status.textContent=`${legacy?'v3 比較':'v7 回歸'} ${i+1}/${rows.length}`;if(i%8===0)await tf.nextFrame();
   }
   return {...classificationMetrics(results,m.labels),results};
  }
  // Test evaluated only after checkpoint and global temperature are fixed.
  const external=await evaluate(combined,m.external),legacy=await tf.loadLayersModel('/models/garment-v3/model.json'),baseline=await evaluate(legacy,m.external,true);
  let artifacts;await combined.save(tf.io.withSaveHandler(async a=>{artifacts=a;return {modelArtifactsInfo:{dateSaved:new Date(),modelTopologyType:'JSON'}};}));
  const bytes=new Uint8Array(artifacts.weightData);let binary='';for(let i=0;i<bytes.length;i+=32768)binary+=String.fromCharCode(...bytes.subarray(i,i+32768));
  const model={format:'layers-model',generatedBy:'TensorFlow.js '+tf.version.tfjs,modelTopology:artifacts.modelTopology,weightsManifest:[{paths:['weights.bin'],weights:artifacts.weightSpecs}]};
  const metadata={modelName:'yixu-garment-v7',timeStamp:new Date().toISOString(),labels:m.labels,imageSize:224,preprocessing:'tm-center-crop',task:'major-category',temperature,suggestionMode:'user-confirmation'};
  const report={manifestHash,baseHash,training:trained.report,temperatureFit,external,baseline,limitations:m.limitations,testUsedForSelection:false,trainCount:m.records.filter(r=>r.split==='train').length};
  const saved=await fetch('/training-result-v7',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({model,metadata,weightsBase64:btoa(binary),report})});if(!saved.ok)throw Error('Artifact save failed');
  cache?.close();progress.value=1;status.textContent=`完成：v7 ${external.correct}/101，v3 ${baseline.correct}/101；候選供人工確認`;write({external:external.correct,baseline:baseline.correct,macroF1:external.macroF1,temperature});
 }catch(e){cache?.close();status.textContent='訓練失敗：'+e.message;write({error:e.stack});document.querySelector('#start').disabled=false;}
};
