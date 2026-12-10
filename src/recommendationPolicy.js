import {matchesOccasion,isFormalOccasion,isActiveOccasion} from './occasionTaxonomy.js';
import {briefScore} from './stylingBrief.js';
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
  if(!actualCold&&temperature>=28&&data.environment!=='室內冷氣'&&item.thickness==='保暖')risk+=2;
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
 return {items,score,risk:items.reduce((n,x)=>n+itemRisk(x,data),0)+(comfortPlan(data).layer&&!items.some(x=>x.category==='外套')&&items.filter(x=>x.category==='上衣').length<2?1:0),pending:items.filter(x=>!x.reviewed).length,key:items.map(x=>x.id).sort().join('|')};
}
const rank=(a,b)=>a.risk-b.risk||a.pending-b.pending||b.score-a.score||a.key.localeCompare(b.key);
const order=items=>[...items].sort((a,b)=>['上衣','下身','外套','鞋子','配件'].indexOf(a.category)-['上衣','下身','外套','鞋子','配件'].indexOf(b.category)||['內層','中層','外層'].indexOf(a.layering)-['內層','中層','外層'].indexOf(b.layering));
// Unknown labels are never counted as evidence of a different silhouette.
export function outfitDifference(first,next,pinnedIds=[]){
 const a=first.filter(x=>!pinnedIds.includes(x.id)),b=next.filter(x=>!pinnedIds.includes(x.id));
 let colors=0,shapes=0;const changed=b.filter(x=>!a.some(y=>y.id===x.id)).length;
 for(const item of b){const peer=a.find(x=>x.category===item.category&&x.layering===item.layering)||a.find(x=>x.category===item.category);if(!peer)continue;
 if(/^#[0-9a-f]{6}$/i.test(item.color||'')&&/^#[0-9a-f]{6}$/i.test(peer.color||''))colors+=Math.min(distance(item.color,peer.color)/180,1);
 const fields=['fit','silhouette','subtype','topLength','bottomLength'];shapes+=fields.some(key=>item[key]&&peer[key]&&item[key]!=='未設定'&&peer[key]!=='未設定'&&item[key]!==peer[key])?1:0;
 }
 const count=Math.max(a.length,b.length,1);return {changed,color:colors/count,shape:shapes/count,score:changed*1.4+colors/count*3+shapes/count*3};
}
export function selectConsistentItems(wardrobe,fixed,variant,data,palette){
 const pinned=Array.isArray(fixed)?fixed:fixed?[fixed]:[];
 if(!canCombine(pinned))throw Error('指定衣物的分類或套疊層次互相衝突，請重新選擇。');
 let beam=[measure(pinned,data,palette)];
 const outer=outerwearPlan(data);
 for(const category of ['上衣','下身','外套','鞋子','配件']){
  if(pinned.some(x=>x.category===category)||category==='外套'&&!outer.recommended)continue;
  const pool=wardrobe.filter(x=>x.category===category&&(category!=='配件'||accessoryRelevant(x,data))&&!(category==='外套'&&!comfortPlan(data).actualCold&&Number(data.temperature)>=28&&x.thickness==='保暖'));
  const ranked=pool.map(x=>measure([x],data,palette)).sort(rank),lead=ranked[0];
  const diverse=lead?ranked.filter(x=>x.risk===lead.risk&&x.pending<=lead.pending&&x.score>=lead.score-8).sort((a,b)=>outfitDifference(lead.items,b.items).score-outfitDifference(lead.items,a.items).score||rank(a,b)):[];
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
 const alternatives=unique.filter(x=>x.key!==best.key&&x.risk===best.risk&&x.pending<=best.pending&&x.score>=best.score-8);
 alternatives.sort((a,b)=>{const benefit=x=>x.score+outfitDifference(best.items,x.items,pinned.map(y=>y.id)).score;return benefit(b)-benefit(a)||rank(a,b);});
 return order((alternatives[0]||best).items);
}
