export const categories=['未分類','上衣','下身','外套','鞋子','配件'];
export const LEGACY_SWEATSHIRT_SUBTYPE='帽T／大學T';
export const subtypes={上衣:['T恤','襯衫','背心','針織衫','帽T','大學T','其他上衣'],下身:['長褲','短褲','裙子','其他下身'],外套:['襯衫外套','針織外套','西裝外套','風衣','羽絨／鋪棉','其他外套'],鞋子:['休閒鞋','運動鞋','皮鞋','靴子','涼鞋','其他鞋款'],配件:['包袋','帽子','圍巾','腰帶','首飾','其他配件']};
// Keep historical combined labels readable without offering them for new records.
export const subtypesFor=(category,current)=>[...(subtypes[category]||[]),...(category==='上衣'&&current===LEGACY_SWEATSHIRT_SUBTYPE?[LEGACY_SWEATSHIRT_SUBTYPE]:[])];
// Separate ease, silhouette and waist position; never infer missing dimensions.
export const fitsFor=category=>['未設定','自然',...(['上衣','外套','下身'].includes(category)?['合身','寬鬆']:[])];
export const dimensions={silhouette:['未設定','直筒','A字','喇叭'],waist:['未設定','一般腰','高腰','低腰'],topLength:['未設定','短版','一般長度','長版'],sleeveLength:['未設定','無袖','短袖','五分袖','七分袖','長袖'],bottomLength:['未設定','短款','及膝','中長','九分','全長'],hood:['未設定','有帽','無帽']};
export function dimensionFields(category){return category==='下身'?['silhouette','waist','bottomLength']:['上衣','外套'].includes(category)?['topLength','sleeveLength','hood']:[];}
export const dimensionLabels={silhouette:'下身輪廓',waist:'腰位',topLength:'衣長',sleeveLength:'袖長',bottomLength:'下身長度',hood:'有無連帽'};
export function normalizeGarment(item){
 const next={...item};
 next.styleCategory=['未設定','男款','女款','中性'].includes(item.styleCategory)?item.styleCategory:'未設定';
 for(const field of Object.keys(dimensions))next[field]=dimensionFields(item.category).includes(field)&&dimensions[field].includes(item[field])?item[field]:'未設定';
 if(item.category==='下身'){
  if(['高腰','低腰'].includes(item.fit)&&next.waist==='未設定')next.waist=item.fit;
  if(['直筒','A字','喇叭'].includes(item.fit)&&next.silhouette==='未設定')next.silhouette=item.fit;
 }
 next.fit=fitsFor(item.category).includes(item.fit)?item.fit:'未設定';
 next.schemaVersion=2;
 return Object.entries(next).every(([key,value])=>item[key]===value)?item:next;
}

export const occasions=['日常出門','上班通勤','朋友聚會','約會時光','戶外走走','上學','正式會議','婚禮宴會','運動健身','旅行','居家休息','表演派對'];
export const layers=['不可套疊','內層','中層','外層'];
export const occasionsOf=item=>Array.isArray(item.occasions)?item.occasions:item.occasion&&item.occasion!=='不限'?[item.occasion]:[];
export function canCombine(items){
 if(items.some(item=>!item||item.category==='未分類')||new Set(items.map(item=>item.id)).size!==items.length)return false;
 return categories.every(category=>{const group=items.filter(item=>item.category===category);return group.length<=1||(['上衣','外套'].includes(category)&&group.length<=3&&group.every(item=>layers.slice(1).includes(item.layering))&&new Set(group.map(item=>item.layering)).size===group.length);});
}
export function categoryPatch(category){return {category,subtype:'未設定',fit:'未設定',layering:'不可套疊',...Object.fromEntries(Object.keys(dimensions).map(field=>[field,'未設定']))};}
