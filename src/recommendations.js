import {comfortPlan,matchesWear,comfortExplanation} from './comfortPreferences.js';
import {matchesPreference,heightGuidance} from './profilePreferences.js';
import {occasionsOf,canCombine,normalizeGarment} from './garmentSchema.js';
function paletteFor(mood, color) {
  const base = {'放鬆自在':['#e9e0cf','#7b8568','#f9f6ee'],'俐落自信':['#343f3b','#d6d3cb','#faf9f4'],'溫柔沉靜':['#c3ada0','#eee6da','#797f6d'],'活力亮眼':['#c4804e','#e9e1cc','#516d79']}[mood];
  return color ? [color,base[1],base[2]] : base;
}
function distance(a,b) { const rgb = x => [1,3,5].map(i => parseInt(x.slice(i,i+2),16)); return Math.hypot(...rgb(a).map((x,i)=>x-rgb(b)[i])); }
function selectItems(wardrobe, fixed, variant, palette, cold, occasion, rain, shape, data) {
  const comfort=comfortPlan(data);
  const selected = Array.isArray(fixed) ? [...fixed] : fixed ? [fixed] : [];
  for (const category of ['上衣','下身','外套','鞋子','配件']) {
    if (selected.some(item => item.category === category) || (category === '外套' && !comfort.layer && !cold && !rain && occasion !== '上班通勤')) continue;
    const score = item => {
      let value = -Math.min(...palette.map(color => distance(item.color,color))) / 100;
      if (item.thickness === comfort.targetThickness) value += 6;
      if (occasionsOf(item).includes(occasion)) value += 5;
      if (occasionsOf(item).length===0) value += 1;
      if(matchesPreference(item,shape)) value += 3;
      if(matchesWear(item,data.wear))value+=3;
      if(shape==='拉長比例'&&item.category==='上衣'&&item.topLength==='短版')value+=3;
      if(shape==='拉長比例'&&item.category==='下身'&&['全長','九分'].includes(item.bottomLength))value+=1;
      if(data.environment==='戶外活動'&&['自然','寬鬆'].includes(item.fit))value+=2;
      if(category==='鞋子'){
        if(data.environment==='戶外活動'||occasion==='戶外走走')value+=item.subtype==='運動鞋'?6:item.subtype==='休閒鞋'?4:0;
        if(formalShoeOccasion(occasion)&&item.subtype==='皮鞋')value+=3;
        if((cold||rain)&&item.subtype==='涼鞋')value-=10;
      }
      return value;
    };
    const items = wardrobe.filter(item => item.category === category).sort((a,b) => score(b)-score(a));
    const suitable = items.filter(item => !cold || !['上衣','外套'].includes(category) || item.thickness !== '輕薄');
    const candidates = suitable.length ? suitable : items;
    if (candidates.length) selected.push(candidates[variant % Math.min(candidates.length,2)]);
  }
  if(comfort.layer){
    const extra=wardrobe.find(item=>item.category==='上衣'&&!selected.some(other=>other.id===item.id)&&item.thickness===comfort.targetThickness&&canCombine([...selected,item]));
    if(extra)selected.push(extra);
  }
  return selected.sort((a,b)=>['上衣','下身','外套','鞋子','配件'].indexOf(a.category)-['上衣','下身','外套','鞋子','配件'].indexOf(b.category)||['內層','中層','外層'].indexOf(a.layering)-['內層','中層','外層'].indexOf(b.layering));
}
const formalShoeOccasion=occasion=>occasion==='上班通勤';
export function buildRecommendation(data, fixed, variant, wardrobe = [],options={}) {
  wardrobe=wardrobe.map(normalizeGarment);
  fixed=Array.isArray(fixed)?fixed.map(normalizeGarment):fixed?normalizeGarment(fixed):fixed;
  const temperature = Number(data.temperature);
  const cold = temperature < 18 || data.weather === '寒冷';
  const warm = temperature >= 28 && !cold;
  const formal = data.occasion === '上班通勤';
  const fixedItems=Array.isArray(fixed)?fixed:fixed?[fixed]:[];
  const paletteItem=options.pinnedItems?.[0]||fixedItems[0];
  const palette = paletteFor(data.mood, paletteItem?.color);
  if(paletteItem?.secondaryColor)palette[1]=paletteItem.secondaryColor;
  const items = options.exactItems ? fixedItems : selectItems(wardrobe, fixed, variant, palette, cold, data.occasion, data.weather === '下雨', data.shape, data);
  const top = cold ? '針織上衣' : formal ? '透氣襯衫' : variant ? '素色襯衫' : '棉質上衣';
  const bottom = formal ? '直筒西裝褲' : variant ? '高腰直筒褲' : '輕鬆寬褲';
  const outer = cold ? '保暖外套' : data.weather === '下雨' ? '輕量防潑水外套' : '薄襯衫外搭';
  const fit = {'自然':'保留活動空間，以合身肩線與自然垂墜的下身建立舒服輪廓。','平衡肩線':'選擇自然落肩或簡潔肩線，用直筒下身平衡整體視覺。','凸顯腰線':'選擇高腰下身，搭配上衣半紮或腰帶，呈現你喜歡的腰線。','拉長比例':'以高腰下身、上短下長的比例和同色鞋款延伸整體線條。'}[data.shape];
  const heightNote = data.height ? heightGuidance(data.height) : '';
  const weatherNote = cold ? '以可增減的保暖層次為主，注意頸部與腳部保暖。' : warm ? '優先選擇輕薄透氣的布料，外出留意防曬。' : '使用輕量層次，方便因應室內外溫差。';
  const rainNote = data.weather === '下雨' ? '雨天搭配防滑鞋底與方便收納的雨具，避免拖地褲長。' : data.weather === '晴朗' ? '戶外可加帽子或其他防曬配件。' : '';
  const occasionNote = {'日常出門':'以好走的鞋款與輕便包袋完成日常造型。','上班通勤':'用整齊領口、俐落褲線與簡單包袋，增加正式感。','朋友聚會':'以一件特色配件增加造型記憶點。','約會時光':'利用柔和層次與細節配件，保留舒適也多一點精緻。','戶外走走':'選擇活動空間充足的版型、好走的鞋與輕便背包。'}[data.occasion];
  const moodNote = {'放鬆自在':'以低彩度自然色和柔軟材質營造自在感。','俐落自信':'以深淺對比與簡潔線條增加俐落感。','溫柔沉靜':'以柔和色階和細緻層次呈現沉靜氣氛。','活力亮眼':'選一個亮色作重點，其餘單品保持簡潔。'}[data.mood];
  const categories = ['上衣','下身','外套','鞋子','配件'].filter(category=>['上衣','下身'].includes(category)||items.some(item=>item.category===category)||(category==='外套'&&(cold||data.weather==='下雨')));
  const defaults = {上衣:top,下身:bottom,外套:outer};
  const pieces = categories.flatMap(category => {const matches=items.filter(item=>item.category===category);return matches.length?matches.map(item=>({category,item,label:item.name})): [{category,item:null,label:defaults[category]}];});
  const missing = categories.filter(category => !items.some(item=>item.category===category));
  const searches = pieces.map(piece => piece.item ? [piece.item.thickness,piece.item.fit,piece.item.waist,piece.item.silhouette,piece.item.topLength,piece.category].filter(value=>value&&value!=='未設定').join(' ') : piece.label);
  const warnings = items.filter(item => cold && ['上衣','外套'].includes(item.category) && item.thickness === '輕薄').map(item => `「${item.name}」標示為輕薄，寒冷時請另外加上保暖層。`);
  for(const shoe of items.filter(item=>item.category==='鞋子'&&item.subtype==='涼鞋')){
    if(cold)warnings.push(`「${shoe.name}」為涼鞋，低溫時請確認腳部保暖。`);
    if(data.weather==='下雨')warnings.push(`「${shoe.name}」為涼鞋，雨天請自行確認鞋底止滑與適用性。`);
  }
  const fitMatches=items.filter(item=>matchesPreference(item,data.shape));
  const wardrobeMatches=wardrobe.filter(item=>matchesPreference(item,data.shape));
  const fixedBottom=(options.pinnedItems??fixedItems).find(item=>item.category==='下身');
  const fitEvidence=data.shape && data.shape!=='自然' ? fitMatches.length
    ? `本套已選用符合「${data.shape}」的衣物：${fitMatches.map(item=>item.name).join('、')}。`
    : fixedBottom ? `本套保留你指定的「${fixedBottom.name}」，其版型未符合「${data.shape}」標籤。` : wardrobeMatches.length ? `衣櫥有符合「${data.shape}」的版型；本套綜合天氣、場合與提案變化，選用了其他單品。` : `衣櫥目前沒有符合「${data.shape}」的已標記版型；本套先依天氣與場合挑選，以上版型方向供試穿參考。` : '';
  return {items,pieces,palette,warnings,title:variant ? '提案 02 / 換個角度的日常' : '提案 01 / 剛剛好的你',description:pieces.map(piece => piece.label).join(' ＋ '),fit:fit+' '+heightNote+' '+fitEvidence+(data.shape==='拉長比例'?' 衣長依已填標籤排序；未填部分與色彩延續仍為穿法建議。':''),weather:weatherNote+rainNote+" "+comfortExplanation(data,items,wardrobe),context:occasionNote+moodNote,missing,searches};
}
export function replaceRecommendationItem(data,current,targetId,replacementId,wardrobe,fixedIds=[]){
 if(fixedIds.includes(targetId))throw new Error('這件是指定單品，請先解除指定再更換。');
 const target=current.find(r=>r.id===targetId),replacement=wardrobe.find(r=>r.id===replacementId);
 if(!target||!replacement||target.id===replacement.id||target.category!==replacement.category||current.some(r=>r.id===replacement.id))throw new Error('請選擇同分類、尚未穿上的其他單品。');
 const next=current.map(r=>r.id===targetId?replacement:r);
 if(!canCombine(next))throw new Error('這件與目前套疊層次衝突，請選擇其他單品。');
 return buildRecommendation(data,next,0,wardrobe,{exactItems:true,pinnedItems:fixedIds.map(id=>next.find(item=>item.id===id)).filter(Boolean)});
}
