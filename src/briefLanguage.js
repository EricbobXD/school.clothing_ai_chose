// Bounded positive-clause extraction, not general natural-language understanding.
export function positiveBriefText(value=''){
 return String(value).toLowerCase().replace(/非正式|不正式/g,'休閒')
 .split(/[，,。；;！!\n]|但是|不過|可是|然而|而是|但/g)
 .filter(clause=>!/(不要|不想|不喜歡|避免|排除|不穿|不走|不需要|別選|非(?:暗黑|復古|街頭|哥德))/.test(clause)).join('；');
}
