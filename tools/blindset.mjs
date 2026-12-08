import fs from 'node:fs';import path from 'node:path';import crypto from 'node:crypto';
import {fileURLToPath} from 'node:url';
import {validateBlindItems,evaluateDecisions,compareReports,GARMENT_LABELS} from './blind-metrics.js';
import {learnClassThresholds} from '../src/confidenceCalibration.js';
import {planGroupedSplit} from './blind-split.js';
export const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const hash=bytes=>crypto.createHash('sha256').update(bytes).digest('hex'),read=file=>JSON.parse(fs.readFileSync(file,'utf8'));
const write=(file,value)=>{fs.mkdirSync(path.dirname(file),{recursive:true});fs.writeFileSync(file,JSON.stringify(value,null,2)+'\n');};
const frozen=path.join(root,'training/frozen-garment-v7');
const freezeFiles=['public/models/garment-v7/model.json','public/models/garment-v7/metadata.json','public/models/garment-v7/weights.bin','src/teachableClassifier.js','src/teachablePolicy.js','src/imagePreprocessing.js','src/confidenceCalibration.js','src/majorCategoryPolicy.js','package-lock.json'];
function walk(dir){if(!fs.existsSync(dir))return [];return fs.readdirSync(dir,{withFileTypes:true}).flatMap(e=>e.isDirectory()?walk(path.join(dir,e.name)):[path.join(dir,e.name)]);}
export function freezeV7(){
 const manifestFile=path.join(root,'docs/verification/frozen-v7.json');
 if(fs.existsSync(manifestFile)){const saved=read(manifestFile);for(const item of saved.files){const target=path.join(frozen,item.snapshot);if(!fs.existsSync(target)){const current=fs.readFileSync(path.join(root,item.source));if(hash(current)!==item.sha256)throw Error('Restore the original baseline archive: '+item.source);fs.mkdirSync(path.dirname(target),{recursive:true});fs.writeFileSync(target,current,{flag:'wx'});}if(hash(fs.readFileSync(target))!==item.sha256)throw Error('Frozen baseline changed: '+item.snapshot);}return saved;}
 const files=freezeFiles.map(source=>{const snapshot=source.startsWith('src/')?'runtime/'+path.basename(source):source.startsWith('public/')?'model/'+path.basename(source):path.basename(source),bytes=fs.readFileSync(path.join(root,source));fs.mkdirSync(path.dirname(path.join(frozen,snapshot)),{recursive:true});fs.writeFileSync(path.join(frozen,snapshot),bytes,{flag:'wx'});return {source,snapshot,sha256:hash(bytes),bytes:bytes.length};});
 const result={version:1,model:'garment-v7',createdAt:new Date().toISOString(),files,pipelineDigest:hash(JSON.stringify(files.filter(x=>x.source.startsWith('src/')||x.source==='package-lock.json'))),modelDigest:hash(JSON.stringify(files.filter(x=>x.source.startsWith('public/')))),decisionMeaning:'v7 always offers a major-category candidate for manual confirmation; no OOD rejection has been validated.'};write(manifestFile,result);return result;
}
export function knownExposure(){
 const files=walk(path.join(root,'training')).filter(f=>path.basename(f)==='manifest.json'&&!f.includes('frozen-garment-v7'));
 const indexFile=path.join(root,'docs/verification/known-exposure-hashes.json');
 const hashes=new Set(fs.existsSync(indexFile)?read(indexFile).sha256:[]),groups=new Set();let references=0;
 function visit(x){if(Array.isArray(x))x.forEach(visit);else if(x&&typeof x==='object'){if(/^[a-f0-9]{64}$/i.test(x.sha256||'')){hashes.add(x.sha256);references++;}if(typeof x.group==='string')groups.add(x.group);Object.values(x).forEach(visit);}}
 const historical=files.filter(file=>!['independent-blindset','pipeline-smoke'].includes(read(file).purpose));
 for(const file of historical)visit(read(file));return {hashes,groups,references,files:historical.map(f=>path.relative(root,f).replaceAll('\\','/'))};
}
export function auditDataset(file,{allowSmoke=false}={}){
 const manifest=read(file);if(manifest.schemaVersion!==2||!Array.isArray(manifest.items))throw Error('Expected blindset schemaVersion 2.');
 const exposure=knownExposure(),errors=[];
 const items=manifest.items.map(item=>{const absolute=path.resolve(path.dirname(file),item.relativePath||'');if(!absolute.startsWith(path.dirname(path.resolve(file))+path.sep))throw Error('Photo path escapes dataset folder.');let sha256='';try{sha256=hash(fs.readFileSync(absolute));}catch{errors.push('Missing image: '+item.id);}if(item.sha256&&item.sha256!==sha256)errors.push('Image changed: '+item.id);return {...item,sha256,absolute};});
 const checked=validateBlindItems(items,exposure.hashes);errors.push(...checked.errors);
 const eligible=manifest.purpose==='independent-blindset'&&manifest.groupReviewComplete===true;
 if(!eligible&&!allowSmoke)errors.push('Independent source/group review has not been confirmed.');
 const sealed=path.join(path.dirname(file),'sealed-digest.json');const digest=hash(JSON.stringify(items.map(({absolute,...item})=>item).sort((a,b)=>a.id.localeCompare(b.id))));
 if(fs.existsSync(sealed)&&read(sealed).datasetDigest!==digest)errors.push('Sealed dataset changed. Create a new version; do not overwrite the holdout.');
 return {manifest,items,ready:items.length>0&&!errors.length,errors,datasetDigest:digest,eligibleForBlindComparison:eligible&&items.length>0&&!errors.length,knownHashCount:exposure.hashes.size};
}
function inventory(){
 const exposure=knownExposure(),inventory={};for(const split of ['train','test']){const dir=path.join(process.env.USERPROFILE||'', 'Downloads',split),files=walk(dir).filter(f=>/\.(jpe?g|jfif|png|webp)$/i.test(f));inventory[split]={images:files.length,previouslyExposed:files.filter(f=>exposure.hashes.has(hash(fs.readFileSync(f)))).length};inventory[split].unknownHash=files.length-inventory[split].previouslyExposed;}
 const newBlindsetImages=walk(path.join(root,'training/blindset-v1/photos')).filter(f=>/\.(jpe?g|jfif|png|webp)$/i.test(f)).length;
 const result={createdAt:new Date().toISOString(),inventory,knownHashCount:exposure.hashes.size,provenanceManifests:exposure.files,newBlindsetImages,status:newBlindsetImages?'awaiting-provenance-and-label-review':'awaiting-new-photos',metrics:null,limitations:['Unknown hashes do not establish independent sources.',newBlindsetImages?'Candidate photos still require independent source, same-product and label review.':'No new photos have been supplied; train/test remain existing regression/development data.','No OOD rejection reliability is claimed.']};write(path.join(root,'docs/verification/blindset-status.json'),result);console.log(JSON.stringify(result,null,2));
}
function validatePolicy(policy){if(!policy?.categoryRules||GARMENT_LABELS.some(l=>{const r=policy.categoryRules[l];return !r||typeof r.manualOnly!=='boolean'||!Number.isFinite(r.minScore)||!Number.isFinite(r.minMargin)||r.minScore<0||r.minScore>1||r.minMargin<0||r.minMargin>1;}))throw Error('Invalid category threshold policy.');}
export async function main(args){
 const [command,file,out]=args;
 if(command==='plan-split'){
  if(!out||path.resolve(file)===path.resolve(out))throw Error('Provide a separate proposed manifest; input is never overwritten.');
  if(path.dirname(path.resolve(file))!==path.dirname(path.resolve(out)))throw Error('Keep the proposed manifest beside the input so photo paths remain valid.');
  if(fs.existsSync(out))throw Error('Proposed manifest already exists; choose a new output.');
  if(fs.existsSync(path.join(path.dirname(path.resolve(file)),'sealed-digest.json')))throw Error('Sealed datasets cannot be repartitioned.');
  const audit=auditDataset(path.resolve(file)),checked=validateBlindItems(audit.items.map(x=>({...x,split:'holdout'})),knownExposure().hashes);
  if(audit.manifest.purpose!=='independent-blindset'||!checked.ready||audit.errors.some(e=>e.startsWith('Missing image:')||e.startsWith('Image changed:')))throw Error(checked.errors.join('\n')||'No independently reviewed new images.');
  const plan=planGroupedSplit(audit.items,{calibrationFraction:Number(args[3]||.4),seed:args[4]||'blindset-v1'});
  write(out,{...audit.manifest,items:plan.items.map(({absolute,...item})=>item),splitPlan:{...plan,items:undefined}});console.log(JSON.stringify({...plan,items:undefined},null,2));return;
 }
 if(command==='freeze'){console.log(JSON.stringify(freezeV7(),null,2));return;}
 if(command==='inventory'){inventory();return;}
 if(command==='audit'||command==='seal'){
  const result=auditDataset(path.resolve(file));if(command==='seal'){if(!result.eligibleForBlindComparison)throw Error(result.errors.join('\n')||'No verified data.');write(path.join(path.dirname(path.resolve(file)),'sealed-digest.json'),{datasetDigest:result.datasetDigest,createdAt:new Date().toISOString()});}
  const summary={ready:result.ready,eligibleForBlindComparison:result.eligibleForBlindComparison,images:result.items.length,knownHashCount:result.knownHashCount,datasetDigest:result.datasetDigest,errors:result.errors};if(out)write(out,summary);console.log(JSON.stringify(summary,null,2));if(!result.ready)process.exitCode=2;return;
 }
 if(command==='report'){
  const report=read(file);if(report.policy)validatePolicy(report.policy);const metrics=evaluateDecisions(report.predictions,report.policy);write(out||file+'.metrics.json',{...report,metrics,byCondition:Object.fromEntries([...new Set(report.predictions.flatMap(x=>x.conditions||[]))].map(c=>[c,evaluateDecisions(report.predictions.filter(x=>x.conditions?.includes(c)),report.policy)]))});console.log(JSON.stringify({...metrics,rows:undefined},null,2));return;
 }
 if(command==='fit-policy'){
  const report=read(file);if(!report.eligibleForBlindComparison||!report.predictions?.length||report.split!=='calibration'||report.predictions.some(x=>x.split!=='calibration'))throw Error('Threshold fitting requires independent, nonempty calibration predictions; never holdout or smoke.');
  evaluateDecisions(report.predictions);const categoryRules=learnClassThresholds(report.predictions.map(x=>({scores:x.scores,expectedIndex:GARMENT_LABELS.indexOf(x.expected)})),GARMENT_LABELS);
  const policy={categoryRules,calibrationDigest:report.datasetDigest,modelDigest:report.modelDigest,pipelineDigest:report.pipelineDigest,calibrationGroups:[...new Set(report.predictions.flatMap(x=>[x.sourceGroup,...(x.productGroups||[])]))],deploymentApproved:false,targetPrecision:.9,note:'Exploratory calibration only. Validate unchanged on sealed holdout before considering deployment.'};validatePolicy(policy);write(out,policy);console.log('Wrote exploratory policy; website unchanged.');return;
 }
 if(command==='compare'){const a=read(file),b=read(out),comparison=compareReports(a,b);write(args[3]||'training/blindset-v1/comparison.json',comparison);console.log(JSON.stringify({wrongToRight:comparison.wrongToRight,rightToWrong:comparison.rightToWrong,baselineAccuracy:comparison.baseline.acceptedAccuracy,candidateAccuracy:comparison.candidate.acceptedAccuracy,baselineCoverage:comparison.baseline.coverage,candidateCoverage:comparison.candidate.coverage},null,2));return;}
 throw Error('Commands: freeze | inventory | plan-split manifest proposed-manifest [calibration-fraction] [seed] | audit manifest [out] | seal manifest | report predictions out | fit-policy calibration-report out | compare v7-report candidate-report [out]');
}
if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url))main(process.argv.slice(2)).catch(error=>{console.error(error.message);process.exitCode=1;});
