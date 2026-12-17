import {initializeApp} from 'firebase/app'
import {getAuth,signInAnonymously} from 'firebase/auth'
import {initializeAppCheck,ReCaptchaEnterpriseProvider} from 'firebase/app-check'
import {collection,doc,getFirestore,onSnapshot,runTransaction,query,where,getDocsFromServer} from 'firebase/firestore'
import {copy,validate,type Route} from '../domain/routes'
import {normalizeFunds,validateFunds,type Fundraising} from '../domain/fundraising'
import {nextRoute,nextFund,validateData,planMerge,type DataSet} from '../domain/persistence'
import {createLocalStore,active,type Store} from './localStore'
export {localPersistence} from './browserStorage'
export type {Store} from './localStore'
const CONFIG={apiKey:import.meta.env.VITE_FIREBASE_API_KEY,authDomain:import.meta.env.VITE_FIREBASE_AUTH_DOMAIN,projectId:import.meta.env.VITE_FIREBASE_PROJECT_ID,appId:import.meta.env.VITE_FIREBASE_APP_ID}
export const cloudConfigured=Object.values(CONFIG).every(Boolean)
const localStore=createLocalStore()
let cloudStore:Store|undefined
function getCloudStore():Store{
 if(cloudStore)return cloudStore
 const app=initializeApp(CONFIG),siteKey=import.meta.env.VITE_FIREBASE_APP_CHECK_SITE_KEY
 if(siteKey)initializeAppCheck(app,{provider:new ReCaptchaEnterpriseProvider(siteKey),isTokenAutoRefreshEnabled:true})
 const auth=getAuth(app),db=getFirestore(app)
 let signingIn:Promise<unknown>|null=null
 const ensureAuth=async()=>{if(auth.currentUser)return;signingIn??=signInAnonymously(auth).finally(()=>{signingIn=null});await signingIn}
 async function mutateRoute(route:Route,expected:number,operation:'save'|'delete'|'restore'){
  if(operation==='save')validate(route)
  await ensureAuth();const ref=doc(db,'routes',route.id)
  return runTransaction(db,async tx=>{
   const res=await tx.get(ref),current=res.exists()?res.data() as Route:undefined
   const next=nextRoute(current,route,expected,operation)
   if(current)tx.set(doc(db,'routes',route.id,'versions',String(current.version)),current)
   tx.set(ref,next);return next
  })
 }
 cloudStore={
  subscribe(onData,onError){return onSnapshot(query(collection(db,'routes'),where('status','==','active')),snapshot=>{try{const routes=snapshot.docs.map(d=>d.data() as Route);validateData({routes,funds:[]});onData(active(routes))}catch(e){onError(e as Error)}},e=>onError(Error('雲端讀取失敗：'+e.message)))},
  save(route,expected){return mutateRoute(route,expected,'save')},
  async remove(route){await mutateRoute(route,route.version,'delete')},
  restore(route){return mutateRoute(route,route.version,'restore')},
  subscribeFunds(onData,onError){return onSnapshot(collection(db,'fundraising'),snapshot=>{try{const rows=snapshot.docs.map(d=>d.data() as Fundraising);validateData({routes:[],funds:rows});onData(normalizeFunds(rows))}catch(e){onError(e as Error)}},e=>onError(Error('招商統計讀取失敗：'+e.message)))},
  async saveFund(row,expected){
   validateFunds(row);await ensureAuth();const ref=doc(db,'fundraising',row.schoolId)
   return runTransaction(db,async tx=>{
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
 };return cloudStore
}
export const getStore=()=>cloudConfigured?getCloudStore():localStore
