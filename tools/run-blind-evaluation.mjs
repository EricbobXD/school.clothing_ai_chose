import fs from 'node:fs';import path from 'node:path';import crypto from 'node:crypto';import {spawn} from 'node:child_process';
import {chromium} from '@playwright/test';import {auditDataset,freezeV7,root} from './blindset.mjs';import {evaluateDecisions} from './blind-metrics.js';
const args=process.argv.slice(2),manifestFile=path.resolve(args[0]||'');
const option=name=>{const i=args.indexOf('--'+name);return i<0?undefined:args[i+1];};
const split=option('split'),out=option('out'),smoke=args.includes('--smoke'),digest=x=>crypto.createHash('sha256').update(x).digest('hex');
let server,browser;
try{
 if(!['calibration','holdout'].includes(split)||!out)throw Error('Usage: node tools/run-blind-evaluation.mjs manifest --split calibration|holdout --out report [--policy policy] [--model model-folder] [--smoke]');
 if(fs.existsSync(out))throw Error('Evaluation output already exists; refusing to overwrite observed results.');
 const baseline=freezeV7(),audit=auditDataset(manifestFile,{allowSmoke:smoke});
 if(!audit.ready)throw Error(audit.errors.join('\n')||'No reviewed new photos; no inference or tuning performed.');
 if(smoke&&audit.manifest.purpose!=='pipeline-smoke')throw Error('--smoke requires explicit pipeline-smoke purpose.');
 if(split==='holdout'&&!smoke&&!fs.existsSync(path.join(path.dirname(manifestFile),'sealed-digest.json')))throw Error('Seal the reviewed dataset before holdout evaluation.');
 const selected=audit.items.filter(x=>x.split===split);if(!selected.length)throw Error('No photos in requested split.');
 const work=path.join(root,'training','evaluation-'+crypto.randomUUID());fs.mkdirSync(path.join(work,'photos'),{recursive:true});fs.mkdirSync(path.join(work,'model'));
 const modelDir=option('model')?path.resolve(option('model')):path.join(root,'training/frozen-garment-v7/model');
 const modelFiles=baseline.files.filter(x=>x.source.startsWith('public/')).map(f=>{const bytes=fs.readFileSync(path.join(modelDir,path.basename(f.source)));fs.writeFileSync(path.join(work,'model',path.basename(f.source)),bytes);return {...f,bytes:bytes.length,sha256:digest(bytes)};});
 const modelDigest=digest(JSON.stringify(modelFiles)),policy=option('policy')?JSON.parse(fs.readFileSync(option('policy'),'utf8')):null;
 if(policy&&(policy.modelDigest!==modelDigest||policy.pipelineDigest!==baseline.pipelineDigest))throw Error('Policy belongs to another model/pipeline.');
 const groups=new Set(selected.flatMap(x=>[x.sourceGroup,...(x.productGroups||[])]));if(split==='holdout'&&policy?.calibrationGroups?.some(g=>groups.has(g)))throw Error('Calibration group leakage into holdout.');
 const metadata=JSON.parse(fs.readFileSync(path.join(work,'model/metadata.json'),'utf8'));if(metadata.preprocessing!=='tm-center-crop'||metadata.task!=='major-category')throw Error('Comparison requires identical five-class task and website preprocessing.');
 const base='/'+path.relative(root,work).replaceAll('\\','/')+'/';
 const items=selected.map(({absolute,...item})=>{const name=item.sha256+'.jpg';fs.copyFileSync(absolute,path.join(work,'photos',name));return {...item,url:base+'photos/'+name};});
 fs.writeFileSync(path.join(work,'run.json'),JSON.stringify({items,modelBase:base+'model/'}));
 server=spawn(process.execPath,[path.join(root,'node_modules/vite/bin/vite.js'),'--host','127.0.0.1','--port','4194','--strictPort'],{cwd:root,stdio:['ignore','pipe','pipe'],windowsHide:true});let logs='';server.stdout.on('data',b=>logs+=b);server.stderr.on('data',b=>logs+=b);
 for(let i=0;;i++){if(server.exitCode!=null)throw Error('Evaluation server failed: '+logs);try{if((await fetch('http://127.0.0.1:4194/')).ok)break;}catch{}if(i>100)throw Error('Evaluation server timeout.');await new Promise(r=>setTimeout(r,100));}
 browser=await chromium.launch({headless:true,args:['--enable-webgl','--ignore-gpu-blocklist']});const page=await browser.newPage();await page.goto('http://127.0.0.1:4194/tools/blind-evaluation.html?config='+encodeURIComponent(base+'run.json'));
 await page.waitForFunction(()=>window.blindResult||window.blindError,{},{timeout:Math.max(90000,items.length*15000)});
 const result=await page.evaluate(()=>({result:window.blindResult,error:window.blindError}));if(result.error)throw Error(result.error);
 const lock=JSON.parse(fs.readFileSync(path.join(root,'training/frozen-garment-v7/package-lock.json'),'utf8'));if(result.result.tfjsVersion!==lock.packages['node_modules/@tensorflow/tfjs'].version)throw Error('TensorFlow runtime changed from frozen baseline.');
 const predictions=result.result.predictions.map(({url,...row})=>row),metrics=evaluateDecisions(predictions,policy);
 const report={createdAt:new Date().toISOString(),split,purpose:audit.manifest.purpose,eligibleForBlindComparison:!smoke&&audit.eligibleForBlindComparison,datasetDigest:audit.datasetDigest,pipelineDigest:baseline.pipelineDigest,modelDigest,model:metadata.modelName,policy,tfjsVersion:result.result.tfjsVersion,predictions,metrics,byCondition:Object.fromEntries([...new Set(predictions.flatMap(x=>x.conditions))].map(c=>[c,evaluateDecisions(predictions.filter(x=>x.conditions.includes(c)),policy)])),decisionMeaning:'Accept means category candidate offered for manual confirmation, not automatic classification.'};
 report.byCohort=Object.fromEntries([...new Set(predictions.map(x=>x.cohort||'unspecified'))].map(c=>[c,evaluateDecisions(predictions.filter(x=>(x.cohort||'unspecified')===c),policy)]));
 fs.mkdirSync(path.dirname(path.resolve(out)),{recursive:true});fs.writeFileSync(out,JSON.stringify(report,null,2),{flag:'wx'});console.log(JSON.stringify({out,split,count:metrics.count,eligibleForBlindComparison:report.eligibleForBlindComparison,acceptedAccuracy:metrics.acceptedAccuracy,coverage:metrics.coverage},null,2));
}catch(error){console.error(error.message);process.exitCode=1;}finally{await browser?.close();server?.kill();}
