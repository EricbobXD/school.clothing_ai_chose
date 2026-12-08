import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import {fileURLToPath} from 'node:url';
export const SUITABILITY_LABELS=['SingleGarment','MultiGarment','NonGarment'];
export function hasTargetDescription(value){
 if(typeof value!=='string')return false;
 const text=value.normalize('NFKC').trim();
 return /[\p{L}\p{N}]/u.test(text)&&!['無','沒有','不明','待補','待確認','不確定','none','null','unknown','n/a','na','tbd'].includes(text.toLowerCase());
}
const hash=bytes=>crypto.createHash('sha256').update(bytes).digest('hex');
const normal=x=>String(x||'').normalize('NFKC').replace(/<[^>]*>/g,'').replace(/\s+/g,' ').trim().toLowerCase();
export function validateSuitabilityRecords(records,{reservedHashes=new Set(),reservedAuthors=new Set(),knownHashes=new Set()}={}){
 const errors=[],ids=new Set(),hashes=new Set(),groups=new Map();
 for(const r of records){
  if(!r.id||ids.has(r.id))errors.push('Duplicate/missing id: '+r.id);ids.add(r.id);
  if(!SUITABILITY_LABELS.includes(r.expected))errors.push('Invalid/unclear label: '+r.id);
  if(!['train','validation','calibration','new-blind','regression'].includes(r.split))errors.push('Invalid split: '+r.id);
  if(r.humanReviewed!==true||!r.source||!r.sourceGroup||!r.author)errors.push('Incomplete human/source review: '+r.id);
  if(!/^[a-f0-9]{64}$/.test(r.sha256||'')||hashes.has(r.sha256))errors.push('Duplicate/invalid hash: '+r.id);hashes.add(r.sha256);
  const count=r.expected==='NonGarment'?r.targetCount===0:r.expected==='SingleGarment'?r.targetCount===1:Number.isInteger(r.targetCount)&&r.targetCount>=2;
  if(!count)errors.push('Label/target count mismatch: '+r.id);
  if(r.expected==='MultiGarment'&&(!Array.isArray(r.targetEvidence)||r.targetEvidence.length<2||r.targetEvidence.some(t=>t?.kind!=='garment'||!hasTargetDescription(t.description))||new Set(r.targetEvidence.map(t=>normal(t.description))).size<2))errors.push('Describe at least two distinct garment targets: '+r.id);
  if(!Array.isArray(r.conditions)||!r.conditions.length)errors.push('Missing capture conditions: '+r.id);
  if(!Array.isArray(r.productGroups)||!r.productGroups.length)errors.push('Missing object/shot group: '+r.id);
  if(r.split!=='regression'&&(reservedHashes.has(r.sha256)||reservedAuthors.has(normal(r.author))))errors.push('Reserved evaluation photo/author cannot become development or fresh blind data: '+r.id);
  if(r.split==='new-blind'&&knownHashes.has(r.sha256))errors.push('Previously exposed photo is not a new blind example: '+r.id);
  for(const key of [r.sourceGroup,...(r.productGroups||[]),...(r.author?['author:'+normal(r.author)]:[])]){
   if(groups.has(key)&&groups.get(key)!==r.split)errors.push('Author/source/product group crosses splits: '+key);groups.set(key,r.split);
  }
 }
 return {ready:records.length>0&&!errors.length,records:records.length,errors,counts:Object.fromEntries(SUITABILITY_LABELS.map(l=>[l,records.filter(r=>r.expected===l).length]))};
}
export function auditSuitabilityManifest(file){
 const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..'),manifest=JSON.parse(fs.readFileSync(file,'utf8'));
 if(manifest.schemaVersion!==1||manifest.purpose!=='input-suitability-development'||!Array.isArray(manifest.items))throw Error('Invalid suitability manifest');
 const reserve=JSON.parse(fs.readFileSync(path.join(root,'docs/verification/blind-reserve-registry.json'),'utf8')).items;
 const known=JSON.parse(fs.readFileSync(path.join(root,'docs/verification/known-exposure-hashes.json'),'utf8')).sha256;
 const supplement=path.join(root,'training/single-product-supplement-20261207/admitted-70-manifest.json');
 if(fs.existsSync(supplement))known.push(...JSON.parse(fs.readFileSync(supplement,'utf8')).items.map(r=>r.sha256));
 const result=validateSuitabilityRecords(manifest.items,{reservedHashes:new Set(reserve.map(r=>r.sha256)),reservedAuthors:new Set(reserve.map(r=>normal(r.artist))),knownHashes:new Set(known)});
 for(const r of manifest.items){
  const base=path.dirname(path.resolve(file)),absolute=path.resolve(base,r.relativePath||'');
  if(!absolute.startsWith(base+path.sep)){result.errors.push('Image path escapes dataset: '+r.id);continue;}
  try{if(hash(fs.readFileSync(absolute))!==r.sha256)result.errors.push('Image changed: '+r.id);}catch{result.errors.push('Missing image: '+r.id);}
 }
 result.ready=result.records>0&&!result.errors.length;
 if(!result.records)result.errors.push('No independently human-labelled development photos; do not train.');
 return result;
}
if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 try{const result=auditSuitabilityManifest(path.resolve(process.argv[2]));console.log(JSON.stringify(result,null,2));if(!result.ready)process.exitCode=2;}catch(e){console.error(e.message);process.exitCode=1;}
}
