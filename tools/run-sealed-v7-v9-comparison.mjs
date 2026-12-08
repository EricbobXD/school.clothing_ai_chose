import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import {spawn} from 'node:child_process';
import {auditDataset,freezeV7} from './blindset.mjs';
import {evaluateDecisions,compareReports} from './blind-metrics.js';
const base='training/blindset-human-v1-20261207',manifest=base+'/manifest.json',out=base+'/evaluation-v7-v9';
const read=f=>JSON.parse(fs.readFileSync(f,'utf8')),hash=b=>crypto.createHash('sha256').update(b).digest('hex');
const write=(name,data)=>fs.writeFileSync(out+'/'+name,JSON.stringify(data,null,2),{flag:'wx'});
const models={v7:'training/frozen-garment-v7/model',v9:'training/garment-v9-20261207/model'};
const frozen=freezeV7(),audit=auditDataset(path.resolve(manifest));
if(!audit.eligibleForBlindComparison||!fs.existsSync(base+'/sealed-digest.json'))throw Error('Reviewed sealed dataset required');
if(fs.existsSync(out))throw Error('Comparison directory exists. Resume only explicitly, without overwriting observed reports.');
fs.mkdirSync(out);
const digests=Object.fromEntries(Object.entries(models).map(([key,dir])=>[key,Object.fromEntries(['model.json','metadata.json','weights.bin'].map(f=>[f,hash(fs.readFileSync(dir+'/'+f))]))]));
const plan={createdAt:new Date().toISOString(),datasetDigest:audit.datasetDigest,manifestSha256:hash(fs.readFileSync(manifest)),pipelineDigest:frozen.pipelineDigest,models:digests,
 calibration:{targetPrecision:.9,minClassSupport:10,minAccepted:6,scoreGrid:[.75,.8,.85,.9,.925,.95,.975,.99],marginGrid:[.1,.15,.2,.3,.4],temperature:'Use existing model metadata; no new temperature fit'},
 arms:['v7 raw category suggestions','v9 raw category suggestions','v7 with own calibration rejection policy','v9 with own calibration rejection policy'],
 cohorts:['external-public','untrained-contributor'],policy:'Both policies locked before any holdout prediction. Infer each model holdout once; derive policy decisions from the same scores. No retraining or website changes.'};
write('predeclared-plan.json',plan);
async function run(script,args){await new Promise((resolve,reject)=>{const child=spawn(process.execPath,[script,...args],{stdio:'inherit',windowsHide:true});child.on('error',reject);child.on('exit',code=>code===0?resolve():reject(Error(script+' exited '+code)));});}
for(const key of Object.keys(models)){
 console.log('CALIBRATION '+key);
 await run('tools/run-blind-evaluation.mjs',[manifest,'--split','calibration','--model',models[key],'--out',out+'/'+key+'-calibration.json']);
 await run('tools/blindset.mjs',['fit-policy',out+'/'+key+'-calibration.json',out+'/'+key+'-policy.json']);
}
const lock={createdAt:new Date().toISOString(),planSha256:hash(fs.readFileSync(out+'/predeclared-plan.json')),datasetDigest:audit.datasetDigest,
 files:Object.fromEntries(['v7-calibration.json','v9-calibration.json','v7-policy.json','v9-policy.json'].map(f=>[f,hash(fs.readFileSync(out+'/'+f))]))};
write('policies-locked-before-holdout.json',lock);
for(const key of Object.keys(models)){
 for(const [f,digest]of Object.entries(lock.files))if(hash(fs.readFileSync(out+'/'+f))!==digest)throw Error('Locked calibration/policy changed');
 for(const [f,digest]of Object.entries(digests[key]))if(hash(fs.readFileSync(models[key]+'/'+f))!==digest)throw Error('Model changed after calibration');
 if(auditDataset(path.resolve(manifest)).datasetDigest!==lock.datasetDigest)throw Error('Dataset changed');
 console.log('HOLDOUT '+key);
 await run('tools/run-blind-evaluation.mjs',[manifest,'--split','holdout','--model',models[key],'--out',out+'/'+key+'-holdout-raw.json']);
 const raw=read(out+'/'+key+'-holdout-raw.json'),policy=read(out+'/'+key+'-policy.json');
 if(policy.modelDigest!==raw.modelDigest||policy.pipelineDigest!==raw.pipelineDigest)throw Error('Policy model/pipeline mismatch');
 const derived={...raw,policy,derivedFrom:key+'-holdout-raw.json',derivedAt:new Date().toISOString(),metrics:evaluateDecisions(raw.predictions,policy),
  byCohort:Object.fromEntries(Object.entries(raw.byCohort).map(([c,r])=>[c,evaluateDecisions(r.rows,policy)])),
  byCondition:Object.fromEntries(Object.entries(raw.byCondition).map(([c,r])=>[c,evaluateDecisions(r.rows,policy)]))};
 write(key+'-holdout-policy.json',derived);
}
for(const mode of ['raw','policy'])write('comparison-'+mode+'.json',compareReports(read(out+'/v7-holdout-'+mode+'.json'),read(out+'/v9-holdout-'+mode+'.json')));
const brief=report=>({count:report.count,top1Accuracy:report.top1Accuracy,acceptedAccuracy:report.acceptedAccuracy,coverage:report.coverage,garmentCoverage:report.garmentCoverage,acceptedCount:report.acceptedCount,perClass:report.perClass,ood:report.ood});
const summary={datasetDigest:audit.datasetDigest,websiteUnchanged:true,models:{}};
for(const key of Object.keys(models)){
 const raw=read(out+'/'+key+'-holdout-raw.json'),policy=read(out+'/'+key+'-holdout-policy.json');
 summary.models[key]={raw:brief(raw.metrics),policy:brief(policy.metrics),policyRules:policy.policy.categoryRules,
  cohorts:Object.fromEntries(Object.keys(raw.byCohort).map(c=>[c,{raw:brief(raw.byCohort[c]),policy:brief(policy.byCohort[c])}]))};
}
write('summary.json',summary);console.log(JSON.stringify(Object.fromEntries(Object.entries(summary.models).map(([k,m])=>[k,{rawTop1:m.raw.top1Accuracy,policyAcceptedAccuracy:m.policy.acceptedAccuracy,policyCoverage:m.policy.coverage,policyAccepted:m.policy.acceptedCount}]))));
