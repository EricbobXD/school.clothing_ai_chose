import {categories,dimensions,fitsFor,subtypesFor,occasions,layers} from './garmentSchema.js';
import {themes} from './stylingBrief.js';
import {normalizeProfile} from './profileStore.js';
import {hasBodyReference} from './bodyStyle.js';
export const HISTORY_LIMIT=10;
export const HISTORY_KEY='yixu-outfit-history-v1';
const text=(v,max=4000)=>typeof v==='string'&&v.length<=max;
const record=v=>v&&typeof v==='object'&&!Array.isArray(v);
const strings=v=>Array.isArray(v)&&v.length<=100&&v.every(x=>text(x));
const item=v=>record(v)&&text(v.id,128)&&v.id.length>0&&text(v.name,500)&&categories.includes(v.category)&&/^#[0-9a-f]{6}$/i.test(v.color)
 &&(v.fit==null||fitsFor(v.category).includes(v.fit))&&(v.subtype==null||v.subtype==='未設定'||subtypesFor(v.category,v.subtype).includes(v.subtype))
 &&Object.entries(dimensions).every(([key,values])=>v[key]==null||values.includes(v[key]))
 &&(v.thickness==null||['未設定','適中','輕薄','保暖'].includes(v.thickness))&&(v.layering==null||layers.includes(v.layering))
 &&(v.styleCategory==null||['未設定','男款','女款','中性'].includes(v.styleCategory))&&(v.occasions==null||strings(v.occasions)&&v.occasions.every(x=>occasions.includes(x)))
 &&(v.notes==null||text(v.notes,1000))&&(v.reviewed==null||typeof v.reviewed==='boolean');
export function validHistoryEntry(e){
 try{
  if(!record(e)||![undefined,1,2].includes(e.version)||!text(e.id,128)||!e.id||!text(e.createdAt,50)||!Number.isFinite(Date.parse(e.createdAt))||e.updatedAt!=null&&(!text(e.updatedAt,50)||!Number.isFinite(Date.parse(e.updatedAt))))return false;
  if(e.revision!=null&&(!Number.isSafeInteger(e.revision)||e.revision<1))return false;
  const r=e.result,d=r?.data;
  if(!record(d)||Object.values(d).some(v=>!text(v,1000))||!['晴朗','陰天','下雨','寒冷'].includes(d.weather)||d.temperature===''||!Number.isFinite(Number(d.temperature))||Number(d.temperature)<-30||Number(d.temperature)>50)return false;
  if(!occasions.includes(d.occasion)||!['放鬆自在','俐落自信','溫柔沉靜','活力亮眼'].includes(d.mood)||!['一般情境','室內冷氣','戶外活動'].includes(d.environment))return false;
  if(d.mode!=null&&!['wardrobe','explore'].includes(d.mode)||['customActivity','customStyle'].some(k=>d[k]!=null&&!text(d[k],200)))return false;
  if(d.briefOccasion!=null&&d.briefOccasion!==''&&!occasions.includes(d.briefOccasion)||d.briefTheme!=null&&!['','default',...themes.map(t=>t.name)].includes(d.briefTheme))return false;
  if(['bodyOutline','bodyAxis','bodyReferenceAt','bodyReferenceVersion','colorFamily'].some(k=>d[k]!=null)&&!hasBodyReference(d))return false;
  if(d.colorConstraint!=null&&(d.colorConstraint!=='dark'||d.colorFamily!=='mono'||!hasBodyReference(d)))return false;
  if(d.mode==='explore'&&(r.fixed?.length!==0||r.proposals?.some(p=>p.items?.length!==0||p.pieces?.length<2||p.pieces?.some(x=>x.item!=null))))return false;
  const profile=normalizeProfile(d);if(Object.keys(profile).some(k=>d[k]!==profile[k]))return false;
  if(!record(e.context)||e.context.weather!==d.weather||String(e.context.temperature)!==d.temperature||Object.values(e.context).some(v=>v!==undefined&&!text(v,1000)))return false;
  if(!Array.isArray(r.fixed)||r.fixed.length>12||!r.fixed.every(item)||!Array.isArray(r.proposals)||r.proposals.length!==2)return false;
  return r.proposals.every(p=>record(p)&&['title','description','fit','weather','context'].every(k=>text(p[k]))&&['warnings','limitations','missing','searches','palette'].every(k=>strings(p[k]))&&p.palette.every(c=>/^#[0-9a-f]{6}$/i.test(c))&&Array.isArray(p.items)&&(d.mode==='explore'||p.items.length>0)&&p.items.length<=12&&p.items.every(item)&&new Set(p.items.map(x=>x.id)).size===p.items.length&&r.fixed.every(x=>p.items.some(i=>i.id===x.id))&&Array.isArray(p.pieces)&&p.pieces.length<=12&&p.pieces.every(x=>record(x)&&categories.includes(x.category)&&text(x.label,500)&&(x.item==null||item(x.item)&&p.items.some(i=>i.id===x.item.id))));
 }catch{return false;}
}
export function readOutfitHistory(storage){
 try{storage??=globalThis.localStorage;const entries=JSON.parse(storage.getItem(HISTORY_KEY)||'[]');return Array.isArray(entries)?entries.filter(validHistoryEntry).slice(0,HISTORY_LIMIT).map(e=>({...e,version:2})):[];}catch{return [];}
}
export function packOutfit(result,context,previous){
 const now=new Date().toISOString();
 const entry={version:2,revision:(previous?.revision||0)+1,id:previous?.id||crypto.randomUUID(),createdAt:previous?.createdAt||now,updatedAt:now,context:{...context},result:JSON.parse(JSON.stringify(result,(key,value)=>['blob','url','thumbnail','thumbnailUrl','changed','unavailable'].includes(key)?undefined:value))};
 if(!validHistoryEntry(entry))throw Error('穿搭紀錄格式不完整，無法儲存。');return entry;
}
export function restoreOutfit(entry,wardrobe){
 if(!validHistoryEntry(entry))return null;
 const lookup=new Map(wardrobe.map(item=>[item.id,item]));
 const hydrate=snapshot=>({...snapshot,url:lookup.get(snapshot.id)?.url,thumbnailUrl:lookup.get(snapshot.id)?.thumbnailUrl,unavailable:!lookup.has(snapshot.id),changed:!!lookup.get(snapshot.id)&&Object.keys(snapshot).some(k=>!['processing','prediction','modelAssessment','colorAnalysis'].includes(k)&&JSON.stringify(snapshot[k])!==JSON.stringify(lookup.get(snapshot.id)[k]))});
 return {...entry.result,fixed:entry.result.fixed.map(hydrate),proposals:entry.result.proposals.map(p=>({...p,items:p.items.map(hydrate),pieces:p.pieces.map(piece=>({...piece,item:piece.item?hydrate(piece.item):null}))}))};
}
export function historyApplication(entry){
 if(!validHistoryEntry(entry))throw Error('無法套用損壞的穿搭紀錄。');
 return {briefOccasion:entry.result.data.briefOccasion||'',briefTheme:entry.result.data.briefTheme||'',mode:entry.result.data.mode||'wardrobe',customActivity:entry.result.data.customActivity||'',customStyle:entry.result.data.customStyle||'',profile:normalizeProfile(entry.result.data),environment:entry.result.data.environment,occasion:entry.result.data.occasion,mood:entry.result.data.mood,anchor:entry.result.fixed.map(x=>x.id),context:{weather:entry.context.weather,temperature:''}};
}
