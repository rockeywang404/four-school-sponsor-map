import assert from 'node:assert/strict'
import {test} from 'node:test'
import {copy,distanceLabel,freshRoute,manualSegment,reorderPoints,validate,type Route} from '../src/domain/routes.ts'
import {insertWaypoint,moveWaypoint,removeWaypoint,removedWalkingSegments} from '../src/domain/manualEditing.ts'
import {makeBackup,nextRoute,parseBackup} from '../src/domain/persistence.ts'

const points=Array.from({length:4},(_,i)=>({id:`point-${i}`,lat:24.15+i*.001,lng:120.68}))
const inserted={id:'inserted',lat:24.1515,lng:120.6805}
function legacyRoute():Route{
 const segments=points.slice(1).map((point,i)=>manualSegment(points[i],point))
 segments[1]={...segments[1],mode:'walking',distanceMeters:210,geometry:[
  {lat:points[1].lat,lng:points[1].lng},
  {lat:24.1515,lng:120.6805},
  {lat:points[2].lat,lng:points[2].lng}
 ]}
 return {...freshRoute(),name:'既有道路路線',points:copy(points),segments,version:1}
}

test('手動繪製、插入、移動、刪點及儲存只產生依座標估算的線段',()=>{
 let route={...freshRoute(),name:'手動路線'}
 route=insertWaypoint(route,points[0],-1)
 route=insertWaypoint(route,points[1],0)
 route=insertWaypoint(route,points[2],1)
 route=insertWaypoint(route,inserted,1)
 route=moveWaypoint(route,2,{lat:inserted.lat,lng:120.681})
 route=removeWaypoint(route,1)
 const saved=nextRoute(undefined,route,0)
 validate(saved)
 assert.equal(saved.version,1)
 assert.deepEqual(saved.points.map(p=>p.id),[points[0].id,inserted.id,points[2].id])
 assert.ok(saved.segments.every(segment=>segment.mode==='manual'))
 assert.match(distanceLabel(saved),/^估算 /)
})

test('既有道路幾何可讀取、計算顯示、修改備註並完整匯出匯入',()=>{
 const route=legacyRoute(),before=copy(route)
 validate(route)
 assert.match(distanceLabel(route),/^估算 /)
 assert.deepEqual(route,before)
 const restored=parseBackup(JSON.stringify(makeBackup({routes:[route],funds:[]}))).routes[0]
 assert.deepEqual(restored,before)
 const saved=nextRoute(route,{...restored,notes:'只修改備註'},1)
 assert.deepEqual(saved.segments,before.segments)
 assert.equal(removedWalkingSegments(route,saved),0)
})

test('保留不受影響的舊道路，偵測需提示的插入、移動、刪點及排序',async()=>{
 const route=legacyRoute(),before=copy(route)
 const appended=insertWaypoint(route,inserted,3)
 assert.deepEqual(appended.segments[1],before.segments[1])
 assert.equal(removedWalkingSegments(route,appended),0)
 const movedOther=moveWaypoint(route,0,{lat:24.149,lng:120.68})
 assert.deepEqual(movedOther.segments[1],before.segments[1])
 const edits=[
  insertWaypoint(route,inserted,1),moveWaypoint(route,1,{lat:24.152,lng:120.681}),
  removeWaypoint(route,1),await reorderPoints(route,1,3,async(a,b)=>manualSegment(a,b))
 ]
 for(const edited of edits){
  validate(edited)
  assert.equal(removedWalkingSegments(route,edited),1)
 }
 assert.deepEqual(route,before)
})
