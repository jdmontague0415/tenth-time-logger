import assert from 'node:assert/strict'
import {zone,round,fresh,active,track,id,csv,record,validate} from './engine.mjs'
import {tables,decode} from './cloud.mjs'
for(const [i,m] of [1,2,3,6,8,9,12,14,15,18,21,30,45,60].entries())assert.equal(round(0,m*60000),[0,0,1,1,1,2,2,2,3,3,4,5,8,10][i])
assert.throws(()=>round(1,0))
const s=fresh(),[a,b,c]=s.tasks=['A','B','C'].map((name,order)=>({id:id(),name,order,archived:false,favorite:false,last:0,created:0,updated:0,color:'Gray'}))
let t=Date.now()
for(const [x,m] of [[a,26],[b,14],[a,21],[c,17],[a,14]]){
 track(s,x.id,t);track(s,x.id,t)
 assert.equal(active(JSON.parse(JSON.stringify(s))).start,t)
 t+=m*60000
}
track(s,null,t)
assert.equal(s.entries.length,5)
assert.equal(s.entries.reduce((n,e)=>n+e.tenths,0),15)
assert.equal(s.entries.filter(e=>e.task===a.id).reduce((n,e)=>n+e.tenths,0),10)
assert.equal(round(0,61*60000),10)
assert.equal(round(0,120000)*2,0);assert.equal(round(0,240000),1)
for(let i=1;i<5;i++)assert.equal(s.entries[i].start,s.entries[i-1].end)
a.name='=1+1';s.entries[1].notes='a,"b"'
assert(csv([[a.name]]).includes("'="))
assert.deepEqual(decode(tables(s,t)).entries,s.entries)
const z=zone('America/New_York')
for(const [start,end,h] of [['2026-03-07T23:00','2026-03-09T01:00',25],['2026-10-31T23:00','2026-11-02T01:00',27]]){
 const rows=z.split({start:z.parse(start),end:z.parse(end)})
 assert.equal(rows.reduce((n,r)=>n+r.n,0),h*10)
}
assert.equal(z.split({start:z.parse('2026-12-15T23:58'),end:z.parse('2026-12-16T00:02')}).reduce((n,r)=>n+r.n,0),1)
track(s,a.id,t);assert.equal(active(decode(tables(s,t))).task,a.id)
s.entries.push({...active(s),id:id()});assert.throws(()=>validate(s))
s.entries.pop();s.tasks.push(a);assert.throws(()=>validate(s))
console.log('Engine, transitions, time zones, backup and CSV checks passed')
