import {useEffect,useState} from 'react';
export const UI_KEY='yixu-interface-v1';
export default function InterfaceSettings({visible}){
 const [value,setValue]=useState(()=>{try{const v=JSON.parse(localStorage.getItem(UI_KEY));return {reduceMotion:v?.reduceMotion===true,density:v?.density==='compact'?'compact':'comfortable'};}catch{return {reduceMotion:false,density:'comfortable'};}}),[error,setError]=useState('');
 useEffect(()=>{document.documentElement.dataset.motion=value.reduceMotion?'reduce':'system';document.documentElement.dataset.closetDensity=value.density;},[value]);
 useEffect(()=>{function sync(e){if(e.key!==UI_KEY)return;try{const v=JSON.parse(e.newValue);setValue({reduceMotion:v?.reduceMotion===true,density:v?.density==='compact'?'compact':'comfortable'});}catch{}}addEventListener('storage',sync);return()=>removeEventListener('storage',sync);},[]);
 function update(patch){const next={...value,...patch};try{localStorage.setItem(UI_KEY,JSON.stringify(next));setValue(next);setError('');}catch{setError('介面設定未儲存，請檢查瀏覽器空間後重試。');}}
 return <section hidden={!visible} className="interface-settings panel" aria-label="介面細項設定"><div><h2>介面設定</h2><p>僅存本機；獨立於穿搭偏好與衣櫥備份。</p></div><label className="motion-preference"><input type="checkbox" checked={value.reduceMotion} onChange={e=>update({reduceMotion:e.target.checked})}/>減少動畫<span>關閉時依裝置設定</span></label><fieldset className="density-toggle"><legend>衣櫥顯示密度</legend><div>{[['comfortable','舒適'],['compact','緊湊']].map(([id,label])=><label key={id} className={value.density===id?'selected':''}><input type="radio" name="interfaceDensity" value={id} checked={value.density===id} onChange={()=>update({density:id})}/><span>{label}</span></label>)}</div></fieldset>{error&&<p role="alert">{error}</p>}</section>;
}
