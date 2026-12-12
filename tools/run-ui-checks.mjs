import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import {spawnSync} from 'node:child_process';

const suites={panel:['test','e2e/studio-integration.spec.js','e2e/workflows.spec.js','--grep','整合需求|完整閉環|意圖解析與上學|生成前確認可修正|桌面優先利用寬度','--output=.tmp/panel-check','--reporter=line'],ui:['test','--config','playwright.no-model.config.js']};
const suite=process.argv[2]||'panel';
if(!Object.hasOwn(suites,suite))throw Error('僅支援 panel 或 ui；不執行模型測試。');
fs.mkdirSync('.tmp',{recursive:true});
const lock=path.resolve('.tmp/ui-check.lock');
let fd;
try{fd=fs.openSync(lock,'wx');}catch{throw Error('已有測試鎖定 .tmp/ui-check.lock。請先確認另一輪測試已結束，勿重複啟動。');}
try{
 fs.writeFileSync(fd,JSON.stringify({pid:process.pid,suite,startedAt:new Date().toISOString()}));
 const env={...process.env};
 const installed=path.join(os.homedir(),'AppData','Local','ms-playwright');
 if(!env.PLAYWRIGHT_BROWSERS_PATH&&process.platform==='win32'&&fs.existsSync(installed))env.PLAYWRIGHT_BROWSERS_PATH=installed;
 const started=Date.now();
 const result=spawnSync(process.execPath,['node_modules/@playwright/test/cli.js',...suites[suite]],{env,stdio:'inherit'});
 console.log(JSON.stringify({suite,elapsedSeconds:Math.round((Date.now()-started)/1000),exitCode:result.status,browserPath:env.PLAYWRIGHT_BROWSERS_PATH||'Playwright default'}));
 if(result.error)throw result.error;
 process.exitCode=result.status??1;
}finally{fs.closeSync(fd);fs.unlinkSync(lock);}
