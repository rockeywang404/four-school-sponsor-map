import assert from 'node:assert/strict'
import {test} from 'node:test'
import {routeLineStyle} from '../src/components/routeLineStyle.ts'
import {SCHOOLS} from '../src/domain/schools.ts'

test('saved routes use solid lines and preserve every school color',()=>{
 for(const school of SCHOOLS){
  assert.deepEqual(routeLineStyle(school.color,'saved'),{color:school.color,dashArray:undefined})
 }
})

test('drafts use dashed lines until a successful save changes their display state',()=>{
 for(const school of SCHOOLS){
  const preview=routeLineStyle(school.color,'draft')
  assert.deepEqual(preview,{color:school.color,dashArray:'11 8'})
  assert.equal(routeLineStyle(school.color,'saved').dashArray,undefined)
  assert.deepEqual(routeLineStyle(school.color,'draft'),preview)
 }
})

test('selected deletion intervals keep the red warning dash pattern',()=>{
 for(const school of SCHOOLS){
  assert.deepEqual(routeLineStyle(school.color,'deletion'),{color:'#DC2626',dashArray:'11 9'})
  assert.equal(routeLineStyle(school.color,'draft').color,school.color)
 }
})
