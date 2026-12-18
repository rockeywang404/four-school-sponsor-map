import {useEffect,useMemo,useRef,useState,type PointerEvent} from 'react'
import {Map,MapPin,Plus,Layers3,List,Scissors,LocateFixed,ChevronDown,ChevronUp,Check,Undo2,X,Trash2,Copy,Eye,EyeOff,Pencil,Download,Route as RouteIcon,School,Info,Wifi,AlertCircle,RefreshCw,Menu,Move,Footprints,ArrowLeft,ChevronRight,BarChart3,GripHorizontal} from 'lucide-react'
import {MapView} from './components/MapView'
import {Statistics} from './components/Statistics'
import {DataManager} from './components/DataManager'
import {listDrafts,putDraft,forgetDraft,takeDraft,type DraftRecord} from './services/drafts'
import {isConflict} from './domain/persistence'
import {SingleFlight,acceptResult} from './domain/operation'
import {WaypointList} from './components/WaypointList'
import {defaultFunds,type Fundraising} from './domain/fundraising'
import {SCHOOLS,school,type SchoolId,type Point} from './domain/schools'
import {freshRoute,copy,uid,distanceLabel,deleteRange,gapSegment,validate,reorderPoints,type Route,type Mode,type Waypoint,type Segment} from './domain/routes'
import {cloudConfigured,getStore,localPersistence} from './services/storage'
import {connect,walkingAvailable} from './services/routing'
import {firebaseAppCheckDebugMode,firebaseEmulatorMode} from './services/storageMode'
type Panel='routes'|'layers'|'editor'|'none'
type Notice={text:string;kind:'ok'|'error'|'info'}
type Confirmation={title:string;message:string;action:()=>void|Promise<void>;danger?:boolean}
const store=getStore()
export default function App(){
 const [routes,setRoutes]=useState<Route[]>([])
 const [view,setView]=useState<'map'|'stats'>('map')
 const [funds,setFunds]=useState<Fundraising[]>(defaultFunds)
 const [fundsLoaded,setFundsLoaded]=useState(false)
 const [fundsError,setFundsError]=useState('')
 const [persistence,setPersistence]=useState(localPersistence)
 const [fullSheet,setFullSheet]=useState(false)
 const [saveError,setSaveError]=useState('')
 const [conflict,setConflict]=useState(false)
 const [dataOpen,setDataOpen]=useState(false)
 const [recoveries,setRecoveries]=useState<DraftRecord[]>([])
 const [recoveryOpen,setRecoveryOpen]=useState(false)
 const [draftReady,setDraftReady]=useState(false)
 const [draftError,setDraftError]=useState('')
 const draftKey=useRef<string|null>(null)
 const gate=useRef(new SingleFlight())
 const sheetGesture=useRef<{y:number;id:number}|null>(null)
 const [loaded,setLoaded]=useState(false)
 const [syncError,setSyncError]=useState('')
 const [panel,setPanel]=useState<Panel>(()=>window.innerWidth<720?'none':'routes')
 const [schoolFilter,setSchoolFilter]=useState<SchoolId[]>(SCHOOLS.map(s=>s.id))
 const [hidden,setHidden]=useState<string[]>([])
 const [activeId,setActiveId]=useState<string|null>(null)
 const [draft,setDraftState]=useState<Route|null>(null)
 const draftRef=useRef<Route|null>(null)
 function setDraft(d:Route|null){draftRef.current=d;setDraftState(d)}
 const [history,setHistory]=useState<Route[]>([])
 const [mode,setMode]=useState<Mode>(walkingAvailable?'walking':'manual')
 const [deleting,setDeleting]=useState(false)
 const [pickForDelete,setPickForDelete]=useState(false)
 const [range,setRange]=useState<number[]>([])
 const [selected,setSelected]=useState<number|null>(null)
 const [insertAfter,setInsertAfter]=useState(false)
 const [busy,setBusy]=useState(false)
 const [infoOpen,setInfoOpen]=useState(false)
 const [tileError,setTileError]=useState(false)
 const [notice,setNotice]=useState<Notice|null>(null)
 const [confirm,setConfirm]=useState<Confirmation|null>(null)
 const [expanded,setExpanded]=useState(true)
 const [focus,setFocus]=useState<{type:'schools'|'route';route?:Route;seq:number}>({type:'schools',seq:0})
 const visible=useMemo(()=>routes.filter(r=>schoolFilter.includes(r.schoolId)&&!hidden.includes(r.id)),[routes,schoolFilter,hidden])
 const ordered=useMemo(()=>routes.filter(r=>schoolFilter.includes(r.schoolId)),[routes,schoolFilter])
 const active=routes.find(r=>r.id===activeId)
 const changed=Boolean(draft)
 const flash=(text:string,kind:Notice['kind']='ok')=>setNotice({text,kind})
 useEffect(()=>store.subscribe(r=>{setRoutes(r);setLoaded(true);setSyncError('')},e=>{setSyncError(e.message);setLoaded(true)}),[])
 useEffect(()=>store.subscribeFunds(r=>{setFunds(r);setFundsLoaded(true);setFundsError('')},e=>{setFundsError(e.message);setFundsLoaded(true)}),[])
 useEffect(()=>{const sync=()=>setPersistence(localPersistence());window.addEventListener('sponsor-storage-status',sync);sync();return()=>window.removeEventListener('sponsor-storage-status',sync)},[])
 useEffect(()=>{let live=true;listDrafts().then(records=>{if(live){setRecoveries(records);setRecoveryOpen(records.length>0)}}).catch(e=>{if(live)setDraftError(e.message)}).finally(()=>{if(live)setDraftReady(true)});return()=>{live=false}},[])
 useEffect(()=>{
  if(!draft||!draftKey.current)return
  const record:DraftRecord={id:draftKey.current,route:copy(draft),mode,savedAt:new Date().toISOString()}
  let live=true;putDraft(record).then(()=>{if(live)setDraftError('')}).catch(e=>{if(live)setDraftError('草稿無法自動備份：'+e.message)})
  return()=>{live=false}
 },[draft,mode])
 useEffect(()=>{
  // Keep form controls reachable when the virtual keyboard shrinks the visual viewport.
  const viewport=window.visualViewport;if(!viewport)return
  const adjust=()=>{const app=document.documentElement;if(viewport.scale!==1)return;app.style.setProperty('--visual-height',Math.round(viewport.height)+'px');app.style.setProperty('--visual-top',Math.round(viewport.offsetTop)+'px')}
  viewport.addEventListener('resize',adjust);viewport.addEventListener('scroll',adjust);adjust()
  return()=>{viewport.removeEventListener('resize',adjust);viewport.removeEventListener('scroll',adjust);document.documentElement.style.removeProperty('--visual-height');document.documentElement.style.removeProperty('--visual-top')}
 },[])
 const storageNote=firebaseEmulatorMode?'目前連線至本機 Firebase 模擬器。':cloudConfigured?'已設定雲端共享。':persistence==='memory'?'目前瀏覽器禁止永久儲存；資料只保留在這次工作階段，關閉或重新載入會消失。':persistence==='session'?'目前僅可在此瀏覽分頁儲存，尚未跨裝置同步。':'目前資料儲存在此瀏覽器，尚未跨裝置同步。'
 function adjustSheet(dir:1|-1){if(dir===1){if(!expanded)setExpanded(true);else setFullSheet(true)}else if(fullSheet)setFullSheet(false);else setExpanded(false)}
 function sheetStart(e:PointerEvent<HTMLButtonElement>){sheetGesture.current={y:e.clientY,id:e.pointerId};e.currentTarget.setPointerCapture(e.pointerId)}
 function sheetEnd(e:PointerEvent<HTMLButtonElement>){const start=sheetGesture.current;if(!start||start.id!==e.pointerId)return;sheetGesture.current=null;const delta=e.clientY-start.y;if(Math.abs(delta)>24)adjustSheet(delta<0?1:-1);else adjustSheet(!expanded||!fullSheet?1:-1)}
 async function saveFund(row:Fundraising){const next=await store.saveFund(row,row.version);setFunds(prev=>prev.map(r=>r.schoolId===next.schoolId&&r.version<=next.version?next:r));flash(firebaseEmulatorMode?'金額已更新至模擬器。':cloudConfigured?'金額已更新至雲端。':localPersistence()==='memory'?'金額已更新於目前工作階段，無法永久儲存。':'金額已更新。',localPersistence()==='memory'&&!cloudConfigured&&!firebaseEmulatorMode?'info':'ok')}

 useEffect(()=>{if(!notice)return;const t=setTimeout(()=>setNotice(null),notice.kind==='error'?7500:3600);return()=>clearTimeout(t)},[notice])
 useEffect(()=>{if(!changed)return;const fn=(e:BeforeUnloadEvent)=>{e.preventDefault();e.returnValue=''};window.addEventListener('beforeunload',fn);return()=>window.removeEventListener('beforeunload',fn)},[changed])
 function goto(route?:Route){setFocus(f=>({type:route?'route':'schools',route,seq:f.seq+1}))}
 function resetEditor(){
  const id=draftKey.current;draftKey.current=null
  if(id)void forgetDraft(id).then(()=>setRecoveries(r=>r.filter(v=>v.id!==id))).catch(e=>setDraftError('清理草稿失敗：'+e.message))
  setConflict(false);setSaveError('');setFullSheet(false);setDraft(null);setHistory([]);setDeleting(false);setRange([]);setSelected(null);setInsertAfter(false);setPickForDelete(false);setPanel('routes');setExpanded(true)}
 function begin(route?:Route,del=false){
  if(gate.current.busy||draftRef.current||!draftReady)return
  const d=route?copy(route):freshRoute(schoolFilter.length===1?schoolFilter[0]:'first')
  draftKey.current=uid();setConflict(false);setSaveError('');setView('map');setFullSheet(false);setDraft(d);setHistory([]);setRange([]);setSelected(null);setInsertAfter(false);setMode(walkingAvailable&&(!route||route.segments.some(s=>s.mode==='walking'))?'walking':'manual');setDeleting(del);setPickForDelete(false);setPanel('editor');setExpanded(true)
  if(route){setActiveId(route.id);goto(route)}
 }
 function update(next:Route,captured:Route|null=draft){if(!captured||!acceptResult(draftRef.current,captured,next))return;setSaveError('');setHistory(h=>[...h.slice(-49),copy(captured)]);setDraft(next);setRange([]);setSelected(null);setInsertAfter(false)}
 function undo(){if(gate.current.busy||!history.length)return;setSaveError('');setDraft(history.at(-1)!);setHistory(h=>h.slice(0,-1));setRange([]);setSelected(null);setInsertAfter(false);flash('已撤銷上一個操作')}
 async function withBusy(fn:()=>Promise<void>){if(!gate.current.enter())return;setBusy(true);try{await fn()}catch(e){flash(e instanceof Error?e.message:'操作失敗，請重試。','error')}finally{gate.current.leave();setBusy(false)}}
 function patch<K extends keyof Route>(key:K,value:Route[K]){if(gate.current.busy||!draftRef.current)return;update({...draftRef.current,[key]:value},draftRef.current)}
 async function addPoint(p:Point){
  if(!draft||deleting||gate.current.busy)return
  const before=draft, n:Waypoint={...p,id:uid()}
  if(before.points.length>=100){flash('已達 100 個途經點上限，請先儲存或拆分路線。','error');return}
  if(!before.points.length){update({...before,points:[n]});return}
  await withBusy(async()=>{
   const index=insertAfter&&selected!==null?selected:before.points.length-1
   const points=[...before.points.slice(0,index+1),n,...before.points.slice(index+1)]
   const a=before.points[index],b=before.points[index+1],old=before.segments[index]
   const newSegments:Segment[]=b&&old?.mode==='gap'?[gapSegment(a,n),gapSegment(n,b)]:[await connect(a,n,mode),...(b?[await connect(n,b,mode)]:[])]
   const segments=[...before.segments.slice(0,index),...newSegments,...before.segments.slice(index+(b?1:0))]
   update({...before,points,segments});if(fullSheet)setFullSheet(false)
  })
 }
 async function movePoint(i:number,p:Point){
  if(!draft||deleting||gate.current.busy)return
  const before=draft,points=before.points.map((v,j)=>i===j?{...v,...p}:v)
  await withBusy(async()=>{
   const segments=await Promise.all(before.segments.map((s,j)=>j!==i&&j!==i-1?Promise.resolve(s):s.mode==='gap'?Promise.resolve(gapSegment(points[j],points[j+1])):connect(points[j],points[j+1],mode)))
   update({...before,points,segments})
  })
 }
 async function removePoint(i:number){
  if(!draft||gate.current.busy)return
  const before=draft,points=before.points.filter((_,j)=>i!==j)
  await withBusy(async()=>{
   let segments:Segment[]
   if(i===0)segments=before.segments.slice(1)
   else if(i===before.points.length-1)segments=before.segments.slice(0,-1)
   else{
    const gap=before.segments[i-1].mode==='gap'||before.segments[i].mode==='gap'
    const next=gap?gapSegment(before.points[i-1],before.points[i+1]):await connect(before.points[i-1],before.points[i+1],mode)
    segments=[...before.segments.slice(0,i-1),next,...before.segments.slice(i+1)]
   }
   update({...before,points,segments});flash('已刪除途經點，可撤銷。')
  })
 }
 async function recalc(){if(!draft)return;const before=draft;await withBusy(async()=>{const segments:Segment[]=[];for(let i=0;i<before.segments.length;i++){segments.push(before.segments[i].mode==='gap'?before.segments[i]:await connect(before.points[i],before.points[i+1],mode))}update({...before,segments});flash('已重新計算路線。')})}
 async function reorder(from:number,to:number){
  if(!draft||deleting||gate.current.busy||from===to)return
  const before=draft;await withBusy(async()=>{const next=await reorderPoints(before,from,to,(a,b)=>connect(a,b,mode));update(next);flash('已調整途經點順序，可撤銷。')})
 }
 function selectPoint(i:number){
  if(gate.current.busy)return
  if(deleting){setRange(r=>r.length===1&&r[0]!==i?[r[0],i]:[i]);return}
  setSelected(i);setInsertAfter(false);setExpanded(true)
 }
 function removeInterval(){
  if(!draft||range.length!==2)return
  try{const next=deleteRange(draft,range[0],range[1]);setConfirm({title:'刪除選取路段？',message:'將保留區間兩側的原有道路，中間不會自動連接。儲存前仍可撤銷。',danger:true,action:()=>{update(next);setDeleting(false);flash('路段已從草稿移除，可撤銷。')}})}catch(e){flash((e as Error).message,'error')}
 }
 async function save(){
  if(!draft||gate.current.busy)return
  const before={...draft,name:draft.name.trim()||school(draft.schoolId).name+' '+draft.date+' 路線'}
  setSaveError('')
  await withBusy(async()=>{try{validate(before);const result=await store.save(before,before.version);setRoutes(r=>r.some(v=>v.id===result.id&&v.version>result.version)?r:[result,...r.filter(v=>v.id!==result.id)]);setActiveId(result.id);setHidden(h=>h.filter(id=>id!==result.id));setSchoolFilter(f=>f.includes(result.schoolId)?f:[...f,result.schoolId]);resetEditor();flash(firebaseEmulatorMode?'路線已儲存至模擬器。':cloudConfigured?'路線已儲存至雲端。':localPersistence()==='memory'?'路線已加入目前工作階段，重新載入會清除。':localPersistence()==='session'?'路線已儲存在此分頁。':'路線已儲存在此瀏覽器（尚未跨裝置同步）。',!cloudConfigured&&!firebaseEmulatorMode&&localPersistence()==='memory'?'info':'ok')}catch(e){setConflict(isConflict(e));setSaveError(e instanceof Error?e.message:'儲存失敗，請重試。');throw e}})
 }
 function cancel(){if(gate.current.busy)return;setConfirm({title:'取消本次編輯？',message:'未儲存的路線與修改將會捨棄，已儲存資料不受影響。',action:resetEditor})}
 function removeRoute(route:Route){setConfirm({title:'刪除「'+route.name+'」？',message:'這條路線將不再顯示。已儲存的資料保留為軟刪除紀錄。',danger:true,action:()=>withBusy(async()=>{await store.remove(route);setRoutes(r=>r.filter(v=>v.id!==route.id));if(activeId===route.id)setActiveId(null);flash('路線已刪除。')})})}
 function duplicate(route:Route){const d={...copy(route),id:uid(),version:0,name:route.name.slice(0,73)+'（副本）',createdAt:new Date().toISOString(),updatedAt:new Date().toISOString()};begin(d);flash('已建立副本草稿，確認後儲存。','info')}
 function seeRoute(id:string){if(draft)return;const r=routes.find(r=>r.id===id);if(!r)return;if(pickForDelete){begin(r,true);return}setActiveId(id);setHidden(h=>h.filter(x=>x!==id));setPanel('routes');setExpanded(true);setFullSheet(false);goto(r)}
 function toggleSchool(id:SchoolId){setSchoolFilter(f=>f.includes(id)?f.filter(x=>x!==id):[...f,id])}
 function startDelete(){if(draft){if(gate.current.busy)return;setDeleting(true);setRange([]);setExpanded(true);return}if(active){begin(active,true);return}if(!routes.length){flash('目前沒有已儲存的路線。請先新增路線。','info');return}setPickForDelete(true);setPanel('routes');flash('請先選擇要刪除路段的路線。','info')}
 function switchView(next:'map'|'stats'){
  if(gate.current.busy||view===next)return
  if(draftRef.current&&next==='stats'){setConfirm({title:'保留草稿並切換統計？',message:'未儲存的路線不會加入正式資料；返回地圖可繼續編輯。',action:()=>setView(next)});return}
  setView(next)
 }
 function openData(){if(gate.current.busy)return;if(draftRef.current){flash('請先儲存或取消目前路線，再開啟資料管理。','info');return}setDataOpen(true)}
 function restoreDraft(selectedRecord:DraftRecord){
  if(gate.current.busy||draftRef.current)return
  void withBusy(async()=>{const record=await takeDraft(selectedRecord.id);setRecoveries(r=>r.filter(v=>v.id!==selectedRecord.id));draftKey.current=record.id;setDraft(copy(record.route));setMode(walkingAvailable?record.mode:'manual');setHistory([]);setRange([]);setSelected(null);setInsertAfter(false);setDeleting(false);setPickForDelete(false);setSaveError('');setConflict(false);setView('map');setPanel('editor');setExpanded(true);setFullSheet(false);setRecoveryOpen(false);setActiveId(record.route.id);if(record.route.points.length)goto(record.route);flash('已恢復未儲存草稿。')})
 }
 function discardDraft(record:DraftRecord){setConfirm({title:'捨棄這筆草稿？',message:'只移除未儲存草稿，正式路線不受影響。',danger:true,action:()=>withBusy(async()=>{await forgetDraft(record.id);setRecoveries(r=>r.filter(v=>v.id!==record.id));if(recoveries.length===1)setRecoveryOpen(false);flash('已捨棄草稿。')})})}
 function reloadLatest(){if(!draftRef.current)return;const id=draftRef.current.id;setConfirm({title:'載入最新路線？',message:'這會捨棄目前草稿中的修改，請先確認不需要保留。',danger:true,action:()=>withBusy(async()=>{const data=await store.snapshot(),route=data.routes.find(r=>r.id===id&&r.status==='active');if(!route){flash('此路線已刪除，可保留草稿或另存新路線。','error');return}setHistory([]);setDraft(copy(route));setConflict(false);setSaveError('');setDeleting(false);setRange([]);setSelected(null);setInsertAfter(false);goto(route);flash('已載入最新版本。')})})}
 function saveAsNew(){if(!draftRef.current||gate.current.busy)return;const now=new Date().toISOString();setDraft({...copy(draftRef.current),id:uid(),version:0,status:'active',createdAt:now,updatedAt:now});setConflict(false);setSaveError('');setHistory([]);setActiveId(null);flash('已轉為新路線草稿，確認後再儲存。','info')}
 function openRecoveries(){if(gate.current.busy||draftRef.current)return;void withBusy(async()=>{setRecoveries(await listDrafts());setRecoveryOpen(true)})}
 const mapProps={routes:visible,draft,activeId,deleting,range,selectedIndex:selected,canEdit:!!draft,busy,focus,onMapClick:addPoint,onPointClick:selectPoint,onPointMove:movePoint,onRouteClick:seeRoute,onTileError:setTileError}
 return <div className="app">
  <header className="app-header">
   <div className="brand"><div className="brand-mark"><Map size={27} strokeWidth={2.2}/></div><div><h1>四校招商地圖</h1><p>2027 四校聯合音樂展演</p></div></div>
   <div className="header-actions"><span className={'connection '+((cloudConfigured||firebaseEmulatorMode)&&!syncError?'online':'')} title={firebaseEmulatorMode?'本機 Firebase Emulator':cloudConfigured?'雲端共享模式':'開發預覽，路線只儲存在目前瀏覽器'}><span className="status-dot"/>{firebaseEmulatorMode?(syncError?'模擬器同步異常':'Firebase 模擬器'):cloudConfigured?(syncError?'同步異常':firebaseAppCheckDebugMode?'App Check 除錯':'雲端模式'):persistence==='memory'?'暫存模式':'本機預覽'}</span><button className="icon-button" title="使用說明" aria-label="使用說明" onClick={()=>setInfoOpen(true)}><Info size={21}/></button></div>
  </header>
  {syncError&&<div className="error-strip" role="alert">{syncError}</div>}
  <nav className="view-switch" aria-label="頁面切換"><button className={view==='map'?'active':''} aria-pressed={view==='map'} onClick={()=>switchView('map')}><Map size={17}/> 地圖</button><button className={view==='stats'?'active':''} aria-pressed={view==='stats'} onClick={()=>switchView('stats')}><BarChart3 size={19}/> 招商統計</button><button className={dataOpen?'active':''} disabled={busy} onClick={openData}><Download size={17}/> 資料管理</button></nav>
 {draftError&&<div className="error-strip" role="alert">{draftError}</div>}
 {view==='stats'&&<Statistics rows={funds} loaded={fundsLoaded} error={fundsError} storageNote={storageNote} onSave={saveFund}/>}
 <main className={'workspace '+(draft?'editing':'')+(view==='stats'?' view-hidden':'')}>
   <section className={'sidebar '+(panel==='none'?'closed':'')+' '+(draft?'edit-sidebar':'')+' '+(!expanded?'collapsed':fullSheet?'sheet-full':'sheet-half')}>
    <button className="sheet-handle" type="button" aria-label="上下拖曳調整面板高度" onPointerDown={sheetStart} onPointerUp={sheetEnd} onPointerCancel={()=>{sheetGesture.current=null}} onKeyDown={e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();adjustSheet(!expanded||!fullSheet?1:-1)}}}><span/></button>
    {draft ? <>
     <div className="panel-heading"><div><div className="eyebrow">{draft.version?'編輯路線':'新增路線'}</div><h2>{deleting?'刪除路段':'繪製招商路線'}</h2></div><button className="icon-button" title="收合面板" onClick={()=>{if(expanded){setExpanded(false);setFullSheet(false)}else{setExpanded(true);setFullSheet(false)}}} aria-label="切換編輯面板">{expanded?<ChevronDown/>:<ChevronUp/>}</button></div>
     <div className="edit-content">
      {deleting?<div className="instruction-panel danger-instruction"><Scissors size={20}/><div><strong>選擇兩個途經點</strong><p>{range.length===0?'先點擊地圖上的第一個途經點。':range.length===1?'已選擇第 '+(range[0]+1)+' 點，請選擇第二點。':'紅色虛線為待刪除區間，確認後保留兩側道路。'}</p></div></div>:<>
       <label className="field">所屬學校<select value={draft.schoolId} disabled={busy} onChange={e=>patch('schoolId',e.target.value as SchoolId)}>{SCHOOLS.map(s=><option value={s.id} key={s.id}>{s.name}</option>)}</select></label>
       <label className="field">路線名稱<input maxLength={80} value={draft.name} disabled={busy} placeholder="選填，未填會自動命名" onChange={e=>patch('name',e.target.value)}/></label>
       <label className="field">招商日期<input type="date" value={draft.date} disabled={busy} onChange={e=>patch('date',e.target.value)}/></label>
       <div className="field">繪製模式<div className="segmented"><button disabled={!walkingAvailable||busy} className={mode==='walking'?'chosen':''} onClick={()=>setMode('walking')}><Footprints size={16}/>道路貼合</button><button disabled={busy} className={mode==='manual'?'chosen':''} onClick={()=>setMode('manual')}><Pencil size={16}/>手動繪製</button></div>{!walkingAvailable&&<small>道路服務尚未設定；手動線段不代表已貼合道路。</small>}</div>
       <div className="instruction-panel"><MapPin size={20}/><div><strong>{insertAfter?'在選取途經點後插入':draft.points.length?'繼續點擊地圖':'點擊地圖設定起點'}</strong><p>{insertAfter?'點擊地圖新增中間的途經點。':'點擊路口新增途經點，拖曳標記可調整位置。'}</p></div></div>
      </>}
      <div className="point-section"><div className="section-row"><strong>途經點 ({draft.points.length})</strong><span>{distanceLabel(draft)}</span></div>
      {draft.points.length===0?<p className="muted small">尚未繪製任何途經點</p>:<WaypointList draft={draft} selected={selected} range={range} busy={busy} deleting={deleting} onSelect={selectPoint} onRemove={removePoint} onReorder={reorder}/>}
      </div>
      {!deleting&&selected!==null&&<button className="secondary full" disabled={busy} onClick={()=>{setInsertAfter(true);setExpanded(false);setFullSheet(false)}}><Plus size={18}/> 在第 {selected+1} 點後新增</button>}
      {!deleting&&<><label className="field">備註（選填）<textarea rows={2} maxLength={500} placeholder="例如：只記錄實際走過的道路" value={draft.notes} disabled={busy} onChange={e=>patch('notes',e.target.value)}/></label>
       <div className="editor-tools"><button disabled={busy||!draft.segments.length} className="secondary" onClick={recalc}><RefreshCw size={16}/>重新計算</button><button disabled={busy||draft.points.length<2} className="secondary" onClick={()=>{setDeleting(true);setRange([])}}><Scissors size={16}/>刪除路段</button><button disabled={busy||!draft.points.length} className="secondary danger-text" onClick={()=>setConfirm({title:'清除整條草稿路線？',message:'會移除所有途經點及道路區段，但可以撤銷，且已儲存資料不變。',danger:true,action:()=>update({...draft,points:[],segments:[]})})}><Trash2 size={16}/>清除路線</button></div></>}
     </div>
     <div className="editor-footer">{saveError&&<p className="form-error" role="alert">{saveError}</p>}{conflict&&<div className="conflict-actions"><button className="secondary" disabled={busy} onClick={reloadLatest}>載入最新版</button><button className="secondary" disabled={busy} onClick={saveAsNew}>另存新路線</button></div>}
      {(persistence==='memory'||persistence==='session')&&<p className="small muted">{persistence==='memory'?'草稿只在記憶體，重新載入會消失。':'草稿只在目前分頁，關閉分頁可能消失。'}</p>}<div className="draft-summary"><span style={{color:school(draft.schoolId).color}}><span className="color-dot" style={{background:school(draft.schoolId).color}}/>{school(draft.schoolId).name}</span><span>{draft.points.length} 點 · {distanceLabel(draft)}</span>{busy&&<span className="loading-text">處理中…</span>}</div>
      <div className="footer-buttons"><button className="secondary icon-only" disabled={!history.length||busy} onClick={undo} title="撤銷" aria-label="撤銷"><Undo2 size={19}/></button>
       {deleting?<><button className="secondary" disabled={busy} onClick={()=>{setDeleting(false);setRange([])}}>退出刪除</button><button className="primary destructive" disabled={range.length!==2||busy} onClick={removeInterval}>確認移除</button></>:<><button className="secondary" disabled={busy} onClick={cancel}>取消</button><button className="primary" disabled={busy} onClick={save}><Check size={18}/> 儲存路線</button></>}
      </div>
     </div>
    </>:<>
     <div className="panel-heading route-heading"><div><div className="eyebrow">招商路線管理</div><h2>{panel==='layers'?'學校圖層':'路線列表'}</h2></div><span className="count-pill">{routes.length} 條</span><button className="icon-button mobile-only" aria-label="關閉面板" onClick={()=>{setPanel('none');setExpanded(true);setFullSheet(false)}}><X size={20}/></button></div>
     <div className="panel-tabs"><button className={panel!=='layers'?'active':''} onClick={()=>setPanel('routes')}><List size={17}/>路線</button><button className={panel==='layers'?'active':''} onClick={()=>setPanel('layers')}><Layers3 size={17}/>圖層</button></div>
     <div className="school-filters"><div className="section-row"><strong>顯示學校</strong><button className="text-button" onClick={()=>setSchoolFilter(SCHOOLS.map(s=>s.id))}>顯示全部</button></div><div className="filter-grid">{SCHOOLS.map(s=><button key={s.id} className={'school-filter '+(schoolFilter.includes(s.id)?'enabled':'')} aria-pressed={schoolFilter.includes(s.id)} onClick={()=>toggleSchool(s.id)}><span className="color-dot" style={{background:s.color}}/>{s.name}{schoolFilter.includes(s.id)?<Check size={15}/>:<span className="unchecked"/>}</button>)}</div></div>
     {panel==='layers'?<div className="layer-detail"><p className="muted">學校標記固定顯示；招商路線依上述圖層切換。虛線是手動繪製的路段，實線是道路服務回傳的路段。</p>{SCHOOLS.map(s=><div className="layer-row" key={s.id}><span className="color-dot" style={{background:s.color}}/>{s.name}<span>{routes.filter(r=>r.schoolId===s.id).length} 條</span></div>)}</div>:<div className="route-scroll">
      <div className="section-row"><strong>{pickForDelete?'請選擇要刪除路段的路線':'顯示中的路線'}</strong><span>{visible.length} / {routes.length}</span></div>{recoveries.length>0&&<button className="secondary full" disabled={busy} onClick={openRecoveries}>查看未完成草稿（{recoveries.length}）</button>}
      {!loaded?<div className="empty"><p>正在讀取路線…</p></div>:ordered.length===0?<div className="empty"><div className="empty-icon"><RouteIcon size={33} strokeWidth={1.6}/></div><h3>{routes.length?'目前沒有符合的路線':'尚無招商路線'}</h3><p>{routes.length?'切換學校圖層查看其他路線。':'點擊新增路線，在地圖上標記走過的道路。'}</p><button className="primary full" disabled={busy||!draftReady} onClick={()=>begin()}><Plus size={20}/> 新增第一條路線</button></div>:ordered.map(r=><article key={r.id} className={'route-card '+(activeId===r.id?'selected':'')}><button className="route-main" onClick={()=>seeRoute(r.id)}><span className="route-icon" style={{color:school(r.schoolId).color,background:school(r.schoolId).color+'15'}}><RouteIcon size={21}/></span><div><strong>{r.name}</strong><small><span className="color-dot" style={{background:school(r.schoolId).color}}/>{school(r.schoolId).name} · {r.date}</small><small>{distanceLabel(r)} · {r.points.length} 個點</small></div><ChevronRight size={18}/></button>{r.notes&&<p className="route-note">{r.notes}</p>}<div className="route-actions"><button title="編輯" disabled={busy} onClick={()=>begin(r)}><Pencil size={17}/>編輯</button><button title="複製" disabled={busy} onClick={()=>duplicate(r)}><Copy size={17}/></button><button title={hidden.includes(r.id)?'顯示':'隱藏'} aria-label={hidden.includes(r.id)?'顯示路線':'隱藏路線'} onClick={()=>setHidden(h=>h.includes(r.id)?h.filter(x=>x!==r.id):[...h,r.id])}>{hidden.includes(r.id)?<EyeOff size={18}/>:<Eye size={18}/>}</button><button title="刪除整條" aria-label="刪除整條路線" disabled={busy} onClick={()=>removeRoute(r)}><Trash2 size={17}/></button></div></article>)}
     </div>}
     <div className="sidebar-footer"><span><span className="status-dot"/>{firebaseEmulatorMode?'模擬器測試資料':cloudConfigured?'雲端資料共享':persistence==='memory'?'暫存模式':'本機測試資料'}</span><button className="text-button" onClick={openRecoveries} disabled={busy||!draftReady}>未完成草稿</button></div>
    </>}
   </section>
   <section className="map-area">
    <MapView {...mapProps}/>
    <div className="map-top"><div className="map-location"><MapPin size={19}/><span>台中市<span className="location-secondary"> · 四校招商範圍</span></span></div><button className="map-button" onClick={()=>goto()} title="回到四校視野"><LocateFixed size={19}/><span>四校視野</span></button></div>
    {tileError&&<div className="map-warning"><AlertCircle size={18}/> 街道圖磚暫時無法載入。請檢查網路；不要在看不到道路時繪製。</div>}
    {draft?<div className="map-hint" role="status"><span className="hint-mark" style={{background:deleting?'#cc3e3e':school(draft.schoolId).color}}/>{busy?'處理路線中…':deleting?(range.length===0?'點擊第一個途經點':range.length===1?'點擊第二個途經點':'確認紅色待刪除區間'):insertAfter?'點擊地圖插入途經點':draft.points.length?'點擊地圖新增途經點':'點擊地圖設定起點'}</div>:<div className="map-legend"><span className="legend-title"><School size={15}/> 學校位置</span><span className="legend-divider"/><span className="legend-route">路線顏色</span>{SCHOOLS.map(s=><span key={s.id}><i style={{background:s.color}}/>{s.name}</span>)}</div>}
   </section>
   {!draft&&<nav className="toolbar" aria-label="地圖操作">
    <button className="primary toolbar-add" disabled={busy||!draftReady} onClick={()=>begin()}><Plus size={23}/><span>新增路線</span></button>
    <button className={pickForDelete?'tool active':'tool'} disabled={busy} onClick={startDelete}><Scissors size={21}/><span>刪除路段</span></button>
    <button className={panel==='routes'?'tool active':'tool'} onClick={()=>{setPanel(panel==='routes'?'none':'routes');setExpanded(true);setFullSheet(false);setPickForDelete(false)}}><List size={22}/><span>路線列表</span></button>
    <button className={panel==='layers'?'tool active':'tool'} onClick={()=>{setPanel(panel==='layers'?'none':'layers');setExpanded(true);setFullSheet(false);setPickForDelete(false)}}><Layers3 size={22}/><span>圖層</span></button>
   </nav>}
  </main>
  {notice&&<div className={'toast '+notice.kind} role="status">{notice.kind==='error'?<AlertCircle size={20}/>:notice.kind==='ok'?<Check size={20}/>:<Info size={20}/>}<span>{notice.text}</span><button aria-label="關閉通知" onClick={()=>setNotice(null)}><X size={18}/></button></div>}
  {dataOpen&&<DataManager store={store} onClose={()=>setDataOpen(false)} onNotice={flash} onDrafts={()=>{setDataOpen(false);openRecoveries()}}/>}
  {recoveryOpen&&<div className="modal-backdrop"><section className="modal data-modal" role="dialog" aria-modal="true" aria-labelledby="recovery-title"><div className="section-row"><h2 id="recovery-title">未完成的路線草稿</h2><button className="icon-button" disabled={busy} aria-label="關閉草稿清單" onClick={()=>setRecoveryOpen(false)}><X/></button></div><p>草稿只儲存在目前瀏覽器，尚未成為正式招商路線。</p>{recoveries.length===0?<p className="muted">沒有待恢復的草稿。</p>:recoveries.map(record=><div className="recovery-row" key={record.id}><strong>{record.route.name||school(record.route.schoolId).name+' 未命名路線'}</strong><small>{record.route.points.length} 點 · {new Date(record.savedAt).toLocaleString('zh-TW')}</small><div className="data-actions"><button className="primary" disabled={busy||!draftReady} onClick={()=>restoreDraft(record)}>恢復草稿</button><button className="secondary danger-text" disabled={busy} onClick={()=>discardDraft(record)}>捨棄</button></div></div>)}<button className="secondary full" disabled={busy} onClick={()=>setRecoveryOpen(false)}>稍後處理</button></section></div>}
  {confirm&&<div className="modal-backdrop"><section className="modal" role="dialog" aria-modal="true"><h2>{confirm.title}</h2><p>{confirm.message}</p><div className="modal-actions"><button className="secondary" onClick={()=>setConfirm(null)}>返回</button><button className={'primary '+(confirm.danger?'destructive':'')} onClick={()=>{const action=confirm.action;setConfirm(null);void action()}}>確認</button></div></section></div>}
  {infoOpen&&<div className="modal-backdrop"><section className="modal" role="dialog" aria-modal="true"><div className="section-row"><h2>使用說明</h2><button className="icon-button" aria-label="關閉說明" onClick={()=>setInfoOpen(false)}><X/></button></div><ol className="help-list"><li>點擊新增路線，設定學校、名稱及日期。</li><li>點擊地圖新增途經點，拖曳可調整。手動繪製請沿街道逐點記錄；虛線不代表道路自動貼合。</li><li>點擊刪除路段，再選擇同一條路線的兩個途經點，確認後保留兩側道路。</li><li>儲存前可撤銷或取消。請不要輸入聯絡資料或其他個人資訊。</li></ol><div className="instruction-panel"><Info size={20}/><p>{firebaseEmulatorMode?storageNote:cloudConfigured?'目前設定雲端共享模式。':'目前為開發預覽。Firebase 與步行 API 尚待設定。'+storageNote}</p></div><button className="secondary full" disabled={!!draft||busy||!draftReady} onClick={()=>{setInfoOpen(false);openRecoveries()}}>查看未完成草稿</button><button className="primary full" onClick={()=>setInfoOpen(false)}>了解</button><p className="small muted"><a href="https://www.openstreetmap.org/fixthemap" target="_blank" rel="noreferrer">回報地圖資料問題</a></p></section></div>}
 </div>
}
