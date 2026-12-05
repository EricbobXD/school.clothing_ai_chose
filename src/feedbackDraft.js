export const feedbackTypes=[
 {id:'problem',label:'操作問題',hint:'在哪個頁面、做了什麼操作、實際發生什麼？',example:'例如：手機編輯衣物後，返回按鈕被遮住',prompts:['發生問題的頁面與操作步驟','原本預期與實際看到的結果','裝置與瀏覽器（選填，不含個人資料）']},
 {id:'idea',label:'功能建議',hint:'你想完成什麼？目前哪一步不方便？',example:'例如：希望增加旅行穿搭範本',prompts:['想使用的情境','目前遇到的不便','希望新增或調整的做法']},
 {id:'outfit',label:'穿搭回饋',hint:'這次的活動、風格與搭配，哪裡符合或不符合期待？',example:'例如：聚會穿搭希望更有變化',prompts:['本次活動與想呈現的風格','哪個搭配或單品不合適','衣物標籤是否已確認（選填）']}
];
export function prepareFeedback({type,title,body}){
 const selected=feedbackTypes.find(x=>x.id===type);if(!selected)throw Error('請選擇回饋類型。');
 title=title.trim();body=body.trim();if(!title||!body)throw Error('請填寫主旨與回饋內容，不能只有空白。');if(title.length>120||body.length>4000)throw Error('主旨最多 120 字，回饋內容最多 4000 字。');
 const issueTitle=`[${selected.label}] ${title}`,issueBody=`回饋類型：${selected.label}\n\n${body}`;
 const base='https://github.com/EricbobXD/school.clothing_ai_chose/issues/new';
 const full=base+'?'+new URLSearchParams({title:issueTitle,body:issueBody});const manualPaste=full.length>7000;
 return {title:issueTitle,body:issueBody,manualPaste,url:manualPaste?base+'?'+new URLSearchParams({title:issueTitle}):full};
}
