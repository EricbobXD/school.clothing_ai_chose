import {interpretBrief} from './stylingBrief.js';
import {positiveBriefText} from './briefLanguage.js';
import {occasionFromText} from './occasionTaxonomy.js';
export function briefConfirmation(data){
 const brief=interpretBrief(data);
 const activity=String(data.customActivity||'').trim(),style=String(data.customStyle||'').trim();
 const clauses=[activity,style].join('；').split(/[，,。；;！!\n]|但是|不過|可是|然而|而是|但/g).map(x=>x.trim()).filter(Boolean);
 // Reporting a restriction is deliberately separate from enforcing it.
 const unsupported=clauses.filter(x=>/(不要|禁止|不得|不想|不喜歡|避免|排除|不穿|不走|不需要|別選|必須|一定要|只能|dress\s*code|規定)/i.test(x));
 // A recognized occasion is independent of the fallback. Probe two valid defaults
 // so this report follows the same taxonomy without duplicating its keywords.
 const activityMatched=occasionFromText(positiveBriefText(activity),'日常出門')===occasionFromText(positiveBriefText(activity),'旅行');
 return {brief,unsupported,activitySource:activityMatched?'活動描述':'活動場合選項',styleSource:brief.theme?'文字關鍵字':'預設風格選項',unrecognizedActivity:Boolean(activity&&!activityMatched),unrecognizedStyle:Boolean(style&&!brief.theme)};
}
