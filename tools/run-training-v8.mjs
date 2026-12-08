import fs from 'node:fs';
import {spawn} from 'node:child_process';
import {chromium} from '@playwright/test';
let server,browser;
try {
 if(fs.existsSync('training/garment-v8-20261207/trained-artifact.json'))throw Error('Run already trained; refusing to overwrite');
 server=spawn(process.execPath,['node_modules/vite/bin/vite.js','--config','tools/training-v8-vite.config.js'],{stdio:['ignore','pipe','pipe'],windowsHide:true});
 let logs='';server.stdout.on('data',b=>logs+=b);server.stderr.on('data',b=>logs+=b);
 for(let i=0;;i++){if(server.exitCode!=null)throw Error(logs);try{if((await fetch('http://127.0.0.1:4196/tools/model-training-v8.html')).ok)break;}catch{}if(i>100)throw Error('Server timeout');await new Promise(r=>setTimeout(r,100));}
 browser=await chromium.launch({headless:true,args:['--enable-webgl','--ignore-gpu-blocklist']});
 const page=await browser.newPage();page.on('pageerror',e=>console.error(e.message));
 await page.goto('http://127.0.0.1:4196/tools/model-training-v8.html');await page.locator('#start').click();
 let previous='';
 for(;;){
  const state=await page.evaluate(()=>({status:document.querySelector('#status').textContent,error:window.trainingError,done:!!window.trainingResult}));
  if(state.error)throw Error(state.error);
  if(state.status!==previous){console.log(state.status);previous=state.status;}
  if(state.done)break;
  await new Promise(r=>setTimeout(r,5000));
 }
 const result=await page.evaluate(()=>Object.fromEntries(Object.entries(window.trainingResult).map(([k,r])=>[k,{count:r.count,correct:r.correct,accuracy:r.accuracy,macroF1:r.macroF1,perClass:r.perClass}])));
 fs.writeFileSync('training/garment-v8-20261207/comparison.json',JSON.stringify(result,null,2));console.log(JSON.stringify(result,null,2));
}catch(error){console.error(error.stack);process.exitCode=1;}finally{await browser?.close();server?.kill();}
