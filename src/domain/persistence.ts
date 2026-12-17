import {copy,validate,validTimestamp,type Route} from './routes.ts'
import {validateFunds,type Fundraising} from './fundraising.ts'

export interface DataSet {routes:Route[];funds:Fundraising[]}
export interface Backup extends DataSet {schemaVersion:2;exportedAt:string}
export class ConflictError extends Error {
 constructor(message='資料已被其他使用者修改，請重新載入最新版；目前輸入仍保留。'){super(message);this.name='ConflictError'}
}
export const isConflict=(e:unknown)=>e instanceof Error&&e.name==='ConflictError'
function checkVersion(current:{version:number}|undefined,expected:number){
 if(!Number.isSafeInteger(expected)||expected<0||(current?.version??0)!==expected||(!current&&expected!==0))throw new ConflictError()
}
export function nextRoute(current:Route|undefined,incoming:Route,expected:number,operation:'save'|'delete'|'restore'='save'):Route{
 checkVersion(current,expected)
 if(incoming.version!==expected)throw new ConflictError()
 if(operation==='save'&&(current?.status==='deleted'||incoming.status!=='active'))throw new ConflictError('此路線已刪除，請先復原或另存新路線。')
 if(operation==='delete'&&current?.status!=='active'||operation==='restore'&&current?.status!=='deleted')throw new ConflictError('路線狀態已變更，請重新載入。')
 const base=operation==='save'?incoming:current!
 const next:Route={...copy(base),status:operation==='delete'?'deleted':'active',version:expected+1,createdAt:current?.createdAt??base.createdAt,updatedAt:new Date().toISOString()}
 validate(next);return next
}
export function nextFund(current:Fundraising|undefined,incoming:Fundraising,expected:number):Fundraising{
 checkVersion(current,expected)
 if(incoming.version!==expected)throw new ConflictError()
 const next={...incoming,version:expected+1,updatedAt:new Date().toISOString()}
 validateFunds(next);return next
}
export function validateData(data:DataSet){
 if(!data||!Array.isArray(data.routes)||!Array.isArray(data.funds))throw Error('備份缺少路線或統計陣列。')
 data.routes.forEach(r=>{validate(r);if(r.version<1)throw Error('正式路線版本必須大於零。')});data.funds.forEach(validateFunds)
 if(new Set(data.routes.map(r=>r.id)).size!==data.routes.length||new Set(data.funds.map(r=>r.schoolId)).size!==data.funds.length)throw Error('備份包含重複資料 ID。')
}
export function makeBackup(data:DataSet):Backup{validateData(data);return {schemaVersion:2,exportedAt:new Date().toISOString(),...copy(data)}}
export function parseBackup(raw:string):DataSet{
 if(new TextEncoder().encode(raw).length>10_000_000)throw Error('備份超過 10 MB，請拆分匯入。')
 const parsed=JSON.parse(raw)
 if(!parsed||![1,2].includes(parsed.schemaVersion)||!validTimestamp(parsed.exportedAt))throw Error('不支援的備份版本或匯出時間。')
 const data={routes:parsed.routes,funds:parsed.schemaVersion===1?[]:parsed.funds};validateData(data);return copy(data)
}
// Canonical content comparison ignores persistence counters/timestamp; never overwrite an existing ID.
function canonical(x:unknown):string{
 if(x===null||typeof x!=='object')return JSON.stringify(x)
 if(Array.isArray(x))return '['+x.map(canonical).join(',')+']'
 return '{'+Object.entries(x).sort(([a],[b])=>a.localeCompare(b)).map(([k,v])=>JSON.stringify(k)+':'+canonical(v)).join(',')+'}'
}
function same<T extends {version:number;updatedAt:string}>(a:T,b:T){const {version:_a,updatedAt:_b,...left}=a;const {version:_c,updatedAt:_d,...right}=b;return canonical(left)===canonical(right)}
export function planMerge(current:DataSet,incoming:DataSet){
 validateData(current);validateData(incoming)
 const add:DataSet={routes:[],funds:[]},conflicts:string[]=[],duplicates:string[]=[]
 for(const r of incoming.routes){const existing=current.routes.find(x=>x.id===r.id);if(!existing)add.routes.push(r);else (same(existing,r)?duplicates:conflicts).push(r.name+'（'+r.id+'）')}
 for(const r of incoming.funds){const existing=current.funds.find(x=>x.schoolId===r.schoolId);if(!existing)add.funds.push(r);else (same(existing,r)?duplicates:conflicts).push('招商金額 '+r.schoolId)}
 return {add,conflicts,duplicates}
}
export function mergedData(current:DataSet,incoming:DataSet){
 const plan=planMerge(current,incoming),now=new Date().toISOString()
 const data={routes:[...current.routes,...plan.add.routes.map(r=>({...copy(r),version:1,updatedAt:now}))],funds:[...current.funds,...plan.add.funds.map(r=>({...r,version:1,updatedAt:now}))]}
 validateData(data);return {data,plan}
}
export type MergePlan=ReturnType<typeof planMerge>
