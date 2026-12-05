// Templates set daily conditions only; weather, anchors and personal preferences stay explicit.
export const occasionTemplates=[
 {id:'commute',label:'上班通勤',occasion:'上班通勤',mood:'俐落自信',environment:'室內冷氣',customActivity:'上班通勤，室內辦公與短程步行',customStyle:'俐落正式',tips:['用簡潔領口與直筒下身建立俐落輪廓。','選好走的鞋，冷氣房可帶可脫外搭。','先核對工作場所的服裝規範。']},
 {id:'campus',label:'日常上課',occasion:'上學',mood:'放鬆自在',environment:'一般情境',customActivity:'日常上課，教室移動與步行',customStyle:'柔和簡約',tips:['先用素色上衣搭配直筒下身。','背包與鞋款以步行、攜帶物品方便為主。','可用一件配件增加個人特色。']},
 {id:'date',label:'咖啡約會',occasion:'約會時光',mood:'溫柔沉靜',environment:'一般情境',customActivity:'咖啡約會，室內聊天與短程散步',customStyle:'柔和簡約',tips:['選兩到三個相近色，讓造型容易協調。','用領口、袖口或一件配件增加細節。','坐下與走動都舒服，比勉強追求合身重要。']},
 {id:'friends',label:'朋友聚會',occasion:'朋友聚會',mood:'活力亮眼',environment:'一般情境',customActivity:'朋友聚會，聚餐與拍照',customStyle:'復古',tips:['用一件特色單品作為視覺重點。','其他單品保持簡單，避免重點太多。','依聚會地點確認正式程度與活動空間。']},
 {id:'concert',label:'演唱會',occasion:'表演派對',mood:'活力亮眼',environment:'一般情境',customActivity:'演唱會，長時間站立與走動；室內外依場地調整',customStyle:'街頭',tips:['優先活動方便的上衣與好走鞋款。','可用配件或一個重點色表達喜歡的主題。','依場地調整室內外情境，核對包袋與入場規範。']},
 {id:'outdoor',label:'戶外散步',occasion:'戶外走走',mood:'放鬆自在',environment:'戶外活動',customActivity:'戶外散步，公園步行與休息',customStyle:'戶外休閒',tips:['以活動空間與透氣需求挑選衣物。','確認鞋底適合路面，晴天留意防曬。','天氣改變時補足雨具或保暖層，外套分類不代表防水。']},
 {id:'formal',label:'會議／正式活動',occasion:'正式會議',mood:'俐落自信',environment:'一般情境',customActivity:'正式會議，活動服裝規範另行核對',customStyle:'俐落正式',tips:['以整潔領口與簡潔線條建立一致感。','先確認活動要求的正式程度，再決定外搭與鞋款。','這份範本不保證符合特定婚禮、典禮或職場規範。']}
];
export const templateKeys=['occasion','mood','environment','customActivity','customStyle'];
export function templateConditions(id){const template=occasionTemplates.find(x=>x.id===id);if(!template)throw Error('找不到這個情境範本。');return Object.fromEntries(templateKeys.map(k=>[k,template[k]]));}
export function matchingTemplate(data){return occasionTemplates.find(x=>templateKeys.every(k=>data[k]===x[k]));}
export function templateGuidance(data){const template=matchingTemplate(data);return template?' 情境小練習：'+template.tips.join(' '):'';}
