const base=GROUP_REVIEW_DATA.base,plan=GROUP_REVIEW_DATA.plan,holds=new Set(GROUP_REVIEW_DATA.holds.heldIds);
const drafts=new Map(),selector=document.querySelector('#batch'),main=document.querySelector('main'),message=document.querySelector('#message');
for(const task of plan.tasks){const option=document.createElement('option');option.value=task.id;option.textContent=`${task.id} · ${task.count}筆${task.sourceHold?' · 暫隔離來源追查':''}`;selector.append(option);}
function el(tag,text){const node=document.createElement(tag);if(text!==undefined)node.textContent=text;return node;}
function field(parent,label,value,type='textarea'){const wrap=el('label',label),input=el(type);if(type==='input')input.type='text';input.value=value||'';wrap.append(input);parent.append(wrap);return input;}
function remember(){for(const card of main.children){drafts.set(card.dataset.id,{include:card.querySelector('.include').checked,evidence:card.querySelector('.evidence').value,group:card.querySelector('.group').value,pending:card.querySelector('.pending').value,complete:card.querySelector('.complete').checked});}}
function render(){main.replaceChildren();message.textContent='';const task=plan.tasks.find(x=>x.id===selector.value);document.querySelector('#scope').textContent=`本批${task.count}筆；匯出保留完整63筆，只更新勾選「本筆已查核」的項目。不會填寫切分或解除暫隔離。`;
 for(const id of task.ids){const row=base.items.find(x=>x.id===id),d=drafts.get(id)||{evidence:row.groupEvidence,group:row.confirmedSameProductGroup,pending:row.pendingChecks.join('\n'),complete:false,include:false};const card=el('article');card.dataset.id=id;const photo=el('div'),img=el('img');img.src=row.photo;img.alt=id;photo.append(img,el('small',id));
 if(holds.has(id)){const note=el('p','暫隔離：僅補證據，不解除限制');note.className='hold';photo.append(note);}
 const content=el('div');content.append(el('h2',id),el('small',`原分類：${row.labelUnchanged}；已知來源約束：${row.sourceConstraintGroup}`));
 for(const [label,url] of [['原來源',row.source],['作者頁',row.creatorUrl]])if(/^https?:\/\//.test(url||'')){const a=el('a',label);a.href=url;a.target='_blank';a.rel='noopener noreferrer';content.append(a,document.createTextNode(' · '));}
 field(content,'來源／關係證據（附URL、相同或不同實物的理由、查核局限）',d.evidence).className='evidence';field(content,'確認同物件群代號（尚未核清可留空，不能直接採用暫存PG）',d.group,'input').className='group';field(content,'仍待查的項目（每行一項；跨批關聯請填對方ID與原因）',d.pending).className='pending';
 for(const [cls,label,checked] of [['include','本筆已查核，納入此次交件（可仍有疑義）',d.include],['complete','群組已核清，願具名簽認（需無待查且有證據與群代號）',d.complete]]){const wrap=el('label'),input=el('input');input.type='checkbox';input.className=cls;input.checked=checked;wrap.append(input,document.createTextNode(label));content.append(wrap);}
 card.append(photo,content);main.append(card);
 }}
selector.addEventListener('change',()=>{remember();render();});
document.querySelector('#export').onclick=()=>{remember();message.textContent='';const reviewer=document.querySelector('#reviewer').value.trim(),task=plan.tasks.find(x=>x.id===selector.value),output=structuredClone(base),updated=[];
 if(!reviewer){message.textContent='請填本次具名覆核者。';return;}
 for(const id of task.ids){const d=drafts.get(id);if(!d?.include)continue;const pending=d.pending.split('\n').map(x=>x.trim()).filter(Boolean);
 if(d.evidence.trim().length<12){message.textContent=`${id}：請補具體來源與關係證據。`;return;}
 if(d.complete&&(pending.length||!d.group.trim())){message.textContent=`${id}：仍有待查或缺少同物件群代號，請保留未完成。`;return;}
 const row=output.items.find(x=>x.id===id);Object.assign(row,{groupEvidence:d.evidence.trim(),confirmedSameProductGroup:d.group.trim()||null,pendingChecks:pending,groupReviewComplete:d.complete,reviewedBy:reviewer,reviewedAt:new Date().toISOString()});updated.push(id);}
 if(!updated.length){message.textContent='請勾選至少一筆「本筆已查核」。';return;}
 output.batchSubmission={batchId:task.id,baseSha256:plan.baseSha256,updatedIds:updated,reviewedBy:reviewer,sourceHoldsUnchanged:true,formalSplitsWritten:false};
 const blob=new Blob([JSON.stringify(output,null,2)],{type:'application/json'}),url=URL.createObjectURL(blob),a=el('a');a.href=url;a.download=task.deliverable;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);message.textContent=`已匯出完整63筆，僅更新${updated.length}筆。交回Issue #3並註明${task.id}。`;};
render();
