import {test} from 'node:test'
import assert from 'node:assert/strict'
import {defaultFunds,metrics,totals,normalizeFunds,validateFunds} from '../src/domain/fundraising.ts'
test('four school default targets total 240000 and no fabricated funds',()=>{const rows=defaultFunds();assert.equal(rows.length,4);assert.equal(totals(rows).target,240000);assert.equal(totals(rows).raised,0)})
test('example 60000 target and 9000 received produces 51000 and 15 percent',()=>{assert.deepEqual(metrics(60000,9000),{target:60000,raised:9000,remaining:51000,rate:15,surplus:0})})
test('overall rate is weighted by target; overfunding is capped only in chart',()=>{let rows=defaultFunds();rows=rows.map((r,i)=>({...r,target:i===0?100000:50000,raised:i===0?120000:0}));assert.equal(totals(rows).target,250000);assert.equal(totals(rows).rate,48);assert.equal(metrics(100000,120000).remaining,0);assert.equal(metrics(100000,120000).rate,120)})
test('fundraising rejects negative, decimal and zero targets',()=>{const row=defaultFunds()[0];assert.throws(()=>validateFunds({...row,target:0}));assert.throws(()=>validateFunds({...row,raised:-1}));assert.throws(()=>validateFunds({...row,raised:1.5}));validateFunds(row)})
test('single school data replaces only its matching default',()=>{const row={...defaultFunds()[0],raised:9000};const result=normalizeFunds([row]);assert.equal(result[0].raised,9000);assert.equal(totals(result).raised,9000);assert.equal(result[1].raised,0)})
