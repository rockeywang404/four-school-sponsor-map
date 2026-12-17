// Local preview only. Existing localStorage data migrates on first write.
export type Persistence='indexeddb'|'local'|'session'|'memory'
type Backend={kind:Persistence;get:(key:string)=>Promise<unknown>;put:(key:string,value:unknown)=>Promise<void>}
const IMPORTANT=['four-schools-v3','four-schools-v1','four-schools-funds-v1','four-schools-drafts-v1']
const cache=new Map<string,unknown>()
const memory:Backend={kind:'memory',get:async k=>cache.get(k),put:async(k,v)=>{cache.set(k,v)}}
let backend:Promise<Backend>|undefined
let state:Persistence='memory'
const signal=()=>window.dispatchEvent(new Event('sponsor-storage-status'))
export const localPersistence=()=>state
function webStorage(kind:'local'|'session'):Backend|null{
 try{const s=kind==='local'?window.localStorage:window.sessionStorage
  const k='sponsor-map-probe'
  try{s.setItem(k,'1');s.removeItem(k)}catch(e){
   // A full storage quota must not masquerade as an empty data store.
   if(!['four-schools-v3','four-schools-v1','four-schools-funds-v1','four-schools-drafts-v1'].some(key=>s.getItem(key)!==null))throw e
  }
  return {kind,get:async k=>{const raw=s.getItem(k);return raw===null?undefined:JSON.parse(raw)},put:async(k,v)=>{s.setItem(k,JSON.stringify(v))}}
 }catch{return null}
}
function openIdb():Promise<Backend>{
 return new Promise((resolve,reject)=>{
  const req=indexedDB.open('four-schools-preview',1)
  const timeout=setTimeout(()=>reject(Error('IndexedDB unavailable')),1800)
  req.onupgradeneeded=()=>{if(!req.result.objectStoreNames.contains('data'))req.result.createObjectStore('data')}
  req.onerror=()=>{clearTimeout(timeout);reject(req.error)}
  req.onblocked=()=>{clearTimeout(timeout);reject(Error('IndexedDB blocked'))}
  req.onsuccess=()=>{clearTimeout(timeout);const db=req.result
   resolve({kind:'indexeddb',get:k=>new Promise((res,rej)=>{const tx=db.transaction('data'),r=tx.objectStore('data').get(k);const timer=setTimeout(()=>{try{tx.abort()}catch{};rej(Error('IndexedDB read timeout'))},1500);r.onsuccess=()=>{clearTimeout(timer);res(r.result)};r.onerror=()=>{clearTimeout(timer);rej(r.error)}}),
    put:(k,v)=>new Promise((res,rej)=>{const tx=db.transaction('data','readwrite');const timer=setTimeout(()=>{try{tx.abort()}catch{};rej(Error('IndexedDB write timeout'))},1500);tx.oncomplete=()=>{clearTimeout(timer);res()};tx.onerror=()=>{clearTimeout(timer);rej(tx.error)};tx.onabort=()=>{clearTimeout(timer);rej(tx.error)};tx.objectStore('data').put(v,k)})})
  }
 })
}
async function choose():Promise<Backend>{
 const local=webStorage('local'),session=webStorage('session')
 let b:Backend|null=local
 // Older preview versions sometimes selected IndexedDB after a failed local
 // storage write. Prefer the existing v3 dataset, then existing v1 dataset.
 // Do not probe/create IndexedDB when it is known absent and localStorage works.
 let idb:Backend|null=null
 if(!local||typeof indexedDB!=='undefined'){
  try{
   const known=typeof indexedDB.databases==='function'?await Promise.race([indexedDB.databases(),new Promise<null>(resolve=>setTimeout(()=>resolve(null),600))]):null
   if(!local||known?.some(d=>d.name==='four-schools-preview')){
    idb=await openIdb()
    if(!local)await idb.put('probe',true)
   }
  }catch{idb=null}
 }
 async function has(store:Backend|null,key:string){if(!store)return false;try{return (await store.get(key))!==undefined}catch{return true}}
 if(await has(local,IMPORTANT[0]))b=local
 else if(await has(idb,IMPORTANT[0]))b=idb
 else if(await has(session,IMPORTANT[0]))b=session
 else if(await has(local,IMPORTANT[1])||await has(local,IMPORTANT[2]))b=local
 else if(await has(idb,IMPORTANT[1])||await has(idb,IMPORTANT[2]))b=idb
 else if(await has(session,IMPORTANT[1])||await has(session,IMPORTANT[2]))b=session
 else if(await has(local,IMPORTANT[3]))b=local
 else if(await has(idb,IMPORTANT[3]))b=idb
 else if(await has(session,IMPORTANT[3]))b=session
 else b=local??idb??session??memory
 state=b!.kind;signal();return b!
}
function getBackend(){return backend??=choose()}
export async function readLocal<T>(key:string,fallback:T):Promise<T>{
 const b=await getBackend()
 try{let value=await b.get(key)
  if(value===undefined&&b.kind==='indexeddb'){const legacy=webStorage('local');if(legacy)value=await legacy.get(key)}
  if(value!==undefined)return value as T
  return fallback
 }catch{throw Error('無法讀取瀏覽器資料，為避免覆蓋舊資料已停止操作。')}
}
export async function writeLocal<T>(key:string,value:T):Promise<void>{
 const b=await getBackend()
 try{await b.put(key,value)}
 catch{throw Error('瀏覽器儲存失敗（可能空間不足或權限變更），原資料未覆蓋，請保留草稿並備份。')}
 window.dispatchEvent(new Event('sponsor-data-change'))
}
export function subscribeLocal(read:()=>void){window.addEventListener('storage',read);window.addEventListener('sponsor-data-change',read);return()=>{window.removeEventListener('storage',read);window.removeEventListener('sponsor-data-change',read)}}
