import {copy,type Route} from '../domain/routes.ts'
import {normalizeFunds,type Fundraising} from '../domain/fundraising.ts'
import {nextRoute,nextFund,validateData,mergedData,type DataSet,type MergePlan} from '../domain/persistence.ts'
import {readLocal,writeLocal,subscribeLocal} from './browserStorage.ts'
export const DATA_KEY='four-schools-v3'
const KEY='four-schools-v1',FUNDS='four-schools-funds-v1'
export interface Store {
 subscribe(onData:(routes:Route[])=>void,onError:(error:Error)=>void):()=>void
 save(route:Route,expectedVersion:number):Promise<Route>
 remove(route:Route):Promise<void>
 restore(route:Route):Promise<Route>
 subscribeFunds(onData:(rows:Fundraising[])=>void,onError:(error:Error)=>void):()=>void
 saveFund(row:Fundraising,expectedVersion:number):Promise<Fundraising>
 snapshot():Promise<DataSet>
 merge(data:DataSet):Promise<MergePlan>
}
export function active(routes:Route[]){return routes.filter(r=>r.status==='active').sort((a,b)=>b.date.localeCompare(a.date)||b.updatedAt.localeCompare(a.updatedAt))}
let queue=Promise.resolve()
// Web Locks serialize same-origin tabs when supported; fallback protects only this JS context.
export function exclusive<T>(task:()=>Promise<T>):Promise<T>{
 const run=async():Promise<T>=>typeof navigator!=='undefined'&&navigator.locks?.request?await navigator.locks.request<Promise<T>>('four-school-sponsor-data',task):await task()
 const result=queue.then(run,run);queue=result.then(()=>undefined,()=>undefined);return result
}
export async function readData():Promise<DataSet>{
 const saved=await readLocal<DataSet|undefined>(DATA_KEY,undefined)
 if(saved!==undefined){validateData(saved);return copy(saved)}
 // Retain v0.2 keys untouched; only write new envelope after validated transaction.
 const old={routes:await readLocal<Route[]>(KEY,[]),funds:await readLocal<Fundraising[]>(FUNDS,[])}
 validateData(old);return copy(old)
}
export interface LocalIO {read:()=>Promise<DataSet>;write:(data:DataSet)=>Promise<void>;listen:(fn:()=>void)=>()=>void}
export function createLocalStore(io:LocalIO={read:readData,write:d=>writeLocal(DATA_KEY,d),listen:subscribeLocal}):Store{
 function subscribe<T>(select:(d:DataSet)=>T,onData:(v:T)=>void,onError:(e:Error)=>void){
  let ended=false,generation=0;const read=async()=>{const seq=++generation;try{const data=await io.read();if(!ended&&seq===generation)onData(select(data))}catch(e){if(!ended&&seq===generation)onError(e instanceof Error?e:Error('讀取失敗'))}}
  void read();const stop=io.listen(()=>void read());return()=>{ended=true;stop()}
 }
 async function mutateRoute(route:Route,expected:number,operation:'save'|'delete'|'restore'){
  return exclusive(async()=>{const data=await io.read(),next=nextRoute(data.routes.find(r=>r.id===route.id),route,expected,operation)
   await io.write({...data,routes:[...data.routes.filter(r=>r.id!==route.id),next]});return next})
 }
 return {
  subscribe(onData,onError){return subscribe(d=>active(d.routes),onData,onError)},
  save(route,expected){return mutateRoute(route,expected,'save')},
  async remove(route){await mutateRoute(route,route.version,'delete')},
  restore(route){return mutateRoute(route,route.version,'restore')},
  subscribeFunds(onData,onError){return subscribe(d=>normalizeFunds(d.funds),onData,onError)},
  saveFund(row,expected){return exclusive(async()=>{const data=await io.read(),next=nextFund(data.funds.find(r=>r.schoolId===row.schoolId),row,expected)
   await io.write({...data,funds:[...data.funds.filter(r=>r.schoolId!==row.schoolId),next]});return next})},
  snapshot(){return exclusive(async()=>copy(await io.read()))},
  merge(incoming){return exclusive(async()=>{const {data,plan}=mergedData(await io.read(),incoming);await io.write(data);return plan})}
 }
}
