import {test} from 'node:test'
import assert from 'node:assert/strict'
import {freshRoute,manualSegment,deleteRange,distance,validate,copy,meters,gapSegment} from '../src/domain/routes.ts'
import {SCHOOLS} from '../src/domain/schools.ts'
function fixture(){const r=freshRoute();r.name='測試';r.points=Array.from({length:7},(_,i)=>({id:String(i),lat:24.15+i*.001,lng:120.67+i*.001}));r.segments=r.points.slice(1).map((p,i)=>manualSegment(r.points[i],p));return r}
test('four distinct schools with valid coordinates and distinct colors',()=>{assert.equal(SCHOOLS.length,4);assert.equal(new Set(SCHOOLS.map(s=>s.color)).size,4);assert.ok(SCHOOLS.every(s=>s.position.lat>=24&&s.position.lat<25))})
test('valid route and positive approximate manual distance',()=>{const r=fixture();validate(r);assert.ok(distance(r)>0);assert.equal(meters(r.points[0],r.points[0]),0)})
test('interior deletion keeps only existing geometry; no fabricated connecting road',()=>{let r=fixture();const original=copy(r),next=deleteRange(r,2,5);assert.deepEqual(next.points.map(p=>p.id),['0','1','2','5','6']);assert.equal(next.segments[2].mode,'gap');assert.deepEqual(next.segments[2].geometry,[]);assert.deepEqual(next.segments.at(-1),original.segments.at(-1));assert.ok(distance(next)<distance(r));assert.deepEqual(r,original);validate(next)})
test('reverse endpoint selection chooses same interval',()=>{const r=fixture();assert.deepEqual(deleteRange(r,5,2).points,deleteRange(r,2,5).points)})
test('range deletion rejects entire route',()=>{assert.throws(()=>deleteRange(fixture(),0,6),/不可清除/)})
test('range deletion rejects invalid or same point',()=>{assert.throws(()=>deleteRange(fixture(),-1,3));assert.throws(()=>deleteRange(fixture(),2,2));assert.throws(()=>deleteRange(fixture(),2,7))})
test('prefix deletion updates actual start',()=>{const r=deleteRange(fixture(),0,2);assert.equal(r.points[0].id,'2');assert.equal(r.segments[0].mode,'manual');validate(r)})
test('suffix deletion updates actual end',()=>{const r=deleteRange(fixture(),4,6);assert.equal(r.points.at(-1)?.id,'4');assert.equal(r.segments.at(-1)?.mode,'manual');validate(r)})
test('reject empty names and routes without segments',()=>{assert.throws(()=>validate(freshRoute()));const r=fixture();r.segments=r.points.slice(1).map((p,i)=>gapSegment(r.points[i],p));assert.throws(()=>validate(r))})
test('reject corrupt segment ordering and invalid coordinates',()=>{let r=fixture();r.segments[0].to='other';assert.throws(()=>validate(r));r=fixture();r.points[0].lat=100;assert.throws(()=>validate(r))})

import {reorderPoints} from '../src/domain/routes.ts'
const manual=async(a:Parameters<typeof manualSegment>[0],b:Parameters<typeof manualSegment>[1])=>manualSegment(a,b)
test('drag reorder changes visit order and edge identities without moving coordinates',async()=>{
 const r=fixture(),before=copy(r)
 const next=await reorderPoints(r,1,4,manual)
 assert.deepEqual(next.points.map(p=>p.id),['0','2','3','4','1','5','6'])
 assert.equal(next.points[4].lat,before.points[1].lat)
 assert.deepEqual(next.segments.map(s=>[s.from,s.to]),next.points.slice(1).map((p,i)=>[next.points[i].id,p.id]))
 assert.deepEqual(next.segments[5],before.segments[5])
 assert.deepEqual(r,before);validate(next)
})
test('cannot drag across a deleted gap; same-side reorder keeps gap disconnected',async()=>{
 const r=deleteRange(fixture(),2,5)
 await assert.rejects(reorderPoints(r,0,4,manual),/不能跨越/)
 const next=await reorderPoints(r,0,2,manual)
 assert.equal(next.segments[2].mode,'gap');assert.deepEqual(next.segments[2].geometry,[]);validate(next)
})
test('failed recalculation does not mutate the original route',async()=>{
 const r=fixture(),before=copy(r)
 await assert.rejects(reorderPoints(r,0,3,async()=>{throw Error('service unavailable')}))
 assert.deepEqual(r,before)
})
