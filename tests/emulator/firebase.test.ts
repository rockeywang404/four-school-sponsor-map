import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {after,afterEach,before,beforeEach,test} from 'node:test'
import {assertFails,assertSucceeds,initializeTestEnvironment,type RulesTestEnvironment} from '@firebase/rules-unit-testing'
import {deleteApp} from 'firebase/app'
import {signInAnonymously} from 'firebase/auth'
import {collection,doc,deleteDoc,disableNetwork,enableNetwork,getDocFromServer,getDocsFromServer,query,setDoc,where,writeBatch} from 'firebase/firestore'
import firebaseConfig from '../../firebase.json' with {type:'json'}
import {defaultFunds} from '../../src/domain/fundraising.ts'
import {isConflict} from '../../src/domain/persistence.ts'
import {freshRoute,manualSegment,uid,type Route} from '../../src/domain/routes.ts'
import {createEmulatorClients} from '../../src/services/firebaseEmulator.ts'
import {emulatorProjectId} from '../../src/services/emulatorProject.ts'
import {createFirebaseStore} from '../../src/services/firebaseStore.ts'

const {firestore,auth}=firebaseConfig.emulators
assert.equal(process.env.FIRESTORE_EMULATOR_HOST,`${firestore.host}:${firestore.port}`)
assert.equal(process.env.FIREBASE_AUTH_EMULATOR_HOST,`${auth.host}:${auth.port}`)
assert.equal(process.env.GCLOUD_PROJECT,emulatorProjectId)

let env:RulesTestEnvironment
let alice:ReturnType<typeof createEmulatorClients>
let bob:ReturnType<typeof createEmulatorClients>

before(async()=>{
 env=await initializeTestEnvironment({
  projectId:emulatorProjectId,
  firestore:{...firestore,rules:readFileSync(new URL('../../firestore.rules',import.meta.url),'utf8')}
 })
})
beforeEach(async()=>{
 await env.clearFirestore()
 alice=createEmulatorClients('alice')
 bob=createEmulatorClients('bob')
})
afterEach(async()=>{
 await Promise.all([alice&&deleteApp(alice.app),bob&&deleteApp(bob.app)])
})
after(()=>env?.cleanup())

function route():Route{
 const points=[{id:uid(),lat:24.15,lng:120.68},{id:uid(),lat:24.151,lng:120.681}]
 return {...freshRoute(),name:'測試路線',points,segments:[manualSegment(points[0],points[1])],version:1}
}
const fund=()=>({...defaultFunds()[0],version:1,updatedAt:new Date().toISOString()})
const signedDb=()=>env.authenticatedContext('rules-user',{firebase:{sign_in_provider:'anonymous'}}).firestore()
const publicDb=()=>env.unauthenticatedContext().firestore()

test('實際匿名客戶端可寫入，另一個匿名客戶端可讀取',async()=>{
 const first=createFirebaseStore(alice.auth,alice.db)
 const second=createFirebaseStore(bob.auth,bob.db)
 const draft=route()
 const saved=await first.save({...draft,version:0},0)
 assert.deepEqual(saved.points,draft.points)
 assert.equal(saved.version,1)
 assert.deepEqual((await second.snapshot()).routes,[saved])
 assert.equal(alice.auth.currentUser?.isAnonymous,true)
 assert.equal(bob.auth.currentUser?.isAnonymous,true)
 assert.notEqual(alice.auth.currentUser?.uid,bob.auth.currentUser?.uid)
})

test('只有匿名認證客戶端可讀寫路線與招商統計',async()=>{
 const db=signedDb(), visitor=publicDb(), item=route(), row=fund()
 const deleted={...route(),status:'deleted'}
 await assertSucceeds(setDoc(doc(db,'routes',item.id),item))
 await assertSucceeds(setDoc(doc(db,'routes',deleted.id),deleted))
 await assertSucceeds(setDoc(doc(db,'fundraising',row.schoolId),row))
 const live=await assertSucceeds(getDocsFromServer(query(collection(db,'routes'),where('status','==','active'))))
 assert.deepEqual(live.docs.map(d=>d.id),[item.id])
 await assertFails(getDocsFromServer(collection(visitor,'routes')))
 await assertFails(getDocFromServer(doc(visitor,'routes',deleted.id)))
 await assertFails(getDocFromServer(doc(visitor,'fundraising',row.schoolId)))
 await assertFails(getDocFromServer(doc(visitor,'routes',item.id)))
 await assertSucceeds(getDocFromServer(doc(db,'routes',deleted.id)))
 const differentProvider=env.authenticatedContext('password-user',{firebase:{sign_in_provider:'password'}}).firestore()
 await assertFails(getDocFromServer(doc(differentProvider,'routes',item.id)))
 await assertFails(setDoc(doc(differentProvider,'fundraising',row.schoolId),{...row,version:2}))
 const newRoute=route()
 await assertFails(setDoc(doc(visitor,'routes',newRoute.id),newRoute))
 await assertFails(setDoc(doc(visitor,'routes',item.id),{...item,version:2}))
 await assertFails(setDoc(doc(db,'unmanaged','test'),{value:true}))
 await assertFails(setDoc(doc(visitor,'fundraising',row.schoolId),{...row,version:2}))
})

test('路線新增、修改、軟刪除、復原皆維護版本和歷史',async()=>{
 const store=createFirebaseStore(alice.auth,alice.db)
 const draft=route()
 const added=await store.save({...draft,version:0},0)
 const edited=await store.save({...added,name:'修改後'},1)
 await store.remove(edited)
 const [deleted]=(await store.snapshot()).routes
 assert.equal(deleted.status,'deleted')
 assert.equal(deleted.version,3)
 const restored=await store.restore(deleted)
 assert.deepEqual(restored,{...edited,updatedAt:restored.updatedAt,version:4})
 await env.withSecurityRulesDisabled(async context=>{
  const versions=await getDocsFromServer(collection(context.firestore(),'routes',draft.id,'versions'))
  assert.deepEqual(versions.docs.map(snap=>[snap.id,snap.data()]),[['1',added],['2',edited],['3',deleted]])
 })
})

test('兩個匿名客戶端並行修改同一路線時只接受一個版本',async()=>{
 const first=createFirebaseStore(alice.auth,alice.db)
 const second=createFirebaseStore(bob.auth,bob.db)
 await Promise.all([first.snapshot(),second.snapshot()])
 const draft=route()
 const added=await first.save({...draft,version:0},0)
 const results=await Promise.allSettled([
  first.save({...added,name:'甲'},1),
  second.save({...added,name:'乙'},1)
 ])
 const winner=results.filter(result=>result.status==='fulfilled')
 const rejected=results.filter(result=>result.status==='rejected')
 assert.equal(winner.length,1)
 assert.equal(rejected.length,1)
 assert.ok(isConflict(rejected[0].reason),String(rejected[0].reason))
 assert.deepEqual((await second.snapshot()).routes,[winner[0].value])
})

test('訂閱的第二位客戶端收到路線新增、軟刪除與復原',async()=>{
 const writer=createFirebaseStore(alice.auth,alice.db)
 const reader=createFirebaseStore(bob.auth,bob.db)
 const draft=route()
 const states:number[][]=[]
 let onState:()=>void=()=>{}
 let unsubscribe:()=>void=()=>{}
 const waitForStates=new Promise<void>((resolve,reject)=>{
  unsubscribe=reader.subscribe(routes=>{
   const next=routes.map(r=>r.version)
   if(JSON.stringify(next)===JSON.stringify(states.at(-1)))return
   states.push(next)
   onState()
   if(next[0]===3)resolve()
  },reject)
 })
 let timer:ReturnType<typeof setTimeout>|undefined
 const timeout=new Promise<never>((_,reject)=>{
  timer=setTimeout(()=>reject(Error('未收到 Firestore 即時更新')),15000)
 })
 function nextState(count:number){
  return new Promise<void>(resolve=>{
   onState=()=>{if(states.length>=count)resolve()}
   onState()
  })
 }
 async function writeLifecycle(){
  await nextState(1)
  const saved=await writer.save({...draft,version:0},0)
  await nextState(2)
  await writer.remove(saved)
  await nextState(3)
  const [deleted]=(await writer.snapshot()).routes
  await writer.restore(deleted)
 }
 try {
  await Promise.race([Promise.all([writeLifecycle(),waitForStates]),timeout])
  assert.deepEqual(states,[[],[1],[],[3]])
 }finally{
  clearTimeout(timer)
  unsubscribe()
 }
})

test('招商金額可新增和更新，第二位客戶端的過期版本被拒絕',async()=>{
 const first=createFirebaseStore(alice.auth,alice.db)
 const second=createFirebaseStore(bob.auth,bob.db)
 const row=fund()
 const added=await first.saveFund({...row,version:0},0)
 const updated=await second.saveFund({...added,raised:9000},1)
 assert.equal(updated.version,2)
 await assert.rejects(first.saveFund({...added,raised:15000},1),isConflict)
 assert.deepEqual((await first.snapshot()).funds,[updated])
})

test('規則拒絕不合法的招商金額、版本、欄位和永久刪除',async()=>{
 const db=signedDb(), row=fund(), ref=doc(db,'fundraising',row.schoolId)
 for(const changes of [{target:0},{target:100000001},{raised:-1},{raised:1.5},{raised:100000001},
  {version:2},{schoolId:'second'},{extra:true},{updatedAt:'invalid'}]){
  await assertFails(setDoc(ref,{...row,...changes}))
 }
 await assertSucceeds(setDoc(ref,row))
 await assertFails(setDoc(ref,{...row,raised:1000}))
 await assertFails(setDoc(ref,{...row,raised:1000,version:3}))
 await assertFails(deleteDoc(ref))
 assert.deepEqual((await getDocFromServer(ref)).data(),row)
})

test('規則拒絕無效的路線頂層欄位與空白名稱',async()=>{
 const db=signedDb(), item=route(), ref=doc(db,'routes',item.id)
 for(const changes of [{id:uid()},{schoolId:'unknown'},{name:'  '},{points:[]},{segments:[]},
  {version:2},{status:'hidden'},{createdAt:'invalid'},{extra:true}]){
  await assertFails(setDoc(ref,{...item,...changes}))
 }
 assert.equal((await getDocFromServer(ref)).exists(),false)
})

test('規則要求路線更新和正確舊版本快照在同一筆交易',async()=>{
 const db=signedDb(), item=route(), ref=doc(db,'routes',item.id)
 const history=doc(ref,'versions','1')
 const edited={...item,name:'新版',version:2}
 await setDoc(ref,item)
 await assertFails(setDoc(ref,edited))
 await assertFails(setDoc(history,item))
 const incorrect=writeBatch(db)
 incorrect.set(ref,edited)
 incorrect.set(history,{...item,name:'其他內容'})
 await assertFails(incorrect.commit())
 assert.deepEqual((await getDocFromServer(ref)).data(),item)
 const correct=writeBatch(db)
 correct.set(ref,edited)
 correct.set(history,item)
 await assertSucceeds(correct.commit())
 await assertFails(getDocFromServer(history))
 await assertFails(setDoc(history,item))
 await assertFails(deleteDoc(history))
 await assertFails(deleteDoc(ref))
})

test('規則拒絕跨版本與刪除時改寫路線內容',async()=>{
 const db=signedDb(), item=route(), ref=doc(db,'routes',item.id)
 await setDoc(ref,item)
 for(const changes of [{status:'deleted',name:'其他內容'},{version:3},{createdAt:'2025-01-01T00:00:00.000Z'}]){
  const batch=writeBatch(db)
  batch.set(ref,{...item,version:2,...changes})
  batch.set(doc(ref,'versions','1'),item)
  await assertFails(batch.commit())
 }
 assert.deepEqual((await getDocFromServer(ref)).data(),item)
})

test('大於版控 1 的本機備份匯入後重設版本，且重複匯入不覆蓋',async()=>{
 const store=createFirebaseStore(alice.auth,alice.db)
 const deleted={...route(),status:'deleted' as const,version:5}
 const row={...fund(),version:4,raised:3000}
 const plan=await store.merge({routes:[deleted],funds:[row]})
 assert.equal(plan.add.routes.length,1)
 assert.equal(plan.add.funds.length,1)
 const before=await store.snapshot()
 assert.equal(before.routes[0].status,'deleted')
 assert.equal(before.routes[0].version,1)
 assert.equal(before.funds[0].version,1)
 const repeat=await store.merge({routes:[{...deleted,name:'另一版本'}],funds:[{...row,raised:6000}]})
 assert.deepEqual(repeat.add,{routes:[],funds:[]})
 assert.deepEqual(await store.snapshot(),before)
})

test('規則拒絕超長文字、不安全版本與無效首尾路段',async()=>{
 const db=signedDb(), item=route(), ref=doc(db,'routes',item.id)
 for(const changes of [
  {notes:'x'.repeat(501)},
  {date:'2026-13-01'},
  {updatedAt:'2026-01-01T24:00:00.000Z'},
  {points:[{...item.points[0],lat:91},item.points[1]]},
  {segments:[{...item.segments[0],to:uid()}]},
  {segments:[{...item.segments[0],distanceMeters:-1}]}
 ]){
  await assertFails(setDoc(ref,{...item,...changes}))
 }
 await env.withSecurityRulesDisabled(context=>setDoc(doc(context.firestore(),'routes',item.id),{...item,version:Number.MAX_SAFE_INTEGER}))
 const update=writeBatch(db)
 update.set(ref,{...item,version:Number.MAX_SAFE_INTEGER+1})
 update.set(doc(ref,'versions',String(Number.MAX_SAFE_INTEGER)),{...item,version:Number.MAX_SAFE_INTEGER})
 await assertFails(update.commit())
 assert.equal((await getDocFromServer(ref)).data()?.version,Number.MAX_SAFE_INTEGER)
})

test('SDK 斷線時拒絕要求伺服器備份，重連後可正常儲存',async()=>{
 const store=createFirebaseStore(alice.auth,alice.db)
 const item={...route(),version:0}
 const draft=structuredClone(item)
 await store.snapshot()
 await disableNetwork(alice.db)
 try{
  await assert.rejects(store.snapshot())
  assert.deepEqual(item,draft)
 }finally{
  await enableNetwork(alice.db)
 }
 assert.equal((await store.save(item,0)).version,1)
})
