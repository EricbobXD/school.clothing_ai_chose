export const criteria=['整體好看','比例','配色','風格符合','願不願意穿'];
export const causes=['規則選錯','衣物資料不足','衣櫥缺件','個人偏好','沒有明顯問題','無法判斷'];
export const reviewCases=[['日常輕鬆','日常出門','放鬆自在',25],['朋友聚會','朋友聚會','溫柔沉靜',22],['正式會議','正式會議','俐落自信',25],['戶外活動','戶外走走','放鬆自在',30],['寒冷通勤','上班通勤','放鬆自在',12],['亮眼派對','表演派對','活力亮眼',25]];
export function completeRating(r){return ['before','after'].every(v=>[0,1].every(i=>criteria.every(k=>['1','2','3','4','5','unknown'].includes(r?.scores?.[`${v}-${i}-${k}`]))))&&['before','after','tie','unknown'].includes(r?.preference)&&Array.isArray(r?.causes)&&r.causes.length>0;}
export function validatePackage(p){
 if(p?.schemaVersion!==1||p?.purpose!=='yixu-aesthetic-comparison'||typeof p.id!=='string'||p.id.length>80||!Array.isArray(p.wardrobe)||p.wardrobe.length>1000||!Array.isArray(p.cases)||p.cases.length!==6)throw Error('不是有效的六組對照包。');
 const ids=new Set();for(const x of p.wardrobe){if(typeof x.id!=='string'||ids.has(x.id)||typeof x.name!=='string'||typeof x.photo!=='string'||x.photo&&!/^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/.test(x.photo))throw Error('衣物或照片格式不正確。');ids.add(x.id);}
 for(const c of p.cases){if(typeof c.id!=='string'||typeof c.title!=='string'||!c.data||['occasion','mood','temperature','weather'].some(k=>typeof c.data[k]!=='string')||!Array.isArray(c.fixedIds)||c.fixedIds.some(id=>!ids.has(id)))throw Error('情境資料不完整。');for(const v of ['before','after']){if(!Array.isArray(c[v])||c[v].length!==2)throw Error('對照必須包含前後各兩套。');for(const out of c[v])if(!Array.isArray(out.items)||out.items.length>12||out.items.some(x=>!x||!ids.has(x.id)||typeof x.name!=='string'||x.name.length>500)||!Array.isArray(out.warnings)||out.warnings.length>100||out.warnings.some(x=>typeof x!=='string'||x.length>4000))throw Error('穿搭資料不完整。');}}
 if(new Set(p.cases.map(x=>x.id)).size!==6)throw Error('情境ID重複。');return p;
}
export function validateRatings(p,bundle){
 if(p?.schemaVersion!==1||p?.purpose!=='yixu-aesthetic-ratings'||p.packageId!==bundle.id||typeof p.reviewer!=='string'||p.reviewer.length>80||!p.ratings||typeof p.ratings!=='object'||Array.isArray(p.ratings)||Object.keys(p.ratings).some(id=>!bundle.cases.some(c=>c.id===id)))throw Error('評分不屬於這份對照包。');
 for(const r of Object.values(p.ratings)){if(!r||typeof r!=='object'||Array.isArray(r)||typeof r.notes!=='string'||r.notes.length>2000||!Array.isArray(r.causes)||r.causes.some(x=>!causes.includes(x))||r.preference&&!['before','after','tie','unknown'].includes(r.preference))throw Error('評分內容不正確。');for(const [key,v] of Object.entries(r.scores||{}))if(!['before','after'].some(a=>[0,1].some(i=>criteria.some(k=>key===`${a}-${i}-${k}`)))||!['','1','2','3','4','5','unknown'].includes(v))throw Error('分數格式不正確。');}return p;
}
