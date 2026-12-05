import {subtypes,subtypesFor,occasions,layers,dimensions,normalizeGarment} from './garmentSchema.js';
export const MAX_BACKUP_BYTES=200*1024*1024;
const MAX_IMAGE_BYTES=5*1024*1024,MAX_TOTAL_BYTES=100*1024*1024;
const choices={styleCategory:['未設定','男款','女款','中性'],category:['未分類','上衣','下身','外套','鞋子','配件'],fit:['未設定','自然','合身','寬鬆','直筒','高腰','低腰','A字','喇叭'],thickness:['未設定','適中','輕薄','保暖'],occasion:['不限',...occasions]};
const defaults={styleCategory:'未設定',category:'未分類',fit:'未設定',thickness:'未設定',occasion:'不限'};
function metadata(item){
  if(typeof item.id!=='string'||!item.id||item.id.length>128||typeof item.name!=='string'||!item.name||item.name.length>500)throw new Error('備份含有無效的衣物名稱或識別碼。');
  if(!/^#[0-9a-f]{6}$/i.test(item.color))throw new Error('備份含有無效的主色。');
  const result={id:item.id,name:item.name,color:item.color,notes:typeof item.notes==='string'?item.notes.slice(0,1000):'',reviewed:Boolean(item.reviewed),colorSource:['manual','image','crop','model','default'].includes(item.colorSource)?item.colorSource:'manual'};
  for(const [field,values] of Object.entries(choices)){
    const value=item[field] ?? defaults[field];
    if(!values.includes(value))throw new Error('備份含有不支援的衣物標籤。');
    result[field]=value;
  }
  if(item.secondaryColor!=null&&!/^#[0-9a-f]{6}$/i.test(item.secondaryColor))throw new Error('備份含有無效輔色。');
  result.secondaryColor=item.secondaryColor || null;
  if(item.occasions!=null&&(!Array.isArray(item.occasions)||item.occasions.some(value=>!occasions.includes(value))))throw new Error('備份含有無效場合。');
  result.occasions=[...new Set(item.occasions || (result.occasion==='不限'?[]:[result.occasion]))];
  if(item.subtype&&item.subtype!=='未設定'&&!subtypesFor(result.category,item.subtype).includes(item.subtype))throw new Error('備份含有無效細分類。');
  result.subtype=item.subtype || '未設定';
  if(item.layering&&!layers.includes(item.layering))throw new Error('備份含有無效套疊角色。');
  result.layering=item.layering || '不可套疊';
  if(item.modelAssessment){
    const a=item.modelAssessment;
    if(!choices.category.includes(a.suggestedCategory)||a.suggestedCategory==='未分類'||!Number.isFinite(a.score)||a.score<0||a.score>1||!Number.isFinite(a.margin)||a.margin<0||a.margin>1||typeof a.accepted!=='boolean'||typeof a.modelVersion!=='string')throw new Error('備份含有無效辨識資訊。');
    result.modelAssessment={suggestedCategory:a.suggestedCategory,score:a.score,margin:a.margin,accepted:a.accepted,modelVersion:a.modelVersion.slice(0,200)};
    if(a.calibrated!=null){if(typeof a.calibrated!=='boolean')throw new Error('備份含有無效校準資訊。');result.modelAssessment.calibrated=a.calibrated;}
    if(a.confidenceReason!=null){if(!['insufficient-calibration-samples','calibration-target-met','no-reliable-threshold','candidate-requires-confirmation'].includes(a.confidenceReason))throw new Error('備份含有無效信心門檻資訊。');result.modelAssessment.confidenceReason=a.confidenceReason;}
    if(a.suggestedSubtype!=null){if(!(subtypes[a.suggestedCategory]||[]).includes(a.suggestedSubtype)||!Number.isFinite(a.subtypeScore)||a.subtypeScore<0||a.subtypeScore>1||typeof a.subtypeAccepted!=='boolean')throw new Error('備份含有無效細分類辨識資訊。');Object.assign(result.modelAssessment,{suggestedSubtype:a.suggestedSubtype,subtypeScore:a.subtypeScore,subtypeAccepted:a.subtypeAccepted});}
  }
  const analysis=item.colorAnalysis;
  if(analysis && Array.isArray(analysis.colors)){
    const colors=analysis.colors.slice(0,2).filter(sample=>/^#[0-9a-f]{6}$/i.test(sample.color)&&Number.isFinite(sample.share)&&sample.share>=0&&sample.share<=1).map(sample=>({color:sample.color,share:sample.share,white:Boolean(sample.white),edgeShare:Number.isFinite(sample.edgeShare)?Math.max(0,Math.min(1,sample.edgeShare)):0,centerShare:Number.isFinite(sample.centerShare)?Math.max(0,Math.min(1,sample.centerShare)):0}));
    result.colorAnalysis={colors,secondary:result.secondaryColor || (/^#[0-9a-f]{6}$/i.test(analysis.secondary || "")?analysis.secondary:null),primary:result.color,reason:['largest-color','white-border-suspected','border-color-suspected','user-crop'].includes(analysis.reason)?analysis.reason:'largest-color'};
  }
  const crop=item.colorCrop;
  if(crop && ['x','y','width','height'].every(field=>Number.isFinite(crop[field])&&crop[field]>=0)&&crop.width>0&&crop.height>0&&crop.x+crop.width<=100&&crop.y+crop.height<=100)result.colorCrop={x:crop.x,y:crop.y,width:crop.width,height:crop.height};
  for(const [field,values] of Object.entries(dimensions)){if(item[field]!=null&&!values.includes(item[field]))throw new Error('備份含有無效衣長、輪廓或腰位。');result[field]=item[field] || '未設定';}
  return normalizeGarment(result);
}
function signatureMatches(bytes,type){
  if(type==='image/png')return [137,80,78,71,13,10,26,10].every((value,i)=>bytes[i]===value);
  if(type==='image/jpeg')return bytes[0]===255&&bytes[1]===216&&bytes[2]===255;
  if(type==='image/webp')return String.fromCharCode(...bytes.slice(0,4))==='RIFF'&&String.fromCharCode(...bytes.slice(8,12))==='WEBP';
  return false;
}
export async function exportWardrobe(items){
  let total=0;const records=[];
  for(const item of items){
    if(!(item.blob instanceof Blob)||item.blob.size>MAX_IMAGE_BYTES)throw new Error('衣物照片無法備份或超過單張限制。');
    total+=item.blob.size;if(total>MAX_TOTAL_BYTES)throw new Error('單次備份照片總量目前最多 100 MB，此衣櫥已超過限制。');
    const bytes=new Uint8Array(await item.blob.arrayBuffer());
    if(!signatureMatches(bytes,item.blob.type))throw new Error('衣櫥含有無法備份的圖片格式。');
    let binary='';for(let i=0;i<bytes.length;i+=8192)binary+=String.fromCharCode(...bytes.subarray(i,i+8192));
    records.push({...metadata(item),image:{type:item.blob.type,data:btoa(binary)}});
  }
  return JSON.stringify({format:'yixu-wardrobe',version:2,exportedAt:new Date().toISOString(),items:records});
}
export function parseWardrobeBackup(text){
  if(new Blob([text]).size>MAX_BACKUP_BYTES)throw new Error('備份檔過大，最大 200 MB。');
  let backup;try{backup=JSON.parse(text);}catch{throw new Error('無法讀取備份，請選擇衣序匯出的 JSON 檔。');}
  if(backup?.format!=='yixu-wardrobe'||![1,2].includes(backup.version)||!Array.isArray(backup.items))throw new Error('不支援的備份格式或版本。');
  let total=0;const seen=new Set();
  return backup.items.map(item=>{
    if(!item||typeof item!=='object')throw new Error('備份衣物資料不完整。');
    const record=metadata(item);if(seen.has(record.id))throw new Error('備份含有重複的衣物識別碼。');seen.add(record.id);
    const image=item.image;
    if(!image||!['image/png','image/jpeg','image/webp'].includes(image.type)||typeof image.data!=='string'||image.data.length>Math.ceil(MAX_IMAGE_BYTES/3)*4||!image.data.length||image.data.length%4!==0||!/^[A-Za-z0-9+/]*={0,2}$/.test(image.data))throw new Error('備份含有無效或過大的圖片。');
    let binary;try{binary=atob(image.data);}catch{throw new Error('備份圖片已損毀。');}
    const bytes=Uint8Array.from(binary,char=>char.charCodeAt(0));total+=bytes.length;
    if(bytes.length>MAX_IMAGE_BYTES||total>MAX_TOTAL_BYTES||!signatureMatches(bytes,image.type))throw new Error('圖片格式錯誤或備份照片總量超過 100 MB。');
    return {...record,blob:new Blob([bytes],{type:image.type}),processing:{classification:'imported',backgroundRemoval:'not-configured'}};
  });
}
export function planWardrobeImport(existing,incoming){
  const ids=new Set(existing.map(item=>item.id));
  return {items:incoming.filter(item=>!ids.has(item.id)),skipped:incoming.filter(item=>ids.has(item.id)).length};
}
