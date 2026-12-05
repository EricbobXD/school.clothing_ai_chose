import ProportionFlip from './ProportionFlip.jsx';
import ClassificationReviewDialog from './ClassificationReviewDialog.jsx';
import {confirmedClassificationBatch} from './classificationReview.js';
import {resolveProportion} from './proportionOptions.js';
import {installErrorFeedback,pulseError} from './errorFeedback.js';
import {preparationAction} from './preparationAction.js';
import {readProfile,writeProfile,PROFILE_DEFAULTS,profileImpact} from './profileStore.js';
import ColorSwatches from './ColorSwatches.jsx';
import {fillMissingAccent} from './garmentColors.js';
import ColorDialog from './ColorDialog.jsx';
import {categories,subtypes,subtypesFor,fitsFor,occasions,occasionsOf,layers,categoryPatch,normalizeGarment,dimensions,dimensionFields,dimensionLabels} from './garmentSchema.js';
import { useEffect, useRef, useState } from 'react';
import { buildRecommendation,replaceRecommendationItem } from './recommendations.js';
import ReplacementDialog from './ReplacementDialog.jsx';
import { loadWardrobe, saveItems, deleteItem, clearWardrobe } from './wardrobeStore.js';
import { prepareGarment } from './garmentProcessing.js';
import { outfitEligibility } from './outfitEligibility.js';
import WeatherLocation from './WeatherLocation.jsx';
import WardrobePicker from './WardrobePicker.jsx';
import AddGarmentsDialog from './AddGarmentsDialog.jsx';
import AnimatedDisclosure from './AnimatedDisclosure.jsx';
import FeedbackPage from './FeedbackPage.jsx';
import BackupControls from './BackupControls.jsx';
import {planWardrobeImport} from './wardrobeBackup.js';
const routeFromHash=()=>({ '#closet':'closet','#about':'about','#feedback':'feedback'}[window.location.hash] || 'studio');



function ItemEditor({item,onUpdate,onRemove,disabled}) {
  const [colorOpen,setColorOpen]=useState(false);
  const [notes,setNotes]=useState(item.notes || "");
  return <div className="item"><div className="item-photo"><img src={item.url} alt={item.name} /><button type="button" className="card-color-button" aria-label={"查看或修改主輔色 "+item.name} title="查看／修改主輔色" onClick={()=>setColorOpen(true)}><ColorSwatches item={item}/></button></div><button type="button" disabled={disabled} onClick={()=>onRemove(item.id)} aria-label={'移除 '+item.name}>×</button><p>{item.name}</p><div className="item-hashtags">{[["category",item.category],["fit",item.fit],...dimensionFields(item.category).map(field=>[field,item[field]]),["thickness",item.thickness],["subtype",item.subtype],["layering",item.layering],...occasionsOf(item).map(value=>["occasion",value])].filter(([,value])=>value && !["未設定","不限","不可套疊"].includes(value)).map(([field,value])=><span className={"item-badge tag-"+field} key={field+value}>#{value}</span>)}</div><p className="small">{item.reviewed?"已人工調整":item.processing?.classification==="suggested"?"模型建議 · 待你確認分類":item.processing?.classification==="predicted"?"模型預填大分類 · 請確認":item.processing?.classification==="uncertain"?"模型不確定 · 請手動分類":item.processing?.classification==="failed"?"辨識失敗 · 可手動補充":item.modelAssessment?"模型建議 · 待你確認分類":"尚未辨識 · 可手動補充"}</p>{!item.reviewed&&item.modelAssessment&&<p className="model-assessment">分類候選：{item.modelAssessment.suggestedCategory}{item.modelAssessment.subtypeAccepted?"／"+item.modelAssessment.suggestedSubtype:""} · {item.modelAssessment.calibrated?"校準分數":"分數"} {Math.round(item.modelAssessment.score*100)}%<span>分數不代表準確率；請確認主體與分類，其他欄位可手動補充。{item.modelAssessment.confidenceReason==="insufficient-calibration-samples"&&" 此類校準樣本不足，請手動確認。"}</span>{item.modelAssessment.accepted&&item.category==="未分類"&&<button type="button" className="quiet accept-model-category" disabled={disabled} onClick={()=>onUpdate(item.id,{...categoryPatch(item.modelAssessment.suggestedCategory),...(item.modelAssessment.subtypeAccepted&&subtypes[item.modelAssessment.suggestedCategory]?.includes(item.modelAssessment.suggestedSubtype)?{subtype:item.modelAssessment.suggestedSubtype}:{})})}>確認此分類</button>}</p>}<AnimatedDisclosure title="確認／調整衣物資料"><fieldset disabled={disabled}>{[['category','分類',categories],['subtype','細分類',['未設定',...subtypesFor(item.category,item.subtype)]],['fit','鬆緊',fitsFor(item.category)],...dimensionFields(item.category).map(field=>[field,dimensionLabels[field],dimensions[field]]),['thickness','厚薄',['未設定','適中','輕薄','保暖']]].map(([field,label,options])=><label key={field}>{label}<select value={options.includes(item[field])?item[field]:'未設定'} onChange={event=>onUpdate(item.id,field==='category'?categoryPatch(event.target.value):{[field]:event.target.value})}>{options.map(value=><option key={value}>{value}</option>)}</select></label>)}{['上衣','外套'].includes(item.category)&&<label>套疊角色<select value={item.layering || '不可套疊'} onChange={event=>onUpdate(item.id,{layering:event.target.value})}>{layers.map(value=><option key={value}>{value}</option>)}</select><span className="small">內層貼身、中層疊穿、外層罩穿。同分類不同層可組合；仍需確認尺寸。</span></label>}<fieldset className="occasion-options"><legend>適用場合（可複選）</legend><p className="small">不勾選表示不限；其他需求可填備註。</p>{occasions.map(value=><label key={value}><input type="checkbox" checked={occasionsOf(item).includes(value)} onChange={event=>onUpdate(item.id,{occasions:event.target.checked?[...occasionsOf(item),value]:occasionsOf(item).filter(option=>option!==value),occasion:'不限'})} />{value}</label>)}</fieldset><label>備註<textarea rows={3} maxLength={1000} value={notes} placeholder="例如：容易皺、適合搭哪件衣物…" onChange={event=>setNotes(event.target.value)} onBlur={()=>{if(notes!==(item.notes || ""))onUpdate(item.id,{notes});}} /></label></fieldset></AnimatedDisclosure>{colorOpen && <ColorDialog item={item} onUpdate={onUpdate} disabled={disabled} onClose={()=>setColorOpen(false)} />}</div>;
}

function Outfit({ proposal: p,onReplace,fixedIds=[] }) {
  return <article className="outfit"><h3>{p.title}</h3><p><strong>衣物組合</strong></p><div className="outfit-images">{p.items.map(item => <figure key={item.id}><img src={item.url} alt={item.name} /><figcaption>{item.name}<br />{[item.fit,...dimensionFields(item.category).map(field=>item[field]),item.thickness,...occasionsOf(item),item.layering].filter(value=>value&&!["不可套疊","未設定","不限"].includes(value)).join(' · ')}</figcaption>{onReplace&&<button type="button" className="quiet replace-one" aria-label={'更換 '+item.name} disabled={fixedIds.includes(item.id)} title={fixedIds.includes(item.id)?'這件是指定單品，請先解除指定':''} onClick={()=>onReplace(item)}>更換這一件</button>}</figure>)}</div><p>{p.description}</p>{p.missing.length > 0 && <p>建議補充（尚無照片）：{p.pieces.filter(piece => !piece.item).map(piece => piece.label).join('、')}</p>}<p><strong>版型理由</strong><br />{p.fit}</p><p>{p.weather}</p>{p.warnings.map(warning => <p className="outfit-warning" key={warning}>{warning}</p>)}<p><strong>配色與場合</strong><br />{p.context}</p><div className="palette">{p.palette.map((color,i) => <i key={i} style={{background:color}} title={color} />)}</div><p><strong>看看相似款式</strong></p>{p.searches.map((term,i) => <a key={i} target="_blank" rel="noopener noreferrer" href={'https://www.google.com/search?tbm=shop&q='+encodeURIComponent(term)}>{term} ↗</a>)}</article>;
}
function Results({ result,onChangeItems,onReplace }) {
  const { data, fixed, proposals } = result;
  return <><p className="eyebrow">YOUR DAILY STYLE EDIT</p><h2>今天的你，剛剛好。</h2><p>{data.weather} · {data.temperature}°C / {data.occasion}<br />{{放鬆自在:"輕鬆",俐落自信:"俐落",溫柔沉靜:"柔和",活力亮眼:"亮眼"}[data.mood] || data.mood}{fixed?.length > 0 && ' · 已指定 '+fixed.map(item=>item.name).join('、')}{data.location && <><br />天氣來源：{data.location} · {data.weatherTime?.replace('T',' ')}</>}</p><Outfit proposal={proposals[0]} onReplace={onReplace} fixedIds={(fixed||[]).map(item=>item.id)} /><button type="button" className="quiet change-outfit" onClick={()=>onChangeItems(proposals[0].items)}>更換單品</button><details className="alternative"><summary>看看另一種搭法</summary><p className="small">衣物較少時，兩套可能使用相同單品。</p><Outfit proposal={proposals[1]} /></details><div className="result-note">依衣物資料與配色提供建議；模型預填資料可隨時校正。<br />賣場連結為搜尋結果。</div></>;
}

export default function App({ classifier } = {}) {
  useEffect(()=>installErrorFeedback(),[]);
  const [wardrobe, setWardrobe] = useState([]);
  const [page,setPage]=useState(routeFromHash);
  const [closetFilter,setClosetFilter]=useState("全部");
  useEffect(()=>{window.scrollTo({top:0,behavior:"instant"});},[page]);
  useEffect(()=>{const change=()=>{setPage(routeFromHash());};window.addEventListener("hashchange",change);return()=>window.removeEventListener("hashchange",change);},[]);
  const [loading,setLoading]=useState(true);
  const [saving,setSaving]=useState(false);
  const [clearMode,setClearMode]=useState(false);
  const [anchor, setAnchor] = useState([]);
  const [picking,setPicking]=useState(false),[weatherReset,setWeatherReset]=useState(0);
  const [initialProfile]=useState(()=>(()=>{try{return readProfile(window.localStorage);}catch{return {...PROFILE_DEFAULTS};}})());
  const [shape,setShape]=useState(initialProfile.shape);
  const [thermal,setThermal]=useState(initialProfile.thermal),[wear,setWear]=useState(initialProfile.wear),[environment,setEnvironment]=useState('一般情境');
  const [height,setHeight]=useState(initialProfile.height);
  const [proportionNotice,setProportionNotice]=useState('');
  const [uploading, setUploading] = useState(false);
  const [status, setStatusValue] = useState('');
  function setStatus(value){setStatusValue(value);if(value&&/失敗|無法|不足|請先|未儲存|以下/.test(value))pulseError(document.querySelector(page==='closet'?'.closet-page':'.preparation-card'));}
  const [result, setResult] = useState(null);
  const [replacementTarget,setReplacementTarget]=useState(null);
  const [context,setContext]=useState({weather:"晴朗",temperature:""});
  const [adding,setAdding]=useState(false);
  const [reviewIds,setReviewIds]=useState([]);
  const [profileStored,setProfileStored]=useState(true),[profileJustSaved,setProfileJustSaved]=useState(false);
  const previousProfile=useRef(JSON.stringify(initialProfile));
  const personal={height,thermal,wear,shape};
  const impact=profileImpact({...personal,shape:'自然'},environment);
  useEffect(()=>{if(!loading&&resolveProportion(shape,wardrobe)!==shape){setShape('自然');setProportionNotice('衣櫥沒有對應衣物，已恢復不特別指定。');setResult(null);}},[loading,wardrobe,shape]);
  const profileIsDefault=Object.entries(PROFILE_DEFAULTS).every(([key,value])=>personal[key]===value);
  const heightValid=height===''||(Number.isFinite(Number(height))&&Number(height)>=80&&Number(height)<=250);
  useEffect(()=>{
    setProfileJustSaved(false);
    if(!heightValid)return;
    const serialized=JSON.stringify({height,thermal,wear,shape}),changed=serialized!==previousProfile.current;
    let saved=false;try{saved=writeProfile(window.localStorage,{height,thermal,wear,shape});}catch{}
    setProfileStored(saved);
    if(saved){previousProfile.current=serialized;if(changed){setProfileJustSaved(true);const timer=setTimeout(()=>setProfileJustSaved(false),2200);return()=>clearTimeout(timer);}}
  },[height,thermal,wear,shape,heightValid]);
  function restoreProfile(){setHeight(PROFILE_DEFAULTS.height);setThermal(PROFILE_DEFAULTS.thermal);setWear(PROFILE_DEFAULTS.wear);setShape(PROFILE_DEFAULTS.shape);setProportionNotice('');invalidate();}

  const weatherReady=context.temperature!=="" && Number.isFinite(Number(context.temperature));
  const eligibility=outfitEligibility(wardrobe,context,anchor);
  const busy=loading||uploading||saving;
  const nextAction=preparationAction(eligibility,weatherReady,busy);
  function focusWeather(){document.querySelector('.weather-location')?.scrollIntoView({behavior:'smooth',block:'center'});document.querySelector('.weather-location input')?.focus();}

  function changeForm(event){const {name,value}=event.target;if(name==="weather"||name==="temperature")setContext(current=>({...current,[name]:value,location:undefined,time:undefined}));if(name==="thermal")setThermal(value);if(name==="wear")setWear(value);if(name==="environment")setEnvironment(value);if(name==="shape")setShape(value);if(name==="height")setHeight(value);invalidate();}
  const formRef = useRef(null), dialogRef = useRef(null), resultRef = useRef(null), sidebarRef = useRef(null);
  const epochRef = useRef(0), urlsRef = useRef(new Set());
  useEffect(() => {
    let active=true;
    loadWardrobe().then(async stored=>{
      const items=[];
      for(const item of stored){if(!active)return;items.push(await fillMissingAccent(normalizeGarment(item)));}
      if(!active)return;
      const changed=items.filter((item,index)=>item!==stored[index]);
      if(changed.length)try{await saveItems(changed);}catch{if(active)setStatus('衣物資料已整理，但無法儲存；請確認本機儲存空間。');}

      if(!active) return;
      setWardrobe(items.map(item=>{const url=URL.createObjectURL(item.blob);urlsRef.current.add(url);return {...item,url};}));
    }).catch(()=>{if(active)setStatus('無法讀取本機衣櫥，請確認瀏覽器允許網站儲存資料。');}).finally(()=>{if(active)setLoading(false);});
    return ()=>{active=false;epochRef.current++;urlsRef.current.forEach(url=>URL.revokeObjectURL(url));urlsRef.current.clear();};
  }, []);
  useEffect(() => { if (result && window.innerWidth < 621) resultRef.current.scrollIntoView({behavior:'smooth',block:'start'}); }, [result]);
  function invalidate() { if (result) { setResult(null); setStatus('設定已變更，請重新產生穿搭提案。'); } }
  function release(url) { URL.revokeObjectURL(url); urlsRef.current.delete(url); }
  async function addFiles(event) {
    const input=event.target, files=[...input.files], epoch=epochRef.current;
    setUploading(true); const added=[], errors=[];
    for(const file of files) {
      if(!['image/jpeg','image/png','image/webp'].includes(file.type)||file.size>5*1024*1024){errors.push(file.name+'：請選擇 5 MB 以下的 JPG、PNG 或 WebP。');continue;}
      try {added.push(await prepareGarment(file,classifier));} catch {errors.push(file.name+'：圖片無法讀取。');}
    }
    try {
      if(epoch!==epochRef.current)return;
      await saveItems(added);
      const records=added.map(item=>{const url=URL.createObjectURL(item.blob);urlsRef.current.add(url);return {...item,url};});
      setWardrobe(current=>[...current,...records]);invalidate();
      if(records.length)setReviewIds(records.map(item=>item.id));
      setStatus(errors.join(' ') || '已儲存至本機衣櫥；可展開單件衣物調整資料。');
    } catch {setStatus('衣物未儲存成功，可能儲存空間不足或瀏覽器禁止儲存。請重試。');}
    finally {setUploading(false);input.value='';}
  }
  async function removeItem(id) {
    setSaving(true);
    try {await deleteItem(id);const item=wardrobe.find(item=>item.id===id);if(item)release(item.url);setWardrobe(current=>current.filter(item=>item.id!==id));setAnchor(current=>current.filter(value=>value!==id));invalidate();}
    catch {setStatus('刪除失敗，衣物仍保留，請重試。');} finally {setSaving(false);}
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
  async function updateItem(id,patch) {
    const item=wardrobe.find(item=>item.id===id);if(!item)return;
    setSaving(true);
    try {await saveItems([{...item,...patch,reviewed:true}]);setWardrobe(current=>current.map(item=>item.id===id?{...item,...patch,reviewed:true}:item));invalidate();setStatus('');return true;}
    catch {setStatus('修改未儲存成功，請重試。');return false;}finally{setSaving(false);}
  }
  async function importBackup(records) {
    setSaving(true);
    const plan=planWardrobeImport(wardrobe,records),added=[];
    try {
      for(const item of plan.items){
        const url=URL.createObjectURL(item.blob);
        try{const image=new Image();image.src=url;await image.decode();added.push({...item,url});}
        catch(error){URL.revokeObjectURL(url);throw error;}
      }
      await saveItems(plan.items);
      added.forEach(item=>urlsRef.current.add(item.url));
      setWardrobe(current=>[...current,...added]);invalidate();
      return {added:added.length,skipped:plan.skipped};
    }catch{added.forEach(item=>URL.revokeObjectURL(item.url));return null;}
    finally{setSaving(false);}
  }
  function generate(event) {
    event.preventDefault();
    if(!weatherReady){setStatus("請先查詢地點天氣，或使用手動備用設定。");return;}
    if (uploading || loading || saving) { setStatus('圖片正在處理，請稍後再產生搭配。'); return; }
    const data = Object.fromEntries(new FormData(formRef.current));
    const fixed = anchor.map(id=>wardrobe.find(item=>item.id===id)).filter(Boolean);
    if(context.location){data.location=context.location;data.weatherTime=context.time;}
    const check=outfitEligibility(wardrobe,data,anchor);
    if(!check.canGenerate){setResult(null);setStatus(check.missing.length?"請先加入並分類："+check.missing.join("、"):"請確認指定衣物分類。");return;}
    if(fixed?.category==='未分類'){setStatus('請先展開這件衣物的資料並選擇分類，再作為搭配核心。');return;}
    setResult({data,fixed,proposals:[0,1].map(variant => buildRecommendation(data,fixed,variant,wardrobe))});
    setStatus('已產生搭配；可展開查看另一種搭法。');
  }
  async function reset() {
    if(clearMode){
      setSaving(true);
      try {await clearWardrobe();wardrobe.forEach(item=>release(item.url));setWardrobe([]);setAnchor([]);setResult(null);setStatus('本機衣櫥已清空。');dialogRef.current.close();}
      catch {setStatus('清空失敗，衣櫥仍保留，請重試。');}finally{setSaving(false);}
      return;
    }
    setAnchor([]);setResult(null);setContext({weather:'晴朗',temperature:''});setEnvironment('一般情境');setWeatherReset(value=>value+1);for(const name of ['occasion','mood']){const field=formRef.current.elements.namedItem(name);field.selectedIndex=0;}
    setStatus('已重置今天的設定，衣櫥已保留。');dialogRef.current.close();
  }

return (<>
{result&&replacementTarget&&<ReplacementDialog target={replacementTarget} selected={result.proposals[0].items} wardrobe={wardrobe} onClose={()=>setReplacementTarget(null)} onSelect={id=>{try{const proposal=replaceRecommendationItem(result.data,result.proposals[0].items,replacementTarget.id,id,wardrobe,result.fixed.map(item=>item.id));setResult({...result,proposals:[proposal,result.proposals[1]]});setReplacementTarget(null);}catch(error){setStatus("無法更換："+error.message);}}} />}
{adding && <AddGarmentsDialog onFiles={addFiles} onClose={()=>setAdding(false)} />}
{reviewIds.length>0&&<ClassificationReviewDialog items={wardrobe.filter(item=>reviewIds.includes(item.id))} onConfirm={confirmClassifications} onClose={()=>{if(!saving)setReviewIds([]);}} />}
{picking && <WardrobePicker items={wardrobe} selected={anchor} onConfirm={ids=>{setAnchor(ids);invalidate();}} onUpdate={updateItem} disabled={saving} onClose={()=>setPicking(false)} />}
<header className="app-header"><button type="button" className="brand brand-toggle" aria-label="衣序，開啟側邊選單" aria-haspopup="dialog" onClick={()=>sidebarRef.current.showModal()}>☰ <span className="brand-name">衣序</span></button><nav className="header-tabs" aria-label="頁面導覽"><a href="#studio" aria-current={page==="studio"?"page":undefined}>穿搭建議</a><a href="#closet" aria-current={page==="closet"?"page":undefined}>我的衣櫥</a></nav><button hidden={page!=="studio"} className="quiet" id="reset" onClick={()=>{setClearMode(false);dialogRef.current.showModal();}} disabled={uploading || saving || loading} title="重設天氣、場合、心情、當天情境及指定單品；保留個人設定與衣櫥">↺ 重設搭配條件</button></header><dialog className="sidebar-dialog" ref={sidebarRef} aria-labelledby="sidebar-title" onClick={event=>{if(event.target===sidebarRef.current)sidebarRef.current.close();}}><div className="sidebar-top"><h2 id="sidebar-title">衣序</h2><button type="button" className="quiet" aria-label="關閉選單" onClick={()=>sidebarRef.current.close()}>×</button></div><nav aria-label="主要導覽"><a href="#studio" onClick={()=>sidebarRef.current.close()}>穿搭工作室 ↗</a><a href="#closet" aria-current={page==="closet"?"page":undefined} onClick={()=>sidebarRef.current.close()}>我的衣櫥 ↗</a><a href="#about" onClick={()=>sidebarRef.current.close()}>關於我們 ↗</a><a href="#feedback" onClick={()=>sidebarRef.current.close()}>回饋 ↗</a></nav><p className="small">從你的衣櫥，找到今天的搭配。</p></dialog>
<main>
{!loading&&wardrobe.some(item=>!item.reviewed&&(item.modelAssessment||item.processing))&&<aside className="classification-pending"><span>有 {wardrobe.filter(item=>!item.reviewed&&(item.modelAssessment||item.processing)).length} 件衣物尚未確認分類</span><button type="button" className="quiet" disabled={busy} onClick={()=>setReviewIds(wardrobe.filter(item=>!item.reviewed&&(item.modelAssessment||item.processing)).map(item=>item.id))}>檢查分類</button></aside>}
<div hidden={page!=="studio"}>

<div className="workspace dashboard" id="studio"><form id="styling-form" ref={formRef} onSubmit={generate} onChange={changeForm}>
<section className="panel daily-panel"><div className="panel-heading"><span className="number">01</span><div><h3>今天怎麼穿</h3><p>選擇場合、風格與地點</p></div></div><div className="daily-layout"><div className="daily-context"><div className="fields"><label>活動場合<select name="occasion"><option>日常出門</option><option>上班通勤</option><option>朋友聚會</option><option>約會時光</option><option>戶外走走</option></select></label><label>今天想穿的風格<select name="mood"><option value="放鬆自在">輕鬆</option><option value="俐落自信">俐落</option><option value="溫柔沉靜">柔和</option><option value="活力亮眼">亮眼</option></select></label></div><fieldset className="segment-field environment-setting"><legend>當天情境</legend><div className="segment-options animated-segments" style={{'--selected-index':['一般情境','室內冷氣','戶外活動'].indexOf(environment)}}>{[['一般情境','一般'],['室內冷氣','室內冷氣'],['戶外活動','戶外活動']].map(([value,label])=><label className={environment===value?'segment-option selected':'segment-option'} key={value}><input type="radio" name="environment" value={value} checked={environment===value} onChange={()=>{}}/><span>{label}</span></label>)}</div></fieldset></div><input type="hidden" name="weather" value={context.weather}/><input type="hidden" name="temperature" value={context.temperature}/><WeatherLocation value={context} key={weatherReset} onApply={data=>{setContext(data);invalidate();}} /></div></section><section className="panel profile-settings" aria-labelledby="profile-title"><div className="profile-heading"><h3 id="profile-title">個人設定</h3><span>自動儲存</span></div><div className="profile-content"><div className="comfort-segments">{[['thermal','體感偏好',thermal,[['怕冷','怕冷'],['一般','一般'],['怕熱','怕熱']]],['wear','穿著偏好',wear,[['偏合身','合身'],['不限','不限'],['偏寬鬆','寬鬆']]]].map(([name,label,value,options])=><fieldset className="segment-field" key={name}><legend>{label}</legend><div className="segment-options animated-segments" style={{'--selected-index':options.findIndex(([option])=>option===value)}}>{options.map(([option,text])=><label className={value===option?'segment-option selected':'segment-option'} key={option}><input type="radio" name={name} value={option} checked={value===option} onChange={()=>{}}/><span>{text}</span></label>)}</div></fieldset>)}</div><div className="profile-effects"><ProportionFlip value={shape} items={wardrobe} loading={loading} notice={proportionNotice} onChange={value=>{setShape(value);setProportionNotice('');invalidate();}}/><div className="profile-height-row"><label className="profile-height">身高 <span>cm · 選填</span><input name="height" value={height} onChange={()=>{}} type="number" min="80" max="250" placeholder="例如 170" /></label></div></div>{impact&&<div className="profile-live" aria-live="polite"><p className="preference-impact">{impact}</p></div>}<div className="profile-actions"><span className="small" role={!heightValid||!profileStored?"alert":"status"}>{!heightValid?"請填寫 80–250 cm 的身高":!profileStored?"無法儲存，重新整理後可能遺失":profileJustSaved?"✓ 已儲存":"僅存本機"}</span><button type="button" className="quiet" disabled={profileIsDefault} onClick={restoreProfile}>恢復個人預設</button></div></div></section>
<section className="panel preparation-card" aria-labelledby="preparation-title"><div className="preparation-main"><div className="preparation-info"><div className="preparation-heading"><span className="number">02</span><h3 id="preparation-title">準備搭配</h3></div><div id="eligibility" aria-live="polite">{busy?<p className="small">正在讀取或處理衣物…</p>:<><strong>{nextAction.kind==='generate'?'✓ 條件已齊，可以開始搭配':eligibility.missing.length||!weatherReady?'還差：':'請檢查指定單品分類與套疊層次'}</strong><div className="missing-actions">{eligibility.missing.map(category=><button type="button" className="missing-step" key={category} onClick={()=>{window.location.hash='closet';}}>{category} <span aria-hidden="true">＋</span></button>)}{!weatherReady&&<button type="button" className="missing-step" onClick={focusWeather}>天氣 <span aria-hidden="true">→</span></button>}</div></>}</div></div><button type={nextAction.kind==='generate'?'submit':'button'} className="primary preparation-primary" disabled={busy} aria-describedby="eligibility" onClick={()=>{if(nextAction.kind==='closet')window.location.hash='closet';else if(nextAction.kind==='weather')focusWeather();else if(nextAction.kind==='selection')setPicking(true);}}>{nextAction.label}<span aria-hidden="true">{nextAction.kind==='generate'?' ✦':' →'}</span></button></div>{!busy&&<div className="preparation-secondary">{wardrobe.length>0?<><span>衣櫥 {wardrobe.length} 件{anchor.length>0?' · 已指定 '+anchor.length+' 件':' · 自動搭配'}</span><button type="button" className="text-button" onClick={()=>setPicking(true)}>選擇組合單品</button>{anchor.length>0&&<button type="button" className="text-button" onClick={()=>{setAnchor([]);invalidate();}}>改為自動搭配</button>}{nextAction.kind!=='closet'&&<a href="#closet">管理衣櫥 ↗</a>}</>:<span>到衣櫥加入並分類上衣、下身各一件，即可開始。</span>}{anchor.length>0&&<p className="selected-names">{anchor.map(id=>wardrobe.find(item=>item.id===id)?.name).filter(Boolean).join('、')}</p>}</div>}</section></form>
{result && <aside><section className="result panel ready" id="result" ref={resultRef} aria-live="polite"><Results result={result} onReplace={item=>setReplacementTarget(item)} onChangeItems={items=>{setAnchor(items.map(item=>item.id));setPicking(true);}} /></section></aside>}</div>

</div>
{page==='closet'&&<section className="closet-page"><div className="page-heading"><div><p className="eyebrow">YOUR WARDROBE</p><h1>我的衣櫥</h1><p>{wardrobe.length} 件衣物 · {['上衣','下身'].filter(category=>!wardrobe.some(item=>item.category===category)).length?'還需加入並分類：'+['上衣','下身'].filter(category=>!wardrobe.some(item=>item.category===category)).join('、'):'基本組合已齊，可以前往穿搭建議'}</p></div>{wardrobe.length>0&&<button type="button" className="add-garment-button" disabled={busy} onClick={()=>setAdding(true)}>＋ 新增衣物</button>}</div>{wardrobe.length>0&&<><div className="closet-utilities"><a className="quiet closet-start" href="#studio">前往穿搭建議 ↗</a><button type="button" className="quiet" disabled={busy} onClick={()=>{setClearMode(true);dialogRef.current.showModal();}}>清空衣櫥</button></div><nav className="closet-filters" aria-label="衣櫥分類">{['全部',...categories].map(category=><button type="button" className="quiet" key={category} aria-pressed={closetFilter===category} onClick={()=>setClosetFilter(category)}>{category} <span>{category==='全部'?wardrobe.length:wardrobe.filter(item=>item.category===category).length}</span></button>)}</nav></>}{loading?<p>正在讀取衣櫥…</p>:!wardrobe.length?<div className="closet-empty first-garment"><svg viewBox="0 0 100 85" width="80" height="68" fill="none" aria-hidden="true"><path d="M37 17c0-16 26-16 26 0 0 9-13 11-13 20v4L13 64c-4 3-2 9 3 9h68c5 0 7-6 3-9L50 41" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"/></svg><h2>從第一件喜歡的衣服開始</h2><p>先加入上衣與下身各一件，即可開始搭配。</p><button type="button" className="primary" disabled={busy} onClick={()=>setAdding(true)}>＋ 加入第一件衣物</button><span>從相簿批量加入，或直接拍照</span></div>:categories.filter(category=>closetFilter==='全部'||closetFilter===category).map(category=>{const items=wardrobe.filter(item=>item.category===category);return items.length?<section className="closet-group" key={category}><h2>{category}<span>{items.length} 件</span></h2><div className="closet-grid">{items.map(item=><ItemEditor key={item.id} item={item} onUpdate={updateItem} onRemove={removeItem} disabled={busy}/>)}</div></section>:closetFilter!=='全部'?<p key={category}>這個分類還沒有衣物。</p>:null;})}<BackupControls items={wardrobe} disabled={busy} onImport={importBackup}/></section>}
{page==='about'&&<section className="info-page"><p className="eyebrow">ABOUT YIXU</p><h1>關於衣序</h1><p className="about-lead">從自己的衣櫥出發，把每一天穿得更自在。</p><div className="about-grid"><article className="panel"><h2>我們在做什麼</h2><p>衣序是一個持續開發中的穿搭專案，結合天氣、場合、心情與版型偏好，協助你重新發現既有衣物的搭配方式。</p></article><article className="panel"><h2>資料由你掌握</h2><p>照片與衣物資料保存在此瀏覽器，不會同步到其他裝置。清除網站資料會移除衣櫥；模型辨識與去背目前尚未啟用。</p></article></div><a className="quiet" href="#feedback">分享你的建議 ↗</a></section>}
{page==='feedback'&&<FeedbackPage/>}
</main><footer className="site-footer"><div><a className="brand" href="#studio">衣序<span>YIXU</span></a><p>穿得舒服，也穿得像自己。</p></div><nav aria-label="頁尾導覽"><a href="#about">關於我們</a><a href="#feedback">回饋</a><a href="#closet">衣櫥備份</a></nav><div className="footer-meta"><span>資料僅存在此瀏覽器，建議定期備份</span><span>© 2026 YIXU</span></div></footer>{status && /失敗|無法|不足|請先|未儲存|以下/.test(status) && <div className="error-notice" role="alert"><span>{status}</span><button type="button" aria-label="關閉提示" onClick={()=>setStatus('')}>×</button></div>}<dialog id="reset-dialog" ref={dialogRef}><h2>{clearMode?"清空本機衣櫥？":"重設搭配條件？"}</h2><p>{clearMode?"這會刪除此瀏覽器保存的所有衣物照片與標籤，無法復原。":"這會重置天氣、場合、心情、當天情境、指定單品與搭配結果；保留個人設定及衣櫥。"}</p><div className="dialog-actions"><button id="cancel-reset" onClick={() => dialogRef.current.close()} className="quiet">保留資料</button><button id="confirm-reset" onClick={reset} disabled={saving} className="primary">{saving?"處理中…":clearMode?"確認清空衣櫥":"重置今天設定"}</button></div></dialog>
</>);
}
