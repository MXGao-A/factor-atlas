import test from 'node:test'
import assert from 'node:assert/strict'
import {parse,sample,run,header,readCSV} from '../docs/engine.mjs'
const panel=sample(), csv=[header,...panel].map(r=>r.join(',')).join('\n')
test('sample reproducibility and CSV',()=>{assert.deepEqual(readCSV(csv),sample());assert.equal(run(panel).cagr.toFixed(6),'0.075982')})
test('restricted formula, normalized sign',()=>{for(const f of ['eval(1)','ret','momentum*value','quality - quality','NaN',''])assert.throws(()=>parse(f));assert.deepEqual(parse('quality + 2*value'),parse('2*quality+4*value'))})
test('reject duplicates, gaps and missing values',()=>{assert.throws(()=>readCSV(csv+'\n'+panel[0].join(',')));assert.throws(()=>readCSV(csv.replace(/2016-05[^\n]*\n/g,'')));assert.throws(()=>readCSV(csv.replace('Large,','Large,,')))})
test('higher fees reduce net, not IC',()=>{const a=run(panel),b=run(panel,{cost:50});assert.ok(a.cagr>b.cagr);assert.equal(a.ic,b.ic)})
test('later observations cannot change earlier path',()=>{assert.deepEqual(run(panel.slice(0,9000)).path,run(panel).path.slice(0,60))})
test('hand calculation for entry, drift and tied ranks',()=>{
 const small=Array.from({length:2},(_,k)=>Array.from({length:10},(_,i)=>['2020-0'+(k+1),String(i),'Mid',i,0,0,0,0,0,i===9?.2:0])).flat()
 const {path}=run(small,{formula:'momentum',cost:10})
 assert.ok(Math.abs(path[0].net-.0989)<1e-10)
 assert.ok(Math.abs(path[1].turnover-1/11)<1e-10)
 assert.ok(Math.abs(path[0].ic-0.5222329678670935)<1e-9)
})
test('new universe and shorter window',()=>{const r=run(panel,{size:'Mid',months:36,top:10});assert.equal(r.path.length,36);assert.equal(r.path[0].count,5)})
