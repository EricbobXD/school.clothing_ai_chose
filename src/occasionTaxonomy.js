export const occasions=['日常出門','上班通勤','朋友聚會','約會時光','戶外走走','上學','正式會議','婚禮宴會','運動健身','旅行','居家休息','表演派對'];
const aliases={'日常上課':'上學','上課':'上學','會議／正式活動':'正式會議','會議':'正式會議','咖啡約會':'約會時光','戶外散步':'戶外走走','演唱會':'表演派對'};
export function canonicalOccasion(value){return occasions.includes(value)?value:(Object.hasOwn(aliases,value)?aliases[value]:undefined);}
export const occasionRules=[[/婚禮|宴會/,'婚禮宴會'],[/上課|上學|教室/,'上學'],[/會議|商務/,'正式會議'],[/上班|通勤/,'上班通勤'],[/運動|健身/,'運動健身'],[/旅行|旅遊/,'旅行'],[/居家|在家/,'居家休息'],[/露營|健行|戶外/,'戶外走走'],[/演唱會|派對|表演/,'表演派對'],[/聚會|聚餐/,'朋友聚會'],[/約會/,'約會時光']];
export function occasionFromText(positive,fallback){
 return occasionRules.find(([pattern])=>pattern.test(positive))?.[1]||canonicalOccasion(fallback)||'日常出門';
}
export const isFormalOccasion=value=>['上班通勤','正式會議','婚禮宴會'].includes(canonicalOccasion(value));
export const isActiveOccasion=value=>['戶外走走','運動健身','旅行'].includes(canonicalOccasion(value));
export function matchesOccasion(values,target){return values.some(x=>canonicalOccasion(x)===canonicalOccasion(target)&&canonicalOccasion(target)!==undefined);}
export const occasionNotes={
 日常出門:'以好走的鞋款與輕便包袋完成日常造型。',上班通勤:'依工作場所規範調整正式程度；以整潔線條與方便通勤為主。',朋友聚會:'以一件特色配件增加造型記憶點。',約會時光:'利用柔和層次與細節配件，保留舒適也多一點精緻。',戶外走走:'選擇活動空間充足的版型、好走的鞋與輕便背包。',上學:'以教室移動與攜帶物品方便為主，確認衣物適合長時間坐下與步行。',正式會議:'以整潔線條與鞋款呈現正式感，依會議規範調整。',婚禮宴會:'先核對邀請函的 dress code，再調整正式程度與配件。',運動健身:'優先活動空間與透氣需求，衣物分類不代表適合所有運動。',旅行:'兼顧步行、行李與可增減層次，依目的地活動調整。',居家休息:'以舒適活動空間與方便照料的衣物為主。',表演派對:'以一個造型重點表達風格，並確認走動、站立及入場規範。'
};
