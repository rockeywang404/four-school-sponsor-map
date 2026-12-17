import {test} from 'node:test'
import assert from 'node:assert/strict'
import {localPersistence,readLocal,writeLocal} from '../src/services/browserStorage.ts'
test('blocked browser storage retains routes and stats in memory, status never claims durable save',async()=>{
 const fake=new EventTarget()
 Object.defineProperty(fake,'localStorage',{get(){throw Error('blocked')}})
 Object.defineProperty(fake,'sessionStorage',{get(){throw Error('blocked')}})
 Object.defineProperty(globalThis,'window',{value:fake,configurable:true})
 assert.deepEqual(await readLocal('routes',[]),[])
 await writeLocal('routes',[{id:'r1'}]);await writeLocal('stats',[{raised:9000}])
 assert.equal(localPersistence(),'memory')
 assert.deepEqual(await readLocal('routes',[]),[{id:'r1'}])
 assert.deepEqual(await readLocal('stats',[]),[{raised:9000}])
})
