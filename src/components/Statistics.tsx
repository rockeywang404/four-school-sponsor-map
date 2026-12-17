import {useState,useRef,useEffect} from 'react'
import {Pencil,Check,X,BarChart3,Info} from 'lucide-react'
import {SingleFlight} from '../domain/operation'
import {isConflict} from '../domain/persistence'
import {school} from '../domain/schools'
import {metrics,totals,validateFunds,type Fundraising} from '../domain/fundraising'
const money=(n:number)=>'NT$ '+n.toLocaleString('zh-TW')
const percent=(n:number)=>n.toLocaleString('zh-TW',{maximumFractionDigits:1})+'%'
function Progress({rate,color}:{rate:number;color:string}){return <div className="fund-progress" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.min(100,rate)} aria-label="目標達成率"><span style={{width:Math.min(100,Math.max(0,rate))+'%',background:color}}/></div>}
interface Props{rows:Fundraising[];loaded:boolean;error:string;storageNote:string;onSave:(r:Fundraising)=>Promise<void>}
export function Statistics({rows,loaded,error,storageNote,onSave}:Props){
 const [editing,setEditing]=useState<Fundraising|null>(null),[target,setTarget]=useState(''),[raised,setRaised]=useState(''),[busy,setBusy]=useState(false),[formError,setFormError]=useState('')
 const gate=useRef(new SingleFlight()),[conflict,setConflict]=useState(false),[discard,setDiscard]=useState(false)
 const dirty=!!editing&&(target!==String(editing.target)||raised!==String(editing.raised))
 useEffect(()=>{if(!dirty)return;const leave=(e:BeforeUnloadEvent)=>{e.preventDefault();e.returnValue=''};window.addEventListener('beforeunload',leave);return()=>window.removeEventListener('beforeunload',leave)},[dirty])
 const total=totals(rows)
 function edit(r:Fundraising){setEditing(r);setTarget(String(r.target));setRaised(String(r.raised));setFormError('');setConflict(false);setDiscard(false)}
 function cancel(){if(gate.current.busy)return;if(dirty){setDiscard(true);return}setEditing(null)}
 async function save(e:React.FormEvent){e.preventDefault();if(!editing||!gate.current.enter())return
  try{if(!/^\d+$/.test(target.trim())||!/^\d+$/.test(raised.trim()))throw Error('請輸入有效的整數金額。')
   const next={...editing,target:Number(target),raised:Number(raised)};validateFunds(next);setBusy(true);await onSave(next);setEditing(null)
  }catch(e){setConflict(isConflict(e));setFormError(e instanceof Error?e.message:'儲存失敗，請重試。')}finally{gate.current.leave();setBusy(false)}
 }
 return <main className="statistics-page">
 <div className="stats-inner">
  <div className="stats-title"><div><h2>招商統計</h2><p>四校募款進度與目標追蹤</p></div><BarChart3 size={30}/></div>
  {error&&<div className="error-strip" role="alert">{error}</div>}
  {!loaded?<div className="stats-loading">正在讀取統計資料…</div>:<>
   <section className="fund-overview">
    <div className="fund-overview-heading"><span>四校合計</span><strong>{percent(total.rate)}</strong></div>
    <div className="fund-total"><span>已募得金額</span><strong>{money(total.raised)}</strong><small>目標 {money(total.target)}</small></div>
    <Progress rate={total.rate} color="#a6f1c4"/>
    <div className="fund-overview-bottom"><span>合計剩餘金額</span><strong>{money(total.remaining)}</strong></div>
    {total.surplus>0&&<p className="surplus">已超過合計目標 {money(total.surplus)}</p>}
   </section>
   <div className="stats-heading"><h3>各校招商進度</h3><span>新台幣 · 元</span></div>
   <div className="fund-grid">{rows.map(row=>{const s=school(row.schoolId),m=metrics(row.target,row.raised);return <article className="fund-card" key={row.schoolId}>
    <div className="fund-card-top"><h3><span className="color-dot" style={{background:s.color}}/>{s.name}</h3><button className="secondary fund-edit" aria-label={'編輯'+s.name+'金額'} onClick={()=>edit(row)}><Pencil size={15}/>編輯金額</button></div>
    <div className="fund-card-progress"><span>達成率</span><strong style={{color:s.color}}>{percent(m.rate)}</strong></div>
    <Progress rate={m.rate} color={s.color}/>
    <dl className="fund-values"><div><dt>目標金額</dt><dd>{money(m.target)}</dd></div><div><dt>已募得</dt><dd className="fund-raised" style={{color:s.color}}>{money(m.raised)}</dd></div><div><dt>剩餘金額</dt><dd>{money(m.remaining)}</dd></div></dl>
    {m.surplus>0&&<p className="fund-surplus">超額達成 {money(m.surplus)}</p>}
   </article>})}</div>
   <div className="stats-note"><Info size={17}/><p>每校先以 60,000 元為預設目標，已募得金額由各校實際填寫。{storageNote} 統計依已儲存的金額自動計算，與路線數量無關。</p></div>
  </>}
 </div>
 {editing&&<div className="modal-backdrop"><section className="modal fund-modal" role="dialog" aria-modal="true" aria-labelledby="fund-dialog-title"><div className="section-row"><h2 id="fund-dialog-title">編輯{school(editing.schoolId).name}招商金額</h2><button className="icon-button" aria-label="關閉" disabled={busy} onClick={cancel}><X size={21}/></button></div>
 <form onSubmit={save}><label className="field">目標金額（元）<input type="text" inputMode="numeric" value={target} onChange={e=>setTarget(e.target.value)} disabled={busy}/></label><label className="field">已募得金額（元）<input type="text" inputMode="numeric" value={raised} onChange={e=>setRaised(e.target.value)} disabled={busy}/></label>
 <div className="fund-preview"><span>剩餘金額 {money(Math.max(0,(Number(target)||0)-(Number(raised)||0)))}</span><span>達成率 {percent(metrics(Number(target)||0,Number(raised)||0).rate)}</span></div>
 {formError&&<p className="form-error" role="alert">{formError}</p>}{conflict&&<button type="button" className="secondary full" disabled={busy} onClick={()=>{const latest=rows.find(r=>r.schoolId===editing.schoolId);if(latest&&latest.version!==editing.version)edit(latest);else setFormError('尚未收到最新資料，請稍候再試；目前輸入仍保留。')}}>載入最新金額（捨棄輸入）</button>}{discard&&<div className="data-preview"><p>捨棄未儲存的金額修改？</p><div className="modal-actions"><button type="button" className="secondary" onClick={()=>setDiscard(false)}>繼續編輯</button><button type="button" className="primary destructive" onClick={()=>{setEditing(null);setDiscard(false)}}>確認捨棄</button></div></div>}<div className="modal-actions"><button type="button" className="secondary" disabled={busy} onClick={cancel}>取消</button><button type="submit" className="primary" disabled={busy}><Check size={18}/>{busy?'儲存中…':'儲存金額'}</button></div>
 </form></section></div>}
 </main>
}
