import * as tf from '@tensorflow/tfjs';
import {inputTensor} from './training-runtime.js';
import {classificationMetrics} from './training-utils.js';
window.verifyCandidate=async()=>{
 await tf.ready();
 const manifest=await(await fetch('/training/garment-v9-20261207/manifest.json')).json();
 const report=await(await fetch('/training/garment-v9-20261207/training-report.json')).json();
 const result={tfjsVersion:tf.version.tfjs,backend:tf.getBackend(),models:{}};
 for(const [name,url,original] of [
  ['v7','/training/frozen-garment-v7/model/model.json',report.baselineRegression.results],
  ['v9','/training/garment-v9-20261207/model/model.json',report.candidateRegression.results]]){
  const model=await tf.loadLayersModel(url),rows=[],byHash=new Map(original.map(r=>[r.sha256,r]));let maxScoreDelta=0;
  for(const row of manifest.external){
   const x=await inputTensor(row.url,'tm-center-crop'),y=model.predict(x),scores=Array.from(await y.data());x.dispose();y.dispose();
   maxScoreDelta=Math.max(maxScoreDelta,...scores.map((s,i)=>Math.abs(s-byHash.get(row.sha256).rawScores[i])));
   rows.push({sha256:row.sha256,expected:row.label,predicted:manifest.labels[scores.indexOf(Math.max(...scores))]});
  }
  result.models[name]={...classificationMetrics(rows,manifest.labels),maxScoreDelta,
    changedPredictions:rows.filter(r=>r.predicted!==byHash.get(r.sha256).predicted)};
  model.dispose();
 }
 return result;
};
