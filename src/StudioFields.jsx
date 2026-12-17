import OccasionTemplates from './OccasionTemplates.jsx';
import BriefPreview from './BriefPreview.jsx';
import WeatherLocation from './WeatherLocation.jsx';
import {occasions} from './garmentSchema.js';

export default function StudioFields({conditions,context,weatherReset,onTemplate,onMode,onActivity,onStyle,onWeather,onChoice,children}){
 const {occasion,mood,environment,customActivity,customStyle,mode,briefOccasion,briefTheme}=conditions;
 const request=[customActivity,customStyle].filter(Boolean).join('；');
 return <section className="panel daily-panel integrated-studio">
  <div className="panel-heading"><h3>這次想怎麼穿</h3><fieldset className="mode-switch"><legend className="sr-only">建議來源</legend><div className="mode-switch-track" style={{'--mode-index':mode==='explore'?1:0}}>{[['wardrobe','我的衣櫥','實物搭配'],['explore','探索新風格','款式靈感']].map(([value,label,detail])=><label className={mode===value?'selected':''} key={value}><input type="radio" name="mode" value={value} aria-label={label+' · '+detail} checked={mode===value} onChange={()=>onMode(value)}/><span>{label}</span></label>)}</div></fieldset></div>
  <div className="studio-columns">
   <div className="studio-brief" role="group" aria-label="本次搭配需求">
    <label className="unified-request">活動、風格與需求<textarea id="brief-request" rows={3} maxLength={200} value={request} onChange={e=>{onActivity(e.target.value);onStyle('');}} placeholder="例如：週末戶外聚餐，想穿復古一點，不要太正式" aria-describedby="request-limit"/></label>
    <p id="request-limit" className="request-note">關鍵字輔助整理；必要限制請核對下方採用條件。</p>
    <OccasionTemplates conditions={{occasion,mood,environment,customActivity,customStyle}} onApply={onTemplate}/>
    <details className="brief-adjustments" name="studio-options"><summary>調整條件</summary>
     <p className="small">可補充描述或修改備用值；右側可直接指定採用條件。</p>
     <div className="custom-brief"><label>活動描述<input name="customActivity" maxLength={200} value={customActivity} onChange={e=>onActivity(e.target.value)}/></label><label>風格描述<input name="customStyle" maxLength={200} value={customStyle} onChange={e=>onStyle(e.target.value)}/></label></div>
     <div className="fields"><label>備用場合<select name="occasion" value={occasion} onChange={()=>{}}>{occasions.map(value=><option key={value}>{value}</option>)}</select></label><label>備用風格<select name="mood" value={mood} onChange={()=>{}}><option value="放鬆自在">輕鬆</option><option value="俐落自信">俐落</option><option value="溫柔沉靜">柔和</option><option value="活力亮眼">亮眼</option></select></label></div>
    </details>
   </div>
   <div className="daily-layout" role="group" aria-labelledby="weather-group-title"><h4 className="workspace-group-title" id="weather-group-title">天氣與環境</h4><div className="daily-context"><fieldset className="segment-field environment-setting"><legend>當天情境</legend><div className="segment-options animated-segments" style={{'--selected-index':['一般情境','室內冷氣','戶外活動'].indexOf(environment)}}>{[['一般情境','一般'],['室內冷氣','室內冷氣'],['戶外活動','戶外活動']].map(([value,label])=><label className={environment===value?'segment-option selected':'segment-option'} key={value}><input type="radio" name="environment" value={value} checked={environment===value} onChange={()=>{}}/><span>{label}</span></label>)}</div></fieldset></div><input type="hidden" name="weather" value={context.weather}/><input type="hidden" name="temperature" value={context.temperature}/><WeatherLocation value={context} key={weatherReset} onApply={onWeather}/><BriefPreview activity={customActivity} style={customStyle} occasion={occasion} mood={mood} briefOccasion={briefOccasion} briefTheme={briefTheme} onChoice={onChoice}/></div>
  </div>
  <div className="studio-card-bottom">{children}</div>
 </section>;
}
