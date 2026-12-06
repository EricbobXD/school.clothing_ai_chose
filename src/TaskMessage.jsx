const labels={weather:'設定天氣',profile:'調整個人偏好',closet:'補充或標記衣物',selection:'檢查指定單品'};
export default function TaskMessage({message,className='',onAction}){
 if(!message)return null;
 return <div className={className} role={message.kind==='error'?'alert':'status'} data-task={message.task} data-error-managed="true"><span>{message.text}</span>{message.actions.map(action=>action==='weather'||action==='selection'?<button key={action} type="button" className="text-button" onClick={()=>onAction?.(action)}>{labels[action]}</button>:<a key={action} href={'#'+action}>{labels[action]}</a>)}</div>;
}
