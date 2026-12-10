import photos from './referencePhotos.json' with {type:'json'};
const rgb=c=>[1,3,5].map(i=>parseInt(c.slice(i,i+2),16)/255);
export function colorTraits(color){
 if(!/^#[\da-f]{6}$/i.test(color||''))return null;
 const [r,g,b]=rgb(color),max=Math.max(r,g,b),min=Math.min(r,g,b),chroma=max-min;
 let hue=chroma===0?0:max===r?60*((g-b)/chroma%6):max===g?60*((b-r)/chroma+2):60*((r-g)/chroma+4);if(hue<0)hue+=360;
 return {hue,neutral:chroma<.065,lightness:(max+min)/2};
}
export function photoColorMatches(color,target){
 const a=colorTraits(color),b=colorTraits(target);if(!a||!b)return false;
 if(Math.abs(a.lightness-b.lightness)>.23)return false;
 if(a.neutral||b.neutral)return a.neutral&&b.neutral;
 const delta=Math.abs(a.hue-b.hue);return Math.min(delta,360-delta)<=32;
}
export function matchReferencePhoto(piece,palette,catalogue=photos){
 const index={'上衣':0,'下身':1,'鞋子':2}[piece.category],target=palette[index]||palette[0]||'#808080';
 const normalizedLabel=piece.label.replace(/\s+/g,'');
 if(/裙|西裝|靴|皮鞋|帽T|針織|保暖|排汗|羽絨|防水|寬鬆|寬版|高腰|短版|收腰/.test(normalizedLabel))return {photo:null,reason:'style',target};
 const candidates=catalogue.filter(p=>p.category===piece.category&&p.tags.some(t=>normalizedLabel.includes(t.replace(/\s+/g,''))));
 const suitable=candidates.filter(p=>{const c=colorTraits(p.color);if(!c)return false;if(/黑色/.test(normalizedLabel)&&(!c.neutral||c.lightness>.3))return false;if(/白色/.test(normalizedLabel)&&(!c.neutral||c.lightness<.84))return false;if(/深色/.test(normalizedLabel)&&c.lightness>.4)return false;if(/淺色/.test(normalizedLabel)&&c.lightness<.63)return false;return photoColorMatches(p.color,target);});
 suitable.sort((a,b)=>Math.hypot(...rgb(a.color).map((v,i)=>v-rgb(target)[i]))-Math.hypot(...rgb(b.color).map((v,i)=>v-rgb(target)[i])));
 return {photo:suitable[0]||null,reason:suitable.length?'matched':candidates.length?'color':'style',target};
}
