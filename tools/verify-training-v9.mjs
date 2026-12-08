import fs from 'node:fs';
import {spawn} from 'node:child_process';
import {chromium} from '@playwright/test';
let server,browser;
try {
 server=spawn(process.execPath,['node_modules/vite/bin/vite.js','--host','127.0.0.1','--port','4199','--strictPort'],{stdio:['ignore','pipe','pipe'],windowsHide:true});
 let logs='';server.stdout.on('data',x=>logs+=x);server.stderr.on('data',x=>logs+=x);
 for(let i=0;;i++){if(server.exitCode!=null)throw Error(logs);try{if((await fetch('http://127.0.0.1:4199/tools/verify-training-v9.html')).ok)break;}catch{}if(i>100)throw Error('Server timeout');await new Promise(r=>setTimeout(r,100));}
 browser=await chromium.launch({headless:true,args:['--enable-webgl','--ignore-gpu-blocklist']});
 const page=await browser.newPage();await page.goto('http://127.0.0.1:4199/tools/verify-training-v9.html');
 await page.waitForFunction(()=>!!window.verifyCandidate);
 const result=await page.evaluate(()=>window.verifyCandidate());
 fs.writeFileSync('training/garment-v9-20261207/roundtrip-verification.json',JSON.stringify(result,null,2));
 console.log(JSON.stringify(Object.fromEntries(Object.entries(result.models).map(([k,r])=>[k,{correct:r.correct,count:r.count,maxScoreDelta:r.maxScoreDelta,changedPredictions:r.changedPredictions.length}]))));
 if(Object.values(result.models).some(r=>r.changedPredictions.length))throw Error('Reloaded predictions differ; candidate remains unapproved');
}catch(error){console.error(error.stack);process.exitCode=1;}finally{await browser?.close();server?.kill();}
