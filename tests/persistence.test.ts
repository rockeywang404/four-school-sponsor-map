import {test} from 'node:test'
import assert from 'node:assert/strict'
import {freshRoute,manualSegment,copy,validate,deleteRange,gapSegment,type Route} from '../src/domain/routes.ts'
import {defaultFunds,metrics} from '../src/domain/fundraising.ts'
import {nextRoute,nextFund,makeBackup,parseBackup,mergedData,planMerge,type DataSet,ConflictError} from '../src/domain/persistence.ts'
import {createLocalStore} from '../src/services/localStore.ts'
import {acceptResult,SingleFlight} from '../src/domain/operation.ts'
function route():Route{const r=freshRoute();r.name='測試路線';r.points=Array.from({length:5},(_,i)=>({id:'p'+i,lat:24.15+i*.001,lng:120.67+i*.001}));r.segments=r.points.slice(1).map((p,i)=>manualSegment(r.points[i],p));return r}
function harness(initial:DataSet={routes:[],funds:[]}){
 let data=copy(initial),fail=false,writes=0
 const listeners=new Set<()=>void>()
 const store=createLocalStore({read:async()=>copy(data),write:async(next)=>{if(fail)throw Error('write failed');data=copy(next);writes++;listeners.forEach(f=>f())},listen:f=>{listeners.add(f);return()=>{listeners.delete(f)}}})
 return {store,data:()=>copy(data),fail:()=>{fail=true},writes:()=>writes}
}
test('strict calendar dates, status and version rejected',()=>{
 const r=route();for(const p of [{date:'2027-02-30'},{version:-1},{status:'oops'},{createdAt:'invalid'},{id:'bad/id'}])assert.throws(()=>validate({...r,...p} as Route))
})
test('negative/nonfinite distance, unknown mode, repeated segment ID rejected',()=>{
 const r=route()
 for(const v of [-1,Infinity,NaN]){const c=copy(r);c.segments[0].distanceMeters=v;assert.throws(()=>validate(c))}
 const c=copy(r);c.segments[1].id=c.segments[0].id;assert.throws(()=>validate(c));const d=copy(r);(d.segments[0] as any).mode='car';assert.throws(()=>validate(d))
})
test('gap cannot contain distance or geometry; manual geometry must match waypoint',()=>{
 const r=deleteRange(route(),1,3);validate(r)
 const c=copy(r);c.segments[1].geometry=[r.points[1],r.points[2]];assert.throws(()=>validate(c))
 const d=route();d.segments[0].geometry.reverse();assert.throws(()=>validate(d))
})
test('walking geometry validation does not allow far-away endpoints',()=>{
 const r=route();r.segments[0].mode='walking';r.segments[0].geometry=[{lat:25,lng:121},{lat:25.1,lng:121.1}];assert.throws(()=>validate(r))
})
test('draft allows incomplete date and no route points, formal route cannot',()=>{const r=freshRoute();r.date='';validate(r,true);assert.throws(()=>validate(r))})
test('route update preserves creation time and increments version',async()=>{
 const {store}=harness(),r=await store.save(route(),0),second=await store.save({...r,name:'更新'},r.version)
 assert.equal(second.version,2);assert.equal(second.createdAt,r.createdAt);assert.equal(second.name,'更新')
})
test('two concurrent creates with same id: only one succeeds',async()=>{
 const {store,writes}=harness(),r=route(),out=await Promise.allSettled([store.save(r,0),store.save(r,0)])
 assert.equal(out.filter(x=>x.status==='fulfilled').length,1);assert.equal(writes(),1)
})
test('two simultaneous editors reject one stale revision',async()=>{
 const {store,data}=harness(),r=await store.save(route(),0)
 const results=await Promise.allSettled([store.save({...r,name:'A'},1),store.save({...r,name:'B'},1)])
 assert.equal(results[0].status,'fulfilled');assert.equal(results[1].status,'rejected');assert.equal(data().routes[0].name,'A')
})
test('stale delete and stale edit cannot change newer route',async()=>{
 const {store,data}=harness(),r=await store.save(route(),0),next=await store.save({...r,name:'new'},1)
 await assert.rejects(store.remove(r),ConflictError);assert.equal(data().routes[0].status,'active')
 await store.remove(next);await assert.rejects(store.save({...next,name:'old'},next.version),ConflictError)
 assert.equal(data().routes[0].status,'deleted')
})
test('deleted route cannot be edited even with latest revision, restore preserves geometry',async()=>{
 const {store,data}=harness(),r=await store.save(route(),0);await store.remove(r)
 const deleted=data().routes[0];await assert.rejects(store.save({...deleted,status:'active'},deleted.version),ConflictError)
 const restored=await store.restore(deleted);assert.equal(restored.version,3);assert.equal(restored.status,'active');assert.deepEqual(restored.segments,r.segments)
 await assert.rejects(store.restore(deleted),ConflictError)
})
test('failed writes reject, keep old data, and preserve caller draft',async()=>{
 const h=harness(),r=await h.store.save(route(),0),draft={...r,name:'draft'};h.fail()
 await assert.rejects(h.store.save(draft,1),/write failed/);assert.equal(h.data().routes[0].name,r.name);assert.equal(draft.name,'draft')
})
test('fund amount concurrency rejects stale second save',async()=>{
 const h=harness(),f=defaultFunds()[0],a=await h.store.saveFund({...f,raised:9000},0);await assert.rejects(h.store.saveFund({...f,raised:10000},0),ConflictError)
 assert.equal(h.data().funds[0].raised,9000);assert.equal(a.version,1)
})
test('zero target metrics are finite; negative/decimal/nonfinite amounts rejected',()=>{
 assert.deepEqual(metrics(0,500),{target:0,raised:500,remaining:0,rate:0,surplus:500})
 for(const raised of [-1,1.3,Infinity,NaN])assert.throws(()=>nextFund(undefined,{...defaultFunds()[0],raised},0))
})
test('backup v2 round-trip includes soft-deleted routes and funds',()=>{
 const r=nextRoute(undefined,route(),0),deleted=nextRoute(r,r,1,'delete'),data={routes:[deleted],funds:defaultFunds()}
 assert.deepEqual(parseBackup(JSON.stringify(makeBackup(data))),data)
})
test('legacy v1 route-only backup migration',()=>{
 const r=nextRoute(undefined,route(),0),data=parseBackup(JSON.stringify({schemaVersion:1,exportedAt:new Date().toISOString(),routes:[r]}))
 assert.deepEqual(data,{routes:[r],funds:[]})
})
test('invalid JSON, unsupported versions, duplicate IDs and malformed route rejected',()=>{
 const r=nextRoute(undefined,route(),0),b=makeBackup({routes:[r],funds:[]});assert.throws(()=>parseBackup('{'))
 for(const body of [{...b,schemaVersion:99},{...b,routes:[r,r]},{...b,routes:[{...r,points:[]}]},{...b,funds:[{...defaultFunds()[0],raised:-1}]}])assert.throws(()=>parseBackup(JSON.stringify(body)))
})
test('merge adds only new IDs and skips same/conflicting records without mutation',()=>{
 const r=nextRoute(undefined,route(),0),r2=nextRoute(undefined,route(),0),f=nextFund(undefined,defaultFunds()[0],0),current={routes:[r],funds:[f]}
 const incoming={routes:[{...r,name:'conflict'},r2],funds:[{...f,version:5}]},before=copy(current)
 const {data,plan}=mergedData(current,incoming);assert.equal(plan.conflicts.length,1);assert.equal(plan.duplicates.length,1);assert.equal(data.routes.length,2);assert.equal(data.routes[0].name,r.name);assert.deepEqual(current,before)
})
test('merge rechecks data after preview to skip a racing route',async()=>{
 const h=harness(),r=nextRoute(undefined,route(),0),backup={routes:[r],funds:[]};assert.equal(planMerge(await h.store.snapshot(),backup).add.routes.length,1)
 await h.store.save({...r,version:0,name:'another edit'},0)
 const plan=await h.store.merge(backup);assert.equal(plan.conflicts.length,1);assert.equal(h.data().routes[0].name,'another edit')
})
test('invalid import and failed atomic write preserve original dataset',async()=>{
 const h=harness(),r=await h.store.save(route(),0),before=h.data();await assert.rejects(h.store.merge({routes:[{...r,date:'x'}],funds:[]}));assert.deepEqual(h.data(),before)
 h.fail();await assert.rejects(h.store.merge({routes:[nextRoute(undefined,route(),0)],funds:[]}));assert.deepEqual(h.data(),before)
})
test('single-flight blocks immediate repeat click and unlocks after failure',()=>{
 const g=new SingleFlight();assert.equal(g.enter(),true);assert.equal(g.enter(),false);g.leave();assert.equal(g.enter(),true);g.leave();assert.equal(g.busy,false)
})
test('late routing response rejected after draft changed or closed',async()=>{
 const r=route(),newer={...r,name:'newer'},result={...r,name:'late'}
 await Promise.resolve();assert.equal(acceptResult(newer,r,result),null);assert.equal(acceptResult(null,r,result),null);assert.equal(acceptResult(r,r,result),result)
})
test('undo snapshots preserve full geometry after range deletion and clear',()=>{
 const r=route(),history=[copy(r)],deleted=deleteRange(r,1,3);history.push(copy(deleted));const cleared={...deleted,points:[],segments:[]}
 assert.equal(cleared.segments.length,0);assert.deepEqual(history.pop(),deleted);assert.deepEqual(history.pop(),r)
})
