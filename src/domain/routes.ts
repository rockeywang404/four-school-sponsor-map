import {SCHOOLS,type Point,type SchoolId} from './schools.ts'
export type Mode='manual'|'walking'
export interface Waypoint extends Point {id:string}
export interface Segment {
  id:string; from:string; to:string; mode:Mode|'gap'; geometry:Point[]; distanceMeters:number|null
}
export interface Route {
  id:string; schoolId:SchoolId; name:string; date:string; notes:string; points:Waypoint[];
  segments:Segment[]; version:number; status:'active'|'deleted'; createdAt:string; updatedAt:string
}
export function uid(){
  if(typeof globalThis.crypto?.randomUUID==='function')return globalThis.crypto.randomUUID()
  const bytes=new Uint8Array(16);if(typeof globalThis.crypto?.getRandomValues==='function')globalThis.crypto.getRandomValues(bytes);else for(let i=0;i<bytes.length;i++)bytes[i]=Math.floor(Math.random()*256)
  bytes[6]=(bytes[6]&15)|64;bytes[8]=(bytes[8]&63)|128
  const hex=Array.from(bytes,b=>b.toString(16).padStart(2,'0')).join('')
  return [hex.slice(0,8),hex.slice(8,12),hex.slice(12,16),hex.slice(16,20),hex.slice(20)].join('-')
}
export const copy=<T>(value:T):T=>JSON.parse(JSON.stringify(value))
export function today(){const now=new Date(); return new Date(now.getTime()-now.getTimezoneOffset()*60000).toISOString().slice(0,10)}
export function freshRoute(schoolId:SchoolId='first'):Route {
  const t=new Date().toISOString()
  return {id:uid(),schoolId,name:'',date:today(),notes:'',points:[],segments:[],version:0,status:'active',createdAt:t,updatedAt:t}
}
export function meters(a:Point,b:Point){const r=Math.PI/180;const q=Math.sin((b.lat-a.lat)*r/2)**2+Math.cos(a.lat*r)*Math.cos(b.lat*r)*Math.sin((b.lng-a.lng)*r/2)**2;return 6371000*2*Math.asin(Math.sqrt(Math.min(1,q)))}
export function lineDistance(points:Point[]){return points.slice(1).reduce((sum,p,i)=>sum+meters(points[i],p),0)}
export function manualSegment(a:Waypoint,b:Waypoint):Segment {
  const geometry=[{lat:a.lat,lng:a.lng},{lat:b.lat,lng:b.lng}]
  return {id:uid(),from:a.id,to:b.id,mode:'manual',geometry,distanceMeters:lineDistance(geometry)}
}
export const gapSegment=(a:Waypoint,b:Waypoint):Segment=>({id:uid(),from:a.id,to:b.id,mode:'gap',geometry:[],distanceMeters:null})
export function distance(route:Route){return route.segments.reduce((sum,s)=>sum+(s.distanceMeters??0),0)}
export function distanceLabel(route:Route){if(!route.segments.some(s=>s.mode!=='gap'))return '尚無路段'; const d=distance(route);if(route.segments.some(s=>s.mode!=='gap'&&s.distanceMeters===null))return '部分距離未知';return (route.segments.some(s=>s.mode==='manual')?'估算 ':'')+(d>=1000?(d/1000).toFixed(2)+' km':Math.round(d)+' m')}
export function deleteRange(route:Route,start:number,end:number):Route {
  const [a,b]=[Math.min(start,end),Math.max(start,end)]
  if(!Number.isInteger(a)||!Number.isInteger(b)||a<0||b>=route.points.length||a===b)throw Error('請選擇兩個不同的途經點。')
  let points=[...route.points.slice(0,a+1),...route.points.slice(b)]
  let segments=[...route.segments.slice(0,a),gapSegment(route.points[a],route.points[b]),...route.segments.slice(b)]
  // Trim detached endpoints; interior gaps deliberately remain disconnected.
  while(segments[0]?.mode==='gap'){segments=segments.slice(1);points=points.slice(1)}
  while(segments.at(-1)?.mode==='gap'){segments=segments.slice(0,-1);points=points.slice(0,-1)}
  if(!segments.some(s=>s.mode!=='gap')) throw Error('不可清除全部路段，請使用清除路線或刪除整條路線。')
  return {...route,points,segments}
}
export const validId=(id:unknown):id is string=>typeof id==='string'&&/^[A-Za-z0-9_-]{1,128}$/.test(id)&&!/^__.*__$/.test(id)
export const validPoint=(p:Point)=>!!p&&Number.isFinite(p.lat)&&Number.isFinite(p.lng)&&Math.abs(p.lat)<=90&&Math.abs(p.lng)<=180
export const validTimestamp=(s:unknown):s is string=>typeof s==='string'&&/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/.test(s)&&Number.isFinite(Date.parse(s))&&new Date(s).toISOString()===s
export function validDate(s:unknown):s is string{
 if(typeof s!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(s))return false
 const t=Date.parse(s+'T00:00:00.000Z');return Number.isFinite(t)&&new Date(t).toISOString().slice(0,10)===s
}
export function validateSegment(s:Segment,a:Waypoint,b:Waypoint){
 if(!s||!validId(s.id)||s.from!==a.id||s.to!==b.id)throw Error('路線區段順序或識別碼錯誤。')
 if(!Array.isArray(s.geometry))throw Error('道路幾何資料無效。')
 if(s.mode==='gap'){if(s.geometry.length||s.distanceMeters!==null)throw Error('已刪除的缺口不可包含道路或距離。');return}
 if(s.mode!=='manual'&&s.mode!=='walking')throw Error('路線模式無效。')
 if(s.geometry.length<2||s.geometry.some(p=>!validPoint(p)))throw Error('無效的道路幾何。')
 if(s.distanceMeters!==null&&(!Number.isFinite(s.distanceMeters)||s.distanceMeters<0))throw Error('路段距離無效。')
 if(s.mode==='manual'&&(s.geometry.length!==2||meters(s.geometry[0],a)>.1||meters(s.geometry[1],b)>.1||s.distanceMeters===null||Math.abs(s.distanceMeters-lineDistance(s.geometry))>.1))throw Error('手動路段必須符合途經點及估計距離。')
 // Walking services may snap endpoints to nearby pedestrian roads.
 if(s.mode==='walking'&&(meters(s.geometry[0],a)>250||meters(s.geometry.at(-1)!,b)>250))throw Error('步行道路端點偏離指定途經點過遠。')
}
export function validate(route:Route,allowDraft=false){
 if(!route||!validId(route.id)||!SCHOOLS.some(s=>s.id===route.schoolId))throw Error('路線或學校資料無效。')
 if(typeof route.name!=='string'||(!allowDraft&&!route.name.trim())||route.name.length>80)throw Error('請輸入 1–80 字的路線名稱。')
 if(!(allowDraft&&route.date==='')&&!validDate(route.date))throw Error('請設定有效日期。')
 if(typeof route.notes!=='string'||route.notes.length>500)throw Error('備註最多 500 字。')
 if(!Number.isSafeInteger(route.version)||route.version<0||!['active','deleted'].includes(route.status)||!validTimestamp(route.createdAt)||!validTimestamp(route.updatedAt))throw Error('路線版本、狀態或時間無效。')
 if(!Array.isArray(route.points)||route.points.length>100||(!allowDraft&&route.points.length<2))throw Error('路線需要 2–100 個途經點。')
 if(route.points.some(p=>!validPoint(p)||!validId(p.id))||new Set(route.points.map(p=>p.id)).size!==route.points.length)throw Error('途經點資料無效或重複。')
 if(!Array.isArray(route.segments)||route.segments.length!==Math.max(0,route.points.length-1)||(!allowDraft&&!route.segments.some(s=>s?.mode!=='gap')))throw Error('路線至少需要一段有效路段。')
 route.segments.forEach((s,i)=>validateSegment(s,route.points[i],route.points[i+1]))
 if(new Set(route.segments.map(s=>s.id)).size!==route.segments.length)throw Error('路段識別碼重複。')
 if(new TextEncoder().encode(JSON.stringify(route)).length>700000)throw Error('路線資料太長，請拆分儲存。')
}

// Rebuild only new edges, keep existing geometry and deleted gaps. A gap divides
// the record into independent connected groups and cannot be crossed by reorder.
export async function reorderPoints(route:Route,from:number,to:number,connect:(a:Waypoint,b:Waypoint)=>Promise<Segment>):Promise<Route>{
 if(!Number.isInteger(from)||!Number.isInteger(to)||from<0||to<0||from>=route.points.length||to>=route.points.length)throw Error('無效的途經點順序。')
 if(from===to)return route
 if(route.segments.slice(Math.min(from,to),Math.max(from,to)).some(s=>s.mode==='gap'))throw Error('不能跨越已刪除的路段調整順序，請在同一連續區間內排序。')
 const points=[...route.points];const [moved]=points.splice(from,1);points.splice(to,0,moved)
 const segments:Segment[]=[]
 for(let i=0;i<points.length-1;i++){
  const a=points[i],b=points[i+1],old=route.segments[i]
  if(old.mode==='gap'){segments.push(gapSegment(a,b));continue}
  const exact=route.segments.find(s=>s.mode!=='gap'&&s.from===a.id&&s.to===b.id)
  const reversed=route.segments.find(s=>s.mode==='manual'&&s.from===b.id&&s.to===a.id)
  segments.push(exact??(reversed?{...reversed,from:a.id,to:b.id,geometry:[...reversed.geometry].reverse()}:await connect(a,b)))
 }
 return {...route,points,segments}
}
