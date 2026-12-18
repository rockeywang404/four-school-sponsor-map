import {FirebaseError} from 'firebase/app'
import {signInAnonymously,type Auth} from 'firebase/auth'
import {collection,doc,onSnapshot,runTransaction,query,where,getDocFromServer,getDocsFromServer,type DocumentReference,type Firestore,type Transaction} from 'firebase/firestore'
import {copy,validate,type Route} from '../domain/routes.ts'
import {normalizeFunds,validateFunds,type Fundraising} from '../domain/fundraising.ts'
import {ConflictError,nextRoute,nextFund,validateData,planMerge,type DataSet} from '../domain/persistence.ts'
import {active,type Store} from './localStore.ts'

export function createFirebaseStore(auth:Auth,db:Firestore):Store{
 let signingIn:Promise<unknown>|null=null
 async function ensureAuth(){
  signingIn??=auth.authStateReady().then(async()=>{
   if(!auth.currentUser)await signInAnonymously(auth)
  }).finally(()=>{signingIn=null})
  await signingIn
 }
 function subscribeAfterAuth(start:()=>()=>void,onError:(error:Error)=>void){
  let cancelled=false
  let stop:undefined|(()=>void)
  async function connect(){
   try{
    await ensureAuth()
    if(!cancelled)stop=start()
   }catch(error){
    if(cancelled)return
    onError(error instanceof Error?error:Error('匿名認證失敗。'))
    if(error instanceof FirebaseError&&error.code==='auth/network-request-failed'&&typeof window!=='undefined'){
     window.addEventListener('online',connect,{once:true})
    }
   }
  }
  void connect()
  return ()=>{
   cancelled=true
   stop?.()
   if(typeof window!=='undefined')window.removeEventListener('online',connect)
  }
 }
 async function updateVersioned<T>(ref:DocumentReference,expected:number,update:(tx:Transaction)=>Promise<T>){
  try {
   return await runTransaction(db,update)
  }catch(error){
   // Rules can reject a stale write before Firestore retries the transaction.
   if(error instanceof FirebaseError&&error.code==='permission-denied'){
    const latest=await getDocFromServer(ref).catch(()=>undefined)
    if(latest&&(latest.data()?.version??0)!==expected)throw new ConflictError()
   }
   throw error
  }
 }
 async function mutateRoute(route:Route,expected:number,operation:'save'|'delete'|'restore'){
  if(operation==='save')validate(route)
  await ensureAuth();const ref=doc(db,'routes',route.id)
  return updateVersioned(ref,expected,async tx=>{
   const res=await tx.get(ref),current=res.exists()?res.data() as Route:undefined
   const next=nextRoute(current,route,expected,operation)
   if(current)tx.set(doc(db,'routes',route.id,'versions',String(current.version)),current)
   tx.set(ref,next);return next
  })
 }
 return {
  subscribe(onData,onError){return subscribeAfterAuth(()=>onSnapshot(query(collection(db,'routes'),where('status','==','active')),snapshot=>{try{const routes=snapshot.docs.map(d=>d.data() as Route);validateData({routes,funds:[]});onData(active(routes))}catch(e){onError(e as Error)}},e=>onError(Error('雲端讀取失敗：'+e.message))),onError)},
  save(route,expected){return mutateRoute(route,expected,'save')},
  async remove(route){await mutateRoute(route,route.version,'delete')},
  restore(route){return mutateRoute(route,route.version,'restore')},
  subscribeFunds(onData,onError){return subscribeAfterAuth(()=>onSnapshot(collection(db,'fundraising'),snapshot=>{try{const rows=snapshot.docs.map(d=>d.data() as Fundraising);validateData({routes:[],funds:rows});onData(normalizeFunds(rows))}catch(e){onError(e as Error)}},e=>onError(Error('招商統計讀取失敗：'+e.message))),onError)},
  async saveFund(row,expected){
   validateFunds(row);await ensureAuth();const ref=doc(db,'fundraising',row.schoolId)
   return updateVersioned(ref,expected,async tx=>{
    const res=await tx.get(ref),next=nextFund(res.exists()?res.data() as Fundraising:undefined,row,expected)
    tx.set(ref,next);return next
   })
  },
  async snapshot(){
   await ensureAuth()
   const [r,f]=await Promise.all([getDocsFromServer(collection(db,'routes')),getDocsFromServer(collection(db,'fundraising'))])
   const data={routes:r.docs.map(d=>d.data() as Route),funds:f.docs.map(d=>d.data() as Fundraising)};validateData(data);return data
  },
  async merge(incoming){
   validateData(incoming)
   if(incoming.routes.length>50||new TextEncoder().encode(JSON.stringify(incoming)).length>4_000_000)throw Error('雲端單次匯入上限為 50 條路線、4 MB；請分批處理。')
   await ensureAuth()
   return runTransaction(db,async tx=>{
    const routeRefs=incoming.routes.map(r=>doc(db,'routes',r.id)),fundRefs=incoming.funds.map(r=>doc(db,'fundraising',r.schoolId))
    const [routes,funds]=await Promise.all([Promise.all(routeRefs.map(ref=>tx.get(ref))),Promise.all(fundRefs.map(ref=>tx.get(ref)))])
    const current:DataSet={routes:routes.filter(x=>x.exists()).map(x=>x.data() as Route),funds:funds.filter(x=>x.exists()).map(x=>x.data() as Fundraising)}
    const plan=planMerge(current,incoming),now=new Date().toISOString()
    for(const r of plan.add.routes)tx.set(doc(db,'routes',r.id),{...copy(r),version:1,updatedAt:now})
    for(const row of plan.add.funds)tx.set(doc(db,'fundraising',row.schoolId),{...row,version:1,updatedAt:now})
    return plan
   })
  }
 }
}
