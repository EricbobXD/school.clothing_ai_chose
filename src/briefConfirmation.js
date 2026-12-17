import {interpretBrief,themes} from './stylingBrief.js';
import {positiveBriefText} from './briefLanguage.js';
import {occasionFromText,occasionRules,occasions} from './occasionTaxonomy.js';
const unique=values=>[...new Set(values)];
const clausesOf=value=>value.split(/[，,。；;！!\n]|但是|不過|可是|然而|而是|但/g).map(x=>x.trim()).filter(Boolean);
const restriction=/(不要|禁止|不得|不想|不喜歡|避免|排除|不穿|不走|不需要|別選|必須|一定要|只能|dress\s*code|規定)/i;
const occasionHits=text=>occasionRules.flatMap(([pattern,value])=>{const words=text.match(new RegExp(pattern.source,'gi'))||[];return words.map(word=>({word,value}));});
const styleHits=text=>themes.flatMap(theme=>theme.words.filter(word=>text.includes(word)).map(word=>({word,value:theme.name})));
export function briefConfirmation(data){
 const brief=interpretBrief(data);
 const activity=String(data.customActivity||'').trim(),style=String(data.customStyle||'').trim();
 const clauses=unique(clausesOf([activity,style].join('；')));
 const unsupported=clauses.filter(x=>restriction.test(x));
 const activityMatched=occasionFromText(positiveBriefText(activity),'日常出門')===occasionFromText(positiveBriefText(activity),'旅行');
 const activityHits=occasionHits(positiveBriefText(activity));
 const themeHits=styleHits(positiveBriefText([style,activity].join('；')));
 const manualOccasion=occasions.includes(data.briefOccasion),manualTheme=['default',...themes.map(t=>t.name)].includes(data.briefTheme);
 const original=[style,activity].join('；').toLowerCase();
 const originalWord=word=>word==='休閒'&&!original.includes(word)?original.match(/非正式|不正式/)?.[0]||word:word;
 const evidence={occasion:unique(activityHits.filter(x=>x.value===brief.occasion).map(x=>x.word)),style:unique(themeHits.filter(x=>x.value===brief.theme?.name).map(x=>originalWord(x.word)))};
 // This is a conservative report of remaining text, not a claim of understanding.
 const unhandled=clauses.flatMap(clause=>{
  if(restriction.test(clause))return [{text:clause,reason:'限制未執行'}];
  const positive=positiveBriefText(clause),hits=[...occasionHits(positive),...styleHits(positive)];
  let remainder=positive;for(const {word}of hits.sort((a,b)=>b.word.length-a.word.length))remainder=remainder.split(word).join('');
  remainder=remainder.replace(/週末|今天|明天|這次|想要|想穿|想|風格|主題|一點|比較|偏向|偏|穿搭|搭配|穿|走|的|與|和|及|要|有|是|很|更|一個|一起|日常出門/g,'').replace(/[\s、：:／/＋+「」『』"'·.-]/g,'');
  if(remainder.length>0)return [{text:clause,reason:hits.length?'部分未辨識':'未辨識'}];
  return [];
 });
 const ignoredOccasions=unique(activityHits.filter(x=>x.value!==brief.occasion).map(x=>x.value));
 for(const value of ignoredOccasions)unhandled.push({text:value,reason:'未採用場合'});
 for(const value of unique(themeHits.filter(x=>x.value!==brief.theme?.name).map(x=>x.value)))unhandled.push({text:value,reason:'未採用風格'});
 return {brief,unsupported,unhandled,evidence,manualOccasion,manualTheme,activitySource:manualOccasion?'手動指定':activityMatched?'活動描述':'活動場合選項',styleSource:manualTheme?'手動指定':brief.theme?'文字關鍵字':'預設風格選項',unrecognizedActivity:Boolean(activity&&!activityMatched),unrecognizedStyle:Boolean(style&&!brief.theme)};
}
