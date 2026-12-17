import {occasionNotes,isFormalOccasion} from './occasionTaxonomy.js';
import {bodyPalette,bodyStyleNote} from './bodyStyle.js';
import {templateGuidance} from './occasionTemplates.js';
import {interpretBrief,resolveStyleColorData} from './stylingBrief.js';
import {selectConsistentItems,outerwearPlan,accessoryRelevant,outfitDifference,differenceMessage,colorContrast,occasionSuitabilityWarning} from './recommendationPolicy.js';
import {comfortPlan,matchesWear,comfortExplanation} from './comfortPreferences.js';
import {matchesPreference,heightGuidance} from './profilePreferences.js';
import {occasionsOf,canCombine,normalizeGarment} from './garmentSchema.js';
import {matchesStyleRange,recommendationLimitations} from './stylePreferences.js';
function paletteFor(mood, color) {
  const base = {'放鬆自在':['#e9e0cf','#7b8568','#f9f6ee'],'俐落自信':['#343f3b','#d6d3cb','#faf9f4'],'溫柔沉靜':['#c3ada0','#eee6da','#797f6d'],'活力亮眼':['#c4804e','#e9e1cc','#516d79']}[mood]||['#e9e0cf','#7b8568','#f9f6ee'];
  return color ? [color,base[1],base[2]] : base;
}
export function buildRecommendation(data, fixed, variant, wardrobe = [],options={}) {
  data=resolveStyleColorData(data);
  const brief=interpretBrief(data);data={...data,occasion:brief.occasion};
  wardrobe=wardrobe.map(normalizeGarment);
  fixed=Array.isArray(fixed)?fixed.map(normalizeGarment):fixed?normalizeGarment(fixed):fixed;
  const temperature = Number(data.temperature);
  const cold = comfortPlan(data).actualCold;
  const warm = temperature >= 28 && !cold;
  const formal = isFormalOccasion(data.occasion);
  const fixedItems=Array.isArray(fixed)?fixed:fixed?[fixed]:[];
  if(fixedItems.some(item=>!matchesStyleRange(item,data.styleRange)))throw new Error('指定衣物不符合目前穿著範圍，請修改款式標籤或調整範圍。');
  wardrobe=wardrobe.filter(item=>matchesStyleRange(item,data.styleRange));
  const paletteItem=options.pinnedItems?.[0]||fixedItems[0];
  const basePalette = brief.theme&&!paletteItem?[...brief.theme.palette]:paletteFor(data.mood, paletteItem?.color);
  const palette = paletteItem?basePalette:bodyPalette(data,basePalette);
  if(paletteItem?.secondaryColor)palette[1]=paletteItem.secondaryColor;
  const items = options.exactItems ? fixedItems : selectConsistentItems(wardrobe,fixed,variant,data,palette);
  const top = cold ? '針織上衣' : formal ? '透氣襯衫' : variant ? '素色襯衫' : '棉質上衣';
  const bottom = formal ? '直筒西裝褲' : variant ? '高腰直筒褲' : '輕鬆寬褲';
  const outer = cold ? '保暖外套' : data.weather === '下雨' ? '輕量防潑水外套' : '薄襯衫外搭';
  const fit = {'自然':'保留活動空間，以合身肩線與自然垂墜的下身建立舒服輪廓。','平衡肩線':'選擇自然落肩或簡潔肩線，用直筒下身平衡整體視覺。','凸顯腰線':'選擇高腰下身，搭配上衣半紮或腰帶，呈現你喜歡的腰線。','拉長比例':'以高腰下身、上短下長的比例和同色鞋款延伸整體線條。'}[data.shape];
  const heightNote = data.height ? heightGuidance(data.height) : '';
  const weatherNote = cold ? '以可增減的保暖層次為主，注意頸部與腳部保暖。' : warm ? '優先選擇輕薄透氣的布料，外出留意防曬。' : '使用輕量層次，方便因應室內外溫差。';
  const rainNote = data.weather === '下雨' ? '雨天搭配防滑鞋底與方便收納的雨具，避免拖地褲長。' : data.weather === '晴朗' ? '戶外可加帽子或其他防曬配件。' : '';
  const occasionNote = occasionNotes[data.occasion];
  const moodNote = brief.theme?'':{'放鬆自在':'以低彩度自然色和柔軟材質營造自在感。','俐落自信':'以深淺對比與簡潔線條增加俐落感。','溫柔沉靜':'以柔和色階和細緻層次呈現沉靜氣氛。','活力亮眼':'選一個亮色作重點，其餘單品保持簡潔。'}[data.mood];
  const categories = ['上衣','下身','外套','鞋子','配件'].filter(category=>['上衣','下身'].includes(category)||items.some(item=>item.category===category)||(category==='外套'&&outerwearPlan(data).critical));
  const defaults = {上衣:top,下身:bottom,外套:outer};
  const pieces = categories.flatMap(category => {const matches=items.filter(item=>item.category===category);return matches.length?matches.map(item=>({category,item,label:item.name})): [{category,item:null,label:defaults[category]}];});
  const missing = categories.filter(category => !items.some(item=>item.category===category));
  const searches = pieces.map(piece => piece.item ? [piece.item.thickness,piece.item.fit,piece.item.waist,piece.item.silhouette,piece.item.topLength,piece.category].filter(value=>value&&value!=='未設定').join(' ') : piece.label);
  const warnings = items.filter(item => cold && ['上衣','外套'].includes(item.category) && item.thickness === '輕薄').map(item => `「${item.name}」標示為輕薄，寒冷時請另外加上保暖層。`);
  for(const shoe of items.filter(item=>item.category==='鞋子'&&item.subtype==='涼鞋')){
    if(cold)warnings.push(`「${shoe.name}」為涼鞋，低溫時請確認腳部保暖。`);
    if(data.weather==='下雨')warnings.push(`「${shoe.name}」為涼鞋，雨天請自行確認鞋底止滑與適用性。`);
  }
  if(!canCombine(items))throw Error('這套衣物的分類或套疊層次不相容，請重新組合。');
  if(items.some(item=>!matchesStyleRange(item,data.styleRange)))throw Error('這套衣物有單品不符合目前穿著範圍，請重新組合。');
  if(outerwearPlan(data).recommended&&!items.some(x=>x.category==='外套'))warnings.push(outerwearPlan(data).reason+'；衣櫥本套未選入外套，請依實際體感補足。');
  for(const item of items){
    if(!cold&&Number(data.temperature)>=28&&item.thickness==='保暖'&&['上衣','外套'].includes(item.category))warnings.push(`「${item.name}」標示保暖，高溫時請確認是否過熱。`);
    if(item.category==='配件'&&!accessoryRelevant(item,data))warnings.push(`「${item.name}」為你指定或替換的配件，請自行確認是否適合本次情境。`);
  }
  for(const item of items){const note=occasionSuitabilityWarning(item,data);if(note){const alternative=wardrobe.some(x=>x.category===item.category&&x.id!==item.id&&canCombine(items.map(y=>y.id===item.id?x:y))&&!occasionSuitabilityWarning(x,data)&&(!occasionsOf(x).length||occasionsOf(x).includes(data.occasion)));warnings.push(note+(alternative?' 衣櫥另有候選；本套綜合天氣與指定條件，請比較後調整。':' 衣櫥缺少已知合適的同分類替代，請補充衣物或核對場合標籤。'));}}
  if(colorContrast(items,data))warnings.push('配色偏好提醒：主要衣物色相對比明顯；想低調時可將其中一件換為中性色，並非宣稱這組配色錯誤。');
  if(items.some(x=>x.category==='鞋子'&&x.subtype==='皮鞋')&&data.weather==='下雨')warnings.push('鞋款資料不足：皮鞋分類不代表防水或止滑，雨天請核對材質與鞋底；休閒鞋也不能據分類保證防水。');
  if(data.weather==='下雨'&&items.some(x=>x.category==='外套'))warnings.push('外套分類不代表防水，請依商品資訊確認防潑水能力。');
  if(variant&&!options.exactItems){
    const first=selectConsistentItems(wardrobe,fixed,0,data,palette),changed=items.filter(x=>!first.some(y=>y.id===x.id));
    warnings.push(changed.length?'與提案一相比，更換 '+changed.map(x=>x.name).join('、')+'；保留指定單品與較合適的衣物。':'目前衣櫥或限制下沒有同等合適的不同組合，兩套使用相同衣物。');
    const difference=outfitDifference(first,items,fixedItems.map(x=>x.id));warnings.push(differenceMessage(difference));
  }
  const fitMatches=items.filter(item=>matchesPreference(item,data.shape));
  const wardrobeMatches=wardrobe.filter(item=>matchesPreference(item,data.shape));
  const fixedBottom=(options.pinnedItems??fixedItems).find(item=>item.category==='下身');
  const fitEvidence=data.shape && data.shape!=='自然' ? fitMatches.length
    ? `本套已選用符合「${data.shape}」的衣物：${fitMatches.map(item=>item.name).join('、')}。`
    : fixedBottom ? `本套保留你指定的「${fixedBottom.name}」，其版型未符合「${data.shape}」標籤。` : wardrobeMatches.length ? `衣櫥有符合「${data.shape}」的版型；本套綜合天氣、場合與提案變化，選用了其他單品。` : `衣櫥目前沒有符合「${data.shape}」的已標記版型；本套先依天氣與場合挑選，以上版型方向供試穿參考。` : '';
  return {rulesVersion:'rules-v5',items,pieces,palette,warnings,limitations:recommendationLimitations(items,wardrobe,data),title:variant ? '提案 02 / 換個角度的日常' : '提案 01 / 剛剛好的你',description:pieces.map(piece => piece.item?piece.label:'建議補充：'+piece.label).join(' ＋ '),fit:fit+' '+bodyStyleNote(data)+' '+heightNote+' '+fitEvidence+(data.shape==='拉長比例'?' 衣長依已填標籤排序；未填部分與色彩延續仍為穿法建議。':''),weather:weatherNote+rainNote+" "+comfortExplanation(data,items,wardrobe),context:occasionNote+moodNote+templateGuidance(data)+(brief.summary?" "+brief.summary+" "+brief.notice:""),missing,searches};
}
export function replaceRecommendationItem(data,current,targetId,replacementId,wardrobe,fixedIds=[]){
 if(fixedIds.includes(targetId))throw new Error('這件是指定單品，請先解除指定再更換。');
 const target=current.find(r=>r.id===targetId),replacement=wardrobe.find(r=>r.id===replacementId);
 if(!target||!replacement||target.id===replacement.id||target.category!==replacement.category||current.some(r=>r.id===replacement.id))throw new Error('請選擇同分類、尚未穿上的其他單品。');
 if(!matchesStyleRange(replacement,data.styleRange))throw new Error('這件衣物不符合目前穿著範圍。');
 const next=current.map(r=>r.id===targetId?replacement:r);
 if(!canCombine(next))throw new Error('這件與目前套疊層次衝突，請選擇其他單品。');
 return buildRecommendation(data,next,0,wardrobe,{exactItems:true,pinnedItems:fixedIds.map(id=>next.find(item=>item.id===id)).filter(Boolean)});
}
