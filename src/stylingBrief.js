import {positiveBriefText} from './briefLanguage.js';
import {occasionFromText,occasions} from './occasionTaxonomy.js';
import {templateGuidance} from './occasionTemplates.js';
import {comfortPlan} from './comfortPreferences.js';
import {bodyPalette,bodyStyleNote,hasBodyReference} from './bodyStyle.js';
// Deliberately bounded keyword rules, not a language model.
export const themes=[
 {name:'街頭',words:['街頭','嘻哈','street'],types:['T恤','帽T','大學T','運動鞋'],looks:[['寬鬆 T 恤','直筒長褲','休閒鞋'],['帽T','寬鬆長褲','運動鞋']],palette:['#343434','#d8d2c4','#ffffff']},
 {name:'復古',words:['復古','古著','retro'],types:['襯衫','針織衫','長褲','皮鞋'],looks:[['復古襯衫','直筒長褲','皮鞋'],['針織上衣','A 字裙','休閒鞋']],palette:['#785a42','#d9c6a5','#eee7da']},
 {name:'暗黑',words:['暗黑','哥德','goth'],types:['襯衫','長褲','靴子'],looks:[['黑色襯衫','黑色直筒褲','靴子'],['深色上衣','深色長裙','皮鞋']],palette:['#242424','#555151','#d8d2cb']},
 {name:'俐落正式',words:['正式','商務','會議','西裝'],types:['襯衫','長褲','西裝外套','皮鞋'],looks:[['素色襯衫','西裝長褲','皮鞋'],['簡潔針織上衣','直筒長褲','休閒皮鞋']],palette:['#373f47','#c8bba8','#faf8f3']},
 {name:'戶外休閒',words:['戶外','露營','健行','outdoor'],types:['T恤','長褲','運動鞋','帽子'],looks:[['透氣上衣','活動長褲','運動鞋'],['排汗上衣','輕量長褲','休閒鞋']],palette:['#756c54','#c7bfa7','#f4eee2']},
 {name:'柔和簡約',words:['簡約','日系','柔和','minimal','休閒'],types:['T恤','襯衫','針織衫','長褲','休閒鞋'],looks:[['素色上衣','直筒長褲','休閒鞋'],['簡潔襯衫','寬鬆長褲','平底鞋']],palette:['#c5b59d','#e8dfd0','#faf9f6']}
];
export function interpretBrief(data){
 const source=[data.customStyle,data.customActivity].filter(Boolean).join('；').toLowerCase();
 // Exclude negated clauses rather than claiming to interpret exclusions.
 const positive=positiveBriefText(source);
 const matches=themes.map(theme=>({theme,index:Math.min(...theme.words.map(w=>positive.indexOf(w)).filter(i=>i>=0))})).filter(x=>Number.isFinite(x.index)).sort((a,b)=>a.index-b.index);
 const theme=data.briefTheme==='default'?undefined:themes.find(t=>t.name===data.briefTheme)||matches[0]?.theme;
 const alternatives=matches.filter(x=>x.theme!==theme).map(x=>x.theme.name);
 const occasion=occasions.includes(data.briefOccasion)?data.briefOccasion:occasionFromText(positiveBriefText(data.customActivity),data.occasion);
 const manual=Boolean(occasions.includes(data.briefOccasion)||data.briefTheme==='default'||themes.some(t=>t.name===data.briefTheme));
 return {theme,occasion,alternatives,summary:source||manual?`${manual?'採用條件（含手動修正）':'文字規則參考'}：${theme?.name||'未辨識特定風格，沿用預設風格'}；場合採「${occasion}」。`:'',notice:source?'目前依有限關鍵字整理方向；否定句、特殊 dress code 與未辨識需求請自行核對。':''};
}
export function briefScore(item,data){return interpretBrief(data).theme?.types.includes(item.subtype)?4:0;}
export function resolveStyleColorData(data){return hasBodyReference(data)&&interpretBrief(data).theme?.name==='暗黑'?{...data,colorFamily:'mono',colorConstraint:'dark'}:data;}
export function buildInspiration(data,variant=0){
 data=resolveStyleColorData(data);
 const brief=interpretBrief(data),theme=brief.theme||(data.mood==='活力亮眼'?themes[0]:data.mood==='俐落自信'?themes[3]:themes[5]);
 const labels=[...theme.looks[variant%2]];
 const comfort=comfortPlan(data),cold=comfort.actualCold;
 if(comfort.targetThickness==='保暖')labels[0]=theme.name==='暗黑'?'深色保暖上衣':'保暖針織上衣';
 else if(comfort.targetThickness==='輕薄')labels[0]=theme.name==='街頭'?'輕薄短袖 T 恤':theme.name==='戶外休閒'?'透氣排汗上衣':theme.name==='暗黑'?'深色輕薄上衣':theme.name==='復古'?'輕薄復古襯衫':theme.name==='俐落正式'?'透氣素色襯衫':'輕薄素色上衣';
 const pieces=labels.map((label,i)=>({category:['上衣','下身','鞋子'][i],item:null,label}));
 if(comfort.layer)pieces.push({category:'外套',item:null,label:cold?'保暖外套':'輕便可脫外搭'});
 return {rulesVersion:'inspiration-v1',items:[],pieces,palette:bodyPalette(data,theme.palette),title:`風格靈感 0${variant+1}／${theme.name}`,description:pieces.map(x=>x.label).join(' ＋ '),fit:(data.wear==='偏寬鬆'?'試穿時保留較寬鬆活動空間。':data.wear==='偏合身'?'試穿時確認肩線與腰身合身但不緊繃。':'先試穿確認活動空間與衣長。')+({凸顯腰線:' 可試高腰與紮衣。',拉長比例:' 可試上短下長與色彩延續。',平衡肩線:' 可試直筒下身平衡上下輪廓。'}[data.shape]||'')+' '+bodyStyleNote(data)+' 這不是身材量測或實際試穿，商品標籤與尺寸尚未驗證。',weather:`${data.temperature}°C · ${data.weather}。`+(data.weather==='下雨'?'請確認鞋底止滑與雨具；鞋款名稱不代表防水。':'依實際體感調整厚薄。'),context:(brief.summary||`未辨識特定風格，依預設風格以「${theme.name}」作為探索起點。`)+templateGuidance(data),warnings:[...(brief.alternatives.length?['同時出現多種方向，本次優先採用「'+theme.name+'」；其他方向：'+brief.alternatives.join('、')+'。']:[]),brief.notice||'可填寫活動與風格，讓方向更明確。','這些是款式方向，尚未核對商品庫存、價格、尺寸或活動規範。'],limitations:['本模式不使用衣櫥實物，不代表你已擁有這些衣物。','搜尋結果由外部網站提供，請自行確認材質、款式與購買條件。'],missing:pieces.map(x=>x.category),searches:pieces.map(x=>[data.styleRange==='偏男款'?'男款':data.styleRange==='偏女款'?'女款':data.styleRange==='中性'?'中性':'',theme.name,x.label].filter(Boolean).join(' '))};
}
