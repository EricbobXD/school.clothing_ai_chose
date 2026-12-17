import {readBodyReference,bodyReferenceData} from './bodyStyle.js';
import PinnedItems from './PinnedItems.jsx';
import StudioFields from './StudioFields.jsx';
import MobileGenerate from './MobileGenerate.jsx';
import ProfileSettings from './ProfileSettings.jsx';
import ClosetManagement from './ClosetManagement.jsx';
import TaskMessage from './TaskMessage.jsx';
import useTaskMessages from './useTaskMessages.js';
import useRouteScroll from './useRouteScroll.js';
import {generationIssue} from './taskMessages.js';
import NavigationShell from './NavigationShell.jsx';
import OutfitHistoryPage from './OutfitHistoryPage.jsx';
import NewsPage from './NewsPage.jsx';
import {flushSync} from 'react-dom';
import {mutateHistory} from './historyTransactions.js';
import {templateConditions} from './occasionTemplates.js';
import ItemEditor from './ItemEditor.jsx';
import Results from './Results.jsx';
import {APP_VERSION,MODEL_VERSION} from './version.js';

import {buildInspiration,resolveStyleColorData} from './stylingBrief.js';

import {ensureThumbnail,makeThumbnail} from './imageThumbnail.js';
import {inspectPhoto,assertPhotoDimensions} from './photoLimits.js';
import BatchImportProgress from './BatchImportProgress.jsx';
import {runPhotoBatch} from './batchImport.js';
import BulkGarmentDialog from './BulkGarmentDialog.jsx';
import {searchGarments,organizationFilters} from './closetOrganization.js';
import TrashPage from './TrashPage.jsx';
import {restoreApplicationSettings} from './applicationBackup.js';
import {readOutfitHistory,packOutfit,restoreOutfit,historyApplication,HISTORY_KEY} from './outfitHistory.js';
import ClassificationReviewDialog from './ClassificationReviewDialog.jsx';
import {confirmedClassificationBatch} from './classificationReview.js';
import {installErrorFeedback} from './errorFeedback.js';
import {readProfile,writeProfile,PROFILE_DEFAULTS,profileImpact} from './profileStore.js';
import {fillMissingAccent} from './garmentColors.js';
import {categories,normalizeGarment} from './garmentSchema.js';
import { useEffect, useRef, useState } from 'react';
import { buildRecommendation,replaceRecommendationItem } from './recommendations.js';
import ReplacementDialog from './ReplacementDialog.jsx';
import { loadWardrobe, saveItems, saveReviewedItems, patchItem, moveToTrash, restoreTrash, mergeImportedItems, patchItemsBatch,cacheThumbnail } from './wardrobeStore.js';
import { prepareGarment } from './garmentProcessing.js';
import { outfitEligibility } from './outfitEligibility.js';
import WardrobePicker from './WardrobePicker.jsx';
import AddGarmentsDialog from './AddGarmentsDialog.jsx';
import FeedbackPage from './FeedbackPage.jsx';
import {planWardrobeImport} from './wardrobeBackup.js';
const routeFromHash=()=>({ '#outfits':'outfits','#closet':'closet','#about':'support','#feedback':'support','#support':'support','#profile':'profile','#trash':'trash','#news':'news'}[window.location.hash] || 'studio');



export default function App({ classifier } = {}) {
  useEffect(()=>installErrorFeedback(),[]);
  const [wardrobe, setWardrobe] = useState([]);
  const [page,setPage]=useState(routeFromHash);
  const [closetFilter,setClosetFilter]=useState("全部");
  const [closetQuery,setClosetQuery]=useState(''),[organizationFilter,setOrganizationFilter]=useState('all'),[selectionMode,setSelectionMode]=useState(false),[selectedIds,setSelectedIds]=useState([]),[bulkOpen,setBulkOpen]=useState(false),[activeEdit,setActiveEdit]=useState(null),[organizationNotice,setOrganizationNotice]=useState('');
  const matchingItems=searchGarments(wardrobe,{query:closetQuery,category:closetFilter,filter:organizationFilter});
  const activeRecord=wardrobe.find(x=>x.id===activeEdit?.id);
  const organizedItems=activeRecord&&!matchingItems.some(x=>x.id===activeRecord.id)?[...matchingItems,activeRecord]:matchingItems;
  const selectedItems=wardrobe.filter(x=>selectedIds.includes(x.id));
  function toggleSelected(id){setSelectedIds(ids=>ids.includes(id)?ids.filter(x=>x!==id):[...ids,id]);}

  useEffect(()=>{const change=()=>{routeScroll.remember();const update=()=>flushSync(()=>setPage(routeFromHash()));if(document.startViewTransition&&!matchMedia('(prefers-reduced-motion: reduce)').matches){const transition=document.startViewTransition(update);transition.ready.catch(()=>{});transition.finished.catch(()=>{});}else update();};window.addEventListener("hashchange",change);return()=>window.removeEventListener("hashchange",change);},[]);
  const [loading,setLoading]=useState(true);
  const routeScroll=useRouteScroll(page,loading);
  const [saving,setSaving]=useState(false);
  const [clearMode,setClearMode]=useState(false);
  const [lastRemoved,setLastRemoved]=useState(null);
  const [anchor, setAnchor] = useState([]);
  const [picking,setPicking]=useState(false),[weatherReset,setWeatherReset]=useState(0);
  const [initialProfile]=useState(()=>(()=>{try{return readProfile(window.localStorage);}catch{return {...PROFILE_DEFAULTS};}})());
  const [bodyReference,setBodyReference]=useState(()=>{try{return readBodyReference(window.localStorage);}catch{return null;}});
  useEffect(()=>{const refresh=()=>{try{setBodyReference(readBodyReference(window.localStorage));}catch{setBodyReference(null);}};window.addEventListener('storage',refresh);window.addEventListener('focus',refresh);return()=>{window.removeEventListener('storage',refresh);window.removeEventListener('focus',refresh);};},[]);
  const [shape,setShape]=useState(initialProfile.shape);
  const [styleRange,setStyleRange]=useState(initialProfile.styleRange);
  const [thermal,setThermal]=useState(initialProfile.thermal),[wear,setWear]=useState(initialProfile.wear),[environment,setEnvironment]=useState('一般情境');
  const [height,setHeight]=useState(initialProfile.height);
  const [uploading, setUploading] = useState(false);
  const [uploadProgress,setUploadProgress]=useState(null),[uploadReport,setUploadReport]=useState(null),[uploadStopping,setUploadStopping]=useState(false);
  const uploadController=useRef(null);
  const {messages,publish,clearTask,toast,dismissToast}=useTaskMessages(page);
  function setStatus(text,options={}){publish(text,{kind:'error',...options});}
  function setGenerationStatus(text,options={}){publish(text,{task:'generation',kind:'error',...options});}
  const [result, setResult] = useState(null);
  const [temporaryProfile,setTemporaryProfile]=useState(false);
  const [outfitHistory,setOutfitHistory]=useState(()=>readOutfitHistory());
  const [historyIndex,setHistoryIndex]=useState(0);
  const [historyError,setHistoryError]=useState('');
  const selectedHistoryId=useRef(null);selectedHistoryId.current=(outfitHistory[historyIndex]||outfitHistory[0])?.id;
  const [historyPending,setHistoryPending]=useState(null);
  const [replacementTarget,setReplacementTarget]=useState(null);
  const [occasion,setOccasion]=useState('日常出門'),[mood,setMood]=useState('放鬆自在');
  const [mode,setMode]=useState('wardrobe'),[customActivity,setCustomActivity]=useState(''),[customStyle,setCustomStyle]=useState('');
  const [context,setContext]=useState({weather:"晴朗",temperature:""});
  const [adding,setAdding]=useState(false);
  const [reviewIds,setReviewIds]=useState([]);
  const [profileStored,setProfileStored]=useState(true),[profileJustSaved,setProfileJustSaved]=useState(false);
  const previousProfile=useRef(JSON.stringify(initialProfile));
  const personal={height,thermal,wear,shape,styleRange};
  const impact=profileImpact({...personal,shape:'自然'},environment);
  const profileIsDefault=Object.entries(PROFILE_DEFAULTS).every(([key,value])=>personal[key]===value);
  const heightValid=height===''||(Number.isFinite(Number(height))&&Number(height)>=80&&Number(height)<=250);
  useEffect(()=>{
    setProfileJustSaved(false);
    if(temporaryProfile||!heightValid)return;
    const serialized=JSON.stringify({height,thermal,wear,shape,styleRange}),changed=serialized!==previousProfile.current;
    let saved=false;try{saved=writeProfile(window.localStorage,{height,thermal,wear,shape,styleRange});}catch{}
    setProfileStored(saved);
    if(saved){previousProfile.current=serialized;if(changed){setProfileJustSaved(true);const timer=setTimeout(()=>setProfileJustSaved(false),2200);return()=>clearTimeout(timer);}}
  },[height,thermal,wear,shape,styleRange,heightValid,temporaryProfile]);
  function restoreProfile(){setTemporaryProfile(false);setStyleRange(PROFILE_DEFAULTS.styleRange);setHeight(PROFILE_DEFAULTS.height);setThermal(PROFILE_DEFAULTS.thermal);setWear(PROFILE_DEFAULTS.wear);setShape(PROFILE_DEFAULTS.shape);invalidate();}

  const weatherReady=context.temperature!=="" && Number.isFinite(Number(context.temperature));
  const eligibility=outfitEligibility(wardrobe,{...context,styleRange,mode},anchor);
  const busy=loading||uploading||saving;
  function focusWeather(){document.querySelector('.weather-location')?.scrollIntoView({behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth',block:'center'});document.querySelector('.weather-location input')?.focus();}

  function changeForm(event){const {name,value}=event.target;if(name==='occasion')setOccasion(value);if(name==='mood')setMood(value);if(name==="weather"||name==="temperature")setContext(current=>({...current,[name]:value,location:undefined,time:undefined}));if(name==="styleRange")setStyleRange(value);if(name==="thermal")setThermal(value);if(name==="wear")setWear(value);if(name==="environment")setEnvironment(value);if(name==="shape")setShape(value);if(name==="height")setHeight(value);invalidate();}
  const formRef = useRef(null), dialogRef = useRef(null);
  const epochRef = useRef(0), urlsRef = useRef(new Set());
  const wardrobeChannel=useRef(null),writeQueue=useRef(Promise.resolve());
  useEffect(() => {
    let active=true;
    loadWardrobe().then(async stored=>{
      const items=[];
      for(const item of stored){if(!active)return;items.push(await fillMissingAccent(normalizeGarment(item)));}
      if(!active)return;
      const changed=items.filter((item,index)=>item!==stored[index]);
      if(changed.length)try{await saveItems(changed);}catch{if(active)setStatus('衣物資料已整理，但無法儲存；請確認本機儲存空間。');}

      if(!active) return;
      setWardrobe(items.map(item=>attachItemUrls(item)));
    }).catch(()=>{if(active)setStatus('無法讀取本機衣櫥，請確認瀏覽器允許網站儲存資料。');}).finally(()=>{if(active)setLoading(false);});
    return ()=>{active=false;epochRef.current++;uploadController.current?.abort();urlsRef.current.forEach(url=>URL.revokeObjectURL(url));urlsRef.current.clear();};
  }, []);
  useEffect(()=>{
    if(loading)return;let active=true;
    (async()=>{for(const source of wardrobe){if(!active)return;if(source.thumbnail instanceof Blob)continue;await new Promise(resolve=>setTimeout(resolve,0));if(!active)return;
      const derived=await ensureThumbnail(source);if(!active)return;if(!(derived.thumbnail instanceof Blob))continue;
      try{const cached=await cacheThumbnail(source.id,derived.thumbnail);if(!active)return;if(cached)setWardrobe(current=>current.map(item=>item.id===source.id?attachItemUrls({...item,thumbnail:derived.thumbnail},item):item));}catch{ /* Optional cache failure must not hide existing garments. */ }
    }})();return()=>{active=false;};
  },[loading]);
  function invalidate() { clearTask('generation');if (result) { setResult(null); setGenerationStatus('設定已變更，請重新產生穿搭提案。',{kind:'info'}); } }
  function release(url) { URL.revokeObjectURL(url); urlsRef.current.delete(url); }
  function attachItemUrls(item,prior){
    const url=prior?.url||URL.createObjectURL(item.blob);urlsRef.current.add(url);
    const thumbnailUrl=prior?.thumbnailUrl||(item.thumbnail instanceof Blob?URL.createObjectURL(item.thumbnail):undefined);if(thumbnailUrl)urlsRef.current.add(thumbnailUrl);
    return {...item,url,thumbnailUrl};
  }
  async function processPhotoEntries(entries,manual=false){
    if(uploadController.current)return;
    const controller=new AbortController(),epoch=epochRef.current;uploadController.current=controller;
    setUploading(true);setUploadStopping(false);setUploadReport(null);setUploadProgress({total:entries.length,completed:0,saved:0,failed:0});
    try{
      const report=await runPhotoBatch({entries,prepare:(file,options)=>prepareGarment(file,manual?null:classifier,options),persist:item=>saveItems([item]),signal:controller.signal,
        onProgress:progress=>{if(epoch===epochRef.current)setUploadProgress(progress);},
        onSaved:item=>{if(epoch!==epochRef.current)return;const record=attachItemUrls(item);setWardrobe(current=>[...current,record]);wardrobeChannel.current?.postMessage('updated');}
      });
      if(epoch!==epochRef.current)return;
      setUploadReport(report);invalidate();
      if(report.saved.length)setReviewIds(report.saved.map(item=>item.id));
      setStatus(report.failed.length?'部分照片未加入，請查看照片處理結果。':report.cancelled?'已停止，已加入衣物會保留。':'照片已逐件儲存，請確認分類。',{kind:report.failed.length?'error':'info'});
    }catch{if(epoch===epochRef.current)setStatus('照片批次處理中斷；已儲存衣物會保留，請重新整理後核對。');}
    finally{if(epoch===epochRef.current){setUploading(false);setUploadStopping(false);}uploadController.current=null;}
  }
  function addFiles(event,manual=false){const files=[...event.target.files];event.target.value='';if(files.length)processPhotoEntries(files,manual);}
  async function removeItem(id) {
    setSaving(true);
    try {await moveToTrash([id]);setLastRemoved(id);const item=wardrobe.find(item=>item.id===id);if(item){release(item.url);if(item.thumbnailUrl)release(item.thumbnailUrl);}setWardrobe(current=>current.filter(item=>item.id!==id));wardrobeChannel.current?.postMessage('updated');setAnchor(current=>current.filter(value=>value!==id));invalidate();}
    catch(error) {setStatus(error.message||'刪除失敗，衣物仍保留，請重試。');throw error;} finally {setSaving(false);}
  }
  async function restoreRemoved(id){
    setSaving(true);try{const original=await restoreTrash(id),item=await ensureThumbnail(original);if(item.thumbnail&&!original.thumbnail)try{await cacheThumbnail(id,item.thumbnail);}catch{}const record=attachItemUrls(item);setWardrobe(current=>[...current,record]);setLastRemoved(null);wardrobeChannel.current?.postMessage('updated');setStatus('衣物已復原，原分類與標籤已保留。',{kind:'info'});return true;}
    catch{setStatus('復原失敗，請確認衣櫥是否已有相同衣物後重試。');return false;}finally{setSaving(false);}
  }
  async function confirmClassifications(drafts){
    const items=wardrobe.filter(item=>reviewIds.includes(item.id));
    setSaving(true);
    try{
      const confirmed=confirmedClassificationBatch(items,drafts);
      const saved=await saveReviewedItems(confirmed,Object.values(drafts).map(x=>({id:x.id,revision:x.revision||0})));
      const byId=new Map(saved.map(item=>[item.id,item]));
      setWardrobe(current=>current.map(item=>byId.has(item.id)?{...byId.get(item.id),url:item.url,thumbnailUrl:item.thumbnailUrl}:item));
      setReviewIds([]);invalidate();setStatus('已確認分類並儲存至本機衣櫥。',{kind:'info'});return true;
    }catch(error){setStatus('分類確認未儲存：'+(error.code==='FIELD_CONFLICT'?error.message:'請重試。'));return false;}
    finally{setSaving(false);}
  }
  function updateItem(id,patch,options) {
    const task=writeQueue.current.catch(()=>{}).then(async()=>{
      try {const saved=await patchItem(id,patch,options);setWardrobe(current=>current.map(item=>item.id===id?{...saved,url:item.url,thumbnailUrl:item.thumbnailUrl}:item));wardrobeChannel.current?.postMessage('updated');invalidate();return true;}
      catch(error) {if(error.code==='FIELD_CONFLICT'){setWardrobe(current=>current.map(item=>item.id===id?{...error.current,url:item.url,thumbnailUrl:item.thumbnailUrl}:item));throw error;}setStatus('修改未儲存成功，衣物可能已在其他分頁移除；請重試。');return false;}
    });writeQueue.current=task;return task;
  }
  useEffect(()=>{
    if(!('BroadcastChannel' in window))return;
    const channel=new BroadcastChannel('yixu-wardrobe-updates');wardrobeChannel.current=channel;
    channel.onmessage=async()=>{try{const stored=await loadWardrobe();setWardrobe(current=>{const old=new Map(current.map(x=>[x.id,x]));const ids=new Set(stored.map(x=>x.id));for(const item of current)if(!ids.has(item.id)){release(item.url);if(item.thumbnailUrl)release(item.thumbnailUrl);}return stored.map(x=>attachItemUrls(x,old.get(x.id)));});setStatus('其他分頁已更新衣物資料，這裡已同步。',{kind:'info'});}catch{setStatus('其他分頁資料同步失敗，請重新整理。');}};
    return()=>{channel.close();wardrobeChannel.current=null;};
  },[]);
  useEffect(()=>{const sync=event=>{if(event.key===HISTORY_KEY){const next=readOutfitHistory(),selected=selectedHistoryId.current;setOutfitHistory(next);setHistoryIndex(Math.max(0,next.findIndex(x=>x.id===selected)));}};window.addEventListener('storage',sync);return()=>window.removeEventListener('storage',sync);},[]);
  useEffect(()=>{if(!historyPending)return;const warn=event=>{event.preventDefault();event.returnValue='';};window.addEventListener('beforeunload',warn);return()=>window.removeEventListener('beforeunload',warn);},[historyPending]);
  async function storeHistory(operation){
    try{const next=await mutateHistory(operation);setOutfitHistory(next);if(operation.entry)setHistoryIndex(Math.max(0,next.findIndex(x=>x.id===operation.entry.id)));setHistoryError('');setHistoryPending(null);return true;}
    catch(error){setHistoryError(error.code==='HISTORY_CONFLICT'?error.message:'未儲存草稿：這次變更尚未保存，重新整理或關閉網頁會遺失。請釋放儲存空間後重試。');setHistoryPending(error.code==='HISTORY_CONFLICT'?null:operation);return false;}
  }
  function applyHistory(entry){
    const next=historyApplication(entry);setTemporaryProfile(true);
    setMood(next.mood);setOccasion(next.occasion);setMode(next.mode);setCustomActivity(next.customActivity);setCustomStyle(next.customStyle);setContext(next.context);setWeatherReset(v=>v+1);
    setThermal(next.profile.thermal);setWear(next.profile.wear);setShape(next.profile.shape);setStyleRange(next.profile.styleRange);setHeight(next.profile.height);setEnvironment(next.environment);
    setAnchor(next.anchor.filter(id=>wardrobe.some(x=>x.id===id)));
    for(const name of ['occasion','mood'])formRef.current.elements.namedItem(name).value=next[name];
    setResult(null);window.location.hash='studio';setGenerationStatus('已套用本次條件，長期偏好未改動。歷史天氣未啟用，請重新設定天氣。',{kind:'info',actions:['weather']});
  }
  function returnToPersonal(){const p=readProfile(localStorage);setThermal(p.thermal);setWear(p.wear);setShape(p.shape);setStyleRange(p.styleRange);setHeight(p.height);setTemporaryProfile(false);invalidate();}
  async function importBackup(records,application,options={}) {
    setSaving(true);
    const plan=planWardrobeImport(wardrobe,records),added=[];
    try {
      for(const item of plan.items){
        await inspectPhoto(item.blob);const url=URL.createObjectURL(item.blob);
        try{const image=new Image();image.src=url;await image.decode();assertPhotoDimensions({width:image.naturalWidth,height:image.naturalHeight});const thumbnail=await makeThumbnail(image);added.push({...item,url,thumbnail});}
        catch(error){URL.revokeObjectURL(url);throw error;}
      }
      const committed=await mergeImportedItems(added),committedIds=new Set(committed.map(x=>x.id));
      for(let i=added.length-1;i>=0;i--)if(!committedIds.has(added[i].id)){URL.revokeObjectURL(added[i].url);added.splice(i,1);}
      added.forEach(item=>urlsRef.current.add(item.url));
      setWardrobe(current=>[...current,...added.filter(x=>!current.some(old=>old.id===x.id)).map(item=>attachItemUrls(item,{url:item.url}))]);invalidate();
      wardrobeChannel.current?.postMessage('updated');
      let settingsError;
      if(application&&(options.profile||options.history)){
        try{const restored=restoreApplicationSettings(application,{...options,history:false});
          if(options.profile){setTemporaryProfile(false);setThermal(restored.profile.thermal);setWear(restored.profile.wear);setShape(restored.profile.shape);setStyleRange(restored.profile.styleRange);setHeight(restored.profile.height);}
          if(options.history){const merged=await mutateHistory({kind:'merge',entries:application.history});setOutfitHistory(merged);setHistoryIndex(0);}
        }catch(error){settingsError=error.message;}
      }
      return {added:added.length,skipped:records.length-added.length,settingsError};
    }catch(error){added.forEach(item=>URL.revokeObjectURL(item.url));throw Error(error?.message||'備份照片無法讀取，衣物未匯入。');}
    finally{setSaving(false);}
  }
  async function generate(event) {
    event.preventDefault();
    if(mode==='explore'&&!bodyReference){setGenerationStatus('探索新風格需先到個人設定完成鏡頭比例參考，並按「套用比例與配色」。');return;}
    const issue=generationIssue({heightValid,weatherReady,busy,eligibility});
    if(issue){publish(issue.text,issue);return;}
    clearTask('generation');
    const raw=Object.fromEntries(new FormData(formRef.current));
    const data=Object.fromEntries(['occasion','mood','weather','temperature','environment','height','thermal','wear','shape','styleRange','mode','customActivity','customStyle'].map(k=>[k,String(raw[k]??'')]));
    Object.assign(data,bodyReferenceData(bodyReference));
    Object.assign(data,resolveStyleColorData(data));
    const fixed = mode==='explore'?[]:anchor.map(id=>wardrobe.find(item=>item.id===id)).filter(Boolean);
    if(context.location){data.location=context.location;data.weatherTime=context.time;}
    const check=outfitEligibility(wardrobe,data,anchor);
    if(!check.canGenerate){setResult(null);const issue=generationIssue({heightValid,weatherReady,busy:false,eligibility:check});publish(issue.text,issue);return;}
    let generated;try{generated={data,fixed,proposals:[0,1].map(variant => (mode==='explore'?buildInspiration(data,variant):buildRecommendation(data,fixed,variant,wardrobe)))};}catch(error){setGenerationStatus('無法產生穿搭：'+error.message);return;}
    setResult(generated);
    let entry;try{entry=packOutfit(generated,context);}catch(error){setGenerationStatus('無法保存這次搭配：'+error.message);return;}
    setOutfitHistory([entry,...outfitHistory].slice(0,10));setHistoryIndex(0);setSaving(true);
    try{await storeHistory({kind:'insert',entry});}finally{setSaving(false);}
    window.location.hash='outfits';
    clearTask('generation');
  }
  async function reset() {
    clearTask('reset');
    if(clearMode){
      setSaving(true);
      try {await moveToTrash();setLastRemoved(null);wardrobeChannel.current?.postMessage('updated');wardrobe.forEach(item=>{release(item.url);if(item.thumbnailUrl)release(item.thumbnailUrl);});setWardrobe([]);setAnchor([]);setResult(null);setStatus('衣物已移至回收區，可從垃圾桶復原。',{kind:'info'});dialogRef.current.close();}
      catch(error) {publish(error.code==='TRASH_FULL'?error.message:'清空失敗，衣櫥仍保留，請重試。',{task:'reset',kind:'error'});}finally{setSaving(false);}
      return;
    }
    setMood('放鬆自在');setOccasion('日常出門');setMode('wardrobe');setCustomActivity('');setCustomStyle('');setAnchor([]);setResult(null);setContext({weather:'晴朗',temperature:''});setEnvironment('一般情境');setWeatherReset(value=>value+1);for(const name of ['occasion','mood']){const field=formRef.current.elements.namedItem(name);field.selectedIndex=0;}
    clearTask('generation');setGenerationStatus('已重置今天的設定，衣櫥已保留。',{kind:'info'});dialogRef.current.close();
  }

return (<>
{bulkOpen&&<BulkGarmentDialog items={selectedItems} onClose={()=>setBulkOpen(false)} onApply={async(expected,draft)=>{setSaving(true);try{await writeQueue.current;const updated=await patchItemsBatch(expected,draft),byId=new Map(updated.map(x=>[x.id,x]));setWardrobe(current=>current.map(x=>byId.has(x.id)?{...byId.get(x.id),url:x.url,thumbnailUrl:x.thumbnailUrl}:x));setSelectedIds([]);setSelectionMode(false);setOrganizationNotice('已儲存 '+updated.length+' 件變更'+(draft.category?'；修改分類的衣物請重新確認。':'，分類確認狀態保留。'));wardrobeChannel.current?.postMessage('updated');invalidate();setStatus('已批次儲存 '+updated.length+' 件衣物；修改分類的衣物仍須確認。',{kind:'info'});}finally{setSaving(false);}}}/>}
{replacementTarget&&(()=>{const entry=replacementTarget.entrySnapshot||outfitHistory.find(e=>e.id===replacementTarget.entryId);if(!entry)return null;const saved=restoreOutfit(entry,wardrobe);const selected=saved.proposals[replacementTarget.proposalIndex].items;return <ReplacementDialog error={historyError} target={replacementTarget.item} selected={selected} wardrobe={wardrobe} styleRange={saved.data.styleRange} onClose={()=>setReplacementTarget(null)} onSelect={async id=>{try{
 const current=selected; // Preserve historical snapshots of every unchanged garment.
 const proposal=replaceRecommendationItem(saved.data,current,replacementTarget.item.id,id,wardrobe,saved.fixed.map(x=>x.id));
 proposal.title=saved.proposals[replacementTarget.proposalIndex].title;
 const proposals=[...saved.proposals];proposals[replacementTarget.proposalIndex]=proposal;
 const updated=packOutfit({...saved,proposals},entry.context,entry);
 if(await storeHistory({kind:'replace',entry:updated,expectedRevision:entry.revision||0,expectedUpdatedAt:entry.updatedAt||entry.createdAt})){setReplacementTarget(null);publish('已更新這次穿搭與紀錄。',{task:'history',kind:'info'});}
 }catch(error){setHistoryError('無法更換：'+error.message);}}}/>;})()}
{adding && <AddGarmentsDialog onFiles={addFiles} onClose={()=>setAdding(false)} />}
{reviewIds.length>0&&<ClassificationReviewDialog items={wardrobe.filter(item=>reviewIds.includes(item.id))} onConfirm={confirmClassifications} onClose={()=>{if(!saving)setReviewIds([]);}} />}
{picking && <WardrobePicker items={wardrobe} selected={anchor} onConfirm={ids=>{setAnchor(ids);invalidate();}} onUpdate={updateItem} disabled={saving} onClose={()=>setPicking(false)} />}
<NavigationShell page={page} wardrobe={wardrobe} onFindGarment={item=>{routeScroll.resetCloset();if(page==='closet')window.scrollTo({top:0,behavior:'instant'});setClosetQuery(item.name);setClosetFilter('全部');setOrganizationFilter('all');window.location.hash='closet';}} onReset={()=>{setClearMode(false);dialogRef.current.showModal();}} disabled={uploading||saving||loading}/>

<nav className="mobile-tab-bar" aria-label="手機主要導覽"><a href="#studio" aria-current={page==="studio"?"page":undefined}><span aria-hidden="true">✦</span>搭配設定</a><a href="#closet" aria-current={page==="closet"?"page":undefined}><span aria-hidden="true">▦</span>衣櫥</a><a href="#outfits" aria-current={page==="outfits"?"page":undefined}><span aria-hidden="true">◇</span>穿搭紀錄</a></nav><main data-page={page}>{page==='closet'&&<BatchImportProgress busy={uploading} progress={uploadProgress} report={uploadReport} stopping={uploadStopping} onCancel={()=>{setUploadStopping(true);uploadController.current?.abort();}} onRetry={()=>processPhotoEntries(uploadReport.failed)} onResume={()=>processPhotoEntries(uploadReport.remaining)} onReview={()=>setReviewIds(uploadReport.saved.map(x=>x.id).filter(id=>wardrobe.some(x=>x.id===id)))} onDismiss={()=>{setUploadReport(null);setUploadProgress(null);}}/>}{page==='closet'&&lastRemoved&&<div className="undo-removal" role="status"><span>衣物已移至回收區</span><button type="button" className="quiet" disabled={busy} onClick={()=>restoreRemoved(lastRemoved)}>復原剛才衣物</button><button type="button" className="quiet" aria-label="關閉復原提示" onClick={()=>setLastRemoved(null)}>×</button></div>}
{page==='closet'&&!loading&&wardrobe.some(item=>!item.reviewed&&(item.modelAssessment||item.processing))&&<aside className="classification-pending"><span>有 {wardrobe.filter(item=>!item.reviewed&&(item.modelAssessment||item.processing)).length} 件衣物尚未確認分類</span><button type="button" className="quiet" disabled={busy} onClick={()=>setReviewIds(wardrobe.filter(item=>!item.reviewed&&(item.modelAssessment||item.processing)).map(item=>item.id))}>檢查分類</button></aside>}
<div hidden={page!=="studio"&&page!=="profile"}>

{styleRange!=="不限"&&<p className="style-range-notice">目前選擇「{styleRange}」：只從已標記且符合範圍的衣物搭配。若缺少選項，請到衣櫥設定衣物款式；未設定不代表男款或女款。</p>}<div className={"workspace dashboard"+(page==='profile'?' profile-route':'')} id="studio"><form id="styling-form" noValidate ref={formRef} onSubmit={event=>{if(page==='profile')event.preventDefault();else generate(event);}} onChange={changeForm}>
<StudioFields conditions={{occasion,mood,environment,customActivity,customStyle,mode}} context={context} weatherReset={weatherReset} onTemplate={id=>{const next=templateConditions(id);setOccasion(next.occasion);setMood(next.mood);setEnvironment(next.environment);setCustomActivity(next.customActivity);setCustomStyle(next.customStyle);invalidate();}} onMode={value=>{setMode(value);invalidate();}} onActivity={setCustomActivity} onStyle={value=>{setCustomStyle(value);invalidate();}} onWeather={data=>{setContext(data);invalidate();}}/><ProfileSettings visible={page==='profile'} values={personal} temporaryProfile={temporaryProfile} onSaveTemporary={()=>setTemporaryProfile(false)} onReturn={returnToPersonal} wardrobe={wardrobe} loading={loading} mode={mode} onShape={value=>{setShape(value);invalidate();}} impact={impact} heightValid={heightValid} profileStored={profileStored} profileJustSaved={profileJustSaved} profileIsDefault={profileIsDefault} onReset={restoreProfile} bodyReference={bodyReference} onBodyReference={value=>{setBodyReference(value);invalidate();}}/>
{mode==='wardrobe'&&<PinnedItems disabled={busy} ids={anchor} wardrobe={wardrobe} onRemove={id=>{setAnchor(current=>current.filter(x=>x!==id));invalidate();}} onEdit={()=>setPicking(true)}/>}
{mode==='explore'&&!bodyReference&&<p className="body-reference-required">探索配色靈感需先完成比例參考。<a href="#profile">前往個人設定 →</a></p>}<section className="generation-actions" aria-label="生成穿搭"><a className="quiet" href="#profile">調整個人偏好</a>{mode!=='explore'&&<><button type="button" className="quiet" disabled={busy} onClick={()=>setPicking(true)}>指定單品{anchor.length?` · ${anchor.length} 件`:''}</button>{anchor.length>0&&<button type="button" className="quiet" onClick={()=>{setAnchor([]);invalidate();}}>取消指定</button>}</>}<button id="studio-generate" type="submit" className="primary" disabled={busy}>{saving?'儲存中…':mode==='explore'?'產生風格靈感':'生成穿搭'}</button><TaskMessage className="generation-message" message={messages.generation} onAction={action=>{if(action==='weather')focusWeather();else if(action==='selection')setPicking(true);}}/></section></form>{page==='studio'&&<MobileGenerate disabled={busy} label={saving?'儲存中…':mode==='explore'?'產生風格靈感':'生成穿搭'}/>}
</div>

</div>
{page==='outfits'&&<OutfitHistoryPage notice={messages.history} entries={outfitHistory} index={historyIndex} onSelect={setHistoryIndex} wardrobe={wardrobe} error={historyError} pending={historyPending} onRetry={()=>storeHistory(historyPending)} onReload={()=>{setOutfitHistory(readOutfitHistory());setHistoryError('');}} onApply={applyHistory} onReplace={historyPending?undefined:(item,proposalIndex,entry)=>{setHistoryError('');setReplacementTarget({item,proposalIndex,entryId:entry.id,entrySnapshot:entry});}}/>}

{page==='trash'&&<TrashPage disabled={busy} onChanged={async()=>{const stored=await loadWardrobe();setWardrobe(current=>{const old=new Map(current.map(x=>[x.id,x]));return stored.map(x=>attachItemUrls(x,old.get(x.id)));});setLastRemoved(null);wardrobeChannel.current?.postMessage('updated');}}/>}{page==='closet'&&<section className="closet-page"><TaskMessage className="closet-message" message={messages.closet?.kind==='error'?messages.closet:null}/><div className="closet-toolbar"><h1 className="visually-hidden">我的衣櫥</h1>{wardrobe.length>0&&<button type="button" className="primary" disabled={busy} onClick={()=>setAdding(true)}>＋ 新增衣物</button>}<ClosetManagement items={wardrobe} disabled={busy} onImport={importBackup} onClear={()=>{clearTask('reset');setClearMode(true);dialogRef.current.showModal();}}/></div>{wardrobe.length>0&&<section className="closet-organization" aria-label="搜尋與整理衣物"><nav className="closet-filters" aria-label="衣櫥分類">{['全部',...categories].map(category=><button type="button" className="quiet" key={category} aria-pressed={closetFilter===category} onClick={()=>setClosetFilter(category)}>{category} <span>{category==='全部'?wardrobe.length:wardrobe.filter(item=>item.category===category).length}</span></button>)}</nav><div className="closet-search-row"><label>搜尋衣物<input type="search" value={closetQuery} placeholder="名稱、標籤、備註或色碼" onChange={event=>setClosetQuery(event.target.value)}/></label><label>資料篩選<select value={organizationFilter} onChange={event=>setOrganizationFilter(event.target.value)}>{organizationFilters.map(([value,label])=><option value={value} key={value}>{label}</option>)}</select></label><button type="button" className="quiet" disabled={busy} onClick={()=>{setSelectionMode(v=>!v);setSelectedIds([]);}}>{selectionMode?'結束多選':'多選整理'}</button></div><div className="closet-result-count" role="status">顯示 {matchingItems.length}／{wardrobe.length} 件{(closetQuery||organizationFilter!=='all'||closetFilter!=='全部')&&<button type="button" className="text-button" onClick={()=>{setClosetQuery('');setOrganizationFilter('all');setClosetFilter('全部');}}>清除篩選</button>}</div>{organizationNotice&&<p role="status" className="organization-notice">{organizationNotice}</p>}{activeRecord&&!matchingItems.some(x=>x.id===activeRecord.id)&&<p className="small">編輯中的衣物暫時保留，關閉後會重新套用篩選。</p>}{selectionMode&&<div className="closet-bulk-bar"><span>已選 {selectedItems.length} 件{selectedItems.some(x=>!organizedItems.some(y=>y.id===x.id))?'（包含篩選外衣物）':''}</span><button type="button" className="quiet" onClick={()=>setSelectedIds(ids=>[...new Set([...ids,...organizedItems.map(x=>x.id)])])}>全選目前結果</button><button type="button" className="quiet" onClick={()=>setSelectedIds([])}>取消全部</button><button type="button" className="primary" disabled={!selectedItems.length||busy} onClick={()=>setBulkOpen(true)}>批次修改</button></div>}</section>}{loading?<p>正在讀取衣櫥…</p>:!wardrobe.length?<div className="closet-empty first-garment"><svg viewBox="0 0 100 85" width="80" height="68" fill="none" aria-hidden="true"><path d="M37 17c0-16 26-16 26 0 0 9-13 11-13 20v4L13 64c-4 3-2 9 3 9h68c5 0 7-6 3-9L50 41" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"/></svg><h2>從第一件喜歡的衣服開始</h2><p>先加入上衣與下身各一件，即可開始搭配。</p><button type="button" className="primary" disabled={busy} onClick={()=>setAdding(true)}>＋ 加入第一件衣物</button><span>從相簿批量加入，或直接拍照</span></div>:categories.filter(category=>closetFilter==='全部'||closetFilter===category||activeEdit?.category===category).map(category=>{const items=organizedItems.filter(item=>(item.id===activeEdit?.id?activeEdit.category:item.category)===category);return items.length?<section className="closet-group" key={category}><h2>{category}<span>{items.length} 件</span></h2><div className="closet-grid">{items.map(item=><ItemEditor key={item.id} item={item} onEditStart={()=>setActiveEdit(current=>current?.id===item.id?current:{id:item.id,category:item.category})} onEditEnd={()=>setActiveEdit(current=>current?.id===item.id?null:current)} selectionMode={selectionMode} selected={selectedIds.includes(item.id)} onSelect={()=>toggleSelected(item.id)} onUpdate={updateItem} onRemove={removeItem} onStyle={item=>{setMode('wardrobe');setAnchor([item.id]);invalidate();window.location.hash='studio';}} disabled={busy}/>)}</div></section>:null;})}{wardrobe.length>0&&!organizedItems.length&&<div className="closet-no-results"><h2>沒有符合條件的衣物</h2><p>請嘗試其他關鍵字，或清除篩選；衣物沒有被刪除。</p></div>}</section>}
{page==='news'&&<NewsPage/>}{page==='support'&&<div className="support-layout"><FeedbackPage/><section className="support-intro" aria-label="關於衣序"><h2>關於衣序</h2><p>衣序依天氣、場合與偏好，從你的衣櫥整理搭配建議。模型分類需自行確認。</p><details><summary>資料與使用限制</summary><p>照片、設定與紀錄僅存於此瀏覽器，清除網站資料後會遺失，請定期備份。辨識與推薦可能受模型精度、衣物數量及標籤設定影響。</p></details></section></div>}
</main><footer className="site-footer"><div><a className="brand" href="#studio">衣序<span>YIXU</span></a><p>穿得舒服，也穿得像自己。</p></div><nav aria-label="頁尾導覽"><a href="#support">關於與回饋</a><a href="#closet">衣櫥備份</a><a href="./emergency/">緊急協作</a></nav><div className="footer-meta"><span>資料僅存在此瀏覽器，建議定期備份</span><span>© 2026 YIXU · {APP_VERSION} · 模型 {MODEL_VERSION}</span></div></footer>{toast&&<div className="error-notice minecraft-toast" role="region" aria-label="短暫提示" data-error-managed="true"><span>{toast.text}</span><button type="button" aria-label="關閉提示" onClick={dismissToast}>×</button></div>}<dialog id="reset-dialog" ref={dialogRef} onClose={()=>clearTask('reset')} onCancel={event=>{if(saving)event.preventDefault();}}><h2>{clearMode?"清空本機衣櫥？":"重設搭配條件？"}</h2><p>{clearMode?"衣物會移至本機回收區，不再參與推薦；可從垃圾桶逐件復原。":"這會重置天氣、場合、心情、當天情境、指定單品與搭配結果；保留個人設定及衣櫥。"}</p><TaskMessage className="reset-error" message={messages.reset}/><div className="dialog-actions"><button id="cancel-reset" disabled={saving} onClick={() => dialogRef.current.close()} className="quiet">保留資料</button><button id="confirm-reset" onClick={reset} disabled={saving} className="primary">{saving?"處理中…":clearMode?"確認清空衣櫥":"重置今天設定"}</button></div></dialog>
</>);
}
