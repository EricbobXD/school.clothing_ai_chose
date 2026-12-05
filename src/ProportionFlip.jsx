import {matchesStyleRange} from './stylePreferences.js';
import {useState} from 'react';
import {availableProportions,nextProportion,resolveProportion,PROPORTIONS,proportionLabel} from './proportionOptions.js';
import {proportionDetails} from './profilePreferences.js';
export default function ProportionFlip({value,items:allItems,onChange,loading,notice,styleRange}){
 const items=allItems.filter(item=>matchesStyleRange(item,styleRange));
 const [turn,setTurn]=useState(0);
 const current=resolveProportion(value,items),available=availableProportions(items),details=proportionDetails(current,items);
 const locked=PROPORTIONS.filter(option=>!available.includes(option));
 const lockedGroups=locked.reduce((groups,option)=>{const basis=proportionDetails(option,items).basis;(groups[basis] ||= []).push(option);return groups;},{});
 function flip(){if(loading||available.length<2)return;setTurn(turn=>turn+1);onChange(nextProportion(current,items));}
 return <fieldset className="proportion-flip"><legend>想呈現的比例</legend><input type="hidden" name="shape" value={current}/><button type="button" className="flip-card" disabled={loading||available.length<2} aria-describedby="flip-help" aria-label={loading?'正在讀取比例選項':'切換比例，目前：'+proportionLabel(current)+(available.length>1?'，下一個：'+proportionLabel(nextProportion(current,items)): '，尚無其他可用選項')} onClick={flip}><span className={"flip-card-inner"+(turn?" is-flipping":"")} key={turn}><span className="flip-card-top"><strong>{proportionLabel(current)}</strong><span aria-hidden="true">↻</span></span><span className="flip-description">{current==='自然'?'依場合與穿著偏好，自在搭配。':details.description}</span><span className="flip-card-bottom"><span>{loading?'讀取衣物中…':available.length>1?'點擊翻牌切換':'添衣並標記版型後解鎖'}</span><span>{available.indexOf(current)+1} / {available.length}</span></span></span></button><div id="flip-help" className="flip-help" aria-live="polite"><ProportionDemo option={current}/>{current!=='自然'&&<p className="proportion-availability">目前穿著範圍可用下身 <strong>{details.count}</strong> 件</p>}{!loading&&locked.length>0&&<div className="locked-proportions">{Object.entries(lockedGroups).map(([basis,options])=><p key={basis}>{options.map(proportionLabel).join('、')}：目前範圍需{basis}</p>)}<a href="#closet">前往設定衣物標籤 →</a></div>}{notice&&<p>先前比例已重設，請選擇可用效果。</p>}</div></fieldset>;
}

function ProportionDemo({option}){
 const mode=option==='平衡肩線'?'balance':option==='凸顯腰線'?'waist':option==='拉長比例'?'length':'natural';
 const captions={natural:'依場合與舒適度搭配',balance:'增加下身份量，平衡上下輪廓',waist:'提高腰線，搭配紮衣或收腰',length:'上短下長，延續上下色彩'};
 const high=mode==='waist'||mode==='length',wide=mode==='balance';
 return <figure className={'proportion-preview preview-'+mode}>
  <svg viewBox="60 0 130 180" role="img" aria-label={proportionLabel(option)+'穿搭比例示意'}>
   <path d="M35 160H205" stroke="#ded3c3"/>
   <circle cx="120" cy="24" r="12" fill="#c9b59a"/>
   <path d="M102 43L84 53L73 88L88 94L97 69L99 101H141L143 69L152 94L167 88L156 53L138 43Z" fill={mode==='length'?'#a38a68':'#e5d8c3'} stroke="#a38a68" strokeWidth="2"/>
   <path d={wide?'M99 94H141L155 157H124L120 117L116 157H85Z':high?'M99 82H141L143 157H124L120 108L116 157H97Z':'M99 100H141L143 157H124L120 119L116 157H97Z'} fill="#a38a68" stroke="#806748" strokeWidth="2"/>
   {high&&<path d="M98 84H142" stroke="#fff9ee" strokeWidth="3"/>}
   {mode==='waist'&&<path d="M87 83H98M142 83H153M92 78L98 83L92 88M148 78L142 83L148 88" fill="none" stroke="#806748" strokeWidth="2"/>}
   {mode==='length'&&<path d="M178 52V154M174 58L178 52L182 58M174 148L178 154L182 148" fill="none" stroke="#806748" strokeWidth="2"/>}
  </svg><figcaption>{captions[mode]}</figcaption><small>穿法示意，非身材模擬或實際試穿</small>
 </figure>;
}

