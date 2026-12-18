import {useEffect,useRef,useState} from 'react'
import {Download,Upload,Undo2,X,FileJson} from 'lucide-react'
import {makeBackup,parseBackup,planMerge,type DataSet,type MergePlan} from '../domain/persistence'
import {normalizeFunds} from '../domain/fundraising'
import {school} from '../domain/schools'
import {cloudConfigured,type Store} from '../services/storage'
import {firebaseEmulatorMode} from '../services/storageMode'
import type {Route} from '../domain/routes'
import {SingleFlight} from '../domain/operation'
interface Props {store:Store;onClose:()=>void;onNotice:(s:string)=>void;onDrafts:()=>void}
export function DataManager({store,onClose,onNotice,onDrafts}:Props){
 const [snapshot,setSnapshot]=useState<DataSet|null>(null),[pending,setPending]=useState<{data:DataSet;plan:MergePlan}|null>(null),[busy,setBusy]=useState(false),[error,setError]=useState(''),[restore,setRestore]=useState<Route|null>(null),[result,setResult]=useState<MergePlan|null>(null)
 const gate=useRef(new SingleFlight()),file=useRef<HTMLInputElement>(null)
 async function run(fn:()=>Promise<void>){if(!gate.current.enter())return;setBusy(true);setError('');try{await fn()}catch(e){setError(e instanceof Error?e.message:'操作失敗。')}finally{gate.current.leave();setBusy(false)}}
 useEffect(()=>{void run(async()=>setSnapshot(await store.snapshot()))},[])
 function exportFile(){void run(async()=>{
  const data=await store.snapshot(),backup=makeBackup({...data,funds:normalizeFunds(data.funds)})
  const url=URL.createObjectURL(new Blob([JSON.stringify(backup,null,2)],{type:'application/json'})),a=document.createElement('a')
  a.href=url;a.download='four-school-sponsor-backup-'+backup.exportedAt.slice(0,10)+'.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),2000);onNotice('已產生 JSON 備份，請確認下載檔案。')
 })}
 function readFile(f?:File){if(!f)return;setPending(null);setResult(null);void run(async()=>{if(f.size>10_000_000)throw Error('備份超過 10 MB。');const data=parseBackup(await f.text()),current=await store.snapshot();setSnapshot(current);setPending({data,plan:planMerge(current,data)})})}
 function merge(){if(!pending)return;void run(async()=>{const plan=await store.merge(pending.data);setPending(null);setResult(plan);setSnapshot(await store.snapshot());onNotice('匯入完成，既有資料未被覆蓋。')})}
 function recover(){if(!restore)return;void run(async()=>{await store.restore(restore);setRestore(null);setSnapshot(await store.snapshot());onNotice('路線已復原。')})}
 return <div className="modal-backdrop"><section className="modal data-modal" role="dialog" aria-modal="true" aria-labelledby="data-title">
  <div className="section-row"><h2 id="data-title">資料管理</h2><button className="icon-button" disabled={busy} onClick={onClose} aria-label="關閉資料管理"><X/></button></div>
  <p className="muted small">{firebaseEmulatorMode?'模擬器測試資料。':cloudConfigured?'雲端資料：備份包含可復原的軟刪除紀錄。':'本機資料：備份可供日後遷移至雲端。'} 不包含未儲存草稿；備註等路線內容會一併匯出，請勿填寫個人資訊。</p>
  <div className="data-actions"><button className="primary" disabled={busy} onClick={exportFile}><Download size={18}/>匯出完整備份</button><button className="secondary" disabled={busy} onClick={()=>file.current?.click()}><Upload size={18}/>選擇 JSON 匯入</button><input ref={file} type="file" accept=".json,application/json" hidden onChange={e=>{readFile(e.target.files?.[0]);e.target.value=''}}/></div>
  {busy&&<p className="small muted" role="status">處理資料中…</p>}{error&&<p className="form-error" role="alert">{error}</p>}
  {pending&&<div className="data-preview"><strong>匯入預覽</strong><p>新增 {pending.plan.add.routes.length} 條路線、{pending.plan.add.funds.length} 筆金額；跳過 {pending.plan.duplicates.length} 筆相同資料、{pending.plan.conflicts.length} 筆衝突。</p>{pending.plan.conflicts.length>0&&<details><summary>查看衝突（保留原資料）</summary><ul>{pending.plan.conflicts.map((c,i)=><li key={i}>{c}</li>)}</ul></details>}<p>系統會在確認時重新檢查，絕不覆蓋同 ID 的既有資料。</p><div className="modal-actions"><button className="secondary" disabled={busy} onClick={()=>setPending(null)}>取消</button><button className="primary" disabled={busy} onClick={merge}>確認合併</button></div></div>}
  {result&&<div className="data-preview" role="status">已合併 {result.add.routes.length} 條路線、{result.add.funds.length} 筆金額；跳過 {result.duplicates.length} 筆相同、{result.conflicts.length} 筆衝突。</div>}
  <div className="section-row"><strong>最近刪除的路線</strong><button className="text-button" disabled={busy} onClick={()=>void run(async()=>setSnapshot(await store.snapshot()))}>重新載入</button></div>
  {!snapshot?<p className="small muted">尚未讀取資料。</p>:snapshot.routes.filter(r=>r.status==='deleted').length===0?<p className="small muted">沒有可復原的路線。</p>:<div className="deleted-list">{snapshot.routes.filter(r=>r.status==='deleted').sort((a,b)=>b.updatedAt.localeCompare(a.updatedAt)).map(r=><div className="deleted-row" key={r.id}><div><strong>{r.name}</strong><small>{school(r.schoolId).name}・{r.date}</small></div><button className="secondary" disabled={busy} onClick={()=>setRestore(r)}><Undo2 size={16}/>復原</button></div>)}</div>}
  {restore&&<div className="data-preview"><strong>復原「{restore.name}」？</strong><p>路線會重新顯示在地圖與列表。</p><div className="modal-actions"><button className="secondary" disabled={busy} onClick={()=>setRestore(null)}>取消</button><button className="primary" disabled={busy} onClick={recover}>確認復原</button></div></div>}
  <button className="secondary full" disabled={busy} onClick={onDrafts}>查看未完成草稿</button><button className="secondary full" disabled={busy} onClick={onClose}>完成</button>
 </section></div>
}
