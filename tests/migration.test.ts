import {test} from 'node:test'
import assert from 'node:assert/strict'
import {freshRoute,manualSegment,uid,type Route} from '../src/domain/routes.ts'
import {defaultFunds} from '../src/domain/fundraising.ts'
import {nextRoute,nextFund} from '../src/domain/persistence.ts'
import {createLocalStore,DATA_KEY} from '../src/services/localStore.ts'
import {listDrafts,putDraft,forgetDraft,takeDraft} from '../src/services/drafts.ts'
import {readLocal,writeLocal} from '../src/services/browserStorage.ts'
const data=new Map<string,string>()
const fake=new EventTarget()
Object.defineProperty(fake,'localStorage',{value:{getItem:(k:string)=>data.get(k)??null,setItem:(k:string,v:string)=>data.set(k,v),removeItem:(k:string)=>data.delete(k)}})
Object.defineProperty(globalThis,'window',{value:fake,configurable:true})
function route():Route{const r=freshRoute();r.name='舊版';r.points=[{id:'1',lat:24.14,lng:120.67},{id:'2',lat:24.15,lng:120.67}];r.segments=[manualSegment(...r.points as [typeof r.points[0],typeof r.points[0]])];return r}
test('v0.2 legacy local route/fund read and v0.3 first commit keep original keys',async()=>{
 const old=nextRoute(undefined,route(),0),fund=nextFund(undefined,{...defaultFunds()[0],raised:9000},0)
 await writeLocal('four-schools-v1',[old]);await writeLocal('four-schools-funds-v1',[fund])
 const store=createLocalStore(),snapshot=await store.snapshot();assert.deepEqual(snapshot,{routes:[old],funds:[fund]})
 const saved=await store.save({...old,name:'新版'},1);assert.equal(saved.version,2);assert.equal((await store.snapshot()).funds[0].raised,9000)
 assert.equal((await readLocal<any>(DATA_KEY,null)).routes[0].name,'新版');assert.equal((await readLocal<Route[]>('four-schools-v1',[]))[0].name,'舊版')
})
test('corrupted local read throws, does not silently return empty',async()=>{
 data.set('bad','{');await assert.rejects(readLocal('bad',[]),/無法讀取/)
})
test('multiple draft IDs independently restored, updated and discarded',async()=>{
 const d={id:uid(),route:freshRoute(),mode:'manual' as const,savedAt:new Date().toISOString()},d2={...d,id:uid(),route:route()}
 await Promise.all([putDraft(d),putDraft(d2)]);assert.equal((await listDrafts()).length,2)
 await putDraft({...d,route:{...d.route,name:'修改草稿'}});assert.equal((await listDrafts()).find(r=>r.id===d.id)?.route.name,'修改草稿')
 await forgetDraft(d.id);assert.equal((await listDrafts()).length,1);await forgetDraft(d2.id);assert.equal((await listDrafts()).length,0)
})

test('recovery moves draft to unique ID; previous tab cannot overwrite recovered slot',async()=>{
 const original={id:uid(),route:freshRoute(),mode:'manual' as const,savedAt:new Date().toISOString()}
 await putDraft(original);const restored=await takeDraft(original.id);assert.notEqual(restored.id,original.id)
 await putDraft({...original,route:{...original.route,name:'舊分頁'}});assert.equal((await listDrafts()).length,2)
 assert.equal((await listDrafts()).find(r=>r.id===restored.id)?.route.name,'')
 await forgetDraft(restored.id);await forgetDraft(original.id)
})
