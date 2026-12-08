import fs from 'node:fs';import path from 'node:path';import crypto from 'node:crypto';
import {hasTargetDescription,validateSuitabilityRecords,SUITABILITY_LABELS} from './suitability-dataset.mjs';
const hash=b=>crypto.createHash('sha256').update(b).digest('hex');
const read=f=>JSON.parse(fs.readFileSync(f,'utf8').replace(/^\uFEFF/,''));
const root=process.cwd();
const file=process.argv[2];if(!file)throw Error('Provide human review JSON');
const raw=fs.readFileSync(file),review=JSON.parse(raw.toString('utf8').replace(/^\uFEFF/,''));
const matches=['training/input-suitability-pilot-v1','training/input-suitability-evidence-repair-v1','training/input-suitability-multi14-v1','training/input-suitability-clear11-v1'].filter(dir=>fs.existsSync(dir+'/suitability-review-manifest.json')&&hash(fs.readFileSync(dir+'/suitability-review-manifest.json'))===review.sourceManifestSha256);
if(matches.length!==1)throw Error('No unique known review source matches the submitted hash');
const pilot=matches[0],sourceBytes=fs.readFileSync(pilot+'/suitability-review-manifest.json'),manifest=JSON.parse(sourceBytes);
if(review.purpose!=='human-input-suitability-review'||review.source!=='suitability-review-manifest.json'||review.sourceManifestSha256!==hash(sourceBytes))throw Error('Review belongs to another source/version');
if(review.independentHumanReviewComplete!==true)throw Error('Review not complete');
const rows=review.decisions,original=new Map(manifest.items.map(r=>[r.id,r]));
if(!Array.isArray(rows)||rows.length!==original.size||new Set(rows.map(r=>r.id)).size!==rows.length||rows.some(r=>!original.has(r.id)))throw Error('Duplicate, unknown or missing review IDs');
const accepted=[],excluded=[],pending=[],changes=[];
for(const d of rows){
 const r=structuredClone(original.get(d.id));
 if(d.sha256!==r.sha256||d.humanReviewed!==true||!SUITABILITY_LABELS.includes(d.expected)&&d.expected!=='Exclude'||typeof d.notes!=='string')throw Error('Invalid review decision: '+d.id);
 const image=path.resolve(pilot,r.relativePath);if(!image.startsWith(path.resolve(pilot)+path.sep)||hash(fs.readFileSync(image))!==r.sha256)throw Error('Changed or unsafe image: '+d.id);
 if(d.expected!==r.expected||d.notes)changes.push({id:d.id,previous:r.expected,decision:d.expected,notes:d.notes});
 if(d.expected==='Exclude'){excluded.push({original:r,decision:d});continue;}
 if(d.targetCount!==(d.expected==='NonGarment'?0:d.expected==='MultiGarment'?2:1))throw Error('Decision target count mismatch: '+d.id);
 if(d.expected==='MultiGarment'&&(!Array.isArray(d.targetEvidence)||d.targetEvidence.length<2||d.targetEvidence.some(t=>t.kind!=='garment'||!hasTargetDescription(t.description))||new Set(d.targetEvidence.map(t=>t.description.normalize('NFKC').trim().toLowerCase())).size<2)){
  pending.push({original:r,decision:d,reason:'Second distinct garment target needs meaningful description; placeholder is not evidence'});continue;
 }
 const conditions=r.conditions.filter(c=>!['multiGarment','nonGarment'].includes(c));
 if(d.expected==='MultiGarment')conditions.push('multiGarment');if(d.expected==='NonGarment')conditions.push('nonGarment');
 if(!conditions.length)conditions.push('flat');
 accepted.push({...r,expected:d.expected,targetCount:d.targetCount,targetEvidence:d.targetEvidence||[],conditions,humanReviewed:true,reviewed:true,split:null,
  humanReview:{sourceReviewSha256:hash(raw),previousLabel:r.expected,notes:d.notes}});
}
const origins=new Map(accepted.map(r=>[r.id,pilot]));let previousConfirmedUsable=0;
if(manifest.parentCatalogue){
 const parentFile=path.resolve(root,manifest.parentCatalogue);
 if(!parentFile.startsWith(path.join(root,'training')+path.sep)||hash(fs.readFileSync(parentFile))!==manifest.parentCatalogueSha256)throw Error('Parent catalogue changed or unsafe');
 const parent=read(parentFile);if(parent.purpose!=='human-labelled-input-suitability-catalogue')throw Error('Invalid parent catalogue');
 previousConfirmedUsable=parent.items.length;
 for(const r of parent.items){if(hash(fs.readFileSync(path.resolve(path.dirname(parentFile),r.relativePath)))!==r.sha256)throw Error('Parent image changed');accepted.push(structuredClone(r));origins.set(r.id,path.dirname(parentFile));}
}
const registry=read('docs/verification/blind-reserve-registry.json').items;
const normalize=x=>String(x).normalize('NFKC').replace(/<[^>]*>/g,'').replace(/\s+/g,' ').trim().toLowerCase();
const checked=validateSuitabilityRecords(accepted.map(r=>({...r,split:'train'})),{reservedHashes:new Set(registry.map(r=>r.sha256)),reservedAuthors:new Set(registry.map(r=>normalize(r.artist)))});
if(!checked.ready)throw Error(checked.errors.join('\n'));
const out='training/input-suitability-labelled-'+hash(raw).slice(0,12);if(fs.existsSync(out))throw Error('Import exists; refusing overwrite');
fs.mkdirSync(out+'/photos',{recursive:true});
for(const r of accepted){const name=path.basename(r.relativePath);fs.copyFileSync(path.resolve(origins.get(r.id),r.relativePath),out+'/photos/'+name);r.relativePath='photos/'+name;}
const counts=Object.fromEntries(SUITABILITY_LABELS.map(l=>[l,accepted.filter(r=>r.expected===l).length]));
const catalogue={schemaVersion:1,purpose:'human-labelled-input-suitability-catalogue',approvedForTraining:false,sourceReviewSha256:hash(raw),sourceManifestSha256:hash(sourceBytes),
 note:'Human labels imported; splits intentionally unassigned. Grouped partitions and readiness must be verified before any training.',parentCatalogue:manifest.parentCatalogue||null,parentCatalogueSha256:manifest.parentCatalogueSha256||null,items:accepted};
const summary={input:rows.length,userRetained:rows.length-excluded.length,previousConfirmedUsable,confirmedUsable:accepted.length,excluded:excluded.length,pendingEvidence:pending.length,counts,modifiedLabels:changes.filter(r=>r.previous!==r.decision&&r.decision!=='Exclude').length,
 pilotDeficits:Object.fromEntries(SUITABILITY_LABELS.map(l=>[l,Math.max(0,20-counts[l])])),approvedForTraining:false,modelInferencePerformed:false,websiteModel:'v7'};
for(const [name,data]of Object.entries({'catalogue.json':catalogue,'summary.json':summary,'pending-evidence.json':pending,'excluded.json':excluded,'changes.json':changes}))fs.writeFileSync(out+'/'+name,JSON.stringify(data,null,2));
fs.writeFileSync(out+'/original-review.json',raw);
console.log(JSON.stringify({...summary,outputDirectory:path.resolve(out)},null,2));
