import OccasionTemplates from './OccasionTemplates.jsx';
import {templateConditions} from './occasionTemplates.js';
import ItemEditor from './ItemEditor.jsx';
import Results from './Results.jsx';
import {APP_VERSION,MODEL_VERSION} from './version.js';

import BriefPreview from './BriefPreview.jsx';
import {buildInspiration} from './stylingBrief.js';

import {ensureThumbnail,makeThumbnail} from './imageThumbnail.js';
import {inspectPhoto,assertPhotoDimensions} from './photoLimits.js';
import BatchImportProgress from './BatchImportProgress.jsx';
import {runPhotoBatch} from './batchImport.js';
import BulkGarmentDialog from './BulkGarmentDialog.jsx';
import {searchGarments,organizationFilters} from './closetOrganization.js';
import RecoveryControls from './RecoveryControls.jsx';
import {restoreApplicationSettings} from './applicationBackup.js';
import {readOutfitHistory,packOutfit,restoreOutfit,historyApplication,HISTORY_KEY} from './outfitHistory.js';
import {styleRanges,styleRangeLabel} from './stylePreferences.js';
import ProportionFlip from './ProportionFlip.jsx';
import ClassificationReviewDialog from './ClassificationReviewDialog.jsx';
import {confirmedClassificationBatch} from './classificationReview.js';
import {installErrorFeedback,pulseError} from './errorFeedback.js';
import {preparationAction} from './preparationAction.js';
import {readProfile,writeProfile,PROFILE_DEFAULTS,profileImpact} from './profileStore.js';
import {fillMissingAccent} from './garmentColors.js';
import {categories,occasions,normalizeGarment} from './garmentSchema.js';
import { useEffect, useRef, useState } from 'react';
import { buildRecommendation,replaceRecommendationItem } from './recommendations.js';
import ReplacementDialog from './ReplacementDialog.jsx';
import { loadWardrobe, saveItems, deleteItem, clearWardrobe, patchItem, moveToTrash, restoreTrash, mergeImportedItems, patchItemsBatch,cacheThumbnail } from './wardrobeStore.js';
import { prepareGarment } from './garmentProcessing.js';
import { outfitEligibility } from './outfitEligibility.js';
import WeatherLocation from './WeatherLocation.jsx';
import WardrobePicker from './WardrobePicker.jsx';
import AddGarmentsDialog from './AddGarmentsDialog.jsx';
import AnimatedDisclosure from './AnimatedDisclosure.jsx';
import FeedbackPage from './FeedbackPage.jsx';
import BackupControls from './BackupControls.jsx';
import {planWardrobeImport} from './wardrobeBackup.js';
const routeFromHash=()=>({ '#outfits':'outfits','#closet':'closet','#about':'about','#feedback':'feedback'}[window.location.hash] || 'studio');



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

  useEffect(()=>{window.scrollTo({top:0,behavior:"instant"});},[page]);
  useEffect(()=>{const change=()=>{setPage(routeFromHash());};window.addEventListener("hashchange",change);return()=>window.removeEventListener("hashchange",change);},[]);
  const [loading,setLoading]=useState(true);
  const [saving,setSaving]=useState(false);
  const [clearMode,setClearMode]=useState(false);
  const [lastRemoved,setLastRemoved]=useState(null);
  const [anchor, setAnchor] = useState([]);
  const [picking,setPicking]=useState(false),[weatherReset,setWeatherReset]=useState(0);
  const [initialProfile]=useState(()=>(()=>{try{return readProfile(window.localStorage);}catch{return {...PROFILE_DEFAULTS};}})());
  const [shape,setShape]=useState(initialProfile.shape);
  const [styleRange,setStyleRange]=useState(initialProfile.styleRange);
  const [thermal,setThermal]=useState(initialProfile.thermal),[wear,setWear]=useState(initialProfile.wear),[environment,setEnvironment]=useState('一般情境');
  const [height,setHeight]=useState(initialProfile.height);
  const [uploading, setUploading] = useState(false);
  const [uploadProgress,setUploadProgress]=useState(null),[uploadReport,setUploadReport]=useState(null),[uploadStopping,setUploadStopping]=useState(false);
  const uploadController=useRef(null);
  const [status, setStatusValue] = useState('');
  function setStatus(value){setStatusValue(value);if(value&&/失敗|無法|不足|請先|未儲存|以下/.test(value))pulseError(document.querySelector(page==='closet'?'.closet-page':'.preparation-card'));}
  const [result, setResult] = useState(null);
  const [temporaryProfile,setTemporaryProfile]=useState(false);
  const [outfitHistory,setOutfitHistory]=useState(()=>readOutfitHistory());
  const [historyIndex,setHistoryIndex]=useState(0);
  const [historyError,setHistoryError]=useState('');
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
  const nextAction=preparationAction(eligibility,weatherReady,busy);
  function focusWeather(){document.querySelector('.weather-location')?.scrollIntoView({behavior:'smooth',block:'center'});document.querySelector('.weather-location input')?.focus();}

  function changeForm(event){const {name,value}=event.target;if(name==='occasion')setOccasion(value);if(name==='mood')setMood(value);if(name==="weather"||name==="temperature")setContext(current=>({...current,[name]:value,location:undefined,time:undefined}));if(name==="styleRange")setStyleRange(value);if(name==="thermal")setThermal(value);if(name==="wear")setWear(value);if(name==="environment")setEnvironment(value);if(name==="shape")setShape(value);if(name==="height")setHeight(value);invalidate();}
  const formRef = useRef(null), dialogRef = useRef(null), resultRef = useRef(null), sidebarRef = useRef(null);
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
  useEffect(() => { if (result && window.innerWidth < 621) resultRef.current?.scrollIntoView({behavior:'smooth',block:'start'}); }, [result]);
  function invalidate() { if (result) { setResult(null); setStatus('設定已變更，請重新產生穿搭提案。'); } }
  function release(url) { URL.revokeObjectURL(url); urlsRef.current.delete(url); }
  function attachItemUrls(item,prior){
    const url=prior?.url||URL.createObjectURL(item.blob);urlsRef.current.add(url);
    const thumbnailUrl=prior?.thumbnailUrl||(item.thumbnail instanceof Blob?URL.createObjectURL(item.thumbnail):undefined);if(thumbnailUrl)urlsRef.current.add(thumbnailUrl);
    return {...item,url,thumbnailUrl};
  }
  async function processPhotoEntries(entries){
    if(uploadController.current)return;
    const controller=new AbortController(),epoch=epochRef.current;uploadController.current=controller;
    setUploading(true);setUploadStopping(false);setUploadReport(null);setUploadProgress({total:entries.length,completed:0,saved:0,failed:0});
    try{
      const report=await runPhotoBatch({entries,prepare:(file,options)=>prepareGarment(file,classifier,options),persist:item=>saveItems([item]),signal:controller.signal,
        onProgress:progress=>{if(epoch===epochRef.current)setUploadProgress(progress);},
        onSaved:item=>{if(epoch!==epochRef.current)return;const record=attachItemUrls(item);setWardrobe(current=>[...current,record]);wardrobeChannel.current?.postMessage('updated');}
      });
      if(epoch!==epochRef.current)return;
      setUploadReport(report);invalidate();
      if(report.saved.length)setReviewIds(report.saved.map(item=>item.id));
      setStatus(report.failed.length?'部分照片未加入，請查看照片處理結果。':report.cancelled?'已停止，已加入衣物會保留。':'照片已逐件儲存，請確認分類。');
    }catch{if(epoch===epochRef.current)setStatus('照片批次處理中斷；已儲存衣物會保留，請重新整理後核對。');}
    finally{if(epoch===epochRef.current){setUploading(false);setUploadStopping(false);}uploadController.current=null;}
  }
  function addFiles(event){const files=[...event.target.files];event.target.value='';if(files.length)processPhotoEntries(files);}
  async function removeItem(id) {
    setSaving(true);
    try {await moveToTrash([id]);setLastRemoved(id);const item=wardrobe.find(item=>item.id===id);if(item){release(item.url);if(item.thumbnailUrl)release(item.thumbnailUrl);}setWardrobe(current=>current.filter(item=>item.id!==id));wardrobeChannel.current?.postMessage('updated');setAnchor(current=>current.filter(value=>value!==id));invalidate();}
    catch {setStatus('刪除失敗，衣物仍保留，請重試。');} finally {setSaving(false);}
  }
  async function restoreRemoved(id){
    setSaving(true);try{const original=await restoreTrash(id),item=await ensureThumbnail(original);if(item.thumbnail&&!original.thumbnail)try{await cacheThumbnail(id,item.thumbnail);}catch{}const record=attachItemUrls(item);setWardrobe(current=>[...current,record]);setLastRemoved(null);wardrobeChannel.current?.postMessage('updated');setStatus('衣物已復原，原分類與標籤已保留。');return true;}
    catch{setStatus('復原失敗，請確認衣櫥是否已有相同衣物後重試。');return false;}finally{setSaving(false);}
  }
  async function confirmClassifications(drafts){
    const items=wardrobe.filter(item=>reviewIds.includes(item.id));
    setSaving(true);
    try{
      const confirmed=confirmedClassificationBatch(items,drafts);
      await saveItems(confirmed);
      const byId=new Map(confirmed.map(item=>[item.id,item]));
      setWardrobe(current=>current.map(item=>byId.get(item.id)||item));
      setReviewIds([]);invalidate();setStatus('已確認分類並儲存至本機衣櫥。');return true;
    }catch{setStatus('分類確認未儲存成功，請重試。');return false;}
    finally{setSaving(false);}
  }
  function updateItem(id,patch) {
    const task=writeQueue.current.catch(()=>{}).then(async()=>{
      try {const saved=await patchItem(id,patch);setWardrobe(current=>current.map(item=>item.id===id?{...saved,url:item.url,thumbnailUrl:item.thumbnailUrl}:item));wardrobeChannel.current?.postMessage('updated');invalidate();return true;}
      catch {setStatus('修改未儲存成功，衣物可能已在其他分頁移除；請重試。');return false;}
    });writeQueue.current=task;return task;
  }
  useEffect(()=>{
    if(!('BroadcastChannel' in window))return;
    const channel=new BroadcastChannel('yixu-wardrobe-updates');wardrobeChannel.current=channel;
    channel.onmessage=async()=>{try{const stored=await loadWardrobe();setWardrobe(current=>{const old=new Map(current.map(x=>[x.id,x]));const ids=new Set(stored.map(x=>x.id));for(const item of current)if(!ids.has(item.id)){release(item.url);if(item.thumbnailUrl)release(item.thumbnailUrl);}return stored.map(x=>attachItemUrls(x,old.get(x.id)));});setStatus('其他分頁已更新衣物資料，這裡已同步。');}catch{setStatus('其他分頁資料同步失敗，請重新整理。');}};
    return()=>{channel.close();wardrobeChannel.current=null;};
  },[]);
  useEffect(()=>{const sync=event=>{if(event.key===HISTORY_KEY)setOutfitHistory(readOutfitHistory());};window.addEventListener('storage',sync);return()=>window.removeEventListener('storage',sync);},[]);
  function storeHistory(next){
    try{localStorage.setItem(HISTORY_KEY,JSON.stringify(next));setOutfitHistory(next);setHistoryError('');return true;}
    catch{setHistoryError('穿搭未儲存成功；請釋放瀏覽器儲存空間後重試。');return false;}
  }
  function applyHistory(entry){
    const next=historyApplication(entry);setTemporaryProfile(true);
    setMood(next.mood);setOccasion(next.occasion);setMode(next.mode);setCustomActivity(next.customActivity);setCustomStyle(next.customStyle);setContext(next.context);setWeatherReset(v=>v+1);
    setThermal(next.profile.thermal);setWear(next.profile.wear);setShape(next.profile.shape);setStyleRange(next.profile.styleRange);setHeight(next.profile.height);setEnvironment(next.environment);
    setAnchor(next.anchor.filter(id=>wardrobe.some(x=>x.id===id)));
    for(const name of ['occasion','mood'])formRef.current.elements.namedItem(name).value=next[name];
    setResult(null);window.location.hash='studio';setStatus('已套用本次條件，長期偏好未改動。歷史天氣未啟用，請重新設定天氣。');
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
        try{const restored=restoreApplicationSettings(application,options);
          if(options.profile){setTemporaryProfile(false);setThermal(restored.profile.thermal);setWear(restored.profile.wear);setShape(restored.profile.shape);setStyleRange(restored.profile.styleRange);setHeight(restored.profile.height);}
          if(options.history){setOutfitHistory(restored.history);setHistoryIndex(0);}
        }catch(error){settingsError=error.message;}
      }
      return {added:added.length,skipped:records.length-added.length,settingsError};
    }catch(error){added.forEach(item=>URL.revokeObjectURL(item.url));throw Error(error?.message||'備份照片無法讀取，衣物未匯入。');}
    finally{setSaving(false);}
  }
  function generate(event) {
    event.preventDefault();
    if(!weatherReady){setStatus("請先查詢地點天氣，或使用手動備用設定。");return;}
    if (uploading || loading || saving) { setStatus('圖片正在處理，請稍後再產生搭配。'); return; }
    const raw=Object.fromEntries(new FormData(formRef.current));
    const data=Object.fromEntries(['occasion','mood','weather','temperature','environment','height','thermal','wear','shape','styleRange','mode','customActivity','customStyle'].map(k=>[k,String(raw[k]??'')]));
    const fixed = mode==='explore'?[]:anchor.map(id=>wardrobe.find(item=>item.id===id)).filter(Boolean);
    if(context.location){data.location=context.location;data.weatherTime=context.time;}
    const check=outfitEligibility(wardrobe,data,anchor);
    if(!check.canGenerate){setResult(null);setStatus(check.missing.length?"目前穿著範圍缺少："+check.missing.join("、")+"。請先標記衣物款式、補充衣物或調整穿著範圍。":"請確認指定衣物分類與款式是否符合穿著範圍。");return;}
    if(fixed?.category==='未分類'){setStatus('請先展開這件衣物的資料並選擇分類，再作為搭配核心。');return;}
    let generated;try{generated={data,fixed,proposals:[0,1].map(variant => (mode==='explore'?buildInspiration(data,variant):buildRecommendation(data,fixed,variant,wardrobe)))};}catch(error){setStatus('無法產生穿搭：'+error.message);return;}
    setResult(generated);
    let next;try{next=[packOutfit(generated,context),...readOutfitHistory()].slice(0,5);}catch(error){setStatus('無法保存這次搭配：'+error.message);return;}
    setOutfitHistory(next);setHistoryIndex(0);
    if(!storeHistory(next)){setOutfitHistory(next);}
    window.location.hash='outfits';
    setStatus('已產生搭配；可展開查看另一種搭法。');
  }
  async function reset() {
    if(clearMode){
      setSaving(true);
      try {await moveToTrash();setLastRemoved(null);wardrobeChannel.current?.postMessage('updated');wardrobe.forEach(item=>{release(item.url);if(item.thumbnailUrl)release(item.thumbnailUrl);});setWardrobe([]);setAnchor([]);setResult(null);setStatus('衣物已移至回收區，可在衣櫥下方復原。');dialogRef.current.close();}
      catch {setStatus('清空失敗，衣櫥仍保留，請重試。');}finally{setSaving(false);}
      return;
    }
    setMood('放鬆自在');setOccasion('日常出門');setMode('wardrobe');setCustomActivity('');setCustomStyle('');setAnchor([]);setResult(null);setContext({weather:'晴朗',temperature:''});setEnvironment('一般情境');setWeatherReset(value=>value+1);for(const name of ['occasion','mood']){const field=formRef.current.elements.namedItem(name);field.selectedIndex=0;}
    setStatus('已重置今天的設定，衣櫥已保留。');dialogRef.current.close();
  }

return (<>
{bulkOpen&&<BulkGarmentDialog items={selectedItems} onClose={()=>setBulkOpen(false)} onApply={async(expected,draft)=>{setSaving(true);try{await writeQueue.current;const updated=await patchItemsBatch(expected,draft),byId=new Map(updated.map(x=>[x.id,x]));setWardrobe(current=>current.map(x=>byId.has(x.id)?{...byId.get(x.id),url:x.url,thumbnailUrl:x.thumbnailUrl}:x));setSelectedIds([]);setSelectionMode(false);setOrganizationNotice('已儲存 '+updated.length+' 件變更'+(draft.category?'；修改分類的衣物請重新確認。':'，分類確認狀態保留。'));wardrobeChannel.current?.postMessage('updated');invalidate();setStatus('已批次儲存 '+updated.length+' 件衣物；修改分類的衣物仍須確認。');}finally{setSaving(false);}}}/>}
{replacementTarget&&(()=>{const entry=outfitHistory.find(e=>e.id===replacementTarget.entryId);if(!entry)return null;const saved=restoreOutfit(entry,wardrobe);const selected=saved.proposals[replacementTarget.proposalIndex].items;return <ReplacementDialog target={replacementTarget.item} selected={selected} wardrobe={wardrobe} styleRange={saved.data.styleRange} onClose={()=>setReplacementTarget(null)} onSelect={id=>{try{
 if(selected.some(x=>x.unavailable))throw Error('本套有已移除衣物，請套用設定重新生成。');
 const current=selected.map(x=>wardrobe.find(i=>i.id===x.id));
 const proposal=replaceRecommendationItem(saved.data,current,replacementTarget.item.id,id,wardrobe,saved.fixed.map(x=>x.id));
 proposal.title=saved.proposals[replacementTarget.proposalIndex].title;
 const proposals=[...saved.proposals];proposals[replacementTarget.proposalIndex]=proposal;
 const updated=packOutfit({...saved,proposals},entry.context,entry);
 const fresh=readOutfitHistory();if(fresh.find(x=>x.id===entry.id)?.updatedAt!==entry.updatedAt)throw Error('這次紀錄已在其他分頁更新，請重新載入後再換衣物。');if(!fresh.some(x=>x.id===entry.id))throw Error('紀錄已在其他分頁移除，請重新選擇。');
 if(storeHistory(fresh.map(x=>x.id===entry.id?updated:x))){setReplacementTarget(null);setStatus('已更新這次穿搭與紀錄。');}
 }catch(error){setHistoryError('無法更換：'+error.message);}}}/>;})()}
{adding && <AddGarmentsDialog onFiles={addFiles} onClose={()=>setAdding(false)} />}
{reviewIds.length>0&&<ClassificationReviewDialog items={wardrobe.filter(item=>reviewIds.includes(item.id))} onConfirm={confirmClassifications} onClose={()=>{if(!saving)setReviewIds([]);}} />}
{picking && <WardrobePicker items={wardrobe} selected={anchor} onConfirm={ids=>{setAnchor(ids);invalidate();}} onUpdate={updateItem} disabled={saving} onClose={()=>setPicking(false)} />}
<header className="app-header"><button type="button" className="brand brand-toggle" aria-label="衣序，開啟側邊選單" aria-haspopup="dialog" onClick={()=>sidebarRef.current.showModal()}>☰ <span className="brand-name">衣序</span></button><span className="mobile-header-title">{page==='closet'?'我的衣櫥':page==='outfits'?'穿搭紀錄':page==='studio'?'今天怎麼穿':'衣序'}</span><nav className="header-tabs" aria-label="頁面導覽"><a href="#studio" aria-current={page==="studio"?"page":undefined}>搭配設定</a><a href="#closet" aria-current={page==="closet"?"page":undefined}>我的衣櫥</a><a href="#outfits" aria-current={page==='outfits'?'page':undefined}>穿搭紀錄</a></nav><button hidden={page!=="studio"} className="quiet" id="reset" onClick={()=>{setClearMode(false);dialogRef.current.showModal();}} disabled={uploading || saving || loading} title="重設天氣、場合、心情、當天情境及指定單品；保留個人設定與衣櫥">↺ 重設搭配條件</button></header><dialog className="sidebar-dialog" ref={sidebarRef} aria-labelledby="sidebar-title" onClick={event=>{if(event.target===sidebarRef.current)sidebarRef.current.close();}}><div className="sidebar-top"><h2 id="sidebar-title">衣序</h2><button type="button" className="quiet" aria-label="關閉選單" onClick={()=>sidebarRef.current.close()}>×</button></div><nav aria-label="主要導覽"><a href="#studio" aria-current={page==="studio"?"page":undefined} onClick={()=>sidebarRef.current.close()}>搭配設定 ↗</a><a href="#closet" aria-current={page==="closet"?"page":undefined} onClick={()=>sidebarRef.current.close()}>我的衣櫥 ↗</a><a href="#outfits" onClick={()=>sidebarRef.current.close()}>生成穿搭 ↗</a><a href="#about" aria-current={page==="about"?"page":undefined} onClick={()=>sidebarRef.current.close()}>關於我們 ↗</a><a href="#feedback" aria-current={page==="feedback"?"page":undefined} onClick={()=>sidebarRef.current.close()}>回饋 ↗</a></nav><p className="small">從你的衣櫥，找到今天的搭配。</p></dialog>
<nav className="mobile-tab-bar" aria-label="手機主要導覽"><a href="#studio" aria-current={page==="studio"?"page":undefined}><span aria-hidden="true">✦</span>搭配設定</a><a href="#closet" aria-current={page==="closet"?"page":undefined}><span aria-hidden="true">▦</span>衣櫥</a><a href="#outfits" aria-current={page==="outfits"?"page":undefined}><span aria-hidden="true">◇</span>穿搭紀錄</a></nav><main><BatchImportProgress busy={uploading} progress={uploadProgress} report={uploadReport} stopping={uploadStopping} onCancel={()=>{setUploadStopping(true);uploadController.current?.abort();}} onRetry={()=>processPhotoEntries(uploadReport.failed)} onResume={()=>processPhotoEntries(uploadReport.remaining)} onReview={()=>setReviewIds(uploadReport.saved.map(x=>x.id).filter(id=>wardrobe.some(x=>x.id===id)))} onDismiss={()=>{setUploadReport(null);setUploadProgress(null);}}/>{lastRemoved&&<div className="undo-removal" role="status"><span>衣物已移至回收區</span><button type="button" className="quiet" disabled={busy} onClick={()=>restoreRemoved(lastRemoved)}>復原剛才衣物</button><button type="button" className="quiet" aria-label="關閉復原提示" onClick={()=>setLastRemoved(null)}>×</button></div>}{(page==="about" || page==="feedback") && <div className="mobile-page-heading"><a href="#studio">← 返回穿搭</a><span>{page==="about"?"關於衣序":"回饋"}</span></div>}
{!loading&&wardrobe.some(item=>!item.reviewed&&(item.modelAssessment||item.processing))&&<aside className="classification-pending"><span>有 {wardrobe.filter(item=>!item.reviewed&&(item.modelAssessment||item.processing)).length} 件衣物尚未確認分類</span><button type="button" className="quiet" disabled={busy} onClick={()=>setReviewIds(wardrobe.filter(item=>!item.reviewed&&(item.modelAssessment||item.processing)).map(item=>item.id))}>檢查分類</button></aside>}
<div hidden={page!=="studio"}><div className="studio-heading"><div><p className="eyebrow">YOUR DAILY EDIT</p><h1>今天，穿得更像自己。</h1></div><p>選好情境，從你的衣櫥找到舒服又合適的搭配。</p></div>

{styleRange!=="不限"&&<p className="style-range-notice">目前選擇「{styleRange}」：只從已標記且符合範圍的衣物搭配。若缺少選項，請到衣櫥設定衣物款式；未設定不代表男款或女款。</p>}<div className="workspace dashboard" id="studio"><form id="styling-form" ref={formRef} onSubmit={generate} onChange={changeForm}>
<section className="panel daily-panel"><div className="panel-heading"><span className="number">01</span><div><h3>今天怎麼穿</h3><p>選擇場合、風格與地點</p></div></div><OccasionTemplates conditions={{occasion,mood,environment,customActivity,customStyle}} onApply={id=>{const next=templateConditions(id);setOccasion(next.occasion);setMood(next.mood);setEnvironment(next.environment);setCustomActivity(next.customActivity);setCustomStyle(next.customStyle);invalidate();}}/><div className="styling-mode"><label>建議來源<select name="mode" value={mode} onChange={e=>{setMode(e.target.value);invalidate();}}><option value="wardrobe">我的衣櫥 · 實物搭配</option><option value="explore">探索新風格 · 款式靈感</option></select></label><p>{mode==='explore'?'不需要先有衣物；產生款式方向與找款搜尋，不使用指定單品。':'優先從你的衣物挑選；描述會參與風格與場合排序。'}</p></div><div className="custom-brief"><label>活動內容（選填）<input name="customActivity" maxLength={200} value={customActivity} onChange={e=>setCustomActivity(e.target.value)} placeholder="例如：戶外復古主題聚會"/></label><label>想嘗試的風格（選填）<input name="customStyle" maxLength={200} value={customStyle} onChange={e=>setCustomStyle(e.target.value)} placeholder="例如：街頭、復古、暗黑、正式、戶外、簡約"/></label><p className="small">有限關鍵字規則，尚非完整語意理解；下方預設選項作為未辨識需求的備用。</p></div><BriefPreview activity={customActivity} style={customStyle} occasion={occasion} mode={mode} onStyle={value=>{setCustomStyle(value);invalidate();}} onExplore={()=>{setMode('explore');invalidate();}}/><div className="daily-layout"><div className="daily-context"><div className="fields"><label>活動場合<select name="occasion" value={occasion} onChange={()=>{}}>{occasions.map(value=><option key={value}>{value}</option>)}</select></label><label>今天想穿的風格<select name="mood" value={mood} onChange={()=>{}}><option value="放鬆自在">輕鬆</option><option value="俐落自信">俐落</option><option value="溫柔沉靜">柔和</option><option value="活力亮眼">亮眼</option></select></label></div><fieldset className="segment-field environment-setting"><legend>當天情境</legend><div className="segment-options animated-segments" style={{'--selected-index':['一般情境','室內冷氣','戶外活動'].indexOf(environment)}}>{[['一般情境','一般'],['室內冷氣','室內冷氣'],['戶外活動','戶外活動']].map(([value,label])=><label className={environment===value?'segment-option selected':'segment-option'} key={value}><input type="radio" name="environment" value={value} checked={environment===value} onChange={()=>{}}/><span>{label}</span></label>)}</div></fieldset></div><input type="hidden" name="weather" value={context.weather}/><input type="hidden" name="temperature" value={context.temperature}/><WeatherLocation value={context} key={weatherReset} onApply={data=>{setContext(data);invalidate();}} /></div></section><section className="panel profile-settings" aria-labelledby="profile-title"><div className="profile-heading"><h3 id="profile-title">個人設定</h3><span>{temporaryProfile?'僅用於本次':'自動儲存'}</span></div>{temporaryProfile&&<div className="temporary-profile-notice"><p>本次沿用歷史偏好；長期個人設定未變更，舊天氣需重新設定。</p><button type="button" className="quiet" onClick={()=>setTemporaryProfile(false)}>將目前偏好存為個人設定</button><button type="button" className="quiet" onClick={returnToPersonal}>回到個人偏好</button></div>}<div className="profile-content"><div className="comfort-segments">{[['thermal','體感偏好',thermal,[['怕冷','怕冷'],['一般','一般'],['怕熱','怕熱']]],['wear','穿著偏好',wear,[['偏合身','合身'],['不限','不限'],['偏寬鬆','寬鬆']]]].map(([name,label,value,options])=><fieldset className="segment-field" key={name}><legend>{label}</legend><div className="segment-options animated-segments" style={{'--selected-index':options.findIndex(([option])=>option===value)}}>{options.map(([option,text])=><label className={value===option?'segment-option selected':'segment-option'} key={option}><input type="radio" name={name} value={option} checked={value===option} onChange={()=>{}}/><span>{text}</span></label>)}</div></fieldset>)}<div className="profile-basics-row"><label>穿著範圍<select name="styleRange" value={styleRange} onChange={()=>{}}>{styleRanges.map(value=><option key={value} value={value}>{styleRangeLabel(value)}</option>)}</select></label><div className="profile-height-row"><label className="profile-height">身高 <span>cm · 選填</span><input name="height" value={height} onChange={()=>{}} type="number" min="80" max="250" placeholder="例如 170" /></label></div></div><span className="small">限制範圍包含標示的款式；未標記衣物會排除。依你設定篩選，不推測性別。</span></div><div className="profile-effects"><ProportionFlip value={shape} styleRange={styleRange} items={wardrobe} loading={loading} mode={mode} onChange={value=>{setShape(value);invalidate();}}/></div>{impact&&<div className="profile-live" aria-live="polite"><p className="preference-impact">{impact}</p></div>}<div className="profile-actions"><span className="small" role={!heightValid||!profileStored?"alert":"status"}>{!heightValid?"請填寫 80–250 cm 的身高":!profileStored?"無法儲存，重新整理後可能遺失":temporaryProfile?"本次使用，未寫入個人偏好":profileJustSaved?"✓ 已儲存":"僅存本機"}</span><button type="button" className="quiet" disabled={profileIsDefault} onClick={restoreProfile}>恢復個人預設</button></div></div></section>
<section className="panel preparation-card" aria-labelledby="preparation-title"><div className="preparation-main"><div className="preparation-info"><div className="preparation-heading"><span className="number">02</span><h3 id="preparation-title">準備搭配</h3></div><div id="eligibility" aria-live="polite">{busy?<p className="small">正在讀取或處理衣物…</p>:<><strong>{nextAction.kind==='generate'?(mode==='explore'?'✓ 可以產生風格靈感':'✓ 基本衣物已齊，可以產生提案'):eligibility.missing.length||!weatherReady?'還差：':'請檢查指定單品分類與套疊層次'}</strong><div className="missing-actions">{eligibility.missing.map(category=><button type="button" className="missing-step" key={category} onClick={()=>{window.location.hash='closet';}}>{category} <span aria-hidden="true">＋</span></button>)}{!weatherReady&&<button type="button" className="missing-step" onClick={focusWeather}>天氣 <span aria-hidden="true">→</span></button>}</div></>}</div></div><button type={nextAction.kind==='generate'?'submit':'button'} className="primary preparation-primary" disabled={busy} aria-describedby="eligibility" onClick={()=>{if(nextAction.kind==='closet')window.location.hash='closet';else if(nextAction.kind==='weather')focusWeather();else if(nextAction.kind==='selection')setPicking(true);}}>{mode==='explore'&&nextAction.kind==='generate'?'產生風格靈感':nextAction.label}<span aria-hidden="true">{nextAction.kind==='generate'?' ✦':' →'}</span></button></div>{!busy&&<div className="preparation-secondary">{weatherReady&&eligibility.advisories.map(note=><p className="preparation-advisory" key={note}>{note}</p>)}{mode==='explore'?<span>款式靈感與外部搜尋；不代表已擁有或已驗證商品。</span>:wardrobe.length>0?<><span>衣櫥 {wardrobe.length} 件{anchor.length>0?' · 已指定 '+anchor.length+' 件':' · 自動搭配'}</span><button type="button" className="text-button" onClick={()=>setPicking(true)}>選擇組合單品</button>{anchor.length>0&&<button type="button" className="text-button" onClick={()=>{setAnchor([]);invalidate();}}>改為自動搭配</button>}{nextAction.kind!=='closet'&&<a href="#closet">管理衣櫥 ↗</a>}</>:<span>到衣櫥加入並分類上衣、下身各一件，即可開始。</span>}{mode!=='explore'&&anchor.length>0&&<p className="selected-names">{anchor.map(id=>wardrobe.find(item=>item.id===id)?.name).filter(Boolean).join('、')}</p>}</div>}</section></form>
</div>

</div>
{page==='outfits'&&<section className="outfit-history-page"><h1>生成的穿搭</h1><p className="small">保留最近 5 次搭配與當時設定，僅儲存在此瀏覽器。</p>{historyError&&<div role="alert"><p>{historyError}</p><button type="button" className="quiet" onClick={()=>storeHistory(outfitHistory)}>重試儲存目前紀錄</button></div>}{!outfitHistory.length?<div className="closet-empty"><h2>還沒有穿搭紀錄</h2><p>先設定情境與天氣，產生第一套搭配。</p><a className="primary" href="#studio">開始搭配 →</a></div>:<><nav className="outfit-history-list" aria-label="最近五次穿搭">{outfitHistory.map((entry,index)=><button type="button" className="quiet" key={entry.id} aria-pressed={historyIndex===index} onClick={()=>setHistoryIndex(index)}><strong>{index===0?'最近一次':'第 '+(index+1)+' 筆'}</strong><span>{new Date(entry.createdAt).toLocaleString('zh-TW')}</span><span>{entry.result.data.occasion} · {entry.result.data.temperature}°C</span></button>)}</nav>{(()=>{const entry=outfitHistory[historyIndex]||outfitHistory[0],saved=restoreOutfit(entry,wardrobe);return <><div className="history-parameters"><h2>當時設定</h2><p>{Object.entries(entry.result.data).filter(([,v])=>v!==''&&v!=null).map(([k,v])=><span key={k}>{({occasion:'場合',mood:'風格',weather:'天氣',temperature:'氣溫',height:'身高',thermal:'體感',wear:'穿著偏好',shape:'比例',styleRange:'穿著範圍',environment:'情境',location:'地點',weatherTime:'天氣時間',mode:'建議來源',customActivity:'活動內容',customStyle:'風格描述'})[k]||k}：{k==='styleRange'?styleRangeLabel(v):k==='mode'?(v==='explore'?'款式靈感':'衣櫥實物'):v}</span>)}</p><button type="button" className="primary" onClick={()=>applyHistory(entry)}>套用這次設定</button></div>{saved?<Results result={saved} onReplace={(item,proposalIndex)=>setReplacementTarget({item,entryId:entry.id,proposalIndex})} onChangeItems={()=>applyHistory(entry)}/>:<p role="status">此紀錄的部分衣物已移除；仍可查看並套用當時設定。</p>}</>})()}</>}</section>}
{page==='closet'&&<section className="closet-page"><div className="page-heading"><div><p className="eyebrow">YOUR WARDROBE</p><h1>我的衣櫥</h1><p>{wardrobe.length} 件衣物 · {['上衣','下身'].filter(category=>!wardrobe.some(item=>item.category===category)).length?'還需加入並分類：'+['上衣','下身'].filter(category=>!wardrobe.some(item=>item.category===category)).join('、'):'基本組合已齊，可以前往穿搭建議'}</p></div>{wardrobe.length>0&&<button type="button" className="add-garment-button" disabled={busy} onClick={()=>setAdding(true)}>＋ 新增衣物</button>}</div>{wardrobe.length>0&&<><div className="closet-utilities"><a className="quiet closet-start" href="#studio">前往穿搭建議 ↗</a><button type="button" className="quiet" disabled={busy} onClick={()=>{setClearMode(true);dialogRef.current.showModal();}}>清空衣櫥</button></div><nav className="closet-filters" aria-label="衣櫥分類">{['全部',...categories].map(category=><button type="button" className="quiet" key={category} aria-pressed={closetFilter===category} onClick={()=>setClosetFilter(category)}>{category} <span>{category==='全部'?wardrobe.length:wardrobe.filter(item=>item.category===category).length}</span></button>)}</nav></>}{wardrobe.length>0&&<section className="closet-organization" aria-label="搜尋與整理衣物"><div className="closet-search-row"><label>搜尋衣物<input type="search" value={closetQuery} placeholder="名稱、標籤、備註或色碼" onChange={event=>setClosetQuery(event.target.value)}/></label><label>資料篩選<select value={organizationFilter} onChange={event=>setOrganizationFilter(event.target.value)}>{organizationFilters.map(([value,label])=><option value={value} key={value}>{label}</option>)}</select></label><button type="button" className="quiet" disabled={busy} onClick={()=>{setSelectionMode(v=>!v);setSelectedIds([]);}}>{selectionMode?'結束多選':'多選整理'}</button></div><div className="closet-result-count" role="status">顯示 {matchingItems.length}／{wardrobe.length} 件{(closetQuery||organizationFilter!=='all'||closetFilter!=='全部')&&<button type="button" className="text-button" onClick={()=>{setClosetQuery('');setOrganizationFilter('all');setClosetFilter('全部');}}>清除篩選</button>}</div>{organizationNotice&&<p role="status" className="organization-notice">{organizationNotice}</p>}{activeRecord&&!matchingItems.some(x=>x.id===activeRecord.id)&&<p className="small">編輯中的衣物暫時保留，關閉後會重新套用篩選。</p>}{selectionMode&&<div className="closet-bulk-bar"><span>已選 {selectedItems.length} 件{selectedItems.some(x=>!organizedItems.some(y=>y.id===x.id))?'（包含篩選外衣物）':''}</span><button type="button" className="quiet" onClick={()=>setSelectedIds(ids=>[...new Set([...ids,...organizedItems.map(x=>x.id)])])}>全選目前結果</button><button type="button" className="quiet" onClick={()=>setSelectedIds([])}>取消全部</button><button type="button" className="primary" disabled={!selectedItems.length||busy} onClick={()=>setBulkOpen(true)}>批次修改</button></div>}</section>}{loading?<p>正在讀取衣櫥…</p>:!wardrobe.length?<div className="closet-empty first-garment"><svg viewBox="0 0 100 85" width="80" height="68" fill="none" aria-hidden="true"><path d="M37 17c0-16 26-16 26 0 0 9-13 11-13 20v4L13 64c-4 3-2 9 3 9h68c5 0 7-6 3-9L50 41" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"/></svg><h2>從第一件喜歡的衣服開始</h2><p>先加入上衣與下身各一件，即可開始搭配。</p><button type="button" className="primary" disabled={busy} onClick={()=>setAdding(true)}>＋ 加入第一件衣物</button><span>從相簿批量加入，或直接拍照</span></div>:categories.filter(category=>closetFilter==='全部'||closetFilter===category||activeEdit?.category===category).map(category=>{const items=organizedItems.filter(item=>(item.id===activeEdit?.id?activeEdit.category:item.category)===category);return items.length?<section className="closet-group" key={category}><h2>{category}<span>{items.length} 件</span></h2><div className="closet-grid">{items.map(item=><ItemEditor key={item.id} item={item} onEditStart={()=>setActiveEdit(current=>current?.id===item.id?current:{id:item.id,category:item.category})} onEditEnd={()=>setActiveEdit(current=>current?.id===item.id?null:current)} selectionMode={selectionMode} selected={selectedIds.includes(item.id)} onSelect={()=>toggleSelected(item.id)} onUpdate={updateItem} onRemove={removeItem} disabled={busy}/>)}</div></section>:null;})}{wardrobe.length>0&&!organizedItems.length&&<div className="closet-no-results"><h2>沒有符合條件的衣物</h2><p>請嘗試其他關鍵字，或清除篩選；衣物沒有被刪除。</p></div>}<RecoveryControls refreshToken={wardrobe} onRestore={restoreRemoved} disabled={busy}/><BackupControls items={wardrobe} disabled={busy} onImport={importBackup}/></section>}
{page==='about'&&<section className="info-page"><p className="eyebrow">ABOUT YIXU</p><h1>關於衣序</h1><p className="about-lead">從自己的衣櫥出發，把每一天穿得更自在。</p><div className="about-grid"><article className="panel"><h2>我們在做什麼</h2><p>衣序是一個持續開發中的穿搭專案，結合天氣、場合、心情與版型偏好，協助你重新發現既有衣物的搭配方式。</p></article><article className="panel"><h2>資料由你掌握</h2><p>照片與衣物資料保存在此瀏覽器，不會同步到其他裝置。清除網站資料會移除衣櫥。衣物種類辨識提供待確認建議，其他細項仍需核對；目前未提供自動去背。</p></article></div><a className="quiet" href="#feedback">分享你的建議 ↗</a></section>}
{page==='feedback'&&<FeedbackPage/>}
</main><footer className="site-footer"><div><a className="brand" href="#studio">衣序<span>YIXU</span></a><p>穿得舒服，也穿得像自己。</p></div><nav aria-label="頁尾導覽"><a href="#about">關於我們</a><a href="#feedback">回饋</a><a href="#closet">衣櫥備份</a></nav><div className="footer-meta"><span>資料僅存在此瀏覽器，建議定期備份</span><span>© 2026 YIXU · {APP_VERSION} · 模型 {MODEL_VERSION}</span></div></footer>{status && /失敗|無法|不足|請先|未儲存|以下/.test(status) && <div className="error-notice" role="alert"><span>{status}</span><button type="button" aria-label="關閉提示" onClick={()=>setStatus('')}>×</button></div>}<dialog id="reset-dialog" ref={dialogRef}><h2>{clearMode?"清空本機衣櫥？":"重設搭配條件？"}</h2><p>{clearMode?"衣物會移至本機回收區，不再參與推薦；可從衣櫥下方逐件復原。":"這會重置天氣、場合、心情、當天情境、指定單品與搭配結果；保留個人設定及衣櫥。"}</p><div className="dialog-actions"><button id="cancel-reset" onClick={() => dialogRef.current.close()} className="quiet">保留資料</button><button id="confirm-reset" onClick={reset} disabled={saving} className="primary">{saving?"處理中…":clearMode?"確認清空衣櫥":"重置今天設定"}</button></div></dialog>
</>);
}

