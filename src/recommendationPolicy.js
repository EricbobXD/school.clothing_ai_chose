import {matchesOccasion,isFormalOccasion,isActiveOccasion} from './occasionTaxonomy.js';
import {briefScore,interpretBrief} from './stylingBrief.js';
import {comfortPlan,matchesWear} from './comfortPreferences.js';
import {matchesPreference} from './profilePreferences.js';
import {bodyColorScore} from './bodyStyle.js';
import {occasionsOf,canCombine} from './garmentSchema.js';
export function outerwearPlan(data){
 const comfort=comfortPlan(data),temperature=Number(data.temperature);
 const hasTemperature=data.temperature!==''&&data.temperature!=null&&Number.isFinite(temperature);
 const coolRain=hasTemperature&&data.weather==='下雨'&&temperature<28;
 return {recommended:comfort.layer||coolRain,critical:comfort.actualCold,reason:comfort.actualCold?'低溫建議補充保暖外層':data.environment==='室內冷氣'?'冷氣房建議可穿脫外層':coolRain?'雨天可攜帶輕便外層，防潑水能力需另行確認':'依體感決定是否攜帶外層'};
}
export function itemRisk(item,data){
 const {actualCold}=comfortPlan(data),temperature=Number(data.temperature);
 let risk=0;
 if(['上衣','外套'].includes(item.category)){
  if(actualCold&&item.thickness==='輕薄')risk+=2;
  if(actualCold&&item.thickness==='適中')risk+=1;
  if(!actualCold&&temperature>=28&&data.environment!=='室內冷氣'&&item.thickness==='保暖')risk+=2;
  if(item.category==='外套'&&!actualCold&&temperature>=22&&data.thermal!=='怕冷'&&item.thickness==='保暖')risk+=1;
 }
 if(item.category==='鞋子'&&item.subtype==='涼鞋'&&(actualCold||data.weather==='下雨'))risk+=2;
 return risk;
}
export function accessoryRelevant(item,data){
 if(item.category!=='配件')return false;
 switch(item.subtype){
  case '包袋':return true;
  case '帽子':return data.weather==='晴朗'&&(data.environment==='戶外活動'||isActiveOccasion(data.occasion));
  case '圍巾':return comfortPlan(data).actualCold;
  case '腰帶':return data.shape==='凸顯腰線';
  case '首飾':return ['朋友聚會','約會時光','表演派對','婚禮宴會'].includes(data.occasion)||data.mood==='活力亮眼';
  default:return false;
 }
}
const rgb=color=>/^#[0-9a-f]{6}$/i.test(color||'')?[1,3,5].map(i=>parseInt(color.slice(i,i+2),16)):[180,170,150];
const distance=(a,b)=>Math.hypot(...rgb(a).map((v,i)=>v-rgb(b)[i]));
function dressy(data){return ['正式會議','婚禮宴會'].includes(data.occasion)||data.mood==='俐落自信'||['復古','暗黑','俐落正式'].includes(interpretBrief(data).theme?.name);}
export function occasionSuitabilityWarning(item,data){
 if(matchesOccasion(occasionsOf(item),data.occasion))return '';
 const strict=['正式會議','婚禮宴會'].includes(data.occasion);
 const casual=strict&&(['T恤','背心','帽T','大學T'].includes(item.subtype)&&item.category==='上衣'||item.category==='下身'&&item.subtype==='短褲'||item.category==='鞋子'&&item.subtype==='涼鞋');
 const active=isActiveOccasion(data.occasion)&&item.category==='鞋子'&&item.subtype==='皮鞋';
 return casual?`「${item.name}」未標記適合正式場合，請核對服裝規範；有合適替代時優先選用。`:active?`「${item.name}」為皮鞋，請核對活動與步行需求。`:'';
}
function occasionMismatch(item,data){return (occasionsOf(item).length&&!matchesOccasion(occasionsOf(item),data.occasion)?1:0)+(occasionSuitabilityWarning(item,data)?1:0)+(item.category==='鞋子'&&item.subtype==='皮鞋'&&!dressy(data)?1:0);}
function hue(color){const [r,g,b]=rgb(color).map(x=>x/255),max=Math.max(r,g,b),min=Math.min(r,g,b),delta=max-min;return {saturation:delta,h:delta===0?0:((max===r?(g-b)/delta:max===g?(b-r)/delta+2:(r-g)/delta+4)*60+360)%360};}
export function colorContrast(items,data){
 if(data.mood!=='放鬆自在'||data.colorFamily||interpretBrief(data).theme)return 0;
 const core=items.filter(x=>['上衣','下身','外套'].includes(x.category)&&/^#[0-9a-f]{6}$/i.test(x.color||''));let penalty=0;
 for(let i=0;i<core.length;i++)for(let j=i+1;j<core.length;j++){
  const a=hue(core[i].color),b=hue(core[j].color),delta=Math.min(Math.abs(a.h-b.h),360-Math.abs(a.h-b.h));
  if(a.saturation>.1&&b.saturation>.1&&delta>70&&delta<160)penalty+=6;
 }
 return penalty;
}
function itemScore(item,data,palette){
 const comfort=comfortPlan(data);let score=briefScore(item,data)-Math.min(...palette.map(color=>distance(item.color,color)))/100+bodyColorScore(item,data,palette);
 if(item.thickness===comfort.targetThickness)score+=6;
 if(matchesOccasion(occasionsOf(item),data.occasion))score+=5;
 if(!occasionsOf(item).length)score+=1;
 if(matchesPreference(item,data.shape))score+=3;
 if(matchesWear(item,data.wear))score+=3;
 if(data.shape==='拉長比例'&&item.category==='上衣'&&item.topLength==='短版')score+=3;
 if(data.shape==='拉長比例'&&item.category==='下身'&&['九分','全長'].includes(item.bottomLength))score+=1;
 if(data.environment==='戶外活動'&&['自然','寬鬆'].includes(item.fit))score+=2;
 if(item.category==='鞋子'){
  if(data.environment==='戶外活動'||isActiveOccasion(data.occasion))score+=item.subtype==='運動鞋'?6:item.subtype==='休閒鞋'?4:0;
  if(isFormalOccasion(data.occasion)&&item.subtype==='皮鞋')score+=3;
 }
 return score;
}
function measure(items,data,palette){
 let score=items.reduce((sum,x)=>sum+itemScore(x,data,palette),0);
 const top=items.find(x=>x.category==='上衣'),bottom=items.find(x=>x.category==='下身');
 if(top&&bottom){const delta=distance(top.color,bottom.color)/442;score+=data.mood==='俐落自信'?delta*1.5:data.mood==='溫柔沉靜'||data.shape==='拉長比例'?(1-delta)*1.5:0;}
 const uppers=items.filter(x=>['上衣','外套'].includes(x.category));
 if(uppers.length>1&&uppers.every(x=>x.thickness==='保暖')&&!comfortPlan(data).actualCold)score-=4;
 return {items,score:score-colorContrast(items,data),occasionMismatch:items.reduce((n,x)=>n+occasionMismatch(x,data),0),risk:items.reduce((n,x)=>n+itemRisk(x,data),0)+(comfortPlan(data).layer&&!items.some(x=>x.category==='外套')&&items.filter(x=>x.category==='上衣').length<2?1:0),pending:items.filter(x=>!x.reviewed).length,key:items.map(x=>x.id).sort().join('|')};
}
const rank=(a,b)=>a.risk-b.risk||a.pending-b.pending||a.occasionMismatch-b.occasionMismatch||b.score-a.score||a.key.localeCompare(b.key);
const order=items=>[...items].sort((a,b)=>['上衣','下身','外套','鞋子','配件'].indexOf(a.category)-['上衣','下身','外套','鞋子','配件'].indexOf(b.category)||['內層','中層','外層'].indexOf(a.layering)-['內層','中層','外層'].indexOf(b.layering));
// Unknown labels are never counted as evidence of a different silhouette.
export function outfitDifference(first,next,pinnedIds=[]){
 const a=first.filter(x=>!pinnedIds.includes(x.id)),b=next.filter(x=>!pinnedIds.includes(x.id));
 let colors=0,shapes=0;const changed=b.filter(x=>!a.some(y=>y.id===x.id)).length;
 for(const item of b){const peer=a.find(x=>x.category===item.category&&x.layering===item.layering)||a.find(x=>x.category===item.category);if(!peer)continue;
 if(/^#[0-9a-f]{6}$/i.test(item.color||'')&&/^#[0-9a-f]{6}$/i.test(peer.color||''))colors+=Math.min(distance(item.color,peer.color)/180,1);
 const fields=['fit','silhouette','subtype','topLength','bottomLength'];shapes+=fields.some(key=>item[key]&&peer[key]&&item[key]!=='未設定'&&peer[key]!=='未設定'&&item[key]!==peer[key])?1:0;
 }
 const count=Math.max(a.length,b.length,1),changes=b.filter(x=>!a.some(y=>y.id===x.id)),coreChanged=changes.filter(x=>['上衣','下身','外套'].includes(x.category)).length;
 return {changed,coreChanged,onlyShoes:changed>0&&changes.every(x=>x.category==='鞋子'),color:colors/count,shape:shapes/count,score:changed*1.4+colors/count*3+shapes/count*3};
}
export function differenceMessage(d){return !d.changed?'目前符合天氣、場合與固定條件的替換不足，兩套使用相同衣物。':d.onlyShoes?'本次僅更換鞋款，上衣、下身與外層未改變，不代表不同的主體穿搭。':!d.coreChanged?'本次僅調整配件，主要衣物相同。':d.color<.15&&d.shape===0?'主件有替換，但已標記的配色與輪廓相近，視覺差異有限。':`更換 ${d.coreChanged} 件非固定主件，請比較照片與已填標籤確認差異。`;}
export function selectConsistentItems(wardrobe,fixed,variant,data,palette){
 const pinned=Array.isArray(fixed)?fixed:fixed?[fixed]:[];
 if(!canCombine(pinned))throw Error('指定衣物的分類或套疊層次互相衝突，請重新選擇。');
 let beam=[measure(pinned,data,palette)];
 const outer=outerwearPlan(data);
 for(const category of ['上衣','下身','外套','鞋子','配件']){
  if(pinned.some(x=>x.category===category)||category==='外套'&&!outer.recommended)continue;
  const pool=wardrobe.filter(x=>x.category===category&&(category!=='配件'||accessoryRelevant(x,data))&&!(category==='外套'&&!comfortPlan(data).actualCold&&Number(data.temperature)>=28&&x.thickness==='保暖'));
  const ranked=pool.map(x=>measure([x],data,palette)).sort(rank),lead=ranked[0];
  const diverse=lead?ranked.filter(x=>x.risk===lead.risk&&x.occasionMismatch<=lead.occasionMismatch&&x.pending<=lead.pending&&x.score>=lead.score-8).sort((a,b)=>outfitDifference(lead.items,b.items).score-outfitDifference(lead.items,a.items).score||rank(a,b)):[];
  const candidates=[...new Map([...ranked.slice(0,4),...diverse.slice(0,4),...ranked].map(x=>[x.key,x])).values()].slice(0,8).map(x=>x.items[0]);
  if(!candidates.length)continue;
  const expanded=[];
  for(const state of beam){const compatible=candidates.filter(x=>canCombine([...state.items,x]));if(!compatible.length)expanded.push(state);else for(const x of compatible)expanded.push(measure([...state.items,x],data,palette));}
  beam=expanded.sort(rank).slice(0,32);
 }
 if(comfortPlan(data).layer){
  const expanded=[];
  for(const state of beam){expanded.push(state);const extra=wardrobe.filter(x=>x.category==='上衣'&&!state.items.some(y=>y.id===x.id)&&x.thickness===comfortPlan(data).targetThickness&&canCombine([...state.items,x])).map(x=>measure([...state.items,x],data,palette)).sort(rank).slice(0,4);expanded.push(...extra);}
  // An extra compatible layer may help, but must not displace a safer or verified set.
  beam=expanded.sort(rank).slice(0,32);
 }
 const unique=[...new Map(beam.map(x=>[x.key,x])).values()].sort(rank),best=unique[0]||measure(pinned,data,palette);
 if(!variant)return order(best.items);
 const alternatives=unique.filter(x=>x.key!==best.key&&x.risk===best.risk&&x.occasionMismatch<=best.occasionMismatch&&x.pending<=best.pending&&x.score>=best.score-8);
 alternatives.sort((a,b)=>{const core=x=>Math.min(2,outfitDifference(best.items,x.items,pinned.map(y=>y.id)).coreChanged);const benefit=x=>x.score+outfitDifference(best.items,x.items,pinned.map(y=>y.id)).score;return core(b)-core(a)||benefit(b)-benefit(a)||rank(a,b);});
 return order((alternatives[0]||best).items);
}
