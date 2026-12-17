import {useRef,useState,type PointerEvent} from 'react'
import {GripVertical,Trash2,ChevronUp,ChevronDown} from 'lucide-react'
import {school} from '../domain/schools'
import type {Route} from '../domain/routes'
interface Props{draft:Route;selected:number|null;range:number[];busy:boolean;deleting:boolean;onSelect:(i:number)=>void;onRemove:(i:number)=>void;onReorder:(from:number,to:number)=>void}
export function WaypointList({draft,selected,range,busy,deleting,onSelect,onRemove,onReorder}:Props){
 const list=useRef<HTMLDivElement>(null),drag=useRef<{from:number;to:number;pointer:number}|null>(null)
 const [target,setTarget]=useState<{from:number;to:number}|null>(null)
 function begin(e:PointerEvent<HTMLButtonElement>,i:number){if(busy||deleting||e.button!==0)return;e.preventDefault();e.currentTarget.setPointerCapture(e.pointerId);drag.current={from:i,to:i,pointer:e.pointerId};setTarget({from:i,to:i})}
 function move(e:PointerEvent<HTMLButtonElement>){if(!drag.current||drag.current.pointer!==e.pointerId||!list.current)return
  const rows=Array.from(list.current.querySelectorAll<HTMLElement>('[data-point-index]'))
  let closest=drag.current.to,best=Infinity
  for(const row of rows){const rect=row.getBoundingClientRect(),d=Math.abs(e.clientY-(rect.top+rect.height/2));if(d<best){closest=Number(row.dataset.pointIndex);best=d}}
  const scroll=list.current.closest('.edit-content')
  if(scroll){const r=scroll.getBoundingClientRect();if(e.clientY<r.top+45)scroll.scrollTop-=15;else if(e.clientY>r.bottom-45)scroll.scrollTop+=15}
  drag.current.to=closest;setTarget({from:drag.current.from,to:closest})
 }
 function finish(e:PointerEvent<HTMLButtonElement>,commit:boolean){const d=drag.current;if(!d||e.pointerId!==d.pointer)return;drag.current=null;setTarget(null);if(e.currentTarget.hasPointerCapture(e.pointerId))e.currentTarget.releasePointerCapture(e.pointerId);if(commit&&d.from!==d.to)onReorder(d.from,d.to)}
 return <div ref={list} className="point-list">{!deleting&&draft.points.length>1&&<p className="reorder-tip">按住拖曳把手調整行走順序，或使用上下按鈕。</p>}{draft.points.map((p,i)=><div data-point-index={i} key={p.id} className={'point-item '+(range.includes(i)||selected===i?'selected':'')+(target?.from===i?' dragging':'')+(target?.to===i&&target.from!==i?' drag-target':'')}>
 {!deleting&&<button type="button" className="drag-grip" aria-label={'拖曳調整第 '+(i+1)+' 站順序'} disabled={busy||draft.points.length<2} onPointerDown={e=>begin(e,i)} onPointerMove={move} onPointerUp={e=>finish(e,true)} onPointerCancel={e=>finish(e,false)} onLostPointerCapture={()=>{drag.current=null;setTarget(null)}}><GripVertical size={20}/></button>}
 <button className="point-select" disabled={busy} onClick={()=>onSelect(i)}><span className="point-number" style={{background:school(draft.schoolId).color}}>{i===0?'起':i===draft.points.length-1?'終':i+1}</span><span>{i===0?'起點':i===draft.points.length-1?'終點':'途經點 '+(i+1)}{draft.segments[i-1]?.mode==='gap'&&<small>前段已移除</small>}</span></button>
 {!deleting&&<><div className="point-arrows"><button className="icon-button" aria-label={'上移第 '+(i+1)+' 站'} disabled={busy||i===0} onClick={()=>onReorder(i,i-1)}><ChevronUp size={16}/></button><button className="icon-button" aria-label={'下移第 '+(i+1)+' 站'} disabled={busy||i===draft.points.length-1} onClick={()=>onReorder(i,i+1)}><ChevronDown size={16}/></button></div><button className="icon-button compact" aria-label={'刪除途經點 '+(i+1)} disabled={busy} onClick={()=>onRemove(i)}><Trash2 size={17}/></button></>}
 </div>)}</div>
}
