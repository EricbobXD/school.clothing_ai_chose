import {interpretBrief} from './stylingBrief.js';
function colorName(hex){
 if(!/^#[\da-f]{6}$/i.test(hex||''))return '';
 const [r,g,b]=[1,3,5].map(i=>parseInt(hex.slice(i,i+2),16));
 if(Math.max(r,g,b)-Math.min(r,g,b)<35)return (r+g+b)/3<65?'黑色':(r+g+b)/3>210?'白色':'灰色';
 const colors=[['紅色',[185,45,45]],['棕色',[125,85,55]],['橘色',[220,130,45]],['卡其色',[195,175,125]],['綠色',[65,125,75]],['藍色',[55,95,165]],['紫色',[135,65,145]],['粉色',[225,155,180]]];
 return colors.reduce((best,current)=>Math.hypot(r-current[1][0],g-current[1][1],b-current[1][2])<Math.hypot(r-best[1][0],g-best[1][1],b-best[1][2])?current:best)[0];
}
export function outfitReferenceSearches(data,fixed=[]){
 const brief=interpretBrief(data),style=brief.theme?.name||data.customStyle||data.mood||'',context=[brief.occasion,data.customActivity?.trim().slice(0,120),style].filter(Boolean).join(' ');
 const descriptions=fixed.slice(0,3).map(item=>[colorName(item.color),item.fit,item.subtype&&item.subtype!=='未設定'?item.subtype:item.category].filter(x=>x&&x!=='未設定').join(' '));
 const queries=[['整套穿搭參考',context+' 穿搭 靈感'],[descriptions.length?'固定單品搭配參考':'更多風格搭配',context+' '+descriptions.join(' ')+' 搭配 穿搭']];
 return queries.map(([label,query])=>({label,url:'https://www.google.com/search?tbm=isch&q='+encodeURIComponent(query.trim().slice(0,500))}));
}
